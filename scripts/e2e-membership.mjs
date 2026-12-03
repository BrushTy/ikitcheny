// One-off end-to-end test of house membership on the LIVE site.
// Run: E2E_ONE_PASS=... E2E_TWO_PASS=... E2E_THREE_PASS=... node scripts/e2e-membership.mjs
// Uses the existing accounts (member.one/two/three@ikitcheny.dev).
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.E2E_BASE_URL ?? "https://ikitcheny.vercel.app";
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "e2e-shots");
fs.mkdirSync(SHOTS, { recursive: true });

// Load env from .env.local without printing secrets
const envText = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../.env.local"), "utf8");
const env = {};
for (const line of envText.split("\n")) {
  const m = line.match(/^([A-Z_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL ?? env.SUPABASE_URL;
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY; // never printed
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing Supabase env vars in .env.local");
  process.exit(1);
}

const OWNER_EMAIL = "member.one@ikitcheny.dev";
const MEMBER_EMAIL = "member.two@ikitcheny.dev";
const OUTSIDER_EMAIL = "member.three@ikitcheny.dev";
const OWNER_PASS = process.env.E2E_ONE_PASS;
const MEMBER_PASS = process.env.E2E_TWO_PASS;
const OUTSIDER_PASS = process.env.E2E_THREE_PASS;
const OWNER_NAME = "Member One";
const MEMBER_NAME = "Member Two";
const OUTSIDER_NAME = "Member Three";
if (!OWNER_PASS || !MEMBER_PASS || !OUTSIDER_PASS) {
  console.error("Missing E2E_ONE_PASS / E2E_TWO_PASS / E2E_THREE_PASS");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const stamp = Date.now().toString(36).slice(-6);
const results = [];

function record(name, pass, error, shot) {
  results.push({ name, pass, error: error ?? null, shot: shot ?? null });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : " — " + (error ?? "")}`);
}

async function shot(page, label) {
  const p = path.join(SHOTS, `${label}.png`);
  await page.screenshot({ path: p, fullPage: true }).catch(() => {});
  return p;
}

async function deleteHouseholdByName(name) {
  const { data } = await admin.from("households").select("id").eq("name", name);
  if (data?.length) await admin.from("households").delete().in("id", data.map((h) => h.id));
}

async function signIn(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  // Wait for the Sign out chip to appear — this only happens once signed in.
  await page.getByRole("button", { name: "Sign out" }).waitFor({ timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const chipVisible = (await page.getByRole("button", { name: "Sign out" }).count()) > 0;
  const onLogin = page.url().includes("/login");
  if (!chipVisible && onLogin) {
    const err = await page.locator("body").innerText().catch(() => "");
    throw new Error(`sign-in failed for ${email}: page stayed on /login. Page text: ${err.slice(0, 200)}`);
  }
}

async function main() {
  const ownerHouseName = `Membership Test ${stamp}`;
  const unownedHouseName = `Unowned Test ${stamp}`;
  const browser = await chromium.launch({ headless: true });
  const ownerCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const memberCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const outsiderCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });

  let houseUrl = null;
  let createdHouseIds = [];

  try {
    // ===== 1. Owner creates a house =====
    try {
      const page = await ownerCtx.newPage();
      await signIn(page, OWNER_EMAIL, OWNER_PASS);
      await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(1500);
      await page.getByPlaceholder("e.g. Rumah Seksyen 7").fill(ownerHouseName);
      await page.getByRole("button", { name: "Create our kitchen" }).click();
      await page.waitForURL(/\/h\//, { timeout: 15000 });
      houseUrl = page.url();
      await page.waitForTimeout(2000);
      const body = await page.locator("body").innerText();
      const t1 =
        body.includes("You're the owner of this house.") &&
        body.includes("Members") &&
        body.includes(OWNER_NAME) &&
        (await page.getByRole("button", { name: /Reset invite link/ }).count()) > 0;
      await page.getByPlaceholder("Item, e.g. Spinach").fill("E2E Milk");
      await page.getByRole("button", { name: "Add to kitchen" }).click();
      await page.waitForTimeout(2000);
      const milk = (await page.locator("body").innerText()).includes("E2E Milk");
      record("1. Owner creates house: owner strip + Members card with Owner badge + Reset button + adds E2E Milk", t1 && milk, t1 && milk ? null : "owner UI incomplete", await shot(page, "test1_owner"));
    } catch (e) {
      record("1. Owner creates house", false, String(e).slice(0, 200));
    }

    // ===== 2. Guest opens house link =====
    try {
      const page = await guestCtx.newPage();
      await page.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2500);
      const body = await page.locator("body").innerText();
      const t2 =
        body.includes("Viewing as guest") &&
        body.includes("E2E Milk") &&
        (await page.getByRole("button", { name: /Edit E2E Milk/ }).count()) === 0 &&
        (await page.getByRole("button", { name: /Delete E2E Milk/ }).count()) === 0 &&
        (await page.getByRole("button", { name: /Reset invite link/ }).count()) === 0 &&
        !(await page.locator("body").innerText()).includes("👥 Members");
      // Guest adds an item (stays open by design)
      await page.getByPlaceholder("Item, e.g. Spinach").fill("Guest Bread");
      await page.getByRole("button", { name: "Add to kitchen" }).click();
      await page.waitForTimeout(2000);
      const bread = (await page.locator("body").innerText()).includes("Guest Bread");
      record("2. Guest: viewing-as-guest, no manage buttons, can add Guest Bread", t2 && bread, t2 && bread ? null : "guest gating broken", await shot(page, "test2_guest"));
    } catch (e) {
      record("2. Guest view", false, String(e).slice(0, 200));
    }

    // ===== 3. Outsider opens the link =====
    try {
      const page = await outsiderCtx.newPage();
      await signIn(page, OUTSIDER_EMAIL, OUTSIDER_PASS);
      await page.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2500);
      const body = await page.locator("body").innerText();
      const t3 =
        body.includes("You're signed in but not part of this house yet.") &&
        (await page.getByRole("button", { name: "Join this house" }).count()) > 0 &&
        (await page.getByRole("button", { name: /Edit E2E Milk/ }).count()) === 0 &&
        (await page.getByRole("button", { name: /Reset invite link/ }).count()) === 0;
      record("3. Outsider: join prompt, no manage buttons", t3, t3 ? null : "outsider gating broken", await shot(page, "test3_outsider"));
    } catch (e) {
      record("3. Outsider view", false, String(e).slice(0, 200));
    }

    // ===== 4. Outsider joins; edits and deletes =====
    try {
      const page = await outsiderCtx.newPage();
      await page.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2500);
      await page.getByRole("button", { name: "Join this house" }).click();
      await page.waitForTimeout(2500);
      const body = await page.locator("body").innerText();
      const joined = body.includes("You're a member.");
      const editVisible = (await page.getByRole("button", { name: /Edit E2E Milk/ }).count()) > 0;
      const membersListed =
        (await page.getByText("Member One").count()) > 0 && (await page.getByText("Member Three").count()) > 0;
      const noReset = (await page.getByRole("button", { name: /Reset invite link/ }).count()) === 0;

      // Member edits E2E Milk -> E2E Milk 2
      await page.getByRole("button", { name: /Edit E2E Milk/ }).click();
      await page.waitForTimeout(500);
      const nameInput = page.locator('form:has(button:has-text("Save changes")) input[name="name"]');
      await nameInput.fill("E2E Milk 2");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.waitForTimeout(2500);
      const renamed = (await page.locator("body").innerText()).includes("E2E Milk 2");

      // Member deletes Guest Bread
      const breadRow = page.locator("li").filter({ hasText: "Guest Bread" }).first();
      await breadRow.getByRole("button", { name: "Delete" }).click();
      await page.waitForTimeout(2500);
      const breadGone = (await page.locator("body").innerText()).includes("Guest Bread") === false;

      const t4 = joined && editVisible && membersListed && noReset && renamed && breadGone;
      record("4. Outsider joins: member strip, edit/delete work, members listed, no reset", t4, t4 ? null : `joined=${joined} edit=${editVisible} listed=${membersListed} renamed=${renamed} breadGone=${breadGone}`, await shot(page, "test4_member"));
    } catch (e) {
      record("4. Outsider joins", false, String(e).slice(0, 200));
    }

    // ===== 5. Member leaves =====
    try {
      const page = await outsiderCtx.newPage();
      await page.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2500);
      await page.getByRole("button", { name: "Leave house" }).click();
      await page.waitForTimeout(600);
      await page.getByRole("button", { name: "Yes, leave" }).click();
      await page.waitForTimeout(2500);
      const body = await page.locator("body").innerText();
      const t5 = body.includes("You're signed in but not part of this house yet.") && (await page.getByRole("button", { name: "Join this house" }).count()) > 0;
      record("5. Member leaves: back to outsider view", t5, t5 ? null : "leave failed", await shot(page, "test5_leave"));
    } catch (e) {
      record("5. Member leaves", false, String(e).slice(0, 200));
    }

    // ===== 6. Member rejoins; owner removes them =====
    try {
      const mPage = await outsiderCtx.newPage();
      await mPage.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await mPage.waitForTimeout(2500);
      await mPage.getByRole("button", { name: "Join this house" }).click();
      await mPage.waitForTimeout(3000);

      const oPage = await ownerCtx.newPage();
      await oPage.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await oPage.waitForTimeout(3000);
      const membersCard = oPage.locator("div").filter({ has: oPage.getByText("👥 Members") }).last();
      const outsiderRow = membersCard.locator("li").filter({ hasText: "Member Three" });
      const listed = (await outsiderRow.count()) > 0;
      // First click reveals the confirm buttons ("Remove" / "Cancel")
      await outsiderRow.getByRole("button", { name: "Remove", exact: true }).first().click();
      await oPage.waitForTimeout(500);
      await outsiderRow.getByRole("button", { name: "Remove", exact: true }).last().click();
      await oPage.waitForTimeout(3000);
      const afterRemove = (await oPage.locator("body").innerText()).includes("Member Three") === false;

      const mPage2 = await outsiderCtx.newPage();
      await mPage2.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await mPage2.waitForTimeout(3000);
      const outsiderAgain = (await mPage2.locator("body").innerText()).includes("Join this house");

      const t6 = listed && afterRemove && outsiderAgain;
      record("6. Owner removes member: listed then removed, member back to outsider", t6, t6 ? null : `listed=${listed} removed=${afterRemove} outsider=${outsiderAgain}`, await shot(oPage, "test6_remove"));
    } catch (e) {
      record("6. Owner removes member", false, String(e).slice(0, 200));
    }

    // ===== 7. Owner's homepage Your houses shows Owner badge =====
    try {
      const page = await ownerCtx.newPage();
      await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2500);
      const row = page.locator("li").filter({ hasText: ownerHouseName }).first();
      const visible = (await row.count()) > 0;
      const badge = (await row.getByText("Owner", { exact: true }).count()) > 0;
      record("7. Homepage Your houses: house listed with Owner badge", visible && badge, visible && badge ? null : "badge/listing missing", await shot(page, "test7_badge"));
    } catch (e) {
      record("7. Your houses Owner badge", false, String(e).slice(0, 200));
    }

    // ===== 8. Claim an unowned house =====
    try {
      const page = await ownerCtx.newPage();
      // Create the unowned house from the owner context (they're signed in
      // and the proxy lets them through). They become the owner — but we
      // WANT the house to be unowned for the claim test. So instead: create
      // it, then remove the owner membership via the admin API.
      await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2000);
      const createInput = page.getByPlaceholder("e.g. Rumah Seksyen 7");
      await createInput.scrollIntoViewIfNeeded();
      await createInput.fill(unownedHouseName);
      await page.getByRole("button", { name: "Create our kitchen" }).click();
      await page.waitForURL(/\/h\//, { timeout: 15000 });
      const unownedUrl = page.url();
      await page.waitForTimeout(2000);
      // Remove the owner membership via admin API so the house is unowned
      const { data: hh } = await admin.from("households").select("id").eq("name", unownedHouseName);
      if (hh?.length) {
        await admin.from("household_members").delete().eq("household_id", hh[0].id);
      }

      // Outsider (member.three) opens it and claims
      const oPage = await outsiderCtx.newPage();
      await oPage.goto(unownedUrl, { waitUntil: "domcontentloaded" });
      await oPage.waitForTimeout(2500);
      const body = await oPage.locator("body").innerText();
      const promptShown = body.includes("This house has no owner yet.") && (await oPage.getByRole("button", { name: "Claim this house" }).count()) > 0;
      await oPage.getByRole("button", { name: "Claim this house" }).click();
      await oPage.waitForTimeout(3000);
      const nowOwner = (await oPage.locator("body").innerText()).includes("You're the owner of this house.");
      record("8. Claim unowned house: prompt then owner", promptShown && nowOwner, promptShown && nowOwner ? null : `prompt=${promptShown} owner=${nowOwner}`, await shot(oPage, "test8_claim"));
    } catch (e) {
      record("8. Claim unowned house", false, String(e).slice(0, 200));
    }
  } finally {
    await browser.close();
    // ===== Cleanup: delete only the houses this run created =====
    try {
      await deleteHouseholdByName(ownerHouseName);
      await deleteHouseholdByName(unownedHouseName);
      console.log(`\nCleanup: 2 houses deleted (by name)`);
    } catch (e) {
      console.error("Cleanup error:", e);
    }

    // ===== Summary =====
    console.log("\n===== E2E MEMBERSHIP SUMMARY =====");
    for (const r of results) {
      console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.pass ? "" : " — " + (r.error ?? "") + (r.shot ? ` [${r.shot}]` : "")}`);
    }
    const failed = results.filter((r) => !r.pass);
    console.log(`\n${results.length - failed.length}/${results.length} passed`);
    process.exit(failed.length > 0 ? 1 : 0);
  }
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
