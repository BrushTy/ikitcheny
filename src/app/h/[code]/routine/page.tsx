import { Suspense, ViewTransition } from "react";
import { Icon } from "@/components/icons";
import { notFound } from "next/navigation";
import SlotPicker from "@/features/routine/components/SlotPicker";
import { getFavourites } from "@/features/favourites/actions";
import { getRoutine, clearRoutineSlot } from "@/features/routine/actions";
import { getHousehold } from "@/database/queries";
import { DAY_NAMES, MEAL_EMOJI } from "@/features/routine/routine";

export default function RoutinePage({ params }: PageProps<"/h/[code]/routine">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your routine…</p>}>
        {params.then(({ code }) => <Routine code={code} />)}
      </Suspense>
    </main>
  );
}

export const DAYS = DAY_NAMES;
const MEAL_ORDER = ["breakfast", "lunch", "dinner", "snack"] as const;
// Week starts Monday for display; stored day numbers stay 0 = Sunday so
// existing plans are untouched.
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

async function Routine({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const [favourites, routine] = await Promise.all([getFavourites(code), getRoutine(code)]);
  const planned = new Map(routine.map((entry) => [`${entry.dayOfWeek}-${entry.meal}`, entry]));

  return (
    <ViewTransition enter="content-enter" default="none">
    <div className="flex flex-col gap-4">
      <header>
        {/* Shared with the house name on the kitchen page. */}
        <ViewTransition name="house-name" default="none">
          <h1 className="flex items-center gap-2 font-heading text-2xl font-semibold">{household.name}<Icon name="CHECKLIST" size={22} className="text-terracotta" /></h1>
        </ViewTransition>
        <p className="mt-1 text-sm text-zinc-600">
          📅 Weekly routine · plan your favourite meals for each day. Tap a slot to pick, again to change.
        </p>
      </header>

      {favourites.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center shadow-sm dark:bg-zinc-100">
          <p className="text-4xl">⭐</p>
          <p className="mt-3 text-lg font-semibold">Save a favourite meal first — tap ☆ on any recipe idea</p>
          <p className="mt-1 text-sm text-zinc-500">Then plan them here for each day of the week.</p>
          <div className="mt-4">
            <a
              href={`/h/${code}`}
              className="share-chip inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95"
            >
              ← Back to kitchen
            </a>
          </div>
        </div>
      )}

      {favourites.length > 0 && (
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
        {WEEK_ORDER.map((day) => {
        const dayName = DAYS[day];
        const entries = MEAL_ORDER.map((meal) => planned.get(`${day}-${meal}`)).filter(Boolean);
        return (
          <section key={dayName} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{dayName}</h2>
              {entries.length > 0 && (
                <form action={clearRoutineSlot}>
                  <input type="hidden" name="code" value={code} />
                  <input type="hidden" name="day" value={day} />
                  <input type="hidden" name="meal" value="" />
                  <button className="rounded-lg px-2 py-1 text-xs font-semibold text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600">
                    Clear day
                  </button>
                </form>
              )}
            </div>
            <div className="mt-2 flex flex-col gap-1.5">
              {MEAL_ORDER.map((meal) => {
                const entry = planned.get(`${day}-${meal}`);
                return (
                  <div key={meal} className="flex items-center gap-2">
                    <span className="w-24 shrink-0 text-xs text-zinc-500">
                      {MEAL_EMOJI[meal]} {meal[0].toUpperCase() + meal.slice(1)}
                    </span>
                    <SlotPicker
                      code={code}
                      day={day}
                      meal={meal}
                      current={entry ? { favouriteId: entry.favouriteId, name: entry.favouriteName } : null}
                      favourites={favourites.map((f) => ({ id: f.id, name: f.name }))}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
      </div>
      )}
    </div>
    </ViewTransition>
  );
}
