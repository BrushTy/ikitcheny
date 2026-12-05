"use server";

/** Grocery photo scanning actions: the vision model lists the items in a
 * photo, and a second action adds the confirmed ones to the kitchen. Split
 * from actions.ts so the recipe logic stays readable. */

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { db } from "@/database/client";
import { getLang } from "@/i18n/server";
import { makeT } from "@/i18n/translate";
import { redirect } from "next/navigation";
import { getSignedInUser, getDisplayName } from "@/database/auth-server";
import { text } from "@/lib/formText";
import type { ScannedItem } from "@/features/ai/scan";
import { requireHousehold } from "@/database/household-lookup";
import { LOCATIONS, type Location } from "@/lib/locations";
import { callIlmu, parseIlmuJson } from "@/services/ilmu";
import type { ScanResponse } from "@/features/ai/scan";
export async function scanGroceriesPhoto(_prev: unknown, photo: string): Promise<ScanResponse> {
  const match = /^data:image\/(jpeg|png);base64,(.+)$/.exec(photo);
  const lang = await getLang();
  const t = makeT(lang);
  if (!match) return { error: t("ai.photoUnreadable") };

  const prompt = `You are looking at a photo of groceries or an open fridge/pantry from a shared-kitchen app.
List every distinct food or grocery item you can identify. Ignore non-food packaging like plastic bags, unless it clearly contains food.
Reply with JSON ONLY, no markdown fences, no commentary, in exactly this shape:
{"items":[{"name":"string, max 40 chars, plain food name e.g. Spinach","quantity":number greater than 0,"unit":"short unit e.g. pack, kg, bunch, or empty string","location":"fridge or freezer or pantry — your best guess","shelf_life_days":whole number estimate of days until it spoils, or null if unsure}]}
If the photo shows no identifiable groceries, reply {"items":[]}.
${lang === "ms" ? "Write each item name in Bahasa Melayu (e.g. Bayam, Susu, Telur)." : "Write each item name in English."}`;

  const result = await callIlmu({
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: `image/${match[1]}`, data: match[2] } },
          { type: "text", text: prompt },
        ],
      },
    ],
    maxTokens: 1200,
  });
  if (!result.ok) {
    if (result.error === "missing-key") {
      return { error: t("ai.scanNoKey") };
    }
    if (result.error === "network") {
      return { error: t("ai.scanNetwork") };
    }
    return { error: t("ai.scanFailed", { error: result.error }) };
  }

  const parsed = parseIlmuJson(result.text);
  const rawItems = (parsed as { items?: unknown } | null)?.items;
  if (!Array.isArray(rawItems)) {
    return { error: t("ai.scanFormat") };
  }

  const items: ScannedItem[] = [];
  for (const entry of rawItems.slice(0, 30)) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const name = typeof e.name === "string" ? e.name.trim().slice(0, 80) : "";
    if (!name) continue;

    const quantity = Number(e.quantity);
    const location = typeof e.location === "string" ? e.location.toLowerCase().trim() : "";
    const shelfLife = Number(e.shelf_life_days);

    items.push({
      key: randomBytes(6).toString("hex"),
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? Math.min(quantity, 9999) : 1,
      unit: typeof e.unit === "string" ? e.unit.trim().slice(0, 20) : "",
      location: LOCATIONS.includes(location as Location) ? location : "fridge",
      shelfLifeDays: Number.isInteger(shelfLife) && shelfLife >= 0 && shelfLife <= 3650 ? shelfLife : null,
    });
  }

  if (items.length === 0) {
    return { error: t("ai.noGroceries") };
  }
  return { items };
}

/** Saves every confirmed scanned item in one go. */
export async function addScannedItems(formData: FormData) {
  const household = await requireHousehold(formData);

  // Signed-in users' items are attributed to their account name; the typed
  // "Your name" is only used by guests.
  const user = await getSignedInUser();
  const addedBy = user ? getDisplayName(user) : text(formData, "added_by", 40) || null;

  // The confirm screen posts one row of fields per item: name0, quantity0, …
  const rows: {
    household_id: string;
    name: string;
    quantity: number;
    unit: string | null;
    location: Location;
    expires_on: string | null;
    added_by: string | null;
  }[] = [];

  for (let i = 0; i < 50; i++) {
    const name = text(formData, `name${i}`, 80);
    if (!name) continue;

    const quantity = Number(text(formData, `quantity${i}`, 10) || "1");
    const location = text(formData, `location${i}`, 10) as Location;
    const expiresOn = text(formData, `expires_on${i}`, 10);

    rows.push({
      household_id: household.id,
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unit: text(formData, `unit${i}`, 20) || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ? expiresOn : null,
      added_by: addedBy,
    });
  }

  if (rows.length === 0) throw new Error("Nothing to save.");
  const { error } = await db().from("items").insert(rows);
  if (error) throw new Error(`Could not add items: ${error.message}`);
  refresh();
  // ?new=1 makes the kitchen page fetch recipe ideas straight away.
  redirect(`/h/${text(formData, "code", 20)}?new=1`);
}
