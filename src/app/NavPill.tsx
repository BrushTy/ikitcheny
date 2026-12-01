import type { ReactNode } from "react";

/** The standard pill navigation link used across all pages, so every page's
 * navigation looks and behaves identically in both themes. */
export default function NavPill({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 hover:shadow active:scale-95 dark:bg-zinc-100 dark:text-zinc-800"
    >
      {children}
    </a>
  );
}
