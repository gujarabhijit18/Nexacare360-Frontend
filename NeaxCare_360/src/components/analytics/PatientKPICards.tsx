import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, UserPlus, Users } from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { PatientAnalytics } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';

interface PatientKPICardsProps {
  patients: PatientAnalytics;
}

export function PatientKPICards({ patients }: PatientKPICardsProps) {
  const { t } = useTranslation();
  const activeRate = useMemo(() => {
    if (patients.total_patients <= 0) return 0;
    return Math.round((patients.active_patients / patients.total_patients) * 100);
  }, [patients.active_patients, patients.total_patients]);

  const cards = useMemo(
    () => [
      {
        title: t('analyticsReportsPage.patients.totalPatients'),
        value: formatNumberIN(patients.total_patients),
        subtitle: t('analyticsReportsPage.patients.registeredInSystem'),
        Icon: Users,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: t('analyticsReportsPage.patients.newPatients'),
        value: formatNumberIN(patients.new_patients),
        subtitle: t('analyticsReportsPage.patients.recentlyOnboarded'),
        Icon: UserPlus,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
        showAlertDot: patients.new_patients > 0,
      },
      {
        title: t('analyticsReportsPage.patients.activePatients'),
        value: formatNumberIN(patients.active_patients),
        subtitle: t('analyticsReportsPage.patients.ofTotalRoster', { rate: activeRate }),
        Icon: Activity,
        iconClassName: 'text-indigo-600 dark:text-indigo-400',
        iconContainerClassName: 'bg-indigo-50 dark:bg-indigo-900/30',
      },
    ],
    [activeRate, patients, t]
  );

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">
        {t('analyticsReportsPage.patients.summaryTitle')}
      </h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}
