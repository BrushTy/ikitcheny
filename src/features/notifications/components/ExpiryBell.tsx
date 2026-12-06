"use client";

import { use, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { ingredientIcon } from "@/lib/ingredientIcon";
import { useT } from "@/i18n/client";

/** One item that is expired or expiring soon (worked out on the server). */
export type ExpiryAlert = {
  id: string;
  name: string;
  location: string;
  expiresOn: string;
  category: "expired" | "soon";
  /** "Use today", "Use by tomorrow", "2 days ago"... */
  detail: string;
};

/** Stock a housemate added or restocked recently (not your own). */
export type StockAlert = {
  key: string;
  name: string;
  location: string | null;
  by: string | null;
  kind: "added" | "restocked";
  /** "5 min ago", "yesterday"... */
  when: string;
  /** True when it arrived in the last 24 hours (worked out on the server):
   * only such stock pops up as "news"; the panel keeps 3 days. */
  recent: boolean;
};

export type ExpiryAlerts = { today: string; items: ExpiryAlert[]; added: StockAlert[] };

// "Seen" notes live on this device: which alerts were already looked at
// (badge), and the day the once-a-day reminder was last shown.
const seenKey = (code: string) => `ikitcheny:expiry-seen:${code}`;
const noticeKey = (code: string) => `ikitcheny:expiry-notice:${code}`;
const SERVER = "__server__";
const alertKey = (alert: ExpiryAlert) => `${alert.id}:${alert.expiresOn}:${alert.category}`;

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the bell still works, it just can't remember */
  }
}

// Re-render when this tab changes the notes (useSyncExternalStore).
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
function notify() {
  listeners.forEach((listener) => listener());
}

/** Bell in the house top bar: what to use before it goes off, a badge for
 * anything new since you last looked, and once a day a little reminder
 * bubble from Miso. Links go to recipe ideas (which use the soonest-to-
 * expire food first) and to the kitchen's "Use soon" list. */
export default function ExpiryBell({ code, alertsPromise }: { code: string; alertsPromise: Promise<ExpiryAlerts> }) {
  const { today, items, added } = use(alertsPromise);
  const t = useT();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // On the server (and the first paint) the notes are unknown: no badge
  // until they are read, so it never flashes "everything is new".
  const seenRaw = useSyncExternalStore(subscribe, () => readStorage(seenKey(code)) ?? "", () => SERVER);
  const noticeDay = useSyncExternalStore(subscribe, () => readStorage(noticeKey(code)), () => today);
  const firstVisit = seenRaw === "";
  let seen = new Set<string>();
  try {
    seen = new Set<string>(seenRaw && seenRaw !== SERVER ? (JSON.parse(seenRaw) as string[]) : []);
  } catch {
    /* a damaged note just counts everything as new */
  }
  const known = seenRaw !== SERVER;
  const unseenExpiry = known && !firstVisit ? items.filter((alert) => !seen.has(alertKey(alert))).length : 0;
  // New stock is "news": it pops up until you've looked at it, any time of
  // day — but only things added in the last 24 hours (server-computed). The
  // panel's "Just added" list keeps showing everything from the last 3 days.
  const freshStock = known && !firstVisit ? added.filter((event) => event.recent && !seen.has(`stock:${event.key}`)) : [];
  const unseen = unseenExpiry + freshStock.length;
  const expired = items.filter((alert) => alert.category === "expired");
  const soon = items.filter((alert) => alert.category === "soon");
  const showStockNotice = !open && freshStock.length > 0;
  const showNotice = !open && !showStockNotice && items.length > 0 && noticeDay !== today;

  function markSeen() {
    writeStorage(seenKey(code), JSON.stringify([...items.map(alertKey), ...added.map((event) => `stock:${event.key}`)]));
    writeStorage(noticeKey(code), today);
    notify();
  }

  function toggle() {
    if (!open) markSeen();
    setOpen((value) => !value);
  }

  function dismissStock() {
    writeStorage(seenKey(code), JSON.stringify([...seen, ...added.map((event) => `stock:${event.key}`)]));
    notify();
  }

  function dismissNotice() {
    writeStorage(noticeKey(code), today);
    notify();
  }

  // First visit to this house on this device: there is no seen note yet, so
  // everything current gets marked seen silently — the existing shelf isn't
  // news, and the bubble never shows. "Just added" in the panel is untouched.
  useEffect(() => {
    if (known && !firstVisit) return;
    if (seenRaw === SERVER) return;
    markSeen();
    // Runs once per house code: items/added at this moment are exactly what
    // needs silencing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, known, firstVisit, seenRaw]);

  // The stock bubble hides itself after ~8 seconds and counts as seen, so it
  // never lingers over the page. The × and "Show me" stay live throughout.
  // dismissStock() updates the seen note and re-renders the bubble away —
  // no extra state needed.
  useEffect(() => {
    if (!showStockNotice) return;
    const timer = setTimeout(dismissStock, 8000);
    return () => clearTimeout(timer);
    // dismissStock closes over the current seen list; re-arm when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showStockNotice, seenRaw, code]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const label =
    items.length === 0 && unseen === 0
      ? t("bell.labelNone")
      : unseen > 0
        ? t("bell.labelNew", { n: items.length, new: unseen })
        : t("bell.label", { n: items.length });
  // "Member Two added Eggs" / "Member Two added 3 things" / "4 new things…"
  const stockBy = new Set(freshStock.map((event) => event.by ?? ""));
  const stockWho = freshStock[0]?.by || t("bell.someone");
  const stockHeadline =
    stockBy.size > 1
      ? t("bell.newStockMixed", { n: freshStock.length })
      : freshStock.length === 1
        ? t("bell.newStockOne", { name: stockWho, item: freshStock[0].name })
        : t("bell.newStockMany", { name: stockWho, n: freshStock.length });
  const names = items
    .slice(0, 3)
    .map((alert) => alert.name)
    .join(", ");

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={t("bell.panelTitle")}
        className="relative grid h-[34px] w-[34px] place-items-center rounded-full text-cocoa-soft transition hover:bg-zinc-50"
      >
        <Icon name="BELL" size={18} />
        {unseen > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-terracotta px-1 text-[0.625rem] font-extrabold leading-none text-paper ring-2 ring-cream">
            {unseen > 9 ? "9+" : unseen}
          </span>
        )}
      </button>

      {/* A housemate added groceries: shown until you've looked (max ~8s).
          Phones: a small bubble under the bell. lg and up: a one-line pill
          in the top bar, so it never covers page content. */}
      {showStockNotice && (
        <>
          <div
            role="status"
            className="absolute right-0 top-full z-30 mt-2 w-[min(280px,calc(100vw-24px))] rounded-2xl border border-[#d8e4cf] bg-paper p-3 pr-8 shadow-[0_18px_50px_rgba(69,45,30,0.22)] lg:hidden dark:border-[#3d2e24] dark:bg-[#261b15]"
          >
            <span aria-hidden="true" className="absolute -top-1.5 right-3 h-3 w-3 rotate-45 border-l border-t border-[#d8e4cf] bg-paper dark:border-[#3d2e24] dark:bg-[#261b15]" />
            <button
              type="button"
              onClick={dismissStock}
              aria-label={t("bell.dismiss")}
              className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-cocoa dark:hover:bg-[#3d2e24]"
            >
              <Icon name="X" size={13} />
            </button>
            <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.1em] text-sage">{t("bell.newStock")}</p>
            <p className="mt-1 text-sm font-bold leading-snug text-cocoa">{stockHeadline}</p>
            <p className="mt-0.5 truncate text-xs text-zinc-500">
              {freshStock
                .slice(0, 3)
                .map((event) => event.name)
                .join(", ")}
              {freshStock.length > 3 ? "…" : ""}
            </p>
            <button
              type="button"
              onClick={() => {
                markSeen();
                setOpen(true);
              }}
              className="mt-2 rounded-full bg-caramel px-3 py-1.5 text-xs font-extrabold text-paper hover:brightness-95"
            >
              {t("bell.showMe")}
            </button>
          </div>
          {/* lg and up: a one-line pill inside the top bar, left of the
              bell. It sits over the bar's empty middle, never over the page. */}
          <div
            role="status"
            className="absolute right-full top-1/2 z-30 mr-2 hidden max-w-[420px] -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-[#d8e4cf] bg-paper py-1 pl-3 pr-1 shadow-[0_6px_20px_rgba(69,45,30,0.14)] lg:flex dark:border-[#3d2e24] dark:bg-[#261b15]"
          >
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-sage" />
            <span className="shrink-0 text-[0.625rem] font-extrabold uppercase tracking-[0.1em] text-sage">{t("bell.newShort")}</span>
            <span className="min-w-0 truncate text-xs font-bold text-cocoa">{stockHeadline}</span>
            <button
              type="button"
              onClick={() => {
                markSeen();
                setOpen(true);
              }}
              className="shrink-0 rounded-full bg-caramel px-2.5 py-1 text-[0.6875rem] font-extrabold text-paper hover:brightness-95"
            >
              {t("bell.showMe")}
            </button>
            <button
              type="button"
              onClick={dismissStock}
              aria-label={t("bell.dismiss")}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-cocoa dark:hover:bg-[#3d2e24]"
            >
              <Icon name="X" size={12} />
            </button>
          </div>
        </>
      )}

      {/* Once a day: Miso's reminder bubble under the bell. */}
      {showNotice && (
        <div
          role="status"
          className="absolute right-0 top-full z-30 mt-2 w-[min(300px,calc(100vw-24px))] rounded-2xl border border-[#f0d9be] bg-paper p-3 pr-8 shadow-[0_18px_50px_rgba(69,45,30,0.22)] dark:border-[#3d2e24] dark:bg-[#261b15]"
        >
          <span aria-hidden="true" className="absolute -top-1.5 right-3 h-3 w-3 rotate-45 border-l border-t border-[#f0d9be] bg-paper dark:border-[#3d2e24] dark:bg-[#261b15]" />
          <button
            type="button"
            onClick={dismissNotice}
            aria-label={t("bell.dismiss")}
            className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-cocoa dark:hover:bg-[#3d2e24]"
          >
            <Icon name="X" size={13} />
          </button>
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.1em] text-caramel">{t("bell.reminder")}</p>
          <p className="mt-1 text-sm font-bold leading-snug text-cocoa">
            {items.length === 1 ? t("bell.oneThing") : t("bell.things", { n: items.length })}
            {expired.length > 0 && <span className="text-[#b65f50] dark:text-[#e59a8c]">{t("bell.expiredCount", { n: expired.length })}</span>}
          </p>
          <p className="mt-0.5 truncate text-xs text-zinc-500">
            {names}
            {items.length > 3 ? "…" : ""}
          </p>
          <button
            type="button"
            onClick={() => {
              markSeen();
              setOpen(true);
            }}
            className="mt-2 rounded-full bg-caramel px-3 py-1.5 text-xs font-extrabold text-paper hover:brightness-95"
          >
            {t("bell.showMe")}
          </button>
        </div>
      )}

      {/* The panel is portalled: the top bar's backdrop blur would trap a
          fixed panel inside the 60px bar. */}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label={t("bell.panelTitle")}
            className="fixed right-3 top-[66px] z-[70] flex max-h-[min(560px,calc(100dvh-160px))] w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-line-warm bg-paper shadow-[0_25px_100px_rgba(69,45,30,0.28)] lg:right-10 lg:top-[80px]"
          >
            <div className="border-b border-zinc-100 px-4 pb-3 pt-4 dark:border-[#3d2e24]">
              <p className="flex items-center gap-2 font-heading text-lg font-bold text-cocoa">
                <Icon name="BELL" size={18} className="text-terracotta" /> {t("bell.panelTitle")}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">
                {added.length > 0 ? t("bell.panelSub") : items.length === 0 ? t("bell.nothing") : t("bell.cookFirst")}
              </p>
            </div>
            {(items.length > 0 || added.length > 0) && (
              <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
                {added.length > 0 && (
                  <div className="py-1">
                    <p className="px-2 pb-1 text-[0.625rem] font-extrabold uppercase tracking-[0.1em] text-zinc-400">
                      {t("bell.justAdded")} · {added.length}
                    </p>
                    <ul>
                      {added.map((event) => (
                        <li key={event.key} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-sage-pale text-sky-700">
                            <Icon name={ingredientIcon(event.name, event.location ?? "pantry")} size={16} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <strong className="block truncate text-sm text-cocoa">{event.name}</strong>
                            <small className="block truncate text-[0.6875rem] text-zinc-500">
                              {t(event.kind === "added" ? "bell.addedBy" : "bell.restockedBy", { name: event.by || t("bell.someone") })}
                            </small>
                          </span>
                          <span className="whitespace-nowrap text-[0.6875rem] font-bold text-zinc-400">{event.when}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {[
                  { title: t("expiry.expired"), rows: expired, tone: "bg-[#f8e3df] text-[#a84e43] dark:bg-[#3d2620] dark:text-[#e59a8c]" },
                  { title: t("expiry.soon"), rows: soon, tone: "bg-[#fbf0d4] text-[#a37c2e] dark:bg-[#3d3220] dark:text-[#e2b968]" },
                ]
                  .filter((group) => group.rows.length > 0)
                  .map((group) => (
                    <div key={group.title} className="py-1">
                      <p className="px-2 pb-1 text-[0.625rem] font-extrabold uppercase tracking-[0.1em] text-zinc-400">
                        {group.title} · {group.rows.length}
                      </p>
                      <ul>
                        {group.rows.map((alert) => (
                          <li key={alert.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[#f7eadb] text-[#a77c5c] dark:bg-[#2f231b]">
                              <Icon name={ingredientIcon(alert.name, alert.location)} size={16} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <strong className="block truncate text-sm text-cocoa">{alert.name}</strong>
                              <small className="block text-[0.6875rem] text-zinc-500">{t(`common.${alert.location}` as "common.fridge")}</small>
                            </span>
                            <span className={`whitespace-nowrap rounded-full px-2 py-1 text-[0.6875rem] font-extrabold ${group.tone}`}>
                              {alert.detail}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
            )}
            <div className="flex gap-2 border-t border-zinc-100 p-3 dark:border-[#3d2e24]">
              <Link
                href={`/h/${code}/recipes`}
                onClick={() => setOpen(false)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-caramel px-3 py-2.5 text-xs font-extrabold text-paper hover:brightness-95"
              >
                <Icon name="COOK" size={15} /> {items.length > 0 ? t("bell.cookWith") : t("bell.recipeIdeas")}
              </Link>
              <Link
                href={`/h/${code}/kitchen?spot=soon`}
                onClick={() => setOpen(false)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line-warm px-3 py-2.5 text-xs font-extrabold text-cocoa-soft hover:bg-zinc-50 dark:hover:bg-[#3d2e24]"
              >
                <Icon name="FRIDGE" size={15} /> {t("bell.seeInKitchen")}
              </Link>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
