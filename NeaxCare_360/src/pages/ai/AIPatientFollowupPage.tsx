import { UserCheck } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import {
  followupKpis,
  followupQueue,
  followupTimeline,
  scheduleStats,
  followupRecommendations,
  followupActivity,
} from '@/data/aiFollowup';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function AIPatientFollowupPage() {
  return (
    <AIModulePageShell
      title="AI Patient Follow-up"
      subtitle="Automated follow-up reminders and patient response tracking"
      icon={UserCheck}
      lastUpdated={new Date().toLocaleString()}
      kpis={followupKpis}
      main={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Follow-up Queue</h3>
            <table className="w-full min-w-[720px] table-auto text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-neutral-500 border-b">
                  <th className="pb-2">Patient</th>
                  <th className="pb-2">Type</th>
                  <th className="pb-2">Due</th>
                  <th className="pb-2">Status</th>
                  <th className="pb-2">Response</th>
                </tr>
              </thead>
              <tbody>
                {followupQueue.map((r) => (
                  <tr key={r.id} className="border-b border-neutral-100">
                    <td className="py-3 font-medium">{r.patient}</td>
                    <td className="py-3">{r.type}</td>
                    <td className="py-3 text-neutral-500">{r.due}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-bold ${r.status === 'Overdue' ? 'bg-rose-50 text-rose-700' : 'bg-indigo-50 text-indigo-700'}`}>{r.status}</span>
                    </td>
                    <td className="py-3">{r.response}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900">Patient Timeline</h3>
            {followupTimeline.map((t) => (
              <div key={t.patient} className="p-4 rounded-xl border border-neutral-100">
                <p className="font-bold text-sm text-neutral-900">{t.patient}</p>
                <ul className="mt-2 space-y-1">
                  {t.events.map((e, i) => (
                    <li key={i} className="text-xs text-neutral-600 flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
                      {e}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      }
      sidebar={
        <>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Today', value: scheduleStats.today },
              { label: 'This Week', value: scheduleStats.thisWeek },
              { label: 'Completed', value: scheduleStats.completed },
              { label: 'Overdue', value: scheduleStats.overdue },
            ].map((s) => (
              <div key={s.label} className="p-4 rounded-xl border border-neutral-200 bg-white text-center">
                <p className="text-2xl font-black text-neutral-900">{s.value}</p>
                <p className="text-[10px] uppercase font-bold text-neutral-500">{s.label}</p>
              </div>
            ))}
          </div>
          <AIRecommendationPanel recommendations={followupRecommendations} />
          <AIActivityFeed items={followupActivity} />
        </>
      }
    />
  );
}
