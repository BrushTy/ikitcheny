"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { resetInviteCode } from "@/features/household/actions";
import { rememberHouse } from "@/features/household/components/YourHouses";
import { Icon } from "@/components/icons";

type Stage = "confirm" | "done";

/** Security card on the kitchen page: explains link access and offers a
 * "rotate link" reset with a before/after confirmation popup. */
export default function ResetLinkCard({
  code,
  houseName,
  canReset,
}: {
  code: string;
  houseName: string;
  canReset: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<Stage>("confirm");
  const [newCode, setNewCode] = useState<string | null>(null);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  // Same origin logic as ShareHouse: production domain on the live site,
  // vercel fallback on localhost so shared links always point to production.
  const origin = typeof window !== "undefined" && !window.location.hostname.startsWith("localhost")
    ? window.location.origin
    : "https://ikitcheny.vercel.app";
  const oldLink = `${origin}/h/${code}`;
  const newLink = newCode ? `${origin}/h/${newCode}` : null;

  async function reset() {
    setBusy(true);
    setFailed(false);
    try {
      const result = await resetInviteCode(code);
      setNewCode(result.inviteCode);
      setRecoveryCode(result.recoveryCode);
      // Auto-save the NEW code into "Your houses" on this device, replacing
      // the old shortcut — so the owner never loses the house even if the
      // browser closes before they share the new link.
      rememberHouse(result.inviteCode, houseName);
      setStage("done");
      try {
        await navigator.clipboard.writeText(`${origin}/h/${result.inviteCode}`);
        setCopied(true);
      } catch {
        setCopied(false);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    if (stage === "done") router.refresh();
    setBusy(false);
    setFailed(false);
  }

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
      <p className="flex items-center gap-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-400">
        <Icon name="CHECKLIST" size={13} className="text-terracotta" />
        Security
      </p>
      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
        Anyone with your house link can see and edit this kitchen. If it leaked, reset it — old links stop working
        immediately. Your items, favourites and routine stay.
      </p>
      {canReset ? (
        <button
          onClick={() => {
            setOpen(true);
            setStage("confirm");
            setNewCode(null);
            setCopied(false);
            setFailed(false);
          }}
          disabled={busy}
          className="mt-3 w-full rounded-xl bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95 disabled:opacity-60"
        >
          <span className="inline-flex items-center gap-1.5">
            <Icon name="EDIT" size={14} />
            {busy ? "Resetting…" : "Reset invite link"}
          </span>
        </button>
      ) : (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
          Only the house owner can reset the link.
        </p>
      )}

      {failed && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-zinc-100">
          Couldn&apos;t reset right now. Try again in a moment.
        </p>
      )}

      {/* Confirmation popup: shows old (dying) link before the reset */}
      {open && stage === "confirm" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={close}
          role="dialog"
          aria-label="Reset invite link"
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-base font-bold text-black dark:text-white">Reset invite link?</p>
            <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left dark:border-zinc-300 dark:bg-transparent">
              <p className="text-xs font-semibold text-red-600">OLD (dies now):</p>
              <p className="break-all text-xs text-zinc-600 dark:text-zinc-300">{oldLink}</p>
              <p className="mt-2 text-xs font-semibold text-green-700">NEW (auto-copied):</p>
              <p className="break-all text-xs text-zinc-600 dark:text-zinc-300">random 12-character code</p>
            </div>
            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
              Housemates will need the new link — share it in your house group. Items, favourites and routine all stay.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={close}
                className="rounded-lg bg-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={reset}
                disabled={busy}
                className="rounded-full bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
              >
                {busy ? "Resetting…" : "Reset link"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success popup: old link crossed out, new link live and copied */}
      {open && stage === "done" && newCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={close}
          role="dialog"
          aria-label="New invite link"
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-base font-bold text-black dark:text-white">Link reset!</p>
            <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left dark:border-zinc-300 dark:bg-transparent">
              <p className="text-xs font-semibold text-red-600">OLD (dead):</p>
              <p className="break-all text-xs text-zinc-600 line-through dark:text-zinc-300">{oldLink}</p>
              <p className="mt-2 text-xs font-semibold text-green-700">NEW (works):</p>
              <p className="break-all text-xs font-semibold text-zinc-800 dark:text-zinc-200">{newLink}</p>
            </div>
            <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-left dark:border-zinc-300 dark:bg-transparent">
              <p className="text-xs font-semibold text-amber-900">RECOVERY CODE (save it!):</p>
              <p className="mt-1 text-lg font-bold tracking-widest text-zinc-900 dark:text-white">{recoveryCode}</p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                If you ever lose the link, enter this code on the homepage to get back in. Keep it in your Notes.
              </p>
            </div>
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              {copied ? "New link copied — share it in your house group" : "Share the new link in your house group."}
            </p>
            <button
              onClick={close}
              className="mt-3 w-full rounded-xl bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
