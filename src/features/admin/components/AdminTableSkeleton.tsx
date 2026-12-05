import { SkeletonLine } from "@/components/ui/Skeleton";

/** Skeleton matching the admin table shape (pulsing rows) so the page
 * doesn't jump when data streams in. */
export default function AdminTableSkeleton() {
  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm dark:bg-zinc-100">
      <SkeletonLine className="h-9 w-full rounded-lg" />
      {[0, 1, 2, 3, 4].map((i) => (
        <SkeletonLine key={i} className="mt-2 h-11 w-full rounded-lg" />
      ))}
    </div>
  );
}
