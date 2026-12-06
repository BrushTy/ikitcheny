"use server";

/** Spending actions: recording what was actually paid for basket purchases.
 * Called by the PurchasePrice component on the Spending page. */

import { refresh } from "next/cache";
import { db } from "@/database/client";
import { getHousehold } from "@/database/household-lookup";
import { parseAmount } from "@/lib/stock";
import { getT } from "@/i18n/server";

/** Spending tracker: set (or clear) what was actually paid for a purchase.
 * An empty value clears it. Only purchases of this household are touched. */
export async function setPurchaseTotal(code: string, purchaseId: string, value: string): Promise<{ error?: string }> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { error: (await getT())("err.household") };
  if (!/^[0-9a-f-]{36}$/i.test(purchaseId)) return { error: (await getT())("err.purchase") };
  const trimmed = value.trim().replace(/^rm\s*/i, "");
  const total = trimmed ? parseAmount(trimmed, 100000) : null;
  if (trimmed && total === null) return { error: (await getT())("err.amount") };
  const { data, error } = await db()
    .from("purchases")
    .update({ total })
    .eq("id", purchaseId)
    .eq("household_id", household.id) // never touch another household's purchases
    .select("id");
  if (error) return { error: `Could not save the price: ${error.message}` };
  if (!data || data.length === 0) return { error: (await getT())("err.purchase") };
  refresh();
  return {};
}

/** "What did you pay?" prompt on a ticked basket row: finds the purchase the
 * tick just recorded (household + list entry) and stores its total. Same
 * validation as setPurchaseTotal. */
export async function setPurchaseTotalByEntry(code: string, listEntryId: string, value: string): Promise<{ error?: string }> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { error: (await getT())("err.household") };
  if (!/^[0-9a-f-]{36}$/i.test(listEntryId)) return { error: (await getT())("err.purchase") };
  const trimmed = value.trim().replace(/^rm\s*/i, "");
  const total = trimmed ? parseAmount(trimmed, 100000) : null;
  if (trimmed && total === null) return { error: (await getT())("err.amount") };
  const { data, error } = await db()
    .from("purchases")
    .update({ total })
    .eq("household_id", household.id) // never touch another household's purchases
    .eq("list_entry_id", listEntryId)
    .select("id");
  if (error) return { error: `Could not save the price: ${error.message}` };
  if (!data || data.length === 0) return { error: (await getT())("err.purchase") };
  refresh();
  return {};
}
