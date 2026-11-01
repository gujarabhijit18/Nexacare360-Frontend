import type { TokenStatus } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';

const STATUS_CLASSES: Record<string, string> = {
  Pending: 'bg-amber-500/10 border-amber-500/20 text-amber-500',
  Waiting: 'bg-amber-500/10 border-amber-500/20 text-amber-500',
  Scheduled: 'bg-amber-500/10 border-amber-500/20 text-amber-500',
  Called: 'bg-sky-500/10 border-sky-500/20 text-sky-400',
  'Checked In': 'bg-blue-500/10 border-blue-500/20 text-blue-400',
  'In Consultation': 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  Confirmed: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  'Checked Out': 'bg-teal-500/10 border-teal-500/20 text-teal-400',
  Completed: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  Cancelled: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
  'No Show': 'bg-purple-500/10 border-purple-500/20 text-purple-400',
  Generated: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  Active: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  Serving: 'bg-sky-500/10 border-sky-500/20 text-sky-400',
  Skipped: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
};

interface TokenStatusBadgeProps {
  status: TokenStatus | string;
}

export function TokenStatusBadge({ status }: TokenStatusBadgeProps) {
  const badgeClass = STATUS_CLASSES[status] || 'bg-neutral-500/10 border-neutral-500/20 text-neutral-400';
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}`}>
      {status}
    </span>
  );
}
