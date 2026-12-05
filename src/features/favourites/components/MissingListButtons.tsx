"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { type FavouriteMeal, type FavouriteIngredient } from "@/features/favourites/actions";
import { cookRecipe } from "@/features/ai/actions";
import { Icon } from "@/components/ui/icons";
import { useT } from "@/i18n/client";
import { addToList } from "@/features/shopping/actions";

/** Adds the missing ingredients of a favourite to the household shopping list. */
export default function MissingListButtons({ code, missing }: { code: string; missing: FavouriteIngredient[] }) {
  const [added, setAdded] = useState(false);
  const t = useT();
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
    <p className="text-xs font-semibold text-green-800">{t("fav.missingAdded")}</p>
  ) : (
    <button
      onClick={add}
      disabled={busy}
      className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
    >
      {busy ? t("shop.adding") : missing.length === 1 ? t("fav.addMissingOne") : t("fav.addMissing", { n: missing.length })}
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
  const t = useT();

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
      setResult({ missing: [{ name: err instanceof Error ? err.message : t("common.somethingWrong"), quantity: 0, unit: "" }] });
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    const shortfall = result.missing.filter((m) => m.quantity > 0);
    return (
      <div className="rounded-lg bg-green-50 p-2 text-xs">
        <p className="flex items-center gap-1.5 font-semibold text-green-800">
          <Icon name="CHECK" size={14} /> {t("recipes.kitchenUpdated")}
        </p>
        {shortfall.length > 0 ? (
          <p className="mt-1 text-zinc-700">
            {t("recipes.shortOn")} {shortfall.map((m) => `${m.name}${m.quantity > 0 ? ` (${m.quantity}${m.unit ? ` ${m.unit}` : ""})` : ""}`).join(", ")}.
          </p>
        ) : (
          <p className="mt-1 text-zinc-600">{t("fav.allInStock")}</p>
        )}
      </div>
    );
  }

  return (
    <button
      onClick={cook}
      disabled={busy}
      className="rounded-full bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
      title={deductions.length < meal.ingredients.length ? t("fav.someMissing") : undefined}
    >
      {busy ? t("recipes.updatingKitchen") : t("recipes.cookedThis")}
    </button>
  );
}
