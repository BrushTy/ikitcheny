import { Suspense, ViewTransition } from "react";
import { Icon } from "@/components/icons";
import Link from "next/link";
import { notFound } from "next/navigation";
import HouseMemberList from "@/features/members/components/HouseMemberList";
import ShareHouse from "@/features/household/components/ShareHouse";
import LeaveHouseButton from "@/features/household/components/LeaveHouseButton";
import JoinHouseCard from "@/features/household/components/JoinHouseCard";
import { getMainOwnerId } from "@/features/household/actions";
import { MembersSkeleton } from "@/features/household/components/PageSkeletons";
import { getHousehold, getMemberCount } from "@/database/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";

export default function HouseMembersPage({ params }: PageProps<"/h/[code]/members">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<MembersSkeleton />}>
        {params.then(({ code }) => <HouseMembers code={code} />)}
      </Suspense>
    </main>
  );
}

/** Read-only members view. Members and owners see the list (owners also get
 * a link into House settings); anyone else gets the Join / Sign in card. */
async function HouseMembers({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const user = await getSignedInUser();
  const role = user ? await getMembership(household.id, user.id) : null;
  const roleLevel: "guest" | "member" | "owner" | "outsider" =
    role === "owner" ? "owner" : role === "member" ? "member" : user ? "outsider" : "guest";

  // Not a member yet: the same Join / Sign in card as Home and My kitchen
  // (the old text pointed to a "Join" button that no longer existed).
  if (roleLevel === "guest" || roleLevel === "outsider") {
    return (
      <div className="flex flex-col gap-6">
        <header>
          <p className="flex items-center gap-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            <Icon name="USERS" size={13} className="text-terracotta" />
            Your housemates
          </p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">Members</h1>
          <p className="mt-1 text-sm text-zinc-500">Join {household.name} to see who&apos;s in the house.</p>
        </header>
        <JoinHouseCard
          memberCount={await getMemberCount(household.id)}
          code={code}
          houseName={household.name}
          signedIn={roleLevel === "outsider"}
          hasOwner={(await getMainOwnerId(household.id)) !== null}
          returnTo={`/h/${code}/members`}
        />
      </div>
    );
  }

  return (
    <ViewTransition enter="content-enter" default="none">
      <div className="flex flex-col gap-6">
        <header>
          <p className="flex items-center gap-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            <Icon name="USERS" size={13} className="text-terracotta" />
            Your housemates
          </p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">Members</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Everyone in {household.name}. Only owners can change roles or remove people.
          </p>
        </header>

        <HouseMemberList code={code} />

        {roleLevel === "owner" && (
          <Link
            href={`/h/${code}/settings`}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-zinc-800 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 active:scale-95 dark:bg-zinc-100"
          >
            <Icon name="SETTINGS" size={16} />
            Manage in House settings
          </Link>
        )}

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

        <LeaveHouseButton code={code} />
      </div>
    </ViewTransition>
  );
}
