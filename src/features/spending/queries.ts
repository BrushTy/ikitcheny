import "server-only";

/** Purchase history reads for the Spending page. Called by the spending
 * page via features/spending/queries re-exports or directly. */

import { db } from "@/database/client";

export type Purchase = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  /** RM paid for the whole line; null when no price was entered. */
  total: number | null;
  added_by: string | null;
  bought_at: string;
};

/** Purchases bought in [fromISO, toISO), newest first (shopping history). */
export async function getPurchases(householdId: string, fromISO: string, toISO: string): Promise<Purchase[]> {
  const { data, error } = await db()
    .from("purchases")
    .select("id, name, quantity, unit, total, added_by, bought_at")
    .eq("household_id", householdId)
    .gte("bought_at", fromISO)
    .lt("bought_at", toISO)
    .order("bought_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`Could not load shopping history: ${error.message}`);
  return (data ?? []).map((row) => ({
    ...row,
    quantity: Number(row.quantity),
    total: row.total == null ? null : Number(row.total),
  }));
}
