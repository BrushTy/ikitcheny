"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/icons";
import { readTheme, setTheme, type ThemeChoice } from "@/lib/appearance";
import { useT } from "@/i18n/client";

const noopSubscribe = () => () => {};

const APPEARANCE_EVENT = "ikitcheny:appearance";

/** Reads the theme choice from localStorage, subscribing to appearance
 * changes so ThemeToggle and Settings stay in sync. Server snapshot is
 * "system" (the init script's default) to match the pre-hydration render. */
function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener(APPEARANCE_EVENT, onChange);
      window.addEventListener("storage", onChange);
      return () => {
        window.removeEventListener(APPEARANCE_EVENT, onChange);
        window.removeEventListener("storage", onChange);
      };
    },
    () => readTheme(),
    () => "system" as ThemeChoice,
  );
}

/** Light/dark toggle. Keeps the theme choice (light / dark / system) in sync
 * with the Settings page: clicking flips between light and dark (writing an
 * explicit choice), while a "system" choice resolves to the current OS
 * preference.
 * variant="icon": the small round icon button. variant="row": the whole
 * themed row (icon + "Theme" label) acts as the toggle. */
export default function ThemeToggle({ variant = "icon" }: { variant?: "icon" | "row" } = {}) {
  // true only in the browser after hydration (false during SSR), without a
  // setState-in-effect round trip.
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const choice = useThemeChoice();
  const t = useT();

  const resolvedDark =
    choice === "dark" ||
    (choice === "system" && ready && document.documentElement.classList.contains("dark"));

  function toggle() {
    setTheme(resolvedDark ? "light" : "dark");
  }

  // Not rendered until mounted so the icon matches the persisted choice.
  if (!ready) return null;

  const label = resolvedDark ? t("theme.toLight") : t("theme.toDark");
  const badge = choice === "system" ? t("theme.system") : choice === "dark" ? t("theme.dark") : t("theme.light");

  if (variant === "row") {
    return (
      <button
        onClick={toggle}
        aria-label={label}
        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
      >
        <span className="flex items-center gap-2.5">
          <Icon name={resolvedDark ? "SUN" : "MOON"} size={16} /> {t("theme.toggle")}
        </span>
        <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[0.625rem] font-extrabold text-zinc-500">
          {badge}
        </span>
      </button>
    );
  }

  return (
    <button
      onClick={toggle}
      aria-label={label}
      title={label}
      className="rounded-full p-2.5 transition active:scale-95 hover:bg-zinc-100 dark:hover:bg-zinc-800"
    >
      <Icon name={resolvedDark ? "SUN" : "MOON"} size={20} className={resolvedDark ? "text-[#9aa0a8]" : "text-[#6b7280]"} />
    </button>
  );
}
