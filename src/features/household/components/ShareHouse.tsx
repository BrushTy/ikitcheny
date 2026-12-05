"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useT } from "@/i18n/client";
import { Icon } from "@/components/ui/icons";

/** Compact share control beside the house name: one popup containing the
 * tap-to-copy invite link AND the join QR code, plus a WhatsApp button. */
export default function ShareHouse({ code, name }: { code: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const t = useT();
  const [open, setOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [shareState, setShareState] = useState<"idle" | "shared" | "unsupported" | "error">("idle");

  const origin = typeof window !== "undefined" && !window.location.hostname.startsWith("localhost")
    ? window.location.origin
    : "https://ikitcheny.vercel.app";
  const link = `${origin}/h/${code}`;

  // Generate the QR image whenever the popup opens.
  useEffect(() => {
    if (!open) return;
    QRCode.toDataURL(link, { width: 440, margin: 2, errorCorrectionLevel: "M" })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [open, link]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t("share.copyPrompt"), link);
    }
  }

  function close() {
    setOpen(false);
    setCopied(false);
    setShareState("idle");
  }

  /** Shares the QR image via the native share sheet (WhatsApp etc.) when the
   * browser supports file sharing; otherwise downloads the image instead. */
  async function shareQrImage() {
    if (!qrDataUrl) return;
    try {
      // data URL -> File
      const blob = await (await fetch(qrDataUrl)).blob();
      const file = new File([blob], `${name.replace(/\s+/g, "-").toLowerCase()}-join-qr.png`, { type: "image/png" });
      const shareData = {
        files: [file],
        title: t("share.title", { name }),
        // WhatsApp keeps this caption under the shared image; it includes the
        // link so people who can't scan can still tap through.
        text: `${t("share.text", { name })}\n${link}`,
      };
      if (navigator.canShare?.({ files: shareData.files })) {
        await navigator.share(shareData);
        setShareState("shared");
        setTimeout(() => setShareState("idle"), 2000);
      } else {
        // Fallback: download the image so the user can send it manually
        const a = document.createElement("a");
        a.href = qrDataUrl;
        a.download = file.name;
        a.click();
        setShareState("unsupported");
        setTimeout(() => setShareState("idle"), 3000);
      }
    } catch (err) {
      // User cancelled the share sheet is AbortError — ignore it.
      if ((err as Error)?.name === "AbortError") return;
      setShareState("error");
      setTimeout(() => setShareState("idle"), 3000);
    }
  }

  if (copied) {
    // Brief success state on the chip itself, then the popup stays available.
    return (
      <>
        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800">
          {t("share.copied")}
        </span>
      </>
    );
  }

  return (
    <>
      <span className="flex items-center gap-1.5">
        <button
          onClick={() => setOpen(true)}
          title={t("share.show")}
          aria-label={t("share.show")}
          className="share-chip rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95"
        >
          <Icon name="SEARCH" size={12} className="inline" /> {t("share.copyLink")}
        </button>
      </span>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6"
          onClick={close}
          role="dialog"
          aria-label={t("share.dialog")}
        >
          <div
            className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl dark:bg-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-base font-bold text-black dark:text-white">{t("share.share", { name })}</p>

            {/* Tap-to-copy invite link */}
            <button
              onClick={copy}
              className="share-link-box mt-3 w-full break-all rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-2.5 text-xs text-zinc-800 transition hover:bg-zinc-200"
              title={t("share.tapCopy")}
            >
              {copied ? (
                <span className="font-semibold text-green-700">{t("share.copiedClip")}</span>
              ) : (
                link
              )}
            </button>
            <p className="mt-1 text-xs text-zinc-500">
              {copied ? t("share.sendIt") : t("share.tapLink")}
            </p>

            {/* Scannable join QR with the link printed under it */}
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-zinc-500">{t("share.orScan")}</p>
            {qrDataUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={qrDataUrl} alt={t("share.qrAlt", { name })} className="mx-auto mt-2 w-44" />
            ) : (
              <p className="mt-2 text-sm text-zinc-500">{t("share.generating")}</p>
            )}

            {/* Share the QR image itself (native share sheet on phones) */}
            {qrDataUrl && (
              <button
                onClick={shareQrImage}
                className="mt-4 w-full rounded-xl bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95"
              >
                {shareState === "unsupported"
                  ? t("share.save")
                  : shareState === "shared"
                    ? t("share.shared")
                    : shareState === "error"
                      ? t("share.failed")
                      : t("share.shareQr")}
              </button>
            )}

            <button
              onClick={close}
              className="mt-2 w-full rounded-xl bg-green-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-green-800 active:scale-95"
            >
              {t("common.close")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
