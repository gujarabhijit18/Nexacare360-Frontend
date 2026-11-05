import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { AnalyticsDashboard } from '@/types/analytics';

interface QuickInsightsProps {
  dashboard: AnalyticsDashboard;
}

export function QuickInsights({ dashboard }: QuickInsightsProps) {
  const { t } = useTranslation();
  const insights = useMemo(() => {
    const messages: string[] = [];

    if (dashboard.pending_appointments > 20) {
      messages.push(t('analyticsReportsPage.insights.highPending'));
    }

    if (dashboard.appointments_today === 0) {
      messages.push(t('analyticsReportsPage.insights.noAppointments'));
    }

    if (dashboard.ai_chat_sessions > 0) {
      messages.push(t('analyticsReportsPage.insights.aiHandled', { count: dashboard.ai_chat_sessions }));
    }

    if (dashboard.voice_calls_today === 0) {
      messages.push(t('analyticsReportsPage.insights.noVoiceCalls'));
    }

    if (messages.length === 0) {
      messages.push(t('analyticsReportsPage.insights.stable'));
    }

    return messages;
  }, [dashboard, t]);

  return (
    <Card className="border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base text-neutral-900 dark:text-neutral-100">
          <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          {t('analyticsReportsPage.insights.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {insights.map((insight) => (
          <p
            key={insight}
            className="rounded-lg border border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-700 dark:text-neutral-300"
          >
            {insight}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}
