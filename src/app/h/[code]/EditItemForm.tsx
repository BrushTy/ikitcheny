"use client";

import { useState } from "react";
import { editItem } from "@/app/actions";
import { LOCATIONS } from "@/lib/locations";
import type { Item } from "@/lib/data";

/** Inline edit form for one inventory item, collapsed behind an Edit button.
 * On phone the open form renders as a full-width block below the item name
 * and badges (stacked fields, no squeezed columns). */
export default function EditItemForm({ code, item }: { code: string; item: Item }) {
  const [open, setOpen] = useState(false);
  const field = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:bg-transparent";

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label={`Edit ${item.name}`}
        className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400"
      >
        Edit
      </button>
    );
  }

  return (
    <form action={editItem} className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-300 dark:bg-transparent">
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="id" value={item.id} />
      {/* Name full width */}
      <input
        name="name"
        required
        maxLength={80}
        pattern=".*\S.*"
        title="Item name can't be blank"
        defaultValue={item.name}
        aria-label="Item name"
        className={`w-full ${field} min-w-0`}
      />
      {/* Quantity + unit side by side */}
      <div className="grid grid-cols-2 gap-2">
        <input
          name="quantity"
          type="number"
          min="0.1"
          step="any"
          defaultValue={Number(item.quantity)}
          aria-label="Quantity"
          inputMode="decimal"
          className={`${field} min-w-0`}
        />
        <input
          name="unit"
          maxLength={20}
          defaultValue={item.unit ?? ""}
          placeholder="Unit"
          aria-label="Unit"
          className={`${field} min-w-0`}
        />
      </div>
      {/* Location + expiry side by side */}
      <div className="grid grid-cols-2 gap-2">
        <select name="location" defaultValue={item.location} aria-label="Where it's kept" className={`${field} min-w-0`}>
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
          className={`${field} min-w-0`}
        />
      </div>
      {/* Cancel / Save full width */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg bg-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700"
        >
          Cancel
        </button>
        <button className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800">
          Save changes
        </button>
      </div>
    </form>
  );
}
