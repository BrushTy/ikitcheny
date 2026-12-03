import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import AccountMenu from "@/components/AccountMenu";
import SidebarToggle from "@/components/SidebarToggle";

/** Sticky top bar on every page: logo, then theme toggle and the account
 * menu. On house pages it also carries the ☰ button that opens the sidebar
 * drawer on phones. */
export default function AppHeader({ showSidebarToggle = false }: { showSidebarToggle?: boolean }) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-200 bg-[var(--background)]/95 backdrop-blur dark:border-zinc-200">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 items-center gap-1">
          {showSidebarToggle && <SidebarToggle />}
          <Logo />
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <ThemeToggle />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
