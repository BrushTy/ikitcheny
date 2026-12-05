"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Scrolls the window to the top whenever the route changes (after the
 * transition starts), so navigating from a long page never opens the next
 * one scrolled down. Respects prefers-reduced-motion (instant jump). */
export function ScrollToTopOnChange() {
  const pathname = usePathname();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}
