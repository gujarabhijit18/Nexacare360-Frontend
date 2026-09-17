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
        iconClassName: 'text-fuchsia-600',
        iconContainerClassName: 'bg-fuchsia-50',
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
        iconClassName: 'text-indigo-600',
        iconContainerClassName: 'bg-indigo-50',
      },
      {
        title: 'Avg Messages / Session',
        value: metrics.avg_messages_per_session.toFixed(1),
        subtitle: 'Engagement depth per conversation',
        Icon: MessageSquare,
        iconClassName: 'text-violet-600',
        iconContainerClassName: 'bg-violet-50',
      },
      {
        title: 'Booking Conversions',
        value: formatNumberIN(metrics.booking_conversions),
        subtitle: 'Appointments booked via AI',
        Icon: CalendarCheck,
        iconClassName: 'text-emerald-600',
        iconContainerClassName: 'bg-emerald-50',
      },
      {
        title: 'Conversion Rate',
        value: formatPercent(metrics.booking_conversion_rate),
        subtitle: 'Session-to-booking success',
        Icon: TrendingUp,
        iconClassName: 'text-amber-600',
        iconContainerClassName: 'bg-amber-50',
      },
      {
        title: 'Escalated Sessions',
        value: formatNumberIN(metrics.escalated_sessions),
        subtitle: 'Handed off to human staff',
        Icon: AlertTriangle,
        iconClassName: 'text-rose-600',
        iconContainerClassName: 'bg-rose-50',
        showAlertDot: metrics.escalated_sessions > 0,
      },
    ],
    [metrics]
  );

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300">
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
