import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { DEFAULT_LANG, isLang, LANG_COOKIE, type Lang } from "./config";
import { makeT, type T } from "./translate";

/** The visitor's language (from the cookie), once per request. */
export const getLang = cache(async function getLang(): Promise<Lang> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(value) ? value : DEFAULT_LANG;
});

/**
 * Translate function for server components and server actions. Reads the
 * language cookie once per request (cache()), so a page, its queries and
 * any server action it calls all translate consistently. */
export async function getT(): Promise<T> {
  return makeT(await getLang());
}
