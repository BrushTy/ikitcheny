"use server";

/** Feedback actions: anyone (signed in or guest) can send feedback from the
 * app menus via FeedbackDialog; admins mark it done on /admin/feedback. */

import { refresh } from "next/cache";
import { db } from "@/database/client";
import { getDisplayName, getSignedInUser, requireAdmin } from "@/database/auth-server";
import { getLang, getT } from "@/i18n/server";

export type FeedbackKind = "idea" | "problem" | "other";
const KINDS: FeedbackKind[] = ["idea", "problem", "other"];

/** Most feedback one person (or all guests together) may send in 10 minutes. */
const LIMIT_PER_10_MIN = { user: 5, guests: 20 };

/** Save one piece of feedback. Name and email come from the session on the
 * server, never from the browser. */
export async function sendFeedback(input: {
  kind: string;
  message: string;
  page: string;
}): Promise<{ error?: string }> {
  const t = await getT();
  const kind = KINDS.includes(input.kind as FeedbackKind) ? (input.kind as FeedbackKind) : "other";
  const message = String(input.message ?? "").trim().slice(0, 1000);
  if (message.length < 3) return { error: t("feedback.tooShort") };
  const page = String(input.page ?? "").slice(0, 200) || null;

  const user = await getSignedInUser();

  // Simple flood guard: count recent rows from this user (or from guests).
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  let recent = db().from("feedback").select("id", { count: "exact", head: true }).gte("created_at", since);
  recent = user ? recent.eq("user_id", user.id) : recent.is("user_id", null);
  const { count, error: countError } = await recent;
  if (countError) return { error: t("feedback.failed") };
  if ((count ?? 0) >= (user ? LIMIT_PER_10_MIN.user : LIMIT_PER_10_MIN.guests)) {
    return { error: t("feedback.tooMany") };
  }

  const { error } = await db()
    .from("feedback")
    .insert({
      kind,
      message,
      page,
      lang: await getLang(),
      user_id: user?.id ?? null,
      name: user ? getDisplayName(user).slice(0, 40) : null,
      email: user?.email?.slice(0, 200) ?? null,
    });
  if (error) {
    console.error("sendFeedback:", error.message);
    return { error: t("feedback.failed") };
  }
  return {};
}

/** Admin only: tick feedback off as handled (or back to open). */
export async function setFeedbackDone(id: string, done: boolean): Promise<{ error?: string }> {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Unknown feedback." };
  const { error } = await db().from("feedback").update({ done }).eq("id", id);
  if (error) return { error: `Could not update: ${error.message}` };
  refresh();
  return {};
}
