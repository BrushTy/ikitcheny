/** Masks the local part of an email so same-name members can be told apart
 * without exposing full addresses, hiding most of the local part regardless
 * of length: <= 4 chars → first char + "•••"; 5–9 → first 2 + "•••" + last
 * char; >= 10 → first 3 + "•••" + last 2. The domain is kept in full.
 * "" for empty or invalid input. */
export function maskEmail(email: string): string {
  const clean = typeof email === "string" ? email.trim() : "";
  const match = /^([^@]+)@([^@]+)$/.exec(clean);
  if (!match) return "";
  const [local, domain] = [match[1], match[2]];
  if (local.length <= 4) return `${local.slice(0, 1)}•••@${domain}`;
  if (local.length <= 9) return `${local.slice(0, 2)}•••${local.slice(-1)}@${domain}`;
  return `${local.slice(0, 3)}•••${local.slice(-2)}@${domain}`;
}
