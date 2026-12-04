import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { getActiveItems, getHousehold } from "@/database/queries";
import { getSignedInUser, getMembership } from "@/database/auth-server";
import { freshness, todayISO } from "@/lib/dates";
import StatusStrip from "@/features/household/components/StatusStrip";

/** Home dashboard (showcase "Home" screen, part 1): greeting, four storage /
 * expiry counts, the gentle expiry reminder and quick actions. The featured
 * recipe photo and recipe cards arrive in part 2–3. */
export default function HomePage({ params }: PageProps<"/h/[code]">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<p className="py-20 text-center text-zinc-500">Opening your kitchen…</p>}>
        {params.then(({ code }) => <HomeDashboard code={code} />)}
      </Suspense>
    </main>
  );
}

async function HomeDashboard({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  // getSignedInUser is cache()d — the layout's user is reused, no extra call.
  const user = await getSignedInUser();
  const [items, membership] = await Promise.all([
    getActiveItems(household.id),
    user ? getMembership(household.id, user.id) : Promise.resolve(null),
  ]);
  const today = todayISO();

  const fridge = items.filter((item) => item.location === "fridge").length;
  const freezer = items.filter((item) => item.location === "freezer").length;
  const pantry = items.filter((item) => item.location === "pantry").length;
  const useSoon = items.filter((item) => ["expired", "today", "soon"].includes(freshness(item.expires_on, today)));
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const counts = [
    { icon: "FRIDGE" as const, label: "In the fridge", value: fridge, href: `/h/${code}/kitchen`, tone: "bg-peach-soft text-terracotta" },
    { icon: "SNOW" as const, label: "In the freezer", value: freezer, href: `/h/${code}/kitchen`, tone: "bg-sage-pale text-sky-700" },
    { icon: "PANTRY" as const, label: "In the pantry", value: pantry, href: `/h/${code}/kitchen`, tone: "bg-[#f8eadb] text-cocoa-soft" },
    { icon: "CLOCK" as const, label: "Use these soon", value: useSoon.length, href: `/h/${code}/kitchen`, tone: "bg-[#fbf0d4] text-[#a37c2e]" },
  ];

  const quickActions = [
    { href: `/h/${code}/kitchen`, icon: "PLUS" as const, title: "Add new groceries", text: "Keep your kitchen up to date", tone: "bg-peach-soft text-terracotta" },
    { href: `/h/${code}/recipes`, icon: "SCAN" as const, title: "Cook with what you have", text: "Lovely ideas from your items", tone: "bg-sage-pale text-sky-700" },
    { href: `/h/${code}/shopping`, icon: "BASKET" as const, title: "Shopping list", text: "Everything you need to pick up", tone: "bg-[#fbf0d6] text-[#b79041]" },
  ];

  return (
    <ViewTransition enter="content-enter" default="none">
      <div className="flex flex-col gap-6">
        <header className="flex items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-3xl font-bold leading-tight text-cocoa">
              {greeting}!
            </h1>
            <p className="mt-1.5 text-sm text-zinc-500">
              {household.name} · {items.length} {items.length === 1 ? "item" : "items"} in the kitchen
            </p>
          </div>
          <Link
            href={`/h/${code}/kitchen`}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line-warm bg-paper px-3 py-2 text-xs font-bold text-cocoa-soft hover:bg-cream"
          >
            <Icon name="FRIDGE" size={14} /> My kitchen
          </Link>
        </header>

        {/* Four storage / expiry counts */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {counts.map((count) => (
            <Link
              key={count.label}
              href={count.href}
              className={`flex flex-col gap-1.5 rounded-2xl border border-transparent p-4 transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)] ${count.tone}`}
            >
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/60">
                <Icon name={count.icon} size={16} />
              </span>
              <span className="font-heading text-2xl font-bold leading-none text-cocoa">{count.value}</span>
              <span className="text-xs font-bold text-zinc-600">{count.label}</span>
            </Link>
          ))}
        </div>

        <StatusStrip
          code={code}
          role={membership === "owner" ? "owner" : membership === "member" ? "member" : user ? "outsider" : "guest"}
          hasOwner={true}
          houseName={household.name}
          isMainOwner={false}
          memberCount={1}
        />

        {/* Gentle expiry reminder */}
        <section className="rounded-[18px] border border-line-warm bg-paper p-[17px] shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
          <div className="flex items-center gap-3">
            <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-peach-soft text-terracotta">
              <Icon name="CLOCK" size={18} />
            </span>
            <div>
              <h2 className="font-heading text-lg font-bold text-cocoa">Use these first</h2>
              <p className="text-xs text-zinc-500">Expired, expiring today or in the next few days.</p>
            </div>
          </div>
          <div className="mt-3 grid gap-1.5">
            {useSoon.length === 0 ? (
              <p className="font-accent px-1 py-2 text-sm text-zinc-500">
                All quiet — nothing needs saving today. ✿
              </p>
            ) : (
              useSoon.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 rounded-xl bg-paper-2 px-2.5 py-2 text-sm"
                >
                  <span className="min-w-0 flex-1 truncate font-bold text-cocoa">{item.name}</span>
                  <span className="whitespace-nowrap rounded-full bg-[#fae9d4] px-2 py-1 text-[11px] font-extrabold text-[#a76a37]">
                    {freshness(item.expires_on, today) === "expired"
                      ? "Past date"
                      : freshness(item.expires_on, today) === "today"
                        ? "Today"
                        : "Soon"}
                  </span>
                </div>
              ))
            )}
          </div>
          <Link
            href={`/h/${code}/kitchen`}
            className="mt-2 inline-block px-1 text-xs font-extrabold text-terracotta hover:underline"
          >
            Open my kitchen →
          </Link>
        </section>

        {/* Quick actions */}
        <section className="rounded-[18px] border border-line-warm bg-paper p-[17px] shadow-[0_5px_18px_rgba(107,74,59,0.025)]">
          <h2 className="font-heading text-lg font-bold text-cocoa">Quick actions</h2>
          <div className="mt-2 grid">
            {quickActions.map((action) => (
              <Link
                key={action.title}
                href={action.href}
                className="flex items-center gap-2.5 border-t border-zinc-100 px-0.5 py-2.5 text-sm transition first:border-t-0 hover:bg-cream"
              >
                <span className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-xl ${action.tone}`}>
                  <Icon name={action.icon} size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block font-bold text-cocoa">{action.title}</strong>
                  <small className="mt-0.5 block text-xs text-zinc-500">{action.text}</small>
                </span>
                <span className="text-zinc-400">
                  <Icon name="CHEVRON" size={14} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </ViewTransition>
  );
}
