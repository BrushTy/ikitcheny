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
};

/** The household's shopping list, to-buy first, oldest first. cache()
 * dedupes repeated reads within one request. */
export const getShoppingList = cache(async function getShoppingList(
  householdId: string,
): Promise<ShoppingEntry[]> {
  const { data, error } = await db()
    .from("shopping_list")
    .select("id, name, added_by, bought, quantity, unit, price, item_id")
    .eq("household_id", householdId)
    .order("bought", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load shopping list: ${error.message}`);
  return (data ?? []).map((entry) => ({
    ...entry,
    quantity: Number(entry.quantity),
    price: entry.price == null ? null : Number(entry.price),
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

/** Low-stock / out-of-stock kitchen items worth buying again: skips items
 * already waiting in the basket, ones snoozed with "Not now" and ones marked
 * "Don't buy again". Never adds anything by itself — the user decides. */
export async function getRestockSuggestions(householdId: string): Promise<RestockSuggestion[]> {
  const [items, entries, prefs] = await Promise.all([
    getActiveItems(householdId),
    getShoppingList(householdId),
    db().from("restock_prefs").select("name_key, state, snooze_until").eq("household_id", householdId),
  ]);
  if (prefs.error) throw new Error(`Could not load restock choices: ${prefs.error.message}`);

  const now = Date.now();
  const hidden = new Set(
    (prefs.data ?? [])
      .filter((pref) => pref.state === "never" || (pref.snooze_until && Date.parse(pref.snooze_until) > now))
      .map((pref) => pref.name_key),
  );
  const open = entries.filter((entry) => !entry.bought);
  const openIds = new Set(open.map((entry) => entry.item_id).filter(Boolean));
  const openNames = new Set(open.map((entry) => nameKey(entry.name)));

  const seen = new Set<string>();
  const suggestions: RestockSuggestion[] = [];
  for (const item of items) {
    const level = stockLevel(item);
    if (level === "in") continue;
    const key = nameKey(item.name);
    if (hidden.has(key) || openIds.has(item.id) || openNames.has(key) || seen.has(key)) continue;
    seen.add(key);
    suggestions.push({ itemId: item.id, name: item.name, quantity: item.quantity, unit: item.unit, price: item.price, level });
  }
  // Out of stock first, then running low.
  return suggestions.sort((a, b) => (a.level === b.level ? 0 : a.level === "out" ? -1 : 1));
}
