
import { useTranslation } from 'react-i18next';
import { Bot, RefreshCw } from 'lucide-react';
import { AiChatbotKPICards } from './AiChatbotKPICards';
import { AiChatbotChart } from './AiChatbotChart';
import { AnalyticsPeriodBanner } from './AnalyticsPeriodBanner';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAiChatbotAnalytics } from '@/hooks/useAiChatbotAnalytics';


export function AiChatbotAnalyticsSection() {
  const { t } = useTranslation();
  const {
    data: chatbot,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAiChatbotAnalytics();



  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-800 dark:text-neutral-200">
            {t('analyticsReportsPage.aiChatbot.title')}
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {t('analyticsReportsPage.aiChatbot.description')}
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
          {t('analyticsReportsPage.aiChatbot.refresh')}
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
          <div className="h-80 animate-pulse rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-800" />
        </div>
      ) : isError ? (
        <Card className="border-rose-500/30 bg-rose-500/10">
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm font-semibold text-rose-200">{t('analyticsReportsPage.aiChatbot.unableToLoad')}</p>
            <p className="text-sm text-rose-100/90">
              {(error as Error)?.message || t('analyticsReportsPage.tryAgainLater')}
            </p>
            <Button type="button" variant="secondary" onClick={() => void refetch()}>
              <RefreshCw className="h-4 w-4" />
              {t('analyticsReportsPage.retry')}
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

          {(chatbot.charts ?? []).length === 0 ? (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-neutral-600 dark:text-neutral-400">{t('analyticsReportsPage.aiChatbot.noChartData')}</p>
                <p className="text-xs text-neutral-400 dark:text-neutral-500">
                  {t('analyticsReportsPage.aiChatbot.chartsWillAppear')}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-6">
              {(chatbot.charts ?? []).map((chart) => (
                <AiChatbotChart key={chart.name} chart={chart} />
              ))}
            </div>
          )}



          <Card className="border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
            <CardContent className="flex items-center gap-3 pt-6">
              <div className="rounded-xl bg-fuchsia-50 dark:bg-fuchsia-900/30 p-3">
                <Bot className="h-5 w-5 text-fuchsia-600 dark:text-fuchsia-400" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
                  {t('analyticsReportsPage.module')}
                </p>
                <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  {(chatbot.module || 'ai_chatbot').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </p>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </section>
  );
}
