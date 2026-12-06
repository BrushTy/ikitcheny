import type { Metadata } from "next";
import { Baloo_2, Nunito, Fraunces, Nunito_Sans } from "next/font/google";
import { Suspense, ViewTransition } from "react";
import FeedbackDialog from "@/features/feedback/components/FeedbackDialog";
import { LangProvider } from "@/i18n/client";
import { getLang } from "@/i18n/server";
import "./globals.css";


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

// Runs before paint: applies the saved theme (light/dark, or the system
// preference for "system") and text size, so neither flashes on load. The
// matchMedia listener keeps "system" reacting to OS changes while open.
const themeInit = `
(function () {
  var root = document.documentElement;
  var lang = document.cookie.match(/(?:^|; )ikitcheny-lang=(en|ms)/);
  if (lang) root.lang = lang[1];
  var saved = null;
  try { saved = localStorage.getItem("ikitcheny:theme"); } catch (e) {}
  var choice = (saved === "light" || saved === "dark" || saved === "system") ? saved : "system";
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  var apply = function () {
    var dark = choice === "dark" || (choice === "system" && mq && mq.matches);
    root.classList.toggle("dark", !!dark);
  };
  apply();
  if (mq) {
    if (mq.addEventListener) mq.addEventListener("change", apply);
    else if (mq.addListener) mq.addListener(apply);
  }
  var size = null;
  try { size = localStorage.getItem("ikitcheny:text-size"); } catch (e) {}
  if (size === "small" || size === "normal" || size === "large") {
    root.dataset.textSize = size;
    root.style.fontSize = size === "small" ? "15px" : size === "large" ? "18px" : "16px";
  }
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
        {/* No whole-page crossfade on route changes (it stacked two fades and
            morphed box sizes, which felt wobbly). Pages fade only their own
            content in (content-enter in globals.css); named transitions such
            as kitchen item cards still animate. */}
        <ViewTransition default="none">
          {/* The language comes from a cookie, so it's read per request in
              its own boundary; everything else keeps streaming as before. */}
          <Suspense>
            <LangRoot>{children}</LangRoot>
          </Suspense>
        </ViewTransition>
      </body>
    </html>
  );
}

async function LangRoot({ children }: { children: React.ReactNode }) {
  return (
    <LangProvider lang={await getLang()}>
      {children}
      <FeedbackDialog />
    </LangProvider>
  );
}
