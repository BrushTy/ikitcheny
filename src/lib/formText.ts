/** Tiny helper for reading text fields out of server-action FormData:
 * trims and caps the length so nothing oversized reaches the database. */

/** Reads a text field from FormData, trimmed and capped at `max` chars.
 * Non-string values (files, missing fields) come back as "". */
export function text(formData: FormData, field: string, max: number): string {
  const value = formData.get(field);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
