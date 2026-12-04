"use server";

/** AI actions, all backed by the ILMU API via services/ilmu:
 * suggestMeals (recipe ideas from what expires soonest), cookRecipe
 * (deducts a cooked recipe's ingredients from the inventory and reports
 * what's missing) and scanGroceriesPhoto (vision model lists the groceries
 * in a photo). */

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db } from "@/database/client";
import { requireHousehold, getHousehold, LOCATIONS, type Location } from "@/database/queries";
import { getSignedInUser, getDisplayName } from "@/database/auth-server";
import { getKitchenPrefs } from "@/lib/getKitchenPrefs";
import { prefsPromptLine } from "@/lib/kitchenPrefs";
import { callIlmu, parseIlmuJson } from "@/services/ilmu";
import type { ScannedItem, ScanResponse } from "@/features/ai/scan";
import { text } from "@/lib/formText";

export type RecipeIngredient = {
  /** id of the inventory item this uses, or null for a staple to buy */
  itemId: string | null;
  name: string;
  quantity: number;
  unit: string;
};

export type Recipe = {
  name: string;
  steps: string[];
  ingredients: RecipeIngredient[];
};

export type RecipesResult = { recipes: Recipe[] } | { error: string };

/** Asks the ILMU API for recipes built around the items that expire soonest.
 * The chosen meal (or any time of day) shapes the suggestions, and structured
 * results let "I cooked this" deduct exactly what was used. The nonce varies
 * per click so repeated calls are never served from the server-action cache. */
export async function suggestMeals(input: {
  expiringFirst: string[];
  otherItems: string[];
  nonce?: number;
  meal?: string;
  onlyHave?: boolean;
}): Promise<RecipesResult> {
  const soonest = input.expiringFirst.length
    ? `Use these FIRST because they expire soonest, in this order: ${input.expiringFirst.join(", ")}.`
    : "There is nothing expiring soon.";
  const others = input.otherItems.length
    ? `Also available: ${input.otherItems.join(", ")}.`
    : "No other items.";

  const MEALS = ["any", "breakfast", "lunch", "dinner", "snack"];
  const meal = MEALS.includes(input.meal?.toLowerCase() ?? "") ? (input.meal!.toLowerCase() as string) : "any";
  const mealLine =
    meal === "any"
      ? "The recipes can be for any time of day — breakfast, lunch, dinner, or a snack."
      : `The recipes must suit ${meal} (as the main dish someone would actually make for ${meal}).`;
  const pantryLine = input.onlyHave
    ? "STRICT PANTRY MODE: use ONLY the inventory items listed above. Every single ingredient must be one of those items — do NOT add anything else, not even water, salt, sugar, oil or rice. If a dish truly cannot be made without extras, suggest a different dish instead."
    : "";

  // The signed-in user's diet preferences (guests get halal-by-default).
  const prefs = await getKitchenPrefs();
  const dietLine = prefsPromptLine(prefs);

  const prompt = `You are helping housemates in Malaysia cook so food doesn't get wasted.
${soonest}
${others}
${mealLine}
${pantryLine}
DIETARY REQUIREMENTS (apply to every recipe): ${dietLine}
(Round ${input.nonce ?? 1}: suggest different recipes from any previous round.)
The items above have ids like "a1b2". Suggest 3 simple recipes (Malaysian-style home cooking where it fits).
Reply with JSON ONLY, no markdown fences, in exactly this shape:
{"recipes":[{"name":"short recipe name","steps":["step 1","step 2"],"ingredients":[{"itemId":"the id of an inventory item listed above, or null if it is a staple not in the kitchen","name":"ingredient name","quantity":number,"unit":"short unit or empty string"}]}]}
Use realistic quantities that one cooking session would consume. Keep steps short (6 steps max each).`;

  const result = await callIlmu({ messages: [{ role: "user", content: prompt }], maxTokens: 1500 });
  if (!result.ok) {
    if (result.error === "missing-key") {
      return {
        error:
          "Cook suggestions need an ILMU API key. Ask the hackathon team for one and put it in .env.local as ILMU_API_KEY.",
      };
    }
    if (result.error === "network") {
      return { error: "Cook suggestions failed. Check your connection and try again." };
    }
    return { error: `Cook suggestions failed (${result.error}). Try again in a moment.` };
  }

  const parsed = parseIlmuJson(result.text);
  const rawRecipes = (parsed as { recipes?: unknown } | null)?.recipes;
  if (!Array.isArray(rawRecipes) || rawRecipes.length === 0) {
    return { error: "No recipes came back. Try again." };
  }

  const recipes: Recipe[] = [];
  for (const entry of rawRecipes.slice(0, 3)) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const name = typeof e.name === "string" ? e.name.trim().slice(0, 80) : "";
    if (!name) continue;

    const steps = Array.isArray(e.steps)
      ? e.steps.filter((st): st is string => typeof st === "string" && st.trim().length > 0).map((st) => st.trim().slice(0, 300)).slice(0, 12)
      : [];

    const ingredients: RecipeIngredient[] = [];
    if (Array.isArray(e.ingredients)) {
      for (const ing of e.ingredients.slice(0, 20)) {
        if (typeof ing !== "object" || ing === null) continue;
        const i = ing as Record<string, unknown>;
        const ingName = typeof i.name === "string" ? i.name.trim().slice(0, 80) : "";
        if (!ingName) continue;
        // Pantry mode: silently drop anything that isn't an inventory item.
        if (input.onlyHave && !(typeof i.itemId === "string" && i.itemId)) continue;
        const qty = Number(i.quantity);
        ingredients.push({
          itemId: typeof i.itemId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(i.itemId) ? i.itemId : null,
          name: ingName,
          quantity: Number.isFinite(qty) && qty > 0 ? Math.min(qty, 9999) : 1,
          unit: typeof i.unit === "string" ? i.unit.trim().slice(0, 20) : "",
        });
      }
    }

    // Pantry mode: a recipe with no inventory ingredients is useless.
    if (input.onlyHave && ingredients.length === 0) continue;
    recipes.push({ name, steps, ingredients });
  }

  if (recipes.length === 0) return { error: "The recipes came back empty. Try again." };
  return { recipes };
}

/** Deducts the ingredients a cooked recipe used from the inventory; anything
 * the kitchen doesn't have enough of is returned so it can go on the
 * shopping list. Item ids may be the 8-char prefixes the recipe prompts use;
 * they are resolved against this household's inventory first. */
export async function cookRecipe(input: {
  code: string;
  deductions: { itemId: string; quantity: number; name: string; unit: string }[];
}): Promise<{ missing: { name: string; quantity: number; unit: string }[] }> {
  const household = await getHousehold(input.code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");

  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const PREFIX = /^[A-Za-z0-9_-]{1,40}$/;
  // PostgREST's like/ilike operators don't work on uuid columns, so prefix
  // lookup is done in JS over this household's active item ids.
  const resolveId = async (raw: string): Promise<string | null> => {
    if (UUID.test(raw)) return raw;
    if (!PREFIX.test(raw)) return null;
    const { data, error } = await db()
      .from("items")
      .select("id")
      .eq("household_id", household.id)
      .eq("status", "active");
    if (error || !data) return null;
    const hits = data.filter((row) => row.id.startsWith(raw));
    return hits.length === 1 ? hits[0].id : null;
  };

  const missing: { name: string; quantity: number; unit: string }[] = [];
  for (const d of input.deductions.slice(0, 30)) {
    if (!PREFIX.test(d.itemId)) continue;
    const amount = Number(d.quantity);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const itemId = await resolveId(d.itemId);
    if (!itemId) {
      missing.push({ name: d.name, quantity: amount, unit: d.unit });
      continue;
    }

    const { data: current, error: fetchError } = await db()
      .from("items")
      .select("id, quantity, unit")
      .eq("id", itemId)
      .eq("household_id", household.id) // never touch another household's items
      .eq("status", "active")
      .maybeSingle();
    if (fetchError) throw new Error(`Could not read item: ${fetchError.message}`);
    if (!current) {
      missing.push({ name: d.name, quantity: amount, unit: d.unit });
      continue;
    }

    const left = Number(current.quantity) - amount;
    if (left > 0) {
      const { error } = await db()
        .from("items")
        .update({ quantity: left })
        .eq("id", current.id)
        .eq("household_id", household.id)
        .eq("status", "active");
      if (error) throw new Error(`Could not update item: ${error.message}`);
    } else {
      // The items table requires quantity > 0, so finishing only changes status.
      const { error } = await db()
        .from("items")
        .update({ status: "used", finished_at: new Date().toISOString() })
        .eq("id", current.id)
        .eq("household_id", household.id)
        .eq("status", "active");
      if (error) throw new Error(`Could not update item: ${error.message}`);
      const shortfall = Math.abs(left);
      if (shortfall > 0) {
        missing.push({ name: d.name, quantity: shortfall, unit: current.unit ?? d.unit });
      }
    }
  }
  refresh();
  return { missing };
}

/** Ask the vision model what groceries are in the photo. The image arrives
 * as a resized JPEG data URL from the browser; the API key stays on the server. */
export async function scanGroceriesPhoto(_prev: unknown, photo: string): Promise<ScanResponse> {
  const match = /^data:image\/(jpeg|png);base64,(.+)$/.exec(photo);
  if (!match) return { error: "That photo could not be read. Try taking it again." };

  const prompt = `You are looking at a photo of groceries or an open fridge/pantry from a shared-kitchen app.
List every distinct food or grocery item you can identify. Ignore non-food packaging like plastic bags, unless it clearly contains food.
Reply with JSON ONLY, no markdown fences, no commentary, in exactly this shape:
{"items":[{"name":"string, max 40 chars, plain food name e.g. Spinach","quantity":number greater than 0,"unit":"short unit e.g. pack, kg, bunch, or empty string","location":"fridge or freezer or pantry — your best guess","shelf_life_days":whole number estimate of days until it spoils, or null if unsure}]}
If the photo shows no identifiable groceries, reply {"items":[]}.`;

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
      return { error: "Scanning needs an ILMU API key. Add ILMU_API_KEY to .env.local — see README." };
    }
    if (result.error === "network") {
      return { error: "Could not reach the scanning service. Check your connection and try again." };
    }
    return { error: `Scanning failed (service returned ${result.error}). Try again in a moment.` };
  }

  const parsed = parseIlmuJson(result.text);
  const rawItems = (parsed as { items?: unknown } | null)?.items;
  if (!Array.isArray(rawItems)) {
    return { error: "The scanner replied in an unexpected format. Try again." };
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
    return { error: "No groceries were recognised in that photo. Try taking it in better light." };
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
