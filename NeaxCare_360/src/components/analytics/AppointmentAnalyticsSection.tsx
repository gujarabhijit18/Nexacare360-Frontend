import { useMemo, useState } from 'react';
import { CalendarDays, RefreshCw } from 'lucide-react';
import { AnalyticsDateFilter } from './AnalyticsDateFilter';
import { AppointmentKPICards } from './AppointmentKPICards';
import { AppointmentStatusChart } from './AppointmentStatusChart';
import { AppointmentDailyTrendChart } from './AppointmentDailyTrendChart';
import { AppointmentDepartmentChart } from './AppointmentDepartmentChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAppointmentAnalytics } from '@/hooks/useAppointmentAnalytics';
import type { AnalyticsDateRange } from '@/types/analytics';
import { formatNumberIN, getCurrentMonthRange } from '@/utils/analyticsFormat';

export function AppointmentAnalyticsSection() {
  const defaultRange = useMemo(() => getCurrentMonthRange(), []);
  const [draftRange, setDraftRange] = useState<AnalyticsDateRange>(defaultRange);
  const [appliedRange, setAppliedRange] = useState<AnalyticsDateRange>(defaultRange);

  const {
    data: appointments,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAppointmentAnalytics(appliedRange);

  const insights = useMemo(() => {
    if (!appointments) return [];
    const messages: string[] = [];

    const pending = appointments.status_breakdown.find(
      (item) => item.label.toLowerCase() === 'pending'
    );
    if (pending && pending.value > 0 && appointments.total > 0) {
      const pendingRate = Math.round((pending.value / appointments.total) * 100);
      if (pendingRate >= 50) {
        messages.push(
          `High pending rate (${pendingRate}%). Consider proactive confirmation calls to reduce no-shows.`
        );
      } else {
        messages.push(`${formatNumberIN(pending.value)} appointments are still pending confirmation.`);
      }
    }

    if (appointments.no_show > 0) {
      messages.push(
        `${formatNumberIN(appointments.no_show)} no-show${appointments.no_show > 1 ? 's' : ''} detected. Review reminder workflows.`
      );
    }

    const peakDay = [...appointments.daily_trend].sort((a, b) => b.value - a.value)[0];
    if (peakDay && peakDay.value > 0) {
      messages.push(
        `Busiest day: ${peakDay.label} with ${formatNumberIN(peakDay.value)} appointment${peakDay.value > 1 ? 's' : ''}.`
      );
    }

    if (appointments.completed > 0 && appointments.total > 0) {
      const rate = Math.round((appointments.completed / appointments.total) * 100);
      messages.push(`${rate}% of appointments were completed in this period.`);
    }

    if (messages.length === 0) {
      messages.push('Appointment activity is low for the selected period. Try expanding the date range.');
    }

    return messages;
  }, [appointments]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
            Appointment Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Booking trends, status distribution, and department workload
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
          Refresh Appointments
        </Button>
      </div>

      <AnalyticsDateFilter
        label="Appointment Period"
        value={draftRange}
        onChange={setDraftRange}
        onApply={() => setAppliedRange(draftRange)}
        isApplying={isFetching}
      />

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-slate-100 xl:col-span-2" />
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
          </div>
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">Unable to load appointment analytics.</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : appointments ? (
        <>
          <AppointmentKPICards appointments={appointments} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <AppointmentDailyTrendChart data={appointments.daily_trend} />
            </div>
            <AppointmentStatusChart data={appointments.status_breakdown} />
          </div>

          <AppointmentDepartmentChart data={appointments.department_breakdown} />

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-3 pt-6">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-violet-600" />
                <p className="text-sm font-semibold text-slate-900">Appointment Insights</p>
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
