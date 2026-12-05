import "server-only";

import { db } from "@/database/client";
import type { HouseholdMemberRow } from "@/database/household-lookup";

/** Read-only aggregate queries for the developer admin dashboard. All of
 * these run on the server with the service-role client. View-only: nothing
 * here mutates data. */

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  provider: "google" | "email";
  createdAt: string | null;
  lastSignInAt: string | null;
  houseCount: number;
  /** False when the signed-in admin may not delete this account (their own
   * account or an ADMIN_EMAILS account). Set by the page, not the query. */
  canDelete?: boolean;
};

type AuthUserInfo = {
  id: string;
  email: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  user_metadata: Record<string, unknown> | null;
  app_metadata: Record<string, unknown> | null;
};

function nameOf(info: AuthUserInfo): string {
  const meta = info.user_metadata ?? {};
  const name = (meta.display_name ?? meta.full_name ?? meta.username ?? info.email ?? "user") as string;
  return String(name).trim().slice(0, 40) || "user";
}

function providerOf(info: AuthUserInfo): "google" | "email" {
  return (info.app_metadata as { provider?: string } | null)?.provider === "google" ? "google" : "email";
}

/** All auth users, following every page of the auth.admin.listUsers result.
 * Returns raw user info; house counts are attached separately. */
export async function listAllAuthUsers(): Promise<AuthUserInfo[]> {
  const out: AuthUserInfo[] = [];
  let page = 1;
  const perPage = 200; // auth admin API max
  for (;;) {
    const { data, error } = await db().auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`Could not list users: ${error.message}`);
    for (const user of data.users) {
      out.push({
        id: user.id,
        email: user.email ?? null,
        created_at: user.created_at ?? null,
        last_sign_in_at: user.last_sign_in_at ?? null,
        user_metadata: (user.user_metadata ?? null) as Record<string, unknown> | null,
        app_metadata: (user.app_metadata ?? null) as Record<string, unknown> | null,
      });
    }
    if (data.users.length < perPage) break; // last page
    page += 1;
  }
  return out;
}

/** Every user with their house membership count, sorted by newest first. */
export async function getAdminUsers(): Promise<AdminUserRow[]> {
  const users = await listAllAuthUsers();
  const { data: memberships, error } = await db()
    .from("household_members")
    .select("user_id");
  if (error) throw new Error(`Could not load memberships: ${error.message}`);

  const counts = new Map<string, number>();
  for (const row of (memberships ?? []) as { user_id: string }[]) {
    counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1);
  }

  return users.map((info) => ({
    id: info.id,
    name: nameOf(info),
    email: info.email ?? "",
    provider: providerOf(info),
    createdAt: info.created_at,
    lastSignInAt: info.last_sign_in_at,
    houseCount: counts.get(info.id) ?? 0,
  }));
}

/** One user with their houses and role in each. */
export async function getAdminUser(id: string): Promise<{
  user: AdminUserRow;
  houses: { id: string; name: string; inviteCode: string; role: "owner" | "member" }[];
} | null> {
  const [users, { data: rows, error }] = await Promise.all([
    listAllAuthUsers(),
    db()
      .from("household_members")
      .select("role, households (id, name, invite_code)")
      .eq("user_id", id),
  ]);
  if (error) throw new Error(`Could not load memberships: ${error.message}`);

  const info = users.find((candidate) => candidate.id === id);
  if (!info) return null;
  const user: AdminUserRow = {
    id: info.id,
    name: nameOf(info),
    email: info.email ?? "",
    provider: providerOf(info),
    createdAt: info.created_at,
    lastSignInAt: info.last_sign_in_at,
    houseCount: rows?.length ?? 0,
  };

  // The households embed is many-to-one, so Supabase returns a single object
  // (null when the row is missing) — but accept the array form too, to be
  // safe against PostgREST changes.
  const houses = ((rows ?? []) as unknown as {
    role: string;
    households: { id: string; name: string; invite_code: string } | { id: string; name: string; invite_code: string }[] | null;
  }[])
    .map((row) => {
      const hh = Array.isArray(row.households) ? row.households[0] : row.households;
      return hh
        ? {
            id: hh.id,
            name: hh.name,
            inviteCode: hh.invite_code,
            role: row.role === "owner" ? ("owner" as const) : ("member" as const),
          }
        : null;
    })
    .filter((house): house is NonNullable<typeof house> => house !== null);

  return { user, houses };
}

export type AdminHouseRow = {
  id: string;
  name: string;
  inviteCode: string;
  mainOwner: string | null;
  memberCount: number;
  activeItemCount: number;
  createdAt: string | null;
};

/** All houses with member and active-item counts, newest first. */
export async function getAdminHouses(): Promise<AdminHouseRow[]> {
  const { data: houses, error } = await db()
    .from("households")
    .select("id, name, invite_code, created_at");
  if (error) throw new Error(`Could not load houses: ${error.message}`);

  const [{ data: members }, { data: items }] = await Promise.all([
    db().from("household_members").select("household_id"),
    db().from("items").select("household_id").eq("status", "active"),
  ]);

  const memberCounts = new Map<string, number>();
  for (const row of (members ?? []) as { household_id: string }[]) {
    memberCounts.set(row.household_id, (memberCounts.get(row.household_id) ?? 0) + 1);
  }
  const itemCounts = new Map<string, number>();
  for (const row of (items ?? []) as { household_id: string }[]) {
    itemCounts.set(row.household_id, (itemCounts.get(row.household_id) ?? 0) + 1);
  }

  const mainOwners = await getMainOwnerNames();

  return ((houses ?? []) as { id: string; name: string; invite_code: string; created_at: string | null }[])
    .map((house) => ({
      id: house.id,
      name: house.name,
      inviteCode: house.invite_code,
      mainOwner: mainOwners.get(house.id) ?? null,
      memberCount: memberCounts.get(house.id) ?? 0,
      activeItemCount: itemCounts.get(house.id) ?? 0,
      createdAt: house.created_at,
    }))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

/** The main owner (earliest owner) display name per house id. */
async function getMainOwnerNames(): Promise<Map<string, string>> {
  const { data: owners, error } = await db()
    .from("household_members")
    .select("household_id, user_id, role, owner_since");
  if (error) throw new Error(`Could not load owners: ${error.message}`);

  const byHouse = new Map<string, string>(); // household -> earliest owner user_id
  for (const row of (owners ?? []) as HouseholdMemberRow[]) {
    if (row.role !== "owner") continue;
    const current = byHouse.get(row.household_id);
    if (!current) {
      byHouse.set(row.household_id, row.user_id);
    } else {
      // Earliest owner wins; ties fall back to the first seen.
      const existing = (owners ?? []).find(
        (candidate) =>
          (candidate as HouseholdMemberRow).user_id === current &&
          (candidate as HouseholdMemberRow).household_id === row.household_id,
      ) as HouseholdMemberRow | undefined;
      const existingSince = existing?.owner_since ?? "";
      const incomingSince = (row as HouseholdMemberRow).owner_since ?? "";
      if (incomingSince && (!existingSince || incomingSince < existingSince)) {
        byHouse.set(row.household_id, row.user_id);
      }
    }
  }

  // Resolve display names via the auth admin API.
  const names = new Map<string, string>();
  await Promise.all(
    [...new Set(byHouse.values())].map(async (userId) => {
      const { data } = await db().auth.admin.getUserById(userId);
      const meta = data?.user?.user_metadata ?? {};
      const name = (meta.display_name ?? meta.full_name ?? meta.username ?? data?.user?.email ?? "owner") as string;
      names.set(userId, String(name).trim().slice(0, 40) || "owner");
    }),
  );

  const out = new Map<string, string>();
  for (const [householdId, userId] of byHouse) {
    out.set(householdId, names.get(userId) ?? "owner");
  }
  return out;
}
