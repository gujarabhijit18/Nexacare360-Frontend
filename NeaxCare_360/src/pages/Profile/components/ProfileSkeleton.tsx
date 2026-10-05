import React from 'react';
import { motion } from 'framer-motion';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export const ProfileSkeleton: React.FC = () => {
  return (
    <div className="space-y-8 animate-pulse">
      {/* Header Skeleton */}
      <div className="p-8 rounded-2xl border bg-[#0b0f19]/70 border-white/5 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-32 bg-neutral-800/50" />
        <div className="relative flex flex-col sm:flex-row items-start sm:items-end gap-6 pt-16">
          <div className="h-24 w-24 rounded-2xl bg-neutral-700/50 ring-4 ring-[#0b0f19]" />
          <div className="flex-1 space-y-3">
            <div className="h-6 bg-neutral-700/50 rounded w-1/3" />
            <div className="flex gap-2">
              <div className="h-5 bg-neutral-700/50 rounded-full w-24" />
              <div className="h-5 bg-neutral-700/50 rounded-full w-24" />
            </div>
          </div>
        </div>
      </div>

      {/* Info Skeleton */}
      <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 space-y-5">
        <div className="h-4 bg-neutral-700/50 rounded w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-3 bg-neutral-700/50 rounded w-20" />
              <div className="h-4 bg-neutral-700/50 rounded w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
