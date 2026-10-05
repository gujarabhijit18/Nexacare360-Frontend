import { ShieldCheck } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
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
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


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
              <div key={c.id} className="p-4 rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold text-sm">{c.patient}</p>
                    <p className="text-xs text-neutral-500">{c.provider} · {c.id}</p>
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
          <ChartCardShell title="Verification Graph" subtitle="Claims by status per day" variant="light" isEmpty={verificationChart.length === 0}>
            <BarAnalyticsChart
              data={verificationChart}
              xKey="day"
              bars={[
                { dataKey: 'approved', name: 'Approved', color: '#10b981' },
                { dataKey: 'pending', name: 'Pending', color: '#f59e0b' },
                { dataKey: 'rejected', name: 'Rejected', color: '#f43f5e' },
              ]}
              variant="light"
              stacked
            />
          </ChartCardShell>
        </>
      }
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(approvalStats).map(([k, v]) => (
              <div key={k} className="p-3 rounded-xl border border-neutral-200 bg-white text-center">
                <p className="text-lg font-black text-neutral-900">{typeof v === 'number' && k !== 'avgDays' ? v : v}</p>
                <p className="text-[9px] uppercase font-bold text-neutral-500">{k}</p>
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
