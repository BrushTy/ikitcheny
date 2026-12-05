/** Languages iKitcheny speaks. English is the default. */
export const LANGS = ["en", "ms"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";

/** Cookie that remembers the chosen language (read on the server, so pages
 * render in the right language straight away, with no flash). */
export const LANG_COOKIE = "ikitcheny-lang";

export function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

/** Locale for dates and numbers (Intl). */
export function localeOf(lang: Lang): string {
  return lang === "ms" ? "ms-MY" : "en-GB";
}

export const LANG_NAMES: Record<Lang, string> = { en: "English", ms: "Bahasa Melayu" };
