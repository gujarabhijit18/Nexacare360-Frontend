import { BarChart3 } from 'lucide-react';
import type { ChartThemeVariant } from './chartTheme';
import { cn } from '@/lib/utils';

interface ChartEmptyStateProps {
  message?: string;
  variant?: ChartThemeVariant;
}

export function ChartEmptyState({
  message = 'No data available',
  variant = 'light',
}: ChartEmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center h-full min-h-[160px] rounded-xl border border-dashed',
        variant === 'light'
          ? 'border-slate-200 bg-slate-50/50 text-slate-400'
          : 'border-white/10 bg-white/[0.02] text-slate-500'
      )}
    >
      <BarChart3 size={28} className="mb-2 opacity-50" />
      <p className="text-xs font-medium">{message}</p>
    </div>
  );
}
