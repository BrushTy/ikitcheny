import { createHousehold } from "@/features/household/actions";
import JoinHouse from "@/features/household/components/JoinHouse";
import YourHouses from "@/features/household/components/YourHouses";
import { isConfigured } from "@/database/client";
import AccountChip from "@/features/account/components/AccountChip";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-5 py-12 lg:max-w-5xl lg:flex-row lg:items-center lg:gap-14 lg:px-8">
      {/* Hero: branding + value proposition (left on laptop, top on phone) */}
      <div className="lg:flex-1">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold uppercase tracking-wider text-green-700">iKitcheny</p>
          <AccountChip />
        </div>
        <h1 className="mt-2 text-3xl font-bold leading-tight lg:text-5xl lg:leading-tight">
          Know what&apos;s in your shared kitchen.
        </h1>
        <p className="mt-3 text-zinc-600 lg:mt-5 lg:max-w-md lg:text-lg">
          One list for the whole house: what&apos;s in the fridge, what&apos;s about to expire, and who bought it.
        </p>
        {/* Feature bullets give the laptop hero some substance */}
        <ul className="mt-6 hidden flex-col gap-2 text-sm text-zinc-600 lg:flex">
          <li>📸 Scan your groceries — AI lists everything for you</li>
          <li>🍳 Recipe ideas from what you already have</li>
          <li>⏰ Reminders before food expires</li>
          <li>🏠 One link shares the whole house — no sign-ups</li>
        </ul>
      </div>

      {isConfigured() ? (
        /* Actions: right column on laptop, stacked on phone */
        <div className="flex flex-col gap-8 lg:w-96 lg:shrink-0 lg:gap-6">
          <YourHouses />

          <div className="flex flex-col gap-8 lg:gap-5">
            <form action={createHousehold} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold uppercase tracking-wider text-green-700">Start a new house</p>
              <label htmlFor="name" className="text-sm font-medium">
                Name your house
              </label>
              <input
                id="name"
                name="name"
                placeholder="e.g. Rumah Seksyen 7"
                maxLength={80}
                className="rounded-lg border border-zinc-300 px-3 py-2.5"
              />
              <button className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800">
                Create our kitchen
              </button>
              <p className="text-xs text-zinc-500">
                You&apos;ll get a private link. Share it only with your housemates: anyone with the link can see and edit
                the list.
              </p>
            </form>

            <div className="flex items-center gap-3 text-xs text-zinc-400 lg:hidden">
              <span className="h-px flex-1 bg-zinc-200" />
              or join one
              <span className="h-px flex-1 bg-zinc-200" />
            </div>

            <JoinHouse />
          </div>
        </div>
      ) : (
        <SetupNotice />
      )}
    </main>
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
