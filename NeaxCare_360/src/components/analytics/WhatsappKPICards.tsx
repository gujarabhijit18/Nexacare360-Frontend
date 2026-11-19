import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CheckCheck,
  Eye,
  MessageCircleMore,
  Send,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { WhatsappMetrics } from '@/types/analytics';
import { formatNumberIN, formatPercent } from '@/utils/analyticsFormat';

interface WhatsappKPICardsProps {
  metrics: WhatsappMetrics;
}

export function WhatsappKPICards({ metrics }: WhatsappKPICardsProps) {
  const { t } = useTranslation();
  const cards = useMemo(
    () => [
      {
        title: t('analyticsReportsPage.whatsapp.totalSent'),
        value: formatNumberIN(metrics.total_sent),
        subtitle: t('analyticsReportsPage.whatsapp.messagesDispatched'),
        Icon: Send,
        iconClassName: 'text-green-600 dark:text-green-400',
        iconContainerClassName: 'bg-green-50 dark:bg-green-900/30',
      },
      {
        title: t('analyticsReportsPage.whatsapp.delivered'),
        value: formatNumberIN(metrics.total_delivered),
        subtitle: t('analyticsReportsPage.whatsapp.reachedPatients'),
        Icon: CheckCheck,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
      {
        title: t('analyticsReportsPage.whatsapp.read'),
        value: formatNumberIN(metrics.total_read),
        subtitle: t('analyticsReportsPage.whatsapp.openedByRecipients'),
        Icon: Eye,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: t('analyticsReportsPage.whatsapp.failed'),
        value: formatNumberIN(metrics.total_failed),
        subtitle: t('analyticsReportsPage.whatsapp.deliveryFailures'),
        Icon: XCircle,
        iconClassName: 'text-rose-600 dark:text-rose-400',
        iconContainerClassName: 'bg-rose-50 dark:bg-rose-900/30',
        showAlertDot: metrics.total_failed > 0,
      },
      {
        title: t('analyticsReportsPage.whatsapp.deliveryRate'),
        value: formatPercent(metrics.delivery_rate),
        subtitle: t('analyticsReportsPage.whatsapp.sentToDelivered'),
        Icon: TrendingUp,
        iconClassName: 'text-lime-600',
        iconContainerClassName: 'bg-lime-50',
      },
      {
        title: t('analyticsReportsPage.whatsapp.readRate'),
        value: formatPercent(metrics.read_rate),
        subtitle: t('analyticsReportsPage.whatsapp.deliveredToRead'),
        Icon: MessageCircleMore,
        iconClassName: 'text-teal-600',
        iconContainerClassName: 'bg-teal-50',
      },
    ],
    [metrics, t]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">
          {t('analyticsReportsPage.whatsapp.performanceTitle')}
        </h3>
        {metrics.total_failed > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-[10px] font-semibold text-rose-300">
            <AlertTriangle className="h-3 w-3" />
            {t('analyticsReportsPage.whatsapp.failedMessages', { count: formatNumberIN(metrics.total_failed) })}
          </div>
        )}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}
