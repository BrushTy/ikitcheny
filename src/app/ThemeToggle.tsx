"use client";

import { useEffect, useState } from "react";

const KEY = "ikitcheny:theme";

/** Light/dark toggle. Writes .dark on <html> and persists the choice. */
export default function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    setReady(true);
  }, []);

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
      className="fixed right-4 top-4 z-50 rounded-full bg-white p-2.5 text-lg shadow-md ring-1 ring-zinc-200 transition active:scale-95 dark:bg-zinc-800 dark:ring-zinc-700"
      style={{ backgroundColor: "var(--card, white)" }}
    >
      {dark ? "☀️" : "🌙"}
    </button>
  );
}
