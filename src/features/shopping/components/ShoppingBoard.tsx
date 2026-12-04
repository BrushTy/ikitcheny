"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { addToList, buyListEntry, clearBought, removeListEntry, toggleBought } from "@/features/shopping/actions";

export type ShoppingRow = {
  id: string;
  name: string;
  added_by: string | null;
  bought: boolean;
};

const SPOT_TONES: Record<string, string> = {
  fridge: "bg-peach-soft text-terracotta",
  freezer: "bg-sage-pale text-sky-700",
  pantry: "bg-[#f8eadb] text-cocoa-soft",
};

/** Showcase-style shopping board (#page-shopping): inline add, progress row,
 * checkbox rows with Buy-to-kitchen, delete and clear-ticked, plus the Miso
 * note and tip cards. All writes use the existing server actions. */
export default function ShoppingBoard({
  code,
  entries: initialEntries,
  myName,
}: {
  code: string;
  entries: ShoppingRow[];
  myName: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [entries, setEntries] = useState(initialEntries);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [promptFor, setPromptFor] = useState<ShoppingRow | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const toBuy = useMemo(() => entries.filter((entry) => !entry.bought), [entries]);
  const bought = useMemo(() => entries.filter((entry) => entry.bought), [entries]);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = draft.trim();
    if (!name) return;
    setAdding(true);
    try {
      const fd = new FormData();
      fd.set("code", code);
      fd.set("name", name);
      fd.set("added_by", myName ?? "");
      await addToList(fd);
      // Optimistic row with a temp id; the refresh after this replaces the
      // whole list with real ids from the server.
      setEntries((rows) => [
        ...rows,
        { id: `temp-${Date.now()}`, name, added_by: myName, bought: false },
      ]);
      setDraft("");
      toast("Added to your little shopping list!");
      router.refresh();
    } finally {
      setAdding(false);
      inputRef.current?.focus();
    }
  }

  async function toggle(row: ShoppingRow, boughtNow: boolean) {
    if (row.id.startsWith("temp-")) return; // the refresh will bring the real row
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", row.id);
    fd.set("bought", String(boughtNow));
    setEntries((rows) => rows.map((r) => (r.id === row.id ? { ...r, bought: boughtNow } : r)));
    try {
      await toggleBought(fd);
      router.refresh();
    } catch {
      setEntries((rows) => rows.map((r) => (r.id === row.id ? { ...r, bought: !boughtNow } : r)));
      toast("Couldn't update. Try again.");
    }
  }

  async function remove(row: ShoppingRow) {
    if (row.id.startsWith("temp-")) return;
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", row.id);
    setEntries((rows) => rows.filter((r) => r.id !== row.id));
    try {
      await removeListEntry(fd);
      toast("Removed from your shopping list.");
      router.refresh();
    } catch {
      toast("Couldn't remove. Try again.");
      router.refresh();
    }
  }

  async function buy(row: ShoppingRow, location: string) {
    if (row.id.startsWith("temp-")) return;
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", row.id);
    fd.set("name", row.name);
    fd.set("location", location);
    fd.set("added_by", row.added_by ?? myName ?? "");
    // The action marks the row bought in the DB; drop it from the local
    // list right away — router.refresh() brings back the server truth.
    setEntries((rows) => rows.filter((r) => r.id !== row.id));
    setPromptFor(null);
    try {
      await buyListEntry(fd);
      toast(`${row.name} added to the ${location}.`);
      router.refresh();
    } catch {
      toast("Couldn't add to the kitchen. Try again.");
      router.refresh();
    }
  }

  async function clearTicked() {
    const fd = new FormData();
    fd.set("code", code);
    setEntries((rows) => rows.filter((r) => !r.bought));
    try {
      await clearBought(fd);
      toast("The ticked-off things have been cleared.");
      router.refresh();
    } catch {
      toast("Couldn't clear. Try again.");
      router.refresh();
    }
  }

  const rowClasses = (bought: boolean) =>
    `flex items-center gap-2.5 border-b border-zinc-100 py-2.5 last:border-0 ${bought ? "opacity-70" : ""}`;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(230px,.8fr)] lg:gap-4">
      {/* Main panel */}
      <section className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">Your market basket</p>
            <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">What are we picking up?</h2>
          </div>
          <span className="grid h-[43px] w-[43px] shrink-0 place-items-center rounded-[14px] bg-[#faeee0] text-[#ae805a]">
            <Icon name="BASKET" size={21} />
          </span>
        </div>

        {/* Inline add */}
        <form
          onSubmit={add}
          className="mt-4 flex items-center gap-2 rounded-xl border border-[#f0e5d6] bg-[#fbf5ec] p-2 dark:border-zinc-200 dark:bg-zinc-100"
        >
          <span className="pl-1.5 text-cocoa-soft">
            <Icon name="PLUS" size={17} />
          </span>
          <span className="sr-only">Add something to your list</span>
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Add something to your list…"
            className="min-w-0 flex-1 bg-transparent text-sm text-cocoa outline-none placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={adding || !draft.trim()}
            className="min-h-8 rounded-lg bg-green-600 px-3 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
          >
            {adding ? "Adding…" : "Add item"}
          </button>
        </form>

        {/* Progress row */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-0.5 py-2.5 text-xs font-bold text-zinc-500">
          <span>
            {toBuy.length} {toBuy.length === 1 ? "thing" : "things"} to pick up · {bought.length} ticked off
          </span>
          {bought.length > 0 && (
            <button type="button" onClick={clearTicked} className="text-[0.6875rem] font-extrabold text-terracotta hover:underline">
              Clear ticked items
            </button>
          )}
        </div>

        {/* Rows */}
        {entries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-zinc-300 p-6 text-center">
            <Image src="/showcase/miso-app-icon.jpg" alt="Miso the kitchen cat" width={72} height={72} className="h-[72px] w-[72px] rounded-[20px] object-cover" />
            <h3 className="mt-1 font-heading text-base font-bold text-cocoa">Your basket is all clear.</h3>
            <p className="text-sm text-zinc-500">Add something you need for your next little kitchen adventure.</p>
          </div>
        ) : (
          <div className="grid">
            {[...toBuy, ...bought].map((row) => (
              <div key={row.id} className={rowClasses(row.bought)}>
                <button
                  type="button"
                  onClick={() => toggle(row, !row.bought)}
                  aria-label={`Mark ${row.name} ${row.bought ? "not bought" : "bought"}`}
                  className={`grid h-[17px] w-[17px] shrink-0 place-items-center rounded-md border-[1.5px] ${
                    row.bought ? "border-sage bg-sage text-white" : "border-[#d9c7b3] bg-paper"
                  }`}
                >
                  {row.bought && <Icon name="CHECK" size={11} />}
                </button>
                <span className={`min-w-0 flex-1 truncate text-sm font-bold ${row.bought ? "text-zinc-400 line-through" : "text-zinc-700"}`}>
                  {row.name}
                </span>
                {row.added_by && <small className="shrink-0 text-[0.625rem] text-zinc-400">{row.added_by}</small>}
                {!row.bought && (
                  <button
                    type="button"
                    onClick={() => setPromptFor(promptFor?.id === row.id ? null : row)}
                    className="rounded-lg bg-sage-pale px-2 py-1 text-xs font-bold text-sky-700 hover:brightness-95"
                  >
                    Buy
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(row)}
                  aria-label={`Remove ${row.name}`}
                  className="grid h-6 w-6 place-items-center rounded-md text-zinc-400 hover:bg-[#f8e7e2] hover:text-[#b65f50]"
                >
                  <Icon name="TRASH" size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Buy spot picker */}
        {promptFor && (
          <div className="mt-3 rounded-xl border border-line-warm bg-paper-2 p-3">
            <p className="text-xs font-bold text-cocoa">Where does “{promptFor.name}” go?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["fridge", "freezer", "pantry"] as const).map((spot) => (
                <button
                  key={spot}
                  type="button"
                  onClick={() => buy(promptFor, spot)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition hover:brightness-95 ${SPOT_TONES[spot]}`}
                >
                  <Icon name={spot === "fridge" ? "FRIDGE" : spot === "freezer" ? "SNOW" : "PANTRY"} size={13} />
                  {spot}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Aside: Miso note + tip */}
      <aside className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
        <div className="relative overflow-hidden rounded-[18px] border border-[#efddca] bg-[#f5e6d7] p-5 text-center dark:border-zinc-200 dark:bg-zinc-100">
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt="Miso the kitchen cat"
            width={92}
            height={92}
            className="mx-auto h-[92px] w-[92px] rotate-[-4deg] rounded-[22px] border-4 border-[#fff7eb] object-cover dark:border-zinc-200"
          />
          <p className="font-accent mt-1 text-[0.9375rem] text-[#bc835e] dark:text-caramel">Don&apos;t forget…</p>
          <h3 className="mt-1.5 font-heading text-lg font-bold leading-tight text-cocoa">
            A little list makes a lovely shop.
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            When a kitchen favourite runs low, pop it here. You can also add missing ingredients straight from a recipe.
          </p>
          <p aria-hidden="true" className="mt-3 text-[1.0625rem] text-[#b98661] dark:text-cocoa-soft">
            ✿　♡　✦
          </p>
        </div>
        <div className="flex gap-3 rounded-[14px] bg-sage-pale p-4 text-sky-700">
          <span className="shrink-0">
            <Icon name="SPARKLES" size={19} />
          </span>
          <div>
            <strong className="font-heading text-[0.8125rem] font-bold">A little tip</strong>
            <p className="mt-1 text-xs leading-relaxed text-sky-700">
              Have a peek at your pantry before heading out. You might already have what you need.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
