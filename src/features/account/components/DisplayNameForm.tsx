"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { useT } from "@/i18n/client";
import { friendlyAuthError } from "@/lib/authErrors";

const field =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 dark:bg-transparent";

/** Display-name form on the account page: lets the signed-in user change the
 * name other members see. Loads the current name and handles saving. */
export default function DisplayNameForm({
  name,
  setName,
  provider,
}: {
  name: string;
  setName: (value: string) => void;
  provider: "google" | "password" | null;
}) {
  const t = useT();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    const clean = name.trim();
    if (!clean) {
      setError(t("form.enterName"));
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
      setError(friendlyAuthError(error.message, t));
      return;
    }
    setSaved(true);
    router.refresh(); // update the homepage chip and server-rendered names
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <label className="text-sm font-medium" htmlFor="display-name">
        {t("form.displayName")}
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
        placeholder={t("form.usernamePlaceholder")}
        className={field}
      />
      {provider === "google" && (
        <p className="text-xs text-zinc-500">{t("form.googleName")}</p>
      )}
      <button
        disabled={busy}
        className="rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
      >
        {busy ? t("common.saving") : t("common.save")}
      </button>
      {saved && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{t("form.savedDot")}</p>}
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    </form>
  );
}
