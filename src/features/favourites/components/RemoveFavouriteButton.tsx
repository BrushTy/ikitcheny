"use client";

import { useState } from "react";
import { removeFavourite } from "@/features/favourites/actions";

export default function RemoveFavouriteButton({ code, id, name }: { code: string; id: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!confirming) {
    return (
      <button
        onClick={() => setConfirming(true)}
        aria-label={`Remove ${name} from favourites`}
        className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-zinc-400 hover:bg-amber-100 hover:text-zinc-600"
        title="Remove from favourites"
      >
        Remove
      </button>
    );
  }

  return (
    <form
      action={removeFavourite}
      onSubmit={() => setBusy(true)}
      className="flex shrink-0 items-center gap-1"
    >
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="id" value={id} />
      <button disabled={busy} className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-60">
        {busy ? "Removing…" : "Sure?"}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className="rounded-lg bg-zinc-100 px-2 py-1 text-xs font-semibold text-zinc-600">
        No
      </button>
    </form>
  );
}
