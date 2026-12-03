import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface SalesChartProps {
  data: Array<{ label: string; sales: number }>;
}

export function SalesChart({ data }: SalesChartProps) {
  return (
    <div className="h-72 w-full rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 p-4 shadow-xs">
      <p className="text-sm font-bold text-neutral-900 dark:text-white mb-3">Sales Analytics</p>
      <ResponsiveContainer width="100%" height="92%" minWidth={0}>
        <BarChart data={data} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="label" tick={{ fill: '#64748b', fontSize: 11 }} />
          <YAxis width={56} tick={{ fill: '#64748b', fontSize: 11 }} />
          <Tooltip cursor={{ fill: 'rgba(99,102,241,0.08)' }} />
          <Bar dataKey="sales" fill="#6366f1" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
