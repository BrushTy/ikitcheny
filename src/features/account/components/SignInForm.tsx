"use client";

import { useT } from "@/i18n/client";
import { field, PasswordToggle } from "./PasswordField";

type Props = {
  pendingEmail: string;
  busy: boolean;
  showPw: boolean;
  setShowPw: (v: boolean) => void;
  signIn: (event: React.FormEvent<HTMLFormElement>) => void;
  onForgotPassword: (email: string) => void;
};

/** Sign-in form: email + password. Presentation only — the login page owns
 * the shared busy/error/info state and the submit handler. */
export default function SignInForm({ pendingEmail, busy, showPw, setShowPw, signIn, onForgotPassword }: Props) {
  const t = useT();
  return (
    <form key="signin" onSubmit={signIn} className="flex flex-col gap-3">
      <label className="text-sm font-medium">{t("form.email")}</label>
      <input
        name="email"
        type="email"
        required
        placeholder="you@gmail.com"
        defaultValue={pendingEmail}
        className={field}
      />
      <label className="text-sm font-medium">{t("form.password")}</label>
      <div className="relative">
        <input
          name="password"
          type={showPw ? "text" : "password"}
          required
          className={`${field} pr-10`}
        />
        <PasswordToggle show={showPw} onToggle={() => setShowPw(!showPw)} />
      </div>
      <button
        type="button"
        onClick={(e) => {
          // Pre-fill the reset email from the sign-in email box.
          const input = (e.currentTarget.closest("form") as HTMLFormElement | null)?.elements.namedItem("email") as HTMLInputElement | null;
          onForgotPassword(input?.value.trim() ?? "");
        }}
        className="self-start text-xs font-semibold text-green-700 underline"
      >
        {t("form.forgot")}
      </button>
      <button
        disabled={busy}
        className="rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
      >
        {busy ? t("form.signingIn") : t("common.signIn")}
      </button>
    </form>
  );
}
