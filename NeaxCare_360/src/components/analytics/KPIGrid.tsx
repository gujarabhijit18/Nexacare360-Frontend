import { useMemo } from 'react';
import {
  Bot,
  CalendarClock,
  Clock3,
  IndianRupee,
  MessageCircleMore,
  Phone,
  Stethoscope,
  Users,
} from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { AnalyticsDashboard } from '@/types/analytics';
import { formatCurrencyINR, formatNumberIN } from '@/utils/analyticsFormat';

interface KPIGridProps {
  dashboard: AnalyticsDashboard;
}

export function KPIGrid({ dashboard }: KPIGridProps) {
  const cards = useMemo(
    () => [
      {
        title: 'Total Revenue',
        value: formatCurrencyINR(dashboard.revenue),
        subtitle: 'Hospital Revenue',
        Icon: IndianRupee,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
      {
        title: 'Total Patients',
        value: formatNumberIN(dashboard.total_patients),
        subtitle: 'Registered Patients',
        Icon: Users,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: 'Total Doctors',
        value: formatNumberIN(dashboard.total_doctors),
        subtitle: 'Active Doctors',
        Icon: Stethoscope,
        iconClassName: 'text-violet-600 dark:text-violet-400',
        iconContainerClassName: 'bg-violet-50 dark:bg-violet-900/30',
      },
      {
        title: "Today's Appointments",
        value: formatNumberIN(dashboard.appointments_today),
        subtitle: 'Scheduled Today',
        Icon: CalendarClock,
        iconClassName: 'text-indigo-600 dark:text-indigo-400',
        iconContainerClassName: 'bg-indigo-50 dark:bg-indigo-900/30',
      },
      {
        title: 'Pending Appointments',
        value: formatNumberIN(dashboard.pending_appointments),
        subtitle: 'Awaiting Confirmation',
        Icon: Clock3,
        iconClassName: 'text-amber-600 dark:text-amber-400',
        iconContainerClassName: 'bg-amber-50 dark:bg-amber-900/30',
        showAlertDot: dashboard.pending_appointments > 0,
      },
      {
        title: 'AI Chat Sessions',
        value: formatNumberIN(dashboard.ai_chat_sessions),
        subtitle: "Today's AI Conversations",
        Icon: Bot,
        iconClassName: 'text-fuchsia-600 dark:text-fuchsia-400',
        iconContainerClassName: 'bg-fuchsia-50 dark:bg-fuchsia-900/30',
      },
      {
        title: 'Voice Calls',
        value: formatNumberIN(dashboard.voice_calls_today),
        subtitle: 'Handled Today',
        Icon: Phone,
        iconClassName: 'text-sky-600 dark:text-sky-400',
        iconContainerClassName: 'bg-sky-50 dark:bg-sky-900/30',
      },
      {
        title: 'WhatsApp Messages',
        value: formatNumberIN(dashboard.whatsapp_messages_today),
        subtitle: 'Processed Today',
        Icon: MessageCircleMore,
        iconClassName: 'text-green-600 dark:text-green-400',
        iconContainerClassName: 'bg-green-50 dark:bg-green-900/30',
      },
    ],
    [dashboard]
  );

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">Hospital Overview</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </section>
  );
}
