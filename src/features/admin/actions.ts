"use server";

/** Admin CRUD actions. Every action calls `await requireAdmin()` as its
 * FIRST line — before touching the form — and validates all client input
 * afterwards. Writes go through the service-role db() on the server only.
 * Each write logs `[admin] <action> <target id>` to the server console (no
 * emails, no names).
 *
 * Split by feature area: actions-users.ts, actions-houses.ts,
 * actions-items.ts (which also covers the shopping list and favourites
 * panels). This file re-exports everything (as thin async wrappers, the
 * only export form "use server" allows) so component imports stay
 * unchanged, plus checkIsAdmin which the header chip uses. */

import { isAdmin } from "@/database/auth-server";
import type { AdminActionResult } from "./action-helpers";
import {
  adminUpdateUserName as _adminUpdateUserName,
  adminAddMember as _adminAddMember,
  adminSetMemberRole as _adminSetMemberRole,
  adminRemoveMember as _adminRemoveMember,
  adminDeleteUser as _adminDeleteUser,
} from "./actions-users";
import {
  adminCreateHouse as _adminCreateHouse,
  adminRenameHouse as _adminRenameHouse,
  adminResetInviteLink as _adminResetInviteLink,
  adminDeleteHouse as _adminDeleteHouse,
} from "./actions-houses";
import {
  adminAddItem as _adminAddItem,
  adminEditItem as _adminEditItem,
  adminFinishItem as _adminFinishItem,
  adminDeleteItem as _adminDeleteItem,
  adminAddShoppingEntry as _adminAddShoppingEntry,
  adminEditShoppingEntry as _adminEditShoppingEntry,
  adminDeleteShoppingEntry as _adminDeleteShoppingEntry,
  adminDeleteFavourite as _adminDeleteFavourite,
  adminClearRoutineSlot as _adminClearRoutineSlot,
} from "./actions-items";

export async function adminUpdateUserName(formData: FormData): Promise<AdminActionResult> {
  return _adminUpdateUserName(formData);
}
export async function adminAddMember(formData: FormData): Promise<AdminActionResult> {
  return _adminAddMember(formData);
}
export async function adminSetMemberRole(formData: FormData): Promise<AdminActionResult> {
  return _adminSetMemberRole(formData);
}
export async function adminRemoveMember(formData: FormData): Promise<AdminActionResult> {
  return _adminRemoveMember(formData);
}
export async function adminDeleteUser(formData: FormData): Promise<AdminActionResult> {
  return _adminDeleteUser(formData);
}
export async function adminCreateHouse(formData: FormData): Promise<AdminActionResult> {
  return _adminCreateHouse(formData);
}
export async function adminRenameHouse(formData: FormData): Promise<AdminActionResult> {
  return _adminRenameHouse(formData);
}
export async function adminResetInviteLink(formData: FormData): Promise<AdminActionResult> {
  return _adminResetInviteLink(formData);
}
export async function adminDeleteHouse(formData: FormData): Promise<AdminActionResult> {
  return _adminDeleteHouse(formData);
}
export async function adminAddItem(formData: FormData): Promise<AdminActionResult> {
  return _adminAddItem(formData);
}
export async function adminEditItem(formData: FormData): Promise<AdminActionResult> {
  return _adminEditItem(formData);
}
export async function adminFinishItem(formData: FormData): Promise<AdminActionResult> {
  return _adminFinishItem(formData);
}
export async function adminDeleteItem(formData: FormData): Promise<AdminActionResult> {
  return _adminDeleteItem(formData);
}
export async function adminAddShoppingEntry(formData: FormData): Promise<AdminActionResult> {
  return _adminAddShoppingEntry(formData);
}
export async function adminEditShoppingEntry(formData: FormData): Promise<AdminActionResult> {
  return _adminEditShoppingEntry(formData);
}
export async function adminDeleteShoppingEntry(formData: FormData): Promise<AdminActionResult> {
  return _adminDeleteShoppingEntry(formData);
}
export async function adminDeleteFavourite(formData: FormData): Promise<AdminActionResult> {
  return _adminDeleteFavourite(formData);
}
export async function adminClearRoutineSlot(formData: FormData): Promise<AdminActionResult> {
  return _adminClearRoutineSlot(formData);
}

/** Does the signed-in user belong to ADMIN_EMAILS? The allowlist itself
 * never leaves the server; only this boolean crosses to the browser. */
export async function checkIsAdmin(): Promise<boolean> {
  return isAdmin();
}
