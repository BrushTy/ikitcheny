"use client";

import { useState } from "react";

/** Compact share control sitting beside the house name: a copy-link chip
 * and a WhatsApp share button. */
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

  if (copied) {
    return (
      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
        ✓ Link copied!
      </span>
    );
  }

  return (
    <span className="flex items-center gap-1.5">
      <button
        onClick={copy}
        title="Tap to copy the invite link"
        aria-label="Copy invite link"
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
  );
}
