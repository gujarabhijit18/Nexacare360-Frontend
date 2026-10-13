import { useMemo } from 'react';
import {
  AlertTriangle,
  Bot,
  CalendarCheck,
  MessageSquare,
  MessagesSquare,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { AiChatbotMetrics } from '@/types/analytics';
import { formatNumberIN, formatPercent } from '@/utils/analyticsFormat';

interface AiChatbotKPICardsProps {
  metrics: AiChatbotMetrics;
}

export function AiChatbotKPICards({ metrics }: AiChatbotKPICardsProps) {
  const cards = useMemo(
    () => [
      {
        title: 'Total Sessions',
        value: formatNumberIN(metrics.total_sessions),
        subtitle: 'AI conversations initiated',
        Icon: Bot,
        iconClassName: 'text-fuchsia-600 dark:text-fuchsia-400',
        iconContainerClassName: 'bg-fuchsia-50 dark:bg-fuchsia-900/30',
      },
      {
        title: 'Active Sessions',
        value: formatNumberIN(metrics.active_sessions),
        subtitle: 'Currently in progress',
        Icon: Zap,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: 'Total Messages',
        value: formatNumberIN(metrics.total_messages),
        subtitle: 'Patient & AI message volume',
        Icon: MessagesSquare,
        iconClassName: 'text-indigo-600 dark:text-indigo-400',
        iconContainerClassName: 'bg-indigo-50 dark:bg-indigo-900/30',
      },
      {
        title: 'Avg Messages / Session',
        value: metrics.avg_messages_per_session.toFixed(1),
        subtitle: 'Engagement depth per conversation',
        Icon: MessageSquare,
        iconClassName: 'text-violet-600 dark:text-violet-400',
        iconContainerClassName: 'bg-violet-50 dark:bg-violet-900/30',
      },
      {
        title: 'Booking Conversions',
        value: formatNumberIN(metrics.booking_conversions),
        subtitle: 'Appointments booked via AI',
        Icon: CalendarCheck,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
      {
        title: 'Conversion Rate',
        value: formatPercent(metrics.booking_conversion_rate),
        subtitle: 'Session-to-booking success',
        Icon: TrendingUp,
        iconClassName: 'text-amber-600 dark:text-amber-400',
        iconContainerClassName: 'bg-amber-50 dark:bg-amber-900/30',
      },
      {
        title: 'Escalated Sessions',
        value: formatNumberIN(metrics.escalated_sessions),
        subtitle: 'Handed off to human staff',
        Icon: AlertTriangle,
        iconClassName: 'text-rose-600 dark:text-rose-400',
        iconContainerClassName: 'bg-rose-50 dark:bg-rose-900/30',
        showAlertDot: metrics.escalated_sessions > 0,
      },
    ],
    [metrics]
  );

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">
        AI Chatbot Performance
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.slice(0, 4).map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.slice(4).map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}
