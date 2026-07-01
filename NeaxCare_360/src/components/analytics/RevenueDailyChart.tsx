import { useMemo } from 'react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';
import { formatChartDateLabel } from '@/utils/analyticsFormat';

interface RevenueDailyChartProps {
  data: DashboardChartItem[];
}

export function RevenueDailyChart({ data }: RevenueDailyChartProps) {
  const mappedData = useMemo(
    () =>
      data.map((item) => ({
        ...item,
        displayLabel: formatChartDateLabel(item.label),
      })),
    [data]
  );

  const hasActivity = mappedData.some((item) => item.value > 0);

  return (
    <ChartCardShell
      title="Daily Revenue Trend"
      subtitle="Day-wise billing performance across the selected period"
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage="No revenue recorded for this period."
    >
      {hasActivity ? (
        <AreaAnalyticsChart
          data={mappedData}
          xKey="displayLabel"
          variant="light"
          showLegend={false}
          gradientIdPrefix="revenue-daily"
          areas={[{ dataKey: 'value', name: 'Revenue', color: '#10b981' }]}
        />
      ) : (
        <AreaAnalyticsChart
          data={mappedData}
          xKey="displayLabel"
          variant="light"
          showLegend={false}
          gradientIdPrefix="revenue-daily-flat"
          areas={[{ dataKey: 'value', name: 'Revenue', color: '#64748b' }]}
        />
      )}
    </ChartCardShell>
  );
}
