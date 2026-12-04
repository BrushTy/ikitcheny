"use client";

import { useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import {
  readTheme,
  readTextSize,
  setTheme,
  setTextSize,
  applyTextSize,
  TEXT_SIZES,
  type ThemeChoice,
  type TextSize,
} from "@/lib/appearance";
import SettingsCard from "@/features/account/components/SettingsCard";

const noopSubscribe = () => () => {};

const APPEARANCE_EVENT = "ikitcheny:appearance";

/** Reads a localStorage-backed value, re-reading whenever the appearance
 * changes (same tab via the custom event, other tabs via storage). */
function useAppearanceValue<T>(read: () => T, serverSnapshot: T): T {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener(APPEARANCE_EVENT, onChange);
      window.addEventListener("storage", onChange);
      return () => {
        window.removeEventListener(APPEARANCE_EVENT, onChange);
        window.removeEventListener("storage", onChange);
      };
    },
    read,
    () => serverSnapshot,
  );
}

const THEMES: { value: ThemeChoice; label: string; icon: "SUN" | "MOON" | "SPARKLES" }[] = [
  { value: "light", label: "Light", icon: "SUN" },
  { value: "dark", label: "Dark", icon: "MOON" },
  { value: "system", label: "Match my device", icon: "SPARKLES" },
];

const SIZES: { value: TextSize; label: string }[] = [
  { value: "small", label: "Small" },
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
];

/** Appearance card on Settings: theme (light/dark/system) and text size.
 * Choices persist in localStorage and apply instantly, staying in sync with
 * the ThemeToggle via the shared appearance event. */
export default function AppearanceCard() {
  const toast = useToast();
  // true only after hydration so the initial read matches the init script.
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const theme = useAppearanceValue(readTheme, "system");
  const savedSize = useAppearanceValue(readTextSize, "normal");
  // Preview choice (applied live, saved on button press).
  const [previewSize, setPreviewSize] = useState<TextSize | null>(null);
  const size = previewSize ?? savedSize;
  const dirty = size !== savedSize;

  function pickTheme(value: ThemeChoice) {
    setTheme(value);
    toast("Saved!");
  }

  function previewTextSize(value: TextSize) {
    setPreviewSize(value);
    // Live preview: applies immediately; "Save" persists it.
    applyTextSize(value);
  }

  function saveTextSize() {
    setTextSize(size);
    setPreviewSize(null);
    toast("Saved!");
  }

  if (!ready) return null;

  return (
    <SettingsCard icon="SPARKLES" title="Appearance" subtitle="Light or dark, and how big the words are.">
      <div>
        <p className="text-sm font-medium">Theme</p>
        <div
          role="radiogroup"
          aria-label="Theme"
          className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-300 dark:bg-transparent"
        >
          {THEMES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={theme === option.value}
              onClick={() => pickTheme(option.value)}
              className={`flex min-h-9 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[11px] font-bold transition ${
                theme === option.value
                  ? "bg-caramel text-paper shadow-sm"
                  : "text-cocoa-soft hover:bg-white dark:hover:bg-zinc-100"
              }`}
            >
              <Icon name={option.icon} size={15} />
              <span className="leading-tight">{option.label}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-zinc-500">
          {theme === "system" ? "Following your device's light or dark mode." : "Applied everywhere in iKitcheny."}
        </p>
      </div>

      <div className="border-t border-zinc-200 pt-4 dark:border-zinc-300">
        <p className="text-sm font-medium">Text size</p>
        <div
          role="radiogroup"
          aria-label="Text size"
          className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-300 dark:bg-transparent"
        >
          {SIZES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={size === option.value}
              onClick={() => previewTextSize(option.value)}
              className={`min-h-9 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                size === option.value
                  ? "bg-caramel text-paper shadow-sm"
                  : "text-cocoa-soft hover:bg-white dark:hover:bg-zinc-100"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {/* Live preview line rendered at the chosen size */}
        <p
          className="mt-3 rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-cocoa-soft dark:border-zinc-300"
          style={{ fontSize: TEXT_SIZES[size] }}
        >
          Milk expires in 3 days — let&apos;s cook it in time!
        </p>
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-xs text-zinc-500">
            {size === "large" ? "Easier to read, less on screen." : size === "small" ? "More fits on screen." : "The default size."}
          </p>
          <button
            onClick={saveTextSize}
            disabled={!dirty}
            className="rounded-full bg-caramel px-4 py-2 text-xs font-extrabold text-paper transition hover:brightness-95 active:scale-95 disabled:opacity-50"
          >
            {dirty ? "Save" : "Saved"}
          </button>
        </div>
      </div>
    </SettingsCard>
  );
}
