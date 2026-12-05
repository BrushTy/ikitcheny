"use client";

import { useRef, useState } from "react";
import { setRoutineSlot, clearRoutineSlot } from "@/features/routine/actions";
import { useToast } from "@/components/ui/Toast";
import { Icon } from "@/components/ui/icons";
import { useT } from "@/i18n/client";
import { useRouter } from "next/navigation";

type Fav = { id: string; name: string };

/** One routine slot: shows the planned favourite, or a picker to plan one.
 * Planning wraps the setRoutineSlot action — on success the picker closes
 * and a toast confirms, without a full reload. */
export default function SlotPicker({
  code,
  day,
  meal,
  current,
  favourites,
}: {
  code: string;
  day: number;
  meal: string;
  current: { favouriteId: string; name: string } | null;
  favourites: Fav[];
}) {
  const toast = useToast();
  const t = useT();
  const mealName = t(`slot.${meal as "snack"}`).toLowerCase();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);

  async function plan(formData: FormData) {
    const favouriteId = String(formData.get("favourite_id") ?? "");
    const favourite = favourites.find((f) => f.id === favouriteId);
    if (!favourite) return;
    setBusy(true);
    try {
      await setRoutineSlot(formData);
      setOpen(false);
      toast(t("routine.planned", { name: favourite.name, meal: mealName }));
      router.refresh();
    } catch {
      toast(t("routine.planFailed"));
    } finally {
      setBusy(false);
    }
  }

  if (open) {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <form action={plan} className="flex min-w-0 flex-1 items-center gap-1">
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="day" value={day} />
          <input type="hidden" name="meal" value={meal} />
          <select
            ref={selectRef}
            name="favourite_id"
            aria-label={t("routine.choose")}
            autoFocus
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-xs"
            defaultValue=""
            disabled={busy}
          >
            <option value="" disabled>
              {t("routine.pick")}
            </option>
            {favourites.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <button
            disabled={busy}
            className="shrink-0 rounded-full bg-green-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {busy ? "…" : t("routine.plan")}
          </button>
        </form>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("common.cancel")}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-zinc-100 text-zinc-600"
        >
          <Icon name="X" size={14} />
        </button>
      </div>
    );
  }

  if (!current) {
    return (
      <button
        type="button"
        onClick={() => favourites.length > 0 && setOpen(true)}
        disabled={favourites.length === 0}
        aria-label={t("routine.planAria", { meal: mealName })}
        className={`min-w-0 flex-1 rounded-lg border border-dashed px-2 py-1.5 text-left text-xs ${
          favourites.length === 0
            ? "border-zinc-200 text-zinc-300"
            : "border-zinc-300 text-zinc-500 hover:border-caramel hover:text-terracotta"
        }`}
      >
        {t("routine.planMeal")}
      </button>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <span className="min-w-0 flex-1 truncate rounded-lg bg-peach-soft px-2 py-1.5 text-xs font-semibold text-terracotta">
        {current.name}
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("routine.changeAria", { meal: mealName })}
        className="shrink-0 rounded-lg bg-zinc-100 px-2 py-1.5 text-xs font-semibold text-zinc-600 hover:bg-zinc-200"
      >
        {t("routine.change")}
      </button>
      <form action={clearRoutineSlot}>
        <input type="hidden" name="code" value={code} />
        <input type="hidden" name="day" value={day} />
        <input type="hidden" name="meal" value={meal} />
        <button
          aria-label={t("routine.clearAria", { meal: mealName })}
          className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
        >
          {t("routine.clear")}
        </button>
      </form>
    </div>
  );
}
