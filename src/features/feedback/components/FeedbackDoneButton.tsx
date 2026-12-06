"use client";

import { useState, useTransition } from "react";
import { setFeedbackDone } from "../actions";

/** Admin toggle on a feedback card: "Mark done" / "Reopen". */
export default function FeedbackDoneButton({ id, done }: { id: string; done: boolean }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-xs text-red-700">{error}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await setFeedbackDone(id, !done);
            setError(result.error ?? null);
          })
        }
        className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95 disabled:opacity-50 dark:bg-zinc-100"
      >
        {pending ? "Saving…" : done ? "Reopen" : "Mark done"}
      </button>
    </span>
  );
}
