import { Suspense } from "react";
import { connection } from "next/server";
import { getAdminHouses } from "@/features/admin/queries";
import HousesTable from "@/features/admin/components/HousesTable";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";
import { ErrorState } from "@/features/admin/components/ErrorState";
import { requireAdmin } from "@/database/auth-server";

export default function AdminHousesPage() {
  return (
    <Suspense fallback={<AdminTableSkeleton />}>
      <Houses />
    </Suspense>
  );
}

async function Houses() {
  // Per-request data (session + timestamps); stop prerendering first.
  await connection();
  await requireAdmin();
  let houses;
  try {
    houses = await getAdminHouses();
  } catch (error) {
    return <ErrorState message={error instanceof Error ? error.message : "Something went wrong."} />;
  }
  return <HousesTable houses={houses} />;
}
