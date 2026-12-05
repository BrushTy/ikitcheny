"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import {
  addRestockToBasket,
  addToList,
  buyListEntry,
  clearBasket,
  clearBought,
  removeListEntry,
  setRestockChoice,
  toggleBought,
  updateListEntry,
} from "@/features/shopping/actions";
import { useT } from "@/i18n/client";
import { formatRM } from "@/lib/stock";

export type ShoppingRow = {
  id: string;
  name: string;
  added_by: string | null;
  bought: boolean;
  quantity: number;
  unit: string | null;
  price: number | null;
  item_id: string | null;
};

export type RestockRow = {
  itemId: string;
  name: string;
  quantity: number;
  unit: string | null;
  price: number | null;
  level: "low" | "out";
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
  suggestions,
  myName,
}: {
  code: string;
  entries: ShoppingRow[];
  /** Low / out-of-stock kitchen items Miso suggests buying again. */
  suggestions: RestockRow[];
  myName: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const t = useT();
  const [entries, setEntries] = useState(initialEntries);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [promptFor, setPromptFor] = useState<ShoppingRow | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Suggestions the user just acted on, hidden right away (the refresh
  // brings the server's updated list).
  const [handled, setHandled] = useState<Set<string>>(new Set());
  const [confirmClear, setConfirmClear] = useState(false);
  const visibleSuggestions = suggestions.filter((suggestion) => !handled.has(suggestion.itemId));

  const toBuy = useMemo(() => entries.filter((entry) => !entry.bought), [entries]);
  const bought = useMemo(() => entries.filter((entry) => entry.bought), [entries]);
  // Estimated total of what's still to buy (entries without a price are
  // counted separately so the total is honest).
  const estimate = useMemo(() => {
    let total = 0;
    let unpriced = 0;
    for (const entry of toBuy) {
      if (entry.price == null) unpriced += 1;
      else total += entry.price * entry.quantity;
    }
    return { total: Math.round(total * 100) / 100, unpriced };
  }, [toBuy]);

  async function suggestionAction(suggestion: RestockRow, choice: "add" | "snoozed" | "never") {
    setHandled((set) => new Set(set).add(suggestion.itemId));
    try {
      if (choice === "add") {
        await addRestockToBasket(code, suggestion.itemId);
        toast(t("shop.inBasket", { name: suggestion.name }));
      } else {
        await setRestockChoice(code, suggestion.name, choice);
        toast(choice === "snoozed" ? t("shop.askLater") : t("shop.wontSuggest", { name: suggestion.name }));
      }
      router.refresh();
    } catch {
      setHandled((set) => {
        const next = new Set(set);
        next.delete(suggestion.itemId);
        return next;
      });
      toast(t("shop.saveFailed"));
    }
  }

  async function saveEntry(row: ShoppingRow, changes: { quantity?: number; price?: number | null }) {
    if (row.id.startsWith("temp-")) return;
    const next = { ...row, ...changes };
    if (!(next.quantity > 0)) return;
    setEntries((rows) => rows.map((r) => (r.id === row.id ? next : r)));
    const fd = new FormData();
    fd.set("code", code);
    fd.set("id", row.id);
    fd.set("quantity", String(next.quantity));
    fd.set("price", next.price == null ? "" : String(next.price));
    try {
      await updateListEntry(fd);
    } catch {
      setEntries((rows) => rows.map((r) => (r.id === row.id ? row : r)));
      toast(t("shop.updateFailed"));
    }
  }

  async function clearAll() {
    setConfirmClear(false);
    const fd = new FormData();
    fd.set("code", code);
    setEntries([]);
    try {
      await clearBasket(fd);
      toast(t("shop.basketEmptied"));
      router.refresh();
    } catch {
      toast(t("shop.clearFailed"));
      router.refresh();
    }
  }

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
      // The server merges a repeat into the existing row (quantity + 1), so
      // mirror that here instead of showing a duplicate.
      const key = name.toLowerCase().replace(/\s+/g, " ");
      setEntries((rows) => {
        const same = rows.find((r) => !r.bought && r.name.trim().toLowerCase().replace(/\s+/g, " ") === key);
        if (same) return rows.map((r) => (r === same ? { ...r, quantity: r.quantity + 1 } : r));
        return [
          ...rows,
          { id: `temp-${Date.now()}`, name, added_by: myName, bought: false, quantity: 1, unit: null, price: null, item_id: null },
        ];
      });
      setDraft("");
      toast(t("shop.added"));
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
      toast(t("shop.updateFailed"));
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
      toast(t("shop.removed"));
      router.refresh();
    } catch {
      toast(t("shop.removeFailed"));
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
      toast(t("shop.addedTo", { name: row.name, spot: t(`common.${location as "fridge"}`).toLowerCase() }));
      router.refresh();
    } catch {
      toast(t("shop.kitchenFailed"));
      router.refresh();
    }
  }

  async function clearTicked() {
    const fd = new FormData();
    fd.set("code", code);
    setEntries((rows) => rows.filter((r) => !r.bought));
    try {
      await clearBought(fd);
      toast(t("shop.tickedCleared"));
      router.refresh();
    } catch {
      toast(t("shop.clearFailed"));
      router.refresh();
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(230px,.8fr)] lg:gap-4">
      {/* Main panel */}
      <section className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">{t("shop.basketEyebrow")}</p>
            <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">{t("shop.basketTitle")}</h2>
          </div>
          <span className="grid h-[43px] w-[43px] shrink-0 place-items-center rounded-[14px] bg-[#faeee0] text-[#ae805a]">
            <Icon name="BASKET" size={21} />
          </span>
        </div>

        {/* Low-stock suggestions: Miso only suggests, never buys. */}
        {visibleSuggestions.length > 0 && (
          <div className="mt-4 rounded-xl border border-[#f1dfb8] bg-[#fdf6e6] p-3 dark:border-[#4a3a22] dark:bg-[#2f2618]">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-[#a37c2e] dark:text-[#e2b968]">
              <Icon name="SPARKLES" size={14} /> {t("shop.noticed")}
            </p>
            <ul className="mt-2 grid gap-2">
              {visibleSuggestions.slice(0, 6).map((suggestion) => (
                <li key={suggestion.itemId} className="rounded-lg bg-paper p-2.5">
                  <p className="text-sm text-cocoa">
                    {suggestion.level === "out" ? (
                      <>
                        {t("shop.outOf")} <strong>{suggestion.name}</strong>.
                      </>
                    ) : (
                      <>
                        {t("shop.your")} <strong>{suggestion.name}</strong>{" "}
                        {t("shop.runningLow", { qty: `${suggestion.quantity}${suggestion.unit ? ` ${suggestion.unit}` : ""}` })}
                      </>
                    )}{" "}
                    {t("shop.buyAgain")}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => suggestionAction(suggestion, "add")}
                      className="min-h-8 rounded-lg bg-green-600 px-3 text-xs font-extrabold text-white transition hover:bg-green-700"
                    >
                      {t("shop.addToBasket")}
                    </button>
                    <button
                      type="button"
                      onClick={() => suggestionAction(suggestion, "snoozed")}
                      className="min-h-8 rounded-lg border border-line-warm bg-paper px-3 text-xs font-bold text-cocoa-soft hover:bg-zinc-50 dark:hover:bg-[#3d2e24]"
                    >
                      {t("shop.notNow")}
                    </button>
                    <button
                      type="button"
                      onClick={() => suggestionAction(suggestion, "never")}
                      className="min-h-8 rounded-lg px-2 text-xs font-bold text-zinc-500 hover:text-[#b65f50]"
                    >
                      {t("shop.dontBuy")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Inline add */}
        <form
          onSubmit={add}
          className="mt-4 flex items-center gap-2 rounded-xl border border-[#f0e5d6] bg-[#fbf5ec] p-2 dark:border-zinc-200 dark:bg-zinc-100"
        >
          <span className="pl-1.5 text-cocoa-soft">
            <Icon name="PLUS" size={17} />
          </span>
          <span className="sr-only">{t("common.addToList")}</span>
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t("shop.addPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-sm text-cocoa outline-none placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={adding || !draft.trim()}
            className="min-h-8 rounded-lg bg-green-600 px-3 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
          >
            {adding ? t("shop.adding") : t("shop.addItem")}
          </button>
        </form>

        {/* Progress row */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-0.5 dark:border-[#3d2e24] py-2.5 text-xs font-bold text-zinc-500">
          <span>
            {toBuy.length === 1 ? t("shop.progressOne", { done: bought.length }) : t("shop.progress", { n: toBuy.length, done: bought.length })}
          </span>
          {bought.length > 0 && (
            <button type="button" onClick={clearTicked} className="text-[0.6875rem] font-extrabold text-terracotta hover:underline">
              {t("shop.clearTicked")}
            </button>
          )}
        </div>

        {/* Rows */}
        {entries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-zinc-300 p-6 text-center">
            <Image src="/showcase/miso-app-icon.jpg" alt={t("kitchen.misoAlt")} width={72} height={72} className="h-[72px] w-[72px] rounded-[20px] object-cover" />
            <h3 className="mt-1 font-heading text-base font-bold text-cocoa">{t("shop.allClear")}</h3>
            <p className="text-sm text-zinc-500">{t("shop.allClearText")}</p>
          </div>
        ) : (
          <div className="grid">
            {[...toBuy, ...bought].map((row) => (
              <BasketRow
                key={row.id}
                row={row}
                onToggle={() => toggle(row, !row.bought)}
                onBuy={() => setPromptFor(promptFor?.id === row.id ? null : row)}
                onRemove={() => remove(row)}
                onSave={(changes) => saveEntry(row, changes)}
              />
            ))}
          </div>
        )}

        {/* Buy spot picker */}
        {promptFor && (
          <div className="mt-3 rounded-xl border border-line-warm bg-paper-2 p-3">
            <p className="text-xs font-bold text-cocoa">{t("shop.whereGoes", { name: promptFor.name })}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["fridge", "freezer", "pantry"] as const).map((spot) => (
                <button
                  key={spot}
                  type="button"
                  onClick={() => buy(promptFor, spot)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition hover:brightness-95 ${SPOT_TONES[spot]}`}
                >
                  <Icon name={spot === "fridge" ? "FRIDGE" : spot === "freezer" ? "SNOW" : "PANTRY"} size={13} />
                  {t(`common.${spot}`)}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Estimated total + clear basket */}
        {entries.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fbf5ec] px-3 py-2.5 dark:bg-[#2f231b]">
            <div>
              <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">{t("shop.estimate")}</p>
              <p className="font-heading text-lg font-bold text-cocoa">{formatRM(estimate.total)}</p>
              {estimate.unpriced > 0 && (
                <p className="text-[0.6875rem] text-zinc-500">
                  {estimate.unpriced === 1 ? t("shop.unpricedOne") : t("shop.unpriced", { n: estimate.unpriced })}
                </p>
              )}
            </div>
            {confirmClear ? (
              <span className="flex items-center gap-2">
                <span className="text-xs font-bold text-cocoa">{t("shop.emptyAll")}</span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="min-h-8 rounded-lg bg-[#b65f50] px-3 text-xs font-extrabold text-white hover:brightness-95"
                >
                  {t("shop.clear")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-8 rounded-lg px-2 text-xs font-bold text-zinc-500 hover:text-cocoa"
                >
                  {t("common.cancel")}
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-8 rounded-lg border border-line-warm bg-paper px-3 text-xs font-extrabold text-cocoa-soft hover:bg-zinc-50 dark:hover:bg-[#3d2e24]"
              >
                {t("shop.clearBasket")}
              </button>
            )}
          </div>
        )}

      </section>

      {/* Aside: Miso note + tip */}
      <aside className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
        <div className="relative overflow-hidden rounded-[18px] border border-[#efddca] bg-[#f5e6d7] p-5 text-center dark:border-zinc-200 dark:bg-zinc-100">
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt={t("kitchen.misoAlt")}
            width={92}
            height={92}
            className="mx-auto h-[92px] w-[92px] rotate-[-4deg] rounded-[22px] border-4 border-[#fff7eb] object-cover dark:border-zinc-200"
          />
          <p className="font-accent mt-1 text-[0.9375rem] text-[#bc835e] dark:text-caramel">{t("shop.dontForget")}</p>
          <h3 className="mt-1.5 font-heading text-lg font-bold leading-tight text-cocoa">
            {t("shop.lovelyShop")}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            {t("shop.lovelyShopText")}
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
            <strong className="font-heading text-[0.8125rem] font-bold">{t("shop.tip")}</strong>
            <p className="mt-1 text-xs leading-relaxed text-sky-700">
              {t("shop.tipText")}
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

/** One basket row: tick, name, quantity stepper, price per unit and line
 * total, Buy (to kitchen) and remove. Wraps to two lines on phones. */
function BasketRow({
  row,
  onToggle,
  onBuy,
  onRemove,
  onSave,
}: {
  row: ShoppingRow;
  onToggle: () => void;
  onBuy: () => void;
  onRemove: () => void;
  onSave: (changes: { quantity?: number; price?: number | null }) => void;
}) {
  const [priceDraft, setPriceDraft] = useState(row.price == null ? "" : String(row.price));
  const t = useT();
  const step = row.quantity < 1 ? 0.25 : 1;

  function commitPrice() {
    const text = priceDraft.trim();
    const value = text === "" ? null : Number(text);
    if (value != null && (!Number.isFinite(value) || value < 0)) {
      setPriceDraft(row.price == null ? "" : String(row.price));
      return;
    }
    const rounded = value == null ? null : Math.round(value * 100) / 100;
    if (rounded !== row.price) onSave({ price: rounded });
  }

  const lineTotal = row.price == null ? null : row.price * row.quantity;

  return (
    <div className={`border-b border-zinc-100 py-2.5 last:border-0 dark:border-[#3d2e24] ${row.bought ? "opacity-70" : ""}`}>
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onToggle}
          aria-label={row.bought ? t("shop.unmarkAria", { name: row.name }) : t("shop.markAria", { name: row.name })}
          className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1.5px] ${
            row.bought ? "border-sage bg-sage text-white" : "border-[#d9c7b3] bg-paper"
          }`}
        >
          {row.bought && <Icon name="CHECK" size={12} />}
        </button>
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-bold ${row.bought ? "text-zinc-400 line-through" : "text-zinc-700"}`}>
            {row.name}
          </span>
          <small className="block truncate text-[0.625rem] text-zinc-400">
            {row.item_id ? t("shop.restocks") : row.added_by ? t("shop.addedBy", { name: row.added_by }) : ""}
          </small>
        </span>
        {!row.bought && !row.item_id && (
          <button
            type="button"
            onClick={onBuy}
            className="rounded-lg bg-sage-pale px-2 py-1 text-xs font-bold text-sky-700 hover:brightness-95"
          >
            {t("shop.buy")}
          </button>
        )}
        <button
          type="button"
          onClick={onRemove}
          aria-label={t("shop.removeAria", { name: row.name })}
          className="grid h-7 w-7 place-items-center rounded-md text-zinc-400 hover:bg-[#f8e7e2] hover:text-[#b65f50] dark:hover:bg-[#3d2620]"
        >
          <Icon name="TRASH" size={13} />
        </button>
      </div>
      {!row.bought ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 pl-[30px]">
          <span className="inline-flex items-center rounded-lg border border-zinc-200 bg-paper-2">
            <button
              type="button"
              onClick={() => onSave({ quantity: Math.round((row.quantity - step) * 100) / 100 })}
              disabled={row.quantity - step <= 0}
              aria-label={t("shop.lessAria", { name: row.name })}
              className="grid h-7 w-7 place-items-center text-zinc-500 disabled:opacity-40"
            >
              <Icon name="MINUS" size={12} />
            </button>
            <span className="min-w-[2.5rem] text-center text-xs font-extrabold text-cocoa">
              {row.quantity}
              {row.unit ? ` ${row.unit}` : ""}
            </span>
            <button
              type="button"
              onClick={() => onSave({ quantity: Math.round((row.quantity + step) * 100) / 100 })}
              aria-label={t("shop.moreAria", { name: row.name })}
              className="grid h-7 w-7 place-items-center text-zinc-500"
            >
              <Icon name="PLUS" size={12} />
            </button>
          </span>
          <label className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-paper-2 px-2 text-xs text-zinc-500">
            RM
            <input
              value={priceDraft}
              onChange={(event) => setPriceDraft(event.target.value)}
              onBlur={commitPrice}
              onKeyDown={(event) => {
                if (event.key === "Enter") (event.target as HTMLInputElement).blur();
              }}
              inputMode="decimal"
              placeholder={t("shop.pricePlaceholder")}
              aria-label={t("shop.priceAria", { name: row.name })}
              className="w-14 bg-transparent font-bold text-cocoa outline-none placeholder:font-normal placeholder:text-zinc-400"
            />
            <span className="text-[0.625rem]">{t("shop.each")}</span>
          </label>
          {lineTotal != null && (
            <span className="ml-auto text-xs font-extrabold text-cocoa">{formatRM(lineTotal)}</span>
          )}
        </div>
      ) : (
        lineTotal != null && (
          <p className="mt-1 pl-[30px] text-[0.6875rem] text-zinc-400">
            {row.quantity}
            {row.unit ? ` ${row.unit}` : ""} · {formatRM(lineTotal)}
          </p>
        )
      )}
    </div>
  );
}
