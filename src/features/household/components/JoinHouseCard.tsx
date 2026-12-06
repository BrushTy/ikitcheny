"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { useT } from "@/i18n/client";
import { claimHousehold, joinHousehold } from "@/features/household/actions";

/** Shown on house pages to anyone who isn't a member yet (e.g. after scanning
 * the house QR). Opening the link only lets you look and add items; joining
 * is a deliberate tap, so a forwarded link alone never makes someone a
 * member.
 *  - signed out: "Sign in to join", returning to this page afterwards
 *  - signed in, house has an owner: "Join this house" (becomes a member)
 *  - signed in, house has no owner: "Claim this house" (becomes the owner) */
export default function JoinHouseCard({
  code,
  houseName,
  signedIn,
  hasOwner,
  memberCount,
  returnTo,
}: {
  code: string;
  houseName: string;
  signedIn: boolean;
  hasOwner: boolean;
  /** Owners + members, shown under the house name to help recognise it. */
  memberCount: number;
  /** Path to come back to after signing in, e.g. /h/abc/kitchen. */
  returnTo: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const claim = signedIn && !hasOwner;

  async function join() {
    setBusy(true);
    setError(null);
    const result = claim ? await claimHousehold(code) : await joinHousehold(code);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    toast(claim ? t("join.yours", { name: houseName }) : t("join.welcome", { name: houseName }));
    router.refresh();
  }

  // The house name gets its own big line (on a phone the top bar is small),
  // with a short line above saying what this card is about.
  const eyebrow = claim ? t("join.noOwner") : signedIn ? t("join.notPart") : t("join.invited");
  const members =
    memberCount === 0 ? t("join.noMembers") : memberCount === 1 ? t("join.oneMember") : t("join.members", { n: memberCount });
  // Guests get two short lists (what they can do now vs. after joining)
  // instead of one long sentence.
  const text = !signedIn
    ? null
    : claim
      ? t("join.claimText")
      : t("join.joinText");

  return (
    <section
      aria-label={t("join.aria")}
      className="flex flex-col gap-3 rounded-[18px] border border-[#f0d9be] bg-[#fff4e6] p-4 shadow-sm sm:flex-row sm:items-center dark:border-[#3d2e24] dark:bg-[#2f231b]"
    >
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-peach-soft text-terracotta">
        <Icon name="HOME" size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-terracotta">{eyebrow}</p>
        <p className="mt-0.5 break-words font-heading text-xl font-bold leading-tight text-cocoa">{houseName}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
          <Icon name="USERS" size={13} className="shrink-0" /> {members}
        </p>
        {text && <p className="mt-1.5 text-xs text-zinc-500">{text}</p>}
        {!signedIn && (
          <div className="mt-1.5 grid gap-0.5 text-xs leading-relaxed text-zinc-500">
            <p>
              <span className="font-extrabold text-cocoa-soft">{t("join.guestCan")}</span>{" "}
              {t("join.guestCanList")}
            </p>
            <p>
              <span className="font-extrabold text-cocoa-soft">{t("join.guestJoinTo")}</span>{" "}
              {t("join.guestJoinToList")}
            </p>
          </div>
        )}
        {error && <p className="mt-1 text-xs font-semibold text-red-700">{error}</p>}
      </div>
      {signedIn ? (
        <button
          type="button"
          onClick={join}
          disabled={busy}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-caramel px-5 py-2.5 text-sm font-extrabold text-paper transition hover:brightness-95 active:scale-95 disabled:opacity-60"
        >
          <Icon name={claim ? "HOME" : "PLUS"} size={15} />
          {busy ? (claim ? t("join.claiming") : t("join.joining")) : claim ? t("join.claim") : t("join.join")}
        </button>
      ) : (
        <Link
          href={`/login?next=${encodeURIComponent(returnTo)}`}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-caramel px-5 py-2.5 text-sm font-extrabold text-paper transition hover:brightness-95 active:scale-95"
        >
          <Icon name="USER" size={15} /> {t("join.signIn")}
        </Link>
      )}
    </section>
  );
}
