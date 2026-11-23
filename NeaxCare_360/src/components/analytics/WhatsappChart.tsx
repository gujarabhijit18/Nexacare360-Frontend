import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import type { DashboardChart } from '@/types/analytics';
import { formatLabelText } from '@/utils/analyticsFormat';

interface WhatsappChartProps {
  chart: DashboardChart;
}

export function WhatsappChart({ chart }: WhatsappChartProps) {
  const { t } = useTranslation();
  const mappedData = useMemo(
    () =>
      (chart.data ?? []).map((item) => ({
        label: formatLabelText(item.label),
        value: item.value,
      })),
    [chart.data]
  );

  return (
    <ChartCardShell
      title={chart.name}
      subtitle={t('analyticsReportsPage.whatsapp.chartSubtitle')}
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage={t('analyticsReportsPage.whatsapp.chartEmpty')}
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
