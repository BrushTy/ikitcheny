"use server";

/** Admin actions for users: rename, add to a house, change role, remove
 * from a house, delete the account. Split from actions.ts by feature area. */

import { revalidatePath } from "next/cache";
import { db } from "@/database/client";
import { requireAdmin } from "@/database/auth-server";
import { log, adminEmails, UUID, NAME, EMAIL, ROLES, revalidateUser, revalidateHouse, type AdminActionResult, type Role } from "./action-helpers";
import { text } from "@/lib/formText";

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
