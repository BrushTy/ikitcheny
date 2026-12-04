"use client";

import Link from "next/link";
import AppHeader from "@/components/AppHeader";
import AppFooter from "@/components/AppFooter";

/** Root error boundary: catches any unhandled server component or action
 * error and shows a friendly recovery screen instead of a crash page. */
export default function RootError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 py-12 text-center">
      <p className="text-4xl">🍳</p>
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        That action didn&apos;t go through. Your kitchen data is safe — try again.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <button
          onClick={reset}
          className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95"
        >
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex items-center rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95 dark:bg-zinc-100 dark:text-zinc-800"
        >
          🏠 Home
        </Link>
      </div>
    </main>
    <AppFooter account={false} />
    </>
  );
}
