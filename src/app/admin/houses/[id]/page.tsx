import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { getAdminHouse } from "@/features/admin/detail";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";
import { ErrorState } from "@/features/admin/components/ErrorState";
import { requireAdmin } from "@/database/auth-server";
import AdminMembersPanel from "@/features/admin/components/AdminMembersPanel";
import AdminItemsPanel from "@/features/admin/components/AdminItemsPanel";
import AdminShoppingPanel from "@/features/admin/components/AdminShoppingPanel";
import AdminFavouritesRoutinePanel from "@/features/admin/components/AdminFavouritesRoutinePanel";
import AdminResetLinkButton from "@/features/admin/components/AdminResetLinkButton";

export default function AdminHouseDetailPage({ params }: PageProps<"/admin/houses/[id]">) {
  return (
    <Suspense fallback={<AdminTableSkeleton />}>
      {params.then(({ id }) => <HouseDetail id={id} />)}
    </Suspense>
  );
}

async function HouseDetail({ id }: { id: string }) {
  // Per-request data (session + timestamps); stop prerendering first.
  await connection();
  await requireAdmin();
  let data;
  try {
    data = await getAdminHouse(id);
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
          <Icon name="HOME" size={32} />
        </span>
        <h2 className="text-xl font-bold">House not found</h2>
        <p className="text-sm text-zinc-600">No house with that id exists.</p>
        <Link
          href="/admin/houses"
          className="text-sm font-semibold text-zinc-500 underline hover:text-zinc-700"
        >
          ← All houses
        </Link>
      </div>
    );
  }

  const { house, members, items, shopping, favourites, routine } = data;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold">{house.name}</h2>
          <p className="text-sm text-zinc-600">
            {members.length} {members.length === 1 ? "member" : "members"} · {items.length} active items · created{" "}
            {formatDate(house.createdAt)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AdminResetLinkButton houseId={house.id} houseName={house.name} />
          <a
            href={`/h/${house.inviteCode}`}
            className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-green-800 active:scale-95"
          >
            Open house →
          </a>
        </div>
      </header>

      <AdminMembersPanel houseId={house.id} members={members} />

      <AdminItemsPanel houseId={house.id} items={items} />

      <AdminShoppingPanel houseId={house.id} entries={shopping} />

      <AdminFavouritesRoutinePanel houseId={house.id} favourites={favourites} routine={routine} />

      <Link href="/admin/houses" className="text-sm font-semibold text-zinc-500 underline hover:text-zinc-700">
        ← All houses
      </Link>
    </div>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
