"use client";

import { adminDeleteFavourite, adminClearRoutineSlot } from "@/features/admin/actions";
import { Icon } from "@/components/ui/icons";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

export type AdminFavourite = { id: string; name: string; addedBy: string; steps: string[] };
export type AdminRoutineEntry = { day: number; meal: string; mealName: string; addedBy: string };

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MEAL_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

/** Favourites (delete) and weekly routine (clear slot) management. */
export default function AdminFavouritesRoutinePanel({
  houseId,
  favourites,
  routine,
}: {
  houseId: string;
  favourites: AdminFavourite[];
  routine: AdminRoutineEntry[];
}) {
  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-8">
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Favourite meals ({favourites.length})</h3>
        <ul className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
          {favourites.length === 0 && <p className="text-center text-sm text-zinc-500">No favourites saved yet.</p>}
          {favourites.map((meal) => (
            <li key={meal.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-medium">
                  <Icon name="HEART" size={14} className="text-terracotta" /> {meal.name}
                </span>
                <span className="block text-xs text-zinc-500">
                  {[`${meal.steps.length} steps`, meal.addedBy].filter(Boolean).join(" · ")}
                </span>
              </span>
              <ConfirmDeleteDialog
                triggerLabel="Delete"
                title="Delete this favourite?"
                description={`This deletes “${meal.name}” and clears any routine slots using it.`}
                action={adminDeleteFavourite}
                hiddenFields={{ favouriteId: meal.id }}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Weekly routine ({routine.length})</h3>
        <ul className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
          {routine.length === 0 && <p className="text-center text-sm text-zinc-500">Nothing planned in the weekly routine.</p>}
          {routine.map((entry) => (
            <li key={`${entry.day}-${entry.meal}`} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="min-w-0">
                <span className="block font-medium">
                  {DAY_NAMES[entry.day] ?? "?"} · {MEAL_LABELS[entry.meal] ?? entry.meal}: {entry.mealName || "(deleted meal)"}
                </span>
                {entry.addedBy && <span className="block text-xs text-zinc-500">planned by {entry.addedBy}</span>}
              </span>
              <ConfirmDeleteDialog
                triggerLabel="Clear"
                title="Clear this slot?"
                description={`This clears the ${MEAL_LABELS[entry.meal] ?? entry.meal} slot on ${DAY_NAMES[entry.day] ?? "?"}.`}
                action={adminClearRoutineSlot}
                hiddenFields={{ houseId, day: String(entry.day), meal: entry.meal }}
                confirmLabel="Clear slot"
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
