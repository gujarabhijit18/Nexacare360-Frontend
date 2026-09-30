import type { AppointmentStatus, LabReportStatus } from '../types';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const statusStyles: Record<string, string> = {
  Upcoming: 'bg-blue-50 text-blue-700 border border-blue-100',
  Today: 'bg-indigo-50 text-indigo-700 border border-indigo-100',
  Completed: 'bg-emerald-50 text-emerald-700 border border-emerald-100',
  Cancelled: 'bg-rose-50 text-rose-700 border border-rose-100',
  Pending: 'bg-amber-50 text-amber-700 border border-amber-100',
};

export function StatusBadge({ status }: { status: AppointmentStatus | LabReportStatus | string }) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase tracking-wide ${statusStyles[status] ?? 'bg-neutral-100 text-neutral-600 border border-neutral-200'}`}>
      {status}
    </span>
  );
}
