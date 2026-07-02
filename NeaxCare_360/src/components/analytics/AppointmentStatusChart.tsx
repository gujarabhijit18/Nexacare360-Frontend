import { useMemo } from 'react';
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
  'bg-slate-400',
  'bg-indigo-500',
];

function getStatusColor(label: string, index: number): string {
  const key = label.toLowerCase().replace(/\s+/g, '_');
  return STATUS_COLORS[key] ?? STATUS_COLORS[label.toLowerCase()] ?? `hsl(${(index * 47) % 360} 70% 55%)`;
}

export function AppointmentStatusChart({ data }: AppointmentStatusChartProps) {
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
      title="Status Breakdown"
      subtitle="Appointment distribution by current status"
      variant="light"
      isEmpty={pieData.length === 0}
      emptyMessage="No appointment status data for this period."
    >
      <PieAnalyticsChart data={pieData} variant="light" donut showLegend={false} />
      <div className="mt-4 space-y-2">
        {pieData.map((item, index) => {
          const share = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.name}
              className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'h-2.5 w-2.5 rounded-full',
                    LEGEND_DOT_CLASSES[index % LEGEND_DOT_CLASSES.length]
                  )}
                />
                <span className="text-xs font-medium text-slate-700">{item.name}</span>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-slate-900">{formatNumberIN(item.value)}</p>
                <p className="text-[10px] text-slate-500">{share}%</p>
              </div>
            </div>
          );
        })}
      </div>
    </ChartCardShell>
  );
}
