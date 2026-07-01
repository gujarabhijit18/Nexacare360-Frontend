import { Suspense, lazy, useMemo } from 'react';
import { Activity, Bot, CalendarClock, Phone, RefreshCw } from 'lucide-react';
import { DashboardHeader } from '@/components/analytics/DashboardHeader';
import { DashboardSkeleton } from '@/components/analytics/DashboardSkeleton';
import { KPIGrid } from '@/components/analytics/KPIGrid';
import { QuickInsights } from '@/components/analytics/QuickInsights';
import { RevenueAnalyticsSection } from '@/components/analytics/RevenueAnalyticsSection';
import { AppointmentAnalyticsSection } from '@/components/analytics/AppointmentAnalyticsSection';
import { DoctorAnalyticsSection } from '@/components/analytics/DoctorAnalyticsSection';
import { PatientAnalyticsSection } from '@/components/analytics/PatientAnalyticsSection';
import { AiChatbotAnalyticsSection } from '@/components/analytics/AiChatbotAnalyticsSection';
import { VoiceReminderAnalyticsSection } from '@/components/analytics/VoiceReminderAnalyticsSection';
import { WhatsappAnalyticsSection } from '@/components/analytics/WhatsappAnalyticsSection';
import { KpiListAnalyticsSection } from '@/components/analytics/KpiListAnalyticsSection';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAnalyticsDashboard } from '@/hooks/useAnalyticsDashboard';
import { formatNumberIN } from '@/utils/analyticsFormat';

const AnalyticsChart = lazy(() =>
  import('@/components/analytics/AnalyticsChart').then((mod) => ({ default: mod.AnalyticsChart }))
);

export const ReportsPage = () => {
  const {
    data: dashboard,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    dataUpdatedAt,
  } = useAnalyticsDashboard();

  const recentActivity = useMemo(() => {
    if (!dashboard) return [];
    return [
      {
        label: 'Pending Appointments',
        value: formatNumberIN(dashboard.pending_appointments),
        hint: 'Awaiting confirmation from front office',
        Icon: CalendarClock,
      },
      {
        label: 'AI Sessions Today',
        value: formatNumberIN(dashboard.ai_chat_sessions),
        hint: 'Patient interactions assisted by AI',
        Icon: Bot,
      },
      {
        label: 'Voice Calls Today',
        value: formatNumberIN(dashboard.voice_calls_today),
        hint: 'Inbound and outbound support calls',
        Icon: Phone,
      },
    ];
  }, [dashboard]);

  return (
    <div className="space-y-6">
      <DashboardHeader
        lastUpdated={dataUpdatedAt || undefined}
        isRefreshing={isFetching}
        onRefresh={() => {
          void refetch();
        }}
      />

      {isLoading ? (
        <DashboardSkeleton />
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardHeader>
            <CardTitle className="text-rose-200">Unable to load analytics dashboard.</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                void refetch();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : dashboard ? (
        <KPIGrid dashboard={dashboard} />
      ) : null}

      <RevenueAnalyticsSection />

      <AppointmentAnalyticsSection />

      <DoctorAnalyticsSection />

      <PatientAnalyticsSection />

      <AiChatbotAnalyticsSection />

      <VoiceReminderAnalyticsSection />

      <WhatsappAnalyticsSection />

      <KpiListAnalyticsSection />

      {!isLoading && !isError && dashboard ? (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
              Analytics Section
            </h2>
            {dashboard.charts.length === 0 ? (
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardContent className="pt-6">
                  <p className="text-sm text-slate-700">No analytics available.</p>
                  <p className="text-xs text-slate-500">
                    Data will appear as hospital activity increases.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6">
                {dashboard.charts.map((chart) => (
                  <Suspense
                    key={chart.name}
                    fallback={
                      <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
                    }
                  >
                    <AnalyticsChart chart={chart} />
                  </Suspense>
                ))}
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <QuickInsights dashboard={dashboard} />

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base text-slate-900">
                  <Activity className="h-4 w-4 text-cyan-600" />
                  Recent Activity Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {recentActivity.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{item.label}</p>
                      <p className="text-xs text-slate-500">{item.hint}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <item.Icon className="h-4 w-4 text-slate-500" />
                      <span className="text-lg font-bold text-slate-900">{item.value}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}
    </div>
  );
};
