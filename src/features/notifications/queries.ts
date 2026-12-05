import "server-only";

/** "Kitchen news" reads: what recently arrived in the kitchen, for the
 * bell's "Just added" section. Called by the house layout which streams
 * the bell's data. */

import { db } from "@/database/client";

export type StockEvent = {
  /** Unique per event: new items and restocks can share an item id. */
  key: string;
  name: string;
  location: string | null;
  by: string | null;
  at: string;
  kind: "added" | "restocked";
};

/**
 * What arrived in the kitchen in the last `days` days: brand-new items
 * ("added") and basket ticks that topped an existing item up ("restocked").
 * Newest first, capped at 20. Own additions are filtered out by the bell
 * component, not here, because "who" matters to the UI. Never throws —
 * the bell is a side panel and a failed read shows no news instead of an
 * error page. */
export async function getRecentStock(householdId: string, days: number): Promise<StockEvent[]> {
  const sinceISO = new Date(Date.now() - days * 86_400_000).toISOString();
  const [items, restocks] = await Promise.all([
    db()
      .from("items")
      .select("id, name, location, added_by, created_at")
      .eq("household_id", householdId)
      .eq("status", "active")
      .gte("created_at", sinceISO)
      .order("created_at", { ascending: false })
      .limit(20),
    db()
      .from("purchases")
      .select("id, name, added_by, bought_at, item_id")
      .eq("household_id", householdId)
      .not("item_id", "is", null)
      .gte("bought_at", sinceISO)
      .order("bought_at", { ascending: false })
      .limit(20),
  ]);
  // A side panel: never take the page down over it.
  if (items.error || restocks.error) {
    console.error("Could not load recent stock:", items.error?.message ?? restocks.error?.message);
    return [];
  }
  const events: StockEvent[] = [
    ...(items.data ?? []).map((row) => ({
      key: `add:${row.id}`,
      name: row.name,
      location: row.location,
      by: row.added_by,
      at: row.created_at,
      kind: "added" as const,
    })),
    ...(restocks.data ?? []).map((row) => ({
      key: `restock:${row.id}`,
      name: row.name,
      location: null,
      by: row.added_by,
      at: row.bought_at,
      kind: "restocked" as const,
    })),
  ];
  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20);
}
