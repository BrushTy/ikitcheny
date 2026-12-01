import { Suspense } from "react";
import { notFound } from "next/navigation";
import { addItem, finishItem } from "@/app/actions";
import { getActiveItems, getFinishedCounts, getHousehold, LOCATIONS, type Item } from "@/lib/data";
import { addDays, freshness, freshnessLabel, todayISO, type Freshness } from "@/lib/dates";

export default function KitchenPage({ params }: PageProps<"/h/[code]">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your kitchen…</p>}>
        {params.then(({ code }) => (
          <Kitchen code={code} />
        ))}
      </Suspense>
    </main>
  );
}

async function Kitchen({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  const [items, counts] = await Promise.all([getActiveItems(household.id), getFinishedCounts(household.id)]);
  const today = todayISO();
  const useSoon = items.filter((item) => ["expired", "today", "soon"].includes(freshness(item.expires_on, today)));

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="text-2xl font-bold">{household.name}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          {items.length} {items.length === 1 ? "item" : "items"} in the kitchen · {counts.used} eaten ·{" "}
          {counts.wasted} thrown away
        </p>
      </header>

      {useSoon.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <h2 className="font-semibold text-amber-900">Use these first</h2>
          <p className="text-sm text-amber-800">{useSoon.map((item) => item.name).join(", ")}</p>
        </section>
      )}

      <AddItemForm code={code} defaultExpiry={addDays(today, 5)} />

      {LOCATIONS.map((location) => {
        const here = items.filter((item) => item.location === location);
        if (here.length === 0) return null;
        return (
          <section key={location}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500">{location}</h2>
            <ul className="flex flex-col gap-2">
              {here.map((item) => (
                <ItemRow key={item.id} item={item} code={code} today={today} />
              ))}
            </ul>
          </section>
        );
      })}

      {items.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-center text-zinc-500">
          Nothing here yet. Add what&apos;s in your fridge above.
        </p>
      )}
    </div>
  );
}

function AddItemForm({ code, defaultExpiry }: { code: string; defaultExpiry: string }) {
  const field = "rounded-lg border border-zinc-300 bg-white px-3 py-2.5";
  return (
    <form action={addItem} className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-4 shadow-sm">
      <input type="hidden" name="code" value={code} />
      <input name="name" required maxLength={80} placeholder="Item, e.g. Spinach" className={`${field} col-span-2`} />
      <input name="quantity" type="number" min="0.1" step="any" defaultValue="1" aria-label="Quantity" className={field} />
      <input name="unit" maxLength={20} placeholder="Unit, e.g. pack" className={field} />
      <select name="location" defaultValue="fridge" aria-label="Where it's kept" className={field}>
        {LOCATIONS.map((location) => (
          <option key={location} value={location}>
            {location[0].toUpperCase() + location.slice(1)}
          </option>
        ))}
      </select>
      <input name="expires_on" type="date" defaultValue={defaultExpiry} aria-label="Expiry date" className={field} />
      <input name="added_by" maxLength={40} placeholder="Your name" className={`${field} col-span-2`} />
      <button className="col-span-2 rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800">
        Add to kitchen
      </button>
    </form>
  );
}

const BADGE: Record<Freshness, string> = {
  expired: "bg-red-100 text-red-800",
  today: "bg-orange-100 text-orange-800",
  soon: "bg-amber-100 text-amber-800",
  ok: "bg-green-100 text-green-800",
  unknown: "bg-zinc-100 text-zinc-600",
};

function ItemRow({ item, code, today }: { item: Item; code: string; today: string }) {
  const state = freshness(item.expires_on, today);
  const amount = `${Number(item.quantity)}${item.unit ? ` ${item.unit}` : ""}`;
  return (
    <li className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {item.name} <span className="font-normal text-zinc-500">· {amount}</span>
        </p>
        <div className="mt-1 flex items-center gap-2 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-medium ${BADGE[state]}`}>
            {freshnessLabel(item.expires_on, today)}
          </span>
          {item.added_by && <span className="text-zinc-500">by {item.added_by}</span>}
        </div>
      </div>
      <form action={finishItem} className="flex gap-1">
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="id" value={item.id} />
        <button name="status" value="used" className="rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-800">
          Eaten
        </button>
        <button name="status" value="wasted" className="rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-600">
          Thrown
        </button>
      </form>
    </li>
  );
}
