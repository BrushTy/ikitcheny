"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createAuthClient } from "@/lib/auth-client";
import { friendlyAuthError } from "@/lib/authErrors";

type Mode = "signin" | "signup";
type Stage = "form" | "verify" | "forgot";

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

const field =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 dark:bg-transparent";

/** Login page: email+password (sign in / sign up with an email confirmation
 * link) plus Google OAuth. Sessions are cookie-based via @supabase/ssr.
 * The confirmation link lands on /auth/callback, which signs the user in. */
export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [stage, setStage] = useState<Stage>("form");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  // Password visibility is tracked per form and reset to hidden when
  // switching between sign-in and sign-up.
  const [showPwSignin, setShowPwSignin] = useState(false);
  const [showPwSignup, setShowPwSignup] = useState(false);

  function switchMode(next: Mode) {
    setMode(next);
    setShowPwSignin(false);
    setShowPwSignup(false);
    setError(null);
  }

  // Detect an already-established session (e.g. user pressed back after login)
  // and keep the card in sync when the user signs out elsewhere.
  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      // /auth/callback sends the results of sign-in links here.
      const query = new URLSearchParams(window.location.search);
      // A cached page may render this effect after the session is already
      // gone (e.g. the user signed out on the homepage) — clear the card.
      if (!data.user) {
        setLoggedIn(false);
        setName(null);
        // PKCE sign-up link opened in another browser: Supabase already
        // confirmed the email even though the exchange failed.
        if (query.get("confirmed") === "1") {
          setMode("signin");
          setInfo("Your email is confirmed! Sign in with your password to continue.");
        } else if (window.location.hash.includes("error_code=otp_expired")) {
          setError(
            "This link was already used or has expired. If you already confirmed your email, just sign in with your password. Otherwise, sign up again to get a new link.",
          );
        } else if (query.get("reason") === "confirm") {
          setError(
            "This confirmation link has expired or was already used. If you already confirmed, sign in with your password. Otherwise, sign up again to get a new link.",
          );
        } else if (query.get("error")) {
          setError(
            "That sign-in link didn't work. It may have expired or been opened in a different browser. If you confirmed your email, sign in with your password below.",
          );
        }
      } else {
        setLoggedIn(true);
        setName(
          data.user.user_metadata?.display_name ??
            data.user.user_metadata?.full_name ??
            data.user.user_metadata?.username ??
            data.user.email ??
            "you",
        );
      }
    });

    // Keep the card in sync when the user signs out (e.g. from the homepage
    // chip) or signs in again elsewhere.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        setLoggedIn(false);
        setName(null);
      } else if (event === "SIGNED_IN") {
        supabase.auth.getUser().then(({ data }) => {
          if (data.user) {
            setLoggedIn(true);
            setName(
              data.user.user_metadata?.display_name ??
                data.user.user_metadata?.full_name ??
                data.user.user_metadata?.username ??
                data.user.email ??
                "you",
            );
          }
        });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Safe-next: "/foo" is fine, "//evil.com" or "/\..." or full URLs are not.
  function safeNext(): string {
    const raw = new URLSearchParams(window.location.search).get("next") ?? "/";
    return raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\") ? raw : "/";
  }

  async function signInWithGoogle() {
    setError(null);
    setBusy(true);
    const supabase = createAuthClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext())}` },
    });
    if (error) {
      setError(friendlyAuthError(error.message));
      setBusy(false);
    }
  }

  async function signUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const fd = new FormData(event.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const username = String(fd.get("username") ?? "").trim();

    const supabase = createAuthClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { username, full_name: username },
        // The confirmation email links here; the callback signs them in.
        // from=signup lets the callback show "email confirmed" if the link
        // is opened in another browser (PKCE can't exchange there).
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/&from=signup`,
      },
    });
    setBusy(false);

    if (error) {
      setError(friendlyAuthError(error.message));
      return;
    }
    // Supabase returns a user with no identities (and sends no email) when the
    // address already belongs to a confirmed account.
    if (data.user && data.user.identities?.length === 0) {
      setPendingEmail(email); // pre-fills the sign-in email box
      setMode("signin");
      setError("This email already has an account. Sign in with your password instead.");
      return;
    }
    if (data.session) {
      // Email confirmation disabled — straight in.
      setLoggedIn(true);
      setName(username || email);
      return;
    }
    // Email confirmation enabled — ask them to click the link we emailed.
    setPendingEmail(email);
    setStage("verify");
  }

  async function resendLink() {
    setError(null);
    setInfo(null);
    setBusy(true);
    const supabase = createAuthClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: pendingEmail,
      options: {
        // The confirmation email links here; the callback signs them in.
        // from=signup lets the callback show "email confirmed" if the link
        // is opened in another browser (PKCE can't exchange there).
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/&from=signup`,
      },
    });
    setBusy(false);
    if (error) {
      setError(friendlyAuthError(error.message));
      return;
    }
    setInfo("Sent again. Check your inbox (and spam).");
  }

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const fd = new FormData(event.currentTarget);
    const email = String(fd.get("email") ?? "").trim();
    const password = String(fd.get("password") ?? "");

    const supabase = createAuthClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);

    if (error) {
      setError(friendlyAuthError(error.message));
      return;
    }
    // Send them to their original destination (e.g. a house page that asked
    // for sign-in), falling back to the homepage.
    router.replace(safeNext());
    router.refresh();
  }

  async function sendResetLink(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const fd = new FormData(event.currentTarget);
    const email = String(fd.get("email") ?? "").trim();

    const supabase = createAuthClient();
    // No redirectTo: the reset email template builds its own link to
    // /auth/confirm (type=recovery). The same message shows whether or not
    // the email exists, so we don't reveal which emails have accounts.
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    setBusy(false);
    setInfo(
      "If an account exists for that email, we've sent a link to reset your password. It expires in 5 minutes.",
    );
    if (error) setError(friendlyAuthError(error.message));
  }

  async function signOut() {
    const supabase = createAuthClient();
    await supabase.auth.signOut();
    setLoggedIn(false);
    setName(null);
  }

  /* ---------- Logged-in card ---------- */
  if (loggedIn) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
        <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 text-center shadow-sm dark:bg-zinc-100">
          <p className="text-sm text-zinc-700">
            Signed in as <span className="font-semibold">{name}</span>
          </p>
          <Link href="/" className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800">
            Go to your kitchens
          </Link>
          <button onClick={signOut} className="text-sm font-semibold text-zinc-500 underline">
            Sign out
          </button>
        </div>
      </main>
    );
  }

  /* ---------- Forgot-password stage ---------- */
  if (stage === "forgot") {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
          <h1 className="mt-2 text-3xl font-bold">Reset your password</h1>
        </div>
        <form onSubmit={sendResetLink} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
          <label className="text-sm font-medium">Email</label>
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
            className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {busy ? "Sending…" : "Send reset link"}
          </button>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          {info && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{info}</p>}
          <button
            type="button"
            onClick={() => { setStage("form"); setMode("signin"); setError(null); setInfo(null); }}
            className="text-sm font-semibold text-zinc-500 underline"
          >
            Back to sign in
          </button>
        </form>
      </main>
    );
  }

  /* ---------- Check-your-email stage (sign-up) ---------- */
  if (stage === "verify") {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
          <h1 className="mt-2 text-3xl font-bold">Check your email</h1>
          <p className="mt-2 text-sm text-zinc-600">
            We sent a confirmation link to <span className="font-semibold">{pendingEmail}</span>. Open it on this
            device to finish signing up — you&apos;ll be signed in automatically. The link expires in 5 minutes.
          </p>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
          <button
            onClick={resendLink}
            disabled={busy}
            className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {busy ? "Sending…" : "Resend link"}
          </button>
          <button
            onClick={() => {
              setStage("form");
              setMode("signin");
              setError(null);
              setInfo(null);
            }}
            className="text-sm font-semibold text-zinc-500 underline"
          >
            Back to sign in
          </button>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          {info && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{info}</p>}
        </div>
      </main>
    );
  }

  /* ---------- Form stage: sign in / sign up ---------- */
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="mt-2 text-3xl font-bold">
          {mode === "signin" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          {mode === "signin"
            ? "Sign in to join a house and manage it with your housemates."
            : "Create an account to unlock full management of your kitchens."}
        </p>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
        {mode === "signup" ? (
          /* ---------- SIGN UP: username, password, email ---------- */
          <form key="signup" onSubmit={signUp} className="flex flex-col gap-3">
            <label className="text-sm font-medium">Create username</label>
            <input name="username" required maxLength={30} placeholder="e.g. nabil" className={field} />
            <label className="text-sm font-medium">Create password</label>
            <div className="relative">
              <input
                name="password"
                type={showPwSignup ? "text" : "password"}
                required
                minLength={6}
                placeholder="Min. 6 characters"
                className={`${field} pr-10`}
              />
              <PasswordToggle show={showPwSignup} onToggle={() => setShowPwSignup(!showPwSignup)} />
            </div>
            <label className="text-sm font-medium">Email</label>
            <input name="email" type="email" required placeholder="you@gmail.com" className={field} />
            <p className="text-xs text-zinc-500">We&apos;ll email you a link to confirm your address.</p>
            <button
              disabled={busy}
              className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {busy ? "Creating…" : "Sign up"}
            </button>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
            {info && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{info}</p>}
          </form>
        ) : (
          /* ---------- SIGN IN: email + password ---------- */
          <form key="signin" onSubmit={signIn} className="flex flex-col gap-3">
            <label className="text-sm font-medium">Email</label>
            <input
              name="email"
              type="email"
              required
              placeholder="you@gmail.com"
              defaultValue={pendingEmail}
              className={field}
            />
            <label className="text-sm font-medium">Password</label>
            <div className="relative">
              <input
                name="password"
                type={showPwSignin ? "text" : "password"}
                required
                className={`${field} pr-10`}
              />
              <PasswordToggle show={showPwSignin} onToggle={() => setShowPwSignin(!showPwSignin)} />
            </div>
            <button
              type="button"
              onClick={(e) => {
                // Pre-fill the reset email from the sign-in email box.
                const input = (e.currentTarget.closest("form") as HTMLFormElement | null)?.elements.namedItem("email") as HTMLInputElement | null;
                setForgotEmail(input?.value.trim() ?? "");
                setStage("forgot");
                setError(null);
                setInfo(null);
              }}
              className="self-start text-xs font-semibold text-green-700 underline"
            >
              Forgot password?
            </button>
            <button
              disabled={busy}
              className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
            {info && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{info}</p>}
          </form>
        )}

        <div className="flex items-center gap-3 text-xs text-zinc-400">
          <span className="h-px flex-1 bg-zinc-200" />
          or
          <span className="h-px flex-1 bg-zinc-200" />
        </div>

        {/* Google sign-in stays untouched */}
        <button
          onClick={signInWithGoogle}
          disabled={busy}
          className="flex items-center justify-center gap-3 rounded-lg border border-zinc-300 bg-white px-4 py-3 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 active:scale-95 disabled:opacity-60 dark:bg-zinc-100"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.1c-.23-.69-.35-1.42-.35-2.1s.13-1.42.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
          {mode === "signin" ? "Sign in with Google" : "Sign up with Google"}
        </button>

        <p className="text-center text-xs text-zinc-500">
          {mode === "signin" ? (
            <>
              New here?{" "}
              <button onClick={() => { switchMode("signup"); }} className="font-semibold text-green-700 underline">
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button onClick={() => { switchMode("signin"); }} className="font-semibold text-green-700 underline">
                Sign in instead
              </button>
            </>
          )}
        </p>

        <p className="text-center text-xs text-zinc-400">
          Anyone with a house link can view and add items. Join the house (signed in) to edit or delete, and only
          owners can reset the link.
        </p>
      </div>
    </main>
  );
}
