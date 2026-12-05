"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { useEscapeClose } from "@/hooks/useEscapeClose";
import type { FavouriteMeal, FavouriteIngredient } from "@/features/favourites/actions";
import MissingListButtons from "./MissingListButtons";
import { CookFavouriteButton } from "./MissingListButtons";
import { useT } from "@/i18n/client";
import { useRouter } from "next/navigation";

type Row = {
  meal: FavouriteMeal;
  lines: { ingredient: FavouriteIngredient; resolvedId: string | null; have: { id: string; quantity: number; unit: string | null } | null }[];
};

/** Favourites board: showcase-style card grid; "View recipe" opens a dialog
 * with the have/missing ingredient list and numbered steps; delete asks for
 * confirmation. Cooking + missing-to-list reuse the existing components. */
export default function FavouritesBoard({ code, rows }: { code: string; rows: Row[] }) {
  const router = useRouter();
  const toast = useToast();
  const t = useT();
  const [open, setOpen] = useState<Row | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const setViewOverlayRef = useEscapeClose(open !== null, () => setOpen(null));
  const setDeleteOverlayRef = useEscapeClose(confirmDelete !== null, () => setConfirmDelete(null));

  async function remove(row: Row) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("code", code);
      fd.set("id", row.meal.id);
      const { removeFavourite } = await import("@/features/favourites/actions");
      await removeFavourite(fd);
      toast(t("fav.removed", { name: row.meal.name }));
      setConfirmDelete(null);
      setOpen(null);
      router.refresh();
    } catch {
      toast(t("fav.removeFailed"));
      setBusy(false);
    }
  }

  return (
    <>
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => {
          const missingCount = row.lines.filter((line) => !line.have).length;
          return (
            <article
              key={row.meal.id}
              className="overflow-hidden rounded-[15px] border border-line-warm bg-paper transition hover:-translate-y-0.5 hover:shadow-[0_12px_38px_rgba(107,74,59,0.075)]"
            >
              <div className="relative flex h-[96px] items-center justify-center bg-peach-soft text-terracotta">
                <Icon name="CHEF" size={36} className="opacity-70" />
                <span className="absolute left-2.5 top-2.5 rounded-full bg-[#fff8edeb] px-2 py-1 text-[0.5625rem] font-extrabold uppercase tracking-[0.08em] text-[#9b704c]">
                  {t("fav.favourite")}
                </span>
                {missingCount === 0 && row.lines.length > 0 && (
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-sage-pale px-2 py-1 text-[0.5625rem] font-extrabold text-sky-700">
                    {t("fav.allSet")}
                  </span>
                )}
              </div>
              <div className="p-3">
                <h2 className="font-heading text-[0.9375rem] font-bold leading-tight text-cocoa">{row.meal.name}</h2>
                <p className="mt-1 text-xs text-zinc-500">
                  {row.meal.steps.length === 1 ? t("fav.stepOne") : t("fav.steps", { n: row.meal.steps.length })} ·{" "}
                  {row.lines.length === 0
                    ? t("fav.noIngredients")
                    : missingCount === 0
                      ? t("fav.everything")
                      : t("fav.missing", { n: missingCount })}
                </p>
                {row.meal.added_by && <p className="mt-0.5 text-[0.6875rem] text-zinc-400">{t("fav.savedBy", { name: row.meal.added_by })}</p>}
                <div className="mt-2.5 flex items-center justify-between border-t border-zinc-100 pt-2.5">
                  <button type="button" onClick={() => setOpen(row)} className="text-xs font-extrabold text-terracotta hover:underline">
                    {t("recipes.viewRecipe")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(row)}
                    aria-label={t("fav.deleteAria", { name: row.meal.name })}
                    title={t("fav.removeTitle")}
                    className="grid h-6 w-6 place-items-center rounded-md text-zinc-400 hover:bg-[#f8e7e2] hover:text-[#b65f50]"
                  >
                    <Icon name="TRASH" size={14} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* View dialog */}
      {open && (
        <div
          ref={setViewOverlayRef}
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-[2px]"
          onClick={() => setOpen(null)}
          role="dialog"
          aria-modal="true"
          aria-label={open.meal.name}
        >
          <div
            className="max-h-[85dvh] w-full max-w-[590px] overflow-auto overscroll-contain rounded-[20px] border border-zinc-200 bg-paper p-6 shadow-[0_25px_100px_rgba(69,45,30,0.24)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[0.5625rem] font-extrabold uppercase tracking-[0.12em] text-zinc-400">{t("fav.fromCookbook")}</p>
                <h2 className="mt-0.5 font-heading text-xl font-bold text-cocoa">{open.meal.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label={t("common.close")}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-50 text-cocoa-soft hover:bg-zinc-100"
              >
                <Icon name="X" size={15} />
              </button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-[.85fr_1.15fr]">
              <div>
                <h3 className="font-heading text-sm font-bold text-zinc-700">{t("recipes.gather")}</h3>
                <ul className="mt-2 grid gap-2">
                  {open.lines.map(({ ingredient, have }) => (
                    <li key={ingredient.name} className="flex items-center gap-2 text-xs text-cocoa-soft">
                      <span
                        className={`grid h-[15px] w-[15px] shrink-0 place-items-center rounded-[5px] ${
                          have ? "bg-sage-pale text-sky-700" : "bg-[#fae9d8] text-terracotta"
                        }`}
                      >
                        <Icon name={have ? "CHECK" : "PLUS"} size={10} />
                      </span>
                      <span className={have ? "" : "text-[#b85e51]"}>
                        {ingredient.name} ({ingredient.quantity}
                        {ingredient.unit ? ` ${ingredient.unit}` : ""})
                      </span>
                      {have && (
                        <span className="inline-flex items-center gap-0.5 text-[0.625rem] text-zinc-400">
                          {t("fav.inKitchen")} <Icon name="CHECK" size={10} /> ({have.quantity}
                          {have.unit ? ` ${have.unit}` : ""})
                        </span>
                      )}
                    </li>
                  ))}
                  {open.lines.length === 0 && <li className="text-xs text-zinc-400">{t("fav.noneListed")}</li>}
                </ul>
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-zinc-700">{t("recipes.stepByStep")}</h3>
                <ol className="mt-2 grid gap-2.5">
                  {open.meal.steps.map((step, i) => (
                    <li key={i} className="relative pl-6 text-xs leading-relaxed text-cocoa-soft">
                      <span className="absolute left-0 top-0 grid h-[17px] w-[17px] place-items-center rounded-full bg-[#f6eadc] text-[0.5625rem] font-extrabold text-terracotta">
                        {i + 1}
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <CookFavouriteButton code={code} meal={open.meal} deductions={cookableOf(open)} />
              {open.lines.some((line) => !line.have) && (
                <MissingListButtons code={code} missing={open.lines.filter((line) => !line.have).map((line) => line.ingredient)} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {confirmDelete && (
        <div
          ref={setDeleteOverlayRef}
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
          onClick={() => setConfirmDelete(null)}
          role="dialog"
          aria-modal="true"
          aria-label={t("fav.removeAria")}
        >
          <div
            className="w-full max-w-[420px] rounded-[20px] border border-zinc-200 bg-paper p-6 shadow-[0_25px_100px_rgba(69,45,30,0.24)]"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="font-heading text-lg font-bold text-cocoa">{t("fav.removeConfirm", { name: confirmDelete.meal.name })}</h2>
            <p className="mt-1 text-sm text-zinc-500">{t("fav.leaves")}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-9 rounded-xl bg-zinc-50 px-4 text-xs font-extrabold text-cocoa-soft"
              >
                {t("kitchen.keepIt")}
              </button>
              <button
                type="button"
                onClick={() => remove(confirmDelete)}
                disabled={busy}
                className="min-h-9 rounded-xl bg-red-600 px-4 text-xs font-extrabold text-white disabled:opacity-60"
              >
                {busy ? t("kitchen.removing") : t("common.remove")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Cookable deductions = resolved ingredients that are in the kitchen. */
function cookableOf(row: Row) {
  return row.lines
    .filter((line) => line.have)
    .map((line) => ({
      itemId: line.resolvedId as string,
      quantity: line.ingredient.quantity,
      name: line.ingredient.name,
      unit: line.ingredient.unit,
    }));
}
