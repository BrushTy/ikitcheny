import { Suspense } from "react";
import { Icon, type IconName } from "@/components/icons";
import Image from "next/image";
import { connection } from "next/server";
import YourHouses from "@/features/household/components/YourHouses";
import { isConfigured } from "@/database/client";
import AppHeader from "@/components/AppHeader";
import { PublicAppFooter } from "@/components/PublicAppFooter";
import HomeActions, { HeroActions } from "@/components/HomeActions";
import { getSignedInUser } from "@/database/auth-server";
import MisoTour from "@/features/onboarding/components/MisoTour";

/** Accounts created from this moment get Miso's homepage tour (older
 * accounts already know the app). ?tour=1 shows it to anyone signed in. */
const TOUR_SINCE = new Date("2026-12-04T15:00:00Z");

/** Homepage: hero → Your houses (signed in) → create form + join form →
 * How it works → Features. Guests see the same tour, with a
 * sign-in prompt in place of the create form — house links still work for
 * them. The hero buttons dispatch window events that HomeActions (client)
 * listens for to scroll/focus/expand. */
export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-12 px-5 py-10 lg:px-8 lg:py-14">
        {/* 1. Hero: the cat-chef logo next to the headline. */}
        <section className="flex flex-col gap-4 lg:items-center lg:text-center">
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-6 lg:justify-center">
            <Image
              src="/brand/ikitcheny-logo-512.png"
              alt="iKitcheny logo: a happy ginger cat chef holding a tablet with a shopping basket in a cosy kitchen"
              width={240}
              height={240}
              priority
              sizes="(max-width: 640px) 170px, 240px"
              className="h-[170px] w-[170px] drop-shadow-[0_8px_18px_rgba(74,46,31,0.22)] sm:h-60 sm:w-60"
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

        {/* 3. Create a house (or sign-in prompt) + join with a link/code, right
            under the hero so new visitors don't have to scroll past the tour
            to get started. */}
        {isConfigured() ? (
          <Suspense fallback={null}>
            <section id="create" className="scroll-mt-20 flex flex-col gap-8">
              <ActionsSection />
            </section>
          </Suspense>
        ) : (
          <SetupNotice />
        )}

        {/* 4. How it works */}
        <section id="how-it-works" aria-labelledby="how-title" className="flex flex-col gap-4">
          <h2 id="how-title" data-tour="how" className="flex items-center gap-2 self-start pr-2 font-heading text-xl font-semibold lg:text-2xl">
            <Icon name="COOK" size={22} className="text-terracotta" /> How it works
          </h2>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            <HowStep
              icon="HOME"
              step={1}
              title="Create & share"
              text="Create a house and share the private link with your housemates."
            />
            <HowStep
              icon="CAMERA"
              step={2}
              title="Add groceries"
              text="Add groceries by typing or snap a photo, and AI lists them with expiry dates."
            />
            <HowStep
              icon="CLOCK"
              step={3}
              title="Cook in time"
              text="Get reminded before food expires, and ask AI what to cook with it."
            />
          </ol>
        </section>

        {/* 5. Features */}
        <section id="features" aria-labelledby="features-title" className="flex flex-col gap-4">
          <h2 id="features-title" className="flex items-center gap-2 font-heading text-xl font-semibold lg:text-2xl">
            <Icon name="BASKET" size={22} className="text-terracotta" /> Features
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            <FeatureCard icon="FRIDGE" title="Shared inventory" text="One live list of everything in the fridge, freezer and pantry." />
            <FeatureCard icon="CLOCK" title="Expiry alerts" text="See what expires today or tomorrow before it goes to waste." />
            <FeatureCard icon="CAMERA" title="AI grocery scan" text="Photograph your groceries and AI adds them with expiry dates." />
            <FeatureCard icon="COOK" title="Recipe ideas" text="Ask AI what to cook with what you already have." />
            <FeatureCard icon="BASKET" title="Shopping list" text="Missing something? Add it to the shared shopping list." />
            <FeatureCard icon="CALENDAR" title="Weekly meal plan" text="Plan favourite meals for each day of the week." />
          </ul>
        </section>

      </main>
      {isConfigured() && (
        <Suspense fallback={null}>
          {searchParams.then((query) => (
            <HomeTour force={query.tour === "1"} />
          ))}
        </Suspense>
      )}
      <PublicAppFooter />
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

/** Miso's first-time homepage tour: signed-in new accounts only, once
 * (home_tour_done on the account), or anyone signed in with ?tour=1. */
async function HomeTour({ force }: { force: boolean }) {
  await connection();
  const user = await getSignedInUser();
  if (!user) return null;
  const isNew = new Date(user.created_at) >= TOUR_SINCE && !user.user_metadata?.home_tour_done;
  if (!isNew && !force) return null;
  const firstName =
    user.user_metadata?.display_name?.split(" ")[0] ?? user.user_metadata?.full_name?.split(" ")[0] ?? "";
  return <MisoTour variant="home" firstName={firstName} userId={user.id} force={force} />;
}

/** Same footprint as the hero buttons so nothing jumps when they stream in. */
function HeroActionsFallback() {
  return (
    <div className="mt-1 flex min-h-12 flex-col items-start gap-3 lg:flex-row lg:items-center lg:gap-4" aria-hidden="true" />
  );
}

function HowStep({ icon, title, text, step }: { icon: IconName; title: string; text: string; step: number }) {
  return (
            <li className="flex flex-col gap-2 rounded-3xl border border-zinc-200 bg-white p-5 shadow-[0_4px_16px_rgba(74,46,31,0.06)]">
      <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-[14px] bg-peach-soft text-terracotta">
        <Icon name={icon} size={22} />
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

function FeatureCard({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <li className="flex flex-col gap-1.5 rounded-3xl border border-zinc-200 bg-white p-5 shadow-[0_4px_16px_rgba(74,46,31,0.06)]">
      <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-[13px] bg-peach-soft text-terracotta">
        <Icon name={icon} size={20} />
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
