"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "@/components/icons";
import { addScannedItems, scanGroceriesPhoto } from "@/features/ai/actions";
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
        setScanError("This browser can't process photos. Please add items manually instead.");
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

  return (
    <section ref={sectionRef} className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-semibold">New stock</h2>
      <p className="mt-0.5 text-sm text-zinc-600">
        Just bought groceries? Photograph them and we&apos;ll add them for you.
      </p>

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
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={scanning}
          onClick={() => fileInputRef.current?.click()}
          className="flex-1 rounded-full bg-green-700 px-4 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
        >
          {scanning ? "Scanning…" : (
            <span className="inline-flex items-center gap-2">
              <Icon name="CAMERA" size={15} /> Take / choose photo
            </span>
          )}
        </button>
        {drafts && !scanning && (
          <button
            type="button"
            onClick={() => {
              setDrafts(null);
              setPhoto(null);
              setScanError(null);
            }}
            className="rounded-lg bg-zinc-100 px-3 py-2.5 text-sm font-semibold text-zinc-600"
          >
            Clear
          </button>
        )}
      </div>

      {photo && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={photo} alt="Photo you took" className="mt-3 max-h-40 w-full rounded-xl object-cover" />
      )}

      {scanError && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{scanError}</p>}

      {drafts && drafts.length > 0 && (
        <ConfirmForm code={code} myName={myName} drafts={drafts} onRemove={(key) => setDrafts((current) => current?.filter((d) => d.key !== key) ?? null)} onUpdate={updateDraft} />
      )}
    </section>
  );
}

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
  return (
    <form action={addScannedItems} className="mt-4 border-t border-zinc-200 pt-4">
      <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
        Check what we found — edit anything wrong
      </h3>
      <input type="hidden" name="code" value={code} />
      {myName ? (
        <div>
          <input
            name="added_by"
            maxLength={40}
            defaultValue={myName}
            readOnly
            aria-label="Your name"
            className="mt-2 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-500"
          />
          <p className="mt-1 text-xs text-zinc-500">Added as {myName}</p>
        </div>
      ) : (
        <input name="added_by" maxLength={40} placeholder="Your name (optional)" className="mt-2 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm" />
      )}
      <ul className="mt-2 flex flex-col gap-3">
        {drafts.map((draft, index) => (
          <li key={draft.key} className="rounded-xl bg-zinc-50 p-3">
            <div className="grid grid-cols-2 gap-2">
              <input
                name={`name${index}`}
                value={draft.name}
                maxLength={80}
                required
                placeholder="Name"
                aria-label="Item name"
                className="col-span-2 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                onChange={(e) => onUpdate(draft.key, { name: e.target.value })}
              />
              <input
                name={`quantity${index}`}
                type="number"
                min="0.1"
                step="any"
                value={draft.quantity}
                aria-label="Quantity"
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                onChange={(e) => onUpdate(draft.key, { quantity: Number(e.target.value) })}
              />
              <input
                name={`unit${index}`}
                value={draft.unit}
                maxLength={20}
                placeholder="Unit"
                aria-label="Unit"
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                onChange={(e) => onUpdate(draft.key, { unit: e.target.value })}
              />
              <select
                name={`location${index}`}
                value={draft.location}
                aria-label="Where it's kept"
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                onChange={(e) => onUpdate(draft.key, { location: e.target.value })}
              >
                {LOCATIONS.map((location) => (
                  <option key={location} value={location}>
                    {location[0].toUpperCase() + location.slice(1)}
                  </option>
                ))}
              </select>
              <input
                name={`expires_on${index}`}
                type="date"
                value={draft.expiresOn}
                aria-label="Expiry date"
                className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
                onChange={(e) => onUpdate(draft.key, { expiresOn: e.target.value })}
              />
            </div>
            <button type="button" onClick={() => onRemove(draft.key)} className="mt-2 text-xs font-semibold text-red-700 underline">
              Remove this item
            </button>
          </li>
        ))}
      </ul>
      <SaveButton count={drafts.length} />
    </form>
  );
}

function SaveButton({ count }: { count: number }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className="mt-3 w-full rounded-full bg-green-700 px-4 py-2.5 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
    >
      {pending ? "Saving…" : `Add ${count} item${count === 1 ? "" : "s"} to kitchen`}
    </button>
  );
}

function addDaysLocal(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
