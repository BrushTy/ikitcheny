"use client";

/* The "Send feedback" pop-up. Mounted once in the root layout; any menu item
 * opens it with openFeedback(), so it survives the menu closing underneath. */

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/ui/icons";
import { useEscapeClose } from "@/hooks/useEscapeClose";
import { useT } from "@/i18n/client";
import { sendFeedback, type FeedbackKind } from "../actions";

const OPEN_EVENT = "ikitcheny:feedback";
const MAX = 1000;

/** Open the feedback pop-up from anywhere in the app. */
export function openFeedback() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export default function FeedbackDialog() {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const textRef = useRef<HTMLTextAreaElement>(null);

  const close = useCallback(() => setOpen(false), []);
  const setOverlayRef = useEscapeClose(open, close);

  useEffect(() => {
    function onOpen() {
      setSent(false);
      setError(null);
      setOpen(true);
    }
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (open && !sent) textRef.current?.focus();
  }, [open, sent]);

  if (!open) return null;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await sendFeedback({ kind, message, page: pathname });
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage("");
      setKind("idea");
      setSent(true);
    });
  }

  const kinds: { value: FeedbackKind; label: string }[] = [
    { value: "idea", label: t("feedback.kind.idea") },
    { value: "problem", label: t("feedback.kind.problem") },
    { value: "other", label: t("feedback.kind.other") },
  ];

  return (
    <div
      ref={setOverlayRef}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        className="w-full max-w-md rounded-t-3xl bg-paper p-5 pb-[calc(20px+env(safe-area-inset-bottom))] shadow-xl sm:rounded-3xl sm:pb-5 dark:bg-zinc-100"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="feedback-title" className="font-heading text-lg font-bold text-cocoa">
              {t("feedback.title")}
            </h2>
            <p className="mt-0.5 text-sm text-zinc-500">{t("feedback.sub")}</p>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t("common.close")}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100"
          >
            <Icon name="X" size={16} />
          </button>
        </div>

        {sent ? (
          <div className="mt-5 flex flex-col items-center gap-3 py-4 text-center" role="status">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-sage-pale text-sky-700">
              <Icon name="CHECK" size={22} />
            </span>
            <p className="font-bold text-cocoa">{t("feedback.thanks")}</p>
            <p className="text-sm text-zinc-500">{t("feedback.thanksSub")}</p>
            <button
              type="button"
              onClick={close}
              className="mt-2 rounded-full bg-terracotta px-5 py-2 text-sm font-bold text-white transition hover:opacity-90 active:scale-95"
            >
              {t("common.close")}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
            <div role="radiogroup" aria-label={t("feedback.kindLabel")} className="flex flex-wrap gap-2">
              {kinds.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={kind === option.value}
                  onClick={() => setKind(option.value)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-bold transition active:scale-95 ${
                    kind === option.value
                      ? "border-terracotta bg-terracotta text-white"
                      : "border-zinc-200 text-cocoa-soft hover:bg-zinc-50"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <label className="flex flex-col gap-1">
              <span className="sr-only">{t("feedback.messageLabel")}</span>
              <textarea
                ref={textRef}
                value={message}
                onChange={(event) => setMessage(event.target.value.slice(0, MAX))}
                rows={5}
                required
                minLength={3}
                maxLength={MAX}
                placeholder={t(`feedback.placeholder.${kind}`)}
                className="w-full resize-none rounded-2xl border border-zinc-200 bg-white px-3.5 py-3 text-sm text-cocoa outline-none placeholder:text-zinc-400 focus:border-terracotta dark:bg-zinc-50"
              />
              <span className="self-end text-xs text-zinc-400">
                {message.length}/{MAX}
              </span>
            </label>
            {error && (
              <p role="alert" className="text-sm font-semibold text-red-700">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={pending || message.trim().length < 3}
              className="rounded-full bg-terracotta px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-90 active:scale-95 disabled:opacity-50"
            >
              {pending ? t("feedback.sending") : t("feedback.send")}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
