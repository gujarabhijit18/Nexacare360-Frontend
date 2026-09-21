import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { ChartThemeVariant } from './chartTheme';
import { getChartHeightClass } from './chartConfig';
import { ChartEmptyState } from './ChartEmptyState';
import { ChartLoadingState } from './ChartLoadingState';

export interface ChartCardShellProps {
  title: string;
  subtitle?: string;
  variant?: ChartThemeVariant;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  height?: 'default' | 'large';
  badge?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function ChartCardShell({
  title,
  subtitle,
  variant = 'light',
  isLoading = false,
  isEmpty = false,
  emptyMessage,
  height = 'default',
  badge,
  className,
  children,
}: ChartCardShellProps) {
  const isDark = variant === 'dark';

  return (
    <div
      className={cn(
        'rounded-2xl p-5 border overflow-hidden h-full flex flex-col min-w-0',
        isDark
          ? 'bg-[#0b0f19]/70 border-white/5 shadow-sm'
          : 'bg-white border-neutral-200 shadow-sm',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2 mb-1 shrink-0">
        <div>
          <h4
            className={cn(
              'font-bold text-sm tracking-wide',
              isDark ? 'text-white uppercase' : 'text-neutral-900'
            )}
          >
            {title}
          </h4>
          {subtitle && (
            <p className={cn('text-xs mt-0.5', isDark ? 'text-neutral-400' : 'text-neutral-500')}>
              {subtitle}
            </p>
          )}
        </div>
        {badge}
      </div>

      <div className={cn('mt-3 flex-1 overflow-hidden min-w-0 min-h-0', getChartHeightClass(height))}>
        {isLoading ? (
          <ChartLoadingState variant={variant} />
        ) : isEmpty ? (
          <ChartEmptyState message={emptyMessage} variant={variant} />
        ) : (
          children
        )}
      </div>
    </div>
  );
}
