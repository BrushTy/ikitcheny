"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { Icon } from "@/components/ui/icons";
import { useEscapeClose } from "@/hooks/useEscapeClose";
import { NavPendingMarker } from "@/components/ui/TopProgress";
import ThemeToggle from "@/components/ui/ThemeToggle";
import LanguageToggle from "@/components/ui/LanguageToggle";
import { useT } from "@/i18n/client";
import { openFeedback } from "@/features/feedback/components/FeedbackDialog";

/** Showcase-style phone bottom nav (<760px): Home, Kitchen, Recipes,
 * Shopping, More. "More" opens a bottom sheet in two clear parts:
 *  - This house (named): Favourites, Routine, Members, House settings (owners)
 *  - Your account: Your houses, Account settings, Theme, Sign out — or, for
 *    guests, Sign in + Theme (no "Sign out" when nobody is signed in).
 * Respects safe-area insets. */
export function HouseBottomNav({
  code,
  isOwner,
  houseName,
  signedIn,
}: {
  code: string;
  isOwner: boolean;
  houseName: string;
  signedIn: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  const setSheetOverlayRef = useEscapeClose(sheetOpen, () => setSheetOpen(false));

  async function signOut() {
    setSheetOpen(false);
    const supabase = createAuthClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  const tabs = [
    { href: `/h/${code}`, label: t("nav.home"), icon: "HOME" as const, exact: true },
    { href: `/h/${code}/kitchen`, label: t("nav.kitchenShort"), icon: "FRIDGE" as const },
    { href: `/h/${code}/recipes`, label: t("nav.recipesShort"), icon: "COOK" as const },
    { href: `/h/${code}/shopping`, label: t("nav.shoppingShort"), icon: "BASKET" as const },
  ];

  const moreItems = [
    { href: `/h/${code}/spending`, label: t("nav.spending"), icon: "WALLET" as const },
    { href: `/h/${code}/favourites`, label: t("nav.favourites"), icon: "HEART" as const },
    { href: `/h/${code}/routine`, label: t("nav.routine"), icon: "CHECKLIST" as const },
    { href: `/h/${code}/history`, label: t("nav.history"), icon: "CLOCK" as const },
    { href: `/h/${code}/members`, label: t("nav.members"), icon: "USERS" as const },
    ...(isOwner ? [{ href: `/h/${code}/settings`, label: t("nav.houseSettings"), icon: "SETTINGS" as const }] : []),
  ];

  return (
    <>
      {sheetOpen && (
        <div
          ref={setSheetOverlayRef}
          className="fixed inset-0 z-[55] bg-black/40 lg:hidden"
          onClick={() => setSheetOpen(false)}
          aria-hidden="true"
        />
      )}
      {sheetOpen && (
        <div
          role="dialog"
          aria-label={t("nav.moreOptions")}
          ref={sheetRef}
          className="fixed inset-x-0 bottom-0 z-[56] rounded-t-3xl border-t border-line-warm bg-paper px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4 shadow-[0_-10px_40px_rgba(69,45,30,0.18)] lg:hidden"
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-200" aria-hidden="true" />
          <p className="px-1 text-[0.5625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">{t("nav.thisHouse")}</p>
          <p className="truncate px-1 pb-1.5 font-heading text-lg font-bold text-cocoa">{houseName}</p>
          <div className="grid">
            {moreItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSheetOpen(false)}
                className={`flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold transition ${
                  isActive(item.href) ? "bg-peach-soft text-terracotta" : "text-cocoa-soft hover:bg-cream"
                }`}
              >
                <Icon name={item.icon} size={18} />
                {item.label}
              </Link>
            ))}
          </div>
          <p className="mt-2 border-t border-zinc-200 px-1 pb-1 pt-3 text-[0.5625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            {t("nav.yourAccount")}
          </p>
          <div className="grid">
            {signedIn ? (
              <>
                <Link
                  href="/"
                  onClick={() => setSheetOpen(false)}
                  className="flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-cocoa-soft hover:bg-cream"
                >
                  <Icon name="HOME" size={18} /> {t("nav.yourHouses")}
                </Link>
                <Link
                  href="/account"
                  onClick={() => setSheetOpen(false)}
                  className="flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-cocoa-soft hover:bg-cream"
                >
                  <Icon name="USER" size={18} /> {t("nav.accountSettings")}
                </Link>
              </>
            ) : (
              <Link
                href={`/login?next=${encodeURIComponent(pathname)}`}
                onClick={() => setSheetOpen(false)}
                className="flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-terracotta hover:bg-cream"
              >
                <Icon name="USER" size={18} /> {t("common.signIn")}
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setSheetOpen(false);
                openFeedback();
              }}
              className="flex h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-bold text-cocoa-soft hover:bg-cream"
            >
              <Icon name="MESSAGE" size={18} /> {t("feedback.menu")}
            </button>
            <ThemeToggle variant="row" />
            <LanguageToggle />
            {signedIn && (
              <button
                type="button"
                onClick={signOut}
                className="flex h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-bold text-cocoa-soft hover:bg-cream"
              >
                <Icon name="LOGOUT" size={18} /> {t("common.signOut")}
              </button>
            )}
          </div>
        </div>
      )}
      <nav
        style={{ viewTransitionName: "house-bottomnav" }}
        aria-label={t("nav.houseNavShort")}
        className="fixed inset-x-0 bottom-0 z-[45] flex justify-around border-t border-zinc-200 bg-paper px-1 pb-[calc(5px+env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
      >
        {tabs.map((tab) => {
          const active = isActive(tab.href, tab.exact);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              onClick={() => setSheetOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`grid min-w-[48px] justify-items-center gap-0.5 px-1.5 py-1 ${
                active ? "text-terracotta" : "text-zinc-500"
              }`}
            >
              <span
                className={`grid h-[23px] w-[26px] place-items-center rounded-[9px] ${
                  active ? "bg-peach-soft" : ""
                }`}
              >
                <Icon name={tab.icon} size={18} />
              </span>
              <small className="text-[0.5625rem] font-extrabold">{tab.label}</small>
              <span
                aria-hidden="true"
                className={`h-1 w-1 rounded-full bg-terracotta transition-opacity ${active ? "opacity-100" : "opacity-0"}`}
              />
              <NavPendingMarker />
            </Link>
          );
        })}
        {(() => {
          const moreActive = moreItems.some((item) => isActive(item.href));
          return (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              data-tour="invite"
              aria-haspopup="dialog"
              aria-expanded={sheetOpen}
              aria-current={moreActive ? "true" : undefined}
              className={`grid min-w-[48px] justify-items-center gap-0.5 px-1.5 py-1 ${
                moreActive ? "text-terracotta" : "text-zinc-500"
              }`}
            >
              <span
                className={`grid h-[23px] w-[26px] place-items-center rounded-[9px] ${
                  moreActive ? "bg-peach-soft" : ""
                }`}
              >
                <Icon name="USER" size={18} />
              </span>
              <small className="text-[0.5625rem] font-extrabold">{t("nav.more")}</small>
              <span
                aria-hidden="true"
                className={`h-1 w-1 rounded-full bg-terracotta transition-opacity ${moreActive ? "opacity-100" : "opacity-0"}`}
              />
            </button>
          );
        })()}
      </nav>
    </>
  );
}
