"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db } from "@/lib/supabase";
import { getHousehold, LOCATIONS, type Location } from "@/lib/data";

function text(formData: FormData, field: string, max: number): string {
  const value = formData.get(field);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Server actions can be called directly, so every one re-checks the household code. */
async function requireHousehold(formData: FormData) {
  const household = await getHousehold(text(formData, "code", 20));
  if (!household) throw new Error("Household not found. Check your link.");
  return household;
}

export async function createHousehold(formData: FormData) {
  const name = text(formData, "name", 80) || "Our house";
  const inviteCode = randomBytes(9).toString("base64url"); // 12 characters
  const { error } = await db().from("households").insert({ name, invite_code: inviteCode });
  if (error) throw new Error(`Could not create household: ${error.message}`);
  redirect(`/h/${inviteCode}`);
}

export async function addItem(formData: FormData) {
  const household = await requireHousehold(formData);

  const name = text(formData, "name", 80);
  if (!name) throw new Error("Give the item a name.");

  const quantity = Number(text(formData, "quantity", 10) || "1");
  const location = text(formData, "location", 10) as Location;
  const expiresOn = text(formData, "expires_on", 10);

  const { error } = await db()
    .from("items")
    .insert({
      household_id: household.id,
      name,
      quantity: Number.isFinite(quantity) && quantity > 0 ? quantity : 1,
      unit: text(formData, "unit", 20) || null,
      location: LOCATIONS.includes(location) ? location : "fridge",
      expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ? expiresOn : null,
      added_by: text(formData, "added_by", 40) || null,
    });
  if (error) throw new Error(`Could not add item: ${error.message}`);
  refresh();
}

/** Marks an item as eaten ("used") or thrown away ("wasted"). */
export async function finishItem(formData: FormData) {
  const household = await requireHousehold(formData);
  const status = text(formData, "status", 10);
  if (status !== "used" && status !== "wasted") throw new Error("Unknown status.");

  const { error } = await db()
    .from("items")
    .update({ status, finished_at: new Date().toISOString() })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id) // never touch another household's items
    .eq("status", "active");
  if (error) throw new Error(`Could not update item: ${error.message}`);
  refresh();
}
