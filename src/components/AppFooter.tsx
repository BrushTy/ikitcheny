import Link from "next/link";
import Logo from "@/components/Logo";
import FooterJoinLink from "@/components/FooterJoinLink";
import { ClientFooterAccountColumn } from "@/components/ClientFooterAccountColumn";

const linkClasses =
  "text-[0.8125rem] text-zinc-600 transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 dark:text-zinc-600 dark:hover:text-zinc-700";

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={linkClasses}>
      {children}
    </Link>
  );
}

function ColumnHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="text-xs font-bold text-zinc-800">{children}</h2>;
}

/** Full footer band used on every page (public, house and admin): warm
 * background, top border, compact 4-column layout, slim bottom bar. Markup
 * only — no server-only imports — so client pages like /login can render it;
 * the account column is passed in (server-rendered) or falls back to a
 * Sign-in link. */
export default function AppFooter({
  account = true,
  accountSlot = null,
}: {
  /** Server pages pass true and provide accountSlot (server-rendered
   * account column). Client pages pass account={false} to show a plain
   * Sign in link (they can't render the server-only column). */
  account?: boolean;
  accountSlot?: React.ReactNode;
} = {}) {
  return (
    <footer className="mt-auto w-full border-t border-zinc-200 bg-[#f6ead9] dark:border-zinc-200 dark:bg-[#160f0c]">
      <div className="mx-auto grid w-full max-w-3xl grid-cols-3 gap-4 px-5 py-4 lg:grid-cols-4 lg:px-8">
        {/* Brand: logo + tagline on one short line (full row on phone) */}
        <div className="col-span-3 flex flex-col gap-1.5 lg:col-span-1">
          <Logo />
          <p className="font-heading text-[0.6875rem] font-medium leading-snug text-terracotta">
            Your Personal Kitchen Companion in Your Pocket.
          </p>
        </div>

        {/* Product */}
        <nav aria-label="Product" className="flex flex-col gap-1.5">
          <ColumnHeading>Product</ColumnHeading>
          <FooterLink href="/#how-it-works">How it works</FooterLink>
          <FooterLink href="/#features">Features</FooterLink>
          <FooterLink href="/#create">Create a house</FooterLink>
          <FooterJoinLink className={linkClasses} />
        </nav>

        {/* Account: the signed-in links stream in their own server component. */}
        <nav aria-label="Account" className="flex flex-col gap-1.5">
          <ColumnHeading>Account</ColumnHeading>
          {account ? accountSlot : <ClientFooterAccountColumn />}
        </nav>

        {/* About */}
        <div className="flex flex-col gap-1.5">
          <ColumnHeading>About</ColumnHeading>
          <a
            href="https://github.com/BrushTy/ikitcheny"
            target="_blank"
            rel="noopener noreferrer"
            className={linkClasses}
          >
            Source code
          </a>
          <p className="text-[0.8125rem] text-zinc-600">Chefs Team · 2026</p>
        </div>
      </div>

      {/* Slim bottom bar */}
      <div className="mx-auto w-full max-w-3xl border-t border-zinc-200 px-5 py-3 text-center text-xs text-zinc-500 sm:flex sm:items-center sm:justify-between lg:px-8">
        <p>© 2026 Chefs Team</p>
        <p className="inline-flex items-center gap-1">
          Made with <span className="text-terracotta" aria-hidden="true">♥</span> in Malaysia
          <span className="sr-only">love</span>
        </p>
      </div>
    </footer>
  );
}
