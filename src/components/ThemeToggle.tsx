"use client";

import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";

const KEY = "ikitcheny:theme";
const noopSubscribe = () => () => {};

/** Light/dark toggle. Writes .dark on <html> and persists the choice.
 * variant="icon": the small round icon button. variant="row": the whole
 * themed row (icon + "Theme" label) acts as the toggle. */
export default function ThemeToggle({ variant = "icon" }: { variant?: "icon" | "row" } = {}) {
  // true only in the browser after hydration (false during SSR), without a
  // setState-in-effect round trip.
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  // null = user hasn't toggled yet, so read the class set before hydration.
  const [choice, setDark] = useState<boolean | null>(null);
  const dark = choice ?? (ready && document.documentElement.classList.contains("dark"));

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      /* storage blocked; theme just won't persist */
    }
  }

  // Not rendered until mounted so the icon matches the persisted choice.
  if (!ready) return null;

  if (variant === "row") {
    return (
      <button
        onClick={toggle}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
      >
        <span className="flex items-center gap-2.5">
          <Icon name={dark ? "SUN" : "MOON"} size={16} /> Theme
        </span>
        <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10px] font-extrabold text-zinc-500">
          {dark ? "Dark" : "Light"}
        </span>
      </button>
    );
  }

  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="rounded-full p-2.5 transition active:scale-95 hover:bg-zinc-100 dark:hover:bg-zinc-800"
    >
      {dark ? (
        // sun — line style
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9aa0a8" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        // moon — line style
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}
