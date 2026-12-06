"use client";

/* Basket row for the shopping board: tick/untick, quantity stepper, price,
 * remove. Split out of ShoppingBoard.tsx. */

import { useState } from "react";
import { Icon } from "@/components/ui/icons";
import { formatRM } from "@/lib/stock";
import type { ShoppingRow } from "./ShoppingBoard";
import { useT } from "@/i18n/client";

// Rows that should show the "What did you pay?" prompt. Module-level so the
// prompt survives the board remount that follows a tick (the page's key
// includes the bought flags, so a refresh recreates every row).
const pendingPricePrompts = new Set<string>();

/** Open the price prompt on a row after it's ticked. */
export function requestPricePrompt(rowId: string) {
  pendingPricePrompts.add(rowId);
}
/** Close/cancel it (e.g. the tick failed). */
export function cancelPricePrompt(rowId: string) {
  pendingPricePrompts.delete(rowId);
}

export function BasketRow({
  row,
  onToggle,
  onBuy,
  onRemove,
  onSave,
  onSaveTotal,
}: {
  row: ShoppingRow;
  onToggle: () => void;
  onBuy: () => void;
  onRemove: () => void;
  onSave: (changes: { quantity?: number; price?: number | null }) => void;
  /** Stores what was actually paid for this ticked row (purchases.total). */
  onSaveTotal: (row: ShoppingRow, value: string) => Promise<boolean>;
}) {
  const [priceDraft, setPriceDraft] = useState(row.price == null ? "" : String(row.price));
  const [totalDraft, setTotalDraft] = useState("");
  const [savingTotal, setSavingTotal] = useState(false);
  // A tick without a price opens the prompt; it survives the post-refresh
  // remount via the module-level set until the user saves or skips it.
  const [askPrice, setAskPrice] = useState(row.bought && pendingPricePrompts.has(row.id));
  const t = useT();
  const step = row.quantity < 1 ? 0.25 : 1;

  function openAsk(open: boolean) {
    if (open) pendingPricePrompts.add(row.id);
    else pendingPricePrompts.delete(row.id);
    setAskPrice(open);
  }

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

  async function saveTotal(value: string) {
    setSavingTotal(true);
    try {
      // Keep the prompt open when saving failed, so the amount isn't lost.
      if (await onSaveTotal(row, value)) {
        openAsk(false);
        setTotalDraft("");
      }
    } finally {
      setSavingTotal(false);
    }
  }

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
        <div className="mt-1 pl-[30px]">
          {/* What was actually paid wins over the estimate. */}
          {row.total != null ? (
            <p className="text-[0.6875rem] text-zinc-400">
              {row.quantity}
              {row.unit ? ` ${row.unit}` : ""} · {t("spend.paidLine", { amount: formatRM(row.total) })}
            </p>
          ) : (
            lineTotal != null && (
              <p className="text-[0.6875rem] text-zinc-400">
                {row.quantity}
                {row.unit ? ` ${row.unit}` : ""} · {formatRM(lineTotal)}
              </p>
            )
          )}
          {/* Ticked without a price: ask what was paid, right on the row. */}
          {askPrice ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void saveTotal(totalDraft);
              }}
              className="mt-1.5 flex flex-wrap items-center gap-2"
            >
              <span className="text-xs font-bold text-cocoa">{t("spend.askPrice")}</span>
              <label className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 bg-paper-2 px-2 text-xs text-zinc-500">
                RM
                <input
                  autoFocus
                  value={totalDraft}
                  onChange={(event) => setTotalDraft(event.target.value)}
                  inputMode="decimal"
                  aria-label={t("spend.paidAria", { name: row.name })}
                  className="w-16 bg-transparent font-bold text-cocoa outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={savingTotal}
                className="rounded-lg bg-sage px-2.5 py-1 text-xs font-extrabold text-white hover:brightness-95 disabled:opacity-60"
              >
                {t("common.save")}
              </button>
              <button
                type="button"
                onClick={() => openAsk(false)}
                className="text-xs font-bold text-zinc-500 hover:text-cocoa"
              >
                {t("spend.skip")}
              </button>
            </form>
          ) : (
            row.total == null && (
              <button
                type="button"
                onClick={() => openAsk(true)}
                className="mt-0.5 text-[0.6875rem] font-extrabold text-terracotta hover:underline"
              >
                {t("spend.addPrice")}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
