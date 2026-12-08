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
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useRoleNav } from '@/hooks/useRoleNav';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { toast } from '@/hooks/useToast';
import { OFFLINE_PAGE_IDS, readOfflinePageSnapshot, saveOfflinePageSnapshot } from '@/offline';
import { isBrowserOffline } from '@/utils/networkConnectivity';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import {
  formatLocalIsoDate,
  normalizeScheduleDayOfWeek,
  resolveValidEntityId,
} from '@/modules/nurse/services/nurseIdentityRules';
import {
  getNurseDashboardApi,
  getBedAnalyticsSummaryApi,
  getNurseByIdApi,
  getNurseShiftDetailsApi,
  getStaffScheduleApi,
  listNursePatientsApi,
  listNursePatientStatusesApi,
  listNurseMedicationSchedulesApi,
  listNurseMedicationLogsApi,
  listNurseEmergencyAlertsApi,
  listNurseTasksApi,
  listNurseShiftsApi,
  listDoctorsApi,
  listAppointmentsApi,
  getPatientAppointmentsApi,
  createEmergencyAlertApi,
  resolveAuthenticatedNurseIdApi,
  fetchAllPaginatedApi,
  clearApiCache,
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

const extractNumericPatientId = (p: any): number => {
  if (typeof p?.dbId === 'number' && !Number.isNaN(p.dbId) && p.dbId > 0) return p.dbId;
  if (typeof p?.patient_id === 'number' && !Number.isNaN(p.patient_id) && p.patient_id > 0) return p.patient_id;
  if (typeof p?.id === 'number' && !Number.isNaN(p.id) && p.id > 0) return p.id;
  if (typeof p?.raw?.dbId === 'number' && !Number.isNaN(p.raw.dbId) && p.raw.dbId > 0) return p.raw.dbId;
  if (typeof p?.raw?.patient_id === 'number' && !Number.isNaN(p.raw.patient_id) && p.raw.patient_id > 0) return p.raw.patient_id;
  if (typeof p?.raw?.id === 'number' && !Number.isNaN(p.raw.id) && p.raw.id > 0) return p.raw.id;
  const parsed = parseInt(String(p?.dbId || p?.patient_id || p?.id || '').replace(/\D/g, ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
};

export function NurseDashboard() {
  const {
    currentUser,
    currentNurseId,
    triggerEmergencyAlert,
  } = useApp();
  const { goTo } = useRoleNav();
  const { nt } = useNurseTranslation();
  const ntRef = useRef(nt);
  ntRef.current = nt;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const fetchSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [resolvedNurseId, setResolvedNurseId] = useState<number | null>(() => {
    const authUserId = currentUser?.id ? Number(currentUser.id) : null;
    if (authUserId && Number.isInteger(authUserId) && authUserId > 0) {
      const scoped = localStorage.getItem(`nexacare_nurse_id_u_${authUserId}`);
      if (scoped && /^\d+$/.test(scoped.trim())) {
        const n = Number(scoped.trim());
        if (n > 0 && n < 1000000) return n;
      }
    }
    return null;
  });

  const [dashboardData, setDashboardData] = useState<NurseDashboardResponse | null>(null);
  const [bedSummary, setBedSummary] = useState<any | null>(null);
  const [liveAssignedPatients, setLiveAssignedPatients] = useState<any[]>([]);
  const [livePatientStatuses, setLivePatientStatuses] = useState<any[]>([]);
  const [liveUpcomingMeds, setLiveUpcomingMeds] = useState<any[]>([]);
  const [liveMedicationLogs, setLiveMedicationLogs] = useState<any[]>([]);
  const [liveTasks, setLiveTasks] = useState<any[]>([]);
  const [liveEmergencyAlerts, setLiveEmergencyAlerts] = useState<any[]>([]);
  const [liveShifts, setLiveShifts] = useState<any[]>([]);
  const [liveShiftDetail, setLiveShiftDetail] = useState<any | null>(null);
  const [liveNurseProfile, setLiveNurseProfile] = useState<any | null>(null);
  const [liveStaffSchedule, setLiveStaffSchedule] = useState<any[]>([]);
  const [liveDoctors, setLiveDoctors] = useState<any[]>([]);
  const [liveAppointments, setLiveAppointments] = useState<any[]>([]);
  const [liveAssignedLoaded, setLiveAssignedLoaded] = useState(false);
  const [livePatientStatusesLoaded, setLivePatientStatusesLoaded] = useState(false);
  const [liveMedsLoaded, setLiveMedsLoaded] = useState(false);
  const [liveTasksLoaded, setLiveTasksLoaded] = useState(false);
  const [liveAlertsLoaded, setLiveAlertsLoaded] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [tableView, setTableView] = useState<'all' | 'patients' | 'medications' | 'activities' | 'census'>('all');

  // Table search & filter states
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

  const authIdentityKey = `${currentUser?.id ?? ''}:${currentNurseId ?? ''}`;

  // Clear dashboard state cleanly when logged-in user changes so old nurse data never bleeds through
  const prevUserIdRef = useRef<string | number | undefined>(currentUser?.id);
  useEffect(() => {
    if (prevUserIdRef.current !== currentUser?.id) {
      prevUserIdRef.current = currentUser?.id;
      fetchSeqRef.current += 1;
      setDashboardData(null);
      setBedSummary(null);
      setLiveAssignedPatients([]);
      setLivePatientStatuses([]);
      setLiveAssignedLoaded(false);
      setLivePatientStatusesLoaded(false);
      setLiveUpcomingMeds([]);
      setLiveMedicationLogs([]);
      setLiveMedsLoaded(false);
      setLiveTasks([]);
      setLiveTasksLoaded(false);
      setLiveEmergencyAlerts([]);
      setLiveAlertsLoaded(false);
      setLiveShifts([]);
      setLiveShiftDetail(null);
      setLiveNurseProfile(null);
      setLiveStaffSchedule([]);
      setLiveDoctors([]);
      setLiveAppointments([]);
      setResolvedNurseId(null);
      setSelectedId('');
    }
  }, [currentUser?.id]);

  const fetchAllDashboardData = useCallback(async (isManual = false) => {
    const seq = ++fetchSeqRef.current;
    try {
      if (isManual) {
        setRefreshing(true);
        clearApiCache('/nurses');
        clearApiCache('/nurse');
        clearApiCache('/patients');
        clearApiCache('/doctors');
        clearApiCache('/appointments');
        clearApiCache('/beds');
        clearApiCache('/staff');
      } else {
        setLoading(true);
      }

      if (isBrowserOffline()) {
        const snapshot = readOfflinePageSnapshot<any>(OFFLINE_PAGE_IDS.nurseDashboard);
        if (!mountedRef.current || seq !== fetchSeqRef.current) return;
        if (snapshot?.data) {
          if (snapshot.data.dashboardData) setDashboardData(snapshot.data.dashboardData);
          if (snapshot.data.bedSummary) setBedSummary(snapshot.data.bedSummary);
          if (Array.isArray(snapshot.data.liveAssignedPatients)) {
            setLiveAssignedPatients(snapshot.data.liveAssignedPatients);
            setLiveAssignedLoaded(true);
          }
          if (Array.isArray(snapshot.data.livePatientStatuses)) {
            setLivePatientStatuses(snapshot.data.livePatientStatuses);
            setLivePatientStatusesLoaded(true);
          }
          if (Array.isArray(snapshot.data.liveTasks)) {
            setLiveTasks(snapshot.data.liveTasks);
            setLiveTasksLoaded(true);
          }
          if (Array.isArray(snapshot.data.liveMedicationLogs)) {
            setLiveMedicationLogs(snapshot.data.liveMedicationLogs);
          }
          if (Array.isArray(snapshot.data.liveEmergencyAlerts)) {
            setLiveEmergencyAlerts(snapshot.data.liveEmergencyAlerts);
            setLiveAlertsLoaded(true);
          }
          if (snapshot.data.liveNurseProfile) setLiveNurseProfile(snapshot.data.liveNurseProfile);
          if (snapshot.data.liveShiftDetail) setLiveShiftDetail(snapshot.data.liveShiftDetail);
          if (Array.isArray(snapshot.data.liveStaffSchedule)) setLiveStaffSchedule(snapshot.data.liveStaffSchedule);
          if (Array.isArray(snapshot.data.liveDoctors)) setLiveDoctors(snapshot.data.liveDoctors);
        }
        return;
      }

      const [dashRes, bedRes, authNurseId] = await Promise.all([
        getNurseDashboardApi().catch(() => null),
        getBedAnalyticsSummaryApi().catch(() => null),
        resolveAuthenticatedNurseIdApi(currentUserRef.current, { forceRefresh: isManual }),
      ]);
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;

      const dashPayload = (dashRes as any)?.data?.data ?? (dashRes as any)?.data ?? dashRes;
      const dashNurseId =
        dashPayload?.nurse_id && Number.isInteger(Number(dashPayload.nurse_id)) && Number(dashPayload.nurse_id) > 0
          ? Number(dashPayload.nurse_id)
          : null;
      const effectiveNurseId = dashNurseId ?? authNurseId;
      if (effectiveNurseId !== null) {
        setResolvedNurseId(effectiveNurseId);
      }

      const bedPayload = (bedRes as any)?.data?.data ?? (bedRes as any)?.data ?? bedRes;
      if (dashPayload && typeof dashPayload === 'object') {
        setDashboardData(dashPayload);
      }
      if (bedPayload && typeof bedPayload === 'object') {
        setBedSummary(bedPayload);
      }

      const [
        patRes,
        patStatusRes,
        medRes,
        medLogsRes,
        taskRes,
        shiftRes,
        shiftDetailRes,
        nurseRes,
        alertsRes,
        docRes,
        apptsRes,
      ] = await Promise.allSettled([
        effectiveNurseId !== null
          ? fetchAllPaginatedApi((p) => listNursePatientsApi(effectiveNurseId, p), {}, 15)
          : Promise.resolve(null),
        effectiveNurseId !== null
          ? fetchAllPaginatedApi((p) => listNursePatientStatusesApi(effectiveNurseId, p), {}, 15)
          : Promise.resolve(null),
        listNurseMedicationSchedulesApi(),
        fetchAllPaginatedApi((p) => listNurseMedicationLogsApi(p), {}, 10),
        effectiveNurseId !== null
          ? fetchAllPaginatedApi((p) => listNurseTasksApi(effectiveNurseId, p), {}, 15)
          : Promise.resolve(null),
        effectiveNurseId !== null
          ? fetchAllPaginatedApi((p) => listNurseShiftsApi(effectiveNurseId, p), {}, 10)
          : Promise.resolve(null),
        effectiveNurseId !== null
          ? getNurseShiftDetailsApi(effectiveNurseId)
          : Promise.resolve(null),
        effectiveNurseId !== null
          ? getNurseByIdApi(effectiveNurseId)
          : Promise.resolve(null),
        listNurseEmergencyAlertsApi(),
        fetchAllPaginatedApi((p) => listDoctorsApi(p), {}, 10),
        fetchAllPaginatedApi((p) => listAppointmentsApi(p), {}, 10),
      ]);
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;

      let nextAssignedPatientsForSnapshot: any[] | null = null;
      if (patRes.status === 'fulfilled' && patRes.value !== null) {
        const patItems = (Array.isArray(patRes.value) ? patRes.value : []).filter(
          (p: any) => !p?.is_deleted
        );
        setLiveAssignedPatients(patItems);
        setLiveAssignedLoaded(true);
        nextAssignedPatientsForSnapshot = patItems;
      }

      let nextStatusesForSnapshot: any[] | null = null;
      if (patStatusRes.status === 'fulfilled' && patStatusRes.value !== null) {
        const statusItems = Array.isArray(patStatusRes.value) ? patStatusRes.value : [];
        setLivePatientStatuses(statusItems);
        setLivePatientStatusesLoaded(true);
        nextStatusesForSnapshot = statusItems;
      }

      if (medRes.status === 'fulfilled') {
        const rawMeds: any = (medRes.value as any)?.data ?? medRes.value;
        const medItems = Array.isArray(rawMeds?.items)
          ? rawMeds.items
          : Array.isArray(rawMeds?.data?.items)
          ? rawMeds.data.items
          : Array.isArray(rawMeds)
          ? rawMeds
          : [];
        setLiveUpcomingMeds(medItems);
        setLiveMedsLoaded(true);
      }

      let nextLogsForSnapshot: any[] | null = null;
      if (medLogsRes.status === 'fulfilled') {
        const logItems = Array.isArray(medLogsRes.value) ? medLogsRes.value : [];
        setLiveMedicationLogs(logItems);
        nextLogsForSnapshot = logItems;
      }

      let nextTasksForSnapshot: any[] | null = null;
      if (taskRes.status === 'fulfilled' && taskRes.value !== null) {
        const taskItems = Array.isArray(taskRes.value) ? taskRes.value : [];
        setLiveTasks(taskItems);
        setLiveTasksLoaded(true);
        nextTasksForSnapshot = taskItems;
      }

      if (shiftRes.status === 'fulfilled' && shiftRes.value !== null) {
        const shiftItems = Array.isArray(shiftRes.value) ? shiftRes.value : [];
        setLiveShifts(shiftItems);
      }

      let nextShiftDetailForSnapshot: any = null;
      if (shiftDetailRes.status === 'fulfilled' && shiftDetailRes.value) {
        const detailObj =
          (shiftDetailRes.value as any)?.data?.data ??
          (shiftDetailRes.value as any)?.data ??
          shiftDetailRes.value;
        if (detailObj && typeof detailObj === 'object') {
          setLiveShiftDetail(detailObj);
          nextShiftDetailForSnapshot = detailObj;
        }
      }

      let nextNurseProfileForSnapshot: any = null;
      let staffScheduleSlots: any[] = [];
      if (nurseRes.status === 'fulfilled' && nurseRes.value) {
        const rawNurse =
          (nurseRes.value as any)?.data?.data ??
          (nurseRes.value as any)?.data ??
          nurseRes.value;
        if (rawNurse && typeof rawNurse === 'object') {
          setLiveNurseProfile(rawNurse);
          nextNurseProfileForSnapshot = rawNurse;
        }
      }

      const authUserId = resolveValidEntityId(currentUserRef.current?.id);
      const staffStorageKey = authUserId ? `nexacare_staff_id_u_${authUserId}` : null;
      let scopedStaffId: number | null = null;
      try {
        scopedStaffId = staffStorageKey ? resolveValidEntityId(localStorage.getItem(staffStorageKey)) : null;
      } catch {
        scopedStaffId = null;
      }
      const staffIdToFetch =
        resolveValidEntityId(nextNurseProfileForSnapshot?.staff_id) ??
        resolveValidEntityId((currentUserRef.current as any)?.staff_id) ??
        resolveValidEntityId((currentUserRef.current as any)?.staffId) ??
        scopedStaffId;

      if (staffIdToFetch !== null) {
        try {
          const schedRes = await getStaffScheduleApi(staffIdToFetch);
          if (!mountedRef.current || seq !== fetchSeqRef.current) return;
          const rawSched: any = (schedRes as any)?.data?.data ?? (schedRes as any)?.data ?? schedRes;
          const rawList: any[] = Array.isArray(rawSched)
            ? rawSched
            : Array.isArray(rawSched?.items)
            ? rawSched.items
            : Array.isArray(rawSched?.data)
            ? rawSched.data
            : [];
          staffScheduleSlots = rawList
            .map((slot: any) => {
              const day = normalizeScheduleDayOfWeek(slot?.day_of_week);
              return day !== null ? { ...slot, day_of_week: day } : null;
            })
            .filter(Boolean);
          setLiveStaffSchedule(staffScheduleSlots);
        } catch {
          // ignore staff schedule fetch error
        }
      }

      let nextAlertsForSnapshot: any[] | null = null;
      if (alertsRes.status === 'fulfilled' && alertsRes.value) {
        const rawAlerts: any = (alertsRes.value as any)?.data ?? alertsRes.value;
        const alertItems = Array.isArray(rawAlerts?.items)
          ? rawAlerts.items
          : Array.isArray(rawAlerts?.data?.items)
          ? rawAlerts.data.items
          : Array.isArray(rawAlerts?.data)
          ? rawAlerts.data
          : Array.isArray(rawAlerts?.alerts)
          ? rawAlerts.alerts
          : Array.isArray(rawAlerts)
          ? rawAlerts
          : [];
        setLiveEmergencyAlerts(alertItems);
        setLiveAlertsLoaded(true);
        nextAlertsForSnapshot = alertItems;
      }

      let nextDocsForSnapshot: any[] | null = null;
      if (docRes.status === 'fulfilled') {
        const docItems = Array.isArray(docRes.value) ? docRes.value : [];
        setLiveDoctors(docItems);
        nextDocsForSnapshot = docItems;
      }

      if (apptsRes.status === 'fulfilled') {
        const apptItems = Array.isArray(apptsRes.value) ? apptsRes.value : [];
        setLiveAppointments(apptItems);
      }

      setLastRefreshedAt(new Date());
      const prevSnap = readOfflinePageSnapshot<any>(OFFLINE_PAGE_IDS.nurseDashboard)?.data || {};
      saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.nurseDashboard, {
        dashboardData: dashPayload && typeof dashPayload === 'object' ? dashPayload : (prevSnap.dashboardData ?? null),
        bedSummary: (bedPayload && typeof bedPayload === 'object') ? bedPayload : (prevSnap.bedSummary ?? null),
        liveAssignedPatients: nextAssignedPatientsForSnapshot ?? prevSnap.liveAssignedPatients ?? [],
        livePatientStatuses: nextStatusesForSnapshot ?? prevSnap.livePatientStatuses ?? [],
        liveTasks: nextTasksForSnapshot ?? prevSnap.liveTasks ?? [],
        liveMedicationLogs: nextLogsForSnapshot ?? prevSnap.liveMedicationLogs ?? [],
        liveEmergencyAlerts: nextAlertsForSnapshot ?? prevSnap.liveEmergencyAlerts ?? [],
        liveNurseProfile: nextNurseProfileForSnapshot ?? prevSnap.liveNurseProfile ?? null,
        liveShiftDetail: nextShiftDetailForSnapshot ?? prevSnap.liveShiftDetail ?? null,
        liveStaffSchedule: staffScheduleSlots.length > 0 ? staffScheduleSlots : (prevSnap.liveStaffSchedule ?? []),
        liveDoctors: nextDocsForSnapshot ?? prevSnap.liveDoctors ?? [],
      });

      if (isManual) {
        toast.success(ntRef.current.common.refreshSuccess || 'Dashboard data refreshed successfully');
      }
    } catch (err) {
      if (!mountedRef.current || seq !== fetchSeqRef.current) return;
      console.error('Failed to fetch nurse dashboard API data:', err);
      if (isManual) {
        toast.error('Failed to refresh dashboard data');
      }
    } finally {
      if (mountedRef.current && seq === fetchSeqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [authIdentityKey]);

  useEffect(() => {
    fetchAllDashboardData(false);
  }, [fetchAllDashboardData]);

  // Bed census summary strictly from live backend API responses
  const dashAny = dashboardData as any;
  const occupiedBedsCount = Number(bedSummary?.occupied_beds ?? dashAny?.occupied_beds ?? 0);
  const availableBedsCount = Number(bedSummary?.available_beds ?? dashAny?.available_beds ?? 0);
  const reservedBedsCount = Number(bedSummary?.reserved_beds ?? dashAny?.reserved_beds ?? 0);
  const rawTotalBeds = bedSummary?.total_beds ?? dashAny?.total_beds;
  const maintenanceBedsCount = Number(
    bedSummary?.maintenance_beds ??
      bedSummary?.maint_clean_beds ??
      dashAny?.maintenance_beds ??
      dashAny?.maint_clean_beds ??
      (rawTotalBeds != null
        ? Math.max(0, Number(rawTotalBeds) - occupiedBedsCount - availableBedsCount - reservedBedsCount)
        : 0)
  );
  const totalBedsDisplay = Number(
    rawTotalBeds ?? (occupiedBedsCount + availableBedsCount + maintenanceBedsCount)
  );
  const totalBedsCount = Math.max(1, totalBedsDisplay);
  const bedCensusLoading = loading && !bedSummary && !dashboardData;

  const formatDashboardTime = useCallback((timeVal?: string | null): string => {
    if (!timeVal) return '—';
    const trimmed = String(timeVal).trim();
    if (!trimmed || trimmed === '—') return '—';
    if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(trimmed)) return trimmed.toUpperCase();
    const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
    if (!match) return trimmed;
    let h = parseInt(match[1], 10);
    const m = match[2];
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
  }, []);

  // Index live patient statuses + dashboard assigned list strictly to enrich room/status/notes/doctor
  const patientStatusEnrichmentMap = useMemo(() => {
    const map = new Map<number, any>();
    const ingest = (list: any[]) => {
      list.forEach((item: any) => {
        const pid = extractNumericPatientId(item);
        if (pid > 0) {
          map.set(pid, { ...(map.get(pid) || {}), ...item });
        }
      });
    };
    if (Array.isArray(dashboardData?.assigned_patients_list)) {
      ingest(dashboardData.assigned_patients_list);
    }
    if (livePatientStatusesLoaded && Array.isArray(livePatientStatuses)) {
      ingest(livePatientStatuses);
    }
    return map;
  }, [dashboardData?.assigned_patients_list, livePatientStatuses, livePatientStatusesLoaded]);

  // 1. Assigned Patients Data Preparation (prioritize full paginated listNursePatientsApi; never truncate to 3)
  const rawAssigned = useMemo(() => {
    const sourceList = liveAssignedLoaded
      ? liveAssignedPatients
      : Array.isArray(dashboardData?.assigned_patients_list)
      ? dashboardData.assigned_patients_list
      : [];

    return sourceList.map((p: any) => {
      const pid = extractNumericPatientId(p);
      const extra = pid > 0 ? patientStatusEnrichmentMap.get(pid) : undefined;
      if (!extra) return p;
      const bedRoom =
        extra.room ||
        extra.bed ||
        p.room ||
        p.bed ||
        p.ward ||
        extra.ward ||
        (p.bed_allocation?.bed_number ? `Bed ${p.bed_allocation.bed_number}` : undefined) ||
        p.bed_allocation?.room_name;
      return {
        ...p,
        room: bedRoom || p.room || p.bed,
        patient_status: extra.patient_status || p.patient_status || p.status,
        assignment_status: extra.assignment_status || p.assignment_status,
        notes: extra.notes ?? p.notes,
        updated_at: extra.updated_at || p.updated_at,
        doctor_name: extra.doctor_name || p.doctor_name,
        attending_doctor_name: extra.attending_doctor_name || p.attending_doctor_name,
        doctor_id: extra.doctor_id ?? p.doctor_id,
      };
    });
  }, [liveAssignedLoaded, liveAssignedPatients, dashboardData?.assigned_patients_list, patientStatusEnrichmentMap]);

  // Hospital doctors directory strictly from live API
  const allHospitalDoctors = useMemo(() => {
    return Array.isArray(liveDoctors) ? liveDoctors : [];
  }, [liveDoctors]);

  // Live appointments deduplicated across API response
  const allAppointments = useMemo(() => {
    const seen = new Set<string>();
    const unique: any[] = [];
    (Array.isArray(liveAppointments) ? liveAppointments : []).forEach((a: any, idx: number) => {
      if (!a) return;
      const key = String(a.id ?? a.appointment_number ?? `idx-${idx}`);
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(a);
      }
    });
    return unique;
  }, [liveAppointments]);

  const formatDoctorDisplayName = useCallback((rawName: unknown): string => {
    if (typeof rawName !== 'string') return '';
    const trimmed = rawName.trim();
    if (!trimmed || trimmed === '—') return '';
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

    return '—';
  }, [allAppointments, allHospitalDoctors, formatDoctorDisplayName, resolveAppointmentDoctorName]);

  const displayPatients: DashboardPatient[] = useMemo(() => {
    return rawAssigned.map((p: any, idx: number) => {
      const dbId = extractNumericPatientId(p);
      const bedAllocRoom =
        p.bed_allocation?.bed_number
          ? `Bed ${p.bed_allocation.bed_number}`
          : p.bed_allocation?.room_name;
      return {
        id: String(p.patient_id || p.id || dbId || `row-${idx}`),
        dbId,
        name: p.first_name
          ? `${p.first_name} ${p.last_name || ''}`.trim()
          : (p.name || (dbId > 0 ? `Patient #${dbId}` : 'Patient')),
        code: p.patient_code || (p.patient_id ? `PAT-${p.patient_id}` : (dbId > 0 ? `PAT-${dbId}` : '—')),
        room: p.room || p.bed || bedAllocRoom || p.ward || '—',
        doctor: resolvePatientDoctor(p, idx),
        status: p.patient_status || p.status || 'Stable',
        assignmentStatus: p.assignment_status || 'Assigned',
        notes: p.notes || null,
        updatedAt: p.updated_at || '',
        gender: p.gender || p.patient_gender || '',
        bloodGroup: p.blood_group || p.bloodGroup || '',
        raw: p,
      };
    });
  }, [rawAssigned, resolvePatientDoctor]);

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
      return {
        id: activeDisplayPatient.id,
        name: activeDisplayPatient.name,
        room: activeDisplayPatient.room,
        vitals: (activeDisplayPatient.raw as any)?.vitals,
      };
    }
    return null;
  }, [activeDisplayPatient]);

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
        let fetchSucceeded = false;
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
          fetchSucceeded = true;
        } catch (err) {
          rateLimited = isRateLimitError(err);
          fetchedItems = [];
        }

        if (!cancelled && !rateLimited && fetchedItems.length === 0) {
          try {
            const listItems = await fetchAllPaginatedApi(
              (p) => listAppointmentsApi(p),
              { patient_id: selectedCodeBluePatientDbId },
              5
            );
            fetchedItems = Array.isArray(listItems) ? listItems : [];
            fetchSucceeded = true;
          } catch {
            fetchedItems = [];
          }
        }

        if (cancelled) return;
        const resolved = fetchSucceeded
          ? mergeAndSortAppointments(fetchedItems, [])
          : cachedMatches;
        setCodeBluePatientAppointments(resolved);
        setCodeBlueAppointmentId(prev => {
          if (prev && resolved.some(a => getAppointmentOptionKey(a) === String(prev))) {
            return prev;
          }
          return resolved.length > 0 ? getAppointmentOptionKey(resolved[0]) : '';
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

  // 2. Upcoming Medications Data Preparation (merged across live schedules & dashboard summary, reconciled with active logs)
  const upcomingMeds = useMemo(() => {
    const rawUpcomingMeds = Array.isArray(dashboardData?.upcoming_medications)
      ? dashboardData.upcoming_medications
      : [];

    const activeLogByPresc = new Map<string, string>();
    liveMedicationLogs.forEach((l: any) => {
      if (!l || l.is_deleted) return;
      const pKey = String(l.prescription_id ?? l.prescription_db_id ?? '').trim();
      const rawStatus = String(l.status || '').trim();
      if (pKey && rawStatus && !rawStatus.toLowerCase().includes('delet') && !activeLogByPresc.has(pKey)) {
        activeLogByPresc.set(pKey, rawStatus);
      }
    });

    const combined: any[] = [];
    const seen = new Set<string>();
    const addSource = (list: any[]) => {
      list.forEach((m: any) => {
        if (!m) return;
        const pid = Number(m.patient_id || 0);
        const prescId = String(m.prescription_id ?? m.id ?? '').trim();
        const medName = String(m.medicine_name || m.name || 'Prescribed Medicine').trim();
        const dedupeKey = prescId
          ? `p:${prescId}|${medName.toLowerCase()}`
          : `pat:${pid}|${medName.toLowerCase()}|${String(m.scheduled_time || m.time || '')}`;
        if (seen.has(dedupeKey)) return;
        seen.add(dedupeKey);
        combined.push(m);
      });
    };

    addSource(liveUpcomingMeds);
    addSource(rawUpcomingMeds);

    return combined.map((m: any, idx: number) => {
      const matchedPat = displayPatients.find(
        (p) => (p.dbId > 0 && Number(p.dbId) === Number(m.patient_id)) || String(p.id) === String(m.patient_id)
      );
      const prescId = String(m.prescription_id ?? m.id ?? '').trim();
      const loggedStatus = prescId ? activeLogByPresc.get(prescId) : undefined;
      return {
        patient_id: m.patient_id || idx + 1,
        patient_name:
          m.patient_name ||
          m.patient ||
          matchedPat?.name ||
          (m.patient_id ? `Patient #${m.patient_id}` : '—'),
        room: m.room || matchedPat?.room || '—',
        medicine_name: m.medicine_name || m.name || 'Prescribed Medicine',
        dosage: m.dosage || m.dose || '—',
        route: m.route || '—',
        scheduled_time: m.scheduled_time || m.time || '—',
        status: loggedStatus || m.status || 'Scheduled',
      };
    });
  }, [dashboardData?.upcoming_medications, liveUpcomingMeds, liveMedicationLogs, displayPatients]);

  // 3. Recent Activities Data Preparation (merging dashboard activities & live tasks enriched with patient names)
  const recentActivities = useMemo(() => {
    const rawActivities = Array.isArray(dashboardData?.recent_activities)
      ? dashboardData.recent_activities
      : [];
    if (rawActivities.length > 0 && !liveTasksLoaded) {
      return rawActivities;
    }
    const mappedTasks = liveTasks.map((tItem: any, idx: number) => {
      const matchedPat = displayPatients.find(
        (p) => (p.dbId > 0 && Number(p.dbId) === Number(tItem.patient_id)) || String(p.id) === String(tItem.patient_id)
      );
      const patientLabel = tItem.patient_name || matchedPat?.name || (tItem.patient_id ? `Patient #${tItem.patient_id}` : 'nurse_station');
      return {
        id: tItem.id || idx + 1,
        action: tItem.type || tItem.status || 'task_update',
        resource: patientLabel,
        details: tItem.notes || tItem.description || tItem.title || `${tItem.type || 'Clinical Task'} for ${patientLabel}`,
        created_at: tItem.due_date || tItem.created_at || '',
      };
    });
    if (mappedTasks.length > 0) return mappedTasks;
    return rawActivities;
  }, [dashboardData?.recent_activities, liveTasks, liveTasksLoaded, displayPatients]);

  // Filtered table datasets
  const filteredDisplayPatients = displayPatients;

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

  // 4. Shift & Station Details Data (combining liveShifts, dashboard shift_details, shift-details & staff schedule)
  const shiftDetailsList = useMemo(() => {
    const combined: any[] = [];
    const seen = new Set<string>();
    const addShifts = (list: any[]) => {
      list.forEach((s: any) => {
        if (!s) return;
        const key = s.id ? `id-${s.id}` : `${s.shift_date || ''}|${s.shift_name || ''}|${s.start_time || ''}`;
        if (seen.has(key)) return;
        seen.add(key);
        combined.push(s);
      });
    };
    if (Array.isArray(dashboardData?.shift_details)) addShifts(dashboardData.shift_details);
    if (Array.isArray(liveShifts)) addShifts(liveShifts);
    return combined;
  }, [dashboardData?.shift_details, liveShifts]);

  const todayIsoDate = formatLocalIsoDate();
  const activeShiftItem = useMemo(() => {
    return (
      shiftDetailsList.find((s: any) => s?.shift_date === todayIsoDate) ||
      liveShiftDetail ||
      shiftDetailsList[0] ||
      null
    );
  }, [shiftDetailsList, liveShiftDetail, todayIsoDate]);

  const todayStaffSlot = useMemo(() => {
    if (!Array.isArray(liveStaffSchedule) || liveStaffSchedule.length === 0) return null;
    const jsDay = new Date().getDay();
    const apiDay = jsDay === 0 ? 6 : jsDay - 1;
    return (
      liveStaffSchedule.find((s: any) => s?.day_of_week === apiDay && s?.is_active !== false) ||
      liveStaffSchedule.find((s: any) => s?.is_active !== false) ||
      null
    );
  }, [liveStaffSchedule]);

  const shiftText = useMemo(() => {
    if (loading && !activeShiftItem && !todayStaffSlot && !liveNurseProfile) {
      return 'Loading...';
    }
    const rawStart = activeShiftItem?.start_time || todayStaffSlot?.start_time || '';
    const rawEnd = activeShiftItem?.end_time || todayStaffSlot?.end_time || '';
    const shiftLabel =
      activeShiftItem?.shift_name ||
      activeShiftItem?.shift ||
      liveNurseProfile?.shift ||
      currentUser?.shift ||
      (rawStart && rawEnd ? 'Duty Shift' : '');
    if (rawStart && rawEnd) {
      return `${shiftLabel ? `${shiftLabel} ` : ''}(${formatDashboardTime(rawStart)} - ${formatDashboardTime(rawEnd)})`;
    }
    return shiftLabel || 'Not scheduled';
  }, [loading, activeShiftItem, todayStaffSlot, liveNurseProfile, currentUser?.shift, formatDashboardTime]);

  const activeWard =
    activeShiftItem?.ward ||
    liveShiftDetail?.ward ||
    liveNurseProfile?.department?.department_name ||
    liveNurseProfile?.department?.name ||
    (loading ? 'Loading...' : '—');

  // 5. Alerts Logic (combining live pending emergency alerts + dashboard critical alerts)
  const alerts = useMemo(() => {
    const apiAlerts = (dashboardData?.critical_alerts && dashboardData.critical_alerts.length > 0)
      ? dashboardData.critical_alerts
      : (dashboardData?.alerts || []);

    const items: Array<{ id: string; title: string; message: string; severity: 'critical' | 'warning' }> = [];
    const seenKeys = new Set<string>();

    if (liveAlertsLoaded && Array.isArray(liveEmergencyAlerts)) {
      liveEmergencyAlerts.forEach((a: any, idx: number) => {
        if (!a) return;
        const rawStatus = String(a.status || a.alert_status || '').trim().toLowerCase();
        const isAck =
          Boolean(a.is_acknowledged || a.acknowledged || a.acknowledged_at) ||
          rawStatus.includes('ack') ||
          rawStatus === 'resolved';
        if (isAck) return;
        const title = a.emergency_type || a.alert_type || a.title || 'Emergency Alert';
        const pat = displayPatients.find((p) => p.dbId > 0 && p.dbId === Number(a.patient_id));
        const patLabel = a.patient_name || pat?.name || (a.patient_id ? `Patient #${a.patient_id}` : '');
        const message = a.message || (patLabel ? `${patLabel}: Emergency triage alert` : 'Active emergency alert');
        const key = a.id ? `alert-${a.id}` : `${title}|${message}`.toLowerCase();
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        items.push({ id: `emerg-${a.id ?? idx}`, title, message, severity: 'critical' });
      });
    }

    apiAlerts.forEach((a: any, idx: number) => {
      if (!a) return;
      const title = a.alert_type || a.title || 'Critical Patient Triage Alert';
      const message = a.message || `${a.patient_name ? a.patient_name + ': ' : ''}${a.priority || 'High'} priority notification`;
      const key = a.id ? `alert-${a.id}` : `${title}|${message}`.toLowerCase();
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      items.push({
        id: `api-alert-${a.id ?? idx}`,
        title,
        message,
        severity: (a.priority?.toLowerCase() === 'high' || a.priority?.toLowerCase() === 'critical' ? 'critical' : 'warning'),
      });
    });

    return items;
  }, [dashboardData?.critical_alerts, dashboardData?.alerts, liveAlertsLoaded, liveEmergencyAlerts, displayPatients]);

  // Dynamic KPI Counts derived from authoritative paginated backend datasets
  const assignedCount = liveAssignedLoaded
    ? displayPatients.length
    : Number(dashboardData?.assigned_patients ?? 0);

  const todayPatientsCount = useMemo(() => {
    if (!liveAssignedLoaded) {
      return Number(dashboardData?.today_patients ?? 0);
    }
    const todayPatientIds = new Set<number>();
    const assignedIdSet = new Set(displayPatients.map((p) => p.dbId).filter((id) => id > 0));

    allAppointments.forEach((a: any) => {
      const apptDate = String(a?.appointment_date || a?.date || '').slice(0, 10);
      const pid = Number(a?.patient_id ?? a?.patientId ?? a?.patient?.id ?? 0);
      if (apptDate === todayIsoDate && pid > 0 && assignedIdSet.has(pid)) {
        todayPatientIds.add(pid);
      }
    });

    displayPatients.forEach((p) => {
      const raw = p.raw || {};
      const dateStr = String(raw.created_at || raw.admitted_at || raw.admission_date || '').slice(0, 10);
      if (dateStr === todayIsoDate && p.dbId > 0) {
        todayPatientIds.add(p.dbId);
      }
    });

    if (todayPatientIds.size > 0) return todayPatientIds.size;
    return Math.min(Number(dashboardData?.today_patients ?? 0), displayPatients.length);
  }, [liveAssignedLoaded, dashboardData?.today_patients, displayPatients, allAppointments, todayIsoDate]);

  const criticalCount = useMemo(() => {
    const liveCrit = displayPatients.filter((p) => /crit|emerg/i.test(String(p.status || ''))).length;
    if (!liveAssignedLoaded) {
      return Number(dashboardData?.critical_patients ?? liveCrit);
    }
    if (displayPatients.length === 0) return 0;
    return Math.min(displayPatients.length, Math.max(liveCrit, Number(dashboardData?.critical_patients ?? 0)));
  }, [displayPatients, liveAssignedLoaded, dashboardData?.critical_patients]);

  const medsDueCount = useMemo(() => {
    if (liveMedsLoaded || upcomingMeds.length > 0) {
      return upcomingMeds.filter((m) => {
        const s = String(m.status || '').toLowerCase();
        return s !== 'given' && s !== 'administered' && s !== 'completed' && s !== 'missed';
      }).length;
    }
    return Number(dashboardData?.pending_medications ?? 0);
  }, [liveMedsLoaded, upcomingMeds, dashboardData?.pending_medications]);

  const pendingTasksCount = useMemo(() => {
    if (liveTasksLoaded) {
      return liveTasks.filter((t: any) => {
        const s = String(t?.status || '').toLowerCase().trim();
        return s !== 'completed' && s !== 'done' && s !== 'cancelled';
      }).length;
    }
    return Number(dashboardData?.doctor_instructions ?? 0);
  }, [liveTasksLoaded, liveTasks, dashboardData?.doctor_instructions]);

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

    const cleanId = selectedCodeBluePatient.dbId;
    if (!cleanId || cleanId <= 0) {
      toast.error('Selected patient is missing a valid backend patient ID.');
      return;
    }
    setIsSendingEmergencyAlert(true);

    const patientName = selectedCodeBluePatient.name || `Patient #${cleanId}`;
    const roomName = (selectedCodeBluePatient.room && selectedCodeBluePatient.room !== '—' ? selectedCodeBluePatient.room : '') || activeShiftItem?.ward || 'Ward';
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

      // 3. Refresh dashboard live alerts & stats cleanly
      clearApiCache('/nurses');
      clearApiCache('/nurse');
      await fetchAllDashboardData(true);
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
              {nt.dashboard.activeShift}: <span className="font-semibold text-neutral-800 dark:text-neutral-100">{shiftText}</span> · {nt.dashboard.wardTitle}: <span className="font-semibold text-neutral-800 dark:text-neutral-100">{activeWard}</span> · <span className="text-[11px] text-neutral-400 whitespace-nowrap">{nt.dashboard.synced}: {lastRefreshedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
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
                  </div>

                  <div className={cn('overflow-x-auto overflow-y-auto scrollbar-thin', tableView === 'all' ? 'h-[300px]' : 'h-[420px]')}>
                    <table className="w-full min-w-[520px] table-auto text-left text-xs">
                      <thead className="sticky top-0 bg-neutral-100/95 dark:bg-[#0f172a] backdrop-blur-sm text-[10px] text-neutral-700 dark:text-neutral-200 uppercase tracking-wider font-bold border-b border-neutral-200/80 dark:border-white/10 z-10">
                        <tr>
                          <th className="px-3 py-2.5">{nt.vitals?.thPatient || 'Patient'}</th>
                          <th className="px-3 py-2.5 text-center">{nt.dashboard.thAssignmentStatus || 'Assignment Status'}</th>
                          <th className="px-3 py-2.5">{nt.dashboard.thNotes || 'Notes'}</th>
                          <th className="px-3 py-2.5 text-center">{nt.dashboard.thTriage || 'Patient Status'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                        {loading && filteredDisplayPatients.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-10 text-center text-neutral-400 dark:text-neutral-500">
                              <span className="inline-flex items-center gap-2 text-xs">
                                <Loader2 size={14} className="animate-spin text-cyan-500" />
                                {nt.common.syncing || 'Loading...'}
                              </span>
                            </td>
                          </tr>
                        ) : filteredDisplayPatients.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-10 text-center text-neutral-400 dark:text-neutral-500 italic">
                              {nt.dashboard.noAssignedPatients || 'No assigned patients found'}
                            </td>
                          </tr>
                        ) : (
                          filteredDisplayPatients.map((p) => {
                            const isSelected = String(p.id) === String(selectedId);
                            const isInactiveAssignment = String(p.assignmentStatus || '').trim().toLowerCase() === 'inactive';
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
                                <td className="px-3 py-2 text-center">
                                  <span
                                    className={cn(
                                      'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap',
                                      isInactiveAssignment
                                        ? 'bg-neutral-500/10 border-neutral-500/30 text-neutral-600 dark:text-neutral-400'
                                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                                    )}
                                  >
                                    {p.assignmentStatus || 'Assigned'}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-neutral-600 dark:text-neutral-300">
                                  <span className="block max-w-[220px] break-words">
                                    {p.notes && String(p.notes).trim() ? p.notes : '—'}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap', STATUS_BADGES[p.status] || STATUS_BADGES.Stable)}>
                                    {p.status}
                                  </span>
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
                        {loading && filteredUpcomingMeds.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-neutral-400 dark:text-neutral-500">
                              <span className="inline-flex items-center gap-2 text-xs">
                                <Loader2 size={14} className="animate-spin text-amber-500" />
                                {nt.common.syncing || 'Loading...'}
                              </span>
                            </td>
                          </tr>
                        ) : filteredUpcomingMeds.length === 0 ? (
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
                        {loading && filteredRecentActivities.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-10 text-center text-neutral-400 dark:text-neutral-500">
                              <span className="inline-flex items-center gap-2 text-xs">
                                <Loader2 size={14} className="animate-spin text-purple-500" />
                                {nt.common.syncing || 'Loading...'}
                              </span>
                            </td>
                          </tr>
                        ) : filteredRecentActivities.length === 0 ? (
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
                        {activeShiftItem?.shift_date || formatLocalIsoDate()}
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
                                    {s.notes || (s.nurse_id ?? resolvedNurseId ? `Nurse ID #${s.nurse_id ?? resolvedNurseId}` : '—')}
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
                              <Bed size={14} className="text-blue-500 dark:text-blue-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-white break-words">Total Beds</div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 break-words">Total hospital inpatient bed capacity</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-blue-600 dark:text-blue-400">
                            {bedCensusLoading ? '...' : totalBedsDisplay}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-blue-500" style={{ width: `${totalBedsDisplay > 0 ? 100 : 0}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{totalBedsDisplay > 0 ? 100 : 0}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-semibold">Capacity</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white">
                            <div className="flex items-center gap-2 min-w-0">
                              <Heart size={14} className="text-emerald-500 dark:text-emerald-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-white break-words">Available Beds</div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 break-words">{nt.dashboard.availableBedsSubtitle || 'Ready for new patient admission'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {bedCensusLoading ? '...' : availableBedsCount}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Math.round((availableBedsCount / totalBedsCount) * 100))}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((availableBedsCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-semibold">{nt.dashboard.ready || 'Available'}</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white">
                            <div className="flex items-center gap-2 min-w-0">
                              <Bed size={14} className="text-amber-500 dark:text-amber-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-white break-words">Occupied Beds</div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 break-words">{nt.dashboard.occupiedBedsSubtitle || 'Currently allocated inpatient beds'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-amber-600 dark:text-amber-400">
                            {bedCensusLoading ? '...' : occupiedBedsCount}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, Math.round((occupiedBedsCount / totalBedsCount) * 100))}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((occupiedBedsCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-semibold">Occupied</span>
                          </td>
                        </tr>
                        <tr className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 py-2 font-medium text-neutral-900 dark:text-white">
                            <div className="flex items-center gap-2 min-w-0">
                              <Wrench size={14} className="text-slate-500 dark:text-slate-400 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-semibold text-neutral-900 dark:text-white break-words">Maintenance Beds</div>
                                <div className="text-[10px] text-neutral-500 dark:text-neutral-400 break-words">Under maintenance or cleaning</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center font-mono font-bold text-slate-600 dark:text-slate-300">
                            {bedCensusLoading ? '...' : maintenanceBedsCount}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <div className="w-14 h-1.5 rounded-full bg-neutral-200 dark:bg-white/10 overflow-hidden">
                                <div className="h-full rounded-full bg-slate-500" style={{ width: `${Math.min(100, Math.round((maintenanceBedsCount / totalBedsCount) * 100))}%` }} />
                              </div>
                              <span className="font-mono text-[10px] font-semibold">{Math.round((maintenanceBedsCount / totalBedsCount) * 100)}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20 font-semibold">Maintenance</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="px-4 py-2 bg-neutral-50/80 dark:bg-[#0b0f19] border-t border-neutral-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-neutral-600 dark:text-neutral-300 min-w-0">
                  <span className="min-w-0 break-words">{nt.dashboard.capacity || 'Total Capacity:'} <strong className="text-neutral-900 dark:text-white">{bedCensusLoading ? '...' : totalBedsDisplay} {nt.dashboard.beds || 'Beds'}</strong></span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">{bedCensusLoading ? '...' : availableBedsCount} {nt.dashboard.availableForAdmission || 'Available'}</span>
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
