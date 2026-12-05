"use client";

import { useState } from "react";
import { useT } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { leaveHousehold } from "@/features/household/actions";

/** Leave-house control for the Members page (members and non-main owners),
 * with the same confirm step as the StatusStrip version. */
export default function LeaveHouseButton({ code, compact = false }: { code: string; compact?: boolean }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave() {
    setBusy(true);
    setError(null);
    const result = await leaveHousehold(code);
    if (!result.ok) {
      setError(result.error);
      setConfirm(false);
      setBusy(false);
      return;
    }
    router.replace("/");
  }

  if (compact) {
    // Slim inline variant for the home dashboard's quiet role line.
    return (
      <span className="inline-flex items-center gap-1.5">
        {confirm ? (
          <>
            <button
              onClick={leave}
              disabled={busy}
              className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {busy ? t("leave.leaving") : t("leave.yes")}
            </button>
            <button onClick={() => setConfirm(false)} className="text-xs text-zinc-500 underline">
              {t("leave.stay")}
            </button>
          </>
        ) : (
          <button
            onClick={() => {
              setError(null);
              setConfirm(true);
            }}
            className="text-xs font-semibold text-red-700 underline hover:text-red-800"
          >
            {t("leave.button")}
          </button>
        )}
        {error && <span className="text-xs text-red-700">{error}</span>}
      </span>
    );
  }

  return (
    <section className="rounded-2xl border border-red-300 bg-red-50 p-4 dark:border-zinc-300 dark:bg-zinc-100">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-zinc-700 dark:text-zinc-500">
          {t("leave.note")}
        </span>
        {confirm ? (
          <span className="flex items-center gap-1">
            <button
              onClick={leave}
              disabled={busy}
              className="rounded-full bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {busy ? t("leave.leaving") : t("leave.yes")}
            </button>
            <button
              onClick={() => setConfirm(false)}
              className="rounded-lg bg-zinc-200 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-100"
            >
              {t("leave.stay")}
            </button>
          </span>
        ) : (
          <button
            onClick={() => {
              setError(null);
              setConfirm(true);
            }}
            className="text-xs font-semibold text-red-700 underline hover:text-red-800"
          >
            {t("leave.button")}
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </section>
  );
}
