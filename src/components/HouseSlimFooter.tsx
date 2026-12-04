import Link from "next/link";

/** Slim house-app footer (showcase .app-footer): one centred line at the
 * very bottom of the main area, with small source/copyright links. Sits at
 * the bottom even when content is short (parent is flex-col min-h-screen,
 * footer mt-auto). */
export function HouseSlimFooter() {
  return (
    <footer className="mt-auto border-t border-zinc-200 px-4 py-6 text-center dark:border-zinc-200 sm:py-7">
      <p className="text-[10px] leading-relaxed tracking-[0.03em] text-zinc-400">
        <span className="font-heading text-xs font-bold text-cocoa-soft">
          iKitcheny <span className="text-terracotta">♥</span>
        </span>{" "}
        <span className="sm:inline block">
          Your Personal Kitchen Companion in Your Pocket ·{" "}
          <span className="font-extrabold tracking-[0.1em]">EST. 2026</span>
        </span>
      </p>
      <p className="mt-1.5 flex flex-wrap items-center justify-center gap-3 text-[10px] text-zinc-400">
        <Link
          href="https://github.com/BrushTy/ikitcheny"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-cocoa-soft hover:underline"
        >
          Source code
        </Link>
        <span aria-hidden="true">·</span>
        <span>© 2026 Chefs Team</span>
      </p>
    </footer>
  );
}
