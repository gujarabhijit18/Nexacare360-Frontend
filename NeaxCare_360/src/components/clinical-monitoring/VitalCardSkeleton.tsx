export function VitalCardSkeleton() {
  return (
    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 animate-pulse h-24">
      <div className="h-3 w-20 bg-slate-200 rounded mb-3" />
      <div className="h-8 w-24 bg-slate-200 rounded" />
    </div>
  );
}
