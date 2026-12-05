"use client";

import { useState } from "react";
import type { AdminActionResult } from "@/features/admin/action-helpers";
import { AdminActionForm } from "./AdminActionForm";

type Counts = { label: string; count: number }[];

/** "1 member" but "2 members"; handles "active items" the same way. */
function pluralise(label: string, count: number): string {
  return count === 1 ? label.replace(/s$/, "") : label;
}

/** Confirmation dialog for destructive admin actions. Simple deletes need
 * one click on "Delete"; user/house deletes require typing the exact name
 * before the red button enables. Shows what will be deleted. */
export function ConfirmDeleteDialog({
  triggerLabel,
  title,
  description,
  counts,
  typedName,
  action,
  hiddenFields,
  confirmLabel = "Delete",
}: {
  triggerLabel: string;
  title: string;
  description: string;
  counts?: Counts;
  /** When set, the dialog requires typing this exact name to enable delete. */
  typedName?: string;
  action: (formData: FormData) => Promise<AdminActionResult>;
  hiddenFields: Record<string, string>;
  confirmLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const locked = typedName !== undefined && typed !== typedName;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTyped("");
          setOpen(true);
        }}
        className="rounded-lg px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
      >
        {triggerLabel}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-label={title}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-100"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="text-base font-bold text-red-700">{title}</p>
            <p className="mt-1 text-sm text-zinc-600">{description}</p>

            {counts && counts.length > 0 && (
              <ul className="mt-2 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600 dark:bg-transparent">
                {counts
                  .filter((entry) => entry.count > 0)
                  .map((entry) => (
                  <li key={entry.label}>
                    This deletes {entry.count} {pluralise(entry.label, entry.count)}.
                    </li>
                  ))}
                {counts.every((entry) => entry.count === 0) && <li>Nothing else is stored in it.</li>}
              </ul>
            )}
            <p className="mt-2 text-xs font-semibold text-red-700">This cannot be undone.</p>

            {typedName !== undefined && (
              <div className="mt-3">
                <label htmlFor="typed-name" className="text-xs font-medium text-zinc-600">
                  Type <span className="font-bold">{typedName}</span> to confirm:
                </label>
                <input
                  id="typed-name"
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  autoComplete="off"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
                />
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <AdminActionForm action={action}>
                {({ pending, result }) => (
                  <>
                    {Object.entries(hiddenFields).map(([name, value]) => (
                      <input key={name} type="hidden" name={name} value={value} />
                    ))}
                    <button
                      type="submit"
                      disabled={pending || locked || Boolean(result?.ok)}
                      className="w-full rounded-full bg-red-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {pending ? "Deleting…" : confirmLabel}
                    </button>
                    {result?.ok && (
                      <p className="text-xs font-medium text-green-700">Deleted. Closing…</p>
                    )}
                    {!result?.ok && result?.error && <p className="text-xs font-medium text-red-700">{result.error}</p>}
                  </>
                )}
              </AdminActionForm>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-full rounded-lg bg-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-700"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
