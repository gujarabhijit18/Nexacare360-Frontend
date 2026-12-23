import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  MessageSquare,
  Send,
  AlertTriangle,
  Loader2,
  User,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Search,
  RefreshCw,
  FileText,
  AlertCircle,
  Calendar,
  Clock,
  PlusCircle,
  Stethoscope,
  Zap,
  X,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { cn } from '@/lib/utils';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import {
  listNursePatientsApi,
  listNursePatientStatusesApi,
  listNursesApi,
  getNurseByIdApi,
  listStaffApi,
  listDoctorsApi,
  getDoctorByIdApi,
  listAppointmentsApi,
  getPatientAppointmentsApi,
  getAppointmentByIdApi,
  getPatientByIdApi,
  createPatientUpdateApi,
  listPatientUpdatesApi,
  getPatientUpdateByIdApi,
  updatePatientUpdateApi,
  createEmergencyAlertApi,
  listNurseEmergencyAlertsApi,
  getNurseEmergencyAlertByIdApi,
  updateNurseEmergencyAlertApi,
  deleteNurseEmergencyAlertApi,
  parseNurseId,
  clearApiCache,
  fetchAllPaginatedApi,
  resolveAuthenticatedNurseIdApi,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import { resolveValidEntityId } from '../services/nurseIdentityRules';
import {
  extractNurseNameFromAlertMessage,
  filterRecordsByAssignedPatients,
  formatCleanDoctorDisplayName,
  isPatientActiveForAlert,
  isPlaceholderPatientLabel,
  matchNurseNameFromListItem,
  resolveEmergencyAlertDoctorName,
  resolveEmergencyAlertPatientName,
  type AlertPatientLookupEntry,
} from '../services/emergencyAlertDisplayRules';

export const ABNORMAL_ACTIVITIES = [
  'Critical Vitals Spike',
  'SpO2 Desaturation (<88%)',
  'Acute Respiratory Distress',
  'Severe Chest Pain / Angina',
  'Altered Mental Status / Stupor',
  'Post-Op Hemorrhage / Bleeding',
  'Severe Anaphylaxis / Drug Reaction',
  'Cardiac Arrhythmia',
  'Code Blue / Cardiac Arrest',
  'Sudden Unresponsiveness / Fall',
  'Other',
];

interface PatientOption {
  id: string;
  dbId: number;
  name: string;
  room: string;
  doctor?: string;
  doctorId?: number;
  appointmentId?: string | number;
  appointmentNumber?: string;
  isActive?: boolean;
}

export interface PatientUpdate {
  update_id: number | string;
  id?: number | string;
  patient_id: number | string;
  nurse_name: string;
  nurse_id?: number | string;
  update_type: string;
  message: string;
  severity: 'NORMAL' | 'WARNING' | 'CRITICAL';
  created_at: string;
}

export interface EmergencyAlertRecord {
  id: number;
  patient_id: number;
  patient_name?: string | null;
  nurse_id: number;
  nurse_name?: string | null;
  appointment_id?: number | null;
  doctor_id?: number | null;
  emergency_type: string;
  message: string;
  status: 'Pending' | 'Acknowledged';
  acknowledged_at?: string | null;
  acknowledged_by?: number | null;
  doctor_name?: string | null;
  created_at: string;
}

/**
 * Normalizes raw patient update objects from backend API (GET /api/v1/nurse/patient-updates/{patient_id})
 * Schema: PatientUpdateResponse { update_id, patient_id, nurse_name, update_type, message, severity, created_at }
 */
const normalizePatientUpdate = (item: any, fallbackPatientId?: number): PatientUpdate => {
  const id = item?.update_id ?? item?.id ?? item?.patient_update_id ?? item?.updateId ?? 0;
  const patientId = item?.patient_id ?? item?.patientId ?? fallbackPatientId ?? 1;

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
  else severity = 'NORMAL';

  const createdAt =
    item?.created_at ||
    item?.createdAt ||
    item?.timestamp ||
    item?.date ||
    item?.recorded_at ||
    '';

  return {
    update_id: id,
    id: id,
    patient_id: patientId,
    nurse_name: nurseName,
    nurse_id: item?.nurse_id || item?.nurseId,
    update_type: updateType,
    message: message,
    severity: severity,
    created_at: createdAt,
  };
};

/**
 * Normalizes raw emergency alert objects from backend API (GET /api/v1/nurse/emergency-alerts)
 * Schema: EmergencyAlertResponse { id, patient_id, nurse_id, emergency_type, message, created_at }
 */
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
    acknowledged_by: item?.acknowledged_by != null ? Number(item.acknowledged_by) : null,
    doctor_name: item?.doctor_name || item?.doctorName || nestedDoctorName || null,
    created_at: String(item?.created_at || item?.createdAt || item?.timestamp || ''),
  };
};

const formatDoctorNameClean = formatCleanDoctorDisplayName;

const formatAppointmentTimeLabel = (rawTime: unknown): string => {
  const trimmed = String(rawTime ?? '').trim();
  if (!trimmed) return '';
  const ampmMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(trimmed);
  if (ampmMatch) {
    const hour = String(Number(ampmMatch[1])).padStart(2, '0');
    return `${hour}:${ampmMatch[2]} ${ampmMatch[3].toUpperCase()}`;
  }
  const match24 = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (match24) {
    let h = Number(match24[1]);
    if (h >= 0 && h <= 23) {
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${String(h).padStart(2, '0')}:${match24[2]} ${ampm}`;
    }
  }
  return trimmed;
};

const formatAppointmentDateTimeLabel = (appt: any): string => {
  const datePart = String(appt?.appointment_date || appt?.date || '').trim();
  const timePart = formatAppointmentTimeLabel(
    appt?.appointment_time ||
      appt?.time_slot ||
      appt?.start_time ||
      appt?.slot_time ||
      appt?.scheduled_time ||
      appt?.time
  );
  const combined = [datePart, timePart].filter(Boolean).join(' • ');
  return combined ? ` (${combined})` : '';
};

const renderStackedCreatedAt = (value?: string) => {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  const datePart = parsed.toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const timePart = parsed.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <div className="flex flex-col leading-tight">
      <span className="text-neutral-700 dark:text-slate-300 font-semibold">{datePart}</span>
      <span className="text-[10px] text-neutral-500 dark:text-slate-400 mt-0.5">{timePart}</span>
    </div>
  );
};

const getDoctorFromAppointment = (
  appt: any,
  docMap: Map<string, { id: number; name: string; specialty?: string }>
): string => {
  if (!appt || typeof appt !== 'object') return '';
  const direct = formatDoctorNameClean(appt.doctor_name || appt.doctorName);
  if (direct) return direct;

  if (appt.doctor && typeof appt.doctor === 'object') {
    const nested = formatDoctorNameClean(
      appt.doctor.full_name ||
        appt.doctor.name ||
        `${appt.doctor.first_name || ''} ${appt.doctor.last_name || ''}`.trim() ||
        appt.doctor.user?.full_name ||
        appt.doctor.user?.name
    );
    if (nested) return nested;
  }

  const idCandidates = [
    appt.doctor_id,
    appt.doctorId,
    appt.doctor?.id,
    appt.doctor?.doctor_id,
    appt.doctor?.user_id,
  ].filter(v => v !== undefined && v !== null && String(v).trim() !== '');

  for (const cand of idCandidates) {
    const matched = docMap.get(String(cand).trim());
    if (matched?.name) return matched.name;
  }

  return '';
};

interface LivePatientDetails {
  name?: string;
  room?: string;
  phone?: string;
  gender?: string;
  bloodGroup?: string;
}

const extractPatientDetailsFromApi = (res: any): LivePatientDetails | null => {
  const raw = res?.data && !Array.isArray(res.data) ? res.data : res;
  if (!raw || typeof raw !== 'object') return null;

  const fullName =
    `${raw.first_name || ''} ${raw.last_name || ''}`.trim() ||
    raw.name ||
    raw.full_name ||
    undefined;

  const bed = raw.bed_allocation;
  const bedRoom =
    bed && typeof bed === 'object'
      ? [bed.floor_name, bed.room_name, bed.bed_name || (bed.bed_number ? `Bed ${bed.bed_number}` : '')]
          .filter(Boolean)
          .join(' / ')
      : typeof bed === 'string'
      ? bed
      : '';
  const room = raw.room || raw.ward || bedRoom || undefined;

  return {
    name: fullName,
    room,
    phone: raw.phone || raw.mobile_number || raw.contact_number || undefined,
    gender: raw.gender || undefined,
    bloodGroup: raw.blood_group || raw.bloodGroup || undefined,
  };
};

const parsePatientNumericId = (idVal: string | number | undefined, fallbackDbId?: number): number => {
  if (typeof idVal === 'number' && Number.isFinite(idVal) && idVal > 0) return idVal;
  const parsed = parseInt(String(idVal || '').replace(/\D/g, ''), 10);
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return fallbackDbId && Number.isFinite(fallbackDbId) && fallbackDbId > 0 ? fallbackDbId : 0;
};

export function NurseCommunicationPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
  } = useApp();

  const { toast } = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const [resolvedNurseId, setResolvedNurseId] = useState<number | null>(null);
  const [nurseIdentityReady, setNurseIdentityReady] = useState(false);

  // Purge legacy localStorage override key once on mount
  useEffect(() => {
    try {
      localStorage.removeItem('nexacare_patient_update_edits_v1');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Resolve authoritative authenticated nurse ID before fetching
  useEffect(() => {
    let active = true;
    setNurseIdentityReady(false);
    resolveAuthenticatedNurseIdApi(currentUser, { forceRefresh: false })
      .then((id) => {
        if (!active) return;
        const explicitId =
          resolveValidEntityId(id) ??
          resolveValidEntityId(currentNurseId) ??
          resolveValidEntityId((currentUser as any)?.nurseId) ??
          resolveValidEntityId((currentUser as any)?.nurse_id);
        setResolvedNurseId(explicitId ?? (parseNurseId(currentUser?.dbId) || null));
        setNurseIdentityReady(true);
      })
      .catch(() => {
        if (!active) return;
        const fallback =
          resolveValidEntityId(currentNurseId) ??
          resolveValidEntityId((currentUser as any)?.nurseId) ??
          resolveValidEntityId((currentUser as any)?.nurse_id) ??
          resolveValidEntityId(currentUser?.dbId);
        setResolvedNurseId(fallback ?? null);
        setNurseIdentityReady(true);
      });
    return () => {
      active = false;
    };
  }, [currentUser, currentNurseId]);

  const nurseId = resolvedNurseId ?? 0;

  // Active Tab State: 'patient-updates' | 'emergency-alerts'
  const [activeTab, setActiveTab] = useState<'patient-updates' | 'emergency-alerts'>('patient-updates');

  // Separate patient selection state per tab
  const [updateTabPatientId, setUpdateTabPatientId] = useState<string>('');
  const [emergencyTabPatientId, setEmergencyTabPatientId] = useState<string>('');
  const [modalUpdatePatientId, setModalUpdatePatientId] = useState<string>('');

  const [patientUpdates, setPatientUpdates] = useState<PatientUpdate[]>([]);
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlertRecord[]>([]);
  const emergencyAlertsRef = useRef<EmergencyAlertRecord[]>(emergencyAlerts);
  emergencyAlertsRef.current = emergencyAlerts;

  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingUpdates, setLoadingUpdates] = useState(false);
  const [loadingEmergencyAlerts, setLoadingEmergencyAlerts] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const patientsSeqRef = useRef(0);
  const updatesSeqRef = useRef(0);
  const alertsSeqRef = useRef(0);
  const apptsSeqRef = useRef(0);
  const inspectAlertReqRef = useRef(0);
  const editAlertReqRef = useRef(0);
  const lastLoadedNurseIdRef = useRef<number | null>(null);

  // Filter & Search states for Patient Record Updates table
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'NORMAL' | 'WARNING' | 'CRITICAL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Patient Record Update View & Edit Modal states
  const [selectedUpdateDetail, setSelectedUpdateDetail] = useState<PatientUpdate | null>(null);
  const [loadingUpdateDetail, setLoadingUpdateDetail] = useState(false);
  const [viewingUpdatePatientDetails, setViewingUpdatePatientDetails] = useState<LivePatientDetails | null>(null);
  const [editingUpdate, setEditingUpdate] = useState<PatientUpdate | null>(null);
  const [loadingEditUpdate, setLoadingEditUpdate] = useState(false);
  const [editingUpdatePatientDetails, setEditingUpdatePatientDetails] = useState<LivePatientDetails | null>(null);
  const [editUpdateType, setEditUpdateType] = useState('Status Update');
  const [editUpdateSeverity, setEditUpdateSeverity] = useState<'NORMAL' | 'WARNING' | 'CRITICAL'>('NORMAL');
  const [editUpdateMessage, setEditUpdateMessage] = useState('');
  const [isSavingUpdateEdit, setIsSavingUpdateEdit] = useState(false);
  const editUpdateReqIdRef = useRef(0);
  const viewUpdateReqIdRef = useRef(0);

  // Filter & Search states for Emergency Alerts table
  const [alertSearchQuery, setAlertSearchQuery] = useState('');
  const [alertStatusFilter, setAlertStatusFilter] = useState<'ALL' | 'Pending' | 'Acknowledged'>('ALL');
  const [alertDateFilter, setAlertDateFilter] = useState<'' | 'today' | 'yesterday' | 'last_7_days' | 'custom'>('');
  const [alertStartDate, setAlertStartDate] = useState('');
  const [alertEndDate, setAlertEndDate] = useState('');
  const [selectedAlertDetail, setSelectedAlertDetail] = useState<EmergencyAlertRecord | null>(null);
  const [loadingAlertDetail, setLoadingAlertDetail] = useState(false);

  // Emergency Alert Modals states (Create, Edit, Delete)
  const [showEmergencyAlertModal, setShowEmergencyAlertModal] = useState(false);
  const [editingAlert, setEditingAlert] = useState<EmergencyAlertRecord | null>(null);
  const [loadingEditAlert, setLoadingEditAlert] = useState(false);
  const [editAlertType, setEditAlertType] = useState<string>(ABNORMAL_ACTIVITIES[0]);
  const [editCustomAlertType, setEditCustomAlertType] = useState<string>('');
  const [editAlertAppointmentId, setEditAlertAppointmentId] = useState<string>('');
  const [editAlertMessage, setEditAlertMessage] = useState<string>('');
  const [isSavingAlertEdit, setIsSavingAlertEdit] = useState(false);
  const [deletingAlert, setDeletingAlert] = useState<EmergencyAlertRecord | null>(null);
  const [isDeletingAlert, setIsDeletingAlert] = useState(false);

  // Form states: Clinical Updates
  const [updateText, setUpdateText] = useState('');
  const [updateType, setUpdateType] = useState('Status Update');
  const [severity, setSeverity] = useState<'NORMAL' | 'WARNING' | 'CRITICAL'>('NORMAL');
  const [isSendingUpdate, setIsSendingUpdate] = useState(false);
  const [showClinicalUpdateModal, setShowClinicalUpdateModal] = useState(false);

  useOverlayScrollLock(
    showClinicalUpdateModal ||
    showEmergencyAlertModal ||
    Boolean(selectedAlertDetail) ||
    Boolean(selectedUpdateDetail) ||
    Boolean(editingUpdate) ||
    Boolean(editingAlert) ||
    Boolean(deletingAlert)
  );

  // Form states: Emergency Alert to Attending Doctor
  const [abnormalActivity, setAbnormalActivity] = useState<string>('Critical Vitals Spike');
  const [customEmergencyType, setCustomEmergencyType] = useState<string>('');
  const [emergencyNotes, setEmergencyNotes] = useState<string>('');
  const [isSendingAlert, setIsSendingAlert] = useState(false);

  // Physician direct message form
  const [physicianMessage, setPhysicianMessage] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);

  // Safe response unwrapper
  const unwrapList = useCallback((res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.items)) return res.data.items;
    if (Array.isArray(res.data?.data)) return res.data.data;
    if (Array.isArray(res.data?.updates)) return res.data.updates;
    if (Array.isArray(res.data?.patient_updates)) return res.data.patient_updates;
    if (Array.isArray(res.data?.alerts)) return res.data.alerts;
    if (Array.isArray(res.data?.emergency_alerts)) return res.data.emergency_alerts;
    if (Array.isArray(res.items)) return res.items;
    if (Array.isArray(res.updates)) return res.updates;
    if (Array.isArray(res.patient_updates)) return res.patient_updates;
    if (Array.isArray(res.alerts)) return res.alerts;
    if (Array.isArray(res.emergency_alerts)) return res.emergency_alerts;
    if (Array.isArray(res.result)) return res.result;
    if (Array.isArray(res.results)) return res.results;
    return [];
  }, []);

  // Doctors lookup map
  const [doctorsMap, setDoctorsMap] = useState<Map<string, { id: number; name: string; specialty?: string }>>(new Map());
  const doctorsMapRef = useRef(doctorsMap);
  doctorsMapRef.current = doctorsMap;
  // Nurses lookup map (Nurse ID -> Name & code)
  const [nursesMap, setNursesMap] = useState<Map<number, { id: number; name: string; code?: string }>>(new Map());
  const fetchedNurseIdsRef = useRef<Set<number>>(new Set());
  const staffByUserIdRef = useRef<Map<number, string>>(new Map());
  const staffByCodeRef = useRef<Map<string, string>>(new Map());
  // Hydrated patients map for alerts whose patient ID is outside the initial patient page
  const [hydratedPatientsMap, setHydratedPatientsMap] = useState<Map<number, AlertPatientLookupEntry>>(new Map());
  const hydratedPatientsRef = useRef(hydratedPatientsMap);
  hydratedPatientsRef.current = hydratedPatientsMap;
  const fetchedPatientIdsRef = useRef<Set<number>>(new Set());
  const fetchedAlertPatientApptsRef = useRef<Set<number>>(new Set());
  // Appointments lookup caches from backend API
  const [allAppointmentsByPatient, setAllAppointmentsByPatient] = useState<Map<number, any[]>>(new Map());
  const allAppointmentsByPatientRef = useRef(allAppointmentsByPatient);
  allAppointmentsByPatientRef.current = allAppointmentsByPatient;
  const [appointmentsByIdMap, setAppointmentsByIdMap] = useState<Map<number, any>>(new Map());
  const appointmentsByIdRef = useRef(appointmentsByIdMap);
  appointmentsByIdRef.current = appointmentsByIdMap;
  const fetchedAppointmentIdsRef = useRef<Set<number>>(new Set());
  const fetchedDoctorIdsRef = useRef<Set<string>>(new Set());
  // Appointments for the selected patient
  const [patientAppointments, setPatientAppointments] = useState<any[]>([]);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>('');
  const [editAlertAppointments, setEditAlertAppointments] = useState<any[]>([]);

  // Fetch nurse profile details from GET /api/v1/nurses/{nurse_id} (NurseDetailResponse.full_name)
  const fetchNurseDetailsByIds = useCallback(async (ids: Array<number | string | null | undefined>) => {
    const missingIds = Array.from(
      new Set(
        ids
          .map(v => Number(v))
          .filter(n => Number.isFinite(n) && n > 0 && !fetchedNurseIdsRef.current.has(n))
      )
    );
    if (missingIds.length === 0) return;

    missingIds.forEach(id => fetchedNurseIdsRef.current.add(id));

    const results = await Promise.allSettled(missingIds.map(id => getNurseByIdApi(id)));
    const resolvedEntries: Array<{ requestedId: number; entry: { id: number; name: string; code?: string } }> = [];
    const currentUserUid = Number((currentUser as any)?.user_id ?? (currentUser as any)?.userId ?? currentUser?.dbId ?? currentUser?.id ?? 0);

    results.forEach((res, idx) => {
      const requestedId = missingIds[idx];
      if (res.status !== 'fulfilled' || !res.value) {
        fetchedNurseIdsRef.current.delete(requestedId);
        return;
      }
      const raw: any = (res.value as any)?.data?.data ?? (res.value as any)?.data ?? res.value;
      if (!raw || typeof raw !== 'object') return;
      let fullName = matchNurseNameFromListItem(raw, staffByUserIdRef.current, staffByCodeRef.current);
      if (!fullName && currentUserUid > 0 && Number(raw.user_id) === currentUserUid && currentUser?.name) {
        fullName = String(currentUser.name).trim();
      }
      const recId = Number(raw.id || requestedId);
      if (fullName && Number.isFinite(recId) && recId > 0) {
        resolvedEntries.push({
          requestedId,
          entry: {
            id: recId,
            name: fullName,
            code: raw.nurse_code ? String(raw.nurse_code) : undefined,
          },
        });
      }
    });

    if (resolvedEntries.length > 0) {
      setNursesMap(prev => {
        const next = new Map(prev);
        resolvedEntries.forEach(({ requestedId, entry }) => {
          next.set(entry.id, entry);
          if (requestedId > 0) next.set(requestedId, entry);
        });
        return next;
      });
    }
  }, [currentUser?.id, currentUser?.dbId, currentUser?.name]);

  const resolveNurseInfo = useCallback(
    (nId?: number | null, fallbackMessage?: string, explicitName?: string | null): { id: number; name: string } => {
      const cleanExplicit = String(explicitName || '').trim();
      const numericId = Number(nId) || Number(nurseId) || 0;
      if (cleanExplicit && !/^nurse\s*#?\d*$/i.test(cleanExplicit)) {
        return { id: numericId, name: cleanExplicit };
      }

      const mapped = numericId ? nursesMap.get(numericId) : undefined;
      if (mapped?.name) {
        return { id: numericId, name: mapped.name };
      }

      if (numericId > 0 && numericId === Number(nurseId) && currentUser?.name) {
        return { id: numericId, name: currentUser.name };
      }

      const fromMsg = extractNurseNameFromAlertMessage(fallbackMessage);
      if (fromMsg) {
        return { id: numericId, name: fromMsg };
      }

      return { id: numericId, name: '' };
    },
    [nursesMap, nurseId, currentUser?.name]
  );

  // Fast patient lookup map by ID (ref synced immediately for hydration callbacks)
  const [patients, setPatientsState] = useState<PatientOption[]>([]);
  const patientsRef = useRef<PatientOption[]>([]);
  const setPatients = useCallback((updater: PatientOption[] | ((prev: PatientOption[]) => PatientOption[])) => {
    setPatientsState(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      patientsRef.current = next;
      return next;
    });
  }, []);
  const patientMap = useMemo(() => {
    const map = new Map<number, PatientOption>();
    patients.forEach(p => map.set(p.dbId, p));
    return map;
  }, [patients]);
  const patientMapRef = useRef(patientMap);
  patientMapRef.current = patientMap;

  const assignedPatientIds = useMemo(
    () => new Set(patients.map(p => Number(p.dbId)).filter(id => Number.isFinite(id) && id > 0)),
    [patients]
  );

  const hydrateDoctorsByIds = useCallback(async (ids: Array<string | number | null | undefined>) => {
    const docIdsToFetch = Array.from(
      new Set(
        ids
          .map(v => (v !== undefined && v !== null ? String(v).trim() : ''))
          .filter(
            key =>
              key !== '' &&
              /^\d+$/.test(key) &&
              Number(key) > 0 &&
              !doctorsMapRef.current.has(key) &&
              !fetchedDoctorIdsRef.current.has(key)
          )
      )
    );
    if (docIdsToFetch.length === 0) return;

    docIdsToFetch.forEach(id => fetchedDoctorIdsRef.current.add(id));

    const docResults = await Promise.allSettled(docIdsToFetch.map(id => getDoctorByIdApi(id)));
    const resolvedDocs: Array<{ keys: string[]; entry: { id: number; name: string; specialty?: string } }> = [];

    docResults.forEach((res, idx) => {
      const requestedId = docIdsToFetch[idx];
      if (res.status !== 'fulfilled' || !res.value) {
        fetchedDoctorIdsRef.current.delete(requestedId);
        return;
      }
      const d: any = (res.value as any)?.data?.doctor ?? (res.value as any)?.data ?? res.value;
      if (!d || typeof d !== 'object') return;
      const name = formatDoctorNameClean(
        d.full_name || d.name || d.doctor_name || `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.user?.full_name
      );
      const numericId = Number(d.id ?? d.doctor_id ?? requestedId);
      if (name && Number.isFinite(numericId) && numericId > 0) {
        const keys = [requestedId, d.id, d.doctor_id, d.user_id]
          .filter(v => v !== undefined && v !== null && String(v).trim() !== '')
          .map(v => String(v).trim());
        resolvedDocs.push({
          keys: [...new Set(keys)],
          entry: {
            id: numericId,
            name,
            specialty: d.specialty || d.department_name || d.department,
          },
        });
      }
    });

    if (resolvedDocs.length > 0) {
      setDoctorsMap(prev => {
        const next = new Map(prev);
        resolvedDocs.forEach(item => item.keys.forEach(k => next.set(k, item.entry)));
        return next;
      });
    }
  }, []);

  const hydrateDoctorsForList = useCallback(
    async (appts: any[]) => {
      if (!Array.isArray(appts) || appts.length === 0) return;
      const docIds = appts
        .filter((a: any) => a && typeof a === 'object')
        .map((a: any) => a.doctor_id ?? a.doctorId ?? a.doctor?.id ?? a.doctor?.doctor_id);
      await hydrateDoctorsByIds(docIds);
    },
    [hydrateDoctorsByIds]
  );

  const fetchPatientDetailsByIds = useCallback(
    async (ids: Array<number | string | null | undefined>) => {
      const missingIds = Array.from(
        new Set(
          ids
            .map(v => Number(v))
            .filter(
              n =>
                Number.isFinite(n) &&
                n > 0 &&
                (!patientMapRef.current.has(n) ||
                  isPlaceholderPatientLabel(patientMapRef.current.get(n)?.name)) &&
                !hydratedPatientsRef.current.has(n) &&
                !fetchedPatientIdsRef.current.has(n)
            )
        )
      );
      if (missingIds.length === 0) return;

      missingIds.forEach(id => fetchedPatientIdsRef.current.add(id));

      const results = await Promise.allSettled(missingIds.map(id => getPatientByIdApi(id)));
      const resolvedEntries: Array<{ id: number; entry: AlertPatientLookupEntry }> = [];
      const docIdsToHydrate: number[] = [];

      results.forEach((res, idx) => {
        const requestedId = missingIds[idx];
        if (res.status !== 'fulfilled' || !res.value) {
          fetchedPatientIdsRef.current.delete(requestedId);
          return;
        }
        const raw: any =
          (res.value as any)?.data?.patient ??
          (res.value as any)?.data?.data ??
          ((res.value as any)?.data && !Array.isArray((res.value as any).data)
            ? (res.value as any).data
            : res.value);
        if (!raw || typeof raw !== 'object') return;

        const details = extractPatientDetailsFromApi({ data: raw });
        const recId = Number(raw.id ?? raw.patient_id ?? requestedId);
        const docIdNum = Number(
          raw.doctor_id ??
            raw.assigned_doctor_id ??
            raw.attending_doctor_id ??
            raw.primary_doctor_id ??
            raw.doctor?.id ??
            raw.bed_allocation?.doctor_id ??
            raw.current_admission?.doctor_id ??
            raw.latest_appointment?.doctor_id ??
            0
        );
        const rawDoc =
          formatDoctorNameClean(
            raw.doctor_name ||
              raw.attending_physician ||
              raw.attending_doctor_name ||
              raw.assigned_doctor_name ||
              raw.primary_doctor_name ||
              raw.bed_allocation?.doctor_name ||
              raw.current_admission?.doctor_name ||
              raw.latest_appointment?.doctor_name ||
              (typeof raw.doctor === 'string'
                ? raw.doctor
                : raw.doctor?.full_name || raw.doctor?.name) ||
              (typeof raw.attending_doctor === 'string'
                ? raw.attending_doctor
                : raw.attending_doctor?.full_name || raw.attending_doctor?.name) ||
              (typeof raw.assigned_doctor === 'string'
                ? raw.assigned_doctor
                : raw.assigned_doctor?.full_name || raw.assigned_doctor?.name)
          ) || undefined;
        if (Number.isFinite(docIdNum) && docIdNum > 0) {
          docIdsToHydrate.push(docIdNum);
        }

        const patName = details?.name && !isPlaceholderPatientLabel(details.name) ? details.name : undefined;
        if (Number.isFinite(recId) && recId > 0 && (patName || rawDoc || docIdNum > 0)) {
          resolvedEntries.push({
            id: requestedId,
            entry: {
              dbId: recId,
              name: patName,
              room: details?.room,
              doctor: rawDoc,
              doctorId: Number.isFinite(docIdNum) && docIdNum > 0 ? docIdNum : undefined,
            },
          });
        }
      });

      if (resolvedEntries.length > 0) {
        setHydratedPatientsMap(prev => {
          const next = new Map(prev);
          resolvedEntries.forEach(({ id, entry }) => {
            next.set(id, entry);
            if (entry.dbId && entry.dbId > 0) next.set(entry.dbId, entry);
          });
          return next;
        });
      }

      if (docIdsToHydrate.length > 0) {
        void hydrateDoctorsByIds(docIdsToHydrate);
      }
    },
    [hydrateDoctorsByIds]
  );

  // 1. Load live inpatients, doctors, nurses, and appointments from backend
  const loadPatientsData = useCallback(
    async (targetNurseId: number) => {
      const seq = ++patientsSeqRef.current;
      if (!targetNurseId || targetNurseId <= 0) {
        setLoadingPatients(false);
        return;
      }
      setLoadingPatients(true);
      try {
        const [nurseStatusRes, nursePatRes, docItems, apptsItems, nItems, sItems] = await Promise.allSettled([
          fetchAllPaginatedApi((p) => listNursePatientStatusesApi(targetNurseId, p)),
          fetchAllPaginatedApi((p) => listNursePatientsApi(targetNurseId, p)),
          fetchAllPaginatedApi((p) => listDoctorsApi(p)),
          fetchAllPaginatedApi((p) => listAppointmentsApi(p)),
          fetchAllPaginatedApi((p) => listNursesApi(p)),
          fetchAllPaginatedApi((p) => listStaffApi(p)),
        ]);

        if (seq !== patientsSeqRef.current) return;

        // Build doctors map indexed by id, doctor_id, and user_id
        const docMap = new Map<string, { id: number; name: string; specialty?: string }>();
        if (docItems.status === 'fulfilled') {
          docItems.value.forEach((d: any) => {
            const docId = d.id ?? d.doctor_id ?? d.user_id;
            const rawName =
              d.full_name ||
              d.name ||
              d.doctor_name ||
              `${d.first_name || ''} ${d.last_name || ''}`.trim() ||
              d.user?.full_name ||
              d.user?.name ||
              '';
            const formattedName = formatDoctorNameClean(rawName);
            if (docId != null && formattedName) {
              const entry = {
                id: Number(docId),
                name: formattedName,
                specialty: d.specialty || d.department_name || d.department,
              };
              [d.id, d.doctor_id, d.user_id].forEach((k: any) => {
                if (k !== undefined && k !== null && String(k).trim() !== '') {
                  docMap.set(String(k).trim(), entry);
                  fetchedDoctorIdsRef.current.add(String(k).trim());
                }
              });
            }
          });
          setDoctorsMap(docMap);
        }

        // Seed nurses map strictly (never collide staff.id with nurse.user_id)
        const seededNurses = new Map<number, { id: number; name: string; code?: string }>();
        const staffByUserId = new Map<number, string>();
        const staffByCode = new Map<string, string>();
        if (sItems.status === 'fulfilled' && Array.isArray(sItems.value)) {
          sItems.value.forEach((s: any) => {
            const sName = String(s.full_name || s.name || `${s.first_name || ''} ${s.last_name || ''}`.trim()).trim();
            if (!sName) return;
            if (s.user_id !== undefined && s.user_id !== null) {
              const uId = Number(s.user_id);
              if (Number.isFinite(uId) && uId > 0) {
                staffByUserId.set(uId, sName);
              }
            }
            const sCode = String(s.staff_code || s.nurse_code || '').trim().toUpperCase();
            if (sCode) {
              staffByCode.set(sCode, sName);
            }
          });
        }
        staffByUserIdRef.current = staffByUserId;
        staffByCodeRef.current = staffByCode;
        if (nItems.status === 'fulfilled' && Array.isArray(nItems.value)) {
          nItems.value.forEach((n: any) => {
            const nRecId = Number(n.id);
            const nName = matchNurseNameFromListItem(n, staffByUserId, staffByCode);
            if (Number.isFinite(nRecId) && nRecId > 0 && nName) {
              seededNurses.set(nRecId, {
                id: nRecId,
                name: nName,
                code: n.nurse_code ? String(n.nurse_code) : undefined,
              });
              fetchedNurseIdsRef.current.add(nRecId);
            }
          });
        }
        if (seededNurses.size > 0) {
          setNursesMap(prev => {
            const next = new Map(prev);
            seededNurses.forEach((v, k) => next.set(k, v));
            return next;
          });
        }

        // Build appointments maps by patient_id and by appointment id
        const apptsByPatient = new Map<number, any[]>();
        const apptsById = new Map<number, any>();
        let loadedApptItems: any[] = [];
        if (apptsItems.status === 'fulfilled' && Array.isArray(apptsItems.value)) {
          loadedApptItems = apptsItems.value;
          loadedApptItems.forEach((apt: any) => {
            const aId = Number(apt?.id);
            if (Number.isFinite(aId) && aId > 0) {
              apptsById.set(aId, apt);
            }
            const pId = Number(apt.patient_id ?? apt.patientId ?? apt.patient?.id);
            if (pId) {
              const list = apptsByPatient.get(pId) || [];
              list.push(apt);
              apptsByPatient.set(pId, list);
            }
          });
          apptsByPatient.forEach((arr, key) => {
            arr.sort((a: any, b: any) => {
              const dA = String(a?.appointment_date || a?.date || '');
              const dB = String(b?.appointment_date || b?.date || '');
              if (dA !== dB) return dB.localeCompare(dA);
              return (Number(b?.id) || 0) - (Number(a?.id) || 0);
            });
            apptsByPatient.set(key, arr);
          });
          setAllAppointmentsByPatient(apptsByPatient);
          setAppointmentsByIdMap(apptsById);
          if (loadedApptItems.length > 0) {
            void hydrateDoctorsForList(loadedApptItems);
          }
        }

        const resolveDoctorAndAppt = (pId: number, rawP: any) => {
          const pAppts = apptsByPatient.get(pId) || [];
          const firstAppt = pAppts[0];
          let docName = '';
          let apptId = '';
          let apptNumber = '';

          if (firstAppt) {
            apptId = firstAppt.id != null ? String(firstAppt.id) : '';
            apptNumber = firstAppt.appointment_number || (apptId ? `APT-${apptId}` : '');
            docName = getDoctorFromAppointment(firstAppt, docMap.size > 0 ? docMap : doctorsMapRef.current);
          }

          if (!docName) {
            docName = getDoctorFromAppointment(
              {
                doctor_id: rawP.doctor_id ?? rawP.doctorId ?? rawP.assigned_doctor_id,
                doctor_name: rawP.doctor_name || rawP.attending_physician || (typeof rawP.doctor === 'string' ? rawP.doctor : ''),
                doctor: typeof rawP.doctor === 'object' ? rawP.doctor : undefined,
              },
              docMap.size > 0 ? docMap : doctorsMapRef.current
            );
          }

          return { docName, apptId, apptNumber };
        };

        const anyPatientEndpointSucceeded =
          nurseStatusRes.status === 'fulfilled' ||
          nursePatRes.status === 'fulfilled';

        if (anyPatientEndpointSucceeded) {
          const map = new Map<number, PatientOption>();

          // 1. Process nurse assigned patient statuses
          if (nurseStatusRes.status === 'fulfilled' && Array.isArray(nurseStatusRes.value)) {
            nurseStatusRes.value.forEach((p: any) => {
              const numId = typeof p.patient_id === 'number' ? p.patient_id : (typeof p.id === 'number' ? p.id : parseInt(String(p.patient_id || p.id || '').replace(/\D/g, ''), 10));
              if (numId) {
                const { docName, apptId, apptNumber } = resolveDoctorAndAppt(numId, p);
                map.set(numId, {
                  id: String(numId),
                  dbId: numId,
                  name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${numId}`,
                  room: p.room || p.ward || (p.bed_allocation?.bed_number ? `Bed ${p.bed_allocation.bed_number}` : '—'),
                  doctor: docName,
                  appointmentId: apptId,
                  appointmentNumber: apptNumber,
                  isActive: isPatientActiveForAlert(p),
                });
              }
            });
          }

          // 2. Process nurse assigned patients endpoint (strictly assigned to this nurse)
          if (nursePatRes.status === 'fulfilled' && Array.isArray(nursePatRes.value)) {
            nursePatRes.value.forEach((p: any) => {
              const numId = typeof p.id === 'number' ? p.id : (typeof p.dbId === 'number' ? p.dbId : (typeof p.patient_id === 'number' ? p.patient_id : parseInt(String(p.id || p.dbId || p.patient_id || '').replace(/\D/g, ''), 10)));
              if (numId) {
                const prev = map.get(numId);
                const { docName, apptId, apptNumber } = resolveDoctorAndAppt(numId, p);
                map.set(numId, {
                  id: String(numId),
                  dbId: numId,
                  name: `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || prev?.name || `Patient #${numId}`,
                  room: p.room || p.ward || prev?.room || '—',
                  doctor: docName || prev?.doctor,
                  appointmentId: apptId || prev?.appointmentId,
                  appointmentNumber: apptNumber || prev?.appointmentNumber,
                  isActive: (prev ? prev.isActive !== false : true) && isPatientActiveForAlert(p),
                });
              }
            });
          }

          const list = Array.from(map.values());
          setPatients(list);
          const activeList = list.filter(p => p.isActive !== false);
          const activeIdSet = new Set(activeList.map(p => String(p.id)));
          const defaultActiveId = activeList[0] ? String(activeList[0].id) : '';
          setUpdateTabPatientId(prev => (prev && activeIdSet.has(String(prev)) ? prev : defaultActiveId));
          setEmergencyTabPatientId(prev => (prev && activeIdSet.has(String(prev)) ? prev : defaultActiveId));
          setModalUpdatePatientId(prev => (prev && activeIdSet.has(String(prev)) ? prev : defaultActiveId));
        }

        // Ensure loaded emergency alerts hydrate any missing/placeholder patients or nurses once initial lists settle
        if (emergencyAlertsRef.current.length > 0) {
          void fetchPatientDetailsByIds(emergencyAlertsRef.current.map(a => a.patient_id));
          void fetchNurseDetailsByIds(emergencyAlertsRef.current.map(a => a.nurse_id));
        }
      } catch (err) {
        console.warn('Failed to load patients for communication:', err);
      } finally {
        if (seq === patientsSeqRef.current) {
          setLoadingPatients(false);
        }
      }
    },
    [hydrateDoctorsForList, fetchPatientDetailsByIds, fetchNurseDetailsByIds, setPatients]
  );

  useEffect(() => {
    if (!nurseIdentityReady) return;
    if (!nurseId || nurseId <= 0) {
      setPatients([]);
      setPatientUpdates([]);
      setEmergencyAlerts([]);
      setLoadingPatients(false);
      setLoadingEmergencyAlerts(false);
      lastLoadedNurseIdRef.current = null;
      return;
    }

    if (lastLoadedNurseIdRef.current !== null && lastLoadedNurseIdRef.current !== nurseId) {
      setPatients([]);
      setUpdateTabPatientId('');
      setEmergencyTabPatientId('');
      setModalUpdatePatientId('');
      setPatientUpdates([]);
      setEmergencyAlerts([]);
      setHydratedPatientsMap(new Map());
      setAllAppointmentsByPatient(new Map());
      setAppointmentsByIdMap(new Map());
      setPatientAppointments([]);
      fetchedNurseIdsRef.current.clear();
      fetchedPatientIdsRef.current.clear();
      fetchedAlertPatientApptsRef.current.clear();
      fetchedAppointmentIdsRef.current.clear();
      fetchedDoctorIdsRef.current.clear();
    }
    lastLoadedNurseIdRef.current = nurseId;
    void loadPatientsData(nurseId);
  }, [nurseIdentityReady, nurseId, loadPatientsData, setPatients]);

  const activePatients = useMemo(
    () => patients.filter(p => p.isActive !== false),
    [patients]
  );

  // Active patient per tab (Patient Record Updates vs Emergency Alerts)
  const updateTabPatient = useMemo(() => {
    return activePatients.find(p => String(p.id) === String(updateTabPatientId)) || activePatients[0];
  }, [activePatients, updateTabPatientId]);

  const emergencyTabPatient = useMemo(() => {
    return activePatients.find(p => String(p.id) === String(emergencyTabPatientId)) || activePatients[0];
  }, [activePatients, emergencyTabPatientId]);

  const modalUpdatePatient = useMemo(() => {
    return activePatients.find(p => String(p.id) === String(modalUpdatePatientId)) || updateTabPatient;
  }, [activePatients, modalUpdatePatientId, updateTabPatient]);

  // 2. Fetch Patient Updates via Swagger List Patient Updates API (GET /api/v1/nurse/patient-updates)
  const fetchPatientUpdates = useCallback(async (showToastFeedback = false) => {
    const seq = ++updatesSeqRef.current;
    setLoadingUpdates(true);
    try {
      const res = await listPatientUpdatesApi();
      if (seq !== updatesSeqRef.current) return;
      const rawItems = unwrapList(res);
      const normalizedItems = rawItems
        .map((it: any) => normalizePatientUpdate(it))
        .sort((a: PatientUpdate, b: PatientUpdate) => {
          const tA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const tB = b.created_at ? new Date(b.created_at).getTime() : 0;
          if (Number.isFinite(tA) && Number.isFinite(tB) && tA !== tB) return tB - tA;
          return (Number(b.update_id ?? b.id) || 0) - (Number(a.update_id ?? a.id) || 0);
        });
      setPatientUpdates(normalizedItems);

      if (showToastFeedback) {
        toastRef.current.success(`Loaded ${normalizedItems.length} patient record update(s)`);
      }
    } catch (err: any) {
      if (seq !== updatesSeqRef.current) return;
      console.warn('Error fetching patient updates:', err);
      if (showToastFeedback) {
        toastRef.current.error('Could not refresh patient updates from the server.');
      }
    } finally {
      if (seq === updatesSeqRef.current) {
        setLoadingUpdates(false);
      }
    }
  }, [unwrapList]);
  const hydrateAppointmentsAndDoctors = useCallback(
    async (apptIds: Array<number | null | undefined>) => {
      const uniqueIds = Array.from(
        new Set(
          apptIds
            .map(id => Number(id))
            .filter(id => Number.isFinite(id) && id > 0)
        )
      );
      if (uniqueIds.length === 0) return;

      const missingApptIds = uniqueIds.filter(
        id => !appointmentsByIdRef.current.has(id) && !fetchedAppointmentIdsRef.current.has(id)
      );

      const hydratedAppts: any[] = [];
      uniqueIds.forEach(id => {
        const existing = appointmentsByIdRef.current.get(id);
        if (existing) hydratedAppts.push(existing);
      });

      if (missingApptIds.length > 0) {
        missingApptIds.forEach(id => fetchedAppointmentIdsRef.current.add(id));
        const apptResults = await Promise.allSettled(
          missingApptIds.map(id => getAppointmentByIdApi(id))
        );
        const newAppts: any[] = [];
        apptResults.forEach((res, idx) => {
          const reqApptId = missingApptIds[idx];
          if (res.status !== 'fulfilled' || !res.value) {
            if (reqApptId !== undefined) fetchedAppointmentIdsRef.current.delete(reqApptId);
            return;
          }
          const appt = (res.value as any)?.data ?? (res.value as any)?.appointment ?? res.value;
          const aId = Number(appt?.id);
          if (appt && Number.isFinite(aId) && aId > 0) {
            newAppts.push(appt);
            hydratedAppts.push(appt);
          }
        });
        if (newAppts.length > 0) {
          setAppointmentsByIdMap(prev => {
            const next = new Map(prev);
            newAppts.forEach(a => next.set(Number(a.id), a));
            return next;
          });
        }
      }

      await hydrateDoctorsForList(hydratedAppts);
    },
    [hydrateDoctorsForList]
  );

  // Build Swagger query params for GET /api/v1/nurse/emergency-alerts (date_filter, start_date, end_date)
  const alertDateQueryParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (alertDateFilter === 'today' || alertDateFilter === 'yesterday' || alertDateFilter === 'last_7_days') {
      params.date_filter = alertDateFilter;
    } else if (alertDateFilter === 'custom' && (alertStartDate || alertEndDate)) {
      params.date_filter = 'custom';
      if (alertStartDate) params.start_date = alertStartDate;
      if (alertEndDate) params.end_date = alertEndDate;
    }
    return params;
  }, [alertDateFilter, alertStartDate, alertEndDate]);

  // 3. Fetch Emergency Alerts via GET /api/v1/nurse/emergency-alerts
  const fetchEmergencyAlerts = useCallback(async (showToastFeedback = false) => {
    const seq = ++alertsSeqRef.current;
    setLoadingEmergencyAlerts(true);
    try {
      const res = await listNurseEmergencyAlertsApi(alertDateQueryParams);
      if (seq !== alertsSeqRef.current) return;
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
        toastRef.current.success(`Loaded ${normalizedAlerts.length} emergency alert(s)`);
      }
    } catch (err: any) {
      if (seq !== alertsSeqRef.current) return;
      console.warn('Error fetching emergency alerts:', err);
      if (showToastFeedback) {
        toastRef.current.error('Failed to refresh emergency alerts from server.');
      }
    } finally {
      if (seq === alertsSeqRef.current) {
        setLoadingEmergencyAlerts(false);
      }
    }
  }, [unwrapList, alertDateQueryParams]);

  // Hydrate missing nurse, patient, doctor, and appointment records for emergency alerts
  useEffect(() => {
    if (emergencyAlerts.length === 0) return;
    fetchNurseDetailsByIds(emergencyAlerts.map(a => a.nurse_id));
    fetchPatientDetailsByIds(emergencyAlerts.map(a => a.patient_id));
    hydrateDoctorsByIds(emergencyAlerts.map(a => a.doctor_id));
    hydrateAppointmentsAndDoctors(emergencyAlerts.map(a => a.appointment_id));
  }, [emergencyAlerts, fetchNurseDetailsByIds, fetchPatientDetailsByIds, hydrateDoctorsByIds, hydrateAppointmentsAndDoctors]);

  // Helper to fetch & merge appointments strictly belonging to the target patient ID
  const fetchAppointmentsForPatient = useCallback(
    async (patientNumericId: number, forceRefresh = false): Promise<any[]> => {
      if (!patientNumericId || patientNumericId <= 0) return [];
      const cachedList = forceRefresh
        ? []
        : (allAppointmentsByPatientRef.current.get(patientNumericId) || []).filter((a: any) => {
            const pId = Number(a?.patient_id ?? a?.patientId ?? a?.patient?.id);
            return !pId || pId === Number(patientNumericId);
          });

      if (forceRefresh) {
        clearApiCache('/appointments');
      }

      let foundAppts: any[] = [];
      try {
        const res = await getPatientAppointmentsApi(patientNumericId);
        const raw = (res as any)?.data ?? res;
        const rawList = Array.isArray(raw?.items)
          ? raw.items
          : Array.isArray(raw?.data?.items)
          ? raw.data.items
          : Array.isArray(raw)
          ? raw
          : [];
        foundAppts = rawList.filter((a: any) => {
          const pId = Number(a?.patient_id ?? a?.patientId ?? a?.patient?.id);
          return !pId || pId === Number(patientNumericId);
        });
      } catch {
        foundAppts = [];
      }

      if (foundAppts.length === 0) {
        try {
          const items = await fetchAllPaginatedApi((p) => listAppointmentsApi({ ...p, patient_id: patientNumericId }));
          foundAppts = items.filter((a: any) => {
            const pId = Number(a?.patient_id ?? a?.patientId ?? a?.patient?.id);
            return pId === Number(patientNumericId);
          });
        } catch {
          foundAppts = [];
        }
      }

      const dedup = new Map<string, any>();
      [...cachedList, ...foundAppts].forEach((a: any, idx: number) => {
        if (!a) return;
        const key = String(a.id ?? a.appointment_number ?? `idx-${idx}`);
        dedup.set(key, a);
      });

      const merged = Array.from(dedup.values())
        .filter((a: any) => (Number(a?.id) > 0) || Boolean(a?.appointment_number))
        .sort((a: any, b: any) => {
          const dA = String(a?.appointment_date || a?.date || '');
          const dB = String(b?.appointment_date || b?.date || '');
          if (dA !== dB) return dB.localeCompare(dA);
          return (Number(b?.id) || 0) - (Number(a?.id) || 0);
        });

      setAllAppointmentsByPatient(prev => {
        const next = new Map(prev);
        next.set(Number(patientNumericId), merged);
        return next;
      });

      if (merged.length > 0) {
        setAppointmentsByIdMap(prev => {
          const next = new Map(prev);
          merged.forEach((a: any) => {
            const aId = Number(a?.id);
            if (Number.isFinite(aId) && aId > 0) next.set(aId, a);
          });
          return next;
        });
        void hydrateDoctorsForList(merged);
      }

      return merged;
    },
    [hydrateDoctorsForList]
  );

  // Hydrate patient appointments for any emergency alert missing doctor_name / doctor_id / appointment_id
  useEffect(() => {
    if (emergencyAlerts.length === 0) return;
    const patIdsNeedingAppts = Array.from(
      new Set(
        emergencyAlerts
          .filter(
            a =>
              (!formatDoctorNameClean(a.doctor_name) && !a.doctor_id) &&
              Number(a.patient_id) > 0
          )
          .map(a => Number(a.patient_id))
          .filter(
            pid =>
              !allAppointmentsByPatientRef.current.has(pid) &&
              !fetchedAlertPatientApptsRef.current.has(pid)
          )
      )
    );
    if (patIdsNeedingAppts.length === 0) return;

    patIdsNeedingAppts.forEach(pid => fetchedAlertPatientApptsRef.current.add(pid));
    void Promise.allSettled(patIdsNeedingAppts.map(pid => fetchAppointmentsForPatient(pid, false))).then((results) => {
      results.forEach((res, idx) => {
        if (res.status === 'rejected') {
          fetchedAlertPatientApptsRef.current.delete(patIdsNeedingAppts[idx]);
        }
      });
    });
  }, [emergencyAlerts, fetchAppointmentsForPatient]);

  // Sync Emergency Tab selected patient live appointments
  useEffect(() => {
    let isCancelled = false;
    async function loadSelectedPatientAppointments() {
      if (activeTab !== 'emergency-alerts' || !emergencyTabPatientId) return;
      const cleanId = parsePatientNumericId(emergencyTabPatientId, emergencyTabPatient?.dbId);
      if (!cleanId || cleanId <= 0) return;
      const seq = ++apptsSeqRef.current;

      try {
        const mergedAppts = await fetchAppointmentsForPatient(cleanId, false);

        if (isCancelled || seq !== apptsSeqRef.current) return;

        if (mergedAppts.length > 0) {
          setPatientAppointments(mergedAppts);
          setSelectedAppointmentId('');
        } else {
          setPatientAppointments([]);
          setSelectedAppointmentId('');
        }
      } catch (err) {
        console.warn('Could not load appointments for selected patient:', err);
      }
    }
    loadSelectedPatientAppointments();
    return () => {
      isCancelled = true;
    };
  }, [activeTab, emergencyTabPatientId, emergencyTabPatient?.dbId, fetchAppointmentsForPatient]);

  const selectedEmergencyAppointment = useMemo(() => {
    if (!selectedAppointmentId || patientAppointments.length === 0) return null;
    return (
      patientAppointments.find(
        a =>
          String(a.id) === String(selectedAppointmentId) ||
          String(a.appointment_number) === String(selectedAppointmentId)
      ) || null
    );
  }, [selectedAppointmentId, patientAppointments]);

  const resolvedSelectedAppointmentNumericId = useMemo((): number | null => {
    const fromSelected = Number(selectedEmergencyAppointment?.id);
    if (Number.isFinite(fromSelected) && fromSelected > 0) return fromSelected;

    if (selectedAppointmentId && /^\d+$/.test(String(selectedAppointmentId).trim())) {
      const n = Number(selectedAppointmentId.trim());
      if (n > 0) return n;
    }

    return null;
  }, [selectedEmergencyAppointment, selectedAppointmentId]);

  // Hydrate missing doctor details whenever an appointment is selected
  useEffect(() => {
    if (selectedEmergencyAppointment) {
      void hydrateDoctorsForList([selectedEmergencyAppointment]);
    } else if (resolvedSelectedAppointmentNumericId) {
      void hydrateAppointmentsAndDoctors([resolvedSelectedAppointmentNumericId]);
    }
  }, [selectedEmergencyAppointment, resolvedSelectedAppointmentNumericId, hydrateDoctorsForList, hydrateAppointmentsAndDoctors]);

  const targetDoctorName = useMemo(() => {
    if (selectedEmergencyAppointment) {
      return getDoctorFromAppointment(selectedEmergencyAppointment, doctorsMap);
    }
    if (resolvedSelectedAppointmentNumericId && appointmentsByIdMap.has(resolvedSelectedAppointmentNumericId)) {
      return getDoctorFromAppointment(appointmentsByIdMap.get(resolvedSelectedAppointmentNumericId), doctorsMap);
    }
    return '';
  }, [selectedEmergencyAppointment, resolvedSelectedAppointmentNumericId, appointmentsByIdMap, doctorsMap]);

  // 4a. View single Patient Record Update via List Patient Updates API
  const handleViewPatientUpdate = async (updateItem: PatientUpdate) => {
    const reqId = ++viewUpdateReqIdRef.current;
    setSelectedUpdateDetail(updateItem);

    const existingPat = patientMapRef.current.get(Number(updateItem.patient_id));
    const hasValidExistingPat = Boolean(
      existingPat?.name && !isPlaceholderPatientLabel(existingPat.name)
    );
    setViewingUpdatePatientDetails(
      hasValidExistingPat ? { name: existingPat?.name, room: existingPat?.room } : null
    );
    if (!updateItem?.update_id && !updateItem?.patient_id) return;

    setLoadingUpdateDetail(true);
    try {
      const [updateRes, patientRes] = await Promise.allSettled([
        updateItem?.update_id
          ? getPatientUpdateByIdApi(updateItem.update_id, updateItem.patient_id)
          : Promise.resolve(null),
        !hasValidExistingPat && updateItem?.patient_id
          ? getPatientByIdApi(updateItem.patient_id)
          : Promise.resolve(null),
      ]);

      if (viewUpdateReqIdRef.current !== reqId) return;

      if (updateRes.status === 'fulfilled' && updateRes.value) {
        const res = updateRes.value;
        const raw = res?.data && !Array.isArray(res.data) ? res.data : null;
        if (raw && (raw.update_id || raw.id || raw.message !== undefined)) {
          const refreshed = normalizePatientUpdate(raw, Number(updateItem.patient_id));
          setSelectedUpdateDetail(refreshed);
          setPatientUpdates(prev =>
            prev.map(it =>
              String(it.update_id ?? it.id) === String(refreshed.update_id ?? refreshed.id)
                ? refreshed
                : it
            )
          );
        }
      }

      if (patientRes.status === 'fulfilled' && patientRes.value) {
        const details = extractPatientDetailsFromApi(patientRes.value);
        if (details) {
          setViewingUpdatePatientDetails(details);
        }
      }
    } catch (err) {
      console.warn('Error fetching patient update detail via API:', err);
    } finally {
      if (viewUpdateReqIdRef.current === reqId) {
        setLoadingUpdateDetail(false);
      }
    }
  };

  // 4b. Open Edit Patient Record Update modal & fetch latest update via List Patient Updates API
  const handleOpenEditPatientUpdate = async (updateItem: PatientUpdate) => {
    const reqId = ++editUpdateReqIdRef.current;
    setEditingUpdate(updateItem);
    const existingPat = patientMapRef.current.get(Number(updateItem.patient_id));
    const hasValidExistingPat = Boolean(
      existingPat?.name && !isPlaceholderPatientLabel(existingPat.name)
    );
    setEditingUpdatePatientDetails(
      hasValidExistingPat ? { name: existingPat?.name, room: existingPat?.room } : null
    );
    setEditUpdateType(updateItem.update_type || 'Status Update');
    setEditUpdateSeverity(updateItem.severity || 'NORMAL');
    setEditUpdateMessage(updateItem.message || '');

    if (!updateItem?.update_id && !updateItem?.patient_id) return;

    setLoadingEditUpdate(true);
    try {
      const [updateRes, patientRes] = await Promise.allSettled([
        updateItem?.update_id
          ? getPatientUpdateByIdApi(updateItem.update_id, updateItem.patient_id)
          : Promise.resolve(null),
        !hasValidExistingPat && updateItem?.patient_id
          ? getPatientByIdApi(updateItem.patient_id)
          : Promise.resolve(null),
      ]);

      if (editUpdateReqIdRef.current !== reqId) return;

      if (updateRes.status === 'fulfilled' && updateRes.value) {
        const res = updateRes.value;
        const raw = res?.data && !Array.isArray(res.data) ? res.data : null;
        if (raw && (raw.update_id || raw.id || raw.message !== undefined)) {
          const refreshed = normalizePatientUpdate(raw, Number(updateItem.patient_id));
          setEditingUpdate(refreshed);
          setEditUpdateType(refreshed.update_type || 'Status Update');
          setEditUpdateSeverity(refreshed.severity || 'NORMAL');
          setEditUpdateMessage(refreshed.message || '');
          setPatientUpdates(prev =>
            prev.map(it =>
              String(it.update_id ?? it.id) === String(refreshed.update_id ?? refreshed.id)
                ? refreshed
                : it
            )
          );
        }
      }

      if (patientRes.status === 'fulfilled' && patientRes.value) {
        const details = extractPatientDetailsFromApi(patientRes.value);
        if (details) {
          setEditingUpdatePatientDetails(details);
        }
      }
    } catch (err) {
      console.warn('Error loading patient update & patient details for edit:', err);
    } finally {
      if (editUpdateReqIdRef.current === reqId) {
        setLoadingEditUpdate(false);
      }
    }
  };

  // 4c. Save Edited Patient Record Update
  const handleSavePatientUpdateEdit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editingUpdate) return;
    if (!editUpdateMessage.trim()) {
      toast.error('Clinical update message cannot be empty.');
      return;
    }

    setIsSavingUpdateEdit(true);
    const updateId = editingUpdate.update_id ?? editingUpdate.id ?? 0;
    if (!updateId) {
      toastRef.current.error('Cannot update patient note: missing update ID.');
      setIsSavingUpdateEdit(false);
      return;
    }
    const pId = Number(editingUpdate.patient_id) || parsePatientNumericId(updateTabPatientId, updateTabPatient?.dbId);
    const trimmedMessage = editUpdateMessage.trim();

    try {
      const res: any = await updatePatientUpdateApi(updateId, {
        patient_id: pId,
        update_type: editUpdateType,
        severity: editUpdateSeverity,
        message: trimmedMessage,
      });

      if (res?.localFallback) {
        throw new Error('Backend did not persist patient update changes.');
      }

      const updatedRecord: PatientUpdate = {
        ...editingUpdate,
        update_type: editUpdateType,
        severity: editUpdateSeverity,
        message: trimmedMessage,
      };

      clearApiCache('/nurse/patient-updates');
      clearApiCache('/nurses/patient-updates');
      await fetchPatientUpdates(false);
      if (selectedUpdateDetail && String(selectedUpdateDetail.update_id ?? selectedUpdateDetail.id) === String(updateId)) {
        setSelectedUpdateDetail(updatedRecord);
      }
      toastRef.current.success('Patient update updated successfully!');

      setEditingUpdate(null);
    } catch (err: any) {
      console.error('Failed to update patient clinical update:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to update patient record update.');
    } finally {
      setIsSavingUpdateEdit(false);
    }
  };

  const resolveEmergencyPatientLabel = useCallback(
    (alertItem: EmergencyAlertRecord): string =>
      resolveEmergencyAlertPatientName({
        alert: alertItem,
        patientMap,
        hydratedPatientsMap,
        appointmentsByIdMap,
        appointmentsByPatientMap: allAppointmentsByPatient,
      }),
    [patientMap, hydratedPatientsMap, appointmentsByIdMap, allAppointmentsByPatient]
  );

  const resolveEmergencyDoctorLabel = useCallback(
    (alertItem: EmergencyAlertRecord): string =>
      resolveEmergencyAlertDoctorName({
        alert: alertItem,
        patientMap,
        hydratedPatientsMap,
        appointmentsByIdMap,
        appointmentsByPatientMap: allAppointmentsByPatient,
        doctorsMap,
      }),
    [patientMap, hydratedPatientsMap, appointmentsByIdMap, allAppointmentsByPatient, doctorsMap]
  );

  // 4d. View single Emergency Alert via GET /api/v1/nurse/emergency-alerts/{alert_id}
  const handleInspectEmergencyAlert = async (alertItem: EmergencyAlertRecord) => {
    const reqId = ++inspectAlertReqRef.current;
    setSelectedAlertDetail(alertItem);
    if (alertItem?.nurse_id) {
      fetchNurseDetailsByIds([alertItem.nurse_id]);
    }
    if (alertItem?.patient_id) {
      fetchPatientDetailsByIds([alertItem.patient_id]);
    }
    if (alertItem?.doctor_id) {
      hydrateDoctorsByIds([alertItem.doctor_id]);
    }
    if (!alertItem?.id) return;
    setLoadingAlertDetail(true);
    try {
      const res = await getNurseEmergencyAlertByIdApi(alertItem.id);
      if (inspectAlertReqRef.current !== reqId) return;
      const raw = res?.data && !Array.isArray(res.data) ? res.data : res;
      let resolvedAlert = alertItem;
      if (raw && (raw.id || raw.emergency_type || raw.message)) {
        const normalized = normalizeEmergencyAlert(raw);
        resolvedAlert = {
          ...normalized,
          message: normalized.message || alertItem.message || '',
        };
        setSelectedAlertDetail(resolvedAlert);
        if (resolvedAlert.nurse_id) {
          fetchNurseDetailsByIds([resolvedAlert.nurse_id]);
        }
        if (resolvedAlert.patient_id) {
          fetchPatientDetailsByIds([resolvedAlert.patient_id]);
        }
        if (resolvedAlert.doctor_id) {
          hydrateDoctorsByIds([resolvedAlert.doctor_id]);
        }
      }

      if (resolvedAlert.appointment_id && !appointmentsByIdMap.has(Number(resolvedAlert.appointment_id))) {
        try {
          const apptRes = await getAppointmentByIdApi(resolvedAlert.appointment_id);
          if (inspectAlertReqRef.current !== reqId) return;
          const rawAppt = (apptRes as any)?.data ?? apptRes;
          if (rawAppt && Number(rawAppt.id) > 0) {
            setAppointmentsByIdMap(prev => {
              const next = new Map(prev);
              next.set(Number(rawAppt.id), rawAppt);
              return next;
            });
          }
        } catch {
          // Ignore appointment lookup error
        }
      }
    } catch (err) {
      console.warn('Error fetching emergency alert detail by ID:', err);
    } finally {
      if (inspectAlertReqRef.current === reqId) {
        setLoadingAlertDetail(false);
      }
    }
  };

  const syncEditAlertTypeFields = (rawType?: string) => {
    const trimmed = String(rawType || '').trim();
    if (!trimmed) {
      setEditAlertType(ABNORMAL_ACTIVITIES[0]);
      setEditCustomAlertType('');
      return;
    }
    if (trimmed === 'Other') {
      setEditAlertType('Other');
      setEditCustomAlertType('');
      return;
    }
    if (ABNORMAL_ACTIVITIES.includes(trimmed)) {
      setEditAlertType(trimmed);
      setEditCustomAlertType('');
      return;
    }
    setEditAlertType('Other');
    setEditCustomAlertType(trimmed);
  };

  // 4e. Open Edit Emergency Alert modal & sync latest server record via GET /api/v1/nurse/emergency-alerts/{alert_id}
  const handleOpenEditEmergencyAlert = async (alertItem: EmergencyAlertRecord) => {
    const reqId = ++editAlertReqRef.current;
    setEditingAlert(alertItem);
    syncEditAlertTypeFields(alertItem.emergency_type);
    setEditAlertAppointmentId(alertItem.appointment_id ? String(alertItem.appointment_id) : '');
    setEditAlertMessage(alertItem.message || '');
    setEditAlertAppointments(allAppointmentsByPatient.get(Number(alertItem.patient_id)) || []);
    if (alertItem?.nurse_id) {
      fetchNurseDetailsByIds([alertItem.nurse_id]);
    }

    if (!alertItem?.id && !alertItem?.patient_id) return;
    setLoadingEditAlert(true);
    try {
      const [alertRes, apptsList] = await Promise.all([
        alertItem?.id ? getNurseEmergencyAlertByIdApi(alertItem.id).catch(() => null) : Promise.resolve(null),
        alertItem?.patient_id ? fetchAppointmentsForPatient(Number(alertItem.patient_id)).catch(() => []) : Promise.resolve([]),
      ]);

      if (editAlertReqRef.current !== reqId) return;

      if (Array.isArray(apptsList) && apptsList.length > 0) {
        setEditAlertAppointments(apptsList);
      }

      if (alertRes) {
        const raw = (alertRes as any)?.data && !Array.isArray((alertRes as any).data) ? (alertRes as any).data : alertRes;
        if (raw && (raw.id || raw.emergency_type || raw.message)) {
          const fresh = normalizeEmergencyAlert(raw);
          setEditingAlert(fresh);
          syncEditAlertTypeFields(fresh.emergency_type);
          setEditAlertAppointmentId(fresh.appointment_id ? String(fresh.appointment_id) : '');
          setEditAlertMessage(fresh.message || '');
          if (fresh.nurse_id) {
            fetchNurseDetailsByIds([fresh.nurse_id]);
          }
        }
      }
    } catch (err) {
      console.warn('Error loading emergency alert detail for edit:', err);
    } finally {
      if (editAlertReqRef.current === reqId) {
        setLoadingEditAlert(false);
      }
    }
  };

  // 4f. Save Edited Emergency Alert via Swagger PUT /api/v1/nurse/emergency-alerts/{alert_id}
  const handleSaveEmergencyAlertEdit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editingAlert) return;
    const resolvedEditType = editAlertType === 'Other' ? editCustomAlertType.trim() : editAlertType;
    if (!resolvedEditType) {
      toast.error('Please specify details for the Other emergency alert type.');
      return;
    }
    if (!editAlertMessage.trim()) {
      toast.error('Emergency alert message cannot be empty.');
      return;
    }

    setIsSavingAlertEdit(true);
    const rawAppt = editAlertAppointmentId.trim();
    const parsedAppt = rawAppt ? parseInt(rawAppt.replace(/\D/g, ''), 10) : NaN;
    const appointmentIdToSend = Number.isFinite(parsedAppt) && parsedAppt > 0 ? parsedAppt : null;

    try {
      const res: any = await updateNurseEmergencyAlertApi(editingAlert.id, {
        emergency_type: resolvedEditType,
        message: editAlertMessage.trim(),
        appointment_id: appointmentIdToSend,
      });

      const rawUpdated = res?.data && !Array.isArray(res.data) ? res.data : res;
      const updatedRecord: EmergencyAlertRecord =
        rawUpdated && (rawUpdated.id || rawUpdated.message)
          ? normalizeEmergencyAlert(rawUpdated)
          : {
              ...editingAlert,
              emergency_type: resolvedEditType,
              message: editAlertMessage.trim(),
              appointment_id: appointmentIdToSend,
            };

      if (selectedAlertDetail && selectedAlertDetail.id === editingAlert.id) {
        setSelectedAlertDetail(updatedRecord);
      }

      setEditingAlert(null);
      clearApiCache('/nurse/emergency-alerts');
      clearApiCache('/nurses/emergency-alerts');
      await fetchEmergencyAlerts(false);
      toast.success(`Emergency Alert #${editingAlert.id} updated successfully!`);
    } catch (err: any) {
      console.error('Failed to update emergency alert:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to update emergency alert.');
    } finally {
      setIsSavingAlertEdit(false);
    }
  };

  // 4g. Delete Emergency Alert via Swagger DELETE /api/v1/nurse/emergency-alerts/{alert_id}
  const handleConfirmDeleteEmergencyAlert = async () => {
    if (!deletingAlert || isDeletingAlert) return;

    setIsDeletingAlert(true);
    const alertId = deletingAlert.id;
    try {
      await deleteNurseEmergencyAlertApi(alertId);

      if (selectedAlertDetail && selectedAlertDetail.id === alertId) {
        setSelectedAlertDetail(null);
      }
      if (editingAlert && editingAlert.id === alertId) {
        setEditingAlert(null);
      }

      setDeletingAlert(null);
      clearApiCache('/nurse/emergency-alerts');
      clearApiCache('/nurses/emergency-alerts');
      await fetchEmergencyAlerts(false);
      toast.success(`Emergency Alert #${alertId} deleted successfully!`);
    } catch (err: any) {
      console.error('Failed to delete emergency alert:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to delete emergency alert.');
    } finally {
      setIsDeletingAlert(false);
    }
  };

  // Load patient record updates via List Patient Updates API once nurse identity resolves
  useEffect(() => {
    if (!nurseIdentityReady || !nurseId || nurseId <= 0) return;
    void fetchPatientUpdates(false);
  }, [nurseIdentityReady, nurseId, fetchPatientUpdates]);

  // Load emergency alerts once nurse identity resolves (and re-fetch on date filter changes)
  useEffect(() => {
    if (!nurseIdentityReady || !nurseId || nurseId <= 0) return;
    if (alertDateFilter === 'custom' && !alertStartDate && !alertEndDate) return;
    if (alertDateFilter === 'custom' && alertStartDate && alertEndDate && alertStartDate > alertEndDate) return;
    void fetchEmergencyAlerts(false);
  }, [nurseIdentityReady, nurseId, fetchEmergencyAlerts, alertDateFilter, alertStartDate, alertEndDate]);

  // Global refresh
  const handleFullRefresh = async () => {
    if (!nurseId || nurseId <= 0) return;
    setRefreshing(true);
    clearApiCache('/nurse');
    clearApiCache('/nurses');
    clearApiCache('/patients');
    clearApiCache('/doctors');
    clearApiCache('/appointments');
    fetchedNurseIdsRef.current.clear();
    fetchedPatientIdsRef.current.clear();
    fetchedAlertPatientApptsRef.current.clear();
    fetchedAppointmentIdsRef.current.clear();
    fetchedDoctorIdsRef.current.clear();
    const cleanEmergencyPatId = parsePatientNumericId(emergencyTabPatientId, emergencyTabPatient?.dbId);
    await Promise.allSettled([
      loadPatientsData(nurseId),
      fetchPatientUpdates(activeTab === 'patient-updates'),
      fetchEmergencyAlerts(activeTab === 'emergency-alerts'),
      ...(cleanEmergencyPatId > 0 ? [fetchAppointmentsForPatient(cleanEmergencyPatId, true).then(setPatientAppointments)] : []),
    ]);
    setRefreshing(false);
  };

  const handleOpenClinicalUpdateModal = () => {
    const activeMatch = activePatients.find(p => String(p.id) === String(updateTabPatientId));
    setModalUpdatePatientId(activeMatch ? activeMatch.id : (activePatients[0]?.id ?? ''));
    setShowClinicalUpdateModal(true);
  };

  const handleOpenEmergencyAlertModal = () => {
    setSelectedAppointmentId('');
    setAbnormalActivity(ABNORMAL_ACTIVITIES[0]);
    setCustomEmergencyType('');
    setEmergencyNotes('');
    const activeMatch = activePatients.find(p => String(p.id) === String(emergencyTabPatientId));
    const targetPat = activeMatch || activePatients[0];
    const targetPatId = targetPat?.id ?? '';
    setEmergencyTabPatientId(targetPatId);
    setShowEmergencyAlertModal(true);
    if (targetPatId) {
      const cleanId = parsePatientNumericId(targetPatId, targetPat?.dbId);
      void fetchAppointmentsForPatient(cleanId, true).then(appts => {
        setPatientAppointments(appts);
      });
    } else {
      setPatientAppointments([]);
    }
  };

  // 5. Submit New Patient Update via POST /api/v1/nurse/patient-updates
  const handleSendPatientUpdate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!updateText.trim()) {
      toast.error('Please enter patient status update text.');
      return;
    }

    const targetPatId = modalUpdatePatientId || updateTabPatientId;
    const cleanId = parsePatientNumericId(targetPatId, modalUpdatePatient?.dbId);
    if (!cleanId || cleanId <= 0) {
      toastRef.current.error('Please select a valid patient first.');
      return;
    }
    setIsSendingUpdate(true);

    try {
      const payload = {
        patient_id: cleanId,
        update_type: updateType || 'Status Update',
        message: updateText.trim(),
        severity: severity || 'NORMAL',
      };

      await createPatientUpdateApi(payload);
      clearApiCache('/nurse/patient-updates');
      clearApiCache('/nurses/patient-updates');

      toast.success(`Patient update recorded for ${modalUpdatePatient?.name || `Patient #${cleanId}`}!`);
      setUpdateText('');
      setShowClinicalUpdateModal(false);

      if (String(cleanId) !== String(updateTabPatientId)) {
        setUpdateTabPatientId(String(cleanId));
      }
      await fetchPatientUpdates(false);
    } catch (err: any) {
      console.error('Failed to submit patient update:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to submit patient update to server.');
    } finally {
      setIsSendingUpdate(false);
    }
  };

  // 6. Send Message / Physician Team Communication via POST /api/v1/nurse/patient-updates
  const handleSendPhysicianMessage = async () => {
    if (!physicianMessage.trim()) return;
    const cleanId = parsePatientNumericId(updateTabPatientId, updateTabPatient?.dbId);
    if (!cleanId || cleanId <= 0) {
      toastRef.current.error('Please select a valid patient first.');
      return;
    }
    setIsSendingMsg(true);

    try {
      await createPatientUpdateApi({
        patient_id: cleanId,
        update_type: 'Doctor Communication',
        message: physicianMessage.trim(),
        severity: 'NORMAL',
      });

      clearApiCache('/nurse/patient-updates');
      clearApiCache('/nurses/patient-updates');
      toast.success('Message transmitted to physician team!');
      setPhysicianMessage('');
      await fetchPatientUpdates(false);
    } catch (err: any) {
      toast.error('Failed to transmit message.');
    } finally {
      setIsSendingMsg(false);
    }
  };

  // 7. Transmit Emergency Alert to Relevant Doctor via Swagger POST /api/v1/nurse/emergency-alert
  const handleEmergencyAlert = async (e?: React.FormEvent, overrideType?: string) => {
    if (e) e.preventDefault();
    if (!overrideType && abnormalActivity === 'Other' && !customEmergencyType.trim()) {
      toast.error('Please specify details for the Other emergency alert type.');
      return;
    }
    const cleanId = parsePatientNumericId(emergencyTabPatientId, emergencyTabPatient?.dbId);
    const numericApptId = resolvedSelectedAppointmentNumericId;
    if (!numericApptId) {
      toast.error('Please select a valid Appointment ID to broadcast this alert to the relevant doctor.');
      return;
    }
    if (selectedEmergencyAppointment) {
      const apptPatId = Number(
        selectedEmergencyAppointment.patient_id ??
          selectedEmergencyAppointment.patientId ??
          selectedEmergencyAppointment.patient?.id
      );
      if (Number.isFinite(apptPatId) && apptPatId > 0 && apptPatId !== Number(cleanId)) {
        toast.error('Selected Appointment ID does not belong to the selected patient.');
        return;
      }
    }
    const typeToSend = overrideType
      ? overrideType
      : abnormalActivity === 'Other'
      ? customEmergencyType.trim()
      : abnormalActivity || 'Critical Vitals Spike';
    const docName = targetDoctorName || 'Attending Physician';
    const apptSnippet = ` [Appt: #${numericApptId}]`;
    const patName = emergencyTabPatient?.name || `Patient #${cleanId}`;
    const roomName = emergencyTabPatient?.room || 'Inpatient Bed';
    const nurseName = resolveNurseInfo(nurseId).name || currentUser?.name || 'Staff Nurse';

    const fullMessage = `[URGENT ATTN: ${docName}]${apptSnippet} Emergency Alert for ${patName} (${roomName}): ${typeToSend}. ${emergencyNotes.trim() ? `Observations: ${emergencyNotes.trim()}.` : 'Immediate bedside evaluation urgently requested.'} (Reported by: ${nurseName})`;

    setIsSendingAlert(true);
    try {
      await createEmergencyAlertApi({
        patient_id: cleanId,
        appointment_id: numericApptId,
        emergency_type: typeToSend,
        message: fullMessage,
        doctor_name: docName,
      });

      toast.success(`Emergency alert transmitted directly to ${docName} for ${patName}!`);
      setEmergencyNotes('');
      setCustomEmergencyType('');
      setSelectedAppointmentId('');
      setAbnormalActivity(ABNORMAL_ACTIVITIES[0]);
      setShowEmergencyAlertModal(false);

      // Refetch emergency alerts table from GET /api/v1/nurse/emergency-alerts
      clearApiCache('/nurse/emergency-alerts');
      clearApiCache('/nurses/emergency-alerts');
      await fetchEmergencyAlerts(false);
    } catch (err: any) {
      console.error('Failed to dispatch emergency alert:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to dispatch emergency alert.');
    } finally {
      setIsSendingAlert(false);
    }
  };

  // Strictly scope updates and emergency alerts to patients assigned to the logged-in nurse
  // (Multiple nurses assigned to the same patient share visibility cleanly via assignedPatientIds)
  const assignedPatientUpdates = useMemo(
    () => filterRecordsByAssignedPatients(patientUpdates, assignedPatientIds),
    [patientUpdates, assignedPatientIds]
  );

  const patientUpdateStats = useMemo(() => {
    let critical = 0;
    let warning = 0;
    let normal = 0;
    for (const u of assignedPatientUpdates) {
      const sev = String(u.severity || 'NORMAL').toUpperCase();
      if (sev.includes('CRIT')) {
        critical += 1;
      } else if (sev.includes('WARN') || sev.includes('HIGH') || sev.includes('MED')) {
        warning += 1;
      } else {
        normal += 1;
      }
    }
    return {
      total: assignedPatientUpdates.length,
      normal,
      critical,
      warning,
    };
  }, [assignedPatientUpdates]);

  const assignedEmergencyAlerts = useMemo(
    () => filterRecordsByAssignedPatients(emergencyAlerts, assignedPatientIds),
    [emergencyAlerts, assignedPatientIds]
  );

  // KPI summary counts for the Emergency Alerts tab
  const emergencyAlertStats = useMemo(() => {
    let acknowledged = 0;
    let pending = 0;
    for (const a of assignedEmergencyAlerts) {
      if (a.status === 'Acknowledged') {
        acknowledged += 1;
      } else {
        pending += 1;
      }
    }
    return {
      total: assignedEmergencyAlerts.length,
      acknowledged,
      pending,
    };
  }, [assignedEmergencyAlerts]);

  // Filtered patient updates table rows
  const filteredUpdates = useMemo(() => {
    return assignedPatientUpdates.filter(u => {
      const uSev = String(u.severity || 'NORMAL').toUpperCase();
      const matchSev =
        severityFilter === 'ALL' ||
        (severityFilter === 'CRITICAL' && uSev.includes('CRIT')) ||
        (severityFilter === 'WARNING' && (uSev.includes('WARN') || uSev.includes('HIGH') || uSev.includes('MED'))) ||
        (severityFilter === 'NORMAL' && (uSev.includes('NORM') || uSev.includes('LOW')));

      const patName = patientMap.get(Number(u.patient_id))?.name || '';
      const resolvedNurse =
        resolveNurseInfo(
          u.nurse_id != null ? Number(u.nurse_id) : undefined,
          undefined,
          u.nurse_name
        ).name ||
        u.nurse_name ||
        '';
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        String(u.message || '').toLowerCase().includes(q) ||
        String(u.update_type || '').toLowerCase().includes(q) ||
        patName.toLowerCase().includes(q) ||
        String(u.patient_id || '').toLowerCase().includes(q) ||
        resolvedNurse.toLowerCase().includes(q) ||
        String(u.update_id || '').toLowerCase().includes(q);

      return matchSev && matchQuery;
    });
  }, [assignedPatientUpdates, severityFilter, searchQuery, patientMap, resolveNurseInfo]);

  // Filtered emergency alerts table rows
  const filteredEmergencyAlerts = useMemo(() => {
    return assignedEmergencyAlerts.filter(a => {
      const patName = resolveEmergencyPatientLabel(a);
      const rowDoctor = resolveEmergencyDoctorLabel(a);
      const nurseName = resolveNurseInfo(a.nurse_id, a.message, a.nurse_name).name;
      const matchStatus = alertStatusFilter === 'ALL' || a.status === alertStatusFilter;
      const q = alertSearchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        String(a.id || '').toLowerCase().includes(q) ||
        String(a.appointment_id || '').toLowerCase().includes(q) ||
        String(a.patient_id || '').toLowerCase().includes(q) ||
        patName.toLowerCase().includes(q) ||
        rowDoctor.toLowerCase().includes(q) ||
        nurseName.toLowerCase().includes(q) ||
        String(a.status || '').toLowerCase().includes(q) ||
        String(a.emergency_type || '').toLowerCase().includes(q) ||
        String(a.message || '').toLowerCase().includes(q);

      return matchStatus && matchQuery;
    });
  }, [assignedEmergencyAlerts, alertStatusFilter, alertSearchQuery, resolveEmergencyPatientLabel, resolveEmergencyDoctorLabel, resolveNurseInfo]);

  return (
    <AppThemeProvider>
      <ResponsiveLayout
        className="min-h-full space-y-6 text-neutral-800 dark:text-slate-100 p-4 md:p-6"
        fullWidth
        padding="none"
      >
        {/* Top Header */}
        <PageHeader
          title={nt.communication.pageTitle}
          subtitle={nt.communication.pageSubtitle}
          action={
            <RefreshButton
              onClick={handleFullRefresh}
              loading={refreshing || loadingUpdates || loadingEmergencyAlerts}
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
            <span>{nt.communication.tabPatientUpdates}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'patient-updates'
                  ? 'bg-white/20 text-white'
                  : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800'
              }`}
            >
              {assignedPatientUpdates.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('emergency-alerts')}
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'emergency-alerts'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'bg-transparent text-neutral-600 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldAlert size={16} />
            <span>{nt.communication.tabEmergencyAlerts}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'emergency-alerts'
                  ? 'bg-white/20 text-white'
                  : 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800'
              }`}
            >
              {assignedEmergencyAlerts.length}
            </span>
          </button>
        </div>

        {/* TAB 1: PATIENT RECORD UPDATES (GET & POST /api/v1/nurse/patient-updates) */}
        {activeTab === 'patient-updates' && (
          <div className="space-y-5">
            {/* KPI Summary Cards: Total Updates, Normal, Critical, Warning */}
            <BentoGrid className="!grid !grid-cols-2 lg:!grid-cols-4 !gap-2.5 sm:!gap-3 min-w-0">
              <BentoCell>
                <StatCard
                  title="Total Updates"
                  value={loadingUpdates && assignedPatientUpdates.length === 0 ? '...' : patientUpdateStats.total}
                  icon={Activity}
                  color="blue"
                  className={cn(
                    'cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]',
                    severityFilter === 'ALL' && 'ring-2 ring-blue-500/50 border-blue-500 bg-blue-50/40 dark:bg-blue-900/20'
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSeverityFilter('ALL')}
                />
              </BentoCell>

              <BentoCell>
                <StatCard
                  title="Normal"
                  value={loadingUpdates && assignedPatientUpdates.length === 0 ? '...' : patientUpdateStats.normal}
                  icon={ShieldCheck}
                  color="emerald"
                  className={cn(
                    'cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]',
                    severityFilter === 'NORMAL' && 'ring-2 ring-emerald-500/50 border-emerald-500 bg-emerald-50/40 dark:bg-emerald-900/20'
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSeverityFilter(prev => (prev === 'NORMAL' ? 'ALL' : 'NORMAL'))}
                />
              </BentoCell>

              <BentoCell>
                <StatCard
                  title="Critical"
                  value={loadingUpdates && assignedPatientUpdates.length === 0 ? '...' : patientUpdateStats.critical}
                  icon={AlertCircle}
                  color="rose"
                  showAlertDot={patientUpdateStats.critical > 0}
                  className={cn(
                    'cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]',
                    severityFilter === 'CRITICAL' && 'ring-2 ring-rose-500/50 border-rose-500 bg-rose-50/40 dark:bg-rose-900/20'
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSeverityFilter(prev => (prev === 'CRITICAL' ? 'ALL' : 'CRITICAL'))}
                />
              </BentoCell>

              <BentoCell>
                <StatCard
                  title="Warning"
                  value={loadingUpdates && assignedPatientUpdates.length === 0 ? '...' : patientUpdateStats.warning}
                  icon={AlertTriangle}
                  color="amber"
                  showAlertDot={patientUpdateStats.warning > 0}
                  className={cn(
                    'cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]',
                    severityFilter === 'WARNING' && 'ring-2 ring-amber-500/50 border-amber-500 bg-amber-50/40 dark:bg-amber-900/20'
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSeverityFilter(prev => (prev === 'WARNING' ? 'ALL' : 'WARNING'))}
                />
              </BentoCell>
            </BentoGrid>

            {/* Quick Physician Handoff & Record Update Bar */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={16} className="text-cyan-600 dark:text-cyan-400" />
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                      {nt.communication.physicianComm || 'Physician Team Communication'}
                    </h4>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-slate-400">
                    {nt.communication.physicianCommSubtitlePrefix}{' '}
                    <strong className="text-neutral-700 dark:text-slate-200">
                      {updateTabPatient?.name || `Patient #${updateTabPatientId}`}
                    </strong>{' '}
                    → {updateTabPatient?.doctor || nt.communication.channelPhysicians}
                  </p>
                </div>

                <div className="flex flex-1 max-w-xl gap-2">
                  <Input
                    placeholder={nt.communication.sendMsgPlaceholder || 'Transmit message to physician team...'}
                    value={physicianMessage}
                    onChange={e => setPhysicianMessage(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSendPhysicianMessage()}
                    className="text-xs h-9 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                  <Button
                    onClick={handleSendPhysicianMessage}
                    disabled={isSendingMsg || !physicianMessage.trim()}
                    className="h-9 px-3.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl cursor-pointer flex items-center gap-1.5 text-xs font-semibold shrink-0"
                  >
                    {isSendingMsg ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    <span>{nt.communication.btnSend}</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* Patient Record Updates Table Card */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <Activity size={18} className="text-cyan-600 dark:text-cyan-400" />
                    <h4 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      {nt.communication.updatesTableTitle}
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 font-mono">
                      {filteredUpdates.length}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                    {patients.length > 0
                      ? `Clinical status updates across your ${patients.length} assigned patient${patients.length === 1 ? '' : 's'}`
                      : 'No patients are currently assigned to your nurse station'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={handleOpenClinicalUpdateModal}
                    className="h-8 text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white flex items-center gap-1.5 rounded-xl cursor-pointer shadow-xs"
                  >
                    <PlusCircle size={13} />
                    <span>{nt.communication.btnRecordPatientUpdate}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void fetchPatientUpdates(true);
                    }}
                    disabled={loadingUpdates}
                    className="h-8 text-xs font-semibold border-neutral-200 dark:border-slate-700 hover:bg-neutral-50 dark:hover:bg-slate-800 text-neutral-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={12} className={loadingUpdates ? 'animate-spin text-cyan-600 dark:text-cyan-400' : 'text-neutral-500 dark:text-slate-400'} />
                    <span>{nt.communication.btnFetchUpdates}</span>
                  </Button>
                </div>
              </div>

              {/* Filter & Search Controls */}
              <div className="py-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search size={14} className="absolute left-3 top-2.5 text-neutral-400 dark:text-slate-500" />
                  <Input
                    placeholder={nt.communication.searchUpdatesPlaceholder}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-8 text-xs h-8 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                  {(['ALL', 'CRITICAL', 'WARNING', 'NORMAL'] as const).map(sev => (
                    <button
                      key={sev}
                      type="button"
                      onClick={() => setSeverityFilter(sev)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        severityFilter === sev
                          ? sev === 'CRITICAL'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : sev === 'WARNING'
                            ? 'bg-amber-600 text-white shadow-xs'
                            : sev === 'NORMAL'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-cyan-600 text-white shadow-xs'
                          : 'bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-slate-300 hover:bg-neutral-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {sev === 'ALL'
                        ? nt.communication.allSeverities
                        : sev === 'CRITICAL'
                        ? nt.communication.severityCritical
                        : sev === 'WARNING'
                        ? nt.communication.severityWarning
                        : nt.communication.severityNormal}
                    </button>
                  ))}
                </div>
              </div>

              {/* Patient Updates Table */}
              {loadingUpdates ? (
                <div className="py-16 flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 space-y-2">
                  <Loader2 size={28} className="animate-spin text-cyan-600 dark:text-cyan-400" />
                  <p className="text-xs font-semibold text-neutral-600 dark:text-slate-300">
                    {nt.common.loading}
                  </p>
                </div>
              ) : filteredUpdates.length === 0 ? (
                <div className="py-12 px-4 rounded-xl border border-dashed border-neutral-200 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40 flex flex-col items-center justify-center text-center space-y-2">
                  <FileText size={32} className="text-neutral-300 dark:text-slate-600" />
                  <p className="text-xs font-bold text-neutral-700 dark:text-slate-300">{nt.communication.noUpdatesTitle}</p>
                  <p className="text-[11px] text-neutral-400 dark:text-slate-400 max-w-sm">
                    {patients.length > 0
                      ? `Showing clinical status updates for your ${patients.length} assigned patient${patients.length === 1 ? '' : 's'}.`
                      : 'No patients are currently assigned to your nurse station.'}
                  </p>
                  <Button
                    size="sm"
                    onClick={handleOpenClinicalUpdateModal}
                    className="mt-2 text-xs font-bold bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <PlusCircle size={13} />
                    <span>{nt.communication.btnRecordClinicalUpdate}</span>
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-neutral-50 dark:bg-slate-800/80 border-b border-neutral-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        <th className="py-3 px-4">{nt.communication.thUpdateId}</th>
                        <th className="py-3 px-4">{nt.communication.thPatient}</th>
                        <th className="py-3 px-4">{nt.communication.thUpdateType}</th>
                        <th className="py-3 px-4">{nt.communication.thSeverity}</th>
                        <th className="py-3 px-4">{nt.communication.thMessage}</th>
                        <th className="py-3 px-4">{nt.communication.thRecordedBy}</th>
                        <th className="py-3 px-4">{nt.communication.thCreatedAt}</th>
                        <th className="py-3 px-4 text-right">{nt.communication.thAction}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-slate-800 text-xs">
                      {filteredUpdates.map((u, idx) => {
                        const rawSev = String(u.severity || 'NORMAL').toUpperCase();
                        const isCrit = rawSev.includes('CRIT');
                        const isWarn = rawSev.includes('WARN') || rawSev.includes('HIGH') || rawSev.includes('MED');
                        const updateId = u.update_id || u.id || idx + 1;
                        const patInfo = patientMap.get(Number(u.patient_id));

                        return (
                          <tr
                            key={String(u.update_id ?? u.id ?? `upd-${u.patient_id}-${idx}`)}
                            className="hover:bg-neutral-50/80 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-cyan-700 dark:text-cyan-400 whitespace-nowrap">
                              #{updateId}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="font-semibold text-neutral-900 dark:text-slate-100">
                                {patInfo?.name || updateTabPatient?.name || `Patient #${u.patient_id}`}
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
                              {resolveNurseInfo(
                                u.nurse_id != null ? Number(u.nurse_id) : undefined,
                                undefined,
                                u.nurse_name
                              ).name ||
                                u.nurse_name ||
                                'Staff Nurse'}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px] text-neutral-500 dark:text-slate-400">
                              {renderStackedCreatedAt(u.created_at)}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleViewPatientUpdate(u)}
                                  className="h-7 w-7 p-0 border-neutral-200 dark:border-slate-700 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 text-neutral-700 dark:text-slate-200 rounded-lg inline-flex items-center justify-center cursor-pointer"
                                  title="View Update Details"
                                  aria-label="View Update Details"
                                >
                                  <Eye size={14} />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenEditPatientUpdate(u)}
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
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: EMERGENCY ALERTS (GET /api/v1/nurse/emergency-alerts, GET /api/v1/nurse/emergency-alerts/{alert_id}, PUT /api/v1/nurse/emergency-alerts/{alert_id}, POST /api/v1/nurse/emergency-alert) */}
        {activeTab === 'emergency-alerts' && (
          <div className="space-y-5">
            {/* KPI Summary Cards: Total Emergency Alerts, Acknowledged, Pending Alerts */}
            <BentoGrid className="!grid !grid-cols-1 sm:!grid-cols-3 !gap-2.5 sm:!gap-3 min-w-0">
              <BentoCell>
                <StatCard
                  title="Total Emergency Alerts"
                  value={loadingEmergencyAlerts && assignedEmergencyAlerts.length === 0 ? '...' : emergencyAlertStats.total}
                  icon={ShieldAlert}
                  color="rose"
                  className={cn(
                    'cursor-pointer transition-all duration-200 h-full w-full min-w-0 hover:shadow-md',
                    alertStatusFilter === 'ALL' && 'ring-2 ring-inset ring-rose-500/50 border-rose-500 bg-rose-50/40 dark:bg-rose-900/20'
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setAlertStatusFilter('ALL')}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setAlertStatusFilter('ALL');
                    }
                  }}
                />
              </BentoCell>

              <BentoCell>
                <StatCard
                  title="Acknowledged"
                  value={loadingEmergencyAlerts && assignedEmergencyAlerts.length === 0 ? '...' : emergencyAlertStats.acknowledged}
                  icon={ShieldCheck}
                  color="emerald"
                  className={cn(
                    'cursor-pointer transition-all duration-200 h-full w-full min-w-0 hover:shadow-md',
                    alertStatusFilter === 'Acknowledged' && 'ring-2 ring-inset ring-emerald-500/50 border-emerald-500 bg-emerald-50/40 dark:bg-emerald-900/20'
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setAlertStatusFilter(prev => (prev === 'Acknowledged' ? 'ALL' : 'Acknowledged'))}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setAlertStatusFilter(prev => (prev === 'Acknowledged' ? 'ALL' : 'Acknowledged'));
                    }
                  }}
                />
              </BentoCell>

              <BentoCell>
                <StatCard
                  title="Pending Alerts"
                  value={loadingEmergencyAlerts && assignedEmergencyAlerts.length === 0 ? '...' : emergencyAlertStats.pending}
                  icon={Clock}
                  color="amber"
                  showAlertDot={emergencyAlertStats.pending > 0}
                  className={cn(
                    'cursor-pointer transition-all duration-200 h-full w-full min-w-0 hover:shadow-md',
                    alertStatusFilter === 'Pending' && 'ring-2 ring-inset ring-amber-500/50 border-amber-500 bg-amber-50/40 dark:bg-amber-900/20'
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setAlertStatusFilter(prev => (prev === 'Pending' ? 'ALL' : 'Pending'))}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setAlertStatusFilter(prev => (prev === 'Pending' ? 'ALL' : 'Pending'));
                    }
                  }}
                />
              </BentoCell>
            </BentoGrid>

            {/* Emergency Alerts Table Card */}
            <div className="bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <ShieldAlert size={18} className="text-rose-600 dark:text-rose-400" />
                    <h4 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      {nt.communication.alertsTableTitle}
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-mono">
                      {filteredEmergencyAlerts.length}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={handleOpenEmergencyAlertModal}
                    className="h-8 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-1.5 rounded-xl cursor-pointer shadow-xs"
                  >
                    <ShieldAlert size={13} />
                    <span>{nt.communication.btnEmergencyAlert}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      clearApiCache('/nurse/emergency-alerts');
                      clearApiCache('/nurses/emergency-alerts');
                      void fetchEmergencyAlerts(true);
                      if (emergencyTabPatientId) {
                        const cleanId = parsePatientNumericId(emergencyTabPatientId, emergencyTabPatient?.dbId);
                        if (cleanId > 0) {
                          void fetchAppointmentsForPatient(cleanId, true).then(setPatientAppointments);
                        }
                      }
                    }}
                    disabled={loadingEmergencyAlerts}
                    className="h-8 text-xs font-medium border-neutral-200 dark:border-slate-700 hover:bg-neutral-50 dark:hover:bg-slate-800 text-neutral-700 dark:text-slate-200 flex items-center gap-1.5 rounded-xl cursor-pointer"
                  >
                    <RefreshCw size={12} className={loadingEmergencyAlerts ? 'animate-spin text-neutral-500 dark:text-slate-400' : 'text-neutral-500 dark:text-slate-400'} />
                    <span>{nt.common.refresh}</span>
                  </Button>
                </div>
              </div>

              {/* Filter & Search Bar for Emergency Alerts */}
              <div className="py-3 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search size={14} className="absolute left-3 top-2.5 text-neutral-400 dark:text-slate-500" />
                  <Input
                    placeholder={nt.common.search}
                    value={alertSearchQuery}
                    onChange={e => setAlertSearchQuery(e.target.value)}
                    className="pl-8 text-xs h-8 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl"
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={alertStatusFilter}
                    onChange={e => setAlertStatusFilter(e.target.value as 'ALL' | 'Pending' | 'Acknowledged')}
                    className="h-8 px-2.5 rounded-xl text-xs font-semibold bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
                    aria-label="Filter emergency alerts by status"
                  >
                    <option value="ALL">{nt.common.allStatus}</option>
                    <option value="Pending">{nt.common.pending}</option>
                    <option value="Acknowledged">{nt.communication.statusAcknowledged}</option>
                  </select>

                  <div className="flex items-center gap-1.5 h-8 px-2.5 rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700">
                    <Calendar size={13} className="text-neutral-500 dark:text-slate-400 shrink-0" />
                    <select
                      value={alertDateFilter}
                      onChange={e => {
                        const val = e.target.value as '' | 'today' | 'yesterday' | 'last_7_days' | 'custom';
                        setAlertDateFilter(val);
                        if (val !== 'custom') {
                          setAlertStartDate('');
                          setAlertEndDate('');
                        }
                      }}
                      className="bg-transparent text-xs font-semibold text-neutral-700 dark:text-slate-200 focus:outline-none cursor-pointer"
                      aria-label="Filter emergency alerts by date"
                    >
                      <option value="" className="dark:bg-slate-800">All Dates</option>
                      <option value="today" className="dark:bg-slate-800">Today</option>
                      <option value="yesterday" className="dark:bg-slate-800">Yesterday</option>
                      <option value="last_7_days" className="dark:bg-slate-800">Last 7 Days</option>
                      <option value="custom" className="dark:bg-slate-800">Custom Range</option>
                    </select>
                  </div>

                  {alertDateFilter === 'custom' && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <input
                        type="date"
                        value={alertStartDate}
                        max={alertEndDate || undefined}
                        onChange={e => setAlertStartDate(e.target.value)}
                        aria-label="Start date"
                        className="h-8 px-2 rounded-xl text-xs font-medium bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-800 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                      />
                      <span className="text-[11px] font-semibold text-neutral-400 dark:text-slate-500">to</span>
                      <input
                        type="date"
                        value={alertEndDate}
                        min={alertStartDate || undefined}
                        onChange={e => setAlertEndDate(e.target.value)}
                        aria-label="End date"
                        className="h-8 px-2 rounded-xl text-xs font-medium bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 text-neutral-800 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                  )}

                  {(alertDateFilter || alertStartDate || alertEndDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setAlertDateFilter('');
                        setAlertStartDate('');
                        setAlertEndDate('');
                      }}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-slate-300 border border-neutral-200 dark:border-slate-700 hover:bg-neutral-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      aria-label="Clear date filter"
                    >
                      <X size={12} />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
              </div>
              {alertDateFilter === 'custom' && alertStartDate && alertEndDate && alertStartDate > alertEndDate && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium pb-2">
                  Start date cannot be after end date.
                </p>
              )}

              {/* Emergency Alerts Table */}
              {loadingEmergencyAlerts && emergencyAlerts.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 space-y-2">
                  <Loader2 size={28} className="animate-spin text-rose-600 dark:text-rose-400" />
                  <p className="text-xs font-semibold text-neutral-600 dark:text-slate-300">
                    {nt.common.loading}
                  </p>
                </div>
              ) : filteredEmergencyAlerts.length === 0 ? (
                <div className="py-12 px-4 rounded-xl border border-dashed border-neutral-200 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40 flex flex-col items-center justify-center text-center space-y-2">
                  <ShieldAlert size={32} className="text-neutral-300 dark:text-slate-600" />
                  <p className="text-xs font-bold text-neutral-700 dark:text-slate-300">{nt.communication.tabEmergencyAlerts}</p>
                  <Button
                    size="sm"
                    onClick={handleOpenEmergencyAlertModal}
                    className="mt-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <ShieldAlert size={13} />
                    <span>{nt.communication.btnEmergencyAlert}</span>
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-neutral-50 dark:bg-slate-800/80 border-b border-neutral-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        <th className="py-3 px-4">Alert ID</th>
                        <th className="py-3 px-4">Appt ID</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Doctor Name</th>
                        <th className="py-3 px-4">Nurse</th>
                        <th className="py-3 px-4">Emergency Type</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Created At</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-slate-800 text-xs">
                      {filteredEmergencyAlerts.map((alertItem, idx) => {
                        const displayAppt = alertItem.appointment_id;
                        const patDisplayName = resolveEmergencyPatientLabel(alertItem);
                        const rowDoctor = resolveEmergencyDoctorLabel(alertItem);
                        const nurseInfo = resolveNurseInfo(alertItem.nurse_id, alertItem.message, alertItem.nurse_name);
                        const isAcknowledged = alertItem.status === 'Acknowledged';
                        return (
                          <tr
                            key={String(alertItem.id || `alert-${alertItem.patient_id}-${idx}`)}
                            className="hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono font-medium text-neutral-700 dark:text-slate-300 whitespace-nowrap">
                              #{alertItem.id}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {displayAppt ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800">
                                  Appt #{displayAppt}
                                </span>
                              ) : (
                                <span className="font-mono text-neutral-400 dark:text-slate-500">—</span>
                              )}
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
                              {nurseInfo.name ? (
                                <div className="font-semibold text-neutral-900 dark:text-slate-100">
                                  {nurseInfo.name}
                                </div>
                              ) : (
                                <span className="font-mono text-neutral-600 dark:text-slate-300">
                                  Nurse #{nurseInfo.id}
                                </span>
                              )}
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
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleInspectEmergencyAlert(alertItem)}
                                  className="h-7 w-7 p-0 border-neutral-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-neutral-700 dark:text-slate-200 rounded-lg inline-flex items-center justify-center cursor-pointer"
                                  title="View Emergency Alert Details"
                                  aria-label="View Emergency Alert Details"
                                >
                                  <Eye size={14} />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleOpenEditEmergencyAlert(alertItem)}
                                  className="h-7 w-7 p-0 border-neutral-200 dark:border-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-neutral-700 dark:text-slate-200 rounded-lg inline-flex items-center justify-center cursor-pointer"
                                  title="Edit Emergency Alert"
                                  aria-label="Edit Emergency Alert"
                                >
                                  <Pencil size={14} />
                                </Button>
                                <Button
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
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Patient Record Update Detail Modal */}
        {selectedUpdateDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div
              className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
              onClick={() => setSelectedUpdateDetail(null)}
            />
            <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-cyan-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-cyan-50/60 dark:bg-cyan-950/30">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-cyan-600 text-white flex items-center justify-center shadow-2xs">
                    <Activity size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white flex items-center gap-2">
                      Patient Update #{selectedUpdateDetail.update_id}
                      {loadingUpdateDetail && <Loader2 size={13} className="animate-spin text-cyan-600" />}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                      Patient Record Update Details
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUpdateDetail(null)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-neutral-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-neutral-200/80 dark:border-slate-800">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Update ID</span>
                    <span className="font-mono font-bold text-sm text-cyan-600 dark:text-cyan-400">
                      #{selectedUpdateDetail.update_id}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Patient</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100">
                      {viewingUpdatePatientDetails?.name || patientMap.get(Number(selectedUpdateDetail.patient_id))?.name || updateTabPatient?.name || `Patient #${selectedUpdateDetail.patient_id}`} (ID: #{selectedUpdateDetail.patient_id})
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Ward / Room</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100">
                      {viewingUpdatePatientDetails?.room || patientMap.get(Number(selectedUpdateDetail.patient_id))?.room || updateTabPatient?.room || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Recorded By</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100">
                      {resolveNurseInfo(
                        selectedUpdateDetail.nurse_id != null
                          ? Number(selectedUpdateDetail.nurse_id)
                          : undefined,
                        undefined,
                        selectedUpdateDetail.nurse_name
                      ).name ||
                        selectedUpdateDetail.nurse_name ||
                        'Staff Nurse'}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Created At</span>
                    <span className="font-mono text-neutral-700 dark:text-slate-300">
                      {selectedUpdateDetail.created_at
                        ? new Date(selectedUpdateDetail.created_at).toLocaleString()
                        : '—'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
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
                      handleOpenEditPatientUpdate(target);
                    }}
                    className="h-8 px-3.5 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil size={12} />
                    <span>{nt.common.edit}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedUpdateDetail(null)}
                    className="h-8 px-4 text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    {nt.common.close}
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
            <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-cyan-100 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-800 flex items-center justify-center text-cyan-700 dark:text-cyan-300 shadow-2xs">
                    <Pencil size={18} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white flex items-center gap-2">
                      Edit Patient Clinical Update #{editingUpdate.update_id}
                      {loadingEditUpdate && <Loader2 size={13} className="animate-spin text-cyan-600" />}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                      {editingUpdatePatientDetails?.name || patientMap.get(Number(editingUpdate.patient_id))?.name || updateTabPatient?.name || `Patient #${editingUpdate.patient_id}`} (ID: #{editingUpdate.patient_id})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSavingUpdateEdit}
                  onClick={() => setEditingUpdate(null)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSavePatientUpdateEdit} className="p-4 sm:p-5 space-y-3.5">
                <div className="grid grid-cols-2 gap-3 bg-neutral-50 dark:bg-slate-800/60 p-3 rounded-xl border border-neutral-200/80 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Patient</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100">
                      {editingUpdatePatientDetails?.name || patientMap.get(Number(editingUpdate.patient_id))?.name || updateTabPatient?.name || `Patient #${editingUpdate.patient_id}`} (ID: #{editingUpdate.patient_id})
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Ward / Room</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100">
                      {editingUpdatePatientDetails?.room || patientMap.get(Number(editingUpdate.patient_id))?.room || updateTabPatient?.room || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Recorded By</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100">
                      {editingUpdate.nurse_name || 'Staff Nurse'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Created At</span>
                    <span className="font-mono text-neutral-700 dark:text-slate-300">
                      {editingUpdate.created_at
                        ? new Date(editingUpdate.created_at).toLocaleString([], {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                      Severity *
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                      value={editUpdateSeverity}
                      onChange={e => setEditUpdateSeverity(e.target.value as any)}
                    >
                      <option value="NORMAL" className="dark:bg-slate-800">{nt.communication.severityNormalRoutine}</option>
                      <option value="WARNING" className="dark:bg-slate-800">{nt.communication.severityWarningElevated}</option>
                      <option value="CRITICAL" className="dark:bg-slate-800">{nt.communication.severityCriticalUrgent}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                      Update Type *
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                      value={editUpdateType}
                      onChange={e => setEditUpdateType(e.target.value)}
                    >
                      {![
                        'Status Update',
                        'Clinical Observation',
                        'Doctor Communication',
                        'Medication Observation',
                        'Post-Op Check',
                      ].includes(editUpdateType) && editUpdateType && (
                        <option value={editUpdateType} className="dark:bg-slate-800">
                          {editUpdateType}
                        </option>
                      )}
                      <option value="Status Update" className="dark:bg-slate-800">{nt.communication.typeStatusUpdate}</option>
                      <option value="Clinical Observation" className="dark:bg-slate-800">{nt.communication.typeClinicalObservation}</option>
                      <option value="Doctor Communication" className="dark:bg-slate-800">{nt.communication.typeDoctorCommunication}</option>
                      <option value="Medication Observation" className="dark:bg-slate-800">{nt.communication.typeMedicationNote}</option>
                      <option value="Post-Op Check" className="dark:bg-slate-800">{nt.communication.typePostOpCheck}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Clinical Update Message *
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Patient status update for doctor..."
                    value={editUpdateMessage}
                    onChange={e => setEditUpdateMessage(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none placeholder-neutral-400 dark:placeholder-slate-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSavingUpdateEdit}
                    onClick={() => setEditingUpdate(null)}
                    className="h-9 px-3.5 text-xs font-semibold rounded-xl border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {nt.common.cancel}
                  </Button>
                  <Button
                    type="submit"
                    className="h-9 flex-1 sm:flex-initial px-4 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    disabled={loadingEditUpdate || isSavingUpdateEdit || !editUpdateMessage.trim()}
                  >
                    {isSavingUpdateEdit ? <Loader2 size={14} className="animate-spin" /> : <Pencil size={13} />}
                    <span>{nt.common.saveChanges}</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Emergency Alert Detail Modal (GET /api/v1/nurse/emergency-alerts/{alert_id}) */}
        {selectedAlertDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div
              className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
              onClick={() => setSelectedAlertDetail(null)}
            />
            <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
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
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-neutral-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-neutral-200/80 dark:border-slate-800">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Alert ID</span>
                    <span className="font-mono font-bold text-sm text-neutral-800 dark:text-slate-200">#{selectedAlertDetail.id}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Alert Status</span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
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
                      {selectedAlertDetail.acknowledged_at && (
                        <span className="text-[10px] font-mono text-neutral-500 dark:text-slate-400">
                          {new Date(selectedAlertDetail.acknowledged_at).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Patient</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100">
                      {resolveEmergencyPatientLabel(selectedAlertDetail)} (ID: #{selectedAlertDetail.patient_id})
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Doctor Name</span>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100 flex items-center gap-1">
                      <Stethoscope size={11} className="text-rose-500 shrink-0" />
                      {resolveEmergencyDoctorLabel(selectedAlertDetail) || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Appointment ID</span>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300">
                      {selectedAlertDetail.appointment_id
                        ? `#${selectedAlertDetail.appointment_id}`
                        : 'Not Linked'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Nurse</span>
                    <span className="font-semibold text-neutral-800 dark:text-slate-200">
                      {(() => {
                        const nurseInfo = resolveNurseInfo(
                          selectedAlertDetail.nurse_id,
                          selectedAlertDetail.message,
                          selectedAlertDetail.nurse_name
                        );
                        return nurseInfo.name ? (
                          <span>
                            {nurseInfo.name}{' '}
                            <span className="font-mono text-[11px] text-neutral-500 dark:text-slate-400">
                              (ID: #{selectedAlertDetail.nurse_id})
                            </span>
                          </span>
                        ) : (
                          <span className="font-mono">#{selectedAlertDetail.nurse_id}</span>
                        );
                      })()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-neutral-400 dark:text-slate-500 block">Created At</span>
                    <span className="font-mono text-neutral-700 dark:text-slate-300">
                      {selectedAlertDetail.created_at
                        ? new Date(selectedAlertDetail.created_at).toLocaleString()
                        : '—'}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-400 block mb-1">
                    Emergency Type
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 border border-rose-300 dark:border-rose-800">
                    <ShieldAlert size={12} />
                    {selectedAlertDetail.emergency_type}
                  </span>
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
                      handleOpenEditEmergencyAlert(target);
                    }}
                    className="h-8 px-3.5 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil size={12} />
                    <span>{nt.common.edit}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedAlertDetail(null)}
                    className="h-8 px-4 text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    {nt.common.close}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Edit Emergency Alert Modal (PUT /api/v1/nurse/emergency-alerts/{alert_id}) */}
        {editingAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div
              className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
              onClick={() => !isSavingAlertEdit && setEditingAlert(null)}
            />
            <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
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
                      {resolveEmergencyPatientLabel(editingAlert)} (ID: #{editingAlert.patient_id})
                      {(() => {
                        const nurseInfo = resolveNurseInfo(
                          editingAlert.nurse_id,
                          editingAlert.message,
                          editingAlert.nurse_name
                        );
                        return nurseInfo.name
                          ? ` • Nurse: ${nurseInfo.name} (#${editingAlert.nurse_id})`
                          : ` • Nurse #${editingAlert.nurse_id}`;
                      })()}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSavingAlertEdit}
                  onClick={() => setEditingAlert(null)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveEmergencyAlertEdit} className="p-4 sm:p-5 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                      Emergency Alert Type *
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer font-medium"
                      value={editAlertType}
                      onChange={e => {
                        setEditAlertType(e.target.value);
                        if (e.target.value !== 'Other') setEditCustomAlertType('');
                      }}
                    >
                      {!ABNORMAL_ACTIVITIES.includes(editAlertType) && editAlertType && (
                        <option value={editAlertType} className="dark:bg-slate-800">
                          {editAlertType}
                        </option>
                      )}
                      {ABNORMAL_ACTIVITIES.map(act => (
                        <option key={act} value={act} className="dark:bg-slate-800">
                          {act}
                        </option>
                      ))}
                    </select>
                    {editAlertType === 'Other' && (
                      <div className="mt-2">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                          Specify Other Emergency Details *
                        </label>
                        <Input
                          value={editCustomAlertType}
                          onChange={e => setEditCustomAlertType(e.target.value)}
                          placeholder="e.g., Acute Seizure, Severe Hypoglycemia, IV Extravasation..."
                          required
                          className="text-xs h-9 bg-neutral-50 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl placeholder-neutral-400 dark:placeholder-slate-500"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                      Select Appointment (Optional)
                    </label>
                    <select
                      className="w-full h-9 rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer font-medium"
                      value={editAlertAppointmentId}
                      onChange={e => setEditAlertAppointmentId(e.target.value)}
                    >
                      <option value="" className="dark:bg-slate-800">{nt.communication.selectAppt}</option>
                      {editAlertAppointmentId &&
                        !editAlertAppointments.some(
                          a => String(a.id ?? a.appointment_number) === String(editAlertAppointmentId)
                        ) && (
                          <option value={editAlertAppointmentId}>
                            Appt #{editAlertAppointmentId}
                          </option>
                        )}
                      {editAlertAppointments.map((a, idx) => {
                        const optId = String(a.id ?? a.appointment_number ?? '');
                        if (!optId) return null;
                        const apptDocName =
                          a.doctor_name ||
                          (a.doctor_id ? doctorsMap.get(String(a.doctor_id))?.name : '') ||
                          patientMap.get(Number(editingAlert.patient_id))?.doctor ||
                          'Attending Physician';
                        const formattedDoc =
                          apptDocName === 'Attending Physician'
                            ? apptDocName
                            : formatDoctorNameClean(apptDocName) || apptDocName;
                        return (
                          <option key={optId} value={optId} className="dark:bg-slate-800">
                            Appt #{optId} — {formattedDoc}
                            {formatAppointmentDateTimeLabel(a)}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Emergency Alert Message *
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Enter updated emergency alert details..."
                    value={editAlertMessage}
                    onChange={e => setEditAlertMessage(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none placeholder-neutral-400 dark:placeholder-slate-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSavingAlertEdit}
                    onClick={() => setEditingAlert(null)}
                    className="h-9 px-3.5 text-xs font-semibold rounded-xl border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {nt.common.cancel}
                  </Button>
                  <Button
                    type="submit"
                    className="h-9 flex-1 sm:flex-initial px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    disabled={isSavingAlertEdit || !editAlertMessage.trim() || (editAlertType === 'Other' && !editCustomAlertType.trim())}
                  >
                    {isSavingAlertEdit ? <Loader2 size={14} className="animate-spin" /> : <Pencil size={13} />}
                    <span>{nt.common.saveChanges}</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Emergency Alert Modal Form (POST /api/v1/nurse/emergency-alert) */}
        {showEmergencyAlertModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div
              className="fixed inset-0 bg-neutral-900/65 dark:bg-black/80 backdrop-blur-xs transition-opacity"
              onClick={() => !isSendingAlert && setShowEmergencyAlertModal(false)}
            />
            <div className="relative w-full max-w-2xl my-auto bg-white dark:bg-slate-900 border-2 border-rose-500/80 dark:border-rose-700 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/40">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs shrink-0">
                    <ShieldAlert size={20} className="animate-pulse" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm sm:text-base text-rose-950 dark:text-rose-100 flex items-center gap-2">
                      Emergency Alert to Doctor
                      <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-rose-200/80 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                        STAT Urgent
                      </span>
                    </h4>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSendingAlert}
                  onClick={() => setShowEmergencyAlertModal(false)}
                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-800 dark:hover:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <form onSubmit={handleEmergencyAlert} className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                      Select Patient *
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-rose-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 cursor-pointer font-medium"
                      value={emergencyTabPatientId}
                      onChange={e => {
                        setEmergencyTabPatientId(e.target.value);
                        setSelectedAppointmentId('');
                      }}
                      disabled={loadingPatients || activePatients.length === 0}
                    >
                      {activePatients.length === 0 ? (
                        <option value="" className="dark:bg-slate-800">
                          No active patients available
                        </option>
                      ) : (
                        activePatients.map(p => (
                          <option key={p.id} value={p.id} className="dark:bg-slate-800 text-neutral-900 dark:text-slate-100">
                            {p.name} (Patient #{p.dbId}) — {p.room}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                      Attending Doctor
                    </label>
                    <div className="relative">
                      <Stethoscope size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-rose-600 dark:text-rose-400 shrink-0 pointer-events-none" />
                      <Input
                        type="text"
                        readOnly
                        disabled
                        aria-readonly="true"
                        value={targetDoctorName}
                        placeholder={
                          resolvedSelectedAppointmentNumericId
                            ? 'Resolving doctor from appointment...'
                            : 'Auto-filled from Appointment ID'
                        }
                        className="pl-8 text-xs h-9 bg-rose-50/60 dark:bg-slate-800/80 border-rose-200 dark:border-rose-900/60 text-neutral-900 dark:text-slate-100 font-semibold rounded-xl cursor-not-allowed opacity-90"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                    Select Appointment *
                  </label>
                  <select
                    required={patientAppointments.length > 0}
                    value={selectedAppointmentId}
                    onChange={e => setSelectedAppointmentId(e.target.value)}
                    title="Select appointment"
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-rose-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium cursor-pointer"
                  >
                    <option value="" className="dark:bg-slate-800">{nt.communication.selectAppt}</option>
                    {patientAppointments.map((a, idx) => {
                      const optVal = String(a.id ?? a.appointment_number ?? '');
                      if (!optVal) return null;
                      const optDoc = getDoctorFromAppointment(a, doctorsMap) || 'Attending Physician';
                      return (
                        <option key={optVal} value={optVal} className="dark:bg-slate-800">
                          Appt #{optVal} — {optDoc}
                          {formatAppointmentDateTimeLabel(a)}
                        </option>
                      );
                    })}
                  </select>
                  {patientAppointments.length === 0 && (
                    <Input
                      type="number"
                      min="1"
                      placeholder="Enter Appointment ID..."
                      value={selectedAppointmentId}
                      onChange={e => setSelectedAppointmentId(e.target.value)}
                      required
                      className="mt-2 text-xs h-9 bg-neutral-50 dark:bg-slate-800 border-rose-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl font-mono"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                    Emergency Alert Type *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-rose-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 font-medium cursor-pointer"
                    value={abnormalActivity}
                    onChange={e => {
                      setAbnormalActivity(e.target.value);
                      if (e.target.value !== 'Other') setCustomEmergencyType('');
                    }}
                  >
                    {ABNORMAL_ACTIVITIES.map(act => (
                      <option key={act} value={act} className="dark:bg-slate-800">
                        {act}
                      </option>
                    ))}
                  </select>

                  {/* Quick Preset Emergency Tags */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {['Critical Vitals', 'SpO2 Desaturation', 'Chest Pain', 'Altered Sensorium', 'Post-Op Bleed', 'Code Blue', 'Other'].map(chip => {
                      const isActiveChip =
                        chip === 'Other'
                          ? abnormalActivity === 'Other'
                          : abnormalActivity.toLowerCase().includes(chip.toLowerCase());
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => {
                            if (chip === 'Other') {
                              setAbnormalActivity('Other');
                            } else {
                              const match = ABNORMAL_ACTIVITIES.find(a => a.toLowerCase().includes(chip.toLowerCase())) || chip;
                              setAbnormalActivity(match);
                              setCustomEmergencyType('');
                            }
                          }}
                          className={`text-[10px] px-2 py-1 rounded-lg border font-medium transition-all cursor-pointer ${
                            isActiveChip
                              ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                              : 'bg-neutral-50 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-slate-700 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-900/60'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>

                  {abnormalActivity === 'Other' && (
                    <div className="mt-2.5">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                        Specify Other Emergency Details *
                      </label>
                      <Input
                        value={customEmergencyType}
                        onChange={e => setCustomEmergencyType(e.target.value)}
                        placeholder="e.g., Acute Seizure, Severe Hypoglycemia, IV Extravasation..."
                        required
                        className="text-xs h-9 bg-neutral-50 dark:bg-slate-800 border-rose-200 dark:border-slate-700 text-neutral-900 dark:text-slate-100 rounded-xl placeholder-neutral-400 dark:placeholder-slate-500"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-rose-900 dark:text-rose-200 mb-1">
                    Bedside Observations & Acute Findings
                  </label>
                  <textarea
                    rows={3}
                    placeholder="e.g., SpO2 plunged to 82%, BP 80/50, patient unresponsive. Immediate bedside physician evaluation requested..."
                    value={emergencyNotes}
                    onChange={e => setEmergencyNotes(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-rose-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none placeholder-neutral-400 dark:placeholder-slate-500"
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSendingAlert}
                    onClick={() => setShowEmergencyAlertModal(false)}
                    className="h-9 px-4 text-xs font-semibold rounded-xl border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {nt.common.cancel}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={e => handleEmergencyAlert(e, 'Code Blue / Cardiac Arrest')}
                    disabled={isSendingAlert}
                    className="h-9 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 font-bold text-xs rounded-xl px-3.5 cursor-pointer shrink-0 flex items-center justify-center gap-1"
                    title="Immediate Code Blue Rapid Response"
                  >
                    <Zap size={13} className="text-rose-600 dark:text-rose-400" />
                    <span>{nt.communication.btnCodeBlueQuick}</span>
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSendingAlert}
                    className="h-9 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSendingAlert ? <Loader2 size={14} className="animate-spin" /> : <AlertTriangle size={14} />}
                    <span>{targetDoctorName ? `${nt.communication.btnBroadcastAlertTo} ${targetDoctorName}` : nt.communication.btnBroadcastAlert}</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Emergency Alert Confirmation Modal (DELETE /api/v1/nurse/emergency-alerts/{alert_id}) */}
        {deletingAlert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div
              className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
              onClick={() => !isDeletingAlert && setDeletingAlert(null)}
            />
            <div className="relative w-full max-w-md my-auto bg-white dark:bg-slate-900 border border-rose-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-rose-50/60 dark:bg-rose-950/30">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-2xs">
                    <Trash2 size={18} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      Delete Emergency Alert #{deletingAlert.id}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                      This action cannot be undone
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isDeletingAlert}
                  onClick={() => setDeletingAlert(null)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-4 sm:p-5 space-y-4 text-xs">
                <p className="text-neutral-700 dark:text-slate-300 leading-relaxed">
                  Are you sure you want to permanently delete emergency alert{' '}
                  <strong className="font-mono text-rose-600 dark:text-rose-400">#{deletingAlert.id}</strong>{' '}
                  for{' '}
                  <strong className="text-neutral-900 dark:text-white">
                    {patientMap.get(Number(deletingAlert.patient_id))?.name || `Patient #${deletingAlert.patient_id}`}
                  </strong>
                  ?
                </p>

                <div className="p-3 rounded-xl bg-neutral-50 dark:bg-slate-800/70 border border-neutral-200 dark:border-slate-700 space-y-1">
                  <span className="inline-flex items-center gap-1 font-bold text-[11px] text-rose-700 dark:text-rose-300">
                    <ShieldAlert size={12} />
                    {deletingAlert.emergency_type}
                  </span>
                  <p className="text-neutral-600 dark:text-slate-300 line-clamp-2 break-words">
                    {deletingAlert.message || '—'}
                  </p>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isDeletingAlert}
                    onClick={() => setDeletingAlert(null)}
                    className="h-9 px-3.5 text-xs font-semibold rounded-xl border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {nt.common.cancel}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isDeletingAlert}
                    onClick={handleConfirmDeleteEmergencyAlert}
                    className="h-9 px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    {isDeletingAlert ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={13} />}
                    <span>{nt.communication.btnDeleteAlert}</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Record Patient Clinical Update Modal Dialog */}
        {showClinicalUpdateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-neutral-900/60 dark:bg-black/75 backdrop-blur-xs transition-opacity"
              onClick={() => setShowClinicalUpdateModal(false)}
            />

            {/* Modal Dialog Content */}
            <div className="relative w-full max-w-lg my-auto bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
              {/* Modal Header */}
              <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/40">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-cyan-100 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-800 flex items-center justify-center text-cyan-700 dark:text-cyan-300 shadow-2xs">
                    <PlusCircle size={20} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-neutral-900 dark:text-white">
                      {nt.communication.recordClinicalUpdate || 'Record Patient Clinical Update'}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-slate-400">
                      Record routine clinical observations and bedside status notes
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClinicalUpdateModal(false)}
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-slate-200 hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Form */}
              <form onSubmit={handleSendPatientUpdate} className="p-4 sm:p-5 space-y-3.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Select Patient *
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                    value={modalUpdatePatientId || updateTabPatientId}
                    onChange={e => setModalUpdatePatientId(e.target.value)}
                    disabled={loadingPatients || activePatients.length === 0}
                  >
                    {activePatients.length === 0 ? (
                      <option value="" className="dark:bg-slate-800">
                        No active patients available
                      </option>
                    ) : (
                      activePatients.map(p => (
                        <option key={p.id} value={p.id} className="dark:bg-slate-800 text-neutral-900 dark:text-slate-100">
                          {p.name} (Patient #{p.dbId}) — {p.room}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                      Severity *
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                      value={severity}
                      onChange={e => setSeverity(e.target.value as any)}
                    >
                      <option value="NORMAL" className="dark:bg-slate-800">{nt.communication.severityNormalRoutine}</option>
                      <option value="WARNING" className="dark:bg-slate-800">{nt.communication.severityWarningElevated}</option>
                      <option value="CRITICAL" className="dark:bg-slate-800">{nt.communication.severityCriticalUrgent}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                      Update Type *
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 px-3 py-2 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer font-medium"
                      value={updateType}
                      onChange={e => setUpdateType(e.target.value)}
                    >
                      <option value="Status Update" className="dark:bg-slate-800">{nt.communication.typeStatusUpdate}</option>
                      <option value="Clinical Observation" className="dark:bg-slate-800">{nt.communication.typeClinicalObservation}</option>
                      <option value="Doctor Communication" className="dark:bg-slate-800">{nt.communication.typeDoctorCommunication}</option>
                      <option value="Medication Observation" className="dark:bg-slate-800">{nt.communication.typeMedicationNote}</option>
                      <option value="Post-Op Check" className="dark:bg-slate-800">{nt.communication.typePostOpCheck}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1">
                    Clinical Update Message *
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Patient status update for doctor..."
                    value={updateText}
                    onChange={e => setUpdateText(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 p-2.5 text-xs text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none placeholder-neutral-400 dark:placeholder-slate-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-neutral-100 dark:border-slate-800">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowClinicalUpdateModal(false)}
                    className="h-9 px-3.5 text-xs font-semibold rounded-xl border-neutral-200 dark:border-slate-700 text-neutral-700 dark:text-slate-300 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {nt.common.cancel}
                  </Button>
                  <Button
                    type="submit"
                    className="h-9 flex-1 sm:flex-initial px-4 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    disabled={isSendingUpdate || !updateText.trim()}
                  >
                    {isSendingUpdate ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
                    <span>{nt.communication.btnSendUpdate}</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </ResponsiveLayout>
    </AppThemeProvider>
  );
}
