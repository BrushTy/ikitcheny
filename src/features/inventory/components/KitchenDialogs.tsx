"use client";

/* Add / edit / confirm / scan dialogs for the kitchen board. Split out of
 * KitchenBoard.tsx so the board logic stays readable; they share the field
 * style constants and the BoardItem type with the board. */

import { useState } from "react";
import { Icon } from "@/components/ui/icons";
import { useT } from "@/i18n/client";
import { useEscapeClose } from "@/hooks/useEscapeClose";
import ScanGroceries from "@/features/ai/components/ScanGroceries";
import { editItem } from "@/features/inventory/actions";
import { UNIT_SUGGESTIONS } from "@/lib/stock";
import type { BoardItem } from "./KitchenBoard";

/* ---------------------------------- dialogs --------------------------------- */

const fieldLabel = "grid gap-1.5 text-[0.625rem] font-extrabold text-[#866d58]";
const fieldInput =
  "h-9 w-full rounded-lg border border-zinc-200 bg-paper-2 px-2.5 text-sm text-cocoa outline-none focus:border-caramel";

function ItemFields({ item, defaultExpiry }: { item?: BoardItem | null; defaultExpiry?: string }) {
  const t = useT();
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className={`${fieldLabel} col-span-2`}>
        {t("field.name")}
        <input name="name" required maxLength={80} defaultValue={item?.name} className={fieldInput} />
      </label>
      <label className={fieldLabel}>
        {t("field.quantity")}
        <input
          name="quantity"
          type="number"
          inputMode="decimal"
          min={item ? "0" : "0.01"}
          step="any"
          required
          defaultValue={item ? Number(item.quantity) : 1}
          className={fieldInput}
        />
      </label>
      <label className={fieldLabel}>
        {t("field.unit")}
        <input name="unit" list="unit-suggestions" maxLength={20} defaultValue={item?.unit ?? ""} placeholder={t("field.unitPlaceholder")} className={fieldInput} />
        <datalist id="unit-suggestions">
          {UNIT_SUGGESTIONS.map((unit) => (
            <option key={unit} value={unit} />
          ))}
        </datalist>
      </label>
      <label className={fieldLabel}>
        {t("field.lowStockAt")}
        <input
          name="low_stock_at"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          defaultValue={item?.low_stock_at ?? ""}
          placeholder={t("field.lowStockPlaceholder")}
          className={fieldInput}
        />
      </label>
      <label className={fieldLabel}>
        {t("field.price")}
        <input
          name="price"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          defaultValue={item?.price ?? ""}
          placeholder={t("field.optional")}
          className={fieldInput}
        />
      </label>
      <label className={fieldLabel}>
        {t("field.spot")}
        <select name="location" defaultValue={item?.location ?? "fridge"} className={fieldInput}>
          <option value="fridge">{t("common.fridge")}</option>
          <option value="freezer">{t("common.freezer")}</option>
          <option value="pantry">{t("common.pantry")}</option>
        </select>
      </label>
      <label className={fieldLabel}>
        {t("field.expiry")}
        <input name="expires_on" type="date" defaultValue={item?.expires_on ?? defaultExpiry ?? ""} className={fieldInput} />
      </label>
    </div>
  );
}

export function AddDialog({
  code,
  myName,
  defaultExpiry,
  onClose,
  onAdded,
  focusReturnId,
}: {
  code: string;
  myName: string | null;
  defaultExpiry?: string;
  onClose: () => void;
  onAdded: (name: string) => void;
  focusReturnId?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();
  // Escape focus return handled by <Modal>; the header button gets focus via
  // the Modal's focusReturnId below.

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    setBusy(true);
    setError(null);
    const { addItem } = await import("@/features/inventory/actions");
    const result = await addItem(null, data);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    // addItem reads code from the form; make sure it's present.
    void code;
    onAdded(name);
    onClose();
  }

  return (
    <Modal
      title={t("kitchen.addTitle")}
      intro={t("kitchen.addIntro")}
      onClose={onClose}
      focusReturnId={focusReturnId}
    >
      <form onSubmit={onSubmit} className="grid gap-3">
        <input type="hidden" name="code" value={code} />
        <ItemFields defaultExpiry={defaultExpiry} />
        {!myName && (
          <label className={fieldLabel}>
            {t("field.yourName")}
            <input name="added_by" maxLength={40} placeholder={t("field.whoAdding")} className={fieldInput} />
          </label>
        )}
        {error && <p className="rounded-lg bg-[#f8e3df] px-3 py-2 text-xs text-[#a84e43]">{error}</p>}
        <div className="mt-1 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-9 rounded-xl bg-zinc-50 px-4 text-xs font-extrabold text-cocoa-soft">
            {t("common.close")}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-9 rounded-xl bg-green-600 px-4 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
          >
            {busy ? t("kitchen.adding") : t("kitchen.addToKitchen")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function EditDialog({
  code,
  item,
  onClose,
  onSaved,
}: {
  code: string;
  item: BoardItem;
  onClose: () => void;
  onSaved: (name: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    data.set("code", code);
    data.set("id", item.id);
    setBusy(true);
    setError(null);
    try {
      await editItem(data);
      onSaved(String(data.get("name") ?? item.name));
    } catch {
      setError(t("kitchen.saveFailed"));
      setBusy(false);
    }
  }

  return (
    <Modal title={t("kitchen.editDialogTitle")} intro={t("kitchen.fineTuning", { name: item.name })} onClose={onClose}>
      <form onSubmit={onSubmit} className="grid gap-3">
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="id" value={item.id} />
        <ItemFields item={item} />
        {error && <p className="rounded-lg bg-[#f8e3df] px-3 py-2 text-xs text-[#a84e43]">{error}</p>}
        <div className="mt-1 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-9 rounded-xl bg-zinc-50 px-4 text-xs font-extrabold text-cocoa-soft">
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-9 rounded-xl bg-green-600 px-4 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
          >
            {busy ? t("common.saving") : t("common.save")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmDialog({
  item,
  busy,
  onCancel,
  onConfirm,
}: {
  item: BoardItem;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useT();
  return (
    <Modal title={t("kitchen.removeTitle", { name: item.name })} intro={t("kitchen.removeIntro")} onClose={onCancel}>
      <div className="mt-1 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="min-h-9 rounded-xl bg-zinc-50 px-4 text-xs font-extrabold text-cocoa-soft">
          {t("kitchen.keepIt")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="min-h-9 rounded-xl bg-red-600 px-4 text-xs font-extrabold text-white disabled:opacity-60"
        >
          {busy ? t("kitchen.removing") : t("common.remove")}
        </button>
      </div>
    </Modal>
  );
}

/** Scan modal placeholder: the real AI flow lives in ScanGroceries; this
 * wrapper just hosts it in a <dialog>-style overlay. */
export function ScanDialog({
  code,
  myName,
  onClose,
}: {
  code: string;
  myName: string | null;
  onClose: () => void;
}) {
  const setOverlayRef = useEscapeClose(true, onClose);
  const t = useT();
  return (
    <div
      ref={setOverlayRef}
      // The overlay itself scrolls (overscroll-contain keeps the page behind
      // still), so a tall popup — photo + found items — can be scrolled to
      // the bottom on a phone instead of being cut off.
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/40"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t("kitchen.scanGroceries")}
    >
      <div className="flex min-h-full items-center justify-center p-4 sm:p-6">
        <div
          className="w-full max-w-[500px] rounded-[20px] border border-zinc-200 bg-paper p-6 shadow-[0_25px_100px_rgba(69,45,30,0.24)] sm:max-w-[640px]"
          onClick={(event) => event.stopPropagation()}
        >
          {/* Title + close stay pinned at the top while a long scan result
              scrolls underneath, so closing never needs a scroll back up. */}
          <div className="sticky top-0 z-10 -mx-6 -mt-6 flex items-start justify-between gap-4 rounded-t-[20px] bg-paper px-6 pb-3 pt-6">
            <div>
              <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">{t("kitchen.scanEyebrow")}</p>
              <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">{t("kitchen.scanTitle")}</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="grid h-8 w-8 place-items-center rounded-full bg-zinc-50 text-cocoa-soft hover:bg-zinc-100"
            >
              <Icon name="X" size={15} />
            </button>
          </div>
          <div className="mt-1">
            <ScanGroceries code={code} myName={myName} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Modal({
  title,
  intro,
  onClose,
  children,
  focusReturnId,
}: {
  title: string;
  intro: string;
  onClose: () => void;
  children: React.ReactNode;
  focusReturnId?: string;
}) {
  const setOverlayRef = useEscapeClose(true, onClose, focusReturnId);
  const t = useT();
  return (
    <div
      ref={setOverlayRef}
      // Scrollable overlay, like the scan popup, so a tall form never gets
      // cut off on a small phone.
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex min-h-full items-center justify-center p-4">
        <div
          className="w-full max-w-[470px] rounded-[20px] border border-zinc-200 bg-paper p-6 shadow-[0_25px_100px_rgba(69,45,30,0.24)]"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-heading text-xl font-bold text-cocoa">{title}</h2>
              <p className="mt-1 text-xs text-zinc-500">{intro}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-50 text-cocoa-soft hover:bg-zinc-100"
            >
              <Icon name="X" size={15} />
            </button>
          </div>
          <div className="mt-4">{children}</div>
        </div>
      </div>
    </div>
  );
}
