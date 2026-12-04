"use client";

import { useEffect, useRef, useState, ViewTransition } from "react";
import { LOCATIONS } from "@/lib/locations";
import type { Item } from "@/database/queries";
import { useRouter } from "next/navigation";
import { changeQuantityById, deleteItemById, finishItemById } from "@/features/inventory/actions";
import { useToast } from "@/components/Toast";
import { Icon } from "@/components/icons";
import EditItemForm from "./EditItemForm";

const LABELS: Record<string, string> = {
  fridge: "Fridge",
  freezer: "Freezer",
  pantry: "Pantry",
};

/** Set by AddItemForm after a successful add; LocationSections listens and
 * rings the matching card. Keyed by name (addItem returns only the name). */
const JUST_ADDED_EVENT = "ikitcheny:item-added";

export function notifyItemAdded(name: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(JUST_ADDED_EVENT, { detail: { name, at: Date.now() } }));
  }
}

/** Dropdown filter + the fridge/freezer/pantry item lists it controls.
 * Quantity taps are urgent: the number changes instantly and server saves
 * are debounced (one batched call per item after taps settle). */
export default function LocationSections({
  items,
  code,
  today,
  role,
}: {
  items: Item[];
  code: string;
  today: string;
  role: "guest" | "member" | "owner" | "outsider";
}) {
  const canManage = role === "member" || role === "owner";
  const [selected, setSelected] = useState("all");

  // Per-item optimistic state, split into "sent" (saved to the DB, waiting
  // for the refreshed page data) and "unsent" (taps still in the 600ms
  // debounce). Removals are tracked separately.
  const [overrides, setOverrides] = useState<{
    sent: Record<string, number>;
    unsent: Record<string, number>;
    removed: Set<string>;
  }>({ sent: {}, unsent: {}, removed: new Set() });

  // Id of the card that should show the "just added" ring (if it's in view).
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  // An item was added: ring the newest card with that name. Matching by id
  // isn't possible without changing addItem's return shape, so we take the
  // most recently created item with the submitted name.
  useEffect(() => {
    function onAdded(event: Event) {
      const { name, at } = (event as CustomEvent<{ name: string; at: number }>).detail;
      const matches = items.filter((item) => item.name === name);
      if (matches.length === 0) return;
      const newest = matches[matches.length - 1];
      setJustAddedId(newest.id);
      // Race the ring against a later add of the same item.
      setTimeout(() => {
        setJustAddedId((current) => (current === newest.id && Date.now() - at >= 1150 ? null : current));
      }, 1200);
    }
    window.addEventListener(JUST_ADDED_EVENT, onAdded);
    return () => window.removeEventListener(JUST_ADDED_EVENT, onAdded);
  }, [items]);

  // Adjust state when a prop changes — during render, not in an effect, so
  // the reset paints together with the new server items (no flicker frame).
  // "sent" deltas are dropped: the server has already saved them and the new
  // items reflect that. "unsent" taps are kept so an in-flight debounce never
  // flashes back to the old number.
  const [prevItems, setPrevItems] = useState(items);
  if (items !== prevItems) {
    setPrevItems(items);
    setOverrides((current) => {
      const sent = { ...current.sent };
      const unsent = { ...current.unsent };
      for (const item of items) {
        // Whatever the server saved (old quantity + sent delta) is now inside
        // the new quantity, so drop only the sent part.
        if (sent[item.id] !== undefined) delete sent[item.id];
      }
      return { sent, unsent, removed: current.removed };
    });
  }

  // Effective delta per item = sent (saved, not yet reflected in props) + unsent.
  const effectiveDelta = (id: string): number => (overrides.sent[id] ?? 0) + (overrides.unsent[id] ?? 0);

  const optimisticItems = items
    .filter((item) => !overrides.removed.has(item.id))
    .map((item) => {
      const delta = effectiveDelta(item.id);
      return delta !== 0 ? { ...item, quantity: Math.max(0.1, Number(item.quantity) + delta) } : item;
    });

  function applyOverride(action: { kind: "quantity"; id: string; quantity: number } | { kind: "delete"; id: string }) {
    setOverrides((current) => {
      const unsent = { ...current.unsent };
      const removed = new Set(current.removed);
      if (action.kind === "delete") {
        removed.add(action.id);
      } else {
        unsent[action.id] = (unsent[action.id] ?? 0) + action.quantity;
      }
      return { sent: current.sent, unsent, removed };
    });
  }

  /** When a debounced save completes, move that item's unsent delta into
   * "sent" (saved, waiting for the refresh to confirm it). */
  function markSent(id: string, batch: number) {
    setOverrides((current) => {
      const unsent = { ...current.unsent };
      unsent[id] = (unsent[id] ?? 0) - batch;
      const sent = { ...current.sent };
      sent[id] = (sent[id] ?? 0) + batch;
      return { sent, unsent, removed: current.removed };
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-center gap-2 text-sm font-medium">
        <span className="text-zinc-600 dark:text-zinc-400">Show</span>
        <select
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:bg-zinc-100"
          aria-label="Filter items by location"
        >
          <option value="all">All spots ({items.length})</option>
          {LOCATIONS.map((location) => (
            <option key={location} value={location}>
              {LABELS[location]} ({items.filter((item) => item.location === location).length})
            </option>
          ))}
        </select>
      </label>

      {optimisticItems.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-zinc-500 dark:bg-zinc-100">
          Nothing here yet. Add what&apos;s in your fridge above.
        </p>
      ) : (
        LOCATIONS.filter((location) => selected === "all" || selected === location).map((location) => {
          const here = optimisticItems.filter((item) => item.location === location);
          if (here.length === 0) {
            if (selected !== "all") {
              return (
                <p key={location} className="rounded-2xl bg-white p-6 text-center text-zinc-500 shadow-sm dark:bg-zinc-100">
                  Nothing in the {LABELS[location].replace(/^\S+\s/, "").toLowerCase()} right now.
                </p>
              );
            }
            return null;
          }
          return (
            <section key={location}>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {LABELS[location]}
              </h2>
              <ul className="flex flex-col gap-2">
                {here.map((item) => (
                  <ViewTransition
                    key={item.id}
                    name={`item-${item.id}`}
                    enter="item-enter"
                    exit="item-exit"
                    update="item-move"
                  >
                    <ItemRow
                      item={item}
                      code={code}
                      today={today}
                      canManage={canManage}
                      onQuantityDelta={(id, delta) => applyOverride({ kind: "quantity", id, quantity: delta })}
                      onRemove={() => applyOverride({ kind: "delete", id: item.id })}
                      onBatchSent={(id, batch) => markSent(id, batch)}
                      justAdded={item.id === justAddedId}
                    />
                  </ViewTransition>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </div>
  );
}

const BADGE: Record<string, string> = {
  expired: "bg-red-100 text-red-800",
  today: "bg-orange-100 text-orange-800",
  soon: "bg-amber-100 text-amber-800",
  ok: "bg-green-100 text-green-800",
  unknown: "bg-zinc-100 text-zinc-600",
};

function badgeLabel(expiresOn: string | null, today: string): string {
  if (!expiresOn) return "No date";
  const days = Math.round(
    (Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
  if (days < -1) return `Expired ${-days} days ago`;
  if (days === -1) return "Expired yesterday";
  if (days === 0) return "Use today";
  if (days === 1) return "Use by tomorrow";
  return `${days} days left`;
}

const SAVE_DEBOUNCE_MS = 600;

function ItemRow({
  item,
  code,
  today,
  canManage,
  onQuantityDelta,
  onRemove,
  onBatchSent,
  justAdded = false,
}: {
  item: Item;
  code: string;
  today: string;
  canManage: boolean;
  onQuantityDelta: (id: string, delta: number) => void;
  onRemove: () => void;
  onBatchSent: (id: string, batch: number) => void;
  justAdded?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const days = item.expires_on
    ? Math.round((Date.parse(`${item.expires_on}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
    : null;
  const state = days === null ? "unknown" : days < 0 ? "expired" : days === 0 ? "today" : days <= 2 ? "soon" : "ok";
  const amount = `${Number(item.quantity)}${item.unit ? ` ${item.unit}` : ""}`;

  // Accumulates unsent quantity taps for this item; flushed as ONE batched
  // changeQuantityById call 600ms after the last tap. The batch then moves
  // from "unsent" to "sent" in the shared override state.
  const pendingDelta = useRef(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function queueQuantity(delta: number) {
    // Urgent: number changes instantly (plain state update).
    onQuantityDelta(item.id, delta);
    pendingDelta.current += delta;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const batch = pendingDelta.current;
      pendingDelta.current = 0;
      if (batch === 0) return;
      onBatchSent(item.id, batch);
      changeQuantityById(code, item.id, batch)
        .then(() => router.refresh())
        .catch(() => router.refresh());
    }, SAVE_DEBOUNCE_MS);
  }

  return (
    <li className={`flex flex-col gap-2 rounded-xl bg-white p-3 shadow-sm dark:bg-zinc-100 ${justAdded ? "item-just-added" : ""}`}>
      <div className="min-w-0">
        <p className="truncate font-medium">
          {item.name} <span className="font-normal text-zinc-500 dark:text-zinc-400">· {amount}</span>
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-medium ${BADGE[state]}`}>{badgeLabel(item.expires_on, today)}</span>
          {item.added_by && <span className="text-zinc-500 dark:text-zinc-400">by {item.added_by}</span>}
        </div>
      </div>

      {editing ? (
        /* Full-width edit form replaces the whole button row while editing,
           so nothing squeezes and stale quantities can't be mixed in. */
        <EditItemForm
          key={`${item.id}-${item.quantity}`}
          code={code}
          item={item}
          onDone={() => {
            setEditing(false);
            router.refresh();
          }}
        />
      ) : (
        <>
          <div className="flex items-center gap-1.5">
            {/* Each button is its own form so the submitter is never ambiguous. */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                queueQuantity(-1);
              }}
            >
              <button
                type="submit"
                aria-label={`Use one ${item.name}`}
                className="h-7 w-7 rounded-lg bg-zinc-100 text-sm font-bold text-zinc-700 hover:bg-zinc-200"
              >
                −
              </button>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                queueQuantity(1);
              }}
            >
              <button
                type="submit"
                aria-label={`Add one ${item.name}`}
                className="h-7 w-7 rounded-lg bg-green-50 text-sm font-bold text-green-800 hover:bg-green-100"
              >
                +
              </button>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRemove();
                void finishItemById(code, item.id, "used")
                  .then(() => router.refresh())
                  .catch(() => router.refresh());
              }}
            >
              <button
                type="submit"
                title={canManage ? undefined : "Sign in and join this house to mark items eaten"}
                className="rounded-lg bg-green-50 px-2 py-1.5 text-xs font-semibold text-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canManage}
              >
                Eaten
              </button>
            </form>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRemove();
                void finishItemById(code, item.id, "wasted")
                  .then(() => router.refresh())
                  .catch(() => router.refresh());
              }}
            >
              <button
                type="submit"
                title={canManage ? undefined : "Sign in and join this house to mark items thrown"}
                className="rounded-lg bg-zinc-100 px-2 py-1.5 text-xs font-semibold text-zinc-600 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!canManage}
              >
                Thrown
              </button>
            </form>
            <div className="ml-auto flex items-center gap-0.5">
              {canManage ? (
                <>
                  <button
                    onClick={() => setEditing(true)}
                    aria-label={`Edit ${item.name}`}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400"
                  >
                    Edit
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onRemove();
                      void deleteItemById(code, item.id)
                        .then(() => {
                          toast(`${item.name} removed from your kitchen.`);
                          router.refresh();
                        })
                        .catch(() => router.refresh());
                    }}
                  >
                    <button
                      aria-label={`Delete ${item.name}`}
                      className="rounded-lg px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </form>
                </>
              ) : (
                <span
                  title="Sign in and join this house to edit or delete items"
                  className="px-1.5 text-zinc-400 dark:text-zinc-500"
                >
                  <Icon name="LOCK" size={16} />
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </li>
  );
}
