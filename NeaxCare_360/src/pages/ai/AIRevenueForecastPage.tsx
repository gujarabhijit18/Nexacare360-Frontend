import { LineChart } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  revenueKpis,
  monthlyData,
  growthIndicators,
  expenseBreakdown,
  revenueRecommendations,
  revenueActivity,
} from '@/data/aiRevenue';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIRevenueForecastPage() {
  return (
    <AIModulePageShell
      title="AI Revenue Forecast"
      subtitle="Revenue prediction and monthly growth analytics"
      icon={LineChart}
      lastUpdated={new Date().toLocaleString()}
      kpis={revenueKpis}
      main={
        <>
          <RevenueForecastChart />
          <ChartCardShell title="Monthly Financials" subtitle="Revenue vs expenses" variant="light" isEmpty={monthlyData.length === 0}>
            <BarAnalyticsChart
              data={monthlyData}
              xKey="month"
              bars={[
                { dataKey: 'revenue', name: 'Revenue', color: '#6366f1' },
                { dataKey: 'expenses', name: 'Expenses', color: '#f43f5e' },
              ]}
              variant="light"
              yTickFormatter={(v) => `$${v / 1000}k`}
            />
          </ChartCardShell>
          <div className="flex flex-wrap gap-3">
            {growthIndicators.map((g) => (
              <div key={g.label} className="px-4 py-2 rounded-xl border border-neutral-200 bg-white">
                <p className="text-[10px] uppercase font-bold text-neutral-500">{g.label}</p>
                <p className={`text-lg font-black ${g.positive ? 'text-emerald-600' : 'text-rose-600'}`}>{g.value}</p>
              </div>
            ))}
          </div>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Expense Breakdown</h3>
            <ul className="space-y-2">
              {expenseBreakdown.map((e) => (
                <li key={e.category} className="flex justify-between text-sm">
                  <span>{e.category}</span>
                  <span className="font-bold">${(e.amount / 1000).toFixed(0)}k</span>
                </li>
              ))}
            </ul>
          </div>
          <AIRecommendationPanel recommendations={revenueRecommendations} />
          <AIActivityFeed items={revenueActivity} />
        </>
      }
    />
  );
}
