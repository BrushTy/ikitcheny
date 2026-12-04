import { Suspense, ViewTransition } from "react";
import { Icon } from "@/components/icons";
import { notFound } from "next/navigation";
import AddToListForm from "@/features/shopping/components/AddToListForm";
import ListRow from "@/features/shopping/components/ListRow";
import { getHousehold, getShoppingList } from "@/database/queries";
import { getSignedInUser, getDisplayName } from "@/database/auth-server";

export default function ShoppingPage({ params }: PageProps<"/h/[code]/shopping">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your list…</p>}>
        {params.then(({ code }) => <ShoppingList code={code} />)}
      </Suspense>
    </main>
  );
}

async function ShoppingList({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  // Independent reads run in parallel (both helpers are cache()d).
  const [entries, user] = await Promise.all([getShoppingList(household.id), getSignedInUser()]);
  const toBuy = entries.filter((entry) => !entry.bought);
  const bought = entries.filter((entry) => entry.bought);
  // Signed-in users' list entries are attributed to their account name;
  // guests type their own (null here means "guest, let them type").
  const myName = user ? getDisplayName(user) : null;

  return (
    <ViewTransition enter="content-enter" default="none">
      <div className="flex flex-col gap-6">
        <header>
          {/* Shared with the house name on the kitchen page. */}
          <ViewTransition name="house-name" default="none">
            <h1 className="flex items-center gap-2 font-heading text-2xl font-semibold">{household.name}<Icon name="BASKET" size={22} className="text-terracotta" /></h1>
          </ViewTransition>
          <p className="mt-1 text-sm text-zinc-600">
            Shopping list · {toBuy.length} to buy · {bought.length} in the trolley
          </p>
        </header>

      {/* Desktop: add form on the left, lists on the right. Phone stacks. */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10">
        <div className="flex flex-col gap-4">
          <AddToListForm code={code} myName={myName} />

          {toBuy.length === 0 && bought.length === 0 && (
            <p className="rounded-2xl bg-white p-6 text-center text-zinc-500 shadow-sm dark:bg-zinc-100">
              The shopping list is empty — add what you need! 🛒
            </p>
          )}
        </div>

        <div className="flex flex-col gap-4 lg:sticky lg:top-6">
          {toBuy.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">To buy</h2>
              <ul className="flex flex-col gap-2">
                {toBuy.map((entry) => (
                  <ListRow key={entry.id} code={code} id={entry.id} name={entry.name} addedBy={entry.added_by} bought={false} />
                ))}
              </ul>
            </section>
          )}

          {bought.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">In the trolley</h2>
              <ul className="flex flex-col gap-2">
                {bought.map((entry) => (
                  <ListRow key={entry.id} code={code} id={entry.id} name={entry.name} addedBy={entry.added_by} bought={true} />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
    </ViewTransition>
  );
}
