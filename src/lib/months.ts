/** Calendar months in Malaysia time (UTC+8, no daylight saving), for the
 * spending tracker. A month key looks like "2026-12". */

const OFFSET_MS = 8 * 60 * 60 * 1000;

/** Type guard for month keys ("2026-12") coming from the client. */
export function isMonthKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** The current month in Malaysia. */
/** Today's month key in Malaysia time — the "this month" of the tracker. */
export function currentMonthKey(now = new Date()): string {
  const local = new Date(now.getTime() + OFFSET_MS);
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** "2026-12" moved by n months ("2027-01" for +1). */
export function shiftMonth(key: string, n: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** UTC instant when the month starts in Malaysia. */
export function monthStartISO(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1) - OFFSET_MS).toISOString();
}

/** Month key (Malaysia time) a timestamp falls in. */
export function monthKeyOf(iso: string): string {
  return currentMonthKey(new Date(iso));
}

/** "December 2026" / short: "Dec". */
export function monthLabel(key: string, short = false, locale = "en-GB"): string {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, short ? { month: "short", timeZone: "UTC" } : { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}
