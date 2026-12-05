import "server-only";

/** Household lookup shared by nearly every feature: pages resolve the
 * household from the URL code, and every server action re-checks it from
 * its FormData. Kept in database/ (not a feature folder) because so many
 * features depend on it. */

import { cache } from "react";
import { db } from "./client";
import { getT } from "@/i18n/server";

const CODE_PATTERN = /^[A-Za-z0-9_-]{12}$/;

export function isValidCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

export type Household = { id: string; name: string; invite_code: string };

/** Row shape of the household_members table. */
export type HouseholdMemberRow = {
  household_id: string;
  user_id: string;
  role: "owner" | "member";
  owner_since: string | null;
};

/** Looks a household up by the secret code in its link. React cache() dedupes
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
