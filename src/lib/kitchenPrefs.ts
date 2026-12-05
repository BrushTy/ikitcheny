import { makeT, type T } from "@/i18n/translate";

const EN = makeT("en");

/** Recipe & kitchen preference types and defaults — safe to import from
 * both client and server code (no server-only imports here). */

export type Diet = {
  halal: boolean;
  vegetarian: boolean;
  noBeef: boolean;
  noSeafood: boolean;
  noNuts: boolean;
};

export type Spice = "mild" | "medium" | "pedas";

export type KitchenPrefs = {
  diet: Diet;
  allergies: string;
  spice: Spice;
  defaultExpiryDays: number;
};

export const DEFAULT_PREFS: KitchenPrefs = {
  diet: { halal: true, vegetarian: false, noBeef: false, noSeafood: false, noNuts: false },
  allergies: "",
  spice: "mild",
  defaultExpiryDays: 5,
};

export const EXPIRY_CHOICES = [3, 5, 7, 14] as const;

/** Normalises raw user_metadata into a full KitchenPrefs object. */
export function readPrefsFrom(metadata: Record<string, unknown> | undefined | null): KitchenPrefs {
  const p = (metadata?.kitchen_prefs ?? {}) as {
    diet?: Partial<Diet>;
    allergies?: unknown;
    spice?: unknown;
    defaultExpiryDays?: unknown;
  };
  const spice = p.spice === "medium" || p.spice === "pedas" ? p.spice : "mild";
  const days = Number(p.defaultExpiryDays);
  const d = (p.diet ?? {}) as Partial<Diet>;
  return {
    diet: {
      halal: d.halal ?? DEFAULT_PREFS.diet.halal,
      vegetarian: d.vegetarian ?? false,
      noBeef: d.noBeef ?? false,
      noSeafood: d.noSeafood ?? false,
      noNuts: d.noNuts ?? false,
    },
    allergies: typeof p.allergies === "string" ? p.allergies.slice(0, 100) : "",
    spice,
    defaultExpiryDays: EXPIRY_CHOICES.includes(days as (typeof EXPIRY_CHOICES)[number])
      ? days
      : DEFAULT_PREFS.defaultExpiryDays,
  };
}

/** One short prompt line summarising the preferences, e.g.
 * "Must be halal (no pork, no alcohol). No beef. Avoid: peanuts. Spice level: mild." */
export function prefsPromptLine(prefs: KitchenPrefs): string {
  const parts: string[] = [];
  if (prefs.diet.halal) parts.push("Must be halal (no pork, no alcohol).");
  if (prefs.diet.vegetarian) parts.push("Must be vegetarian.");
  if (prefs.diet.noBeef) parts.push("No beef.");
  if (prefs.diet.noSeafood) parts.push("No seafood.");
  if (prefs.diet.noNuts) parts.push("No nuts.");
  if (prefs.allergies.trim()) parts.push(`Avoid: ${prefs.allergies.trim()}.`);
  parts.push(`Spice level: ${prefs.spice}.`);
  return parts.join(" ");
}

/** Short human label for the UI note, e.g. "Halal, No beef, Mild". */
export function prefsLabel(prefs: KitchenPrefs, t: T = EN): string {
  const parts: string[] = [];
  if (prefs.diet.halal) parts.push(t("prefs.halal"));
  if (prefs.diet.vegetarian) parts.push(t("prefs.vegetarian"));
  if (prefs.diet.noBeef) parts.push(t("prefs.noBeef"));
  if (prefs.diet.noSeafood) parts.push(t("prefs.noSeafood"));
  if (prefs.diet.noNuts) parts.push(t("prefs.noNuts"));
  if (prefs.allergies.trim()) parts.push(t("prefs.avoid", { what: prefs.allergies.trim() }));
  parts.push(t(`prefs.${prefs.spice}`));
  return parts.join(", ");
}
