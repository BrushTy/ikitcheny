"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { AdminHouseRow } from "@/features/admin/queries";

/** Houses table with a name search box. Rows link to the house detail page.
 * Scrolls sideways inside its own container on narrow screens. */
export default function HousesTable({ houses }: { houses: AdminHouseRow[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return houses;
    return houses.filter((house) => house.name.toLowerCase().includes(needle));
  }, [houses, query]);

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="house-search" className="sr-only">
        Search houses by name
      </label>
      <input
        id="house-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search by house name…"
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm dark:bg-zinc-100"
      />

      {filtered.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-zinc-500 shadow-sm dark:bg-zinc-100">
          {houses.length === 0 ? "No houses yet." : `No houses match “${query.trim()}”.`}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-zinc-100">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-200">
                <th className="px-4 py-3 font-semibold">House</th>
                <th className="px-4 py-3 font-semibold">Main owner</th>
                <th className="px-4 py-3 font-semibold">Members</th>
                <th className="px-4 py-3 font-semibold">Active items</th>
                <th className="px-4 py-3 font-semibold">Created</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((house) => (
                <tr key={house.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-200">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/admin/houses/${house.id}`} className="text-green-700 underline underline-offset-2">
                      {house.name}
                    </Link>
                  </td>
                  <td className="max-w-40 truncate px-4 py-3 text-zinc-600">{house.mainOwner ?? "—"}</td>
                  <td className="px-4 py-3 text-zinc-600">{house.memberCount}</td>
                  <td className="px-4 py-3 text-zinc-600">{house.activeItemCount}</td>
                  <td className="px-4 py-3 text-zinc-600">{formatDate(house.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-zinc-400">
        {filtered.length} of {houses.length} houses
      </p>
    </div>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
