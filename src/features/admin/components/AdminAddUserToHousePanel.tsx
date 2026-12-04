"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { adminAddMember } from "@/features/admin/actions";
import { AdminActionForm } from "./AdminActionForm";

/** "Add to a house" form on the user detail page: search houses, pick role,
 * add. Adding the user to a house they're already in is refused server-side. */
export default function AdminAddUserToHousePanel({
  userEmail,
  houses,
}: {
  userEmail: string;
  houses: { id: string; name: string }[];
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return houses;
    return houses.filter((house) => house.name.toLowerCase().includes(needle));
  }, [houses, query]);

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="house-pick-search" className="sr-only">
        Filter houses
      </label>
      <input
        id="house-pick-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Filter houses…"
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:bg-zinc-100"
      />
      <ul className="flex flex-col gap-2">
        {filtered.length === 0 && <p className="text-sm text-zinc-500">No houses match.</p>}
        {filtered.map((house) => (
          <li key={house.id} className="rounded-xl border border-zinc-200 p-3 dark:border-zinc-200">
            <p className="font-medium">{house.name}</p>
            <AdminActionForm action={adminAddMember} className="mt-2 flex flex-wrap items-center gap-2" successText="Added.">
              {({ pending, result }) => (
                <>
                  <input type="hidden" name="houseId" value={house.id} />
                  <input type="hidden" name="email" value={userEmail} />
                  <select
                    name="role"
                    defaultValue="member"
                    className="rounded-lg border border-zinc-300 px-2 py-1.5 text-xs dark:bg-transparent"
                  >
                    <option value="member">Member</option>
                    <option value="owner">Owner</option>
                  </select>
                  <button
                    type="submit"
                    disabled={pending || Boolean(result?.ok)}
                    className="rounded-full bg-green-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {pending ? "Adding…" : "Add to this house"}
                  </button>
                  <Link
                    href={`/admin/houses/${house.id}`}
                    className="text-xs font-semibold text-zinc-500 underline"
                  >
                    open
                  </Link>
                </>
              )}
            </AdminActionForm>
          </li>
        ))}
      </ul>
    </div>
  );
}
