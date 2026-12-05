import "server-only";

/** Household member reads shared by the Join card and admin screens. */

import { cache } from "react";
import { db } from "@/database/client";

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
