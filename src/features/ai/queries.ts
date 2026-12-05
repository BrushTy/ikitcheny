import "server-only";

/** Cook history reads for the Recipes page. Called by the recipes page; a
 * missing cook_log table degrades to an empty list instead of an error. */

import { db } from "@/database/client";

export type CookLogEntry = {
  id: string;
  recipe_name: string;
  cooked_by: string | null;
  cooked_at: string;
  steps: string[];
  ingredients: { itemId: string | null; name: string; quantity: number; unit: string }[];
};

/** The household's most recent cooks, newest first (cook history). */
export async function getCookHistory(householdId: string, limit = 30): Promise<CookLogEntry[]> {
  const { data, error } = await db()
    .from("cook_log")
    .select("id, recipe_name, recipe, cooked_by, cooked_at")
    .eq("household_id", householdId)
    .order("cooked_at", { ascending: false })
    .limit(limit);
  // History is a side panel: never take the Recipes page down over it.
  if (error) {
    console.error(`Could not load cook history: ${error.message}`);
    return [];
  }
  return (data ?? []).map((row) => {
    const recipe = (row.recipe ?? {}) as { steps?: unknown; ingredients?: unknown };
    return {
      id: row.id,
      recipe_name: row.recipe_name,
      cooked_by: row.cooked_by,
      cooked_at: row.cooked_at,
      steps: Array.isArray(recipe.steps) ? recipe.steps.filter((step): step is string => typeof step === "string") : [],
      ingredients: Array.isArray(recipe.ingredients) ? (recipe.ingredients as CookLogEntry["ingredients"]) : [],
    };
  });
}
