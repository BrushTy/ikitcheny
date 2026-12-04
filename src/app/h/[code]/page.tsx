import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { getActiveItems, getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";
import { freshness, freshnessLabel, todayISO } from "@/lib/dates";
import { getFavourites } from "@/features/favourites/actions";
import { getRoutine } from "@/features/routine/actions";
import LeaveHouseButton from "@/features/household/components/LeaveHouseButton";

/** Home dashboard (showcase #page-home): greeting, inspiration hero, storage
 * counts, gentle expiry reminder, quick actions, favourite-meal cards and a
 * quote strip. All data is real (items, routine, favourites); the hero photo
 * is showcase art, not fake data. */

const TONE_CLASSES = {
  fridge: "bg-peach-soft text-terracotta",
  freezer: "bg-sage-pale text-sky-700",
  pantry: "bg-[#f8eadb] text-cocoa-soft",
  soon: "bg-[#fbf0d4] text-[#a37c2e]",
} as const;

function toneFor(key: string): keyof typeof TONE_CLASSES {
  if (key === "freezer") return "freezer";
  if (key === "pantry") return "pantry";
  if (key === "soon") return "soon";
  return "fridge";
}

/** Ingredient → icon from the item name (keyword map, no DB change). */
export function ingredientIcon(name: string, location: string): Parameters<typeof Icon>[0]["name"] {
  const n = name.toLowerCase();
  if (/milk|susu/.test(n)) return "MILK";
  if (/egg|telur/.test(n)) return "EGG";
  if (/fish|ikan|salmon|tuna/.test(n)) return "FISH";
  if (/chicken|ayam|beef|daging|meat|daging|prawn|udang/.test(n)) return "BEEF";
  if (/rice|beras|bread|roti|pasta|mee|noodle|flour|tepung/.test(n)) return "WHEAT";
  if (/cheese|keju/.test(n)) return "CHEESE";
  if (/carrot|sayur|vegetable|spinach|bayam|tomato|cucumber|onion|pepper|cili|bawang/.test(n)) return "CARROT";
  if (/fruit|apple|epal|pisang|banana|orange|tembikai|melon|mango/.test(n)) return "APPLE";
  if (location === "freezer") return "SNOW";
  if (location === "pantry") return "PANTRY";
  return "FRIDGE";
}

export default function HomePage({ params }: PageProps<"/h/[code]">) {
  return (
    <main data-page-name="Home" className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your kitchen…</p>}>
        {params.then(({ code }) => <HomeDashboard code={code} />)}
      </Suspense>
    </main>
  );
}

async function HomeDashboard({ code }: { code: string }) {
  await connection(); // time-of-day greeting is per-request, computed once here
  const household = await getHousehold(code);
  if (!household) notFound();

  const user = await getSignedInUser();
  const membership = user ? await getMembership(household.id, user.id) : null;

  // Greeting computed on the server (after connection()) — no hydration
  // mismatch; guests get no name.
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kuala_Lumpur" }).format(
      new Date(),
    ),
  );
  const timeOfDay = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  const firstName =
    user?.user_metadata?.display_name?.split(" ")[0] ?? user?.user_metadata?.full_name?.split(" ")[0] ?? "";
  const dateEyebrow = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kuala_Lumpur",
  })
    .format(new Date())
    .toUpperCase();

  const items = await getActiveItems(household.id);
  const today = todayISO();
  const fridge = items.filter((item) => item.location === "fridge").length;
  const freezer = items.filter((item) => item.location === "freezer").length;
  const pantry = items.filter((item) => item.location === "pantry").length;
  const useSoon = items.filter((item) => ["expired", "today", "soon"].includes(freshness(item.expires_on, today)));
  const soonest = [...useSoon]
    .sort((a, b) => (a.expires_on ?? "9999").localeCompare(b.expires_on ?? "9999"))
    .slice(0, 3);

  // Today's planned meal, if the weekly routine has one.
  const routine = await getRoutine(code);
  const todayDow = new Date(`${today}T00:00:00`).getDay();
  const todaysMeal = routine.find((entry) => entry.dayOfWeek === todayDow)?.favouriteName ?? null;

  const favourites = await getFavourites(code).catch(() => []);

  const counts = [
    { key: "fridge", icon: "FRIDGE" as const, label: "In the fridge", value: fridge, sub: "fresh & ready", href: `/h/${code}/kitchen?spot=fridge` },
    { key: "freezer", icon: "SNOW" as const, label: "In the freezer", value: freezer, sub: "keeping cool", href: `/h/${code}/kitchen?spot=freezer` },
    { key: "pantry", icon: "PANTRY" as const, label: "In the pantry", value: pantry, sub: "cupboard favourites", href: `/h/${code}/kitchen?spot=pantry` },
    { key: "soon", icon: "CLOCK" as const, label: "Use these soon", value: useSoon.length, sub: "let's save them", href: `/h/${code}/kitchen?spot=soon` },
  ];

  const quickActions = [
    { href: `/h/${code}/kitchen?add=1`, icon: "PLUS" as const, title: "Add new groceries", text: "Keep your kitchen up to date", tone: "bg-peach-soft text-terracotta" },
    { href: `/h/${code}/kitchen?scan=1`, icon: "SCAN" as const, title: "Scan a grocery photo", text: "Let Miso help recognise your items", tone: "bg-sage-pale text-sky-700" },
    { href: `/h/${code}/recipes`, icon: "COOK" as const, title: "Find something to cook", text: "Lovely ideas from what you have", tone: "bg-[#fbf0d6] text-[#b79041]" },
  ];

  return (
    <ViewTransition enter="content-enter" default="none">
      <div className="flex flex-col gap-7">
        {/* Greeting + date eyebrow */}
        <header className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
              {dateEyebrow} <span className="text-caramel">✦</span>
            </p>
            <h1 className="mt-1.5 font-heading text-3xl font-bold leading-tight text-cocoa lg:text-4xl">
              Good {timeOfDay}
              {firstName ? `, ${firstName}` : ""}!
            </h1>
            <p className="mt-1.5 text-sm text-zinc-500">Your kitchen is looking lovely. What shall we make today?</p>
          </div>
          <div className="hidden shrink-0 items-center gap-2 rounded-full border border-line-warm bg-paper px-3 py-2 text-[10px] font-extrabold text-zinc-500 sm:flex">
            <Image
              src="/showcase/miso-app-icon.jpg"
              alt=""
              width={24}
              height={24}
              className="h-6 w-6 rounded-lg border border-[#f0d8ba] object-cover"
            />
            <span className="max-w-[160px] truncate">{household.name}</span> <span className="text-sage">✿</span>
          </div>
        </header>

        {/* Inspiration hero: today's planned meal wins over the generic one */}
        <section className="grid overflow-hidden rounded-[22px] border border-[#f0dcc3] bg-[#f6e4ce] shadow-[0_8px_24px_rgba(120,78,44,0.045)] sm:grid-cols-[1.05fr_.95fr] dark:border-zinc-200 dark:bg-zinc-100">
          <div className="p-7 lg:p-8">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#a8754e] dark:text-caramel">
              ✦ A little inspiration for today
            </p>
            <h2 className="mt-3 font-heading text-3xl leading-[0.98] text-[#674936] dark:text-zinc-800">
              {todaysMeal ? (
                <>
                  Today&apos;s meal:
                  <br />
                  <span className="font-accent text-terracotta">{todaysMeal}</span>
                </>
              ) : (
                <>
                  Something delicious
                  <br />
                  <span className="font-accent text-terracotta">starts right here.</span>
                </>
              )}
            </h2>
            <p className="mt-2.5 max-w-[330px] text-xs leading-relaxed text-zinc-500">
              {todaysMeal
                ? "It's on the weekly routine — everything you need is waiting in the kitchen."
                : "We've found lovely ideas using ingredients already waiting in your kitchen."}
            </p>
            <div className="mt-5">
              <Link
                href={todaysMeal ? `/h/${code}/routine` : `/h/${code}/recipes`}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-cocoa px-4 text-xs font-extrabold text-paper transition hover:-translate-y-px hover:bg-[#56382d]"
              >
                {todaysMeal ? "Today's meal" : "See today's recipe"} <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </div>
          <div className="relative hidden min-h-[210px] sm:block">
            <Image
              src="/showcase/tomato-spinach-pasta.jpg"
              alt="Creamy tomato and spinach pasta in a ceramic bowl"
              fill
              sizes="480px"
              className="object-cover [mask-image:linear-gradient(90deg,transparent_0%,#000_24%)]"
            />
            <div className="absolute bottom-4 right-6 rotate-[-4deg] rounded-xl border border-dashed border-[#dcb991] bg-[#fff8ed] px-3 py-2 text-center shadow-[0_5px_14px_rgba(101,67,50,0.07)]">
              <span className="font-accent block text-[10px] text-[#9b7457]">made with</span>
              <strong className="block font-heading text-xs font-bold text-[#b36f43]">♡ what you have</strong>
            </div>
          </div>
        </section>

        {/* Storage counts */}
        <section>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
                A quick little check-in
              </p>
              <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">Your kitchen at a glance</h2>
            </div>
            <Link href={`/h/${code}/kitchen`} className="px-1 pb-0.5 text-xs font-extrabold text-terracotta hover:underline">
              See all ingredients →
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {counts.map((count) => (
              <Link
                key={count.key}
                href={count.href}
                className={`relative flex flex-col gap-1.5 rounded-2xl border border-transparent p-4 transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)] ${TONE_CLASSES[toneFor(count.key)]}`}
              >
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/60">
                  <Icon name={count.icon} size={16} />
                </span>
                <span className="text-[10px] font-bold text-zinc-600">{count.label}</span>
                <span className="font-heading text-3xl font-bold leading-none text-cocoa">{count.value}</span>
                <span className="text-[10px] text-zinc-500">{count.sub}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Reminder + quick actions */}
        <div className="grid gap-3.5 lg:grid-cols-[1.2fr_.95fr]">
          <section className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">A gentle reminder</p>
                <h2 className="mt-0.5 font-heading text-lg font-bold text-cocoa">Use a little, waste a little less.</h2>
              </div>
              <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-sage-pale text-sky-700">
                <Icon name="SPROUT" size={18} />
              </span>
            </div>
            <p className="mb-3 mt-1.5 text-xs text-zinc-500">
              These ingredients would love to be part of your next meal.
            </p>
            <div className="grid gap-1.5">
              {soonest.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-zinc-300 p-3">
                  <Image
                    src="/showcase/miso-app-icon.jpg"
                    alt="Miso the kitchen cat"
                    width={44}
                    height={44}
                    className="h-11 w-11 rounded-xl object-cover"
                  />
                  <p className="font-accent text-sm text-zinc-500">
                    Everything looks lovely! Nothing needs saving today.
                  </p>
                </div>
              ) : (
                soonest.map((item) => {
                  const state = freshness(item.expires_on, today);
                  const pill =
                    state === "expired"
                      ? "bg-[#f8e3df] text-[#a84e43]"
                      : state === "today" || state === "soon"
                        ? "bg-[#fbf0d4] text-[#a37c2e]"
                        : "bg-sage-pale text-sky-700";
                  return (
                    <div key={item.id} className="flex items-center gap-2.5 rounded-xl bg-paper-2 px-2.5 py-2">
                      <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-[#f7eadb] text-[#a77c5c]">
                        <Icon name={ingredientIcon(item.name, item.location)} size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <strong className="block truncate text-sm text-cocoa">{item.name}</strong>
                        <small className="mt-0.5 block text-xs text-zinc-500">
                          {item.location === "fridge" ? "Fridge" : item.location === "freezer" ? "Freezer" : "Pantry"} ·{" "}
                          {Number(item.quantity)}
                          {item.unit ? ` ${item.unit}` : ""}
                        </small>
                      </div>
                      <span className={`whitespace-nowrap rounded-full px-2 py-1 text-[11px] font-extrabold ${pill}`}>
                        {freshnessLabel(item.expires_on, today)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            <Link
              href={`/h/${code}/kitchen`}
              className="mt-2 inline-block px-1 text-xs font-extrabold text-terracotta hover:underline"
            >
              Take a look at your kitchen →
            </Link>
          </section>

          <section className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
                  Make yourself at home
                </p>
                <h2 className="mt-0.5 font-heading text-lg font-bold text-cocoa">Little things, made easy.</h2>
              </div>
              <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-peach-soft text-terracotta">
                <Icon name="SPARKLES" size={18} />
              </span>
            </div>
            <div className="mt-2 grid">
              {quickActions.map((action) => (
                <Link
                  key={action.title}
                  href={action.href}
                  className="flex items-center gap-2.5 border-t border-zinc-100 px-0.5 py-2.5 text-sm transition first:border-t-0 hover:bg-cream"
                >
                  <span className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-xl ${action.tone}`}>
                    <Icon name={action.icon} size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block font-bold text-cocoa">{action.title}</strong>
                    <small className="mt-0.5 block text-xs text-zinc-500">{action.text}</small>
                  </span>
                  <span className="text-zinc-400">
                    <Icon name="CHEVRON" size={14} />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* Favourites */}
        <section>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
                A little something to look forward to
              </p>
              <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">Picked for your kitchen</h2>
            </div>
            <Link href={`/h/${code}/recipes`} className="px-1 pb-0.5 text-xs font-extrabold text-terracotta hover:underline">
              Explore all recipes →
            </Link>
          </div>
          {favourites.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-zinc-300 bg-paper p-6 text-center text-sm text-zinc-500">
              Your little cookbook is waiting — save a favourite and it will show up here.{" "}
              <Link href={`/h/${code}/recipes`} className="font-bold text-terracotta hover:underline">
                Explore recipes →
              </Link>
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {favourites.slice(0, 3).map((favourite) => (
                <Link
                  key={favourite.id}
                  href={`/h/${code}/routine`}
                  className="group grid grid-cols-[52px_1fr] gap-3 rounded-[14px] border border-line-warm bg-paper p-2 transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)]"
                  title={`Take a peek at ${favourite.name}`}
                >
                  <span className="grid h-[52px] w-[52px] place-items-center rounded-[10px] bg-peach-soft text-terracotta">
                    <Icon name="CHEF" size={24} />
                  </span>
                  <span className="min-w-0 py-0.5">
                    <span className="block text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#b38d6d]">
                      Favourite
                    </span>
                    <strong className="mt-0.5 block truncate font-heading text-sm font-bold text-cocoa">
                      {favourite.name}
                    </strong>
                    <small className="mt-0.5 block text-xs text-zinc-500 group-hover:text-terracotta">
                      Take a peek →
                    </small>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Quote strip */}
        <div className="flex items-center gap-2.5 rounded-[13px] bg-zinc-50 px-4 py-3 text-sm text-zinc-500">
          <span aria-hidden="true" className="text-lg text-terracotta">
            ♡
          </span>
          <span>
            <strong className="font-bold text-cocoa">A happy kitchen isn&apos;t about having everything.</strong>{" "}
            <span className="font-accent">It&apos;s about making something lovely with what you have.</span>
          </span>
          <span aria-hidden="true" className="ml-auto text-lg text-sage">
            ✿
          </span>
        </div>

        {/* Quiet role notice (slim line, not a banner) */}
        {membership && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-zinc-200 pt-4 text-xs text-zinc-500">
            <Icon name="USERS" size={14} className="text-zinc-400" />
            You&apos;re {membership === "owner" ? "an owner" : "a member"} of this house.
            {membership === "member" && <LeaveHouseButton code={code} compact />}
          </p>
        )}
      </div>
    </ViewTransition>
  );
}
