import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { getHousehold } from "@/database/household-lookup";
import { getActiveItems } from "@/features/inventory/queries";
import { getMemberCount } from "@/features/household/queries";
import { getSignedInUser, getMembership, getDisplayName } from "@/database/auth-server";
import { getKitchenPrefs } from "@/features/account/kitchen-prefs/server";
import { addDays, todayISO } from "@/lib/dates";
import { OpenAddButton } from "@/features/inventory/components/OpenAddButton";
import JoinHouseCard from "@/features/household/components/JoinHouseCard";
import { getMainOwnerId } from "@/features/household/actions";
import { KitchenBoardWrapper } from "@/features/inventory/components/KitchenBoardWrapper";
import { KitchenSkeleton, KitchenBoardSkeleton } from "@/features/household/components/PageSkeletons";
import { getT } from "@/i18n/server";

/** My kitchen (showcase #page-kitchen): count chips, filter tabs, search and
 * the ingredient card grid with add/edit modals. The board is a client
 * component fed by cached server data; nothing here blocks on the AI scan. */
export default function KitchenPage({ params }: PageProps<"/h/[code]/kitchen">) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
      <Suspense fallback={<KitchenSkeleton />}>
        {params.then(({ code }) => (
          <Kitchen code={code} />
        ))}
      </Suspense>
    </main>
  );
}

async function Kitchen({ code }: { code: string }) {
  const household = await getHousehold(code);
  if (!household) notFound();

  // getSignedInUser is cache()d — the layout already ran it, so this is free.
  const [items, user] = await Promise.all([getActiveItems(household.id), getSignedInUser()]);
  const membership = user ? await getMembership(household.id, user.id) : null;
  const role: "guest" | "member" | "owner" | "outsider" =
    membership === "owner" ? "owner" : membership === "member" ? "member" : user ? "outsider" : "guest";
  const myName = user ? getDisplayName(user) : null;
  const today = todayISO();
  // The signed-in user's "New items expire after N days" (5 for guests).
  const prefs = await getKitchenPrefs();
  const t = await getT();
  const defaultExpiry = addDays(today, prefs.defaultExpiryDays);

  return (
    <div className="flex flex-col gap-5">
      {/* Page topline */}
      {/* Phone: title then the button underneath; sm+: side by side. */}
      <header className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">
            {t("kitchenPage.eyebrow")}
          </p>
          <h1 className="mt-0.5 font-heading text-3xl font-bold text-cocoa">{t("kitchenPage.title")}</h1>
          <p className="mt-1 text-sm text-zinc-500">{t("kitchenPage.subtitle")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/h/${code}/history`}
            className="inline-flex items-center gap-1.5 rounded-full border border-line-warm bg-paper px-3 py-2 text-xs font-extrabold text-cocoa-soft transition hover:bg-paper-2 dark:hover:bg-[#3d2e24]"
          >
            <Icon name="CLOCK" size={14} /> {t("nav.history")}
          </Link>
          <OpenAddButton label={t("kitchenPage.addStock")} />
        </div>
      </header>

      {/* Not a member yet (guest or signed-in outsider): a Join / Sign in card
          instead of the old "Sign in to edit" line, which was wrong for people
          who were already signed in. */}
      {(role === "outsider" || role === "guest") && (
        <JoinHouseCard
          memberCount={await getMemberCount(household.id)}
          code={code}
          houseName={household.name}
          signedIn={role === "outsider"}
          hasOwner={(await getMainOwnerId(household.id)) !== null}
          returnTo={`/h/${code}/kitchen`}
        />
      )}

      {/* The interactive board (client): chips, tabs, search, grid, modals. */}
      <Suspense fallback={<KitchenBoardSkeleton />}>
        <KitchenBoardWrapper code={code} role={role} today={today} myName={myName} defaultExpiry={defaultExpiry}>
          {items}
        </KitchenBoardWrapper>
      </Suspense>
    </div>
  );
}

