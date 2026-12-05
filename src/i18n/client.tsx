"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { createAuthClient } from "@/database/auth-client";
import { isLang, LANG_COOKIE, type Lang } from "./config";
import { makeT, type T } from "./translate";
import { setLanguage } from "./actions";

const LangContext = createContext<Lang>("en");

/** Provides the language to client components (set from the cookie on the
 * server in the root layout). */
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = lang === "ms" ? "ms" : "en";
  }, [lang]);

  // A new device with no language cookie yet: use the one saved on the
  // account (if signed in and it differs).
  useEffect(() => {
    if (document.cookie.split("; ").some((part) => part.startsWith(`${LANG_COOKIE}=`))) return;
    createAuthClient()
      .auth.getUser()
      .then(({ data }) => {
        const saved = data.user?.user_metadata?.lang;
        if (isLang(saved) && saved !== lang) setLanguage(saved);
      })
      .catch(() => {});
  }, [lang]);

  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang(): Lang {
  return useContext(LangContext);
}

/**
 * Translate function for client components: const t = useT(); t("nav.home").
 * Reads the language from the provider the root layout wraps everything in,
 * so switching languages re-renders the whole tree without a reload. */
export function useT(): T {
  const lang = useLang();
  return useMemo(() => makeT(lang), [lang]);
}
