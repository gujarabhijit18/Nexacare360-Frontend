import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import type { WhatsappMessageTypeItem } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface WhatsappMessageTypeChartProps {
  data: WhatsappMessageTypeItem[];
}

const TYPE_COLORS: Record<string, string> = {
  text: '#22c55e',
  pdf: '#f43f5e',
  image: '#3b82f6',
  video: '#a78bfa',
  audio: '#f59e0b',
  document: '#06b6d4',
  template: '#6366f1',
};

const LEGEND_DOT_CLASSES = [
  'bg-green-500',
  'bg-rose-500',
  'bg-blue-500',
  'bg-violet-500',
  'bg-amber-500',
  'bg-cyan-500',
];

function getTypeColor(type: string, index: number): string {
  const key = type.toLowerCase();
  return TYPE_COLORS[key] ?? `hsl(${(index * 50) % 360} 65% 55%)`;
}

export function WhatsappMessageTypeChart({ data }: WhatsappMessageTypeChartProps) {
  const { t } = useTranslation();
  const rows = data ?? [];
  const pieData = useMemo(
    () =>
      rows.map((item, index) => ({
        name: item.type,
        value: item.count,
        color: getTypeColor(item.type, index),
        rawType: item.type.toLowerCase(),
      })),
    [rows]
  );

  const total = useMemo(() => pieData.reduce((sum, item) => sum + item.value, 0), [pieData]);

  return (
    <ChartCardShell
      title={t('analyticsReportsPage.whatsapp.typeTitle')}
      subtitle={t('analyticsReportsPage.whatsapp.typeSubtitle')}
      variant="light"
      isEmpty={pieData.length === 0}
      emptyMessage={t('analyticsReportsPage.whatsapp.typeEmpty')}
    >
      <PieAnalyticsChart data={pieData} variant="light" donut showLegend={false} />
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {pieData.map((item, index) => {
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
                    LEGEND_DOT_CLASSES[index % LEGEND_DOT_CLASSES.length]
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
