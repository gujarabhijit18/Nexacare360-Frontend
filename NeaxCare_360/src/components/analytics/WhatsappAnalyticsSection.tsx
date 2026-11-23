
import { useTranslation } from 'react-i18next';
import { MessageCircle, RefreshCw } from 'lucide-react';
import { AnalyticsPeriodBanner } from './AnalyticsPeriodBanner';
import { WhatsappKPICards } from './WhatsappKPICards';
import { WhatsappMessageTypeChart } from './WhatsappMessageTypeChart';
import { WhatsappChart } from './WhatsappChart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useWhatsappAnalytics } from '@/hooks/useWhatsappAnalytics';
import { formatLabelText, formatNumberIN } from '@/utils/analyticsFormat';

export function WhatsappAnalyticsSection() {
  const { t } = useTranslation();
  const {
    data: whatsapp,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useWhatsappAnalytics();





  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-800 dark:text-neutral-200">
            {t('analyticsReportsPage.whatsapp.title')}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t('analyticsReportsPage.whatsapp.description')}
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
          {t('analyticsReportsPage.whatsapp.refresh')}
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="h-14 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-32 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800"
              />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800" />
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">{t('analyticsReportsPage.whatsapp.unableToLoad')}</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || t('analyticsReportsPage.tryAgainLater')}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              {t('analyticsReportsPage.retry')}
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
            <WhatsappMessageTypeChart data={whatsapp.metrics?.message_type_breakdown ?? []} />

            {(whatsapp.charts ?? []).length === 0 ? (
              <Card className="flex h-full items-center justify-center border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
                <CardContent className="pt-6 text-center">
                  <MessageCircle className="mx-auto mb-3 h-8 w-8 text-green-400/50" />
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">{t('analyticsReportsPage.whatsapp.noAdditionalCharts')}</p>
                  <p className="text-xs text-neutral-400 dark:text-neutral-500">
                    {t('analyticsReportsPage.whatsapp.chartsWillAppear')}
                  </p>
                </CardContent>
              </Card>
            ) : (
              (whatsapp.charts ?? []).map((chart) => <WhatsappChart key={chart.name} chart={chart} />)
            )}
          </div>

          {(whatsapp.metrics?.message_type_breakdown ?? []).length > 0 && (
            <Card className="border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
              <CardContent className="space-y-3 pt-6">
                <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">{t('analyticsReportsPage.whatsapp.messageTypeSummary')}</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {whatsapp.metrics.message_type_breakdown.map((item) => (
                    <div
                      key={item.type}
                      className="flex items-center justify-between rounded-xl border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2.5"
                    >
                      <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">{item.type}</span>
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
              <div className="rounded-xl bg-green-50 dark:bg-green-900/30 p-3">
                <MessageCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
                  {t('analyticsReportsPage.module')}
                </p>
                <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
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
