import "server-only";

import { cache } from "react";
import { db } from "./client";
import { LOCATIONS, type Location } from "@/lib/locations";
import { getT } from "@/i18n/server";
import { stockLevel, type StockLevel } from "@/lib/stock";

export { LOCATIONS, stockLevel };
export type { StockLevel };
export type { Location };

/** Row shape of the households table (the columns the app reads/writes). */
export type HouseholdRow = {
  id: string;
  name: string;
  invite_code: string;
};

export type Item = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  location: Location;
  expires_on: string | null;
  added_by: string | null;
  /** Low-stock threshold: at or below this the item counts as running low. */
  low_stock_at: number | null;
  /** Estimated price per unit in RM (used for basket totals). */
  price: number | null;
};

/** Row shape of the household_members table. */
export type HouseholdMemberRow = {
  household_id: string;
  user_id: string;
  role: "owner" | "member";
  owner_since: string | null;
};

/** Row shape of the shopping_list table. */
export type ShoppingListRow = {
  id: string;
  household_id: string;
  name: string;
  added_by: string | null;
  bought: boolean;
};

/** Row shape of the favourite_meals table (steps/ingredients are JSON). */
export type FavouriteMealRow = {
  id: string;
  household_id: string;
  name: string;
  steps: string[];
  ingredients: unknown;
  added_by: string | null;
};

/** Row shape of the meal_routine table. */
export type MealRoutineRow = {
  household_id: string;
  day_of_week: number;
  meal: string;
  favourite_meal_id: string;
  added_by: string | null;
};

const CODE_PATTERN = /^[A-Za-z0-9_-]{12}$/;

export function isValidCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

export type Household = { id: string; name: string; invite_code: string };

/** Looks a household up by the secret code in its link. React cache()dedupes
 * the lookup within one request (layout, page and components all call it). */
export const getHousehold = cache(async function getHousehold(
  code: string,
): Promise<Household | null> {
  if (!isValidCode(code)) return null;
  const { data, error } = await db()
    .from("households")
    .select("id, name, invite_code")
    .eq("invite_code", code)
    .maybeSingle();
  if (error) throw new Error(`Could not load household: ${error.message}`);
  return data;
});

/** Same as getHousehold, but for server actions: every action re-checks the
 * household code from its FormData because actions can be called directly. */
export async function requireHousehold(formData: FormData): Promise<Household> {
  const value = formData.get("code");
  const code = typeof value === "string" ? value.trim().slice(0, 20) : "";
  const household = await getHousehold(code);
  if (!household) throw new Error((await getT())("err.household"));
  return household;
}

/** How many people (owners + members) belong to a household. Shown on the
 * Join card so someone who just scanned the QR can recognise the house.
 * cache() dedupes repeated reads within one request. */
export const getMemberCount = cache(async function getMemberCount(householdId: string): Promise<number> {
  const { count, error } = await db()
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", householdId);
  if (error) return 0;
  return count ?? 0;
});

/** Items still in the kitchen, soonest expiry first (undated items last).
 * cache() dedupes repeated reads within one request. */
export const getActiveItems = cache(async function getActiveItems(
  householdId: string,
): Promise<Item[]> {
  const { data, error } = await db()
    .from("items")
    .select("id, name, quantity, unit, location, expires_on, added_by, low_stock_at, price")
    .eq("household_id", householdId)
    .eq("status", "active")
    .order("expires_on", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load items: ${error.message}`);
  return (data ?? []).map((item) => ({
    ...item,
    quantity: Number(item.quantity),
    low_stock_at: item.low_stock_at == null ? null : Number(item.low_stock_at),
    price: item.price == null ? null : Number(item.price),
  }));
});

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
  quantity: number;
  unit: string | null;
  /** Estimated price per unit in RM. */
  price: number | null;
  /** The kitchen item this entry refills (set for "buy again" entries). */
  item_id: string | null;
};

/** The household's shopping list, to-buy first, oldest first. cache()
 * dedupes repeated reads within one request. */
export const getShoppingList = cache(async function getShoppingList(
  householdId: string,
): Promise<ShoppingEntry[]> {
  const { data, error } = await db()
    .from("shopping_list")
    .select("id, name, added_by, bought, quantity, unit, price, item_id")
    .eq("household_id", householdId)
    .order("bought", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw new Error(`Could not load shopping list: ${error.message}`);
  return (data ?? []).map((entry) => ({
    ...entry,
    quantity: Number(entry.quantity),
    price: entry.price == null ? null : Number(entry.price),
  }));
});

/** Name key used for restock preferences and duplicate checks. */
export function nameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80);
}

export type RestockSuggestion = {
  itemId: string;
  name: string;
  quantity: number;
  unit: string | null;
  price: number | null;
  level: Exclude<StockLevel, "in">;
};

/** Low-stock / out-of-stock kitchen items worth buying again: skips items
 * already waiting in the basket, ones snoozed with "Not now" and ones marked
 * "Don't buy again". Never adds anything by itself — the user decides. */
export async function getRestockSuggestions(householdId: string): Promise<RestockSuggestion[]> {
  const [items, entries, prefs] = await Promise.all([
    getActiveItems(householdId),
    getShoppingList(householdId),
    db().from("restock_prefs").select("name_key, state, snooze_until").eq("household_id", householdId),
  ]);
  if (prefs.error) throw new Error(`Could not load restock choices: ${prefs.error.message}`);

  const now = Date.now();
  const hidden = new Set(
    (prefs.data ?? [])
      .filter((pref) => pref.state === "never" || (pref.snooze_until && Date.parse(pref.snooze_until) > now))
      .map((pref) => pref.name_key),
  );
  const open = entries.filter((entry) => !entry.bought);
  const openIds = new Set(open.map((entry) => entry.item_id).filter(Boolean));
  const openNames = new Set(open.map((entry) => nameKey(entry.name)));

  const seen = new Set<string>();
  const suggestions: RestockSuggestion[] = [];
  for (const item of items) {
    const level = stockLevel(item);
    if (level === "in") continue;
    const key = nameKey(item.name);
    if (hidden.has(key) || openIds.has(item.id) || openNames.has(key) || seen.has(key)) continue;
    seen.add(key);
    suggestions.push({ itemId: item.id, name: item.name, quantity: item.quantity, unit: item.unit, price: item.price, level });
  }
  // Out of stock first, then running low.
  return suggestions.sort((a, b) => (a.level === b.level ? 0 : a.level === "out" ? -1 : 1));
}

export type CookLogEntry = {
  id: string;
  recipe_name: string;
  cooked_by: string | null;
  cooked_at: string;
  steps: string[];
  ingredients: { itemId: string | null; name: string; quantity: number; unit: string }[];
};

/** The household's most recent cooks, newest first (cook history). */
export async function getCookHistory(householdId: string, limit = 30): Promise<CookLogEntry[]> {
  const { data, error } = await db()
    .from("cook_log")
    .select("id, recipe_name, recipe, cooked_by, cooked_at")
    .eq("household_id", householdId)
    .order("cooked_at", { ascending: false })
    .limit(limit);
  // History is a side panel: never take the Recipes page down over it.
  if (error) {
    console.error(`Could not load cook history: ${error.message}`);
    return [];
  }
  return (data ?? []).map((row) => {
    const recipe = (row.recipe ?? {}) as { steps?: unknown; ingredients?: unknown };
    return {
      id: row.id,
      recipe_name: row.recipe_name,
      cooked_by: row.cooked_by,
      cooked_at: row.cooked_at,
      steps: Array.isArray(recipe.steps) ? recipe.steps.filter((step): step is string => typeof step === "string") : [],
      ingredients: Array.isArray(recipe.ingredients) ? (recipe.ingredients as CookLogEntry["ingredients"]) : [],
    };
  });
}

export type Purchase = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  /** RM paid for the whole line; null when no price was entered. */
  total: number | null;
  added_by: string | null;
  bought_at: string;
};

/** Purchases bought in [fromISO, toISO), newest first (shopping history). */
export async function getPurchases(householdId: string, fromISO: string, toISO: string): Promise<Purchase[]> {
  const { data, error } = await db()
    .from("purchases")
    .select("id, name, quantity, unit, total, added_by, bought_at")
    .eq("household_id", householdId)
    .gte("bought_at", fromISO)
    .lt("bought_at", toISO)
    .order("bought_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`Could not load shopping history: ${error.message}`);
  return (data ?? []).map((row) => ({
    ...row,
    quantity: Number(row.quantity),
    total: row.total == null ? null : Number(row.total),
  }));
}

export type StockEvent = {
  /** Unique per event: new items and restocks can share an item id. */
  key: string;
  name: string;
  location: string | null;
  by: string | null;
  at: string;
  kind: "added" | "restocked";
};

/** What arrived in the kitchen recently: new items, and basket items that
 * topped up an existing item. Newest first. Feeds the bell's "Just added". */
export async function getRecentStock(householdId: string, days: number): Promise<StockEvent[]> {
  const sinceISO = new Date(Date.now() - days * 86_400_000).toISOString();
  const [items, restocks] = await Promise.all([
    db()
      .from("items")
      .select("id, name, location, added_by, created_at")
      .eq("household_id", householdId)
      .eq("status", "active")
      .gte("created_at", sinceISO)
      .order("created_at", { ascending: false })
      .limit(20),
    db()
      .from("purchases")
      .select("id, name, added_by, bought_at, item_id")
      .eq("household_id", householdId)
      .not("item_id", "is", null)
      .gte("bought_at", sinceISO)
      .order("bought_at", { ascending: false })
      .limit(20),
  ]);
  // A side panel: never take the page down over it.
  if (items.error || restocks.error) {
    console.error("Could not load recent stock:", items.error?.message ?? restocks.error?.message);
    return [];
  }
  const events: StockEvent[] = [
    ...(items.data ?? []).map((row) => ({
      key: `add:${row.id}`,
      name: row.name,
      location: row.location,
      by: row.added_by,
      at: row.created_at,
      kind: "added" as const,
    })),
    ...(restocks.data ?? []).map((row) => ({
      key: `restock:${row.id}`,
      name: row.name,
      location: null,
      by: row.added_by,
      at: row.bought_at,
      kind: "restocked" as const,
    })),
  ];
  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20);
}
