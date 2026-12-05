"use client";

import Link from "next/link";
import { useT } from "@/i18n/client";

/** Footer "Join a house" link: on the homepage it dispatches the same event
 * the hero button uses (scrolls to the join form, expands it and focuses the
 * code box); elsewhere it's a plain link to the homepage join section. */
export default function FooterJoinLink({ className }: { className: string }) {
  const t = useT();
  return (
    <Link
      href="/#join"
      onClick={() => {
        // HomeActions listens for this to expand + focus the join form; on
        // other pages nobody is listening and the /#join hash still works.
        window.dispatchEvent(new CustomEvent("ikitcheny:goto-join"));
      }}
      className={className}
    >
      {t("footer.join")}
    </Link>
  );
}

/** Footer "Sign in" link (client, so it can be translated in the
 * server footer's loading fallback). */
export function FooterSignInLink({ className }: { className: string }) {
  const t = useT();
  return (
    <Link href="/login" className={className}>
      {t("common.signIn")}
    </Link>
  );
}
