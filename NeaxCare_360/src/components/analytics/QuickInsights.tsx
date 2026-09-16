import { useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { AnalyticsDashboard } from '@/types/analytics';

interface QuickInsightsProps {
  dashboard: AnalyticsDashboard;
}

export function QuickInsights({ dashboard }: QuickInsightsProps) {
  const insights = useMemo(() => {
    const messages: string[] = [];

    if (dashboard.pending_appointments > 20) {
      messages.push('High pending appointments detected. Consider assigning additional reception staff.');
    }

    if (dashboard.appointments_today === 0) {
      messages.push('No appointments scheduled today.');
    }

    if (dashboard.ai_chat_sessions > 0) {
      messages.push(`AI Assistant handled ${dashboard.ai_chat_sessions} patient conversation${dashboard.ai_chat_sessions > 1 ? 's' : ''} today.`);
    }

    if (dashboard.voice_calls_today === 0) {
      messages.push('No voice calls recorded today.');
    }

    if (messages.length === 0) {
      messages.push('Hospital operations are stable with no immediate action alerts.');
    }

    return messages;
  }, [dashboard]);

  return (
    <Card className="border-neutral-200 bg-white shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base text-neutral-900">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          Quick Hospital Statistics
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {insights.map((insight) => (
          <p
            key={insight}
            className="rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-sm text-neutral-700"
          >
            {insight}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}
