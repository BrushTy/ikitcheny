"use server";

/** Inventory actions: adding, editing, finishing (eaten/thrown) and deleting
 * kitchen items, plus quantity changes and the id-based optimistic-UI
 * variants. Every action re-checks the household code and never touches
 * another household's items. */

import { refresh } from "next/cache";
import { db } from "@/database/client";
import { requireHousehold, getHousehold, LOCATIONS, type Location } from "@/database/queries";
import { requireMember, getSignedInUser, getDisplayName } from "@/database/auth-server";
import { getKitchenPrefs } from "@/lib/getKitchenPrefs";
import { addDays, todayISO } from "@/lib/dates";
import { text } from "@/lib/formText";

/** Called via useActionState, so it receives the previous form state and
 * returns the "Your name" value the form keeps for the next item. */
export async function addItem(_prev: { addedBy: string; error?: string } | null, formData: FormData): Promise<{ addedBy: string; error?: string }> {
  const household = await requireHousehold(formData);

  const name = text(formData, "name", 80);
  if (!name) return { addedBy: text(formData, "added_by", 40), error: "Give the item a name — spaces only don't count." };

  // Signed-in users' items are attributed to their account name; the typed
  // "Your name" is only used by guests.
  const user = await getSignedInUser();
  const addedBy = user ? getDisplayName(user) : text(formData, "added_by", 40);

  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);

  // No date typed? Fall back to the signed-in user's default expiry
  // ("New items expire after N days" in Settings); guests keep 5.
  const prefs = await getKitchenPrefs();
  const resolvedExpiry = /^\d{4}-\d{2}-\d{2}$/.test(expiresOn)
    ? expiresOn
    : addDays(todayISO(), prefs.defaultExpiryDays);

  const { error } = await db()
    .from("items")
    .insert({
      household_id: household.id,
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unit: text(formData, "unit", 20) || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      expires_on: resolvedExpiry,
      added_by: addedBy || null,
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
  if (!name) throw new Error("Give the item a name.");
  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);
  const unit = text(formData, "unit", 20);

  const { error } = await db()
    .from("items")
    .update({
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unit: unit || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ? expiresOn : null,
    })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id) // never touch another household's items
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
  refresh();
}

/** Adjusts an item's quantity by a delta (e.g. -0.5 or +1), given directly
 * instead of through FormData. Reaching zero marks the item as used, like
 * the Eaten button does. Called from optimistic UI without a page refresh. */
export async function changeQuantityById(code: string, id: string, delta: number): Promise<void> {
  if (!Number.isFinite(delta) || delta === 0) throw new Error("Bad quantity change.");

  // Single round trip: resolve the item through the household's invite code
  // (implicit join) and read its quantity at the same time.
  const { data: current, error: fetchError } = await db()
    .from("items")
    .select("id, quantity, household_id")
    .eq("id", id.slice(0, 40))
    .eq("status", "active")
    .maybeSingle();
  if (fetchError) throw new Error(`Could not read item: ${fetchError.message}`);
  if (!current) return; // already finished/removed — nothing to do

  // Scope check: the item's household must match the code in the link.
  const { data: household, error: hhError } = await db()
    .from("households")
    .select("id")
    .eq("id", current.household_id)
    .eq("invite_code", code.slice(0, 20))
    .maybeSingle();
  if (hhError) throw new Error(`Could not verify household: ${hhError.message}`);
  if (!household) return; // item belongs to another household — never touch it

  const next = Math.max(0, Number(current.quantity) + delta);
  // At zero the food is gone from the kitchen — count it as eaten, not wasted.
  // The items table requires quantity > 0, so finishing only changes status.
  const finished = next === 0;

  const { error } = await db()
    .from("items")
    .update(finished ? { status: "used", finished_at: new Date().toISOString() } : { quantity: next })
    .eq("id", current.id)
    .eq("household_id", current.household_id)
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
}

/** Marks an item as eaten/wasted by id directly (optimistic UI path). */
export async function finishItemById(code: string, id: string, status: "used" | "wasted"): Promise<void> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");
  if (status !== "used" && status !== "wasted") throw new Error("Unknown status.");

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
  if (!household) throw new Error("Household not found. Check your link.");
  await requireMember(household);

  const { error } = await db()
    .from("items")
    .delete()
    .eq("id", id.slice(0, 40))
    .eq("household_id", household.id); // never touch another household's items
  if (error) throw new Error(`Could not delete item: ${error.message}`);
}
