import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import type { VoiceReminderLanguageItem } from '@/types/analytics';
import { formatLanguageCode, formatNumberIN } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface VoiceReminderLanguageChartProps {
  data: VoiceReminderLanguageItem[];
}

const LANGUAGE_DOT_CLASSES = [
  'bg-blue-500',
  'bg-violet-500',
  'bg-cyan-400',
  'bg-emerald-500',
  'bg-amber-500',
];

export function VoiceReminderLanguageChart({ data }: VoiceReminderLanguageChartProps) {
  const { t } = useTranslation();
  const rows = data ?? [];
  const chartData = useMemo(
    () =>
      rows.map((item) => ({
        language: formatLanguageCode(item.language),
        calls: item.count,
      })),
    [rows]
  );

  const total = useMemo(() => rows.reduce((sum, item) => sum + item.count, 0), [rows]);

  return (
    <ChartCardShell
      title={t('analyticsReportsPage.voice.languageTitle')}
      subtitle={t('analyticsReportsPage.voice.languageSubtitle')}
      variant="light"
      isEmpty={chartData.length === 0}
      emptyMessage={t('analyticsReportsPage.voice.languageEmpty')}
    >
      <BarAnalyticsChart
        data={chartData}
        xKey="language"
        bars={[{ dataKey: 'calls', name: t('analyticsReportsPage.voice.callsSeries'), color: '#3b82f6' }]}
        variant="light"
        showLegend={false}
      />
      <div className="mt-4 space-y-2">
        {rows.map((item, index) => {
          const share = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <div
              key={item.language}
              className="flex items-center justify-between rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'h-2.5 w-2.5 rounded-full',
                    LANGUAGE_DOT_CLASSES[index % LANGUAGE_DOT_CLASSES.length]
                  )}
                />
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  {formatLanguageCode(item.language)}
                </span>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100">{formatNumberIN(item.count)}</p>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400">{share}%</p>
              </div>
            </div>
          );
        })}
      </div>
    </ChartCardShell>
  );
}
