import { Lightbulb, TrendingUp } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { AreaAnalyticsChart } from '@/components/charts/AreaAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { roleInsights, roleRecommendations } from '@/data/aiInsights';
import { occupancyForecast } from '@/data/forecast';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const adminInsights = roleInsights.admin;
const adminRecs = roleRecommendations.admin;

export function AIDashboardInsightsPage() {
  const kpis = [
    { title: 'Active Insights', value: adminInsights.length, trend: 'Updated live', icon: Lightbulb, color: 'indigo' as const },
    { title: 'Avg Confidence', value: '88%', trend: 'AI model', icon: TrendingUp, color: 'emerald' as const },
    { title: 'High Priority', value: 2, trend: 'Action required', icon: Lightbulb, color: 'rose' as const },
    { title: 'Departments', value: 6, trend: 'Monitored', icon: Lightbulb, color: 'blue' as const },
    { title: 'Recommendations', value: adminRecs.length, trend: 'Pending review', icon: Lightbulb, color: 'purple' as const },
  ];

  return (
    <AIModulePageShell
      title="AI Dashboard Insights"
      subtitle="AI-generated hospital insights and smart recommendations"
      icon={Lightbulb}
      lastUpdated={new Date().toLocaleString()}
      kpis={kpis}
      main={
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {adminInsights.map((ins) => (
              <AIInsightCard
                key={ins.id}
                title={ins.title}
                description={ins.description}
                confidence={ins.confidence}
                trend={ins.trend}
              />
            ))}
          </div>
          <ChartCardShell title="Occupancy Trend" subtitle="AI-predicted bed occupancy" variant="light" isEmpty={occupancyForecast.length === 0}>
            <AreaAnalyticsChart
              data={occupancyForecast}
              xKey="day"
              areas={[{ dataKey: 'predicted', name: 'Predicted', color: '#6366f1' }]}
              variant="light"
              gradientIdPrefix="insights"
            />
          </ChartCardShell>
        </>
      }
      sidebar={<AIRecommendationPanel recommendations={adminRecs} />}
    />
  );
}
