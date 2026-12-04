"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createAuthClient } from "@/database/auth-client";
import DisplayNameForm from "@/features/account/components/DisplayNameForm";
import ChangePasswordForm from "@/features/account/components/ChangePasswordForm";
import AppearanceCard from "@/features/account/components/AppearanceCard";
import KitchenPrefsCard from "@/features/account/components/KitchenPrefsCard";
import { Icon } from "@/components/icons";
import SettingsCard from "@/features/account/components/SettingsCard";
import SettingsTabs from "@/features/account/components/SettingsTabs";
import AppHeader from "@/components/AppHeader";

/** Settings (the /account route): Account (info + password), Appearance
 * (theme & text size) and Kitchen (recipes & default expiry) as tabs at the
 * side, each card saving on its own. The route is protected by the proxy's
 * guest redirect. */
export default function SettingsPage() {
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

  const accountCard = (
    <SettingsCard icon="USER" title="Account">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">Email</p>
        <p className="text-sm text-zinc-600 dark:text-zinc-300">{email}</p>
        <p className="text-xs text-zinc-500">
          Signs in with {provider === "google" ? "Google" : "Email and password"}.
        </p>
      </div>

      <div className="border-t border-zinc-200 pt-4 dark:border-zinc-300">
        <DisplayNameForm name={name} setName={setName} provider={provider} />
      </div>

      {provider === "password" && (
        <div className="border-t border-zinc-200 pt-4 dark:border-zinc-300">
          <ChangePasswordForm email={email} />
        </div>
      )}

      <Link href="/" className="text-center text-sm font-semibold text-zinc-500 underline">
        Back to your kitchens
      </Link>
    </SettingsCard>
  );

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 py-10 lg:max-w-4xl">
        <header>
          <p className="flex items-center gap-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            <Icon name="SETTINGS" size={13} className="text-terracotta" />
            Make it yours
          </p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">Settings</h1>
          <p className="mt-1 text-sm text-zinc-500">Your account, how the app looks, and how it cooks.</p>
        </header>

        <SettingsTabs
          tabs={[
            { id: "account", label: "Account", hint: "Name, email and password", icon: "USER", content: accountCard },
            { id: "appearance", label: "Appearance", hint: "Theme and text size", icon: "SPARKLES", content: <AppearanceCard /> },
            { id: "kitchen", label: "Kitchen", hint: "Recipes and default expiry", icon: "COOK", content: <KitchenPrefsCard /> },
          ]}
        />
      </main>
    </>
  );
}
