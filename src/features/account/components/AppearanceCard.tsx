"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import {
  readTheme,
  readTextSize,
  setTheme,
  setTextSize,
  TEXT_SIZES,
  type ThemeChoice,
  type TextSize,
} from "@/lib/appearance";
import SettingsCard from "@/features/account/components/SettingsCard";
import { useT } from "@/i18n/client";
import type { MessageKey } from "@/i18n/translate";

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

const THEMES: { value: ThemeChoice; label: MessageKey; icon: "SUN" | "MOON" | "SPARKLES" }[] = [
  { value: "light", label: "appearance.light", icon: "SUN" },
  { value: "dark", label: "appearance.dark", icon: "MOON" },
  { value: "system", label: "appearance.system", icon: "SPARKLES" },
];

const SIZES: { value: TextSize; label: MessageKey }[] = [
  { value: "small", label: "appearance.small" },
  { value: "normal", label: "appearance.normal" },
  { value: "large", label: "appearance.large" },
];

/** Appearance card on Settings: theme (light/dark/system) and text size.
 * Choices persist in localStorage and apply instantly, staying in sync with
 * the ThemeToggle via the shared appearance event. */
export default function AppearanceCard() {
  const toast = useToast();
  const t = useT();
  // true only after hydration so the initial read matches the init script.
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const theme = useAppearanceValue(readTheme, "system");
  const size = useAppearanceValue(readTextSize, "normal");

  function pickTheme(value: ThemeChoice) {
    setTheme(value);
    toast(t("common.saved"));
  }

  function pickTextSize(value: TextSize) {
    // Applies and persists straight away, like the theme option above.
    setTextSize(value);
    toast(t("common.saved"));
  }

  if (!ready) return null;

  return (
    <SettingsCard icon="SPARKLES" title={t("appearance.title")} subtitle={t("appearance.subtitle")}>
      <div>
        <p className="text-sm font-medium">{t("appearance.theme")}</p>
        <div
          role="radiogroup"
          aria-label={t("appearance.theme")}
          className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-300 dark:bg-transparent"
        >
          {THEMES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={theme === option.value}
              onClick={() => pickTheme(option.value)}
              className={`flex min-h-9 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[0.6875rem] font-bold transition ${
                theme === option.value
                  ? "bg-caramel text-paper shadow-sm"
                  : "text-cocoa-soft hover:bg-white dark:hover:bg-[#3d2e24] dark:hover:text-[#f3e9da]"
              }`}
            >
              <Icon name={option.icon} size={15} />
              <span className="leading-tight">{t(option.label)}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-zinc-500">
          {theme === "system" ? t("appearance.systemNote") : t("appearance.everywhere")}
        </p>
      </div>

      <div className="border-t border-zinc-200 pt-4 dark:border-zinc-300">
        <p className="text-sm font-medium">{t("appearance.textSize")}</p>
        <div
          role="radiogroup"
          aria-label={t("appearance.textSize")}
          className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-300 dark:bg-transparent"
        >
          {SIZES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={size === option.value}
              onClick={() => pickTextSize(option.value)}
              className={`min-h-9 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
                size === option.value
                  ? "bg-caramel text-paper shadow-sm"
                  : "text-cocoa-soft hover:bg-white dark:hover:bg-[#3d2e24] dark:hover:text-[#f3e9da]"
              }`}
            >
              {t(option.label)}
            </button>
          ))}
        </div>
        {/* Live preview line rendered at the chosen size */}
        <p
          className="mt-3 rounded-lg border border-dashed border-zinc-300 px-3 py-2 text-cocoa-soft dark:border-zinc-300"
          style={{ fontSize: TEXT_SIZES[size] }}
        >
          {t("appearance.preview")}
        </p>
        <p className="mt-2 text-xs text-zinc-500">
          {size === "large" ? t("appearance.largeNote") : size === "small" ? t("appearance.smallNote") : t("appearance.normalNote")}
        </p>
      </div>
    </SettingsCard>
  );
}
