"use client";

import { useState } from "react";
import { buyListEntry, removeListEntry, toggleBought } from "@/features/shopping/actions";
import { useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";

type Status = "idle" | "busy" | "done" | "error";

/** One shopping list row. "Got it" opens an inline prompt asking where the
 * bought item should go in the kitchen; picking a spot adds it (quantity 1,
 * same buyer) and marks the entry bought. Buttons disable while saving and
 * a short toast confirms the add. */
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
  const [status, setStatus] = useState<Status>("idle");
  const toast = useToast();
  const [addedSpot, setAddedSpot] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function toggle(boughtNow: boolean) {
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", id);
    fd.set("bought", String(boughtNow));
    setStatus("busy");
    void toggleBought(fd)
      .then(() => router.refresh())
      .catch(() => {
        setErrorMsg("Couldn't update. Try again.");
        setStatus("error");
      });
  }

  function remove() {
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", id);
    setStatus("busy");
    void removeListEntry(fd)
      .then(() => {
        toast("Removed from your shopping list.");
        router.refresh();
      })
      .catch(() => {
        setErrorMsg("Couldn't remove. Try again.");
        setStatus("error");
      });
  }

  /** "Got it" with a chosen spot: add to kitchen + mark bought. */
  function buy(location: string) {
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", id);
    fd.set("name", name);
    fd.set("location", location);
    fd.set("added_by", addedBy ?? "");
    setStatus("busy");
    void buyListEntry(fd)
      .then(() => {
        setAddedSpot(location);
        setStatus("done");
        router.refresh();
        setTimeout(() => setStatus("idle"), 3000);
      })
      .catch(() => {
        setErrorMsg("Couldn't add to the kitchen. Try again.");
        setStatus("error");
      });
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
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
          {status === "busy" ? (
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">Adding…</span>
          ) : status === "error" ? (
            <>
              <span className="rounded-lg bg-red-50 px-2 py-1.5 text-xs text-red-800 dark:bg-zinc-100">{errorMsg}</span>
              <button onClick={() => setStatus("idle")} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100">
                Retry
              </button>
            </>
          ) : status === "done" ? (
            <span className="rounded-full bg-green-100 px-2.5 py-1.5 text-xs font-semibold text-green-800 dark:bg-zinc-100">
              {name} added to {addedSpot} ✓
            </span>
          ) : bought ? (
            <>
              <button onClick={() => toggle(false)} className="rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-100">
                Unbuy
              </button>
              <button onClick={remove} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">
                Remove
              </button>
            </>
          ) : prompting ? null : (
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

      {/* "Add to kitchen?" prompt on its own full-width line below the name,
          so long names don't squeeze the spot buttons. */}
      {!bought && prompting && (
        <div className="flex flex-col gap-1.5 lg:flex-row lg:items-center lg:justify-end lg:gap-1">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Add to kitchen?</span>
          <div className="flex flex-wrap gap-1">
            <button onClick={() => buy("fridge")} className="rounded-lg bg-sky-100 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-200 dark:bg-zinc-100">
              Fridge
            </button>
            <button onClick={() => buy("freezer")} className="rounded-lg bg-sky-100 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-200 dark:bg-zinc-100">
              Freezer
            </button>
            <button onClick={() => buy("pantry")} className="rounded-lg bg-sky-100 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-200 dark:bg-zinc-100">
              Pantry
            </button>
            <button
              onClick={() => {
                setPrompting(false);
                toggle(true);
              }}
              className="rounded-lg px-2 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-zinc-100"
            >
              No thanks
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
