import type { Metadata } from "next";
import { Fredoka, Nunito, Nunito_Sans } from "next/font/google";
import { ViewTransition } from "react";
import "./globals.css";
import AppFooter from "@/components/AppFooter";

/** Fredoka: chunky rounded headings, matching the logo's hand-drawn
 * lettering. Nunito: soft friendly body text. Nunito Sans stands in for the
 * mono font on codes/ids (invite codes, ids) — keeps the warm feel. */
const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const nunitoSans = Nunito_Sans({
  variable: "--font-mono-warm",
  subsets: ["latin"],
  weight: ["400", "600"],
});

const TAGLINE = "Your Personal Kitchen Companion in Your Pocket";

export const metadata: Metadata = {
  title: `iKitcheny — ${TAGLINE}`,
  description: `${TAGLINE}. A shared fridge, freezer and pantry list for housemates: what's in stock, what's expiring, and who bought it.`,
  openGraph: {
    title: `iKitcheny — ${TAGLINE}`,
    description: `${TAGLINE}. A shared fridge, freezer and pantry list for housemates: what's in stock, what's expiring, and who bought it.`,
    images: ["/brand/ikitcheny-logo-512.png"],
  },
};

// Runs before paint: applies the saved theme (or the system preference on
// first visit) so dark mode never flashes white on load.
const themeInit = `
(function () {
  var saved = null;
  try { saved = localStorage.getItem("ikitcheny:theme"); } catch (e) {}
  var dark = saved ? saved === "dark"
    : window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  if (dark) document.documentElement.classList.add("dark");
})();
`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${nunito.variable} ${fredoka.variable} ${nunitoSans.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* Crossfade route changes (~350ms, tuned in globals.css). The header
            (with the theme toggle) is rendered by each layout so it can stay
            outside the page snapshot; the footer is static so it lives here. */}
        <ViewTransition default="auto">{children}</ViewTransition>
        <AppFooter />
      </body>
    </html>
  );
}
