"use client";

import { useEffect } from "react";
import { rememberHouse } from "@/features/household/components/YourHouses";

/** Silently records this household as visited so it appears under
 * "Your houses" on the homepage next time. */
export default function RememberVisit({ code, name }: { code: string; name: string }) {
  useEffect(() => {
    rememberHouse(code, name);
  }, [code, name]);
  return null;
}
