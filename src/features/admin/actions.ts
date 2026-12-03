"use server";

/** Admin server actions. Every one re-checks the admin allowlist on the
 * server — hiding the menu link is not security. */

import { isAdmin } from "@/database/auth-server";

/** Does the signed-in user belong to ADMIN_EMAILS? The allowlist itself
 * never leaves the server; only this boolean crosses to the browser. */
export async function checkIsAdmin(): Promise<boolean> {
  return isAdmin();
}
