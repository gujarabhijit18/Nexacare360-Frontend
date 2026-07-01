import { useMemo } from 'react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';
import { formatChartDateLabel } from '@/utils/analyticsFormat';

interface PatientRegistrationTrendChartProps {
  data: DashboardChartItem[];
}

export function PatientRegistrationTrendChart({ data }: PatientRegistrationTrendChartProps) {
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
      title="Registration Trend"
      subtitle="New patient registrations over time"
      variant="light"
      height="large"
      isEmpty={mappedData.length === 0}
      emptyMessage="No registration trend data yet. Data will appear as new patients are onboarded."
    >
      <AreaAnalyticsChart
        data={mappedData}
        xKey="displayLabel"
        variant="light"
        showLegend={false}
        gradientIdPrefix="patient-registration"
        areas={[{ dataKey: 'value', name: 'Registrations', color: '#22d3ee' }]}
      />
    </ChartCardShell>
  );
}
