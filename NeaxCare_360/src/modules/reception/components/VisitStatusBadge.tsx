import type { VisitStatus } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const STATUS_CLASSES: Record<VisitStatus, string> = {
  Scheduled: 'bg-neutral-500/10 border-neutral-500/20 text-neutral-300',
  Arrived: 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400',
  Confirmed: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  'Checked In': 'bg-blue-500/10 border-blue-500/20 text-blue-400',
  'In Consultation': 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
  Completed: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  'Checked Out': 'bg-teal-500/10 border-teal-500/20 text-teal-400',
  Cancelled: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
};

interface VisitStatusBadgeProps {
  status: VisitStatus;
}

export function VisitStatusBadge({ status }: VisitStatusBadgeProps) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_CLASSES[status]}`}>
      {status}
    </span>
  );
}
