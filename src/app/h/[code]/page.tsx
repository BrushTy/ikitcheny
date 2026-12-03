import { Suspense, ViewTransition } from "react";
import { notFound } from "next/navigation";
import AddItemForm from "@/features/inventory/components/AddItemForm";
import WhatToCook from "@/features/ai/components/WhatToCook";
import TodaysPlan from "@/features/routine/components/TodaysPlan";
import RememberVisit from "@/features/household/components/RememberVisit";
import ShareHouse from "@/features/household/components/ShareHouse";
import ResetLinkCard from "@/features/household/components/ResetLinkCard";
import ButtonsHelp from "@/features/inventory/components/ButtonsHelp";
import LocationSections from "@/features/inventory/components/LocationSections";
import NavPill from "@/components/NavPill";
import RemindHouse from "@/features/inventory/components/RemindHouse";
import ScanGroceries from "@/features/ai/components/ScanGroceries";
import { db } from "@/database/client";
import { getActiveItems, getFinishedCounts, getHousehold } from "@/database/queries";
import { addDays, freshness, freshnessLabel, todayISO } from "@/lib/dates";
import { getSignedInUser, getMembership, getDisplayName } from "@/database/auth-server";
import { getMainOwnerId } from "@/features/household/actions";
import StatusStrip from "@/features/household/components/StatusStrip";
import MembersCard from "@/features/members/components/MembersCard";

export default function KitchenPage({
  params,
  searchParams,
}: PageProps<"/h/[code]">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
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

  const [items, counts, user] = await Promise.all([
    getActiveItems(household.id),
    getFinishedCounts(household.id),
    getSignedInUser(),
  ]);
  const membership = user ? await getMembership(household.id, user.id) : null;
  const role: "guest" | "member" | "owner" | "outsider" =
    membership === "owner" ? "owner" : membership === "member" ? "member" : user ? "outsider" : "guest";
  // Does this house have an owner? (For the "Claim this house" strip. There
  // may be several owners now, so limit to 1 and check.)
  const { data: ownerRows } = await db()
    .from("household_members")
    .select("user_id")
    .eq("household_id", household.id)
    .eq("role", "owner")
    .limit(1);
  const hasOwner = (ownerRows?.length ?? 0) > 0;
  // Total people in the house (members + owners): the main owner deleting the
  // house is only offered when they're the only one in it.
  const { count: memberCount } = await db()
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", household.id);
  // The main owner is the earliest owner; used for the status strip wording.
  const mainOwnerId = role === "owner" && user ? await getMainOwnerId(household.id) : null;
  const isMainOwner = mainOwnerId !== null && mainOwnerId === user?.id;
  // Signed-in users' items are attributed to their account name; guests type
  // their own (null here means "guest, let them type").
  const myName = user ? getDisplayName(user) : null;
  const today = todayISO();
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
        <NavPill href="/" back>← All houses</NavPill>
        <p className="mt-3 text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <div className="flex items-center gap-2">
          {/* Same name as the house name on the shopping/favourites/routine
              pages: it stays put while the rest of the page crossfades. */}
          <ViewTransition name="house-name" default="none">
            <h1 className="text-2xl font-bold">{household.name}</h1>
          </ViewTransition>
          {/* The invite link is for people in the house — guests and signed-in
              non-members don't see it. */}
          {(role === "owner" || role === "member") && <ShareHouse code={code} name={household.name} />}
        </div>
        <p className="mt-1 text-sm text-zinc-600">
          {items.length} {items.length === 1 ? "item" : "items"} in the kitchen · {counts.used} eaten ·{" "}
          {counts.wasted} thrown away
        </p>
      </header>
      <RememberVisit code={code} name={household.name} />

      <StatusStrip
        code={code}
        role={role}
        hasOwner={hasOwner}
        houseName={household.name}
        isMainOwner={isMainOwner}
        memberCount={memberCount ?? 1}
      />

      <ResetLinkCard code={code} houseName={household.name} canReset={role === "owner"} />

      <MembersCard code={code} role={role} />

      {/* Members section sits with the inventory column on desktop */}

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

          <div className="grid grid-cols-3 gap-2">
            <a
              href={`/h/${code}/favourites`}
              className="rounded-xl bg-amber-100 px-1 py-3 text-center text-sm font-semibold text-amber-900 hover:bg-amber-200"
            >
              <span aria-hidden="true">★</span> Favourites
            </a>
            <a
              href={`/h/${code}/shopping`}
              className="rounded-xl bg-sky-100 px-1 py-3 text-center text-sm font-semibold text-sky-900 hover:bg-sky-200"
            >
              <span aria-hidden="true">🛒</span> Shopping
            </a>
            <a
              href={`/h/${code}/routine`}
              className="rounded-xl bg-green-100 px-1 py-3 text-center text-sm font-semibold text-green-900 hover:bg-green-200"
            >
              <span aria-hidden="true">📅</span> Routine
            </a>
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-6">
          {items.length > 0 && <ButtonsHelp />}

          {items.length > 0 ? (
            <LocationSections items={items} code={code} today={today} role={role} />
          ) : (
            <p className="rounded-2xl bg-white p-6 text-center text-zinc-500">
              Nothing here yet. Add what&apos;s in your fridge above.
            </p>
          )}
        </div>
      </div>
    </div>
    </ViewTransition>
  );
}
