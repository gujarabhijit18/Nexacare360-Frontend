import { useMemo } from 'react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { chartSeriesLight } from '@/components/charts/chartThemeLight';
import type { PaymentMethodBreakdownItem } from '@/types/analytics';
import { formatCurrencyINR } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface PaymentMethodChartProps {
  data: PaymentMethodBreakdownItem[];
}

const LEGEND_DOT_CLASSES = [
  'bg-blue-500',
  'bg-cyan-400',
  'bg-violet-400',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-indigo-500',
];

function normalizeBreakdown(data: PaymentMethodBreakdownItem[]) {
  return data
    .map((item, index) => {
      const baseName = item.label ?? item.method ?? item.name ?? `Method ${index + 1}`;
      const rawValue = item.value ?? item.amount ?? 0;
      const count = item.count ?? (item.metadata as any)?.count ?? rawValue;
      const name = `${baseName} - ${count}`;
      const value = Number(Number(rawValue).toFixed(2));
      return {
        name,
        value,
        color: chartSeriesLight[index % chartSeriesLight.length],
      };
    })
    .filter((item) => item.value > 0);
}

export function PaymentMethodChart({ data }: PaymentMethodChartProps) {
  const pieData = useMemo(() => normalizeBreakdown(data), [data]);
  const total = useMemo(
    () => pieData.reduce((sum, item) => sum + item.value, 0),
    [pieData]
  );

  return (
    <ChartCardShell
      title="Payment Method Breakdown"
      subtitle="Distribution of collected payments by channel"
      variant="light"
      isEmpty={pieData.length === 0}
      emptyMessage="No payment method data available for this period."
    >
      <PieAnalyticsChart data={pieData} variant="light" donut showLegend />
      {pieData.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {pieData.map((item, index) => {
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
                      LEGEND_DOT_CLASSES[index % LEGEND_DOT_CLASSES.length]
                    )}
                  />
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{item.name}</span>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100">{formatCurrencyINR(item.value)}</p>
                  <p className="text-[10px] text-neutral-500 dark:text-neutral-400">{share}%</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ChartCardShell>
  );
}
