"use server";

/** Members actions: roles and the protected main owner — listing the house's
 * members (with resolved names and masked emails), changing roles and
 * removing members. Owner-only changes guard the "at least one owner" rule. */

import { db } from "@/database/client";
import { getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership, requireOwner, type MemberRole } from "@/database/auth-server";
import { maskEmail } from "@/lib/maskEmail";
import { getMainOwnerId } from "@/features/household/actions";

export type ActionResult = { ok: true } | { ok: false; error: string };

export type HouseMember = {
  userId: string;
  name: string;
  role: MemberRole;
  isMainOwner: boolean;
  /** True for the signed-in user's own row, resolved on the server so the
   * client doesn't need a browser Supabase call. */
  isMe: boolean;
  /** Masked email (e.g. "nab•••shf@gmail.com") so members with the same
   * display name can be told apart. Masked on the server — full emails of
   * other members are never sent to the browser. */
  maskedEmail: string;
};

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

/** Sets a member's role (promote to owner or demote to member). Owner only,
 * and demoting the last owner is refused so every house keeps one owner. */
export async function setMemberRole(code: string, userId: string, role: "owner" | "member"): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  if (role !== "owner" && role !== "member") return { ok: false, error: "Unknown role." };
  try {
    await requireOwner(household);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sign in to manage this house." };
  }

  const { data: target, error: targetError } = await db()
    .from("household_members")
    .select("role")
    .eq("household_id", household.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (targetError) return { ok: false, error: `Could not check membership: ${targetError.message}` };
  if (!target) return { ok: false, error: "That person is not a member of this house." };

  // Already in the requested role — a no-op. Re-promoting an existing owner
  // would otherwise reset their owner_since and could steal "main owner".
  if (role === target.role) return { ok: true };

  // Never leave the house without an owner, and never demote the main owner.
  if (role === "member" && target.role === "owner") {
    if (userId === (await getMainOwnerId(household.id))) {
      return { ok: false, error: "The main owner can't be removed or demoted." };
    }
    if ((await countOwners(household.id)) <= 1) {
      return { ok: false, error: "A house needs at least one owner." };
    }
  }

  const owner_since = role === "owner" ? new Date().toISOString() : null;
  const { error } = await db()
    .from("household_members")
    .update({ role, owner_since })
    .eq("household_id", household.id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: `Could not change the role: ${error.message}` };
  return { ok: true };
}

/** Lists the members of a house. Members and the owner only — the service
 * role resolves display names from the auth admin API. */
export async function getHouseMembers(code: string): Promise<HouseMember[]> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) throw new Error("Household not found. Check your link.");
  const user = await getSignedInUser();
  if (!user) throw new Error("Sign in to manage this house.");
  const role = await getMembership(household.id, user.id);
  // Non-members (outsiders) get an empty list instead of an error — this
  // action is called from a server component, so throwing would crash the page.
  if (!role) return [];

  const { data, error } = await db()
    .from("household_members")
    .select("user_id, role")
    .eq("household_id", household.id)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load members: ${error.message}`);

  // The main-owner lookup needs the owner_since column (migration 0007).
  // Before it has been run the query fails — fall back to no main owner so
  // the members card keeps working instead of crashing the page.
  let mainOwnerId: string | null = null;
  try {
    mainOwnerId = await getMainOwnerId(household.id);
  } catch {
    mainOwnerId = null;
  }

  const rows = data ?? [];
  // Resolve every display name in parallel instead of one auth call per row.
  const profiles = await Promise.all(rows.map((row) => db().auth.admin.getUserById(row.user_id)));
  return rows.map((row, i) => {
    const profile = profiles[i]?.data?.user;
    const name =
      profile?.user_metadata?.display_name ??
      profile?.user_metadata?.full_name ??
      profile?.user_metadata?.username ??
      profile?.email ??
      "member";
    return {
      userId: row.user_id,
      name,
      role: row.role as MemberRole,
      isMainOwner: row.user_id === mainOwnerId,
      isMe: row.user_id === user.id,
      maskedEmail: maskEmail(profile?.email ?? ""),
    };
  });
}

/** Removes a member or another owner from a house. Owner only; owners can't
 * remove themselves (they use Leave), and the last owner can't be removed. */
export async function removeMember(code: string, userId: string): Promise<ActionResult> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return { ok: false, error: "Household not found. Check your link." };
  try {
    await requireOwner(household);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Sign in to manage this house." };
  }

  const user = await getSignedInUser();
  if (!user) return { ok: false, error: "Sign in to manage this house." };
  if (user.id === userId) return { ok: false, error: "Use Leave to remove yourself from the house." };

  const { data: target, error: targetError } = await db()
    .from("household_members")
    .select("role")
    .eq("household_id", household.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (targetError) return { ok: false, error: `Could not check membership: ${targetError.message}` };
  if (!target) return { ok: true }; // already gone — nothing to do

  // Never leave the house without an owner, and never remove the main owner.
  if (target.role === "owner") {
    if (userId === (await getMainOwnerId(household.id))) {
      return { ok: false, error: "The main owner can't be removed or demoted." };
    }
    if ((await countOwners(household.id)) <= 1) {
      return { ok: false, error: "A house needs at least one owner." };
    }
  }

  const { error } = await db()
    .from("household_members")
    .delete()
    .eq("household_id", household.id)
    .eq("user_id", userId);
  if (error) return { ok: false, error: `Could not remove the member: ${error.message}` };
  return { ok: true };
}
