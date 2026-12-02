"use client";

import { useState } from "react";
import { buyListEntry, removeListEntry, toggleBought } from "@/app/actions";
import { useRouter } from "next/navigation";

/** One shopping list row. "Got it" opens an inline prompt asking where the
 * bought item should go in the kitchen; picking a spot adds it (quantity 1,
 * same buyer) and marks the entry bought. */
export default function ListRow({
  code,
  id,
  name,
  addedBy,
  bought,
}: {
  code: string;
  id: string;
  name: string;
  addedBy: string | null;
  bought: boolean;
}) {
  const router = useRouter();
  const [prompting, setPrompting] = useState(false);
  const [added, setAdded] = useState(false);

  function buy(location: string) {
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", id);
    fd.set("name", name);
    fd.set("location", location);
    fd.set("added_by", addedBy ?? "");
    void buyListEntry(fd).then(() => router.refresh());
    setAdded(true);
    setPrompting(false);
  }

  /** Unbuy: put the entry back on the to-buy list. */
  function unbuy() {
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", id);
    fd.set("bought", "false");
    void toggleBought(fd).then(() => router.refresh());
  }

  /** Marks the entry bought without adding anything to the kitchen. */
  function markBought() {
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", id);
    fd.set("bought", "true");
    void toggleBought(fd).then(() => router.refresh());
  }

  /** Removes the entry entirely. */
  function remove() {
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", id);
    void removeListEntry(fd).then(() => router.refresh());
  }

  return (
    <li
      className={`flex flex-col gap-2 rounded-xl border-l-4 bg-white p-3 shadow-sm dark:bg-zinc-100 ${
        bought ? "border-zinc-300 dark:border-zinc-300" : "border-sky-400"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className={`truncate font-medium ${bought ? "text-zinc-400 line-through" : ""}`}>{name}</p>
          {addedBy && <p className="text-xs text-zinc-500 dark:text-zinc-400">added by {addedBy}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {bought ? (
            <>
              {added && <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-800 dark:bg-zinc-100">✓ In kitchen</span>}
              <button onClick={unbuy} className="rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-100">
                Unbuy
              </button>
              <button onClick={remove} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">
                Remove
              </button>
            </>
          ) : prompting ? (
            <div className="flex flex-wrap items-center justify-end gap-1">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">Add to kitchen?</span>
              <button onClick={() => buy("fridge")} className="rounded-lg bg-sky-100 px-2 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-200 dark:bg-zinc-100">
                Fridge
              </button>
              <button onClick={() => buy("freezer")} className="rounded-lg bg-sky-100 px-2 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-200 dark:bg-zinc-100">
                Freezer
              </button>
              <button onClick={() => buy("pantry")} className="rounded-lg bg-sky-100 px-2 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-200 dark:bg-zinc-100">
                Pantry
              </button>
              <button
                onClick={() => {
                  setPrompting(false);
                  markBought();
                }}
                className="rounded-lg px-2 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-zinc-100"
              >
                No thanks
              </button>
            </div>
          ) : (
            <>
              <button onClick={() => setPrompting(true)} className="rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-800 hover:bg-green-100">
                Got it
              </button>
              <button onClick={remove} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100">
                Remove
              </button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
