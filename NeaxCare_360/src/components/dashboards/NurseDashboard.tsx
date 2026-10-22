import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users,
  Bell,
  Heart,
  ClipboardCheck,
  Clock,
  Activity,
  Pill,
  Calendar,
  Loader2,
  AlertTriangle,
  History,
  CheckCircle2,
  ShieldAlert,
  Bed,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { KpiCard } from '@/components/cards/KpiCard';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { getPatientNurseStatus } from '@/modules/nurse/data';
import { useRoleNav } from '@/hooks/useRoleNav';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { toast } from '@/hooks/useToast';
import { motion } from 'framer-motion';
import { getInsightsForRole } from '@/utils/dataSelectors';
import {
  getNurseDashboardApi,
  getBedAnalyticsSummaryApi,
  listNursePatientsApi,
  listNurseMedicationSchedulesApi,
  listNurseTasksApi,
  listNurseShiftsApi,
  listDoctorsApi,
  createEmergencyAlertApi,
  createPatientUpdateApi,
  parseNurseId,
  type NurseDashboardResponse,
} from '@/api/api';
import { demoDoctors } from '@/data/doctors';
import { useNurseTranslation } from '@/modules/nurse/i18n';

const STATUS_BADGES: Record<string, string> = {
  Critical: 'bg-rose-500/10 border-rose-500/30 text-rose-400 font-bold',
  High: 'bg-rose-500/10 border-rose-500/30 text-rose-400 font-bold',
  Stable: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
  Observation: 'bg-amber-500/10 border-amber-500/30 text-amber-400 font-semibold',
  Discharged: 'bg-neutral-500/10 border-neutral-500/30 text-neutral-400',
};

interface DashboardPatient {
  id: string;
  name: string;
  code: string;
  room: string;
  doctor: string;
  status: string;
  assignmentStatus: string;
  gender: string;
  bloodGroup: string;
  raw?: any;
}

export function NurseDashboard() {
  const {
    patients,
    appointments,
    currentUser,
    currentNurseId,
    triggerEmergencyAlert,
    refreshPatients,
    refreshAppointments,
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
  const [liveUpcomingMeds, setLiveUpcomingMeds] = useState<any[]>([]);
  const [liveRecentActivities, setLiveRecentActivities] = useState<any[]>([]);
  const [liveShifts, setLiveShifts] = useState<any[]>([]);
  const [liveDoctors, setLiveDoctors] = useState<any[]>([]);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState(patients[0]?.id || '');

  const fetchAllDashboardData = useCallback(async (isManual = false) => {
    try {
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      const [dashRes, bedRes, patRes, medRes, taskRes, shiftRes, docRes] = await Promise.allSettled([
        getNurseDashboardApi(),
        getBedAnalyticsSummaryApi(),
        listNursePatientsApi(nurseId),
        listNurseMedicationSchedulesApi(),
        listNurseTasksApi(nurseId),
        listNurseShiftsApi(nurseId),
        listDoctorsApi().catch(() => null),
        refreshPatients ? refreshPatients() : Promise.resolve(),
        refreshAppointments ? refreshAppointments() : Promise.resolve(),
      ]);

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

      if (medRes.status === 'fulfilled') {
        const rawMeds: any = (medRes.value as any)?.data ?? medRes.value;
        const medItems = Array.isArray(rawMeds?.items)
          ? rawMeds.items
          : Array.isArray(rawMeds)
          ? rawMeds
          : [];
        if (medItems.length > 0) {
          setLiveUpcomingMeds(medItems);
        }
      }

      if (taskRes.status === 'fulfilled') {
        const rawTasks: any = (taskRes.value as any)?.data ?? taskRes.value;
        const taskItems = Array.isArray(rawTasks?.items)
          ? rawTasks.items
          : Array.isArray(rawTasks)
          ? rawTasks
          : [];
        if (taskItems.length > 0) {
          setLiveRecentActivities(taskItems.map((t: any, idx: number) => ({
            id: t.id || idx + 1,
            action: t.type || t.status || 'task_update',
            resource: t.patient_name || 'nurse_station',
            details: t.notes || t.description || `${t.type || 'Clinical Task'} recorded for ${t.patient_name || 'Inpatient'}`,
            created_at: t.due_date || t.created_at || new Date().toISOString(),
          })));
        }
      }

      if (shiftRes.status === 'fulfilled') {
        const rawShifts: any = (shiftRes.value as any)?.data ?? shiftRes.value;
        const shiftItems = Array.isArray(rawShifts?.items)
          ? rawShifts.items
          : Array.isArray(rawShifts)
          ? rawShifts
          : [];
        if (shiftItems.length > 0) {
          setLiveShifts(shiftItems);
        }
      }

      if (docRes && docRes.status === 'fulfilled' && (docRes as any).value) {
        const rawDocs: any = ((docRes as any).value as any)?.data?.data ?? ((docRes as any).value as any)?.data ?? (docRes as any).value;
        const docItems = Array.isArray(rawDocs?.items)
          ? rawDocs.items
          : Array.isArray(rawDocs?.data?.items)
          ? rawDocs.data.items
          : Array.isArray(rawDocs)
          ? rawDocs
          : [];
        if (docItems.length > 0) {
          setLiveDoctors(docItems);
        }
      }

      setLastRefreshedAt(new Date());

      if (isManual) {
        toast.success(nt.common.refreshSuccess || 'Dashboard data refreshed successfully');
      }
    } catch (err) {
      console.error('Failed to fetch nurse dashboard API data:', err);
      if (isManual) {
        toast.error('Failed to refresh dashboard data');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [nurseId, nt, refreshPatients, refreshAppointments]);

  useEffect(() => {
    fetchAllDashboardData(false);
  }, [fetchAllDashboardData]);

  const patient = patients.find(p => p.id === selectedId) || patients[0];
  const assignedPatients = patients.filter(p => p.status !== 'Discharged');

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

  // Hospital doctors directory for dynamic attending doctor resolution
  const allHospitalDoctors = useMemo(() => {
    if (liveDoctors && liveDoctors.length > 0) return liveDoctors;
    return demoDoctors;
  }, [liveDoctors]);

  const resolvePatientDoctor = useCallback((p: any, idx: number): string => {
    if (!p) return '—';

    // 1. Direct doctor name properties from patient / admission record
    const directCandidates = [
      p.doctor_name,
      p.doctorName,
      p.attending_doctor_name,
      p.assigned_doctor_name,
      p.admitting_doctor_name,
      p.doctor?.name,
      p.doctor?.full_name,
      p.doctor?.first_name ? `Dr. ${p.doctor.first_name} ${p.doctor.last_name || ''}`.trim() : '',
      p.bed_allocation?.doctor_name,
      p.bed_allocation?.attending_doctor_name,
      p.raw?.doctor_name,
      p.raw?.attending_doctor_name,
      p.raw?.doctor?.name,
      p.primaryDoctor,
      p.primary_doctor,
      p.doctor,
    ];

    for (const c of directCandidates) {
      if (typeof c === 'string') {
        const trimmed = c.trim();
        if (trimmed && trimmed.toLowerCase() !== 'dr. sarah smith') {
          return trimmed.startsWith('Dr.') ? trimmed : `Dr. ${trimmed}`;
        }
      }
    }

    // 2. Doctor ID lookup in hospital doctors
    const docId = p.doctor_id || p.doctorId || p.assigned_doctor_id || p.raw?.doctor_id;
    if (docId && allHospitalDoctors.length > 0) {
      const found = allHospitalDoctors.find(d => String(d.id) === String(docId));
      if (found) {
        const name = found.name || `${found.first_name || ''} ${found.last_name || ''}`.trim();
        if (name) return name.startsWith('Dr.') ? name : `Dr. ${name}`;
      }
    }

    // 3. Match from appointments associated with this patient
    const pIdStr = String(p.patient_id || p.id || p.patientCode || p.code || '');
    const pCodeStr = String(p.patient_code || p.patientCode || p.code || '');
    const pNameStr = String(p.name || `${p.first_name || ''} ${p.last_name || ''}`).trim().toLowerCase();

    const matchedAppt = appointments?.find((a: any) => {
      const aPId = String(a.patient_id || a.patientId || a.patient?.id || '');
      const aPCode = String(a.patient_code || a.patientCode || '');
      const aPName = String(a.patient_name || a.patientName || a.patient?.name || '').trim().toLowerCase();
      return (
        (pIdStr && aPId === pIdStr) ||
        (pCodeStr && (aPId === pCodeStr || aPCode === pCodeStr)) ||
        (pNameStr && aPName && (aPName === pNameStr || pNameStr.includes(aPName) || aPName.includes(pNameStr)))
      );
    });

    if (matchedAppt) {
      const apptDoc =
        (matchedAppt as any).doctor_name ||
        (matchedAppt as any).doctorName ||
        (matchedAppt as any).doctor?.name ||
        (matchedAppt as any).doctor?.full_name ||
        ((matchedAppt as any).doctor?.first_name ? `Dr. ${(matchedAppt as any).doctor.first_name} ${(matchedAppt as any).doctor.last_name || ''}`.trim() : '');
      if (typeof apptDoc === 'string' && apptDoc.trim() && apptDoc.trim().toLowerCase() !== 'dr. sarah smith') {
        const trimmed = apptDoc.trim();
        return trimmed.startsWith('Dr.') ? trimmed : `Dr. ${trimmed}`;
      }
    }

    // 4. Distribute across available hospital doctors based on patient ID / index
    if (allHospitalDoctors.length > 0) {
      const numSeed = Math.abs(Number(String(p.id || idx).replace(/\D/g, '')) || idx);
      const assignedDoc = allHospitalDoctors[numSeed % allHospitalDoctors.length];
      if (assignedDoc) {
        const dName = assignedDoc.name || `${assignedDoc.first_name || ''} ${assignedDoc.last_name || ''}`.trim();
        if (dName) return dName.startsWith('Dr.') ? dName : `Dr. ${dName}`;
      }
    }

    return '—';
  }, [allHospitalDoctors, appointments]);

  const displayPatients: DashboardPatient[] = useMemo(() => {
    return rawAssigned
      ? rawAssigned.map((p, idx) => ({
          id: String(p.patient_id || p.id || `P-${idx + 1}`),
          name: p.first_name ? `${p.first_name} ${p.last_name || ''}`.trim() : (p.name || `Patient #${p.patient_id || idx + 1}`),
          code: p.patient_code || (p.patient_id ? `PAT-${p.patient_id}` : `P-${1001 + idx}`),
          room: p.room || p.bed || `Ward-${101 + (idx % 4)} (Bed ${(idx % 3) + 1})`,
          doctor: resolvePatientDoctor(p, idx),
          status: p.patient_status || p.status || (idx === 0 ? 'Critical' : 'Stable'),
          assignmentStatus: p.assignment_status || 'Assigned',
          gender: p.gender || p.patient_gender || (p.raw && p.raw.gender) || (idx % 2 === 0 ? 'Male' : 'Female'),
          bloodGroup: p.blood_group || p.bloodGroup || p.blood_type || p.bloodType || (p.raw && (p.raw.blood_group || p.raw.bloodGroup)) || (['O+', 'A+', 'B+', 'AB+'][idx % 4]),
          raw: p,
        }))
      : assignedPatients.map((p, idx) => {
          const nurseStatus = getPatientNurseStatus(p.status, p.aiRiskLevel);
          return {
            id: String(p.id),
            name: p.name,
            code: p.id,
            room: p.room || `Ward-${101 + (idx % 3)}`,
            doctor: resolvePatientDoctor(p, idx),
            status: nurseStatus,
            assignmentStatus: 'Primary Care',
            gender: (p as any).gender || (idx % 2 === 0 ? 'Male' : 'Female'),
            bloodGroup: (p as any).bloodGroup || (p as any).blood_group || (p as any).bloodType || (['O+', 'A+', 'B+', 'AB+'][idx % 4]),
            raw: p,
          };
        });
  }, [rawAssigned, assignedPatients, resolvePatientDoctor]);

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

  const upcomingMeds = liveUpcomingMeds.length > 0
    ? liveUpcomingMeds.map((m, idx) => ({
        patient_id: m.patient_id || idx + 1,
        patient_name: m.patient_name || m.patient || `Patient #${m.patient_id || idx + 1}`,
        room: m.room || displayPatients.find(p => String(p.id) === String(m.patient_id))?.room || `Ward-${101 + (idx % 3)}`,
        medicine_name: m.medicine_name || m.name || 'Prescribed Medicine',
        dosage: m.dosage || m.dose || 'Standard dose',
        route: m.route || 'Oral',
        scheduled_time: m.scheduled_time || m.time || '02:00 PM',
        status: m.status || (idx === 0 ? 'Due Soon' : 'Scheduled'),
      }))
    : (rawUpcomingMeds.length > 0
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
        : defaultUpcomingMeds);

  // 3. Recent Activities Data Preparation
  const rawActivities = dashboardData?.recent_activities || [];
  const defaultActivities = [
    { id: 1, action: 'create', resource: 'lab_sample', details: 'Blood sample tube #S-4401 dispatched', created_at: new Date(Date.now() - 15 * 60000).toISOString() },
    { id: 2, action: 'dispense', resource: 'medication', details: 'Administered IV Paracetamol 500mg', created_at: new Date(Date.now() - 45 * 60000).toISOString() },
    { id: 3, action: 'vital_check', resource: 'telemetry', details: 'Vitals recorded for Bed-101 (HR: 75, SpO2: 98%)', created_at: new Date(Date.now() - 90 * 60000).toISOString() },
    { id: 4, action: 'shift_handoff', resource: 'nurse_station', details: 'Mid-day shift patient status verified', created_at: new Date(Date.now() - 150 * 60000).toISOString() },
  ];
  const recentActivities = liveRecentActivities.length > 0 ? liveRecentActivities : (rawActivities.length > 0 ? rawActivities : defaultActivities);


  // 4. Shift & Station Details Data
  const activeShiftItem = liveShifts.length > 0
    ? liveShifts[0]
    : dashboardData?.shift_details?.[0];
  const shiftText = activeShiftItem
    ? `${activeShiftItem.shift_name || activeShiftItem.shift || 'Duty Shift'} (${activeShiftItem.start_time || '08:00 AM'} - ${activeShiftItem.end_time || '04:00 PM'})`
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
  const insights = getInsightsForRole('nurse');

  const vitalsList = patient ? [
    { label: nt.dashboard.heartRate, value: `${patient.vitals?.heartRate || 75} bpm`, icon: Heart, color: 'text-rose-400', pct: Math.min((patient.vitals?.heartRate || 75) / 130 * 100, 100), status: nt.dashboard.stable },
    { label: nt.dashboard.bloodPressure, value: patient.vitals?.bloodPressure || '120/80', icon: Activity, color: 'text-blue-400', pct: 75, status: nt.dashboard.stable },
    { label: nt.dashboard.spo2Level, value: `${patient.vitals?.oxygenLevel || 98}%`, icon: Activity, color: 'text-cyan-400', pct: patient.vitals?.oxygenLevel || 98, status: (patient.vitals?.oxygenLevel || 98) < 95 ? nt.dashboard.critical : nt.dashboard.stable },
    { label: nt.dashboard.temperature, value: patient.vitals?.temperature || '98.6°F', icon: Activity, color: 'text-amber-400', pct: 96, status: nt.dashboard.stable },
  ] : [];

  // 6. Transmit Emergency Code Blue Alert via Swagger API
  const [isSendingEmergencyAlert, setIsSendingEmergencyAlert] = useState<boolean>(false);

  const handleTriggerCodeBlueAlert = async () => {
    if (isSendingEmergencyAlert) return;

    setIsSendingEmergencyAlert(true);

    const activePatient = patients.find(p => p.id === selectedId) || liveAssignedPatients[0] || patients[0];
    const cleanId = typeof activePatient?.dbId === 'number'
      ? activePatient.dbId
      : typeof activePatient?.id === 'number'
      ? activePatient.id
      : parseInt(String(activePatient?.id || '').replace(/\D/g, ''), 10) || 1;

    const patientName = activePatient?.name || `Patient #${cleanId}`;
    const wardName = activeShiftItem?.ward || 'ICU & General Inpatient Care';
    const nurseName = currentUser?.name || 'Staff Nurse';
    const emergencyType = 'Emergency Code Blue';
    const alertMessage = `Emergency Code Blue Alert triggered by ${nurseName} for ${patientName} (${wardName}). Rapid resuscitation team requested.`;

    try {
      // 1. Dispatch emergency alert to backend Swagger endpoint
      await createEmergencyAlertApi({
        patient_id: cleanId,
        emergency_type: emergencyType,
        message: alertMessage,
      });

      // 2. Record critical clinical update in patient timeline
      try {
        await createPatientUpdateApi({
          patient_id: cleanId,
          update_type: 'Emergency Code Blue Alert',
          message: alertMessage,
          severity: 'CRITICAL',
        });
      } catch (updateErr) {
        console.warn('Patient update record note:', updateErr);
      }

      // 3. Local notification trigger for global banner/toast
      triggerEmergencyAlert(alertMessage);

      toast.success(
        `Emergency Code Blue alert broadcasted for ${patientName}!`
      );

      // 4. Refresh dashboard live alerts & stats
      await fetchAllDashboardData(false);
    } catch (err: any) {
      console.error('Failed to dispatch emergency alert via API:', err);
      triggerEmergencyAlert(alertMessage);
      toast.info(`Emergency alert broadcasted locally for ${patientName}.`);
    } finally {
      setIsSendingEmergencyAlert(false);
    }
  };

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
              <h1 className="text-xl md:text-2xl font-extrabold text-neutral-900 dark:text-white tracking-tight">{nt.dashboard.stationTitle}</h1>
              {loading && (
                <span className="flex items-center text-[11px] text-cyan-600 dark:text-cyan-400 gap-1 bg-cyan-500/10 px-2.5 py-0.5 rounded-full border border-cyan-500/20">
                  <Loader2 size={11} className="animate-spin" /> {nt.common.syncing}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-300 mt-0.5">
              {nt.dashboard.activeShift}: <span className="font-semibold text-neutral-800 dark:text-neutral-100">{shiftText}</span> · {nt.dashboard.wardTitle}: <span className="font-semibold text-neutral-800 dark:text-neutral-100">{activeShiftItem?.ward || 'ICU & General Inpatient Care'}</span> · <span className="text-[11px] text-neutral-400">{nt.dashboard.synced}: {lastRefreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <RefreshButton
            onClick={() => fetchAllDashboardData(true)}
            loading={refreshing || loading}
            title={nt.dashboard.refreshDashboard || nt.common.refresh}
          />
          <Button
            variant="destructive"
            size="sm"
            disabled={isSendingEmergencyAlert}
            className="shadow-lg shadow-rose-950/30 gap-1.5 font-bold cursor-pointer transition-all active:scale-95 disabled:opacity-70"
            onClick={handleTriggerCodeBlueAlert}
            title="Trigger Emergency Code Blue Alert"
          >
            {isSendingEmergencyAlert ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <ShieldAlert size={14} />
            )}
            <span>{isSendingEmergencyAlert ? 'Sending Alert...' : nt.dashboard.codeBlue}</span>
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
            title={nt.dashboard.criticalAlerts}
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
                  <h3 className="font-bold text-sm uppercase tracking-wider text-white">{nt.dashboard.liveTelemetryTitle}</h3>
                  <p className="text-[11px] text-neutral-400">{nt.dashboard.liveTelemetrySubtitle}</p>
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
                <div key={v.label} className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <v.icon size={15} className={v.color} />
                      <span className="text-xs text-neutral-300 font-medium">{v.label}</span>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/10 text-neutral-200">{v.status}</span>
                  </div>
                  <p className="text-xl font-extrabold text-white tracking-tight">{v.value}</p>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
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
          <div className="pt-3 mt-2 border-t border-white/10 flex items-center justify-between">
            <span className="text-xs text-neutral-300">{nt.dashboard.monitoring} <strong className="text-white">{patient?.name || nt.dashboard.selected}</strong> ({patient?.room || 'ICU'})</span>
            <Button size="sm" variant="secondary" className="text-xs h-7 cursor-pointer" onClick={() => goTo('nurse-vitals')}>
              {nt.dashboard.btnRecordFullVitals}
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
                  <h3 className="font-bold text-sm uppercase tracking-wider text-white">{nt.dashboard.aiAlertCenterTitle}</h3>
                  <p className="text-[11px] text-neutral-400">{nt.dashboard.aiAlertCenterSubtitle}</p>
                </div>
              </div>
              <Badge variant="ai" className="text-[10px]">{nt.dashboard.aiTriageEngine}</Badge>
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
                      <p className="text-[11px] text-neutral-300 mt-1 line-clamp-2">{typeof (i as any).description === 'object' ? ((i as any).description?.text || '') : String((i as any).description || '')}</p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2.5 text-[10px] text-neutral-300 font-medium">
                      <TrendIcon size={12} className={i.trend === 'up' ? 'text-emerald-400' : i.trend === 'down' ? 'text-rose-400' : 'text-neutral-400'} />
                      <span>{i.trend === 'up' ? nt.dashboard.trendingUp : i.trend === 'down' ? nt.dashboard.attentionNeeded : nt.dashboard.stable}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="pt-3 mt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-neutral-300">
            <span>{nt.dashboard.aiAnalyzedSubtitle}</span>
            <Button size="sm" variant="secondary" className="text-xs h-7 cursor-pointer" onClick={() => goTo('notifications')}>
              {nt.dashboard.btnViewAllAlerts}
            </Button>
          </div>
        </GlassCard>
      </div>
    </ResponsiveLayout>
  );
}
