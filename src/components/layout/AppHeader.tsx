import Link from "next/link";
import Image from "next/image";
import ThemeToggle from "@/components/ui/ThemeToggle";
import AccountMenu from "@/components/layout/AccountMenu";
import LanguageToggle from "@/components/ui/LanguageToggle";

/** Sticky top bar for pages outside a house (/, /login, /account, /admin,
 * 404): the miso cat mark + wordmark, theme toggle and the account menu.
 * House pages use the showcase sidebar + HouseTopbar instead. */
export default function AppHeader() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200 bg-[var(--background)]/95 backdrop-blur dark:border-zinc-200">
      {/* Full width so the logo sits at the far left edge of the screen. */}
      <div className="flex w-full items-center justify-between gap-2 px-4 py-3">
        <Link
          href="/"
          aria-label="iKitcheny home"
          className="inline-flex items-center gap-2.5"
        >
          <Image
            src="/showcase/miso-app-icon.jpg"
            alt=""
            width={36}
            height={36}
            priority
            className="rounded-[11px] border border-[#f0d9be] object-cover"
          />
          <span className="font-heading text-lg font-extrabold tracking-tight text-cocoa">iKitcheny</span>
        </Link>
        <div className="flex shrink-0 items-center gap-1.5">
          <LanguageToggle variant="pill" />
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
