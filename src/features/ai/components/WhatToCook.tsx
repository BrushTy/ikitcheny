"use client";

import { useActionState, useEffect, useState, startTransition } from "react";
import { cookRecipe, suggestMeals, type Recipe, type RecipesResult } from "@/features/ai/actions";
import { saveFavourite } from "@/features/favourites/actions";
import { Icon } from "@/components/icons";

const MEALS = ["any", "breakfast", "lunch", "dinner", "snack"] as const;
type Meal = (typeof MEALS)[number];

const MEAL_LABELS: Record<Meal, string> = {
  any: "Any meal",
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

type Props = {
  code: string;
  expiringFirst: string[];
  otherItems: string[];
  autoRun: boolean;
};

export default function WhatToCook({ code, expiringFirst, otherItems, autoRun }: Props) {
  const [meal, setMeal] = useState<Meal>("any");
  // "Pantry mode": only suggest recipes using items already in the kitchen —
  // for days when nobody wants to go grocery shopping.
  const [onlyHave, setOnlyHave] = useState(false);
  // A nonce per click, so "New ideas" always fetches fresh recipes instead of
  // a cached server-action result (identical arguments would be memoized).
  const [nonce, setNonce] = useState(0);
  const [ideas, formAction, pending] = useActionState<RecipesResult | null, FormData>(
    async () => suggestMeals({ expiringFirst, otherItems, nonce, meal, onlyHave }),
    null,
  );

  // After "New stock" is saved the page comes back with autoRun, so recipes
  // are fetched without another button press (any meal). The action must
  // dispatch inside a transition (startTransition or a form submit) or React
  // warns that isPending won't update correctly.
  useEffect(() => {
    if (!autoRun) return;
    const timer = setTimeout(() => startTransition(() => formAction(new FormData())), 0);
    return () => clearTimeout(timer);
  }, [autoRun, formAction]);

  if (expiringFirst.length === 0 && otherItems.length === 0) return null;

  const error = ideas && "error" in ideas ? ideas.error : null;
  const recipes = ideas && "recipes" in ideas ? ideas.recipes : null;

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-semibold">What can I cook?</h2>
      <p className="mt-0.5 text-sm text-zinc-600">Recipes that use up what expires soonest first.</p>
      <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Meal">
        {MEALS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={meal === option}
            onClick={() => setMeal(option)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              meal === option
                ? "bg-green-700 text-white"
                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
            }`}
          >
            {MEAL_LABELS[option]}
          </button>
        ))}
      </div>
      <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-zinc-700">
        <input
          type="checkbox"
          checked={onlyHave}
          onChange={(e) => setOnlyHave(e.target.checked)}
          className="h-4 w-4 accent-green-700"
        />
        Cook with what I have only — no extra shopping
      </label>
      <form
        action={() => {
          setNonce((n) => n + 1);
          startTransition(() => formAction(new FormData()));
        }}
      >
        <button
          disabled={pending}
          className="mt-2 w-full rounded-full bg-green-700 px-4 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
        >
          {pending ? "Thinking…" : ideas ? "New ideas" : "Give me recipe ideas"}
        </button>
      </form>

      {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      {recipes && recipes.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {recipes.map((recipe, index) => (
            <RecipeCard key={`${recipe.name}-${index}`} code={code} recipe={recipe} />
          ))}
        </ul>
      )}
    </section>
  );
}

function StarButton({ code, recipe }: { code: string; recipe: Recipe }) {
  const [state, setState] = useState<"idle" | "busy" | "saved" | "duplicate" | "error">("idle");

  async function save() {
    setState("busy");
    try {
      const result = await saveFavourite({
        code,
        name: recipe.name,
        steps: recipe.steps,
        ingredients: recipe.ingredients,
      });
      setState(result.ok ? "saved" : result.duplicate ? "duplicate" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "saved")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 text-sm text-amber-600" title="Saved to favourites">
        <Icon name="HEART_FILLED" size={14} /> Saved
      </span>
    );
  if (state === "duplicate")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 text-xs text-zinc-500">
        Already <Icon name="HEART_FILLED" size={12} />
      </span>
    );
  return (
    <button
      onClick={save}
      disabled={state === "busy"}
      aria-label={`Save ${recipe.name} to favourites`}
      title="Save to favourites"
      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-amber-600 hover:bg-amber-100 disabled:opacity-50"
    >
      {state === "busy" ? "…" : <Icon name="HEART" size={16} />}
    </button>
  );
}

function RecipeCard({ code, recipe }: { code: string; recipe: Recipe }) {
  const [missing, setMissing] = useState<{ name: string; quantity: number; unit: string }[] | null>(null);
  const [cooked, setCooked] = useState(false);
  const [busy, setBusy] = useState(false);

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

  return (
    <li className="rounded-xl bg-orange-50 p-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-zinc-900">{recipe.name}</h3>
        <StarButton code={code} recipe={recipe} />
      </div>
      {recipe.steps.length > 0 && (
        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm text-zinc-700">
          {recipe.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      )}
      {recipe.ingredients.length > 0 && (
        <p className="mt-2 text-xs text-zinc-600">
          Uses: {recipe.ingredients.map((ing) => `${ing.name} (${ing.quantity}${ing.unit ? ` ${ing.unit}` : ""})`).join(", ")}
        </p>
      )}

      {!cooked ? (
        <button
          onClick={markCooked}
          disabled={busy}
          className="mt-2 rounded-full bg-green-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
        >
          {busy ? "Updating kitchen…" : "I cooked this"}
        </button>
      ) : (
        <div className="mt-2 rounded-lg bg-white p-2 text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-green-800">
            <Icon name="CHECK" size={14} /> Kitchen updated
          </p>
          {missing && missing.length > 0 ? (
            <>
              <p className="mt-1 text-zinc-700">
                You were short on: {missing.map((m) => `${m.name}${m.quantity > 0 ? ` (${m.quantity}${m.unit ? ` ${m.unit}` : ""})` : ""}`).join(", ")}.
              </p>
              <AddMissingToList code={code} missing={missing} />
            </>
          ) : (
            <p className="mt-1 text-zinc-600">All ingredients were in stock.</p>
          )}
        </div>
      )}
    </li>
  );
}

function AddMissingToList({
  code,
  missing,
}: {
  code: string;
  missing: { name: string; quantity: number; unit: string }[];
}) {
  const [added, setAdded] = useState(false);
  // addToList is a form action; post each missing item as its own entry.
  return added ? (
    <p className="mt-1 text-green-800">Added to your shopping list.</p>
  ) : (
    <button
      onClick={async () => {
        const { addToList } = await import("@/features/shopping/actions");
        for (const m of missing) {
          if (!m.name || m.quantity <= 0) continue;
          const fd = new FormData();
          fd.set("code", code);
          fd.set("name", `${m.name}${m.quantity ? ` ${m.quantity}${m.unit ? ` ${m.unit}` : ""}` : ""}`.slice(0, 80));
          await addToList(fd);
        }
        setAdded(true);
      }}
      className="mt-1 font-semibold text-green-700 underline"
    >
      Add these to the shopping list
    </button>
  );
}
