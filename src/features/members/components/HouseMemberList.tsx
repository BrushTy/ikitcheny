"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import { getHouseMembers, type HouseMember } from "@/features/members/actions";

/** Read-only members list with role badges (Main owner / Owner / Member) and
 * masked emails. Used by the Members page; the House settings page reuses it
 * via MembersCard, which adds owner actions on top. */
export default function HouseMemberList({ code }: { code: string }) {
  const [members, setMembers] = useState<HouseMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  useEffect(() => {
    getHouseMembers(code)
      .then(setMembers)
      .catch((e) => setError(e instanceof Error ? e.message : t("members.loadFailed")));
  }, [code, t]);

  if (error) {
    return (
      <p className="rounded-2xl bg-white p-4 text-sm text-red-700 shadow-sm dark:bg-zinc-100">{error}</p>
    );
  }

  if (!members) {
    return (
      <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
        <div className="h-3 w-24 animate-pulse rounded-md bg-zinc-200" />
        <div className="mt-2 h-10 w-full animate-pulse rounded-md bg-zinc-200" />
        <div className="mt-2 h-10 w-full animate-pulse rounded-md bg-zinc-200" />
      </div>
    );
  }

  if (members.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-4 text-sm text-zinc-500 shadow-sm dark:bg-zinc-100">
        {t("members.none")}
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
      {members.map((m) => (
        <li key={m.userId} className="text-sm">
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
            {m.role === "member" && (
              <span className="ml-1.5 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-100">
                {t("members.member")}
              </span>
            )}
            {m.isMe && <span className="ml-1.5 text-xs text-zinc-400 dark:text-zinc-500">{t("members.you")}</span>}
          </span>
          {m.maskedEmail && <span className="block truncate text-xs text-zinc-500">{m.maskedEmail}</span>}
        </li>
      ))}
    </ul>
  );
}
