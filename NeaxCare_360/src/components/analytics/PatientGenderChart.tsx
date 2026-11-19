import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import type { DashboardChartItem } from '@/types/analytics';
import { formatLabelText, formatNumberIN } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface PatientGenderChartProps {
  data: DashboardChartItem[];
}

const GENDER_COLORS: Record<string, string> = {
  female: '#ec4899',
  male: '#3b82f6',
  unknown: '#94a3b8',
  other: '#a78bfa',
};

const LEGEND_DOT_CLASSES: Record<string, string> = {
  female: 'bg-pink-500',
  male: 'bg-blue-500',
  unknown: 'bg-neutral-400',
  other: 'bg-violet-400',
};

function formatGenderLabel(label: string, t: (key: string, options?: Record<string, string>) => string): string {
  const normalized = label.toLowerCase();
  if (normalized === 'male' || normalized === 'female' || normalized === 'other' || normalized === 'unknown') {
    return t(`analyticsReportsPage.genders.${normalized}`);
  }
  return formatLabelText(label);
}

function getGenderColor(label: string, index: number): string {
  const key = label.toLowerCase();
  return GENDER_COLORS[key] ?? `hsl(${(index * 60) % 360} 65% 55%)`;
}

export function PatientGenderChart({ data }: PatientGenderChartProps) {
  const { t } = useTranslation();
  const pieData = useMemo(
    () =>
      data.map((item, index) => ({
        name: formatGenderLabel(item.label, t),
        value: item.value,
        color: getGenderColor(item.label, index),
        rawLabel: item.label.toLowerCase(),
      })),
    [data, t]
  );

  const total = useMemo(() => pieData.reduce((sum, item) => sum + item.value, 0), [pieData]);

  return (
    <ChartCardShell
      title={t('analyticsReportsPage.patients.genderTitle')}
      subtitle={t('analyticsReportsPage.patients.genderSubtitle')}
      variant="light"
      isEmpty={pieData.length === 0}
      emptyMessage={t('analyticsReportsPage.patients.genderEmpty')}
    >
      <PieAnalyticsChart data={pieData} variant="light" donut showLegend={false} />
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
                  className={cn(
                    'h-2.5 w-2.5 rounded-full',
                    LEGEND_DOT_CLASSES[item.rawLabel] ?? 'bg-indigo-500'
                  )}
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
