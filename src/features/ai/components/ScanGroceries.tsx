"use client";

import { useRef, useState } from "react";
import { useT } from "@/i18n/client";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/ui/icons";
import { addScannedItems, scanGroceriesPhoto } from "@/features/ai/scan-actions";
import { LOCATIONS } from "@/lib/locations";
import type { ScanResponse, ScannedItem } from "@/features/ai/scan";

/** Downscales the photo to ~1024px on the longest side and re-encodes as JPEG,
 * so the upload stays small even for 12-megapixel phone cameras. */
async function shrinkToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas not supported");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}

type Draft = Omit<ScannedItem, "shelfLifeDays"> & { expiresOn: string };

export default function ScanGroceries({ code, myName }: { code: string; myName: string | null }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const t = useT();
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sectionRef = useRef<HTMLElement>(null);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setScanError(null);
    setDrafts(null);
    setScanning(true);
    try {
      let dataUrl: string;
      try {
        dataUrl = await shrinkToDataUrl(file);
      } catch {
        setScanError(t("scan.noProcess"));
        return;
      }
      setPhoto(dataUrl);

      // scanGroceriesPhoto is a server action callable from the client;
      // it takes the previous state first, which we don't track here.
      const action = scanGroceriesPhoto as unknown as (prev: null, photo: string) => Promise<ScanResponse>;
      const result = await action(null, dataUrl);
      if ("error" in result) {
        setScanError(result.error);
        return;
      }
      setDrafts(
        result.items.map((item) => ({
          key: item.key,
          name: item.name,
          quantity: item.quantity,
          unit: item.unit,
          location: item.location,
          // Estimate the expiry date from the model's shelf-life guess.
          expiresOn: item.shelfLifeDays === null ? "" : addDaysLocal(item.shelfLifeDays),
        })),
      );
      requestAnimationFrame(() => sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } finally {
      setScanning(false);
    }
  }

  function updateDraft(key: string, patch: Partial<Draft>) {
    setDrafts((current) => current?.map((d) => (d.key === key ? { ...d, ...patch } : d)) ?? null);
  }

  const hasResults = !!drafts && drafts.length > 0;

  return (
    <section ref={sectionRef} className="scroll-mt-24 rounded-2xl bg-white p-4 shadow-sm">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = ""; // allow re-choosing the same photo
        }}
      />

      {hasResults && photo && !scanning ? (
        // After a scan: a compact summary row (thumbnail + count + Scan again
        // / Clear) instead of the big photo, so the found items start high up.
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt={t("scan.photoScanned")} className="h-14 w-14 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <p className="whitespace-nowrap font-semibold">
              {drafts.length === 1 ? t("scan.foundOne") : t("scan.foundMany", { n: drafts.length })}
            </p>
            <p className="hidden text-xs text-zinc-500 sm:block">{t("scan.checkThem")}</p>
          </div>
          <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              <Icon name="CAMERA" size={13} /> {t("scan.again")}
            </button>
            <button
              type="button"
              onClick={() => {
                setDrafts(null);
                setPhoto(null);
                setScanError(null);
              }}
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-zinc-100"
            >
              {t("scan.clear")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <h2 className="font-semibold">{t("scan.newStock")}</h2>
          <p className="mt-0.5 text-sm text-zinc-600">
            {t("scan.intro")}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={scanning}
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 rounded-full bg-green-700 px-4 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {scanning ? t("scan.scanning") : (
                <span className="inline-flex items-center gap-2">
                  <Icon name="CAMERA" size={15} /> {t("scan.takePhoto")}
                </span>
              )}
            </button>
          </div>
          {photo && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={photo} alt={t("scan.photoTaken")} className="mt-3 max-h-40 w-full rounded-xl object-cover" />
          )}
        </>
      )}

      {scanError && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{scanError}</p>}

      {hasResults && (
        <ConfirmForm code={code} myName={myName} drafts={drafts} onRemove={(key) => setDrafts((current) => current?.filter((d) => d.key !== key) ?? null)} onUpdate={updateDraft} />
      )}
    </section>
  );
}

const fieldClass = "w-full min-w-0 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm";

function ConfirmForm({
  code,
  myName,
  drafts,
  onRemove,
  onUpdate,
}: {
  code: string;
  /** Account name of the signed-in user, or null for guests. */
  myName: string | null;
  drafts: Draft[];
  onRemove: (key: string) => void;
  onUpdate: (key: string, patch: Partial<Draft>) => void;
}) {
  const t = useT();
  return (
    <form action={addScannedItems} className="mt-4 border-t border-zinc-200 pt-3">
      <input type="hidden" name="code" value={code} />
      {myName ? (
        // Signed in: one short line instead of a read-only box.
        <>
          <input type="hidden" name="added_by" value={myName} />
          <p className="text-xs text-zinc-500">
            {t("scan.addingAs")} <span className="font-semibold text-zinc-700">{myName}</span> {t("scan.editWrong")}
          </p>
        </>
      ) : (
        <input name="added_by" maxLength={40} placeholder={t("scan.yourNameOptional")} aria-label={t("field.yourName")} className={fieldClass} />
      )}
      <ul className="mt-2 flex flex-col gap-2">
        {drafts.map((draft, index) => (
          <li key={draft.key} className="relative rounded-xl bg-zinc-50 p-2.5">
            {/* Small ✕ in the corner instead of a "Remove this item" link. */}
            <button
              type="button"
              onClick={() => onRemove(draft.key)}
              aria-label={t("scan.removeItem", { name: draft.name || t("scan.thisItem") })}
              title={t("common.remove")}
              className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-zinc-400 hover:bg-red-50 hover:text-red-700"
            >
              <Icon name="X" size={14} />
            </button>
            <input
              name={`name${index}`}
              value={draft.name}
              maxLength={80}
              required
              placeholder={t("field.name")}
              aria-label={t("scan.itemName")}
              className={`${fieldClass} pr-9 font-semibold`}
              onChange={(e) => onUpdate(draft.key, { name: e.target.value })}
            />
            {/* Quantity, unit, spot and expiry share one row on wider screens. */}
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-[0.7fr_0.8fr_1fr_1.3fr]">
              <input
                name={`quantity${index}`}
                type="number"
                min="0.1"
                step="any"
                value={draft.quantity}
                aria-label={t("field.quantity")}
                className={fieldClass}
                onChange={(e) => onUpdate(draft.key, { quantity: Number(e.target.value) })}
              />
              <input
                name={`unit${index}`}
                value={draft.unit}
                maxLength={20}
                placeholder={t("field.unit")}
                aria-label={t("field.unit")}
                className={fieldClass}
                onChange={(e) => onUpdate(draft.key, { unit: e.target.value })}
              />
              <select
                name={`location${index}`}
                value={draft.location}
                aria-label={t("scan.whereKept")}
                className={fieldClass}
                onChange={(e) => onUpdate(draft.key, { location: e.target.value })}
              >
                {LOCATIONS.map((location) => (
                  <option key={location} value={location}>
                    {t(`common.${location}`)}
                  </option>
                ))}
              </select>
              <input
                name={`expires_on${index}`}
                type="date"
                value={draft.expiresOn}
                aria-label={t("scan.expiryDate")}
                className={fieldClass}
                onChange={(e) => onUpdate(draft.key, { expiresOn: e.target.value })}
              />
            </div>
          </li>
        ))}
      </ul>
      {/* Pinned to the bottom of the screen while the list scrolls, so the
          save button is always in reach. */}
      <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-3 rounded-b-2xl bg-white px-4 pb-4 pt-3 shadow-[0_-10px_16px_-12px_rgba(69,45,30,0.35)]">
        <SaveButton count={drafts.length} />
      </div>
    </form>
  );
}

function SaveButton({ count }: { count: number }) {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <button
      disabled={pending}
      className="w-full rounded-full bg-green-700 px-4 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
    >
      {pending ? t("common.saving") : count === 1 ? t("scan.addOne") : t("scan.addMany", { n: count })}
    </button>
  );
}

function addDaysLocal(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
