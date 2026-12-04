import { Suspense, ViewTransition } from "react";
import { Icon } from "@/components/icons";
import Link from "next/link";
import { notFound } from "next/navigation";
import HouseMemberList from "@/features/members/components/HouseMemberList";
import ShareHouse from "@/features/household/components/ShareHouse";
import LeaveHouseButton from "@/features/household/components/LeaveHouseButton";
import { MembersSkeleton } from "@/features/household/components/PageSkeletons";
import { getHousehold } from "@/database/queries";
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
 * a link into House settings); signed-in outsiders see a join hint via their
 * own status on the kitchen page; guests are asked to sign in first. */
async function HouseMembers({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const user = await getSignedInUser();
  const role = user ? await getMembership(household.id, user.id) : null;
  const roleLevel: "guest" | "member" | "owner" | "outsider" =
    role === "owner" ? "owner" : role === "member" ? "member" : user ? "outsider" : "guest";

  if (roleLevel === "guest") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-[18px] border border-line-warm bg-white p-8 text-center shadow-sm dark:bg-zinc-100">
        <span className="grid h-14 w-14 place-items-center rounded-[16px] bg-peach-soft text-terracotta">
          <Icon name="USERS" size={28} />
        </span>
        <h1 className="text-xl font-bold">Sign in and join this house to see its members</h1>
        <a
          href={`/login?next=/h/${code}/members`}
          className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-green-800 active:scale-95"
        >
          Sign in
        </a>
      </div>
    );
  }

  if (roleLevel === "outsider") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-[18px] border border-line-warm bg-white p-8 text-center shadow-sm dark:bg-zinc-100">
        <span className="grid h-14 w-14 place-items-center rounded-[16px] bg-peach-soft text-terracotta">
          <Icon name="USERS" size={28} />
        </span>
        <h1 className="text-xl font-bold">Join this house to see its members</h1>
        <p className="text-sm text-zinc-600">Use the “Join this house” button on the kitchen page.</p>
        <Link
          href={`/h/${code}`}
          className="share-chip inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95"
        >
          ← Back to kitchen
        </Link>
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
