/** Shared helpers for the admin actions (validation patterns, console log,
 * path revalidation). Split from actions.ts so each action group stays
 * small. All admin actions import from here. */

import { revalidatePath } from "next/cache";

export type AdminActionResult = { ok: true } | { ok: false; error: string };

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const NAME = (value: string) => {
  const clean = value.trim().slice(0, 60);
  return clean.length >= 1 && clean.length <= 60 ? clean : null;
};
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ROLES = ["owner", "member"] as const;
export type Role = (typeof ROLES)[number];

export function log(action: string, targetId: string) {
  console.log(`[admin] ${action} ${targetId}`);
}

/** The ADMIN_EMAILS allowlist (lower-cased). Local copy because admin action
 * rules (e.g. "can't delete an admin") need it server-side. */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

export function revalidateHouse(houseId: string, inviteCode?: string | null) {
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath("/admin/houses");
  revalidatePath(`/admin/houses/${houseId}`);
  if (inviteCode) revalidatePath(`/h/${inviteCode}`);
}

export function revalidateUser(userId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  revalidatePath(`/admin/users/${userId}`);
  revalidatePath("/admin/houses");
}
