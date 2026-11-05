import { CalendarRange } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { AnalyticsDateRange } from '@/types/analytics';

interface AnalyticsDateFilterProps {
  label?: string;
  value: AnalyticsDateRange;
  onChange: (range: AnalyticsDateRange) => void;
  onApply: () => void;
  isApplying?: boolean;
  className?: string;
}

export function AnalyticsDateFilter({
  label,
  value,
  onChange,
  onApply,
  isApplying = false,
  className,
}: AnalyticsDateFilterProps) {
  const { t } = useTranslation();
  const resolvedLabel = label ?? t('analyticsReportsPage.common.dateRange');
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-sm sm:flex-row sm:items-center',
        className
      )}
    >
      <div className="flex w-[200px] items-center gap-2 text-neutral-700 dark:text-neutral-300 shrink-0">
        <CalendarRange className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
        <span className="text-xs font-semibold uppercase tracking-wide">{resolvedLabel}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500">{t('analyticsReportsPage.common.startDate')}</span>
            <Input
              type="date"
              value={value.start_date ?? ''}
              onChange={(event) =>
                onChange({ ...value, start_date: event.target.value || undefined })
              }
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500">{t('analyticsReportsPage.common.endDate')}</span>
            <Input
              type="date"
              value={value.end_date ?? ''}
              onChange={(event) =>
                onChange({ ...value, end_date: event.target.value || undefined })
              }
            />
          </label>
        </div>
        <Button type="button" size="sm" className="h-10 w-full sm:w-auto shrink-0" onClick={onApply} disabled={isApplying}>
          {t('analyticsReportsPage.common.applyRange')}
        </Button>
      </div>
    </div>
  );
}
