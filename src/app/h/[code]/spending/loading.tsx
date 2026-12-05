import { PageShell, SpendingSkeleton } from "@/features/household/components/PageSkeletons";

export default function Loading() {
  return (
    <PageShell>
      <SpendingSkeleton />
    </PageShell>
  );
}
