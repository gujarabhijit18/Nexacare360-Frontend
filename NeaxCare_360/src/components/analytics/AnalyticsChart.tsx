import { useMemo } from 'react';
import { AppointmentDailyTrendChart } from './AppointmentDailyTrendChart';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import { sanitizeChartGradientId } from '@/components/charts/chartConfig';
import type { DashboardChart } from '@/types/analytics';
import { formatChartDateLabel } from '@/utils/analyticsFormat';

interface AnalyticsChartProps {
  chart: DashboardChart;
}

const APPOINTMENT_CHART_PATTERN = /appointment/i;

export function AnalyticsChart({ chart }: AnalyticsChartProps) {
  const isAppointmentChart = APPOINTMENT_CHART_PATTERN.test(chart.name);

  const mappedData = useMemo(
    () =>
      chart.data.map((item) => ({
        ...item,
        displayLabel: formatChartDateLabel(item.label),
      })),
    [chart.data]
  );

  const gradientIdPrefix = useMemo(
    () => `analytics-${sanitizeChartGradientId(chart.name)}`,
    [chart.name]
  );

  if (isAppointmentChart) {
    return <AppointmentDailyTrendChart data={chart.data} />;
  }

  return (
    <ChartCardShell
      title={chart.name}
      subtitle="Trend insights from hospital operations data"
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage="No analytics available. Data will appear as hospital activity increases."
    >
      <AreaAnalyticsChart
        data={mappedData}
        xKey="displayLabel"
        variant="light"
        showLegend={false}
        gradientIdPrefix={gradientIdPrefix}
        areas={[{ dataKey: 'value', name: chart.name, color: '#6366f1', gradientTopOpacity: 0.3 }]}
      />
    </ChartCardShell>
  );
}
