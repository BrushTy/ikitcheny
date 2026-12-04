"use client";

import KitchenBoard, { type BoardItem } from "@/features/inventory/components/KitchenBoard";

/** Client bridge: reads ?add=1 / ?scan=1 for the modals and forwards the
 * server-loaded items to the board. */
export function KitchenBoardWrapper({
  code,
  role,
  today,
  myName,
  children,
}: {
  code: string;
  role: "guest" | "member" | "owner" | "outsider";
  today: string;
  myName: string | null;
  children: BoardItem[];
}) {
  return (
    <KitchenBoard code={code} items={children} role={role} today={today} myName={myName} />
  );
}
