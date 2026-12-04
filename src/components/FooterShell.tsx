"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";

/** Inner wrapper of the footer body. On house pages the desktop sidebar is
 * fixed and 240px wide (page content offsets with lg:pl-60); the footer
 * needs the same offset so it isn't hidden underneath. usePathname() is
 * runtime-only, so this streams in inside Suspense; the fallback (used
 * while prerendering) renders the same content without the offset. */
export default function FooterShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div>{children}</div>}>
      <FooterOffset>{children}</FooterOffset>
    </Suspense>
  );
}

function FooterOffset({ children }: { children: React.ReactNode }) {
  const inHouse = usePathname().startsWith("/h/");
  return <div className={inHouse ? "lg:pl-60" : ""}>{children}</div>;
}
