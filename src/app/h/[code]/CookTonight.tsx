"use client";

import { useActionState } from "react";
import { suggestMeals } from "@/app/actions";

// useActionState's action receives the previous state as its first argument.
export default function CookTonight({
  expiringFirst,
  otherItems,
}: {
  expiringFirst: string[];
  otherItems: string[];
}) {
  const [idea, formAction, pending] = useActionState(async () => {
    return suggestMeals({ expiringFirst, otherItems });
  }, null);

  if (expiringFirst.length === 0 && otherItems.length === 0) return null;

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="font-semibold">What should I cook tonight?</h2>
      <p className="mt-0.5 text-sm text-zinc-600">Ideas that use up what expires soonest first.</p>
      <form action={formAction}>
        <button
          disabled={pending}
          className="mt-3 w-full rounded-lg bg-orange-600 px-4 py-2.5 font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          {pending ? "Thinking…" : "Give me dinner ideas"}
        </button>
      </form>
      {idea && <div className="mt-3 whitespace-pre-wrap rounded-xl bg-orange-50 p-3 text-sm text-zinc-800">{idea}</div>}
    </section>
  );
}
