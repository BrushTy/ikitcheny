import type { ReactNode } from "react";

/** The standard pill navigation link used across all pages, matching the
 * "Copy link" chip style beside the house name. Set `back` for a house/arrow
 * icon instead of a text label. */
export default function NavPill({
  href,
  children,
  back,
}: {
  href: string;
  children?: ReactNode;
  back?: boolean;
}) {
  return (
    <a
      href={href}
      aria-label={back ? "Back" : undefined}
      className="share-chip inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95"
    >
      {back ? (
        /* house back icon */
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12l9-9 9 9" />
          <path d="M5 10v10h5v-6h4v6h5V10" />
        </svg>
      ) : (
        children
      )}
    </a>
  );
}
