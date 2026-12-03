"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { STORAGE_KEY } from "@/features/household/components/YourHouses";

/** Account chip for the homepage: hidden for guests. Logged-in users see
 * their name (a link to /account) + Sign out. The name carries their own
 * full email as a tooltip. */
export default function AccountChip() {
  const router = useRouter();
  const [user, setUser] = useState<{ label: string; email: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUser({
          label:
            data.user.user_metadata?.display_name ??
            data.user.user_metadata?.full_name ??
            data.user.user_metadata?.username ??
            data.user.email ??
            "account",
          email: data.user.email ?? "",
        });
      }
      setReady(true);
    });
  }, []);

  async function signOut() {
    const supabase = createAuthClient();
    await supabase.auth.signOut();
    // Clear this device's recent-houses list so the next person on the same
    // browser doesn't see the previous account's houses.
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage blocked; nothing to clear */
    }
    // Send them to the login page; refresh drops any cached signed-in pages.
    router.replace("/login");
    router.refresh();
  }

  if (!ready) return null;

  // Guests see nothing here — house links are the way in for them.
  if (!user) return null;

  return (
    <div className="inline-flex items-center gap-2">
      <Link
        href="/account"
        title={user.email}
        className="rounded-full bg-white px-3 py-2 text-xs font-medium text-zinc-600 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-100 dark:text-zinc-500"
      >
        {user.label}
      </Link>
      <button
        onClick={signOut}
        className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 active:scale-95 dark:bg-zinc-100 dark:text-zinc-800"
      >
        Sign out
      </button>
    </div>
  );
}
