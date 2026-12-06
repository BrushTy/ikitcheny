"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { addRestockToBasket } from "@/features/shopping/actions";
import { putBackItem } from "@/features/inventory/actions";
import { ingredientIcon } from "@/lib/ingredientIcon";
import { localeOf } from "@/i18n/config";
import { useLang, useT } from "@/i18n/client";

export type HistoryRow = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  location: string;
  /** "used" = used up, "wasted" = thrown away. */
  status: "used" | "wasted";
  finished_at: string;
  finished_by: string | null;
};

type Role = "guest" | "member" | "owner" | "outsider";

type Filter = "all" | "used" | "wasted";

const SPOT_TONES: Record<string, string> = {
  fridge: "bg-peach-soft text-terracotta",
  freezer: "bg-sage-pale text-sky-700",
  pantry: "bg-[#f8eadb] text-cocoa-soft",
};

/** Kitchen history board (client): filter chips (All · Used up · Thrown
 * away) and the day-grouped list. Rows stay read-only unless the viewer is
 * a member, who can put an item back or add it to the basket. */
export default function HistoryBoard({
  code,
  items,
  role,
  days,
}: {
  code: string;
  items: HistoryRow[];
  role: Role;
  days: number;
}) {
  const router = useRouter();
  const toast = useToast();
  const t = useT();
  const lang = useLang();
  const canManage = role === "owner" || role === "member";
  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      all: items.length,
      used: items.filter((item) => item.status === "used").length,
      wasted: items.filter((item) => item.status === "wasted").length,
    }),
    [items],
  );

  const filtered = useMemo(
    () => (filter === "all" ? items : items.filter((item) => item.status === filter)),
    [items, filter],
  );

  // Grouped by day, newest first: rows arrive sorted, so a day change starts
  // a new group (same trick as the spending page).
  const daysList = useMemo(() => {
    const locale = localeOf(lang);
    const dayFormat = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kuala_Lumpur" });
    const timeFormat = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kuala_Lumpur" });
    const groups: { label: string; rows: { row: HistoryRow; time: string }[] }[] = [];
    for (const row of filtered) {
      const date = new Date(row.finished_at);
      const label = dayFormat.format(date);
      const time = timeFormat.format(date);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.rows.push({ row, time });
      else groups.push({ label, rows: [{ row, time }] });
    }
    return groups;
  }, [filtered, lang]);

  async function addToBasket(row: HistoryRow) {
    setBusyId(row.id);
    try {
      await addRestockToBasket(code, row.id);
      toast(t("shop.inBasket", { name: row.name }));
      router.refresh();
    } catch {
      toast(t("shop.saveFailed"));
    } finally {
      setBusyId(null);
    }
  }

  async function putBack(row: HistoryRow) {
    setBusyId(row.id);
    try {
      await putBackItem(code, row.id);
      toast(t("history.putBackDone", { name: row.name }));
      router.refresh();
    } catch {
      toast(t("kitchen.updateFailed"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Filter chips */}
      <div
        role="group"
        aria-label={t("kitchen.show")}
        className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
      >
        {([
          { key: "all", label: t("history.filterAll"), icon: "CHECKLIST" as const, value: counts.all },
          { key: "used", label: t("history.usedUp"), icon: "CHECK" as const, value: counts.used },
          { key: "wasted", label: t("history.thrownAway"), icon: "TRASH" as const, value: counts.wasted },
        ] as const).map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => setFilter(chip.key)}
            aria-pressed={filter === chip.key}
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 text-xs font-bold transition ${
              filter === chip.key
                ? "border-transparent bg-caramel text-paper shadow-[0_2px_8px_rgba(107,74,59,0.08)]"
                : "border-line-warm bg-paper text-cocoa-soft hover:bg-zinc-50"
            }`}
          >
            <Icon name={chip.icon} size={14} /> {chip.label}
            <span
              className={`rounded-full px-1.5 text-[0.6875rem] font-extrabold ${
                filter === chip.key ? "bg-white/25" : "bg-zinc-100 text-zinc-500"
              }`}
            >
              {chip.value}
            </span>
          </button>
        ))}
      </div>

      {/* Day-grouped list */}
      {daysList.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-paper p-8 text-center">
          <span className="grid h-[72px] w-[72px] place-items-center rounded-[22px] bg-[#f8eadb] text-cocoa-soft">
            <Icon name="CLOCK" size={30} />
          </span>
          <h3 className="mt-1 font-heading text-lg font-bold text-cocoa">{t("history.emptyTitle")}</h3>
          <p className="max-w-xs text-sm text-zinc-500">{t("history.emptyText", { n: days })}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {daysList.map((day) => (
            <section key={day.label}>
              <h2 className="font-heading text-[0.9375rem] font-bold text-zinc-700">{day.label}</h2>
              <div className="mt-2 grid gap-2">
                {day.rows.map(({ row, time }) => (
                  <article
                    key={row.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[15px] border border-line-warm bg-paper p-3"
                  >
                    <span
                      className={`grid h-[43px] w-[43px] shrink-0 place-items-center rounded-xl ${SPOT_TONES[row.location] ?? SPOT_TONES.fridge}`}
                    >
                      <Icon name={ingredientIcon(row.name, row.location)} size={21} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="truncate font-heading text-[0.8125rem] font-bold text-cocoa">{row.name}</h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[0.625rem] font-bold ${
                            row.status === "used"
                              ? "bg-sage-pale text-sky-700"
                              : "bg-[#f8e3df] text-[#a84e43] dark:bg-[#3d2620] dark:text-[#e59a8c]"
                          }`}
                        >
                          {row.status === "used" ? t("history.usedUp") : t("history.thrownAway")}
                        </span>
                      </div>
                      <small className="mt-0.5 block truncate text-xs text-zinc-500">
                        {Number(row.quantity)}
                        {row.unit ? ` ${row.unit}` : ""} · {t(`common.${row.location as "fridge"}`)} ·{" "}
                        {row.finished_by
                          ? t("history.byName", { name: row.finished_by })
                          : t("history.byGuest")}
                        {` · ${time}`}
                      </small>
                    </div>
                    {canManage && (
                      <div className="flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          onClick={() => addToBasket(row)}
                          disabled={busyId === row.id}
                          className="min-h-8 rounded-lg bg-green-600 px-3 text-xs font-extrabold text-white transition hover:bg-green-700 disabled:opacity-60"
                        >
                          {t("shop.addToBasket")}
                        </button>
                        <button
                          type="button"
                          onClick={() => putBack(row)}
                          disabled={busyId === row.id}
                          className="min-h-8 rounded-lg border border-line-warm bg-paper px-3 text-xs font-bold text-cocoa-soft hover:bg-zinc-50 disabled:opacity-60 dark:hover:bg-[#3d2e24]"
                        >
                          {t("history.putBack")}
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {canManage && daysList.length > 0 && (
        <p className="text-xs text-zinc-500">
          <Link href={`/h/${code}/shopping`} className="font-bold text-terracotta hover:underline">
            {t("nav.shopping")}
          </Link>{" "}
          — {t("history.basketHint")}
        </p>
      )}
    </div>
  );
}
