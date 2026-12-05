import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { getHousehold } from "@/database/household-lookup";
import { getActiveItems } from "@/features/inventory/queries";
import { getMemberCount } from "@/features/household/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";
import { freshness, freshnessLabel, todayISO } from "@/lib/dates";
import { getFavourites } from "@/features/favourites/actions";
import { getRoutine } from "@/features/routine/actions";
import LeaveHouseButton from "@/features/household/components/LeaveHouseButton";
import JoinHouseCard from "@/features/household/components/JoinHouseCard";
import MisoTour from "@/features/onboarding/components/MisoTour";
import { getMainOwnerId } from "@/features/household/actions";
import { ingredientIcon } from "@/lib/ingredientIcon";
import { HomeSkeleton } from "@/features/household/components/PageSkeletons";
import { getLang } from "@/i18n/server";
import { makeT } from "@/i18n/translate";
import { localeOf } from "@/i18n/config";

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

/** Accounts created from this moment on get Miso's welcome tour once; older
 * accounts (everyone using the app before the tour existed) never do. */
const TOUR_SINCE = new Date("2026-12-04T15:00:00Z");

export default function HomePage({ params, searchParams }: PageProps<"/h/[code]">) {
  return (
    <main data-page-name="Home" className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<HomeSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ code }, query]) => (
          <HomeDashboard code={code} forceTour={query.tour === "1"} />
        ))}
      </Suspense>
    </main>
  );
}

async function HomeDashboard({ code, forceTour }: { code: string; forceTour: boolean }) {
  await connection(); // time-of-day greeting is per-request, computed once here
  const household = await getHousehold(code);
  if (!household) notFound();
  const lang = await getLang();
  const t = makeT(lang);

  const user = await getSignedInUser();
  const membership = user ? await getMembership(household.id, user.id) : null;
  // Miso's tour: new accounts only, once, and only inside a house they're in
  // (?tour=1 shows it to anyone, for testing and demos).
  const isNewAccount = !!user && new Date(user.created_at) >= TOUR_SINCE && !user.user_metadata?.tour_done;
  const showTour = forceTour || (!!membership && isNewAccount);

  // Non-members (e.g. just scanned the house QR) get a Join / Sign in card.
  const hasOwner = membership ? true : (await getMainOwnerId(household.id)) !== null;

  // Greeting computed on the server (after connection()) — no hydration
  // mismatch; guests get no name.
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kuala_Lumpur" }).format(
      new Date(),
    ),
  );
  const greeting = hour < 12 ? t("home.morning") : hour < 18 ? t("home.afternoon") : t("home.evening");
  const firstName =
    user?.user_metadata?.display_name?.split(" ")[0] ?? user?.user_metadata?.full_name?.split(" ")[0] ?? "";
  const dateEyebrow = new Intl.DateTimeFormat(localeOf(lang), {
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
  const useSoon = items.filter((item) => item.quantity > 0 && ["expired", "today", "soon"].includes(freshness(item.expires_on, today)));
  const soonest = [...useSoon]
    .sort((a, b) => (a.expires_on ?? "9999").localeCompare(b.expires_on ?? "9999"))
    .slice(0, 3);

  // Today's planned meal, if the weekly routine has one.
  const routine = await getRoutine(code);
  const todayDow = new Date(`${today}T00:00:00`).getDay();
  const todaysMeal = routine.find((entry) => entry.dayOfWeek === todayDow)?.favouriteName ?? null;

  const favourites = await getFavourites(code).catch(() => []);

  const counts = [
    { key: "fridge", icon: "FRIDGE" as const, label: t("home.inFridge"), short: t("common.fridge"), value: fridge, href: `/h/${code}/kitchen?spot=fridge` },
    { key: "freezer", icon: "SNOW" as const, label: t("home.inFreezer"), short: t("common.freezer"), value: freezer, href: `/h/${code}/kitchen?spot=freezer` },
    { key: "pantry", icon: "PANTRY" as const, label: t("home.inPantry"), short: t("common.pantry"), value: pantry, href: `/h/${code}/kitchen?spot=pantry` },
    { key: "soon", icon: "CLOCK" as const, label: t("home.useSoon"), short: t("home.useSoonShort"), value: useSoon.length, href: `/h/${code}/kitchen?spot=soon` },
  ];

  // The three main things people come here to do, shown first as big tiles.
  const quickActions = [
    { href: `/h/${code}/kitchen?add=1`, icon: "PLUS" as const, title: t("home.addGroceries"), tone: "bg-peach-soft text-terracotta" },
    { href: `/h/${code}/kitchen?scan=1`, icon: "SCAN" as const, title: t("home.scanPhoto"), tone: "bg-sage-pale text-sky-700" },
    { href: `/h/${code}/recipes`, icon: "COOK" as const, title: t("home.recipeIdeas"), tone: "bg-[#fbf0d6] text-[#b79041]" },
  ];

  return (
    <ViewTransition enter="content-enter" default="none">
      <div className="flex flex-col gap-7">
        {/* Greeting + date eyebrow */}
        <header className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
              {dateEyebrow} <span className="text-caramel">✦</span>
            </p>
            <h1 className="mt-1.5 font-heading text-3xl font-bold leading-tight text-cocoa lg:text-4xl">
              {greeting}
              {firstName ? `, ${firstName}` : ""}!
            </h1>
            <p className="mt-1.5 text-sm text-zinc-500">{t("home.whatToDo")}</p>
          </div>
          <div className="hidden shrink-0 items-center gap-2 rounded-full border border-line-warm bg-paper px-3 py-2 text-[0.625rem] font-extrabold text-zinc-500 sm:flex">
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

        {showTour && <MisoTour houseName={household.name} firstName={firstName} userId={user?.id} force={forceTour} />}

        {!membership && (
          <JoinHouseCard
            code={code}
            houseName={household.name}
            signedIn={!!user}
            hasOwner={hasOwner}
            memberCount={await getMemberCount(household.id)}
            returnTo={`/h/${code}`}
          />
        )}

        {/* 1. What do you want to do? Three big, clear actions first. */}
        <section aria-label={t("home.quickActions")} data-tour="actions" className="grid grid-cols-3 gap-2.5">
          {quickActions.map((action) => (
            <Link
              key={action.title}
              href={action.href}
              data-tour={action.href.endsWith("/recipes") ? "recipes" : undefined}
              className="flex flex-col items-center gap-2 rounded-[18px] border border-line-warm bg-paper px-2 py-4 text-center shadow-[0_5px_18px_rgba(107,74,59,0.035)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)] sm:flex-row sm:px-4 sm:text-left"
            >
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${action.tone}`}>
                <Icon name={action.icon} size={22} />
              </span>
              <strong className="text-xs font-extrabold leading-tight text-cocoa sm:text-sm">{action.title}</strong>
            </Link>
          ))}
        </section>

        {/* 2. Use these soon: the most useful info on the page. */}
        <section data-tour="soon" className="rounded-[18px] border border-line-warm bg-paper p-4 shadow-[0_5px_18px_rgba(107,74,59,0.025)] sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-cocoa">
              <Icon name="CLOCK" size={18} className="text-terracotta" /> {t("home.useSoon")}
              {useSoon.length > 0 && (
                <span className="rounded-full bg-[#fbf0d4] px-2 py-0.5 text-xs font-extrabold text-[#a37c2e]">{useSoon.length}</span>
              )}
            </h2>
            <Link href={`/h/${code}/kitchen?spot=soon`} className="text-xs font-extrabold text-terracotta hover:underline">
              {t("common.seeAll")}
            </Link>
          </div>
          <div className="mt-3">
            <div className="grid gap-1.5">
              {soonest.length === 0 ? (
                <p className="rounded-xl border border-dashed border-zinc-300 p-3 text-sm text-zinc-500">
                  {t("home.nothingExpiring")}
                </p>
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
                          {item.location === "fridge" ? t("common.fridge") : item.location === "freezer" ? t("common.freezer") : t("common.pantry")} ·{" "}
                          {Number(item.quantity)}
                          {item.unit ? ` ${item.unit}` : ""}
                        </small>
                      </div>
                      <span className={`whitespace-nowrap rounded-full px-2 py-1 text-[0.6875rem] font-extrabold ${pill}`}>
                        {freshnessLabel(item.expires_on, today, t)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>

        {/* 3. Kitchen at a glance: one compact row, each opens My kitchen filtered. */}
        <section aria-label={t("home.atAGlance")} className="grid grid-cols-4 gap-2">
          {counts.map((count) => (
            <Link
              key={count.key}
              href={count.href}
              title={count.label}
              className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-3 text-center transition hover:-translate-y-0.5 ${TONE_CLASSES[toneFor(count.key)]}`}
            >
              <Icon name={count.icon} size={16} />
              <span className="font-heading text-xl font-bold leading-none text-cocoa">{count.value}</span>
              <span className="text-[0.625rem] font-bold leading-tight text-zinc-600">{count.short}</span>
            </Link>
          ))}
        </section>

        {/* Inspiration hero: today's planned meal wins over the generic one.
            On phones it only shows when there's a meal planned for today. */}
        <section className={`${todaysMeal ? "grid" : "hidden sm:grid"} overflow-hidden rounded-[22px] border border-[#f0dcc3] bg-[#f6e4ce] shadow-[0_8px_24px_rgba(120,78,44,0.045)] sm:grid-cols-[1.05fr_.95fr] dark:border-zinc-200 dark:bg-zinc-100`}>
          <div className="p-7 lg:p-8">
            <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.12em] text-[#a8754e] dark:text-caramel">
              {t("home.inspiration")}
            </p>
            <h2 className="mt-3 font-heading text-3xl leading-[0.98] text-[#674936] dark:text-zinc-800">
              {todaysMeal ? (
                <>
                  {t("home.todaysMeal")}
                  <br />
                  <span className="font-accent text-terracotta">{todaysMeal}</span>
                </>
              ) : (
                <>
                  {t("home.somethingDelicious")}
                  <br />
                  <span className="font-accent text-terracotta">{t("home.startsHere")}</span>
                </>
              )}
            </h2>
            <p className="mt-2.5 max-w-[330px] text-xs leading-relaxed text-zinc-500">
              {todaysMeal
                ? t("home.routineNote")
                : t("home.ideasNote")}
            </p>
            <div className="mt-5">
              <Link
                href={todaysMeal ? `/h/${code}/routine` : `/h/${code}/recipes`}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl bg-cocoa px-4 text-xs font-extrabold text-paper transition hover:-translate-y-px hover:bg-[#56382d]"
              >
                {todaysMeal ? t("home.todaysMealButton") : t("home.seeRecipe")} <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </div>
          <div className="relative hidden min-h-[210px] sm:block">
            <Image
              src="/showcase/tomato-spinach-pasta.jpg"
              alt={t("home.heroAlt")}
              fill
              sizes="480px"
              className="object-cover [mask-image:linear-gradient(90deg,transparent_0%,#000_24%)]"
            />
            <div className="absolute bottom-4 right-6 rotate-[-4deg] rounded-xl border border-dashed border-[#dcb991] bg-[#fff8ed] px-3 py-2 text-center shadow-[0_5px_14px_rgba(101,67,50,0.07)] dark:border-zinc-200 dark:bg-zinc-100">
              <span className="font-accent block text-[0.625rem] text-[#9b7457]">{t("home.madeWith")}</span>
              <strong className="block font-heading text-xs font-bold text-[#b36f43]">{t("home.whatYouHave")}</strong>
            </div>
          </div>
        </section>

        {/* Favourites */}
        <section>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-heading text-xl font-bold text-cocoa">{t("home.favourites")}</h2>
            </div>
            <Link href={`/h/${code}/recipes`} className="px-1 pb-0.5 text-xs font-extrabold text-terracotta hover:underline">
              {t("home.exploreAll")}
            </Link>
          </div>
          {favourites.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-zinc-300 bg-paper p-6 text-center text-sm text-zinc-500">
              {t("home.cookbookEmpty")}{" "}
              <Link href={`/h/${code}/recipes`} className="font-bold text-terracotta hover:underline">
                {t("home.exploreRecipes")}
              </Link>
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {favourites.slice(0, 3).map((favourite) => (
                <Link
                  key={favourite.id}
                  href={`/h/${code}/routine`}
                  className="group grid grid-cols-[52px_1fr] gap-3 rounded-[14px] border border-line-warm bg-paper p-2 transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)]"
                  title={t("home.peekAt", { name: favourite.name })}
                >
                  <span className="grid h-[52px] w-[52px] place-items-center rounded-[10px] bg-peach-soft text-terracotta">
                    <Icon name="CHEF" size={24} />
                  </span>
                  <span className="min-w-0 py-0.5">
                    <span className="block text-[0.5625rem] font-extrabold uppercase tracking-[0.08em] text-[#b38d6d]">
                      {t("home.favourite")}
                    </span>
                    <strong className="mt-0.5 block truncate font-heading text-sm font-bold text-cocoa">
                      {favourite.name}
                    </strong>
                    <small className="mt-0.5 block text-xs text-zinc-500 group-hover:text-terracotta">
                      {t("home.peek")}
                    </small>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Quiet role notice (slim line, not a banner) */}
        {membership && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-zinc-200 pt-4 text-xs text-zinc-500">
            <Icon name="USERS" size={14} className="text-zinc-400" />
            {membership === "owner" ? t("home.youreOwner") : t("home.youreMember")}
            {membership === "member" && <LeaveHouseButton code={code} compact />}
          </p>
        )}
      </div>
    </ViewTransition>
  );
}
