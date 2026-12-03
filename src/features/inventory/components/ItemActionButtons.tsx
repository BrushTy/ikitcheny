"use client";

import { useFormStatus } from "react-dom";

type Btn = {
  name: string;
  value: string;
  text: string;
  ariaLabel?: string;
  className: string;
};

/** The per-item quick actions (±, Eaten/Thrown). Lives inside the form it
 * serves; buttons disable themselves while that form is submitting, so
 * rapid taps can't queue a pile of duplicate server actions and leave the
 * page stuck waiting on them. */
export default function PendingButtons({ buttons }: { buttons: Btn[] }) {
  const { pending } = useFormStatus();
  return (
    <>
      {buttons.map((b) => (
        <button
          key={b.value}
          name={b.name}
          value={b.value}
          aria-label={b.ariaLabel ?? b.text}
          disabled={pending}
          className={`${b.className} disabled:opacity-50`}
        >
          {b.text}
        </button>
      ))}
    </>
  );
}
