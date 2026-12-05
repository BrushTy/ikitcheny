"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import AppHeader from "@/components/layout/AppHeader";
import { useT } from "@/i18n/client";
import AppFooter from "@/components/layout/AppFooter";

/** Root error boundary: catches any unhandled server component or action
 * error and shows a friendly recovery screen instead of a crash page. */
export default function RootError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 py-12 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-[20px] bg-peach-soft text-terracotta">
        <Icon name="CHEF" size={32} />
      </span>
      <h1 className="text-2xl font-bold">{t("error.title")}</h1>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {t("error.text")}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <button
          onClick={reset}
          className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95"
        >
          {t("common.tryAgain")}
        </button>
        <Link
          href="/"
          className="inline-flex items-center rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95 dark:bg-zinc-100 dark:text-zinc-800"
        >
          <Icon name="HOME" size={16} /> {t("error.home")}
        </Link>
      </div>
    </main>
    <AppFooter account={false} />
    </>
  );
}
