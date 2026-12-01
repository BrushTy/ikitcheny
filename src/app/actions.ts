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

/** Called via useActionState, so it receives the previous form state and
 * returns the "Your name" value the form keeps for the next item. */
export async function addItem(_prev: { addedBy: string } | null, formData: FormData): Promise<{ addedBy: string }> {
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
  return { addedBy: text(formData, "added_by", 40) };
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

/** Asks the ILMU API for dinner ideas built around the items that expire soonest. */
export async function suggestMeals(input: {
  expiringFirst: string[];
  otherItems: string[];
}): Promise<string> {
  const key = process.env.ILMU_API_KEY ?? process.env.ILMU_API_TOKEN;
  if (!key) {
    return "Cook suggestions need an ILMU API key. Ask the hackathon team for one and put it in .env.local as ILMU_API_KEY.";
  }

  const soonest = input.expiringFirst.length
    ? `Use these FIRST because they expire soonest, in this order: ${input.expiringFirst.join(", ")}.`
    : "There is nothing expiring soon.";
  const others = input.otherItems.length
    ? `Also available: ${input.otherItems.join(", ")}.`
    : "No other items.";

  const prompt = `You are helping housemates in Malaysia cook dinner tonight so food doesn't get wasted.
${soonest}
${others}
Suggest 3 simple dinner ideas (malaysian-style home cooking where it fits). For each idea: a name, one sentence on how to cook it, and which expiring items it uses up. Keep it under 180 words total. Plain text, numbered list, no markdown headings.`;

  const response = await fetch(`${process.env.ILMU_API_BASE_URL ?? "https://api.ilmu.ai/anthropic"}/v1/messages`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ILMU_API_MODEL ?? "ilmu-glm-5.3-flash",
      max_tokens: 600,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!response.ok) {
    throw new Error(`Cook suggestions failed: ILMU API returned ${response.status}.`);
  }
  const data = (await response.json()) as { content?: { type: string; text?: string }[] };
  const text = (data.content ?? [])
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!text) throw new Error("Cook suggestions failed: empty response from the ILMU API.");
  return text;
}

export async function addToList(formData: FormData) {
  const household = await requireHousehold(formData);
  const name = text(formData, "name", 80);
  if (!name) throw new Error("Give the item a name.");

  const { error } = await db().from("shopping_list").insert({
    household_id: household.id,
    name,
    added_by: text(formData, "added_by", 40) || null,
  });
  if (error) throw new Error(`Could not add to shopping list: ${error.message}`);
  refresh();
}

export async function toggleBought(formData: FormData) {
  const household = await requireHousehold(formData);
  const bought = text(formData, "bought", 10) === "true";

  const { error } = await db()
    .from("shopping_list")
    .update({ bought })
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id); // never touch another household's list
  if (error) throw new Error(`Could not update shopping list: ${error.message}`);
  refresh();
}

export async function removeListEntry(formData: FormData) {
  const household = await requireHousehold(formData);
  const { error } = await db()
    .from("shopping_list")
    .delete()
    .eq("id", text(formData, "id", 40))
    .eq("household_id", household.id);
  if (error) throw new Error(`Could not remove entry: ${error.message}`);
  refresh();
}
