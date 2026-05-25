import { CreditCard } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">AI Billing Suggestions</h3>
            <div className="space-y-3">
              {billingSuggestions.map((s) => (
                <div key={s.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex justify-between items-start gap-4">
                  <div>
                    <p className="font-bold text-sm text-slate-900">{s.patient}</p>
                    <p className="text-xs text-slate-600 mt-1">{s.suggestion}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-black text-indigo-600">${s.amount.toLocaleString()}</p>
                    <p className="text-[10px] text-emerald-600 font-bold">{s.confidence}% confidence</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Revenue Analytics</h3>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" fontSize={11} />
                  <YAxis fontSize={11} tickFormatter={(v) => `$${Number(v) / 1000}k`} />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="predicted" fill="#22d3ee" radius={[4, 4, 0, 0]} opacity={0.7} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Pending Payments</h3>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-slate-500 border-b">
                  <th className="pb-2">Patient</th>
                  <th className="pb-2">Amount</th>
                  <th className="pb-2">Due</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {pendingPayments.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="py-3 font-medium">{p.patient}</td>
                    <td className="py-3">${p.amount}</td>
                    <td className="py-3 text-slate-500">{p.dueDate}</td>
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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Payment Trend</h3>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paymentTrend}>
                  <XAxis dataKey="week" fontSize={10} />
                  <YAxis fontSize={10} />
                  <Bar dataKey="collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <AIRecommendationPanel recommendations={billingRecommendations} />
          <AIActivityFeed items={billingActivity} title="Recent Activity" />
        </>
      }
    />
  );
}
