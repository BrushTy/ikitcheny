"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { useT } from "@/i18n/client";
import AppFooter from "@/components/layout/AppFooter";

/** Error boundary for house pages: server actions inside a house (adding,
 * editing, deleting items) surface here with a friendly recovery screen.
 * The house layout's header and sidebar stay around it. */
export default function HouseError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 py-12 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-[20px] bg-peach-soft text-terracotta">
          <Icon name="FRIDGE" size={32} />
        </span>
        <h1 className="font-heading text-2xl font-bold">{t("error.houseTitle")}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {t("error.houseText")}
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
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95 dark:bg-zinc-100 dark:text-zinc-800"
          >
            <Icon name="HOME" size={14} /> {t("error.home")}
          </Link>
        </div>
      </main>
      <AppFooter account={false} />
    </>
  );
}
