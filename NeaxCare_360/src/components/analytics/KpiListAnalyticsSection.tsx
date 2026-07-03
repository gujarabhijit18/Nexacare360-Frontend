import { useMemo, useState } from 'react';
import { RefreshCw, Target, TrendingUp } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useKpiList } from '@/hooks/useKpiList';
import type { KpiItem } from '@/types/analytics';
import { formatLabelText } from '@/utils/analyticsFormat';

const KPI_CATEGORIES = [
  'all',
  'appointments',
  'ai_chat',
  'revenue',
  'patients',
  'doctors',
  'voice_reminder',
  'whatsapp',
] as const;

function getStatusClasses(status: string) {
  const normalized = status.toLowerCase();
  if (normalized === 'on_track') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (normalized === 'at_risk') {
    return 'border-amber-200 bg-amber-50 text-amber-700';
  }
  return 'border-rose-200 bg-rose-50 text-rose-700';
}

function formatKpiValue(item: KpiItem): string {
  const withUnit = `${item.current_value}${item.unit ?? ''}`;
  return withUnit;
}

function formatTargetValue(item: KpiItem): string {
  return `${item.target_value}${item.unit ?? ''}`;
}

export function KpiListAnalyticsSection() {
  const [category, setCategory] = useState<string>('all');
  const selectedCategory = category === 'all' ? undefined : category;
  const { data, isLoading, isFetching, isError, error, refetch } = useKpiList(selectedCategory);

  const insights = useMemo(() => {
    if (!data || data.length === 0) return [];
    const onTrack = data.filter((kpi) => kpi.status.toLowerCase() === 'on_track').length;
    const atRisk = data.filter((kpi) => kpi.status.toLowerCase() === 'at_risk').length;
    const offTrack = data.length - onTrack - atRisk;
    const highestGap = [...data].sort(
      (a, b) => b.target_value - b.current_value - (a.target_value - a.current_value)
    )[0];

    const messages: string[] = [
      `${onTrack}/${data.length} KPIs are currently on track.`,
    ];

    if (atRisk > 0) messages.push(`${atRisk} KPI${atRisk > 1 ? 's are' : ' is'} at risk.`);
    if (offTrack > 0) messages.push(`${offTrack} KPI${offTrack > 1 ? 's are' : ' is'} off track.`);
    if (highestGap) {
      messages.push(
        `Largest KPI gap: ${highestGap.kpi_name} (${formatKpiValue(highestGap)} vs target ${formatTargetValue(highestGap)}).`
      );
    }
    return messages;
  }, [data]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-300">KPI List</h2>
          <p className="text-xs text-slate-400">
            Cross-module performance indicators with status tracking
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none focus:ring-2 focus:ring-blue-500/40 shadow-sm"
          >
            {KPI_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item === 'all' ? 'All Categories' : formatLabelText(item)}
              </option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh KPI
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-3 pt-6">
            <p className="text-sm font-semibold text-rose-200">Unable to load KPI list.</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || 'Please try again later.'}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : data && data.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.map((kpi) => (
              <Card key={kpi.id} className="border-slate-200 bg-white shadow-sm">
                <CardContent className="space-y-3 pt-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{kpi.kpi_name}</p>
                      <p className="text-xs text-slate-400">{formatLabelText(kpi.category)}</p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusClasses(
                        kpi.status
                      )}`}
                    >
                      {formatLabelText(kpi.status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                      <p className="text-[10px] uppercase text-slate-500">Current</p>
                      <p className="text-base font-bold text-cyan-600">{formatKpiValue(kpi)}</p>
                    </div>
                    <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                      <p className="text-[10px] uppercase text-slate-500">Target</p>
                      <p className="text-base font-bold text-emerald-600">{formatTargetValue(kpi)}</p>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Updated: {new Date(kpi.updated_at).toLocaleString('en-IN')}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardContent className="space-y-2 pt-6">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-600" />
                <p className="text-sm font-semibold text-slate-900">KPI Insights</p>
              </div>
              {insights.map((item) => (
                <p
                  key={item}
                  className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                >
                  {item}
                </p>
              ))}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-50 p-3">
                <Target className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <p className="text-sm text-slate-700">No KPIs available for this category.</p>
                <p className="text-xs text-slate-400">Try switching category or refresh data.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
