import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-2xl border border-rose-100 bg-rose-50/50">
      <div className="h-16 w-16 rounded-2xl bg-white border border-rose-100 flex items-center justify-center mb-4">
        <AlertCircle size={28} className="text-rose-500" />
      </div>
      <h3 className="text-lg font-bold text-neutral-900">Something went wrong</h3>
      <p className="text-sm text-neutral-500 mt-1">Unable to load data. Please try again.</p>
      {onRetry && (
        <Button variant="outline" className="mt-4 border-neutral-200" onClick={onRetry}>
          <RefreshCw size={14} /> Retry
        </Button>
      )}
    </div>
  );
}
