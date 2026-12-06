import "server-only";

import { db } from "@/database/client";
import type { FeedbackKind } from "./actions";

/** Feedback reads for the admin Feedback page (service-role client). */

export type FeedbackRow = {
  id: string;
  kind: FeedbackKind;
  message: string;
  name: string | null;
  email: string | null;
  page: string | null;
  lang: string | null;
  done: boolean;
  created_at: string;
};

/** Newest feedback first (up to 200). Throws so the page can show an error. */
export async function getFeedback(): Promise<FeedbackRow[]> {
  const { data, error } = await db()
    .from("feedback")
    .select("id, kind, message, name, email, page, lang, done, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Could not load feedback: ${error.message}`);
  return (data ?? []) as FeedbackRow[];
}
