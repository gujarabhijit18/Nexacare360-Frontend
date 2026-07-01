import { useMemo } from 'react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import type { DashboardChart } from '@/types/analytics';
import { formatLabelText } from '@/utils/analyticsFormat';

interface AiChatbotChartProps {
  chart: DashboardChart;
}

export function AiChatbotChart({ chart }: AiChatbotChartProps) {
  const mappedData = useMemo(
    () =>
      chart.data.map((item) => ({
        intent: formatLabelText(item.label),
        count: item.value,
      })),
    [chart.data]
  );

  return (
    <ChartCardShell
      title={chart.name}
      subtitle="AI conversation intent distribution"
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage="No intent data yet. Top intents will appear as patients interact with the AI assistant."
    >
      <BarAnalyticsChart
        data={mappedData}
        xKey="intent"
        bars={[{ dataKey: 'count', name: chart.name, color: '#a78bfa' }]}
        variant="light"
        showLegend={false}
      />
    </ChartCardShell>
  );
}
