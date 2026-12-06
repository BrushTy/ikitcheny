"use client";

import { Suspense, use, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { SkeletonLine } from "@/components/ui/Skeleton";
import ExpiryBell, { type ExpiryAlerts } from "@/features/notifications/components/ExpiryBell";
import { useT } from "@/i18n/client";
import type { MessageKey } from "@/i18n/translate";

export type HouseSwitcherHouse = { code: string; name: string; isCurrent: boolean };

/** Showcase-style house top bar: breadcrumb ("My kitchen / <Page>") on the
 * left; search icon (→ My kitchen, search focused) and a house-switcher chip
 * (current house; dropdown lists the user's houses + "All my houses") on the
 * right. Hidden on phones (the bottom nav's house chip covers switching). */
export function HouseTopbar({
  current,
  housesPromise,
  alertsPromise,
}: {
  current: { code: string; name: string };
  /** Expired / expiring-soon items for the bell; streamed like the houses. */
  alertsPromise: Promise<ExpiryAlerts>;
  /** Promise of the user's houses; streamed inside its own Suspense so the
   * switcher list never blocks the page. */
  housesPromise: Promise<HouseSwitcherHouse[]>;
}) {
  const [open, setOpen] = useState(false);
  // Phone: tapping the house name opens a "Switch house" bottom sheet.
  const [phoneOpen, setPhoneOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const t = useT();

  useEffect(() => {
    if (!phoneOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setPhoneOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [phoneOpen]);

  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Current page from the URL: the segment after the house code, mapped to
  // the showcase's friendly names.
  const PAGE_NAMES: Record<string, MessageKey> = {
    "": "nav.home",
    kitchen: "nav.kitchen",
    recipes: "nav.recipes",
    shopping: "nav.shopping",
    spending: "nav.spending",
    favourites: "nav.favourites",
    routine: "nav.routine",
    history: "nav.history",
    members: "nav.members",
    settings: "nav.houseSettings",
  };
  const segment = pathname.split("/").slice(3).join("/") || "";
  const pageKey = PAGE_NAMES[segment] ?? "nav.kitchen";
  const page = t(pageKey);

  return (
    <header style={{ viewTransitionName: "house-topbar" }} className="sticky top-0 z-40 border-b border-zinc-200 bg-cream/95 backdrop-blur dark:border-zinc-200">
      <div className="mx-auto flex h-[60px] max-w-[1600px] items-center justify-between gap-3 px-5 lg:h-[76px] lg:px-10">
        {/* Breadcrumb */}
        <p className="flex items-center gap-2.5 text-xs text-zinc-500 max-[780px]:hidden">
          {pageKey === "nav.kitchen" ? (
            <strong className="font-extrabold text-cocoa">{t("nav.kitchen")}</strong>
          ) : (
            <>
              <span className="font-medium">{t("nav.kitchen")}</span>
              <span aria-hidden="true" className="font-medium text-zinc-300">
                /
              </span>
              <strong className="font-extrabold text-cocoa">{page}</strong>
            </>
          )}
        </p>
        {/* Mobile brand: the house name, so it's always clear which house
            you're in. Tapping it opens the house switcher (the desktop
            switcher chip is hidden on phones). */}
        <button
          type="button"
          onClick={() => setPhoneOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={phoneOpen}
          aria-label={t("nav.switchHouseAria", { name: current.name })}
          className="flex min-w-0 items-center gap-2 text-left text-cocoa max-[780px]:flex lg:hidden"
        >
          <Icon name="CHEF" size={20} className="shrink-0" />
          <span className="min-w-0">
            <span className="flex min-w-0 items-center gap-1">
              <span className="truncate font-heading text-lg font-extrabold leading-tight">{current.name}</span>
              <span className="shrink-0 rotate-90 text-zinc-400">
                <Icon name="CHEVRON" size={13} />
              </span>
            </span>
            <span className="block text-[0.5625rem] font-extrabold uppercase tracking-[0.14em] text-zinc-400">
              {t("nav.tapToSwitch")}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-3">
          {/* Expiry alerts bell (streams in; nothing shows until it's ready) */}
          <Suspense fallback={<span className="h-[34px] w-[34px]" aria-hidden="true" />}>
            <ExpiryBell code={current.code} alertsPromise={alertsPromise} />
          </Suspense>
          {/* Search icon → My kitchen with the search box focused */}
          <Link
            href={`/h/${current.code}/kitchen?focus=search`}
            title={t("nav.search")}
            aria-label={t("nav.searchKitchen")}
            className="grid h-[34px] w-[34px] place-items-center rounded-full text-cocoa-soft transition hover:bg-zinc-50"
          >
            <Icon name="SEARCH" size={18} />
          </Link>
          {/* House switcher */}
          <div className="relative max-[780px]:hidden" ref={rootRef}>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-haspopup="menu"
              className="flex items-center gap-2.5 rounded-xl border border-line-warm bg-paper px-2.5 py-1.5 text-left text-cocoa"
            >
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-sage-pale text-sky-700">
                <Icon name="USERS" size={15} />
              </span>
              <span>
                <strong className="block text-[0.6875rem] leading-tight">{current.name}</strong>
                <small className="block text-[0.5625rem] leading-tight text-zinc-500">{t("nav.sharedKitchen")}</small>
              </span>
              <span className="text-zinc-400">
                <Icon name="CHEVRON" size={14} />
              </span>
            </button>
            {open && (
              <div
                role="menu"
                aria-label={t("nav.switchHouse")}
                className="absolute right-0 top-full z-10 mt-2 w-60 rounded-2xl border border-line-warm bg-paper p-2 shadow-[0_25px_100px_rgba(69,45,30,0.24)]"
              >
                {/* The house list streams in its own boundary; the switcher
                    button never waits for it. */}
                <Suspense fallback={<SwitcherSkeleton />}>
                  <SwitcherList housesPromise={housesPromise} onPick={() => setOpen(false)} />
                </Suspense>
                <Link
                  href="/"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-cream"
                >
                  <Icon name="HOME" size={16} /> {t("nav.allHouses")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Rendered into <body>: the header's backdrop blur would otherwise
          trap this fixed sheet inside the 60px bar. */}
      {phoneOpen &&
        createPortal(
        <>
          <div className="fixed inset-0 z-[60] bg-black/40 lg:hidden" onClick={() => setPhoneOpen(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-label={t("nav.switchHouse")}
            className="fixed inset-x-0 bottom-0 z-[61] rounded-t-3xl border-t border-line-warm bg-paper px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_40px_rgba(69,45,30,0.18)] lg:hidden"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-200" aria-hidden="true" />
            <p className="px-1 pb-2 font-heading text-lg font-bold text-cocoa">{t("nav.switchHouse")}</p>
            <div className="grid">
              <Suspense fallback={<SwitcherSkeleton />}>
                <SwitcherList housesPromise={housesPromise} onPick={() => setPhoneOpen(false)} />
              </Suspense>
            </div>
            <Link
              href="/"
              onClick={() => setPhoneOpen(false)}
              className="mt-2 flex h-11 items-center gap-3 rounded-xl border-t border-zinc-200 px-3 pt-1 text-sm font-bold text-cocoa-soft hover:bg-cream"
            >
              <Icon name="PLUS" size={18} /> {t("nav.createOrJoin")}
            </Link>
          </div>
        </>,
          document.body,
        )}
    </header>
  );
}


/** The streamed house list inside the switcher dropdown. Reads the promise
 * with use() (client components can't be async). */
function SwitcherList({
  housesPromise,
  onPick,
}: {
  housesPromise: Promise<HouseSwitcherHouse[]>;
  onPick: () => void;
}) {
  const houses = use(housesPromise);
  return (
    <>
      {houses.map((house) => (
        <Link
          key={house.code}
          href={`/h/${house.code}`}
          role="menuitem"
          onClick={onPick}
          aria-current={house.isCurrent ? "true" : undefined}
          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-bold transition ${
            house.isCurrent ? "bg-peach-soft text-terracotta" : "text-cocoa-soft hover:bg-cream"
          }`}
        >
          <Icon name="USERS" size={16} />
          <span className="min-w-0 flex-1 truncate">{house.name}</span>
          {house.isCurrent && <Icon name="CHECK" size={14} />}
        </Link>
      ))}
    </>
  );
}

function SwitcherSkeleton() {
  return (
    <div className="grid gap-2 p-3" aria-hidden="true">
      <SkeletonLine className="h-4 w-40" />
      <SkeletonLine className="h-4 w-32" />
    </div>
  );
}
