"use client";

import { useState } from "react";
import {
  adminAddItem,
  adminEditItem,
  adminFinishItem,
  adminDeleteItem,
} from "@/features/admin/actions";
import { AdminActionForm } from "./AdminActionForm";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

export type AdminItem = {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  location: string;
  expiresOn: string | null;
  addedBy: string;
};

const LOCATIONS = ["fridge", "freezer", "pantry"] as const;

/** Items management for the admin house detail page: add, edit inline, mark
 * eaten/thrown, delete. */
export default function AdminItemsPanel({ houseId, items }: { houseId: string; items: AdminItem[] }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Active items ({items.length})</h3>
        <button
          type="button"
          onClick={() => setAdding((value) => !value)}
          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
        >
          {adding ? "Close" : "+ Add item"}
        </button>
      </div>

      {adding && (
        <AdminActionForm
          action={adminAddItem}
          className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100"
          successText="Item added."
        >
          {({ pending, result }) => (
            <>
              <input type="hidden" name="houseId" value={houseId} />
              <ItemFields />
              <button
                type="submit"
                disabled={pending || Boolean(result?.ok)}
                className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {pending ? "Adding…" : "Add item"}
              </button>
            </>
          )}
        </AdminActionForm>
      )}

      <ul className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
        {items.length === 0 && <p className="text-center text-sm text-zinc-500">No items in this kitchen yet.</p>}
        {items.map((item) => (
          <li key={item.id} className="text-sm">
            {editingId === item.id ? (
              <AdminActionForm
                action={adminEditItem}
                successText="Saved."
                onSuccess={() => setEditingId(null)}
              >
                {({ pending, result }) => (
                  <>
                    <input type="hidden" name="itemId" value={item.id} />
                    <ItemFields item={item} />
                    <div className="mt-2 flex gap-1">
                      <button
                        type="submit"
                        disabled={pending || Boolean(result?.ok)}
                        className="rounded-full bg-green-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                      >
                        {pending ? "Saving…" : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg bg-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </AdminActionForm>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="block font-medium">
                    {item.name} · {item.quantity}
                    {item.unit ? ` ${item.unit}` : ""}
                  </span>
                  <span className="block text-xs text-zinc-500">
                    {[item.location, item.expiresOn ? `expires ${formatDate(item.expiresOn)}` : "no date", item.addedBy]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => setEditingId(item.id)}
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 dark:hover:bg-[#3d2e24] dark:hover:text-[#f3e9da]"
                  >
                    Edit
                  </button>
                  <AdminActionForm action={adminFinishItem} successText="Marked.">
                    {({ pending }) => (
                      <>
                        <input type="hidden" name="itemId" value={item.id} />
                        <input type="hidden" name="status" value="used" />
                        <button
                          type="submit"
                          disabled={pending}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-green-700 hover:bg-green-50 disabled:opacity-60"
                        >
                          Eaten
                        </button>
                      </>
                    )}
                  </AdminActionForm>
                  <AdminActionForm action={adminFinishItem} successText="Marked.">
                    {({ pending }) => (
                      <>
                        <input type="hidden" name="itemId" value={item.id} />
                        <input type="hidden" name="status" value="wasted" />
                        <button
                          type="submit"
                          disabled={pending}
                          className="rounded-lg px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-60"
                        >
                          Thrown
                        </button>
                      </>
                    )}
                  </AdminActionForm>
                  <ConfirmDeleteDialog
                    triggerLabel="Delete"
                    title="Delete this item?"
                    description={`This permanently deletes “${item.name}” from the kitchen list.`}
                    action={adminDeleteItem}
                    hiddenFields={{ itemId: item.id }}
                  />
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Shared add/edit fields for an item. */
function ItemFields({ item }: { item?: AdminItem }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="text-xs font-medium text-zinc-500">Name</label>
          <input
            name="name"
            defaultValue={item?.name}
            required
            maxLength={80}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-500">Quantity</label>
          <input
            name="quantity"
            type="number"
            min={1}
            max={999}
            step={1}
            defaultValue={item?.quantity ?? 1}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-500">Unit (optional)</label>
          <input
            name="unit"
            defaultValue={item?.unit}
            maxLength={20}
            placeholder="e.g. pack"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-500">Location</label>
          <select
            name="location"
            defaultValue={item?.location ?? "fridge"}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
          >
            {LOCATIONS.map((location) => (
              <option key={location} value={location}>
                {location}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-zinc-500">Expiry (optional)</label>
          <input
            name="expires_on"
            type="date"
            defaultValue={item?.expiresOn ?? ""}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
          />
        </div>
      </div>
    </>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
