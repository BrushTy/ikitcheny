"use server";

/** Shopping list actions: adding entries, ticking them bought/unbought,
 * removing them, and "Got it" — which marks an entry bought and puts the
 * item into the kitchen. Duplicate-name lookups help the form warn about
 * items already on the shelf. */

import { refresh } from "next/cache";
import { db } from "@/database/client";
import { requireHousehold, getHousehold, nameKey, LOCATIONS, type Location } from "@/database/queries";
import { parseAmount } from "@/lib/stock";
import { getSignedInUser, getDisplayName } from "@/database/auth-server";
import { addDays, todayISO } from "@/lib/dates";
import { getT } from "@/i18n/server";
import { text } from "@/lib/formText";

/** Adds something to the basket. If the same thing is already waiting in
 * the basket, its quantity goes up instead of adding a duplicate row. */
export async function addToList(formData: FormData) {
  const household = await requireHousehold(formData);
  const name = text(formData, "name", 80);
  if (!name) throw new Error((await getT())("err.itemName"));
  const quantity = parseAmount(text(formData, "quantity", 10)) || 1;

  // Signed-in users' list entries are attributed to their account name; the
  // typed "Your name" is only used by guests.
  const user = await getSignedInUser();
  const addedBy = user ? getDisplayName(user) : text(formData, "added_by", 40) || null;

  const { data: open, error: openError } = await db()
    .from("shopping_list")
    .select("id, name, quantity")
    .eq("household_id", household.id)
    .eq("bought", false);
  if (openError) throw new Error(`Could not read shopping list: ${openError.message}`);
  const existing = (open ?? []).find((entry) => nameKey(entry.name) === nameKey(name));
  if (existing) {
    const { error } = await db()
      .from("shopping_list")
      .update({ quantity: Number(existing.quantity) + quantity })
      .eq("id", existing.id)
      .eq("household_id", household.id);
    if (error) throw new Error(`Could not update shopping list: ${error.message}`);
    refresh();
    return;
  }

  const { error } = await db().from("shopping_list").insert({
    household_id: household.id,
    name,
    added_by: addedBy,
    quantity,
    unit: text(formData, "unit", 20) || null,
    price: parseAmount(text(formData, "price", 10)),
  });
  if (error) throw new Error(`Could not add to shopping list: ${error.message}`);
  refresh();
}

/** Edits a basket entry's quantity and estimated price per unit. */
export async function updateListEntry(formData: FormData) {
  const household = await requireHousehold(formData);
  const quantity = parseAmount(text(formData, "quantity", 10));
  if (quantity == null || quantity <= 0) throw new Error((await getT())("err.qtyPositive"));
  const { error } = await db()
    .from("shopping_list")
    .update({ quantity, price: parseAmount(text(formData, "price", 10)) })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id);
  if (error) throw new Error(`Could not update shopping list: ${error.message}`);
  refresh();
}

/** Flips one entry's bought flag, only if it isn't already in that state,
 * and keeps the kitchen and spending history in step:
 * - bought: records a purchase (price x quantity) and, for "buy again"
 *   entries, tops the kitchen item back up;
 * - unticked: removes that purchase and takes the stock back off (never
 *   below zero).
 * Nothing is ever bought automatically; this only runs when someone ticks. */
async function setBought(householdId: string, id: string, bought: boolean, addedBy: string | null) {
  const { data: changed, error } = await db()
    .from("shopping_list")
    .update({ bought })
    .eq("id", id)
    .eq("household_id", householdId) // never touch another household's list
    .eq("bought", !bought) // no-op if someone else already ticked it
    .select("id, name, quantity, unit, price, item_id")
    .maybeSingle();
  if (error) throw new Error(`Could not update shopping list: ${error.message}`);
  if (!changed) return null;

  const quantity = Number(changed.quantity);
  if (bought) {
    const { error: purchaseError } = await db().from("purchases").insert({
      household_id: householdId,
      list_entry_id: changed.id,
      item_id: changed.item_id,
      name: changed.name,
      quantity,
      unit: changed.unit,
      total: changed.price == null ? null : Math.round(Number(changed.price) * quantity * 100) / 100,
      added_by: addedBy,
    });
    // 23505 = already recorded (double tap); anything else is a real error.
    if (purchaseError && purchaseError.code !== "23505") {
      throw new Error(`Could not record purchase: ${purchaseError.message}`);
    }
  } else {
    await db().from("purchases").delete().eq("household_id", householdId).eq("list_entry_id", changed.id);
  }
  if (changed.item_id) {
    await db().rpc("adjust_item_quantity", {
      p_item: changed.item_id,
      p_household: householdId,
      p_delta: bought ? quantity : -quantity,
    });
  }
  return changed;
}

export async function toggleBought(formData: FormData) {
  const household = await requireHousehold(formData);
  const user = await getSignedInUser();
  await setBought(
    household.id,
    text(formData, "id", 40),
    text(formData, "bought", 10) === "true",
    user ? getDisplayName(user) : null,
  );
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
 * items"). Purchases stay in the spending history. */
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

/** Empties the whole basket (ticked and not). Purchases stay in history. */
export async function clearBasket(formData: FormData) {
  const household = await requireHousehold(formData);
  const { error } = await db().from("shopping_list").delete().eq("household_id", household.id);
  if (error) throw new Error(`Could not clear basket: ${error.message}`);
  refresh();
}

/** "Buy" on a basket entry that isn't linked to a kitchen item: marks it
 * bought (recording the purchase) and puts it on the chosen shelf. If the
 * kitchen already has an item with that name in that spot, it's topped up
 * instead of duplicated. */
export async function buyListEntry(formData: FormData): Promise<void> {
  const household = await requireHousehold(formData);
  const id = text(formData, "id", 40);
  const location = text(formData, "location", 10) as Location;
  const spot = LOCATIONS.includes(location) ? location : "fridge";
  const user = await getSignedInUser();
  const buyer = user ? getDisplayName(user) : text(formData, "added_by", 40) || null;

  const entry = await setBought(household.id, id, true, buyer);
  if (!entry || entry.item_id) {
    refresh(); // already bought, or a "buy again" entry (restocked by setBought)
    return;
  }

  const quantity = Number(entry.quantity);
  const { data: match } = await db()
    .from("items")
    .select("id")
    .eq("household_id", household.id)
    .eq("status", "active")
    .eq("location", spot)
    .ilike("name", entry.name)
    .limit(1)
    .maybeSingle();
  if (match) {
    await db().rpc("adjust_item_quantity", { p_item: match.id, p_household: household.id, p_delta: quantity });
  } else {
    const { error: itemError } = await db().from("items").insert({
      household_id: household.id,
      name: entry.name,
      quantity,
      unit: entry.unit,
      price: entry.price,
      location: spot,
      expires_on: addDays(todayISO(), 5), // same default as AddItemForm
      added_by: buyer,
    });
    if (itemError) throw new Error(`Could not add to kitchen: ${itemError.message}`);
  }
  refresh();
}

/** Low-stock suggestion → "Add to basket". Links the entry to the kitchen
 * item so ticking it later tops that item back up. */
export async function addRestockToBasket(code: string, itemId: string): Promise<void> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error((await getT())("err.household"));
  const { data: item, error: itemError } = await db()
    .from("items")
    .select("id, name, unit, price")
    .eq("id", itemId.slice(0, 40))
    .eq("household_id", household.id)
    .eq("status", "active")
    .maybeSingle();
  if (itemError) throw new Error(`Could not read item: ${itemError.message}`);
  if (!item) return;

  const user = await getSignedInUser();
  const { error } = await db().from("shopping_list").insert({
    household_id: household.id,
    name: item.name,
    added_by: user ? getDisplayName(user) : null,
    quantity: 1,
    unit: item.unit,
    price: item.price,
    item_id: item.id,
  });
  // 23505 = it's already waiting in the basket; nothing to do.
  if (error && error.code !== "23505") throw new Error(`Could not add to basket: ${error.message}`);
  await db().from("restock_prefs").delete().eq("household_id", household.id).eq("name_key", nameKey(item.name));
  refresh();
}

/** Low-stock suggestion → "Not now" (hidden for 3 days) or "Don't buy
 * again" (hidden until the item is bought again from the basket). */
export async function setRestockChoice(code: string, name: string, choice: "snoozed" | "never"): Promise<void> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error((await getT())("err.household"));
  if (choice !== "snoozed" && choice !== "never") throw new Error((await getT())("err.unknownChoice"));
  const key = nameKey(name);
  if (!key) return;
  const { error } = await db().from("restock_prefs").upsert({
    household_id: household.id,
    name_key: key,
    state: choice,
    snooze_until: choice === "snoozed" ? new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(`Could not save your choice: ${error.message}`);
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
