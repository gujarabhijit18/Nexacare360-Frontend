import { useMemo } from 'react';
import { Bot, RefreshCw, Sparkles } from 'lucide-react';
import { AiChatbotKPICards } from './AiChatbotKPICards';
import { AiChatbotChart } from './AiChatbotChart';
import { AnalyticsPeriodBanner } from './AnalyticsPeriodBanner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAiChatbotAnalytics } from '@/hooks/useAiChatbotAnalytics';
import { formatNumberIN, formatPercent } from '@/utils/analyticsFormat';

export function AiChatbotAnalyticsSection() {
  const {
    data: chatbot,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAiChatbotAnalytics();

  const insights = useMemo(() => {
    if (!chatbot) return [];
    const { metrics } = chatbot;
    const messages: string[] = [];

    if (metrics.total_sessions > 0) {
      messages.push(
        `AI assistant handled ${formatNumberIN(metrics.total_sessions)} session${metrics.total_sessions > 1 ? 's' : ''} in the reporting period.`
      );
    } else {
      messages.push('No AI chatbot sessions recorded in the current reporting period.');
    }

    if (metrics.active_sessions > 0) {
      messages.push(
        `${formatNumberIN(metrics.active_sessions)} session${metrics.active_sessions > 1 ? 's are' : ' is'} currently active.`
      );
    }

    if (metrics.escalated_sessions > 0) {
      messages.push(
        `${formatNumberIN(metrics.escalated_sessions)} session${metrics.escalated_sessions > 1 ? 's were' : ' was'} escalated to human staff. Review escalation triggers.`
      );
    }

    if (metrics.booking_conversions > 0) {
      messages.push(
        `AI drove ${formatNumberIN(metrics.booking_conversions)} booking conversion${metrics.booking_conversions > 1 ? 's' : ''} (${formatPercent(metrics.booking_conversion_rate)} rate).`
      );
    } else if (metrics.total_sessions > 0) {
      messages.push('No booking conversions yet. Consider optimizing appointment booking flows in the AI assistant.');
    }

    if (metrics.avg_messages_per_session > 0) {
      messages.push(
        `Average conversation depth is ${metrics.avg_messages_per_session.toFixed(1)} messages per session.`
      );
    }

    const hasChartData = chatbot.charts.some((chart) => chart.data.length > 0);
    const hasTopIntents = metrics.top_intents.length > 0;
    if (!hasChartData && !hasTopIntents) {
      messages.push('Intent analytics will populate as more patients interact with the AI chatbot.');
    }

    return messages;
  }, [chatbot]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
            AI Chatbot Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Conversation volume, intent intelligence, and booking conversion performance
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
          Refresh AI Data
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
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">Unable to load AI chatbot analytics.</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : chatbot ? (
        <>
          <AnalyticsPeriodBanner
            periodStart={chatbot.period_start}
            periodEnd={chatbot.period_end}
          />

          <AiChatbotKPICards metrics={chatbot.metrics} />

          {chatbot.charts.length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-slate-600">No AI chart data available.</p>
                <p className="text-xs text-slate-400">
                  Charts will appear as chatbot conversations increase.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {chatbot.charts.map((chart) => (
                <AiChatbotChart key={chart.name} chart={chart} />
              ))}
            </div>
          )}

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-3 pt-6">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-fuchsia-600" />
                <p className="text-sm font-semibold text-slate-900">AI Chatbot Insights</p>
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
              <div className="rounded-xl bg-fuchsia-50 p-3">
                <Bot className="h-5 w-5 text-fuchsia-600" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Module
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {chatbot.module.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </section>
  );
}
