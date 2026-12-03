"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/lib/auth-client";
import { friendlyAuthError } from "@/lib/authErrors";

const field =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 dark:bg-transparent";

/** Account page: shows the signed-in user's email and how they sign in, and
 * lets them change the display name other members see. The /account route is
 * protected by the proxy's guest redirect. */
export default function AccountPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [provider, setProvider] = useState<"google" | "password" | null>(null);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      if (!user) return;
      setEmail(user.email ?? "");
      setProvider(user.app_metadata?.provider === "google" ? "google" : "password");
      setName(
        user.user_metadata?.display_name ?? user.user_metadata?.full_name ?? user.user_metadata?.username ?? "",
      );
    });
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    const clean = name.trim();
    if (!clean) {
      setError("Enter a display name.");
      setBusy(false);
      return;
    }
    // Saved as display_name (not full_name): Supabase refreshes full_name
    // from the Google profile on every OAuth login, which would overwrite it.
    const { error } = await createAuthClient().auth.updateUser({
      data: { display_name: clean },
    });
    setBusy(false);
    if (error) {
      setError(friendlyAuthError(error.message));
      return;
    }
    setSaved(true);
    router.refresh(); // update the homepage chip and server-rendered names
  }

  if (email === null) return null; // session still loading

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="mt-2 text-3xl font-bold">Your account</h1>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
        <div>
          <p className="text-sm font-medium">Email</p>
          <p className="mt-1 text-sm text-zinc-600">{email}</p>
          <p className="mt-1 text-xs text-zinc-500">
            Signs in with {provider === "google" ? "Google" : "Email and password"}.
          </p>
        </div>

        <form onSubmit={save} className="flex flex-col gap-3">
          <label className="text-sm font-medium" htmlFor="display-name">
            Display name
          </label>
          <input
            id="display-name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            required
            maxLength={40}
            placeholder="e.g. nabil"
            className={field}
          />
          {provider === "google" && (
            <p className="text-xs text-zinc-500">Your Google profile name is only used until you change it here.</p>
          )}
          <button
            disabled={busy}
            className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save"}
          </button>
          {saved && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Saved.</p>}
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        </form>

        <Link href="/" className="text-center text-sm font-semibold text-zinc-500 underline">
          Back to your kitchens
        </Link>
      </div>
    </main>
  );
}
