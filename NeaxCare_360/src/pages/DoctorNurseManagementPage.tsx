import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Activity,
  AlertCircle,
  ChevronDown,
  Eye,
  FileText,
  Loader2,
  MessageSquare,
  Pencil,
  PlusCircle,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { StatCard } from '@/components/cards/StatCard';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/useToast';
import {
  listPatientsApi,
  getPatientByIdApi,
  getPatientAppointmentsApi,
  listDoctorsApi,
  listNursesApi,
  getPatientUpdatesApi,
  getPatientUpdateByIdApi,
  createPatientUpdateApi,
  updatePatientUpdateApi,
  listNurseEmergencyAlertsApi,
  getNurseEmergencyAlertByIdApi,
  createEmergencyAlertApi,
  updateNurseEmergencyAlertApi,
  deleteNurseEmergencyAlertApi,
  clearApiCache,
} from '@/api/api';

type ActiveTab = 'patient-updates' | 'emergency-alerts';
type SeverityFilter = 'ALL' | 'CRITICAL' | 'WARNING' | 'NORMAL';
type AlertStatusFilter = 'ALL' | 'Pending' | 'Acknowledged';
type AlertDateFilter = 'ALL' | 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'CUSTOM';
type AlertPatientScope = 'ALL' | 'SELECTED';

interface PatientOption {
  id: number;
  name: string;
  room: string;
}

interface PatientUpdate {
  update_id: number;
  id: number;
  patient_id: number;
  nurse_name: string;
  nurse_id?: number;
  update_type: string;
  message: string;
  severity: 'NORMAL' | 'WARNING' | 'CRITICAL';
  created_at: string;
}

interface EmergencyAlertRecord {
  id: number;
  patient_id: number;
  patient_name?: string | null;
  nurse_id: number;
  nurse_name?: string | null;
  appointment_id?: number | null;
  doctor_id?: number | null;
  doctor_name?: string | null;
  emergency_type: string;
  message: string;
  status: 'Pending' | 'Acknowledged';
  acknowledged_at?: string | null;
  created_at: string;
}

const EMERGENCY_TYPES = [
  'Critical Vitals Spike',
  'SpO2 Desaturation',
  'Severe Chest Pain / Angina',
  'Sudden Unresponsiveness',
  'Active Bleeding / Hemorrhage',
  'Other',
] as const;

const unwrapList = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  const inner = res?.data ?? res;
  if (Array.isArray(inner)) return inner;
  if (Array.isArray(inner?.items)) return inner.items;
  if (Array.isArray(inner?.data)) return inner.data;
  if (Array.isArray(inner?.updates)) return inner.updates;
  if (Array.isArray(inner?.patients)) return inner.patients;
  if (Array.isArray(inner?.alerts)) return inner.alerts;
  return [];
};

const normalizePatientUpdate = (item: any, fallbackPatientId?: number): PatientUpdate => {
  const id = item?.update_id ?? item?.id ?? item?.patient_update_id ?? item?.updateId ?? 0;
  const patientId = Number(item?.patient_id ?? item?.patientId ?? fallbackPatientId ?? 0);

  const nurseName =
    item?.nurse_name ||
    item?.nurseName ||
    (typeof item?.recorded_by === 'string' ? item?.recorded_by : item?.recorded_by?.name) ||
    item?.recordedBy ||
    (typeof item?.created_by === 'string' ? item?.created_by : item?.created_by?.name) ||
    item?.createdBy ||
    (typeof item?.nurse === 'string' ? item?.nurse : item?.nurse?.name) ||
    item?.nurse_full_name ||
    item?.author ||
    'Staff Nurse';

  const updateType =
    item?.update_type ||
    item?.updateType ||
    item?.type ||
    item?.category ||
    item?.title ||
    'Status Update';

  const message =
    item?.message ||
    item?.notes ||
    item?.note ||
    item?.description ||
    item?.content ||
    item?.update_text ||
    item?.remarks ||
    '';

  const rawSev = String(
    item?.severity ||
    item?.severity_level ||
    item?.priority ||
    item?.status ||
    'NORMAL'
  ).toUpperCase();
  let severity: 'NORMAL' | 'WARNING' | 'CRITICAL' = 'NORMAL';
  if (rawSev.includes('CRIT')) severity = 'CRITICAL';
  else if (rawSev.includes('WARN') || rawSev.includes('HIGH') || rawSev.includes('MED') || rawSev.includes('URG')) severity = 'WARNING';

  const createdAt =
    item?.created_at ||
    item?.createdAt ||
    item?.timestamp ||
    item?.date ||
    item?.recorded_at ||
    '';

  return {
    update_id: Number(id) || 0,
    id: Number(id) || 0,
    patient_id: patientId,
    nurse_name: nurseName,
    nurse_id: item?.nurse_id || item?.nurseId,
    update_type: updateType,
    message,
    severity,
    created_at: createdAt,
  };
};

const normalizeEmergencyAlert = (item: any): EmergencyAlertRecord => {
  const rawAppt = item?.appointment_id ?? item?.appointmentId ?? item?.appointment?.id;
  const parsedAppt = rawAppt !== undefined && rawAppt !== null && rawAppt !== '' ? Number(rawAppt) : null;
  const rawDocId = item?.doctor_id ?? item?.doctorId ?? item?.doctor?.id;
  const parsedDocId = rawDocId !== undefined && rawDocId !== null && rawDocId !== '' ? Number(rawDocId) : null;
  const rawStatus = String(item?.status || item?.alert_status || '').trim().toLowerCase();
  const isAcknowledged =
    Boolean(item?.is_acknowledged || item?.acknowledged || item?.acknowledged_at) ||
    rawStatus.includes('ack') ||
    rawStatus === 'resolved';

  const nestedPatName =
    item?.patient && typeof item.patient === 'object'
      ? item.patient.full_name ||
        item.patient.name ||
        `${item.patient.first_name || ''} ${item.patient.last_name || ''}`.trim()
      : '';
  const nestedNurseName =
    item?.nurse && typeof item.nurse === 'object'
      ? item.nurse.full_name ||
        item.nurse.name ||
        `${item.nurse.first_name || ''} ${item.nurse.last_name || ''}`.trim()
      : '';
  const nestedDoctorName =
    item?.doctor && typeof item.doctor === 'object'
      ? item.doctor.full_name ||
        item.doctor.name ||
        `${item.doctor.first_name || ''} ${item.doctor.last_name || ''}`.trim()
      : '';

  return {
    id: Number(item?.id ?? item?.alert_id ?? 0),
    patient_id: Number(item?.patient_id ?? item?.patientId ?? 0),
    patient_name: item?.patient_name || item?.patientName || nestedPatName || null,
    nurse_id: Number(item?.nurse_id ?? item?.nurseId ?? 0),
    nurse_name: item?.nurse_name || item?.nurseName || nestedNurseName || null,
    appointment_id: parsedAppt !== null && Number.isFinite(parsedAppt) && parsedAppt > 0 ? parsedAppt : null,
    doctor_id: parsedDocId !== null && Number.isFinite(parsedDocId) && parsedDocId > 0 ? parsedDocId : null,
    emergency_type: String(item?.emergency_type || item?.emergencyType || item?.type || 'Emergency Alert'),
    message: String(item?.message || item?.notes || item?.description || ''),
    status: isAcknowledged ? 'Acknowledged' : 'Pending',
    acknowledged_at: item?.acknowledged_at || null,
    doctor_name: item?.doctor_name || item?.doctorName || nestedDoctorName || null,
    created_at: String(item?.created_at || item?.createdAt || item?.timestamp || ''),
  };
};

const formatDoctorDisplay = (rawName?: string | null): string => {
  const clean = String(rawName || '').trim();
  if (!clean) return '';
  if (/^dr\.?\s/i.test(clean)) return clean;
  return `Dr. ${clean}`;
};

const renderStackedCreatedAt = (rawDate?: string) => {
  if (!rawDate) return <span>—</span>;
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return <span>{rawDate}</span>;
  return (
    <div className="leading-tight">
      <div className="font-medium text-neutral-700 dark:text-slate-300">
        {d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
      </div>
      <div className="text-[10px] text-neutral-400 dark:text-slate-500">
        {d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </div>
    </div>
  );
};

export function DoctorNurseManagementPage() {
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<ActiveTab>('patient-updates');

  // Shared lookup states
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [doctorsMap, setDoctorsMap] = useState<Map<number, string>>(new Map());
  const [nursesMap, setNursesMap] = useState<Map<number, string>>(new Map());
  const [patientAppointments, setPatientAppointments] = useState<any[]>([]);

  // Tab 1: Patient Record Updates state
  const [patientUpdates, setPatientUpdates] = useState<PatientUpdate[]>([]);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [updateSearchQuery, setUpdateSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');

  // Quick Physician Communication bar
  const [physicianMessage, setPhysicianMessage] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  // Record Patient Update modal
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [recordSeverity, setRecordSeverity] = useState<'NORMAL' | 'WARNING' | 'CRITICAL'>('NORMAL');
  const [recordUpdateType, setRecordUpdateType] = useState('Status Update');
  const [recordMessage, setRecordMessage] = useState('');
  const [isSavingRecord, setIsSavingRecord] = useState(false);

  // View Update Detail modal
  const [selectedUpdateDetail, setSelectedUpdateDetail] = useState<PatientUpdate | null>(null);
  const [loadingUpdateDetail, setLoadingUpdateDetail] = useState(false);
  const [viewingPatientRoom, setViewingPatientRoom] = useState<string>('');
  const viewReqIdRef = useRef(0);

  // Edit Update modal
  const [editingUpdate, setEditingUpdate] = useState<PatientUpdate | null>(null);
  const [editUpdateType, setEditUpdateType] = useState('Status Update');
  const [editUpdateSeverity, setEditUpdateSeverity] = useState<'NORMAL' | 'WARNING' | 'CRITICAL'>('NORMAL');
  const [editUpdateMessage, setEditUpdateMessage] = useState('');
  const [loadingEditUpdate, setLoadingEditUpdate] = useState(false);
  const [isSavingUpdateEdit, setIsSavingUpdateEdit] = useState(false);
  const editReqIdRef = useRef(0);

  // Tab 2: Emergency Alerts state
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlertRecord[]>([]);
  const [loadingEmergencyAlerts, setLoadingEmergencyAlerts] = useState(false);
  const [alertSearchQuery, setAlertSearchQuery] = useState('');
  const [alertStatusFilter, setAlertStatusFilter] = useState<AlertStatusFilter>('ALL');
  const [alertDateFilter, setAlertDateFilter] = useState<AlertDateFilter>('ALL');
  const [alertCustomFrom, setAlertCustomFrom] = useState('');
  const [alertCustomTo, setAlertCustomTo] = useState('');
  const [alertNurseFilter, setAlertNurseFilter] = useState<string>('ALL');
  const [nurseDropdownOpen, setNurseDropdownOpen] = useState(false);
  const [nurseSearchText, setNurseSearchText] = useState('');
  const nurseDropdownRef = useRef<HTMLDivElement | null>(null);
  const [alertPatientScope, setAlertPatientScope] = useState<AlertPatientScope>('ALL');

  // Create Emergency Alert modal
  const [showCreateAlertModal, setShowCreateAlertModal] = useState(false);
  const [createAlertType, setCreateAlertType] = useState<string>('Critical Vitals Spike');
  const [createCustomAlertType, setCreateCustomAlertType] = useState('');
  const [createAlertApptId, setCreateAlertApptId] = useState('');
  const [createAlertNotes, setCreateAlertNotes] = useState('');
  const [isSendingAlert, setIsSendingAlert] = useState(false);

  // View Emergency Alert Detail modal
  const [selectedAlertDetail, setSelectedAlertDetail] = useState<EmergencyAlertRecord | null>(null);
  const [loadingAlertDetail, setLoadingAlertDetail] = useState(false);
  const viewAlertReqIdRef = useRef(0);

  // Edit Emergency Alert modal
  const [editingAlert, setEditingAlert] = useState<EmergencyAlertRecord | null>(null);
  const [editAlertType, setEditAlertType] = useState('Critical Vitals Spike');
  const [editCustomAlertType, setEditCustomAlertType] = useState('');
  const [editAlertApptId, setEditAlertApptId] = useState('');
  const [editAlertMessage, setEditAlertMessage] = useState('');
  const [editAlertAppointments, setEditAlertAppointments] = useState<any[]>([]);
  const [loadingEditAlert, setLoadingEditAlert] = useState(false);
  const [isSavingAlertEdit, setIsSavingAlertEdit] = useState(false);
  const editAlertReqIdRef = useRef(0);

  // Delete Emergency Alert dialog
  const [deletingAlert, setDeletingAlert] = useState<EmergencyAlertRecord | null>(null);
  const [isDeletingAlert, setIsDeletingAlert] = useState(false);

  const patientMap = useMemo(() => {
    const map = new Map<number, PatientOption>();
    patients.forEach((p) => map.set(p.id, p));
    return map;
  }, [patients]);

  const activePatient = useMemo(() => {
    const numId = Number(selectedPatientId);
    if (!Number.isFinite(numId) || numId <= 0) return null;
    return patientMap.get(numId) ?? null;
  }, [selectedPatientId, patientMap]);

  // 1. Load patients, doctors, and nurses dynamically from backend
  useEffect(() => {
    let isMounted = true;
    async function loadLookups() {
      setLoadingPatients(true);
      try {
        let pageSize = 100;
        let firstRes: any;
        try {
          firstRes = await listPatientsApi({ page: 1, size: pageSize });
        } catch {
          pageSize = 20;
          firstRes = await listPatientsApi({ page: 1, size: pageSize });
        }

        const firstItems = unwrapList(firstRes);
        const data = firstRes?.data ?? firstRes;
        const serverSize = Number(data?.size ?? firstRes?.size ?? pageSize) || pageSize;
        const totalCount = Number(data?.total ?? firstRes?.total ?? firstItems.length);
        const totalPages = Math.min(
          25,
          Math.max(
            Number(data?.pages ?? data?.total_pages ?? firstRes?.pages ?? 1),
            serverSize > 0 ? Math.ceil(totalCount / serverSize) : 1
          )
        );

        let allRaw = [...firstItems];
        if (totalPages > 1) {
          const rest = await Promise.all(
            Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map((p) =>
              listPatientsApi({ page: p, size: serverSize })
                .then((r) => unwrapList(r))
                .catch(() => [])
            )
          );
          rest.forEach((chunk) => {
            if (Array.isArray(chunk)) allRaw = allRaw.concat(chunk);
          });
        }

        if (!isMounted) return;

        const seen = new Set<number>();
        const mapped: PatientOption[] = [];
        for (const raw of allRaw) {
          const id = Number(raw?.id ?? raw?.patient_id ?? 0);
          if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue;
          seen.add(id);
          const name =
            raw?.name ||
            raw?.full_name ||
            `${raw?.first_name || ''} ${raw?.last_name || ''}`.trim() ||
            `Patient #${id}`;
          const room =
            raw?.ward ||
            raw?.room_number ||
            raw?.room ||
            raw?.bed_number ||
            'Inpatient Ward';
          mapped.push({ id, name, room: String(room) });
        }

        setPatients(mapped);
        if (mapped.length > 0) {
          setSelectedPatientId((prev) => prev || String(mapped[0].id));
        }

        // Load doctors & nurses in parallel for name resolution
        const [docsRes, nursesRes] = await Promise.allSettled([
          listDoctorsApi({ page: 1, size: 100 }).catch(() => listDoctorsApi({ page: 1, size: 20 })),
          listNursesApi({ page: 1, size: 100 }).catch(() => listNursesApi({ page: 1, size: 20 })),
        ]);

        if (!isMounted) return;

        if (docsRes.status === 'fulfilled') {
          const dMap = new Map<number, string>();
          unwrapList(docsRes.value).forEach((d: any) => {
            const id = Number(d?.id ?? d?.doctor_id ?? 0);
            const name = d?.full_name || d?.name || `${d?.first_name || ''} ${d?.last_name || ''}`.trim();
            if (id > 0 && name) dMap.set(id, formatDoctorDisplay(name));
          });
          setDoctorsMap(dMap);
        }

        if (nursesRes.status === 'fulfilled') {
          const nMap = new Map<number, string>();
          unwrapList(nursesRes.value).forEach((n: any) => {
            const id = Number(n?.id ?? n?.nurse_id ?? 0);
            const name =
              n?.full_name ||
              n?.name ||
              `${n?.first_name || ''} ${n?.last_name || ''}`.trim() ||
              n?.user?.full_name ||
              n?.user?.name;
            if (id > 0 && name) nMap.set(id, String(name).trim());
          });
          setNursesMap(nMap);
        }
      } catch (err) {
        console.warn('Failed to load lookups for Doctor Nurse Management:', err);
      } finally {
        if (isMounted) setLoadingPatients(false);
      }
    }

    void loadLookups();
    return () => {
      isMounted = false;
    };
  }, []);

  // Load selected patient's appointments for Emergency Alert banner & selectors
  useEffect(() => {
    const numId = Number(selectedPatientId);
    if (!Number.isFinite(numId) || numId <= 0) {
      setPatientAppointments([]);
      return;
    }
    let cancelled = false;
    getPatientAppointmentsApi(numId)
      .then((res) => {
        if (cancelled) return;
        const appts = unwrapList(res);
        setPatientAppointments(appts);
        if (appts.length > 0 && appts[0]?.id) {
          setCreateAlertApptId(String(appts[0].id));
        } else {
          setCreateAlertApptId('');
        }
      })
      .catch(() => {
        if (!cancelled) setPatientAppointments([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPatientId]);

  // 2. Fetch Patient Record Updates via GET /api/v1/nurse/patient-updates/{patient_id}
  const fetchPatientUpdates = useCallback(
    async (patientIdNum: number, showToastFeedback = false) => {
      if (!Number.isFinite(patientIdNum) || patientIdNum <= 0) {
        setPatientUpdates([]);
        return;
      }
      setLoadingUpdates(true);
      try {
        const res = await getPatientUpdatesApi(patientIdNum);
        const rawItems = unwrapList(res);
        const normalized = rawItems.map((it: any) => normalizePatientUpdate(it, patientIdNum));
        setPatientUpdates(normalized);

        if (showToastFeedback) {
          toast.success(`Loaded ${normalized.length} patient record update(s) for Patient #${patientIdNum}`);
        }
      } catch (err) {
        console.warn('Error fetching patient updates:', err);
        setPatientUpdates([]);
        if (showToastFeedback) {
          toast.info('No recorded updates returned for this patient.');
        }
      } finally {
        setLoadingUpdates(false);
      }
    },
    [toast]
  );

  // 3. Fetch Emergency Alerts via GET /api/v1/nurse/emergency-alerts
  const fetchEmergencyAlerts = useCallback(
    async (showToastFeedback = false) => {
      setLoadingEmergencyAlerts(true);
      try {
        clearApiCache('/nurse/emergency-alerts');
        clearApiCache('/nurses/emergency-alerts');
        const res = await listNurseEmergencyAlertsApi();
        const rawItems = unwrapList(res);
        const normalizedAlerts = rawItems
          .map((it: any) => normalizeEmergencyAlert(it))
          .sort((a: EmergencyAlertRecord, b: EmergencyAlertRecord) => {
            const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
            const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
            if (Number.isFinite(tA) && Number.isFinite(tB) && tA !== tB) return tB - tA;
            return (Number(b.id) || 0) - (Number(a.id) || 0);
          });
        setEmergencyAlerts(normalizedAlerts);

        if (showToastFeedback) {
          toast.success(`Loaded ${normalizedAlerts.length} emergency alert(s)`);
        }
      } catch (err) {
        console.warn('Error fetching emergency alerts:', err);
        setEmergencyAlerts([]);
        if (showToastFeedback) {
          toast.info('No emergency alerts returned from server.');
        }
      } finally {
        setLoadingEmergencyAlerts(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    const numId = Number(selectedPatientId);
    if (Number.isFinite(numId) && numId > 0) {
      void fetchPatientUpdates(numId, false);
    }
  }, [selectedPatientId, fetchPatientUpdates]);

  useEffect(() => {
    void fetchEmergencyAlerts(false);
  }, [fetchEmergencyAlerts]);

  const filteredUpdates = useMemo(() => {
    const q = updateSearchQuery.trim().toLowerCase();
    return patientUpdates.filter((u) => {
      if (severityFilter !== 'ALL' && u.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        String(u.update_id || u.id).toLowerCase().includes(q) ||
        String(u.update_type || '').toLowerCase().includes(q) ||
        String(u.message || '').toLowerCase().includes(q) ||
        String(u.nurse_name || '').toLowerCase().includes(q)
      );
    });
  }, [patientUpdates, updateSearchQuery, severityFilter]);

  const resolveEmergencyPatientLabel = useCallback(
    (alertItem: EmergencyAlertRecord) => {
      if (alertItem.patient_name) return alertItem.patient_name;
      const mapped = patientMap.get(Number(alertItem.patient_id));
      return mapped?.name || (alertItem.patient_id ? `Patient #${alertItem.patient_id}` : 'Unknown Patient');
    },
    [patientMap]
  );

  const resolveEmergencyDoctorLabel = useCallback(
    (alertItem: EmergencyAlertRecord) => {
      if (alertItem.doctor_name) return formatDoctorDisplay(alertItem.doctor_name);
      if (alertItem.doctor_id && doctorsMap.has(Number(alertItem.doctor_id))) {
        return doctorsMap.get(Number(alertItem.doctor_id)) || '';
      }
      const match = alertItem.message?.match(/\[URGENT ATTN:\s*([^\]]+)\]/i);
      if (match?.[1]) return formatDoctorDisplay(match[1]);
      return '—';
    },
    [doctorsMap]
  );

  const resolveEmergencyNurseLabel = useCallback(
    (alertItem: EmergencyAlertRecord) => {
      if (alertItem.nurse_name) return alertItem.nurse_name;
      if (alertItem.nurse_id && nursesMap.has(Number(alertItem.nurse_id))) {
        return nursesMap.get(Number(alertItem.nurse_id)) || '';
      }
      const match = alertItem.message?.match(/\(Reported by:\s*([^)]+)\)/i);
      if (match?.[1]) return match[1].trim();
      return alertItem.nurse_id ? `Nurse #${alertItem.nurse_id}` : 'Staff Nurse';
    },
    [nursesMap]
  );

  useEffect(() => {
    if (!nurseDropdownOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (nurseDropdownRef.current && !nurseDropdownRef.current.contains(e.target as Node)) {
        setNurseDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [nurseDropdownOpen]);

  const nurseFilterOptions = useMemo(() => {
    const names = new Set<string>();
    nursesMap.forEach((name) => {
      if (name && name.trim()) names.add(name.trim());
    });
    emergencyAlerts.forEach((a) => {
      const label = resolveEmergencyNurseLabel(a);
      if (label && label.trim()) names.add(label.trim());
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [nursesMap, emergencyAlerts, resolveEmergencyNurseLabel]);

  const filteredNurseOptions = useMemo(() => {
    const q = nurseSearchText.trim().toLowerCase();
    if (!q) return nurseFilterOptions;
    return nurseFilterOptions.filter((n) => n.toLowerCase().includes(q));
  }, [nurseFilterOptions, nurseSearchText]);

  const emergencyAlertStats = useMemo(() => {
    const total = emergencyAlerts.length;
    const acknowledged = emergencyAlerts.filter((a) => a.status === 'Acknowledged').length;
    const pending = emergencyAlerts.filter((a) => a.status === 'Pending').length;
    return { total, acknowledged, pending };
  }, [emergencyAlerts]);

  const filteredEmergencyAlerts = useMemo(() => {
    const q = alertSearchQuery.trim().toLowerCase();
    const selPatNum = Number(selectedPatientId);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    const startOfLast7Days = new Date(startOfToday);
    startOfLast7Days.setDate(startOfLast7Days.getDate() - 6);
    const customFromDate = alertCustomFrom ? new Date(`${alertCustomFrom}T00:00:00`) : null;
    const customToDate = alertCustomTo ? new Date(`${alertCustomTo}T23:59:59.999`) : null;

    return emergencyAlerts.filter((a) => {
      if (alertStatusFilter !== 'ALL' && a.status !== alertStatusFilter) return false;
      if (alertPatientScope === 'SELECTED' && selPatNum > 0 && Number(a.patient_id) !== selPatNum) {
        return false;
      }

      const nurseName = resolveEmergencyNurseLabel(a);
      if (alertNurseFilter !== 'ALL' && nurseName.toLowerCase() !== alertNurseFilter.toLowerCase()) {
        return false;
      }

      if (alertDateFilter !== 'ALL') {
        const created = a.created_at ? new Date(a.created_at) : null;
        if (!created || isNaN(created.getTime())) return false;
        if (alertDateFilter === 'TODAY' && (created < startOfToday || created > endOfToday)) return false;
        if (alertDateFilter === 'YESTERDAY' && (created < startOfYesterday || created >= startOfToday)) return false;
        if (alertDateFilter === 'LAST_7_DAYS' && (created < startOfLast7Days || created > endOfToday)) return false;
        if (alertDateFilter === 'CUSTOM') {
          if (customFromDate && !isNaN(customFromDate.getTime()) && created < customFromDate) return false;
          if (customToDate && !isNaN(customToDate.getTime()) && created > customToDate) return false;
        }
      }

      if (!q) return true;
      const patName = resolveEmergencyPatientLabel(a).toLowerCase();
      const docName = resolveEmergencyDoctorLabel(a).toLowerCase();
      return (
        String(a.id).includes(q) ||
        String(a.appointment_id || '').includes(q) ||
        patName.includes(q) ||
        docName.includes(q) ||
        nurseName.toLowerCase().includes(q) ||
        a.emergency_type.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q)
      );
    });
  }, [
    emergencyAlerts,
    alertStatusFilter,
    alertDateFilter,
    alertCustomFrom,
    alertCustomTo,
    alertNurseFilter,
    alertPatientScope,
    selectedPatientId,
    alertSearchQuery,
    resolveEmergencyPatientLabel,
    resolveEmergencyDoctorLabel,
    resolveEmergencyNurseLabel,
  ]);

  const bannerAppt = patientAppointments[0] ?? null;
  const bannerDoctorName = useMemo(() => {
    if (!bannerAppt) return 'Not Assigned';
    const explicit =
      bannerAppt?.doctor_name ||
      bannerAppt?.doctorName ||
      bannerAppt?.doctor?.full_name ||
      bannerAppt?.doctor?.name;
    if (explicit) return formatDoctorDisplay(explicit);
    const dId = Number(bannerAppt?.doctor_id ?? bannerAppt?.doctorId ?? 0);
    if (dId > 0 && doctorsMap.has(dId)) return doctorsMap.get(dId) || 'Not Assigned';
    return 'Not Assigned';
  }, [bannerAppt, doctorsMap]);

  // Quick Physician Communication -> POST /api/v1/nurse/patient-updates
  const handleSendPhysicianMessage = async () => {
    const numId = Number(selectedPatientId);
    if (!physicianMessage.trim() || !Number.isFinite(numId) || numId <= 0) return;

    setIsSendingMsg(true);
    try {
      await createPatientUpdateApi({
        patient_id: numId,
        update_type: 'Doctor Communication',
        message: physicianMessage.trim(),
        severity: 'NORMAL',
      });
      toast.success('Message transmitted successfully!');
      setPhysicianMessage('');
      await fetchPatientUpdates(numId, false);
    } catch {
      toast.error('Failed to transmit message.');
    } finally {
      setIsSendingMsg(false);
    }
  };

  // Record Patient Update modal submit -> POST /api/v1/nurse/patient-updates
  const handleSaveRecordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    const numId = Number(selectedPatientId);
    if (!recordMessage.trim() || !Number.isFinite(numId) || numId <= 0) return;

    setIsSavingRecord(true);
    try {
      await createPatientUpdateApi({
        patient_id: numId,
        update_type: recordUpdateType,
        message: recordMessage.trim(),
        severity: recordSeverity,
      });
      toast.success('Patient record update saved!');
      setShowRecordModal(false);
      setRecordMessage('');
      setRecordSeverity('NORMAL');
      setRecordUpdateType('Status Update');
      await fetchPatientUpdates(numId, false);
    } catch {
      toast.error('Failed to save patient update.');
    } finally {
      setIsSavingRecord(false);
    }
  };

  // View Update Detail -> GET /api/v1/nurse/patient-updates/{patient_id}/{update_id}
  const handleViewPatientUpdate = async (updateItem: PatientUpdate) => {
    const reqId = ++viewReqIdRef.current;
    setSelectedUpdateDetail(updateItem);
    setViewingPatientRoom(patientMap.get(Number(updateItem.patient_id))?.room || '');
    if (!updateItem?.update_id && !updateItem?.patient_id) return;

    setLoadingUpdateDetail(true);
    try {
      const [updateRes, patientRes] = await Promise.allSettled([
        updateItem?.update_id
          ? getPatientUpdateByIdApi(updateItem.update_id, updateItem.patient_id)
          : Promise.resolve(null),
        updateItem?.patient_id
          ? getPatientByIdApi(updateItem.patient_id)
          : Promise.resolve(null),
      ]);

      if (viewReqIdRef.current !== reqId) return;

      if (updateRes.status === 'fulfilled' && updateRes.value) {
        const raw = (updateRes.value as any)?.data && !Array.isArray((updateRes.value as any).data)
          ? (updateRes.value as any).data
          : null;
        if (raw && (raw.update_id || raw.id || raw.message !== undefined)) {
          const refreshed = normalizePatientUpdate(raw, Number(updateItem.patient_id));
          setSelectedUpdateDetail(refreshed);
          setPatientUpdates((prev) =>
            prev.map((it) =>
              String(it.update_id ?? it.id) === String(refreshed.update_id ?? refreshed.id)
                ? refreshed
                : it
            )
          );
        }
      }

      if (patientRes.status === 'fulfilled' && patientRes.value) {
        const pRaw: any = (patientRes.value as any)?.data ?? patientRes.value;
        const room = pRaw?.ward || pRaw?.room_number || pRaw?.room || pRaw?.bed_number || '';
        if (room) setViewingPatientRoom(String(room));
      }
    } catch (err) {
      console.warn('Error fetching patient update detail:', err);
    } finally {
      if (viewReqIdRef.current === reqId) {
        setLoadingUpdateDetail(false);
      }
    }
  };

  // Open Edit Update modal
  const handleOpenEditPatientUpdate = async (updateItem: PatientUpdate) => {
    const reqId = ++editReqIdRef.current;
    setEditingUpdate(updateItem);
    setEditUpdateType(updateItem.update_type || 'Status Update');
    setEditUpdateSeverity(updateItem.severity || 'NORMAL');
    setEditUpdateMessage(updateItem.message || '');

    if (!updateItem?.update_id) return;

    setLoadingEditUpdate(true);
    try {
      const res: any = await getPatientUpdateByIdApi(updateItem.update_id, updateItem.patient_id);
      if (editReqIdRef.current !== reqId) return;
      const raw = res?.data && !Array.isArray(res.data) ? res.data : null;
      if (raw && (raw.update_id || raw.id || raw.message !== undefined)) {
        const refreshed = normalizePatientUpdate(raw, Number(updateItem.patient_id));
        setEditingUpdate(refreshed);
        setEditUpdateType(refreshed.update_type || 'Status Update');
        setEditUpdateSeverity(refreshed.severity || 'NORMAL');
        setEditUpdateMessage(refreshed.message || '');
      }
    } catch (err) {
      console.warn('Error loading patient update for edit:', err);
    } finally {
      if (editReqIdRef.current === reqId) {
        setLoadingEditUpdate(false);
      }
    }
  };

  // Save Edit Update -> PUT /api/v1/nurse/patient-updates/{update_id}
  const handleSavePatientUpdateEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUpdate || !editUpdateMessage.trim()) return;

    setIsSavingUpdateEdit(true);
    try {
      await updatePatientUpdateApi(editingUpdate.update_id, {
        patient_id: editingUpdate.patient_id,
        update_type: editUpdateType,
        message: editUpdateMessage.trim(),
        severity: editUpdateSeverity,
      });
      toast.success('Patient record update updated!');
      setEditingUpdate(null);
      await fetchPatientUpdates(Number(selectedPatientId || editingUpdate.patient_id), false);
    } catch {
      toast.error('Failed to update patient record.');
    } finally {
      setIsSavingUpdateEdit(false);
    }
  };

  // Create Emergency Alert -> POST /api/v1/nurse/emergency-alert
  const handleCreateEmergencyAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    const numId = Number(selectedPatientId);
    if (!Number.isFinite(numId) || numId <= 0) {
      toast.error('Please select a patient first.');
      return;
    }
    const resolvedType = createAlertType === 'Other' ? createCustomAlertType.trim() : createAlertType;
    if (!resolvedType) {
      toast.error('Please specify the emergency alert type.');
      return;
    }
    const parsedAppt = createAlertApptId ? parseInt(createAlertApptId.replace(/\D/g, ''), 10) : NaN;
    const appointmentIdToSend = Number.isFinite(parsedAppt) && parsedAppt > 0 ? parsedAppt : undefined;

    setIsSendingAlert(true);
    try {
      await createEmergencyAlertApi({
        patient_id: numId,
        appointment_id: appointmentIdToSend,
        emergency_type: resolvedType,
        message: createAlertNotes.trim() || `Emergency Alert: ${resolvedType} for ${activePatient?.name || `Patient #${numId}`}`,
      });
      toast.success('Emergency alert created!');
      setShowCreateAlertModal(false);
      setCreateAlertNotes('');
      setCreateCustomAlertType('');
      await fetchEmergencyAlerts(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to create emergency alert.');
    } finally {
      setIsSendingAlert(false);
    }
  };

  // View Emergency Alert -> GET /api/v1/nurse/emergency-alerts/{alert_id}
  const handleInspectEmergencyAlert = async (alertItem: EmergencyAlertRecord) => {
    const reqId = ++viewAlertReqIdRef.current;
    setSelectedAlertDetail(alertItem);
    setLoadingAlertDetail(true);
    try {
      const res: any = await getNurseEmergencyAlertByIdApi(alertItem.id);
      if (viewAlertReqIdRef.current !== reqId) return;
      const raw = res?.data && !Array.isArray(res.data) ? res.data : res;
      if (raw && (raw.id || raw.alert_id || raw.message)) {
        setSelectedAlertDetail(normalizeEmergencyAlert(raw));
      }
    } catch (err) {
      console.warn('Error fetching emergency alert detail:', err);
    } finally {
      if (viewAlertReqIdRef.current === reqId) {
        setLoadingAlertDetail(false);
      }
    }
  };

  // Open Edit Emergency Alert modal
  const handleOpenEditEmergencyAlert = async (alertItem: EmergencyAlertRecord) => {
    const reqId = ++editAlertReqIdRef.current;
    setEditingAlert(alertItem);
    const isPreset = EMERGENCY_TYPES.includes(alertItem.emergency_type as any) && alertItem.emergency_type !== 'Other';
    setEditAlertType(isPreset ? alertItem.emergency_type : 'Other');
    setEditCustomAlertType(isPreset ? '' : alertItem.emergency_type);
    setEditAlertApptId(alertItem.appointment_id ? String(alertItem.appointment_id) : '');
    setEditAlertMessage(alertItem.message || '');
    setEditAlertAppointments([]);

    setLoadingEditAlert(true);
    try {
      const [detailRes, apptsRes] = await Promise.allSettled([
        getNurseEmergencyAlertByIdApi(alertItem.id),
        alertItem.patient_id ? getPatientAppointmentsApi(alertItem.patient_id) : Promise.resolve([]),
      ]);
      if (editAlertReqIdRef.current !== reqId) return;

      if (detailRes.status === 'fulfilled' && detailRes.value) {
        const raw = (detailRes.value as any)?.data && !Array.isArray((detailRes.value as any).data)
          ? (detailRes.value as any).data
          : detailRes.value;
        if (raw && (raw.id || raw.alert_id)) {
          const refreshed = normalizeEmergencyAlert(raw);
          setEditingAlert(refreshed);
          const refreshedPreset = EMERGENCY_TYPES.includes(refreshed.emergency_type as any) && refreshed.emergency_type !== 'Other';
          setEditAlertType(refreshedPreset ? refreshed.emergency_type : 'Other');
          setEditCustomAlertType(refreshedPreset ? '' : refreshed.emergency_type);
          setEditAlertApptId(refreshed.appointment_id ? String(refreshed.appointment_id) : '');
          setEditAlertMessage(refreshed.message || '');
        }
      }

      if (apptsRes.status === 'fulfilled') {
        setEditAlertAppointments(unwrapList(apptsRes.value));
      }
    } catch (err) {
      console.warn('Error loading emergency alert for edit:', err);
    } finally {
      if (editAlertReqIdRef.current === reqId) {
        setLoadingEditAlert(false);
      }
    }
  };

  // Save Edit Emergency Alert -> PUT /api/v1/nurse/emergency-alerts/{alert_id}
  const handleSaveEmergencyAlertEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAlert) return;
    const resolvedEditType = editAlertType === 'Other' ? editCustomAlertType.trim() : editAlertType;
    if (!resolvedEditType || !editAlertMessage.trim()) return;

    setIsSavingAlertEdit(true);
    const parsedAppt = editAlertApptId.trim() ? parseInt(editAlertApptId.replace(/\D/g, ''), 10) : NaN;
    const appointmentIdToSend = Number.isFinite(parsedAppt) && parsedAppt > 0 ? parsedAppt : null;

    try {
      await updateNurseEmergencyAlertApi(editingAlert.id, {
        emergency_type: resolvedEditType,
        message: editAlertMessage.trim(),
        appointment_id: appointmentIdToSend,
      });
      toast.success(`Emergency Alert #${editingAlert.id} updated!`);
      setEditingAlert(null);
      await fetchEmergencyAlerts(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to update emergency alert.');
    } finally {
      setIsSavingAlertEdit(false);
    }
  };

  // Delete Emergency Alert -> DELETE /api/v1/nurse/emergency-alerts/{alert_id}
  const handleConfirmDeleteEmergencyAlert = async () => {
    if (!deletingAlert || isDeletingAlert) return;
    setIsDeletingAlert(true);
    const alertId = deletingAlert.id;
    try {
      await deleteNurseEmergencyAlertApi(alertId);
      if (selectedAlertDetail?.id === alertId) setSelectedAlertDetail(null);
      if (editingAlert?.id === alertId) setEditingAlert(null);
      setDeletingAlert(null);
      await fetchEmergencyAlerts(false);
      toast.success(`Emergency Alert #${alertId} deleted.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to delete emergency alert.');
    } finally {
      setIsDeletingAlert(false);
    }
  };

  return (
    <ResponsiveLayout>
      <div className="space-y-6">
        <PageHeader
          title="Nurse Management"
          subtitle="Real-time clinical messaging, patient record updates, and emergency alerts"
          action={
            <RefreshButton
              onClick={() => {
                const numId = Number(selectedPatientId);
                if (Number.isFinite(numId) && numId > 0) {
                  void fetchPatientUpdates(numId, activeTab === 'patient-updates');
                }
                void fetchEmergencyAlerts(activeTab === 'emergency-alerts');
              }}
              loading={loadingUpdates || loadingEmergencyAlerts || loadingPatients}
            />
          }
        />

        {/* Tabular Navigation Buttons */}
        <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-neutral-200 dark:border-slate-800 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab('patient-updates')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'patient-updates'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'bg-transparent text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800'
            }`}
          >
            <Activity size={16} />
            <span>Patient Records Update</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'patient-updates'
                  ? 'bg-white/20 text-white'
                  : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800'
              }`}
            >
              {patientUpdates.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('emergency-alerts')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'emergency-alerts'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-transparent text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldAlert size={16} />
            <span>Emergency Alerts</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'emergency-alerts'
                  ? 'bg-white/20 text-white'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {emergencyAlerts.length}
            </span>
          </button>
        </div>

        {/* TAB 1: PATIENT RECORDS UPDATE */}
        {activeTab === 'patient-updates' && (
          <div className="space-y-5">
            {/* Active Patient Banner */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 shadow-xs border border-cyan-200/80 dark:border-slate-800 bg-gradient-to-r from-cyan-50/70 via-blue-50/40 to-white dark:from-slate-900 dark:via-cyan-950/30 dark:to-slate-900">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="h-12 w-12 rounded-2xl bg-cyan-100 dark:bg-cyan-950/80 border border-cyan-300 dark:border-cyan-800 flex items-center justify-center text-cyan-700 dark:text-cyan-300 shadow-2xs shrink-0">
                    <User size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-800 dark:text-cyan-300 bg-cyan-100/80 dark:bg-cyan-950/80 px-2 py-0.5 rounded-md border border-cyan-200 dark:border-cyan-800">
                        Active Patient
                      </span>
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-cyan-600 text-white dark:bg-cyan-900/90 dark:text-cyan-200 shadow-2xs">
                        ID: #{activePatient?.id || selectedPatientId || '—'}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
                      {activePatient?.name || 'Select Patient'}
                    </h3>
                    <p className="text-xs text-neutral-600 dark:text-slate-300 font-medium mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{activePatient?.room || 'Inpatient Ward'}</span>
                      <span className="text-neutral-400 dark:text-slate-500">•</span>
                      <span>
                        <strong className="text-cyan-800 dark:text-cyan-300 font-semibold">
                          Physicians Team
                        </strong>
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Physician Handoff & Record Update Bar */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={16} className="text-cyan-600 dark:text-cyan-400" />
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                      Physician Communication
                    </h4>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-slate-400">
                    Transmit non-emergency handoff note or query for{' '}
                    <strong className="text-neutral-700 dark:text-slate-200">
                      {activePatient?.name || (selectedPatientId ? `Patient #${selectedPatientId}` : 'Selected Patient')}
                    </strong>{' '}
                    → Physicians Team
                  </p>
                </div>

                <div className="flex flex-1 max-w-xl gap-2">
                  <Input
                    placeholder="Transmit message to nurse / care team..."
                    value={physicianMessage}
                    onChange={(e) => setPhysicianMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && void handleSendPhysicianMessage()}
                    className="text-xs h-9 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                  <Button
                    type="button"
                    onClick={() => void handleSendPhysicianMessage()}
                    disabled={isSendingMsg || !physicianMessage.trim() || !selectedPatientId}
                    className="h-9 px-3.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl cursor-pointer flex items-center gap-1.5 text-xs font-semibold shrink-0"
                  >
                    {isSendingMsg ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    <span>Send</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* Patient Record Updates Table Card */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <Activity size={18} className="text-cyan-600 dark:text-cyan-400" />
                    <h4 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      Patient Record Updates Table
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 font-mono">
                      {filteredUpdates.length}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                    Clinical status updates for{' '}
                    <span className="font-semibold text-neutral-700 dark:text-slate-200">
                      {activePatient?.name || (selectedPatientId ? `Patient #${selectedPatientId}` : 'Selected Patient')}
                    </span>{' '}
                    {selectedPatientId ? `(ID: #${selectedPatientId})` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={loadingUpdates || !selectedPatientId}
                    onClick={() => void fetchPatientUpdates(Number(selectedPatientId), true)}
                    className="h-8 text-xs font-semibold border-neutral-200 dark:border-slate-700 hover:bg-neutral-50 dark:hover:bg-slate-800 text-neutral-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={12} className={loadingUpdates ? 'animate-spin text-cyan-600 dark:text-cyan-400' : 'text-neutral-500 dark:text-slate-400'} />
                    <span>Refresh</span>
                  </Button>
                </div>
              </div>

              {/* Filter & Search Controls */}
              <div className="py-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search size={14} className="absolute left-3 top-2.5 text-neutral-400 dark:text-slate-500" />
                  <Input
                    placeholder="Search by update ID, type, message, or nurse..."
                    value={updateSearchQuery}
                    onChange={(e) => setUpdateSearchQuery(e.target.value)}
                    className="pl-8 text-xs h-8 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {(['ALL', 'CRITICAL', 'WARNING', 'NORMAL'] as const).map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverityFilter(sev)}
                      className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                        severityFilter === sev
                          ? 'bg-cyan-600 text-white shadow-xs'
                          : 'bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-slate-300 hover:bg-neutral-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {sev === 'ALL' ? 'All Severities' : sev}
                    </button>
                  ))}
                </div>
              </div>

              {/* Patient Record Updates Table */}
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-neutral-50 dark:bg-slate-800/80 border-b border-neutral-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                      <th className="py-3 px-4">Update ID</th>
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Update Type</th>
                      <th className="py-3 px-4">Severity</th>
                      <th className="py-3 px-4">Clinical Update Message</th>
                      <th className="py-3 px-4">Recorded By</th>
                      <th className="py-3 px-4">Created At</th>
                      <th className="py-3 px-4">acknowledged_at</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-slate-800 text-xs">
                    {loadingUpdates ? (
                      <tr>
                        <td colSpan={8} className="py-12 px-4 text-center">
                          <div className="flex flex-col items-center justify-center space-y-2 text-neutral-400 dark:text-slate-500">
                            <Loader2 size={24} className="animate-spin text-cyan-600 dark:text-cyan-400" />
                            <p className="text-xs font-semibold text-neutral-600 dark:text-slate-300">
                              Loading patient record updates...
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : filteredUpdates.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 px-4 text-center">
                          <div className="flex flex-col items-center justify-center space-y-2 text-neutral-400 dark:text-slate-500">
                            <FileText size={28} className="text-neutral-300 dark:text-slate-600" />
                            <p className="text-xs font-bold text-neutral-700 dark:text-slate-300">
                              No Patient Record Updates Found
                            </p>
                            <p className="text-[11px] text-neutral-400 dark:text-slate-400">
                              No clinical updates have been logged yet for {activePatient?.name || 'this patient'}.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredUpdates.map((u, idx) => {
                        const rawSev = String(u.severity || 'NORMAL').toUpperCase();
                        const isCrit = rawSev.includes('CRIT');
                        const isWarn = rawSev.includes('WARN') || rawSev.includes('HIGH') || rawSev.includes('MED');
                        const updateId = u.update_id || u.id || idx + 1;
                        const patInfo = patientMap.get(Number(u.patient_id));

                        return (
                          <tr
                            key={`${updateId}-${idx}`}
                            className="hover:bg-neutral-50/80 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-cyan-700 dark:text-cyan-400 whitespace-nowrap">
                              #{updateId}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-semibold text-neutral-900 dark:text-slate-100">
                                {patInfo?.name || activePatient?.name || `Patient #${u.patient_id}`}
                              </div>
                              <div className="text-[10px] text-neutral-400 dark:text-slate-500 font-mono">
                                ID: #{u.patient_id}
                              </div>
                            </td>
                            <td className="py-3 px-4 font-semibold text-neutral-800 dark:text-slate-200 whitespace-nowrap">
                              {u.update_type || 'Status Update'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  isCrit
                                    ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                                    : isWarn
                                    ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                                    : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                                }`}
                              >
                                {isCrit ? (
                                  <ShieldAlert size={10} />
                                ) : isWarn ? (
                                  <AlertCircle size={10} />
                                ) : (
                                  <ShieldCheck size={10} />
                                )}
                                {isCrit ? 'CRITICAL' : isWarn ? 'WARNING' : 'NORMAL'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-neutral-700 dark:text-slate-200 max-w-md">
                              <p className="whitespace-pre-wrap break-words leading-relaxed">
                                {u.message || '—'}
                              </p>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-neutral-700 dark:text-slate-300 font-medium">
                              {u.nurse_name || 'Staff Nurse'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-neutral-500 dark:text-slate-400">
                              {renderStackedCreatedAt(u.created_at)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleViewPatientUpdate(u)}
                                  className="h-7 w-7 p-0 border-neutral-200 dark:border-slate-700 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 text-neutral-700 dark:text-slate-200 rounded-lg inline-flex items-center justify-center cursor-pointer"
                                  title="View Update Details"
                                  aria-label="View Update Details"
                                >
                                  <Eye size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleOpenEditPatientUpdate(u)}
                                  className="h-7 w-7 p-0 border-neutral-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-neutral-700 dark:text-slate-200 rounded-lg inline-flex items-center justify-center cursor-pointer"
                                  title="Edit Patient Update"
                                  aria-label="Edit Patient Update"
                                >
                                  <Pencil size={14} />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: EMERGENCY ALERTS */}
        {activeTab === 'emergency-alerts' && (
          <div className="space-y-6">
            {/* Emergency Patient Banner */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 shadow-xs border border-rose-200/80 dark:border-rose-900/50 bg-gradient-to-r from-rose-50/70 via-red-50/30 to-white dark:from-slate-900 dark:via-rose-950/25 dark:to-slate-900">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="h-12 w-12 rounded-2xl bg-rose-100 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 flex items-center justify-center text-rose-700 dark:text-rose-300 shadow-2xs shrink-0">
                    <ShieldAlert size={24} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300 bg-rose-100/80 dark:bg-rose-950/80 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800">
                        Emergency Patient
                      </span>
                      <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-rose-600 text-white dark:bg-rose-900/90 dark:text-rose-200 shadow-2xs">
                        ID: #{activePatient?.id || '—'}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
                      {activePatient?.name || 'Select Inpatient'}
                    </h3>
                    <p className="text-xs text-neutral-600 dark:text-slate-300 font-medium mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{activePatient?.room || 'Inpatient Ward'}</span>
                      <span className="text-neutral-400 dark:text-slate-500">•</span>
                      <span>
                        Attending:{' '}
                        <strong className="text-rose-700 dark:text-rose-300 font-semibold">{bannerDoctorName}</strong>
                      </span>
                      <span className="text-neutral-400 dark:text-slate-500">•</span>
                      <span>
                        Appt ID:{' '}
                        <strong className="font-mono text-cyan-700 dark:text-cyan-300 bg-cyan-100/70 dark:bg-cyan-950/70 px-1.5 py-0.5 rounded border border-cyan-200 dark:border-cyan-800 font-bold">
                          {bannerAppt?.id ? `#${bannerAppt.id}` : '—'}
                        </strong>
                      </span>
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-72">
                  <label className="block text-[10px] uppercase font-bold text-neutral-600 dark:text-slate-300 mb-1 tracking-wider">
                    Select Patient
                  </label>
                  <select
                    className="w-full rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 shadow-xs cursor-pointer font-medium"
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    disabled={loadingPatients}
                  >
                    {patients.length === 0 ? (
                      <option value="">{loadingPatients ? 'Loading patients...' : 'Select Patient'}</option>
                    ) : (
                      patients.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.name} (Patient #{p.id}) — {p.room}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            </div>

            {/* Emergency Alert Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                title="Total Alerts"
                value={emergencyAlertStats.total}
                icon={ShieldAlert}
                color="rose"
              />
              <StatCard
                title="Acknowledge Alert"
                value={emergencyAlertStats.acknowledged}
                icon={ShieldCheck}
                color="emerald"
              />
              <StatCard
                title="Pending Alerts"
                value={emergencyAlertStats.pending}
                icon={AlertCircle}
                color="amber"
              />
            </div>

            {/* Emergency Alerts Table Card */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldAlert size={18} className="text-rose-600 dark:text-rose-400" />
                    <h4 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      Emergency Alerts Log Table
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-mono">
                      {filteredEmergencyAlerts.length}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={!selectedPatientId}
                    onClick={() => setShowCreateAlertModal(true)}
                    className="h-8 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-1.5 rounded-xl cursor-pointer shadow-xs"
                  >
                    <ShieldAlert size={13} />
                    <span>Emergency Alert</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={loadingEmergencyAlerts}
                    onClick={() => void fetchEmergencyAlerts(true)}
                    className="h-8 text-xs font-semibold border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={12} className={loadingEmergencyAlerts ? 'animate-spin text-rose-600 dark:text-rose-400' : 'text-rose-600 dark:text-rose-400'} />
                    <span>Refetch</span>
                  </Button>
                </div>
              </div>

              {/* Filter & Search Bar for Emergency Alerts */}
              <div className="py-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search size={14} className="absolute left-3 top-2.5 text-neutral-400 dark:text-slate-500" />
                  <Input
                    placeholder="Search..."
                    value={alertSearchQuery}
                    onChange={(e) => setAlertSearchQuery(e.target.value)}
                    className="pl-8 text-xs h-8 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    value={alertDateFilter}
                    onChange={(e) => setAlertDateFilter(e.target.value as AlertDateFilter)}
                    className="h-7 px-2.5 rounded-lg text-[10px] font-bold bg-neutral-100 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-200 focus:outline-none focus:border-rose-500 cursor-pointer"
                    aria-label="Filter emergency alerts by date"
                  >
                    <option value="ALL">All Dates</option>
                    <option value="TODAY">Today</option>
                    <option value="YESTERDAY">Yesterday</option>
                    <option value="LAST_7_DAYS">Last 7 Days</option>
                    <option value="CUSTOM">Custom</option>
                  </select>
                  {alertDateFilter === 'CUSTOM' && (
                    <div className="flex items-center gap-1">
                      <input
                        type="date"
                        value={alertCustomFrom}
                        onChange={(e) => setAlertCustomFrom(e.target.value)}
                        className="h-7 px-2 rounded-lg text-[10px] font-semibold bg-neutral-100 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-200 focus:outline-none focus:border-rose-500"
                        aria-label="Custom start date"
                      />
                      <span className="text-[10px] text-neutral-400">to</span>
                      <input
                        type="date"
                        value={alertCustomTo}
                        onChange={(e) => setAlertCustomTo(e.target.value)}
                        className="h-7 px-2 rounded-lg text-[10px] font-semibold bg-neutral-100 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-200 focus:outline-none focus:border-rose-500"
                        aria-label="Custom end date"
                      />
                    </div>
                  )}

                  {/* Searchable Nurse Filter Dropdown */}
                  <div className="relative" ref={nurseDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setNurseDropdownOpen((prev) => !prev)}
                      className="h-7 px-2.5 rounded-lg text-[10px] font-bold bg-neutral-100 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-200 hover:bg-neutral-200/70 dark:hover:bg-slate-700 focus:outline-none focus:border-rose-500 cursor-pointer inline-flex items-center gap-1.5 max-w-[170px]"
                      aria-label="Filter emergency alerts by nurse"
                    >
                      <span className="truncate">
                        {alertNurseFilter === 'ALL' ? 'All Nurses' : alertNurseFilter}
                      </span>
                      <ChevronDown size={12} className="shrink-0 text-neutral-400" />
                    </button>
                    {nurseDropdownOpen && (
                      <div className="absolute right-0 mt-1.5 w-56 z-30 rounded-xl bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 shadow-lg p-2 space-y-1.5">
                        <div className="relative">
                          <Search size={12} className="absolute left-2.5 top-2 text-neutral-400" />
                          <input
                            type="text"
                            value={nurseSearchText}
                            onChange={(e) => setNurseSearchText(e.target.value)}
                            placeholder="Search nurse..."
                            className="w-full h-7 pl-7 pr-2 rounded-lg text-[11px] bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 focus:outline-none focus:border-rose-500"
                            autoFocus
                          />
                        </div>
                        <div className="max-h-48 overflow-y-auto space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              setAlertNurseFilter('ALL');
                              setNurseDropdownOpen(false);
                              setNurseSearchText('');
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                              alertNurseFilter === 'ALL'
                                ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                : 'text-neutral-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            All Nurses
                          </button>
                          {filteredNurseOptions.length === 0 ? (
                            <p className="px-2.5 py-2 text-[11px] text-neutral-400 italic">No nurses found</p>
                          ) : (
                            filteredNurseOptions.map((nurseName) => (
                              <button
                                key={nurseName}
                                type="button"
                                onClick={() => {
                                  setAlertNurseFilter(nurseName);
                                  setNurseDropdownOpen(false);
                                  setNurseSearchText('');
                                }}
                                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer truncate ${
                                  alertNurseFilter.toLowerCase() === nurseName.toLowerCase()
                                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold'
                                    : 'text-neutral-700 dark:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {nurseName}
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <select
                    value={alertStatusFilter}
                    onChange={(e) => setAlertStatusFilter(e.target.value as AlertStatusFilter)}
                    className="h-7 px-2.5 rounded-lg text-[10px] font-bold bg-neutral-100 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-200 focus:outline-none focus:border-rose-500 cursor-pointer"
                    aria-label="Filter emergency alerts by status"
                  >
                    <option value="ALL">All Status</option>
                    <option value="Pending">Pending</option>
                    <option value="Acknowledged">Acknowledged</option>
                  </select>
                </div>
              </div>

              {/* Emergency Alerts Table */}
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-neutral-50 dark:bg-slate-800/80 border-b border-neutral-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                      <th className="py-3 px-4">Alert ID</th>
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Doctor Name</th>
                      <th className="py-3 px-4">Nurse</th>
                      <th className="py-3 px-4">Emergency Type</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Created At</th>
                      <th className="py-3 px-4">acknowledged_at</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-slate-800 text-xs">
                    {loadingEmergencyAlerts ? (
                      <tr>
                        <td colSpan={9} className="py-12 px-4 text-center">
                          <div className="flex flex-col items-center justify-center space-y-2 text-neutral-400 dark:text-slate-500">
                            <Loader2 size={24} className="animate-spin text-rose-600 dark:text-rose-400" />
                            <p className="text-xs font-semibold text-neutral-600 dark:text-slate-300">
                              Loading emergency alerts...
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : filteredEmergencyAlerts.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 px-4 text-center">
                          <div className="flex flex-col items-center justify-center space-y-2 text-neutral-400 dark:text-slate-500">
                            <ShieldAlert size={28} className="text-neutral-300 dark:text-slate-600" />
                            <p className="text-xs font-bold text-neutral-700 dark:text-slate-300">
                              No Emergency Alerts Found
                            </p>
                            <p className="text-[11px] text-neutral-400 dark:text-slate-400">
                              No emergency alerts match the current filters.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredEmergencyAlerts.map((alertItem, idx) => {
                        const patDisplayName = resolveEmergencyPatientLabel(alertItem);
                        const rowDoctor = resolveEmergencyDoctorLabel(alertItem);
                        const nurseName = resolveEmergencyNurseLabel(alertItem);
                        const isAcknowledged = alertItem.status === 'Acknowledged';

                        return (
                          <tr
                            key={`${alertItem.id || idx}-${idx}`}
                            className="hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                              #{alertItem.id}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div
                                className="font-semibold text-neutral-900 dark:text-slate-100"
                                title={alertItem.patient_id ? `Patient ID: #${alertItem.patient_id}` : undefined}
                              >
                                {patDisplayName}
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5 text-neutral-800 dark:text-slate-200 font-semibold">
                                <Stethoscope size={12} className="text-rose-500 shrink-0" />
                                <span>{rowDoctor || '—'}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-semibold text-neutral-900 dark:text-slate-100">
                                {nurseName}
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                                <ShieldAlert size={10} />
                                {alertItem.emergency_type}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {isAcknowledged ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <ShieldCheck size={11} />
                                  Acknowledged
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                                  Pending
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-neutral-500 dark:text-slate-400">
                              {renderStackedCreatedAt(alertItem.created_at)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-neutral-500 dark:text-slate-400">
                              {renderStackedCreatedAt(alertItem.acknowledged_at || undefined)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleInspectEmergencyAlert(alertItem)}
                                  className="h-7 w-7 p-0 border-neutral-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-neutral-700 dark:text-slate-200 rounded-lg inline-flex items-center justify-center cursor-pointer"
                                  title="View Emergency Alert Details"
                                  aria-label="View Emergency Alert Details"
                                >
                                  <Eye size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => void handleOpenEditEmergencyAlert(alertItem)}
                                  className="h-7 w-7 p-0 border-neutral-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-neutral-700 dark:text-slate-200 rounded-lg inline-flex items-center justify-center cursor-pointer"
                                  title="Edit Emergency Alert"
                                  aria-label="Edit Emergency Alert"
                                >
                                  <Pencil size={14} />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setDeletingAlert(alertItem)}
                                  className="h-7 w-7 p-0 border-neutral-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 rounded-lg inline-flex items-center justify-center cursor-pointer"
                                  title="Delete Emergency Alert"
                                  aria-label="Delete Emergency Alert"
                                >
                                  <Trash2 size={14} />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Record Patient Update Modal */}
      {showRecordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => !isSavingRecord && setShowRecordModal(false)}
          />
          <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-cyan-100 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-800 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
                  <PlusCircle size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                    Record Patient Update
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                    {activePatient?.name || `Patient #${selectedPatientId}`} (ID: #{selectedPatientId})
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingRecord}
                onClick={() => setShowRecordModal(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveRecordUpdate} className="p-4 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Severity *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                    value={recordSeverity}
                    onChange={(e) => setRecordSeverity(e.target.value as 'NORMAL' | 'WARNING' | 'CRITICAL')}
                  >
                    <option value="NORMAL">NORMAL (Routine)</option>
                    <option value="WARNING">WARNING (Elevated)</option>
                    <option value="CRITICAL">CRITICAL (Urgent)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Update Type *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                    value={recordUpdateType}
                    onChange={(e) => setRecordUpdateType(e.target.value)}
                  >
                    <option value="Status Update">Status Update</option>
                    <option value="Clinical Observation">Clinical Observation</option>
                    <option value="Doctor Communication">Doctor Communication</option>
                    <option value="Medication Observation">Medication Observation</option>
                    <option value="Post-Op Check">Post-Op Check</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                  Clinical Update Message *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Enter clinical status update..."
                  value={recordMessage}
                  onChange={(e) => setRecordMessage(e.target.value)}
                  className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingRecord}
                  onClick={() => setShowRecordModal(false)}
                  className="h-9 px-3.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingRecord || !recordMessage.trim()}
                  className="h-9 px-4 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  {isSavingRecord ? <Loader2 size={14} className="animate-spin" /> : <PlusCircle size={13} />}
                  <span>Save Update</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Patient Update Detail Modal */}
      {selectedUpdateDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedUpdateDetail(null)}
          />
          <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-cyan-100 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-800 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
                  <Activity size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white flex items-center gap-2">
                    Patient Record Update #{selectedUpdateDetail.update_id}
                    {loadingUpdateDetail && <Loader2 size={13} className="animate-spin text-cyan-600" />}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                    {patientMap.get(Number(selectedUpdateDetail.patient_id))?.name || activePatient?.name || `Patient #${selectedUpdateDetail.patient_id}`} (ID: #{selectedUpdateDetail.patient_id})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUpdateDetail(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-neutral-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-neutral-200/80 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Patient</span>
                  <span className="font-semibold text-neutral-900 dark:text-slate-100">
                    {patientMap.get(Number(selectedUpdateDetail.patient_id))?.name || activePatient?.name || `Patient #${selectedUpdateDetail.patient_id}`} (ID: #{selectedUpdateDetail.patient_id})
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Ward / Room</span>
                  <span className="font-semibold text-neutral-900 dark:text-slate-100">
                    {viewingPatientRoom || activePatient?.room || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Recorded By</span>
                  <span className="font-semibold text-neutral-900 dark:text-slate-100">
                    {selectedUpdateDetail.nurse_name || 'Staff Nurse'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Created At</span>
                  <span className="font-mono text-neutral-700 dark:text-slate-300">
                    {selectedUpdateDetail.created_at
                      ? new Date(selectedUpdateDetail.created_at).toLocaleString()
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                    Update Type
                  </span>
                  <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-neutral-100 dark:bg-slate-800 text-neutral-800 dark:text-slate-200 border border-neutral-200 dark:border-slate-700">
                    {selectedUpdateDetail.update_type || 'Status Update'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                    Severity
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase ${
                      selectedUpdateDetail.severity === 'CRITICAL'
                        ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800'
                        : selectedUpdateDetail.severity === 'WARNING'
                        ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800'
                        : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800'
                    }`}
                  >
                    {selectedUpdateDetail.severity || 'NORMAL'}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                  Clinical Update Message
                </span>
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {selectedUpdateDetail.message || '—'}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const target = selectedUpdateDetail;
                    setSelectedUpdateDetail(null);
                    void handleOpenEditPatientUpdate(target);
                  }}
                  className="h-8 px-3.5 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil size={12} />
                  <span>Edit</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedUpdateDetail(null)}
                  className="h-8 px-4 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Patient Record Update Modal */}
      {editingUpdate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => !isSavingUpdateEdit && setEditingUpdate(null)}
          />
          <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-cyan-100 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-800 flex items-center justify-center text-cyan-700 dark:text-cyan-300">
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white flex items-center gap-2">
                    Edit Patient Clinical Update #{editingUpdate.update_id}
                    {loadingEditUpdate && <Loader2 size={13} className="animate-spin text-cyan-600" />}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                    {patientMap.get(Number(editingUpdate.patient_id))?.name || activePatient?.name || `Patient #${editingUpdate.patient_id}`} (ID: #{editingUpdate.patient_id})
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingUpdateEdit}
                onClick={() => setEditingUpdate(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePatientUpdateEdit} className="p-4 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Severity *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                    value={editUpdateSeverity}
                    onChange={(e) => setEditUpdateSeverity(e.target.value as 'NORMAL' | 'WARNING' | 'CRITICAL')}
                  >
                    <option value="NORMAL">NORMAL (Routine)</option>
                    <option value="WARNING">WARNING (Elevated)</option>
                    <option value="CRITICAL">CRITICAL (Urgent)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Update Type *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                    value={editUpdateType}
                    onChange={(e) => setEditUpdateType(e.target.value)}
                  >
                    {![
                      'Status Update',
                      'Clinical Observation',
                      'Doctor Communication',
                      'Medication Observation',
                      'Post-Op Check',
                    ].includes(editUpdateType) && editUpdateType && (
                      <option value={editUpdateType}>{editUpdateType}</option>
                    )}
                    <option value="Status Update">Status Update</option>
                    <option value="Clinical Observation">Clinical Observation</option>
                    <option value="Doctor Communication">Doctor Communication</option>
                    <option value="Medication Observation">Medication Observation</option>
                    <option value="Post-Op Check">Post-Op Check</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                  Clinical Update Message *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Patient status update..."
                  value={editUpdateMessage}
                  onChange={(e) => setEditUpdateMessage(e.target.value)}
                  className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingUpdateEdit}
                  onClick={() => setEditingUpdate(null)}
                  className="h-9 px-3.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={loadingEditUpdate || isSavingUpdateEdit || !editUpdateMessage.trim()}
                  className="h-9 px-4 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  {isSavingUpdateEdit ? <Loader2 size={14} className="animate-spin" /> : <Pencil size={13} />}
                  <span>Save Changes</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Emergency Alert Modal */}
      {showCreateAlertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-neutral-900/65 dark:bg-black/80 backdrop-blur-xs transition-opacity"
            onClick={() => !isSendingAlert && setShowCreateAlertModal(false)}
          />
          <div className="relative w-full max-w-xl my-auto bg-white dark:bg-slate-900 border-2 border-rose-500/80 dark:border-rose-700 rounded-2xl shadow-2xl overflow-hidden z-10">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs shrink-0">
                  <ShieldAlert size={20} className="animate-pulse" />
                </div>
                <div>
                  <h4 className="font-bold text-sm sm:text-base text-rose-950 dark:text-rose-100 flex items-center gap-2">
                    Emergency Alert
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-200/80 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                      STAT Urgent
                    </span>
                  </h4>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300">
                    {activePatient?.name || `Patient #${selectedPatientId}`} (ID: #{selectedPatientId})
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSendingAlert}
                onClick={() => setShowCreateAlertModal(false)}
                className="p-1.5 rounded-lg text-rose-500 hover:text-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateEmergencyAlert} className="p-4 sm:p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                    Emergency Type *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-rose-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer font-medium"
                    value={createAlertType}
                    onChange={(e) => setCreateAlertType(e.target.value)}
                  >
                    {EMERGENCY_TYPES.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                    Appointment ID (Optional)
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-rose-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer font-medium"
                    value={createAlertApptId}
                    onChange={(e) => setCreateAlertApptId(e.target.value)}
                  >
                    <option value="">No Appointment Linked</option>
                    {patientAppointments.map((a, idx) => {
                      const optId = String(a?.id ?? '');
                      if (!optId) return null;
                      return (
                        <option key={`${optId}-${idx}`} value={optId}>
                          Appt #{optId}{a?.appointment_date ? ` (${a.appointment_date})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {createAlertType === 'Other' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                    Specify Emergency Type *
                  </label>
                  <Input
                    required
                    placeholder="Enter emergency type..."
                    value={createCustomAlertType}
                    onChange={(e) => setCreateCustomAlertType(e.target.value)}
                    className="text-xs h-9 bg-neutral-50 dark:bg-slate-800 border-rose-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                  Observations / Message
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter emergency observations..."
                  value={createAlertNotes}
                  onChange={(e) => setCreateAlertNotes(e.target.value)}
                  className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-rose-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSendingAlert}
                  onClick={() => setShowCreateAlertModal(false)}
                  className="h-9 px-3.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSendingAlert || (createAlertType === 'Other' && !createCustomAlertType.trim())}
                  className="h-9 px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  {isSendingAlert ? <Loader2 size={14} className="animate-spin" /> : <ShieldAlert size={13} />}
                  <span>Send Emergency Alert</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Emergency Alert Detail Modal */}
      {selectedAlertDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedAlertDetail(null)}
          />
          <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-rose-50/60 dark:bg-rose-950/30">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-2xs">
                  <ShieldAlert size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white flex items-center gap-2">
                    Emergency Alert #{selectedAlertDetail.id}
                    {loadingAlertDetail && <Loader2 size={13} className="animate-spin text-rose-600" />}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                    Emergency Alert Details
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAlertDetail(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-neutral-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-neutral-200/80 dark:border-slate-800">
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Alert ID</span>
                  <span className="font-mono font-bold text-sm text-rose-600 dark:text-rose-400">#{selectedAlertDetail.id}</span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Status</span>
                  <div className="mt-0.5">
                    {selectedAlertDetail.status === 'Acknowledged' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        <ShieldCheck size={11} />
                        Acknowledged
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        Pending
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Patient</span>
                  <span className="font-semibold text-neutral-900 dark:text-slate-100">
                    {resolveEmergencyPatientLabel(selectedAlertDetail)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Appt ID</span>
                  <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                    {selectedAlertDetail.appointment_id ? `Appt #${selectedAlertDetail.appointment_id}` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Doctor Name</span>
                  <span className="font-semibold text-neutral-900 dark:text-slate-100">
                    {resolveEmergencyDoctorLabel(selectedAlertDetail)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Nurse</span>
                  <span className="font-semibold text-neutral-900 dark:text-slate-100">
                    {resolveEmergencyNurseLabel(selectedAlertDetail)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                    Emergency Type
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800">
                    <ShieldAlert size={11} />
                    {selectedAlertDetail.emergency_type}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                    Created At
                  </span>
                  <span className="font-mono text-neutral-700 dark:text-slate-300">
                    {selectedAlertDetail.created_at ? new Date(selectedAlertDetail.created_at).toLocaleString() : '—'}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                  Alert Message
                </span>
                <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {selectedAlertDetail.message || '—'}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const target = selectedAlertDetail;
                    setSelectedAlertDetail(null);
                    void handleOpenEditEmergencyAlert(target);
                  }}
                  className="h-8 px-3.5 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil size={12} />
                  <span>Edit</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedAlertDetail(null)}
                  className="h-8 px-4 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Emergency Alert Modal */}
      {editingAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => !isSavingAlertEdit && setEditingAlert(null)}
          />
          <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10">
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-rose-50/60 dark:bg-rose-950/30">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-2xs">
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white flex items-center gap-2">
                    Edit Emergency Alert #{editingAlert.id}
                    {loadingEditAlert && <Loader2 size={13} className="animate-spin text-rose-600" />}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                    {resolveEmergencyPatientLabel(editingAlert)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingAlertEdit}
                onClick={() => setEditingAlert(null)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEmergencyAlertEdit} className="p-4 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Emergency Type *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer font-medium"
                    value={editAlertType}
                    onChange={(e) => setEditAlertType(e.target.value)}
                  >
                    {EMERGENCY_TYPES.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Appointment ID
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer font-medium"
                    value={editAlertApptId}
                    onChange={(e) => setEditAlertApptId(e.target.value)}
                  >
                    <option value="">No Appointment Linked</option>
                    {editAlertAppointments.map((a, idx) => {
                      const optId = String(a?.id ?? '');
                      if (!optId) return null;
                      return (
                        <option key={`${optId}-${idx}`} value={optId}>
                          Appt #{optId}{a?.appointment_date ? ` (${a.appointment_date})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {editAlertType === 'Other' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Specify Emergency Type *
                  </label>
                  <Input
                    required
                    value={editCustomAlertType}
                    onChange={(e) => setEditCustomAlertType(e.target.value)}
                    placeholder="Enter emergency type..."
                    className="text-xs h-9 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                  Emergency Alert Message *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Enter updated emergency alert details..."
                  value={editAlertMessage}
                  onChange={(e) => setEditAlertMessage(e.target.value)}
                  className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSavingAlertEdit}
                  onClick={() => setEditingAlert(null)}
                  className="h-9 px-3.5 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSavingAlertEdit || !editAlertMessage.trim() || (editAlertType === 'Other' && !editCustomAlertType.trim())}
                  className="h-9 px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  {isSavingAlertEdit ? <Loader2 size={14} className="animate-spin" /> : <Pencil size={13} />}
                  <span>Save Changes</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Emergency Alert Confirmation */}
      <ConfirmDeleteDialog
        open={deletingAlert !== null}
        title="Delete Emergency Alert"
        description="Are you sure you want to delete this emergency alert? This action cannot be undone."
        itemLabel={deletingAlert ? `Alert #${deletingAlert.id} (${deletingAlert.emergency_type})` : undefined}
        confirmLabel={isDeletingAlert ? 'Deleting...' : 'Delete'}
        cancelLabel="Cancel"
        onConfirm={() => void handleConfirmDeleteEmergencyAlert()}
        onCancel={() => !isDeletingAlert && setDeletingAlert(null)}
      />
    </ResponsiveLayout>
  );
}

export default DoctorNurseManagementPage;
