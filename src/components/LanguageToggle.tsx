"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLang, useT } from "@/i18n/client";
import { setLanguage } from "@/i18n/actions";

/** Quick EN / BM switch. variant="row" sits in account menus (like the
 * theme row); variant="pill" is the small two-button pill for headers.
 * Works for guests too (it's saved in a cookie). */
export default function LanguageToggle({ variant = "row" }: { variant?: "row" | "pill" }) {
  const lang = useLang();
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function pick(next: "en" | "ms") {
    if (next === lang) return;
    startTransition(async () => {
      await setLanguage(next);
      router.refresh();
    });
  }

  const pill = (
    <span role="radiogroup" aria-label={t("common.language")} className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 p-0.5">
      {(["en", "ms"] as const).map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={lang === option}
          aria-label={option === "en" ? "English" : "Bahasa Melayu"}
          lang={option}
          disabled={pending}
          onClick={(event) => {
            event.stopPropagation();
            pick(option);
          }}
          className={`rounded-full px-2 py-0.5 text-[0.625rem] font-extrabold transition disabled:opacity-60 ${
            lang === option ? "bg-caramel text-paper" : "text-zinc-500 hover:text-cocoa"
          }`}
        >
          {option === "en" ? "EN" : "BM"}
        </button>
      ))}
    </span>
  );

  if (variant === "pill") return pill;

  return (
    <div className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-bold text-cocoa-soft">
      <span className="flex items-center gap-2.5">
        <span aria-hidden="true" className="grid w-4 place-items-center text-[0.8125rem]">
          文
        </span>
        {t("common.language")}
      </span>
      {pill}
    </div>
  );
}
