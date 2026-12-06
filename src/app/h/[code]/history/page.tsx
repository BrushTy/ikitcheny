import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { getHousehold } from "@/database/household-lookup";
import { getKitchenHistory, getKitchenSummary } from "@/features/inventory/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";
import HistoryBoard from "@/features/inventory/components/HistoryBoard";
import { getT } from "@/i18n/server";

/** Kitchen history (#page-history): everything that left the kitchen in the
 * last 60 days — used up or thrown away — grouped by day (Malaysia time),
 * with a 30-day waste summary. Members can put an item back or add it to
 * the basket; guests see the list read-only. */
export default function HistoryPage({ params }: PageProps<"/h/[code]/history">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense>
        {params.then(({ code }) => <History code={code} />)}
      </Suspense>
    </main>
  );
}

/** Last-30-days waste summary shown above the list. */
function Summary({ used, wasted, share, t }: { used: number; wasted: number; share: number | null; t: Awaited<ReturnType<typeof getT>> }) {  return (
    <div className="grid grid-cols-3 gap-2.5">
      <div className="rounded-2xl bg-sage-pale p-3.5 text-sky-700">
        <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em]">{t("history.summaryUsed")}</p>
        <p className="mt-1 font-heading text-2xl font-bold">{used}</p>
      </div>
      <div className="rounded-2xl bg-[#f8e3df] p-3.5 text-[#a84e43] dark:bg-[#3d2620] dark:text-[#e59a8c]">
        <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em]">{t("history.summaryWasted")}</p>
        <p className="mt-1 font-heading text-2xl font-bold">{wasted}</p>
      </div>
      <div className="rounded-2xl bg-[#f8eadb] p-3.5 text-cocoa-soft">
        <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em]">{t("history.summaryShare")}</p>
        <p className="mt-1 font-heading text-2xl font-bold">
          {share == null ? "—" : `${share}%`}
        </p>
      </div>
    </div>
  );
}

async function History({ code }: { code: string }) {
  await connection(); // "last 30 days" depends on today's date
  const household = await getHousehold(code);
  if (!household) notFound();

  const [items, user, summary, t] = await Promise.all([
    getKitchenHistory(household.id),
    getSignedInUser(),
    getKitchenSummary(household.id),
    getT(),
  ]);
  const membership = user ? await getMembership(household.id, user.id) : null;
  const role: "guest" | "member" | "owner" | "outsider" =
    membership === "owner" ? "owner" : membership === "member" ? "member" : user ? "outsider" : "guest";

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            {t("historyPage.eyebrow")}
          </p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">{t("historyPage.title")}</h1>
          <p className="mt-1 text-sm text-zinc-500">{t("historyPage.subtitle")}</p>
        </div>
        <span className="grid h-[43px] w-[43px] shrink-0 place-items-center rounded-[14px] bg-[#f8eadb] text-cocoa-soft">
          <Icon name="CLOCK" size={21} />
        </span>
      </header>

      <Summary used={summary.used} wasted={summary.wasted} share={summary.share} t={t} />

      <HistoryBoard code={code} items={items} role={role} days={60} />
    </div>
  );
}
