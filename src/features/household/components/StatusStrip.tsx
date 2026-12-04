"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Role = "guest" | "member" | "owner" | "outsider";

/** Status strip near the top of the house page: tells the viewer where they
 * stand and offers the matching action (sign in, join, claim, leave). */
export default function StatusStrip({
  code,
  role,
  hasOwner,
  houseName,
  isMainOwner = false,
  memberCount,
}: {
  code: string;
  role: Role;
  hasOwner: boolean;
  houseName: string;
  isMainOwner?: boolean;
  memberCount: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // A main owner alone in the house can't leave — deleting is their way out.
  const canDelete = role === "owner" && isMainOwner && memberCount === 1;

  async function run(
    action: () => Promise<{ ok: true } | { ok: false; error: string }>,
    { goHome = false }: { goHome?: boolean } = {},
  ) {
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
      return; // navigating away; leave busy so the strip stays inert
    }
    router.refresh();
    setBusy(false);
  }

  if (role === "owner") {
    return (
      <div className="rounded-2xl border border-green-300 bg-green-50 p-3 text-sm text-green-900 dark:border-zinc-300 dark:bg-zinc-100 dark:text-zinc-700">
        <div className="flex items-center justify-between gap-2">
          <span>
            {canDelete && confirmDelete
              ? `Delete ${houseName} and everything in it? This can't be undone.`
              : isMainOwner
                ? "You're the main owner of this house."
                : "You're an owner of this house."}
          </span>
          {canDelete ? (
            confirmDelete ? (
              <span className="flex items-center gap-1">
                <button
                  onClick={() => run(() => import("@/features/household/actions").then((m) => m.deleteHousehold(code)), { goHome: true })}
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
                className="text-xs font-semibold text-red-600 underline hover:text-red-700"
              >
                Delete house
              </button>
            )
          ) : confirmLeave ? (
            <span className="flex items-center gap-1">
              <button
                onClick={() => run(() => import("@/features/household/actions").then((m) => m.leaveHousehold(code)))}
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
              className="text-xs font-semibold text-zinc-500 underline hover:text-zinc-700 dark:text-zinc-400"
            >
              Leave house
            </button>
          )}
        </div>
        {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
      </div>
    );
  }

  if (role === "member") {
    return (
      <div className="rounded-2xl border border-green-300 bg-green-50 p-3 text-sm text-green-900 dark:border-zinc-300 dark:bg-zinc-100 dark:text-zinc-700">
        <div className="flex items-center justify-between gap-2">
          <span>You&apos;re a member.</span>
          {confirmLeave ? (
            <span className="flex items-center gap-1">
              <button
                onClick={() => run(() => import("@/features/household/actions").then((m) => m.leaveHousehold(code)))}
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
              className="text-xs font-semibold text-zinc-500 underline hover:text-zinc-700 dark:text-zinc-400"
            >
              Leave house
            </button>
          )}
        </div>
        {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
      </div>
    );
  }

  if (role === "outsider") {
    // A house with no owner can be claimed by any signed-in user.
    return (
      <div className="rounded-2xl border border-zinc-300 bg-white p-3 text-sm shadow-sm dark:border-zinc-300 dark:bg-zinc-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-zinc-700 dark:text-zinc-500">
            {hasOwner
              ? "You're signed in but not part of this house yet."
              : "This house has no owner yet. Claim it to manage members and reset the link."}
          </span>
          {hasOwner ? (
            <button
              onClick={() => run(() => import("@/features/household/actions").then((m) => m.joinHousehold(code)))}
              disabled={busy}
              className="rounded-full bg-green-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {busy ? "Joining…" : "Join this house"}
            </button>
          ) : (
            <button
              onClick={() => run(() => import("@/features/household/actions").then((m) => m.claimHousehold(code)))}
              disabled={busy}
              className="rounded-full bg-green-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {busy ? "Claiming…" : "Claim this house"}
            </button>
          )}
        </div>
        {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
        <p className="sr-only">House: {houseName}</p>
      </div>
    );
  }

  // Guest
  return (
    <div className="rounded-2xl border border-zinc-300 bg-white p-3 text-sm shadow-sm dark:border-zinc-300 dark:bg-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-zinc-700 dark:text-zinc-500">
          Viewing as guest.{" "}
          <a href={`/login?next=/h/${code}`} className="font-semibold text-green-700 underline">
            Sign in
          </a>{" "}
          to edit or delete items.
        </span>
      </div>
    </div>
  );
}
