import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
/** Shared light-theme input/select styles for Voice AI forms (matches other admin pages). */
export const lightInputClassName =
  'border-neutral-200 bg-white text-neutral-900 placeholder:text-neutral-400 focus-visible:ring-indigo-500/30';

export const lightSelectClassName =
  'w-full h-10 rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500';

export const lightTextareaClassName =
  'w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500';
