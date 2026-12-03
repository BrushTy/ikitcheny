// One-off end-to-end test of house membership on the LIVE site.
// Run: node scripts/e2e-membership.mjs
// Creates 3 throwaway users + 2 houses, runs 8 membership tests, cleans up.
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

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const ts = Date.now().toString(36).slice(-6);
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

async function createE2EUser(email, password, fullName) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, username: fullName },
  });
  if (error) throw error;
  return data.user;
}

async function deleteHouseholdByName(name) {
  const { data } = await admin.from("households").select("id").eq("name", name);
  if (data?.length) await admin.from("households").delete().in("id", data.map((h) => h.id));
}

async function deleteE2EUsers() {
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  const e2e = data.users.filter((u) => u.email?.startsWith("e2e-") && u.email?.endsWith("@example.com"));
  for (const u of e2e) await admin.auth.admin.deleteUser(u.id);
  return e2e.length;
}

async function signIn(page, email, password) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForTimeout(2500);
}

async function main() {
  const stamp = ts;
  const ownerEmail = `e2e-owner-${stamp}@example.com`;
  const memberEmail = `e2e-member-${stamp}@example.com`;
  const outsiderEmail = `e2e-outsider-${stamp}@example.com`;
  const pw = `e2e-${stamp}-pw`;

  await admin.auth.admin.createUser({
    email: ownerEmail, password: pw, email_confirm: true, user_metadata: { full_name: "E2E Owner" },
  });
  await admin.auth.admin.createUser({
    email: memberEmail, password: pw, email_confirm: true, user_metadata: { full_name: "E2E Member" },
  });
  await admin.auth.admin.createUser({
    email: outsiderEmail, password: pw, email_confirm: true, user_metadata: { full_name: "E2E Outsider" },
  });

  const ownerHouseName = `E2E Membership ${stamp}`;
  const unownedHouseName = `E2E Unowned ${stamp}`;
  const browser = await chromium.launch({ headless: true });
  const ownerCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const memberCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });

  let houseUrl = null;

  try {
    // ===== 1. Owner creates a house =====
    try {
      const page = await ownerCtx.newPage();
      await signIn(page, ownerEmail, pw);
      await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
      await page.getByPlaceholder("e.g. Rumah Seksyen 7").fill(ownerHouseName);
      await page.getByRole("button", { name: "Create our kitchen" }).click();
      await page.waitForURL(/\/h\//, { timeout: 15000 });
      houseUrl = page.url();
      await page.waitForTimeout(2000);
      const body = await page.locator("body").innerText();
      const t1 =
        body.includes("You're the owner of this house.") &&
        body.includes("Members") &&
        body.includes("Owner") &&
        (await page.getByRole("button", { name: /Reset invite link/ }).count()) > 0;
      await page.getByPlaceholder("Item, e.g. Spinach").fill("E2E Milk");
      await page.getByRole("button", { name: "Add to kitchen" }).click();
      await page.waitForTimeout(2000);
      const milk = (await page.locator("body").innerText()).includes("E2E Milk");
      record("1. Owner creates house: owner strip + Members card + Reset button + adds E2E Milk", t1 && milk, t1 && milk ? null : "owner UI incomplete", await shot(page, "test1_owner"));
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
      const page = await memberCtx.newPage();
      await signIn(page, outsiderEmail, pw);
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
      const page = await memberCtx.newPage();
      await page.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2500);
      await page.getByRole("button", { name: "Join this house" }).click();
      await page.waitForTimeout(2500);
      const body = await page.locator("body").innerText();
      const joined = body.includes("You're a member.");
      const editVisible = (await page.getByRole("button", { name: /Edit E2E Milk/ }).count()) > 0;
      const membersListed =
        (await page.getByText("E2E Owner").count()) > 0 && (await page.getByText("E2E Outsider").count()) > 0;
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
      const page = await memberCtx.newPage();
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
      const mPage = await memberCtx.newPage();
      await mPage.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await mPage.waitForTimeout(2500);
      await mPage.getByRole("button", { name: "Join this house" }).click();
      await mPage.waitForTimeout(3000);

      const oPage = await ownerCtx.newPage();
      await oPage.goto(houseUrl, { waitUntil: "domcontentloaded" });
      await oPage.waitForTimeout(3000);
      const membersCard = oPage.locator("div").filter({ has: oPage.getByText("👥 Members") }).last();
      const outsiderRow = membersCard.locator("li").filter({ hasText: "E2E Outsider" });
      const listed = (await outsiderRow.count()) > 0;
      await outsiderRow.getByRole("button", { name: "Remove" }).click();
      await outsiderRow.getByRole("button", { name: "Remove", exact: true }).click();
      await oPage.waitForTimeout(3000);
      const afterRemove = (await oPage.locator("body").innerText()).includes("E2E Outsider") === false;

      const mPage2 = await memberCtx.newPage();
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
      const page = await guestCtx.newPage();
      // Create the unowned house while signed out
      await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2000);
      const createInput = page.getByPlaceholder("e.g. Rumah Seksyen 7");
      await createInput.scrollIntoViewIfNeeded();
      await createInput.fill(unownedHouseName);
      await page.getByRole("button", { name: "Create our kitchen" }).click();
      await page.waitForURL(/\/h\//, { timeout: 15000 });
      const unownedUrl = page.url();
      await page.waitForTimeout(2000);

      // Outsider opens it and claims
      const oPage = await memberCtx.newPage();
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
    // ===== Cleanup =====
    try {
      await deleteHouseholdByName(ownerHouseName);
      await deleteHouseholdByName(unownedHouseName);
      const removed = await deleteE2EUsers();
      console.log(`\nCleanup: 2 houses deleted, ${removed} e2e users deleted`);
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
