import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export function PatientAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh] min-w-0 bg-white text-neutral-900 overflow-x-clip">
      {children}
    </div>
  );
}
