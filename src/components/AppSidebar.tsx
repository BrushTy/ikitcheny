"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type SidebarHouse = { code: string; name: string; isOwner: boolean };

/** House navigation, rendered by the /h/[code] layout. Desktop (lg+): fixed
 * column on the left. Phone: hidden until the header's ☰ opens it as a
 * slide-in drawer with a backdrop; closes on link, backdrop or Escape.
 * Order: "All my houses" button, house card, divider, module links. */
export default function AppSidebar({ house }: { house: SidebarHouse }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // The header's ☰ toggles the drawer (one-shot custom event).
  useEffect(() => {
    function onToggle() {
      setOpen((value) => !value);
    }
    window.addEventListener("ikitcheny:sidebar", onToggle);
    return () => window.removeEventListener("ikitcheny:sidebar", onToggle);
  }, []);

  // Escape closes the drawer.
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const links = [
    { href: `/h/${house.code}`, label: "Kitchen", emoji: "🧊", exact: true },
    { href: `/h/${house.code}/shopping`, label: "Shopping", emoji: "🛒" },
    { href: `/h/${house.code}/favourites`, label: "Favourites", emoji: "★" },
    { href: `/h/${house.code}/routine`, label: "Routine", emoji: "📅" },
    { href: `/h/${house.code}/members`, label: "Members", emoji: "👥" },
    ...(house.isOwner ? [{ href: `/h/${house.code}/settings`, label: "House settings", emoji: "⚙️" }] : []),
  ];

  const isActive = (link: (typeof links)[number]) =>
    link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`);

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto" aria-label={`House navigation for ${house.name}`}>
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          onClick={() => setOpen(false)}
          aria-current={isActive(link) ? "page" : undefined}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
            isActive(link)
              ? "bg-green-100 text-green-900 dark:bg-green-100"
              : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-600 dark:hover:bg-zinc-100"
          }`}
        >
          <span aria-hidden="true" className="w-5 text-center">
            {link.emoji}
          </span>
          {link.label}
        </Link>
      ))}
    </nav>
  );

  const header = (
    <div className="flex flex-col gap-3">
      <Link
        href="/"
        onClick={() => setOpen(false)}
        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-100 hover:text-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 dark:text-zinc-800"
      >
        <span aria-hidden="true">←</span> All my houses
      </Link>
      <div className="min-w-0 px-1">
        <p className="truncate font-heading text-base font-semibold" title={house.name}>
          {house.name}
        </p>
        <p className="mt-0.5">
          <span className="inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600 dark:text-zinc-600">
            {house.isOwner ? "Owner" : "Member"}
          </span>
        </p>
      </div>
      <div className="border-t border-zinc-200 dark:border-zinc-200" aria-hidden="true" />
    </div>
  );

  return (
    <>
      {/* Desktop: fixed left column, content flows beside it via the layout's padding. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-zinc-200 bg-[var(--background)] px-3 pb-5 pt-24 lg:flex dark:border-zinc-200">
        {header}
        {nav}
      </aside>

      {/* Phone: slide-in drawer + backdrop. */}
      <div
        onClick={() => setOpen(false)}
        aria-hidden="true"
        className={`fixed inset-0 z-50 bg-black/40 transition-opacity lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        aria-label={`House navigation for ${house.name}`}
        aria-hidden={!open}
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[var(--background)] px-3 pb-5 pt-4 shadow-xl transition-transform duration-200 lg:hidden ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {header}
        {nav}
      </aside>
    </>
  );
}
