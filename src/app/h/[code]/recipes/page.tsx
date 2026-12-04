import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getActiveItems, getHousehold } from "@/database/queries";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { freshness, todayISO } from "@/lib/dates";
import DiscoverRecipes from "@/features/ai/components/DiscoverRecipes";
import { prefsLabel } from "@/lib/kitchenPrefs";
import { getKitchenPrefs } from "@/lib/getKitchenPrefs";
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
  const prefs = await getKitchenPrefs();

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
          A little inspiration for your table
        </p>
        <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">What shall we cook?</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Good things are growing in your kitchen. Let&apos;s make something of them.
        </p>
        <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-line-warm bg-white px-3 py-1 text-[0.6875rem] font-semibold text-zinc-500 shadow-sm dark:border-zinc-200 dark:bg-zinc-100">
          <Icon name="SPARKLES" size={12} className="text-terracotta" />
          Using your preferences:{" "}
          <span className="font-bold text-cocoa">{prefsLabel(prefs)}</span>
          <Link href="/account" className="font-bold text-terracotta underline underline-offset-2">
            Settings
          </Link>
        </p>
      </header>
      <DiscoverRecipes code={code} expiringFirst={expiringFirst} otherItems={otherItems} autoRun={false} />
    </div>
  );
}
