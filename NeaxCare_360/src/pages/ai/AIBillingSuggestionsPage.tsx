import { CreditCard } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  billingKpis,
  billingSuggestions,
  revenueChartData,
  pendingPayments,
  paymentTrend,
  billingRecommendations,
  billingActivity,
} from '@/data/aiBilling';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIBillingSuggestionsPage() {
  const lastUpdated = new Date().toLocaleString();

  return (
    <AIModulePageShell
      title="AI Billing Suggestions"
      subtitle="Smart billing recommendations and revenue analytics"
      icon={CreditCard}
      lastUpdated={lastUpdated}
      quickActionLabel="Run Analysis"
      onQuickAction={() => {}}
      kpis={billingKpis}
      main={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">AI Billing Suggestions</h3>
            <div className="space-y-3">
              {billingSuggestions.map((s) => (
                <div key={s.id} className="p-4 rounded-xl border border-neutral-100 bg-neutral-50 flex justify-between items-start gap-4">
                  <div>
                    <p className="font-bold text-sm text-neutral-900">{s.patient}</p>
                    <p className="text-xs text-neutral-600 mt-1">{s.suggestion}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-black text-indigo-600">${s.amount.toLocaleString()}</p>
                    <p className="text-[10px] text-emerald-600 font-bold">{s.confidence}% confidence</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <ChartCardShell title="Revenue Analytics" subtitle="Actual vs predicted monthly revenue" variant="light" isEmpty={revenueChartData.length === 0}>
            <BarAnalyticsChart
              data={revenueChartData}
              xKey="month"
              bars={[
                { dataKey: 'revenue', name: 'Revenue', color: '#6366f1' },
                { dataKey: 'predicted', name: 'Predicted', color: '#22d3ee' },
              ]}
              variant="light"
              yTickFormatter={(v) => `$${v / 1000}k`}
            />
          </ChartCardShell>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Pending Payments</h3>
            <table className="w-full min-w-[720px] table-auto text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-neutral-500 border-b">
                  <th className="pb-2">Patient</th>
                  <th className="pb-2">Amount</th>
                  <th className="pb-2">Due</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {pendingPayments.map((p) => (
                  <tr key={p.id} className="border-b border-neutral-100">
                    <td className="py-3 font-medium">{p.patient}</td>
                    <td className="py-3">${p.amount}</td>
                    <td className="py-3 text-neutral-500">{p.dueDate}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-bold ${p.status === 'Overdue' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      }
      sidebar={
        <>
          <ChartCardShell title="Payment Trend" subtitle="Weekly collections" variant="light" isEmpty={paymentTrend.length === 0}>
            <BarAnalyticsChart
              data={paymentTrend}
              xKey="week"
              bars={[{ dataKey: 'collected', name: 'Collected', color: '#10b981' }]}
              variant="light"
              showLegend={false}
            />
          </ChartCardShell>
          <AIRecommendationPanel recommendations={billingRecommendations} />
          <AIActivityFeed items={billingActivity} title="Recent Activity" />
        </>
      }
    />
  );
}
