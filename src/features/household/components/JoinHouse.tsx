"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";
import { lookupByRecoveryCode } from "@/features/household/actions";
import { Icon } from "@/components/icons";

const CODE_PATTERN = /^[A-Za-z0-9_-]{12}$/;

/** Pulls the 12-character household code out of a pasted link or bare code. */
function extractCode(raw: string): string | null {
  const value = raw.trim();
  if (CODE_PATTERN.test(value)) return value;
  const match = /\/h\/([A-Za-z0-9_-]{12})/.exec(value);
  return match ? match[1] : null;
}

/** QR-only, and use the phone's own built-in detector where the browser has
 * one (Android Chrome): faster and far more reliable than the JS fallback. */
const SCANNER_CONFIG = {
  verbose: false,
  formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
  useBarCodeDetectorIfSupported: true,
  experimentalFeatures: { useBarCodeDetectorIfSupported: true },
};

type NativeDetector = { detect: (source: ImageBitmap) => Promise<{ rawValue: string }[]> };

/** Reads a QR from an image file, trying the most reliable way first:
 *  1. the browser's built-in BarcodeDetector (where available),
 *  2. html5-qrcode on the original image,
 *  3. html5-qrcode on a downscaled copy (big camera photos often fail at
 *     full size). Returns the decoded text, or null. */
async function decodeQrFromFile(file: File, regionId: string): Promise<string | null> {
  const Detector = (globalThis as { BarcodeDetector?: new (o: { formats: string[] }) => NativeDetector }).BarcodeDetector;
  if (Detector) {
    try {
      const bitmap = await createImageBitmap(file);
      const found = await new Detector({ formats: ["qr_code"] }).detect(bitmap);
      bitmap.close();
      if (found[0]?.rawValue) return found[0].rawValue;
    } catch {
      /* fall through to the JS decoder */
    }
  }
  const attempt = async (image: File) => {
    const scanner = new Html5Qrcode(regionId, SCANNER_CONFIG);
    try {
      const result = await scanner.scanFileV2(image, false);
      return String(result?.decodedText ?? "");
    } catch {
      return null;
    } finally {
      scanner.clear();
    }
  };
  const direct = await attempt(file);
  if (direct) return direct;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) return await attempt(new File([blob], "qr.png", { type: "image/png" }));
  } catch {
    /* give up below */
  }
  return null;
}

export default function JoinHouse({ codeRef }: { codeRef?: React.RefObject<HTMLInputElement | null> }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [showScanChoice, setShowScanChoice] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  // A camera scan can report the same QR several times before it stops;
  // only act on the first one.
  const handledRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const regionId = "join-house-qr-region";

  function join(code: string) {
    router.push(`/h/${code}`);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const code = extractCode(value);
    if (code) {
      join(code);
      return;
    }
    // Not an invite code — try a 8-character recovery code instead.
    const recovery = value.trim();
    if (/^[A-Za-z0-9_-]{8}$/.test(recovery)) {
      const found = await lookupByRecoveryCode(recovery);
      if (found) {
        join(found.inviteCode);
        return;
      }
      setError("No house found for that recovery code.");
      return;
    }
    setError("That doesn't look like a house link, code, or recovery code.");
  }

  async function stopScan() {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setScanning(false);
    if (scanner) {
      try {
        await scanner.stop();
        scanner.clear();
      } catch {
        /* already stopped */
      }
    }
  }

  /** Camera path: the browser itself asks for camera permission. */
  async function startScan() {
    // Show the camera area FIRST and wait until it's laid out. Starting the
    // scanner while the area was still hidden (0px wide) is what made the
    // camera scan work only sometimes.
    flushSync(() => {
      setShowScanChoice(false);
      setError(null);
      setScanning(true);
    });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    handledRef.current = false;
    try {
      const scanner = new Html5Qrcode(regionId, SCANNER_CONFIG);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 15,
          // Scan most of the picture (80% of the shorter side), not a fixed
          // 220px square, so a QR held a bit close, far or off-centre works.
          qrbox: (width, height) => {
            const size = Math.max(160, Math.floor(Math.min(width, height) * 0.8));
            return { width: size, height: size };
          },
          // Ask for a sharper picture than the low default; small QRs on
          // another phone's screen need it.
          videoConstraints: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        },
        (decoded) => {
          const code = extractCode(decoded);
          if (code && !handledRef.current) {
            handledRef.current = true;
            stopScan();
            join(code);
          }
        },
        () => {
          /* every non-QR frame lands here; ignore */
        },
      );
    } catch (err) {
      await stopScan();
      const name = err instanceof Error ? err.name : String(err);
      if (/NotAllowed|Permission/i.test(name)) {
        setError("Camera access was blocked. Allow the camera in your browser settings, or pick the QR from your photos.");
      } else if (/NotFound|Overconstrained/i.test(name)) {
        setError("No camera found on this device. Pick the QR from your photos instead.");
      } else {
        setError("Couldn't start the camera. Try again, or pick the QR from your photos.");
      }
    }
  }

  /** Library path: file picker (the browser asks nothing; picking the image
   * IS the permission). Decodes the QR from the chosen screenshot. */
  function chooseFromLibrary() {
    setShowScanChoice(false);
    setError(null);
    fileInputRef.current?.click();
  }

  /** Decodes a QR from an uploaded screenshot (e.g. saved from WhatsApp). */
  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setError(null);
    const decoded = await decodeQrFromFile(file, regionId);
    if (!decoded) {
      setError("Couldn't find a QR code in that image. Try a clearer screenshot of the QR.");
      return;
    }
    const code = extractCode(decoded);
    if (code) {
      join(code);
    } else {
      setError("That QR isn't an iKitcheny house link.");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
      <p className="text-sm font-semibold uppercase tracking-wider text-green-700">Join your housemates</p>
      <div className="flex items-stretch gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="join-code" className="text-sm font-medium">
            Link or code
          </label>
          <input
            id="join-code"
            ref={codeRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. ceqodx0QUUME or recovery code"
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5"
            autoComplete="off"
          />
        </div>
        {scanning ? (
          <button
            type="button"
            onClick={stopScan}
            className="mt-6 shrink-0 rounded-full bg-red-600 px-4 text-sm font-semibold text-white"
          >
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowScanChoice(true);
            }}
            aria-label="Scan a house QR code"
            title="Scan QR"
            className="mt-6 shrink-0 rounded-lg border border-zinc-300 px-3 py-2 hover:bg-zinc-50"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 1200 1200"
              fill="currentColor"
              aria-hidden="true"
              className="text-zinc-800 dark:text-zinc-200"
            >
              <path d="M300 120 C 200 120 120 200 120 300 v100 a40 40 0 0 0 80 0 v-100 a100 100 0 0 1 100-100 h100 a40 40 0 0 0 0-80 z" />
              <path d="M400 120 a40 40 0 0 0 0 80 h100 a100 100 0 0 1 100 100 v100 a40 40 0 0 0 80 0 v-100 c0-100-80-180-180-180 z" transform="translate(-80 0)" />
              <rect x="380" y="380" width="120" height="120" rx="28" />
              <path d="M900 120 c100 0 180 80 180 180 v100 a40 40 0 0 1-80 0 v-100 a100 100 0 0 0-100-100 h-100 a40 40 0 0 0 0 80 z" transform="translate(60 0)" />
              <path d="M700 120 a40 40 0 0 0 0 80 h100 a100 100 0 0 1 100 100 v100 a40 40 0 0 0 80 0 v-100 c0-100-80-180-180-180 z" transform="translate(80 0)" />
              <rect x="860" y="380" width="120" height="120" rx="28" />
              <path d="M120 900 c0 100 80 180 180 180 h100 a40 40 0 0 0 0-80 h-100 a100 100 0 0 1-100-100 v-100 a40 40 0 0 0-80 0 z" />
              <path d="M300 1080 a40 40 0 0 0 0-80 h100 a100 100 0 0 0 100-100 v-100 a40 40 0 0 0-80 0 v100 a100 100 0 0 1-120 80 z" transform="translate(-80 0)" />
              <rect x="380" y="760" width="120" height="120" rx="28" />
              <rect x="720" y="720" width="120" height="120" rx="28" />
              <rect x="1000" y="720" width="120" height="120" rx="28" />
              <rect x="860" y="860" width="120" height="120" rx="28" />
              <rect x="720" y="1000" width="120" height="120" rx="28" />
              <rect x="1000" y="1000" width="120" height="120" rx="28" />
            </svg>
          </button>
        )}
        {/* Hidden file input for the library path */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleUpload(e.target.files?.[0]);
            e.target.value = ""; // allow re-choosing the same image
          }}
        />
      </div>

      {/* Always-mounted container: file-based QR decoding needs an element
          in the DOM even when the camera scanner isn't running. */}
      <div id={regionId} className={scanning ? "overflow-hidden rounded-xl" : "hidden"} />

      {/* Choice popup: explains WHY each permission is needed before asking */}
      {showScanChoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={() => setShowScanChoice(false)}
          role="dialog"
          aria-label="Scan QR code"
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-base font-bold text-black dark:text-white">Scan a house QR code</p>

            <button
              type="button"
              onClick={startScan}
              className="mt-3 w-full rounded-xl border border-zinc-300 bg-white p-3 text-left transition hover:bg-zinc-50 active:scale-[0.98]"
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                <Icon name="CAMERA" size={16} className="text-cocoa-soft" /> Use camera
              </span>
              <span className="mt-0.5 block text-xs text-zinc-500">
                Scan a live QR code. We&apos;ll ask for camera access — only used for scanning.
              </span>
            </button>

            <button
              type="button"
              onClick={chooseFromLibrary}
              className="mt-2 w-full rounded-xl border border-zinc-300 bg-white p-3 text-left transition hover:bg-zinc-50 active:scale-[0.98]"
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                <Icon name="IMAGE" size={16} className="text-cocoa-soft" /> Choose from library
              </span>
              <span className="mt-0.5 block text-xs text-zinc-500">
                Scan a QR screenshot someone sent you. We&apos;ll ask you to pick the image.
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowScanChoice(false)}
              className="mt-2 w-full rounded-xl bg-zinc-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-600 active:scale-95"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <button className="w-full rounded-full bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800">
        Join house
      </button>
      <p className="text-xs text-zinc-500">
        Ask a housemate for their kitchen link or recovery code — anyone with it can see and edit the list.
      </p>
    </form>
  );
}
