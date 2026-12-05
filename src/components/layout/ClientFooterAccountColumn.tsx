"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createAuthClient } from "@/database/auth-client";
import { useT } from "@/i18n/client";

const linkClasses =
  "text-sm text-zinc-600 transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 dark:text-zinc-600 dark:hover:text-zinc-700";

/** Client-aware footer Account column for client pages that can't render
 * the server column (account={false} footers). Shows nothing until the
 * session is known, so the wrong links never flash; then "Settings / Your
 * houses" for signed-in users or "Sign in" for guests. */
export function ClientFooterAccountColumn() {
  const [state, setState] = useState<"unknown" | "in" | "out">("unknown");
  const t = useT();

  useEffect(() => {
    let cancelled = false;
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!cancelled) setState(data.user ? "in" : "out");
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!cancelled) setState(session?.user ? "in" : "out");
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (state === "unknown") return null;
  if (state === "in") {
    return (
      <>
        <Link href="/account" className={linkClasses}>
          {t("nav.settings")}
        </Link>
        <Link href="/" className={linkClasses}>
          {t("nav.yourHouses")}
        </Link>
      </>
    );
  }
  return (
    <Link href="/login" className={linkClasses}>
      {t("common.signIn")}
    </Link>
  );
}
