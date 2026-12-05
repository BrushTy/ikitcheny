"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
import { changeQuantityById, deleteItemById, finishItemById, editItem } from "@/features/inventory/actions";
import { freshness, expiryCategory, expiryDetail, EXPIRY_LABELS } from "@/lib/dates";
import ScanGroceries from "@/features/ai/components/ScanGroceries";
import { useEscapeClose } from "@/components/useEscapeClose";
import { ingredientIcon } from "@/lib/ingredientIcon";
import { stockLevel, UNIT_SUGGESTIONS, type StockLevel } from "@/lib/stock";

export type BoardItem = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  location: string;
  expires_on: string | null;
  low_stock_at?: number | null;
  price?: number | null;
};

const STOCK_BADGE: Record<StockLevel, { label: string; tone: string }> = {
  in: { label: "In stock", tone: "bg-sage-pale text-sky-700" },
  low: { label: "Low stock", tone: "bg-[#fbf0d4] text-[#a37c2e] dark:bg-[#3d3220] dark:text-[#e2b968]" },
  out: { label: "Out of stock", tone: "bg-[#f8e3df] text-[#a84e43] dark:bg-[#3d2620] dark:text-[#e59a8c]" },
};

type Role = "guest" | "member" | "owner" | "outsider";

const SPOTS = [
  { key: "fridge", label: "Fridge", icon: "FRIDGE" as const },
  { key: "freezer", label: "Freezer", icon: "SNOW" as const },
  { key: "pantry", label: "Pantry", icon: "PANTRY" as const },
];

function spotLabel(location: string): string {
  return SPOTS.find((spot) => spot.key === location)?.label ?? location;
}

const SPOT_TONES: Record<string, string> = {
  fridge: "bg-peach-soft text-terracotta",
  freezer: "bg-sage-pale text-sky-700",
  pantry: "bg-[#f8eadb] text-cocoa-soft",
};

/** Showcase-style kitchen board: count chips, filter tabs (?spot=), search,
 * ingredient card grid with quantity/edit/eaten/thrown/delete, and add/edit
 * modals using the existing server actions. */
export default function KitchenBoard({
  code,
  items: initialItems,
  role,
  today,
  myName,
  defaultExpiry,
}: {
  code: string;
  items: BoardItem[];
  role: Role;
  today: string;
  myName: string | null;
  /** Pre-filled expiry date in the add dialog (the user's "New items expire
   * after N days" setting, applied server-side too). */
  defaultExpiry?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const canManage = role === "owner" || role === "member";
  // The spot filter lives in the URL (?spot=) so home stat cards and links
  // can deep-link into a filtered view; derived, not mirrored in state.
  const spot = searchParams.get("spot") ?? "all";
  const [query, setQuery] = useState("");
  // The add/scan dialogs are open whenever ?add=1 / ?scan=1 are in the URL
  // (quick actions from Home, the header buttons) OR the user just opened
  // one manually. Closing clears both, so refreshes don't reopen them.
  const [manuallyOpened, setManuallyOpened] = useState<"add" | "scan" | null>(null);
  const addOpen = searchParams.get("add") === "1" || manuallyOpened === "add";
  const scanOpen = searchParams.get("scan") === "1" || manuallyOpened === "scan";

  function closeAdd() {
    setManuallyOpened(null);
    const url = new URLSearchParams(searchParams.toString());
    url.delete("add");
    router.replace(`?${url.toString()}`, { scroll: false });
  }

  function closeScan() {
    setManuallyOpened(null);
    const url = new URLSearchParams(searchParams.toString());
    url.delete("scan");
    router.replace(`?${url.toString()}`, { scroll: false });
  }
  const [editing, setEditing] = useState<BoardItem | null>(null);
  const [deleting, setDeleting] = useState<BoardItem | null>(null);
  const [busy, setBusy] = useState(false);

  function applySpot(next: string) {
    const url = new URLSearchParams(searchParams.toString());
    if (next === "all") url.delete("spot");
    else url.set("spot", next);
    router.replace(`?${url.toString()}`, { scroll: false });
  }

  // Focus the search box when the top-bar search icon links here (?focus=search).
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (searchParams.get("focus") === "search") searchRef.current?.focus();
  }, [searchParams]);


  const counts = useMemo(() => {
    const fridge = initialItems.filter((item) => item.location === "fridge").length;
    const freezer = initialItems.filter((item) => item.location === "freezer").length;
    const pantry = initialItems.filter((item) => item.location === "pantry").length;
    const soon = initialItems.filter((item) =>
      ["expired", "today", "soon"].includes(freshness(item.expires_on, today)),
    ).length;
    const low = initialItems.filter((item) => stockLevel(item) !== "in").length;
    return { all: initialItems.length, fridge, freezer, pantry, soon, low };
  }, [initialItems, today]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return initialItems.filter((item) => {
      const matchesSpot =
        spot === "all" ||
        (spot === "soon"
          ? ["expired", "today", "soon"].includes(freshness(item.expires_on, today))
          : spot === "low"
            ? stockLevel(item) !== "in"
            : item.location === spot);
      return matchesSpot && (!needle || item.name.toLowerCase().includes(needle));
    });
  }, [initialItems, spot, query, today]);

  async function changeQty(item: BoardItem, delta: number) {
    try {
      const left = await changeQuantityById(code, item.id, delta);
      toast(
        left === 0
          ? `${item.name} is out of stock. Miso will suggest it for your basket.`
          : delta > 0
            ? "Kitchen quantity updated."
            : "One little portion used.",
      );
      router.refresh();
    } catch {
      toast("Couldn't update the quantity. Try again.");
    }
  }

  async function finish(item: BoardItem, status: "used" | "wasted") {
    try {
      await finishItemById(code, item.id, status);
      toast(status === "used" ? `${item.name} marked as eaten.` : `${item.name} thrown away.`);
      router.refresh();
    } catch {
      toast("Couldn't update the item. Try again.");
    }
  }

  async function remove(item: BoardItem) {
    setBusy(true);
    try {
      await deleteItemById(code, item.id);
      toast(`${item.name} removed from your kitchen.`);
      setDeleting(null);
      router.refresh();
    } catch {
      toast("Couldn't remove the item. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const groupTitle =
    spot === "all"
      ? "Everything in your kitchen"
      : spot === "soon"
        ? "Use these soon"
        : spot === "low"
          ? "Running low or out of stock"
          : `In your ${spotLabel(spot).toLowerCase()}`;

  return (
    <div className="flex flex-col gap-5">
      {/* One row of filter chips with counts (it used to be 5 big count boxes
          plus a second row of filter tabs doing the same job), then search.
          On phones the chips scroll sideways instead of wrapping. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Show"
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {[
            { key: "all", label: "All", icon: "CHECKLIST" as const, value: counts.all },
            { key: "fridge", label: "Fridge", icon: "FRIDGE" as const, value: counts.fridge },
            { key: "freezer", label: "Freezer", icon: "SNOW" as const, value: counts.freezer },
            { key: "pantry", label: "Pantry", icon: "PANTRY" as const, value: counts.pantry },
            { key: "soon", label: "Use soon", icon: "CLOCK" as const, value: counts.soon },
            { key: "low", label: "Low stock", icon: "BASKET" as const, value: counts.low },
          ].map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => applySpot(chip.key)}
              aria-pressed={spot === chip.key}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 text-xs font-bold transition ${
                spot === chip.key
                  ? "border-transparent bg-caramel text-paper shadow-[0_2px_8px_rgba(107,74,59,0.08)]"
                  : "border-line-warm bg-paper text-cocoa-soft hover:bg-zinc-50"
              }`}
            >
              <Icon name={chip.icon} size={14} /> {chip.label}
              <span
                className={`rounded-full px-1.5 text-[0.6875rem] font-extrabold ${
                  spot === chip.key ? "bg-white/25" : (chip.key === "soon" || chip.key === "low") && chip.value > 0 ? "bg-[#fbf0d4] text-[#a37c2e]" : "bg-zinc-100 text-zinc-500"
                }`}
              >
                {chip.value}
              </span>
            </button>
          ))}
        </div>
        <label className="flex h-[38px] items-center gap-2 rounded-xl border border-line-warm bg-paper px-3 text-cocoa-soft sm:h-[34px]">
          <Icon name="SEARCH" size={14} />
          <span className="sr-only">Find an ingredient</span>
          <input
            ref={searchRef}
            id="kitchen-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find an ingredient…"
            className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-zinc-400 sm:w-44 sm:text-xs"
          />
        </label>
      </div>

      {/* Group heading */}
      <div className="flex items-baseline justify-between">
        <h2 className="font-heading text-[1.0625rem] font-bold text-zinc-700">{groupTitle}</h2>
        <span className="text-xs text-zinc-500">
          {filtered.length} {filtered.length === 1 ? "item" : "items"}
        </span>
      </div>

      {/* Card grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-paper p-8 text-center">
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt="Miso the kitchen cat"
            width={82}
            height={82}
            className="h-[82px] w-[82px] rounded-[22px] object-cover"
          />
          <h3 className="mt-1 font-heading text-lg font-bold text-cocoa">Your kitchen is ready for something!</h3>
          <p className="text-sm text-zinc-500">Add an ingredient and Miso will keep it in its happy place.</p>
          <button
            type="button"
            onClick={() => setManuallyOpened("add")}
            className="mt-1 inline-flex items-center gap-2 rounded-xl bg-green-600 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-green-700"
          >
            <Icon name="PLUS" size={14} /> Add an ingredient
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const state = freshness(item.expires_on, today);
            const stock = stockLevel(item);
            const expiryTone =
              state === "expired"
                ? "text-[#b85e51]"
                : state === "soon" || state === "today"
                  ? "text-[#bd803d]"
                  : "text-sky-700";
            return (
              <article
                key={item.id}
                className="rounded-[15px] border border-line-warm bg-paper p-3 transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)]"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className={`grid h-[43px] w-[43px] shrink-0 place-items-center rounded-xl ${SPOT_TONES[item.location] ?? SPOT_TONES.fridge}`}
                  >
                    <Icon name={ingredientIcon(item.name, item.location)} size={21} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-heading text-[0.8125rem] font-bold text-cocoa">{item.name}</h3>
                    <small className="block text-xs text-zinc-500">{spotLabel(item.location)}</small>
                  </div>
                  {canManage && (
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => setEditing(item)}
                        aria-label={`Edit ${item.name}`}
                        title="Edit ingredient"
                        className="grid h-6 w-6 place-items-center rounded-md text-zinc-400 hover:bg-zinc-50 hover:text-cocoa-soft"
                      >
                        <Icon name="EDIT" size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(item)}
                        aria-label={`Delete ${item.name}`}
                        title="Remove ingredient"
                        className="grid h-6 w-6 place-items-center rounded-md text-zinc-400 hover:bg-[#f8e7e2] hover:text-[#b65f50]"
                      >
                        <Icon name="TRASH" size={14} />
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-2.5 dark:border-[#3d2e24]">
                  <strong className="text-xs text-[#6f5645]">
                    {Number(item.quantity)}
                    {item.unit ? ` ${item.unit}` : ""}
                  </strong>
                  <span className={`rounded-full px-2 py-1 text-[0.625rem] font-bold ${STOCK_BADGE[stock].tone}`}>
                    {STOCK_BADGE[stock].label}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className={`flex items-center gap-1 text-xs font-bold ${expiryTone}`}>
                    <Icon name="CALENDAR" size={11} />
                    {item.expires_on ? (
                      <>
                        <span className="font-extrabold">{EXPIRY_LABELS[expiryCategory(item.expires_on, today)]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold">{expiryDetail(item.expires_on, today)}</span>
                      </>
                    ) : (
                      "No expiry date"
                    )}
                  </span>
                  {canManage && (
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => changeQty(item, -Math.min(1, Number(item.quantity)))}
                        disabled={stock === "out"}
                        aria-label={`Use one ${item.name}`}
                        title="Use one"
                        className="grid h-[23px] min-w-[23px] place-items-center rounded-md border border-zinc-200 bg-paper-2 text-zinc-500 hover:bg-[#f9ead8] disabled:opacity-40 dark:hover:bg-[#3d2e24]"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={() => changeQty(item, 1)}
                        aria-label={`Add one ${item.name}`}
                        title="Add one"
                        className="grid h-[23px] min-w-[23px] place-items-center rounded-md border border-zinc-200 bg-paper-2 text-zinc-500 hover:bg-[#f9ead8] dark:hover:bg-[#3d2e24]"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => finish(item, "used")}
                        aria-label={`Mark ${item.name} as eaten`}
                        title="Eaten"
                        className="rounded-lg bg-sage-pale px-2 py-1 text-xs font-bold text-sky-700 hover:brightness-95"
                      >
                        Eaten
                      </button>
                      <button
                        type="button"
                        onClick={() => finish(item, "wasted")}
                        aria-label={`Mark ${item.name} as thrown away`}
                        title="Thrown"
                        className="rounded-lg bg-[#f8e3df] px-2 py-1 text-xs font-bold text-[#a84e43] hover:brightness-95"
                      >
                        Thrown
                      </button>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add modal */}
      {addOpen && (
        <AddDialog
          code={code}
          myName={myName}
          defaultExpiry={defaultExpiry}
          onClose={closeAdd}
          focusReturnId="kitchen-add-trigger"
          onAdded={(name) => {
            toast(`${name} found its place in your kitchen!`);
            closeAdd();
            router.refresh();
          }}
        />
      )}

      {/* Edit modal */}
      {editing && (
        <EditDialog
          code={code}
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={(name) => {
            toast(`${name} updated with love.`);
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      {/* Delete confirm dialog */}
      {deleting && (
        <ConfirmDialog
          item={deleting}
          busy={busy}
          onCancel={() => setDeleting(null)}
          onConfirm={() => remove(deleting)}
        />
      )}

      {/* Scan modal (existing AI flow, opened via ?scan=1 or the buttons) */}
      {scanOpen && <ScanDialog code={code} myName={myName} onClose={closeScan} />}

      {/* Floating scan button on phone */}
      <button
        type="button"
        onClick={() => setManuallyOpened("scan")}
        className="fixed bottom-[86px] right-4 z-40 inline-flex items-center gap-2 rounded-full bg-cocoa px-4 py-3 text-xs font-extrabold text-paper shadow-[0_10px_25px_rgba(71,48,36,0.3)] max-[780px]:inline-flex lg:hidden"
      >
        <Icon name="SCAN" size={16} /> Scan groceries
      </button>
    </div>
  );
}

/* ---------------------------------- dialogs --------------------------------- */

const fieldLabel = "grid gap-1.5 text-[0.625rem] font-extrabold text-[#866d58]";
const fieldInput =
  "h-9 w-full rounded-lg border border-zinc-200 bg-paper-2 px-2.5 text-sm text-cocoa outline-none focus:border-caramel";

function ItemFields({ item, defaultExpiry }: { item?: BoardItem | null; defaultExpiry?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className={`${fieldLabel} col-span-2`}>
        Name
        <input name="name" required maxLength={80} defaultValue={item?.name} className={fieldInput} />
      </label>
      <label className={fieldLabel}>
        Quantity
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
        Unit
        <input name="unit" list="unit-suggestions" maxLength={20} defaultValue={item?.unit ?? ""} placeholder="pcs, kg, g, l, ml…" className={fieldInput} />
        <datalist id="unit-suggestions">
          {UNIT_SUGGESTIONS.map((unit) => (
            <option key={unit} value={unit} />
          ))}
        </datalist>
      </label>
      <label className={fieldLabel}>
        Low stock at
        <input
          name="low_stock_at"
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          defaultValue={item?.low_stock_at ?? ""}
          placeholder="e.g. 1"
          className={fieldInput}
        />
      </label>
      <label className={fieldLabel}>
        Price per unit (RM)
        <input
          name="price"
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          defaultValue={item?.price ?? ""}
          placeholder="Optional"
          className={fieldInput}
        />
      </label>
      <label className={fieldLabel}>
        Spot
        <select name="location" defaultValue={item?.location ?? "fridge"} className={fieldInput}>
          <option value="fridge">Fridge</option>
          <option value="freezer">Freezer</option>
          <option value="pantry">Pantry</option>
        </select>
      </label>
      <label className={fieldLabel}>
        Expiry
        <input name="expires_on" type="date" defaultValue={item?.expires_on ?? defaultExpiry ?? ""} className={fieldInput} />
      </label>
    </div>
  );
}

function AddDialog({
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
      title="Add to your kitchen"
      intro="A new little ingredient has found its place!"
      onClose={onClose}
      focusReturnId={focusReturnId}
    >
      <form onSubmit={onSubmit} className="grid gap-3">
        <input type="hidden" name="code" value={code} />
        <ItemFields defaultExpiry={defaultExpiry} />
        {!myName && (
          <label className={fieldLabel}>
            Your name
            <input name="added_by" maxLength={40} placeholder="Who's adding this?" className={fieldInput} />
          </label>
        )}
        {error && <p className="rounded-lg bg-[#f8e3df] px-3 py-2 text-xs text-[#a84e43]">{error}</p>}
        <div className="mt-1 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-9 rounded-xl bg-zinc-50 px-4 text-xs font-extrabold text-cocoa-soft">
            Close
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-9 rounded-xl bg-green-600 px-4 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
          >
            {busy ? "Adding…" : "Add to kitchen"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditDialog({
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
      setError("Couldn't save the change. Try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title="A little ingredient update" intro={`Fine-tuning ${item.name}.`} onClose={onClose}>
      <form onSubmit={onSubmit} className="grid gap-3">
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="id" value={item.id} />
        <ItemFields item={item} />
        {error && <p className="rounded-lg bg-[#f8e3df] px-3 py-2 text-xs text-[#a84e43]">{error}</p>}
        <div className="mt-1 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-9 rounded-xl bg-zinc-50 px-4 text-xs font-extrabold text-cocoa-soft">
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-9 rounded-xl bg-green-600 px-4 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ConfirmDialog({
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
  return (
    <Modal title={`Remove ${item.name}?`} intro="This takes it out of your kitchen list. This cannot be undone." onClose={onCancel}>
      <div className="mt-1 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="min-h-9 rounded-xl bg-zinc-50 px-4 text-xs font-extrabold text-cocoa-soft">
          Keep it
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="min-h-9 rounded-xl bg-red-600 px-4 text-xs font-extrabold text-white disabled:opacity-60"
        >
          {busy ? "Removing…" : "Remove"}
        </button>
      </div>
    </Modal>
  );
}

/** Scan modal placeholder: the real AI flow lives in ScanGroceries; this
 * wrapper just hosts it in a <dialog>-style overlay. */
function ScanDialog({
  code,
  myName,
  onClose,
}: {
  code: string;
  myName: string | null;
  onClose: () => void;
}) {
  const setOverlayRef = useEscapeClose(true, onClose);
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
      aria-label="Scan groceries"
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
              <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">A little help from Miso</p>
              <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">Let&apos;s welcome your groceries.</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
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
              aria-label="Close"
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
