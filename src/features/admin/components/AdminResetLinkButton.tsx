"use client";

import { useState } from "react";
import { adminResetInviteLink } from "@/features/admin/actions";
import { Icon } from "@/components/ui/icons";
import { AdminActionForm } from "./AdminActionForm";

/** "Reset invite link" control for the admin house detail page, with the
 * same warning as the member-facing reset. */
export default function AdminResetLinkButton({ houseId, houseName }: { houseId: string; houseName: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
      >
        <Icon name="REFRESH" size={14} /> Reset invite link
      </button>
    );
  }

  return (
    <AdminActionForm action={adminResetInviteLink} className="flex items-center gap-2" successText="Link reset.">
      {({ pending, result }) => (
        <>
          <input type="hidden" name="houseId" value={houseId} />
          <span className="text-xs text-zinc-500">Old links to {houseName} die immediately.</span>
          <button
            type="submit"
            disabled={pending || Boolean(result?.ok)}
            className="rounded-full bg-green-700 px-3 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {pending ? "Resetting…" : "Confirm reset"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="rounded-lg bg-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700"
          >
            Cancel
          </button>
        </>
      )}
    </AdminActionForm>
  );
}
