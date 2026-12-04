"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";

/** Footer route switch: house pages and admin render the slim
 * HouseSlimFooter from their own layouts, so the full AppFooter (passed in
 * as server-rendered children) only mounts on public pages. usePathname is
 * runtime-only, so it streams inside Suspense (the prerender fallback keeps
 * the footer, matching public pages). */
export function AppFooterSwitch({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<>{children}</>}>
      <Switch>{children}</Switch>
    </Suspense>
  );
}

function Switch({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/h/") || pathname.startsWith("/admin")) return null;
  return <>{children}</>;
}
