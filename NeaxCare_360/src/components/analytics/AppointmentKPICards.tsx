import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarClock,
  CalendarX2,
  UserX,
} from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { AppointmentAnalytics } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';

interface AppointmentKPICardsProps {
  appointments: AppointmentAnalytics;
}

export function AppointmentKPICards({ appointments }: AppointmentKPICardsProps) {
  const { t } = useTranslation();
  const completionRate = useMemo(() => {
    if (appointments.total <= 0) return 0;
    return Math.round((appointments.completed / appointments.total) * 100);
  }, [appointments.completed, appointments.total]);

  const pendingCount = useMemo(() => {
    const pending = appointments.status_breakdown.find(
      (item) => item.label.toLowerCase() === 'pending'
    );
    return pending?.value ?? 0;
  }, [appointments.status_breakdown]);

  const cards = useMemo(
    () => [
      {
        title: t('analyticsReportsPage.appointments.totalAppointments'),
        value: formatNumberIN(appointments.total),
        subtitle: t('analyticsReportsPage.appointments.bookingsInPeriod'),
        Icon: CalendarClock,
        iconClassName: 'text-indigo-600 dark:text-indigo-400',
        iconContainerClassName: 'bg-indigo-50 dark:bg-indigo-900/30',
      },
      {
        title: t('analyticsReportsPage.appointments.completed'),
        value: formatNumberIN(appointments.completed),
        subtitle: t('analyticsReportsPage.appointments.completionRate', { rate: completionRate }),
        Icon: CalendarCheck2,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
      {
        title: t('analyticsReportsPage.appointments.cancelled'),
        value: formatNumberIN(appointments.cancelled),
        subtitle: t('analyticsReportsPage.appointments.cancelledBy'),
        Icon: CalendarX2,
        iconClassName: 'text-rose-600 dark:text-rose-400',
        iconContainerClassName: 'bg-rose-50 dark:bg-rose-900/30',
        showAlertDot: appointments.cancelled > 0,
      },
      {
        title: t('analyticsReportsPage.appointments.noShow'),
        value: formatNumberIN(appointments.no_show),
        subtitle: t('analyticsReportsPage.appointments.missedAppointments'),
        Icon: UserX,
        iconClassName: 'text-amber-600 dark:text-amber-400',
        iconContainerClassName: 'bg-amber-50 dark:bg-amber-900/30',
        showAlertDot: appointments.no_show > 0,
      },
    ],
    [appointments, completionRate, t]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">
          {t('analyticsReportsPage.appointments.summaryTitle')}
        </h3>
        {pendingCount > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[10px] font-semibold text-amber-300">
            <AlertTriangle className="h-3 w-3" />
            {t('analyticsReportsPage.appointments.pendingConfirmation', { count: formatNumberIN(pendingCount) })}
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
