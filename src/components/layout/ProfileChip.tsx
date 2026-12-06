"use client";

/* The profile chip at the bottom of the house sidebar: session name, role,
 * and the account menu (Settings, admin, theme, language, sign out). Split
 * out of AppSidebar.tsx. The sidebar stays open while the menu is open —
 * the parent keeps its hover/focus expansion regardless of cursor. */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { checkIsAdmin } from "@/features/admin/actions";
import { Icon } from "@/components/ui/icons";
import ThemeToggle from "@/components/ui/ThemeToggle";
import LanguageToggle from "@/components/ui/LanguageToggle";
import { useT } from "@/i18n/client";
import { openFeedback } from "@/features/feedback/components/FeedbackDialog";
import type { SidebarHouse } from "./AppSidebar";

export default function ProfileChip({
  house,
  full,
  onMenuOpenChange,
}: {
  house: SidebarHouse;
  full: boolean;
  /** Tells the sidebar when the account menu opens/closes so it can stay
   * open while the menu is up and collapse when it closes. */
  onMenuOpenChange?: (open: boolean) => void;
}) {
  const t = useT();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [user, setUser] = useState<string | null>(null);
  const [admin, setAdmin] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Session + admin state for the chip.
  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user;
      setUser(u ? (u.user_metadata?.display_name ?? u.user_metadata?.full_name ?? u.email ?? "account") : null);
      if (u) checkIsAdmin().then(setAdmin).catch(() => setAdmin(false));
      else setAdmin(false);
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
  // Text fades out when the sidebar is collapsed (full=false).
  const fade = full ? "" : "pointer-events-none absolute opacity-0";

  async function signOut() {
    onMenuOpenChange?.(false);
    setMenuOpen(false);
    const supabase = createAuthClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="relative mt-3" ref={menuRef}>
      <button
        type="button"
        onClick={() => {
          setMenuOpen((value) => {
            onMenuOpenChange?.(!value);
            return !value;
          });
        }}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        title={full ? undefined : (user ?? t("common.guest"))}
        className={`flex w-full items-center gap-2.5 rounded-xl py-2 text-left transition hover:bg-zinc-50 ${
          full ? "px-[5px]" : "justify-center px-0"
        }`}
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sage-pale text-sky-700">
          <Icon name="USER" size={16} />
        </span>
        <span className={`${full ? "min-w-0 flex-1" : "sr-only"} ${fade}`}>
          <strong className="block truncate text-xs">{user ?? t("common.guest")}</strong>
          <small className="mt-0.5 block truncate text-[0.625rem] text-zinc-500">
            {user ? (house.isOwner ? t("nav.owner") : house.isMember ? t("nav.member") : t("nav.notMemberYet")) : t("nav.notSignedIn")}
          </small>
        </span>
        {full && (
          <span className={`text-zinc-400 ${fade}`}>
            <Icon name="SETTINGS" size={15} />
          </span>
        )}
      </button>
      {menuOpen && (
        <div
          role="menu"
          aria-label={t("nav.accountMenu")}
          className="absolute bottom-full left-0 right-0 z-10 mb-2 rounded-2xl border border-line-warm bg-paper p-2 shadow-[0_25px_100px_rgba(69,45,30,0.24)] dark:border-zinc-200 dark:bg-zinc-100"
        >
          <Link
            href="/"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
          >
            <Icon name="HOME" size={16} /> {t("nav.allHouses")}
          </Link>
          <Link
            href="/account"
            role="menuitem"
            onClick={() => setMenuOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
          >
            <Icon name="SETTINGS" size={16} /> {t("nav.settings")}
          </Link>
          {admin && (
            <Link
              href="/admin"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
            >
              <Icon name="CHECKLIST" size={16} /> {t("nav.admin")}
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onMenuOpenChange?.(false);
              setMenuOpen(false);
              openFeedback();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
          >
            <Icon name="MESSAGE" size={16} /> {t("feedback.menu")}
          </button>
          <ThemeToggle variant="row" />
          <LanguageToggle />
          {user && (
            <button
              type="button"
              role="menuitem"
              onClick={signOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-bold text-cocoa-soft hover:bg-zinc-50"
            >
              <Icon name="LOGOUT" size={16} /> {t("common.signOut")}
            </button>
          )}
        </div>
      )}
    </div>
  );

}
