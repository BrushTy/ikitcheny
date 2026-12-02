"use client";

import Link from "next/link";

const errorText =
  "This confirmation link has expired or was already used. If you already confirmed, sign in with your password. Otherwise, sign up again to get a new link.";

/** Read the confirmation params from the URL. This component is client-only
 * ("use client" is inherited from the app root), so window is available at
 * first render and no effect is needed. */
function readParams() {
  // During build-time prerender there is no window; use safe defaults so the
  // page exports cleanly and the client render reads the real params.
  if (typeof window === "undefined") {
    return { tokenHash: null, type: null, next: "/", invalid: false };
  }
  const params = new URLSearchParams(window.location.search);
  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  // Only allow same-site paths: "/foo" is fine, but "//evil.com" or "/\..."
  // would turn this into an open redirect.
  const rawNext = params.get("next") ?? "/";
  return {
    tokenHash,
    type,
    next: rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\") ? rawNext : "/",
    invalid: !tokenHash || !type,
  };
}

/** Email confirmation landing page: shows a button instead of verifying
 * immediately, so email-client link prefetching can't use up the one-time
 * token before the user clicks. */
export default function ConfirmEmailPage() {
  const { tokenHash, type, next, invalid } = readParams();

  if (invalid) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12 text-center">
        <p className="text-4xl">✉️</p>
        <h1 className="text-2xl font-bold">Can&apos;t confirm your email</h1>
        <p className="text-sm text-red-800">{errorText}</p>
        <Link href="/login" className="mt-2 text-sm font-semibold text-green-700 underline">
          Back to sign in
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="mt-2 text-3xl font-bold">Confirm your email</h1>
        <p className="mt-2 text-sm text-zinc-600">Click the button to finish signing up.</p>
      </div>
      <form action="/auth/confirm/verify" method="POST" className="rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
        <input type="hidden" name="token_hash" value={tokenHash ?? ""} />
        <input type="hidden" name="type" value={type ?? ""} />
        <input type="hidden" name="next" value={next} />
        <button className="w-full rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60">
          Confirm my email
        </button>
      </form>
    </main>
  );
}
