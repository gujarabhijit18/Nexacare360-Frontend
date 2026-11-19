import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Award, Medal, Trophy } from 'lucide-react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import type { TopDoctor } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface TopDoctorsChartProps {
  doctors: TopDoctor[];
}

const RANK_STYLES = [
  'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400',
  'border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400',
  'border-orange-200 bg-orange-50 text-orange-700',
];

const RANK_ICONS = [Trophy, Medal, Award];

export function TopDoctorsChart({ doctors }: TopDoctorsChartProps) {
  const { t } = useTranslation();
  const sortedDoctors = useMemo(
    () => [...doctors].sort((a, b) => b.appointments - a.appointments),
    [doctors]
  );

  const maxAppointments = useMemo(
    () => Math.max(...sortedDoctors.map((doctor) => doctor.appointments), 1),
    [sortedDoctors]
  );

  return (
    <ChartCardShell
      title={t('analyticsReportsPage.doctors.topTitle')}
      subtitle={t('analyticsReportsPage.doctors.topSubtitle')}
      variant="light"
      height="large"
      isEmpty={sortedDoctors.length === 0}
      emptyMessage={t('analyticsReportsPage.doctors.topEmpty')}
    >
      <div className="space-y-3">
        {sortedDoctors.map((doctor, index) => {
          const RankIcon = RANK_ICONS[index] ?? Award;
          const widthPercent = Math.round((doctor.appointments / maxAppointments) * 100);

          return (
            <div
              key={doctor.doctor_id}
              className="rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      'inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-bold',
                      RANK_STYLES[index] ?? 'border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400'
                    )}
                  >
                    {index < 3 ? <RankIcon className="h-3.5 w-3.5" /> : index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{doctor.name}</p>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400">{t('analyticsReportsPage.doctors.doctorId', { id: doctor.doctor_id })}</p>
                  </div>
                </div>
                <p className="text-sm font-bold text-cyan-600">
                  {formatNumberIN(doctor.appointments)}
                </p>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                  style={{ width: `${widthPercent}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ChartCardShell>
  );
}
