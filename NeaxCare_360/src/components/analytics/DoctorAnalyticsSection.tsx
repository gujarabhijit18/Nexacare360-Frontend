import { useMemo } from 'react';
import { RefreshCw, Stethoscope } from 'lucide-react';
import { DoctorKPICards } from './DoctorKPICards';
import { TopDoctorsChart } from './TopDoctorsChart';
import { DoctorAvailabilityChart } from './DoctorAvailabilityChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useDoctorAnalytics } from '@/hooks/useDoctorAnalytics';
import { formatNumberIN } from '@/utils/analyticsFormat';

export function DoctorAnalyticsSection() {
  const {
    data: doctors,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useDoctorAnalytics();

  const insights = useMemo(() => {
    if (!doctors) return [];
    const messages: string[] = [];

    const topDoctor = [...doctors.top_doctors].sort((a, b) => b.appointments - a.appointments)[0];
    if (topDoctor) {
      messages.push(
        `${topDoctor.name} leads with ${formatNumberIN(topDoctor.appointments)} appointments — highest workload in the roster.`
      );
    }

    const onLeave = doctors.availability_breakdown.find(
      (item) => item.label.toLowerCase() === 'on_leave'
    );
    if (onLeave && onLeave.value > 0) {
      messages.push(
        `${formatNumberIN(onLeave.value)} doctor${onLeave.value > 1 ? 's are' : ' is'} currently on leave. Plan coverage accordingly.`
      );
    }

    if (doctors.avg_appointments_per_doctor >= 10) {
      messages.push(
        `High average workload (${doctors.avg_appointments_per_doctor.toFixed(1)} appts/doctor). Monitor burnout risk across departments.`
      );
    } else if (doctors.avg_appointments_per_doctor > 0) {
      messages.push(
        `Average workload is ${doctors.avg_appointments_per_doctor.toFixed(1)} appointments per doctor.`
      );
    }

    const available = doctors.availability_breakdown.find(
      (item) => item.label.toLowerCase() === 'available'
    );
    if (available && doctors.total_doctors > 0) {
      const rate = Math.round((available.value / doctors.total_doctors) * 100);
      messages.push(`${rate}% of the doctor roster is currently available for consultations.`);
    }

    if (messages.length === 0) {
      messages.push('Doctor analytics will populate as appointment activity grows.');
    }

    return messages;
  }, [doctors]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
            Doctor Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Workforce performance, availability, and top performer rankings
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            void refetch();
          }}
          disabled={isFetching}
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh Doctors
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-slate-100 xl:col-span-2" />
            <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
          </div>
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">Unable to load doctor analytics.</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : doctors ? (
        <>
          <DoctorKPICards doctors={doctors} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <TopDoctorsChart doctors={doctors.top_doctors} />
            </div>
            <DoctorAvailabilityChart data={doctors.availability_breakdown} />
          </div>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-3 pt-6">
              <div className="flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-violet-600" />
                <p className="text-sm font-semibold text-slate-900">Doctor Insights</p>
              </div>
              {insights.map((insight) => (
                <p
                  key={insight}
                  className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                >
                  {insight}
                </p>
              ))}
            </CardContent>
          </Card>
        </>
      ) : null}
    </section>
  );
}
