import { Suspense } from "react";
import { notFound } from "next/navigation";
import SlotPicker from "./SlotPicker";
import { getFavourites, getRoutine, clearRoutineSlot } from "@/app/actions";
import { getHousehold } from "@/lib/data";
import { DAY_NAMES, MEAL_EMOJI } from "@/lib/routine";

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

async function Routine({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const [favourites, routine] = await Promise.all([getFavourites(code), getRoutine(code)]);
  const planned = new Map(routine.map((entry) => [`${entry.dayOfWeek}-${entry.meal}`, entry]));

  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="text-2xl font-bold">Weekly routine</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Plan your favourite meals for each day. Tap a slot to pick, again to change.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-2">
        <a href={`/h/${code}/favourites`} className="rounded-xl bg-amber-100 px-4 py-3 text-center text-sm font-semibold text-amber-900">
          ★ Favourites
        </a>
        <a href={`/h/${code}`} className="rounded-xl bg-zinc-100 px-4 py-3 text-center text-sm font-semibold text-zinc-700">
          ← Kitchen
        </a>
      </div>

      {favourites.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-zinc-500">
          Save some favourite meals first — star a recipe idea on the kitchen page.
        </p>
      )}

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
        {DAYS.map((dayName, day) => {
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
    </div>
  );
}
