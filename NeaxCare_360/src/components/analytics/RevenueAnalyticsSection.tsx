import { useMemo, useState } from 'react';
import { RefreshCw, TrendingUp } from 'lucide-react';
import { AnalyticsDateFilter } from './AnalyticsDateFilter';
import { RevenueKPICards } from './RevenueKPICards';
import { RevenueDailyChart } from './RevenueDailyChart';
import { PaymentMethodChart } from './PaymentMethodChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useRevenueAnalytics } from '@/hooks/useRevenueAnalytics';
import type { RevenueDateRange } from '@/types/analytics';
import { formatCurrencyINR, getCurrentMonthRange } from '@/utils/analyticsFormat';

export function RevenueAnalyticsSection() {
  const defaultRange = useMemo(() => getCurrentMonthRange(), []);
  const [draftRange, setDraftRange] = useState<RevenueDateRange>(defaultRange);
  const [appliedRange, setAppliedRange] = useState<RevenueDateRange>(defaultRange);

  const {
    data: revenue,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useRevenueAnalytics(appliedRange);

  const insights = useMemo(() => {
    if (!revenue) return [];
    const messages: string[] = [];

    if (revenue.pending_amount > 0) {
      messages.push(
        `${formatCurrencyINR(revenue.pending_amount, 2)} is still pending collection. Prioritize billing follow-ups.`
      );
    }

    const peakDay = [...revenue.daily_revenue].sort((a, b) => b.value - a.value)[0];
    if (peakDay && peakDay.value > 0) {
      messages.push(
        `Highest billing day: ${peakDay.label} with ${formatCurrencyINR(peakDay.value)} recorded.`
      );
    }

    if (revenue.total_revenue > 0 && revenue.paid_amount / revenue.total_revenue >= 0.9) {
      messages.push('Strong collection performance — over 90% of billed revenue has been collected.');
    }

    if (messages.length === 0) {
      messages.push('Revenue activity is low for the selected period. Expand the date range to see more trends.');
    }

    return messages;
  }, [revenue]);

  return (
    <section className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">
              Revenue Analytics
            </h2>
            <p className="text-xs text-slate-400">
              Billing, collections, and payment channel insights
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
            Refresh Revenue
          </Button>
        </div>

        <AnalyticsDateFilter
          label="Revenue Period"
          value={draftRange}
          onChange={setDraftRange}
          onApply={() => setAppliedRange(draftRange)}
          isApplying={isFetching}
        />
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
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">Unable to load revenue analytics.</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : revenue ? (
        <>
          <RevenueKPICards revenue={revenue} />

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="xl:col-span-2">
              <RevenueDailyChart data={revenue.daily_revenue} />
            </div>
            <PaymentMethodChart data={revenue.payment_method_breakdown} />
          </div>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-3 pt-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
                <p className="text-sm font-semibold text-slate-900">Revenue Insights</p>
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
