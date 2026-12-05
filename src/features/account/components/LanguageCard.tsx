"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import { useLang, useT } from "@/i18n/client";
import { setLanguage } from "@/i18n/actions";
import { LANGS, LANG_NAMES, makeTFor } from "@/i18n/pick";
import SettingsCard from "@/features/account/components/SettingsCard";

/** Settings → Language: English or Bahasa Melayu for the whole app. */
export default function LanguageCard() {
  const t = useT();
  const lang = useLang();
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  function pick(next: (typeof LANGS)[number]) {
    if (next === lang) return;
    startTransition(async () => {
      await setLanguage(next);
      router.refresh();
      toast(makeTFor(next)("lang.saved"));
    });
  }

  return (
    <SettingsCard icon="SPARKLES" title={t("lang.title")} subtitle={t("lang.subtitle")}>
      <div
        role="radiogroup"
        aria-label={t("lang.title")}
        className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-300 dark:bg-transparent"
      >
        {LANGS.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            lang={option}
            aria-checked={lang === option}
            disabled={pending}
            onClick={() => pick(option)}
            className={`min-h-10 rounded-lg px-2 py-2 text-sm font-bold transition disabled:opacity-60 ${
              lang === option
                ? "bg-caramel text-paper shadow-sm"
                : "text-cocoa-soft hover:bg-white dark:hover:bg-[#3d2e24] dark:hover:text-[#f3e9da]"
            }`}
          >
            {LANG_NAMES[option]}
          </button>
        ))}
      </div>
      <p className="text-xs text-zinc-500">{t("lang.note")}</p>
    </SettingsCard>
  );
}
