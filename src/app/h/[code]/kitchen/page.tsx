import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getActiveItems, getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership, getDisplayName } from "@/database/auth-server";
import { todayISO } from "@/lib/dates";
import { OpenAddButton } from "./OpenAddButton";
import { KitchenBoardWrapper } from "./KitchenBoardWrapper";
import { SkeletonLine } from "@/components/Skeleton";

/** My kitchen (showcase #page-kitchen): count chips, filter tabs, search and
 * the ingredient card grid with add/edit modals. The board is a client
 * component fed by cached server data; nothing here blocks on the AI scan. */
export default function KitchenPage({
  params,
  searchParams,
}: PageProps<"/h/[code]/kitchen">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your kitchen…</p>}>
        {Promise.all([params, searchParams]).then(([{ code }, sp]) => (
          <Kitchen code={code} openScan={sp.scan === "1"} />
        ))}
      </Suspense>
    </main>
  );
}

async function Kitchen({
  code,
  openScan,
}: {
  code: string;
  openScan: boolean;
}) {
  const household = await getHousehold(code);
  if (!household) notFound();

  // getSignedInUser is cache()d — the layout already ran it, so this is free.
  const [items, user] = await Promise.all([getActiveItems(household.id), getSignedInUser()]);
  const membership = user ? await getMembership(household.id, user.id) : null;
  const role: "guest" | "member" | "owner" | "outsider" =
    membership === "owner" ? "owner" : membership === "member" ? "member" : user ? "outsider" : "guest";
  const myName = user ? getDisplayName(user) : null;
  const today = todayISO();

  return (
    <div className="flex flex-col gap-5">
      {/* Page topline */}
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            Everything in its happy place
          </p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">My kitchen</h1>
          <p className="mt-1 text-sm text-zinc-500">A little home for every ingredient you bring in.</p>
        </div>
        <OpenAddButton label="Add new stock" />
      </header>

      {role === "outsider" && (
        <p className="rounded-xl border border-line-warm bg-paper px-4 py-3 text-sm text-zinc-500">
          Viewing as a guest. <Link href={`/login?next=/h/${code}/kitchen`} className="font-bold text-terracotta underline">Sign in</Link> to edit or delete items.
        </p>
      )}

      {/* The interactive board (client): chips, tabs, search, grid, modals. */}
      <Suspense fallback={<KitchenSkeleton />}>
        <KitchenBoardWrapper
          code={code}
          role={role}
          today={today}
          myName={myName}
          openScan={openScan}
        >
          {items}
        </KitchenBoardWrapper>
      </Suspense>
    </div>
  );
}

function KitchenSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonLine key={i} className="h-16 rounded-[13px]" />
        ))}
      </div>
      <SkeletonLine className="h-10 w-full rounded-xl" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <SkeletonLine key={i} className="h-40 rounded-[15px]" />
        ))}
      </div>
    </div>
  );
}
