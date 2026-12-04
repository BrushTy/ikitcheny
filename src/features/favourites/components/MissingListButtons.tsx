"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { type FavouriteMeal, type FavouriteIngredient } from "@/features/favourites/actions";
import { cookRecipe } from "@/features/ai/actions";
import { Icon } from "@/components/icons";
import { addToList } from "@/features/shopping/actions";

/** Adds the missing ingredients of a favourite to the household shopping list. */
export default function MissingListButtons({ code, missing }: { code: string; missing: FavouriteIngredient[] }) {
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      for (const m of missing.slice(0, 20)) {
        if (!m.name || m.quantity <= 0) continue;
        const fd = new FormData();
        fd.set("code", code);
        fd.set("name", `${m.name}${m.quantity ? ` ${m.quantity}${m.unit ? ` ${m.unit}` : ""}` : ""}`.slice(0, 80));
        await addToList(fd);
      }
      setAdded(true);
    } finally {
      setBusy(false);
    }
  }

  return added ? (
    <p className="text-xs font-semibold text-green-800">Missing ingredients added to the shopping list.</p>
  ) : (
    <button
      onClick={add}
      disabled={busy}
      className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
    >
      {busy ? "Adding…" : `Add ${missing.length} missing ingredient${missing.length === 1 ? "" : "s"} to shopping list`}
    </button>
  );
}

/** Cooks a favourite: deducts the resolved kitchen ingredients it uses, like
 * the recipe flow does. Shows what the kitchen was short of. */
export function CookFavouriteButton({
  code,
  meal,
  deductions,
}: {
  code: string;
  meal: FavouriteMeal;
  deductions: { itemId: string; quantity: number; name: string; unit: string }[];
}) {
  const [result, setResult] = useState<{ missing: { name: string; quantity: number; unit: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function cook() {
    setBusy(true);
    try {
      const out = await cookRecipe({
        code,
        deductions,
        recipe: { name: meal.name, steps: meal.steps, ingredients: meal.ingredients },
      });
      setResult(out);
      router.refresh(); // kitchen quantities changed
    } catch (err) {
      setResult({ missing: [{ name: err instanceof Error ? err.message : "Something went wrong.", quantity: 0, unit: "" }] });
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const shortfall = result.missing.filter((m) => m.quantity > 0);
    return (
      <div className="rounded-lg bg-green-50 p-2 text-xs">
        <p className="flex items-center gap-1.5 font-semibold text-green-800">
          <Icon name="CHECK" size={14} /> Kitchen updated
        </p>
        {shortfall.length > 0 ? (
          <p className="mt-1 text-zinc-700">
            You were short on: {shortfall.map((m) => `${m.name}${m.quantity > 0 ? ` (${m.quantity}${m.unit ? ` ${m.unit}` : ""})` : ""}`).join(", ")}.
          </p>
        ) : (
          <p className="mt-1 text-zinc-600">All ingredients were in stock.</p>
        )}
      </div>
    );
  }

  return (
    <button
      onClick={cook}
      disabled={busy}
      className="rounded-full bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
      title={deductions.length < meal.ingredients.length ? "Some ingredients are missing; cooking will deduct what is in stock" : undefined}
    >
      {busy ? "Updating kitchen…" : "I cooked this"}
    </button>
  );
}
