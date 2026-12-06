import { Suspense } from "react";
import { notFound } from "next/navigation";
import AppSidebar from "@/components/layout/AppSidebar";
import { HouseTopbar, type HouseSwitcherHouse } from "@/components/layout/HouseTopbar";
import { HouseBottomNav } from "@/components/layout/HouseBottomNav";
import { ToastProvider } from "@/components/ui/Toast";
import { TopProgress } from "@/components/ui/TopProgress";
import { ScrollToTopOnChange } from "@/components/ui/ScrollToTopOnChange";
import { PublicAppFooter } from "@/components/layout/PublicAppFooter";
import { SkeletonLine } from "@/components/ui/Skeleton";
import { getHousehold } from "@/database/household-lookup";
import { getActiveItems } from "@/features/inventory/queries";
import { getRecentStock } from "@/features/notifications/queries";
import { expiryCategory, expiryDetail, todayISO } from "@/lib/dates";
import type { ExpiryAlerts } from "@/features/notifications/components/ExpiryBell";
import { getT } from "@/i18n/server";
import { getSignedInUser, getMembership, getDisplayName } from "@/database/auth-server";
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

  // Independent lookups run in parallel; each helper is React-cache()d so the
  // page below reuses the same user/role without a second network call.
  // The switcher list is passed as a promise (streamed in its own Suspense
  // inside the top bar) so it never blocks the page.
  const housesPromise: Promise<HouseSwitcherHouse[]> = getMyHouseholds()
    .then((houses) => {
      const list = houses.map((house) => ({
        code: house.code,
        name: house.name,
        isCurrent: house.code === code,
      }));
      // Guests (or members whose row vanished) still get the current house.
      return list.some((house) => house.isCurrent) ? list : [{ code, name: household.name, isCurrent: true }, ...list];
    })
    .catch(() => [{ code, name: household.name, isCurrent: true }]);

  // Expiry alerts for the top-bar bell: in-stock food that has expired or
  // expires within 2 days, soonest first. Streamed, never blocks the page.
  // Plus "Just added": stock housemates added in the last 3 days (not
  // your own), so everyone sees new groceries arrive. `recent` flags what
  // arrived in the last 24 hours — only that pops up as "news".
  const alertsPromise: Promise<ExpiryAlerts> = Promise.all([
    getActiveItems(household.id),
    getT(),
    getRecentStock(household.id, 3),
    getSignedInUser(),
  ])
    .then(([items, t, recent, viewer]) => {
      const today = todayISO();
      const me = viewer ? getDisplayName(viewer) : null;
      const ago = (iso: string) => {
        const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
        if (minutes < 1) return t("ago.now");
        if (minutes < 60) return t("ago.min", { n: minutes });
        if (minutes < 24 * 60) return t("ago.hour", { n: Math.round(minutes / 60) });
        const days = Math.round(minutes / (24 * 60));
        return days === 1 ? t("ago.yesterday") : t("ago.days", { n: days });
      };
      return {
        today,
        added: recent
          .filter((event) => !me || event.by !== me)
          .map((event) => ({
            key: event.key,
            name: event.name,
            location: event.location,
            by: event.by,
            kind: event.kind,
            when: ago(event.at),
            recent: Date.now() - Date.parse(event.at) < 24 * 60 * 60 * 1000,
          })),
        items: items.flatMap((item) => {
          const category = expiryCategory(item.expires_on, today);
          if (item.quantity <= 0 || !item.expires_on || (category !== "expired" && category !== "soon")) return [];
          return [{ id: item.id, name: item.name, location: item.location, expiresOn: item.expires_on, category, detail: expiryDetail(item.expires_on, today, t) }];
        }),
      };
    })
    .catch(() => ({ today: todayISO(), items: [], added: [] }));

  // The viewer is still awaited here (cheap after cache()); the full list is
  // only needed inside the dropdown, which streams separately.
  const user = await getSignedInUser();
  const role = user ? await getMembership(household.id, user.id) : null;
  const isOwner = role === "owner";

  return (
    <ToastProvider>
      <TopProgress />
      <ScrollToTopOnChange />
      <AppSidebar house={{ code, name: household.name, isOwner, isMember: role !== null }} />
      <div className="flex min-h-dvh flex-col lg:pl-[72px] max-[780px]:pb-[76px]">
        <HouseTopbar current={{ code, name: household.name }} housesPromise={housesPromise} alertsPromise={alertsPromise} />
        {/* Min-height = viewport minus top bar (and bottom nav on phones) so
            the footer always starts below the fold and never shifts into view
            while a page loads; short pages still pin it to the bottom. */}
        <div className="min-h-[calc(100dvh-136px)] min-[781px]:min-h-[calc(100dvh-60px)] lg:min-h-[calc(100dvh-76px)] flex-1">
          {children}
        </div>
        <PublicAppFooter />
      </div>
      <HouseBottomNav code={code} isOwner={isOwner} houseName={household.name} signedIn={!!user} />

    </ToastProvider>
  );
}

/** Shell-shaped placeholder shown while the house data streams in. */
function ShellSkeleton() {
  return (
    <div className="lg:pl-[72px] max-[780px]:pb-[76px]">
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
