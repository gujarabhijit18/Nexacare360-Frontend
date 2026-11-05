import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Phone,
  PhoneOff,
} from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { VoiceReminderMetrics } from '@/types/analytics';
import { formatNumberIN, formatPercent } from '@/utils/analyticsFormat';

interface VoiceReminderKPICardsProps {
  metrics: VoiceReminderMetrics;
}

export function VoiceReminderKPICards({ metrics }: VoiceReminderKPICardsProps) {
  const { t } = useTranslation();
  const completionRate = useMemo(() => {
    if (metrics.total_calls <= 0) return 0;
    return (metrics.completed_calls / metrics.total_calls) * 100;
  }, [metrics.completed_calls, metrics.total_calls]);

  const failureRate = useMemo(() => {
    if (metrics.total_calls <= 0) return 0;
    return (metrics.failed_calls / metrics.total_calls) * 100;
  }, [metrics.failed_calls, metrics.total_calls]);

  const cards = useMemo(
    () => [
      {
        title: t('analyticsReportsPage.voice.totalCalls'),
        value: formatNumberIN(metrics.total_calls),
        subtitle: t('analyticsReportsPage.voice.remindersInitiated'),
        Icon: Phone,
        iconClassName: 'text-sky-600 dark:text-sky-400',
        iconContainerClassName: 'bg-sky-50 dark:bg-sky-900/30',
      },
      {
        title: t('analyticsReportsPage.voice.completedCalls'),
        value: formatNumberIN(metrics.completed_calls),
        subtitle: t('analyticsReportsPage.voice.successRate', { rate: formatPercent(completionRate) }),
        Icon: CheckCircle2,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
      {
        title: t('analyticsReportsPage.voice.failedCalls'),
        value: formatNumberIN(metrics.failed_calls),
        subtitle: t('analyticsReportsPage.voice.failureRate', { rate: formatPercent(failureRate) }),
        Icon: PhoneOff,
        iconClassName: 'text-rose-600 dark:text-rose-400',
        iconContainerClassName: 'bg-rose-50 dark:bg-rose-900/30',
        showAlertDot: metrics.failed_calls > 0,
      },
      {
        title: t('analyticsReportsPage.voice.pendingCalls'),
        value: formatNumberIN(metrics.pending_calls),
        subtitle: t('analyticsReportsPage.voice.awaitingDialOut'),
        Icon: Clock3,
        iconClassName: 'text-amber-600 dark:text-amber-400',
        iconContainerClassName: 'bg-amber-50 dark:bg-amber-900/30',
        showAlertDot: metrics.pending_calls > 0,
      },
    ],
    [completionRate, failureRate, metrics, t]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">
          {t('analyticsReportsPage.voice.performanceTitle')}
        </h3>
        {(metrics.failed_calls > 0 || metrics.pending_calls > 0) && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[10px] font-semibold text-amber-300">
            <AlertTriangle className="h-3 w-3" />
            {t('analyticsReportsPage.voice.attentionNeeded')}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}
