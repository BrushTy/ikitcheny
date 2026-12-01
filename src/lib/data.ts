import "server-only";
import { db } from "./supabase";

import { LOCATIONS, type Location } from "./locations";

export { LOCATIONS };
export type { Location };
export type Household = { id: string; name: string; invite_code: string };

export type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  location: Location;
  expires_on: string | null;
  added_by: string | null;
};

const CODE_PATTERN = /^[A-Za-z0-9_-]{12}$/;

export function isValidCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

/** Looks a household up by the secret code in its link. */
export async function getHousehold(code: string): Promise<Household | null> {
  if (!isValidCode(code)) return null;
  const { data, error } = await db()
    .from("households")
    .select("id, name, invite_code")
    .eq("invite_code", code)
    .maybeSingle();
  if (error) throw new Error(`Could not load household: ${error.message}`);
  return data;
}

/** Items still in the kitchen, soonest expiry first (undated items last). */
export async function getActiveItems(householdId: string): Promise<Item[]> {
  const { data, error } = await db()
    .from("items")
    .select("id, name, quantity, unit, location, expires_on, added_by")
    .eq("household_id", householdId)
    .eq("status", "active")
    .order("expires_on", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load items: ${error.message}`);
  return data ?? [];
}

/** How many items were eaten vs thrown away, for the waste tracker. */
export async function getFinishedCounts(householdId: string): Promise<{ used: number; wasted: number }> {
  const count = async (status: "used" | "wasted") => {
    const { count, error } = await db()
      .from("items")
      .select("id", { count: "exact", head: true })
      .eq("household_id", householdId)
      .eq("status", status);
    if (error) throw new Error(`Could not count items: ${error.message}`);
    return count ?? 0;
  };
  const [used, wasted] = await Promise.all([count("used"), count("wasted")]);
  return { used, wasted };
}

export type ShoppingEntry = {
  id: string;
  name: string;
  added_by: string | null;
  bought: boolean;
};

/** The household's shopping list, to-buy first, oldest first. */
export async function getShoppingList(householdId: string): Promise<ShoppingEntry[]> {
  const { data, error } = await db()
    .from("shopping_list")
    .select("id, name, added_by, bought")
    .eq("household_id", householdId)
    .order("bought", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load shopping list: ${error.message}`);
  return data ?? [];
}
