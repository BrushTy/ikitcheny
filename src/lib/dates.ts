import { makeT, type MessageKey, type T } from "@/i18n/translate";

const EN = makeT("en");
const TIME_ZONE = "Asia/Kuala_Lumpur";

/** Today's date in Malaysia as YYYY-MM-DD. */
export function todayISO(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

/** A YYYY-MM-DD date a number of days after another one. */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from today until the expiry date; negative once it has passed. */
export function daysUntil(expiresOn: string, today: string): number {
  const ms = Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export type Freshness = "expired" | "today" | "soon" | "ok" | "unknown";

export function freshness(expiresOn: string | null, today: string): Freshness {
  if (!expiresOn) return "unknown";
  const days = daysUntil(expiresOn, today);
  if (days < 0) return "expired";
  if (days === 0) return "today";
  if (days <= 2) return "soon";
  return "ok";
}

export function freshnessLabel(expiresOn: string | null, today: string, t: T = EN): string {
  if (!expiresOn) return t("expiry.none");
  const days = daysUntil(expiresOn, today);
  if (days < -1) return t("expiry.expiredDaysAgo", { n: -days });
  if (days === -1) return t("expiry.expiredYesterday");
  if (days === 0) return t("expiry.useToday");
  if (days === 1) return t("expiry.useTomorrow");
  return t("expiry.daysLeft", { n: days });
}

/** The three expiry categories people see (plus "no date"). "Expiring soon"
 * covers today up to 2 days left, the same window as "Use these soon". */
export type ExpiryCategory = "fresh" | "soon" | "expired" | "none";

export function expiryCategory(expiresOn: string | null, today: string): ExpiryCategory {
  const state = freshness(expiresOn, today);
  if (state === "unknown") return "none";
  if (state === "expired") return "expired";
  if (state === "today" || state === "soon") return "soon";
  return "fresh";
}

/** Message keys for the categories: t(EXPIRY_LABELS[category]). */
export const EXPIRY_LABELS: Record<ExpiryCategory, MessageKey> = {
  fresh: "expiry.fresh",
  soon: "expiry.soon",
  expired: "expiry.expired",
  none: "expiry.none",
};

/** The part after the category: "2 days ago", "Use today", "5 days left". */
export function expiryDetail(expiresOn: string, today: string, t: T = EN): string {
  const days = daysUntil(expiresOn, today);
  if (days < -1) return t("expiry.daysAgo", { n: -days });
  if (days === -1) return t("expiry.yesterday");
  return freshnessLabel(expiresOn, today, t);
}
