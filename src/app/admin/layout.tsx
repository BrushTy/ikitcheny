import type { Metadata } from "next";
import { connection } from "next/server";
import AppHeader from "@/components/layout/AppHeader";
import AdminNav from "@/features/admin/components/AdminNav";
import { PublicAppFooter } from "@/components/layout/PublicAppFooter";
import { isAdmin, requireAdmin } from "@/database/auth-server";

// Keep every admin page out of search engines, and give the tab a generic
// title for non-admins: they get a 404 and shouldn't see "Admin" in the tab.
// (metadata + generateMetadata can't both be exported, so robots lives here.)
export async function generateMetadata(): Promise<Metadata> {
  // The session read only makes sense per request; stop prerendering first.
  await connection();
  const admin = await isAdmin();
  return { title: admin ? "Admin · iKitcheny" : "iKitcheny", robots: { index: false, follow: false } };
}

/** Shared shell for /admin/*. requireAdmin() runs on the server for every
 * page in this segment (pages call it again inside Suspense too, so the
 * guard covers streamed content as well). Non-admins get a 404. */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await connection();
  await requireAdmin();
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 lg:px-8">
        <header>
          <h1 className="text-2xl font-bold">Developer admin</h1>
          <p className="mt-1 text-sm text-zinc-600">Manage all iKitcheny users and houses. Changes are live.</p>
        </header>
        <AdminNav />
        {children}
      </main>
      <PublicAppFooter />
    </>
  );
}
