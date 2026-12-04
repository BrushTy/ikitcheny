"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { setRoutineSlot, clearRoutineSlot } from "@/features/routine/actions";

type Fav = { id: string; name: string };

function PickControls({ favourites }: { favourites: Fav[] }) {
  const { pending } = useFormStatus();
  return (
    <>
      <select
        name="favourite_id"
        aria-label="Choose a favourite meal"
        className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-xs"
        defaultValue=""
        disabled={pending}
      >
        <option value="" disabled>
          Pick a meal…
        </option>
        {favourites.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <button
        disabled={pending}
        className="shrink-0 rounded-full bg-green-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
      >
        {pending ? "…" : "Plan"}
      </button>
    </>
  );
}

/** One routine slot: shows the planned favourite, or a picker to plan one.
 * Planned slots can be swapped (Plan again) or cleared. */
export default function SlotPicker({
  code,
  day,
  meal,
  current,
  favourites,
}: {
  code: string;
  day: number;
  meal: string;
  current: { favouriteId: string; name: string } | null;
  favourites: Fav[];
}) {
  const [open, setOpen] = useState(false);

  if (open) {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <form action={setRoutineSlot} className="flex min-w-0 flex-1 items-center gap-1">
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="day" value={day} />
          <input type="hidden" name="meal" value={meal} />
          <PickControls favourites={favourites} />
        </form>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="shrink-0 rounded-lg bg-zinc-100 px-2 py-1.5 text-xs font-semibold text-zinc-600"
        >
          ✕
        </button>
      </div>
    );
  }

  if (!current) {
    return (
      <button
        type="button"
        onClick={() => favourites.length > 0 && setOpen(true)}
        disabled={favourites.length === 0}
        className={`min-w-0 flex-1 rounded-lg border border-dashed px-2 py-1.5 text-left text-xs ${
          favourites.length === 0
            ? "border-zinc-200 text-zinc-300"
            : "border-zinc-300 text-zinc-500 hover:border-green-600 hover:text-green-700"
        }`}
      >
        + Plan a meal
      </button>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <span className="min-w-0 flex-1 truncate rounded-lg bg-green-50 px-2 py-1.5 text-xs font-semibold text-green-900">
        {current.name}
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Change ${meal} plan`}
        className="shrink-0 rounded-lg bg-zinc-100 px-2 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-200"
      >
        Change
      </button>
      <form action={clearRoutineSlot}>
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="meal" value={meal} />
        <button
          aria-label={`Clear ${meal} plan`}
          className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
        >
          Clear
        </button>
      </form>
    </div>
  );
}
