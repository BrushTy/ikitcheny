import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ViewTransition } from "react";
import "./globals.css";
import ThemeToggle from "@/components/ThemeToggle";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "iKitcheny",
  description: "A shared kitchen tracker for housemates: what's in the fridge, what's expiring, and who bought it.",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className="min-h-full flex flex-col">
        {/* Crossfade route changes (~180ms, tuned in globals.css). Theme
            toggle stays outside so it never participates in the snapshot. */}
        <ViewTransition default="auto">{children}</ViewTransition>
        <ThemeToggle />
      </body>
    </html>
  );
}
