import { Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface EmptyStateProps {
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title = 'No results found',
  message = 'There is nothing to show here yet.',
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 sm:py-16 px-4 text-center rounded-2xl border border-dashed border-neutral-200 bg-white min-w-0 w-full">
      <div className="h-16 w-16 rounded-2xl bg-neutral-50 border border-neutral-100 flex items-center justify-center mb-4 shrink-0">
        <Inbox size={28} className="text-neutral-400" />
      </div>
      <h3 className="text-lg font-bold text-neutral-900 break-words">{title}</h3>
      <p className="text-sm text-neutral-500 mt-1 max-w-sm break-words [overflow-wrap:anywhere]">{message}</p>
      {actionLabel && onAction && (
        <Button className="mt-4 bg-indigo-600 hover:bg-indigo-700" onClick={onAction}>{actionLabel}</Button>
      )}
    </div>
  );
}
