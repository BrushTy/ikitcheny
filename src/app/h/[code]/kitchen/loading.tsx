import { PageShell, KitchenSkeleton } from "@/features/household/components/PageSkeletons";

export default function Loading() {
  return (
    <PageShell>
      <KitchenSkeleton />
    </PageShell>
  );
}
