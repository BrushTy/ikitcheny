"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createAuthClient } from "@/lib/auth-client";

type Mode = "signin" | "signup";
type Stage = "form" | "verify";

const field =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 dark:bg-transparent";

/** Login page: email+password (sign in / sign up with email verification
 * code) plus Google OAuth. Sessions are cookie-based via @supabase/ssr. */
export default function LoginPage() {
  const [mode, setMode] = useState<Mode>("signin");
  const [stage, setStage] = useState<Stage>("form");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loggedIn, setLoggedIn] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState("");
  const [code, setCode] = useState("");

  // Detect an already-established session (e.g. user pressed back after login)
  useEffect(() => {
    const supabase = createAuthClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setLoggedIn(true);
        setName(
          data.user.user_metadata?.full_name ??
            data.user.user_metadata?.username ??
            data.user.email ??
            "you",
        );
      }
    });
  }, []);

  async function signInWithGoogle() {
    setError(null);
    setBusy(true);
    const supabase = createAuthClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/` },
    });
    if (error) {
      setError(error.message);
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
      options: { data: { username, full_name: username } },
    });
    setBusy(false);

    if (error) {
      setError(error.message);
      return;
    }
    if (data.session) {
      // Email confirmation disabled — straight in.
      setLoggedIn(true);
      setName(username || email);
      return;
    }
    // Email confirmation enabled — show the verification code step.
    setPendingEmail(email);
    setStage("verify");
    setInfo(`We sent a 6-digit code to ${email}. Enter it to verify your account.`);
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
      setError(error.message);
      return;
    }
    setLoggedIn(true);
    const supabase2 = createAuthClient();
    const { data } = await supabase2.auth.getUser();
    setName(
      data.user?.user_metadata?.full_name ??
        data.user?.user_metadata?.username ??
        data.user?.email ??
        "you",
    );
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const supabase = createAuthClient();
    const { error } = await supabase.auth.verifyOtp({
      email: pendingEmail,
      token: code,
      type: "signup",
    });
    setBusy(false);

    if (error) {
      setError(error.message);
      return;
    }
    setLoggedIn(true);
    const supabase2 = createAuthClient();
    const { data } = await supabase2.auth.getUser();
    setName(
      data.user?.user_metadata?.full_name ??
        data.user?.user_metadata?.username ??
        data.user?.email ??
        "you",
    );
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

  /* ---------- Verification code stage (sign-up) ---------- */
  if (stage === "verify") {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-5 py-12">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
          <h1 className="mt-2 text-3xl font-bold">Verify your email</h1>
          <p className="mt-2 text-sm text-zinc-600">{info}</p>
        </div>
        <form onSubmit={verifyCode} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
          <input
            name="code"
            required
            inputMode="numeric"
            placeholder="6-digit code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-center text-lg font-bold tracking-[0.5em]"
          />
          <button
            disabled={busy}
            className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {busy ? "Verifying…" : "Verify"}
          </button>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        </form>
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
            ? "Sign in to manage your kitchen — delete, edit and reset need an account."
            : "Create an account to unlock full management of your kitchens."}
        </p>
      </div>

      <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
        {mode === "signup" ? (
          /* ---------- SIGN UP: username, password, email + code ---------- */
          <form onSubmit={signUp} className="flex flex-col gap-3">
            <label className="text-sm font-medium">Create username</label>
            <input name="username" required maxLength={30} placeholder="e.g. nabil" className={field} />
            <label className="text-sm font-medium">Create password</label>
            <input
              name="password"
              type="password"
              required
              minLength={6}
              placeholder="Min. 6 characters"
              className={field}
            />
            <label className="text-sm font-medium">Email</label>
            <input name="email" type="email" required placeholder="you@gmail.com" className={field} />
            <label className="text-sm font-medium">Verification code</label>
            <div className="flex gap-2">
              <input
                name="code"
                inputMode="numeric"
                placeholder="Sent after sign-up"
                disabled
                className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-400"
              />
              <span className="shrink-0 self-center text-xs text-zinc-500">Code arrives by email</span>
            </div>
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
          <form onSubmit={signIn} className="flex flex-col gap-3">
            <label className="text-sm font-medium">Email</label>
            <input name="email" type="email" required placeholder="you@gmail.com" className={field} />
            <label className="text-sm font-medium">Password</label>
            <input name="password" type="password" required className={field} />
            <button
              disabled={busy}
              className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {busy ? "Signing in…" : "Sign in"}
            </button>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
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
              <button onClick={() => { setMode("signup"); setError(null); }} className="font-semibold text-green-700 underline">
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button onClick={() => { setMode("signin"); setError(null); }} className="font-semibold text-green-700 underline">
                Sign in instead
              </button>
            </>
          )}
        </p>

        <p className="text-center text-xs text-zinc-400">
          Viewing and adding items works without signing in — an account is only needed to manage (delete, edit,
          reset).
        </p>
      </div>
    </main>
  );
}
