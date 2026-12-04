import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getShoppingList, getHousehold, getRestockSuggestions } from "@/database/queries";
import { getSignedInUser, getDisplayName } from "@/database/auth-server";
import ShoppingBoard from "@/features/shopping/components/ShoppingBoard";
import { ShoppingSkeleton, ShoppingBasketSkeleton } from "@/features/household/components/PageSkeletons";

/** Shopping list (showcase #page-shopping): the market-basket panel with
 * inline add, checkbox rows and buy-to-kitchen, plus the Miso note and tip
 * cards. All writes use the existing server actions. */
export default function ShoppingPage({ params }: PageProps<"/h/[code]/shopping">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<ShoppingSkeleton />}>
        {params.then(({ code }) => <ShoppingList code={code} />)}
      </Suspense>
    </main>
  );
}

async function ShoppingList({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const [entries, suggestions, user] = await Promise.all([
    getShoppingList(household.id),
    getRestockSuggestions(household.id),
    getSignedInUser(),
  ]);
  const myName = user ? getDisplayName(user) : null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
          A little list for your next shop
        </p>
        <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">Shopping list</h1>
        <p className="mt-1 text-sm text-zinc-500">The little things that will make your kitchen complete.</p>
      </header>
      <Suspense fallback={<ShoppingBasketSkeleton />}>
        <ShoppingBoard
          key={entries.map((entry) => `${entry.id}:${entry.bought ? 1 : 0}`).join("|")}
          code={code}
          entries={entries}
          suggestions={suggestions}
          myName={myName}
        />
      </Suspense>
    </div>
  );
}
