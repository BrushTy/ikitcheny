"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { getMyHouseholds } from "@/features/household/actions";
import { Icon } from "@/components/icons";

export const STORAGE_KEY = "ikitcheny:houses";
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

/** "Your houses" — for signed-in users, only the houses their account is an
 * owner/member of (never the device list, which could belong to a different
 * account on the same browser). Guests keep the device-saved shortcuts with
 * the ✕ forget button. */
export default function YourHouses() {
  const router = useRouter();
  // true only in the browser after hydration (false during SSR).
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  // null = not changed on this page yet, so read straight from storage.
  const [changed, setHouses] = useState<SavedHouse[] | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [accountHouses, setAccountHouses] = useState<(SavedHouse & { role: "owner" | "member" })[] | null>(null);
  const [userLabel, setUserLabel] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setSignedIn(true);
        setUserLabel(
          data.user.user_metadata?.display_name ??
            data.user.user_metadata?.full_name ??
            data.user.user_metadata?.username ??
            data.user.email ??
            "account",
        );
        getMyHouseholds()
          .then((mine) => {
            setAccountHouses(mine.map((h) => ({ code: h.code, name: h.name, role: h.role })));
          })
          .catch(() => setAccountHouses([]));
      } else {
        setSignedIn(false);
      }
    });
  }, []);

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

  // Guests: device-saved shortcuts from this browser.
  if (signedIn === false) {
    const deviceHouses = changed ?? (ready ? read() : []);
    if (!ready || deviceHouses.length === 0) return null;
    return (
      <div className="flex flex-col gap-2 rounded-2xl bg-white p-5 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">Your houses</p>
        <ul className="flex flex-col gap-2">
          {deviceHouses.map((house) => (
            <li key={house.code} className="flex items-center gap-2">
              <button
                onClick={() => router.push(`/h/${house.code}`)}
                className="flex min-w-0 flex-1 items-center justify-between rounded-xl border border-zinc-200 px-3 py-2.5 text-left hover:border-green-600"
              >
                <span className="flex min-w-0 items-center">
                  <span className="flex min-w-0 items-center gap-1.5">
                  <Icon name="HOME" size={15} className="shrink-0 text-terracotta" />
                  <span className="truncate">{house.name}</span>
                </span>
                </span>
                <span className="ml-2 shrink-0 text-xs text-zinc-400">open →</span>
              </button>
              <button
                onClick={() => askRemove(house)}
                aria-label={`Remove ${house.name} from this device`}
                title="Remove from this device (the house itself is not deleted)"
                className="grid shrink-0 place-items-center rounded-xl border border-zinc-200 px-3 py-2.5 text-red-600 hover:bg-red-50"
              >
                <Icon name="X" size={16} />
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs text-zinc-400">
          Saved on this device from your last visits. The forget button only removes the shortcut — the house and its items stay.
        </p>
      </div>
    );
  }

  // Still checking the session — a small skeleton keeps the card's footprint
  // so nothing jumps when the real list appears.
  if (signedIn === null) return <HousesSkeleton />;

  // Signed in: only this account's houses.
  if (!accountHouses) return <HousesSkeleton />;
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-5 shadow-sm fade-in-on-load">
      <p className="text-sm font-semibold uppercase tracking-wider text-green-700">{userLabel}&apos;s houses</p>
      {accountHouses.length === 0 ? (
        <p className="text-sm text-zinc-500">You&apos;re not in any houses yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {accountHouses.map((house) => (
            <li key={house.code}>
              <button
                onClick={() => router.push(`/h/${house.code}`)}
                className="flex min-w-0 w-full items-center justify-between rounded-xl border border-zinc-200 px-3 py-2.5 text-left hover:border-green-600"
              >
                <span className="flex min-w-0 items-center">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Icon name="HOME" size={15} className="shrink-0 text-terracotta" />
                    <span className="truncate">{house.name}</span>
                  </span>
                  <span
                    className={`ml-1.5 shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      house.role === "owner"
                        ? "bg-green-100 text-green-800 dark:bg-zinc-100"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-200"
                    }`}
                  >
                    {house.role === "owner" ? "Owner" : "Member"}
                  </span>
                </span>
                <span className="ml-2 shrink-0 text-xs text-zinc-400">open →</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Same card shape as the loaded list, softly pulsing, so the card doesn't
 * pop in from nothing once the session and houses resolve. */
function HousesSkeleton() {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-5 shadow-sm">
      <div className="h-3 w-28 animate-pulse rounded-md bg-zinc-200" />
      <div className="h-[46px] w-full animate-pulse rounded-xl bg-zinc-200" />
      <div className="h-[46px] w-full animate-pulse rounded-xl bg-zinc-200" />
    </div>
  );
}
