"use client";

import { useRouter } from "next/navigation";
import { editItem } from "@/features/inventory/actions";
import { LOCATIONS } from "@/lib/locations";
import type { Item } from "@/features/inventory/queries";

/** Full-width inline edit form for one inventory item. Rendered inside the
 * item card (below name/badges) while editing; closes after save. */
export default function EditItemForm({
  code,
  item,
  onDone,
}: {
  code: string;
  item: Item;
  onDone: () => void;
}) {
  const router = useRouter();
  const field = "rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:bg-transparent min-w-0";

  function save(formData: FormData) {
    void editItem(formData)
      .then(() => {
        onDone();
        router.refresh();
      })
      .catch(() => onDone());
  }

  return (
    <form action={save} className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-300 dark:bg-transparent">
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
        className={`w-full ${field}`}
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
          className={field}
        />
        <input
          name="unit"
          maxLength={20}
          defaultValue={item.unit ?? ""}
          placeholder="Unit"
          aria-label="Unit"
          className={field}
        />
      </div>
      {/* Location + expiry side by side */}
      <div className="grid grid-cols-2 gap-2">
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
      </div>
      {/* Cancel / Save full width */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onDone}
          className="rounded-lg bg-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700"
        >
          Cancel
        </button>
        <button className="rounded-full bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800">
          Save changes
        </button>
      </div>
    </form>
  );
}
