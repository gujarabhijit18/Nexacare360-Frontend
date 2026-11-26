import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import type { DashboardChart } from '@/types/analytics';
import { formatLabelText } from '@/utils/analyticsFormat';

interface AiChatbotChartProps {
  chart: DashboardChart;
}

export function AiChatbotChart({ chart }: AiChatbotChartProps) {
  const { t } = useTranslation();
  const mappedData = useMemo(
    () =>
      (chart.data ?? []).map((item) => ({
        intent: formatLabelText(item.label),
        count: item.value,
      })),
    [chart.data]
  );

  return (
    <ChartCardShell
      title={chart.name}
      subtitle={t('analyticsReportsPage.aiChatbot.intentSubtitle')}
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage={t('analyticsReportsPage.aiChatbot.intentEmpty')}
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
