import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import Logo from "@/components/Logo";
import FooterJoinLink from "@/components/FooterJoinLink";
import { getSignedInUser } from "@/database/auth-server";

/** Full 4-column footer for public pages (/, /login, /account, 404): a
 * full-width warm band slightly darker than the page, pinned to the bottom
 * of short pages (root layout body is flex-col + footer mt-auto). House and
 * admin pages render the slim HouseSlimFooter instead and never mount this. */
export default function AppFooter() {
  return (
    <footer className="mt-auto w-full border-t border-zinc-200 bg-[#f6ead9] dark:border-zinc-200 dark:bg-[#160f0c]">
      <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-8 px-5 py-10 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
        {/* Brand */}
        <div className="flex flex-col gap-3">
          <Logo />
          <p className="font-heading text-sm font-medium text-green-700">
            Your Personal Kitchen Companion in Your Pocket.
          </p>
          <p className="text-sm text-zinc-600">
            A shared fridge, freezer and pantry list for housemates — know what you have, waste less.
          </p>
        </div>

        {/* Product */}
        <nav aria-label="Product" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-zinc-800">Product</h2>
          <FooterLink href="/#how-it-works">How it works</FooterLink>
          <FooterLink href="/#features">Features</FooterLink>
          <FooterLink href="/#create">Create a house</FooterLink>
          <FooterJoinLink className={linkClasses} />
        </nav>

        {/* Account: signed-out links render first (fallback), then swap to
            the signed-in links once the session has streamed in. */}
        <nav aria-label="Account" className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-zinc-800">Account</h2>
          <Suspense fallback={<FooterLink href="/login">Sign in</FooterLink>}>
            <AccountLinks />
          </Suspense>
        </nav>

        {/* About */}
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-zinc-800">About</h2>
          <p className="text-sm text-zinc-600">Built by Chefs Team for the 2026 hackathon (1–8 Dec)</p>
          <a
            href="https://github.com/BrushTy/ikitcheny"
            target="_blank"
            rel="noopener noreferrer"
            className={linkClasses}
          >
            Source code
          </a>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="mx-auto w-full max-w-3xl border-t border-zinc-200 px-5 pb-6 pt-4 text-xs text-zinc-500 sm:flex sm:items-center sm:justify-between lg:px-8">
        <p>© 2026 Chefs Team. All rights reserved.</p>
        <p>Made with 🍳 in Malaysia</p>
      </div>
    </footer>
  );
}

/** Signed-in account links; the session read depends on cookies, so declare
 * the request connection first to keep prerendering well-behaved. */
async function AccountLinks() {
  await connection();
  const user = await getSignedInUser();
  if (!user) return <FooterLink href="/login">Sign in</FooterLink>;
  return (
    <>
      <FooterLink href="/account">Settings</FooterLink>
      <FooterLink href="/">Your houses</FooterLink>
    </>
  );
}

const linkClasses =
  "text-sm text-zinc-600 transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700";

/** Internal footer link with the shared muted/hover/focus styling. */
function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={linkClasses}>
      {children}
    </Link>
  );
}
