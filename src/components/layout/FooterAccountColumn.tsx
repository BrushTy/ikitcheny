import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { getT } from "@/i18n/server";
import { FooterSignInLink } from "@/components/layout/FooterJoinLink";
import { getSignedInUser } from "@/database/auth-server";

const linkClasses =
  "text-sm text-zinc-600 transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 dark:text-zinc-600 dark:hover:text-zinc-700";

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={linkClasses}>
      {children}
    </Link>
  );
}

/** The footer's Account column: session-dependent, so it streams inside
 * Suspense with the signed-out links as the fallback. Server component —
 * must not be imported from client components. */
export function FooterAccountColumn() {
  return (
    <Suspense fallback={<FooterSignInLink className={linkClasses} />}>
      <AccountLinks />
    </Suspense>
  );
}

async function AccountLinks() {
  await connection();
  const user = await getSignedInUser();
  const t = await getT();
  if (!user) return <FooterLink href="/login">{t("common.signIn")}</FooterLink>;
  return (
    <>
      <FooterLink href="/account">{t("nav.settings")}</FooterLink>
      <FooterLink href="/">{t("nav.yourHouses")}</FooterLink>
    </>
  );
}
