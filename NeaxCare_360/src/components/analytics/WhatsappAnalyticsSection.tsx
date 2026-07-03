import { useMemo } from 'react';
import { MessageCircle, RefreshCw, Sparkles } from 'lucide-react';
import { AnalyticsPeriodBanner } from './AnalyticsPeriodBanner';
import { WhatsappKPICards } from './WhatsappKPICards';
import { WhatsappMessageTypeChart } from './WhatsappMessageTypeChart';
import { WhatsappChart } from './WhatsappChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useWhatsappAnalytics } from '@/hooks/useWhatsappAnalytics';
import { formatLabelText, formatNumberIN, formatPercent } from '@/utils/analyticsFormat';

export function WhatsappAnalyticsSection() {
  const {
    data: whatsapp,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useWhatsappAnalytics();

  const totalMessages = useMemo(() => {
    if (!whatsapp) return 0;
    return whatsapp.metrics.message_type_breakdown.reduce((sum, item) => sum + item.count, 0);
  }, [whatsapp]);

  const insights = useMemo(() => {
    if (!whatsapp) return [];
    const { metrics } = whatsapp;
    const messages: string[] = [];

    if (metrics.total_sent > 0) {
      messages.push(
        `${formatNumberIN(metrics.total_sent)} WhatsApp message${metrics.total_sent > 1 ? 's were' : ' was'} sent in the reporting period.`
      );
    } else if (totalMessages > 0) {
      messages.push(
        `${formatNumberIN(totalMessages)} message${totalMessages > 1 ? 's' : ''} recorded across message types, though delivery tracking shows zero sent.`
      );
    } else {
      messages.push('No WhatsApp messages sent in the current reporting period.');
    }

    if (metrics.total_failed > 0) {
      messages.push(
        `${formatNumberIN(metrics.total_failed)} message${metrics.total_failed > 1 ? 's' : ''} failed to deliver. Verify patient numbers and WhatsApp Business API configuration.`
      );
    }

    if (metrics.delivery_rate > 0) {
      messages.push(`Delivery rate is ${formatPercent(metrics.delivery_rate)} across all outbound messages.`);
    } else if (metrics.total_sent > 0 && metrics.total_delivered === 0) {
      messages.push('No messages have been delivered yet. Check API credentials and template approvals.');
    }

    if (metrics.read_rate > 0) {
      messages.push(`Read rate is ${formatPercent(metrics.read_rate)} — patients are engaging with delivered messages.`);
    }

    const topType = [...metrics.message_type_breakdown].sort((a, b) => b.count - a.count)[0];
    if (topType && topType.count > 0) {
      messages.push(
        `Most common message type: ${topType.type} (${formatNumberIN(topType.count)} message${topType.count > 1 ? 's' : ''}).`
      );
    }

    if (messages.length === 0) {
      messages.push('WhatsApp analytics will populate as messaging activity increases.');
    }

    return messages;
  }, [totalMessages, whatsapp]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
            WhatsApp Analytics
          </h2>
          <p className="text-xs text-slate-400">
            Message delivery, read rates, and content type distribution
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
          Refresh WhatsApp Data
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-14 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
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
            <p className="text-sm font-semibold text-rose-200">Unable to load WhatsApp analytics.</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : whatsapp ? (
        <>
          <AnalyticsPeriodBanner
            periodStart={whatsapp.period_start}
            periodEnd={whatsapp.period_end}
            accentClassName="border-green-500/20 from-green-500/10 to-emerald-500/10"
          />

          <WhatsappKPICards metrics={whatsapp.metrics} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <WhatsappMessageTypeChart data={whatsapp.metrics.message_type_breakdown} />

            {whatsapp.charts.length === 0 ? (
              <Card className="flex h-full items-center justify-center border-slate-200 bg-white shadow-sm">
                <CardContent className="pt-6 text-center">
                  <MessageCircle className="mx-auto mb-3 h-8 w-8 text-green-400/50" />
                  <p className="text-sm text-slate-600">No additional charts available.</p>
                  <p className="text-xs text-slate-400">
                    Dynamic charts will appear as WhatsApp activity grows.
                  </p>
                </CardContent>
              </Card>
            ) : (
              whatsapp.charts.map((chart) => <WhatsappChart key={chart.name} chart={chart} />)
            )}
          </div>

          {whatsapp.metrics.message_type_breakdown.length > 0 && (
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardContent className="space-y-3 pt-6">
                <p className="text-sm font-semibold text-slate-900">Message Type Summary</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {whatsapp.metrics.message_type_breakdown.map((item) => (
                    <div
                      key={item.type}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5"
                    >
                      <span className="text-xs font-medium text-slate-700">{item.type}</span>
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
                <Sparkles className="h-4 w-4 text-green-600" />
                <p className="text-sm font-semibold text-slate-900">WhatsApp Insights</p>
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
              <div className="rounded-xl bg-green-50 p-3">
                <MessageCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Module
                </p>
                <p className="text-sm font-bold text-slate-900">
                  {formatLabelText(whatsapp.module)}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </section>
  );
}
