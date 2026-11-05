import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();
  const cards = useMemo(
    () => [
      {
        title: t('analyticsReportsPage.overview.totalRevenue'),
        value: formatCurrencyINR(dashboard.revenue),
        subtitle: t('analyticsReportsPage.overview.hospitalRevenue'),
        Icon: IndianRupee,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
      {
        title: t('analyticsReportsPage.overview.totalPatients'),
        value: formatNumberIN(dashboard.total_patients),
        subtitle: t('analyticsReportsPage.overview.registeredPatients'),
        Icon: Users,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: t('analyticsReportsPage.overview.totalDoctors'),
        value: formatNumberIN(dashboard.total_doctors),
        subtitle: t('analyticsReportsPage.overview.activeDoctors'),
        Icon: Stethoscope,
        iconClassName: 'text-violet-600 dark:text-violet-400',
        iconContainerClassName: 'bg-violet-50 dark:bg-violet-900/30',
      },
      {
        title: t('analyticsReportsPage.overview.todaysAppointments'),
        value: formatNumberIN(dashboard.appointments_today),
        subtitle: t('analyticsReportsPage.overview.scheduledToday'),
        Icon: CalendarClock,
        iconClassName: 'text-indigo-600 dark:text-indigo-400',
        iconContainerClassName: 'bg-indigo-50 dark:bg-indigo-900/30',
      },
      {
        title: t('analyticsReportsPage.overview.pendingAppointments'),
        value: formatNumberIN(dashboard.pending_appointments),
        subtitle: t('analyticsReportsPage.overview.awaitingConfirmation'),
        Icon: Clock3,
        iconClassName: 'text-amber-600 dark:text-amber-400',
        iconContainerClassName: 'bg-amber-50 dark:bg-amber-900/30',
        showAlertDot: dashboard.pending_appointments > 0,
      },
      {
        title: t('analyticsReportsPage.overview.aiChatSessions'),
        value: formatNumberIN(dashboard.ai_chat_sessions),
        subtitle: t('analyticsReportsPage.overview.todaysAiConversations'),
        Icon: Bot,
        iconClassName: 'text-fuchsia-600 dark:text-fuchsia-400',
        iconContainerClassName: 'bg-fuchsia-50 dark:bg-fuchsia-900/30',
      },
      {
        title: t('analyticsReportsPage.overview.voiceCalls'),
        value: formatNumberIN(dashboard.voice_calls_today),
        subtitle: t('analyticsReportsPage.overview.handledToday'),
        Icon: Phone,
        iconClassName: 'text-sky-600 dark:text-sky-400',
        iconContainerClassName: 'bg-sky-50 dark:bg-sky-900/30',
      },
      {
        title: t('analyticsReportsPage.overview.whatsappMessages'),
        value: formatNumberIN(dashboard.whatsapp_messages_today),
        subtitle: t('analyticsReportsPage.overview.processedToday'),
        Icon: MessageCircleMore,
        iconClassName: 'text-green-600 dark:text-green-400',
        iconContainerClassName: 'bg-green-50 dark:bg-green-900/30',
      },
    ],
    [dashboard, t]
  );

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">{t('analyticsReportsPage.overview.heading')}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </section>
  );
}
