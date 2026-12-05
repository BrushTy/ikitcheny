"use server";

/** Routine actions: the household's weekly meal plan — reading the planned
 * slots, planning a favourite into a day/meal slot, and clearing slots. */

import { refresh } from "next/cache";
import { db } from "@/database/client";
import { requireHousehold, getHousehold } from "@/database/household-lookup";
import { ROUTINE_MEALS, type RoutineMeal } from "@/features/routine/routine";
import { getT } from "@/i18n/server";
import { text } from "@/lib/formText";

const ROUTINE_DAYS = [0, 1, 2, 3, 4, 5, 6];

export type RoutineEntry = {
  dayOfWeek: number;
  meal: RoutineMeal;
  favouriteId: string;
  favouriteName: string;
  addedBy: string | null;
};

/** The household's weekly routine, one entry per planned slot. */
export async function getRoutine(code: string): Promise<RoutineEntry[]> {
  const household = await getHousehold(code.slice(0, 20));
  if (!household) return [];

  const { data, error } = await db()
    .from("meal_routine")
    .select("day_of_week, meal, favourite_meal_id, added_by, favourite:favourite_meals (name)")
    .eq("household_id", household.id);
  if (error) throw new Error(`Could not load routine: ${error.message}`);
  return (data ?? []).map((row) => {
    const favourite = Array.isArray(row.favourite) ? row.favourite[0] : row.favourite;
    return {
      dayOfWeek: row.day_of_week,
      meal: (ROUTINE_MEALS as readonly string[]).includes(row.meal) ? (row.meal as RoutineMeal) : "dinner",
      favouriteId: row.favourite_meal_id,
      favouriteName: favourite?.name ?? "(deleted meal)",
      addedBy: row.added_by,
    };
  });
}

/** Plans a favourite into a day/meal slot. Re-planning the slot replaces the
 * previous choice; the favourite must belong to this household. */
export async function setRoutineSlot(formData: FormData) {
  const household = await requireHousehold(formData);

  const day = Number(text(formData, "day", 2));
  const meal = text(formData, "meal", 10) as RoutineMeal;
  const favouriteId = text(formData, "favourite_id", 40);
  if (!ROUTINE_DAYS.includes(day)) throw new Error((await getT())("err.unknownDay"));
  if (!ROUTINE_MEALS.includes(meal)) throw new Error((await getT())("err.unknownMeal"));

  // The favourite must be one of this household's own meals.
  const { data: fav, error: favError } = await db()
    .from("favourite_meals")
    .select("id")
    .eq("id", favouriteId)
    .eq("household_id", household.id)
    .maybeSingle();
  if (favError) throw new Error(`Could not check the favourite: ${favError.message}`);
  if (!fav) throw new Error((await getT())("err.favNotHere"));

  const { error } = await db().from("meal_routine").upsert(
    {
      household_id: household.id,
      day_of_week: day,
      meal,
      favourite_meal_id: favouriteId,
      added_by: text(formData, "added_by", 40) || null,
    },
    { onConflict: "household_id,day_of_week,meal" },
  );
  if (error) throw new Error(`Could not save the plan: ${error.message}`);
  refresh();
}

/** Clears one day/meal slot (or every slot of a day when no meal is given). */
export async function clearRoutineSlot(formData: FormData) {
  const household = await requireHousehold(formData);

  const day = Number(text(formData, "day", 2));
  if (!ROUTINE_DAYS.includes(day)) throw new Error((await getT())("err.unknownDay"));
  const meal = text(formData, "meal", 10) as RoutineMeal;

  let query = db().from("meal_routine").delete().eq("household_id", household.id).eq("day_of_week", day);
  if (ROUTINE_MEALS.includes(meal)) query = query.eq("meal", meal);
  const { error } = await query;
  if (error) throw new Error(`Could not clear the plan: ${error.message}`);
  refresh();
}
