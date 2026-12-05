import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getHousehold } from "@/database/household-lookup";
import { getActiveItems } from "@/features/inventory/queries";
import { getCookHistory } from "@/features/ai/queries";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { freshness, todayISO } from "@/lib/dates";
import DiscoverRecipes from "@/features/ai/components/DiscoverRecipes";
import { prefsLabel } from "@/features/account/kitchen-prefs/prefs";
import { getKitchenPrefs } from "@/features/account/kitchen-prefs/server";
import { getLang } from "@/i18n/server";
import { makeT, type T } from "@/i18n/translate";
import { localeOf, type Lang } from "@/i18n/config";
import { RecipesSkeleton } from "@/features/household/components/PageSkeletons";

/** Discover recipes (showcase #page-recipes): hero banner, meal filters,
 * AI recipe cards and the detail dialog. The existing suggestMeals /
 * cookRecipe / saveFavourite actions power everything. */
export default function RecipesPage({ params }: PageProps<"/h/[code]/recipes">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<RecipesSkeleton />}>
        {params.then(({ code }) => <Recipes code={code} />)}
      </Suspense>
    </main>
  );
}

async function Recipes({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();
  const lang = await getLang();
  const t = makeT(lang);

  // Out-of-stock items (quantity 0) stay listed in the kitchen but are not
  // food you can cook with.
  const items = (await getActiveItems(household.id)).filter((item) => item.quantity > 0);
  const today = todayISO();
  const useSoon = items.filter((item) => ["expired", "today", "soon"].includes(freshness(item.expires_on, today)));
  const expiringFirst = useSoon.map(
    (item) => `${item.id.slice(0, 8)} ${item.name} (${freshness(item.expires_on, today).toLowerCase()})`,
  );
  const otherItems = items
    .filter((item) => !useSoon.includes(item))
    .map((item) => `${item.id.slice(0, 8)} ${item.name} (${Number(item.quantity)}${item.unit ? ` ${item.unit}` : ""})`);
  const [prefs, cooked] = await Promise.all([getKitchenPrefs(), getCookHistory(household.id)]);
  const history = cooked.map((entry) => ({
    id: entry.id,
    name: entry.recipe_name,
    by: entry.cooked_by,
    when: cookedLabel(entry.cooked_at, lang, t),
    steps: entry.steps,
    ingredients: entry.ingredients.map(({ name, quantity, unit }) => ({ name, quantity: Number(quantity) || 1, unit: unit ?? "" })),
  }));
  const kitchen = items.map((item) => ({ id: item.id, name: item.name }));

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
          {t("recipes.eyebrow")}
        </p>
        <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">{t("recipes.title")}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {t("recipes.subtitle")}
        </p>
        <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-line-warm bg-white px-3 py-1 text-[0.6875rem] font-semibold text-zinc-500 shadow-sm dark:border-zinc-200 dark:bg-zinc-100">
          <Icon name="SPARKLES" size={12} className="text-terracotta" />
          {t("recipes.usingPrefs")}{" "}
          <span className="font-bold text-cocoa">{prefsLabel(prefs, t)}</span>
          <Link href="/account" className="font-bold text-terracotta underline underline-offset-2">
            {t("recipes.settings")}
          </Link>
        </p>
      </header>
      <DiscoverRecipes
        code={code}
        expiringFirst={expiringFirst}
        otherItems={otherItems}
        autoRun={false}
        kitchen={kitchen}
        history={history}
      />
    </div>
  );
}

/** "Today, 7:42 pm" / "Yesterday, 1:05 pm" / "Wed 2 Dec, 8:10 pm" in Malaysia time. */
function cookedLabel(iso: string, lang: Lang, t: T): string {
  const tz = "Asia/Kuala_Lumpur";
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
  const date = new Date(iso);
  const time = new Intl.DateTimeFormat(lang === "ms" ? "ms-MY" : "en-MY", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true })
    .format(date)
    .toLowerCase();
  const now = new Date();
  if (day(date) === day(now)) return t("recipes.today", { time });
  if (day(date) === day(new Date(now.getTime() - 86400000))) return t("recipes.yesterday", { time });
  const label = new Intl.DateTimeFormat(localeOf(lang), { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(date);
  return `${label.replace(",", "")}, ${time}`;
}
