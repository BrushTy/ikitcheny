"use server";

/** Shopping list actions: adding entries, ticking them bought/unbought,
 * removing them, and "Got it" — which marks an entry bought and puts the
 * item into the kitchen. Duplicate-name lookups help the form warn about
 * items already on the shelf. */

import { refresh } from "next/cache";
import { db } from "@/database/client";
import { requireHousehold, getHousehold, LOCATIONS, type Location } from "@/database/queries";
import { getSignedInUser, getDisplayName } from "@/database/auth-server";
import { addDays, todayISO } from "@/lib/dates";
import { text } from "@/lib/formText";

export async function addToList(formData: FormData) {
  const household = await requireHousehold(formData);
  const name = text(formData, "name", 80);
  if (!name) throw new Error("Give the item a name.");

  // Signed-in users' list entries are attributed to their account name; the
  // typed "Your name" is only used by guests.
  const user = await getSignedInUser();
  const addedBy = user ? getDisplayName(user) : text(formData, "added_by", 40) || null;

  const { error } = await db().from("shopping_list").insert({
    household_id: household.id,
    name,
    added_by: addedBy,
  });
  if (error) throw new Error(`Could not add to shopping list: ${error.message}`);
  refresh();
}

export async function toggleBought(formData: FormData) {
  const household = await requireHousehold(formData);
  const bought = text(formData, "bought", 10) === "true";

  const { error } = await db()
    .from("shopping_list")
    .update({ bought })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id); // never touch another household's list
  if (error) throw new Error(`Could not update shopping list: ${error.message}`);
  refresh();
}

export async function removeListEntry(formData: FormData) {
  const household = await requireHousehold(formData);
  const { error } = await db()
    .from("shopping_list")
    .delete()
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id);
  if (error) throw new Error(`Could not remove entry: ${error.message}`);
  refresh();
}

/** Removes every ticked-off entry from the list (showcase "Clear ticked
 * items"). Only this household's rows are touched. */
export async function clearBought(formData: FormData) {
  const household = await requireHousehold(formData);
  const { error } = await db()
    .from("shopping_list")
    .delete()
    .eq("household_id", household.id)
    .eq("bought", true);
  if (error) throw new Error(`Could not clear ticked items: ${error.message}`);
  refresh();
}

/** "Got it" on the shopping list: marks the entry bought and adds the item
 * to the kitchen (quantity 1, same buyer). */
export async function buyListEntry(formData: FormData): Promise<void> {
  const household = await requireHousehold(formData);
  const name = text(formData, "name", 80);
  const id = text(formData, "id", 40);
  const location = text(formData, "location", 10) as Location;
  if (!name) throw new Error("Missing item name.");

  const { error: itemError } = await db().from("items").insert({
    household_id: household.id,
    name,
    quantity: 1,
    location: LOCATIONS.includes(location) ? location : "fridge",
    expires_on: addDays(todayISO(), 5), // same default as AddItemForm
    added_by: text(formData, "added_by", 40) || null,
  });
  if (itemError) throw new Error(`Could not add to kitchen: ${itemError.message}`);

  const { error: boughtError } = await db()
    .from("shopping_list")
    .update({ bought: true })
    .eq("id", id)
    .eq("household_id", household.id);
  if (boughtError) throw new Error(`Could not update shopping list: ${boughtError.message}`);
  refresh();
}

/** Finds inventory items whose name matches the given shopping-list name
 * (case-insensitive), so the UI can warn about duplicates. */
export async function findInventoryMatches(
  code: string,
  name: string,
): Promise<{ name: string; quantity: number; unit: string | null; location: string }[]> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return [];
  const clean = name.trim();
  if (!clean) return [];

  const { data, error } = await db()
    .from("items")
    .select("name, quantity, unit, location")
    .eq("household_id", household.id)
    .eq("status", "active")
    .ilike("name", clean)
    .limit(5);
  if (error) return [];
  return data ?? [];
}
