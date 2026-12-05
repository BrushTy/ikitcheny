"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { getSignedInUser } from "@/database/auth-server";
import { createServerClient } from "@supabase/ssr";
import { isLang, LANG_COOKIE } from "./config";

/** Switch language: remembered in a cookie on this device (a year) and, when
 * signed in, on the account so other devices pick it up too. */
export async function setLanguage(lang: string): Promise<void> {
  if (!isLang(lang)) return;
  const store = await cookies();
  store.set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });

  const user = await getSignedInUser();
  if (user && user.user_metadata?.lang !== lang) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => list.forEach(({ name, value, options }) => store.set(name, value, options)),
      },
    });
    await supabase.auth.updateUser({ data: { lang } }).catch(() => {});
  }
  refresh();
}
