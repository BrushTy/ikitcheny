import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import YourHouses from "@/features/household/components/YourHouses";
import { isConfigured } from "@/database/client";
import AppHeader from "@/components/AppHeader";
import HomeActions, { HeroActions } from "@/components/HomeActions";
import { getSignedInUser } from "@/database/auth-server";

/** Homepage: hero → Your houses (signed in) → How it works → Features →
 * create form and the minimised join form. Guests see the same tour, with a
 * sign-in prompt in place of the create form — house links still work for
 * them. The hero buttons dispatch window events that HomeActions (client)
 * listens for to scroll/focus/expand. */
export default function Home() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-12 px-5 py-10 lg:px-8 lg:py-14">
        {/* 1. Hero: the cat-chef badge next to the headline, with a soft
            sage-leaf decoration tucked behind the logo (never over text). */}
        <section className="relative flex flex-col gap-4 lg:items-center lg:text-center">
          <div className="relative flex flex-col items-center gap-4 sm:flex-row sm:gap-6 lg:justify-center">
            {/* sage leaves + wheat tucked behind the logo's top-left corner,
                never over text */}
            <svg
              aria-hidden="true"
              viewBox="0 0 200 120"
              className="pointer-events-none absolute -left-8 -top-10 h-32 w-52 -scale-x-100 text-[#7e9c6e] opacity-15 sm:-left-14"
              fill="currentColor"
            >
              <path d="M20 90 C40 70, 60 60, 85 58 C70 80, 50 92, 20 90 Z" />
              <path d="M180 90 C160 70, 140 60, 115 58 C130 80, 150 92, 180 90 Z" />
              <path d="M100 10 L103 30 L100 50 L97 30 Z" />
              <ellipse cx="100" cy="14" rx="4" ry="8" />
              <ellipse cx="94" cy="26" rx="4" ry="8" transform="rotate(-24 94 26)" />
              <ellipse cx="106" cy="26" rx="4" ry="8" transform="rotate(24 106 26)" />
              <ellipse cx="90" cy="40" rx="4" ry="8" transform="rotate(-40 90 40)" />
              <ellipse cx="110" cy="40" rx="4" ry="8" transform="rotate(40 110 40)" />
            </svg>
            <Image
              src="/brand/ikitcheny-logo-512.png"
              alt="iKitcheny logo: a ginger-and-white cat in a chef hat sitting in a mixing bowl"
              width={240}
              height={240}
              priority
              sizes="(max-width: 640px) 170px, 240px"
              className="h-[170px] w-[170px] rounded-full shadow-[0_10px_30px_rgba(74,46,31,0.18)] sm:h-60 sm:w-60"
            />
            <div className="flex flex-col gap-4 lg:items-center lg:text-center">
              <h1 className="font-heading text-3xl font-semibold leading-tight lg:text-5xl lg:leading-tight">
                Know what&apos;s in your shared kitchen.
              </h1>
              <p className="font-heading text-base font-medium text-green-700 lg:text-lg">
                Your Personal Kitchen Companion in Your Pocket.
              </p>
              <p className="max-w-xl text-zinc-600 lg:text-lg">
                iKitcheny is a shared fridge, freezer and pantry list for housemates. It warns before food expires and
                uses AI to suggest recipes.
              </p>
              <Suspense fallback={<HeroActionsFallback />}>
                <HeroSection />
              </Suspense>
            </div>
          </div>
        </section>

        {/* 2. Returning users get their houses right under the hero; guests
            see nothing here. */}
        {isConfigured() && (
          <Suspense fallback={null}>
            <YourHousesSection />
          </Suspense>
        )}

        {/* 3. How it works */}
        <section id="how-it-works" aria-labelledby="how-title" className="flex flex-col gap-4">
          <h2 id="how-title" className="font-heading text-xl font-semibold lg:text-2xl">
            🍳 How it works
          </h2>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <HowStep
              icon="🏠"
              step={1}
              title="Create & share"
              text="Create a house and share the private link with your housemates."
            />
            <HowStep
              icon="📸"
              step={2}
              title="Add groceries"
              text="Add groceries by typing or snap a photo, and AI lists them with expiry dates."
            />
            <HowStep
              icon="⏰"
              step={3}
              title="Cook in time"
              text="Get reminded before food expires, and ask AI what to cook with it."
            />
          </ol>
        </section>

        {/* 4. Features */}
        <section id="features" aria-labelledby="features-title" className="flex flex-col gap-4">
          <h2 id="features-title" className="font-heading text-xl font-semibold lg:text-2xl">
            🧺 Features
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            <FeatureCard icon="🧊" title="Shared inventory" text="One live list of everything in the fridge, freezer and pantry." />
            <FeatureCard icon="⏰" title="Expiry alerts" text="See what expires today or tomorrow before it goes to waste." />
            <FeatureCard icon="📸" title="AI grocery scan" text="Photograph your groceries and AI adds them with expiry dates." />
            <FeatureCard icon="🍳" title="Recipe ideas" text="Ask AI what to cook with what you already have." />
            <FeatureCard icon="🛒" title="Shopping list" text="Missing something? Add it to the shared shopping list." />
            <FeatureCard icon="📅" title="Weekly meal plan" text="Plan favourite meals for each day of the week." />
          </ul>
        </section>

        {/* 5 & 6. Create form (or sign-in prompt) and the minimised join form. */}
        {isConfigured() ? (
          <Suspense fallback={null}>
            <section id="create" className="scroll-mt-20 flex flex-col gap-8">
              <ActionsSection />
            </section>
          </Suspense>
        ) : (
          <SetupNotice />
        )}
      </main>
    </>
  );
}

/** Resolves the session once and shares it with the hero and the actions
 * section; both stream inside their own Suspense boundaries so the shell
 * stays instant. */
async function SessionGate({
  children,
}: {
  children: (signedIn: boolean) => React.ReactNode;
}) {
  // The session read depends on per-request cookies; declare the request
  // connection first so prerendering stops here instead of choking on it.
  await connection();
  const user = await getSignedInUser();
  return <>{children(user !== null)}</>;
}

function HeroSection() {
  return <SessionGate>{(signedIn) => <HeroActions signedIn={signedIn} />}</SessionGate>;
}

function YourHousesSection() {
  return <SessionGate>{(signedIn) => (signedIn ? <YourHouses /> : null)}</SessionGate>;
}

function ActionsSection() {
  return <SessionGate>{(signedIn) => <HomeActions signedIn={signedIn} />}</SessionGate>;
}

/** Same footprint as the hero buttons so nothing jumps when they stream in. */
function HeroActionsFallback() {
  return (
    <div className="mt-1 flex min-h-12 flex-col items-start gap-3 lg:flex-row lg:items-center lg:gap-4" aria-hidden="true" />
  );
}

function HowStep({ icon, title, text, step }: { icon: string; title: string; text: string; step: number }) {
  return (
            <li className="flex flex-col gap-2 rounded-3xl border border-zinc-200 bg-white p-5 shadow-[0_4px_16px_rgba(74,46,31,0.06)]">
      <span aria-hidden="true" className="text-3xl">
        {icon}
      </span>
      <p className="flex items-center gap-2 font-semibold">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-700 text-xs font-bold text-white">
          {step}
        </span>
        {title}
      </p>
      <p className="text-sm text-zinc-600">{text}</p>
    </li>
  );
}

function FeatureCard({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <li className="flex flex-col gap-1.5 rounded-3xl border border-zinc-200 bg-white p-5 shadow-[0_4px_16px_rgba(74,46,31,0.06)]">
      <span aria-hidden="true" className="text-2xl">
        {icon}
      </span>
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-zinc-600">{text}</p>
    </li>
  );
}

function SetupNotice() {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
      <p className="font-semibold">Database not connected yet</p>
      <p className="mt-1">
        Copy <code>.env.example</code> to <code>.env.local</code>, fill in your Supabase URL and service role key, then
        restart the app.
      </p>
    </div>
  );
}
