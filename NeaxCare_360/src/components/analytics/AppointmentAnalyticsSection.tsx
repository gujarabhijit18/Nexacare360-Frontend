import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { AnalyticsDateFilter } from './AnalyticsDateFilter';
import { AppointmentKPICards } from './AppointmentKPICards';
import { AppointmentStatusChart } from './AppointmentStatusChart';
import { AppointmentDailyTrendChart } from './AppointmentDailyTrendChart';
import { AppointmentDepartmentChart } from './AppointmentDepartmentChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAppointmentAnalytics } from '@/hooks/useAppointmentAnalytics';
import type { AnalyticsDateRange } from '@/types/analytics';
import { getCurrentMonthRange } from '@/utils/analyticsFormat';

export function AppointmentAnalyticsSection() {
  const { t } = useTranslation();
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



  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-800 dark:text-neutral-200">
            {t('analyticsReportsPage.appointments.title')}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t('analyticsReportsPage.appointments.description')}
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
          {t('analyticsReportsPage.appointments.refresh')}
        </Button>
      </div>

      <AnalyticsDateFilter
        label={t('analyticsReportsPage.appointments.periodLabel')}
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
                className="h-32 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="h-80 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800 xl:col-span-2" />
            <div className="h-80 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800" />
          </div>
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">{t('analyticsReportsPage.appointments.unableToLoad')}</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || t('analyticsReportsPage.tryAgainLater')}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              {t('analyticsReportsPage.retry')}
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


        </>
      ) : null}
    </section>
  );
}
