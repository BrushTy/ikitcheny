"use client";

import { useState } from "react";
import { LOCATIONS } from "@/lib/locations";

const LABELS: Record<string, string> = {
  all: "All spots",
  fridge: "❄️ Fridge",
  freezer: "🧊 Freezer",
  pantry: "🥫 Pantry",
};

/** Dropdown that filters the fridge/freezer/pantry sections below it. */
export default function LocationFilter({ children }: { children: React.ReactNode }) {
  const [selected, setSelected] = useState("all");
  const counts: Record<string, number> = {};

  // Count items per location by reading the section headings rendered by the
  // server below this filter (each section heading is the location name).
  if (typeof document !== "undefined") {
    for (const location of LOCATIONS) {
      counts[location] = document.querySelectorAll(`[data-location="${location}"] li`).length;
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-600">
        Show
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:bg-zinc-100"
          aria-label="Filter items by location"
        >
          <option value="all">{LABELS.all}</option>
          {LOCATIONS.map((location) => (
            <option key={location} value={location}>
              {LABELS[location]} ({counts[location] ?? 0})
            </option>
          ))}
        </select>
      </label>
      {/* Hide the sections that don't match the selection */}
      <div
        onKeyDown={undefined}
        {...(selected === "all"
          ? {}
          : { "data-filter": selected })}
      >
        {children}
      </div>
    </div>
  );
}
