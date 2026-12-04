"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { leaveHousehold, deleteHousehold } from "@/features/household/actions";
import { Icon } from "@/components/icons";

/** Danger zone on the House settings page: Leave house (any owner) and
 * Delete house (main owner alone in the house), with the same confirm steps
 * and server actions as the old StatusStrip controls. */
export default function DangerZoneCard({ code, canDelete }: { code: string; canDelete: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, goHome: boolean) {
    setBusy(true);
    setError(null);
    const result = await action();
    if (!result.ok) {
      setError(result.error);
      setConfirmLeave(false);
      setConfirmDelete(false);
      setBusy(false);
      return;
    }
    if (goHome) {
      router.replace("/");
      return; // navigating away; leave busy so the card stays inert
    }
    router.refresh();
    setBusy(false);
  }

  return (
    <section className="rounded-2xl border border-red-300 bg-red-50 p-4 dark:border-zinc-300 dark:bg-zinc-100">
      <p className="flex items-center gap-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-red-700">
        <Icon name="TRASH" size={13} />
        Danger zone
      </p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-zinc-700 dark:text-zinc-500">
          Leave this house. You keep your account; the house keeps its items.
        </span>
        {confirmLeave ? (
          <span className="flex items-center gap-1">
            <button
              onClick={() => run(() => leaveHousehold(code), false)}
              disabled={busy}
              className="rounded-full bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {busy ? "Leaving…" : "Yes, leave"}
            </button>
            <button
              onClick={() => setConfirmLeave(false)}
              className="rounded-lg bg-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-100"
            >
              Stay
            </button>
          </span>
        ) : (
          <button
            onClick={() => {
              setError(null);
              setConfirmLeave(true);
            }}
            className="text-xs font-semibold text-red-700 underline hover:text-red-800"
          >
            Leave house
          </button>
        )}
      </div>

      {canDelete && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-red-200 pt-3 text-sm dark:border-zinc-300">
          <span className="text-zinc-700 dark:text-zinc-500">
            You&apos;re the only one here. Deleting removes the house and everything in it — this can&apos;t be undone.
          </span>
          {confirmDelete ? (
            <span className="flex items-center gap-1">
              <button
                onClick={() => run(() => deleteHousehold(code), true)}
                disabled={busy}
                className="rounded-full bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Deleting…" : "Yes, delete"}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg bg-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-100"
              >
                Cancel
              </button>
            </span>
          ) : (
            <button
              onClick={() => {
                setError(null);
                setConfirmDelete(true);
              }}
              className="text-xs font-semibold text-red-700 underline hover:text-red-800"
            >
              Delete house
            </button>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </section>
  );
}
