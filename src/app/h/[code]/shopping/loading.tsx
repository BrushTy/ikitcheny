import { PageShell, ShoppingSkeleton } from "@/features/household/components/PageSkeletons";

export default function Loading() {
  return (
    <PageShell>
      <ShoppingSkeleton />
    </PageShell>
  );
}
