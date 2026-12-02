"use client";

import { useState, useSyncExternalStore } from "react";

const KEY = "ikitcheny:theme";
const noopSubscribe = () => () => {};

/** Light/dark toggle. Writes .dark on <html> and persists the choice. */
export default function ThemeToggle() {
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

  return (
    <button
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="fixed right-4 top-4 z-50 rounded-full bg-white p-2.5 shadow-md ring-1 ring-zinc-200 transition active:scale-95 [.dark_&]:bg-zinc-800 [.dark_&]:ring-zinc-700"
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
