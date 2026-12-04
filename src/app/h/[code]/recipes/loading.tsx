import { PageShell, RecipesSkeleton } from "@/features/household/components/PageSkeletons";

export default function Loading() {
  return (
    <PageShell>
      <RecipesSkeleton />
    </PageShell>
  );
}
