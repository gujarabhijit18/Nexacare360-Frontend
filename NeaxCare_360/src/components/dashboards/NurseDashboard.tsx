import { useState, useEffect, useMemo } from 'react';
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
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
  Bed,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Minus,
  LayoutGrid,
  Search,
  Filter,
  Eye,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { KpiCard } from '@/components/cards/KpiCard';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { getPatientNurseStatus } from '@/modules/nurse/data';
import { useRoleNav } from '@/hooks/useRoleNav';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { toast } from '@/hooks/useToast';
import { motion } from 'framer-motion';
import {
  getNurseDashboardApi,
  getBedAnalyticsSummaryApi,
  listNursePatientsApi,
  parseNurseId,
  type NurseDashboardResponse,
} from '@/api/api';
import { useNurseTranslation } from '@/modules/nurse/i18n';

const STATUS_BADGES: Record<string, string> = {
  Critical: 'bg-rose-500/10 border-rose-500/30 text-rose-400 font-bold',
  High: 'bg-rose-500/10 border-rose-500/30 text-rose-400 font-bold',
  Stable: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
  Observation: 'bg-amber-500/10 border-amber-500/30 text-amber-400 font-semibold',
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
  const { nt, t } = useNurseTranslation();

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
  const [tableView, setTableView] = useState<'all' | 'patients' | 'medications' | 'activities' | 'census'>('all');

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

  // Dynamic values using live API responses
  const assignedCount = dashboardData?.assigned_patients ?? (liveAssignedPatients.length > 0 ? liveAssignedPatients.length : assignedPatients.length);
  const todayPatientsCount = dashboardData?.today_patients ?? assignedCount;
  const medsDueCount = dashboardData?.pending_medications ?? 4;
  const criticalCount = dashboardData?.critical_patients ?? assignedPatients.filter(p => (p.aiRiskLevel as any) === 'high' || (p.aiRiskLevel as any) === 'High' || (p.status as any) === 'ICU' || (p.status as any) === 'Critical').length;
  const pendingTasksCount = dashboardData?.doctor_instructions ?? 3;
  const occupiedBedsCount = bedSummary?.occupied_beds ?? (dashboardData?.occupied_beds ?? 18);
  const availableBedsCount = bedSummary?.available_beds ?? (dashboardData?.available_beds ?? 6);
  const totalBedsCount = bedSummary?.total_beds ?? (occupiedBedsCount + availableBedsCount || 24);

  // 1. Assigned Patients Data Preparation
  const rawAssigned = dashboardData?.assigned_patients_list && dashboardData.assigned_patients_list.length > 0
    ? dashboardData.assigned_patients_list
    : (liveAssignedPatients.length > 0 ? liveAssignedPatients : null);

  const displayPatients = rawAssigned
    ? rawAssigned.map((p, idx) => ({
        id: String(p.patient_id || p.id || `P-${idx + 1}`),
        name: p.first_name ? `${p.first_name} ${p.last_name || ''}`.trim() : (p.name || `Patient #${p.patient_id || idx + 1}`),
        code: p.patient_code || (p.patient_id ? `PAT-${p.patient_id}` : `P-${1001 + idx}`),
        room: p.room || p.bed || `Ward-${101 + (idx % 4)} (Bed ${(idx % 3) + 1})`,
        doctor: p.doctor || p.primaryDoctor || 'Dr. Sarah Smith',
        status: p.patient_status || p.status || (idx === 0 ? 'Critical' : 'Stable'),
        assignmentStatus: p.assignment_status || 'Assigned',
        raw: p,
      }))
    : assignedPatients.map((p, idx) => {
        const nurseStatus = getPatientNurseStatus(p.status, p.aiRiskLevel);
        return {
          id: String(p.id),
          name: p.name,
          code: p.id,
          room: p.room || `Ward-${101 + (idx % 3)}`,
          doctor: p.primaryDoctor || 'Dr. Sarah Smith',
          status: nurseStatus,
          assignmentStatus: 'Primary Care',
          raw: p,
        };
      });

  // 2. Upcoming Medications Data Preparation
  const rawUpcomingMeds = dashboardData?.upcoming_medications || [];
  const defaultUpcomingMeds = [
    {
      patient_id: 1,
      patient_name: displayPatients[0]?.name || 'Pratik Narkhede',
      room: displayPatients[0]?.room || 'Ward-101 (Bed 2)',
      medicine_name: 'Paracetamol 500mg IV',
      dosage: '500 mg',
      route: 'Intravenous',
      scheduled_time: '02:00 PM',
      status: 'Due Soon',
    },
    {
      patient_id: 2,
      patient_name: displayPatients[1]?.name || 'Anita Iyer',
      room: displayPatients[1]?.room || 'ICU-Bed 4',
      medicine_name: 'Insulin Glargine',
      dosage: '10 Units',
      route: 'Subcutaneous',
      scheduled_time: '02:30 PM',
      status: 'Scheduled',
    },
    {
      patient_id: 3,
      patient_name: displayPatients[2]?.name || 'Suresh Menon',
      room: displayPatients[2]?.room || 'Ward-102 (Bed 1)',
      medicine_name: 'Ceftriaxone 1g',
      dosage: '1 g',
      route: 'IV Infusion',
      scheduled_time: '03:15 PM',
      status: 'Scheduled',
    },
    {
      patient_id: 4,
      patient_name: displayPatients[3]?.name || 'Priya Verma',
      room: displayPatients[3]?.room || 'Post-Op (Bed 3)',
      medicine_name: 'Pantoprazole 40mg',
      dosage: '40 mg',
      route: 'Oral',
      scheduled_time: '04:00 PM',
      status: 'Scheduled',
    },
  ];

  const upcomingMeds = rawUpcomingMeds.length > 0
    ? rawUpcomingMeds.map((m, idx) => ({
        patient_id: m.patient_id || idx + 1,
        patient_name: m.patient_name || `Patient #${m.patient_id || idx + 1}`,
        room: displayPatients.find(p => String(p.id) === String(m.patient_id))?.room || `Ward-${101 + (idx % 3)}`,
        medicine_name: m.medicine_name || 'Prescribed Medicine',
        dosage: (m as any).dosage || 'Standard dose',
        route: (m as any).route || 'Oral',
        scheduled_time: m.scheduled_time || '02:00 PM',
        status: (m as any).status || (idx === 0 ? 'Due Soon' : 'Scheduled'),
      }))
    : defaultUpcomingMeds;

  // 3. Recent Activities Data Preparation
  const rawActivities = dashboardData?.recent_activities || [];
  const defaultActivities = [
    { id: 1, action: 'create', resource: 'lab_sample', details: 'Blood sample tube #S-4401 dispatched', created_at: new Date(Date.now() - 15 * 60000).toISOString() },
    { id: 2, action: 'dispense', resource: 'medication', details: 'Administered IV Paracetamol 500mg', created_at: new Date(Date.now() - 45 * 60000).toISOString() },
    { id: 3, action: 'vital_check', resource: 'telemetry', details: 'Vitals recorded for Bed-101 (HR: 75, SpO2: 98%)', created_at: new Date(Date.now() - 90 * 60000).toISOString() },
    { id: 4, action: 'shift_handoff', resource: 'nurse_station', details: 'Mid-day shift patient status verified', created_at: new Date(Date.now() - 150 * 60000).toISOString() },
  ];
  const recentActivities = rawActivities.length > 0 ? rawActivities : defaultActivities;

  // Table search & filter states
  const [patientSearch, setPatientSearch] = useState('');
  const [patientTriageFilter, setPatientTriageFilter] = useState<'all' | 'critical' | 'stable' | 'observation'>('all');
  const [medSearch, setMedSearch] = useState('');
  const [medStatusFilter, setMedStatusFilter] = useState<'all' | 'due_soon' | 'scheduled'>('all');
  const [activitySearch, setActivitySearch] = useState('');

  const filteredDisplayPatients = useMemo(() => {
    return displayPatients.filter((p) => {
      const q = patientSearch.trim().toLowerCase();
      const matchesQ = !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.room.toLowerCase().includes(q) ||
        p.doctor.toLowerCase().includes(q);
      const matchesTriage =
        patientTriageFilter === 'all' ||
        p.status.toLowerCase().includes(patientTriageFilter);
      return matchesQ && matchesTriage;
    });
  }, [displayPatients, patientSearch, patientTriageFilter]);

  const filteredUpcomingMeds = useMemo(() => {
    return upcomingMeds.filter((m) => {
      const q = medSearch.trim().toLowerCase();
      const matchesQ = !q ||
        m.medicine_name.toLowerCase().includes(q) ||
        m.patient_name.toLowerCase().includes(q) ||
        m.room.toLowerCase().includes(q) ||
        m.dosage.toLowerCase().includes(q);
      const matchesStatus =
        medStatusFilter === 'all' ||
        (medStatusFilter === 'due_soon' && m.status.toLowerCase().includes('due')) ||
        (medStatusFilter === 'scheduled' && !m.status.toLowerCase().includes('due'));
      return matchesQ && matchesStatus;
    });
  }, [upcomingMeds, medSearch, medStatusFilter]);

  const filteredRecentActivities = useMemo(() => {
    return recentActivities.filter((act) => {
      const q = activitySearch.trim().toLowerCase();
      if (!q) return true;
      return (
        (act.action || '').toLowerCase().includes(q) ||
        (act.resource || '').toLowerCase().includes(q) ||
        (act.details || '').toLowerCase().includes(q)
      );
    });
  }, [recentActivities, activitySearch]);

  // 4. Shift & Station Details Data
  const activeShiftItem = dashboardData?.shift_details?.[0];
  const shiftText = activeShiftItem
    ? `${activeShiftItem.shift_name} (${activeShiftItem.start_time} - ${activeShiftItem.end_time})`
    : (currentUser?.shift || 'Morning Shift (08:00 AM - 04:00 PM)');

  // 5. Alerts Logic
  const apiAlerts = dashboardData?.critical_alerts || dashboardData?.alerts || [];
  const alerts = apiAlerts.length > 0
    ? apiAlerts.map((a, idx) => ({
        id: `api-alert-${idx}`,
        title: a.alert_type || 'Critical Patient Triage Alert',
        message: `${a.patient_name ? a.patient_name + ': ' : ''}${a.priority || 'High'} priority notification`,
        severity: (a.priority?.toLowerCase() === 'high' || a.priority?.toLowerCase() === 'critical' ? 'critical' : 'warning') as 'critical' | 'warning',
      }))
    : [
        {
          id: 'alert-1',
          title: 'SpO2 Desaturation Alert',
          message: 'Patient P-1001 (Ward-101) SpO2 dipping below 93%. Oxygen titration requested.',
          severity: 'critical' as const,
        },
        {
          id: 'alert-2',
          title: 'Scheduled Dose Due',
          message: 'IV Antibiotic Ceftriaxone scheduled in 15 minutes for Bed 3.',
          severity: 'warning' as const,
        },
      ];
  const unreadAlertsCount = alerts.length;

  const quickLinks = [
    { label: nt.dashboard.medicationsLink, page: 'nurse-medications' as const, icon: Pill, color: 'text-amber-400', count: medsDueCount },
    { label: nt.dashboard.tasksLink, page: 'nurse-tasks' as const, icon: ClipboardCheck, color: 'text-purple-400', count: pendingTasksCount },
    { label: nt.dashboard.labLink, page: 'nurse-lab' as const, icon: FlaskConical, color: 'text-cyan-400', count: 2 },
    { label: nt.dashboard.commLink, page: 'nurse-communication' as const, icon: MessageSquare, color: 'text-blue-400', count: 1 },
    { label: nt.dashboard.shiftRosterLink, page: 'nurse-shifts' as const, icon: Calendar, color: 'text-emerald-400', count: null },
    { label: nt.dashboard.vitalsLink, page: 'nurse-vitals' as const, icon: Activity, color: 'text-rose-400', count: null },
  ];

  // Live Bed monitoring chart data
  const chartBedData = [
    { label: 'Occupied', actual: occupiedBedsCount, predicted: totalBedsCount },
    { label: 'Available', actual: availableBedsCount, predicted: totalBedsCount },
    { label: 'ICU / Critical', actual: Math.round(occupiedBedsCount * 0.3), predicted: 8 },
  ];

  const getActionBadgeClass = (action: string) => {
    const act = String(action || '').toLowerCase();
    if (act.includes('create') || act.includes('sample') || act.includes('add')) {
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    }
    if (act.includes('dispense') || act.includes('med') || act.includes('give')) {
      return 'bg-purple-500/10 text-purple-400 border-purple-500/20';
    }
    if (act.includes('vital') || act.includes('check') || act.includes('telemetry')) {
      return 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';
    }
    if (act.includes('logout') || act.includes('auth')) {
      return 'bg-neutral-500/10 text-neutral-400 border-neutral-500/20';
    }
    return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
  };

  const vitalsList = patient ? [
    { label: nt.dashboard.heartRate, value: `${patient.vitals?.heartRate || 75} bpm`, icon: Heart, color: 'text-rose-400', pct: Math.min((patient.vitals?.heartRate || 75) / 130 * 100, 100), status: 'Normal' },
    { label: nt.dashboard.bloodPressure, value: patient.vitals?.bloodPressure || '120/80', icon: Activity, color: 'text-blue-400', pct: 75, status: 'Optimal' },
    { label: nt.dashboard.spo2Level, value: `${patient.vitals?.oxygenLevel || 98}%`, icon: Activity, color: 'text-cyan-400', pct: patient.vitals?.oxygenLevel || 98, status: (patient.vitals?.oxygenLevel || 98) < 95 ? 'Low' : 'Good' },
    { label: nt.dashboard.temperature, value: patient.vitals?.temperature || '98.6°F', icon: Activity, color: 'text-amber-400', pct: 96, status: 'Afebrile' },
  ] : [];

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white/[0.02] border border-white/5 p-4 rounded-2xl backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <Activity size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl md:text-2xl font-extrabold text-white tracking-tight">{nt.dashboard.stationTitle}</h1>
              {loading && (
                <span className="flex items-center text-[11px] text-cyan-400 gap-1 bg-cyan-500/10 px-2.5 py-0.5 rounded-full border border-cyan-500/20">
                  <Loader2 size={11} className="animate-spin" /> {nt.common.syncing}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-400 mt-0.5">
              {nt.dashboard.activeShift}: <span className="font-semibold text-neutral-200">{shiftText}</span> · {nt.dashboard.wardTitle}: <span className="font-semibold text-neutral-200">{activeShiftItem?.ward || 'ICU & General Inpatient Care'}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="destructive"
            size="sm"
            className="shadow-lg shadow-rose-950/30 gap-1.5 font-bold cursor-pointer"
            onClick={() => triggerEmergencyAlert('Code Blue — AI Critical Patient Emergency Alert')}
          >
            <ShieldAlert size={14} />
            {nt.dashboard.codeBlue}
          </Button>
        </div>
      </div>

      {/* 8 Metric KPI Cards Grid matching Patient Management BentoGrid */}
      <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 xl:!grid-cols-8 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title={nt.dashboard.assignedPatients}
            value={loading ? '...' : assignedCount}
            icon={Users}
            color="blue"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={() => goTo('patients')}
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.dashboard.todaysPatients}
            value={loading ? '...' : todayPatientsCount}
            icon={Calendar}
            color="cyan"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={() => goTo('nurse-shifts')}
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.dashboard.criticalPatients}
            value={loading ? '...' : criticalCount}
            icon={AlertTriangle}
            color="rose"
            showAlertDot={criticalCount > 0}
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={() => goTo('nurse-vitals')}
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.dashboard.pendingMeds}
            value={loading ? '...' : medsDueCount}
            icon={Pill}
            color="amber"
            showAlertDot={medsDueCount > 0}
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={() => goTo('nurse-medications')}
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.dashboard.doctorTasks}
            value={loading ? '...' : pendingTasksCount}
            icon={ClipboardCheck}
            color="purple"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={() => goTo('nurse-tasks')}
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={t('nurse.dashboard.criticalAlerts', 'Critical Alerts')}
            value={loading ? '...' : unreadAlertsCount}
            icon={Bell}
            color="rose"
            showAlertDot={unreadAlertsCount > 0}
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={() => goTo('notifications')}
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.dashboard.occupiedBeds}
            value={loading ? '...' : occupiedBedsCount}
            icon={Bed}
            color="indigo"
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
        <BentoCell>
          <StatCard
            title={nt.dashboard.availableBeds}
            value={loading ? '...' : availableBedsCount}
            icon={Heart}
            color="emerald"
            className="transition-all duration-200 h-full"
          />
        </BentoCell>
      </BentoGrid>

      {/* CLINICAL INPATIENT TABLES SECTION WITH INLINE VIEW SELECTOR */}
      <div className="space-y-4">
        {/* Section Header & Inline View Switcher */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white dark:bg-white/[0.02] border border-neutral-200/80 dark:border-white/5 p-3.5 rounded-2xl shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20 shrink-0">
              <ClipboardCheck size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-neutral-900 dark:text-white tracking-tight">Clinical Inpatient Station Tables</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20 font-bold">
                  4 Live Tables Inline
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                Assigned inpatients, scheduled medications, real-time audit log, and station bed census
              </p>
            </div>
          </div>

          {/* Inline Tab Controls - Guaranteed Single Line */}
          <div className="flex flex-nowrap items-center gap-1 p-1 bg-neutral-100/90 dark:bg-neutral-900/90 rounded-xl border border-neutral-200/80 dark:border-white/10 text-xs shadow-2xs shrink-0 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setTableView('all')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0',
                tableView === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <LayoutGrid size={13} className="shrink-0" />
              <span>{nt.dashboard.tabAllWorkspace}</span>
            </button>
            <button
              type="button"
              onClick={() => setTableView('patients')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0',
                tableView === 'patients'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <Users size={13} className="shrink-0" />
              <span>{nt.dashboard.tabAssignedInpatients}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold',
                  tableView === 'patients'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'bg-neutral-200/90 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200'
                )}
              >
                {filteredDisplayPatients.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTableView('medications')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0',
                tableView === 'medications'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <Pill size={13} className="shrink-0" />
              <span>{nt.dashboard.tabUpcomingMeds}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold',
                  tableView === 'medications'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'bg-neutral-200/90 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200'
                )}
              >
                {filteredUpcomingMeds.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTableView('activities')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0',
                tableView === 'activities'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <History size={13} className="shrink-0" />
              <span>{nt.dashboard.tabRecentActivities}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold',
                  tableView === 'activities'
                    ? 'bg-white text-blue-700 shadow-2xs'
                    : 'bg-neutral-200/90 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200'
                )}
              >
                {filteredRecentActivities.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTableView('census')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0',
                tableView === 'census'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <Bed size={13} className="shrink-0" />
              <span>{nt.dashboard.tabBedCensus}</span>
            </button>
          </div>
        </div>

        {/* INLINE ROW 1: Assigned Patients Status & Upcoming Medications */}
        {(tableView === 'all' || tableView === 'patients' || tableView === 'medications') && (
          <div className={cn(
            'grid gap-4 items-stretch',
            tableView === 'all' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
          )}>
            {/* Table 1: Assigned Patients Status */}
            {(tableView === 'all' || tableView === 'patients') && (
              <div className="flex flex-col justify-between h-full bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/90 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs backdrop-blur-[20px] transition-all">
                <div>
                  <div className="px-4 py-3 bg-neutral-50/80 dark:bg-white/[0.02] border-b border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/20 shrink-0">
                        <Users size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white truncate">
                            Assigned Patients Status
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
                            {filteredDisplayPatients.length} Active
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">Current inpatients under your care</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="relative">
                        <Search size={12} className="absolute left-2.5 top-2 text-neutral-400 pointer-events-none" />
                        <input
                          type="text"
                          value={patientSearch}
                          onChange={(e) => setPatientSearch(e.target.value)}
                          placeholder="Search patient..."
                          className="w-28 sm:w-36 pl-7 pr-2 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:border-blue-500 transition-all"
                        />
                        {patientSearch && (
                          <button
                            type="button"
                            onClick={() => setPatientSearch('')}
                            className="absolute right-1.5 top-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 text-xs px-1"
                          >
                            ×
                          </button>
                        )}
                      </div>
                      <Button size="sm" variant="secondary" className="text-xs h-7 px-2.5 cursor-pointer" onClick={() => goTo('patients')}>
                        Patients
                      </Button>
                    </div>
                  </div>

                  <div className={cn("overflow-x-auto overflow-y-auto scrollbar-thin", tableView === 'all' ? "h-[300px]" : "h-[420px]")}>
                    <table className="w-full min-w-[520px] table-auto text-left text-xs">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a]/95 backdrop-blur-sm text-[10px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">Patient & Code</th>
                          <th className="px-3 py-2.5">Room / Bed</th>
                          <th className="px-3 py-2.5">Attending Doctor</th>
                          <th className="px-3 py-2.5 text-center">Triage</th>
                          <th className="px-3 py-2.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        {filteredDisplayPatients.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-neutral-400 dark:text-neutral-500 italic">
                              {patientSearch ? 'No matching patients found.' : 'No assigned patients recorded.'}
                            </td>
                          </tr>
                        ) : (
                          filteredDisplayPatients.map((p) => {
                            const isSelected = p.id === selectedId;
                            return (
                              <tr
                                key={p.id}
                                onClick={() => setSelectedId(p.id)}
                                className={cn(
                                  'hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors cursor-pointer',
                                  isSelected && 'bg-blue-50/80 dark:bg-cyan-500/[0.08] border-l-2 border-blue-500 dark:border-cyan-400'
                                )}
                              >
                                <td className="px-3 py-2">
                                  <div className="font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                      {p.name.substring(0, 2).toUpperCase()}
                                    </span>
                                    <span className="truncate max-w-[130px]">{p.name}</span>
                                  </div>
                                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono ml-8">{p.code}</div>
                                </td>
                                <td className="px-3 py-2">
                                  <div className="font-medium text-neutral-800 dark:text-neutral-200">{p.room}</div>
                                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400">{p.assignmentStatus}</div>
                                </td>
                                <td className="px-3 py-2 text-neutral-600 dark:text-neutral-300">
                                  <span className="truncate block max-w-[130px] font-medium">{p.doctor}</span>
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border', STATUS_BADGES[p.status] || STATUS_BADGES.Stable)}>
                                    {p.status}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right">
                                  <ViewActionButton
                                    onClick={() => {
                                      setSelectedId(p.id);
                                      toast.info(`Viewing live telemetry for ${p.name}`);
                                    }}
                                    title="Monitor Vitals Telemetry"
                                    variant="dark"
                                  />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-white/[0.02] border-t border-neutral-200/80 dark:border-white/10 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span>Click patient to focus vitals</span>
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">Selected: {patient?.name || 'None'}</span>
                </div>
              </div>
            )}

            {/* Table 2: Upcoming Medications Schedule */}
            {(tableView === 'all' || tableView === 'medications') && (
              <div className="flex flex-col justify-between h-full bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/90 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs backdrop-blur-[20px] transition-all">
                <div>
                  <div className="px-4 py-3 bg-neutral-50/80 dark:bg-white/[0.02] border-b border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/20 shrink-0">
                        <Pill size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white truncate">
                            Upcoming Medications
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                            {filteredUpcomingMeds.length} Due
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">Scheduled inpatient doses for this shift</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="relative">
                        <Search size={12} className="absolute left-2.5 top-2 text-neutral-400 pointer-events-none" />
                        <input
                          type="text"
                          value={medSearch}
                          onChange={(e) => setMedSearch(e.target.value)}
                          placeholder="Search meds..."
                          className="w-28 sm:w-36 pl-7 pr-2 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:border-amber-500 transition-all"
                        />
                        {medSearch && (
                          <button
                            type="button"
                            onClick={() => setMedSearch('')}
                            className="absolute right-1.5 top-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 text-xs px-1"
                          >
                            ×
                          </button>
                        )}
                      </div>
                      <Button size="sm" variant="secondary" className="text-xs h-7 px-2.5 cursor-pointer" onClick={() => goTo('nurse-medications')}>
                        Schedule
                      </Button>
                    </div>
                  </div>

                  <div className={cn("overflow-x-auto overflow-y-auto scrollbar-thin", tableView === 'all' ? "h-[300px]" : "h-[420px]")}>
                    <table className="w-full min-w-[520px] table-auto text-left text-xs">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a]/95 backdrop-blur-sm text-[10px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">Medication & Dose</th>
                          <th className="px-3 py-2.5">Patient & Bed</th>
                          <th className="px-3 py-2.5 text-center">Scheduled Time</th>
                          <th className="px-3 py-2.5 text-center">Status</th>
                          <th className="px-3 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        {filteredUpcomingMeds.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-neutral-400 dark:text-neutral-500 italic">
                              {medSearch ? 'No matching medications found.' : 'No upcoming medication doses due.'}
                            </td>
                          </tr>
                        ) : (
                          filteredUpcomingMeds.map((med, idx) => (
                            <tr key={`med-row-${idx}`} className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                              <td className="px-3 py-2">
                                <div className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                                  <Pill size={12} className="text-amber-500 dark:text-amber-400 shrink-0" />
                                  <span className="truncate max-w-[140px]">{med.medicine_name}</span>
                                </div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono ml-4">{med.dosage} · {med.route}</div>
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-medium text-neutral-900 dark:text-white truncate max-w-[130px]">{med.patient_name}</div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400">{med.room}</div>
                              </td>
                              <td className="px-3 py-2 text-center">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono text-[10px] font-bold border border-amber-500/20">
                                  <Clock size={10} /> {med.scheduled_time}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-center">
                                <span className={cn(
                                  'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border',
                                  med.status === 'Due Soon'
                                    ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 font-bold'
                                    : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20'
                                )}>
                                  {med.status}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 px-2.5 text-[10px] font-bold text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-500/10 border border-cyan-500/30 cursor-pointer"
                                  onClick={() => {
                                    toast.success(`Administered ${med.medicine_name} for ${med.patient_name}`);
                                    goTo('nurse-medications');
                                  }}
                                >
                                  Administer
                                </Button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-white/[0.02] border-t border-neutral-200/80 dark:border-white/10 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span>Verify dose & wristband before dispensing</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">Next Due: {upcomingMeds[0]?.scheduled_time || 'None'}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* INLINE ROW 2: Recent Station Activity & Shift / Bed Census */}
        {(tableView === 'all' || tableView === 'activities' || tableView === 'census') && (
          <div className={cn(
            'grid gap-4 items-stretch',
            tableView === 'all' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
          )}>
            {/* Table 3: Recent Station Activity */}
            {(tableView === 'all' || tableView === 'activities') && (
              <div className="flex flex-col justify-between h-full bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/90 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs backdrop-blur-[20px] transition-all">
                <div>
                  <div className="px-4 py-3 bg-neutral-50/80 dark:bg-white/[0.02] border-b border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-500 dark:text-purple-400 border border-purple-500/20 shrink-0">
                        <History size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white truncate">
                            Recent Station Activity
                          </h3>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
                            <span className="h-1.5 w-1.5 rounded-full bg-purple-500 animate-pulse" /> Live Audit
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">Real-time clinical actions audit log</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="relative">
                        <Search size={12} className="absolute left-2.5 top-2 text-neutral-400 pointer-events-none" />
                        <input
                          type="text"
                          value={activitySearch}
                          onChange={(e) => setActivitySearch(e.target.value)}
                          placeholder="Search logs..."
                          className="w-28 sm:w-36 pl-7 pr-2 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:border-purple-500 transition-all"
                        />
                        {activitySearch && (
                          <button
                            type="button"
                            onClick={() => setActivitySearch('')}
                            className="absolute right-1.5 top-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 text-xs px-1"
                          >
                            ×
                          </button>
                        )}
                      </div>
                      <Button size="sm" variant="secondary" className="text-xs h-7 px-2.5 cursor-pointer" onClick={() => goTo('nurse-tasks')}>
                        Audit Stream
                      </Button>
                    </div>
                  </div>

                  <div className={cn("overflow-x-auto overflow-y-auto scrollbar-thin", tableView === 'all' ? "h-[300px]" : "h-[420px]")}>
                    <table className="w-full min-w-[500px] table-auto text-left text-xs">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a]/95 backdrop-blur-sm text-[10px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">Event / Action</th>
                          <th className="px-3 py-2.5">Resource</th>
                          <th className="px-3 py-2.5">Details</th>
                          <th className="px-3 py-2.5 text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        {filteredRecentActivities.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-10 text-center text-neutral-400 dark:text-neutral-500 italic">
                              {activitySearch ? 'No matching logs found.' : 'No station activity recorded.'}
                            </td>
                          </tr>
                        ) : (
                          filteredRecentActivities.map((act, idx) => (
                            <tr key={`act-${idx}`} className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                              <td className="px-3 py-2.5">
                                <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border uppercase tracking-wider', getActionBadgeClass(act.action))}>
                                  {act.action}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-medium text-neutral-900 dark:text-white">
                                <span className="capitalize text-neutral-800 dark:text-neutral-200">{act.resource ? act.resource.replace(/_/g, ' ') : 'Station'}</span>
                              </td>
                              <td className="px-3 py-2.5 text-neutral-600 dark:text-neutral-400">
                                <span className="truncate block max-w-[200px]">{act.details || 'Station task recorded'}</span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-neutral-500 dark:text-neutral-400 text-[10px]">
                                {act.created_at ? new Date(act.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-white/[0.02] border-t border-neutral-200/80 dark:border-white/10 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span>Continuous background synchronization</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                    <CheckCircle2 size={12} /> Log synced
                  </span>
                </div>
              </div>
            )}

            {/* Table 4: Shift Handoff & Bed Census */}
            {(tableView === 'all' || tableView === 'census') && (
              <div className="flex flex-col justify-between h-full bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/90 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs backdrop-blur-[20px] transition-all">
                <div>
                  <div className="px-4 py-3 bg-neutral-50/80 dark:bg-white/[0.02] border-b border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-500 dark:text-cyan-400 border border-cyan-500/20 shrink-0">
                        <Clock size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white truncate">
                            Shift Handoff & Bed Census
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                            {activeShiftItem?.status || 'Active On Duty'}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">Roster details and bed census</p>
                      </div>
                    </div>

                    <Button size="sm" variant="secondary" className="text-xs h-7 px-2.5 cursor-pointer shrink-0" onClick={() => goTo('nurse-shifts')}>
                      Shift Schedule
                    </Button>
                  </div>

                  {/* Shift Roster Inline Info Strip */}
                  <div className="px-4 py-2 bg-neutral-100/60 dark:bg-white/[0.015] border-b border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold">Duty Nurse:</span>
                      <span className="text-neutral-900 dark:text-white font-semibold truncate max-w-[120px]">{currentUser?.name || 'Krishna (RN)'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold">Shift:</span>
                      <span className="text-neutral-900 dark:text-white font-semibold truncate max-w-[150px]">{shiftText}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold">Ward:</span>
                      <span className="text-blue-600 dark:text-cyan-400 font-semibold">{activeShiftItem?.ward || 'ICU & Inpatient'}</span>
                    </div>
                  </div>

                  <div className={cn("overflow-x-auto overflow-y-auto scrollbar-thin", tableView === 'all' ? "h-[258px]" : "h-[378px]")}>
                    <table className="w-full min-w-[500px] text-left text-xs table-auto">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a]/95 backdrop-blur-sm text-[10px] text-neutral-600 dark:text-neutral-400 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">Bed Category & Ward</th>
                          <th className="px-3 py-2.5 text-center">Census</th>
                          <th className="px-3 py-2.5 text-center">Occupancy Rate</th>
                          <th className="px-3 py-2.5 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white flex items-center gap-2">
                            <Bed size={14} className="text-amber-500 dark:text-amber-400 shrink-0" />
                            <div>
                              <div className="font-semibold text-neutral-900 dark:text-white">Occupied Inpatient Beds</div>
                              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">General ward and private care</div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-amber-600 dark:text-amber-400">{occupiedBedsCount}</td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.round((occupiedBedsCount / totalBedsCount) * 100)}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((occupiedBedsCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-semibold">Active Care</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white flex items-center gap-2">
                            <Heart size={14} className="text-emerald-500 dark:text-emerald-400 shrink-0" />
                            <div>
                              <div className="font-semibold text-neutral-900 dark:text-white">Available Beds (Sanitized)</div>
                              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">Ready for incoming patient admission</div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">{availableBedsCount}</td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.round((availableBedsCount / totalBedsCount) * 100)}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((availableBedsCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-semibold">Ready</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white flex items-center gap-2">
                            <AlertTriangle size={14} className="text-rose-500 dark:text-rose-400 shrink-0" />
                            <div>
                              <div className="font-semibold text-neutral-900 dark:text-white">Critical / ICU Ward Beds</div>
                              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">High-dependency intensive telemetry</div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-rose-600 dark:text-rose-400">{criticalCount}</td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.round((criticalCount / totalBedsCount) * 100)}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((criticalCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-bold">Priority Triage</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white flex items-center gap-2">
                            <Clock size={14} className="text-cyan-500 dark:text-cyan-400 shrink-0" />
                            <div>
                              <div className="font-semibold text-neutral-900 dark:text-white">Observation & Post-Op Recovery</div>
                              <div className="text-[10px] text-neutral-500 dark:text-neutral-400">Post-surgical recovery monitoring</div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-cyan-600 dark:text-cyan-400">{Math.max(1, Math.round(totalBedsCount * 0.15))}</td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-cyan-500" style={{ width: `${Math.round((Math.max(1, Math.round(totalBedsCount * 0.15)) / totalBedsCount) * 100)}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((Math.max(1, Math.round(totalBedsCount * 0.15)) / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 font-semibold">Monitored</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-white/[0.02] border-t border-neutral-200/80 dark:border-white/10 flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
                  <span>Capacity: <strong className="text-neutral-900 dark:text-white">{totalBedsCount} Beds</strong></span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">{availableBedsCount} Available For Admission</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* INLINE ROW 3: Real-Time Patient Health Monitor & AI Alert Center */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Left: Patient Telemetry & Health Monitor */}
        <GlassCard glow="cyan" className="flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-white/10 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  <Activity size={16} />
                </div>
                <div>
                  <h3 className="font-bold text-sm uppercase tracking-wider text-white">Live Patient Vitals Telemetry</h3>
                  <p className="text-[11px] text-neutral-400">Real-time ICU & inpatient telemetry streams</p>
                </div>
              </div>
              {/* Select Patient Dropdown */}
              <select
                className="w-full sm:w-auto rounded-xl bg-neutral-900 border border-white/15 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {displayPatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.room}
                  </option>
                ))}
              </select>
            </div>

            {/* Vitals Telemetry Grid */}
            <div className="grid grid-cols-2 gap-4 my-2">
              {vitalsList.map((v) => (
                <div key={v.label} className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <v.icon size={15} className={v.color} />
                      <span className="text-xs text-neutral-400 font-medium">{v.label}</span>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/5 text-neutral-300">{v.status}</span>
                  </div>
                  <p className="text-xl font-extrabold text-white tracking-tight">{v.value}</p>
                  <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-500"
                      initial={{ width: 0 }}
                      animate={{ width: `${v.pct}%` }}
                      transition={{ duration: 0.8 }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="pt-3 mt-2 border-t border-white/5 flex items-center justify-between">
            <span className="text-xs text-neutral-400">Monitoring: <strong className="text-white">{patient?.name || 'Selected Patient'}</strong> ({patient?.room || 'ICU'})</span>
            <Button size="sm" variant="secondary" className="text-xs h-7 cursor-pointer" onClick={() => goTo('nurse-vitals')}>
              Record Full Vitals
            </Button>
          </div>
        </GlassCard>

        {/* Right: AI Clinical Alert Center & Insights */}
        <GlassCard className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  <Bell size={16} />
                </div>
                <div>
                  <h3 className="font-bold text-sm uppercase tracking-wider text-white">AI Clinical Alert Center & Insights</h3>
                  <p className="text-[11px] text-neutral-400">Predictive warnings and real-time clinical anomaly flags</p>
                </div>
              </div>
              <Badge variant="ai" className="text-[10px]">AI Triage Engine</Badge>
            </div>

            {/* Active Alerts List */}
            <div className="space-y-2.5 mb-4">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-3 rounded-xl border flex items-start gap-2.5 ${a.severity === 'critical' ? 'bg-rose-500/10 border-rose-500/30 text-rose-300' : 'bg-amber-500/10 border-amber-500/30 text-amber-300'}`}
                >
                  <AlertTriangle size={16} className={`shrink-0 mt-0.5 ${a.severity === 'critical' ? 'text-rose-400' : 'text-amber-400'}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">{a.title}</p>
                    <p className="text-[11px] opacity-90 mt-0.5">{a.message}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Two Inline AI Insight Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {insights.slice(0, 2).map((i) => {
                const TrendIcon = i.trend === 'up' ? TrendingUp : i.trend === 'down' ? TrendingDown : Minus;
                return (
                  <div key={i.id} className="p-3 rounded-xl bg-purple-500/[0.05] border border-purple-500/20 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="p-1 rounded bg-purple-500/20 text-purple-300">
                          <Sparkles size={13} />
                        </div>
                        <Badge variant="ai" className="text-[9px] px-1.5 py-0">{i.confidence}% AI</Badge>
                      </div>
                      <h4 className="font-bold text-xs text-white">{typeof (i as any).title === 'object' ? ((i as any).title?.title || 'Clinical Flag') : String((i as any).title || '')}</h4>
                      <p className="text-[11px] text-neutral-400 mt-1 line-clamp-2">{typeof (i as any).description === 'object' ? ((i as any).description?.text || '') : String((i as any).description || '')}</p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2.5 text-[10px] text-neutral-400 font-medium">
                      <TrendIcon size={12} className={i.trend === 'up' ? 'text-emerald-400' : i.trend === 'down' ? 'text-rose-400' : 'text-neutral-400'} />
                      <span>{i.trend === 'up' ? 'Trending up' : i.trend === 'down' ? 'Attention needed' : 'Stable'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="pt-3 mt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-neutral-400">
            <span>Continuously analyzed against patient telemetry</span>
            <Button size="sm" variant="secondary" className="text-xs h-7 cursor-pointer" onClick={() => goTo('notifications')}>
              View All Alerts
            </Button>
          </div>
        </GlassCard>
      </div>

      {/* INLINE ROW 4: Inpatient Bed Monitoring Chart & Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Bed Monitoring Analytics Chart */}
        <AIPredictionChart
          title="Inpatient Bed Occupancy & Capacity Trend"
          subtitle="Hospital census vs available capacity forecasting"
          data={chartBedData}
          labelKey="label"
          variant="dark"
        />

        {/* Quick Access Toolbar */}
        <GlassCard className="flex flex-col justify-between">
          <div>
            <div className="border-b border-white/10 pb-3 mb-4">
              <h3 className="font-bold text-sm text-white">Nurse Station Quick Navigation</h3>
              <p className="text-[11px] text-neutral-400">Direct shortcuts to primary inpatient workflows</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {quickLinks.map((link) => (
                <button
                  key={link.page}
                  type="button"
                  onClick={() => goTo(link.page)}
                  className="flex flex-col items-start p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.06] hover:border-white/15 transition-all text-left cursor-pointer group"
                >
                  <div className="flex items-center justify-between w-full mb-2">
                    <link.icon size={16} className={`${link.color} group-hover:scale-110 transition-transform`} />
                    {link.count !== null && (
                      <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold bg-white/10 text-white">
                        {link.count}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-white group-hover:text-cyan-300 transition-colors">{link.label}</span>
                  <span className="text-[10px] text-neutral-400 mt-0.5 flex items-center gap-1">
                    Open page <ArrowRight size={9} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="pt-3 mt-4 border-t border-white/5 flex items-center justify-between text-[11px] text-neutral-400">
            <span>Nurse Station Terminal: #NS-04</span>
            <span className="text-cyan-400 font-mono font-semibold">Active Session</span>
          </div>
        </GlassCard>
      </div>
    </ResponsiveLayout>
  );
}
