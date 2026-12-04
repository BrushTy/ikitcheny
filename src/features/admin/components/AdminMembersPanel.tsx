"use client";

import { useState } from "react";
import { adminAddMember, adminSetMemberRole, adminRemoveMember } from "@/features/admin/actions";
import { AdminActionForm } from "./AdminActionForm";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";

type Member = {
  userId: string;
  name: string;
  email: string;
  role: "owner" | "member";
  isMainOwner: boolean;
};

/** Members management for the admin house detail page: add by email, change
 * role, remove (owner rules enforced server-side). */
export default function AdminMembersPanel({ houseId, members }: { houseId: string; members: Member[] }) {
  const [adding, setAdding] = useState(false);

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Members</h3>
        <button
          type="button"
          onClick={() => setAdding((value) => !value)}
          className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 dark:bg-zinc-100"
        >
          {adding ? "Close" : "+ Add member"}
        </button>
      </div>

      {adding && (
        <AdminActionForm
          action={adminAddMember}
          className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100"
          successText="Member added."
        >
          {({ pending, result }) => (
            <>
              <input type="hidden" name="houseId" value={houseId} />
              <label htmlFor="member-email" className="text-sm font-medium">
                Email of an existing account
              </label>
              <input
                id="member-email"
                name="email"
                type="email"
                required
                placeholder="user@example.com"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
              />
              <label htmlFor="member-role" className="text-sm font-medium">
                Role
              </label>
              <select
                id="member-role"
                name="role"
                defaultValue="member"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
              >
                <option value="member">Member</option>
                <option value="owner">Owner</option>
              </select>
              <button
                type="submit"
                disabled={pending || Boolean(result?.ok)}
                className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {pending ? "Adding…" : "Add to house"}
              </button>
            </>
          )}
        </AdminActionForm>
      )}

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm dark:bg-zinc-100">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-200 text-xs uppercase tracking-wider text-zinc-500 dark:border-zinc-200">
              <th className="px-4 py-2.5 font-semibold">Name</th>
              <th className="px-4 py-2.5 font-semibold">Email</th>
              <th className="px-4 py-2.5 font-semibold">Role</th>
              <th className="px-4 py-2.5 font-semibold">Manage</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => (
              <tr key={member.userId} className="border-b border-zinc-100 last:border-0 dark:border-zinc-200">
                <td className="px-4 py-2.5 font-medium">{member.name}</td>
                <td className="max-w-56 truncate px-4 py-2.5 text-zinc-600">{member.email || "—"}</td>
                <td className="px-4 py-2.5">
                  {member.isMainOwner ? (
                    <span className="rounded-full bg-green-700 px-2 py-0.5 text-xs font-semibold text-white">Main owner</span>
                  ) : member.role === "owner" ? (
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800 dark:bg-zinc-100">Owner</span>
                  ) : (
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-200">Member</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1">
                    {/* Role switch: offer the opposite role. */}
                    <AdminActionForm action={adminSetMemberRole} successText="Role updated.">
                      {({ pending, result }) => (
                        <>
                          <input type="hidden" name="houseId" value={houseId} />
                          <input type="hidden" name="userId" value={member.userId} />
                          <input type="hidden" name="role" value={member.role === "owner" ? "member" : "owner"} />
                          <button
                            type="submit"
                            disabled={pending || Boolean(result?.ok)}
                            className="rounded-lg px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-60"
                          >
                            {member.role === "owner" ? "Make member" : "Make owner"}
                          </button>
                        </>
                      )}
                    </AdminActionForm>
                    <ConfirmDeleteDialog
                      triggerLabel="Remove"
                      title={`Remove ${member.name} from this house?`}
                      description="Their account stays; only this house membership is deleted."
                      action={adminRemoveMember}
                      hiddenFields={{ houseId, userId: member.userId }}
                      confirmLabel="Remove"
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
