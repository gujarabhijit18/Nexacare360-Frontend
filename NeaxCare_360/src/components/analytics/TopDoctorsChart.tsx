import { useMemo } from 'react';
import { Award, Medal, Trophy } from 'lucide-react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import type { TopDoctor } from '@/types/analytics';
import { formatNumberIN } from '@/utils/analyticsFormat';
import { cn } from '@/lib/utils';

interface TopDoctorsChartProps {
  doctors: TopDoctor[];
}

const RANK_STYLES = [
  'border-amber-200 bg-amber-50 text-amber-700',
  'border-slate-200 bg-slate-100 text-slate-600',
  'border-orange-200 bg-orange-50 text-orange-700',
];

const RANK_ICONS = [Trophy, Medal, Award];

export function TopDoctorsChart({ doctors }: TopDoctorsChartProps) {
  const sortedDoctors = useMemo(
    () => [...doctors].sort((a, b) => b.appointments - a.appointments),
    [doctors]
  );

  const chartData = useMemo(
    () =>
      sortedDoctors.map((doctor) => ({
        name: doctor.name,
        appointments: doctor.appointments,
      })),
    [sortedDoctors]
  );

  const maxAppointments = useMemo(
    () => Math.max(...sortedDoctors.map((doctor) => doctor.appointments), 1),
    [sortedDoctors]
  );

  return (
    <ChartCardShell
      title="Top Performing Doctors"
      subtitle="Ranked by total appointment volume"
      variant="light"
      height="large"
      isEmpty={sortedDoctors.length === 0}
      emptyMessage="No doctor performance data available yet."
    >
      <div className="grid h-full grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          {sortedDoctors.map((doctor, index) => {
            const RankIcon = RANK_ICONS[index] ?? Award;
            const widthPercent = Math.round((doctor.appointments / maxAppointments) * 100);

            return (
              <div
                key={doctor.doctor_id}
                className="rounded-xl border border-slate-100 bg-slate-50 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        'inline-flex h-7 w-7 items-center justify-center rounded-lg border text-xs font-bold',
                        RANK_STYLES[index] ?? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                      )}
                    >
                      {index < 3 ? <RankIcon className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{doctor.name}</p>
                      <p className="text-[10px] text-slate-500">ID #{doctor.doctor_id}</p>
                    </div>
                  </div>
                  <p className="text-sm font-bold text-cyan-600">
                    {formatNumberIN(doctor.appointments)}
                  </p>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all"
                    style={{ width: `${widthPercent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <BarAnalyticsChart
          data={chartData}
          xKey="name"
          bars={[{ dataKey: 'appointments', name: 'Appointments', color: '#6366f1' }]}
          variant="light"
          showLegend={false}
        />
      </div>
    </ChartCardShell>
  );
}
