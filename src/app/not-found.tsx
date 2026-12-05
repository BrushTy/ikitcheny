"use client";

import Link from "next/link";
import { useEffect } from "react";
import { forgetHouse } from "@/features/household/components/YourHouses";
import AppHeader from "@/components/layout/AppHeader";
import { Icon } from "@/components/ui/icons";
import AppFooter from "@/components/layout/AppFooter";
import { useT } from "@/i18n/client";
import Image from "next/image";

/** Global 404 page. Dead house links (/h/...) get the house-specific message
 * and drop the saved shortcut; everything else gets a generic "Page not
 * found". */
export default function NotFound() {
  const t = useT();
  // Reading the path from window.location (not usePathname) keeps the 404
  // render identical on server and client.
  const isHouseLink = typeof window !== "undefined" && window.location.pathname.startsWith("/h/");

  // The 404 for /h/[code] means the household no longer exists — drop its
  // shortcut so the stale entry doesn't keep failing on the homepage.
  useEffect(() => {
    if (window.location.pathname.startsWith("/h/")) {
      const code = window.location.pathname.split("/h/")[1]?.split(/[/?]/)[0];
      if (code) forgetHouse(code);
    }
  }, []);

  if (!isHouseLink) {
    return (
      <>
        <AppHeader />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 py-12 text-center">
          <Image
            src="/brand/ikitcheny-logo-512.png"
            alt=""
            width={120}
            height={120}
            className="h-[120px] w-[120px] drop-shadow-[0_8px_18px_rgba(74,46,31,0.22)]"
          />
          <h1 className="font-heading text-2xl font-semibold">{t("nf.title")}</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("nf.text")}</p>
          <Link
            href="/"
            className="mt-2 inline-flex items-center rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95"
          >
            <span className="inline-flex items-center gap-1.5"><Icon name="HOME" size={14} /> {t("nf.back")}</span>
          </Link>
        </main>
      <AppFooter account={false} />
      </>
    );
  }

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 py-12 text-center">
        <Image
          src="/brand/ikitcheny-logo-512.png"
          alt=""
          width={120}
          height={120}
          className="h-[120px] w-[120px] drop-shadow-[0_8px_18px_rgba(74,46,31,0.22)]"
        />
        <h1 className="font-heading text-2xl font-semibold">{t("nf.houseTitle")}</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {t("nf.houseText")}
        </p>
        <Link
          href="/"
          className="mt-2 inline-flex items-center rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95"
        >
            <span className="inline-flex items-center gap-1.5"><Icon name="HOME" size={14} /> {t("nf.back")}</span>
        </Link>
      </main>
      <AppFooter account={false} />
    </>
  );
}
