import { useMemo } from 'react';
import { BellRing, AlertTriangle, Activity, CheckCircle, Heart } from 'lucide-react';
import { AIModulePageShell } from '@/components/ai/AIModulePageShell';
import type { AIModuleKpi } from '@/components/ai/AIModulePageShell';
import { CriticalAlertsPanel } from '@/components/clinical-monitoring/CriticalAlertsPanel';
import { useApp } from '@/context/AppContext';
import { useIcuAlertStats, useIcuAlerts } from '@/hooks/useIcuAlerts';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export function CmsCriticalAlertsPage() {
  const { currentUser } = useApp();
  const { data: alerts = [], dataUpdatedAt } = useIcuAlerts();
  const { activeCount, criticalCount, warningCount, acknowledgedCount } = useIcuAlertStats(alerts);

  const kpis: AIModuleKpi[] = useMemo(
    () => [
      {
        title: 'Active Alerts',
        value: activeCount,
        trend: 'Unacknowledged',
        icon: BellRing,
        color: 'rose',
      },
      {
        title: 'Critical',
        value: criticalCount,
        trend: 'Requires action',
        icon: AlertTriangle,
        color: 'rose',
      },
      {
        title: 'Warning',
        value: warningCount,
        trend: 'Under observation',
        icon: Activity,
        color: 'amber',
      },
      {
        title: 'Acknowledged',
        value: acknowledgedCount,
        trend: activeCount > 0 ? 'Pending review' : 'All clear',
        icon: CheckCircle,
        color: 'emerald',
      },
      {
        title: 'Total Loaded',
        value: alerts.length,
        trend: 'From ICU monitoring',
        icon: Heart,
        color: 'indigo',
      },
    ],
    [activeCount, criticalCount, warningCount, acknowledgedCount, alerts.length]
  );

  const lastUpdated = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleString()
    : new Date().toLocaleString();

  return (
    <AIModulePageShell
      title="Critical Alerts"
      subtitle="Real-time notifications when patient vitals exceed safe thresholds"
      icon={BellRing}
      statusLabel="Alert Engine Online"
      lastUpdated={lastUpdated}
      kpis={kpis}
      main={
        <CriticalAlertsPanel
          currentUserName={currentUser?.name}
          currentUserId={currentUser?.id}
        />
      }
      sidebar={
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-neutral-900 mb-3">
            Alert Types
          </h3>
          <ul className="space-y-2 text-xs text-neutral-600">
            {[
              'Low SpO₂ Alert',
              'High Heart Rate Alert',
              'Low Heart Rate Alert',
              'High Blood Pressure Alert',
              'Low Blood Pressure Alert',
              'High Temperature Alert',
              'Emergency Alert',
            ].map((type) => (
              <li key={type} className="flex items-center gap-2 p-2 rounded-lg bg-neutral-50">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                {type}
              </li>
            ))}
          </ul>
        </div>
      }
    />
  );
}
