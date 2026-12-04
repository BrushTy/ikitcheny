"use client";

import { useActionState, useEffect, useState, startTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { cookRecipe, suggestMeals, type Recipe, type RecipesResult } from "@/features/ai/actions";
import { saveFavourite } from "@/features/favourites/actions";

const MEALS = ["any", "breakfast", "lunch", "dinner", "snack"] as const;
type Meal = (typeof MEALS)[number];

const MEAL_LABELS: Record<Meal, string> = {
  any: "Any meal",
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Little bites",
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

type Props = {
  code: string;
  expiringFirst: string[];
  otherItems: string[];
  autoRun: boolean;
};

/** Discover recipes (showcase #page-recipes): hero banner, meal filter chips,
 * "Use what I have" strict-pantry toggle, AI recipe cards with match counts,
 * heart-to-favourite and a detail dialog with ingredients + numbered steps.
 * All AI calls and actions are the existing ones. */
export default function DiscoverRecipes({ code, expiringFirst, otherItems, autoRun }: Props) {
  const toast = useToast();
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

  const error = ideas && "error" in ideas ? ideas.error : null;
  const recipes = ideas && "recipes" in ideas ? ideas.recipes : null;
  const empty = ideas && "recipes" in ideas && ideas.recipes.length === 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Hero banner */}
      <section className="flex items-center justify-between gap-6 overflow-hidden rounded-[20px] border border-[#efddc7] bg-[#f5e4cf] p-6 max-sm:flex-col sm:min-h-[180px] sm:p-8 dark:border-zinc-200 dark:bg-zinc-100">
        <div className="min-w-0">
          <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#a97952] dark:text-caramel">
            Your kitchen, your little cookbook
          </span>
          <h2 className="mt-2.5 font-heading text-[26px] font-bold leading-none text-cocoa sm:text-3xl">
            Open the fridge.
            <br />
            <span className="font-accent text-terracotta">Find a favourite.</span>
          </h2>
          <p className="mt-2 max-w-[260px] text-xs text-zinc-500">
            Discover recipes that start with the ingredients you already have.
          </p>
          <button
            type="button"
            onClick={() => {
              setOnlyHave((value) => !value);
              toast(onlyHave ? "Showing every idea." : "Strict pantry mode on — only what you have.");
            }}
            aria-pressed={onlyHave}
            className={`mt-3 inline-flex min-h-[35px] items-center gap-2 rounded-xl px-3.5 text-xs font-extrabold transition ${
              onlyHave ? "bg-cocoa text-paper hover:bg-[#56382d]" : "bg-paper text-cocoa hover:bg-zinc-50"
            }`}
          >
            <Icon name="SPARKLES" size={14} /> {onlyHave ? "Showing exact matches" : "Use what I have"}
          </button>
        </div>
        <div className="relative hidden shrink-0 sm:block">
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt="Miso the chef cat"
            width={120}
            height={120}
            className="rotate-3 rounded-[26px] border-4 border-[#fff4e4] object-cover shadow-[0_10px_22px_rgba(108,71,46,0.12)]"
          />
          <span aria-hidden="true" className="absolute -left-4 top-4 text-2xl text-[#d9954e]">✿</span>
          <span aria-hidden="true" className="absolute -right-1 bottom-4 text-xl text-[#d9954e]">✦</span>
        </div>
      </section>

      {/* Filter chips */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Meal">
          {MEALS.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={meal === option}
              onClick={() => setMeal(option)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold transition ${
                meal === option
                  ? "border border-zinc-200 bg-paper text-terracotta shadow-[0_2px_8px_rgba(107,74,59,0.035)]"
                  : "border border-transparent text-cocoa-soft hover:bg-zinc-50"
              }`}
            >
              {MEAL_LABELS[option]}
            </button>
          ))}
        </div>
        <form
          action={() => {
            setNonce((n) => n + 1);
            startTransition(() => formAction(new FormData()));
          }}
        >
          <button
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-full bg-green-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
          >
            <Icon name="SPARKLES" size={14} />
            {pending ? "Thinking…" : recipes ? "New ideas" : "Give me recipe ideas"}
          </button>
        </form>
      </div>

      {/* States */}
      {error && (
        <p className="rounded-xl bg-[#f8e3df] p-3 text-sm text-[#a84e43]">{error}</p>
      )}
      {pending && !recipes && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-paper p-8 text-center">
          <Image src="/showcase/miso-app-icon.jpg" alt="Miso thinking" width={82} height={82} className="h-[82px] w-[82px] rounded-[22px] object-cover" />
          <p className="font-accent text-sm text-zinc-500">Miso is peeking into your fridge…</p>
        </div>
      )}
      {empty && (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-paper p-8 text-center">
          <Image src="/showcase/miso-app-icon.jpg" alt="Miso the kitchen cat" width={82} height={82} className="h-[82px] w-[82px] rounded-[22px] object-cover" />
          <h3 className="mt-1 font-heading text-lg font-bold text-cocoa">Not quite enough ingredients yet.</h3>
          <p className="text-sm text-zinc-500">
            Try another meal or{" "}
            <Link href={`/h/${code}/kitchen`} className="font-bold text-terracotta hover:underline">
              add a few things to your kitchen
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
              stock={new Set([...expiringFirst, ...otherItems].map((entry) => entry.replace(/^[a-z0-9]+ /i, "").toLowerCase()))}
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
            <strong className="font-bold text-cocoa">Cook with what you have.</strong>{" "}
            <span className="font-accent">Your best next meal might already be in your kitchen.</span>
          </p>
        </div>
      )}

      {/* Detail dialog */}
      {openRecipe && (
        <RecipeDialog code={openRecipe.code} recipe={openRecipe.recipe} onClose={() => setOpenRecipe(null)} />
      )}
    </div>
  );
}

/** How many of the recipe's ingredients look present in the kitchen. The
 * stock strings include an id prefix ("a1b2 eggs (3 pcs)") — strip it. */
function matchCount(recipe: Recipe, stock: Set<string>): { matched: number; total: number } {
  const total = recipe.ingredients.length;
  const matched = recipe.ingredients.filter((ing) => {
    const n = ing.name.toLowerCase();
    for (const entry of stock) if (entry.includes(n) || n.includes(entry)) return true;
    return false;
  }).length;
  return { matched, total };
}

function RecipeCard({
  code,
  recipe,
  stock,
  tone,
  onOpen,
}: {
  code: string;
  recipe: Recipe;
  stock: Set<string>;
  tone: string;
  onOpen: () => void;
}) {
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const { matched, total } = matchCount(recipe, stock);

  async function save() {
    const result = await saveFavourite({
      code,
      name: recipe.name,
      steps: recipe.steps,
      ingredients: recipe.ingredients,
    });
    if (result.ok) {
      setSaved(true);
      toast("Tucked into your favourites.");
    } else if (result.duplicate) {
      toast("Already in your favourites.");
      setSaved(true);
    } else {
      toast("Couldn't save the recipe. Try again.");
    }
  }

  return (
    <article className="overflow-hidden rounded-[15px] border border-line-warm bg-paper transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)]">
      <div className={`relative flex h-[110px] items-center justify-center ${tone}`}>
        <Icon name={MEAL_ICONS.any} size={40} className="opacity-70" />
        <span className="absolute left-2.5 top-2.5 rounded-full bg-[#fff8edeb] px-2 py-1 text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#9b704c]">
          Recipe idea
        </span>
        <button
          type="button"
          onClick={save}
          aria-label={saved ? `Saved ${recipe.name} to favourites` : `Save ${recipe.name} to favourites`}
          title={saved ? "Saved to favourites" : "Save to favourites"}
          className={`absolute right-2.5 top-2.5 grid h-[29px] w-[29px] place-items-center rounded-full ${
            saved ? "bg-[#f8e4dd] text-[#bf705a]" : "bg-[#fffaf1] text-[#a77c64]"
          }`}
        >
          <Icon name={saved ? "HEART_FILLED" : "HEART"} size={15} />
        </button>
      </div>
      <div className="p-3">
        <h3 className="font-heading text-[15px] font-bold leading-tight text-cocoa">{recipe.name}</h3>
        <p className="mt-1 line-clamp-2 min-h-[27px] text-xs leading-relaxed text-zinc-500">
          Uses {recipe.ingredients.length} ingredient{recipe.ingredients.length === 1 ? "" : "s"} from your kitchen list.
        </p>
        <div className="mt-2.5 flex items-center gap-2.5 text-xs text-zinc-500">
          <span className="flex items-center gap-1">
            <Icon name="CHECKLIST" size={11} /> {recipe.steps.length} steps
          </span>
          <span className="ml-auto font-extrabold text-sky-700">
            {matched}/{total} in kitchen
          </span>
        </div>
        <div className="mt-2.5 border-t border-zinc-100 pt-2.5">
          <button
            type="button"
            onClick={onOpen}
            className="text-xs font-extrabold text-terracotta hover:underline"
          >
            View recipe →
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
  const [cooked, setCooked] = useState(false);
  const [missing, setMissing] = useState<{ name: string; quantity: number; unit: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);

  async function markCooked() {
    setBusy(true);
    try {
      const deductions = recipe.ingredients
        .filter((ing) => ing.itemId !== null)
        .map((ing) => ({ itemId: ing.itemId as string, quantity: ing.quantity, name: ing.name, unit: ing.unit }));
      const result = await cookRecipe({ code, deductions });
      setMissing(result.missing);
      setCooked(true);
    } catch (err) {
      setMissing([{ name: err instanceof Error ? err.message : "Something went wrong.", quantity: 0, unit: "" }]);
    } finally {
      setBusy(false);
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
    toast("Missing ingredients added to your list!");
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={recipe.name}
    >
      <div
        className="max-h-[90vh] w-full max-w-[590px] overflow-auto rounded-[20px] border border-zinc-200 bg-paper p-6 shadow-[0_25px_100px_rgba(69,45,30,0.24)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
              A little something delicious
            </p>
            <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">Let&apos;s make this.</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-50 text-cocoa-soft hover:bg-zinc-100"
          >
            <Icon name="X" size={15} />
          </button>
        </div>
        <h3 className="mt-3 font-heading text-2xl font-bold text-cocoa">{recipe.name}</h3>
        <div className="mt-2 flex gap-3 border-b border-zinc-100 pb-3 text-xs text-zinc-500">
          <span className="flex items-center gap-1.5">
            <Icon name="CHECKLIST" size={13} /> {recipe.steps.length} steps
          </span>
          <span className="flex items-center gap-1.5">
            <Icon name="USER" size={13} /> {recipe.ingredients.length} ingredients
          </span>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-[.85fr_1.15fr]">
          <div>
            <h4 className="font-heading text-sm font-bold text-zinc-700">Gather your ingredients</h4>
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
                  {!ing.itemId && <span className="text-terracotta">· add to list</span>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-heading text-sm font-bold text-zinc-700">Let&apos;s cook, step by step</h4>
            <ol className="mt-2 grid gap-2.5">
              {recipe.steps.map((step, i) => (
                <li key={i} className="relative pl-6 text-xs leading-relaxed text-cocoa-soft">
                  <span className="absolute left-0 top-0 grid h-[17px] w-[17px] place-items-center rounded-full bg-[#f6eadc] text-[9px] font-extrabold text-terracotta">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {!cooked ? (
            <button
              type="button"
              onClick={markCooked}
              disabled={busy}
              className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-green-600 px-4 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
            >
              <Icon name="CHECK" size={14} /> {busy ? "Updating kitchen…" : "I cooked this"}
            </button>
          ) : (
            <>
              <p className="w-full rounded-xl bg-sage-pale px-3 py-2 text-xs font-bold text-sky-700">
                Kitchen updated{missing && missing.length === 0 ? " — everything was in stock." : "."}
              </p>
              {missing && missing.length > 0 && (
                <>
                  <p className="w-full text-xs text-zinc-500">
                    You were short on:{" "}
                    {missing.map((m) => `${m.name}${m.quantity > 0 ? ` (${m.quantity}${m.unit ? ` ${m.unit}` : ""})` : ""}`).join(", ")}.
                  </p>
                  {!added && (
                    <button
                      type="button"
                      onClick={addMissing}
                      className="inline-flex min-h-9 items-center gap-2 rounded-xl bg-green-600 px-4 text-xs font-extrabold text-white transition hover:bg-green-700"
                    >
                      <Icon name="BASKET" size={14} /> Add missing ingredients to shopping list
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
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
