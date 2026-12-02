import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { db } from "@/lib/supabase";

export type MemberRole = "owner" | "member";

/** The signed-in user (cookie-based session), or null for guests. */
export async function getSignedInUser(): Promise<User | null> {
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
}

/** The viewer's role in a household, or null if not a member. */
export async function getMembership(householdId: string, userId: string): Promise<MemberRole | null> {
  const { data, error } = await db()
    .from("household_members")
    .select("role")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Could not check membership: ${error.message}`);
  return (data?.role as MemberRole | undefined) ?? null;
}

/** Guard for member-only actions (edit, delete). */
export async function requireMember(household: { id: string }): Promise<void> {
  const user = await getSignedInUser();
  if (!user) throw new Error("Sign in to manage this house.");
  const role = await getMembership(household.id, user.id);
  if (!role) throw new Error("Join this house to edit or delete items.");
}

/** Guard for owner-only actions (reset link, remove members). */
export async function requireOwner(household: { id: string }): Promise<void> {
  const user = await getSignedInUser();
  if (!user) throw new Error("Sign in to manage this house.");
  const role = await getMembership(household.id, user.id);
  if (role !== "owner") throw new Error("Only the house owner can do this.");
}
