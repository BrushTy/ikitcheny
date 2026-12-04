"use client";

import { useActionState, useEffect, useState, startTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { useEscapeClose } from "@/components/useEscapeClose";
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
      {/* One clear panel: pick a meal, optionally "only what I have", then one
          big button. (It used to be a hero banner with a text-looking toggle
          and a small separate button, so it wasn't clear what to press.) */}
      <section className="flex gap-6 overflow-hidden rounded-[20px] border border-[#efddc7] bg-[#f5e4cf] p-5 sm:p-7 dark:border-zinc-200 dark:bg-zinc-100">
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-xl font-bold leading-tight text-cocoa sm:text-2xl">
            Recipe ideas from <span className="font-accent text-terracotta">your kitchen</span>
          </h2>
          <p className="mt-1 text-xs text-zinc-500">Miso suggests dishes using what you already have, soonest-to-expire first.</p>

          <p className="mt-4 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-500">Which meal?</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Meal">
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
                {MEAL_LABELS[option]}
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
              <span className="block text-sm font-bold text-cocoa">Only use what I have</span>
              <span className="block text-xs text-zinc-500">
                {onlyHave ? "No extra ingredients will be added." : "Off: recipes may need a few extra things."}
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
              {pending ? "Thinking…" : recipes ? "Get new ideas" : "Get recipe ideas"}
            </button>
          </form>
        </div>
        <div className="relative hidden shrink-0 self-center sm:block">
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt="Miso the chef cat"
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
        <span className="absolute left-2.5 top-2.5 rounded-full bg-[#fff8edeb] px-2 py-1 text-[0.5625rem] font-extrabold uppercase tracking-[0.08em] text-[#9b704c]">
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
        <h3 className="font-heading text-[0.9375rem] font-bold leading-tight text-cocoa">{recipe.name}</h3>
        <p className="mt-1 line-clamp-2 min-h-[27px] text-xs leading-relaxed text-zinc-500">
          Uses {inKitchen} of {total} of your kitchen items.
        </p>
        <div className="mt-2.5 flex items-center gap-2.5 text-xs text-zinc-500">
          <span className="flex items-center gap-1">
            <Icon name="CHECKLIST" size={11} /> {recipe.steps.length} steps
          </span>
          <span className="ml-auto font-extrabold text-sky-700">
            {inKitchen}/{total} in kitchen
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
  const setOverlayRef = useEscapeClose(true, onClose);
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
