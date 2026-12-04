import "server-only";

import { db } from "@/database/client";
import { getAdminHouses, getAdminUsers } from "./queries";

/** Overview counts for /admin, plus the 7-day growth numbers. */
export async function getAdminOverview() {
  const countOf = async (table: string, extra?: { eq: [string, string] }) => {
    let query = db().from(table).select("id", { count: "exact", head: true });
    if (extra) query = query.eq(extra.eq[0], extra.eq[1]);
    const { count, error } = await query;
    if (error) throw new Error(`Could not count ${table}: ${error.message}`);
    return count ?? 0;
  };

  const [users, houses] = await Promise.all([getAdminUsers(), getAdminHouses()]);
  // Prerender-safe 7-day cutoff: computed from the newest data timestamp
  // instead of the wall clock, so build-time prerendering sees a stable value.
  const newestTimestamp = [
    ...users.map((user) => user.createdAt ?? ""),
    ...houses.map((house) => house.createdAt ?? ""),
  ].sort().at(-1) ?? "";
  const cutoffMs = newestTimestamp ? Date.parse(newestTimestamp) : 0;
  const sevenDaysAgo = new Date(cutoffMs - 7 * 24 * 60 * 60 * 1000).toISOString();
  const newUsers = users.filter((user) => (user.createdAt ?? "") >= sevenDaysAgo).length;
  const newHouses = houses.filter((house) => (house.createdAt ?? "") >= sevenDaysAgo).length;

  const [activeItems, eatenItems, wastedItems, shoppingEntries, favourites] = await Promise.all([
    countOf("items", { eq: ["status", "active"] }),
    countOf("items", { eq: ["status", "used"] }),
    countOf("items", { eq: ["status", "wasted"] }),
    countOf("shopping_list"),
    countOf("favourite_meals"),
  ]);

  return {
    totalUsers: users.length,
    totalHouses: houses.length,
    activeItems,
    eatenItems,
    wastedItems,
    shoppingEntries,
    favourites,
    newUsers,
    newHouses,
  };
}

/** One house with everything the admin detail page shows, read-only. */
export async function getAdminHouse(id: string) {
  const { data: house, error } = await db()
    .from("households")
    .select("id, name, invite_code, created_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load house: ${error.message}`);
  if (!house) return null;

  const [{ data: memberRows }, { data: items }, { data: shopping }, { data: favourites }, { data: routine }] =
    await Promise.all([
      db()
        .from("household_members")
        .select("user_id, role, owner_since")
        .eq("household_id", house.id)
        .order("created_at", { ascending: true }),
      db()
        .from("items")
        .select("id, name, quantity, unit, location, expires_on, added_by")
        .eq("household_id", house.id)
        .eq("status", "active")
        .order("expires_on", { ascending: true, nullsFirst: false }),
      db()
        .from("shopping_list")
        .select("id, name, added_by, bought")
        .eq("household_id", house.id)
        .order("bought", { ascending: true }),
      db()
        .from("favourite_meals")
        .select("id, name, added_by, steps")
        .eq("household_id", house.id),
      db()
        .from("meal_routine")
        .select("day_of_week, meal, added_by, favourite:favourite_meals (name)")
        .eq("household_id", house.id),
    ]);

  // Resolve member names/emails through the auth admin API.
  const members = await Promise.all(
    ((memberRows ?? []) as { user_id: string; role: string; owner_since: string | null }[]).map(async (row) => {
      const { data } = await db().auth.admin.getUserById(row.user_id);
      const meta = data?.user?.user_metadata ?? {};
      const name = (meta.display_name ?? meta.full_name ?? meta.username ?? data?.user?.email ?? "member") as string;
      return {
        userId: row.user_id,
        name: String(name).trim().slice(0, 40) || "member",
        email: data?.user?.email ?? "",
        role: row.role === "owner" ? ("owner" as const) : ("member" as const),
        ownerSince: row.owner_since,
      };
    }),
  );
  // Earliest owner is the main owner.
  const mainOwnerId =
    members
      .filter((member) => member.role === "owner")
      .sort((a, b) => (a.ownerSince ?? "").localeCompare(b.ownerSince ?? ""))[0]?.userId ?? null;

  return {
    house: {
      id: house.id,
      name: house.name,
      inviteCode: house.invite_code,
      createdAt: house.created_at,
    },
    members: members.map((member) => ({ ...member, isMainOwner: member.userId === mainOwnerId })),
    items: (items ?? []).map((item) => ({
      id: item.id as string,
      name: item.name as string,
      quantity: Number(item.quantity),
      unit: (item.unit as string | null) ?? "",
      location: item.location as string,
      expiresOn: (item.expires_on as string | null) ?? null,
      addedBy: (item.added_by as string | null) ?? "",
    })),
    shopping: (shopping ?? []).map((entry) => ({
      id: entry.id as string,
      name: entry.name as string,
      addedBy: (entry.added_by as string | null) ?? "",
      bought: Boolean(entry.bought),
    })),
    favourites: (favourites ?? []).map((meal) => ({
      id: meal.id as string,
      name: meal.name as string,
      addedBy: (meal.added_by as string | null) ?? "",
      steps: (meal.steps as string[] | null) ?? [],
    })),
    routine: ((routine ?? []) as { day_of_week: number; meal: string; added_by: string | null; favourite: { name: string }[] | { name: string } | null }[]).map(
      (entry) => ({
        day: entry.day_of_week,
        meal: entry.meal,
        addedBy: entry.added_by ?? "",
        mealName: Array.isArray(entry.favourite) ? (entry.favourite[0]?.name ?? "") : (entry.favourite?.name ?? ""),
      }),
    ),
  };
}
