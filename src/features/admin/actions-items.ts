"use server";

/** Admin actions for kitchen items and the shopping list / favourites
 * panels: add, edit, finish (used/wasted), delete, admin basket entries.
 * Split from actions.ts by feature area. */

import { db } from "@/database/client";
import { LOCATIONS, type Location } from "@/lib/locations";
import { requireAdmin } from "@/database/auth-server";
import { text } from "@/lib/formText";
import { UUID, DATE, log, revalidateHouse, type AdminActionResult } from "./action-helpers";

/* --------------------- items / shopping / favourites ------------------ */

async function houseForItem(itemId: string): Promise<{ houseId: string; inviteCode: string | null } | null> {
  const { data, error } = await db()
    .from("items")
    .select("household_id, households (invite_code)")
    .eq("id", itemId)
    .maybeSingle();
  if (error || !data) return null;
  const hh = data.households as unknown as { invite_code: string } | { invite_code: string }[] | null;
  const inviteCode = Array.isArray(hh) ? (hh[0]?.invite_code ?? null) : (hh?.invite_code ?? null);
  return { houseId: data.household_id as string, inviteCode };
}

/** Adds an item to a house. */
export async function adminAddItem(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  if (!UUID.test(houseId)) return { ok: false, error: "Bad house id." };
  const name = text(formData, "name", 80);
  if (!name) return { ok: false, error: "Give the item a name." };
  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);

  const { data: house } = await db().from("households").select("invite_code").eq("id", houseId).maybeSingle();
  const { error } = await db().from("items").insert({
    household_id: houseId,
    name,
    quantity: Number.isInteger(quantity) && quantity >= 1 && quantity <= 999 ? quantity : 1,
    unit: text(formData, "unit", 20) || null,
    location: LOCATIONS.includes(location) ? location : "fridge",
    expires_on: DATE.test(expiresOn) ? expiresOn : null,
    added_by: "admin",
  });
  if (error) return { ok: false, error: `Could not add the item: ${error.message}` };
  log("add-item", houseId);
  revalidateHouse(houseId, (house?.invite_code as string) ?? null);
  return { ok: true };
}

/** Edits an active item: name, quantity, location, expiry. */
export async function adminEditItem(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const itemId = text(formData, "itemId", 40);
  if (!UUID.test(itemId)) return { ok: false, error: "Bad item id." };
  const name = text(formData, "name", 80);
  if (!name) return { ok: false, error: "Give the item a name." };
  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);

  const house = await houseForItem(itemId);
  if (!house) return { ok: false, error: "Item not found." };

  const { error } = await db()
    .from("items")
    .update({
      name,
      quantity: Number.isInteger(quantity) && quantity >= 1 && quantity <= 999 ? quantity : 1,
      unit: text(formData, "unit", 20) || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      expires_on: DATE.test(expiresOn) ? expiresOn : null,
    })
    .eq("id", itemId)
    .eq("household_id", house.houseId)
    .eq("status", "active");
  if (error) return { ok: false, error: `Could not update the item: ${error.message}` };
  log("edit-item", itemId);
  revalidateHouse(house.houseId, house.inviteCode);
  return { ok: true };
}

/** Marks an item eaten (used) or thrown away (wasted). */
export async function adminFinishItem(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const itemId = text(formData, "itemId", 40);
  const status = text(formData, "status", 10);
  if (!UUID.test(itemId)) return { ok: false, error: "Bad item id." };
  if (status !== "used" && status !== "wasted") return { ok: false, error: "Unknown status." };

  const house = await houseForItem(itemId);
  if (!house) return { ok: false, error: "Item not found." };

  const { error } = await db()
    .from("items")
    .update({ status, finished_at: new Date().toISOString() })
    .eq("id", itemId)
    .eq("household_id", house.houseId)
    .eq("status", "active");
  if (error) return { ok: false, error: `Could not finish the item: ${error.message}` };
  log(`finish-item-${status}`, itemId);
  revalidateHouse(house.houseId, house.inviteCode);
  return { ok: true };
}

/** Deletes an item row outright. */
export async function adminDeleteItem(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const itemId = text(formData, "itemId", 40);
  if (!UUID.test(itemId)) return { ok: false, error: "Bad item id." };

  const house = await houseForItem(itemId);
  if (!house) return { ok: true }; // already gone

  const { error } = await db().from("items").delete().eq("id", itemId).eq("household_id", house.houseId);
  if (error) return { ok: false, error: `Could not delete the item: ${error.message}` };
  log("delete-item", itemId);
  revalidateHouse(house.houseId, house.inviteCode);
  return { ok: true };
}

/* --------------------------- shopping list ---------------------------- */

/** Adds a shopping-list entry. */
export async function adminAddShoppingEntry(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  if (!UUID.test(houseId)) return { ok: false, error: "Bad house id." };
  const name = text(formData, "name", 80);
  if (!name) return { ok: false, error: "Give the entry a name." };

  const { data: house } = await db().from("households").select("invite_code").eq("id", houseId).maybeSingle();
  const { error } = await db().from("shopping_list").insert({
    household_id: houseId,
    name,
    added_by: "admin",
  });
  if (error) return { ok: false, error: `Could not add the entry: ${error.message}` };
  log("add-shopping-entry", houseId);
  revalidateHouse(houseId, (house?.invite_code as string) ?? null);
  return { ok: true };
}

/** Edits a shopping-list entry's name. */
export async function adminEditShoppingEntry(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const entryId = text(formData, "entryId", 40);
  if (!UUID.test(entryId)) return { ok: false, error: "Bad entry id." };
  const name = text(formData, "name", 80);
  if (!name) return { ok: false, error: "Give the entry a name." };

  const { data: entry, error: fetchError } = await db()
    .from("shopping_list")
    .select("household_id, households (invite_code)")
    .eq("id", entryId)
    .maybeSingle();
  if (fetchError) return { ok: false, error: `Could not read the entry: ${fetchError.message}` };
  if (!entry) return { ok: false, error: "Entry not found." };
  const hh = entry.households as unknown as { invite_code: string } | { invite_code: string }[] | null;
  const inviteCode = Array.isArray(hh) ? (hh[0]?.invite_code ?? null) : (hh?.invite_code ?? null);

  const { error } = await db()
    .from("shopping_list")
    .update({ name })
    .eq("id", entryId)
    .eq("household_id", entry.household_id as string);
  if (error) return { ok: false, error: `Could not update the entry: ${error.message}` };
  log("edit-shopping-entry", entryId);
  revalidateHouse(entry.household_id as string, inviteCode);
  return { ok: true };
}

/** Deletes a shopping-list entry. */
export async function adminDeleteShoppingEntry(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const entryId = text(formData, "entryId", 40);
  if (!UUID.test(entryId)) return { ok: false, error: "Bad entry id." };

  const { data: entry } = await db()
    .from("shopping_list")
    .select("household_id, households (invite_code)")
    .eq("id", entryId)
    .maybeSingle();
  if (!entry) return { ok: true }; // already gone
  const hh = entry.households as unknown as { invite_code: string } | { invite_code: string }[] | null;
  const inviteCode = Array.isArray(hh) ? (hh[0]?.invite_code ?? null) : (hh?.invite_code ?? null);

  const { error } = await db()
    .from("shopping_list")
    .delete()
    .eq("id", entryId)
    .eq("household_id", entry.household_id as string);
  if (error) return { ok: false, error: `Could not delete the entry: ${error.message}` };
  log("delete-shopping-entry", entryId);
  revalidateHouse(entry.household_id as string, inviteCode);
  return { ok: true };
}

/* ----------------- favourites / weekly routine ------------------------ */

/** Deletes a favourite meal (its routine rows cascade on the foreign key). */
export async function adminDeleteFavourite(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const favouriteId = text(formData, "favouriteId", 40);
  if (!UUID.test(favouriteId)) return { ok: false, error: "Bad favourite id." };

  const { data: fav } = await db()
    .from("favourite_meals")
    .select("household_id, households (invite_code)")
    .eq("id", favouriteId)
    .maybeSingle();
  if (!fav) return { ok: true }; // already gone
  const hh = fav.households as unknown as { invite_code: string } | { invite_code: string }[] | null;
  const inviteCode = Array.isArray(hh) ? (hh[0]?.invite_code ?? null) : (hh?.invite_code ?? null);

  const { error } = await db().from("favourite_meals").delete().eq("id", favouriteId).eq("household_id", fav.household_id as string);
  if (error) return { ok: false, error: `Could not delete the favourite: ${error.message}` };
  log("delete-favourite", favouriteId);
  revalidateHouse(fav.household_id as string, inviteCode);
  return { ok: true };
}

/** Clears one weekly-routine slot. */
export async function adminClearRoutineSlot(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  if (!UUID.test(houseId)) return { ok: false, error: "Bad house id." };
  const day = Number(text(formData, "day", 2));
  const meal = text(formData, "meal", 10);
  if (!Number.isInteger(day) || day < 0 || day > 6) return { ok: false, error: "Unknown day." };
  if (!["breakfast", "lunch", "dinner", "snack"].includes(meal)) return { ok: false, error: "Unknown meal." };

  const { data: house } = await db().from("households").select("invite_code").eq("id", houseId).maybeSingle();
  const { error } = await db()
    .from("meal_routine")
    .delete()
    .eq("household_id", houseId)
    .eq("day_of_week", day)
    .eq("meal", meal);
  if (error) return { ok: false, error: `Could not clear the slot: ${error.message}` };
  log("clear-routine-slot", houseId);
  revalidateHouse(houseId, (house?.invite_code as string) ?? null);
  return { ok: true };
}
