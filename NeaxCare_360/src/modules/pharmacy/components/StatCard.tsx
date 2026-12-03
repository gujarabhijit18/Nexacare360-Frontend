import type { LucideIcon } from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface StatCardProps {
  title: string;
  value: string;
  hint: string;
  icon: LucideIcon;
}

export function StatCard({ title, value, hint, icon: Icon }: StatCardProps) {
  return (
    <div className="p-5 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 h-full flex flex-col justify-between shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-wider font-bold text-neutral-500 dark:text-slate-400 break-words leading-snug">{title}</p>
          <h3 className="mt-2 text-2xl font-bold text-neutral-900 dark:text-white break-words">{value}</h3>
          <p className="text-[11px] mt-1 text-neutral-500 dark:text-slate-400 break-words leading-snug">{hint}</p>
        </div>
        <div className="h-10 w-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 ml-2">
          <Icon size={18} />
        </div>
      </div>
    </div>
  );
}
