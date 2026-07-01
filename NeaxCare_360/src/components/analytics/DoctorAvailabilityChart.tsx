import { useMemo } from 'react';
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
  on_leave: '#f59e0b',
  busy: '#f43f5e',
  offline: '#94a3b8',
};

const LEGEND_DOT_CLASSES: Record<string, string> = {
  available: 'bg-emerald-500',
  on_leave: 'bg-amber-500',
  busy: 'bg-rose-500',
  offline: 'bg-slate-400',
};

function getAvailabilityColor(label: string, index: number): string {
  const key = label.toLowerCase();
  return AVAILABILITY_COLORS[key] ?? `hsl(${(index * 55) % 360} 65% 55%)`;
}

export function DoctorAvailabilityChart({ data }: DoctorAvailabilityChartProps) {
  const pieData = useMemo(
    () =>
      data.map((item, index) => ({
        name: formatLabelText(item.label),
        value: item.value,
        color: getAvailabilityColor(item.label, index),
        rawLabel: item.label.toLowerCase(),
      })),
    [data]
  );

  const total = useMemo(() => pieData.reduce((sum, item) => sum + item.value, 0), [pieData]);

  return (
    <ChartCardShell
      title="Availability Breakdown"
      subtitle="Current doctor roster availability status"
      variant="light"
      isEmpty={pieData.length === 0}
      emptyMessage="No availability data available."
    >
      <PieAnalyticsChart data={pieData} variant="light" donut showLegend={false} />
      <div className="mt-4 space-y-2">
        {pieData.map((item) => {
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
                    LEGEND_DOT_CLASSES[item.rawLabel] ?? 'bg-indigo-500'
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
