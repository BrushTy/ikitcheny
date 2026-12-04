import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { getAdminOverview } from "@/features/admin/detail";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";
import { ErrorState } from "@/features/admin/components/ErrorState";
import { requireAdmin } from "@/database/auth-server";

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<AdminTableSkeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  // The overview computes a 7-day cutoff from data timestamps; declare the
  // request connection first so prerendering stops here.
  await connection();
  await requireAdmin();
  let data;
  try {
    data = await getAdminOverview();
  } catch (error) {
    return <ErrorState message={error instanceof Error ? error.message : "Something went wrong."} />;
  }

  const cards = [
    { label: "Total users", value: data.totalUsers },
    { label: "Total houses", value: data.totalHouses },
    { label: "Active items", value: data.activeItems },
    { label: "Items eaten", value: data.eatenItems },
    { label: "Items thrown away", value: data.wastedItems },
    { label: "Shopping list entries", value: data.shoppingEntries },
    { label: "Favourite meals", value: data.favourites },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="flex flex-col gap-1 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
            <span className="text-2xl font-bold leading-tight">{card.value}</span>
            <span className="text-xs font-medium text-zinc-500">{card.label}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/admin/users"
          className="flex items-center justify-between rounded-2xl bg-green-50 p-4 shadow-sm transition hover:bg-green-100 dark:bg-zinc-100"
        >
          <span>
            <span className="block text-xl font-bold">{data.newUsers}</span>
            <span className="text-xs font-medium text-zinc-500">New users in the last 7 days</span>
          </span>
          <span aria-hidden="true" className="text-lg">
            →
          </span>
        </Link>
        <Link
          href="/admin/houses"
          className="flex items-center justify-between rounded-2xl bg-sky-50 p-4 shadow-sm transition hover:bg-sky-100 dark:bg-zinc-100"
        >
          <span>
            <span className="block text-xl font-bold">{data.newHouses}</span>
            <span className="text-xs font-medium text-zinc-500">New houses in the last 7 days</span>
          </span>
          <span aria-hidden="true" className="text-lg">
            →
          </span>
        </Link>
      </div>
    </div>
  );
}
