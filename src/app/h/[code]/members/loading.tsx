import { PageShell, MembersSkeleton } from "@/features/household/components/PageSkeletons";

export default function Loading() {
  return (
    <PageShell>
      <MembersSkeleton />
    </PageShell>
  );
}
