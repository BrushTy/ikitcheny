import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { getT } from "@/i18n/server";
import { db } from "./client";

export type MemberRole = "owner" | "member";

/** The signed-in user (cookie-based session), or null for guests. React
 * cache() dedupes the Supabase network call: layout, top bar, page and the
 * guards all call this, so it must run once per request, not 4–5×. */
export const getSignedInUser = cache(async function getSignedInUser(): Promise<User | null> {
  const store = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return store.getAll();
        },
        setAll(cookiesToSet) {
          // Server components can't set cookies; middleware handles the
          // refresh, so this is safe to ignore.
          try {
            cookiesToSet.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            /* refresh from a server component — middleware picks it up */
          }
        },
      },
    },
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
});

/** The viewer's role in a household, or null if not a member. Deduped within
 * one request via React cache(). */
export const getMembership = cache(async function getMembership(
  householdId: string,
  userId: string,
): Promise<MemberRole | null> {
  const { data, error } = await db()
    .from("household_members")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Could not check membership: ${error.message}`);
  return (data?.role as MemberRole | undefined) ?? null;
});

/** Guard for member-only actions (edit, delete). */
export async function requireMember(household: { id: string }): Promise<void> {
  const user = await getSignedInUser();
  if (!user) throw new Error((await getT())("err.signIn"));
  const role = await getMembership(household.id, user.id);
  if (!role) throw new Error((await getT())("err.joinToEdit"));
}

/** Guard for owner-only actions (reset link, remove members). */
export async function requireOwner(household: { id: string }): Promise<void> {
  const user = await getSignedInUser();
  if (!user) throw new Error((await getT())("err.signIn"));
  const role = await getMembership(household.id, user.id);
  if (role !== "owner") throw new Error((await getT())("err.ownerOnly"));
}

/** The name to attribute items to: the saved display name, falling back to
 * full_name / username / email. Trimmed and capped at 40 chars to match the
 * added_by field's client-side limit. */
export function getDisplayName(user: User): string {
  const name =
    user.user_metadata?.display_name ??
    user.user_metadata?.full_name ??
    user.user_metadata?.username ??
    user.email ??
    "";
  return name.trim().slice(0, 40);
}

/** The developer admin allowlist from ADMIN_EMAILS (comma-separated,
 * lower-cased, trimmed). Empty/missing means no admins at all. Never sent to
 * the browser. */
function adminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return raw
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

/** Is the signed-in user on the ADMIN_EMAILS allowlist? */
export async function isAdmin(): Promise<boolean> {
  const user = await getSignedInUser();
  if (!user?.email) return false;
  return adminEmails().includes(user.email.trim().toLowerCase());
}

/** Is this email on the ADMIN_EMAILS allowlist? Server-side only. */
export function isAdminEmail(email: string | null): boolean {
  return !!email && adminEmails().includes(email.trim().toLowerCase());
}

/** True when the admin UI must not offer deletion of this account: it's the
 * signed-in admin itself or on the ADMIN_EMAILS allowlist. The server refuses
 * the delete either way; only this boolean crosses to the browser. */
export function isProtectedFromDelete(
  target: { id: string; email: string | null },
  admin: { id: string },
): boolean {
  return target.id === admin.id || isAdminEmail(target.email);
}

/** Guard for every admin page and action: signed-in admins only. Non-admins
 * get a 404 so the dashboard looks like it doesn't exist. */
export async function requireAdmin(): Promise<User> {
  const user = await getSignedInUser();
  const allowed = user?.email ? adminEmails().includes(user.email.trim().toLowerCase()) : false;
  if (!user || !allowed) notFound();
  return user;
}
