import { ViewTransition } from "react";

/** Soft pulsing bar used to sketch the shape of content that hasn't loaded
 * yet. Same rounded surfaces and grey tones as the real cards, in light and
 * dark mode. */
export function SkeletonLine({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return <div className={`animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-200 ${className}`} style={style} />;
}

/** Card-shaped skeleton matching the `rounded-2xl bg-white shadow-sm` cards. */
export function SkeletonCard({ className = "", children }: { className?: string; children?: React.ReactNode }) {
  return (
    <div className={`flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm ${className}`}>
      {children ?? (
        <>
          <SkeletonLine className="h-3 w-28" />
          <SkeletonLine className="h-11 w-full rounded-xl" />
          <SkeletonLine className="h-11 w-full rounded-xl" />
        </>
      )}
    </div>
  );
}

/** Full-page loading skeleton. Wrapped in <ViewTransition> so it fades out
 * into the real content instead of snapping away. */
export function PageSkeleton({ children }: { children?: React.ReactNode }) {
  return (
    <ViewTransition enter="none" exit="skeleton-exit" default="none">
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl">
        <div className="flex flex-col gap-6">
          <div>
            <SkeletonLine className="h-8 w-32 rounded-full" />
            <SkeletonLine className="mt-4 h-3 w-24" />
            <SkeletonLine className="mt-2 h-7 w-64" />
            <SkeletonLine className="mt-2 h-3 w-40" />
          </div>
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-10">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>
        {children}
      </main>
    </ViewTransition>
  );
}
