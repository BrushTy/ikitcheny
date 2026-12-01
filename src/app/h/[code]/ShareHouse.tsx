"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

/** Compact share control beside the house name: one popup containing the
 * tap-to-copy invite link AND the join QR code, plus a WhatsApp button. */
export default function ShareHouse({ code, name }: { code: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const origin = typeof window !== "undefined" && !window.location.hostname.startsWith("localhost")
    ? window.location.origin
    : "https://ikitcheny.vercel.app";
  const link = `${origin}/h/${code}`;
  const message = `Join our kitchen "${name}" on iKitcheny! 🏠\n${link}`;

  // Generate the QR image whenever the popup opens.
  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(link, { width: 440, margin: 2, errorCorrectionLevel: "M" })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [open, link]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", link);
    }
  }

  function close() {
    setOpen(false);
    setCopied(false);
  }

  if (copied) {
    // Brief success state on the chip itself, then the popup stays available.
    return (
      <>
        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
          ✓ Link copied!
        </span>
      </>
    );
  }

  return (
    <>
      <span className="flex items-center gap-1.5">
        <button
          onClick={() => setOpen(true)}
          title="Show invite link and QR code"
          aria-label="Show invite link and QR code"
          className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-500 transition hover:bg-zinc-200 active:scale-95 dark:bg-zinc-100"
        >
          🔗 Copy link
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on WhatsApp"
          title="Share on WhatsApp"
          className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-900 transition hover:bg-green-200 active:scale-95"
        >
          💬
        </a>
      </span>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={close}
          role="dialog"
          aria-label="Invite link and QR code"
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-semibold text-zinc-800">Share “{name}”</p>

            {/* Tap-to-copy invite link */}
            <button
              onClick={copy}
              className="mt-3 w-full break-all rounded-lg bg-zinc-100 px-2 py-2.5 text-xs text-zinc-600 transition hover:bg-zinc-200"
              title="Tap to copy"
            >
              {copied ? (
                <span className="font-semibold text-green-700">✓ Copied to clipboard!</span>
              ) : (
                link
              )}
            </button>
            <p className="mt-1 text-xs text-zinc-500">
              {copied ? "Send it to your housemates 👍" : "Tap the link to copy it"}
            </p>

            {/* Scannable join QR with the link printed under it */}
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-zinc-500">Or scan to join</p>
            {qrDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={qrDataUrl} alt={`QR code joining ${name}`} className="mx-auto mt-2 w-44" />
            ) : (
              <p className="mt-2 text-sm text-zinc-500">Generating QR…</p>
            )}

            <button
              onClick={close}
              className="mt-4 w-full rounded-xl bg-zinc-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-700 active:scale-95 dark:bg-orange-600 dark:hover:bg-orange-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
