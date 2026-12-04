"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createAuthClient } from "@/database/auth-client";
import DisplayNameForm from "@/features/account/components/DisplayNameForm";
import AppHeader from "@/components/AppHeader";
import AppFooter from "@/components/AppFooter";

/** Account page: shows the signed-in user's email and how they sign in, and
 * lets them change the display name other members see. The /account route is
 * protected by the proxy's guest redirect. The display-name form lives in
 * features/account/components. */
export default function AccountPage() {
  const [email, setEmail] = useState<string | null>(null);
  const [provider, setProvider] = useState<"google" | "password" | null>(null);
  const [name, setName] = useState("");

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

  if (email === null) return null; // session still loading

  return (
    <>
      <AppHeader />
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

          <DisplayNameForm name={name} setName={setName} provider={provider} />

          <Link href="/" className="text-center text-sm font-semibold text-zinc-500 underline">
            Back to your kitchens
          </Link>
        </div>
      </main>
      <AppFooter account={false} />
    </>
  );
}
