import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface AppointmentStatusChartProps {
  data: DashboardChartItem[];
}

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  confirmed: '#22d3ee',
  completed: '#10b981',
  cancelled: '#f43f5e',
  'no show': '#94a3b8',
  'no_show': '#94a3b8',
};

const LEGEND_DOT_CLASSES = [
  'bg-amber-500',
  'bg-cyan-400',
  'bg-emerald-500',
  'bg-rose-500',
  'bg-neutral-400',
  'bg-indigo-500',
];

function getStatusColor(label: string, index: number): string {
  const key = label.toLowerCase().replace(/\s+/g, '_');
  return STATUS_COLORS[key] ?? STATUS_COLORS[label.toLowerCase()] ?? `hsl(${(index * 47) % 360} 70% 55%)`;
}

export function AppointmentStatusChart({ data }: AppointmentStatusChartProps) {
  const { t } = useTranslation();
  const pieData = useMemo(
    () =>
      data.map((item, index) => ({
        name: item.label,
        value: item.value,
        color: getStatusColor(item.label, index),
      })),
    [data]
  );

  const total = useMemo(() => pieData.reduce((sum, item) => sum + item.value, 0), [pieData]);

  return (
    <ChartCardShell
      title={t('analyticsReportsPage.appointments.statusTitle')}
      subtitle={t('analyticsReportsPage.appointments.statusSubtitle')}
      variant="light"
      isEmpty={pieData.length === 0}
      emptyMessage={t('analyticsReportsPage.appointments.statusEmpty')}
    >
      <PieAnalyticsChart data={pieData} variant="light" donut showLegend />
      <div className="mt-4 space-y-2">
        {pieData.map((item, index) => {
          const share = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.name}
              className="flex items-center justify-between rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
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
