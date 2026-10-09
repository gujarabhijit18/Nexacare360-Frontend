import { useMemo } from 'react';
import { CalendarCheck2, Stethoscope, Users } from 'lucide-react';
import { DashboardCard } from './DashboardCard';
import type { DoctorAnalytics } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';

interface DoctorKPICardsProps {
  doctors: DoctorAnalytics;
}

export function DoctorKPICards({ doctors }: DoctorKPICardsProps) {
  const availableCount = useMemo(() => {
    const available = doctors.availability_breakdown.find(
      (item) => item.label.toLowerCase() === 'available'
    );
    return available?.value ?? 0;
  }, [doctors.availability_breakdown]);

  const cards = useMemo(
    () => [
      {
        title: 'Total Doctors',
        value: formatNumberIN(doctors.total_doctors),
        subtitle: 'Active medical staff roster',
        Icon: Stethoscope,
        iconClassName: 'text-violet-600 dark:text-violet-400',
        iconContainerClassName: 'bg-violet-50 dark:bg-violet-900/30',
      },
      {
        title: 'Avg Appointments',
        value: doctors.avg_appointments_per_doctor.toFixed(1),
        subtitle: 'Per doctor workload average',
        Icon: CalendarCheck2,
        iconClassName: 'text-cyan-600',
        iconContainerClassName: 'bg-cyan-50',
      },
      {
        title: 'Available Now',
        value: formatNumberIN(availableCount),
        subtitle: `${doctors.total_doctors > 0 ? Math.round((availableCount / doctors.total_doctors) * 100) : 0}% of roster`,
        Icon: Users,
        iconClassName: 'text-emerald-600 dark:text-emerald-400',
        iconContainerClassName: 'bg-emerald-50 dark:bg-emerald-900/30',
      },
    ],
    [availableCount, doctors]
  );

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-neutral-300 dark:text-neutral-600">
        Doctor Workforce Summary
      </h3>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {cards.map((card) => (
          <DashboardCard key={card.title} {...card} />
        ))}
      </div>
    </div>
  );
}
