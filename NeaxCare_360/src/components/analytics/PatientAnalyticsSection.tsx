import { useMemo } from 'react';
import { RefreshCw, Users } from 'lucide-react';
import { PatientKPICards } from './PatientKPICards';
import { PatientGenderChart } from './PatientGenderChart';
import { PatientRegistrationTrendChart } from './PatientRegistrationTrendChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { usePatientAnalytics } from '@/hooks/usePatientAnalytics';
import { formatNumberIN } from '@/utils/analyticsFormat';

export function PatientAnalyticsSection() {
  const {
    data: patients,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = usePatientAnalytics();

  const insights = useMemo(() => {
    if (!patients) return [];
    const messages: string[] = [];

    if (patients.new_patients > 0) {
      messages.push(
        `${formatNumberIN(patients.new_patients)} new patient${patients.new_patients > 1 ? 's' : ''} registered recently.`
      );
    }

    const male = patients.gender_breakdown.find((item) => item.label.toLowerCase() === 'male');
    const female = patients.gender_breakdown.find((item) => item.label.toLowerCase() === 'female');
    const genderTotal = patients.gender_breakdown.reduce((sum, item) => sum + item.value, 0);

    if (male && female && genderTotal > 0) {
      const maleShare = Math.round((male.value / genderTotal) * 100);
      const femaleShare = Math.round((female.value / genderTotal) * 100);
      if (maleShare > femaleShare + 15) {
        messages.push(`Male patients represent ${maleShare}% of recorded demographics.`);
      } else if (femaleShare > maleShare + 15) {
        messages.push(`Female patients represent ${femaleShare}% of recorded demographics.`);
      }
    }

    const unknown = patients.gender_breakdown.find((item) => item.label.toLowerCase() === 'unknown');
    if (unknown && unknown.value > 0 && genderTotal > 0) {
      const unknownShare = Math.round((unknown.value / genderTotal) * 100);
      if (unknownShare >= 10) {
        messages.push(
          `${unknownShare}% of patients have unknown gender data. Consider updating intake forms.`
        );
      }
    }

    if (patients.active_patients === patients.total_patients && patients.total_patients > 0) {
      messages.push('All registered patients are currently marked as active.');
    }

    if (patients.registration_trend.length === 0) {
      messages.push('Registration trend data is not yet available for charting.');
    }

    if (messages.length === 0) {
      messages.push('Patient analytics will populate as registration activity grows.');
    }

    return messages;
  }, [patients]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
            Patient Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Population metrics, demographics, and registration trends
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
          Refresh Patients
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
            <p className="text-sm font-semibold text-rose-200">Unable to load patient analytics.</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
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

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-3 pt-6">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-cyan-600" />
                <p className="text-sm font-semibold text-slate-900">Patient Insights</p>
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
