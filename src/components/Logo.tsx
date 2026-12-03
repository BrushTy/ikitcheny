import Link from "next/link";

/** Fridge icon + wordmark in the brand green. Links back to the homepage. */
export default function Logo() {
  return (
    <Link
      href="/"
      aria-label="iKitcheny home"
      className="inline-flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-100"
    >
      {/* fridge, line style */}
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#15803d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="6" y="2" width="12" height="20" rx="2" />
        <path d="M6 10h12" />
        <path d="M9 5.5v2" />
        <path d="M9 13v3" />
      </svg>
      <span className="text-lg tracking-tight">iKitcheny</span>
    </Link>
  );
}
