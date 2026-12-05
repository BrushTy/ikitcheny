"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useT } from "@/i18n/client";
import { useLinkStatus } from "next/link";

/** Slim top progress bar shown while a house navigation is pending (only
 * after ~150ms so fast transitions never flash). Fixed-size, always rendered
 * (opacity only) so it never shifts layout. */
export function TopProgress() {
  const t = useT();
  const pathname = usePathname();
  const [key, setKey] = useState(0);
  // The navigation (by key) whose 150ms delay has passed.
  const [shownKey, setShownKey] = useState(-1);

  // Any <Link> in this subtree reports pending via context; track one global
  // pending flag through a custom event set by NavPendingMarker.
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    function onStart() {
      setPendingCount((n) => n + 1);
      setKey((k) => k + 1);
    }
    function onEnd() {
      setPendingCount((n) => Math.max(0, n - 1));
    }
    window.addEventListener("ikitcheny:nav-start", onStart);
    window.addEventListener("ikitcheny:nav-end", onEnd);
    return () => {
      window.removeEventListener("ikitcheny:nav-start", onStart);
      window.removeEventListener("ikitcheny:nav-end", onEnd);
    };
  }, []);

  // Route changed → navigation finished. Reset while rendering (React's
  // "adjust state when a prop changes" pattern) instead of in an effect.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setPendingCount(0);
  }

  // Only show the bar once a navigation has been pending for 150ms.
  useEffect(() => {
    if (pendingCount === 0) return;
    const timer = setTimeout(() => setShownKey(key), 150);
    return () => clearTimeout(timer);
  }, [pendingCount, key]);

  const visible = pendingCount > 0 && shownKey === key;
  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label={t("common.loadingPage")}
      className="fixed inset-x-0 top-0 z-[70] h-[3px] overflow-hidden"
      key={key}
    >
      <span className="animate-progress-slide block h-full w-1/3 rounded-full bg-terracotta" />
    </div>
  );
}

/** Place inside a <Link>: reports pending via window events for TopProgress. */
export function NavPendingMarker() {
  const { pending } = useLinkStatus();
  useEffect(() => {
    if (pending) {
      window.dispatchEvent(new CustomEvent("ikitcheny:nav-start"));
      return () => {
        window.dispatchEvent(new CustomEvent("ikitcheny:nav-end"));
      };
    }
  }, [pending]);
  return null;
}
