import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { getActiveItems, getHousehold } from "@/database/queries";
import { getFavourites, type FavouriteMeal } from "@/features/favourites/actions";
import FavouritesBoard from "@/features/favourites/components/FavouritesBoard";
import { FavouritesSkeleton } from "@/features/household/components/PageSkeletons";

/** Favourite recipes (showcase #page-favourites): the personal collection as
 * showcase-style cards with a view dialog (ingredients have/missing + steps)
 * and delete with confirm. Cooking and missing-to-list use the existing
 * CookFavouriteButton/MissingListButtons logic inside the board. */
export default function FavouritesPage({ params }: PageProps<"/h/[code]/favourites">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<FavouritesSkeleton />}>
        {params.then(({ code }) => <Favourites code={code} />)}
      </Suspense>
    </main>
  );
}

async function Favourites({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const [favourites, items] = await Promise.all([getFavourites(code), getActiveItems(household.id)]);
  // Out-of-stock items (quantity 0) count as missing.
  const byId = new Map(items.filter((item) => item.quantity > 0).map((item) => [item.id, item]));

  const rows = favourites.map((meal) => ({
    meal,
    lines: meal.resolved.map((ingredient) => ({
      ingredient,
      resolvedId: ingredient.resolvedId,
      have: ingredient.resolvedId ? byId.get(ingredient.resolvedId) ?? null : null,
    })),
  }));

  return (
    <ViewTransition enter="content-enter" default="none">
      <div className="flex flex-col gap-6">
        <header>
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            Your personal recipe collection
          </p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">Little favourites</h1>
          <p className="mt-1 text-sm text-zinc-500">The lovely things you&apos;d like to make again.</p>
        </header>

        <div className="flex items-center gap-3.5 rounded-[15px] border border-[#f0ded4] bg-[#f7e9e0] p-4 dark:border-zinc-200 dark:bg-zinc-100">
          <span aria-hidden="true" className="text-3xl text-[#c47d66]">♡</span>
          <div>
            <strong className="font-heading text-[0.9375rem] font-bold text-[#765341] dark:text-zinc-800">
              Saved with a little love.
            </strong>
            <p className="mt-0.5 text-xs text-zinc-500">
              Keep your favourite recipes close for the next time you&apos;re wondering what to cook.
            </p>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-paper p-8 text-center">
            <span aria-hidden="true" className="text-3xl text-terracotta">♡</span>
            <h2 className="mt-1 font-heading text-lg font-bold text-cocoa">Your little cookbook is waiting.</h2>
            <p className="text-sm text-zinc-500">
              Tap the heart on a recipe to keep it close.{" "}
              <Link href={`/h/${code}/recipes`} className="font-bold text-terracotta hover:underline">
                Discover recipes →
              </Link>
            </p>
          </div>
        ) : (
          <>
            <Link
              href={`/h/${code}/routine`}
              className="inline-flex items-center gap-2 self-start rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs font-bold text-zinc-800 transition hover:bg-zinc-100 dark:text-zinc-800"
            >
              <Icon name="CHECKLIST" size={14} /> Plan these in your weekly routine
            </Link>
            <FavouritesBoard
              code={code}
              rows={rows.map(({ meal, lines }) => ({
                meal: meal as FavouriteMeal,
                lines: lines.map(({ ingredient, resolvedId, have }) => ({
                  ingredient,
                  resolvedId,
                  have: have ? { id: have.id, quantity: Number(have.quantity), unit: have.unit } : null,
                })),
              }))}
            />
          </>
        )}
      </div>
    </ViewTransition>
  );
}
