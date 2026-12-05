"use server";

/** Inventory actions: adding, editing, finishing (eaten/thrown) and deleting
 * kitchen items, plus quantity changes and the id-based optimistic-UI
 * variants. Every action re-checks the household code and never touches
 * another household's items. */

import { refresh } from "next/cache";
import { db } from "@/database/client";
import { LOCATIONS, type Location } from "@/lib/locations";
import { requireHousehold, getHousehold } from "@/database/household-lookup";
import { requireMember, getSignedInUser, getDisplayName } from "@/database/auth-server";
import { text } from "@/lib/formText";
import { getT } from "@/i18n/server";
import { parseAmount } from "@/lib/stock";

/** Called via useActionState, so it receives the previous form state and
 * returns the "Your name" value the form keeps for the next item. */
export async function addItem(_prev: { addedBy: string; error?: string } | null, formData: FormData): Promise<{ addedBy: string; error?: string }> {
  const household = await requireHousehold(formData);

  const name = text(formData, "name", 80);
  if (!name) return { addedBy: text(formData, "added_by", 40), error: (await getT())("err.nameSpaces") };

  // Signed-in users' items are attributed to their account name; the typed
  // "Your name" is only used by guests.
  const user = await getSignedInUser();
  const addedBy = user ? getDisplayName(user) : text(formData, "added_by", 40);

  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);

  const { error } = await db()
    .from("items")
    .insert({
      household_id: household.id,
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unit: text(formData, "unit", 20) || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      // An empty date means "no expiry" (rice, salt, cans). The Settings
      // default only pre-fills the date in the Add form.
      expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ? expiresOn : null,
      added_by: addedBy || null,
      low_stock_at: parseAmount(text(formData, "low_stock_at", 10)),
      price: parseAmount(text(formData, "price", 10)),
    });
  if (error) return { addedBy, error: `Could not add item: ${error.message}` };
  refresh();
  return { addedBy };
}

/** Edits an existing item's details. Only touches items still active in
 * this household. */
export async function editItem(formData: FormData) {
  const household = await requireHousehold(formData);
  await requireMember(household);

  const name = text(formData, "name", 80);
  if (!name) throw new Error((await getT())("err.itemName"));
  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);
  const unit = text(formData, "unit", 20);

  const { error } = await db()
    .from("items")
    .update({
      name,
      // 0 is allowed: the item stays on the shelf as "Out of stock".
      quantity: Number.isFinite(quantity) && quantity >= 0 ? quantity : 1,
      unit: unit || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ? expiresOn : null,
      low_stock_at: parseAmount(text(formData, "low_stock_at", 10)),
      price: parseAmount(text(formData, "price", 10)),
    })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id) // never touch another household's items
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
  refresh();
}

/** Adjusts an item's quantity by a delta (e.g. -0.5 or +1), given directly
 * instead of through FormData ("record usage"). The change is atomic in the
 * database and never goes below zero; at zero the item stays in the kitchen
 * as "Out of stock" so it can be suggested for the basket. Returns the new
 * quantity (null if the item is gone). */
export async function changeQuantityById(code: string, id: string, delta: number): Promise<number | null> {
  if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 10000) throw new Error((await getT())("err.badQty"));
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error((await getT())("err.household"));

  const { data, error } = await db().rpc("adjust_item_quantity", {
    p_item: id.slice(0, 40),
    p_household: household.id, // never touch another household's items
    p_delta: delta,
  });
  if (error) throw new Error(`Could not update item: ${error.message}`);
  return data == null ? null : Number(data);
}

/** Marks an item as eaten/wasted by id directly (optimistic UI path). */
export async function finishItemById(code: string, id: string, status: "used" | "wasted"): Promise<void> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error((await getT())("err.household"));
  if (status !== "used" && status !== "wasted") throw new Error((await getT())("err.unknownStatus"));

  const { error } = await db()
    .from("items")
    .update({ status, finished_at: new Date().toISOString() })
    .eq("id", id.slice(0, 40))
    .eq("household_id", household.id) // never touch another household's items
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
}

/** Deletes an item by id directly (optimistic UI path). */
export async function deleteItemById(code: string, id: string): Promise<void> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error((await getT())("err.household"));
  await requireMember(household);

  const { error } = await db()
    .from("items")
    .delete()
    .eq("id", id.slice(0, 40))
    .eq("household_id", household.id); // never touch another household's items
  if (error) throw new Error(`Could not delete item: ${error.message}`);
}
