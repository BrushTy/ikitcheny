import type { ReactNode } from "react";

/** The standard pill navigation link used across all pages, matching the
 * "Copy link" chip style beside the house name. */
export default function NavPill({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="share-chip rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95"
    >
      {children}
    </a>
  );
}
