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

export type HistoryItem = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  location: Location;
  /** "used" = used up, "wasted" = thrown away. */
  status: "used" | "wasted";
  finished_at: string;
  /** Who used it up or threw it away (account name, or a guest's typed name). */
  finished_by: string | null;
  price: number | null;
};

/** Everything that left the kitchen recently: used up or thrown away, newest
 * first. This is the Kitchen history page's data (window of `days`, capped
 * so the page can't grow unbounded). */
export async function getKitchenHistory(householdId: string, days = 60): Promise<HistoryItem[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db()
    .from("items")
    .select("id, name, quantity, unit, location, status, finished_at, finished_by, price")
    .eq("household_id", householdId)
    .in("status", ["used", "wasted"])
    .gte("finished_at", since)
    .order("finished_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(`Could not load kitchen history: ${error.message}`);
  return (data ?? []).map((item) => ({
    ...item,
    status: item.status as "used" | "wasted",
    quantity: Number(item.quantity),
    price: item.price == null ? null : Number(item.price),
  }));
}

/** Last-30-days totals for the history page's summary: how many items were
 * used up, how many were thrown away, and the thrown-away share in percent
 * (null when nothing left the kitchen yet). */
export async function getKitchenSummary(householdId: string, days = 30): Promise<{ used: number; wasted: number; share: number | null }> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await db()
    .from("items")
    .select("status")
    .eq("household_id", householdId)
    .in("status", ["used", "wasted"])
    .gte("finished_at", since);
  if (error) throw new Error(`Could not load kitchen summary: ${error.message}`);
  const used = (data ?? []).filter((row) => row.status === "used").length;
  const wasted = (data ?? []).filter((row) => row.status === "wasted").length;
  return { used, wasted, share: used + wasted > 0 ? Math.round((wasted / (used + wasted)) * 100) : null };
}
