"use client";

import { createAuthClient } from "@/database/auth-client";
import type { Diet, Spice } from "@/features/account/kitchen-prefs/prefs";

export type KitchenPrefsValues = {
  diet: Diet;
  allergies: string;
  spice: Spice;
  defaultExpiryDays: number;
};

/** Saves the kitchen preferences into the signed-in user's auth
 * user_metadata. Runs on the client (supabase-js) because only the user's
 * own session can update its metadata; no other account can be touched. */
export async function saveKitchenPrefs(
  prefs: KitchenPrefsValues,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createAuthClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, error: "You're signed out — sign in and try again." };

  const allergies = prefs.allergies.trim().slice(0, 100);
  const { error } = await supabase.auth.updateUser({
    data: {
      kitchen_prefs: {
        diet: prefs.diet,
        allergies,
        spice: prefs.spice,
        defaultExpiryDays: prefs.defaultExpiryDays,
      },
    },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Reads the current prefs from the session's metadata (the client-side
 * counterpart of getKitchenPrefs); null when signed out. */
export async function loadKitchenPrefsClient(): Promise<KitchenPrefsValues | null> {
  const supabase = createAuthClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const raw = (data.user.user_metadata?.kitchen_prefs ?? {}) as {
    diet?: Partial<Diet>;
    allergies?: unknown;
    spice?: unknown;
    defaultExpiryDays?: unknown;
  };
  const spice = raw.spice === "medium" || raw.spice === "pedas" ? raw.spice : "mild";
  const days = Number(raw.defaultExpiryDays);
  return {
    diet: {
      halal: raw.diet?.halal ?? true,
      vegetarian: raw.diet?.vegetarian ?? false,
      noBeef: raw.diet?.noBeef ?? false,
      noSeafood: raw.diet?.noSeafood ?? false,
      noNuts: raw.diet?.noNuts ?? false,
    },
    allergies: typeof raw.allergies === "string" ? raw.allergies : "",
    spice,
    defaultExpiryDays: [3, 5, 7, 14].includes(days) ? days : 5,
  };
}
