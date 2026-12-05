"use client";

import type { ReactNode } from "react";
import { useT } from "@/i18n/client";
import { field } from "./PasswordField";

type Props = {
  forgotEmail: string;
  busy: boolean;
  sendResetLink: (event: React.FormEvent<HTMLFormElement>) => void;
  /** Error/info messages and extra links rendered inside the card, below
   * the button — same position as before the page was split. */
  children?: ReactNode;
};

/** Forgot-password form: requests a reset email. Presentation only — the
 * login page owns the shared state and the submit handler. */
export default function ForgotPasswordForm({ forgotEmail, busy, sendResetLink, children }: Props) {
  const t = useT();
  return (
    <form onSubmit={sendResetLink} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
      <label className="text-sm font-medium">{t("form.email")}</label>
      <input
        name="email"
        type="email"
        required
        defaultValue={forgotEmail}
        placeholder="you@gmail.com"
        className={field}
      />
      <button
        disabled={busy}
        className="rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
      >
        {busy ? t("auth.sending") : t("form.sendReset")}
      </button>
      {children}
    </form>
  );
}
