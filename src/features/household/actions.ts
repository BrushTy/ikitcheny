"use server";

/** Household actions: creating, joining, claiming and leaving houses,
 * deleting a house, and invite/recovery-code management (rotate link,
 * lookup by recovery code). All are scoped by the house code and require a
 * signed-in account where noted. */

import { randomBytes } from "node:crypto";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "@/database/client";
import { getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership, requireOwner, type MemberRole } from "@/database/auth-server";

export type ActionResult = { ok: true } | { ok: false; error: string };

export type MyHousehold = { code: string; name: string; role: MemberRole };

export async function createHousehold(formData: FormData) {
  function text(field: string, max: number): string {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  }
  const name = text("name", 80) || "Our house";
  const inviteCode = randomBytes(9).toString("base64url"); // 12 characters
  const { data: house, error } = await db().from("households").insert({ name, invite_code: inviteCode }).select("id").single();
  if (error) throw new Error(`Could not create household: ${error.message}`);

  // Signed-in creators become the owner; guests create unowned houses that
  // can be claimed later.
  const user = await getSignedInUser();
  if (user) {
    const { error: memberError } = await db().from("household_members").insert({
      household_id: house.id,
      user_id: user.id,
      role: "owner",
      owner_since: new Date().toISOString(),
    });
    if (memberError) throw new Error(`Could not set up ownership: ${memberError.message}`);
  }

  redirect(`/h/${inviteCode}`);
}

/** Joins a house as a regular member. Already being a member is fine. */
export async function joinHousehold(code: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };

  const role = await getMembership(household.id, user.id);
  if (role) return { ok: true }; // already a member/owner — nothing to do

  const { error } = await db().from("household_members").insert({
    household_id: household.id,
    user_id: user.id,
    role: "member",
  });
  if (error) return { ok: false, error: `Could not join the house: ${error.message}` };
  return { ok: true };
}

/** The main owner is the owner with the earliest owner_since timestamp
 * (tie-break on created_at), or null when the house has no owners. */
export async function getMainOwnerId(householdId: string): Promise<string | null> {
  const { data, error } = await db()
    .from("household_members")
    .select("user_id")
    .eq("household_id", householdId)
    .eq("role", "owner")
    .order("owner_since", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) throw new Error(`Could not find the main owner: ${error.message}`);
  return data?.[0]?.user_id ?? null;
}

/** Claims ownership of a house that has no owner yet (e.g. created by a
 * guest). Throws if the house already has one. */
export async function claimHousehold(code: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };

  const role = await getMembership(household.id, user.id);
  if (role === "owner") return { ok: true }; // already the owner

  // Only claimable when the house has no owner (there may now be several).
  const { data: existingOwners, error: ownerError } = await db()
    .from("household_members")
    .select("user_id")
    .eq("household_id", household.id)
    .eq("role", "owner")
    .limit(1);
  if (ownerError) return { ok: false, error: `Could not check ownership: ${ownerError.message}` };
  if (existingOwners.length > 0) return { ok: false, error: "This house already has an owner." };

  if (role === "member") {
    // Upgrade the existing membership to owner.
    const { error } = await db()
      .from("household_members")
      .update({ role: "owner", owner_since: new Date().toISOString() })
      .eq("household_id", household.id)
      .eq("user_id", user.id);
    if (error) return { ok: false, error: `Could not claim the house: ${error.message}` };
    return { ok: true };
  }

  const { error } = await db().from("household_members").insert({
    household_id: household.id,
    user_id: user.id,
    role: "owner",
    owner_since: new Date().toISOString(),
  });
  if (error) return { ok: false, error: `Could not claim the house: ${error.message}` };
  return { ok: true };
}

/** Counts the owners of a house — used to keep at least one owner at all times. */
async function countOwners(householdId: string): Promise<number> {
  const { count, error } = await db()
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", householdId)
    .eq("role", "owner");
  if (error) throw new Error(`Could not count owners: ${error.message}`);
  return count ?? 0;
}

/** Leaves a house. Owners may leave only while another owner remains; the
 * last owner must promote someone else first. */
export async function leaveHousehold(code: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };

  const role = await getMembership(household.id, user.id);
  if (role === "owner" && (await countOwners(household.id)) <= 1) {
    return { ok: false, error: "Make someone else an owner before you leave." };
  }
  if (!role) return { ok: true }; // not a member — nothing to do

  const { error } = await db()
    .from("household_members")
    .delete()
    .eq("household_id", household.id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: `Could not leave the house: ${error.message}` };
  return { ok: true };
}

/** Deletes a whole house. Only the main owner may do this, and only while
 * they are the only member — with other people in the house they must remove
 * them (or hand ownership over and leave) first. Items, members, favourites,
 * routine and shopping list rows all cascade on the households foreign key. */
export async function deleteHousehold(code: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };

  const mainOwnerId = await getMainOwnerId(household.id);
  if (mainOwnerId === null || mainOwnerId !== user.id) {
    return { ok: false, error: "Only the main owner can delete the house." };
  }

  const { count, error: countError } = await db()
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", household.id);
  if (countError) return { ok: false, error: `Could not count members: ${countError.message}` };
  if ((count ?? 0) > 1) {
    return { ok: false, error: "Remove the other members first, or make one of them an owner and leave." };
  }

  const { error } = await db().from("households").delete().eq("id", household.id);
  if (error) return { ok: false, error: `Could not delete the house: ${error.message}` };
  return { ok: true };
}

/** Every house the signed-in user belongs to, with their role in each. This
 * is a read helper (used by the top bar, pages and YourHouses), not an
 * action, so React cache() dedupes it within one request. */
export const getMyHouseholds = cache(async function getMyHouseholds(): Promise<MyHousehold[]> {
  const user = await getSignedInUser();
  if (!user) return [];

  const { data, error } = await db()
    .from("household_members")
    .select("role, households (invite_code, name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load your houses: ${error.message}`);

  const out: MyHousehold[] = [];
  for (const row of data ?? []) {
    const hh = row.households as unknown as { invite_code: string; name: string } | null;
    if (!hh) continue;
    out.push({ code: hh.invite_code, name: hh.name, role: row.role as MemberRole });
  }
  return out;
});

/** Regenerates a household's invite code (rotate link). Owner only — the old
 * link dies immediately and a recovery code is issued; items, favourites and
 * routine are untouched. Members see the security card without the button. */
export async function resetInviteCode(
  code: string,
): Promise<{ inviteCode: string; recoveryCode: string }> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");
  await requireOwner(household);

  const inviteCode = randomBytes(9).toString("base64url"); // 12 chars, same as createHousehold
  const recoveryCode = randomBytes(6).toString("base64url"); // 8 chars, shown once to the owner
  const { error } = await db()
    .from("households")
    .update({ invite_code: inviteCode, recovery_code: recoveryCode })
    .eq("id", household.id)
    .eq("invite_code", household.invite_code); // race-safe: dies if someone else rotated first
  if (error) throw new Error(`Could not reset the invite link: ${error.message}`);
  return { inviteCode, recoveryCode };
}

/** Recovery path: exchanging a recovery code for the current invite code.
 * The recovery code is single-use per reset — it rotates too, so a leaked
 * recovery code dies the next time the owner resets. */
export async function lookupByRecoveryCode(
  recoveryCode: string,
): Promise<{ inviteCode: string; name: string } | null> {
  const clean = recoveryCode.trim();
  if (!/^[A-Za-z0-9_-]{8}$/.test(clean)) return null;

  const { data, error } = await db()
    .from("households")
    .select("invite_code, name")
    .eq("recovery_code", clean)
    .maybeSingle();
  if (error || !data) return null;
  return { inviteCode: data.invite_code, name: data.name };
}
