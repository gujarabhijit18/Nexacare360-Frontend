import { useMemo } from 'react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import { APPOINTMENT_TREND_COLOR } from '@/components/charts/chartConfig';
import type { DashboardChartItem } from '@/types/analytics';
import { formatChartDateLabel } from '@/utils/analyticsFormat';

interface AppointmentDailyTrendChartProps {
  data: DashboardChartItem[];
}

export function AppointmentDailyTrendChart({ data }: AppointmentDailyTrendChartProps) {
  const mappedData = useMemo(
    () =>
      data.map((item) => ({
        ...item,
        displayLabel: formatChartDateLabel(item.label),
      })),
    [data]
  );

  return (
    <ChartCardShell
      title="Daily Appointment Trend"
      subtitle="Booking volume across the selected period"
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage="No appointment activity recorded for this period."
    >
      <AreaAnalyticsChart
        data={mappedData}
        xKey="displayLabel"
        variant="light"
        showLegend={false}
        gradientIdPrefix="appointments-daily"
        areas={[
          {
            dataKey: 'value',
            name: 'Appointments',
            color: APPOINTMENT_TREND_COLOR,
            gradientTopOpacity: 0.25,
          },
        ]}
      />
    </ChartCardShell>
  );
}
