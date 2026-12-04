import { Suspense } from "react";
import { notFound } from "next/navigation";
import AppSidebar from "@/components/AppSidebar";
import { HouseTopbar } from "@/components/HouseTopbar";
import { HouseBottomNav } from "@/components/HouseBottomNav";
import { ToastProvider } from "@/components/Toast";
import { SkeletonLine } from "@/components/Skeleton";
import { getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";
import { getMyHouseholds } from "@/features/household/actions";

/** Showcase-style shell for every house page (/h/[code]/*): fixed sidebar on
 * desktop, top bar with breadcrumb + house switcher, and a phone bottom nav
 * with a "More" sheet. Everything house-specific streams inside Suspense so
 * navigations stay instant. */
export default function HouseLayout({
  children,
  params,
}: LayoutProps<"/h/[code]">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <HouseShell params={params}>{children}</HouseShell>
    </Suspense>
  );
}

async function HouseShell({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const household = await getHousehold(code);
  if (!household) notFound();

  const user = await getSignedInUser();
  const role = user ? await getMembership(household.id, user.id) : null;
  const isOwner = role === "owner";

  let myHouses: { code: string; name: string; isCurrent: boolean }[] = [];
  try {
    myHouses = (await getMyHouseholds()).map((house) => ({
      code: house.code,
      name: house.name,
      isCurrent: house.code === code,
    }));
    // Guests see at least the current house in the switcher.
    if (!myHouses.some((house) => house.isCurrent)) {
      myHouses = [{ code, name: household.name, isCurrent: true }, ...myHouses];
    }
  } catch {
    myHouses = [{ code, name: household.name, isCurrent: true }];
  }

  return (
    <ToastProvider>
      <AppSidebar house={{ code, name: household.name, isOwner }} />
      <div className="lg:pl-[250px] max-[780px]:pb-[76px]">
        <HouseTopbar current={{ code, name: household.name }} houses={myHouses} />
        {children}
      </div>
      <HouseBottomNav code={code} isOwner={isOwner} houseName={household.name} />

    </ToastProvider>
  );
}

/** Shell-shaped placeholder shown while the house data streams in. */
function ShellSkeleton() {
  return (
    <div className="lg:pl-[250px] max-[780px]:pb-[76px]">
      <div className="border-b border-zinc-200 bg-cream/95">
        <div className="mx-auto flex h-[60px] max-w-[1600px] items-center px-5 lg:h-[76px] lg:px-10">
          <SkeletonLine className="h-4 w-40" />
        </div>
      </div>
      <div className="p-5 lg:px-10">
        <SkeletonLine className="h-8 w-64" />
        <SkeletonLine className="mt-4 h-40 w-full rounded-2xl" />
      </div>
      <nav
        aria-hidden="true"
        className="fixed inset-x-0 bottom-0 z-[45] flex justify-around border-t border-zinc-200 bg-paper px-1 pb-[calc(5px+env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <SkeletonLine key={i} className="h-9 w-12 rounded-lg" />
        ))}
      </nav>
    </div>
  );
}
