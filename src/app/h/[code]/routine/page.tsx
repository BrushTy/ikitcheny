import { Suspense, ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import SlotPicker from "@/features/routine/components/SlotPicker";
import { getFavourites } from "@/features/favourites/actions";
import { getRoutine, clearRoutineSlot } from "@/features/routine/actions";
import { getHousehold } from "@/database/household-lookup";
import { DAY_NAMES } from "@/features/routine/routine";
import { getT } from "@/i18n/server";
import type { T } from "@/i18n/translate";
import { RoutineSkeleton } from "@/features/household/components/PageSkeletons";

export default function RoutinePage({ params }: PageProps<"/h/[code]/routine">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<RoutineSkeleton />}>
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
  const t = await getT();

  return (
    <ViewTransition enter="content-enter" default="none">
    <div className="flex flex-col gap-4">
      <header>
        <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
          {t("routine.eyebrow")}
        </p>
        <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">{t("routine.title")}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {t("routine.subtitle")}
        </p>
      </header>

      {favourites.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-paper p-8 text-center">
          <span aria-hidden="true" className="text-3xl text-terracotta">♡</span>
          <h2 className="mt-1 font-heading text-lg font-bold text-cocoa">{t("routine.saveFirst")}</h2>
          <p className="text-sm text-zinc-500">
            {t("routine.tapHeart")}{" "}
            <Link href={`/h/${code}/recipes`} className="font-bold text-terracotta hover:underline">
              {t("fav.discover")}
            </Link>
          </p>
        </div>
      )}

      {favourites.length > 0 && (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(230px,.8fr)] lg:items-start">
        {/* This week panel */}
        <section className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">{t("routine.thisWeek")}</p>
              <h2 className="mt-0.5 font-heading text-lg font-bold text-cocoa">{t("routine.oneDay")}</h2>
              <p className="mt-0.5 text-xs text-zinc-500">{t("routine.smallWin")}</p>
            </div>
            <span aria-hidden="true" className="text-3xl text-[#d7a76a]">✿</span>
          </div>
          <RoutineProgress plannedDays={new Set(routine.map((entry) => entry.dayOfWeek)).size} t={t} />
          <div className="mt-1 grid gap-3">
            {WEEK_ORDER.map((day) => {
            const dayName = t(`day.${day}` as "day.0");
            const entries = MEAL_ORDER.map((meal) => planned.get(`${day}-${meal}`)).filter(Boolean);
            return (
              <div key={dayName} className="rounded-xl border border-zinc-100 p-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-heading text-sm font-bold text-cocoa">{dayName}</h3>
                  {entries.length > 0 && (
                    <form action={clearRoutineSlot}>
                      <input type="hidden" name="code" value={code} />
                      <input type="hidden" name="day" value={day} />
                      <input type="hidden" name="meal" value="" />
                      <button className="rounded-md px-2 py-1 text-[0.6875rem] font-bold text-zinc-400 hover:bg-zinc-50 hover:text-zinc-600">
                        {t("routine.clearDay")}
                      </button>
                    </form>
                  )}
                </div>
                <div className="mt-1.5 flex flex-col gap-1">
                  {MEAL_ORDER.map((meal) => {
                    const entry = planned.get(`${day}-${meal}`);
                    return (
                      <div key={meal} className="flex items-center gap-2">
                        <span className="w-20 shrink-0 text-[0.6875rem] font-bold text-zinc-400">
                          {t(`slot.${meal}`)}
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
              </div>
            );
            })}
          </div>
        </section>

        {/* Aside: Miso + quote */}
        <aside className="grid gap-3.5 lg:sticky lg:top-24">
          <div className="rounded-[18px] border border-[#dce7d4] bg-[#eaf0e4] p-5 text-center dark:border-zinc-200 dark:bg-zinc-100">
            <Image src="/showcase/miso-app-icon.jpg" alt={t("recipes.chefAlt")} width={102} height={102} className="mx-auto h-[102px] w-[102px] rounded-[25px] border-4 border-[#fffdf6] object-cover dark:border-zinc-200" />
            <p className="font-accent mt-1 text-[0.9375rem] text-[#81976d]">{t("routine.misoSays")}</p>
            <h3 className="mt-1 font-heading text-lg font-bold leading-tight text-cocoa">{t("routine.blooms")}</h3>
            <p className="mt-2 text-xs leading-relaxed text-zinc-500">
              {t("routine.notAll")}
            </p>
          </div>
          <div className="rounded-[15px] bg-[#fbf0d6] p-4 text-center dark:border-zinc-200 dark:bg-zinc-100">
            <span aria-hidden="true" className="font-accent block text-4xl leading-none text-[#c69752]">“</span>
            <p className="font-accent mt-1 text-[0.9375rem] text-[#886844]">{t("routine.quote")}</p>
            <small className="mt-1 block text-[0.625rem] text-zinc-400">{t("routine.wisdom")}</small>
          </div>
        </aside>
      </div>
      )}
    </div>
    </ViewTransition>
  );
}

/** Progress bar: planned days out of 7, sage fill like the showcase. */
function RoutineProgress({ plannedDays, t }: { plannedDays: number; t: T }) {
  const percent = Math.round((plannedDays / 7) * 100);
  return (
    <div className="mt-4 flex items-center gap-3">
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100"
        role="progressbar"
        aria-valuenow={plannedDays}
        aria-valuemin={0}
        aria-valuemax={7}
        aria-label={t("routine.daysPlannedAria")}
      >
        <span className="block h-full rounded-full bg-gradient-to-r from-sage to-[#adc18f] transition-[width] duration-300" style={{ width: `${percent}%` }} />
      </div>
      <b className="whitespace-nowrap text-[0.625rem] text-[#8c9b74]">
        {t("routine.daysPlanned", { n: plannedDays })}
      </b>
    </div>
  );
}
