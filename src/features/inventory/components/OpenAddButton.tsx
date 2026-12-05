"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { useT } from "@/i18n/client";

/** Header actions for My kitchen: "Add new stock" (primary, sets ?add=1 —
 * the board opens the modal on mount and whenever the param appears) and
 * "Scan groceries" (secondary, sets ?scan=1). The Scan button shows from lg
 * up only: smaller screens have the floating Scan button instead, and both
 * side by side were wider than a phone, which pushed the bottom nav off. */
export function OpenAddButton({ label }: { label: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useT();

  function hrefWith(key: string): string {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, "1");
    return `${pathname}?${params.toString()}`;
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <Link
        href={hrefWith("scan")}
        className="hidden items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-xs font-extrabold text-zinc-800 transition hover:bg-zinc-100 hover:text-terracotta lg:inline-flex dark:text-zinc-800"
      >
        <Icon name="SCAN" size={15} /> {t("kitchen.scanGroceries")}
      </Link>
      <Link
        id="kitchen-add-trigger"
        href={hrefWith("add")}
        className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-green-700"
      >
        <Icon name="PLUS" size={15} /> {label}
      </Link>
    </div>
  );
}
