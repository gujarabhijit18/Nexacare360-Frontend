import { useMemo } from 'react';
import { Activity, UserPlus, Users } from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { PatientAnalytics } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';

interface PatientKPICardsProps {
  patients: PatientAnalytics;
}

export function PatientKPICards({ patients }: PatientKPICardsProps) {
  const activeRate = useMemo(() => {
    if (patients.total_patients <= 0) return 0;
    return Math.round((patients.active_patients / patients.total_patients) * 100);
  }, [patients.active_patients, patients.total_patients]);

  const cards = useMemo(
    () => [
      {
        title: 'Total Patients',
        value: formatNumberIN(patients.total_patients),
        subtitle: 'Registered in hospital system',
        Icon: Users,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: 'New Patients',
        value: formatNumberIN(patients.new_patients),
        subtitle: 'Recently onboarded registrations',
        Icon: UserPlus,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
        showAlertDot: patients.new_patients > 0,
      },
      {
        title: 'Active Patients',
        value: formatNumberIN(patients.active_patients),
        subtitle: `${activeRate}% of total roster`,
        Icon: Activity,
        iconClassName: 'text-indigo-600 dark:text-indigo-400',
        iconContainerClassName: 'bg-indigo-50 dark:bg-indigo-900/30',
      },
    ],
    [activeRate, patients]
  );

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">
        Patient Population Summary
      </h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}
