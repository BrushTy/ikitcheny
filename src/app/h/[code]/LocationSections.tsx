"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { LOCATIONS } from "@/lib/locations";
import type { Item } from "@/lib/data";
import { useRouter } from "next/navigation";
import { changeQuantityById, deleteItemById, finishItemById } from "@/app/actions";
import PendingButtons from "./ItemActionButtons";
import EditItemForm from "./EditItemForm";

const LABELS: Record<string, string> = {
  fridge: "❄️ Fridge",
  freezer: "🧊 Freezer",
  pantry: "🥫 Pantry",
};

/** Dropdown filter + the fridge/freezer/pantry item lists it controls.
 * Uses optimistic state: quantity/status changes and deletes appear
 * instantly while the server action runs in the background. */
export default function LocationSections({ items, code, today }: { items: Item[]; code: string; today: string }) {
  const [selected, setSelected] = useState("all");

  // Persistent optimistic overrides: quantity deltas and removals applied
  // locally so buttons feel instant. They survive server re-renders and are
  // dropped only when fresh server data confirms the change.
  const [overrides, setOverrides] = useState<{
    deltas: Record<string, number>;
    removed: Set<string>;
  }>({ deltas: {}, removed: new Set() });

  // When fresh server data arrives (items prop changes), the server has
  // already incorporated the previous optimistic change — clear overrides
  // so they don't apply a second time on top of confirmed numbers.
  const lastItems = useRef(items);
  useEffect(() => {
    if (lastItems.current !== items) {
      lastItems.current = items;
      setOverrides({ deltas: {}, removed: new Set() });
    }
  }, [items]);

  const optimisticItems = items
    .filter((item) => !overrides.removed.has(item.id))
    .map((item) =>
      overrides.deltas[item.id] !== undefined
        ? { ...item, quantity: Math.max(0.1, Number(item.quantity) + overrides.deltas[item.id]) }
        : item,
    );

  function applyOverride(action: { kind: "quantity"; id: string; quantity: number } | { kind: "delete"; id: string }) {
    setOverrides((current) => {
      const deltas = { ...current.deltas };
      const removed = new Set(current.removed);
      if (action.kind === "delete") {
        removed.add(action.id);
      } else {
        deltas[action.id] = (deltas[action.id] ?? 0) + action.quantity;
      }
      return { deltas, removed };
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
      {/* Desktop: inventory column is wider than forms, so cards stay single
          column per spot — narrow cards were unreadable. */}
      <ul className="flex flex-col gap-2">
        {here.map((item) => (
          <ItemRow key={item.id} item={item} code={code} today={today} onAction={applyOverride} />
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

type OptimisticAction =
  | { kind: "quantity"; id: string; quantity: number }
  | { kind: "finish"; id: string; status: "used" | "wasted" }
  | { kind: "delete"; id: string };

function ItemRow({
  item,
  code,
  today,
  onAction,
}: {
  item: Item;
  code: string;
  today: string;
  onAction: (action: { kind: "quantity"; id: string; quantity: number } | { kind: "delete"; id: string }) => void;
}) {
  const [, startTransition] = useTransition();
  const router = useRouter();
  const days = item.expires_on
    ? Math.round((Date.parse(`${item.expires_on}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
    : null;
  const state = days === null ? "unknown" : days < 0 ? "expired" : days === 0 ? "today" : days <= 2 ? "soon" : "ok";
  const amount = `${Number(item.quantity)}${item.unit ? ` ${item.unit}` : ""}`;

  function run(
    action: { kind: "quantity"; id: string; quantity: number } | { kind: "delete"; id: string },
    serverAction: () => Promise<void>,
  ) {
    startTransition(() => {
      onAction(action);
      void serverAction()
        .then(() => router.refresh())
        .catch(() => {
          // Failure: refresh pulls real DB data, reconciling overrides away.
          router.refresh();
        });
    });
  }

  return (
    <li className="flex flex-col gap-2 rounded-xl bg-white p-3 shadow-sm dark:bg-zinc-100">
      <div className="min-w-0">
        <p className="truncate font-medium">
          {item.name} <span className="font-normal text-zinc-500 dark:text-zinc-400">· {amount}</span>
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-medium ${BADGE[state]}`}>{badgeLabel(item.expires_on, today)}</span>
          {item.added_by && <span className="text-zinc-500 dark:text-zinc-400">by {item.added_by}</span>}
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        {/* Each button is its own form so the submitter is never ambiguous
            when one action is still pending and the user taps the other. */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run({ kind: "quantity", id: item.id, quantity: -1 }, () => changeQuantityById(code, item.id, -1));
          }}
        >
          <PendingButtons
            buttons={[
              { name: "delta", value: "-1", text: "−", ariaLabel: `Use one ${item.name}`, className: "h-7 w-7 rounded-lg bg-zinc-100 text-sm font-bold text-zinc-700 hover:bg-zinc-200" },
            ]}
          />
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run({ kind: "quantity", id: item.id, quantity: 1 }, () => changeQuantityById(code, item.id, 1));
          }}
        >
          <PendingButtons
            buttons={[
              { name: "delta", value: "1", text: "+", ariaLabel: `Add one ${item.name}`, className: "h-7 w-7 rounded-lg bg-green-50 text-sm font-bold text-green-800 hover:bg-green-100" },
            ]}
          />
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void finishItemById(code, item.id, "used");
          }}
        >
          <PendingButtons
            buttons={[
              { name: "status", value: "used", text: "Eaten", className: "rounded-lg bg-green-50 px-2 py-1.5 text-xs font-semibold text-green-800" },
            ]}
          />
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void finishItemById(code, item.id, "wasted");
          }}
        >
          <PendingButtons
            buttons={[
              { name: "status", value: "wasted", text: "Thrown", className: "rounded-lg bg-zinc-100 px-2 py-1.5 text-xs font-semibold text-zinc-600" },
            ]}
          />
        </form>
        <div className="ml-auto flex items-center gap-0.5">
          <EditItemForm code={code} item={item} />
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run({ kind: "delete", id: item.id }, () => deleteItemById(code, item.id));
            }}
          >
            <button
              aria-label={`Delete ${item.name}`}
              className="rounded-lg px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              Delete
            </button>
          </form>
        </div>
      </div>
    </li>
  );
}
