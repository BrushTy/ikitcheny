"use client";

import { useState, useTransition } from "react";
import { setPurchaseTotal } from "@/features/shopping/actions";
import { formatRM } from "@/lib/stock";
import { useT } from "@/i18n/client";

/** What was paid for one purchase: tap to add or correct the amount (the
 * basket's estimate is only a guess until the receipt is in). */
export default function PurchasePrice({ code, id, name, total }: { code: string; id: string; name: string; total: number | null }) {
  const [editing, setEditing] = useState(false);
  const t = useT();
  const [draft, setDraft] = useState(total == null ? "" : total.toFixed(2));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    const next = draft.trim();
    const unchanged = next === (total == null ? "" : total.toFixed(2));
    if (unchanged) {
      setEditing(false);
      setError(null);
      return;
    }
    startTransition(async () => {
      const result = await setPurchaseTotal(code, id, next);
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setEditing(false);
    });
  }

  if (editing) {
    return (
      <span className="flex flex-col items-end gap-0.5">
        <span className="inline-flex items-center gap-1 rounded-lg border border-caramel bg-paper px-2 py-1">
          <span className="text-[0.6875rem] font-bold text-zinc-400">RM</span>
          <input
            autoFocus
            inputMode="decimal"
            value={draft}
            disabled={pending}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
              if (event.key === "Enter") save();
              if (event.key === "Escape") {
                setDraft(total == null ? "" : total.toFixed(2));
                setEditing(false);
                setError(null);
              }
            }}
            aria-label={t("spend.paidAria", { name })}
            placeholder="0.00"
            className="w-16 bg-transparent text-right text-sm font-extrabold text-cocoa outline-none"
          />
        </span>
        {error && <small className="text-[0.625rem] font-bold text-[#b65f50]">{error}</small>}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title={total == null ? t("spend.addPaid") : t("spend.changePaid")}
      className={`rounded-lg px-2 py-1 text-sm font-extrabold transition hover:bg-paper-2 dark:hover:bg-[#3d2e24] ${
        total == null ? "text-xs text-terracotta underline-offset-2 hover:underline" : "text-cocoa"
      }`}
    >
      {total == null ? t("spend.addPrice") : formatRM(total)}
    </button>
  );
}
