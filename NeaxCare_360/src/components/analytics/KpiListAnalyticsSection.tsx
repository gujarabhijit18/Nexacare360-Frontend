import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw, Target } from 'lucide-react';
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
    return 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400';
  }
  if (normalized === 'at_risk') {
    return 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400';
  }
  return 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400';
}

function formatKpiValue(item: KpiItem): string {
  const withUnit = `${item.current_value}${item.unit ?? ''}`;
  return withUnit;
}

function formatTargetValue(item: KpiItem): string {
  return `${item.target_value}${item.unit ?? ''}`;
}

function dateLocale(lng: string) {
  if (lng.startsWith('hi')) return 'hi-IN';
  if (lng.startsWith('mr')) return 'mr-IN';
  return 'en-IN';
}

export function KpiListAnalyticsSection() {
  const { t, i18n } = useTranslation();
  const [category, setCategory] = useState<string>('all');
  const selectedCategory = category === 'all' ? undefined : category;
  const { data, isLoading, isFetching, isError, error, refetch } = useKpiList(selectedCategory);



  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-800 dark:text-neutral-200">{t('analyticsReportsPage.kpi.title')}</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t('analyticsReportsPage.kpi.description')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-9 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 text-xs text-neutral-700 dark:text-neutral-300 outline-none focus:ring-2 focus:ring-blue-500/40 shadow-sm"
          >
            {KPI_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item === 'all'
                  ? t('analyticsReportsPage.kpi.allCategories')
                  : t(`analyticsReportsPage.kpi.categories.${item}`, { defaultValue: formatLabelText(item) })}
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
            {t('analyticsReportsPage.kpi.refresh')}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800"
            />
          ))}
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-3 pt-6">
            <p className="text-sm font-semibold text-rose-200">{t('analyticsReportsPage.kpi.unableToLoad')}</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || t('analyticsReportsPage.tryAgainLater')}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              {t('analyticsReportsPage.retry')}
            </Button>
          </CardContent>
        </Card>
      ) : data && data.length > 0 ? (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.map((kpi) => (
              <Card key={kpi.id} className="border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
                <CardContent className="space-y-3 pt-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{kpi.kpi_name}</p>
                      <p className="text-xs text-neutral-400 dark:text-neutral-500">
                        {t(`analyticsReportsPage.kpi.categories.${kpi.category}`, { defaultValue: formatLabelText(kpi.category) })}
                      </p>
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
                    <div className="rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2">
                      <p className="text-[10px] uppercase text-neutral-500 dark:text-neutral-400">{t('analyticsReportsPage.kpi.current')}</p>
                      <p className="text-base font-bold text-cyan-600">{formatKpiValue(kpi)}</p>
                    </div>
                    <div className="rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2">
                      <p className="text-[10px] uppercase text-neutral-500 dark:text-neutral-400">{t('analyticsReportsPage.kpi.target')}</p>
                      <p className="text-base font-bold text-emerald-600 dark:text-emerald-400">{formatTargetValue(kpi)}</p>
                    </div>
                  </div>

                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {t('analyticsReportsPage.kpi.updated', {
                      date: new Date(kpi.updated_at).toLocaleString(dateLocale(i18n.language)),
                    })}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>


        </>
      ) : (
        <Card className="border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-50 dark:bg-indigo-900/30 p-3">
                <Target className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <p className="text-sm text-neutral-700 dark:text-neutral-300">{t('analyticsReportsPage.kpi.emptyTitle')}</p>
                <p className="text-xs text-neutral-400 dark:text-neutral-500">{t('analyticsReportsPage.kpi.emptyHint')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
