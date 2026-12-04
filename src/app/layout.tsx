import type { Metadata } from "next";
import { Baloo_2, Nunito, Fraunces, Nunito_Sans } from "next/font/google";
import { ViewTransition } from "react";
import "./globals.css";
import { AppFooterSwitch } from "@/components/AppFooterSwitch";
import AppFooter from "@/components/AppFooter";

/** Baloo 2: chunky rounded headings/wordmark. Nunito: readable UI text.
 * Fraunces: italic-only editorial accent ("starts right here.", quotes).
 * Nunito Sans stands in for mono codes/ids. */
const baloo = Baloo_2({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  style: ["italic"],
  weight: ["400", "500"],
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
      className={`${nunito.variable} ${baloo.variable} ${fraunces.variable} ${nunitoSans.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        {/* Crossfade route changes (~350ms, tuned in globals.css). The header
            (with the theme toggle) is rendered by each layout so it can stay
            outside the page snapshot; the footer is static so it lives here. */}
        <ViewTransition default="auto">{children}</ViewTransition>
        <AppFooterSwitch>
          <AppFooter />
        </AppFooterSwitch>
      </body>
    </html>
  );
}
