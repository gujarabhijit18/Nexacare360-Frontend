import { CalendarRange } from 'lucide-react';
import { formatPeriodDateTime } from '@/utils/analyticsFormat';

interface AnalyticsPeriodBannerProps {
  periodStart: string;
  periodEnd: string;
  accentClassName?: string;
}

export function AnalyticsPeriodBanner({
  periodStart,
  periodEnd,
  accentClassName = 'border-slate-200',
}: AnalyticsPeriodBannerProps) {
  return (
    <div
      className={`flex flex-col gap-2 rounded-2xl border bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between ${accentClassName}`}
    >
      <div className="flex items-center gap-2">
        <CalendarRange className="h-4 w-4 text-indigo-600" />
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
          Reporting Period
        </span>
      </div>
      <p className="text-xs text-slate-500">
        <span className="font-medium text-slate-800">{formatPeriodDateTime(periodStart)}</span>
        <span className="mx-2 text-slate-400">→</span>
        <span className="font-medium text-slate-800">{formatPeriodDateTime(periodEnd)}</span>
      </p>
    </div>
  );
}
