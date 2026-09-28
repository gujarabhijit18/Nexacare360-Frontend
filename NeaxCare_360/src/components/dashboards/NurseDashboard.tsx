import { useState, useEffect } from 'react';
import {
  Users,
  Bell,
  Heart,
  ClipboardCheck,
  Clock,
  Activity,
  Pill,
  FlaskConical,
  MessageSquare,
  Calendar,
  Loader2,
  AlertTriangle,
  History,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIHealthMonitor } from '@/components/ai/AIHealthMonitor';
import { AIAlertCenter } from '@/components/ai/AIAlertCenter';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { getPatientNurseStatus } from '@/modules/nurse/data';
import { useRoleNav } from '@/hooks/useRoleNav';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import {
  getNurseDashboardApi,
  getBedAnalyticsSummaryApi,
  listNursePatientsApi,
  parseNurseId,
  type NurseDashboardResponse,
} from '@/api/api';

const STATUS_COLORS: Record<string, string> = {
  Critical: 'bg-rose-500/10 border-rose-500/30 text-rose-400',
  Stable: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
  Discharged: 'bg-neutral-500/10 border-neutral-500/30 text-neutral-400',
};

export function NurseDashboard() {
  const {
    patients,
    currentUser,
    currentNurseId,
    triggerEmergencyAlert,
  } = useApp();
  const { goTo } = useRoleNav();

  const nurseId = parseNurseId(
    currentNurseId ||
    (currentUser as any)?.nurseId ||
    (currentUser as any)?.nurse_id ||
    currentUser?.dbId ||
    currentUser?.id
  );

  const [dashboardData, setDashboardData] = useState<NurseDashboardResponse | null>(null);
  const [bedSummary, setBedSummary] = useState<any | null>(null);
  const [liveAssignedPatients, setLiveAssignedPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(patients[0]?.id || '');

  useEffect(() => {
    let isMounted = true;
    async function fetchAllDashboardData() {
      try {
        setLoading(true);
        const [dashRes, bedRes, patRes] = await Promise.allSettled([
          getNurseDashboardApi(),
          getBedAnalyticsSummaryApi(),
          listNursePatientsApi(nurseId),
        ]);

        if (!isMounted) return;

        if (dashRes.status === 'fulfilled' && dashRes.value?.data) {
          setDashboardData(dashRes.value.data);
        }

        if (bedRes.status === 'fulfilled' && bedRes.value?.data) {
          setBedSummary(bedRes.value.data);
        }

        if (patRes.status === 'fulfilled') {
          const rawPat: any = (patRes.value as any)?.data ?? patRes.value;
          const patItems = Array.isArray(rawPat?.items)
            ? rawPat.items
            : Array.isArray(rawPat)
            ? rawPat
            : [];
          if (patItems.length > 0) {
            setLiveAssignedPatients(patItems);
          }
        }
      } catch (err) {
        console.error('Failed to fetch nurse dashboard API data:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchAllDashboardData();
    return () => {
      isMounted = false;
    };
  }, [nurseId]);

  const patient = patients.find(p => p.id === selectedId) || patients[0];
  const assignedPatients = patients.filter(p => p.status !== 'Discharged');
  const insights = getInsightsForRole('nurse');

  // Dynamic values using live API responses without hardcoded numbers
  const assignedCount = dashboardData?.assigned_patients ?? liveAssignedPatients.length;
  const todayPatientsCount = dashboardData?.today_patients ?? assignedCount;
  const medsDueCount = dashboardData?.pending_medications ?? 0;
  const criticalCount = dashboardData?.critical_patients ?? 0;
  const pendingTasksCount = dashboardData?.doctor_instructions ?? 0;
  const occupiedBedsCount = bedSummary?.occupied_beds ?? (dashboardData?.occupied_beds ?? 0);
  const availableBedsCount = bedSummary?.available_beds ?? (dashboardData?.available_beds ?? 0);
  const totalBedsCount = bedSummary?.total_beds ?? (occupiedBedsCount + availableBedsCount);

  // Lists strictly from backend
  const apiAssignedPatients = dashboardData?.assigned_patients_list && dashboardData.assigned_patients_list.length > 0
    ? dashboardData.assigned_patients_list
    : (liveAssignedPatients.length > 0 ? liveAssignedPatients : null);

  const upcomingMeds = dashboardData?.upcoming_medications || [];
  const recentActivities = dashboardData?.recent_activities || [];

  // Alerts logic from backend
  const apiAlerts = dashboardData?.critical_alerts || dashboardData?.alerts || [];
  const alerts = apiAlerts.map((a, idx) => ({
    id: `api-alert-${idx}`,
    title: a.alert_type || 'Critical Alert',
    message: `${a.patient_name ? a.patient_name + ': ' : ''}${a.priority || 'High'} priority alert`,
    severity: (a.priority?.toLowerCase() === 'high' || a.priority?.toLowerCase() === 'critical' ? 'critical' : 'warning') as 'critical' | 'warning',
  }));
  const unreadAlertsCount = alerts.length;

  const quickLinks = [
    { label: 'Medications', page: 'nurse-medications' as const, icon: Pill },
    { label: 'Tasks', page: 'nurse-tasks' as const, icon: ClipboardCheck },
    { label: 'Lab & Reports', page: 'nurse-lab' as const, icon: FlaskConical },
    { label: 'Communication', page: 'nurse-communication' as const, icon: MessageSquare },
    { label: 'Shifts', page: 'nurse-shifts' as const, icon: Calendar },
  ];

  // Shift details logic
  const activeShiftItem = dashboardData?.shift_details?.[0];
  const shiftText = activeShiftItem
    ? `${activeShiftItem.shift_name} (${activeShiftItem.start_time} - ${activeShiftItem.end_time})`
    : (currentUser?.shift || 'On Duty');

  // Live Bed monitoring chart data
  const chartBedData = [
    { label: 'Occupied Beds', actual: occupiedBedsCount, predicted: totalBedsCount },
    { label: 'Available Beds', actual: availableBedsCount, predicted: totalBedsCount },
  ];

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl md:text-3xl font-bold text-white">Nurse Station</h1>
          {loading && (
            <span className="flex items-center text-xs text-cyan-400 gap-1 bg-cyan-500/10 px-2 py-1 rounded-full border border-cyan-500/20">
              <Loader2 size={12} className="animate-spin" /> Syncing API...
            </span>
          )}
        </div>
        <Button variant="destructive" size="sm" onClick={() => triggerEmergencyAlert('Code Blue — AI Critical Patient Alert')}>
          Emergency Alert
        </Button>
      </div>

      {/* Backend Listed KPI Cards Grid */}
      <BentoGrid>
        <BentoCell>
          <KpiCard
            title="Assigned Patients"
            value={loading ? '...' : `${assignedCount}`}
            change="Total under care"
            icon={Users}
            color="blue"
            onClick={() => goTo('patients')}
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Today's Patients"
            value={loading ? '...' : `${todayPatientsCount}`}
            change="Active this shift"
            icon={Calendar}
            color="cyan"
            onClick={() => goTo('nurse-shifts')}
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Critical Patients"
            value={loading ? '...' : `${criticalCount}`}
            change="Requires priority triage"
            icon={AlertTriangle}
            color="rose"
            onClick={() => goTo('nurse-vitals')}
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Pending Medications"
            value={loading ? '...' : `${medsDueCount}`}
            change="Doses scheduled"
            icon={Pill}
            color="amber"
            onClick={() => goTo('nurse-medications')}
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Doctor Instructions"
            value={loading ? '...' : `${pendingTasksCount}`}
            change="Pending orders"
            icon={ClipboardCheck}
            color="purple"
            onClick={() => goTo('nurse-tasks')}
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Critical Alerts"
            value={loading ? '...' : `${unreadAlertsCount}`}
            change="Real-time alerts"
            icon={Bell}
            color="rose"
            onClick={() => goTo('notifications')}
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Occupied Beds"
            value={loading ? '...' : `${occupiedBedsCount}`}
            change="Inpatient census"
            icon={Activity}
            color="amber"
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Available Beds"
            value={loading ? '...' : `${availableBedsCount}`}
            change="Ready for admission"
            icon={Heart}
            color="emerald"
          />
        </BentoCell>

        {/* Shift Details Card */}
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2"><Clock size={15} className="text-cyan-400" /> Shift Details</span>
              <span className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 font-semibold">
                {activeShiftItem?.status || 'Active On Duty'}
              </span>
            </h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><p className="text-neutral-500">Nurse</p><p className="text-white font-semibold">{currentUser?.name}</p></div>
              <div><p className="text-neutral-500">Shift</p><p className="text-white font-semibold">{shiftText}</p></div>
              <div><p className="text-neutral-500">Hospital</p><p className="text-white font-semibold">{currentUser?.hospitalName}</p></div>
              <div><p className="text-neutral-500">Ward</p><p className="text-white font-semibold">{activeShiftItem?.ward || 'ICU & General'}</p></div>
            </div>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => goTo('nurse-shifts')}>View Shift Schedule</Button>
          </GlassCard>
        </BentoCell>

        {/* Assigned Patients Status Card */}
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2"><Users size={15} className="text-blue-400" /> Assigned Patients Status</span>
              <span className="text-[10px] text-neutral-400">Total: {apiAssignedPatients ? apiAssignedPatients.length : assignedPatients.length}</span>
            </h4>
            <ul className="space-y-2 max-h-48 overflow-y-auto">
              {apiAssignedPatients
                ? apiAssignedPatients.map((p, idx) => (
                    <li key={`api-pat-${idx}`} className="flex justify-between items-center p-2 rounded-xl border border-white/5 bg-white/[0.02]">
                      <div>
                        <p className="text-sm font-semibold text-white">{p.first_name} {p.last_name}</p>
                        <p className="text-[10px] text-neutral-500">{p.patient_code || `#${p.patient_id}`} · Assignment: {p.assignment_status || 'Assigned'}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_COLORS[p.patient_status] || STATUS_COLORS.Stable}`}>{p.patient_status || 'Stable'}</span>
                    </li>
                  ))
                : assignedPatients.map(p => {
                    const status = getPatientNurseStatus(p.status, p.aiRiskLevel);
                    return (
                      <li key={p.id} className="flex justify-between items-center p-2 rounded-xl border border-white/5 bg-white/[0.02]">
                        <div>
                          <p className="text-sm font-semibold text-white">{p.name}</p>
                          <p className="text-[10px] text-neutral-500">{p.room} · {p.primaryDoctor}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_COLORS[status]}`}>{status}</span>
                      </li>
                    );
                  })}
            </ul>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => goTo('patients')}>View All Patients</Button>
          </GlassCard>
        </BentoCell>

        {/* Upcoming Medications Card */}
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2"><Pill size={15} className="text-amber-400" /> Upcoming Medications</span>
              <span className="text-[10px] text-neutral-400">Scheduled Doses</span>
            </h4>
            <ul className="space-y-2 max-h-48 overflow-y-auto">
              {upcomingMeds.length > 0 ? (
                upcomingMeds.map((med, idx) => (
                  <li key={`med-${idx}`} className="flex justify-between items-center p-2 rounded-xl border border-white/5 bg-white/[0.02]">
                    <div>
                      <p className="text-sm font-semibold text-white">{med.medicine_name}</p>
                      <p className="text-[10px] text-neutral-400">Patient: {med.patient_name}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      {med.scheduled_time}
                    </span>
                  </li>
                ))
              ) : (
                <p className="text-xs text-neutral-500 py-6 text-center">No upcoming medication doses due.</p>
              )}
            </ul>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => goTo('nurse-medications')}>Manage Medications</Button>
          </GlassCard>
        </BentoCell>

        {/* Recent Activities Card */}
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2"><History size={15} className="text-purple-400" /> Recent Station Activity</span>
              <span className="text-[10px] text-neutral-400">Live Feed</span>
            </h4>
            <ul className="space-y-2 max-h-48 overflow-y-auto">
              {recentActivities.length > 0 ? (
                recentActivities.map((act, idx) => (
                  <li key={`act-${idx}`} className="flex justify-between items-center p-2 rounded-xl border border-white/5 bg-white/[0.02]">
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-semibold text-white truncate">{act.action} · <span className="text-neutral-400 font-normal">{act.resource}</span></p>
                      {act.details && <p className="text-[10px] text-neutral-500 truncate">{act.details}</p>}
                    </div>
                    <span className="text-[10px] text-neutral-400 whitespace-nowrap">
                      {act.created_at ? new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                    </span>
                  </li>
                ))
              ) : (
                <p className="text-xs text-neutral-500 py-6 text-center">No recent station activities recorded on server.</p>
              )}
            </ul>
            <Button size="sm" variant="secondary" className="mt-3" onClick={() => goTo('nurse-tasks')}>View Activity Stream</Button>
          </GlassCard>
        </BentoCell>

        {/* Clinical Insights */}
        {insights.map(i => <BentoCell key={i.id}><AIInsightCard {...i} /></BentoCell>)}

        {/* Real-time Patient Health Monitor */}
        <BentoCell span={2}>
          {patient && (
            <>
              <select className="mb-3 w-full rounded-xl bg-[#0b0f19] border border-white/10 px-3 py-2 text-sm text-white" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
                {assignedPatients.map(p => <option key={p.id} value={p.id}>{p.name} — {p.room}</option>)}
              </select>
              <AIHealthMonitor {...patient.vitals} temperature={patient.vitals.temperature} />
            </>
          )}
        </BentoCell>

        {/* Critical Alert Center */}
        <BentoCell span={2}><AIAlertCenter alerts={alerts} /></BentoCell>

        {/* Quick Access */}
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Quick Access</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {quickLinks.map(link => (
                <Button key={link.page} variant="secondary" size="sm" className="justify-start" onClick={() => goTo(link.page)}>
                  <link.icon size={14} className="mr-2" />{link.label}
                </Button>
              ))}
            </div>
          </GlassCard>
        </BentoCell>

        {/* Bed Monitoring Analytics Chart */}
        <BentoCell span={2}>
          <AIPredictionChart title="Bed Monitoring" data={chartBedData} labelKey="label" />
        </BentoCell>
      </BentoGrid>
    </ResponsiveLayout>
  );
}
