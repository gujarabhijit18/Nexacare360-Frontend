import { ShieldCheck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  claimsKpis,
  claimCards,
  verificationChart,
  approvalStats,
  claimsRecommendations,
  claimsActivity,
} from '@/data/aiClaims';

export function AIClaimVerificationPage() {
  return (
    <AIModulePageShell
      title="AI Claim Verification"
      subtitle="Insurance verification, fraud risk, and approval analytics"
      icon={ShieldCheck}
      lastUpdated={new Date().toLocaleString()}
      kpis={claimsKpis}
      main={
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {claimCards.map((c) => (
              <div key={c.id} className="p-4 rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold text-sm">{c.patient}</p>
                    <p className="text-xs text-slate-500">{c.provider} · {c.id}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${c.risk === 'high' ? 'bg-rose-100 text-rose-800' : c.risk === 'medium' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                    {c.risk} risk
                  </span>
                </div>
                <p className="text-xl font-black text-indigo-600 mt-2">${c.amount.toLocaleString()}</p>
                <span className={`inline-block mt-2 px-2 py-0.5 rounded text-xs font-bold ${c.status === 'Approved' ? 'bg-emerald-50 text-emerald-700' : c.status === 'Rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                  {c.status}
                </span>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 mb-4">Verification Graph</h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={verificationChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Bar dataKey="approved" fill="#10b981" stackId="a" />
                  <Bar dataKey="pending" fill="#f59e0b" stackId="a" />
                  <Bar dataKey="rejected" fill="#f43f5e" stackId="a" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      }
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(approvalStats).map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl border border-slate-200 bg-white text-center">
                <p className="text-lg font-black text-slate-900">{typeof v === 'number' && k !== 'avgDays' ? v : v}</p>
                <p className="text-[9px] uppercase font-bold text-slate-500">{k}</p>
              </div>
            ))}
          </div>
          <AIRecommendationPanel recommendations={claimsRecommendations} />
          <AIActivityFeed items={claimsActivity} />
        </>
      }
    />
  );
}
