"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { AdminUserRow } from "@/features/admin/queries";

/** Users table with a name/email search box. Rows link to the user detail
 * page. Scrolls sideways inside its own container on narrow screens. */
export default function UsersTable({ users }: { users: AdminUserRow[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return users;
    return users.filter(
      (user) => user.name.toLowerCase().includes(needle) || user.email.toLowerCase().includes(needle),
    );
  }, [users, query]);

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor="user-search" className="sr-only">
        Search users by name or email
      </label>
      <input
        id="user-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search by name or email…"
        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm dark:bg-zinc-100"
      />

      {filtered.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-zinc-500 shadow-sm dark:bg-zinc-100">
          {users.length === 0 ? "No users yet." : `No users match “${query.trim()}”.`}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-zinc-100">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-200">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Sign-in</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold">Last sign-in</th>
                <th className="px-4 py-3 font-semibold">Houses</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-200">
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/admin/users/${user.id}`} className="text-green-700 underline underline-offset-2">
                      {user.name}
                    </Link>
                  </td>
                  <td className="max-w-52 truncate px-4 py-3 text-zinc-600">{user.email}</td>
                  <td className="px-4 py-3 text-zinc-600">{user.provider === "google" ? "Google" : "Email"}</td>
                  <td className="px-4 py-3 text-zinc-600">{formatDate(user.createdAt)}</td>
                  <td className="px-4 py-3 text-zinc-600">{formatDate(user.lastSignInAt)}</td>
                  <td className="px-4 py-3 text-zinc-600">{user.houseCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-zinc-400">
        {filtered.length} of {users.length} users
      </p>
    </div>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
