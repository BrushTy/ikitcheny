"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getHouseMembers, removeMember } from "@/app/actions";

type Member = { userId: string; name: string; role: "owner" | "member" };

/** Members list for members/owners. The owner sees a Remove button next to
 * each non-owner member (with confirm). */
export default function MembersCard({ code, role }: { code: string; role: "guest" | "member" | "owner" | "outsider" }) {
  const router = useRouter();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (role === "guest" || role === "outsider") return;
    getHouseMembers(code)
      .then(setMembers)
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't load members."));
  }, [code, role]);

  if (role === "guest" || role === "outsider") return null;
  if (error) return null;
  if (!members || members.length === 0) return null;

  async function remove(userId: string) {
    setBusy(true);
    setError(null);
    try {
      await removeMember(code, userId);
      setMembers((prev) => prev?.filter((m) => m.userId !== userId) ?? prev);
      setConfirmId(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't remove the member.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
      <p className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
        👥 Members
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {members.map((m) => (
          <li key={m.userId} className="flex items-center justify-between gap-2 text-sm">
            <span className="min-w-0 truncate">
              {m.name}
              {m.role === "owner" && (
                <span className="ml-1.5 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-zinc-100">
                  Owner
                </span>
              )}
            </span>
            {role === "owner" && m.role !== "owner" ? (
              confirmId === m.userId ? (
                <span className="flex items-center gap-1">
                  <button
                    onClick={() => remove(m.userId)}
                    disabled={busy}
                    className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {busy ? "…" : "Remove"}
                  </button>
                  <button
                    onClick={() => setConfirmId(null)}
                    className="rounded-lg bg-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-100"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  onClick={() => setConfirmId(m.userId)}
                  aria-label={`Remove ${m.name}`}
                  className="rounded-lg px-2 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  Remove
                </button>
              )
            ) : (
              <span className="text-xs text-zinc-400 dark:text-zinc-500">{m.role}</span>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
