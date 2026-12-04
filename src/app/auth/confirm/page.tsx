import { Suspense } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";

const errorText =
  "This confirmation link has expired or was already used. If you already confirmed, sign in with your password. Otherwise, sign up again to get a new link.";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Email confirmation landing page: shows a button instead of verifying
 * immediately, so email-client link prefetching can't use up the one-time
 * token before the user clicks. The shell prerenders statically; the
 * param-dependent content suspends inside Suspense. */
export default function ConfirmEmailPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<ConfirmFallback />}>
      <ConfirmContent searchParams={searchParams} />
    </Suspense>
  );
}

function ConfirmFallback() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="mt-2 text-3xl font-bold">Confirm your email</h1>
        <p className="mt-2 text-sm text-zinc-600">Click the button to finish signing up.</p>
      </div>
    </main>
  );
}

async function ConfirmContent({ searchParams }: Props) {
  const params = await searchParams;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : null;
  const type = typeof params.type === "string" ? params.type : null;
  // Only allow same-site paths: "/foo" is fine, but "//evil.com" or "/\..."
  // would turn this into an open redirect.
  const rawNext = typeof params.next === "string" ? params.next : "/";
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/\\") ? rawNext : "/";

  const invalid = !tokenHash || !type;
  const isRecovery = type === "recovery";

  if (invalid) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-[20px] bg-peach-soft text-terracotta">
          <Icon name="MAIL" size={32} />
        </span>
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
        <h1 className="mt-2 text-3xl font-bold">
          {isRecovery ? "Reset your password" : "Confirm your email"}
        </h1>
        <p className="mt-2 text-sm text-zinc-600">
          {isRecovery ? "Click the button to choose a new password." : "Click the button to finish signing up."}
        </p>
      </div>
      <form action="/auth/confirm/verify" method="POST" className="rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value={next} />
        <button className="w-full rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60">
          {isRecovery ? "Continue" : "Confirm my email"}
        </button>
      </form>
    </main>
  );
}
