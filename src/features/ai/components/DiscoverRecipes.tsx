"use client";

import { useActionState, useEffect, useState, startTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/i18n/client";
import type { MessageKey } from "@/i18n/translate";
import { useEscapeClose } from "@/hooks/useEscapeClose";
import { cookRecipe, findRecipe, suggestMeals, type Recipe, type RecipesResult } from "@/features/ai/actions";
import { saveFavourite } from "@/features/favourites/actions";

const MEALS = ["any", "breakfast", "lunch", "dinner", "snack"] as const;
type Meal = (typeof MEALS)[number];

const MEAL_LABELS: Record<Meal, MessageKey> = {
  any: "meal.any",
  breakfast: "meal.breakfast",
  lunch: "meal.lunch",
  dinner: "meal.dinner",
  snack: "meal.snack",
};

const MEAL_ICONS: Record<Meal, Parameters<typeof Icon>[0]["name"]> = {
  any: "SPARKLES",
  breakfast: "EGG",
  lunch: "COOK",
  dinner: "CHEF",
  snack: "APPLE",
};

const MEAL_TONES = [
  "bg-peach-soft text-terracotta",
  "bg-sage-pale text-sky-700",
  "bg-[#fbf0d6] text-[#b79041]",
  "bg-[#f8e4df] text-[#b87565]",
] as const;

export type CookHistoryRow = {
  id: string;
  name: string;
  by: string | null;
  /** Ready-made label from the server, e.g. "Today, 7:42 pm". */
  when: string;
  steps: string[];
  ingredients: { name: string; quantity: number; unit: string }[];
};

type Props = {
  code: string;
  expiringFirst: string[];
  otherItems: string[];
  autoRun: boolean;
  /** Kitchen items (in stock) so a recipe from the history can be matched
   * against what's in the kitchen today. */
  kitchen?: { id: string; name: string }[];
  history?: CookHistoryRow[];
};

/** Matches a recipe ingredient to an in-stock kitchen item by name. */
function matchKitchen(name: string, kitchen: { id: string; name: string }[]): string | null {
  const want = name.toLowerCase().trim();
  if (!want) return null;
  const hit =
    kitchen.find((item) => item.name.toLowerCase() === want) ??
    kitchen.find((item) => item.name.toLowerCase().includes(want) || want.includes(item.name.toLowerCase()));
  return hit ? hit.id : null;
}

/** Discover recipes (showcase #page-recipes): hero banner, meal filter chips,
 * "Use what I have" strict-pantry toggle, AI recipe cards with match counts,
 * heart-to-favourite and a detail dialog with ingredients + numbered steps.
 * All AI calls and actions are the existing ones. */
export default function DiscoverRecipes({ code, expiringFirst, otherItems, autoRun, kitchen = [], history = [] }: Props) {
  const [query, setQuery] = useState("");
  const t = useT();
  const [found, searchAction, searching] = useActionState<RecipesResult | null, string>(
    async (_prev, dish) => findRecipe({ query: dish, items: [...expiringFirst, ...otherItems] }),
    null,
  );
  const foundError = found && "error" in found ? found.error : null;
  const foundRecipe = found && "recipes" in found ? (found.recipes[0] ?? null) : null;
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [meal, setMeal] = useState<Meal>("any");
  const [onlyHave, setOnlyHave] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [ideas, formAction, pending] = useActionState<RecipesResult | null, FormData>(
    async () => suggestMeals({ expiringFirst, otherItems, nonce, meal, onlyHave }),
    null,
  );
  const [openRecipe, setOpenRecipe] = useState<{ recipe: Recipe; code: string } | null>(null);

  useEffect(() => {
    if (!autoRun) return;
    const timer = setTimeout(() => startTransition(() => formAction(new FormData())), 0);
    return () => clearTimeout(timer);
  }, [autoRun, formAction]);

  // Open the recipe as soon as a search comes back.
  const [lastOpened, setLastOpened] = useState<Recipe | null>(null);
  if (foundRecipe && foundRecipe !== lastOpened) {
    setLastOpened(foundRecipe);
    setOpenRecipe({ recipe: foundRecipe, code });
  }

  const error = ideas && "error" in ideas ? ideas.error : null;
  const recipes = ideas && "recipes" in ideas ? ideas.recipes : null;
  const empty = ideas && "recipes" in ideas && ideas.recipes.length === 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Recipe search: any dish you want to make, Miso shows you how. */}
      <section className="rounded-[20px] border border-line-warm bg-paper p-4 sm:p-5">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-cocoa">
          <Icon name="SEARCH" size={18} className="text-terracotta" /> {t("recipes.searchTitle")}
        </h2>
        <p className="mt-0.5 text-xs text-zinc-500">{t("recipes.searchText")}</p>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          action={() => {
            const dish = query.trim();
            if (dish.length < 2) return;
            startTransition(() => searchAction(dish));
          }}
        >
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-zinc-200 bg-paper-2 px-3 text-cocoa-soft focus-within:border-caramel">
            <Icon name="COOK" size={16} />
            <span className="sr-only">{t("recipes.dishName")}</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={80}
              placeholder={t("recipes.searchPlaceholder")}
              enterKeyHint="search"
              className="min-w-0 flex-1 bg-transparent text-sm text-cocoa outline-none placeholder:text-zinc-400"
            />
          </label>
          <button
            disabled={searching || query.trim().length < 2}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-cocoa px-5 text-sm font-extrabold text-paper transition hover:brightness-110 disabled:opacity-50"
          >
            {searching ? t("recipes.finding") : t("recipes.find")}
          </button>
        </form>
        {searching && <p className="font-accent mt-2 text-sm text-zinc-500">{t("recipes.flipping")}</p>}
        {foundError && !searching && (
          <p className="mt-2 rounded-xl bg-[#f8e3df] p-3 text-sm text-[#a84e43] dark:bg-[#3d2620] dark:text-[#e59a8c]">{foundError}</p>
        )}
        {foundRecipe && !searching && (
          <button
            type="button"
            onClick={() => setOpenRecipe({ recipe: foundRecipe, code })}
            className="mt-3 flex w-full items-center gap-3 rounded-xl bg-[#fbf5ec] p-3 text-left transition hover:brightness-[0.98] dark:bg-[#2f231b]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-peach-soft text-terracotta">
              <Icon name="CHEF" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-heading text-sm font-bold text-cocoa">{foundRecipe.name}</span>
              <span className="block text-xs text-zinc-500">
                {t("recipes.inYourKitchen", { have: foundRecipe.ingredients.filter((ing) => ing.itemId).length, total: foundRecipe.ingredients.length })}
              </span>
            </span>
            <span className="text-xs font-extrabold text-terracotta">{t("recipes.view")}</span>
          </button>
        )}
      </section>

      {/* One clear panel: pick a meal, optionally "only what I have", then one
          big button. (It used to be a hero banner with a text-looking toggle
          and a small separate button, so it wasn't clear what to press.) */}
      <section className="flex gap-6 overflow-hidden rounded-[20px] border border-[#efddc7] bg-[#f5e4cf] p-5 sm:p-7 dark:border-zinc-200 dark:bg-zinc-100">
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-xl font-bold leading-tight text-cocoa sm:text-2xl">
            {t("recipes.ideasTitle")} <span className="font-accent text-terracotta">{t("recipes.ideasTitleAccent")}</span>
          </h2>
          <p className="mt-1 text-xs text-zinc-500">{t("recipes.ideasText")}</p>

          <p className="mt-4 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-500">{t("recipes.whichMeal")}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("recipes.meal")}>
            {MEALS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={meal === option}
                onClick={() => setMeal(option)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  meal === option
                    ? "border-transparent bg-cocoa text-paper"
                    : "border-[#e6cfb3] bg-paper text-cocoa-soft hover:bg-zinc-50 dark:border-zinc-200"
                }`}
              >
                {t(MEAL_LABELS[option])}
              </button>
            ))}
          </div>

          {/* A real on/off switch instead of a button that looked like text. */}
          <button
            type="button"
            role="switch"
            aria-checked={onlyHave}
            onClick={() => setOnlyHave((value) => !value)}
            className="mt-4 flex w-full items-center justify-between gap-3 rounded-xl bg-paper/70 px-3 py-2.5 text-left transition hover:bg-paper dark:bg-[#3d2e24] dark:hover:bg-[#46352a]"
          >
            <span>
              <span className="block text-sm font-bold text-cocoa">{t("recipes.onlyHave")}</span>
              <span className="block text-xs text-zinc-500">
                {onlyHave ? t("recipes.onlyHaveOn") : t("recipes.onlyHaveOff")}
              </span>
            </span>
            <span
              aria-hidden="true"
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${onlyHave ? "bg-caramel" : "bg-zinc-300"}`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${onlyHave ? "left-[22px]" : "left-0.5"}`}
              />
            </span>
          </button>

          <form
            className="mt-4"
            action={() => {
              setNonce((n) => n + 1);
              startTransition(() => formAction(new FormData()));
            }}
          >
            <button
              disabled={pending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-green-600 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60 sm:w-auto"
            >
              <Icon name="SPARKLES" size={16} />
              {pending ? t("recipes.thinking") : recipes ? t("recipes.newIdeas") : t("recipes.getIdeas")}
            </button>
          </form>
        </div>
        <div className="relative hidden shrink-0 self-center sm:block">
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt={t("recipes.chefAlt")}
            width={120}
            height={120}
            className="rotate-3 rounded-[26px] border-4 border-[#fff4e4] object-cover shadow-[0_10px_22px_rgba(108,71,46,0.12)] dark:border-zinc-200"
          />
        </div>
      </section>

      {/* States */}
      {error && (
        <p className="rounded-xl bg-[#f8e3df] p-3 text-sm text-[#a84e43]">{error}</p>
      )}
      {pending && !recipes && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-paper p-8 text-center">
          <Image src="/showcase/miso-app-icon.jpg" alt={t("recipes.thinkingAlt")} width={82} height={82} className="h-[82px] w-[82px] rounded-[22px] object-cover" />
          <p className="font-accent text-sm text-zinc-500">{t("recipes.peeking")}</p>
        </div>
      )}
      {empty && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-paper p-8 text-center">
          <Image src="/showcase/miso-app-icon.jpg" alt={t("kitchen.misoAlt")} width={82} height={82} className="h-[82px] w-[82px] rounded-[22px] object-cover" />
          <h3 className="mt-1 font-heading text-lg font-bold text-cocoa">{t("recipes.notEnough")}</h3>
          <p className="text-sm text-zinc-500">
            {t("recipes.tryAnother")}{" "}
            <Link href={`/h/${code}/kitchen`} className="font-bold text-terracotta hover:underline">
              {t("recipes.addAFew")}
            </Link>
            .
          </p>
        </div>
      )}

      {/* Recipe cards */}
      {recipes && recipes.length > 0 && (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((recipe, index) => (
            <RecipeCard
              key={`${recipe.name}-${index}`}
              code={code}
              recipe={recipe}
              tone={MEAL_TONES[index % MEAL_TONES.length]}
              onOpen={() => setOpenRecipe({ recipe, code })}
            />
          ))}
        </div>
      )}

      {/* Bottom tip */}
      {recipes && recipes.length > 0 && (
        <div className="flex items-center gap-3 rounded-[13px] bg-zinc-50 p-3 dark:!bg-zinc-100">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#f9e6de] text-[#bc8068]">
            <Icon name="HEART" size={14} />
          </span>
          <p className="text-sm text-zinc-500">
            <strong className="font-bold text-cocoa">{t("recipes.cookWithWhatYouHave")}</strong>{" "}
            <span className="font-accent">{t("recipes.bestNextMeal")}</span>
          </p>
        </div>
      )}

      {/* Cook history: what this house has cooked lately. */}
      <section className="rounded-[20px] border border-line-warm bg-paper p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-cocoa">
            <Icon name="CLOCK" size={18} className="text-terracotta" /> {t("recipes.history")}
          </h2>
          {history.length > 0 && <span className="text-xs text-zinc-500">{history.length === 1 ? t("recipes.oneDish") : t("recipes.dishes", { n: history.length })}</span>}
        </div>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-500">
            {t("recipes.nothingCooked")} <strong className="text-cocoa">{t("recipes.cookedThis")}</strong> {t("recipes.nothingCookedEnd")}
          </p>
        ) : (
          <>
            <ul className="mt-2 grid">
              {(showAllHistory ? history : history.slice(0, 6)).map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 border-b border-zinc-100 py-2.5 last:border-0 dark:border-[#3d2e24]">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sage-pale text-sky-700">
                    <Icon name="COOK" size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-cocoa">{entry.name}</span>
                    <span className="block truncate text-xs text-zinc-500">
                      {entry.when}
                      {entry.by ? t("recipes.by", { name: entry.by }) : ""}
                    </span>
                  </span>
                  {entry.steps.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenRecipe({
                          code,
                          recipe: {
                            name: entry.name,
                            steps: entry.steps,
                            ingredients: entry.ingredients.map((ing) => ({ ...ing, itemId: matchKitchen(ing.name, kitchen) })),
                          },
                        })
                      }
                      className="shrink-0 rounded-lg bg-peach-soft px-2.5 py-1.5 text-xs font-bold text-terracotta hover:brightness-95"
                    >
                      {t("recipes.cookAgain")}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {history.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllHistory((value) => !value)}
                className="mt-2 text-xs font-extrabold text-terracotta hover:underline"
              >
                {showAllHistory ? t("recipes.showLess") : t("recipes.showAll", { n: history.length })}
              </button>
            )}
          </>
        )}
      </section>

      {/* Detail dialog */}
      {openRecipe && (
        <RecipeDialog code={openRecipe.code} recipe={openRecipe.recipe} onClose={() => setOpenRecipe(null)} />
      )}
    </div>
  );
}

function RecipeCard({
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

function RecipeDialog({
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
