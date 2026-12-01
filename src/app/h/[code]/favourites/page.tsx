import { Suspense } from "react";
import { notFound } from "next/navigation";
import RemoveFavouriteButton from "./RemoveFavouriteButton";
import MissingListButtons, { CookFavouriteButton } from "./MissingListButtons";
import { getActiveItems, getHousehold, type Item } from "@/lib/data";
import type { FavouriteIngredient, FavouriteMeal } from "@/app/actions";
import { getFavourites } from "@/app/actions";

export default function FavouritesPage({ params }: PageProps<"/h/[code]/favourites">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your favourites…</p>}>
        {params.then(({ code }) => <Favourites code={code} />)}
      </Suspense>
    </main>
  );
}

type Line = { ingredient: FavouriteIngredient; resolvedId: string | null; have: Item | null };

async function Favourites({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const [favourites, items] = await Promise.all([getFavourites(code), getActiveItems(household.id)]);
  const byId = new Map(items.map((item) => [item.id, item]));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
          <h1 className="text-2xl font-bold">Favourite meals</h1>
          <p className="mt-1 text-sm text-zinc-600">Saved by the whole house, ready to cook again.</p>
        </div>
        <div className="flex gap-2">
          <a
            href={`/h/${code}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 active:scale-95 dark:bg-zinc-100"
          >
            ← Back to kitchen
          </a>
          <a
            href={`/h/${code}/routine`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 active:scale-95 dark:bg-zinc-100"
          >
            📅 Weekly routine
          </a>
        </div>
      </header>

      {favourites.length === 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-10 text-center">
          <p className="text-4xl">⭐</p>
          <p className="mt-3 text-lg font-semibold text-amber-900">No favourites yet</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-600">
            Get recipe ideas on the kitchen page and tap the <span className="text-lg">☆</span> on any dish you like —
            it will be saved here for the whole house.
          </p>
        </div>
      )}

      <ul className="flex flex-col gap-4 lg:grid lg:grid-cols-2 xl:grid-cols-3">
        {favourites.map((meal) => {
          const lines: Line[] = meal.resolved.map((ingredient) => ({
            ingredient,
            resolvedId: ingredient.resolvedId,
            have: ingredient.resolvedId ? byId.get(ingredient.resolvedId) ?? null : null,
          }));
          const missing = lines.filter((line) => !line.have);
          const cookable = lines
            .filter((line) => line.have)
            .map((line) => ({
              itemId: line.resolvedId as string,
              quantity: line.ingredient.quantity,
              name: line.ingredient.name,
              unit: line.ingredient.unit,
            }));
          return (
            <li key={meal.id} className="flex flex-col rounded-2xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{meal.name}</h2>
                <RemoveFavouriteButton code={code} id={meal.id} name={meal.name} />
              </div>
              {meal.added_by && <p className="mt-0.5 text-xs text-zinc-500">saved by {meal.added_by}</p>}

              {meal.steps.length > 0 && (
                <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm text-zinc-700">
                  {meal.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              )}

              {lines.length > 0 && (
                <div className="mt-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Ingredients</p>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {lines.map(({ ingredient, have }) => (
                      <li key={ingredient.name} className={have ? "text-zinc-700" : "text-red-700"}>
                        {ingredient.name} ({ingredient.quantity}
                        {ingredient.unit ? ` ${ingredient.unit}` : ""}) —{" "}
                        {have ? `in kitchen ✓ (${Number(have.quantity)}${have.unit ? ` ${have.unit}` : ""})` : "missing"}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-3 flex flex-col gap-2">
                {missing.length > 0 && <MissingListButtons code={code} meal={meal} missing={missing.map((line) => line.ingredient)} />}
                <CookFavouriteButton code={code} meal={meal} deductions={cookable} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
