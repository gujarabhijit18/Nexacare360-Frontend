import { Smile } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  sentimentKpis,
  sentimentDistribution,
  satisfactionCards,
  complaintAnalytics,
  sentimentRecommendations,
  sentimentActivity,
} from '@/data/aiSentiment';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AISentimentAnalysisPage() {
  return (
    <AIModulePageShell
      title="AI Sentiment Analysis"
      subtitle="Patient sentiment tracking and satisfaction monitoring"
      icon={Smile}
      lastUpdated={new Date().toLocaleString()}
      kpis={sentimentKpis}
      main={
        <>
          <ChartCardShell title="Sentiment Distribution" subtitle="Patient feedback breakdown" variant="light" isEmpty={sentimentDistribution.length === 0}>
            <PieAnalyticsChart
              data={sentimentDistribution.map((e) => ({ name: e.name, value: e.value, color: e.color }))}
              variant="light"
              donut
            />
          </ChartCardShell>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {satisfactionCards.map((s) => (
              <div key={s.department} className="p-4 rounded-2xl border border-neutral-200 bg-white shadow-sm text-center">
                <p className="text-[10px] uppercase font-bold text-neutral-500">{s.department}</p>
                <p className="text-3xl font-black text-emerald-600 mt-1">{s.score}</p>
                <p className="text-xs text-neutral-500 capitalize">{s.trend}</p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Complaint Analytics</h3>
            <table className="w-full min-w-[720px] table-auto text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-neutral-500 border-b">
                  <th className="pb-2">Topic</th>
                  <th className="pb-2">Count</th>
                  <th className="pb-2">Sentiment</th>
                </tr>
              </thead>
              <tbody>
                {complaintAnalytics.map((c) => (
                  <tr key={c.id} className="border-b border-neutral-100">
                    <td className="py-3 font-medium">{c.topic}</td>
                    <td className="py-3">{c.count}</td>
                    <td className="py-3 capitalize">{c.sentiment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
      sidebar={
        <>
          <AIRecommendationPanel recommendations={sentimentRecommendations} />
          <AIActivityFeed items={sentimentActivity} />
        </>
      }
    />
  );
}
