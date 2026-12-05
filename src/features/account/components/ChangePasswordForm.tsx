"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/database/auth-client";
import { friendlyAuthError } from "@/lib/authErrors";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/i18n/client";
import { field, PasswordToggle } from "./PasswordField";

/** Change-password form for email-and-password users (the Account card on
 * Settings). Verifies the current password first by signing in with it,
 * then updates. Passwords only ever travel to Supabase auth — they are
 * never logged or rendered. */
export default function ChangePasswordForm({ email }: { email: string }) {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState({ current: false, next: false, confirm: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (next.length < 8) {
      setError(t("form.pw8"));
      return;
    }
    if (next !== confirm) {
      setError(t("form.pwMismatch"));
      return;
    }

    setBusy(true);
    const supabase = createAuthClient();

    // Verify the current password first (signs in with the same email), so
    // "wrong current password" gets a friendly message before any change.
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: current });
    if (verifyError) {
      setBusy(false);
      setError(t("form.pwWrong"));
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: next });
    setBusy(false);
    if (error) {
      setError(friendlyAuthError(error.message, t));
      return;
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    setShow({ current: false, next: false, confirm: false });
    toast(t("form.pwUpdated"));
    router.refresh();
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <p className="text-sm font-medium">{t("form.changePw")}</p>

      <label className="text-sm font-medium">
        {t("form.currentPw")}
        <span className="relative mt-1 block">
          <input
            type={show.current ? "text" : "password"}
            value={current}
            onChange={(e) => {
              setCurrent(e.target.value);
              setError(null);
            }}
            required
            placeholder={t("form.currentPwPlaceholder")}
            autoComplete="current-password"
            className={field}
          />
          <PasswordToggle show={show.current} onToggle={() => setShow((s) => ({ ...s, current: !s.current }))} />
        </span>
      </label>

      <label className="text-sm font-medium">
        {t("form.newPw")}
        <span className="relative mt-1 block">
          <input
            type={show.next ? "text" : "password"}
            value={next}
            onChange={(e) => {
              setNext(e.target.value);
              setError(null);
            }}
            required
            minLength={8}
            placeholder={t("form.newPwPlaceholder")}
            autoComplete="new-password"
            className={field}
          />
          <PasswordToggle show={show.next} onToggle={() => setShow((s) => ({ ...s, next: !s.next }))} />
        </span>
      </label>

      <label className="text-sm font-medium">
        {t("form.confirmPw")}
        <span className="relative mt-1 block">
          <input
            type={show.confirm ? "text" : "password"}
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setError(null);
            }}
            required
            minLength={8}
            placeholder={t("form.confirmPwPlaceholder")}
            autoComplete="new-password"
            className={field}
          />
          <PasswordToggle show={show.confirm} onToggle={() => setShow((s) => ({ ...s, confirm: !s.confirm }))} />
        </span>
      </label>

      <button
        disabled={busy}
        className="rounded-full bg-caramel px-4 py-3 font-semibold text-paper transition hover:brightness-95 active:scale-95 disabled:opacity-60"
      >
        {busy ? t("form.updating") : t("form.updatePw")}
      </button>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
    </form>
  );
}
