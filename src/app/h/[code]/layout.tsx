import { Suspense } from "react";
import { notFound } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import AppSidebar from "@/components/AppSidebar";
import { SkeletonLine } from "@/components/Skeleton";
import { getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";

/** Shared shell for every house page (/h/[code]/*): sticky header plus the
 * house sidebar (desktop column / phone drawer). The header and page content
 * render immediately; the sidebar — including reading the URL's code from
 * params — streams inside Suspense so navigations stay instant. The lg:pl-60
 * wrapper reserves the sidebar's column for the page content. */
export default function HouseLayout({
  children,
  params,
}: LayoutProps<"/h/[code]">) {
  return (
    <>
      <AppHeader showSidebarToggle />
      <Suspense fallback={<SidebarSkeleton />}>
        <HouseSidebar params={params} />
      </Suspense>
      <div className="lg:pl-60">{children}</div>
    </>
  );
}

/** Loads the house name and the viewer's role. Unknown codes keep the
 * existing notFound() behaviour. */
async function HouseSidebar({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const household = await getHousehold(code);
  if (!household) notFound();

  const user = await getSignedInUser();
  const role = user ? await getMembership(household.id, user.id) : null;

  return <AppSidebar house={{ code, name: household.name, isOwner: role === "owner" }} />;
}

/** Sidebar-shaped placeholder (no links) shown while the house data streams
 * in, matching the real sidebar's desktop column and phone drawer. */
function SidebarSkeleton() {
  return (
    <>
      {/* Desktop placeholder column */}
      <aside
        aria-hidden="true"
        className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-zinc-200 bg-[var(--background)] px-3 pb-5 pt-24 lg:flex dark:border-zinc-200"
      >
        <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
          {[112, 96, 104, 88, 72].map((width, i) => (
            <SkeletonLine
              key={i}
              className={`h-9 rounded-lg ${i === 0 ? "bg-green-100 dark:bg-green-100" : ""}`}
              style={{ width }}
            />
          ))}
        </div>
        <div className="border-t border-zinc-200 pt-3 dark:border-zinc-200">
          <SkeletonLine className="h-3 w-24" />
          <SkeletonLine className="mt-2 h-9 rounded-lg" />
        </div>
      </aside>
      {/* Phone drawer placeholder (closed, same position as the real one) */}
      <aside
        aria-hidden="true"
        className="fixed inset-y-0 left-0 z-50 hidden w-64 flex-col gap-2 bg-[var(--background)] px-3 pb-5 pt-4 shadow-xl transition-transform duration-200 -translate-x-full lg:hidden"
      >
        <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
          {[112, 96, 104, 88, 72].map((width, i) => (
            <SkeletonLine
              key={i}
              className={`h-9 rounded-lg ${i === 0 ? "bg-green-100 dark:bg-green-100" : ""}`}
              style={{ width }}
            />
          ))}
        </div>
      </aside>
    </>
  );
}
