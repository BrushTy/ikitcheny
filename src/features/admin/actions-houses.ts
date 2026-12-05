"use server";

/** Admin actions for houses: create, rename, reset invite link, delete.
 * Split from actions.ts by feature area. */

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { db } from "@/database/client";
import { requireAdmin } from "@/database/auth-server";
import { NAME, log, revalidateHouse, type AdminActionResult } from "./action-helpers";
import { text } from "@/lib/formText";
import { UUID, EMAIL } from "./action-helpers";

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

/** Looks a user up by email (admin house creation takes an email). */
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
