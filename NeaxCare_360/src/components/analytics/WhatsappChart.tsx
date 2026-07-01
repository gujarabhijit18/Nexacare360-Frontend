import { useMemo } from 'react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import type { DashboardChart } from '@/types/analytics';
import { formatLabelText } from '@/utils/analyticsFormat';

interface WhatsappChartProps {
  chart: DashboardChart;
}

export function WhatsappChart({ chart }: WhatsappChartProps) {
  const mappedData = useMemo(
    () =>
      chart.data.map((item) => ({
        label: formatLabelText(item.label),
        value: item.value,
      })),
    [chart.data]
  );

  return (
    <ChartCardShell
      title={chart.name}
      subtitle="WhatsApp messaging analytics visualization"
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage="No chart data available for this period."
    >
      <BarAnalyticsChart
        data={mappedData}
        xKey="label"
        bars={[{ dataKey: 'value', name: chart.name, color: '#22c55e' }]}
        variant="light"
        showLegend={false}
      />
    </ChartCardShell>
  );
}
