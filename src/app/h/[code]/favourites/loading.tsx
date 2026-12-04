import { PageShell, FavouritesSkeleton } from "@/features/household/components/PageSkeletons";

export default function Loading() {
  return (
    <PageShell>
      <FavouritesSkeleton />
    </PageShell>
  );
}
