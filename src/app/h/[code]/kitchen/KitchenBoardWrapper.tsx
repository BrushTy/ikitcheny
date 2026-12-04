"use client";

import { useSearchParams } from "next/navigation";
import KitchenBoard, { type BoardItem } from "@/features/inventory/components/KitchenBoard";

/** Client bridge: reads ?add=1 / ?scan=1 for the modals and forwards the
 * server-loaded items to the board. */
export function KitchenBoardWrapper({
  code,
  role,
  today,
  myName,
  children,
  openScan,
}: {
  code: string;
  role: "guest" | "member" | "owner" | "outsider";
  today: string;
  myName: string | null;
  children: BoardItem[];
  openScan: boolean;
}) {
  const searchParams = useSearchParams();
  const openAdd = searchParams.get("add") === "1";
  return (
    <KitchenBoard
      code={code}
      items={children}
      role={role}
      today={today}
      myName={myName}
      openAdd={openAdd}
      openScan={openScan}
    />
  );
}
