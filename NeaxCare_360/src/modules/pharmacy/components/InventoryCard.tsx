import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
interface InventoryCardProps {
  label: string;
  count: number | string;
  color: 'emerald' | 'amber' | 'rose' | 'indigo' | 'blue' | 'purple' | 'teal';
}

export function InventoryCard({ label, count, color }: InventoryCardProps) {
  const map: Record<InventoryCardProps['color'], string> = {
    emerald: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600',
    amber: 'bg-amber-500/10 border-amber-500/20 text-amber-600',
    rose: 'bg-rose-500/10 border-rose-500/20 text-rose-600',
    indigo: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-600',
    blue: 'bg-blue-500/10 border-blue-500/20 text-blue-600',
    purple: 'bg-purple-500/10 border-purple-500/20 text-purple-600',
    teal: 'bg-teal-500/10 border-teal-500/20 text-teal-600',
  };

  return (
    <div className={`p-4 rounded-xl border ${map[color]} shadow-2xs`}>
      <p className="text-[10px] uppercase tracking-wider font-bold">{label}</p>
      <p className="mt-2 text-2xl font-extrabold">{count}</p>
    </div>
  );
}
