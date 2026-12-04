"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";
import { SkeletonLine } from "@/components/Skeleton";

export type HouseSwitcherHouse = { code: string; name: string; isCurrent: boolean };

/** Showcase-style house top bar: breadcrumb ("My kitchen / <Page>") on the
 * left; search icon (→ My kitchen, search focused) and a house-switcher chip
 * (current house; dropdown lists the user's houses + "All my houses") on the
 * right. Hidden on phones (the bottom nav's house chip covers switching). */
export function HouseTopbar({
  current,
  housesPromise,
}: {
  current: { code: string; name: string };
  /** Promise of the user's houses; streamed inside its own Suspense so the
   * switcher list never blocks the page. */
  housesPromise: Promise<HouseSwitcherHouse[]>;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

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
  const PAGE_NAMES: Record<string, string> = {
    "": "Home",
    kitchen: "My kitchen",
    recipes: "Discover recipes",
    shopping: "Shopping list",
    favourites: "Favourite recipes",
    routine: "Kitchen routine",
    members: "Members",
    settings: "House settings",
  };
  const segment = pathname.split("/").slice(3).join("/") || "";
  const page = PAGE_NAMES[segment] ?? "My kitchen";

  return (
    <header style={{ viewTransitionName: "house-topbar" }} className="sticky top-0 z-40 border-b border-zinc-200 bg-cream/95 backdrop-blur dark:border-zinc-200">
      <div className="mx-auto flex h-[60px] max-w-[1600px] items-center justify-between gap-3 px-5 lg:h-[76px] lg:px-10">
        {/* Breadcrumb */}
        <p className="flex items-center gap-2.5 text-xs text-zinc-500 max-[780px]:hidden">
          {page === "My kitchen" ? (
            <strong className="font-extrabold text-cocoa">My kitchen</strong>
          ) : (
            <>
              <span className="font-medium">My kitchen</span>
              <span aria-hidden="true" className="font-medium text-zinc-300">
                /
              </span>
              <strong className="font-extrabold text-cocoa">{page}</strong>
            </>
          )}
        </p>
        {/* Mobile brand */}
        <Link href={`/h/${current.code}`} className="flex items-center gap-2 font-heading text-xl font-extrabold text-cocoa max-[780px]:flex lg:hidden">
          <Icon name="CHEF" size={20} />
          iKitcheny
        </Link>

        <div className="flex items-center gap-3">
          {/* Search icon → My kitchen with the search box focused */}
          <Link
            href={`/h/${current.code}/kitchen?focus=search`}
            title="Search"
            aria-label="Search my kitchen"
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
                <small className="block text-[0.5625rem] leading-tight text-zinc-500">Shared kitchen</small>
              </span>
              <span className="text-zinc-400">
                <Icon name="CHEVRON" size={14} />
              </span>
            </button>
            {open && (
              <div
                role="menu"
                aria-label="Switch house"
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
                  <Icon name="HOME" size={16} /> All my houses
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}


/** The streamed house list inside the switcher dropdown. */
async function SwitcherList({
  housesPromise,
  onPick,
}: {
  housesPromise: Promise<HouseSwitcherHouse[]>;
  onPick: () => void;
}) {
  const houses = await housesPromise;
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
