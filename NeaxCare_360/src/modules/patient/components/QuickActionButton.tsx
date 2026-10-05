import { useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface QuickActionButtonProps {
  label: string;
  icon: LucideIcon;
  to: string;
  color?: string;
}

export function QuickActionButton({ label, icon: Icon, to, color = 'indigo' }: QuickActionButtonProps) {
  const navigate = useNavigate();
  const colorMap: Record<string, string> = {
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100 hover:bg-indigo-100',
    cyan: 'bg-cyan-50 text-cyan-700 border-cyan-100 hover:bg-cyan-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100 hover:bg-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-100',
    violet: 'bg-violet-50 text-violet-700 border-violet-100 hover:bg-violet-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100 hover:bg-rose-100',
  };

  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className={`flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all hover:shadow-sm ${colorMap[color]}`}
    >
      <Icon size={22} />
      <span className="text-xs font-semibold text-center">{label}</span>
    </button>
  );
}
