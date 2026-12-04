import { Suspense } from "react";
import { notFound } from "next/navigation";
import WhatToCook from "@/features/ai/components/WhatToCook";
import { getActiveItems, getHousehold } from "@/database/queries";
import { addDays, freshness, todayISO } from "@/lib/dates";
import { getSignedInUser } from "@/database/auth-server";
import ScanGroceries from "@/features/ai/components/ScanGroceries";
import AddItemForm from "@/features/inventory/components/AddItemForm";
import { getDisplayName } from "@/database/auth-server";

/** Discover recipes (part 1): the existing "What can I cook?" AI panel over
 * the real inventory, plus quick add/scan so missing ingredients can go in.
 * The photography-led recipe catalogue arrives in part 2–3. */
export default function RecipesPage({ params }: PageProps<"/h/[code]/recipes">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Finding ideas…</p>}>
        {params.then(({ code }) => <Recipes code={code} />)}
      </Suspense>
    </main>
  );
}

async function Recipes({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  // getSignedInUser is cache()d — the layout's user is reused, no extra call.
  const user = await getSignedInUser();
  const items = await getActiveItems(household.id);
  const today = todayISO();
  const useSoon = items.filter((item) => ["expired", "today", "soon"].includes(freshness(item.expires_on, today)));
  const expiringFirst = useSoon.map(
    (item) => `${item.id.slice(0, 8)} ${item.name} (${freshness(item.expires_on, today).toLowerCase()})`,
  );
  const otherItems = items
    .filter((item) => !useSoon.includes(item))
    .map((item) => `${item.id.slice(0, 8)} ${item.name} (${Number(item.quantity)}${item.unit ? ` ${item.unit}` : ""})`);
  const myName = user ? getDisplayName(user) : null;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
          Your kitchen, your little cookbook
        </p>
        <h1 className="font-heading text-3xl font-bold text-cocoa">
          Open the fridge.
          <br />
          <span className="font-accent text-terracotta">Find something lovely.</span>
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          Ideas that start with the ingredients you already have — expiry first.
        </p>
      </header>

      <WhatToCook code={code} expiringFirst={expiringFirst} otherItems={otherItems} autoRun={false} />

      <section className="rounded-[18px] border border-line-warm bg-paper p-4">
        <h2 className="font-heading text-lg font-bold text-cocoa">Missing something?</h2>
        <p className="mb-3 mt-1 text-xs text-zinc-500">Add it to the kitchen and the ideas will follow.</p>
        <AddItemForm code={code} defaultExpiry={addDays(today, 5)} myName={myName} />
      </section>

      <ScanGroceries code={code} myName={myName} />
    </div>
  );
}
