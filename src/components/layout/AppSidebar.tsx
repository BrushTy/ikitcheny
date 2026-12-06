"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { NavPendingMarker } from "@/components/ui/TopProgress";
import { useT } from "@/i18n/client";
import ProfileChip from "./ProfileChip";

/** isMember: owner or member of this house (false for guests and signed-in
 * people who haven't joined yet). */
export type SidebarHouse = { code: string; name: string; isOwner: boolean; isMember: boolean };

/** Showcase-style house sidebar (desktop column / phone drawer). Brand block,
 * "YOUR KITCHEN" links with count badges, "YOUR COLLECTION", "YOUR HOUSE",
 * a "Miso's little note" card, and a profile chip opening a menu (All my
 * houses, Settings, Admin for admins, theme toggle, Sign out). */
export default function AppSidebar({ house }: { house: SidebarHouse }) {
  const pathname = usePathname();
  const t = useT();
  const menuOpenRef = useRef(false);
  // Desktop rail: collapsed to icons until hover/focus-within expands it as
  // an overlay (content never reflows). 150ms close delay avoids flicker.
  // `expanded` drives the width (animated 200ms); `full` drives the content
  // (labels, wordmark, Miso's note). Opening shows the full content at once
  // (the growing width reveals it); closing keeps it until the width has
  // shrunk, so there is never a wide panel with only icons in it.
  const [expanded, setExpanded] = useState(false);
  const [full, setFull] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Whether the cursor is over the sidebar: losing focus (e.g. after clicking
  // a page) must not close it while the cursor is still there.
  const hovering = useRef(false);
  const contentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function expand() {
    cancelCollapse();
    setExpanded(true);
    setFull(true);
  }
  function scheduleCollapse() {
    cancelCollapse();
    closeTimer.current = setTimeout(() => {
      // Never close under an open profile menu (it would be squeezed into
      // the 72px rail); the menu-close effect below collapses afterwards.
      if (menuOpenRef.current) return;
      setExpanded(false);
      contentTimer.current = setTimeout(() => setFull(false), 210);
    }, 150);
  }
  /** A page was picked: the sidebar stays open while the cursor is still on
   * it (mouse-out closes it as usual). Focus is dropped so the focused link
   * doesn't hold it open after the cursor leaves. */
  function collapseAfterClick(event: React.MouseEvent<HTMLElement>) {
    event.currentTarget.blur();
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
  /** The profile chip reports menu open/close so the sidebar can stay
   * open while the menu is up (see the effect in ProfileChip's parent). */
  const handleMenuOpen = (open: boolean) => {
    menuOpenRef.current = open;
    if (!open && !hovering.current) scheduleCollapse();
  };

  const links: { section: string; items: { href: string; label: string; icon: Parameters<typeof Icon>[0]["name"]; exact?: boolean }[] }[] = [
    {
      section: t("nav.section.kitchen"),
      items: [
        { href: `/h/${house.code}`, label: t("nav.home"), icon: "HOME", exact: true },
        { href: `/h/${house.code}/kitchen`, label: t("nav.kitchen"), icon: "FRIDGE" },
        { href: `/h/${house.code}/recipes`, label: t("nav.recipes"), icon: "COOK" },
        { href: `/h/${house.code}/shopping`, label: t("nav.shopping"), icon: "BASKET" },
        { href: `/h/${house.code}/spending`, label: t("nav.spending"), icon: "WALLET" },
      ],
    },
    {
      section: t("nav.section.collection"),
      items: [
        { href: `/h/${house.code}/favourites`, label: t("nav.favourites"), icon: "HEART" },
        { href: `/h/${house.code}/routine`, label: t("nav.routine"), icon: "CHECKLIST" },
        { href: `/h/${house.code}/history`, label: t("nav.history"), icon: "CLOCK" },
      ],
    },
    {
      section: t("nav.section.house"),
      items: [
        { href: `/h/${house.code}/members`, label: t("nav.members"), icon: "USERS" },
        ...(house.isOwner
          ? [{ href: `/h/${house.code}/settings`, label: t("nav.houseSettings"), icon: "SETTINGS" }]
          : []),
      ],
    },
  ];

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  // Text fades with `expanded` (starts the moment closing starts, so the
  // shrinking edge never slices it); layout switches with `full` at the end.
  const fade = `transition-opacity duration-100 ${expanded ? "opacity-100" : "opacity-0"}`;

  const nav = (
    <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto" aria-label={t("nav.houseNav", { name: house.name })}>
      {links.map((group) => (
        <div key={group.section}>
          {/* Section title and the rail's thin divider share one 30px box and
              cross-fade, so nothing mounts, pops or shifts. */}
          <div className="relative h-[30px]">
            <p
              className={`absolute inset-x-0 bottom-0 whitespace-nowrap px-3 pb-1.5 text-[0.5625rem] font-extrabold uppercase leading-none tracking-[0.12em] text-zinc-400 ${fade}`}
              aria-hidden={!full}
            >
              {group.section}
            </p>
            <span
              aria-hidden="true"
              className={`absolute left-[9px] top-1/2 h-px w-6 bg-zinc-200 transition-opacity duration-150 ${
                expanded ? "opacity-0" : "opacity-100"
              }`}
            />
          </div>
          <div className="grid gap-0.5">
            {group.items.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={collapseAfterClick}
                aria-current={isActive(link.href, link.exact) ? "page" : undefined}
                data-tour={link.href.endsWith("/members") ? "invite" : undefined}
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
                <span className={`${full ? "whitespace-nowrap" : "sr-only"} ${fade}`}>{link.label}</span>
                <NavPendingMarker />
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );

  const shell = (
    <div className="flex h-full flex-col">
      {/* Brand block: fixed height and the logo in the same spot whether the
          sidebar is open or closed, so nothing jumps when it switches. */}
      <Link href="/" className="flex h-[64px] shrink-0 items-center gap-3 pb-4 pt-1" title="iKitcheny">
        <Image
          src="/showcase/miso-app-icon.jpg"
          alt=""
          width={40}
          height={40}
          className="ml-px h-10 w-10 max-w-none shrink-0 rounded-[13px] border border-[#f0d9be] object-contain"
        />
        <span
          className={`min-w-0 flex-1 whitespace-nowrap ${full ? "" : "pointer-events-none absolute"} ${fade}`}
        >
          <strong className="block truncate font-heading text-xl font-extrabold tracking-tight text-cocoa">
            iKitcheny
          </strong>
          <small className="mt-1 block whitespace-nowrap text-[0.5rem] font-extrabold uppercase tracking-[0.14em] text-zinc-400">
            {t("nav.tagline")}
          </small>
        </span>
      </Link>
      {/* Back to the house list: one button whose width glides between the
          labelled pill (open) and a circle (rail); the arrow never moves. */}
      <Link
        href="/"
        title={t("nav.allHouses")}
        aria-label={t("nav.allHouses")}
        className={`mb-3 ml-[3px] inline-flex h-9 shrink-0 items-center gap-1.5 self-start overflow-hidden rounded-full border border-zinc-300 bg-white pl-[11px] text-xs font-semibold text-zinc-800 transition-[width,background-color,color] duration-200 hover:bg-zinc-100 hover:text-terracotta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-caramel motion-reduce:transition-none dark:text-zinc-800 ${
          expanded ? "w-[124px]" : "w-9"
        }`}
      >
        <span aria-hidden="true">←</span>
        <span aria-hidden="true" className={`whitespace-nowrap ${fade}`}>{t("nav.allHouses")}</span>
      </Link>
      {nav}
      {/* Miso's little note: only in the open sidebar. It fades out as soon as
          closing starts and fades in when opening; the rail keeps its 62px
          space empty so the profile below never moves. */}
      {full ? (
        <div
          className={`mt-3 flex h-[62px] min-w-[220px] shrink-0 animate-[vt-content-in_150ms_ease-out] items-center gap-2.5 overflow-hidden rounded-[15px] border border-zinc-200 bg-zinc-50 p-2.5 motion-reduce:animate-none ${fade}`}
          title={t("nav.misoNote")}
        >
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt={t("kitchen.misoAlt")}
            width={40}
            height={40}
            sizes="40px"
            className="h-10 w-10 max-w-none shrink-0 rounded-full object-cover"
          />
          <div className="min-w-0">
            <strong className="block whitespace-nowrap font-heading text-[0.8125rem] font-bold text-cocoa">{t("nav.misoNote")}</strong>
            <p className="mt-0.5 line-clamp-2 text-[0.625rem] leading-snug text-zinc-500">
              {t("nav.misoNoteText")}
            </p>
          </div>
        </div>
      ) : (
        <div aria-hidden="true" className="mt-3 h-[62px] shrink-0" />
      )}
      <ProfileChip house={house} full={expanded} onMenuOpenChange={handleMenuOpen} />
      {/* Always takes its space (invisible in the rail) so the profile above
          stays put when the sidebar opens or closes. */}
      <p
        aria-hidden={!full}
        className={`h-[22px] shrink-0 overflow-hidden whitespace-nowrap pt-2.5 text-center text-[0.5rem] leading-3 tracking-[0.06em] text-zinc-400 ${fade}`}
      >
        {t("nav.footerLine")}<span className="font-extrabold tracking-[0.08em]">{t("nav.est")}</span>
      </p>
    </div>
  );

  return (
    <>
      {/* Desktop: fixed left column, content flows beside it via the layout's padding. */}
      <aside
        style={{ viewTransitionName: "house-sidebar" }}
        onMouseEnter={() => {
          hovering.current = true;
          expand();
        }}
        onMouseLeave={() => {
          hovering.current = false;
          scheduleCollapse();
        }}
        onFocus={expand}
        onBlur={(event) => {
          if (!hovering.current && !event.currentTarget.contains(event.relatedTarget as Node)) scheduleCollapse();
        }}
        aria-label={t("nav.houseNav", { name: house.name })}
        className={`fixed inset-y-0 left-0 hidden flex-col overflow-hidden border-r border-zinc-200 bg-paper pb-4 pt-6 transition-[width] duration-200 lg:flex dark:border-zinc-200 dark:bg-zinc-100 motion-reduce:transition-none ${
          expanded
            ? "z-50 w-[250px] px-[15px] shadow-[12px_0_38px_rgba(69,45,30,0.14)]"
            : "z-40 w-[72px] px-[15px] focus-within:z-50 focus-within:shadow-[12px_0_38px_rgba(69,45,30,0.14)]"
        }`}
      >
        {shell}
      </aside>

    </>
  );
}
