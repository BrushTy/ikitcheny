"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { Icon, type IconName } from "@/components/ui/icons";

export type SettingsTab = {
  id: string;
  label: string;
  hint: string;
  icon: IconName;
  content: React.ReactNode;
};

/** Settings sections as tabs: a vertical tab list at the side on desktop, a
 * row of pills on phone. Only the chosen section shows, but every panel
 * stays mounted (just hidden), so switching tabs never loses half-typed
 * changes. The tab is kept in the URL hash (/account#appearance) so a
 * refresh or a shared link opens the same section. */
export default function SettingsTabs({ tabs }: { tabs: SettingsTab[] }) {
  const t = useT();
  const [active, setActive] = useState(tabs[0].id);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  // Open the tab named in the hash (and follow back/forward hash changes).
  // Keyed on the tab ids, not the tabs array (a new array every render).
  const ids = tabs.map((tab) => tab.id).join(",");
  useEffect(() => {
    const known = ids.split(",");
    function fromHash() {
      const id = window.location.hash.slice(1);
      if (known.includes(id)) setActive(id);
    }
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [ids]);

  function select(id: string, focus = false) {
    setActive(id);
    window.history.replaceState(null, "", `#${id}`);
    if (focus) buttons.current[tabs.findIndex((tab) => tab.id === id)]?.focus();
  }

  // Arrow keys move between tabs (both directions, since the list is
  // vertical on desktop and horizontal on phone); Home/End jump to the ends.
  function onKeyDown(event: React.KeyboardEvent) {
    const index = tabs.findIndex((tab) => tab.id === active);
    let next = -1;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (index + 1) % tabs.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = tabs.length - 1;
    if (next === -1) return;
    event.preventDefault();
    select(tabs[next].id, true);
  }

  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div
        role="tablist"
        aria-label={t("common.settingsSections")}
        aria-orientation="vertical"
        onKeyDown={onKeyDown}
        // Phone: three equal-width pills (none cut off); desktop: a column.
        className="grid grid-cols-3 gap-1.5 lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-1"
      >
        {tabs.map((tab, i) => {
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                buttons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`settings-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`settings-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(tab.id)}
              className={`group relative flex min-w-0 items-center justify-center gap-2 rounded-full border px-2 py-2 text-left text-xs font-bold transition sm:text-sm lg:justify-start lg:gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-caramel lg:rounded-xl lg:border-transparent lg:px-3 lg:py-2.5 ${
                selected
                  ? "border-transparent bg-peach-soft text-terracotta"
                  : "border-line-warm bg-white text-cocoa-soft hover:bg-cream hover:text-cocoa lg:bg-transparent dark:border-zinc-200 dark:bg-zinc-100 dark:hover:bg-[#3d2e24] dark:hover:text-[#f3e9da] lg:dark:bg-transparent"
              }`}
            >
              {/* Active marker on desktop: the same terracotta bar as the app sidebar. */}
              {selected && (
                <span aria-hidden="true" className="absolute bottom-2 left-0 top-2 hidden w-1 rounded-full bg-terracotta lg:block" />
              )}
              <Icon name={tab.icon} size={17} className="hidden shrink-0 sm:block" />
              <span className="min-w-0">
                <span className="block whitespace-nowrap">{tab.label}</span>
                <span
                  className={`hidden text-[0.6875rem] font-semibold leading-snug lg:block ${
                    selected ? "text-terracotta/80" : "text-zinc-400"
                  }`}
                >
                  {tab.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`settings-panel-${tab.id}`}
          aria-labelledby={`settings-tab-${tab.id}`}
          hidden={tab.id !== active}
          className="min-w-0"
        >
          {tab.content}
        </div>
      ))}
    </div>
  );
}
