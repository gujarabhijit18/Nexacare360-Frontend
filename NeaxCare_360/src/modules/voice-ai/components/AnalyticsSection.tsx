import { AlertCircle, Phone, PhoneCall, PhoneIncoming, PhoneForwarded, PhoneOff, Clock, HelpCircle, ShieldAlert } from 'lucide-react';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { StatCard } from '@/components/cards/StatCard';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { AnalyticsDateRange, VoiceAnalyticsSummaryApiResponse } from '../types';
import { API_LANGUAGE_CODES } from '../types';
import { AnalyticsSkeleton } from './VoiceAISkeletons';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface AnalyticsSectionProps {
  data: VoiceAnalyticsSummaryApiResponse | null;
  range: AnalyticsDateRange;
  onRangeChange: (range: AnalyticsDateRange) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const RANGE_OPTIONS: Array<{ id: AnalyticsDateRange; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 Days' },
  { id: '30d', label: '30 Days' },
  { id: '90d', label: '90 Days' },
];

function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0s';
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function AnalyticsSection({
  data,
  range,
  onRangeChange,
  loading,
  error,
  onRetry,
}: AnalyticsSectionProps) {
  if (loading) return <AnalyticsSkeleton />;
  const kpis = [
    {
      id: 'total_calls',
      label: 'Total Calls',
      value: (data?.total_calls ?? 0).toLocaleString(),
      icon: Phone,
      color: 'indigo',
    },
    {
      id: 'completed_calls',
      label: 'Completed Calls',
      value: (data?.completed_calls ?? 0).toLocaleString(),
      icon: PhoneIncoming,
      color: 'emerald',
    },
    {
      id: 'booking_success',
      label: 'Booking Success',
      value: (data?.booking_success ?? 0).toLocaleString(),
      icon: PhoneCall,
      color: 'cyan',
    },
    {
      id: 'transfer_count',
      label: 'Transferred Calls',
      value: (data?.transfer_count ?? 0).toLocaleString(),
      icon: PhoneForwarded,
      color: 'amber',
    },
    {
      id: 'avg_duration',
      label: 'Avg Duration',
      value: formatDuration(data?.avg_duration_seconds ?? 0),
      icon: Clock,
      color: 'purple',
    },
    {
      id: 'faq_success',
      label: 'FAQ Success',
      value: (data?.faq_success ?? 0).toLocaleString(),
      icon: HelpCircle,
      color: 'blue',
    },
    {
      id: 'ai_fallback',
      label: 'AI Fallback',
      value: (data?.ai_fallback ?? 0).toLocaleString(),
      icon: ShieldAlert,
      color: 'orange',
    },
    {
      id: 'failed_calls',
      label: 'Failed Calls',
      value: (data?.failed_calls ?? 0).toLocaleString(),
      icon: PhoneOff,
      color: 'rose',
    },
  ];

  // Language Distribution
  const languageDistribution = (() => {
    if (!data?.language_distribution) return [];
    if (Array.isArray(data.language_distribution)) {
      return data.language_distribution.map((item) => {
        const langKey = item.language || item.name || 'en';
        return {
          name: API_LANGUAGE_CODES[langKey] || langKey,
          value: Number(item.count ?? item.value ?? 0),
        };
      });
    }
    return Object.entries(data.language_distribution).map(([lang, count]) => ({
      name: API_LANGUAGE_CODES[lang] || lang,
      value: Number(count) || 0,
    }));
  })();

  // Call Outcomes
  const callOutcomes = [
    { name: 'Completed', value: data?.completed_calls ?? 0, color: '#10b981' },
    { name: 'Transferred', value: data?.transfer_count ?? 0, color: '#06b6d4' },
    { name: 'AI Fallback', value: data?.ai_fallback ?? 0, color: '#f59e0b' },
    { name: 'Failed', value: data?.failed_calls ?? 0, color: '#ef4444' },
  ].filter((i) => i.value > 0);

  // Fallback if outcome values are all 0
  const outcomeData = callOutcomes.length > 0 ? callOutcomes : [
    { name: 'Completed', value: 0, color: '#10b981' },
  ];

  // Provider Breakdown
  const totalCalls = data?.total_calls || 1;
  const twilioCalls = data?.twilio_calls ?? 0;
  const exotelCalls = data?.exotel_calls ?? 0;
  const twilioPct = Math.round((twilioCalls / totalCalls) * 100);
  const exotelPct = Math.round((exotelCalls / totalCalls) * 100);

  return (
    <section className="space-y-4 isolate overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">Voice AI Analytics</h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            Real-time call summary, conversion metrics, language mix, and provider breakdown.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Analytics date range">
          {RANGE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => onRangeChange(option.id)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500',
                range === option.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span className="flex-1">{error}</span>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="border-red-200 text-red-700 hover:bg-red-100 shrink-0"
            >
              Retry
            </Button>
          )}
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {kpis.map((kpi) => (
          <StatCard
            key={kpi.id}
            title={kpi.label}
            value={kpi.value}
            icon={kpi.icon}
            color={kpi.color as any}
          />
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <ChartCardShell
          title="Call Outcome Breakdown"
          subtitle="Distribution of completed, transferred, fallback, and failed calls"
          height="large"
          className="min-h-0"
        >
          <PieAnalyticsChart data={outcomeData} donut showLegend />
        </ChartCardShell>

        <ChartCardShell
          title="Language Distribution"
          subtitle="Caller preferred languages mix"
          height="large"
          className="min-h-0"
        >
          <PieAnalyticsChart
            data={languageDistribution.length > 0 ? languageDistribution : [{ name: 'No Data', value: 1 }]}
            donut
            showLegend
          />
        </ChartCardShell>
      </div>

      {/* Telephony Provider Breakdown */}
      <ChartCardShell title="Telephony Provider Performance" subtitle="Volume and success rates by telephony integration" className="!h-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-2">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="font-bold text-neutral-900 dark:text-neutral-100 text-sm">Twilio Integration</span>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 px-2 py-0.5 rounded-full self-start sm:self-auto w-fit">
                {data?.twilio_success_rate ?? 0}% Success Rate
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
              <span>Total Volume</span>
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">{twilioCalls.toLocaleString()} calls ({twilioPct}%)</span>
            </div>
            <div className="h-2 rounded-full bg-neutral-200 overflow-hidden">
              <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${Math.min(100, twilioPct)}%` }} />
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="font-bold text-neutral-900 dark:text-neutral-100 text-sm">Exotel Integration</span>
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 px-2 py-0.5 rounded-full self-start sm:self-auto w-fit">
                {data?.exotel_success_rate ?? 0}% Success Rate
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
              <span>Total Volume</span>
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">{exotelCalls.toLocaleString()} calls ({exotelPct}%)</span>
            </div>
            <div className="h-2 rounded-full bg-neutral-200 overflow-hidden">
              <div className="h-full rounded-full bg-cyan-600 transition-all" style={{ width: `${Math.min(100, exotelPct)}%` }} />
            </div>
          </div>
        </div>
      </ChartCardShell>
    </section>
  );
}

