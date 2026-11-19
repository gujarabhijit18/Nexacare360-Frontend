import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';
import { formatLabelText, formatNumberIN } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface DoctorAvailabilityChartProps {
  data: DashboardChartItem[];
}

const AVAILABILITY_COLORS: Record<string, string> = {
  available: '#10b981',
  on_leave: '#eab308',
  busy: '#f43f5e',
  offline: '#94a3b8',
};

const LEGEND_DOT_CLASSES: Record<string, string> = {
  available: 'bg-emerald-500',
  on_leave: 'bg-yellow-500',
  busy: 'bg-rose-500',
  offline: 'bg-neutral-400',
};

function getAvailabilityColor(label: string, index: number): string {
  const key = label.toLowerCase().replace(/[\s-]+/g, '_');
  return AVAILABILITY_COLORS[key] ?? AVAILABILITY_COLORS[label.toLowerCase()] ?? `hsl(${(index * 55) % 360} 65% 55%)`;
}

export function DoctorAvailabilityChart({ data }: DoctorAvailabilityChartProps) {
  const { t } = useTranslation();
  const pieData = useMemo(
    () =>
      data.map((item, index) => {
        const rawKey = item.label.toLowerCase().replace(/[\s-]+/g, '_');
        return {
          name: formatLabelText(item.label),
          value: item.value,
          color: getAvailabilityColor(item.label, index),
          rawLabel: rawKey,
        };
      }),
    [data]
  );

  const total = useMemo(() => pieData.reduce((sum, item) => sum + item.value, 0), [pieData]);

  return (
    <ChartCardShell
      title={t('analyticsReportsPage.doctors.availabilityTitle')}
      subtitle={t('analyticsReportsPage.doctors.availabilitySubtitle')}
      variant="light"
      height="large"
      isEmpty={pieData.length === 0}
      emptyMessage={t('analyticsReportsPage.doctors.availabilityEmpty')}
    >
      <div className="flex h-full flex-col justify-between overflow-y-auto pr-1">
        <div className="h-64 min-h-[240px] w-full shrink-0 flex-1">
          <PieAnalyticsChart data={pieData} variant="light" donut showLegend={false} />
        </div>
        <div className="mt-3 space-y-2">
          {pieData.map((item) => {
            const share = total > 0 ? Math.round((item.value / total) * 100) : 0;
            const dotClass = LEGEND_DOT_CLASSES[item.rawLabel] ?? 'bg-indigo-500';

            return (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50/80 px-3.5 py-2 transition-all hover:bg-neutral-100/60"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn('h-3 w-3 rounded-full shrink-0 shadow-xs', dotClass)}
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{item.name}</span>
                </div>
                <div className="flex items-center gap-2 text-right">
                  <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                    {formatNumberIN(item.value)}
                  </span>
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">({share}%)</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </ChartCardShell>
  );
}
