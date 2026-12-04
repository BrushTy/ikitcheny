"use client";

import { useState } from "react";
import { addToList, findInventoryMatches } from "@/features/shopping/actions";
import { useToast } from "@/components/Toast";

type Match = { name: string; quantity: number; unit: string | null; location: string };

/** Add-to-list form that checks the kitchen inventory first. If the item is
 * already in the house, warn before adding — e.g. "You already have 6 eggs
 * in the fridge" — with add-anyway / cancel options. */
export default function AddToListForm({ code, myName }: { code: string; myName: string | null }) {
  const toast = useToast();
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [draft, setDraft] = useState<{ name: string; addedBy: string } | null>(null);
  const [adding, setAdding] = useState(false);

  async function handleAdd(name: string, addedBy: string) {
    setAdding(true);
    try {
      const fd = new FormData();
      fd.set("code", code);
      fd.set("name", name);
      fd.set("added_by", addedBy);
      await addToList(fd);
      setDraft(null);
      setMatches(null);
      toast("Added to your little shopping list!");
    } finally {
      setAdding(false);
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const addedBy = String(data.get("added_by") ?? "").trim();
    if (!name) return; // let the browser's required validation show
    event.preventDefault();

    const found = await findInventoryMatches(code, name);
    if (found.length === 0) {
      await handleAdd(name, addedBy); // no match: add straight away
    } else {
      setDraft({ name, addedBy });
      setMatches(found);
    }
  }

  const match = matches?.[0];
  const amount = match ? `${Number(match.quantity)}${match.unit ? ` ${match.unit}` : ""}` : "";

  return (
    <>
      <form onSubmit={onSubmit} className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
        <input type="hidden" name="code" value={code} />
        <input name="name" required maxLength={80} placeholder="What to buy, e.g. Eggs" className="rounded-lg border border-zinc-300 bg-white px-3 py-2.5 dark:bg-transparent" />
        {myName ? (
          <div>
            <input
              name="added_by"
              maxLength={40}
              defaultValue={myName}
              readOnly
              aria-label="Your name"
              className="rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-zinc-500 dark:bg-transparent"
            />
            <p className="mt-1 text-xs text-zinc-500">Added as {myName}</p>
          </div>
        ) : (
          <input name="added_by" maxLength={40} placeholder="Your name (optional)" className="rounded-lg border border-zinc-300 bg-white px-3 py-2.5 dark:bg-transparent" />
        )}
        <button
          disabled={adding}
          className="rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
        >
          {adding ? "Adding…" : "Add to list"}
        </button>
      </form>

      {match && draft && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">
            You already have {amount} {match.name.toLowerCase()} in the {match.location}.
          </p>
          <p className="mt-1 text-amber-800">
            Do you still want to add &quot;{draft.name}&quot; to the list?
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => handleAdd(draft.name, draft.addedBy)}
              disabled={adding}
              className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              Add anyway
            </button>
            <button
              onClick={() => setMatches(null)}
              className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-zinc-600"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </>
  );
}
