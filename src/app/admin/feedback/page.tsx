import { Suspense } from "react";
import { connection } from "next/server";
import AdminTableSkeleton from "@/features/admin/components/AdminTableSkeleton";
import { ErrorState } from "@/features/admin/components/ErrorState";
import { requireAdmin } from "@/database/auth-server";
import { getFeedback, type FeedbackRow } from "@/features/feedback/queries";
import FeedbackDoneButton from "@/features/feedback/components/FeedbackDoneButton";

const KIND_STYLE: Record<FeedbackRow["kind"], { label: string; className: string }> = {
  idea: { label: "Idea", className: "bg-sky-50 text-sky-700" },
  problem: { label: "Problem", className: "bg-red-50 text-red-700" },
  other: { label: "Other", className: "bg-zinc-100 text-zinc-700" },
};

export default function AdminFeedbackPage() {
  return (
    <Suspense fallback={<AdminTableSkeleton />}>
      <FeedbackList />
    </Suspense>
  );
}

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

async function FeedbackList() {
  await connection();
  await requireAdmin();
  let rows: FeedbackRow[];
  try {
    rows = await getFeedback();
  } catch (error) {
    return <ErrorState message={error instanceof Error ? error.message : "Something went wrong."} />;
  }
  const open = rows.filter((row) => !row.done);
  const done = rows.filter((row) => row.done);

  if (rows.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-6 text-sm text-zinc-500 shadow-sm dark:bg-zinc-100">
        No feedback yet. It appears here when someone uses “Send feedback” in the app menu.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {[
        { title: `Open (${open.length})`, list: open },
        { title: `Done (${done.length})`, list: done },
      ].map(
        (section) =>
          section.list.length > 0 && (
            <section key={section.title} className="flex flex-col gap-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-500">{section.title}</h2>
              {section.list.map((row) => (
                <article
                  key={row.id}
                  className={`flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100 ${row.done ? "opacity-60" : ""}`}
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <span className={`rounded-full px-2 py-0.5 font-bold ${KIND_STYLE[row.kind].className}`}>
                      {KIND_STYLE[row.kind].label}
                    </span>
                    <span className="font-semibold text-zinc-700">{row.name ?? "Guest"}</span>
                    {row.email && <span>{row.email}</span>}
                    <span>· {when(row.created_at)}</span>
                    {row.lang && <span>· {row.lang.toUpperCase()}</span>}
                    {row.page && <code className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-200">{row.page}</code>}
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-zinc-800">{row.message}</p>
                  <div className="flex justify-end">
                    <FeedbackDoneButton id={row.id} done={row.done} />
                  </div>
                </article>
              ))}
            </section>
          ),
      )}
    </div>
  );
}
