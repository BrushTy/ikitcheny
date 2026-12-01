import { Suspense } from "react";
import { notFound } from "next/navigation";
import { removeListEntry, toggleBought } from "@/app/actions";
import AddToListForm from "./AddToListForm";
import { getHousehold, getShoppingList } from "@/lib/data";

export default function ShoppingPage({ params }: PageProps<"/h/[code]/shopping">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-2xl">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your list…</p>}>
        {params.then(({ code }) => (
          <ShoppingList code={code} />
        ))}
      </Suspense>
    </main>
  );
}

async function ShoppingList({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const entries = await getShoppingList(household.id);
  const toBuy = entries.filter((entry) => !entry.bought);
  const bought = entries.filter((entry) => entry.bought);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="text-2xl font-bold">Shopping list</h1>
        <p className="mt-1 text-sm text-zinc-600">
          {toBuy.length} to buy · {bought.length} in the trolley
        </p>
      </header>

      <AddToListForm code={code} />

      <a href={`/h/${code}`} className="text-sm font-semibold text-green-700 underline">
        ← Back to kitchen
      </a>

      {toBuy.length === 0 && bought.length === 0 && (
        <p className="rounded-2xl border border-sky-200 bg-sky-50 p-6 text-center text-zinc-500">Nothing on the list yet.</p>
      )}

      {toBuy.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500">To buy</h2>
          <ul className="flex flex-col gap-2">
            {toBuy.map((entry) => (
              <ListRow key={entry.id} code={code} id={entry.id} name={entry.name} addedBy={entry.added_by} bought={false} />
            ))}
          </ul>
        </section>
      )}

      {bought.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500">In the trolley</h2>
          <ul className="flex flex-col gap-2">
            {bought.map((entry) => (
              <ListRow key={entry.id} code={code} id={entry.id} name={entry.name} addedBy={entry.added_by} bought={true} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ListRow({
  code,
  id,
  name,
  addedBy,
  bought,
}: {
  code: string;
  id: string;
  name: string;
  addedBy: string | null;
  bought: boolean;
}) {
  return (
    <li className={`flex items-center gap-3 rounded-xl border p-3 shadow-sm ${bought ? "border-zinc-200 bg-white" : "border-sky-200 bg-sky-50"}`}>
      <div className="min-w-0 flex-1">
        <p className={`truncate font-medium ${bought ? "text-zinc-400 line-through" : ""}`}>{name}</p>
        {addedBy && <p className="text-xs text-zinc-500">added by {addedBy}</p>}
      </div>
      <form action={toggleBought} className="flex gap-1">
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="bought" value={bought ? "false" : "true"} />
        <button className="rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-800">
          {bought ? "Unbuy" : "Got it"}
        </button>
      </form>
      <form action={removeListEntry}>
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="id" value={id} />
        <button className="rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-600">Remove</button>
      </form>
    </li>
  );
}
