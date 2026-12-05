"use client";

/** Watches the Supabase session for the login page: detects an existing
 * session (back button after login), keeps the card in sync when the user
 * signs out elsewhere, and surfaces URL-driven messages (confirmed links,
 * expired OTP links, callback errors). Returns [loggedIn, name, applyUrlMessage]. */

import { useEffect, useState } from "react";
import { createAuthClient } from "@/database/auth-client";
import { useT } from "@/i18n/client";

export function useLoginSession(): {
  loggedIn: boolean;
  name: string | null;
  applyUrlMessage: (opts: { setMode: (m: "signin") => void; setInfo: (s: string) => void; setError: (s: string) => void }) => void;
} {
  const t = useT();
  const [loggedIn, setLoggedIn] = useState(false);
  const [name, setName] = useState<string | null>(null);


  // Detect an already-established session (e.g. user pressed back after login)
  // and keep the card in sync when the user signs out elsewhere.
  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      // /auth/callback sends the results of sign-in links here.
      // A cached page may render this effect after the session is already
      // gone (e.g. the user signed out on the homepage) — clear the card.
      if (!data.user) {
        setLoggedIn(false);
        setName(null);
      } else {
        setLoggedIn(true);
        setName(
          data.user.user_metadata?.display_name ??
            data.user.user_metadata?.full_name ??
            data.user.user_metadata?.username ??
            data.user.email ??
            "you",
        );
      }
    });

    // Keep the card in sync when the user signs out (e.g. from the homepage
    // chip) or signs in again elsewhere.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setLoggedIn(false);
        setName(null);
      } else if (event === "SIGNED_IN") {
        supabase.auth.getUser().then(({ data }) => {
          if (data.user) {
            setLoggedIn(true);
            setName(
              data.user.user_metadata?.display_name ??
                data.user.user_metadata?.full_name ??
                data.user.user_metadata?.username ??
                data.user.email ??
                "you",
            );
          }
        });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // A cached page may render this after the session is already gone, or a
  // link may carry an error/confirmation reason — read them once per mount.
  function applyUrlMessage({ setMode, setInfo, setError }: { setMode: (m: "signin") => void; setInfo: (s: string) => void; setError: (s: string) => void }) {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) return;
      const query = new URLSearchParams(window.location.search);
      if (query.get("confirmed") === "1") {
        setMode("signin");
        setInfo(t("auth.confirmed"));
      } else if (window.location.hash.includes("error_code=otp_expired")) {
        setError(t("auth.linkUsed"));
      } else if (query.get("reason") === "confirm") {
        setError(t("auth.confirmExpired"));
      } else if (query.get("error")) {
        setError(t("auth.linkFailed"));
      }
    });
  }

  return { loggedIn, name, applyUrlMessage };
}
