"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { DEFAULT_PREFS, type Diet, type Spice } from "@/features/account/kitchen-prefs/prefs";
import { loadKitchenPrefsClient, saveKitchenPrefs, type KitchenPrefsValues } from "../kitchen-prefs/client";
import { useT } from "@/i18n/client";
import type { MessageKey } from "@/i18n/translate";
import { prefsLabel } from "@/features/account/kitchen-prefs/prefs";
import SettingsCard from "@/features/account/components/SettingsCard";

const DIET_OPTIONS: { key: keyof Diet; label: MessageKey }[] = [
  { key: "halal", label: "prefs.halal" },
  { key: "vegetarian", label: "prefs.vegetarian" },
  { key: "noBeef", label: "prefs.noBeef" },
  { key: "noSeafood", label: "prefs.noSeafood" },
  { key: "noNuts", label: "prefs.noNuts" },
];

const SPICE_OPTIONS: { value: Spice; label: MessageKey }[] = [
  { value: "mild", label: "prefs.mild" },
  { value: "medium", label: "prefs.medium" },
  { value: "pedas", label: "prefs.pedas" },
];

const EXPIRY_OPTIONS = [3, 5, 7, 14];

type Prefs = { diet: Diet; allergies: string; spice: Spice; defaultExpiryDays: number };

const checkbox =
  "grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1.5px] border-zinc-300 text-terracotta transition dark:border-zinc-400";

/** Kitchen card on Settings: recipe preferences (diet, allergies, spice)
 * and the default expiry for newly added items — saved into the user's
 * auth user_metadata. */
export default function KitchenPrefsCard() {
  const t = useT();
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
    toast(t("common.saved"));
  }


  return (
    <SettingsCard
      icon="COOK"
      title={t("prefs.title")}
      subtitle={t("prefs.subtitle")}
    >
      <div>
        <p className="text-sm font-medium">{t("prefs.recipePrefs")}</p>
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
              {t(option.label)}
            </label>
          ))}
        </div>

        <label className="mt-3 block text-sm font-medium">
          {t("prefs.allergies")}
          <input
            value={prefs.allergies}
            onChange={(e) => update({ allergies: e.target.value.slice(0, 100) })}
            maxLength={100}
            placeholder={t("prefs.allergiesPlaceholder")}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 dark:bg-transparent"
          />
          <span className="mt-1 block text-[0.6875rem] text-zinc-400">{prefs.allergies.length}/100</span>
        </label>

        <div className="mt-3">
          <p className="text-sm font-medium">{t("prefs.spice")}</p>
          <div
            role="radiogroup"
            aria-label={t("prefs.spice")}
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
                {t(option.label)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-zinc-200 pt-4 dark:border-zinc-300">
        <p className="text-sm font-medium">{t("prefs.defaultExpiry")}</p>
        <p className="mt-0.5 text-xs text-zinc-500">{t("prefs.defaultExpiryNote")}</p>
        <div
          role="radiogroup"
          aria-label={t("prefs.defaultExpiryAria")}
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
              {t("prefs.days", { n: days })}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-zinc-500">
        {t("prefs.respect")} <span className="font-semibold text-cocoa-soft">{prefsLabel(prefs, t)}</span>
      </p>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <button
        onClick={save}
        disabled={busy || !dirty}
        className="rounded-full bg-caramel px-4 py-2.5 text-xs font-extrabold text-paper transition hover:brightness-95 active:scale-95 disabled:opacity-50"
      >
        {busy ? t("common.saving") : dirty ? t("prefs.savePrefs") : t("prefs.saved")}
      </button>
    </SettingsCard>
  );
}
