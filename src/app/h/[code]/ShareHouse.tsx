"use client";

import { useState } from "react";

/** Share row for the kitchen page header: a click-to-copy box showing the
 * actual household link, next to the house name, plus a WhatsApp invite. */
export default function ShareHouse({ code, name }: { code: string; name: string }) {
  const [copied, setCopied] = useState(false);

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

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={copy}
        title="Tap to copy the invite link"
        aria-label="Copy invite link"
        className="min-w-0 flex-1 truncate rounded-xl bg-zinc-100 px-3 py-2.5 text-left text-sm text-zinc-600 shadow-sm transition hover:bg-zinc-200 active:scale-[0.98] dark:bg-zinc-100"
      >
        {copied ? (
          <span className="font-semibold text-green-700">✓ Link copied — send it to your housemates!</span>
        ) : (
          <span>
            🔗 <span className="font-medium">{link}</span>
          </span>
        )}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on WhatsApp"
        title="Share on WhatsApp"
        className="shrink-0 rounded-xl bg-green-100 px-3.5 py-2.5 text-sm font-semibold text-green-900 shadow-sm transition hover:bg-green-200 active:scale-95"
      >
        💬 Share
      </a>
    </div>
  );
}
