import { Suspense, ViewTransition } from "react";
import { Icon } from "@/components/icons";
import { notFound } from "next/navigation";
import AddItemForm from "@/features/inventory/components/AddItemForm";
import WhatToCook from "@/features/ai/components/WhatToCook";
import TodaysPlan from "@/features/routine/components/TodaysPlan";
import RememberVisit from "@/features/household/components/RememberVisit";
import ShareHouse from "@/features/household/components/ShareHouse";
import ButtonsHelp from "@/features/inventory/components/ButtonsHelp";
import LocationSections from "@/features/inventory/components/LocationSections";
import { db } from "@/database/client";
import { getActiveItems, getFinishedCounts, getHousehold } from "@/database/queries";
import { addDays, freshness, freshnessLabel, todayISO } from "@/lib/dates";
import { getSignedInUser, getMembership, getDisplayName } from "@/database/auth-server";
import { getMainOwnerId } from "@/features/household/actions";
import StatusStrip from "@/features/household/components/StatusStrip";
import RemindHouse from "@/features/inventory/components/RemindHouse";
import ScanGroceries from "@/features/ai/components/ScanGroceries";

export default function KitchenPage({
  params,
  searchParams,
}: PageProps<"/h/[code]/kitchen">) {
  return (
    <main
      className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl"
    >
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your kitchen…</p>}>
        {Promise.all([params, searchParams]).then(([{ code }, sp]) => (
          <Kitchen code={code} justScanned={sp.new === "1"} />
        ))}
      </Suspense>
    </main>
  );
}

async function Kitchen({ code, justScanned }: { code: string; justScanned: boolean }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  // Role needs the user, so resolve it first (getSignedInUser/getMembership
  // are cache()d); then fire every independent read in one Promise.all.
  const user = await getSignedInUser();
  const membership = user ? await getMembership(household.id, user.id) : null;
  const role: "guest" | "member" | "owner" | "outsider" =
    membership === "owner" ? "owner" : membership === "member" ? "member" : user ? "outsider" : "guest";
  const [
    items,
    counts,
    { data: ownerRows },
    { count: memberCount },
    mainOwnerId,
    { data: shoppingRows },
    { data: routineRows },
  ] = await Promise.all([
    getActiveItems(household.id),
    getFinishedCounts(household.id),
    // Does this house have an owner? (For the "Claim this house" strip.)
    db()
      .from("household_members")
      .select("user_id")
      .eq("household_id", household.id)
      .eq("role", "owner")
      .limit(1),
    // Total people in the house (members + owners): the main owner deleting
    // the house is only offered when they're the only one in it.
    db()
      .from("household_members")
      .select("user_id", { count: "exact", head: true })
      .eq("household_id", household.id),
    // The main owner is the earliest owner; used for the status strip.
    role === "owner" && user ? getMainOwnerId(household.id) : Promise.resolve(null),
    // Overview numbers: to-buy count and today's first planned meal.
    db().from("shopping_list").select("bought").eq("household_id", household.id),
    db()
      .from("meal_routine")
      .select("meal, favourite:favourite_meals (name)")
      .eq("household_id", household.id)
      .eq("day_of_week", todayDowMY()),
  ]);
  const hasOwner = (ownerRows?.length ?? 0) > 0;
  const isMainOwner = mainOwnerId !== null && mainOwnerId === user?.id;
  // Signed-in users' items are attributed to their account name; guests type
  // their own (null here means "guest, let them type").
  const myName = user ? getDisplayName(user) : null;
  const today = todayISO();
  const toBuyCount = (shoppingRows ?? []).filter((row) => !row.bought).length;
  const todaysMeal =
    (routineRows ?? []).map((row) => {
      const favourite = Array.isArray(row.favourite) ? row.favourite[0] : row.favourite;
      return favourite?.name ?? null;
    }).find(Boolean) ?? null;
  const useSoon = items.filter((item) => ["expired", "today", "soon"].includes(freshness(item.expires_on, today)));
  const expiringFirst = useSoon.map(
    (item) => `${item.id.slice(0, 8)} ${item.name} (${freshnessLabel(item.expires_on, today).toLowerCase()})`,
  );
  const otherItems = items
    .filter((item) => !useSoon.includes(item))
    .map((item) => `${item.id.slice(0, 8)} ${item.name} (${Number(item.quantity)}${item.unit ? ` ${item.unit}` : ""})`);

  return (
    <ViewTransition enter="content-enter" default="none">
      <div className="flex flex-col gap-6">
      <header>
        <div className="flex items-center gap-2">
          {/* Same name as the house name on the shopping/favourites/routine
              pages: it stays put while the rest of the page crossfades. */}
          <ViewTransition name="house-name" default="none">
            <h1 className="flex items-center gap-2 font-heading text-2xl font-semibold">{household.name}<Icon name="CARROT" size={22} className="text-terracotta" /></h1>
          </ViewTransition>
          {/* One-line role badge: which standing the viewer has in this house. */}
          {(role === "owner" || role === "member") && (
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isMainOwner
                  ? "bg-green-700 text-white"
                  : role === "owner"
                    ? "bg-green-100 text-green-800"
                    : "bg-zinc-100 text-zinc-600"
              }`}
            >
              {isMainOwner ? "Main owner" : role === "owner" ? "Owner" : "Member"}
            </span>
          )}
          {/* The invite link is for people in the house — guests and signed-in
              non-members don't see it. */}
          {(role === "owner" || role === "member") && <ShareHouse code={code} name={household.name} />}
        </div>
        <p className="mt-1 text-sm text-zinc-600">
          {items.length} {items.length === 1 ? "item" : "items"} in the kitchen · {counts.used} eaten ·{" "}
          {counts.wasted} thrown away
        </p>
      </header>

      {/* Overview: four small cards linking into each module. */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <OverviewCard href={`/h/${code}`} label="Items in kitchen" value={String(items.length)} />
        <OverviewCard
          href={`/h/${code}`}
          label="Expiring ≤2 days"
          value={String(items.filter((item) => ["expired", "today", "soon"].includes(freshness(item.expires_on, today))).length)}
          tone={useSoon.length > 0 ? "amber" : undefined}
        />
        <OverviewCard href={`/h/${code}/shopping`} label="To buy" value={String(toBuyCount)} tone="sky" />
        <OverviewCard href={`/h/${code}/routine`} label="Today's meal" value={todaysMeal ?? "—"} tone="green" />
      </div>

      <RememberVisit code={code} name={household.name} />

        <StatusStrip
          code={code}
          role={role}
          hasOwner={hasOwner}
          houseName={household.name}
          isMainOwner={isMainOwner}
          memberCount={memberCount ?? 1}
        />

        {/* Members and security management live on the House settings page;
            the kitchen keeps a one-line role badge only. */}

        {/* Desktop dashboard: forms and actions on the left, live inventory on
          the right. Phone keeps the simple single-column flow. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10">
        <div className="flex flex-col gap-6">
          {useSoon.length > 0 && (
            <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
              <h2 className="font-semibold text-amber-900">Use these first</h2>
              <p className="text-sm text-amber-800">{useSoon.map((item) => item.name).join(", ")}</p>
              <RemindHouse code={code} items={useSoon} today={today} />
            </section>
          )}

          <AddItemForm code={code} defaultExpiry={addDays(today, 5)} myName={myName} />

          <TodaysPlan code={code} items={items} />

          <WhatToCook
            code={code}
            expiringFirst={expiringFirst}
            otherItems={otherItems}
            autoRun={justScanned}
          />

          <ScanGroceries code={code} myName={myName} />
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-6">
          {items.length > 0 && <ButtonsHelp />}

          {items.length > 0 ? (
            <LocationSections items={items} code={code} today={today} role={role} />
          ) : (
            <p className="rounded-2xl bg-white p-6 text-center text-zinc-500">
              Your fridge is empty — time to go shopping! 🛒
            </p>
          )}
        </div>
      </div>
    </div>
    </ViewTransition>
  );
}

/** Today's day-of-week (0-6) in Malaysia, matching the routine's convention. */
function todayDowMY(): number {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kuala_Lumpur", weekday: "short" })
    .formatToParts(new Date())
    .find((p) => p.type === "weekday")?.value;
  const MAP: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return MAP[weekday ?? ""] ?? 0;
}

/** One small summary card in the overview row. Tinted like the module it
 * links to; the default tone is the plain white card. */
function OverviewCard({
  href,
  label,
  value,
  tone,
}: {
  href: string;
  label: string;
  value: string;
  tone?: "amber" | "sky" | "green";
}) {
  const tones = {
    amber: "bg-amber-100 text-amber-900 hover:bg-amber-200",
    sky: "bg-sky-100 text-sky-900 hover:bg-sky-200",
    green: "bg-green-100 text-green-900 hover:bg-green-200",
  } as const;
  return (
    <a
      href={href}
      className={`flex flex-col gap-0.5 rounded-xl px-3 py-2.5 text-center shadow-sm transition ${
        tone ? tones[tone] : "bg-white hover:bg-zinc-50"
      }`}
    >
      <span className="text-lg font-bold leading-tight">{value}</span>
      <span className="text-xs font-medium opacity-90">{label}</span>
    </a>
  );
}
