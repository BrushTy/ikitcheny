import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { getHousehold } from "@/database/household-lookup";
import { getPurchases, type Purchase } from "@/features/spending/queries";
import { formatRM } from "@/lib/stock";
import { currentMonthKey, isMonthKey, monthKeyOf, monthLabel, monthStartISO, shiftMonth } from "@/lib/months";
import { ingredientIcon } from "@/lib/ingredientIcon";
import PurchasePrice from "@/features/spending/components/PurchasePrice";
import { SpendingSkeleton } from "@/features/household/components/PageSkeletons";
import { getLang } from "@/i18n/server";
import { makeT } from "@/i18n/translate";
import { localeOf } from "@/i18n/config";

/** Grocery spending tracker: what the house spent each month, the last six
 * months at a glance, what the money went on, and the shopping history
 * (every basket item ticked as purchased), where the amount actually paid
 * can be added or corrected. Months are Malaysia time. */
export default function SpendingPage({ params, searchParams }: PageProps<"/h/[code]/spending">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<SpendingSkeleton />}>
        {Promise.all([params, searchParams]).then(([{ code }, query]) => (
          <Spending code={code} month={query.month} />
        ))}
      </Suspense>
    </main>
  );
}

const sum = (rows: Purchase[]) => Math.round(rows.reduce((total, row) => total + (row.total ?? 0), 0) * 100) / 100;

async function Spending({ code, month: rawMonth }: { code: string; month: string | string[] | undefined }) {
  await connection(); // "this month" depends on today's date
  const household = await getHousehold(code);
  if (!household) notFound();
  const lang = await getLang();
  const t = makeT(lang);
  const locale = localeOf(lang);
  const label = (key: string, short = false) => monthLabel(key, short, locale);

  const thisMonth = currentMonthKey();
  const month = isMonthKey(rawMonth) && rawMonth <= thisMonth ? rawMonth : thisMonth;
  const chartMonths = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
  const purchases = await getPurchases(household.id, monthStartISO(chartMonths[0]), monthStartISO(shiftMonth(month, 1)));

  const byMonth = new Map<string, Purchase[]>(chartMonths.map((key) => [key, []]));
  for (const purchase of purchases) byMonth.get(monthKeyOf(purchase.bought_at))?.push(purchase);

  const rows = byMonth.get(month) ?? [];
  const total = sum(rows);
  const previous = sum(byMonth.get(shiftMonth(month, -1)) ?? []);
  const unpriced = rows.filter((row) => row.total == null).length;
  const change = previous > 0 ? Math.round(((total - previous) / previous) * 100) : null;
  const totals = chartMonths.map((key) => ({ key, total: sum(byMonth.get(key) ?? []) }));
  const peak = Math.max(...totals.map((t) => t.total), 1);

  // What the money went on this month (same name = same thing).
  const spendByName = new Map<string, { name: string; total: number; count: number }>();
  for (const row of rows) {
    if (row.total == null) continue;
    const key = row.name.trim().toLowerCase();
    const entry = spendByName.get(key) ?? { name: row.name, total: 0, count: 0 };
    entry.total += row.total;
    entry.count += 1;
    spendByName.set(key, entry);
  }
  const top = [...spendByName.values()].sort((a, b) => b.total - a.total).slice(0, 5);

  // History grouped by day (Malaysia time).
  const dayFormat = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kuala_Lumpur" });
  const timeFormat = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kuala_Lumpur" });
  const days: { label: string; rows: Purchase[] }[] = [];
  for (const row of rows) {
    const label = dayFormat.format(new Date(row.bought_at));
    const last = days[days.length - 1];
    if (last && last.label === label) last.rows.push(row);
    else days.push({ label, rows: [row] });
  }

  const monthHref = (key: string) => `/h/${code}/spending${key === thisMonth ? "" : `?month=${key}`}`;
  const isCurrent = month === thisMonth;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">{t("spend.eyebrow")}</p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">{t("spend.title")}</h1>
          <p className="mt-1 text-sm text-zinc-500">{t("spend.subtitle")}</p>
        </div>
        <Link
          href={`/h/${code}/shopping`}
          className="inline-flex items-center gap-1.5 rounded-full border border-line-warm bg-paper px-3 py-2 text-xs font-extrabold text-cocoa-soft hover:bg-paper-2 dark:hover:bg-[#3d2e24]"
        >
          <Icon name="BASKET" size={14} /> {t("nav.shopping")}
        </Link>
      </header>

      {/* Month switcher */}
      <nav aria-label={t("spend.month")} className="flex items-center justify-between rounded-full border border-line-warm bg-paper p-1">
        <Link
          href={monthHref(shiftMonth(month, -1))}
          aria-label={t("spend.prev", { month: label(shiftMonth(month, -1)) })}
          className="grid h-9 w-9 rotate-180 place-items-center rounded-full text-cocoa-soft hover:bg-paper-2 dark:hover:bg-[#3d2e24]"
        >
          <Icon name="CHEVRON" size={16} />
        </Link>
        <p className="font-heading text-base font-bold text-cocoa">
          {label(month)}
          {isCurrent && <span className="ml-2 rounded-full bg-peach-soft px-2 py-0.5 align-middle text-[0.625rem] font-extrabold text-terracotta">{t("spend.thisMonth")}</span>}
        </p>
        {isCurrent ? (
          <span className="h-9 w-9" aria-hidden="true" />
        ) : (
          <Link
            href={monthHref(shiftMonth(month, 1))}
            aria-label={t("spend.next", { month: label(shiftMonth(month, 1)) })}
            className="grid h-9 w-9 place-items-center rounded-full text-cocoa-soft hover:bg-paper-2 dark:hover:bg-[#3d2e24]"
          >
            <Icon name="CHEVRON" size={16} />
          </Link>
        )}
      </nav>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Monthly summary */}
        <section aria-label={t("spend.summary", { month: label(month) })} className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
          <p className="text-xs font-bold text-zinc-500">{isCurrent ? t("spend.soFar") : t("spend.spentIn", { month: label(month) })}</p>
          <p className="mt-1 font-heading text-4xl font-bold text-cocoa">{formatRM(total)}</p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {change === null ? (
              previous === 0 && total > 0 ? t("spend.nothingBefore") : " "
            ) : (
              <span className={`font-extrabold ${change > 0 ? "text-[#b65f50] dark:text-[#e59a8c]" : "text-sage"}`}>
                {change > 0 ? "▲" : change < 0 ? "▼" : "="} {Math.abs(change)}%
              </span>
            )}
            {change !== null && t("spend.vs", { month: label(shiftMonth(month, -1)), amount: formatRM(previous) })}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-paper-2 px-3 py-2.5">
              <p className="font-heading text-xl font-bold text-cocoa">{rows.length}</p>
              <p className="text-[0.6875rem] font-bold text-zinc-500">{rows.length === 1 ? t("spend.thingBought") : t("spend.thingsBought")}</p>
            </div>
            <div className="rounded-xl bg-paper-2 px-3 py-2.5">
              <p className="font-heading text-xl font-bold text-cocoa">{rows.length - unpriced}</p>
              <p className="text-[0.6875rem] font-bold text-zinc-500">{t("spend.withPrice")}</p>
            </div>
          </div>
          {unpriced > 0 && (
            <p className="mt-3 rounded-xl bg-[#fbf0d4] px-3 py-2 text-xs font-bold text-[#a37c2e] dark:bg-[#3d3220] dark:text-[#e2b968]">
              {unpriced === 1 ? t("spend.unpricedOne") : t("spend.unpriced", { n: unpriced })}
            </p>
          )}
        </section>

        {/* Last six months */}
        <section aria-label={t("spend.sixMonths")} className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
          <p className="text-xs font-bold text-zinc-500">{t("spend.sixMonths")}</p>
          <div className="mt-4 flex h-[150px] items-end gap-2">
            {totals.map(({ key, total: monthTotal }) => (
              <Link
                key={key}
                href={monthHref(key)}
                title={`${label(key)}: ${formatRM(monthTotal)}`}
                aria-label={`${label(key)}: ${formatRM(monthTotal)}`}
                aria-current={key === month ? "true" : undefined}
                className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
              >
                <span className="text-[0.5625rem] font-extrabold text-zinc-500 opacity-0 transition group-hover:opacity-100 group-aria-[current=true]:opacity-100">
                  {monthTotal > 0 ? Math.round(monthTotal) : ""}
                </span>
                <span
                  className={`w-full max-w-[38px] rounded-t-lg transition ${
                    key === month ? "bg-caramel" : "bg-[#f0dcc3] group-hover:bg-[#e8c9a3] dark:bg-[#3d2e24] dark:group-hover:bg-[#4a382c]"
                  }`}
                  style={{ height: `${Math.max(4, (monthTotal / peak) * 110)}px` }}
                />
                <span className={`text-[0.625rem] font-bold ${key === month ? "text-cocoa" : "text-zinc-400"}`}>{label(key, true)}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {top.length > 0 && (
        <section aria-label={t("spend.mostSpent")} className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
          <h2 className="font-heading text-lg font-bold text-cocoa">{t("spend.mostSpent")}</h2>
          <ul className="mt-3 grid gap-2">
            {top.map((entry) => (
              <li key={entry.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
                <span className="truncate text-sm font-bold text-zinc-700">
                  {entry.name}
                  {entry.count > 1 && <span className="font-medium text-zinc-400"> · {entry.count}×</span>}
                </span>
                <span className="text-sm font-extrabold text-cocoa">{formatRM(entry.total)}</span>
                <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-paper-2">
                  <span className="block h-full rounded-full bg-terracotta/70" style={{ width: `${total > 0 ? (entry.total / total) * 100 : 0}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Shopping history */}
      <section aria-label={t("spend.history")} className="rounded-[18px] border border-line-warm bg-paper p-5 shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
        <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-cocoa">
          <Icon name="CLOCK" size={18} className="text-terracotta" /> {t("spend.history")}
        </h2>
        {days.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-500">
            {t("spend.nothingIn", { month: label(month) })}{" "}
            {isCurrent && (
              <>
                {t("spend.tickOff")}{" "}
                <Link href={`/h/${code}/shopping`} className="font-bold text-terracotta hover:underline">
                  {t("spend.shoppingList")}
                </Link>{" "}
                {t("spend.tickOffEnd")}
              </>
            )}
          </p>
        ) : (
          <>
            <div className="mt-2">
            {days.map((day) => (
              <div key={day.label} className="mt-3 first:mt-1">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-1.5 dark:border-[#3d2e24]">
                  <p className="text-[0.6875rem] font-extrabold uppercase tracking-[0.08em] text-zinc-400">{day.label}</p>
                  <p className="text-[0.6875rem] font-extrabold text-zinc-500">{formatRM(sum(day.rows))}</p>
                </div>
                <ul>
                  {day.rows.map((row) => (
                    <li key={row.id} className="flex items-center gap-2.5 border-b border-zinc-100 py-2 last:border-0 dark:border-[#3d2e24]">
                      <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[10px] bg-[#f7eadb] text-[#a77c5c] dark:bg-[#2f231b]">
                        <Icon name={ingredientIcon(row.name, "pantry")} size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-sm text-cocoa">{row.name}</strong>
                        <small className="block truncate text-xs text-zinc-500">
                          {row.quantity}
                          {row.unit ? ` ${row.unit}` : ""} · {timeFormat.format(new Date(row.bought_at))}
                          {" · "}
                          {row.added_by ? t("spend.boughtBy", { name: row.added_by }) : t("spend.boughtByGuest")}
                        </small>
                      </span>
                      <PurchasePrice code={code} id={row.id} name={row.name} total={row.total} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
            </>
        )}
      </section>
    </div>
  );
}
