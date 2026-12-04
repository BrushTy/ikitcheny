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
