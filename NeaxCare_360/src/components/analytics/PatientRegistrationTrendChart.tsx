import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';
import { formatChartDateLabel } from '@/utils/analyticsFormat';

interface PatientRegistrationTrendChartProps {
  data: DashboardChartItem[];
}

export function PatientRegistrationTrendChart({ data }: PatientRegistrationTrendChartProps) {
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
      title={t('analyticsReportsPage.patients.registrationTitle')}
      subtitle={t('analyticsReportsPage.patients.registrationSubtitle')}
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage={t('analyticsReportsPage.patients.registrationEmpty')}
    >
      <AreaAnalyticsChart
        data={mappedData}
        xKey="displayLabel"
        variant="light"
        showLegend={false}
        gradientIdPrefix="patient-registration"
        areas={[{ dataKey: 'value', name: t('analyticsReportsPage.patients.registrationsSeries'), color: '#22d3ee' }]}
      />
    </ChartCardShell>
  );
}
