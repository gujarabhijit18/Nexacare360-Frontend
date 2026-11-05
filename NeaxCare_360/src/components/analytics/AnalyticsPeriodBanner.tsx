import { CalendarRange } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatPeriodDateTime } from '@/utils/analyticsFormat';

interface AnalyticsPeriodBannerProps {
  periodStart: string;
  periodEnd: string;
  accentClassName?: string;
}

export function AnalyticsPeriodBanner({
  periodStart,
  periodEnd,
  accentClassName = 'border-neutral-200 dark:border-neutral-800',
}: AnalyticsPeriodBannerProps) {
  const { t } = useTranslation();
  return (
    <div
      className={`flex flex-col gap-2 rounded-2xl border bg-white dark:bg-neutral-900 px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between ${accentClassName}`}
    >
      <div className="flex items-center gap-2">
        <CalendarRange className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
        <span className="text-xs font-semibold uppercase tracking-wide text-neutral-700 dark:text-neutral-300">
          {t('analyticsReportsPage.common.reportingPeriod')}
        </span>
      </div>
      <p className="text-xs text-neutral-500 dark:text-neutral-400">
        <span className="font-medium text-neutral-800 dark:text-neutral-200">{formatPeriodDateTime(periodStart)}</span>
        <span className="mx-2 text-neutral-400 dark:text-neutral-500">→</span>
        <span className="font-medium text-neutral-800 dark:text-neutral-200">{formatPeriodDateTime(periodEnd)}</span>
      </p>
    </div>
  );
}
