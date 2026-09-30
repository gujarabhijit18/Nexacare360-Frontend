import type { VitalStatus } from '@/data/cms';
import { statusStyles } from '@/data/cms';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function CmsStatusBadge({ status }: { status: VitalStatus }) {
  const style = statusStyles[status];
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border ${style.bg} ${style.text} ${style.border}`}>
      {style.label}
    </span>
  );
}
