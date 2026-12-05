"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import type { AdminUserRow } from "@/features/admin/queries";
import { adminUpdateUserName, adminDeleteUser } from "@/features/admin/actions";
import { AdminActionForm } from "./AdminActionForm";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

/** Users table with a name/email search box, inline display-name editing and
 * account deletion (typed-name confirmation). Rows link to the user detail
 * page. Scrolls sideways inside its own container on narrow screens. */
export default function UsersTable({ users }: { users: AdminUserRow[] }) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const router = useRouter();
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
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-200">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Sign-in</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold">Last sign-in</th>
                <th className="px-4 py-3 font-semibold">Houses</th>
                <th className="px-4 py-3 font-semibold">Manage</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-200">
                  <td className="px-4 py-3 font-medium">
                    {editingId === user.id ? (
                      <AdminActionForm
                        action={adminUpdateUserName}
                        className="flex items-center gap-1"
                        successText="Name saved."
                        onSuccess={() => {
                          setEditingId(null);
                          // revalidatePath alone can leave the streamed row
                          // stale; a router refresh fetches the new name now.
                          router.refresh();
                        }}
                      >
                        {({ pending, result }) => (
                          <>
                            <input
                              name="userId"
                              type="hidden"
                              value={user.id}
                            />
                            <input
                              name="name"
                              defaultValue={user.name}
                              maxLength={60}
                              className="w-32 rounded-lg border border-zinc-300 px-2 py-1 text-sm dark:bg-transparent"
                            />
                            <button
                              type="submit"
                              disabled={pending || Boolean(result?.ok)}
                              className="rounded-full bg-green-700 px-2 py-1 text-xs font-semibold text-white disabled:opacity-60"
                            >
                              {pending ? "…" : "Save"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="grid h-7 w-7 place-items-center rounded-lg text-zinc-500"
                            >
                              <Icon name="X" size={14} />
                            </button>
                          </>
                        )}
                      </AdminActionForm>
                    ) : (
                      <>
                        <Link href={`/admin/users/${user.id}`} className="text-green-700 underline underline-offset-2">
                          {user.name}
                        </Link>
                        <button
                          onClick={() => setEditingId(user.id)}
                          aria-label={`Edit name of ${user.name}`}
                          className="ml-1.5 grid h-6 w-6 place-items-center rounded text-zinc-400 hover:text-zinc-600"
                          title="Edit display name"
                        >
                          <Icon name="EDIT" size={14} />
                        </button>
                      </>
                    )}
                  </td>
                  <td className="max-w-52 truncate px-4 py-3 text-zinc-600">{user.email}</td>
                  <td className="px-4 py-3 text-zinc-600">{user.provider === "google" ? "Google" : "Email"}</td>
                  <td className="px-4 py-3 text-zinc-600">{formatDate(user.createdAt)}</td>
                  <td className="px-4 py-3 text-zinc-600">{formatDate(user.lastSignInAt)}</td>
                  <td className="px-4 py-3 text-zinc-600">{user.houseCount}</td>
                  <td className="px-4 py-3">
                    {user.canDelete === false ? null : (
                      <ConfirmDeleteDialog
                        triggerLabel="Delete"
                        title="Delete this account?"
                        description={`This permanently deletes the account ${user.email} and removes all of its house memberships.`}
                        typedName={user.name}
                        action={adminDeleteUser}
                        hiddenFields={{ userId: user.id }}
                      />
                    )}
                  </td>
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
