import { getFavourites } from "@/features/favourites/actions";
import { getRoutine } from "@/features/routine/actions";
import MissingListButtons from "@/features/favourites/components/MissingListButtons";
import type { Item } from "@/database/queries";
import { DAY_NAMES, MEAL_ICON } from "@/features/routine/routine";
import { Icon } from "@/components/icons";

const MEAL_ORDER = ["breakfast", "lunch", "dinner", "snack"] as const;

/** Today's day-of-week (0-6) in Malaysia, matching the routine's convention. */
function todayDowMY(): number {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kuala_Lumpur", weekday: "short" })
    .formatToParts(new Date())
    .find((p) => p.type === "weekday")?.value;
  const MAP: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return MAP[weekday ?? ""] ?? 0;
}

/** "Today's plan": the routine slots for today (Malaysia time), each marked
 * ✓ when every ingredient is in the kitchen, with a button to add the
 * missing ones to the shopping list. When the routine has plans on other
 * days but nothing today, shows a small "Nothing planned for today" line. */
export default async function TodaysPlan({ code, items }: { code: string; items: Item[] }) {
  const [routine, favourites] = await Promise.all([getRoutine(code), getFavourites(code)]);
  const dow = todayDowMY();
  const todays = routine
    .filter((entry) => entry.dayOfWeek === dow)
    .sort((a, b) => MEAL_ORDER.indexOf(a.meal) - MEAL_ORDER.indexOf(b.meal));

  // Routine completely empty: show nothing (no plans anywhere yet).
  if (routine.length === 0) return null;

  const byFavId = new Map(favourites.map((f) => [f.id, f]));
  const byItemId = new Map(items.map((item) => [item.id, item]));

  return (
    <section className="rounded-2xl border border-green-300 bg-green-50 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-green-900">Today&apos;s plan · {DAY_NAMES[dow]}</h2>
        <a href={`/h/${code}/routine`} className="text-xs font-semibold text-green-700 underline">
          Edit routine
        </a>
      </div>

      {todays.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Nothing planned for today — enjoy the free day!</p>
      ) : (
        <div className="mt-2 flex flex-col gap-2">
        {todays.map((entry) => {
          const fav = byFavId.get(entry.favouriteId);
          const lines = (fav?.resolved ?? []).map((ingredient) => ({
            ingredient,
            have: ingredient.resolvedId ? byItemId.get(ingredient.resolvedId) ?? null : null,
          }));
          const missing = lines.filter((line) => !line.have).map((line) => line.ingredient);
          const ok = lines.length > 0 && missing.length === 0;
          return (
            <div key={`${entry.dayOfWeek}-${entry.meal}`} className="rounded-xl bg-white p-3">
              <p className="text-sm font-medium">
                <span className="inline-flex items-center gap-1 align-baseline">
                  <Icon name={MEAL_ICON[entry.meal as keyof typeof MEAL_ICON] ?? "COOK"} size={14} className="text-terracotta" />
                  {entry.meal[0].toUpperCase() + entry.meal.slice(1)}:
                </span>{" "}
                <span className="font-semibold">{entry.favouriteName}</span>{" "}
                {!fav || lines.length === 0 ? (
                  <span className="text-xs text-zinc-400">(no ingredient info)</span>
                ) : ok ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700">
                    <Icon name="CHECK" size={12} /> all ingredients in stock
                  </span>
                ) : (
                  <span className="text-xs font-semibold text-red-600">
                    missing {missing.length} ingredient{missing.length === 1 ? "" : "s"}
                  </span>
                )}
              </p>
              {fav && missing.length > 0 && (
                <div className="mt-2">
                  <MissingListButtons code={code} missing={missing} />
                </div>
              )}
            </div>
          );
        })}
        </div>
      )}
    </section>
  );
}
