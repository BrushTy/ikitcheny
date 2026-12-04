"use client";

/** Appearance preferences (theme + text size) shared by the inline init
 * script in app/layout.tsx, ThemeToggle and the Settings page. Values live
 * in localStorage so they survive reloads without any flash: the init
 * script applies them to <html> before first paint. */

export const THEME_KEY = "ikitcheny:theme";
export const TEXT_SIZE_KEY = "ikitcheny:text-size";

export type ThemeChoice = "light" | "dark" | "system";
export type TextSize = "small" | "normal" | "large";

/** Root font sizes per text-size choice. */
export const TEXT_SIZES: Record<TextSize, string> = {
  small: "15px",
  normal: "16px",
  large: "18px",
};

export function readTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    /* storage blocked */
  }
  // The pre-existing toggle wrote "dark"/"light"; absence means follow system.
  return "system";
}

export function readTextSize(): TextSize {
  try {
    const saved = localStorage.getItem(TEXT_SIZE_KEY);
    if (saved === "small" || saved === "normal" || saved === "large") return saved;
  } catch {
    /* storage blocked */
  }
  return "normal";
}

/** Applies a theme choice to <html>: .dark for light/dark; for "system"
 * follows the current prefers-color-scheme (the init script keeps the media
 * listener attached so it also reacts while the page is open). */
export function applyTheme(choice: ThemeChoice) {
  const dark =
    choice === "dark" ||
    (choice === "system" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", !!dark);
}

export function applyTextSize(size: TextSize) {
  document.documentElement.dataset.textSize = size;
  document.documentElement.style.fontSize = TEXT_SIZES[size];
}

/** Saves and applies; also notifies same-tab listeners (ThemeToggle, Settings). */
export function setTheme(choice: ThemeChoice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* storage blocked; theme just won't persist */
  }
  applyTheme(choice);
  window.dispatchEvent(new CustomEvent("ikitcheny:appearance"));
}

export function setTextSize(size: TextSize) {
  try {
    localStorage.setItem(TEXT_SIZE_KEY, size);
  } catch {
    /* storage blocked */
  }
  applyTextSize(size);
  window.dispatchEvent(new CustomEvent("ikitcheny:appearance"));
}
