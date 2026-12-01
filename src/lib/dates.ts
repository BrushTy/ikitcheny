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

export function freshnessLabel(expiresOn: string | null, today: string): string {
  if (!expiresOn) return "No date";
  const days = daysUntil(expiresOn, today);
  if (days < -1) return `Expired ${-days} days ago`;
  if (days === -1) return "Expired yesterday";
  if (days === 0) return "Use today";
  if (days === 1) return "Use by tomorrow";
  return `${days} days left`;
}
