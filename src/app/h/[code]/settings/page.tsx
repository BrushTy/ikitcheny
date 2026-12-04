import { Suspense, ViewTransition } from "react";
import { Icon } from "@/components/icons";
import { notFound } from "next/navigation";
import Link from "next/link";
import MembersCard from "@/features/members/components/MembersCard";
import ShareHouse from "@/features/household/components/ShareHouse";
import ResetLinkCard from "@/features/household/components/ResetLinkCard";
import DangerZoneCard from "@/features/household/components/DangerZoneCard";
import { db } from "@/database/client";
import { getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";
import { getMainOwnerId } from "@/features/household/actions";
import { HouseSettingsSkeleton } from "@/features/household/components/PageSkeletons";

export default function HouseSettingsPage({ params }: PageProps<"/h/[code]/settings">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<HouseSettingsSkeleton />}>
        {params.then(({ code }) => <HouseSettings code={code} />)}
      </Suspense>
    </main>
  );
}

/** Owner-only management page. Non-owners (members, signed-in outsiders,
 * guests) see a friendly notice with a way back instead of the controls. */
async function HouseSettings({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const user = await getSignedInUser();
  const role = user ? await getMembership(household.id, user.id) : null;
  const roleLevel: "guest" | "member" | "owner" | "outsider" =
    role === "owner" ? "owner" : role === "member" ? "member" : user ? "outsider" : "guest";

  if (roleLevel !== "owner") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-[18px] border border-line-warm bg-white p-8 text-center shadow-sm dark:bg-zinc-100">
        <span className="grid h-14 w-14 place-items-center rounded-[16px] bg-peach-soft text-terracotta">
          <Icon name="SETTINGS" size={28} />
        </span>
        <h1 className="text-xl font-bold">Only owners can manage this house</h1>
        <p className="text-sm text-zinc-600">
          {roleLevel === "guest"
            ? "Sign in with the account that owns this house to manage its members and link."
            : roleLevel === "member"
              ? "Ask a house owner to make changes to members or the invite link."
              : "You're not part of this house, so you can't manage it."}
        </p>
        <Link
          href={`/h/${code}`}
          className="share-chip inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95"
        >
          ← Back to kitchen
        </Link>
      </div>
    );
  }

  // Danger zone needs the main-owner-alone fact, same as the kitchen's old
  // StatusStrip wiring.
  const { count: memberCount } = await db()
    .from("household_members")
    .select("user_id", { count: "exact", head: true })
    .eq("household_id", household.id);
  const mainOwnerId = user ? await getMainOwnerId(household.id) : null;
  const isMainOwner = mainOwnerId !== null && mainOwnerId === user?.id;
  const canDelete = isMainOwner && (memberCount ?? 1) === 1;

  return (
    <ViewTransition enter="content-enter" default="none">
      <div className="flex flex-col gap-6">
        <header>
          <p className="flex items-center gap-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            <Icon name="SETTINGS" size={13} className="text-terracotta" />
            Look after your kitchen
          </p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">House settings</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage members, the invite link and security for {household.name}.
          </p>
        </header>

        <MembersCard code={code} role="owner" />

        <section className="rounded-[18px] border border-line-warm bg-white p-4 shadow-sm dark:bg-zinc-100">
          <p className="flex items-center gap-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            <Icon name="PACKAGE" size={13} className="text-terracotta" />
            Invite housemates
          </p>
          <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
            Share the link or QR code — anyone who opens it can see and edit this kitchen.
          </p>
          <div className="mt-3">
            <ShareHouse code={code} name={household.name} />
          </div>
        </section>

        <ResetLinkCard code={code} houseName={household.name} canReset />

        <DangerZoneCard code={code} canDelete={canDelete} />
      </div>
    </ViewTransition>
  );
}
