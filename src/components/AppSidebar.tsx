"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { checkIsAdmin } from "@/features/admin/actions";
import { Icon } from "@/components/icons";
import ThemeToggle from "@/components/ThemeToggle";
import { NavPendingMarker } from "@/components/TopProgress";

export type SidebarHouse = { code: string; name: string; isOwner: boolean };

/** Showcase-style house sidebar (desktop column / phone drawer). Brand block,
 * "YOUR KITCHEN" links with count badges, "YOUR COLLECTION", "YOUR HOUSE",
 * a "Miso's little note" card, and a profile chip opening a menu (All my
 * houses, Account settings, Admin for admins, theme toggle, Sign out). */
export default function AppSidebar({ house }: { house: SidebarHouse }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  // Desktop rail: collapsed to icons until hover/focus-within expands it as
  // an overlay (content never reflows). 150ms close delay avoids flicker.
  // `expanded` drives the width (animated 200ms); `full` drives the content
  // (labels, wordmark, Miso's note). Opening shows the full content at once
  // (the growing width reveals it); closing keeps it until the width has
  // shrunk, so there is never a wide panel with only icons in it.
  const [expanded, setExpanded] = useState(false);
  const [full, setFull] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function expand() {
    cancelCollapse();
    setExpanded(true);
    setFull(true);
  }
  function scheduleCollapse() {
    cancelCollapse();
    closeTimer.current = setTimeout(() => {
      setExpanded(false);
      contentTimer.current = setTimeout(() => setFull(false), 210);
    }, 150);
  }
  /** A page was picked: close the overlay (same smooth close as mouse-out)
   * and drop focus so focus-within doesn't hold it open. */
  function collapseAfterClick(event: React.MouseEvent<HTMLElement>) {
    setMenuOpen(false);
    event.currentTarget.blur();
    cancelCollapse();
    setExpanded(false);
    contentTimer.current = setTimeout(() => setFull(false), 210);
  }
  function cancelCollapse() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (contentTimer.current) clearTimeout(contentTimer.current);
    closeTimer.current = null;
    contentTimer.current = null;
  }
  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (contentTimer.current) clearTimeout(contentTimer.current);
  }, []);
  const [user, setUser] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Session + admin state for the profile chip (same as AccountMenu).
  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      setUser(u ? (u.user_metadata?.display_name ?? u.user_metadata?.full_name ?? u.email ?? "account") : null);
      if (u) {
        checkIsAdmin().then(setAdmin).catch(() => setAdmin(false));
      } else {
        setAdmin(false);
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u ? (u.user_metadata?.display_name ?? u.user_metadata?.full_name ?? u.email ?? "account") : null);
      if (u) checkIsAdmin().then(setAdmin).catch(() => setAdmin(false));
      else setAdmin(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Close the profile menu on outside click / Escape.
  useEffect(() => {
    if (!menuOpen) return;
    function onClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function signOut() {
    setMenuOpen(false);
    const supabase = createAuthClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const links: { section: string; items: { href: string; label: string; icon: Parameters<typeof Icon>[0]["name"]; exact?: boolean }[] }[] = [
    {
      section: "YOUR KITCHEN",
      items: [
        { href: `/h/${house.code}`, label: "Home", icon: "HOME", exact: true },
        { href: `/h/${house.code}/kitchen`, label: "My kitchen", icon: "FRIDGE" },
        { href: `/h/${house.code}/recipes`, label: "Discover recipes", icon: "COOK" },
        { href: `/h/${house.code}/shopping`, label: "Shopping list", icon: "BASKET" },
      ],
    },
    {
      section: "YOUR COLLECTION",
      items: [
        { href: `/h/${house.code}/favourites`, label: "Favourite recipes", icon: "HEART" },
        { href: `/h/${house.code}/routine`, label: "Kitchen routine", icon: "CHECKLIST" },
      ],
    },
    {
      section: "YOUR HOUSE",
      items: [
        { href: `/h/${house.code}/members`, label: "Members", icon: "USERS" },
        ...(house.isOwner
          ? [{ href: `/h/${house.code}/settings`, label: "House settings", icon: "SETTINGS" }]
          : []),
      ],
    },
  ];

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const nav = (
    <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto" aria-label={`House navigation for ${house.name}`}>
      {links.map((group) => (
        <div key={group.section}>
          {full ? (
            <p className="whitespace-nowrap px-3 pb-1.5 pt-3 text-[9px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
              {group.section}
            </p>
          ) : (
            // Rail: a thin divider in place of the section title (same height).
            <div aria-hidden="true" className="flex h-[30px] items-center justify-center">
              <span className="h-px w-6 bg-zinc-200" />
            </div>
          )}
          <div className="grid gap-0.5">
            {group.items.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={collapseAfterClick}
                aria-current={isActive(link.href, link.exact) ? "page" : undefined}
                title={link.label}
                className={`group relative flex h-9 items-center gap-3 overflow-hidden rounded-xl px-3 text-sm font-bold transition ${
                  full ? "" : "justify-center px-0"
                } ${
                  isActive(link.href, link.exact)
                    ? "bg-peach-soft font-extrabold text-terracotta"
                    : "text-cocoa-soft hover:bg-cream hover:text-cocoa"
                }`}
              >
                {/* active marker: small terracotta bar on the left edge */}
                {isActive(link.href, link.exact) && (
                  <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-full bg-terracotta" />
                )}
                <span className="grid w-[18px] shrink-0 place-items-center">
                  <Icon name={link.icon} size={18} />
                </span>
                {/* Collapsed rail: the label leaves the layout (sr-only) so only the
                    icon is centred in the 72px column; the title gives a tooltip. */}
                <span className={full ? "whitespace-nowrap" : "sr-only"}>{link.label}</span>
                <NavPendingMarker />
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );

  const profileChip = (
    <div className="relative mt-3" ref={menuRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((value) => !value)}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        title={full ? undefined : (user ?? "Guest")}
        className={`flex w-full items-center gap-2.5 rounded-xl py-2 text-left transition hover:bg-zinc-50 ${
          full ? "px-2" : "justify-center px-0"
        }`}
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sage-pale text-sky-700">
          <Icon name="USER" size={16} />
        </span>
        <span className={full ? "min-w-0 flex-1" : "sr-only"}>
          <strong className="block truncate text-xs">{user ?? "Guest"}</strong>
          <small className="mt-0.5 block truncate text-[10px] text-zinc-500">
            {user ? (house.isOwner ? "Owner" : "Member") : "Not signed in"}
          </small>
        </span>
        {full && (
          <span className="text-zinc-400">
            <Icon name="SETTINGS" size={15} />
          </span>
        )}
      </button>
      {menuOpen && (
        <div
          role="menu"
          aria-label="Account menu"
          className="absolute bottom-full left-0 right-0 z-10 mb-2 rounded-2xl border border-line-warm bg-paper p-2 shadow-[0_25px_100px_rgba(69,45,30,0.24)] dark:border-zinc-200 dark:bg-zinc-100"
        >
          <Link
            href="/"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
          >
            <Icon name="HOME" size={16} /> All my houses
          </Link>
          <Link
            href="/account"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
          >
            <Icon name="SETTINGS" size={16} /> Account settings
          </Link>
          {admin && (
            <Link
              href="/admin"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
            >
              <Icon name="CHECKLIST" size={16} /> Admin
            </Link>
          )}
          <ThemeToggle variant="row" />
          {user && (
            <button
              type="button"
              role="menuitem"
              onClick={signOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
            >
              <Icon name="LOGOUT" size={16} /> Sign out
            </button>
          )}
        </div>
      )}
    </div>
  );

  const shell = (
    <div className="flex h-full flex-col">
      {/* Brand block: logo keeps its square shape and is centred in the rail;
          wordmark + tagline fade in when the sidebar expands. */}
      <Link href="/" className="flex items-center gap-3 pb-4 pt-1" title="iKitcheny">
        <Image
          src="/showcase/miso-app-icon.jpg"
          alt=""
          width={40}
          height={40}
          className={`h-10 w-10 max-w-none shrink-0 rounded-[13px] border border-[#f0d9be] object-contain ${full ? "" : "mx-auto"}`}
        />
        <span
          className={`min-w-0 flex-1 whitespace-nowrap transition-opacity duration-150 ${
            full ? "opacity-100" : "pointer-events-none absolute opacity-0"
          }`}
        >
          <strong className="block truncate font-heading text-xl font-extrabold tracking-tight text-cocoa">
            iKitcheny
          </strong>
          <small className="mt-1 block whitespace-nowrap text-[8px] font-extrabold uppercase tracking-[0.14em] text-zinc-400">
            Your happy little kitchen
          </small>
        </span>
      </Link>
      {/* Compact link back to the house list: a round icon button in the rail,
          a labelled chip when full. */}
      <Link
        href="/"
        title="All my houses"
        aria-label="All my houses"
        className={`mb-3 inline-flex items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 hover:text-terracotta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-caramel dark:text-zinc-800 ${
          full ? "h-8 self-start px-3" : "h-9 w-9 self-center"
        }`}
      >
        <span aria-hidden="true">←</span>
        {full && <span className="whitespace-nowrap">All my houses</span>}
      </Link>
      {nav}
      {/* Miso's little note: small round avatar in the rail, full card with a
          two-line note when full — never stretched. */}
      {full ? (
        // Fades out as soon as closing starts, so the shrinking edge never
        // slices through the card.
        <div
          className={`mt-3 flex min-w-[216px] items-center gap-2.5 overflow-hidden rounded-[15px] border border-zinc-200 bg-zinc-50 p-2.5 transition-opacity duration-100 ${
            expanded ? "opacity-100" : "opacity-0"
          }`}
          title="Miso's little note"
        >
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt="Miso the kitchen cat"
            width={40}
            height={40}
            sizes="40px"
            className="h-10 w-10 max-w-none shrink-0 rounded-full object-cover"
          />
          <div className="min-w-0">
            <strong className="block whitespace-nowrap font-heading text-[13px] font-bold text-cocoa">Miso&apos;s little note</strong>
            <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-500">
              Check what expires soon — let&apos;s cook it in time!
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex justify-center" title="Miso's little note">
          {/* Fixed 36px circle; max-w-none stops the 42px rail column from
              squeezing it into an oval. */}
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt="Miso the kitchen cat"
            width={36}
            height={36}
            sizes="36px"
            className="h-9 w-9 max-w-none shrink-0 rounded-full object-cover ring-1 ring-[#f0d9be]"
          />
        </div>
      )}
      {profileChip}
      {full && (
        <p className="whitespace-nowrap pt-2.5 text-center text-[8px] tracking-[0.1em] text-zinc-400">
          A LITTLE KITCHEN MAGIC, EVERY DAY · <span className="font-extrabold tracking-[0.12em]">EST. 2026</span>
        </p>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop: fixed left column, content flows beside it via the layout's padding. */}
      <aside
        style={{ viewTransitionName: "house-sidebar" }}
        onMouseEnter={expand}
        onMouseLeave={scheduleCollapse}
        onFocus={expand}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) scheduleCollapse();
        }}
        aria-label={`House navigation for ${house.name}`}
        className={`fixed inset-y-0 left-0 hidden flex-col overflow-hidden border-r border-zinc-200 bg-paper pb-4 pt-6 transition-[width] duration-200 lg:flex dark:border-zinc-200 dark:bg-zinc-100 motion-reduce:transition-none ${
          expanded
            ? "z-50 w-[250px] px-[17px] shadow-[12px_0_38px_rgba(69,45,30,0.14)]"
            : "z-40 w-[72px] px-[15px] focus-within:z-50 focus-within:shadow-[12px_0_38px_rgba(69,45,30,0.14)]"
        }`}
      >
        {shell}
      </aside>

    </>
  );
}
