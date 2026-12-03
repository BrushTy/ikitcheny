/** Friendly error card shared by all admin pages. */
export function ErrorState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
      <p className="font-semibold">Couldn&apos;t load the data</p>
      <p className="mt-1">{message}</p>
    </div>
  );
}
