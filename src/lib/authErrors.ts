import { makeT, type T } from "@/i18n/translate";

const EN = makeT("en");

/** Maps raw Supabase auth error messages to plain, friendly text in the
 * chosen language. Matching is case-insensitive "contains"; anything
 * unmatched is passed through. */
export function friendlyAuthError(message: string, t: T = EN): string {
  const m = message.toLowerCase();
  if (m.includes("rate limit")) return t("auth.rateLimit");
  if (m.includes("error sending")) return t("auth.sendFailed");
  if (m.includes("invalid login credentials")) return t("auth.wrongPassword");
  if (m.includes("email not confirmed")) return t("auth.notConfirmed");
  if (m.includes("user already registered")) return t("auth.alreadyRegistered");
  if (m.includes("password should be at least")) return t("auth.passwordShort");
  return message;
}
