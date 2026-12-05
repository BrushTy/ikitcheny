"use client";

/* Recipe card and detail dialog for Discover recipes. Split out of
 * DiscoverRecipes.tsx; props mirror what the board renders. */

import { useState } from "react";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { useEscapeClose } from "@/hooks/useEscapeClose";
import { saveFavourite } from "@/features/favourites/actions";
import { useRouter } from "next/navigation";
import { cookRecipe } from "@/features/ai/actions";
import { useT } from "@/i18n/client";
import { MEAL_ICONS } from "./DiscoverRecipes";
import type { Recipe } from "@/features/ai/actions";

export function RecipeCard({
  code,
  recipe,
  tone,
  onOpen,
}: {
  code: string;
  recipe: Recipe;
  tone: string;
  onOpen: () => void;
}) {
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const t = useT();
  // Same rule the detail dialog uses: an ingredient is "in your kitchen"
  // when the AI resolved it to an inventory item (itemId !== null).
  const inKitchen = recipe.ingredients.filter((ing) => ing.itemId !== null).length;
  const total = recipe.ingredients.length;

  async function save() {
    const result = await saveFavourite({
      code,
      name: recipe.name,
      steps: recipe.steps,
      ingredients: recipe.ingredients,
    });
    if (result.ok) {
      setSaved(true);
      toast(t("recipes.tucked"));
    } else if (result.duplicate) {
      toast(t("recipes.already"));
      setSaved(true);
    } else {
      toast(t("recipes.saveFailed"));
    }
  }

  return (
    <article className="overflow-hidden rounded-[15px] border border-line-warm bg-paper transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)]">
      <div className={`relative flex h-[110px] items-center justify-center ${tone}`}>
        <Icon name={MEAL_ICONS.any} size={40} className="opacity-70" />
        <span className="absolute left-2.5 top-2.5 rounded-full bg-[#fff8edeb] px-2 py-1 text-[0.5625rem] font-extrabold uppercase tracking-[0.08em] text-[#9b704c]">
          {t("recipes.idea")}
        </span>
        <button
          type="button"
          onClick={save}
          aria-label={saved ? t("recipes.savedAria", { name: recipe.name }) : t("recipes.saveAria", { name: recipe.name })}
          title={saved ? t("recipes.savedTitle") : t("recipes.saveTitle")}
          className={`absolute right-2.5 top-2.5 grid h-[29px] w-[29px] place-items-center rounded-full ${
            saved ? "bg-[#f8e4dd] text-[#bf705a]" : "bg-[#fffaf1] text-[#a77c64]"
          }`}
        >
          <Icon name={saved ? "HEART_FILLED" : "HEART"} size={15} />
        </button>
      </div>
      <div className="p-3">
        <h3 className="font-heading text-[0.9375rem] font-bold leading-tight text-cocoa">{recipe.name}</h3>
        <p className="mt-1 line-clamp-2 min-h-[27px] text-xs leading-relaxed text-zinc-500">
          {t("recipes.uses", { have: inKitchen, total })}
        </p>
        <div className="mt-2.5 flex items-center gap-2.5 text-xs text-zinc-500">
          <span className="flex items-center gap-1">
            <Icon name="CHECKLIST" size={11} /> {t("recipes.steps", { n: recipe.steps.length })}
          </span>
          <span className="ml-auto font-extrabold text-sky-700">
            {t("recipes.inKitchenCount", { have: inKitchen, total })}
          </span>
        </div>
        <div className="mt-2.5 border-t border-zinc-100 pt-2.5">
          <button
            type="button"
            onClick={onOpen}
            className="text-xs font-extrabold text-terracotta hover:underline"
          >
            {t("recipes.viewRecipe")}
          </button>
        </div>
      </div>
    </article>
  );
}

export function RecipeDialog({
  code,
  recipe,
  onClose,
}: {
  code: string;
  recipe: Recipe;
  onClose: () => void;
}) {
  const toast = useToast();
  const router = useRouter();
  const setOverlayRef = useEscapeClose(true, onClose);
  const [cooked, setCooked] = useState(false);
  const t = useT();
  const [missing, setMissing] = useState<{ name: string; quantity: number; unit: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);

  async function markCooked() {
    setBusy(true);
    try {
      const deductions = recipe.ingredients
        .filter((ing) => ing.itemId !== null)
        .map((ing) => ({ itemId: ing.itemId as string, quantity: ing.quantity, name: ing.name, unit: ing.unit }));
      const result = await cookRecipe({ code, deductions, recipe });
      setMissing(result.missing);
      setCooked(true);
      router.refresh(); // kitchen quantities and cook history changed
    } catch (err) {
      setMissing([{ name: err instanceof Error ? err.message : t("common.somethingWrong"), quantity: 0, unit: "" }]);
    } finally {
      setBusy(false);
    }
  }

  // Before cooking: put everything the kitchen doesn't have in the basket.
  const notInKitchen = recipe.ingredients.filter((ing) => !ing.itemId);
  const [basketed, setBasketed] = useState(false);
  async function addNotInKitchen() {
    const { addToList } = await import("@/features/shopping/actions");
    setBasketed(true);
    try {
      for (const ing of notInKitchen) {
        const fd = new FormData();
        fd.set("code", code);
        fd.set("name", ing.name.slice(0, 80));
        fd.set("quantity", String(ing.quantity || 1));
        fd.set("unit", ing.unit);
        await addToList(fd);
      }
      toast(notInKitchen.length === 1 ? t("recipes.addedOneToList") : t("recipes.addedToList", { n: notInKitchen.length }));
    } catch {
      setBasketed(false);
      toast(t("recipes.addListFailed"));
    }
  }

  async function addMissing() {
    if (!missing) return;
    const { addToList } = await import("@/features/shopping/actions");
    for (const m of missing) {
      if (!m.name || m.quantity <= 0) continue;
      const fd = new FormData();
      fd.set("code", code);
      fd.set("name", `${m.name}${m.quantity ? ` ${m.quantity}${m.unit ? ` ${m.unit}` : ""}` : ""}`.slice(0, 80));
      await addToList(fd);
    }
    setAdded(true);
    toast(t("recipes.missingAdded"));
  }

  return (
    <div
      ref={setOverlayRef}
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={recipe.name}
    >
      <div
        className="max-h-[85dvh] w-full max-w-[590px] overflow-auto overscroll-contain rounded-[20px] border border-zinc-200 bg-paper p-6 shadow-[0_25px_100px_rgba(69,45,30,0.24)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
              {t("recipes.dialogEyebrow")}
            </p>
            <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">{t("recipes.letsMake")}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-50 text-cocoa-soft hover:bg-zinc-100"
          >
            <Icon name="X" size={15} />
          </button>
        </div>
        <h3 className="mt-3 font-heading text-2xl font-bold text-cocoa">{recipe.name}</h3>
        <div className="mt-2 flex gap-3 border-b border-zinc-100 pb-3 text-xs text-zinc-500">
          <span className="flex items-center gap-1.5">
            <Icon name="CHECKLIST" size={13} /> {t("recipes.steps", { n: recipe.steps.length })}
          </span>
          <span className="flex items-center gap-1.5">
            <Icon name="USER" size={13} /> {t("recipes.ingredientsCount", { n: recipe.ingredients.length })}
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-[.85fr_1.15fr]">
          <div>
            <h4 className="font-heading text-sm font-bold text-zinc-700">{t("recipes.gather")}</h4>
            <ul className="mt-2 grid gap-2">
              {recipe.ingredients.map((ing, i) => (
                <li key={i} className="flex items-center gap-2 text-xs text-cocoa-soft">
                  <span
                    className={`grid h-[15px] w-[15px] shrink-0 place-items-center rounded-[5px] ${
                      ing.itemId ? "bg-sage-pale text-sky-700" : "bg-[#fae9d8] text-terracotta"
                    }`}
                  >
                    <Icon name={ing.itemId ? "CHECK" : "PLUS"} size={10} />
                  </span>
                  {ing.name} ({ing.quantity}
                  {ing.unit ? ` ${ing.unit}` : ""})
                  {!ing.itemId && <span className="text-terracotta">{t("recipes.addToListTag")}</span>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-heading text-sm font-bold text-zinc-700">{t("recipes.stepByStep")}</h4>
            <ol className="mt-2 grid gap-2.5">
              {recipe.steps.map((step, i) => (
                <li key={i} className="relative pl-6 text-xs leading-relaxed text-cocoa-soft">
                  <span className="absolute left-0 top-0 grid h-[17px] w-[17px] place-items-center rounded-full bg-[#f6eadc] text-[0.5625rem] font-extrabold text-terracotta">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {!cooked && notInKitchen.length > 0 && !basketed && (
            <button
              type="button"
              onClick={addNotInKitchen}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-peach-soft px-4 text-xs font-extrabold text-terracotta transition hover:brightness-95"
            >
              <Icon name="BASKET" size={14} /> {t("recipes.addMissingN", { n: notInKitchen.length })}
            </button>
          )}
          {!cooked ? (
            <button
              type="button"
              onClick={markCooked}
              disabled={busy}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-green-600 px-4 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
            >
              <Icon name="CHECK" size={14} /> {busy ? t("recipes.updatingKitchen") : t("recipes.cookedThis")}
            </button>
          ) : (
            <>
              <p className="w-full rounded-xl bg-sage-pale px-3 py-2 text-xs font-bold text-sky-700">
                {missing && missing.length === 0 ? t("recipes.kitchenUpdatedAll") : t("recipes.kitchenUpdated")}
              </p>
              {missing && missing.length > 0 && (
                <>
                  <p className="w-full text-xs text-zinc-500">
                    {t("recipes.shortOn")}{" "}
                    {missing.map((m) => `${m.name}${m.quantity > 0 ? ` (${m.quantity}${m.unit ? ` ${m.unit}` : ""})` : ""}`).join(", ")}.
                  </p>
                  {!added && (
                    <button
                      type="button"
                      onClick={addMissing}
                      className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-green-600 px-4 text-xs font-extrabold text-white transition hover:bg-green-700"
                    >
                      <Icon name="BASKET" size={14} /> {t("recipes.addMissing")}
                    </button>
                  )}
                </>
              )}
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 rounded-xl bg-zinc-50 px-4 text-xs font-extrabold text-cocoa-soft"
          >
            {t("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}
