"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/lib/auth-client";
import { getMyHouseholds } from "@/app/actions";

const STORAGE_KEY = "ikitcheny:houses";
const MAX_HOUSES = 5;
const noopSubscribe = () => () => {};

export type SavedHouse = { code: string; name: string };

function read(): SavedHouse[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(raw)
      ? raw.filter(
          (h): h is SavedHouse =>
            h && typeof h.code === "string" && /^[A-Za-z0-9_-]{12}$/.test(h.code) && typeof h.name === "string",
        )
      : [];
  } catch {
    return [];
  }
}

/** Records a visit so the homepage can offer one-tap shortcuts. Safe to call
 * from any client component; silently ignored outside the browser. */
export function rememberHouse(code: string, name: string) {
  if (typeof window === "undefined" || !/^[A-Za-z0-9_-]{12}$/.test(code)) return;
  try {
    const rest = read().filter((h) => h.code !== code);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([{ code, name }, ...rest].slice(0, MAX_HOUSES)));
  } catch {
    /* storage full or blocked; shortcuts are a nicety, not critical */
  }
}

/** Removes a house from the saved list. Data in the house itself is untouched —
 * this only forgets the shortcut on this device. */
export function forgetHouse(code: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(read().filter((h) => h.code !== code)));
  } catch {
    /* storage blocked; nothing to forget */
  }
}

/** "Your houses" — one-tap shortcuts for houses visited on this device.
 * For signed-in users, account memberships are merged in (no duplicates by
 * code) with an "Owner" badge on houses they own. Guests keep the
 * device-saved list. */
export default function YourHouses() {
  const router = useRouter();
  // true only in the browser after hydration (false during SSR).
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  // null = not changed on this page yet, so read straight from storage.
  const [changed, setHouses] = useState<SavedHouse[] | null>(null);
  const [accountHouses, setAccountHouses] = useState<SavedHouse[] | null>(null);
  const [ownedCodes, setOwnedCodes] = useState<Set<string>>(new Set());
  const [userLabel, setUserLabel] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUserLabel(
          data.user.user_metadata?.display_name ??
            data.user.user_metadata?.full_name ??
            data.user.user_metadata?.username ??
            data.user.email ??
            "account",
        );
        getMyHouseholds()
          .then((mine) => {
            setAccountHouses(mine.map((h) => ({ code: h.code, name: h.name })));
            setOwnedCodes(new Set(mine.filter((h) => h.role === "owner").map((h) => h.code)));
          })
          .catch(() => setAccountHouses([]));
      }
    });
  }, []);

  const deviceHouses = changed ?? (ready ? read() : []);

  // Merge: account houses first, then device-only ones (no duplicates by code).
  const merged: (SavedHouse & { owned?: boolean })[] = [];
  const seen = new Set<string>();
  for (const h of accountHouses ?? []) {
    if (!seen.has(h.code)) {
      seen.add(h.code);
      merged.push({ ...h, owned: ownedCodes.has(h.code) });
    }
  }
  for (const h of deviceHouses) {
    if (!seen.has(h.code)) {
      seen.add(h.code);
      merged.push(h);
    }
  }

  if (!ready || merged.length === 0) return null;

  function askRemove(house: SavedHouse) {
    // Native confirm dialog: loud, familiar, impossible to miss.
    const ok = window.confirm(
      `Remove ${house.name} from this device?\n\nThe house itself and its items stay safe — you can always add it back with its link or code.`,
    );
    if (ok) {
      forgetHouse(house.code);
      setHouses(read());
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-wider text-green-700">
        {userLabel ? `${userLabel}'s houses` : "Your houses"}
      </p>
      <ul className="flex flex-col gap-2">
        {merged.map((house) => (
          <li key={house.code} className="flex items-center gap-2">
            <button
              onClick={() => router.push(`/h/${house.code}`)}
              className="flex min-w-0 flex-1 items-center justify-between rounded-xl border border-zinc-200 px-3 py-2.5 text-left hover:border-green-600"
            >
              <span className="flex min-w-0 items-center">
                <span className="truncate">🏠 {house.name}</span>
                {house.owned && (
                  <span className="ml-1.5 shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-zinc-100">
                    Owner
                  </span>
                )}
              </span>
              <span className="ml-2 shrink-0 text-xs text-zinc-400">open →</span>
            </button>
            <button
              onClick={() => askRemove(house)}
              aria-label={`Remove ${house.name} from this device`}
              title="Remove from this device (the house itself is not deleted)"
              className="shrink-0 rounded-xl border border-zinc-200 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-400">
        Saved on this device from your last visits. ✕ only forgets the shortcut — the house and its items stay.
      </p>
    </div>
  );
}
