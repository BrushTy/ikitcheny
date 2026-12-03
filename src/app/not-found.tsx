"use client";

import Link from "next/link";
import { useEffect } from "react";
import { forgetHouse } from "@/features/household/components/YourHouses";
import AppHeader from "@/components/AppHeader";

/** Global 404 page. When a house link is dead (household deleted), the saved
 * "Your houses" shortcut for it is forgotten from this device. */
export default function NotFound() {
  // The 404 for /h/[code] means the household no longer exists — drop its
  // shortcut so the stale entry doesn't keep failing on the homepage.
  useEffect(() => {
    if (window.location.pathname.startsWith("/h/")) {
      const code = window.location.pathname.split("/h/")[1]?.split(/[/?]/)[0];
      if (code) forgetHouse(code);
    }
  }, []);

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-5 py-12 text-center">
        <p className="text-4xl">🔍</p>
        <h1 className="text-2xl font-bold">House not found</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Check the link or code — the house may have been deleted. (Its shortcut has been removed from this device.)
        </p>
        <Link
          href="/"
          className="mt-2 inline-flex items-center rounded-full bg-black px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 active:scale-95"
        >
          🏠 Back to home
        </Link>
      </main>
    </>
  );
}
