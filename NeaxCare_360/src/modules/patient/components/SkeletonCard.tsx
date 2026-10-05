import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export function SkeletonCard() {
  return (
    <div className="p-5 rounded-2xl border border-neutral-200 bg-white shadow-sm animate-pulse">
      <div className="flex items-start justify-between">
        <div className="space-y-3 flex-1">
          <div className="h-3 w-24 bg-neutral-100 rounded" />
          <div className="h-7 w-16 bg-neutral-100 rounded" />
          <div className="h-2 w-32 bg-neutral-100 rounded" />
        </div>
        <div className="h-10 w-10 rounded-xl bg-neutral-100" />
      </div>
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-5 rounded-2xl border border-neutral-200 bg-white shadow-sm animate-pulse">
          <div className="h-4 w-48 bg-neutral-100 rounded mb-3" />
          <div className="h-3 w-full bg-neutral-100 rounded mb-2" />
          <div className="h-3 w-2/3 bg-neutral-100 rounded" />
        </div>
      ))}
    </div>
  );
}
