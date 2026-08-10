import { TrendingDown, TrendingUp } from 'lucide-react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { cn } from '@/lib/utils';
import type { AnalyticsDateRange, VoiceAnalyticsData } from '../types';
import { AnalyticsSkeleton } from './VoiceAISkeletons';

interface AnalyticsSectionProps {
  data: VoiceAnalyticsData;
  range: AnalyticsDateRange;
  onRangeChange: (range: AnalyticsDateRange) => void;
  loading?: boolean;
}

const RANGE_OPTIONS: Array<{ id: AnalyticsDateRange; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
  { id: 'custom', label: 'Custom Range' },
];

export function AnalyticsSection({ data, range, onRangeChange, loading }: AnalyticsSectionProps) {
  if (loading) return <AnalyticsSkeleton />;

  return (
    <section className="space-y-4 isolate overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Voice AI Analytics</h3>
          <p className="text-sm text-slate-500">
            Call volume, booking conversion, language mix, and outcome trends.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Analytics date range">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onRangeChange(option.id)}
              className={cn(
                'rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                range === option.id
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-600 border-slate-200'
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {data.kpis.map((kpi) => (
          <div
            key={kpi.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500">{kpi.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{kpi.value}</p>
            {kpi.trend ? (
              <p
                className={cn(
                  'mt-1 text-xs font-semibold inline-flex items-center gap-1',
                  kpi.trendUp ? 'text-emerald-600' : 'text-rose-600'
                )}
              >
                {kpi.trendUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                <span>{kpi.trend}</span>
                <span className="sr-only">{kpi.trendUp ? 'up' : 'down'}</span>
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-400">{kpi.hint}</p>
            )}
          </div>
        ))}
      </div>

      {/* Flat 2x2 grid — never nest pie charts in an unbounded flex column (ResponsiveContainer overflow). */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <ChartCardShell
          title="Calls Over Time"
          subtitle="Inbound hospital Voice AI traffic"
          height="large"
          className="min-h-0"
        >
          <AreaAnalyticsChart
            data={data.callsOverTime}
            xKey="day"
            areas={[
              { dataKey: 'calls', name: 'Total calls', color: '#6366f1' },
              { dataKey: 'completed', name: 'Completed', color: '#10b981' },
            ]}
          />
        </ChartCardShell>

        <ChartCardShell
          title="Booking Conversion"
          subtitle="Successful appointment bookings"
          height="large"
          className="min-h-0"
        >
          <BarAnalyticsChart
            data={data.bookingConversion}
            xKey="day"
            bars={[
              { dataKey: 'attempts', name: 'Attempts', color: '#94a3b8' },
              { dataKey: 'bookings', name: 'Bookings', color: '#06b6d4' },
            ]}
          />
        </ChartCardShell>

        <ChartCardShell
          title="Language Distribution"
          subtitle="Caller language mix"
          height="large"
          className="min-h-0"
        >
          <PieAnalyticsChart data={data.languageDistribution} donut showLegend />
        </ChartCardShell>

        <ChartCardShell
          title="Call Outcome"
          subtitle="Completed, transferred, fallback, failed"
          height="large"
          className="min-h-0"
        >
          <PieAnalyticsChart data={data.callOutcomes} donut showLegend />
        </ChartCardShell>
      </div>

      <ChartCardShell title="Provider Breakdown" subtitle="Calls by telephony provider" className="!h-auto">
        <div className="space-y-3 py-2 h-auto min-h-0">
          {data.providerBreakdown.map((item) => (
            <div key={item.provider}>
              <div className="flex items-center justify-between text-sm mb-1.5">
                <span className="font-semibold text-slate-800">{item.provider}</span>
                <span className="text-slate-500">
                  {item.calls.toLocaleString()} · {item.percentage}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-500"
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </ChartCardShell>
    </section>
  );
}
