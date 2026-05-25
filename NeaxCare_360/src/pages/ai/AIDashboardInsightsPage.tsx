import { Lightbulb, TrendingUp } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { roleInsights, roleRecommendations } from '@/data/aiInsights';
import { occupancyForecast } from '@/data/forecast';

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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Occupancy Trend</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={occupancyForecast}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Area type="monotone" dataKey="predicted" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      }
      sidebar={<AIRecommendationPanel recommendations={adminRecs} />}
    />
  );
}
