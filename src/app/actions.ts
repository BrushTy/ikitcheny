"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db } from "@/lib/supabase";
import { getHousehold, LOCATIONS, type Location } from "@/lib/data";
import { addDays, todayISO } from "@/lib/dates";
import { getSignedInUser, getMembership, getDisplayName, requireMember, requireOwner, type MemberRole } from "@/lib/auth-server";
import { maskEmail } from "@/lib/maskEmail";
import type { ScannedItem, ScanResponse } from "@/lib/scan";
import { ROUTINE_MEALS, type RoutineMeal } from "@/lib/routine";

function text(formData: FormData, field: string, max: number): string {
  const value = formData.get(field);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Server actions can be called directly, so every one re-checks the household code. */
async function requireHousehold(formData: FormData) {
  const household = await getHousehold(text(formData, "code", 20));
  if (!household) throw new Error("Household not found. Check your link.");
  return household;
}

export async function createHousehold(formData: FormData) {
  const name = text(formData, "name", 80) || "Our house";
  const inviteCode = randomBytes(9).toString("base64url"); // 12 characters
  const { data: house, error } = await db().from("households").insert({ name, invite_code: inviteCode }).select("id").single();
  if (error) throw new Error(`Could not create household: ${error.message}`);

  // Signed-in creators become the owner; guests create unowned houses that
  // can be claimed later.
  const user = await getSignedInUser();
  if (user) {
    const { error: memberError } = await db().from("household_members").insert({
      household_id: house.id,
      user_id: user.id,
      role: "owner",
      owner_since: new Date().toISOString(),
    });
    if (memberError) throw new Error(`Could not set up ownership: ${memberError.message}`);
  }

  redirect(`/h/${inviteCode}`);
}

/** Called via useActionState, so it receives the previous form state and
 * returns the "Your name" value the form keeps for the next item. */
export async function addItem(_prev: { addedBy: string; error?: string } | null, formData: FormData): Promise<{ addedBy: string; error?: string }> {
  const household = await requireHousehold(formData);

  const name = text(formData, "name", 80);
  if (!name) return { addedBy: text(formData, "added_by", 40), error: "Give the item a name — spaces only don't count." };

  // Signed-in users' items are attributed to their account name; the typed
  // "Your name" is only used by guests.
  const user = await getSignedInUser();
  const addedBy = user ? getDisplayName(user) : text(formData, "added_by", 40);

  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);

  const { error } = await db()
    .from("items")
    .insert({
      household_id: household.id,
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unit: text(formData, "unit", 20) || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ? expiresOn : null,
      added_by: addedBy || null,
    });
  if (error) return { addedBy, error: `Could not add item: ${error.message}` };
  refresh();
  return { addedBy };
}

/** Marks an item as eaten ("used") or thrown away ("wasted"). */
export async function finishItem(formData: FormData) {
  const household = await requireHousehold(formData);
  const status = text(formData, "status", 10);
  if (status !== "used" && status !== "wasted") throw new Error("Unknown status.");

  const { error } = await db()
    .from("items")
    .update({ status, finished_at: new Date().toISOString() })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id) // never touch another household's items
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
  refresh();
}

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
  const key = process.env.ILMU_API_KEY ?? process.env.ILMU_API_TOKEN;
  if (!key) {
    return {
      error:
        "Cook suggestions need an ILMU API key. Ask the hackathon team for one and put it in .env.local as ILMU_API_KEY.",
    };
  }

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

  const prompt = `You are helping housemates in Malaysia cook so food doesn't get wasted.
${soonest}
${others}
${mealLine}
${pantryLine}
(Round ${input.nonce ?? 1}: suggest different recipes from any previous round.)
The items above have ids like "a1b2". Suggest 3 simple recipes (Malaysian-style home cooking where it fits).
Reply with JSON ONLY, no markdown fences, in exactly this shape:
{"recipes":[{"name":"short recipe name","steps":["step 1","step 2"],"ingredients":[{"itemId":"the id of an inventory item listed above, or null if it is a staple not in the kitchen","name":"ingredient name","quantity":number,"unit":"short unit or empty string"}]}]}
Use realistic quantities that one cooking session would consume. Keep steps short (6 steps max each).`;

  const response = await fetch(`${process.env.ILMU_API_BASE_URL ?? "https://api.ilmu.ai/anthropic"}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ILMU_API_MODEL ?? "ilmu-glm-5.3-flash",
      max_tokens: 1500,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!response.ok) {
    return { error: `Cook suggestions failed (service returned ${response.status}). Try again in a moment.` };
  }
  const data = (await response.json().catch(() => null)) as { content?: { type: string; text?: string }[] } | null;
  const raw = (data?.content ?? [])
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!raw) return { error: "The recipe service returned nothing readable. Try again." };

  // The model may wrap the JSON in ``` fences or stray prose; pull out the first {...} block.
  const jsonStart = raw.indexOf("{");
  const jsonEnd = raw.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd <= jsonStart) return { error: "The recipes came back in an unexpected format. Try again." };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
  } catch {
    return { error: "The recipes came back in an unexpected format. Try again." };
  }
  const rawRecipes = (parsed as { recipes?: unknown }).recipes;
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

/** Edits an existing item's details. Only touches items still active in
 * this household. */
export async function editItem(formData: FormData) {
  const household = await requireHousehold(formData);
  await requireMember(household);

  const name = text(formData, "name", 80);
  if (!name) throw new Error("Give the item a name.");
  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);
  const unit = text(formData, "unit", 20);

  const { error } = await db()
    .from("items")
    .update({
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unit: unit || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ? expiresOn : null,
    })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id) // never touch another household's items
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
  refresh();
}

/** Regenerates a household's invite code (rotate link). Owner only — the old
 * link dies immediately and a recovery code is issued; items, favourites and
 * routine are untouched. Members see the security card without the button. */
export async function resetInviteCode(
  code: string,
): Promise<{ inviteCode: string; recoveryCode: string }> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");
  await requireOwner(household);

  const inviteCode = randomBytes(9).toString("base64url"); // 12 chars, same as createHousehold
  const recoveryCode = randomBytes(6).toString("base64url"); // 8 chars, shown once to the owner
  const { error } = await db()
    .from("households")
    .update({ invite_code: inviteCode, recovery_code: recoveryCode })
    .eq("id", household.id)
    .eq("invite_code", household.invite_code); // race-safe: dies if someone else rotated first
  if (error) throw new Error(`Could not reset the invite link: ${error.message}`);
  return { inviteCode, recoveryCode };
}

/** Recovery path: exchanging a recovery code for the current invite code.
 * The recovery code is single-use per reset — it rotates too, so a leaked
 * recovery code dies the next time the owner resets. */
export async function lookupByRecoveryCode(
  recoveryCode: string,
): Promise<{ inviteCode: string; name: string } | null> {
  const clean = recoveryCode.trim();
  if (!/^[A-Za-z0-9_-]{8}$/.test(clean)) return null;

  const { data, error } = await db()
    .from("households")
    .select("invite_code, name")
    .eq("recovery_code", clean)
    .maybeSingle();
  if (error || !data) return null;
  return { inviteCode: data.invite_code, name: data.name };
}

/** "Got it" on the shopping list: marks the entry bought and adds the item
 * to the kitchen (quantity 1, same buyer). */
export async function buyListEntry(formData: FormData): Promise<void> {
  const household = await requireHousehold(formData);
  const name = text(formData, "name", 80);
  const id = text(formData, "id", 40);
  const location = text(formData, "location", 10) as Location;
  if (!name) throw new Error("Missing item name.");

  const { error: itemError } = await db().from("items").insert({
    household_id: household.id,
    name,
    quantity: 1,
    location: LOCATIONS.includes(location) ? location : "fridge",
    expires_on: addDays(todayISO(), 5), // same default as AddItemForm
    added_by: text(formData, "added_by", 40) || null,
  });
  if (itemError) throw new Error(`Could not add to kitchen: ${itemError.message}`);

  const { error: boughtError } = await db()
    .from("shopping_list")
    .update({ bought: true })
    .eq("id", id)
    .eq("household_id", household.id);
  if (boughtError) throw new Error(`Could not update shopping list: ${boughtError.message}`);
  refresh();
}

/** Removes an item completely — for entries added by mistake. Unlike
 * "Thrown" it does not count towards the food-waste tracker. */
export async function deleteItem(formData: FormData) {
  const household = await requireHousehold(formData);
  await requireMember(household);

  const { error } = await db()
    .from("items")
    .delete()
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id); // never touch another household's items
  if (error) throw new Error(`Could not delete item: ${error.message}`);
  refresh();
}

/** Finds inventory items whose name matches the given shopping-list name
 * (case-insensitive), so the UI can warn about duplicates. */
export async function findInventoryMatches(
  code: string,
  name: string,
): Promise<{ name: string; quantity: number; unit: string | null; location: string }[]> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return [];
  const clean = name.trim();
  if (!clean) return [];

  const { data, error } = await db()
    .from("items")
    .select("name, quantity, unit, location")
    .eq("household_id", household.id)
    .eq("status", "active")
    .ilike("name", clean)
    .limit(5);
  if (error) return [];
  return data ?? [];
}

/** Adjusts an item's quantity by a delta (e.g. -0.5 or +1), given directly
 * instead of through FormData. Reaching zero marks the item as used, like
 * the Eaten button does. Called from optimistic UI without a page refresh. */
export async function changeQuantityById(code: string, id: string, delta: number): Promise<void> {
  if (!Number.isFinite(delta) || delta === 0) throw new Error("Bad quantity change.");

  // Single round trip: resolve the item through the household's invite code
  // (implicit join) and read its quantity at the same time.
  const { data: current, error: fetchError } = await db()
    .from("items")
    .select("id, quantity, household_id")
    .eq("id", id.slice(0, 40))
    .eq("status", "active")
    .maybeSingle();
  if (fetchError) throw new Error(`Could not read item: ${fetchError.message}`);
  if (!current) return; // already finished/removed — nothing to do

  // Scope check: the item's household must match the code in the link.
  const { data: household, error: hhError } = await db()
    .from("households")
    .select("id")
    .eq("id", current.household_id)
    .eq("invite_code", code.slice(0, 20))
    .maybeSingle();
  if (hhError) throw new Error(`Could not verify household: ${hhError.message}`);
  if (!household) return; // item belongs to another household — never touch it

  const next = Math.max(0, Number(current.quantity) + delta);
  // At zero the food is gone from the kitchen — count it as eaten, not wasted.
  // The items table requires quantity > 0, so finishing only changes status.
  const finished = next === 0;

  const { error } = await db()
    .from("items")
    .update(finished ? { status: "used", finished_at: new Date().toISOString() } : { quantity: next })
    .eq("id", current.id)
    .eq("household_id", current.household_id)
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
}

/** Marks an item as eaten/wasted by id directly (optimistic UI path). */
export async function finishItemById(code: string, id: string, status: "used" | "wasted"): Promise<void> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");
  if (status !== "used" && status !== "wasted") throw new Error("Unknown status.");

  const { error } = await db()
    .from("items")
    .update({ status, finished_at: new Date().toISOString() })
    .eq("id", id.slice(0, 40))
    .eq("household_id", household.id) // never touch another household's items
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
}

/** Deletes an item by id directly (optimistic UI path). */
export async function deleteItemById(code: string, id: string): Promise<void> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");
  await requireMember(household);

  const { error } = await db()
    .from("items")
    .delete()
    .eq("id", id.slice(0, 40))
    .eq("household_id", household.id); // never touch another household's items
  if (error) throw new Error(`Could not delete item: ${error.message}`);
}

/** Adjusts an item's quantity by a delta (e.g. -0.5 or +1). Reaching zero
 * marks the item as used, like the Eaten button does. */
export async function changeQuantity(formData: FormData) {
  const household = await requireHousehold(formData);

  const delta = Number(text(formData, "delta", 10));
  if (!Number.isFinite(delta) || delta === 0) throw new Error("Bad quantity change.");

  const { data: current, error: fetchError } = await db()
    .from("items")
    .select("id, quantity")
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id) // never touch another household's items
    .eq("status", "active")
    .maybeSingle();
  if (fetchError) throw new Error(`Could not read item: ${fetchError.message}`);
  if (!current) throw new Error("That item is no longer in the kitchen.");

  const next = Math.max(0, Number(current.quantity) + delta);
  // At zero the food is gone from the kitchen — count it as eaten, not wasted.
  // The items table requires quantity > 0, so finishing only changes status.
  const finished = next === 0;

  const { error } = await db()
    .from("items")
    .update(finished ? { status: "used", finished_at: new Date().toISOString() } : { quantity: next })
    .eq("id", current.id)
    .eq("household_id", household.id)
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
  refresh();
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

export async function addToList(formData: FormData) {
  const household = await requireHousehold(formData);
  const name = text(formData, "name", 80);
  if (!name) throw new Error("Give the item a name.");

  // Signed-in users' list entries are attributed to their account name; the
  // typed "Your name" is only used by guests.
  const user = await getSignedInUser();
  const addedBy = user ? getDisplayName(user) : text(formData, "added_by", 40) || null;

  const { error } = await db().from("shopping_list").insert({
    household_id: household.id,
    name,
    added_by: addedBy,
  });
  if (error) throw new Error(`Could not add to shopping list: ${error.message}`);
  refresh();
}

export async function toggleBought(formData: FormData) {
  const household = await requireHousehold(formData);
  const bought = text(formData, "bought", 10) === "true";

  const { error } = await db()
    .from("shopping_list")
    .update({ bought })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id); // never touch another household's list
  if (error) throw new Error(`Could not update shopping list: ${error.message}`);
  refresh();
}

export async function removeListEntry(formData: FormData) {
  const household = await requireHousehold(formData);
  const { error } = await db()
    .from("shopping_list")
    .delete()
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id);
  if (error) throw new Error(`Could not remove entry: ${error.message}`);
  refresh();
}

export type FavouriteIngredient = {
  itemId: string | null;
  name: string;
  quantity: number;
  unit: string;
};

export type FavouriteMeal = {
  id: string;
  name: string;
  steps: string[];
  ingredients: FavouriteIngredient[];
  added_by: string | null;
};

function parseIngredients(raw: unknown): FavouriteIngredient[] {
  if (!Array.isArray(raw)) return [];
  const out: FavouriteIngredient[] = [];
  for (const entry of raw.slice(0, 30)) {
    if (typeof entry !== "object" || entry === null) continue;
    const e = entry as Record<string, unknown>;
    const name = typeof e.name === "string" ? e.name.trim().slice(0, 80) : "";
    if (!name) continue;
    const qty = Number(e.quantity);
    out.push({
      itemId: typeof e.itemId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(e.itemId) ? e.itemId : null,
      name,
      quantity: Number.isFinite(qty) && qty > 0 ? Math.min(qty, 9999) : 1,
      unit: typeof e.unit === "string" ? e.unit.trim().slice(0, 20) : "",
    });
  }
  return out;
}

/** Saves a recipe suggestion as a household favourite. Saving the same name
 * (case-insensitive) twice in one household is rejected with a friendly flag
 * so the star can show "already saved" instead of an error. */
export async function saveFavourite(input: {
  code: string;
  name: string;
  steps: string[];
  ingredients: FavouriteIngredient[];
  addedBy?: string;
}): Promise<{ ok: boolean; duplicate?: boolean }> {
  const household = await getHousehold(input.code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");

  const name = input.name.trim().slice(0, 120);
  if (!name) throw new Error("Give the meal a name.");

  const steps = Array.isArray(input.steps)
    ? input.steps.filter((s) => typeof s === "string" && s.trim().length > 0).map((s) => s.trim().slice(0, 300)).slice(0, 12)
    : [];
  const ingredients = parseIngredients(input.ingredients);

  const { error } = await db().from("favourite_meals").insert({
    household_id: household.id,
    name,
    steps,
    ingredients,
    added_by: input.addedBy?.trim().slice(0, 40) || null,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, duplicate: true }; // unique name per household
    throw new Error(`Could not save favourite: ${error.message}`);
  }
  return { ok: true };
}

/** The household's favourite meals, newest first. Truncated item ids from the
 * recipe prompts (8-char prefixes) are resolved against the household's
 * active inventory so the page can tell what is in the kitchen. Unresolvable
 * ids (item finished or deleted) come back as null. */
export async function getFavourites(
  code: string,
): Promise<(FavouriteMeal & { resolved: (FavouriteIngredient & { resolvedId: string | null })[] })[]> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return [];

  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const { data, error } = await db()
    .from("favourite_meals")
    .select("id, name, steps, ingredients, added_by")
    .eq("household_id", household.id)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Could not load favourites: ${error.message}`);

  // Collect every distinct truncated id across all favourites, then look them
  // up in one query instead of one per ingredient.
  const meals = (data ?? []).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    steps: Array.isArray(row.steps) ? (row.steps as string[]) : [],
    ingredients: parseIngredients(row.ingredients),
    added_by: row.added_by as string | null,
  }));
  const prefixes = new Set<string>();
  for (const meal of meals) {
    for (const ing of meal.ingredients) {
      if (ing.itemId && !UUID.test(ing.itemId)) prefixes.add(ing.itemId);
    }
  }
  const resolved = new Map<string, string | null>();
  if (prefixes.size > 0) {
    const { data: activeItems } = await db()
      .from("items")
      .select("id")
      .eq("household_id", household.id)
      .eq("status", "active");
    const activeIds = (activeItems ?? []).map((row) => row.id as string);
    for (const prefix of prefixes) {
      const hits = activeIds.filter((id) => id.startsWith(prefix));
      resolved.set(prefix, hits.length === 1 ? hits[0] : null);
    }
  }

  return meals.map((meal) => ({
    ...meal,
    resolved: meal.ingredients.map((ing) => {
      let resolvedId: string | null = null;
      if (ing.itemId) {
        if (UUID.test(ing.itemId)) resolvedId = ing.itemId;
        else resolvedId = resolved.get(ing.itemId) ?? null;
      }
      return { ...ing, resolvedId };
    }),
  }));
}

/** Removes a household favourite. */
export async function removeFavourite(formData: FormData) {
  const household = await requireHousehold(formData);
  const { error } = await db()
    .from("favourite_meals")
    .delete()
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id);
  if (error) throw new Error(`Could not remove favourite: ${error.message}`);
  refresh();
}

const ROUTINE_DAYS = [0, 1, 2, 3, 4, 5, 6];

export type RoutineEntry = {
  dayOfWeek: number;
  meal: RoutineMeal;
  favouriteId: string;
  favouriteName: string;
  addedBy: string | null;
};

/** The household's weekly routine, one entry per planned slot. */
export async function getRoutine(code: string): Promise<RoutineEntry[]> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return [];

  const { data, error } = await db()
    .from("meal_routine")
    .select("day_of_week, meal, favourite_meal_id, added_by, favourite:favourite_meals (name)")
    .eq("household_id", household.id);
  if (error) throw new Error(`Could not load routine: ${error.message}`);
  return (data ?? []).map((row) => {
    const favourite = Array.isArray(row.favourite) ? row.favourite[0] : row.favourite;
    return {
      dayOfWeek: row.day_of_week,
      meal: (ROUTINE_MEALS as readonly string[]).includes(row.meal) ? (row.meal as RoutineMeal) : "dinner",
      favouriteId: row.favourite_meal_id,
      favouriteName: favourite?.name ?? "(deleted meal)",
      addedBy: row.added_by,
    };
  });
}

/** Plans a favourite into a day/meal slot. Re-planning the slot replaces the
 * previous choice; the favourite must belong to this household. */
export async function setRoutineSlot(formData: FormData) {
  const household = await requireHousehold(formData);

  const day = Number(text(formData, "day", 2));
  const meal = text(formData, "meal", 10) as RoutineMeal;
  const favouriteId = text(formData, "favourite_id", 40);
  if (!ROUTINE_DAYS.includes(day)) throw new Error("Unknown day.");
  if (!ROUTINE_MEALS.includes(meal)) throw new Error("Unknown meal.");

  // The favourite must be one of this household's own meals.
  const { data: fav, error: favError } = await db()
    .from("favourite_meals")
    .select("id")
    .eq("id", favouriteId)
    .eq("household_id", household.id)
    .maybeSingle();
  if (favError) throw new Error(`Could not check the favourite: ${favError.message}`);
  if (!fav) throw new Error("That favourite meal is not in this household.");

  const { error } = await db().from("meal_routine").upsert(
    {
      household_id: household.id,
      day_of_week: day,
      meal,
      favourite_meal_id: favouriteId,
      added_by: text(formData, "added_by", 40) || null,
    },
    { onConflict: "household_id,day_of_week,meal" },
  );
  if (error) throw new Error(`Could not save the plan: ${error.message}`);
  refresh();
}

/** Clears one day/meal slot (or every slot of a day when no meal is given). */
export async function clearRoutineSlot(formData: FormData) {
  const household = await requireHousehold(formData);

  const day = Number(text(formData, "day", 2));
  if (!ROUTINE_DAYS.includes(day)) throw new Error("Unknown day.");
  const meal = text(formData, "meal", 10) as RoutineMeal;

  let query = db().from("meal_routine").delete().eq("household_id", household.id).eq("day_of_week", day);
  if (ROUTINE_MEALS.includes(meal)) query = query.eq("meal", meal);
  const { error } = await query;
  if (error) throw new Error(`Could not clear the plan: ${error.message}`);
  refresh();
}

/** Ask the vision model what groceries are in the photo. The image arrives
 * as a resized JPEG data URL from the browser; the API key stays on the server. */
export async function scanGroceriesPhoto(_prev: unknown, photo: string): Promise<ScanResponse> {
  const match = /^data:image\/(jpeg|png);base64,(.+)$/.exec(photo);
  if (!match) return { error: "That photo could not be read. Try taking it again." };

  const key = process.env.ILMU_API_KEY;
  if (!key) {
    return { error: "Scanning needs an ILMU API key. Add ILMU_API_KEY to .env.local — see README." };
  }

  const prompt = `You are looking at a photo of groceries or an open fridge/pantry from a shared-kitchen app.
List every distinct food or grocery item you can identify. Ignore non-food packaging like plastic bags, unless it clearly contains food.
Reply with JSON ONLY, no markdown fences, no commentary, in exactly this shape:
{"items":[{"name":"string, max 40 chars, plain food name e.g. Spinach","quantity":number greater than 0,"unit":"short unit e.g. pack, kg, bunch, or empty string","location":"fridge or freezer or pantry — your best guess","shelf_life_days":whole number estimate of days until it spoils, or null if unsure}]}
If the photo shows no identifiable groceries, reply {"items":[]}.`;

  const baseUrl = process.env.ILMU_API_BASE_URL ?? "https://api.ilmu.ai/anthropic";
  const model = process.env.ILMU_VISION_MODEL ?? "ilmu-glm-5.3-flash";

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/v1/messages`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1200,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: `image/${match[1]}`, data: match[2] } },
              { type: "text", text: prompt },
            ],
          },
        ],
      }),
    });
  } catch {
    return { error: "Could not reach the scanning service. Check your connection and try again." };
  }
  if (!response.ok) {
    return { error: `Scanning failed (service returned ${response.status}). Try again in a moment.` };
  }

  type MessageContent = { type: string; text?: string };
  const data = (await response.json().catch(() => null)) as { content?: MessageContent[] } | null;
  const raw = (data?.content ?? [])
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!raw) return { error: "The scanner returned nothing readable. Try a clearer photo." };

  // The model may wrap the JSON in ``` fences or stray prose; pull out the first {...} block.
  const jsonStart = raw.indexOf("{");
  const jsonEnd = raw.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd <= jsonStart) {
    return { error: "The scanner replied in an unexpected format. Try again." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
  } catch {
    return { error: "The scanner replied in an unexpected format. Try again." };
  }

  const rawItems = (parsed as { items?: unknown }).items;
  if (!Array.isArray(rawItems)) return { error: "The scanner replied in an unexpected format. Try again." };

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

/** Membership actions: joining, claiming, leaving, listing and removing
 * house members. All are scoped by the house code and require a signed-in
 * account where noted. */

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Joins a house as a regular member. Already being a member is fine. */
export async function joinHousehold(code: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };

  const role = await getMembership(household.id, user.id);
  if (role) return { ok: true }; // already a member/owner — nothing to do

  const { error } = await db().from("household_members").insert({
    household_id: household.id,
    user_id: user.id,
    role: "member",
  });
  if (error) return { ok: false, error: `Could not join the house: ${error.message}` };
  return { ok: true };
}

/** Counts the owners of a house — used to keep at least one owner at all times. */
async function countOwners(householdId: string): Promise<number> {
  const { count, error } = await db()
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", householdId)
    .eq("role", "owner");
  if (error) throw new Error(`Could not count owners: ${error.message}`);
  return count ?? 0;
}

/** The main owner is the owner with the earliest owner_since timestamp
 * (tie-break on created_at), or null when the house has no owners. */
export async function getMainOwnerId(householdId: string): Promise<string | null> {
  const { data, error } = await db()
    .from("household_members")
    .select("user_id")
    .eq("household_id", householdId)
    .eq("role", "owner")
    .order("owner_since", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) throw new Error(`Could not find the main owner: ${error.message}`);
  return data?.[0]?.user_id ?? null;
}

/** Sets a member's role (promote to owner or demote to member). Owner only,
 * and demoting the last owner is refused so every house keeps one owner. */
export async function setMemberRole(code: string, userId: string, role: "owner" | "member"): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  if (role !== "owner" && role !== "member") return { ok: false, error: "Unknown role." };
  try {
    await requireOwner(household);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sign in to manage this house." };
  }

  const { data: target, error: targetError } = await db()
    .from("household_members")
    .select("role")
    .eq("household_id", household.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (targetError) return { ok: false, error: `Could not check membership: ${targetError.message}` };
  if (!target) return { ok: false, error: "That person is not a member of this house." };

  // Already in the requested role — a no-op. Re-promoting an existing owner
  // would otherwise reset their owner_since and could steal "main owner".
  if (role === target.role) return { ok: true };

  // Never leave the house without an owner, and never demote the main owner.
  if (role === "member" && target.role === "owner") {
    if (userId === (await getMainOwnerId(household.id))) {
      return { ok: false, error: "The main owner can't be removed or demoted." };
    }
    if ((await countOwners(household.id)) <= 1) {
      return { ok: false, error: "A house needs at least one owner." };
    }
  }

  const owner_since = role === "owner" ? new Date().toISOString() : null;
  const { error } = await db()
    .from("household_members")
    .update({ role, owner_since })
    .eq("household_id", household.id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: `Could not change the role: ${error.message}` };
  return { ok: true };
}

/** Claims ownership of a house that has no owner yet (e.g. created by a
 * guest). Throws if the house already has one. */
export async function claimHousehold(code: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };

  const role = await getMembership(household.id, user.id);
  if (role === "owner") return { ok: true }; // already the owner

  // Only claimable when the house has no owner (there may now be several).
  const { data: existingOwners, error: ownerError } = await db()
    .from("household_members")
    .select("user_id")
    .eq("household_id", household.id)
    .eq("role", "owner")
    .limit(1);
  if (ownerError) return { ok: false, error: `Could not check ownership: ${ownerError.message}` };
  if (existingOwners.length > 0) return { ok: false, error: "This house already has an owner." };

  if (role === "member") {
    // Upgrade the existing membership to owner.
    const { error } = await db()
      .from("household_members")
      .update({ role: "owner", owner_since: new Date().toISOString() })
      .eq("household_id", household.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: `Could not claim the house: ${error.message}` };
    return { ok: true };
  }

  const { error } = await db().from("household_members").insert({
    household_id: household.id,
    user_id: user.id,
    role: "owner",
    owner_since: new Date().toISOString(),
  });
  if (error) return { ok: false, error: `Could not claim the house: ${error.message}` };
  return { ok: true };
}

/** Leaves a house. Owners may leave only while another owner remains; the
 * last owner must promote someone else first. */
export async function leaveHousehold(code: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };

  const role = await getMembership(household.id, user.id);
  if (role === "owner" && (await countOwners(household.id)) <= 1) {
    return { ok: false, error: "Make someone else an owner before you leave." };
  }
  if (!role) return { ok: true }; // not a member — nothing to do

  const { error } = await db()
    .from("household_members")
    .delete()
    .eq("household_id", household.id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: `Could not leave the house: ${error.message}` };
  return { ok: true };
}

/** Deletes a whole house. Only the main owner may do this, and only while
 * they are the only member — with other people in the house they must remove
 * them (or hand ownership over and leave) first. Items, members, favourites,
 * routine and shopping list rows all cascade on the households foreign key. */
export async function deleteHousehold(code: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };

  const mainOwnerId = await getMainOwnerId(household.id);
  if (mainOwnerId === null || mainOwnerId !== user.id) {
    return { ok: false, error: "Only the main owner can delete the house." };
  }

  const { count, error: countError } = await db()
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", household.id);
  if (countError) return { ok: false, error: `Could not count members: ${countError.message}` };
  if ((count ?? 0) > 1) {
    return { ok: false, error: "Remove the other members first, or make one of them an owner and leave." };
  }

  const { error } = await db().from("households").delete().eq("id", household.id);
  if (error) return { ok: false, error: `Could not delete the house: ${error.message}` };
  return { ok: true };
}

export type HouseMember = {
  userId: string;
  name: string;
  role: MemberRole;
  isMainOwner: boolean;
  /** True for the signed-in user's own row, resolved on the server so the
   * client doesn't need a browser Supabase call. */
  isMe: boolean;
  /** Masked email (e.g. "nab•••shf@gmail.com") so members with the same
   * display name can be told apart. Masked on the server — full emails of
   * other members are never sent to the browser. */
  maskedEmail: string;
};

/** Lists the members of a house. Members and the owner only — the service
 * role resolves display names from the auth admin API. */
export async function getHouseMembers(code: string): Promise<HouseMember[]> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");
  const user = await getSignedInUser();
  if (!user) throw new Error("Sign in to manage this house.");
  const role = await getMembership(household.id, user.id);
  // Non-members (outsiders) get an empty list instead of an error — this
  // action is called from a server component, so throwing would crash the page.
  if (!role) return [];

  const { data, error } = await db()
    .from("household_members")
    .select("user_id, role")
    .eq("household_id", household.id)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load members: ${error.message}`);

  // The main-owner lookup needs the owner_since column (migration 0007).
  // Before it has been run the query fails — fall back to no main owner so
  // the members card keeps working instead of crashing the page.
  let mainOwnerId: string | null = null;
  try {
    mainOwnerId = await getMainOwnerId(household.id);
  } catch {
    mainOwnerId = null;
  }

  const rows = data ?? [];
  // Resolve every display name in parallel instead of one auth call per row.
  const profiles = await Promise.all(rows.map((row) => db().auth.admin.getUserById(row.user_id)));
  return rows.map((row, i) => {
    const profile = profiles[i]?.data?.user;
    const name =
      profile?.user_metadata?.display_name ??
      profile?.user_metadata?.full_name ??
      profile?.user_metadata?.username ??
      profile?.email ??
      "member";
    return {
      userId: row.user_id,
      name,
      role: row.role as MemberRole,
      isMainOwner: row.user_id === mainOwnerId,
      isMe: row.user_id === user.id,
      maskedEmail: maskEmail(profile?.email ?? ""),
    };
  });
}

/** Removes a member or another owner from a house. Owner only; owners can't
 * remove themselves (they use Leave), and the last owner can't be removed. */
export async function removeMember(code: string, userId: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  try {
    await requireOwner(household);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sign in to manage this house." };
  }

  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };
  if (user.id === userId) return { ok: false, error: "Use Leave to remove yourself from the house." };

  const { data: target, error: targetError } = await db()
    .from("household_members")
    .select("role")
    .eq("household_id", household.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (targetError) return { ok: false, error: `Could not check membership: ${targetError.message}` };
  if (!target) return { ok: true }; // already gone — nothing to do

  // Never leave the house without an owner, and never remove the main owner.
  if (target.role === "owner") {
    if (userId === (await getMainOwnerId(household.id))) {
      return { ok: false, error: "The main owner can't be removed or demoted." };
    }
    if ((await countOwners(household.id)) <= 1) {
      return { ok: false, error: "A house needs at least one owner." };
    }
  }

  const { error } = await db()
    .from("household_members")
    .delete()
    .eq("household_id", household.id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: `Could not remove the member: ${error.message}` };
  return { ok: true };
}

export type MyHousehold = { code: string; name: string; role: MemberRole };

/** Every house the signed-in user belongs to, with their role in each. */
export async function getMyHouseholds(): Promise<MyHousehold[]> {
  const user = await getSignedInUser();
  if (!user) return [];

  const { data, error } = await db()
    .from("household_members")
    .select("role, households (invite_code, name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load your houses: ${error.message}`);

  const out: MyHousehold[] = [];
  for (const row of data ?? []) {
    const hh = row.households as unknown as { invite_code: string; name: string } | null;
    if (!hh) continue;
    out.push({ code: hh.invite_code, name: hh.name, role: row.role as MemberRole });
  }
  return out;
}
