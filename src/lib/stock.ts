/** Stock levels and units shared by server and client code. */

/** In stock / running low / out of stock, from quantity and threshold. */
export type StockLevel = "in" | "low" | "out";

export function stockLevel(item: { quantity: number; low_stock_at?: number | null }): StockLevel {
  const quantity = Number(item.quantity);
  if (quantity <= 0) return "out";
  if (item.low_stock_at != null && quantity <= Number(item.low_stock_at)) return "low";
  return "in";
}

/** Suggested units (free text is still allowed). */
export const UNIT_SUGGESTIONS = ["pcs", "kg", "g", "l", "ml", "pack", "bottle", "can"] as const;

/** Parses a non-negative number from form text; returns null when empty or invalid. */
export function parseAmount(value: string, max = 100000): number | null {
  if (!value.trim()) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > max) return null;
  return Math.round(number * 100) / 100;
}

/** RM 12.50 */
export function formatRM(value: number): string {
  return `RM ${value.toFixed(2)}`;
}

/** Unit words that just mean "how many" (3 eggs, 2 pcs, 1 piece). */
const COUNT_UNITS = new Set(["", "1", "x", "pc", "pcs", "piece", "unit", "item", "whole"]);
/** Base unit and factor for weights and volumes, so 500 g can come off 2 kg. */
const MEASURES: Record<string, [string, number]> = {
  g: ["g", 1], gram: ["g", 1], gm: ["g", 1],
  kg: ["g", 1000], kilo: ["g", 1000], kilogram: ["g", 1000],
  ml: ["ml", 1], millilitre: ["ml", 1], milliliter: ["ml", 1],
  l: ["ml", 1000], litre: ["ml", 1000], liter: ["ml", 1000],
};
/** Tiny amounts taken from a jar or bottle: they don't use a whole one up. */
const SMALL_MEASURES = new Set(["tsp", "teaspoon", "tbsp", "tablespoon", "pinch", "dash", "drop", "sprig", "leaf", "leave", "clove", "splash"]);

/** "Pieces" → "piece", "bunches" → "bunch", "Tbsp." → "tbsp". */
function normalUnit(unit: string | null | undefined): string {
  let u = (unit ?? "").trim().toLowerCase().replace(/\.$/, "");
  if (/(ch|sh|x|ss)es$/.test(u)) u = u.slice(0, -2);
  else if (u.length > 2 && u.endsWith("s") && !u.endsWith("ss")) u = u.slice(0, -1);
  return COUNT_UNITS.has(u) ? "" : u;
}

/** How much of a kitchen item a recipe uses, in the kitchen's own unit.
 * - Same unit (or g↔kg, ml↔l): the exact amount, and a real shortfall can
 *   be worked out.
 * - Different units the app can't convert (500 g of chicken from "1 bowl"):
 *   one of the kitchen's units is used up, or none for a spoonful from a
 *   jar. No shortfall is guessed: "499 bowl short" made no sense. */
/**
 * How much of a kitchen item one cooking session uses, and whether the
 * recipe and kitchen units are comparable:
 * - Same unit (or g↔kg, ml↔l): the exact amount, and a real shortfall can
 *   be worked out.
 * - Different units the app can't convert (500 g of chicken from "1 bowl"):
 *   one of the kitchen's units is used up, or none for a spoonful from a
 *   jar. No shortfall is guessed: "499 bowl short" made no sense. */
export function recipeUsage(
  recipeQuantity: number,
  recipeUnit: string,
  kitchenUnit: string | null,
): { use: number; comparable: boolean } {
  const r = normalUnit(recipeUnit);
  const k = normalUnit(kitchenUnit);
  if (r === k) return { use: recipeQuantity, comparable: true };
  const rm = MEASURES[r];
  const km = MEASURES[k];
  if (rm && km && rm[0] === km[0]) {
    return { use: Math.round(((recipeQuantity * rm[1]) / km[1]) * 1000) / 1000, comparable: true };
  }
  return { use: SMALL_MEASURES.has(r) ? 0 : 1, comparable: false };
}
