"use client";

import { useEffect, useState } from "react";
import { createAuthClient } from "@/lib/auth-client";

/** Account chip for the homepage: shows "Sign in" when logged out, or the
 * user's name with a Sign out button when logged in. */
export default function AccountChip() {
  const [user, setUser] = useState<{ label: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUser({
          label:
            data.user.user_metadata?.full_name ??
            data.user.user_metadata?.username ??
            data.user.email ??
            "account",
        });
      }
      setReady(true);
    });
  }, []);

  async function signOut() {
    const supabase = createAuthClient();
    await supabase.auth.signOut();
    setUser(null);
  }

  if (!ready) return null;

  if (!user) {
    return (
      <a
        href="/login"
        className="inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-800 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 active:scale-95 dark:bg-zinc-100 dark:text-zinc-800"
      >
        Sign in
      </a>
    );
  }

  return (
    <div className="inline-flex items-center gap-2">
      <span className="rounded-full bg-white px-3 py-2 text-xs font-medium text-zinc-600 shadow-sm ring-1 ring-zinc-200 dark:bg-zinc-100 dark:text-zinc-500">
        {user.label}
      </span>
      <button
        onClick={signOut}
        className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 active:scale-95 dark:bg-zinc-100 dark:text-zinc-800"
      >
        Sign out
      </button>
    </div>
  );
}
