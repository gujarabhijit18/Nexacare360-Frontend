import { LayoutDashboard } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import { AIActivityFeed } from '@/components/ai/AIActivityFeed';
import { CriticalAlertsPanel } from '@/components/clinical-monitoring/CriticalAlertsPanel';
import { useApp } from '@/context/AppContext';
import { cmsPatients, icuDashboardKpis, cmsRecentActivity, statusStyles } from '@/data/cms';
import { CmsStatusBadge } from './CmsStatusBadge';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const icuPatients = cmsPatients.filter((p) => p.ward.startsWith('ICU'));

export function CmsICUDashboardPage() {
  const { currentUser } = useApp();

  return (
    <AIModulePageShell
      title="ICU Dashboard"
      subtitle="Centralized monitoring for all ICU patients — beds, vitals, and alerts at a glance"
      icon={LayoutDashboard}
      statusLabel="Monitoring Active"
      lastUpdated={new Date().toLocaleString()}
      kpis={icuDashboardKpis}
      main={
        <>
          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">Live Patient Status</h3>
            <div className="space-y-3">
              {icuPatients.map((patient) => (
                <div
                  key={patient.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border ${statusStyles[patient.vitals.status].border} ${statusStyles[patient.vitals.status].bg}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-sm text-neutral-900">{patient.name}</p>
                      <CmsStatusBadge status={patient.vitals.status} />
                    </div>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      {patient.bedNumber} · {patient.primaryDoctor}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs font-semibold text-neutral-700">
                    <span>HR {patient.vitals.heartRate}</span>
                    <span>BP {patient.vitals.systolicBp}/{patient.vitals.diastolicBp}</span>
                    <span>SpO₂ {patient.vitals.spo2}%</span>
                    <span>{patient.vitals.temperature}°C</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-4">All Monitored Inpatients</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-sm text-left">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-neutral-500 border-b border-neutral-100">
                    <th className="pb-2 font-bold">Patient</th>
                    <th className="pb-2 font-bold">Ward / Bed</th>
                    <th className="pb-2 font-bold">Mode</th>
                    <th className="pb-2 font-bold">Status</th>
                    <th className="pb-2 font-bold">RR</th>
                  </tr>
                </thead>
                <tbody>
                  {cmsPatients.map((p) => (
                    <tr key={p.id} className="border-b border-neutral-50 last:border-0">
                      <td className="py-3 font-semibold text-neutral-900">{p.name}</td>
                      <td className="py-3 text-neutral-600">{p.ward} · {p.bedNumber}</td>
                      <td className="py-3 capitalize text-neutral-600">{p.monitoringMode}</td>
                      <td className="py-3"><CmsStatusBadge status={p.vitals.status} /></td>
                      <td className="py-3 text-neutral-600">{p.vitals.respiratoryRate}/min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      }
      sidebar={
        <>
          <CriticalAlertsPanel
            title="Recent Alerts"
            showHistory={false}
            compact
            limit={4}
            currentUserName={currentUser?.name}
            currentUserId={currentUser?.id}
          />
          <AIActivityFeed items={cmsRecentActivity} />
        </>
      }
    />
  );
}
