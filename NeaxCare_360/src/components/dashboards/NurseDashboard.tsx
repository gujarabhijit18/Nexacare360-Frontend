import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
  LayoutGrid,
  Search,
  X,
  User,
  Stethoscope,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { getPatientNurseStatus } from '@/modules/nurse/data';
import { useRoleNav } from '@/hooks/useRoleNav';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { toast } from '@/hooks/useToast';
import { OFFLINE_PAGE_IDS, readOfflinePageSnapshot, saveOfflinePageSnapshot } from '@/offline';
import { isBrowserOffline } from '@/utils/networkConnectivity';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import {
  getNurseDashboardApi,
  getBedAnalyticsSummaryApi,
  listNursePatientsApi,
  listNurseMedicationSchedulesApi,
  listNurseTasksApi,
  listNurseShiftsApi,
  listNursesApi,
  listStaffApi,
  listDoctorsApi,
  listAppointmentsApi,
  getPatientAppointmentsApi,
  createEmergencyAlertApi,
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

const CODE_BLUE_EMERGENCY_TYPES = [
  'Emergency Code Blue / Cardiac Arrest',
  'Acute Respiratory Arrest / Intubation Needed',
  'Critical Vitals Collapse / Severe Hypotension',
  'Severe SpO2 Desaturation (<85%)',
  'Unresponsive / Acute Neurological Decline',
  'Severe Post-Op Hemorrhage / Shock',
];

interface DashboardPatient {
  id: string;
  dbId: number;
  name: string;
  code: string;
  room: string;
  doctor: string;
  status: string;
  assignmentStatus: string;
  notes?: string | null;
  updatedAt?: string;
  gender: string;
  bloodGroup: string;
  raw?: any;
}

const extractNumericPatientId = (p: any, fallbackIdx = 1): number => {
  if (typeof p?.dbId === 'number' && !Number.isNaN(p.dbId) && p.dbId > 0) return p.dbId;
  if (typeof p?.patient_id === 'number' && !Number.isNaN(p.patient_id) && p.patient_id > 0) return p.patient_id;
  if (typeof p?.id === 'number' && !Number.isNaN(p.id) && p.id > 0) return p.id;
  if (typeof p?.raw?.dbId === 'number' && !Number.isNaN(p.raw.dbId) && p.raw.dbId > 0) return p.raw.dbId;
  if (typeof p?.raw?.patient_id === 'number' && !Number.isNaN(p.raw.patient_id) && p.raw.patient_id > 0) return p.raw.patient_id;
  if (typeof p?.raw?.id === 'number' && !Number.isNaN(p.raw.id) && p.raw.id > 0) return p.raw.id;
  const parsed = parseInt(String(p?.dbId || p?.patient_id || p?.id || '').replace(/\D/g, ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackIdx;
};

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
  const { nt } = useNurseTranslation();

  const nurseId = useMemo(() => {
    const verifiedDb =
      localStorage.getItem('nexacare_current_nurse_db_id') ||
      localStorage.getItem('nexacare_current_nurse_numeric_id');
    const authUserId = currentUser?.id ? Number(currentUser.id) : null;
    if (verifiedDb && Number(verifiedDb) > 0 && Number(verifiedDb) < 1000000 && Number(verifiedDb) !== authUserId && Number(verifiedDb) !== 24) {
      return Number(verifiedDb);
    }
    const parsed = parseNurseId(
      currentNurseId ||
      (currentUser as any)?.nurseId ||
      (currentUser as any)?.nurse_id ||
      currentUser?.dbId
    );
    return parsed === 24 || (authUserId && parsed === authUserId) ? 1 : parsed;
  }, [currentNurseId, currentUser]);

  const [dashboardData, setDashboardData] = useState<NurseDashboardResponse | null>(null);
  const [bedSummary, setBedSummary] = useState<any | null>(null);
  const [liveAssignedPatients, setLiveAssignedPatients] = useState<any[]>([]);
  const [liveUpcomingMeds, setLiveUpcomingMeds] = useState<any[]>([]);
  const [liveRecentActivities, setLiveRecentActivities] = useState<any[]>([]);
  const [liveShifts, setLiveShifts] = useState<any[]>([]);
  const [liveDoctors, setLiveDoctors] = useState<any[]>([]);
  const [liveAppointments, setLiveAppointments] = useState<any[]>([]);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [tableView, setTableView] = useState<'all' | 'patients' | 'medications' | 'activities' | 'census'>('all');

  // Table search & filter states
  const [patientSearch, setPatientSearch] = useState('');
  const [patientTriageFilter] = useState<'all' | 'critical' | 'stable' | 'observation'>('all');
  const [patientGenderFilter, setPatientGenderFilter] = useState<string>('all');
  const [patientBloodGroupFilter, setPatientBloodGroupFilter] = useState<string>('all');
  const [medSearch, setMedSearch] = useState('');
  const [medStatusFilter] = useState<'all' | 'due_soon' | 'scheduled'>('all');
  const [activitySearch, setActivitySearch] = useState('');

  // Emergency Code Blue Modal states
  const [showCodeBlueModal, setShowCodeBlueModal] = useState<boolean>(false);
  const [codeBluePatientId, setCodeBluePatientId] = useState<string>('');
  const [codeBlueAppointmentId, setCodeBlueAppointmentId] = useState<string>('');
  const [codeBluePatientAppointments, setCodeBluePatientAppointments] = useState<any[]>([]);
  const [loadingCodeBlueAppointments, setLoadingCodeBlueAppointments] = useState<boolean>(false);
  const [codeBlueEmergencyType, setCodeBlueEmergencyType] = useState<string>(CODE_BLUE_EMERGENCY_TYPES[0]);
  const [codeBlueNotes, setCodeBlueNotes] = useState<string>('');
  const [isSendingEmergencyAlert, setIsSendingEmergencyAlert] = useState<boolean>(false);

  useOverlayScrollLock(showCodeBlueModal);

  const resolveActiveNurseId = useCallback(async (): Promise<number> => {
    const authUserId = currentUser?.id ? Number(currentUser.id) : null;
    const userKey = currentUser?.id ? `nexacare_nurse_id_u_${currentUser.id}` : null;
    const userCached = userKey ? localStorage.getItem(userKey) : null;
    if (userCached && Number(userCached) > 0 && Number(userCached) < 1000000 && Number(userCached) !== authUserId && Number(userCached) !== 24) {
      return Number(userCached);
    }

    try {
      const [nursesRes, staffRes] = await Promise.allSettled([
        listNursesApi({ size: 100 }),
        listStaffApi({ size: 100 }),
      ]);

      let nurseItems: any[] = [];
      if (nursesRes.status === 'fulfilled') {
        const dataObj: any = (nursesRes.value as any)?.data ?? nursesRes.value;
        nurseItems = Array.isArray(dataObj?.items)
          ? dataObj.items
          : Array.isArray(dataObj?.data?.items)
          ? dataObj.data.items
          : (Array.isArray(dataObj) ? dataObj : []);
      }

      let staffItems: any[] = [];
      if (staffRes.status === 'fulfilled') {
        const sObj: any = (staffRes.value as any)?.data ?? staffRes.value;
        staffItems = Array.isArray(sObj?.items)
          ? sObj.items
          : Array.isArray(sObj?.data?.items)
          ? sObj.data.items
          : (Array.isArray(sObj) ? sObj : []);
      }

      // 1. Direct match in registered nurses list by user_id, email, name, or code
      let matched = nurseItems.find((n: any) => {
        if (currentUser?.id && (String(n.user_id) === String(currentUser.id) || Number(n.user_id) === Number(currentUser.id))) return true;
        if (currentUser?.dbId && (String(n.user_id) === String(currentUser.dbId) || Number(n.user_id) === Number(currentUser.dbId))) return true;
        if (currentUser?.email && n.email && n.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()) return true;
        if (currentUser?.name && (n.full_name || n.name) && (n.full_name || n.name).trim().toLowerCase() === currentUser.name.trim().toLowerCase()) return true;
        if (currentUser?.userCode && (String(n.nurse_code) === String(currentUser.userCode) || String(n.id) === String(currentUser.userCode))) return true;
        if (currentNurseId && (String(n.id) === String(currentNurseId) || String(n.nurse_code) === String(currentNurseId))) return true;
        return false;
      });

      // 2. Cross-reference via staff directory if nurse record wasn't directly matched
      if (!matched && staffItems.length > 0) {
        const matchedStaff = staffItems.find((s: any) => {
          if (currentUser?.id && (String(s.user_id) === String(currentUser.id) || Number(s.user_id) === Number(currentUser.id))) return true;
          if (currentUser?.email && s.email && s.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()) return true;
          if (currentUser?.name && s.full_name && s.full_name.trim().toLowerCase() === currentUser.name.trim().toLowerCase()) return true;
          if (currentUser?.userCode && s.staff_code && s.staff_code === currentUser.userCode) return true;
          return false;
        });
        if (matchedStaff) {
          matched = nurseItems.find((n: any) =>
            (matchedStaff.user_id && Number(n.user_id) === Number(matchedStaff.user_id)) ||
            (matchedStaff.id && (Number(n.staff_id) === Number(matchedStaff.id) || Number(n.id) === Number(matchedStaff.id)))
          );
        }
      }

      if (matched?.id && Number(matched.id) < 1000000 && Number(matched.id) !== 24 && (!authUserId || Number(matched.id) !== authUserId)) {
        const resolved = Number(matched.id);
        localStorage.setItem('nexacare_current_nurse_db_id', String(resolved));
        localStorage.setItem('nexacare_current_nurse_numeric_id', String(resolved));
        if (userKey) localStorage.setItem(userKey, String(resolved));
        return resolved;
      }

      // 3. Fallback to first valid registered nurse entity (excluding user auth id)
      const firstValid = nurseItems.find((n: any) => n.id && Number(n.id) !== 24 && (!authUserId || Number(n.id) !== authUserId));
      if (firstValid?.id) {
        const resolved = Number(firstValid.id);
        localStorage.setItem('nexacare_current_nurse_db_id', String(resolved));
        localStorage.setItem('nexacare_current_nurse_numeric_id', String(resolved));
        if (userKey) localStorage.setItem(userKey, String(resolved));
        return resolved;
      }
    } catch (err) {
      console.warn('Failed to resolve active nurse ID in dashboard:', err);
    }

    const fallback = nurseId && nurseId !== 24 && (!authUserId || nurseId !== authUserId) ? nurseId : 1;
    return fallback;
  }, [currentUser, currentNurseId, nurseId]);

  const fetchAllDashboardData = useCallback(async (isManual = false) => {
    try {
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      if (isBrowserOffline()) {
        const snapshot = readOfflinePageSnapshot<any>(OFFLINE_PAGE_IDS.nurseDashboard);
        if (snapshot?.data) {
          if (snapshot.data.dashboardData) setDashboardData(snapshot.data.dashboardData);
          if (snapshot.data.bedSummary) setBedSummary(snapshot.data.bedSummary);
          if (snapshot.data.liveAssignedPatients) setLiveAssignedPatients(snapshot.data.liveAssignedPatients);
          if (snapshot.data.liveDoctors) setLiveDoctors(snapshot.data.liveDoctors);
        }
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const effectiveNurseId = await resolveActiveNurseId();

      const [dashRes, bedRes, patRes, medRes, taskRes, shiftRes, docRes, apptsRes] = await Promise.allSettled([
        getNurseDashboardApi(),
        getBedAnalyticsSummaryApi(),
        listNursePatientsApi(effectiveNurseId),
        listNurseMedicationSchedulesApi(),
        listNurseTasksApi(effectiveNurseId),
        listNurseShiftsApi(effectiveNurseId),
        listDoctorsApi({ page: 1, size: 1000 }).catch(() => null),
        listAppointmentsApi({ page: 1, size: 1000 }).catch(() => null),
        refreshPatients ? refreshPatients() : Promise.resolve(),
        refreshAppointments ? refreshAppointments() : Promise.resolve(),
      ]);

      if (dashRes.status === 'fulfilled') {
        const dashPayload = (dashRes.value as any)?.data ?? dashRes.value;
        if (dashPayload && typeof dashPayload === 'object') {
          setDashboardData(dashPayload);
        }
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
          setLiveRecentActivities(taskItems.map((tItem: any, idx: number) => ({
            id: tItem.id || idx + 1,
            action: tItem.type || tItem.status || 'task_update',
            resource: tItem.patient_name || 'nurse_station',
            details: tItem.notes || tItem.description || `${tItem.type || 'Clinical Task'} recorded for ${tItem.patient_name || 'Inpatient'}`,
            created_at: tItem.due_date || tItem.created_at || new Date().toISOString(),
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

      if (apptsRes && apptsRes.status === 'fulfilled' && (apptsRes as any).value) {
        const rawAppts: any = ((apptsRes as any).value as any)?.data?.data ?? ((apptsRes as any).value as any)?.data ?? (apptsRes as any).value;
        const apptItems = Array.isArray(rawAppts?.items)
          ? rawAppts.items
          : Array.isArray(rawAppts?.data?.items)
          ? rawAppts.data.items
          : Array.isArray(rawAppts)
          ? rawAppts
          : [];
        if (apptItems.length > 0) {
          setLiveAppointments(apptItems);
        }
      }

      setLastRefreshedAt(new Date());
      saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.nurseDashboard, {
        dashboardData: dashRes.status === 'fulfilled' ? ((dashRes.value as any)?.data ?? dashRes.value) : null,
        bedSummary: bedRes.status === 'fulfilled' ? bedRes.value?.data : null,
        liveAssignedPatients: patRes.status === 'fulfilled'
          ? (Array.isArray((patRes.value as any)?.data?.items)
            ? (patRes.value as any).data.items
            : Array.isArray((patRes.value as any)?.data)
              ? (patRes.value as any).data
              : [])
          : [],
        liveDoctors: docRes.status === 'fulfilled'
          ? (Array.isArray(((docRes as any).value as any)?.data?.items)
            ? ((docRes as any).value as any).data.items
            : [])
          : [],
      });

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

  const assignedPatients = useMemo(
    () => patients.filter(p => p.status !== 'Discharged'),
    [patients]
  );

  // Dynamic values using live API responses from GET /api/v1/nurse/dashboard
  const assignedCount = dashboardData?.assigned_patients ?? (liveAssignedPatients.length > 0 ? liveAssignedPatients.length : assignedPatients.length);
  const todayPatientsCount = dashboardData?.today_patients ?? assignedCount;
  const medsDueCount = dashboardData?.pending_medications ?? 0;
  const criticalCount = dashboardData?.critical_patients ?? 0;
  const pendingTasksCount = dashboardData?.doctor_instructions ?? 0;
  const occupiedBedsCount = dashboardData?.occupied_beds ?? bedSummary?.occupied_beds ?? 0;
  const availableBedsCount = dashboardData?.available_beds ?? bedSummary?.available_beds ?? 0;
  const totalBedsCount = Math.max(1, bedSummary?.total_beds ?? (occupiedBedsCount + availableBedsCount || 1));

  // 1. Assigned Patients Data Preparation (prioritizing dashboardData.assigned_patients_list from GET /api/v1/nurse/dashboard)
  const rawAssigned = useMemo(
    () =>
      Array.isArray(dashboardData?.assigned_patients_list)
        ? dashboardData.assigned_patients_list
        : (liveAssignedPatients.length > 0 ? liveAssignedPatients : null),
    [dashboardData?.assigned_patients_list, liveAssignedPatients]
  );

  // Hospital doctors directory for dynamic attending doctor resolution
  const allHospitalDoctors = useMemo(() => {
    if (liveDoctors && liveDoctors.length > 0) return liveDoctors;
    return demoDoctors;
  }, [liveDoctors]);

  // Combined live + context appointments deduplicated across sources
  const allAppointments = useMemo(() => {
    const combined = [...liveAppointments, ...(Array.isArray(appointments) ? appointments : [])];
    const seen = new Set<string>();
    const unique: any[] = [];
    combined.forEach((a: any, idx: number) => {
      if (!a) return;
      const key = String(a.id ?? a.appointment_number ?? `idx-${idx}`);
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(a);
      }
    });
    return unique;
  }, [liveAppointments, appointments]);

  const formatDoctorDisplayName = useCallback((rawName: unknown): string => {
    if (typeof rawName !== 'string') return '';
    const trimmed = rawName.trim();
    if (!trimmed || trimmed === '—' || trimmed.toLowerCase() === 'dr. sarah smith') return '';
    return /^dr\.?\s/i.test(trimmed) ? trimmed : `Dr. ${trimmed}`;
  }, []);

  const resolveAppointmentDoctorName = useCallback((appt: any): string => {
    if (!appt) return '';
    const directCandidates = [
      appt.doctor_name,
      appt.doctorName,
      appt.attending_doctor_name,
      appt.doctor?.name,
      appt.doctor?.full_name,
      appt.doctor?.first_name ? `${appt.doctor.first_name} ${appt.doctor.last_name || ''}`.trim() : '',
      typeof appt.doctor === 'string' ? appt.doctor : '',
    ];
    for (const candidate of directCandidates) {
      const formatted = formatDoctorDisplayName(candidate);
      if (formatted) return formatted;
    }

    const docId = appt.doctor_id ?? appt.doctorId ?? appt.doctor?.id;
    if (docId !== undefined && docId !== null && docId !== '' && allHospitalDoctors.length > 0) {
      const found = allHospitalDoctors.find(
        (d: any) => String(d.id) === String(docId) || String(d.doctor_id) === String(docId)
      );
      if (found) {
        const name = found.name || found.full_name || `${found.first_name || ''} ${found.last_name || ''}`.trim();
        const formatted = formatDoctorDisplayName(name);
        if (formatted) return formatted;
      }
    }
    return '';
  }, [allHospitalDoctors, formatDoctorDisplayName]);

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
      const formatted = formatDoctorDisplayName(c);
      if (formatted) return formatted;
    }

    // 2. Doctor ID lookup in hospital doctors
    const docId = p.doctor_id || p.doctorId || p.assigned_doctor_id || p.raw?.doctor_id;
    if (docId && allHospitalDoctors.length > 0) {
      const found = allHospitalDoctors.find(
        (d: any) => String(d.id) === String(docId) || String(d.doctor_id) === String(docId)
      );
      if (found) {
        const name = found.name || found.full_name || `${found.first_name || ''} ${found.last_name || ''}`.trim();
        const formatted = formatDoctorDisplayName(name);
        if (formatted) return formatted;
      }
    }

    // 3. Match from appointments associated with this patient
    const pIdStr = String(p.patient_id || p.id || p.patientCode || p.code || '');
    const pCodeStr = String(p.patient_code || p.patientCode || p.code || '');
    const pNameStr = String(p.name || `${p.first_name || ''} ${p.last_name || ''}`).trim().toLowerCase();

    const matchedAppt = allAppointments.find((a: any) => {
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
      const apptDoc = resolveAppointmentDoctorName(matchedAppt);
      if (apptDoc) return apptDoc;
    }

    // 4. Distribute across available hospital doctors based on patient ID / index
    if (allHospitalDoctors.length > 0) {
      const numSeed = Math.abs(Number(String(p.patient_id || p.id || idx).replace(/\D/g, '')) || idx);
      const assignedDoc = allHospitalDoctors[numSeed % allHospitalDoctors.length];
      if (assignedDoc) {
        const dName = assignedDoc.name || assignedDoc.full_name || `${assignedDoc.first_name || ''} ${assignedDoc.last_name || ''}`.trim();
        const formatted = formatDoctorDisplayName(dName);
        if (formatted) return formatted;
      }
    }

    return '—';
  }, [allHospitalDoctors, allAppointments, formatDoctorDisplayName, resolveAppointmentDoctorName]);

  const displayPatients: DashboardPatient[] = useMemo(() => {
    if (rawAssigned) {
      return rawAssigned.map((p, idx) => {
        const dbId = extractNumericPatientId(p, idx + 1);
        const contextMatch = patients.find(
          cp => Number(cp.dbId) === dbId || String(cp.id) === String(p.patient_code || p.patient_id)
        );
        return {
          id: String(p.patient_id || p.id || dbId),
          dbId,
          name: p.first_name
            ? `${p.first_name} ${p.last_name || ''}`.trim()
            : (p.name || contextMatch?.name || `Patient #${dbId}`),
          code: p.patient_code || (p.patient_id ? `PAT-${p.patient_id}` : `P-${1001 + idx}`),
          room: p.room || p.bed || contextMatch?.room || `Ward-${101 + (idx % 4)} (Bed ${(idx % 3) + 1})`,
          doctor: resolvePatientDoctor(p, idx),
          status: p.patient_status || p.status || 'Stable',
          assignmentStatus: p.assignment_status || 'Assigned',
          notes: p.notes || null,
          updatedAt: p.updated_at || '',
          gender: p.gender || p.patient_gender || (contextMatch as any)?.gender || '',
          bloodGroup: p.blood_group || p.bloodGroup || (contextMatch as any)?.bloodGroup || '',
          raw: p,
        };
      });
    }

    return assignedPatients.map((p, idx) => {
      const nurseStatus = getPatientNurseStatus(p.status, p.aiRiskLevel);
      const dbId = extractNumericPatientId(p, idx + 1);
      return {
        id: String(p.id),
        dbId,
        name: p.name,
        code: p.id,
        room: p.room || `Ward-${101 + (idx % 3)}`,
        doctor: resolvePatientDoctor(p, idx),
        status: nurseStatus,
        assignmentStatus: 'Primary Care',
        gender: (p as any).gender || '',
        bloodGroup: (p as any).bloodGroup || (p as any).blood_group || '',
        raw: p,
      };
    });
  }, [rawAssigned, assignedPatients, patients, resolvePatientDoctor]);

  // Keep selectedId synced to displayPatients
  useEffect(() => {
    if (displayPatients.length > 0) {
      const exists = displayPatients.some(p => String(p.id) === String(selectedId));
      if (!selectedId || !exists) {
        setSelectedId(String(displayPatients[0].id));
      }
    }
  }, [displayPatients, selectedId]);

  const activeDisplayPatient = useMemo(() => {
    return displayPatients.find(p => String(p.id) === String(selectedId)) || displayPatients[0];
  }, [displayPatients, selectedId]);

  const patient = useMemo(() => {
    if (activeDisplayPatient) {
      const ctxMatch = patients.find(
        p => Number(p.dbId) === activeDisplayPatient.dbId || String(p.id) === String(activeDisplayPatient.id)
      );
      return {
        ...ctxMatch,
        id: activeDisplayPatient.id,
        name: activeDisplayPatient.name,
        room: activeDisplayPatient.room,
        vitals: (ctxMatch as any)?.vitals || (activeDisplayPatient.raw as any)?.vitals,
      };
    }
    return patients[0];
  }, [activeDisplayPatient, patients]);

  // Selected patient inside the Emergency Code Blue Modal
  const selectedCodeBluePatient = useMemo(() => {
    if (!codeBluePatientId) return null;
    return (
      displayPatients.find(
        p => String(p.id) === String(codeBluePatientId) || String(p.dbId) === String(codeBluePatientId)
      ) || null
    );
  }, [displayPatients, codeBluePatientId]);

  const allAppointmentsRef = useRef<any[]>(allAppointments);
  allAppointmentsRef.current = allAppointments;

  const selectedCodeBluePatientRef = useRef<DashboardPatient | null>(selectedCodeBluePatient);
  selectedCodeBluePatientRef.current = selectedCodeBluePatient;

  const selectedCodeBluePatientDbId = selectedCodeBluePatient?.dbId ?? 0;
  const selectedCodeBluePatientKey = selectedCodeBluePatient
    ? `${selectedCodeBluePatient.id}:${selectedCodeBluePatient.dbId}`
    : '';

  const getAppointmentOptionKey = useCallback((appt: any): string => {
    return String(appt?.id ?? appt?.appointment_number ?? '');
  }, []);

  const formatAppointmentOptionLabel = useCallback((appt: any): string => {
    const codePart = appt?.appointment_number || (appt?.id ? `APT-#${appt.id}` : 'Appointment');
    const dateTimePart = [appt?.appointment_date || appt?.date, appt?.appointment_time || appt?.time]
      .filter(Boolean)
      .join(' ');
    const docPart = resolveAppointmentDoctorName(appt);
    const statusPart = appt?.appointment_status || appt?.status;
    return [
      dateTimePart ? `${codePart} (${dateTimePart})` : codePart,
      docPart,
      statusPart,
    ]
      .filter(Boolean)
      .join(' — ');
  }, [resolveAppointmentDoctorName]);

  // Populate & fetch appointments for the selected Code Blue patient
  useEffect(() => {
    const targetPatient = selectedCodeBluePatientRef.current;
    if (!showCodeBlueModal || !targetPatient) {
      setCodeBluePatientAppointments([]);
      setCodeBlueAppointmentId('');
      setLoadingCodeBlueAppointments(false);
      return;
    }

    const pDbIdStr = String(targetPatient.dbId || '');
    const pIdStr = String(targetPatient.id || '');
    const pCodeStr = String(targetPatient.code || '').trim().toLowerCase();
    const pNameStr = String(targetPatient.name || '').trim().toLowerCase();

    const matchesSelectedPatient = (a: any) => {
      const aPId = String(a?.patient_id ?? a?.patientId ?? a?.patient?.id ?? '');
      const aPCode = String(a?.patient_code ?? a?.patientCode ?? '').trim().toLowerCase();
      const aPName = String(a?.patient_name ?? a?.patientName ?? a?.patient?.name ?? '').trim().toLowerCase();
      return (
        (pDbIdStr && aPId === pDbIdStr) ||
        (pIdStr && aPId === pIdStr) ||
        (pCodeStr && aPCode && aPCode === pCodeStr) ||
        (pNameStr && aPName && aPName === pNameStr)
      );
    };

    const isCompletedAppointment = (a: any) => {
      const status = String(a?.appointment_status ?? a?.status ?? '').trim().toLowerCase();
      return status === 'completed';
    };

    const mergeAndSortAppointments = (primary: any[], secondary: any[]) => {
      const map = new Map<string, any>();
      [...secondary, ...primary].forEach((a: any, idx: number) => {
        if (!a || !isCompletedAppointment(a)) return;
        const key = getAppointmentOptionKey(a) || `idx-${idx}`;
        map.set(key, a);
      });
      return Array.from(map.values()).sort((a: any, b: any) => {
        const dA = String(a?.appointment_date || a?.date || a?.created_at || '');
        const dB = String(b?.appointment_date || b?.date || b?.created_at || '');
        if (dA !== dB) return dB.localeCompare(dA);
        const tA = String(a?.appointment_time || a?.time || '');
        const tB = String(b?.appointment_time || b?.time || '');
        if (tA !== tB) return tB.localeCompare(tA);
        return (Number(b?.id) || 0) - (Number(a?.id) || 0);
      });
    };

    const cachedMatches = mergeAndSortAppointments(
      allAppointmentsRef.current.filter(matchesSelectedPatient),
      []
    );
    setCodeBluePatientAppointments(cachedMatches);
    setCodeBlueAppointmentId(prev => {
      if (prev && cachedMatches.some(a => getAppointmentOptionKey(a) === String(prev))) {
        return prev;
      }
      return cachedMatches.length > 0 ? getAppointmentOptionKey(cachedMatches[0]) : '';
    });

    if (selectedCodeBluePatientDbId <= 0) {
      setLoadingCodeBlueAppointments(false);
      return;
    }

    let cancelled = false;
    const isRateLimitError = (err: any) => {
      const status = err?.response?.status ?? err?.status;
      const message = String(err?.message ?? err?.response?.data?.detail ?? '');
      return status === 429 || /429|too many requests/i.test(message);
    };

    const loadPatientAppts = async () => {
      setLoadingCodeBlueAppointments(true);
      try {
        let fetchedItems: any[] = [];
        let rateLimited = false;
        try {
          const res = await getPatientAppointmentsApi(selectedCodeBluePatientDbId);
          const raw: any = (res as any)?.data ?? res;
          fetchedItems = Array.isArray(raw?.items)
            ? raw.items
            : Array.isArray(raw?.data?.items)
            ? raw.data.items
            : Array.isArray(raw)
            ? raw
            : [];
        } catch (err) {
          rateLimited = isRateLimitError(err);
          fetchedItems = [];
        }

        if (!cancelled && !rateLimited && fetchedItems.length === 0) {
          try {
            const listRes = await listAppointmentsApi({
              patient_id: selectedCodeBluePatientDbId,
              page: 1,
              size: 100,
            });
            const rawList: any = (listRes as any)?.data ?? listRes;
            fetchedItems = Array.isArray(rawList?.items)
              ? rawList.items
              : Array.isArray(rawList?.data?.items)
              ? rawList.data.items
              : Array.isArray(rawList)
              ? rawList
              : [];
          } catch {
            fetchedItems = [];
          }
        }

        if (cancelled) return;
        const merged = mergeAndSortAppointments(fetchedItems, cachedMatches);
        setCodeBluePatientAppointments(merged);
        setCodeBlueAppointmentId(prev => {
          if (prev && merged.some(a => getAppointmentOptionKey(a) === String(prev))) {
            return prev;
          }
          return merged.length > 0 ? getAppointmentOptionKey(merged[0]) : '';
        });
      } finally {
        if (!cancelled) {
          setLoadingCodeBlueAppointments(false);
        }
      }
    };

    loadPatientAppts();
    return () => {
      cancelled = true;
    };
  }, [showCodeBlueModal, selectedCodeBluePatientKey, selectedCodeBluePatientDbId, getAppointmentOptionKey]);

  const selectedCodeBlueAppointment = useMemo(() => {
    if (!codeBlueAppointmentId || codeBluePatientAppointments.length === 0) return null;
    return (
      codeBluePatientAppointments.find(
        a => getAppointmentOptionKey(a) === String(codeBlueAppointmentId)
      ) || null
    );
  }, [codeBlueAppointmentId, codeBluePatientAppointments, getAppointmentOptionKey]);

  const isDoctorFromSelectedAppointment = useMemo(() => {
    return Boolean(selectedCodeBlueAppointment && resolveAppointmentDoctorName(selectedCodeBlueAppointment));
  }, [selectedCodeBlueAppointment, resolveAppointmentDoctorName]);

  const resolvedCodeBlueDoctor = useMemo(() => {
    if (selectedCodeBlueAppointment) {
      const apptDoctor = resolveAppointmentDoctorName(selectedCodeBlueAppointment);
      if (apptDoctor) return apptDoctor;
    }
    if (selectedCodeBluePatient?.doctor && selectedCodeBluePatient.doctor !== '—') {
      return selectedCodeBluePatient.doctor;
    }
    return 'Attending Physician';
  }, [selectedCodeBlueAppointment, selectedCodeBluePatient, resolveAppointmentDoctorName]);

  const selectedCodeBlueAppointmentLabel = useMemo(() => {
    if (!selectedCodeBlueAppointment) return '';
    return (
      selectedCodeBlueAppointment.appointment_number ||
      (selectedCodeBlueAppointment.id ? `#${selectedCodeBlueAppointment.id}` : '')
    );
  }, [selectedCodeBlueAppointment]);

  // 2. Upcoming Medications Data Preparation (prioritizing dashboardData.upcoming_medications from GET /api/v1/nurse/dashboard)
  const upcomingMeds = useMemo(() => {
    const rawUpcomingMeds = Array.isArray(dashboardData?.upcoming_medications)
      ? dashboardData.upcoming_medications
      : [];

    if (rawUpcomingMeds.length > 0) {
      return rawUpcomingMeds.map((m: any, idx: number) => {
        const matchedPat = displayPatients.find(
          p => Number(p.dbId) === Number(m.patient_id) || String(p.id) === String(m.patient_id)
        );
        return {
          patient_id: m.patient_id || idx + 1,
          patient_name: m.patient_name || matchedPat?.name || `Patient #${m.patient_id || idx + 1}`,
          room: m.room || matchedPat?.room || `Patient ID #${m.patient_id || idx + 1}`,
          medicine_name: m.medicine_name || m.name || 'Prescribed Medicine',
          dosage: m.dosage || m.dose || 'Prescribed Dose',
          route: m.route || 'Scheduled',
          scheduled_time: m.scheduled_time || m.time || 'Scheduled',
          status: m.status || (idx === 0 ? 'Due Soon' : 'Scheduled'),
        };
      });
    }

    if (liveUpcomingMeds.length > 0) {
      return liveUpcomingMeds.map((m: any, idx: number) => ({
        patient_id: m.patient_id || idx + 1,
        patient_name: m.patient_name || m.patient || `Patient #${m.patient_id || idx + 1}`,
        room: m.room || displayPatients.find(p => String(p.id) === String(m.patient_id))?.room || `Patient ID #${m.patient_id || idx + 1}`,
        medicine_name: m.medicine_name || m.name || 'Prescribed Medicine',
        dosage: m.dosage || m.dose || 'Standard dose',
        route: m.route || 'Oral',
        scheduled_time: m.scheduled_time || m.time || 'Scheduled',
        status: m.status || (idx === 0 ? 'Due Soon' : 'Scheduled'),
      }));
    }

    return [];
  }, [dashboardData?.upcoming_medications, liveUpcomingMeds, displayPatients]);

  // 3. Recent Activities Data Preparation (prioritizing dashboardData.recent_activities from GET /api/v1/nurse/dashboard)
  const recentActivities = useMemo(() => {
    const rawActivities = Array.isArray(dashboardData?.recent_activities)
      ? dashboardData.recent_activities
      : [];
    if (rawActivities.length > 0) {
      return rawActivities;
    }
    if (liveRecentActivities.length > 0) {
      return liveRecentActivities;
    }
    return [];
  }, [dashboardData?.recent_activities, liveRecentActivities]);

  // Filtered table datasets
  const filteredDisplayPatients = useMemo(() => {
    return displayPatients.filter((p) => {
      const q = patientSearch.trim().toLowerCase();
      const matchesQ = !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.room.toLowerCase().includes(q) ||
        p.doctor.toLowerCase().includes(q) ||
        (p.notes && p.notes.toLowerCase().includes(q)) ||
        (p.gender && p.gender.toLowerCase().includes(q)) ||
        (p.bloodGroup && p.bloodGroup.toLowerCase().includes(q));
      const matchesTriage =
        patientTriageFilter === 'all' ||
        p.status.toLowerCase().includes(patientTriageFilter);
      const matchesGender =
        patientGenderFilter === 'all' ||
        (p.gender && p.gender.toLowerCase() === patientGenderFilter.toLowerCase());
      const matchesBloodGroup =
        patientBloodGroupFilter === 'all' ||
        (p.bloodGroup && p.bloodGroup.toLowerCase() === patientBloodGroupFilter.toLowerCase());
      return matchesQ && matchesTriage && matchesGender && matchesBloodGroup;
    });
  }, [displayPatients, patientSearch, patientTriageFilter, patientGenderFilter, patientBloodGroupFilter]);

  const filteredUpcomingMeds = useMemo(() => {
    return upcomingMeds.filter((m) => {
      const q = medSearch.trim().toLowerCase();
      const matchesQ = !q ||
        String(m.medicine_name || '').toLowerCase().includes(q) ||
        String(m.patient_name || '').toLowerCase().includes(q) ||
        String(m.room || '').toLowerCase().includes(q) ||
        String(m.scheduled_time || '').toLowerCase().includes(q) ||
        String(m.dosage || '').toLowerCase().includes(q);
      const matchesStatus =
        medStatusFilter === 'all' ||
        (medStatusFilter === 'due_soon' && String(m.status || '').toLowerCase().includes('due')) ||
        (medStatusFilter === 'scheduled' && !String(m.status || '').toLowerCase().includes('due'));
      return matchesQ && matchesStatus;
    });
  }, [upcomingMeds, medSearch, medStatusFilter]);

  const filteredRecentActivities = useMemo(() => {
    return recentActivities.filter((act: any) => {
      const q = activitySearch.trim().toLowerCase();
      if (!q) return true;
      return (
        String(act.action || '').toLowerCase().includes(q) ||
        String(act.resource || '').toLowerCase().includes(q) ||
        String(act.details || '').toLowerCase().includes(q)
      );
    });
  }, [recentActivities, activitySearch]);

  // 4. Shift & Station Details Data (prioritizing dashboardData.shift_details from GET /api/v1/nurse/dashboard)
  const shiftDetailsList = useMemo(() => {
    if (Array.isArray(dashboardData?.shift_details) && dashboardData.shift_details.length > 0) {
      return dashboardData.shift_details;
    }
    if (liveShifts.length > 0) {
      return liveShifts;
    }
    return [];
  }, [dashboardData?.shift_details, liveShifts]);

  const activeShiftItem = shiftDetailsList[0];
  const shiftText = activeShiftItem
    ? `${activeShiftItem.shift_name || activeShiftItem.shift || 'Duty Shift'} (${activeShiftItem.start_time || '08:00 AM'} - ${activeShiftItem.end_time || '04:00 PM'})`
    : (currentUser?.shift || 'Morning Shift (08:00 AM - 04:00 PM)');

  // 5. Alerts Logic
  const apiAlerts = (dashboardData?.critical_alerts && dashboardData.critical_alerts.length > 0)
    ? dashboardData.critical_alerts
    : (dashboardData?.alerts || []);
  const alerts = apiAlerts.map((a: any, idx: number) => ({
    id: `api-alert-${idx}`,
    title: a.alert_type || a.title || 'Critical Patient Triage Alert',
    message: a.message || `${a.patient_name ? a.patient_name + ': ' : ''}${a.priority || 'High'} priority notification`,
    severity: (a.priority?.toLowerCase() === 'high' || a.priority?.toLowerCase() === 'critical' ? 'critical' : 'warning') as 'critical' | 'warning',
  }));
  const unreadAlertsCount = alerts.length;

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

  // Open / Close Emergency Code Blue Modal
  const handleCloseCodeBlueModal = useCallback(() => {
    if (isSendingEmergencyAlert) return;
    setShowCodeBlueModal(false);
    setLoadingCodeBlueAppointments(false);
  }, [isSendingEmergencyAlert]);

  useEffect(() => {
    if (!showCodeBlueModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseCodeBlueModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showCodeBlueModal, handleCloseCodeBlueModal]);

  const handleOpenCodeBlueModal = () => {
    setCodeBluePatientId('');
    setCodeBlueAppointmentId('');
    setCodeBluePatientAppointments([]);
    setLoadingCodeBlueAppointments(false);
    setCodeBlueEmergencyType(CODE_BLUE_EMERGENCY_TYPES[0]);
    setCodeBlueNotes('');
    setShowCodeBlueModal(true);
  };

  // 6. Transmit Emergency Code Blue Alert via Swagger API
  const handleConfirmAndTriggerCodeBlue = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSendingEmergencyAlert) return;

    if (!codeBluePatientId || !selectedCodeBluePatient) {
      toast.error('Please select a patient first before triggering Emergency Code Blue.');
      return;
    }

    setIsSendingEmergencyAlert(true);

    const cleanId = selectedCodeBluePatient.dbId;
    const patientName = selectedCodeBluePatient.name || `Patient #${cleanId}`;
    const roomName = selectedCodeBluePatient.room || activeShiftItem?.ward || 'ICU & General Inpatient Care';
    const doctorName = resolvedCodeBlueDoctor;
    const nurseName = currentUser?.name || 'Staff Nurse';
    const emergencyType = codeBlueEmergencyType || 'Emergency Code Blue';
    const customNote = codeBlueNotes.trim()
      ? ` Clinical Observations: ${codeBlueNotes.trim()}.`
      : '';
    const apptSnippet = selectedCodeBlueAppointmentLabel
      ? ` [Appt: ${selectedCodeBlueAppointmentLabel}]`
      : '';
    const alertMessage = `[CODE BLUE - ATTN: ${doctorName}]${apptSnippet} ${emergencyType} triggered by ${nurseName} for ${patientName} (ID: #${cleanId}, ${roomName}).${customNote} Immediate resuscitation & bedside physician response requested.`;

    const rawSelectedApptId = selectedCodeBlueAppointment?.id ?? codeBlueAppointmentId;
    const parsedApptId = rawSelectedApptId
      ? (typeof rawSelectedApptId === 'number'
        ? rawSelectedApptId
        : parseInt(String(rawSelectedApptId).replace(/\D/g, ''), 10))
      : NaN;
    const numericAppointmentId = Number.isFinite(parsedApptId) && parsedApptId > 0 ? parsedApptId : undefined;

    try {
      // 1. Dispatch emergency alert to backend Swagger endpoint (POST /api/v1/nurse/emergency-alert)
      await createEmergencyAlertApi({
        patient_id: cleanId,
        ...(numericAppointmentId ? { appointment_id: numericAppointmentId } : {}),
        emergency_type: emergencyType,
        message: alertMessage,
      });

      // 2. Local notification trigger for global banner/toast
      triggerEmergencyAlert(alertMessage);

      toast.success(
        `Emergency Code Blue alert broadcasted to ${doctorName} for ${patientName}!`
      );

      setShowCodeBlueModal(false);
      setCodeBluePatientId('');
      setCodeBlueAppointmentId('');
      setCodeBluePatientAppointments([]);
      setCodeBlueNotes('');

      // 3. Refresh dashboard live alerts & stats
      await fetchAllDashboardData(false);
    } catch (err: any) {
      console.error('Failed to dispatch emergency alert via API:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to dispatch Emergency Code Blue alert.');
    } finally {
      setIsSendingEmergencyAlert(false);
    }
  };

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-white/[0.02] border border-white/5 p-4 rounded-2xl backdrop-blur-sm min-w-0">
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 shrink-0">
            <Activity size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h1 className="text-xl md:text-2xl font-extrabold text-neutral-900 dark:text-white tracking-tight break-words">{nt.dashboard.stationTitle}</h1>
              {loading && (
                <span className="inline-flex items-center text-[11px] text-cyan-600 dark:text-cyan-400 gap-1 bg-cyan-500/10 px-2.5 py-0.5 rounded-full border border-cyan-500/20 whitespace-nowrap shrink-0">
                  <Loader2 size={11} className="animate-spin" /> {nt.common.syncing}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-300 mt-0.5 break-words leading-relaxed">
              {nt.dashboard.activeShift}: <span className="font-semibold text-neutral-800 dark:text-neutral-100">{shiftText}</span> · {nt.dashboard.wardTitle}: <span className="font-semibold text-neutral-800 dark:text-neutral-100">{activeShiftItem?.ward || 'ICU & General Inpatient Care'}</span> · <span className="text-[11px] text-neutral-400 whitespace-nowrap">{nt.dashboard.synced}: {lastRefreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start lg:self-auto">
          <RefreshButton
            onClick={() => fetchAllDashboardData(true)}
            loading={refreshing || loading}
            title={nt.dashboard.refreshDashboard || nt.common.refresh}
          />
          <Button
            variant="destructive"
            size="sm"
            disabled={isSendingEmergencyAlert}
            className="shadow-lg shadow-rose-950/30 gap-1.5 font-bold cursor-pointer transition-all active:scale-95 disabled:opacity-70 whitespace-nowrap"
            onClick={handleOpenCodeBlueModal}
            title="Select Patient & Broadcast Emergency Code Blue Alert"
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

      {/* 8 Metric KPI Cards Grid */}
      <BentoGrid className="!grid !grid-cols-2 sm:!grid-cols-4 2xl:!grid-cols-8 !gap-2.5 sm:!gap-3 min-w-0">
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

      {/* CLINICAL INPATIENT TABLES SECTION WITH INLINE VIEW SELECTOR (Populated from GET /api/v1/nurse/dashboard) */}
      <div className="space-y-4 min-w-0">
        {/* Section Header & Inline View Switcher */}
        <div className="flex flex-col gap-3 bg-white dark:bg-white/[0.02] border border-neutral-200/80 dark:border-white/5 p-3.5 rounded-2xl shadow-xs min-w-0 overflow-hidden">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20 shrink-0">
              <ClipboardCheck size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h2 className="text-sm font-bold text-neutral-900 dark:text-white tracking-tight break-words">
                  {nt.dashboard.tablesSectionTitle || 'Clinical Inpatient Workspace Tables'}
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20 font-bold whitespace-nowrap shrink-0">
                  {nt.dashboard.tablesBadge || 'Live API Data'}
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 break-words leading-snug mt-0.5">
                {nt.dashboard.tablesSubtitle || 'Assigned patients, upcoming medications, station activities, and shift roster'}
              </p>
            </div>
          </div>

          {/* Inline Tab Controls */}
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-neutral-100/90 dark:bg-neutral-900/90 rounded-xl border border-neutral-200/80 dark:border-white/10 text-xs shadow-2xs w-full min-w-0">
            <button
              type="button"
              onClick={() => setTableView('all')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
                tableView === 'all'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <LayoutGrid size={13} className="shrink-0" />
              <span>{nt.dashboard.tabAllWorkspace || 'All Workspace'}</span>
            </button>
            <button
              type="button"
              onClick={() => setTableView('patients')}
              className={cn(
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
                tableView === 'patients'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <Users size={13} className="shrink-0" />
              <span>{nt.dashboard.tabAssignedInpatients || 'Assigned Patients'}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold shrink-0',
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
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
                tableView === 'medications'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <Pill size={13} className="shrink-0" />
              <span>{nt.dashboard.tabUpcomingMeds || 'Upcoming Medications'}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold shrink-0',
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
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
                tableView === 'activities'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <History size={13} className="shrink-0" />
              <span>{nt.dashboard.tabRecentActivities || 'Recent Activities'}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold shrink-0',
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
                'px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
                tableView === 'census'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-neutral-700 hover:text-neutral-950 hover:bg-white dark:text-neutral-300 dark:hover:text-white dark:hover:bg-white/10 font-semibold'
              )}
            >
              <Bed size={13} className="shrink-0" />
              <span>{nt.dashboard.tabBedCensus || 'Shift & Bed Census'}</span>
            </button>
          </div>
        </div>

        {/* INLINE ROW 1: Assigned Patients Status & Upcoming Medications */}
        {(tableView === 'all' || tableView === 'patients' || tableView === 'medications') && (
          <div className={cn(
            'grid gap-4 items-stretch min-w-0',
            tableView === 'all' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
          )}>
            {/* Table 1: Assigned Patients List (from dashboardData.assigned_patients_list) */}
            {(tableView === 'all' || tableView === 'patients') && (
              <div className="flex flex-col justify-between h-full min-w-0 bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/90 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs backdrop-blur-[20px] transition-all">
                <div className="min-w-0">
                  <div className="px-4 py-3 bg-neutral-50/80 dark:bg-white/[0.02] border-b border-neutral-200/80 dark:border-white/10 flex flex-col gap-2.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/20 shrink-0">
                          <Users size={15} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white break-words">
                              {nt.dashboard.assignedPatientsStatus || 'Assigned Patients Status'}
                            </h3>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 whitespace-nowrap shrink-0">
                              {filteredDisplayPatients.length} {nt.dashboard.active || 'Active'}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 break-words leading-snug">
                            {nt.dashboard.assignedPatientsSubtitle || 'Inpatients assigned to current nurse station'}
                          </p>
                        </div>
                      </div>

                      <Button size="sm" variant="secondary" className="text-xs h-7 px-2.5 cursor-pointer whitespace-nowrap shrink-0" onClick={() => goTo('patients')}>
                        {nt.dashboard.btnPatients || 'Patients'}
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full min-w-0">
                      <div className="relative flex-1 min-w-[130px] max-w-full sm:max-w-[200px]">
                        <Search size={12} className="absolute left-2.5 top-2 text-neutral-400 pointer-events-none" />
                        <input
                          type="text"
                          value={patientSearch}
                          onChange={(e) => setPatientSearch(e.target.value)}
                          placeholder={nt.dashboard.searchPatientPlaceholder || 'Search patient...'}
                          className="w-full pl-7 pr-6 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-blue-500 transition-all"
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

                      <select
                        value={patientGenderFilter}
                        onChange={(e) => setPatientGenderFilter(e.target.value)}
                        className="h-7 px-2 py-0.5 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-blue-500 cursor-pointer min-w-0 max-w-full"
                        title="Filter by Gender"
                      >
                        <option value="all">{nt.common.allGenders}</option>
                        <option value="Male">{nt.common.male}</option>
                        <option value="Female">{nt.common.female}</option>
                        <option value="Other">{nt.common.other}</option>
                      </select>

                      <select
                        value={patientBloodGroupFilter}
                        onChange={(e) => setPatientBloodGroupFilter(e.target.value)}
                        className="h-7 px-2 py-0.5 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-800 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-blue-500 cursor-pointer min-w-0 max-w-full"
                        title="Filter by Blood Group"
                      >
                        <option value="all">{nt.common.allBloodGroups}</option>
                        <option value="A+">A+</option>
                        <option value="A-">A-</option>
                        <option value="B+">B+</option>
                        <option value="B-">B-</option>
                        <option value="AB+">AB+</option>
                        <option value="AB-">AB-</option>
                        <option value="O+">O+</option>
                        <option value="O-">O-</option>
                      </select>
                    </div>
                  </div>

                  <div className={cn('overflow-x-auto overflow-y-auto scrollbar-thin', tableView === 'all' ? 'h-[300px]' : 'h-[420px]')}>
                    <table className="w-full min-w-[520px] table-auto text-left text-xs">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a] backdrop-blur-sm text-[10px] text-neutral-700 dark:text-neutral-200 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">{nt.vitals?.thPatient || 'Patient'}</th>
                          <th className="px-3 py-2.5">{nt.dashboard.thRoomAndBed || 'Room / Assignment'}</th>
                          <th className="px-3 py-2.5">{nt.dashboard.thAttendingDoctor || 'Attending Doctor'}</th>
                          <th className="px-3 py-2.5 text-center">{nt.dashboard.thTriage || 'Patient Status'}</th>
                          <th className="px-3 py-2.5 text-right">{nt.common.actions || 'Actions'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        {filteredDisplayPatients.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-neutral-400 dark:text-neutral-500 italic">
                              {patientSearch || patientGenderFilter !== 'all' || patientBloodGroupFilter !== 'all'
                                ? (nt.dashboard.noMatchingPatients || 'No matching patients found')
                                : (nt.dashboard.noAssignedPatients || 'No assigned patients found')}
                            </td>
                          </tr>
                        ) : (
                          filteredDisplayPatients.map((p) => {
                            const isSelected = String(p.id) === String(selectedId);
                            return (
                              <tr
                                key={`${p.id}-${p.dbId}`}
                                onClick={() => setSelectedId(String(p.id))}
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
                                    <span className="truncate max-w-[140px]">{p.name}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5 ml-8 flex-wrap">
                                    <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                                      {p.code}
                                    </span>
                                    {p.gender && (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-white/10 text-neutral-600 dark:text-neutral-300 font-medium">
                                        {p.gender}
                                      </span>
                                    )}
                                    {p.bloodGroup && (
                                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 font-bold border border-rose-500/20">
                                        {p.bloodGroup}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-3 py-2">
                                  <div className="font-medium text-neutral-800 dark:text-neutral-200">{p.room}</div>
                                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                    {p.assignmentStatus}
                                    {p.notes ? ` · ${p.notes}` : ''}
                                  </div>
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
                                      setSelectedId(String(p.id));
                                      toast.info(`Viewing live telemetry for ${p.name}`);
                                    }}
                                    title={nt.dashboard.monitorTelemetry || 'View Telemetry'}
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
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-[#0b0f19] border-t border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-neutral-600 dark:text-neutral-300 min-w-0">
                  <span className="min-w-0 break-words">{nt.dashboard.clickPatientFocus || 'Click a patient row to focus telemetry'}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-100 min-w-0 break-words">
                    {nt.dashboard.selected || 'Selected:'} {patient?.name || nt.common.none || 'None'}
                  </span>
                </div>
              </div>
            )}

            {/* Table 2: Upcoming Medications Schedule (from dashboardData.upcoming_medications) */}
            {(tableView === 'all' || tableView === 'medications') && (
              <div className="flex flex-col justify-between h-full min-w-0 bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/90 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs backdrop-blur-[20px] transition-all">
                <div className="min-w-0">
                  <div className="px-4 py-3 bg-neutral-50/80 dark:bg-white/[0.02] border-b border-neutral-200/80 dark:border-white/10 flex flex-col gap-2.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 dark:text-amber-400 border border-amber-500/20 shrink-0">
                          <Pill size={15} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white break-words">
                              {nt.dashboard.upcomingMedsTitle || 'Upcoming Medications'}
                            </h3>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap shrink-0">
                              {filteredUpcomingMeds.length} {nt.dashboard.due || 'Scheduled'}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 break-words leading-snug">
                            {nt.dashboard.upcomingMedsSubtitle || 'Scheduled inpatient medication administrations'}
                          </p>
                        </div>
                      </div>

                      <Button size="sm" variant="secondary" className="text-xs h-7 px-2.5 cursor-pointer whitespace-nowrap shrink-0" onClick={() => goTo('nurse-medications')}>
                        {nt.dashboard.btnSchedule || 'Schedule'}
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full min-w-0">
                      <div className="relative flex-1 min-w-[140px] max-w-full sm:max-w-[240px]">
                        <Search size={12} className="absolute left-2.5 top-2 text-neutral-400 pointer-events-none" />
                        <input
                          type="text"
                          value={medSearch}
                          onChange={(e) => setMedSearch(e.target.value)}
                          placeholder={nt.dashboard.searchMedsSmallPlaceholder || 'Search medication...'}
                          className="w-full pl-7 pr-6 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-amber-500 transition-all"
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
                    </div>
                  </div>

                  <div className={cn('overflow-x-auto overflow-y-auto scrollbar-thin', tableView === 'all' ? 'h-[300px]' : 'h-[420px]')}>
                    <table className="w-full min-w-[520px] table-auto text-left text-xs">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a] backdrop-blur-sm text-[10px] text-neutral-700 dark:text-neutral-200 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">{nt.dashboard.thMedicationAndDose || 'Medication'}</th>
                          <th className="px-3 py-2.5">{nt.dashboard.thPatientAndBed || 'Patient'}</th>
                          <th className="px-3 py-2.5 text-center">{nt.dashboard.thScheduledTime || 'Scheduled Time'}</th>
                          <th className="px-3 py-2.5 text-center">{nt.common.status || 'Status'}</th>
                          <th className="px-3 py-2.5 text-right">{nt.dashboard.thAction || 'Action'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        {filteredUpcomingMeds.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-neutral-400 dark:text-neutral-500 italic">
                              {medSearch ? (nt.dashboard.noMatchingMeds || 'No matching medications found') : (nt.dashboard.noUpcomingMeds || 'No upcoming medications scheduled')}
                            </td>
                          </tr>
                        ) : (
                          filteredUpcomingMeds.map((med, idx) => (
                            <tr key={`med-row-${idx}`} className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                              <td className="px-3 py-2">
                                <div className="font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                                  <Pill size={12} className="text-amber-500 dark:text-amber-400 shrink-0" />
                                  <span className="truncate max-w-[160px]">{med.medicine_name}</span>
                                </div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono ml-4">
                                  {med.dosage} · {med.route}
                                </div>
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-medium text-neutral-900 dark:text-white truncate max-w-[140px]">
                                  {med.patient_name}
                                </div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">
                                  ID: #{med.patient_id} {med.room ? `· ${med.room}` : ''}
                                </div>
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
                                  {med.status === 'Due Soon' ? (nt.dashboard.dueSoon || 'Due Soon') : (med.status === 'Scheduled' ? (nt.dashboard.scheduled || 'Scheduled') : med.status)}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 px-2.5 text-[10px] font-bold text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-500/10 border border-cyan-500/30 cursor-pointer"
                                  onClick={() => goTo('nurse-medications')}
                                >
                                  {nt.dashboard.btnAdminister || 'Administer'}
                                </Button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-[#0b0f19] border-t border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-neutral-600 dark:text-neutral-300 min-w-0">
                  <span className="min-w-0 break-words">{nt.dashboard.verifyDoseHint || 'Verify dosage before administration'}</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400 min-w-0 break-words">
                    {nt.dashboard.nextDue || 'Next Due:'} {upcomingMeds[0]?.scheduled_time || nt.common.none || 'None'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* INLINE ROW 2: Recent Station Activity & Shift / Bed Census */}
        {(tableView === 'all' || tableView === 'activities' || tableView === 'census') && (
          <div className={cn(
            'grid gap-4 items-stretch min-w-0',
            tableView === 'all' ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
          )}>
            {/* Table 3: Recent Station Activity (from dashboardData.recent_activities) */}
            {(tableView === 'all' || tableView === 'activities') && (
              <div className="flex flex-col justify-between h-full min-w-0 bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/90 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs backdrop-blur-[20px] transition-all">
                <div className="min-w-0">
                  <div className="px-4 py-3 bg-neutral-50/80 dark:bg-white/[0.02] border-b border-neutral-200/80 dark:border-white/10 flex flex-col gap-2.5 min-w-0">
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-500 dark:text-purple-400 border border-purple-500/20 shrink-0">
                          <History size={15} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white break-words">
                              {nt.dashboard.recentActivityTitle || 'Recent Station Activities'}
                            </h3>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 whitespace-nowrap shrink-0">
                              <span className="h-1.5 w-1.5 rounded-full bg-purple-500 animate-pulse" /> {filteredRecentActivities.length} {nt.dashboard.liveAudit || 'Logs'}
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 dark:text-neutral-400 break-words leading-snug">
                            {nt.dashboard.recentActivitySubtitle || 'Real-time clinical actions and station audit logs'}
                          </p>
                        </div>
                      </div>

                      <Button size="sm" variant="secondary" className="text-xs h-7 px-2.5 cursor-pointer whitespace-nowrap shrink-0" onClick={() => goTo('nurse-tasks')}>
                        {nt.dashboard.btnAuditStream || 'Tasks'}
                      </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full min-w-0">
                      <div className="relative flex-1 min-w-[140px] max-w-full sm:max-w-[240px]">
                        <Search size={12} className="absolute left-2.5 top-2 text-neutral-400 pointer-events-none" />
                        <input
                          type="text"
                          value={activitySearch}
                          onChange={(e) => setActivitySearch(e.target.value)}
                          placeholder={nt.dashboard.searchLogsPlaceholder || 'Search logs...'}
                          className="w-full pl-7 pr-6 py-1 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-purple-500 transition-all"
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
                    </div>
                  </div>

                  <div className={cn('overflow-x-auto overflow-y-auto scrollbar-thin', tableView === 'all' ? 'h-[300px]' : 'h-[420px]')}>
                    <table className="w-full min-w-[500px] table-auto text-left text-xs">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a] backdrop-blur-sm text-[10px] text-neutral-700 dark:text-neutral-200 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">{nt.dashboard.thEventAction || 'Action'}</th>
                          <th className="px-3 py-2.5">{nt.dashboard.thResource || 'Resource'}</th>
                          <th className="px-3 py-2.5">{nt.dashboard.thDetails || 'Details'}</th>
                          <th className="px-3 py-2.5 text-right">{nt.common.time || 'Time'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        {filteredRecentActivities.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-10 text-center text-neutral-400 dark:text-neutral-500 italic">
                              {activitySearch ? (nt.dashboard.noMatchingLogs || 'No matching activity logs') : (nt.dashboard.noStationActivity || 'No recent station activity recorded')}
                            </td>
                          </tr>
                        ) : (
                          filteredRecentActivities.map((act: any, idx: number) => (
                            <tr key={`act-${act.id || idx}`} className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                              <td className="px-3 py-2.5">
                                <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md font-mono text-[10px] font-bold border uppercase tracking-wider', getActionBadgeClass(act.action))}>
                                  {act.action}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-medium text-neutral-900 dark:text-white">
                                <span className="capitalize text-neutral-800 dark:text-neutral-200">
                                  {act.resource ? String(act.resource).replace(/_/g, ' ') : 'Station'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-neutral-600 dark:text-neutral-400">
                                <span className="truncate block max-w-[220px]" title={act.details || ''}>
                                  {act.details || `${act.action || 'Activity'} on ${act.resource || 'station'}`}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-right font-mono text-neutral-500 dark:text-neutral-400 text-[10px] whitespace-nowrap">
                                {act.created_at
                                  ? new Date(act.created_at).toLocaleString([], {
                                      month: 'short',
                                      day: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : 'Recent'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-[#0b0f19] border-t border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-neutral-600 dark:text-neutral-300 min-w-0">
                  <span className="min-w-0 break-words">{nt.dashboard.continuousSync || 'Synced with nurse station activity feed'}</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 whitespace-nowrap shrink-0">
                    <CheckCircle2 size={12} /> {nt.dashboard.logSynced || 'Live Synced'}
                  </span>
                </div>
              </div>
            )}

            {/* Table 4: Shift Handoff & Bed Census (from dashboardData.shift_details & bed counts) */}
            {(tableView === 'all' || tableView === 'census') && (
              <div className="flex flex-col justify-between h-full min-w-0 bg-white dark:bg-[#0b0f19]/80 border border-neutral-200/90 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs backdrop-blur-[20px] transition-all">
                <div className="min-w-0">
                  <div className="px-4 py-3 bg-neutral-50/80 dark:bg-white/[0.02] border-b border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 min-w-0">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-500 dark:text-cyan-400 border border-cyan-500/20 shrink-0">
                        <Clock size={15} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-white break-words">
                            {nt.dashboard.shiftHandoffTitle || 'Shift Details & Bed Census'}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap shrink-0">
                            {activeShiftItem?.status || nt.dashboard.activeOnDuty || 'Active'}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 break-words leading-snug">
                          {nt.dashboard.shiftHandoffSubtitle || 'Current nurse shift schedule and inpatient bed occupancy'}
                        </p>
                      </div>
                    </div>

                    <Button size="sm" variant="secondary" className="text-xs h-7 px-2.5 cursor-pointer whitespace-nowrap shrink-0" onClick={() => goTo('nurse-shifts')}>
                      {nt.dashboard.btnShiftSchedule || 'Shift Schedule'}
                    </Button>
                  </div>

                  {/* Shift Roster Inline Info Strip */}
                  <div className="px-4 py-2 bg-neutral-100/60 dark:bg-white/[0.04] border-b border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-300 uppercase font-bold shrink-0">{nt.dashboard.dutyNurse || 'Duty Nurse:'}</span>
                      <span className="text-neutral-900 dark:text-white font-semibold truncate max-w-[160px]">{currentUser?.name || 'Nurse'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-300 uppercase font-bold shrink-0">{nt.dashboard.shift || 'Shift:'}</span>
                      <span className="text-neutral-900 dark:text-white font-semibold break-words min-w-0">{shiftText}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[10px] text-neutral-600 dark:text-neutral-300 uppercase font-bold">Date:</span>
                      <span className="text-blue-600 dark:text-cyan-400 font-mono font-semibold whitespace-nowrap">
                        {activeShiftItem?.shift_date || new Date().toISOString().slice(0, 10)}
                      </span>
                    </div>
                  </div>

                  <div className={cn('overflow-x-auto overflow-y-auto scrollbar-thin', tableView === 'all' ? 'h-[258px]' : 'h-[378px]')}>
                    <table className="w-full min-w-[500px] text-left text-xs table-auto">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a] backdrop-blur-sm text-[10px] text-neutral-700 dark:text-neutral-200 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">{nt.dashboard.thBedCategoryWard || 'Category / Shift Item'}</th>
                          <th className="px-3 py-2.5 text-center">{nt.dashboard.thCensus || 'Count / Time'}</th>
                          <th className="px-3 py-2.5 text-center">{nt.dashboard.thOccupancyRate || 'Share / Date'}</th>
                          <th className="px-3 py-2.5 text-right">{nt.common.status || 'Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        {shiftDetailsList.map((s: any, idx: number) => (
                          <tr key={`shift-row-${s.id || idx}`} className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                            <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white">
                              <div className="flex items-center gap-2 min-w-0">
                                <Calendar size={14} className="text-blue-500 dark:text-blue-400 shrink-0" />
                                <div className="min-w-0">
                                  <div className="font-semibold text-neutral-900 dark:text-white break-words">
                                    Shift: {s.shift_name || 'Assigned Shift'}
                                  </div>
                                  <div className="text-[10px] text-neutral-500 dark:text-neutral-400 break-words">
                                    {s.notes || `Nurse ID #${s.nurse_id || nurseId}`}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-2 text-center font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                              {s.start_time || '—'} - {s.end_time || '—'}
                            </td>
                            <td className="px-3 py-2 text-center font-mono text-[11px] text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                              {s.shift_date || '—'}
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-semibold">
                                {s.status || 'Scheduled'}
                              </span>
                            </td>
                          </tr>
                        ))}
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white">
                            <div className="flex items-center gap-2 min-w-0">
                              <Bed size={14} className="text-amber-500 dark:text-amber-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-white break-words">{nt.dashboard.occupiedInpatientBeds || 'Occupied Inpatient Beds'}</div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 break-words">{nt.dashboard.occupiedBedsSubtitle || 'Currently allocated inpatient beds'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-amber-600 dark:text-amber-400">{occupiedBedsCount}</td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, Math.round((occupiedBedsCount / totalBedsCount) * 100))}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((occupiedBedsCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-semibold">{nt.dashboard.activeCare || 'Occupied'}</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white">
                            <div className="flex items-center gap-2 min-w-0">
                              <Heart size={14} className="text-emerald-500 dark:text-emerald-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-white break-words">{nt.dashboard.availableBedsSanitized || 'Available Sanitized Beds'}</div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 break-words">{nt.dashboard.availableBedsSubtitle || 'Ready for new patient admission'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">{availableBedsCount}</td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Math.round((availableBedsCount / totalBedsCount) * 100))}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((availableBedsCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-semibold">{nt.dashboard.ready || 'Ready'}</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white">
                            <div className="flex items-center gap-2 min-w-0">
                              <AlertTriangle size={14} className="text-rose-500 dark:text-rose-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-white break-words">{nt.dashboard.criticalIcuBeds || 'Critical Patients'}</div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 break-words">{nt.dashboard.criticalIcuBedsSubtitle || 'Patients requiring high-acuity monitoring'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-rose-600 dark:text-rose-400">{criticalCount}</td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.min(100, Math.round((criticalCount / totalBedsCount) * 100))}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((criticalCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-bold">{nt.dashboard.priorityTriage || 'Priority'}</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-[#0b0f19] border-t border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-neutral-600 dark:text-neutral-300 min-w-0">
                  <span className="min-w-0 break-words">{nt.dashboard.capacity || 'Total Capacity:'} <strong className="text-neutral-900 dark:text-white">{occupiedBedsCount + availableBedsCount} {nt.dashboard.beds || 'Beds'}</strong></span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">{availableBedsCount} {nt.dashboard.availableForAdmission || 'Available'}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Emergency Code Blue — Patient & Appointment Selection Modal */}
      {showCodeBlueModal && (
        <div
          data-overlay-scrollable
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-neutral-900/70 dark:bg-black/80 backdrop-blur-xs transition-opacity"
            onClick={handleCloseCodeBlueModal}
          />

          {/* Modal Dialog */}
          <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border-2 border-rose-500/80 dark:border-rose-600/80 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-2 p-4 sm:p-5 border-b border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 min-w-0">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-10 w-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-md shrink-0">
                  <ShieldAlert size={22} className="animate-pulse" />
                </div>
                <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                  <h3 className="font-extrabold text-sm sm:text-base text-rose-950 dark:text-rose-100 break-words">
                    Emergency Code Blue Confirmation
                  </h3>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-600 text-white whitespace-nowrap shrink-0">
                    STAT
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isSendingEmergencyAlert}
                onClick={handleCloseCodeBlueModal}
                className="p-1.5 rounded-lg text-rose-500 hover:text-rose-800 dark:hover:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleConfirmAndTriggerCodeBlue} className="p-4 sm:p-5 space-y-4">
              {/* Step 1: Patient Selection (Required) */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-700 dark:text-slate-200 mb-1.5">
                  1. Select Patient for Emergency Code Blue <span className="text-rose-600">*</span>
                </label>
                <select
                  required
                  value={codeBluePatientId}
                  onChange={e => {
                    setCodeBluePatientId(e.target.value);
                    setCodeBlueAppointmentId('');
                  }}
                  className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-300 dark:border-slate-700 px-3 py-2.5 text-xs sm:text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 font-semibold cursor-pointer"
                >
                  <option value="">{nt.dashboard.selectPatientFirstRequired}</option>
                  {displayPatients.map(p => (
                    <option key={`${p.id}-${p.dbId}`} value={String(p.id)}>
                      {p.name} (ID: #{p.dbId}) — {p.room} {p.doctor && p.doctor !== '—' ? `• ${p.doctor}` : ''}
                    </option>
                  ))}
                </select>
                {!codeBluePatientId && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium mt-1">
                    You must select a patient above before triggering the Code Blue button.
                  </p>
                )}
              </div>

              {/* Step 2: Appointment Selection (updates Target Physician/Doctor Name) */}
              <div>
                <label className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-neutral-700 dark:text-slate-200 mb-1.5">
                  <span>2. Select Appointment</span>
                  {loadingCodeBlueAppointments && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium normal-case text-cyan-600 dark:text-cyan-400">
                      <Loader2 size={11} className="animate-spin" /> Loading...
                    </span>
                  )}
                </label>
                <select
                  value={codeBlueAppointmentId}
                  disabled={!selectedCodeBluePatient || (loadingCodeBlueAppointments && codeBluePatientAppointments.length === 0)}
                  onChange={e => setCodeBlueAppointmentId(e.target.value)}
                  className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-300 dark:border-slate-700 px-3 py-2.5 text-xs sm:text-sm text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {!selectedCodeBluePatient ? (
                    <option value="">{nt.dashboard.selectPatientFirst}</option>
                  ) : loadingCodeBlueAppointments && codeBluePatientAppointments.length === 0 ? (
                    <option value="">{nt.dashboard.loadingAppointments}</option>
                  ) : codeBluePatientAppointments.length === 0 ? (
                    <option value="">{nt.dashboard.noCompletedAppointments}</option>
                  ) : (
                    codeBluePatientAppointments.map((appt, idx) => {
                      const key = getAppointmentOptionKey(appt);
                      return (
                        <option key={key || `appt-${idx}`} value={key}>
                          {formatAppointmentOptionLabel(appt)}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              {/* Selected Patient & Target Physician Card */}
              {selectedCodeBluePatient && (
                <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-2 text-xs min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-200/60 dark:border-rose-900/50 pb-2 min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300 flex items-center gap-1.5 min-w-0">
                      <User size={13} className="shrink-0" /> Selected Patient Details
                    </span>
                    <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-rose-600 text-white whitespace-nowrap shrink-0">
                      Patient ID: #{selectedCodeBluePatient.dbId}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5 min-w-0">
                    <div className="min-w-0">
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400 block">Patient Name</span>
                      <strong className="text-neutral-900 dark:text-white text-xs sm:text-sm break-words block">
                        {selectedCodeBluePatient.name}
                      </strong>
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400 block">Ward / Bed Location</span>
                      <strong className="text-neutral-900 dark:text-white break-words block">
                        {selectedCodeBluePatient.room}
                      </strong>
                    </div>
                    {selectedCodeBlueAppointment && (
                      <div className="sm:col-span-2 pt-1 border-t border-rose-200/40 dark:border-rose-900/40 flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <span className="text-[11px] text-neutral-600 dark:text-slate-300 flex items-center gap-1.5 shrink-0">
                          <Calendar size={13} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
                          Selected Appointment:
                        </span>
                        <strong className="text-neutral-900 dark:text-white font-semibold sm:text-right break-words min-w-0">
                          {selectedCodeBlueAppointmentLabel}
                          {(selectedCodeBlueAppointment.appointment_date || selectedCodeBlueAppointment.date)
                            ? ` (${[
                                selectedCodeBlueAppointment.appointment_date || selectedCodeBlueAppointment.date,
                                selectedCodeBlueAppointment.appointment_time || selectedCodeBlueAppointment.time,
                              ]
                                .filter(Boolean)
                                .join(' ')})`
                            : ''}
                        </strong>
                      </div>
                    )}
                    <div className="sm:col-span-2 pt-1 border-t border-rose-200/40 dark:border-rose-900/40 flex flex-wrap items-center justify-between gap-2 min-w-0">
                      <span className="text-[11px] text-neutral-600 dark:text-slate-300 flex items-center gap-1.5 shrink-0">
                        <Stethoscope size={13} className="text-rose-600 dark:text-rose-400 shrink-0" />
                        Target Physician / Doctor:
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap justify-end min-w-0">
                        <strong className="text-rose-700 dark:text-rose-300 font-bold break-words">
                          {resolvedCodeBlueDoctor}
                        </strong>
                        {isDoctorFromSelectedAppointment && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 whitespace-nowrap shrink-0">
                            From Appointment
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Emergency Type & Clinical Note */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-700 dark:text-slate-200 mb-1">
                    3. Emergency Condition Type <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={codeBlueEmergencyType}
                    onChange={e => setCodeBlueEmergencyType(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-300 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 font-medium cursor-pointer"
                  >
                    {CODE_BLUE_EMERGENCY_TYPES.map(type => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-700 dark:text-slate-200 mb-1">
                    Bedside Clinical Observations (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g., Sudden cardiac arrest / unresponsiveness, CPR initiated, crash cart at bedside..."
                    value={codeBlueNotes}
                    onChange={e => setCodeBlueNotes(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-300 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                  />
                </div>
              </div>

              {/* Modal Footer Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5 border-t border-neutral-200 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSendingEmergencyAlert}
                  onClick={handleCloseCodeBlueModal}
                  className="h-9 px-4 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap"
                >
                  {nt.common.cancel}
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={!selectedCodeBluePatient || isSendingEmergencyAlert}
                  className="h-9 px-4 text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {isSendingEmergencyAlert ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <ShieldAlert size={14} />
                  )}
                  <span>
                    {isSendingEmergencyAlert
                      ? nt.dashboard.broadcastingCodeBlue
                      : nt.dashboard.confirmBroadcastCodeBlue}
                  </span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
