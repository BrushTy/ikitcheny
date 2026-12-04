import { SkeletonLine } from "@/components/Skeleton";

/** Page-shaped skeletons matching each house page's real layout (same max
 * width, padding, top margin and block order) so nothing shifts when the
 * data arrives. */

const shell = "mx-auto w-full max-w-md flex-1 px-4 py-6 lg:max-w-4xl";

/** The same <main> wrapper every house page uses. Pages wrap their own
 * Suspense in it, so the skeletons below render only the inner content;
 * route loading.tsx files wrap a skeleton in PageShell instead. Rendering
 * the wrapper twice would double the padding while loading and make the
 * page jump when the data arrives. */
export function PageShell({ children }: { children: React.ReactNode }) {
  return <main className={shell}>{children}</main>;
}

export function HomeSkeleton() {
  return (
    <>
      <div className="skeleton-delay flex flex-col gap-7" aria-hidden="true">
        <header className="flex items-end justify-between gap-4">
          <div>
            <SkeletonLine className="h-3 w-48" />
            <SkeletonLine className="mt-3 h-9 w-56" />
            <SkeletonLine className="mt-2 h-3 w-72" />
          </div>
          <SkeletonLine className="h-10 w-44 rounded-full" />
        </header>
        <SkeletonLine className="h-[210px] w-full rounded-[22px] sm:h-[258px]" />
        <section>
          <SkeletonLine className="h-3 w-44" />
          <SkeletonLine className="mt-2 h-6 w-56" />
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonLine key={i} className="h-[104px] rounded-2xl" />
            ))}
          </div>
        </section>
        <div className="grid gap-3.5 lg:grid-cols-[1.2fr_.95fr]">
          <SkeletonLine className="h-[240px] rounded-[18px]" />
          <SkeletonLine className="h-[240px] rounded-[18px]" />
        </div>
        <section>
          <SkeletonLine className="h-3 w-56" />
          <SkeletonLine className="mt-2 h-6 w-48" />
          <div className="mt-3 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <SkeletonLine key={i} className="h-[84px] rounded-[14px]" />
            ))}
          </div>
        </section>
        <SkeletonLine className="h-[52px] rounded-[13px]" />
      </div>
    </>
  );
}

export function KitchenSkeleton() {
  return (
    <div className="skeleton-delay flex flex-col gap-5" aria-hidden="true">
      <header className="flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <SkeletonLine className="h-3 w-48" />
          <SkeletonLine className="mt-2 h-9 w-40" />
          <SkeletonLine className="mt-2 h-3 w-64 max-w-full" />
        </div>
        <div className="flex gap-2">
          <SkeletonLine className="hidden h-[38px] w-32 rounded-xl lg:block" />
          <SkeletonLine className="h-[38px] w-32 rounded-xl" />
        </div>
      </header>
      <KitchenBoardSkeleton />
    </div>
  );
}

/** Just the board part (chips, filters, grid): the fallback for the kitchen
 * board's own Suspense, which streams in below the already-rendered header. */
export function KitchenBoardSkeleton() {
  return (
    <div className="skeleton-delay flex flex-col gap-5" aria-hidden="true">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <SkeletonLine key={i} className="h-[70px] rounded-[13px]" />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonLine key={i} className="h-9 w-24 rounded-lg" />
            ))}
          </div>
          <SkeletonLine className="h-[34px] w-44 rounded-[10px]" />
        </div>
        <div className="flex items-baseline justify-between">
          <SkeletonLine className="h-5 w-48" />
          <SkeletonLine className="h-3 w-40" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <SkeletonLine key={i} className="h-[150px] rounded-[15px]" />
          ))}
        </div>
    </div>
  );
}

export function RecipesSkeleton() {
  return (
    <>
      <div className="skeleton-delay flex flex-col gap-6" aria-hidden="true">
        <header>
          <SkeletonLine className="h-3 w-56" />
          <SkeletonLine className="mt-2 h-9 w-64" />
          <SkeletonLine className="mt-2 h-3 w-72" />
        </header>
        <SkeletonLine className="h-[240px] w-full rounded-[20px] sm:h-[180px]" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1">
            {[0, 1, 2, 3, 4].map((i) => (
              <SkeletonLine key={i} className="h-9 w-24 rounded-lg" />
            ))}
          </div>
          <SkeletonLine className="h-10 w-44 rounded-full" />
        </div>
      </div>
    </>
  );
}

export function ShoppingSkeleton() {
  return (
    <>
      <div className="skeleton-delay flex flex-col gap-6" aria-hidden="true">
        <header>
          <SkeletonLine className="h-3 w-48" />
          <SkeletonLine className="mt-2 h-9 w-52" />
          <SkeletonLine className="mt-2 h-3 w-64" />
        </header>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(230px,.8fr)]">
          <SkeletonLine className="h-[320px] rounded-[18px]" />
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
            <SkeletonLine className="h-[220px] rounded-[18px]" />
            <SkeletonLine className="h-[110px] rounded-[14px]" />
          </div>
        </div>
      </div>
    </>
  );
}

export function FavouritesSkeleton() {
  return (
    <>
      <div className="skeleton-delay flex flex-col gap-6" aria-hidden="true">
        <header>
          <SkeletonLine className="h-3 w-56" />
          <SkeletonLine className="mt-2 h-9 w-48" />
          <SkeletonLine className="mt-2 h-3 w-64" />
        </header>
        <SkeletonLine className="h-[92px] rounded-[15px]" />
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i}>
              <SkeletonLine className="h-[96px] rounded-t-[15px]" />
              <SkeletonLine className="h-[110px] rounded-b-[15px]" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function RoutineSkeleton() {
  return (
    <>
      <div className="skeleton-delay flex flex-col gap-6" aria-hidden="true">
        <header>
          <SkeletonLine className="h-3 w-48" />
          <SkeletonLine className="mt-2 h-9 w-52" />
          <SkeletonLine className="mt-2 h-3 w-72" />
        </header>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(230px,.8fr)]">
          <SkeletonLine className="h-[560px] rounded-[18px]" />
          <div className="grid gap-3.5">
            <SkeletonLine className="h-[240px] rounded-[18px]" />
            <SkeletonLine className="h-[150px] rounded-[15px]" />
          </div>
        </div>
      </div>
    </>
  );
}

export function MembersSkeleton() {
  return (
    <>
      <div className="skeleton-delay flex flex-col gap-6" aria-hidden="true">
        <header>
          <SkeletonLine className="h-3 w-44" />
          <SkeletonLine className="mt-2 h-9 w-40" />
          <SkeletonLine className="mt-2 h-3 w-72" />
        </header>
        <SkeletonLine className="h-[190px] w-full rounded-[18px]" />
        <SkeletonLine className="h-14 w-full rounded-xl" />
        <SkeletonLine className="h-[150px] w-full rounded-[18px]" />
        <SkeletonLine className="h-[68px] w-full rounded-[18px]" />
      </div>
    </>
  );
}

export function HouseSettingsSkeleton() {
  return (
    <>
      <div className="skeleton-delay flex flex-col gap-6" aria-hidden="true">
        <header>
          <SkeletonLine className="h-3 w-52" />
          <SkeletonLine className="mt-2 h-9 w-52" />
          <SkeletonLine className="mt-2 h-3 w-72" />
        </header>
        <SkeletonLine className="h-[260px] w-full rounded-[18px]" />
        <SkeletonLine className="h-[190px] w-full rounded-[18px]" />
        <SkeletonLine className="h-[190px] w-full rounded-[18px]" />
        <SkeletonLine className="h-[130px] w-full rounded-[18px]" />
      </div>
    </>
  );
}

/** Basket-shaped fallback for the streamed shopping board (same two-column
 * grid as the loaded board). */
export function ShoppingBasketSkeleton() {
  return (
    <div className="skeleton-delay grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(230px,.8fr)]" aria-hidden="true">
      <SkeletonLine className="h-[320px] rounded-[18px]" />
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
        <SkeletonLine className="h-[220px] rounded-[18px]" />
        <SkeletonLine className="h-[110px] rounded-[14px]" />
      </div>
    </div>
  );
}
