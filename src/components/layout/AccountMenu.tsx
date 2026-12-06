"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { maskEmail } from "@/lib/maskEmail";
import { checkIsAdmin } from "@/features/admin/actions";
import { useT } from "@/i18n/client";
import { openFeedback } from "@/features/feedback/components/FeedbackDialog";
import { STORAGE_KEY } from "@/features/household/components/YourHouses";

type SessionUser = Awaited<ReturnType<ReturnType<typeof createAuthClient>["auth"]["getUser"]>>["data"]["user"];

function userFrom(user: NonNullable<SessionUser>): { label: string; email: string } {
  return {
    label:
      user.user_metadata?.display_name ??
      user.user_metadata?.full_name ??
      user.user_metadata?.username ??
      user.email ??
      "account",
    email: user.email ?? "",
  };
}

/** Account control in the header: a "Sign in" button for guests, and for
 * signed-in users a name button that opens a dropdown (name + masked email,
 * Settings, Sign out). Closes on outside click and Escape. */
export default function AccountMenu() {
  const t = useT();
  const router = useRouter();
  const [user, setUser] = useState<{ label: string; email: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [admin, setAdmin] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createAuthClient();
    // Initial session check, then stay in sync: signing in on /login (or out
    // anywhere) updates the header immediately instead of on the next page
    // load.
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user ? userFrom(data.user) : null);
      setReady(true);
      if (data.user) {
        // Ask the server whether this user is an admin; the allowlist never
        // crosses to the browser.
        checkIsAdmin().then(setAdmin).catch(() => setAdmin(false));
      } else {
        setAdmin(false);
      }
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ? userFrom(session.user) : null);
      setReady(true);
      if (session?.user) {
        checkIsAdmin().then(setAdmin).catch(() => setAdmin(false));
      } else {
        setAdmin(false);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // Outside click + Escape close the dropdown.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function signOut() {
    setOpen(false);
    const supabase = createAuthClient();
    await supabase.auth.signOut();
    // Clear this device's recent-houses list so the next person on the same
    // browser doesn't see the previous account's houses.
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage blocked; nothing to clear */
    }
    // Send them to the login page; refresh drops any cached signed-in pages.
    router.replace("/login");
    router.refresh();
  }

  // Not rendered until the session check finishes so guests don't see a
  // "Sign in" button flash before it's replaced by their name.
  if (!ready) return <span className="w-20" aria-hidden="true" />;

  if (!user) {
    return (
      <Link
        href="/login"
        className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-green-800 active:scale-95"
      >
        {t("common.signIn")}
      </Link>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="max-w-40 truncate rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 active:scale-95 dark:bg-zinc-100 dark:text-zinc-200"
        title={user.label}
      >
        {user.label}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-56 overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-zinc-200 dark:bg-zinc-100 dark:ring-zinc-300"
        >
          <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-300">
            <p className="truncate text-sm font-semibold text-zinc-800 dark:text-zinc-800">{user.label}</p>
            <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-500">{maskEmail(user.email)}</p>
          </div>
          {admin && (
            <Link
              href="/admin"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-700 dark:hover:bg-zinc-200"
            >
              {t("nav.admin")}
            </Link>
          )}
          <Link
            href="/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="block px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-700 dark:hover:bg-zinc-200"
          >
            {t("nav.settings")}
          </Link>
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              openFeedback();
            }}
            className="block w-full px-4 py-2.5 text-left text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-700 dark:hover:bg-zinc-200"
          >
            {t("feedback.menu")}
          </button>
          <button
            role="menuitem"
            onClick={signOut}
            className="block w-full px-4 py-2.5 text-left text-sm font-medium text-red-700 hover:bg-zinc-100 dark:text-red-700 dark:hover:bg-zinc-200"
          >
            {t("common.signOut")}
          </button>
        </div>
      )}
    </div>
  );
}
