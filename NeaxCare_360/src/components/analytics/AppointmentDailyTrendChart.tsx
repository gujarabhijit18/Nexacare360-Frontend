import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import { APPOINTMENT_TREND_COLOR } from '@/components/charts/chartConfig';
import type { DashboardChartItem } from '@/types/analytics';
import { formatChartDateLabel } from '@/utils/analyticsFormat';

interface AppointmentDailyTrendChartProps {
  data: DashboardChartItem[];
}

export function AppointmentDailyTrendChart({ data }: AppointmentDailyTrendChartProps) {
  const { t } = useTranslation();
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
      title={t('analyticsReportsPage.appointments.dailyTrendTitle')}
      subtitle={t('analyticsReportsPage.appointments.dailyTrendSubtitle')}
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage={t('analyticsReportsPage.appointments.dailyTrendEmpty')}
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
            name: t('analyticsReportsPage.appointments.appointmentsSeries'),
            color: APPOINTMENT_TREND_COLOR,
            gradientTopOpacity: 0.25,
          },
        ]}
      />
    </ChartCardShell>
  );
}
