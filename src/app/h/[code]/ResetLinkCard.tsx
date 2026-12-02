"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { resetInviteCode } from "@/app/actions";

/** Security card on the kitchen page: explains link access and offers a
 * "rotate link" reset with a before/after confirmation popup. */
export default function ResetLinkCard({ code }: { code: string }) {
  // Same origin logic as ShareHouse: production domain on the live site,
  // vercel fallback on localhost so shared links always point to production.
  const origin = typeof window !== "undefined" && !window.location.hostname.startsWith("localhost")
    ? window.location.origin
    : "https://ikitcheny.vercel.app";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const oldLink = `${origin}/h/${code}`;
  const newLink = newCode ? `${origin}/h/${newCode}` : null;

  async function reset() {
    setBusy(true);
    try {
      const result = await resetInviteCode(code);
      setNewCode(result.inviteCode);
      try {
        await navigator.clipboard.writeText(`${origin}/h/${result.inviteCode}`);
        setCopied(true);
      } catch {
        setCopied(false);
      }
    } catch {
      setErrorBanner();
    } finally {
      setBusy(false);
    }
  }

  function setErrorBanner() {
    setBanner(true);
  }

  const [banner, setBanner] = useState(false);

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
      <p className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">🛡️ Security</p>
      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
        Anyone with your house link can see and edit this kitchen. If it leaked, reset it — old links stop working
        immediately. Your items, favourites and routine stay.
      </p>
      <button
        onClick={() => setOpen(true)}
        disabled={busy}
        className="mt-3 w-full rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-700 active:scale-95 disabled:opacity-60"
      >
        {busy ? "Resetting…" : "🔄 Reset invite link"}
      </button>

      {banner && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-zinc-100">
          Couldn&apos;t reset right now. Try again in a moment.
        </p>
      )}

      {/* Before/after confirmation popup */}
      {open && !newCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-label="Reset invite link"
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-base font-bold text-black dark:text-white">⚠️ Reset invite link?</p>
            <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left dark:border-zinc-300 dark:bg-transparent">
              <p className="text-xs font-semibold text-red-600">❌ OLD (dies now):</p>
              <p className="break-all text-xs text-zinc-600 dark:text-zinc-300">{oldLink}</p>
              <p className="mt-2 text-xs font-semibold text-green-700">✅ NEW (auto-copied):</p>
              <p className="break-all text-xs text-zinc-600 dark:text-zinc-300">random 12-character code</p>
            </div>
            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
              Housemates will need the new link — share it in your house group. Items, favourites and routine all stay.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={reset}
                disabled={busy}
                className="rounded-lg bg-black px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Resetting…" : "Reset link"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success popup with old (dead) vs new (copied) links */}
      {open && newCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-label="New invite link"
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-base font-bold text-black dark:text-white">✅ Link reset!</p>
            <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-left dark:border-zinc-300 dark:bg-transparent">
              <p className="text-xs font-semibold text-red-600">❌ OLD (dead):</p>
              <p className="break-all text-xs text-zinc-600 line-through dark:text-zinc-300">{oldLink}</p>
              <p className="mt-2 text-xs font-semibold text-green-700">✅ NEW (works):</p>
              <p className="break-all text-xs font-semibold text-zinc-800 dark:text-zinc-200">{newLink}</p>
            </div>
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              {copied ? "New link copied — share it in your house group 👍" : "Share the new link in your house group."}
            </p>
            <button
              onClick={() => {
                setOpen(false);
                setNewCode(null);
                setCopied(false);
                router.refresh();
              }}
              className="mt-3 w-full rounded-xl bg-black px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-700 active:scale-95"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
