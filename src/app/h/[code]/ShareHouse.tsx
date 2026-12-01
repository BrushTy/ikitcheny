"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

const KEY = "ikitcheny:theme";

/** Compact share control beside the house name: copy-link chip, QR button
 * that opens a scannable QR popup, and a WhatsApp share button. */
export default function ShareHouse({ code, name }: { code: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const origin = typeof window !== "undefined" && !window.location.hostname.startsWith("localhost")
    ? window.location.origin
    : "https://ikitcheny.vercel.app";
  const link = `${origin}/h/${code}`;
  const message = `Join our kitchen "${name}" on iKitcheny! 🏠\n${link}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", link);
    }
  }

  async function copyFromPopup() {
    await copy();
  }

  function closeLink() {
    setShowLink(false);
    setCopied(false);
  }

  // Generate the QR image whenever the popup opens.
  useEffect(() => {
    if (!showQr) return;
    QRCode.toDataURL(link, { width: 440, margin: 2, errorCorrectionLevel: "M" })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [showQr, link]);

  function closeQr() {
    setShowQr(false);
  }

  if (copied) {
    return (
      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
        ✓ Link copied!
      </span>
    );
  }

  return (
    <>
      <span className="flex items-center gap-1.5">
        <button
          onClick={() => setShowLink(true)}
          title="Show invite link"
          aria-label="Show invite link"
          className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-500 transition hover:bg-zinc-200 active:scale-95 dark:bg-zinc-100"
        >
          🔗 Link
        </button>
        <button
          onClick={() => setShowQr(true)}
          title="Show join QR code"
          aria-label="Show QR code"
          className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-500 transition hover:bg-zinc-200 active:scale-95 dark:bg-zinc-100"
        >
          ▦ QR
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

      {/* Link popup: shows the full link, tap the box to copy */}
      {showLink && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={closeLink}
          role="dialog"
          aria-label="House invite link"
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-semibold text-zinc-800">Share “{name}”</p>
            <button
              onClick={copyFromPopup}
              className="mt-3 w-full break-all rounded-lg bg-zinc-100 px-2 py-2.5 text-xs text-zinc-600 transition hover:bg-zinc-200"
              title="Tap to copy"
            >
              {copied ? (
                <span className="font-semibold text-green-700">✓ Copied to clipboard!</span>
              ) : (
                link
              )}
            </button>
            <p className="mt-2 text-xs text-zinc-500">
              {copied ? "Send it to your housemates 👍" : "Tap the link to copy it"}
            </p>
            <button
              onClick={closeLink}
              className="mt-3 w-full rounded-lg bg-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {showQr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={closeQr}
          role="dialog"
          aria-label="House QR code"
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-sm font-semibold text-zinc-800">Scan to join “{name}”</p>
            {qrDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={qrDataUrl} alt={`QR code joining ${name}`} className="mx-auto mt-3 w-52" />
            ) : (
              <p className="mt-3 text-sm text-zinc-500">Generating QR…</p>
            )}
            <p className="mt-3 break-all rounded-lg bg-zinc-100 px-2 py-1.5 text-xs text-zinc-600">{link}</p>
            <button
              onClick={closeQr}
              className="mt-3 w-full rounded-lg bg-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
