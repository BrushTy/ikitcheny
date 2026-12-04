"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

/** Collapsible explainer for the item action buttons, aimed at first-time
 * users. Collapsed by default so it doesn't clutter the page. */
export default function ButtonsHelp() {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between text-sm font-semibold text-zinc-700 dark:text-zinc-600"
      >
        <span className="flex items-center gap-1.5">
          <Icon name="HELP" size={15} className="text-terracotta" /> What do these buttons do?
        </span>
        <span className="text-zinc-400"><Icon name="CHEVRON" size={14} className={open ? "rotate-90 transition-transform" : "transition-transform"} /></span>
      </button>

      {open && (
        <div className="mt-3 flex flex-col gap-2 border-t border-zinc-200 pt-3 text-sm text-zinc-700 dark:border-zinc-300">
          <p>
            <span className="mr-1 font-semibold">− / +</span>
            <span>One person ate (or bought) one — taps the count down or up.</span>
          </p>
          <p>
            <span className="mr-1 rounded-lg bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-800">Eaten</span>
            <span>All finished and someone enjoyed it. Counts toward <b>eaten</b> — the good number.</span>
          </p>
          <p>
            <span className="mr-1 rounded-lg bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600">Thrown / Expired</span>
            <span>Had to be thrown away — expired or spoiled. Counts toward <b>thrown away</b> — the number we want to keep low.</span>
          </p>
          <p>
            <span className="mr-1 font-semibold text-zinc-700">Edit</span>
            <span>Fix a typo, change quantity, expiry date, or move it to another spot.</span>
          </p>
          <p>
            <span className="mr-1 font-semibold text-red-600">Delete</span>
            <span>Added by mistake? This erases it completely — it doesn&apos;t count as wasted food.</span>
          </p>
          <p className="text-xs text-zinc-500">
            Tip: use <b>Eaten</b> when the food got cooked and enjoyed, <b>Thrown / Expired</b> only when it really
            had to be binned. The eaten vs thrown counts at the top show the house how much food was saved.
          </p>
        </div>
      )}
    </div>
  );
}
