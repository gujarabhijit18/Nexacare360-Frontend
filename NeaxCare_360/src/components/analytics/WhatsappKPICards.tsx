import { useMemo } from 'react';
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
  const cards = useMemo(
    () => [
      {
        title: 'Total Sent',
        value: formatNumberIN(metrics.total_sent),
        subtitle: 'Messages dispatched via WhatsApp',
        Icon: Send,
        iconClassName: 'text-green-600 dark:text-green-400',
        iconContainerClassName: 'bg-green-50 dark:bg-green-900/30',
      },
      {
        title: 'Delivered',
        value: formatNumberIN(metrics.total_delivered),
        subtitle: 'Successfully reached patients',
        Icon: CheckCheck,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
      {
        title: 'Read',
        value: formatNumberIN(metrics.total_read),
        subtitle: 'Opened by recipients',
        Icon: Eye,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: 'Failed',
        value: formatNumberIN(metrics.total_failed),
        subtitle: 'Delivery failures',
        Icon: XCircle,
        iconClassName: 'text-rose-600 dark:text-rose-400',
        iconContainerClassName: 'bg-rose-50 dark:bg-rose-900/30',
        showAlertDot: metrics.total_failed > 0,
      },
      {
        title: 'Delivery Rate',
        value: formatPercent(metrics.delivery_rate),
        subtitle: 'Sent to delivered conversion',
        Icon: TrendingUp,
        iconClassName: 'text-lime-600',
        iconContainerClassName: 'bg-lime-50',
      },
      {
        title: 'Read Rate',
        value: formatPercent(metrics.read_rate),
        subtitle: 'Delivered to read conversion',
        Icon: MessageCircleMore,
        iconClassName: 'text-teal-600',
        iconContainerClassName: 'bg-teal-50',
      },
    ],
    [metrics]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">
          WhatsApp Messaging Performance
        </h3>
        {metrics.total_failed > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-[10px] font-semibold text-rose-300">
            <AlertTriangle className="h-3 w-3" />
            {formatNumberIN(metrics.total_failed)} failed message{metrics.total_failed > 1 ? 's' : ''}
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
