"use server";

/** Favourites actions: saving a recipe suggestion as a household favourite,
 * listing favourites (with truncated ingredient item ids resolved against
 * the current inventory) and removing them. */

import { refresh } from "next/cache";
import { db } from "@/database/client";
import { requireHousehold, getHousehold } from "@/database/household-lookup";
import { getT } from "@/i18n/server";
import { text } from "@/lib/formText";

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
  if (!household) throw new Error((await getT())("err.household"));

  const name = input.name.trim().slice(0, 120);
  if (!name) throw new Error((await getT())("err.mealName"));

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
