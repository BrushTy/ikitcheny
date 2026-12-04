"use server";

/** Admin CRUD actions. Every action calls `await requireAdmin()` as its
 * FIRST line — before touching the form — and validates all client input
 * afterwards. Writes go through the service-role db() on the server only.
 * Each write logs `[admin] <action> <target id>` to the server console (no
 * emails, no names). */

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/database/client";
import { LOCATIONS, type Location } from "@/database/queries";
import { isAdmin, requireAdmin } from "@/database/auth-server";
import { text } from "@/lib/formText";

/** Does the signed-in user belong to ADMIN_EMAILS? The allowlist itself
 * never leaves the server; only this boolean crosses to the browser. */
export async function checkIsAdmin(): Promise<boolean> {
  return isAdmin();
}

export type AdminActionResult = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NAME = (value: string) => {
  const clean = value.trim().slice(0, 60);
  return clean.length >= 1 && clean.length <= 60 ? clean : null;
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ["owner", "member"] as const;
type Role = (typeof ROLES)[number];

function log(action: string, targetId: string) {
  console.log(`[admin] ${action} ${targetId}`);
}

/** The ADMIN_EMAILS allowlist (lower-cased). Local copy because admin action
 * rules (e.g. "can't delete an admin") need it server-side. */
function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

function revalidateHouse(houseId: string, inviteCode?: string | null) {
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/houses");
  revalidatePath(`/admin/houses/${houseId}`);
  if (inviteCode) revalidatePath(`/h/${inviteCode}`);
}

function revalidateUser(userId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/houses");
}

/* ------------------------------- users -------------------------------- */

/** Edits a user's display name (stored in auth user_metadata). */
export async function adminUpdateUserName(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const userId = text(formData, "userId", 40);
  if (!UUID.test(userId)) return { ok: false, error: "Bad user id." };
  const name = NAME(text(formData, "name", 60));
  if (!name) return { ok: false, error: "Name must be 1–60 characters." };

  // Preserve the other metadata fields; write both keys the app reads.
  const { data: current, error: fetchError } = await db().auth.admin.getUserById(userId);
  if (fetchError) return { ok: false, error: `Could not read user: ${fetchError.message}` };
  const metadata = { ...(current?.user?.user_metadata ?? {}), display_name: name, full_name: name, name };

  const { error } = await db().auth.admin.updateUserById(userId, { user_metadata: metadata });
  if (error) return { ok: false, error: `Could not update the name: ${error.message}` };
  log("update-user-name", userId);
  revalidateUser(userId);
  return { ok: true };
}

/** Adds an existing user to a house as member or owner. */
export async function adminAddMember(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  const email = text(formData, "email", 100).toLowerCase();
  const role = text(formData, "role", 10) as Role;
  if (!UUID.test(houseId)) return { ok: false, error: "Bad house id." };
  if (!EMAIL.test(email)) return { ok: false, error: "Enter a valid email." };
  if (!ROLES.includes(role)) return { ok: false, error: "Unknown role." };

  // Look the user up by email through the paged admin API.
  const userId = await findUserIdByEmail(email);
  if (!userId) return { ok: false, error: "No account with that email." };

  const { data: existing } = await db()
    .from("household_members")
    .select("user_id")
    .eq("household_id", houseId)
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) return { ok: false, error: "That user is already in this house." };

  const { error } = await db().from("household_members").insert({
    household_id: houseId,
    user_id: userId,
    role,
    ...(role === "owner" ? { owner_since: new Date().toISOString() } : {}),
  });
  if (error) return { ok: false, error: `Could not add the member: ${error.message}` };
  log("add-member", `${houseId}/${userId}`);
  revalidateHouse(houseId);
  return { ok: true };
}

/** Changes a member's role. Refuses to leave the house without an owner. */
export async function adminSetMemberRole(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  const userId = text(formData, "userId", 40);
  const role = text(formData, "role", 10) as Role;
  if (!UUID.test(houseId) || !UUID.test(userId)) return { ok: false, error: "Bad id." };
  if (!ROLES.includes(role)) return { ok: false, error: "Unknown role." };

  const { data: target, error: targetError } = await db()
    .from("household_members")
    .select("role")
    .eq("household_id", houseId)
    .eq("user_id", userId)
    .maybeSingle();
  if (targetError) return { ok: false, error: `Could not check membership: ${targetError.message}` };
  if (!target) return { ok: false, error: "That user is not a member of this house." };
  if (role === target.role) return { ok: true };

  if (role === "member") {
    // Never leave a house without an owner.
    const { count: owners, error: ownersError } = await db()
      .from("household_members")
      .select("user_id", { count: "exact", head: true })
      .eq("household_id", houseId)
      .eq("role", "owner");
    if (ownersError) return { ok: false, error: `Could not count owners: ${ownersError.message}` };
    if (target.role === "owner" && (owners ?? 0) <= 1) {
      return { ok: false, error: "A house needs at least one owner." };
    }
  }

  const owner_since = role === "owner" ? new Date().toISOString() : null;
  const { error } = await db()
    .from("household_members")
    .update({ role, owner_since })
    .eq("household_id", houseId)
    .eq("user_id", userId);
  if (error) return { ok: false, error: `Could not change the role: ${error.message}` };
  log("set-member-role", `${houseId}/${userId}`);
  revalidateHouse(houseId);
  return { ok: true };
}

/** Removes a user from a house. Refuses to leave the house without an owner. */
export async function adminRemoveMember(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  const userId = text(formData, "userId", 40);
  if (!UUID.test(houseId) || !UUID.test(userId)) return { ok: false, error: "Bad id." };

  const { data: target, error: targetError } = await db()
    .from("household_members")
    .select("role")
    .eq("household_id", houseId)
    .eq("user_id", userId)
    .maybeSingle();
  if (targetError) return { ok: false, error: `Could not check membership: ${targetError.message}` };
  if (!target) return { ok: true }; // already gone — nothing to do

  if (target.role === "owner") {
    const { count: owners, error: ownersError } = await db()
      .from("household_members")
      .select("user_id", { count: "exact", head: true })
      .eq("household_id", houseId)
      .eq("role", "owner");
    if (ownersError) return { ok: false, error: `Could not count owners: ${ownersError.message}` };
    if ((owners ?? 0) <= 1) return { ok: false, error: "A house needs at least one owner." };
  }

  const { error } = await db()
    .from("household_members")
    .delete()
    .eq("household_id", houseId)
    .eq("user_id", userId);
  if (error) return { ok: false, error: `Could not remove the member: ${error.message}` };
  log("remove-member", `${houseId}/${userId}`);
  revalidateHouse(houseId);
  revalidateUser(userId);
  return { ok: true };
}

/** Deletes an auth account and its memberships. Blocked for the current
 * admin and for anyone on the ADMIN_EMAILS allowlist. Blocked while the user
 * is the only owner of any house. */
export async function adminDeleteUser(formData: FormData): Promise<AdminActionResult> {
  const admin = await requireAdmin();
  const userId = text(formData, "userId", 40);
  if (!UUID.test(userId)) return { ok: false, error: "Bad user id." };
  if (userId === admin.id) return { ok: false, error: "You can't delete your own account." };

  const { data: target, error: fetchError } = await db().auth.admin.getUserById(userId);
  if (fetchError) return { ok: false, error: `Could not read user: ${fetchError.message}` };
  if (!target?.user) return { ok: true }; // already gone
  if (adminEmails().includes((target.user.email ?? "").trim().toLowerCase())) {
    return { ok: false, error: "Admin accounts can't be deleted." };
  }

  // Which houses would lose their only owner?
  const { data: memberships, error: memberError } = await db()
    .from("household_members")
    .select("household_id, role")
    .eq("user_id", userId);
  if (memberError) return { ok: false, error: `Could not load memberships: ${memberError.message}` };

  const ownerHouseIds = (memberships ?? [])
    .filter((row) => row.role === "owner")
    .map((row) => row.household_id as string);
  const soleOwnerHouses: string[] = [];
  for (const houseId of ownerHouseIds) {
    const { count } = await db()
      .from("household_members")
      .select("user_id", { count: "exact", head: true })
      .eq("household_id", houseId)
      .eq("role", "owner");
    if ((count ?? 0) <= 1) {
      const { data: house } = await db().from("households").select("name").eq("id", houseId).maybeSingle();
      soleOwnerHouses.push((house?.name as string) ?? houseId);
    }
  }
  if (soleOwnerHouses.length > 0) {
    return {
      ok: false,
      error: `This user is the only owner of: ${soleOwnerHouses.join(", ")}. Make someone else an owner first.`,
    };
  }

  const { error } = await db().auth.admin.deleteUser(userId);
  if (error) return { ok: false, error: `Could not delete the account: ${error.message}` };
  log("delete-user", userId);
  revalidateUser(userId);
  revalidatePath("/admin/houses");
  return { ok: true };
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  let page = 1;
  const perPage = 200;
  for (;;) {
    const { data, error } = await db().auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`Could not list users: ${error.message}`);
    const match = data.users.find((user) => (user.email ?? "").trim().toLowerCase() === email);
    if (match) return match.id;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

/* ------------------------------- houses ------------------------------- */

/** Creates a house owned by the given existing user. Generates the invite
 * code the same way createHousehold does (9 random bytes, base64url). */
export async function adminCreateHouse(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const name = NAME(text(formData, "name", 60));
  if (!name) return { ok: false, error: "House name must be 1–60 characters." };
  const email = text(formData, "ownerEmail", 100).toLowerCase();
  if (!EMAIL.test(email)) return { ok: false, error: "Pick a main owner by email." };

  const ownerId = await findUserIdByEmail(email);
  if (!ownerId) return { ok: false, error: "No account with that email." };

  const inviteCode = randomBytes(9).toString("base64url"); // 12 characters
  const { data: house, error } = await db()
    .from("households")
    .insert({ name, invite_code: inviteCode })
    .select("id")
    .single();
  if (error) return { ok: false, error: `Could not create the house: ${error.message}` };

  const { error: memberError } = await db().from("household_members").insert({
    household_id: house.id,
    user_id: ownerId,
    role: "owner",
    owner_since: new Date().toISOString(),
  });
  if (memberError) {
    // Don't leave an orphan house behind.
    await db().from("households").delete().eq("id", house.id);
    return { ok: false, error: `Could not set the owner: ${memberError.message}` };
  }
  log("create-house", house.id);
  revalidateHouse(house.id);
  return { ok: true };
}

/** Renames a house. */
export async function adminRenameHouse(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  if (!UUID.test(houseId)) return { ok: false, error: "Bad house id." };
  const name = NAME(text(formData, "name", 60));
  if (!name) return { ok: false, error: "House name must be 1–60 characters." };

  const { data: house } = await db().from("households").select("invite_code").eq("id", houseId).maybeSingle();
  const { error } = await db().from("households").update({ name }).eq("id", houseId);
  if (error) return { ok: false, error: `Could not rename the house: ${error.message}` };
  log("rename-house", houseId);
  revalidateHouse(houseId, (house?.invite_code as string) ?? null);
  return { ok: true };
}

/** Rotates a house's invite link exactly like resetInviteCode: a new 12-char
 * code plus a new recovery code, old link dies immediately. */
export async function adminResetInviteLink(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  if (!UUID.test(houseId)) return { ok: false, error: "Bad house id." };

  const inviteCode = randomBytes(9).toString("base64url"); // 12 chars
  const recoveryCode = randomBytes(6).toString("base64url"); // 8 chars
  const { error } = await db()
    .from("households")
    .update({ invite_code: inviteCode, recovery_code: recoveryCode })
    .eq("id", houseId);
  if (error) return { ok: false, error: `Could not reset the link: ${error.message}` };
  log("reset-invite-link", houseId);
  revalidateHouse(houseId, inviteCode);
  return { ok: true };
}

/** Deletes a house and everything in it (items, shopping list, favourites,
 * routine and memberships cascade on the households foreign key). */
export async function adminDeleteHouse(formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const houseId = text(formData, "houseId", 40);
  if (!UUID.test(houseId)) return { ok: false, error: "Bad house id." };

  const { data: house } = await db()
    .from("households")
    .select("id, name, invite_code")
    .eq("id", houseId)
    .maybeSingle();
  if (!house) return { ok: true }; // already gone

  const { error } = await db().from("households").delete().eq("id", houseId);
  if (error) return { ok: false, error: `Could not delete the house: ${error.message}` };
  log("delete-house", houseId);
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/houses");
  revalidatePath(`/h/${house.invite_code as string}`);
  return { ok: true };
}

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
