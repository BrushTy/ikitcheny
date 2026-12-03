"use client";

import { useEffect, useRef, useState } from "react";
import { createHousehold } from "@/features/household/actions";
import JoinHouse from "@/features/household/components/JoinHouse";

/** Hero call-to-action pair. "Create your kitchen" scrolls to the create
 * form and focuses its name field; "Join a house" scrolls there and expands
 * the collapsed join form. */
export function HeroActions() {
  return (
    <div className="mt-1 flex flex-col items-start gap-3 lg:flex-row lg:items-center lg:gap-4">
      <button
        onClick={() => window.dispatchEvent(new CustomEvent("ikitcheny:goto-create"))}
        className="rounded-lg bg-green-700 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-green-800 active:scale-95"
      >
        Create your kitchen
      </button>
      <button
        onClick={() => window.dispatchEvent(new CustomEvent("ikitcheny:goto-join"))}
        className="text-sm font-semibold text-green-700 underline underline-offset-2 hover:text-green-800"
      >
        Have an invite link? Join a house
      </button>
    </div>
  );
}

/** Homepage create + join section. "Create your kitchen" in the hero scrolls
 * here and focuses the create form's name field; "Join a house" scrolls here
 * and expands the collapsed join form. Scroll and expand respect
 * prefers-reduced-motion via the CSS classes. */
export default function HomeActions({ showCreate }: { showCreate: boolean }) {
  const createRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const scrollTimer = useRef<number | null>(null);

  useEffect(() => {
    function onCreate() {
      createRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      // Wait for the scroll to land before focusing so the phone keyboard
      // doesn't yank the viewport back up mid-scroll.
      scrollTimer.current = window.setTimeout(() => nameRef.current?.focus({ preventScroll: true }), 450);
    }
    function onJoin() {
      setJoinOpen(true);
      createRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    window.addEventListener("ikitcheny:goto-create", onCreate);
    window.addEventListener("ikitcheny:goto-join", onJoin);
    return () => {
      window.removeEventListener("ikitcheny:goto-create", onCreate);
      window.removeEventListener("ikitcheny:goto-join", onJoin);
      if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    };
  }, []);

  return (
    <div ref={createRef} className="scroll-mt-20 flex flex-col gap-8">
      {showCreate && (
        <form action={createHousehold} className="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm dark:bg-zinc-100">
          <p className="text-sm font-semibold uppercase tracking-wider text-green-700">Create a house</p>
          <label htmlFor="name" className="text-sm font-medium">
            Name your house
          </label>
          <input
            ref={nameRef}
            id="name"
            name="name"
            placeholder="e.g. Rumah Seksyen 7"
            maxLength={80}
            className="rounded-lg border border-zinc-300 px-3 py-2.5"
          />
          <button className="rounded-lg bg-green-700 px-4 py-3 font-semibold text-white hover:bg-green-800">
            Create your kitchen
          </button>
          <p className="text-xs text-zinc-500">
            You&apos;ll get a private link. Share it only with your housemates: anyone with the link can see and edit
            the list.
          </p>
        </form>
      )}

      {/* Join: collapsed to a single button until an invite-code holder opens
          it. The 0fr→1fr grid-rows trick animates the height smoothly. */}
      <div>
        <div
          className="grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none"
          style={{ gridTemplateRows: joinOpen ? "1fr" : "0fr" }}
        >
          <div className="overflow-hidden">
            <JoinHouse />
          </div>
        </div>
        {!joinOpen && (
          <button
            onClick={() => setJoinOpen(true)}
            className="w-full rounded-xl border border-sky-300 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-900 transition hover:bg-sky-100 active:scale-[0.98]"
          >
            Have an invite link or code? Join a house
          </button>
        )}
      </div>
    </div>
  );
}
