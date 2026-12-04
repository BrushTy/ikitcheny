"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { Icon } from "@/components/icons";
import { friendlyAuthError } from "@/lib/authErrors";
import AppHeader from "@/components/AppHeader";
import AppFooter from "@/components/AppFooter";

const field =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 dark:bg-transparent";

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.5 10.5 0 0 1 12 19c-6.5 0-10-7-10-7a19 19 0 0 1 5.06-5.94M9.9 4.24A9.5 9.5 0 0 1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <path d="M1 1l22 22" />
    </svg>
  );
}

function PasswordToggle({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={show ? "Hide password" : "Show password"}
      title={show ? "Hide password" : "Show password"}
      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-zinc-700 dark:text-zinc-500 dark:hover:text-zinc-300"
    >
      {show ? <EyeOffIcon /> : <EyeIcon />}
    </button>
  );
}

/** Choose-a-new-password page: reached via the recovery/confirm link after
 * Supabase signs the user in. The session cookie gates this page. */
export default function ResetPasswordPage() {
  const router = useRouter();
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [noSession, setNoSession] = useState(false);
  const [ready, setReady] = useState(false);

  // If there's no signed-in user, the reset link is expired or was already
  // used. Checked inside .then() (not the effect body) per lint rules.
  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) setNoSession(true);
      setReady(true);
    });
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const fd = new FormData(event.currentTarget);
    const newPassword = String(fd.get("password") ?? "");
    const confirmPassword = String(fd.get("confirm") ?? "");

    if (newPassword !== confirmPassword) {
      setBusy(false);
      setError("Passwords don't match.");
      return;
    }

    const supabase = createAuthClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);

    if (error) {
      setError(friendlyAuthError(error.message));
      return;
    }
    setSuccess(true);
    setTimeout(() => router.replace("/"), 1500);
  }

  /* ---------- Expired link state ---------- */
  if (ready && noSession) {
    return (
      <>
        <AppHeader />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-[20px] bg-peach-soft text-terracotta">
            <Icon name="KEY" size={32} />
          </span>
          <h1 className="text-2xl font-bold">This reset link has expired</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Request a new one.</p>
          <Link href="/login" className="mt-2 text-sm font-semibold text-green-700 underline">
            Back to sign in
          </Link>
        </main>
      <AppFooter account={false} />
      </>
    );
  }

  /* ---------- Success state ---------- */
  if (success) {
    return (
      <>
        <AppHeader />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-sage-pale text-sky-700">
            <Icon name="CHECK" size={32} />
          </span>
          <h1 className="text-2xl font-bold">Password updated!</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">Redirecting you home…</p>
        </main>
      <AppFooter account={false} />
      </>
    );
  }

  /* ---------- Form ---------- */
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="mt-2 text-3xl font-bold">Choose a new password</h1>
      </div>

      {!ready ? (
        <main className="mx-auto w-full max-w-md px-5" />
      ) : (
        <form onSubmit={save} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
          <label className="text-sm font-medium">New password</label>
          <div className="relative">
            <input
              name="password"
              type={showNew ? "text" : "password"}
              required
              minLength={6}
              placeholder="Min. 6 characters"
              className={`${field} pr-10`}
            />
            <PasswordToggle show={showNew} onToggle={() => setShowNew(!showNew)} />
          </div>
          <label className="text-sm font-medium">Confirm new password</label>
          <div className="relative">
            <input
              name="confirm"
              type={showConfirm ? "text" : "password"}
              required
              minLength={6}
              placeholder="Repeat the new password"
              className={`${field} pr-10`}
            />
            <PasswordToggle show={showConfirm} onToggle={() => setShowConfirm(!showConfirm)} />
          </div>
          <button
            disabled={busy}
            className="rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save new password"}
          </button>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        </form>
      )}
    </main>
      <AppFooter account={false} />
    </>
  );
}
