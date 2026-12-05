import { messages, type MessageKey } from "./messages";
import type { Lang } from "./config";

export type { MessageKey };
export type Vars = Record<string, string | number>;
export type T = (key: MessageKey, vars?: Vars) => string;

/**
 * Builds a translate function for one language. Every key in
 * messages/*.ts is a [en, ms] pair; the missing-translation case can't
 * happen silently because MessageKey is derived from the table, so both
 * the typecheck and a fallthrough to the key itself catch gaps.
 * {name} placeholders are filled from vars: t("home.greeting", { name }). */
export function makeT(lang: Lang): T {
  const column = lang === "ms" ? 1 : 0;
  return (key, vars) => {
    const entry = messages[key];
    let text: string = entry ? entry[column] : key;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) text = text.split(`{${name}}`).join(String(value));
    }
    return text;
  };
}
