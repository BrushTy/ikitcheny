import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import AdminNav from "@/features/admin/components/AdminNav";
import { requireAdmin } from "@/database/auth-server";

// Keep every admin page out of search engines.
export const metadata: Metadata = {
  title: "Admin · iKitcheny",
  robots: { index: false, follow: false },
};

/** Shared shell for /admin/*. requireAdmin() runs on the server for every
 * page in this segment (pages call it again inside Suspense too, so the
 * guard covers streamed content as well). Non-admins get a 404. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 lg:px-8">
        <header>
          <h1 className="text-2xl font-bold">Developer admin</h1>
          <p className="mt-1 text-sm text-zinc-600">Read-only view of all iKitcheny data.</p>
        </header>
        <AdminNav />
        {children}
      </main>
    </>
  );
}
