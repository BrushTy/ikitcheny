"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { adminUpdateUserName, adminDeleteUser } from "@/features/admin/actions";
import { AdminActionForm } from "./AdminActionForm";
import { ConfirmDeleteDialog } from "./ConfirmDeleteDialog";
import { Icon } from "@/components/ui/icons";

/** Manage card for one user: edit display name, delete the account
 * (typed-name confirmation). Adding to houses happens via the add-to-house
 * panel; role changes/removal happen from the house detail pages. */
export default function AdminUserManagePanel({
  userId,
  userName,
  userEmail,
  canDelete = true,
}: {
  userId: string;
  userName: string;
  userEmail: string;
  /** False for the signed-in admin's own account and ADMIN_EMAILS accounts. */
  canDelete?: boolean;
}) {
  const [editingName, setEditingName] = useState(false);
  const router = useRouter();

  return (
    <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-lg font-bold">{userName}</p>
          <p className="text-sm text-zinc-600">{userEmail}</p>
        </div>
        <button
          type="button"
          onClick={() => setEditingName((value) => !value)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
        >
          {editingName ? (
            "Close"
          ) : (
            <>
              <Icon name="EDIT" size={14} /> Edit name
            </>
          )}
        </button>
      </div>

      {editingName && (
        <AdminActionForm
          action={adminUpdateUserName}
          className="flex items-center gap-2"
          successText="Name saved."
          onSuccess={() => {
            setEditingName(false);
            // revalidatePath alone can leave the streamed page stale; a
            // router refresh fetches the new name right away.
            router.refresh();
          }}
        >
          {({ pending, result }) => (
            <>
              <input type="hidden" name="userId" value={userId} />
              <input
                name="name"
                defaultValue={userName}
                maxLength={60}
                required
                className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm dark:bg-transparent"
              />
              <button
                type="submit"
                disabled={pending || Boolean(result?.ok)}
                className="rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {pending ? "Saving…" : "Save"}
              </button>
            </>
          )}
        </AdminActionForm>
      )}

      {canDelete && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-200">
          <p className="text-sm text-zinc-600">
            Deleting the account removes all of its house memberships. Blocked if the user is the only owner of any house
            or is an admin.
          </p>
          <ConfirmDeleteDialog
            triggerLabel="Delete account"
            title="Delete this account?"
            description={`This permanently deletes the account ${userEmail} and all of its house memberships.`}
            typedName={userName}
            action={adminDeleteUser}
            hiddenFields={{ userId }}
          />
        </div>
      )}
    </div>
  );
}
