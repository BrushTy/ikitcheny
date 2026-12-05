import "server-only";

/** Kitchen item reads: the active item list for the board and the eaten /
 * wasted counts for the home dashboard. Called by the kitchen page, the
 * home page and inventory actions. */

import { cache } from "react";
import { db } from "@/database/client";
import type { Location } from "@/lib/locations";

export type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  location: Location;
  expires_on: string | null;
  added_by: string | null;
  /** Low-stock threshold: at or below this the item counts as running low. */
  low_stock_at: number | null;
  /** Estimated price per unit in RM (used for basket totals). */
  price: number | null;
};

/** Items still in the kitchen, soonest expiry first (undated items last).
 * cache() dedupes repeated reads within one request. */
export const getActiveItems = cache(async function getActiveItems(
  householdId: string,
): Promise<Item[]> {
  const { data, error } = await db()
    .from("items")
    .select("id, name, quantity, unit, location, expires_on, added_by, low_stock_at, price")
    .eq("household_id", householdId)
    .eq("status", "active")
    .order("expires_on", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load items: ${error.message}`);
  return (data ?? []).map((item) => ({
    ...item,
    quantity: Number(item.quantity),
    low_stock_at: item.low_stock_at == null ? null : Number(item.low_stock_at),
    price: item.price == null ? null : Number(item.price),
  }));
});

/** How many items were eaten vs thrown away, for the waste tracker. */
export async function getFinishedCounts(householdId: string): Promise<{ used: number; wasted: number }> {
  const count = async (status: "used" | "wasted") => {
    const { count, error } = await db()
      .from("items")
      .select("id", { count: "exact", head: true })
      .eq("household_id", householdId)
      .eq("status", status);
    if (error) throw new Error(`Could not count items: ${error.message}`);
    return count ?? 0;
  };
  const [used, wasted] = await Promise.all([count("used"), count("wasted")]);
  return { used, wasted };
}
