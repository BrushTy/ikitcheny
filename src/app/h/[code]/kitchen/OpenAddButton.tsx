"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Icon } from "@/components/icons";

/** "Add new stock" primary button: sets ?add=1 which opens the add modal in
 * the board (also linked from the home dashboard's quick actions). */
export function OpenAddButton({ label }: { label: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = new URLSearchParams(searchParams.toString());
  params.set("add", "1");
  return (
    <Link
      href={`${pathname}?${params.toString()}`}
      className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-green-700"
    >
      <Icon name="PLUS" size={15} /> {label}
    </Link>
  );
}
