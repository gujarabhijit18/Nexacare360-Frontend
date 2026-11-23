
import { useTranslation } from 'react-i18next';
import { PhoneCall, RefreshCw } from 'lucide-react';
import { AnalyticsPeriodBanner } from './AnalyticsPeriodBanner';
import { VoiceReminderKPICards } from './VoiceReminderKPICards';
import { VoiceReminderChart } from './VoiceReminderChart';
import { VoiceReminderLanguageChart } from './VoiceReminderLanguageChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useVoiceReminderAnalytics } from '@/hooks/useVoiceReminderAnalytics';
import { formatLabelText, formatNumberIN } from '@/utils/analyticsFormat';

export function VoiceReminderAnalyticsSection() {
  const { t } = useTranslation();
  const {
    data: voice,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useVoiceReminderAnalytics();



  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-800 dark:text-neutral-200">
            {t('analyticsReportsPage.voice.title')}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t('analyticsReportsPage.voice.description')}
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
          {t('analyticsReportsPage.voice.refresh')}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-14 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="h-96 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800" />
            <div className="h-96 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800" />
          </div>
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">{t('analyticsReportsPage.voice.unableToLoad')}</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || t('analyticsReportsPage.tryAgainLater')}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              {t('analyticsReportsPage.retry')}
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
            {(voice.charts ?? []).length === 0 ? (
              <Card className="xl:col-span-2">
                <CardContent className="pt-6">
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">{t('analyticsReportsPage.voice.noStatusChart')}</p>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500">
                    {t('analyticsReportsPage.voice.chartsWillAppear')}
                  </p>
                </CardContent>
              </Card>
            ) : (
              (voice.charts ?? []).map((chart) => (
                <VoiceReminderChart key={chart.name} chart={chart} />
              ))
            )}
            <VoiceReminderLanguageChart data={voice.metrics?.language_breakdown ?? []} />
          </div>

          {(voice.metrics?.status_breakdown ?? []).length > 0 && (
            <Card className="border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <CardContent className="space-y-3 pt-6">
                <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{t('analyticsReportsPage.voice.callStatusSummary')}</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {voice.metrics.status_breakdown.map((item) => (
                    <div
                      key={item.status}
                      className="flex items-center justify-between rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2.5"
                    >
                      <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                        {formatLabelText(item.status)}
                      </span>
                      <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                        {formatNumberIN(item.count)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}



          <Card className="border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
            <CardContent className="flex items-center gap-3 pt-6">
              <div className="rounded-xl bg-sky-50 dark:bg-sky-900/30 p-3">
                <PhoneCall className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
                  {t('analyticsReportsPage.module')}
                </p>
                <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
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
