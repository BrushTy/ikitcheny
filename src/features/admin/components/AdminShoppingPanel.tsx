"use client";

import { useState } from "react";
import { adminAddShoppingEntry, adminEditShoppingEntry, adminDeleteShoppingEntry } from "@/features/admin/actions";
import { AdminActionForm } from "./AdminActionForm";
import { Icon } from "@/components/ui/icons";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

export type AdminShoppingEntry = { id: string; name: string; addedBy: string; bought: boolean };

/** Shopping-list management for the admin house detail page: add, edit
 * inline, delete. */
export default function AdminShoppingPanel({ houseId, entries }: { houseId: string; entries: AdminShoppingEntry[] }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Shopping list ({entries.length})</h3>
        <button
          type="button"
          onClick={() => setAdding((value) => !value)}
          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
        >
          {adding ? "Close" : "+ Add entry"}
        </button>
      </div>

      {adding && (
        <AdminActionForm
          action={adminAddShoppingEntry}
          className="flex gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100"
          successText="Entry added."
        >
          {({ pending, result }) => (
            <>
              <input type="hidden" name="houseId" value={houseId} />
              <input
                name="name"
                required
                maxLength={80}
                placeholder="Item name"
                className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
              />
              <button
                type="submit"
                disabled={pending || Boolean(result?.ok)}
                className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {pending ? "Adding…" : "Add"}
              </button>
            </>
          )}
        </AdminActionForm>
      )}

      <ul className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
        {entries.length === 0 && <p className="text-center text-sm text-zinc-500">The shopping list is empty.</p>}
        {entries.map((entry) => (
          <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            {editingId === entry.id ? (
              <AdminActionForm
                action={adminEditShoppingEntry}
                className="flex flex-1 items-center gap-1"
                successText="Saved."
                onSuccess={() => setEditingId(null)}
              >
                {({ pending, result }) => (
                  <>
                    <input type="hidden" name="entryId" value={entry.id} />
                    <input
                      name="name"
                      defaultValue={entry.name}
                      required
                      maxLength={80}
                      className="flex-1 rounded-lg border border-zinc-300 px-2 py-1 text-sm dark:bg-transparent"
                    />
                    <button
                      type="submit"
                      disabled={pending || Boolean(result?.ok)}
                      className="rounded-full bg-green-700 px-2 py-1 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {pending ? "…" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="grid h-7 w-7 place-items-center rounded-lg text-zinc-500"
                    >
                      <Icon name="X" size={14} />
                    </button>
                  </>
                )}
              </AdminActionForm>
            ) : (
              <>
                <span className="min-w-0">
                  <span className="block font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon
                        name={entry.bought ? "CHECK" : "BASKET"}
                        size={14}
                        className={entry.bought ? "text-green-700" : "text-cocoa-soft"}
                      />
                      {entry.name}
                    </span>
                  </span>
                  <span className="block text-xs text-zinc-500">
                    {[entry.bought ? "in the trolley" : "to buy", entry.addedBy].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => setEditingId(entry.id)}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 dark:hover:bg-[#3d2e24] dark:hover:text-[#f3e9da]"
                  >
                    Edit
                  </button>
                  <ConfirmDeleteDialog
                    triggerLabel="Delete"
                    title="Delete this entry?"
                    description={`This removes “${entry.name}” from the shopping list.`}
                    action={adminDeleteShoppingEntry}
                    hiddenFields={{ entryId: entry.id }}
                  />
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
