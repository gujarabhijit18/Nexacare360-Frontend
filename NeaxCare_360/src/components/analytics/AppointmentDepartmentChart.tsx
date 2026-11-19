import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';

interface AppointmentDepartmentChartProps {
  data: DashboardChartItem[];
}

export function AppointmentDepartmentChart({ data }: AppointmentDepartmentChartProps) {
  const { t } = useTranslation();
  const pieData = useMemo(
    () =>
      data.map((item, index) => ({
        name: item.label,
        value: item.value,
        color: `hsl(${(index * 60) % 360} 70% 55%)`,
      })),
    [data]
  );

  const total = useMemo(() => pieData.reduce((sum, item) => sum + item.value, 0), [pieData]);

  return (
    <ChartCardShell
      title={t('analyticsReportsPage.appointments.departmentTitle')}
      subtitle={t('analyticsReportsPage.appointments.departmentSubtitle')}
      variant="light"
      isEmpty={pieData.length === 0}
      emptyMessage={t('analyticsReportsPage.appointments.departmentEmpty')}
    >
      <PieAnalyticsChart data={pieData} variant="light" donut showLegend />
      <div className="mt-4 space-y-2">
        {pieData.map((item) => {
          const share = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.name}
              className="flex items-center justify-between rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{item.name}</span>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100">{formatNumberIN(item.value)}</p>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400">{share}%</p>
              </div>
            </div>
          );
        })}
      </div>
    </ChartCardShell>
  );
}
