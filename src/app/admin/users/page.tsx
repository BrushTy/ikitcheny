import { Suspense } from "react";
import { connection } from "next/server";
import { getAdminUsers } from "@/features/admin/queries";
import UsersTable from "@/features/admin/components/UsersTable";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";
import { ErrorState } from "@/features/admin/components/ErrorState";
import { requireAdmin, isProtectedFromDelete } from "@/database/auth-server";

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<AdminTableSkeleton />}>
      <Users />
    </Suspense>
  );
}

async function Users() {
  // Per-request data (session + timestamps); stop prerendering first.
  await connection();
  const admin = await requireAdmin();
  let users;
  try {
    users = await getAdminUsers();
  } catch (error) {
    return <ErrorState message={error instanceof Error ? error.message : "Something went wrong."} />;
  }
  return <UsersTable users={users.map((user) => ({ ...user, canDelete: !isProtectedFromDelete(user, admin) }))} />;
}
