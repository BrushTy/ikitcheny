import "server-only";

/** Shopping basket reads: the list itself and Miso's restock suggestions
 * (low/out-of-stock items not already in the basket or snoozed). Called by
 * the shopping page and the shopping actions. */

import { cache } from "react";
import { db } from "@/database/client";
import { getActiveItems } from "@/features/inventory/queries";
import { stockLevel, type StockLevel } from "@/lib/stock";

export type ShoppingEntry = {
  id: string;
  name: string;
  added_by: string | null;
  bought: boolean;
  quantity: number;
  unit: string | null;
  /** Estimated price per unit in RM. */
  price: number | null;
  /** The kitchen item this entry refills (set for "buy again" entries). */
  item_id: string | null;
  /** What was actually paid for the ticked entry (purchases.total), so the
   * basket can offer "Add price" only on rows that don't have it yet. */
  total: number | null;
};

/** The household's shopping list, to-buy first, oldest first. cache()
 * dedupes repeated reads within one request. */
export const getShoppingList = cache(async function getShoppingList(
  householdId: string,
): Promise<ShoppingEntry[]> {
  const { data, error } = await db()
    .from("shopping_list")
    .select("id, name, added_by, bought, quantity, unit, price, item_id, purchases(total)")
    .eq("household_id", householdId)
    .order("bought", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load shopping list: ${error.message}`);
  return (data ?? []).map((entry) => ({
    ...entry,
    quantity: Number(entry.quantity),
    price: entry.price == null ? null : Number(entry.price),
    // The purchase is created on tick and removed on untick, so at most one.
    total: Array.isArray(entry.purchases) && entry.purchases[0]?.total != null ? Number(entry.purchases[0].total) : null,
  }));
});

/** Name key used for restock preferences and duplicate checks. */
export function nameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80);
}

export type RestockSuggestion = {
  itemId: string;
  name: string;
  quantity: number;
  unit: string | null;
  price: number | null;
  level: Exclude<StockLevel, "in">;
};

/** How far back a used-up item stays suggested for the basket. */
const USED_WINDOW_DAYS = 14;

/** Low-stock / out-of-stock kitchen items worth buying again, plus items
 * used up (ran out) in the last 14 days: skips ones already waiting in the
 * basket, ones snoozed with "Not now" and ones marked "Don't buy again",
 * and skips a used-up item when an active one with the same name exists.
 * Never adds anything by itself — the user decides. */
export async function getRestockSuggestions(householdId: string): Promise<RestockSuggestion[]> {
  const usedSince = new Date(Date.now() - USED_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const [items, used, entries, prefs] = await Promise.all([
    getActiveItems(householdId),
    db()
      .from("items")
      .select("id, name, quantity, unit, price, finished_at")
      .eq("household_id", householdId)
      .eq("status", "used")
      .gte("finished_at", usedSince)
      .order("finished_at", { ascending: false })
      .limit(50),
    getShoppingList(householdId),
    db().from("restock_prefs").select("name_key, state, snooze_until").eq("household_id", householdId),
  ]);
  if (prefs.error) throw new Error(`Could not load restock choices: ${prefs.error.message}`);
  if (used.error) throw new Error(`Could not load used items: ${used.error.message}`);

  const now = Date.now();
  const hidden = new Set(
    (prefs.data ?? [])
      .filter((pref) => pref.state === "never" || (pref.snooze_until && Date.parse(pref.snooze_until) > now))
      .map((pref) => pref.name_key),
  );
  const open = entries.filter((entry) => !entry.bought);
  const openIds = new Set(open.map((entry) => entry.item_id).filter(Boolean));
  const openNames = new Set(open.map((entry) => nameKey(entry.name)));
  const activeNames = new Set(items.map((item) => nameKey(item.name)));

  const seen = new Set<string>();
  const suggestions: RestockSuggestion[] = [];
  const push = (item: { id: string; name: string; quantity: number; unit: string | null; price: number | null }, level: "low" | "out") => {
    const key = nameKey(item.name);
    if (hidden.has(key) || openIds.has(item.id) || openNames.has(key) || seen.has(key)) return;
    seen.add(key);
    suggestions.push({ itemId: item.id, name: item.name, quantity: item.quantity, unit: item.unit, price: item.price, level });
  };

  for (const item of items) {
    const level = stockLevel(item);
    if (level === "in") continue;
    push(item, level);
  }
  // Used up recently (quantity 0 at the time it finished): suggest buying
  // again unless the kitchen already has something with the same name.
  for (const item of used.data ?? []) {
    if (activeNames.has(nameKey(item.name))) continue;
    push(item, "out");
  }
  // Out of stock first, then running low.
  return suggestions.sort((a, b) => (a.level === b.level ? 0 : a.level === "out" ? -1 : 1));
}
