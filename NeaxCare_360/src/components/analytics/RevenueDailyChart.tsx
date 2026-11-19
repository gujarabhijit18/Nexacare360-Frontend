import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';
import { formatChartDateLabel } from '@/utils/analyticsFormat';

interface RevenueDailyChartProps {
  data: DashboardChartItem[];
}

export function RevenueDailyChart({ data }: RevenueDailyChartProps) {
  const { t } = useTranslation();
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
      title={t('analyticsReportsPage.revenue.dailyTrendTitle')}
      subtitle={t('analyticsReportsPage.revenue.dailyTrendSubtitle')}
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage={t('analyticsReportsPage.revenue.dailyTrendEmpty')}
    >
      {hasActivity ? (
        <AreaAnalyticsChart
          data={mappedData}
          xKey="displayLabel"
          variant="light"
          showLegend={false}
          gradientIdPrefix="revenue-daily"
          areas={[{ dataKey: 'value', name: t('analyticsReportsPage.revenue.revenueSeries'), color: '#10b981' }]}
        />
      ) : (
        <AreaAnalyticsChart
          data={mappedData}
          xKey="displayLabel"
          variant="light"
          showLegend={false}
          gradientIdPrefix="revenue-daily-flat"
          areas={[{ dataKey: 'value', name: t('analyticsReportsPage.revenue.revenueSeries'), color: '#64748b' }]}
        />
      )}
    </ChartCardShell>
  );
}
