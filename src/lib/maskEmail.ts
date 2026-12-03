/** Masks the local part of an email so same-name members can be told apart
 * without exposing full addresses: keep the first 3 and last 3 characters
 * of the part before "@" and replace the middle with "•••". Short local
 * parts keep only their first character. "" for empty or invalid input. */
export function maskEmail(email: string): string {
  const clean = typeof email === "string" ? email.trim() : "";
  const match = /^([^@]+)@([^@]+)$/.exec(clean);
  if (!match) return "";
  const [local, domain] = [match[1], match[2]];
  const head = local.length <= 6 ? local.slice(0, 1) : local.slice(0, 3);
  const tail = local.length <= 6 ? "" : local.slice(-3);
  return `${head}•••${tail}@${domain}`;
}
