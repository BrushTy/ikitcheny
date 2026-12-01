"use client";

import { useState } from "react";
import { editItem } from "@/app/actions";
import { LOCATIONS } from "@/lib/locations";
import type { Item } from "@/lib/data";

/** Inline edit form for one inventory item, collapsed behind an Edit button. */
export default function EditItemForm({ code, item }: { code: string; item: Item }) {
  const [open, setOpen] = useState(false);
  const field = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm";

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label={`Edit ${item.name}`}
        className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100"
      >
        Edit
      </button>
    );
  }

  return (
    <form action={editItem} className="grid grid-cols-2 gap-2 border-t border-zinc-100 pt-2">
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="id" value={item.id} />
      <input name="name" required maxLength={80} defaultValue={item.name} aria-label="Item name" className={`${field} col-span-2`} />
      <input
        name="quantity"
        type="number"
        min="0.1"
        step="any"
        defaultValue={Number(item.quantity)}
        aria-label="Quantity"
        className={field}
      />
      <input name="unit" maxLength={20} defaultValue={item.unit ?? ""} placeholder="Unit" aria-label="Unit" className={field} />
      <select name="location" defaultValue={item.location} aria-label="Where it's kept" className={field}>
        {LOCATIONS.map((location) => (
          <option key={location} value={location}>
            {location[0].toUpperCase() + location.slice(1)}
          </option>
        ))}
      </select>
      <input
        name="expires_on"
        type="date"
        defaultValue={item.expires_on ?? ""}
        aria-label="Expiry date"
        className={field}
      />
      <button
        type="button"
        onClick={() => setOpen(false)}
        className="rounded-lg bg-zinc-100 px-3 py-2 text-sm font-semibold text-zinc-600"
      >
        Cancel
      </button>
      <button className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800">
        Save changes
      </button>
    </form>
  );
}
