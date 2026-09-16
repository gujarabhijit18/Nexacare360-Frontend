export function VitalCardSkeleton() {
  return (
    <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50 animate-pulse h-24">
      <div className="h-3 w-20 bg-neutral-200 rounded mb-3" />
      <div className="h-8 w-24 bg-neutral-200 rounded" />
    </div>
  );
}
