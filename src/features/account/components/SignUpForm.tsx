"use client";

import { useT } from "@/i18n/client";
import { field, PasswordToggle } from "./PasswordField";

type Props = {
  busy: boolean;
  showPw: boolean;
  setShowPw: (v: boolean) => void;
  signUp: (event: React.FormEvent<HTMLFormElement>) => void;
};

/** Sign-up form: username, password and email, with a confirmation-email
 * note. Presentation only — the login page owns the shared state and the
 * submit handler. */
export default function SignUpForm({ busy, showPw, setShowPw, signUp }: Props) {
  const t = useT();
  return (
    <form key="signup" onSubmit={signUp} className="flex flex-col gap-3">
      <label className="text-sm font-medium">{t("form.username")}</label>
      <input name="username" required maxLength={30} placeholder={t("form.usernamePlaceholder")} className={field} />
      <label className="text-sm font-medium">{t("form.createPassword")}</label>
      <div className="relative">
        <input
          name="password"
          type={showPw ? "text" : "password"}
          required
          minLength={6}
          placeholder={t("form.min6")}
          className={`${field} pr-10`}
        />
        <PasswordToggle show={showPw} onToggle={() => setShowPw(!showPw)} />
      </div>
      <label className="text-sm font-medium">{t("form.email")}</label>
      <input name="email" type="email" required placeholder="you@gmail.com" className={field} />
      <p className="text-xs text-zinc-500">{t("form.confirmNote")}</p>
      <button
        disabled={busy}
        className="rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
      >
        {busy ? t("form.creating") : t("form.signUp")}
      </button>
    </form>
  );
}
