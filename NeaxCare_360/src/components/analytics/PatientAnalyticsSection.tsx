
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { PatientKPICards } from './PatientKPICards';
import { PatientGenderChart } from './PatientGenderChart';
import { PatientRegistrationTrendChart } from './PatientRegistrationTrendChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { usePatientAnalytics } from '@/hooks/usePatientAnalytics';


export function PatientAnalyticsSection() {
  const { t } = useTranslation();
  const {
    data: patients,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = usePatientAnalytics();



  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-800 dark:text-neutral-200">
            {t('analyticsReportsPage.patients.title')}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t('analyticsReportsPage.patients.description')}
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
          {t('analyticsReportsPage.patients.refresh')}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="h-96 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800 xl:col-span-2" />
            <div className="h-96 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800" />
          </div>
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">{t('analyticsReportsPage.patients.unableToLoad')}</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || t('analyticsReportsPage.tryAgainLater')}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              {t('analyticsReportsPage.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : patients ? (
        <>
          <PatientKPICards patients={patients} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <PatientRegistrationTrendChart data={patients.registration_trend} />
            </div>
            <PatientGenderChart data={patients.gender_breakdown} />
          </div>


        </>
      ) : null}
    </section>
  );
}
