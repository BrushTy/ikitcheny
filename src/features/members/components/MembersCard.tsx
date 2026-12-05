"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getHouseMembers, removeMember, setMemberRole } from "@/features/members/actions";
import { useT } from "@/i18n/client";
import { Icon } from "@/components/ui/icons";

type Member = {
  userId: string;
  name: string;
  role: "owner" | "member";
  isMainOwner: boolean;
  isMe: boolean;
  maskedEmail: string;
};

type Pending = { kind: "remove" | "makeOwner" | "makeMember"; userId: string } | null;

/** Members list for members/owners. Owners can promote members to owner,
 * demote other owners, and remove anyone but themselves — each with a
 * confirm step. Members see the list read-only. */
export default function MembersCard({ code, role }: { code: string; role: "guest" | "member" | "owner" | "outsider" }) {
  const router = useRouter();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = useT();
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (role === "guest" || role === "outsider") return;
    getHouseMembers(code)
      .then(setMembers)
      .catch((e) => setError(e instanceof Error ? e.message : t("members.loadFailed")));
  }, [code, role, t]);

  if (role === "guest" || role === "outsider") return null;
  // While the members list is in flight, keep a small skeleton in the same
  // card footprint so the card doesn't pop in from nothing.
  if (!members) return <MembersSkeleton />;
  if (members.length === 0) return null;

  async function act(target: NonNullable<Pending>, run: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setBusy(true);
    setError(null);
    const result = await run();
    if (!result.ok) {
      setError(result.error);
      setPending(null);
      setBusy(false);
      return;
    }
    // Update the list locally right away; router.refresh() brings back the
    // authoritative state afterwards.
    if (target.kind === "remove") {
      setMembers((prev) => prev?.filter((m) => m.userId !== target.userId) ?? prev);
    } else {
      setMembers((prev) =>
        prev?.map((m) =>
          m.userId === target.userId
            ? { ...m, role: target.kind === "makeOwner" ? ("owner" as const) : ("member" as const) }
            : m,
        ) ?? prev,
      );
    }
    setPending(null);
    // Pull the authoritative members list (with isMainOwner) from the server
    // so the main-owner badge stays correct after promote/demote/remove.
    try {
      setMembers(await getHouseMembers(code));
    } catch {
      // Keep the optimistic update already applied above.
    }
    router.refresh();
    setBusy(false);
  }

  function confirmButtons(target: NonNullable<Pending>, confirmLabel: string, busyLabel: string, danger: boolean) {
    return (
      <span className="flex items-center gap-1">
        <button
          onClick={() =>
            act(target, async () => {
              if (target.kind === "remove") return removeMember(code, target.userId);
              return setMemberRole(code, target.userId, target.kind === "makeOwner" ? "owner" : "member");
            })
          }
          disabled={busy}
          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60 ${
            danger ? "bg-red-600" : "bg-green-700"
          }`}
        >
          {busy ? busyLabel : confirmLabel}
        </button>
        <button
          onClick={() => setPending(null)}
          className="rounded-lg bg-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-100"
        >
          {t("common.cancel")}
        </button>
      </span>
    );
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100 fade-in-on-load">
      <p className="flex items-center gap-1.5 text-[0.625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-400">
        <Icon name="USERS" size={13} className="text-terracotta" />
        {t("members.title")}
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {members.map((m) => {
          const isSelf = m.isMe;
          const isPendingThis = pending?.userId === m.userId;
          return (
            <li key={m.userId} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate">
                  {m.name}
                  {m.role === "owner" && !m.isMainOwner && (
                    <span className="ml-1.5 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-zinc-100">
                      {t("members.owner")}
                    </span>
                  )}
                  {m.isMainOwner && (
                    <span className="ml-1.5 rounded-full bg-green-700 px-2 py-0.5 text-xs font-semibold text-white">
                      {t("members.mainOwner")}
                    </span>
                  )}
                  {isSelf && <span className="ml-1.5 text-xs text-zinc-400 dark:text-zinc-500">{t("members.you")}</span>}
                </span>
                {m.maskedEmail && <span className="block truncate text-xs text-zinc-500">{m.maskedEmail}</span>}
              </span>
              {role === "owner" &&
                !isSelf &&
                !m.isMainOwner &&
                (isPendingThis ? (
                  pending!.kind === "remove" ? (
                    confirmButtons(pending!, t("members.removeQ"), t("members.removing"), true)
                  ) : pending!.kind === "makeOwner" ? (
                    confirmButtons(pending!, t("members.makeOwnerQ"), t("members.promoting"), false)
                  ) : (
                    confirmButtons(pending!, t("members.makeMemberQ"), t("members.demoting"), false)
                  )
                ) : (
                  <span className="flex shrink-0 items-center gap-1">
                    {m.role === "owner" ? (
                      <button
                        onClick={() => setPending({ kind: "makeMember", userId: m.userId })}
                        className="rounded-lg px-2 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                      >
                        {t("members.makeMember")}
                      </button>
                    ) : (
                      <button
                        onClick={() => setPending({ kind: "makeOwner", userId: m.userId })}
                        className="rounded-lg px-2 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-50"
                      >
                        {t("members.makeOwner")}
                      </button>
                    )}
                    <button
                      onClick={() => setPending({ kind: "remove", userId: m.userId })}
                      aria-label={t("members.removeAria", { name: m.name })}
                      className="rounded-lg px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      {t("members.remove")}
                    </button>
                  </span>
                ))}
            </li>
          );
        })}
      </ul>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}

/** Same card shape as the loaded members list, softly pulsing. */
function MembersSkeleton() {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
      <div className="h-3 w-24 animate-pulse rounded-md bg-zinc-200" />
      <div className="mt-2 h-10 w-full animate-pulse rounded-md bg-zinc-200" />
      <div className="mt-2 h-10 w-full animate-pulse rounded-md bg-zinc-200" />
    </div>
  );
}
