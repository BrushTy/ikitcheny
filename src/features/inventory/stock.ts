import "server-only";

/** The one helper every stock change goes through (quantity steppers,
 * basket ticks, cooked recipes): adjusts an active item's quantity atomically
 * via the adjust_item_quantity RPC, and keeps the kitchen list and the
 * Kitchen history in step:
 * - a decrement that lands on 0 finishes the item (status 'used', finished_at
 *   and finished_by set) so it moves to history instead of lingering as
 *   "Out of stock";
 * - an increment targeting a finished 'used' item (e.g. a "buy again" basket
 *   tick after it ran out) brings it back: status 'active' with quantity
 *   delta, finished_at/finished_by cleared. 'wasted' items are never revived
 *   — buying a thrown-away thing creates a new item row instead. */

import { db } from "@/database/client";
import { addDays, todayISO } from "@/lib/dates";

export type StockChange = {
  householdId: string;
  itemId: string;
  /** Signed amount: negative to use stock, positive to restock. */
  delta: number;
  /** Display name of whoever made the change (used as finished_by when the
   * item runs out); null for guests without a typed name. */
  by?: string | null;
};

/** Applies the change and returns the new quantity, or null when the item
 * isn't (or is no longer) active in that household. */
export async function changeStock({ householdId, itemId, delta, by = null }: StockChange): Promise<number | null> {
  const { data, error } = await db().rpc("adjust_item_quantity", {
    p_item: itemId,
    p_household: householdId,
    p_delta: delta,
  });
  if (error) throw new Error(`Could not update item: ${error.message}`);
  if (data == null) {
    // The RPC only returns a row for an active item. A positive delta on a
    // finished 'used' item means "buy it again": reactivate it. Anything else
    // (item gone, or it was thrown away) has nothing to change.
    if (delta > 0) return reactivate(householdId, itemId, delta);
    return null;
  }

  const quantity = Number(data);
  if (delta < 0 && quantity <= 0) {
    // Used up: off the kitchen list, into the history.
    const { error: finishError } = await db()
      .from("items")
      .update({ status: "used", finished_at: new Date().toISOString(), finished_by: by })
      .eq("id", itemId)
      .eq("household_id", householdId) // never touch another household's items
      .eq("status", "active");
    if (finishError) throw new Error(`Could not update item: ${finishError.message}`);
  }
  return quantity;
}

/** Brings a used-up item back with the freshly bought quantity. Only 'used'
 * rows are revived; a second household can't own the same row, and a
 * concurrently-reactivated row just gets the quantity topped up to delta. */
async function reactivate(householdId: string, itemId: string, quantity: number): Promise<number | null> {
  // The old expiry belongs to the batch that ran out. A dated item gets the
  // same fresh default as a basket buy (today + 5 days) if its old date is
  // past; undated things (rice, salt) stay undated.
  const { data: old } = await db()
    .from("items")
    .select("expires_on")
    .eq("id", itemId)
    .eq("household_id", householdId)
    .maybeSingle();
  const today = todayISO();
  const expires_on =
    old?.expires_on && old.expires_on < today ? addDays(today, 5) : (old?.expires_on ?? null);
  const { data, error } = await db()
    .from("items")
    .update({ status: "active", quantity, expires_on, finished_at: null, finished_by: null })
    .eq("id", itemId)
    .eq("household_id", householdId)
    .eq("status", "used")
    .select("quantity")
    .maybeSingle();
  if (error) throw new Error(`Could not update item: ${error.message}`);
  return data ? Number(data.quantity) : null;
}
