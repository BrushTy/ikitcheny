"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/Toast";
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
  returnTo,
}: {
  code: string;
  houseName: string;
  signedIn: boolean;
  hasOwner: boolean;
  /** Path to come back to after signing in, e.g. /h/abc/kitchen. */
  returnTo: string;
}) {
  const router = useRouter();
  const toast = useToast();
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
    toast(claim ? `${houseName} is yours now!` : `Welcome to ${houseName}!`);
    router.refresh();
  }

  const title = !signedIn
    ? `Sign in to join ${houseName}`
    : claim
      ? `${houseName} has no owner yet`
      : `You're not part of ${houseName} yet`;
  const text = !signedIn
    ? "You can look around and add items as a guest. Sign in and join to edit, delete and see who's in the house."
    : claim
      ? "Claim it to become the owner: manage members and reset the invite link."
      : "Join to edit and delete items, plan meals and see who's in the house.";

  return (
    <section
      aria-label="Join this house"
      className="flex flex-col gap-3 rounded-[18px] border border-[#f0d9be] bg-[#fff4e6] p-4 shadow-sm sm:flex-row sm:items-center dark:border-[#3d2e24] dark:bg-[#2f231b]"
    >
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-peach-soft text-terracotta">
        <Icon name="USERS" size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-heading text-base font-bold text-cocoa">{title}</p>
        <p className="mt-0.5 text-xs text-zinc-500">{text}</p>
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
          {busy ? (claim ? "Claiming…" : "Joining…") : claim ? "Claim this house" : "Join this house"}
        </button>
      ) : (
        <Link
          href={`/login?next=${encodeURIComponent(returnTo)}`}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-caramel px-5 py-2.5 text-sm font-extrabold text-paper transition hover:brightness-95 active:scale-95"
        >
          <Icon name="USER" size={15} /> Sign in to join
        </Link>
      )}
    </section>
  );
}
