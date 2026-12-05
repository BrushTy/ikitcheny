import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { getAdminUser, getAdminHouses } from "@/features/admin/queries";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";
import { ErrorState } from "@/features/admin/components/ErrorState";
import { requireAdmin, isProtectedFromDelete } from "@/database/auth-server";
import AdminUserManagePanel from "@/features/admin/components/AdminUserManagePanel";
import AdminAddUserToHousePanel from "@/features/admin/components/AdminAddUserToHousePanel";

export default function AdminUserDetailPage({ params }: PageProps<"/admin/users/[id]">) {
  return (
    <Suspense fallback={<AdminTableSkeleton />}>
      {params.then(({ id }) => <UserDetail id={id} />)}
    </Suspense>
  );
}

async function UserDetail({ id }: { id: string }) {
  // Per-request data (session + timestamps); stop prerendering first.
  await connection();
  const admin = await requireAdmin();
  let data;
  try {
    data = await getAdminUser(id);
  } catch (error) {
    return <ErrorState message={error instanceof Error ? error.message : "Something went wrong."} />;
  }
  // notFound() can't be used here: this component streams inside Suspense,
  // so a runtime notFound() would render a blank area. Show an explicit
  // not-found card inside the admin layout instead.
  if (!data) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-white p-8 text-center shadow-sm dark:bg-zinc-100">
        <span className="grid h-16 w-16 place-items-center rounded-[20px] bg-peach-soft text-terracotta">
          <Icon name="SEARCH" size={32} />
        </span>
        <h2 className="text-xl font-bold">User not found</h2>
        <p className="text-sm text-zinc-600">No account with that id exists.</p>
        <Link
          href="/admin/users"
          className="text-sm font-semibold text-zinc-500 underline hover:text-zinc-700"
        >
          ← All users
        </Link>
      </div>
    );
  }

  const { user, houses } = data;
  const memberHouseIds = new Set(houses.map((house) => house.id));
  let allHouses: { id: string; name: string }[] = [];
  try {
    allHouses = (await getAdminHouses())
      .filter((house) => !memberHouseIds.has(house.id))
      .map((house) => ({ id: house.id, name: house.name }));
  } catch {
    // The add-to-house panel just won't offer options.
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
        <p className="text-xs text-zinc-500">
          Signs in with {user.provider === "google" ? "Google" : "email and password"} · joined{" "}
          {formatDate(user.createdAt)} · last seen {formatDate(user.lastSignInAt)}
        </p>
      </div>

      <AdminUserManagePanel
        userId={user.id}
        userName={user.name}
        userEmail={user.email}
        canDelete={!isProtectedFromDelete(user, admin)}
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Houses ({houses.length})</h2>
        {houses.length === 0 ? (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-zinc-500 shadow-sm dark:bg-zinc-100">
            This user isn&apos;t in any houses.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {houses.map((house) => (
              <li
                key={house.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100"
              >
                <Link
                  href={`/admin/houses/${house.id}`}
                  className="min-w-0 flex-1 truncate font-medium text-green-700 underline underline-offset-2"
                >
                  {house.name}
                </Link>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    house.role === "owner"
                      ? "bg-green-100 text-green-800 dark:bg-zinc-100"
                      : "bg-zinc-100 text-zinc-600 dark:bg-zinc-200"
                  }`}
                >
                  {house.role === "owner" ? "Owner" : "Member"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
          Add this user to a house
        </h2>
        <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
          {allHouses.length === 0 ? (
            <p className="text-center text-sm text-zinc-500">
              This user is already in every house, or there are no houses yet.
            </p>
          ) : (
            <AdminAddUserToHousePanel userEmail={user.email} houses={allHouses} />
          )}
        </div>
        <p className="text-xs text-zinc-400">
          Roles and removal are managed from each house&apos;s detail page.
        </p>
      </section>

      <Link href="/admin/users" className="text-sm font-semibold text-zinc-500 underline hover:text-zinc-700">
        ← All users
      </Link>
    </div>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
