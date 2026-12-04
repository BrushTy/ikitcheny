"use client";

import { useActionState, useEffect, useRef } from "react";
import { addItem } from "@/features/inventory/actions";
import { LOCATIONS } from "@/lib/locations";
import { useToast } from "@/components/Toast";

/** Set after a successful add; consumed by nothing external anymore (the
 * board shows toasts), kept for the just-added ring animation API. */
const JUST_ADDED_EVENT = "ikitcheny:item-added";
function notifyItemAdded(name: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(JUST_ADDED_EVENT, { detail: { name, at: Date.now() } }));
  }
}

// State carried between submissions: the last used "Your name" value so
// housemates adding several items don't have to retype it, plus an error
// message shown under the form instead of crashing the page.
export type AddItemState = { addedBy: string; error?: string };

export default function AddItemForm({
  code,
  defaultExpiry,
  myName,
}: {
  code: string;
  defaultExpiry: string;
  /** Account name of the signed-in user, or null for guests (who type and
   * remember their own). */
  myName: string | null;
}) {
  const field = "rounded-lg border border-zinc-300 bg-white px-3 py-2.5";
  const [state, formAction, pending] = useActionState<AddItemState | null, FormData>(addItem, null);
  const nameRef = useRef<HTMLInputElement>(null);
  const toast = useToast();

  // Keep the name typed last, clear the item fields, and put focus back on
  // the item name so several things can be added in a row. A successful add
  // (no error) also rings the new card in the list below.
  const lastNameRef = useRef("");
  useEffect(() => {
    if (state) {
      nameRef.current?.focus();
      if (!state.error && lastNameRef.current) {
        notifyItemAdded(lastNameRef.current);
        toast(`${lastNameRef.current} found its place in your kitchen!`);
      }
    }
    // toast is a stable callback from ToastProvider
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form
      action={formAction}
      className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-4 shadow-sm"
      key={state?.addedBy ?? "first"}
      onSubmit={() => {
        // addItem returns only the next "Your name", so remember what was
        // typed here to identify the new card for the just-added ring.
        lastNameRef.current = nameRef.current?.value.trim() ?? "";
      }}
    >
      <input type="hidden" name="code" value={code} />
      <input
        name="name"
        required
        maxLength={80}
        pattern=".*\S.*"
        title="Item name can't be blank"
        placeholder="Item, e.g. Spinach"
        className={`${field} col-span-2`}
        ref={nameRef}
      />
      <input name="quantity" type="number" min="0.1" step="any" defaultValue="1" aria-label="Quantity" className={field} />
      <input name="unit" maxLength={20} placeholder="Unit, e.g. pack" className={field} />
      <select name="location" defaultValue="fridge" aria-label="Where it's kept" className={field}>
        {LOCATIONS.map((location) => (
          <option key={location} value={location}>
            {location[0].toUpperCase() + location.slice(1)}
          </option>
        ))}
      </select>
      <input name="expires_on" type="date" defaultValue={defaultExpiry} aria-label="Expiry date" className={field} />
      {myName ? (
        <div className="col-span-2">
          <input
            name="added_by"
            maxLength={40}
            defaultValue={myName}
            readOnly
            aria-label="Your name"
            className={`${field} col-span-2 bg-zinc-50 text-zinc-500`}
          />
          <p className="mt-1 text-xs text-zinc-500">Added as {myName}</p>
        </div>
      ) : (
        <input
          name="added_by"
          maxLength={40}
          placeholder="Your name"
          className={`${field} col-span-2`}
          defaultValue={state?.addedBy ?? ""}
        />
      )}
      <button
        disabled={pending}
        className="col-span-2 rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
      >
        {pending ? "Adding…" : "Add to kitchen"}
      </button>
      {state?.error && <p className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>}
    </form>
  );
}
