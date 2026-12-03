"use client";

/** ☰ button in the header that opens the house sidebar drawer on phones.
 * The drawer markup itself lives in AppSidebar; they talk through a tiny
 * window-level event so no context/provider is needed. Rendered as a
 * placeholder on the server so layout doesn't shift after hydration. */
export default function SidebarToggle() {
  return (
    <button
      onClick={() => window.dispatchEvent(new CustomEvent("ikitcheny:sidebar"))}
      aria-label="Open house menu"
      className="rounded-full p-2.5 transition hover:bg-zinc-100 active:scale-95 lg:hidden dark:hover:bg-zinc-800"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}
