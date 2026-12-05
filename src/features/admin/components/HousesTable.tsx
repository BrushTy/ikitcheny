"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import type { AdminHouseRow } from "@/features/admin/queries";
import { adminCreateHouse, adminRenameHouse, adminDeleteHouse } from "@/features/admin/actions";
import { AdminActionForm } from "./AdminActionForm";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

/** Houses table with a name search, a "Create house" button, inline rename
 * and typed-name delete. Rows link to the house detail page. Scrolls
 * sideways inside its own container on narrow screens. */
export default function HousesTable({ houses }: { houses: AdminHouseRow[] }) {
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return houses;
    return houses.filter((house) => house.name.toLowerCase().includes(needle));
  }, [houses, query]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="house-search" className="sr-only">
          Search houses by name
        </label>
        <input
          id="house-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by house name…"
          className="w-full flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm dark:bg-zinc-100"
        />
        <button
          type="button"
          onClick={() => setCreating((value) => !value)}
          className="shrink-0 rounded-full bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95"
        >
          {creating ? "Close" : "+ Create house"}
        </button>
      </div>

      {creating && (
        <AdminActionForm
          action={adminCreateHouse}
          className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100"
          successText="House created."
        >
          {({ pending, result }) => (
            <>
              <p className="text-sm font-semibold uppercase tracking-wider text-green-700">Create a house</p>
              <label htmlFor="create-name" className="text-sm font-medium">
                House name
              </label>
              <input
                id="create-name"
                name="name"
                maxLength={60}
                required
                placeholder="e.g. Test House"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
              />
              <label htmlFor="create-owner" className="mt-1 text-sm font-medium">
                Main owner (existing account email)
              </label>
              <input
                id="create-owner"
                name="ownerEmail"
                type="email"
                required
                list="admin-user-emails"
                placeholder="owner@example.com"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
              />
              <datalist id="admin-user-emails">
                {houses.map((house) => (
                  <option key={house.id} value={house.mainOwner ?? ""} />
                ))}
              </datalist>
              <button
                type="submit"
                disabled={pending || Boolean(result?.ok)}
                className="rounded-full bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
              >
                {pending ? "Creating…" : "Create house"}
              </button>
            </>
          )}
        </AdminActionForm>
      )}

      {filtered.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-sm text-zinc-500 shadow-sm dark:bg-zinc-100">
          {houses.length === 0 ? "No houses yet." : `No houses match “${query.trim()}”.`}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-zinc-100">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-200">
                <th className="px-4 py-3 font-semibold">House</th>
                <th className="px-4 py-3 font-semibold">Main owner</th>
                <th className="px-4 py-3 font-semibold">Members</th>
                <th className="px-4 py-3 font-semibold">Active items</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold">Manage</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((house) => (
                <tr key={house.id} className="border-b border-zinc-100 last:border-0 dark:border-zinc-200">
                  <td className="px-4 py-3 font-medium">
                    {editingId === house.id ? (
                      <AdminActionForm
                        action={adminRenameHouse}
                        className="flex items-center gap-1"
                        successText="Renamed."
                      >
                        {({ pending, result }) => (
                          <>
                            <input type="hidden" name="houseId" value={house.id} />
                            <input
                              name="name"
                              defaultValue={house.name}
                              maxLength={60}
                              className="w-36 rounded-lg border border-zinc-300 px-2 py-1 text-sm dark:bg-transparent"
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
                        <Link href={`/admin/houses/${house.id}`} className="text-green-700 underline underline-offset-2">
                          {house.name}
                        </Link>
                        <button
                          onClick={() => setEditingId(house.id)}
                          aria-label={`Rename ${house.name}`}
                          className="ml-1.5 grid h-6 w-6 place-items-center rounded text-zinc-400 hover:text-zinc-600"
                          title="Rename house"
                        >
                          <Icon name="EDIT" size={14} />
                        </button>
                      </>
                    )}
                  </td>
                  <td className="max-w-40 truncate px-4 py-3 text-zinc-600">{house.mainOwner ?? "—"}</td>
                  <td className="px-4 py-3 text-zinc-600">{house.memberCount}</td>
                  <td className="px-4 py-3 text-zinc-600">{house.activeItemCount}</td>
                  <td className="px-4 py-3 text-zinc-600">{formatDate(house.createdAt)}</td>
                  <td className="px-4 py-3">
                    <ConfirmDeleteDialog
                      triggerLabel="Delete"
                      title="Delete this house?"
                      description={`This permanently deletes “${house.name}” and everything in it.`}
                      counts={[
                        { label: "members", count: house.memberCount },
                        { label: "active items", count: house.activeItemCount },
                      ]}
                      typedName={house.name}
                      action={adminDeleteHouse}
                      hiddenFields={{ houseId: house.id }}
                    />
                  </td>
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
