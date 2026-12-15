export function SkeletonCard() {
  return (
    <div className="relative overflow-hidden p-5 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
      <div className="flex items-start justify-between">
        <div className="space-y-3 flex-1">
          <div className="h-3 w-24 bg-gradient-to-r from-slate-100 to-slate-200/60 rounded-md animate-pulse" />
          <div className="h-7 w-20 bg-gradient-to-r from-slate-100 to-slate-200/60 rounded-md animate-pulse" />
          <div className="h-2 w-32 bg-gradient-to-r from-slate-100 to-slate-200/60 rounded-md animate-pulse" />
        </div>
        <div className="h-10 w-10 rounded-xl bg-gradient-to-r from-slate-100 to-slate-200/60 animate-pulse" />
      </div>
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="relative overflow-hidden p-5 rounded-2xl border border-slate-200/80 bg-white shadow-xs space-y-3"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-r from-slate-100 to-slate-200/60 animate-pulse shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-44 bg-gradient-to-r from-slate-100 to-slate-200/60 rounded-md animate-pulse" />
              <div className="h-3 w-28 bg-gradient-to-r from-slate-100 to-slate-200/60 rounded-md animate-pulse" />
            </div>
          </div>
          <div className="h-3 w-full bg-gradient-to-r from-slate-100 to-slate-200/60 rounded-md animate-pulse" />
          <div className="h-3 w-2/3 bg-gradient-to-r from-slate-100 to-slate-200/60 rounded-md animate-pulse" />
        </div>
      ))}
    </div>
  );
}
