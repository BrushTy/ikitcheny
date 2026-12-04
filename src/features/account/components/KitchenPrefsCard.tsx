"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { DEFAULT_PREFS, type Diet, type Spice } from "@/lib/kitchenPrefs";
import { loadKitchenPrefsClient, saveKitchenPrefs, type KitchenPrefsValues } from "../kitchenPrefsClient";
import SettingsCard from "@/features/account/components/SettingsCard";

const DIET_OPTIONS: { key: keyof Diet; label: string }[] = [
  { key: "halal", label: "Halal" },
  { key: "vegetarian", label: "Vegetarian" },
  { key: "noBeef", label: "No beef" },
  { key: "noSeafood", label: "No seafood" },
  { key: "noNuts", label: "No nuts" },
];

const SPICE_OPTIONS: { value: Spice; label: string }[] = [
  { value: "mild", label: "Mild" },
  { value: "medium", label: "Medium" },
  { value: "pedas", label: "Pedas" },
];

const EXPIRY_OPTIONS = [3, 5, 7, 14];

type Prefs = { diet: Diet; allergies: string; spice: Spice; defaultExpiryDays: number };

const checkbox =
  "grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1.5px] border-zinc-300 text-terracotta transition dark:border-zinc-400";

/** Kitchen card on Settings: recipe preferences (diet, allergies, spice)
 * and the default expiry for newly added items — saved into the user's
 * auth user_metadata. */
export default function KitchenPrefsCard() {
  const toast = useToast();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    loadKitchenPrefsClient().then((loaded: KitchenPrefsValues | null) => setPrefs(loaded ?? { ...DEFAULT_PREFS, diet: { ...DEFAULT_PREFS.diet } }));
  }, []);

  if (!prefs) return null;

  function update(patch: Partial<Prefs>) {
    setPrefs((prev) => (prev ? { ...prev, ...patch } : prev));
    setDirty(true);
    setError(null);
  }

  function toggleDiet(key: keyof Diet) {
    setPrefs((prev) => {
      if (!prev) return prev;
      // Halal off is allowed (it's the default, not a constraint).
      return { ...prev, diet: { ...prev.diet, [key]: !prev.diet[key] } };
    });
    setDirty(true);
    setError(null);
  }

  async function save() {
    if (!prefs) return;
    setBusy(true);
    setError(null);
    const result = await saveKitchenPrefs(prefs);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDirty(false);
    toast("Saved!");
  }

  const summary: string[] = [];
  if (prefs.diet.halal) summary.push("Halal");
  if (prefs.diet.vegetarian) summary.push("Vegetarian");
  if (prefs.diet.noBeef) summary.push("No beef");
  if (prefs.diet.noSeafood) summary.push("No seafood");
  if (prefs.diet.noNuts) summary.push("No nuts");
  if (prefs.allergies.trim()) summary.push(`avoid ${prefs.allergies.trim()}`);
  summary.push(prefs.spice === "pedas" ? "Pedas" : prefs.spice === "medium" ? "Medium" : "Mild");

  return (
    <SettingsCard
      icon="COOK"
      title="Kitchen"
      subtitle="What the AI cooks for you, and how long new items keep by default."
    >
      <div>
        <p className="text-sm font-medium">Recipe preferences</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
          {DIET_OPTIONS.map((option) => (
            <label key={option.key} className="flex cursor-pointer items-center gap-2 text-sm text-cocoa-soft">
              <input
                type="checkbox"
                checked={prefs.diet[option.key]}
                onChange={() => toggleDiet(option.key)}
                className="sr-only"
              />
              <span aria-hidden="true" className={checkbox}>
                {prefs.diet[option.key] && <Icon name="CHECK" size={12} className="stroke-[2.5]" />}
              </span>
              {option.label}
            </label>
          ))}
        </div>

        <label className="mt-3 block text-sm font-medium">
          Allergies / avoid
          <input
            value={prefs.allergies}
            onChange={(e) => update({ allergies: e.target.value.slice(0, 100) })}
            maxLength={100}
            placeholder="e.g. peanuts, eggplant"
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 dark:bg-transparent"
          />
          <span className="mt-1 block text-[0.6875rem] text-zinc-400">{prefs.allergies.length}/100</span>
        </label>

        <div className="mt-3">
          <p className="text-sm font-medium">Spice level</p>
          <div
            role="radiogroup"
            aria-label="Spice level"
            className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-300 dark:bg-transparent"
          >
            {SPICE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={prefs.spice === option.value}
                onClick={() => update({ spice: option.value })}
                className={`min-h-9 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                  prefs.spice === option.value
                    ? "bg-caramel text-paper shadow-sm"
                    : "text-cocoa-soft hover:bg-white dark:hover:bg-[#3d2e24] dark:hover:text-[#f3e9da]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-zinc-200 pt-4 dark:border-zinc-300">
        <p className="text-sm font-medium">Default expiry</p>
        <p className="mt-0.5 text-xs text-zinc-500">The Add stock form fills in this expiry for you. Clear the date for things that don&apos;t expire, like rice or salt.</p>
        <div
          role="radiogroup"
          aria-label="Default expiry days"
          className="mt-2 grid grid-cols-4 gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-300 dark:bg-transparent"
        >
          {EXPIRY_OPTIONS.map((days) => (
            <button
              key={days}
              type="button"
              role="radio"
              aria-checked={prefs.defaultExpiryDays === days}
              onClick={() => update({ defaultExpiryDays: days })}
              className={`min-h-9 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                prefs.defaultExpiryDays === days
                  ? "bg-caramel text-paper shadow-sm"
                  : "text-cocoa-soft hover:bg-white dark:hover:bg-[#3d2e24] dark:hover:text-[#f3e9da]"
              }`}
            >
              {days} days
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-zinc-500">
        Recipes will respect: <span className="font-semibold text-cocoa-soft">{summary.join(", ")}</span>
      </p>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <button
        onClick={save}
        disabled={busy || !dirty}
        className="rounded-full bg-caramel px-4 py-2.5 text-xs font-extrabold text-paper transition hover:brightness-95 active:scale-95 disabled:opacity-50"
      >
        {busy ? "Saving…" : dirty ? "Save preferences" : "Saved"}
      </button>
    </SettingsCard>
  );
}
