import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import type { DashboardChart } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface VoiceReminderChartProps {
  chart: DashboardChart;
}

const STATUS_COLORS: Record<string, string> = {
  calling: '#22d3ee',
  pending: '#f59e0b',
  failed: '#f43f5e',
  completed: '#10b981',
  cancelled: '#94a3b8',
};

const LEGEND_DOT_CLASSES: Record<string, string> = {
  calling: 'bg-cyan-400',
  pending: 'bg-amber-500',
  failed: 'bg-rose-500',
  completed: 'bg-emerald-500',
  cancelled: 'bg-neutral-400',
};

function getStatusColor(label: string, index: number): string {
  const key = label.toLowerCase();
  return STATUS_COLORS[key] ?? `hsl(${(index * 55) % 360} 65% 55%)`;
}

export function VoiceReminderChart({ chart }: VoiceReminderChartProps) {
  const { t } = useTranslation();
  const pieData = useMemo(
    () =>
      (chart.data ?? []).map((item, index) => ({
        name: item.label,
        value: item.value,
        color: getStatusColor(item.label, index),
        rawLabel: item.label.toLowerCase(),
      })),
    [chart.data]
  );

  const total = useMemo(() => pieData.reduce((sum, item) => sum + item.value, 0), [pieData]);

  return (
    <ChartCardShell
      title={chart.name}
      subtitle={t('analyticsReportsPage.voice.statusSubtitle')}
      variant="light"
      height="large"
      isEmpty={pieData.length === 0}
      emptyMessage={t('analyticsReportsPage.voice.statusEmpty')}
    >
      <PieAnalyticsChart data={pieData} variant="light" donut showLegend={false} />
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {pieData.map((item) => {
          const share = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.name}
              className="flex items-center justify-between rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'h-2.5 w-2.5 rounded-full',
                    LEGEND_DOT_CLASSES[item.rawLabel] ?? 'bg-indigo-500'
                  )}
                />
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{item.name}</span>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100">{formatNumberIN(item.value)}</p>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400">{share}%</p>
              </div>
            </div>
          );
        })}
      </div>
    </ChartCardShell>
  );
}
