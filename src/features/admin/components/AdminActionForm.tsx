"use client";

import { useEffect } from "react";
import { useActionState } from "react";
import type { AdminActionResult } from "@/features/admin/action-helpers";

type State = AdminActionResult | null;

/** Wraps an admin server action for useActionState: submits the form and
 * surfaces the action's success/error result as inline text. The render
 * prop receives [pending, result] so callers can disable buttons. When the
 * action succeeds, onSuccess fires (e.g. to close an inline edit). */
export function AdminActionForm({
  action,
  children,
  className = "",
  successText = "Done.",
  onSuccess,
}: {
  action: (formData: FormData) => Promise<AdminActionResult>;
  children: (state: { pending: boolean; result: State }) => React.ReactNode;
  className?: string;
  successText?: string;
  onSuccess?: () => void;
}) {
  const [result, formAction, pending] = useActionState<State, FormData>(
    async (_prev: State, formData: FormData) => (await action(formData)) as State,
    null,
  );
  useEffect(() => {
    if (result?.ok) onSuccess?.();
  }, [result, onSuccess]);
  return (
    <form action={formAction} className={className}>
      {children({ pending, result })}
      {result?.ok && <p className="mt-1 text-xs font-medium text-green-700">{successText}</p>}
      {!result?.ok && result?.error && <p className="mt-1 text-xs font-medium text-red-700">{result.error}</p>}
    </form>
  );
}
