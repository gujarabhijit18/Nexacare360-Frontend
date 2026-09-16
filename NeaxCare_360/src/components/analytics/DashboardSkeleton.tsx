export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="h-36 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100"
          />
        ))}
      </div>

      <div className="h-80 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100" />

      <div className="h-52 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100" />
    </div>
  );
}
