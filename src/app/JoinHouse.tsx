"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Html5Qrcode } from "html5-qrcode";

const CODE_PATTERN = /^[A-Za-z0-9_-]{12}$/;

/** Pulls the 12-character household code out of a pasted link or bare code. */
function extractCode(raw: string): string | null {
  const value = raw.trim();
  if (CODE_PATTERN.test(value)) return value;
  const match = /\/h\/([A-Za-z0-9_-]{12})/.exec(value);
  return match ? match[1] : null;
}

export default function JoinHouse() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const regionId = "join-house-qr-region";

  function join(code: string) {
    router.push(`/h/${code}`);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = extractCode(value);
    if (!code) {
      setError("That doesn't look like a house link or code. Ask a housemate for theirs.");
      return;
    }
    setError(null);
    join(code);
  }

  async function startScan() {
    setError(null);
    setScanning(true);
    try {
      const scanner = new Html5Qrcode(regionId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 220 },
        (decoded) => {
          const code = extractCode(decoded);
          if (code) {
            stopScan();
            join(code);
          }
        },
        () => {
          /* every non-QR frame lands here; ignore */
        },
      );
    } catch {
      setScanning(false);
      setError("Couldn't open the camera. Paste the link or code instead.");
    }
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

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-wider text-sky-700">Join your housemates</p>
      <div className="flex items-stretch gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor="join-code" className="text-sm font-medium">
            Link or code
          </label>
          <input
            id="join-code"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. ceqodx0QUUME"
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5"
            autoComplete="off"
          />
        </div>
        {scanning ? (
          <button
            type="button"
            onClick={stopScan}
            className="mt-6 shrink-0 rounded-lg bg-red-600 px-4 text-sm font-semibold text-white"
          >
            Stop
          </button>
        ) : (
          <button
            type="button"
            onClick={startScan}
            aria-label="Scan a house QR code"
            title="Scan QR"
            className="mt-6 shrink-0 rounded-lg border border-zinc-300 px-4 text-xl hover:bg-zinc-50"
          >
            📷
          </button>
        )}
      </div>

      {scanning && <div id={regionId} className="overflow-hidden rounded-xl" />}

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <button className="w-full rounded-lg bg-sky-700 px-4 py-3 font-semibold text-white hover:bg-sky-800">
        Join house
      </button>
      <p className="text-xs text-zinc-500">
        Ask a housemate for their kitchen link — anyone with it can see and edit the list.
      </p>
    </form>
  );
}
