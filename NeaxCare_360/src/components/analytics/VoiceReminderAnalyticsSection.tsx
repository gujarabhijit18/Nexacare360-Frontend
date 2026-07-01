import { useMemo } from 'react';
import { PhoneCall, RefreshCw, Sparkles } from 'lucide-react';
import { AnalyticsPeriodBanner } from './AnalyticsPeriodBanner';
import { VoiceReminderKPICards } from './VoiceReminderKPICards';
import { VoiceReminderChart } from './VoiceReminderChart';
import { VoiceReminderLanguageChart } from './VoiceReminderLanguageChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useVoiceReminderAnalytics } from '@/hooks/useVoiceReminderAnalytics';
import { formatLabelText, formatNumberIN, formatPercent } from '@/utils/analyticsFormat';

export function VoiceReminderAnalyticsSection() {
  const {
    data: voice,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useVoiceReminderAnalytics();

  const insights = useMemo(() => {
    if (!voice) return [];
    const { metrics } = voice;
    const messages: string[] = [];

    if (metrics.total_calls > 0) {
      messages.push(
        `${formatNumberIN(metrics.total_calls)} voice reminder call${metrics.total_calls > 1 ? 's were' : ' was'} initiated in the reporting period.`
      );
    } else {
      messages.push('No voice reminder calls recorded in the current reporting period.');
    }

    if (metrics.pending_calls > 0) {
      const pendingRate = metrics.total_calls > 0
        ? Math.round((metrics.pending_calls / metrics.total_calls) * 100)
        : 0;
      messages.push(
        `${formatNumberIN(metrics.pending_calls)} call${metrics.pending_calls > 1 ? 's are' : ' is'} pending (${pendingRate}%). Monitor the outbound dialer queue.`
      );
    }

    if (metrics.failed_calls > 0) {
      messages.push(
        `${formatNumberIN(metrics.failed_calls)} call${metrics.failed_calls > 1 ? 's' : ''} failed. Review patient numbers and telecom connectivity.`
      );
    }

    if (metrics.completed_calls > 0 && metrics.total_calls > 0) {
      const rate = (metrics.completed_calls / metrics.total_calls) * 100;
      messages.push(`Call completion rate is ${formatPercent(rate)} across all reminders.`);
    }

    const calling = metrics.status_breakdown.find(
      (item) => item.status.toLowerCase() === 'calling'
    );
    if (calling && calling.count > 0) {
      messages.push(
        `${formatNumberIN(calling.count)} call${calling.count > 1 ? 's are' : ' is'} currently in progress.`
      );
    }

    if (metrics.language_breakdown.length === 1) {
      const lang = metrics.language_breakdown[0];
      messages.push(
        `All ${formatNumberIN(lang.count)} calls used ${lang.language.toUpperCase()} language prompts.`
      );
    }

    if (messages.length === 0) {
      messages.push('Voice reminder analytics will populate as outbound calls are triggered.');
    }

    return messages;
  }, [voice]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
            Voice Reminder Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Outbound call performance, status tracking, and language distribution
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
          Refresh Voice Data
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-14 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
            <div className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
          </div>
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">Unable to load voice reminder analytics.</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : voice ? (
        <>
          <AnalyticsPeriodBanner
            periodStart={voice.period_start}
            periodEnd={voice.period_end}
            accentClassName="border-sky-500/20 from-sky-500/10 to-cyan-500/10"
          />

          <VoiceReminderKPICards metrics={voice.metrics} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            {voice.charts.length === 0 ? (
              <Card className="xl:col-span-2">
                <CardContent className="pt-6">
                  <p className="text-sm text-slate-600">No call status chart data available.</p>
                  <p className="text-xs text-slate-400">
                    Charts will appear as voice reminder calls are processed.
                  </p>
                </CardContent>
              </Card>
            ) : (
              voice.charts.map((chart) => (
                <VoiceReminderChart key={chart.name} chart={chart} />
              ))
            )}
            <VoiceReminderLanguageChart data={voice.metrics.language_breakdown} />
          </div>

          {voice.metrics.status_breakdown.length > 0 && (
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardContent className="space-y-3 pt-6">
                <p className="text-sm font-semibold text-slate-900">Call Status Summary</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {voice.metrics.status_breakdown.map((item) => (
                    <div
                      key={item.status}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5"
                    >
                      <span className="text-xs font-medium text-slate-700">
                        {formatLabelText(item.status)}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {formatNumberIN(item.count)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-3 pt-6">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-sky-600" />
                <p className="text-sm font-semibold text-slate-900">Voice Reminder Insights</p>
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

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="flex items-center gap-3 pt-6">
              <div className="rounded-xl bg-sky-50 p-3">
                <PhoneCall className="h-5 w-5 text-sky-600" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Module
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {formatLabelText(voice.module)}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </section>
  );
}
