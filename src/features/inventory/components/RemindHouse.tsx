"use client";

import { daysUntil } from "@/lib/dates";
import type { Item } from "@/database/queries";

function describe(item: Item, today: string): string {
  const days = item.expires_on ? daysUntil(item.expires_on, today) : null;
  if (days === null) return item.name;
  if (days < -1) return `${item.name} expired ${-days} days ago`;
  if (days === -1) return `${item.name} expired yesterday`;
  if (days === 0) return `${item.name} expires today`;
  if (days === 1) return `${item.name} expires tomorrow`;
  return `${item.name} in ${days} days`;
}

/** "Remind the house" — opens WhatsApp with a pre-filled nudge about the
 * food expiring soonest, plus the household link so anyone can open it. */
export default function RemindHouse({ code, items, today }: { code: string; items: Item[]; today: string }) {
  const soonest = items.slice(0, 4).map((item) => describe(item, today)).join(", ");
  const message = `iKitcheny reminder: ${soonest}. Someone cook them! 🍳\nhttps://ikitcheny.vercel.app/h/${code}`;
  const url = `https://wa.me/?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 inline-block rounded-lg bg-[#25D366] px-4 py-2 text-center text-sm font-semibold text-white hover:opacity-90"
    >
      Remind the house on WhatsApp
    </a>
  );
}
