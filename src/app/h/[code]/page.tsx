import { Suspense } from "react";
import { notFound } from "next/navigation";
import { changeQuantity, deleteItem, finishItem } from "@/app/actions";
import AddItemForm from "./AddItemForm";
import WhatToCook from "./WhatToCook";
import PendingButtons from "./ItemActionButtons";
import TodaysPlan from "./TodaysPlan";
import RememberVisit from "./RememberVisit";
import ShareHouse from "./ShareHouse";
import ButtonsHelp from "./ButtonsHelp";
import EditItemForm from "./EditItemForm";
import RemindHouse from "./RemindHouse";
import ScanGroceries from "./ScanGroceries";
import { getActiveItems, getFinishedCounts, getHousehold, LOCATIONS, type Item } from "@/lib/data";
import { addDays, daysUntil, freshness, freshnessLabel, todayISO, type Freshness } from "@/lib/dates";

export default function KitchenPage({
  params,
  searchParams,
}: PageProps<"/h/[code]">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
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

  const [items, counts] = await Promise.all([getActiveItems(household.id), getFinishedCounts(household.id)]);
  const today = todayISO();
  const useSoon = items.filter((item) => ["expired", "today", "soon"].includes(freshness(item.expires_on, today)));
  const expiringFirst = useSoon.map(
    (item) => `${item.id.slice(0, 8)} ${item.name} (${freshnessLabel(item.expires_on, today).toLowerCase()})`,
  );
  const otherItems = items
    .filter((item) => !useSoon.includes(item))
    .map((item) => `${item.id.slice(0, 8)} ${item.name} (${Number(item.quantity)}${item.unit ? ` ${item.unit}` : ""})`);

  return (
    <div className="flex flex-col gap-6">
      <header>
        <a
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200 transition hover:bg-zinc-50 hover:shadow active:scale-95"
        >
          <span aria-hidden="true" className="text-base leading-none">←</span> All houses
        </a>
        <p className="mt-3 text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
        <h1 className="text-2xl font-bold">{household.name}</h1>
        <p className="mt-1 text-sm text-zinc-600">
          {items.length} {items.length === 1 ? "item" : "items"} in the kitchen · {counts.used} eaten ·{" "}
          {counts.wasted} thrown away
        </p>
      </header>
      <RememberVisit code={code} name={household.name} />

      {useSoon.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <h2 className="font-semibold text-amber-900">Use these first</h2>
          <p className="text-sm text-amber-800">{useSoon.map((item) => item.name).join(", ")}</p>
          <RemindHouse code={code} items={useSoon} today={today} />
        </section>
      )}

      <AddItemForm code={code} defaultExpiry={addDays(today, 5)} />

      <TodaysPlan code={code} items={items} />

      <WhatToCook
        code={code}
        expiringFirst={expiringFirst}
        otherItems={otherItems}
        autoRun={justScanned}
      />

      <ScanGroceries code={code} />

      <div className="grid grid-cols-2 gap-2">
        <a
          href={`/h/${code}/favourites`}
          className="rounded-xl bg-amber-100 px-4 py-3 text-center text-sm font-semibold text-amber-900 hover:bg-amber-200"
        >
          ★ Favourites
        </a>
        <a
          href={`/h/${code}/shopping`}
          className="rounded-xl bg-sky-100 px-4 py-3 text-center text-sm font-semibold text-sky-900 hover:bg-sky-200"
        >
          🛒 Shopping list
        </a>
      </div>

      <ShareHouse code={code} name={household.name} />

      {items.length > 0 && <ButtonsHelp />}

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
    <li className="flex flex-col gap-2 rounded-xl bg-white p-3 shadow-sm">
      <div className="flex items-center gap-3">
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
        <div className="flex flex-col items-end gap-1">
          <form action={changeQuantity} className="flex items-center gap-1">
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="id" value={item.id} />
            <PendingButtons
              buttons={[
                {
                  name: "delta",
                  value: "-1",
                  text: "−",
                  ariaLabel: `Use one ${item.name}`,
                  className: "h-7 w-7 rounded-lg bg-zinc-100 text-sm font-bold text-zinc-700 hover:bg-zinc-200",
                },
                {
                  name: "delta",
                  value: "1",
                  text: "+",
                  ariaLabel: `Add one ${item.name}`,
                  className: "h-7 w-7 rounded-lg bg-green-50 text-sm font-bold text-green-800 hover:bg-green-100",
                },
              ]}
            />
          </form>
          <form action={finishItem} className="flex gap-1">
            <input type="hidden" name="code" value={code} />
            <input type="hidden" name="id" value={item.id} />
            <PendingButtons
              buttons={[
                {
                  name: "status",
                  value: "used",
                  text: "Eaten",
                  className: "rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-800",
                },
                {
                  name: "status",
                  value: "wasted",
                  text: "Thrown / Expired",
                  className: "rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-semibold text-zinc-600",
                },
              ]}
            />
          </form>
        </div>
      </div>
      <EditDeleteRow code={code} item={item} />
    </li>
  );
}

function EditDeleteRow({ code, item }: { code: string; item: Item }) {
  return (
    <div className="flex items-center gap-2 border-t border-zinc-100 pt-2">
      <EditItemForm code={code} item={item} />
      <form action={deleteItem}>
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="id" value={item.id} />
        <button
          aria-label={`Delete ${item.name}`}
          className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
        >
          Delete
        </button>
      </form>
    </div>
  );
}
