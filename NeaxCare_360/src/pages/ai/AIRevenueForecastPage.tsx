import { LineChart } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Monthly Financials</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" fontSize={11} />
                  <YAxis fontSize={11} tickFormatter={(v) => `$${Number(v) / 1000}k`} />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} opacity={0.7} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {growthIndicators.map((g) => (
              <div key={g.label} className="px-4 py-2 rounded-xl border border-slate-200 bg-white">
                <p className="text-[10px] uppercase font-bold text-slate-500">{g.label}</p>
                <p className={`text-lg font-black ${g.positive ? 'text-emerald-600' : 'text-rose-600'}`}>{g.value}</p>
              </div>
            ))}
          </div>
        </>
      }
      sidebar={
        <>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Expense Breakdown</h3>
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
