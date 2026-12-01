"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const STORAGE_KEY = "ikitcheny:houses";
const MAX_HOUSES = 5;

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

/** "Your houses" — one-tap shortcuts for houses visited on this device. */
export default function YourHouses() {
  const router = useRouter();
  const [houses, setHouses] = useState<SavedHouse[]>([]);
  const [ready, setReady] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    setHouses(read());
    setReady(true);
  }, []);

  if (!ready || houses.length === 0) return null;

  function remove(code: string) {
    forgetHouse(code);
    setConfirming(null);
    setHouses(read());
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-wider text-green-700">Your houses</p>
      <ul className="flex flex-col gap-2">
        {houses.map((house) => (
          <li key={house.code} className="flex items-center gap-2">
            <button
              onClick={() => router.push(`/h/${house.code}`)}
              className="flex min-w-0 flex-1 items-center justify-between rounded-xl border border-zinc-200 px-3 py-2.5 text-left hover:border-green-600"
            >
              <span className="truncate font-medium">🏠 {house.name}</span>
              <span className="ml-2 shrink-0 text-xs text-zinc-400">open →</span>
            </button>
            {confirming === house.code ? (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  onClick={() => remove(house.code)}
                  className="rounded-xl bg-red-600 px-3 py-2.5 text-sm font-semibold text-white"
                >
                  Remove
                </button>
                <button
                  onClick={() => setConfirming(null)}
                  className="rounded-xl bg-zinc-100 px-3 py-2.5 text-sm font-semibold text-zinc-600"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirming(house.code)}
                aria-label={`Remove ${house.name} from this device`}
                title="Remove from this device (the house itself is not deleted)"
                className="shrink-0 rounded-xl border border-zinc-200 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-zinc-400">
        Saved on this device from your last visits. ✕ only forgets the shortcut — the house and its items stay.
      </p>
    </div>
  );
}
