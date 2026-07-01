import { useMemo } from 'react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';

interface AppointmentDepartmentChartProps {
  data: DashboardChartItem[];
}

export function AppointmentDepartmentChart({ data }: AppointmentDepartmentChartProps) {
  const mappedData = useMemo(
    () =>
      data.map((item) => ({
        department: item.label,
        appointments: item.value,
      })),
    [data]
  );

  return (
    <ChartCardShell
      title="Department Breakdown"
      subtitle="Appointments distributed across hospital departments"
      variant="light"
      isEmpty={mappedData.length === 0}
      emptyMessage="No department-level appointment data for this period."
    >
      <BarAnalyticsChart
        data={mappedData}
        xKey="department"
        bars={[{ dataKey: 'appointments', name: 'Appointments', color: '#a78bfa' }]}
        variant="light"
        showLegend={false}
      />
    </ChartCardShell>
  );
}
