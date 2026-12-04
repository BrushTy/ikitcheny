import "server-only";
import { getSignedInUser } from "@/database/auth-server";
import { readPrefsFrom, type KitchenPrefs } from "@/lib/kitchenPrefs";

/** The signed-in user's kitchen preferences, or the defaults for guests.
 * Server-only (reads the session cookies); use prefsClient.ts on the client. */
export async function getKitchenPrefs(): Promise<KitchenPrefs> {
  const user = await getSignedInUser();
  if (!user) return readPrefsFrom(null);
  return readPrefsFrom(user.user_metadata);
}
