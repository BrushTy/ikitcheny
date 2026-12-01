"use client";

import { useState } from "react";

/** Share button for the kitchen page: copies the household link (or opens
 * WhatsApp with it) so housemates can be invited any time, not just on
 * creation. Uses the production domain when running there. */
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
    <div className="flex gap-2">
      <button
        onClick={copy}
        className="flex-1 rounded-xl bg-zinc-100 px-3 py-3 text-center text-sm font-semibold text-zinc-700 transition hover:bg-zinc-200 active:scale-95 dark:bg-zinc-100"
      >
        {copied ? "✓ Link copied!" : "🔗 Copy invite link"}
      </button>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex-1 rounded-xl bg-green-100 px-3 py-3 text-center text-sm font-semibold text-green-900 transition hover:bg-green-200 active:scale-95"
      >
        💬 Share on WhatsApp
      </a>
    </div>
  );
}
