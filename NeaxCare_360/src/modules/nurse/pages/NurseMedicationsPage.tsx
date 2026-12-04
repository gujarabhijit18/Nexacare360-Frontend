import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  Pill,
  AlertCircle,
  Clock,
  Search,
  FileText,
  ClipboardCheck,
  UserCheck,
  FileSpreadsheet,
  Trash2,
  Loader2,
  CheckCircle2,
  Eye,
  Download,
} from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Pagination } from '@/components/ui/Pagination';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  listPrescriptionsApi,
  getPrescriptionByIdApi,
  downloadPrescriptionApi,
  listNursePrescriptionsApi,
  createNursePrescriptionApi,
  deleteNursePrescriptionApi,
  logNurseMedicationApi,
  deleteNurseMedicationLogApi,
  listNurseMedicationLogsApi,
  getNurseMedicationLogByIdApi,
  listNurseMedicationSchedulesApi,
  listPatientsApi,
  getPatientByIdApi,
  listDoctorsApi,
  listNursesApi,
  listNursePatientsApi,
  listMedicinesApi,
  getMedicineByIdApi,
  parseNurseId,
  clearApiCache,
} from '@/api/api';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
import { useNurseTranslation } from '../i18n';
import { cn } from '@/lib/utils';
import {
  buildMedicationLogsQueryParams,
  unwrapMedicationLogDetail,
  normalizeMedicationLogRecord,
  formatMedicationLogStatus,
  matchesMedicationLogFilters,
  sortMedicationLogsDesc,
} from '../services/nurseMedicationLogRules';


interface PatientOption {
  id: number;
  name: string;
  patientCode: string;
  room: string;
}

interface DoctorOption {
  id: number;
  name: string;
  specialization?: string;
}

interface StoredMedLog {
  prescription_db_id: string | number;
  medication_id?: string;
  nurse_prescription_id?: string | number | null;
  time_of_day_slot: string;
  status: 'Administered' | 'Missed';
  nurse_name?: string;
  nurse_id?: string;
  notes?: string;
  timestamp: string;
  id?: string | number;
}

const MEDICATION_LOGS_STORAGE_KEY = 'nexacare_nurse_medication_logs_v1';

const getStoredMedLogs = (): StoredMedLog[] => {
  try {
    const raw = localStorage.getItem(MEDICATION_LOGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const getStoredMedLogsForMedication = (
  medicationId: string | undefined,
  prescriptionDbId: string | number,
  allowLegacyFallback = false
): StoredMedLog[] => {
  const all = getStoredMedLogs();
  const medStr = medicationId ? String(medicationId).trim() : '';
  const keyed = medStr ? all.filter(l => l.medication_id && String(l.medication_id) === medStr) : [];
  if (keyed.length > 0 || !allowLegacyFallback) {
    return keyed;
  }
  return all.filter(l => !l.medication_id && String(l.prescription_db_id) === String(prescriptionDbId));
};

const getStoredMedLog = (
  medicationId: string | undefined,
  timeSlot: string,
  prescriptionDbId?: string | number,
  allowLegacyFallback = false
): StoredMedLog | undefined => {
  const all = getStoredMedLogs();
  const medStr = medicationId ? String(medicationId).trim() : '';
  const slotLower = String(timeSlot || '').toLowerCase();
  if (medStr) {
    const keyedMatch = all.find(
      l =>
        l.medication_id &&
        String(l.medication_id) === medStr &&
        String(l.time_of_day_slot).toLowerCase() === slotLower
    );
    if (keyedMatch) return keyedMatch;
  }
  if (!allowLegacyFallback || prescriptionDbId === undefined) return undefined;
  return all.find(
    l =>
      !l.medication_id &&
      String(l.prescription_db_id) === String(prescriptionDbId) &&
      String(l.time_of_day_slot).toLowerCase() === slotLower
  );
};

const saveStoredMedLog = (log: StoredMedLog) => {
  try {
    const current = getStoredMedLogs();
    const logSlotLower = String(log.time_of_day_slot || '').toLowerCase();
    const logMedId = log.medication_id ? String(log.medication_id).trim() : '';
    const filtered = current.filter(l => {
      if (String(l.time_of_day_slot || '').toLowerCase() !== logSlotLower) return true;
      if (logMedId && l.medication_id) {
        return String(l.medication_id) !== logMedId;
      }
      if (!l.medication_id && String(l.prescription_db_id) === String(log.prescription_db_id)) {
        return false;
      }
      if (!logMedId && !l.medication_id) {
        return String(l.prescription_db_id) !== String(log.prescription_db_id);
      }
      return true;
    });
    filtered.push(log);
    localStorage.setItem(MEDICATION_LOGS_STORAGE_KEY, JSON.stringify(filtered));
  } catch (err) {
    console.warn('Failed to save medication log to localStorage:', err);
  }
};

const removeStoredMedLog = (
  medicationId: string | undefined,
  timeSlot: string,
  prescriptionDbId?: string | number
) => {
  try {
    const current = getStoredMedLogs();
    const slotLower = String(timeSlot || '').toLowerCase();
    const medStr = medicationId ? String(medicationId).trim() : '';
    const filtered = current.filter(l => {
      if (String(l.time_of_day_slot || '').toLowerCase() !== slotLower) return true;
      if (medStr && l.medication_id && String(l.medication_id) === medStr) return false;
      if (
        prescriptionDbId !== undefined &&
        !l.medication_id &&
        String(l.prescription_db_id) === String(prescriptionDbId)
      ) {
        return false;
      }
      if (!medStr && !l.medication_id && prescriptionDbId !== undefined) {
        return String(l.prescription_db_id) !== String(prescriptionDbId);
      }
      return true;
    });
    localStorage.setItem(MEDICATION_LOGS_STORAGE_KEY, JSON.stringify(filtered));
  } catch (err) {
    console.warn('Failed to remove medication log from localStorage:', err);
  }
};

// Helper to format a Date or ISO timestamp into local datetime-local input format (YYYY-MM-DDTHH:mm)
const toLocalDateTimeInputValue = (dateInput?: string | Date): string => {
  const d = dateInput ? new Date(dateInput) : new Date();
  const validDate = isNaN(d.getTime()) ? new Date() : d;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${validDate.getFullYear()}-${pad(validDate.getMonth() + 1)}-${pad(validDate.getDate())}T${pad(validDate.getHours())}:${pad(validDate.getMinutes())}`;
};

// Helper to format meal_timing enum/strings cleanly for display and search
const formatMealTiming = (raw?: string | null): string => {
  const val = String(raw || '').trim();
  if (!val) return '—';
  const normalized = val.toLowerCase().replace(/[\s-]+/g, '_');
  const map: Record<string, string> = {
    before_food: 'Before Food',
    before_meal: 'Before Food',
    before_meals: 'Before Food',
    after_food: 'After Food',
    after_meal: 'After Food',
    after_meals: 'After Food',
    with_food: 'With Food',
    with_meal: 'With Food',
    with_meals: 'With Food',
    empty_stomach: 'Empty Stomach',
    anytime: 'Anytime',
  };
  if (map[normalized]) return map[normalized];
  return val
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

const parseLocalDateOnly = (raw?: string | null): Date | null => {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
    return isNaN(dt.getTime()) ? null : dt;
  }
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate(), 0, 0, 0, 0);
};

const formatLocalIsoDate = (dt: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};

const formatDisplayDate = (raw?: string | null, includeYear = true): string => {
  if (!raw) return '—';
  const dt = parseLocalDateOnly(raw);
  if (!dt) return String(raw);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
};

const formatLogTimestamp = (raw?: string | null): string => {
  if (!raw) return '—';
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '—' || trimmed === 'Done') return trimmed || '—';
  const dt = new Date(trimmed);
  if (isNaN(dt.getTime())) return trimmed;
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const computePrescriptionDurationInfo = (
  startDateRaw?: string | null,
  durationValueRaw?: string | number | null,
  durationUnitRaw?: string | null,
  endDateRaw?: string | null
) => {
  const startDt = parseLocalDateOnly(startDateRaw);
  const rawDurNum = parseInt(String(durationValueRaw ?? '').replace(/\D/g, ''), 10);
  const unitLower = String(durationUnitRaw || 'days').trim().toLowerCase();
  const unitMultiplier = unitLower.includes('week') ? 7 : unitLower.includes('month') ? 30 : 1;
  const durationDaysFromValue = Number.isFinite(rawDurNum) && rawDurNum > 0 ? rawDurNum * unitMultiplier : 0;

  let endDt: Date | null = null;
  if (startDt && durationDaysFromValue > 0) {
    endDt = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate() + durationDaysFromValue, 0, 0, 0, 0);
  } else {
    endDt = parseLocalDateOnly(endDateRaw);
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const MS_PER_DAY = 86400000;

  const computedDays =
    durationDaysFromValue > 0
      ? durationDaysFromValue
      : startDt && endDt && endDt.getTime() >= startDt.getTime()
      ? Math.max(1, Math.round((endDt.getTime() - startDt.getTime()) / MS_PER_DAY))
      : 0;
  const totalDays = Math.max(1, computedDays);
  const validRange = Boolean(startDt && endDt && endDt.getTime() >= startDt.getTime());

  const isCompleted = Boolean(endDt && today.getTime() > endDt.getTime());
  const isEndsToday = Boolean(endDt && today.getTime() === endDt.getTime());
  const isUpcoming = Boolean(startDt && today.getTime() < startDt.getTime());

  const rawRemainingDays = endDt ? Math.round((endDt.getTime() - today.getTime()) / MS_PER_DAY) : 0;
  const remainingDays = Math.max(0, rawRemainingDays);

  let elapsedDays = 0;
  if (isCompleted) {
    elapsedDays = totalDays;
  } else if (startDt && today.getTime() >= startDt.getTime()) {
    elapsedDays = Math.min(totalDays, Math.max(0, Math.round((today.getTime() - startDt.getTime()) / MS_PER_DAY)));
  }

  const progressPct = isCompleted
    ? 100
    : isUpcoming
    ? 0
    : Math.min(100, Math.max(0, Math.round((elapsedDays / totalDays) * 100)));

  const displayUnit = unitLower.includes('week')
    ? rawDurNum === 1 ? 'Week' : 'Weeks'
    : unitLower.includes('month')
    ? rawDurNum === 1 ? 'Month' : 'Months'
    : totalDays === 1 ? 'Day' : 'Days';
  const durationLabel =
    Number.isFinite(rawDurNum) && rawDurNum > 0
      ? `${rawDurNum} ${displayUnit}`
      : computedDays > 0
      ? `${computedDays} ${computedDays === 1 ? 'Day' : 'Days'}`
      : '7 Days';

  return {
    startDate: startDt,
    endDate: endDt,
    startIso: startDt ? formatLocalIsoDate(startDt) : String(startDateRaw || ''),
    endIso: endDt ? formatLocalIsoDate(endDt) : String(endDateRaw || ''),
    validRange,
    totalDays,
    elapsedDays,
    remainingDays,
    progressPct,
    isCompleted,
    isEndsToday,
    isUpcoming,
    durationLabel,
  };
};

export function NurseMedicationsPage() {
  const { currentUser, currentNurseId, patients: contextPatients } = useApp();
  const { toast } = useToast();
  const { nt, t } = useNurseTranslation();

  const [availableNurses, setAvailableNurses] = useState<any[]>([]);

  const resolveActiveNurseId = useCallback((): number => {
    const authUserId = currentUser?.id ? Number(currentUser.id) : null;
    const userKey = currentUser?.id ? `nexacare_nurse_id_u_${currentUser.id}` : null;
    const userCached = userKey ? localStorage.getItem(userKey) : null;
    if (userCached && Number(userCached) > 0 && Number(userCached) < 1000000 && Number(userCached) !== authUserId && Number(userCached) !== 24) {
      return Number(userCached);
    }

    const verifiedDb =
      localStorage.getItem('nexacare_current_nurse_db_id') ||
      localStorage.getItem('nexacare_current_nurse_numeric_id');
    if (verifiedDb && Number(verifiedDb) > 0 && Number(verifiedDb) < 1000000 && Number(verifiedDb) !== authUserId && Number(verifiedDb) !== 24) {
      return Number(verifiedDb);
    }

    if (currentNurseId && Number(currentNurseId) > 0 && Number(currentNurseId) < 1000000 && Number(currentNurseId) !== authUserId && Number(currentNurseId) !== 24) {
      return Number(currentNurseId);
    }

    return 1;
  }, [currentUser, currentNurseId]);

  // Match logged-in nurse record from backend
  const loggedInNurseRecord = useMemo(() => {
    if (!availableNurses || availableNurses.length === 0) return null;
    const authUserId = currentUser?.id ? Number(currentUser.id) : null;
    return (
      availableNurses.find(n => {
        if (currentUser?.id && (String(n.user_id) === String(currentUser.id) || Number(n.user_id) === Number(currentUser.id))) return true;
        if (currentUser?.dbId && (String(n.user_id) === String(currentUser.dbId) || Number(n.user_id) === Number(currentUser.dbId))) return true;
        if (currentUser?.nurseId && (String(n.id) === String(currentUser.nurseId) || String(n.nurse_code) === String(currentUser.nurseId))) return true;
        if (currentNurseId && (String(n.id) === String(currentNurseId) || String(n.nurse_code) === String(currentNurseId))) return true;
        if (currentUser?.name && (n.full_name || n.name) && (n.full_name || n.name).trim().toLowerCase() === currentUser.name.trim().toLowerCase()) return true;
        if (currentUser?.email && n.email && n.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()) return true;
        if (currentUser?.userCode && (String(n.nurse_code) === String(currentUser.userCode) || String(n.id) === String(currentUser.userCode))) return true;
        return false;
      }) || availableNurses.find(n => n.id && Number(n.id) !== 24 && (!authUserId || Number(n.id) !== authUserId)) || null
    );
  }, [availableNurses, currentUser, currentNurseId]);

  const effectiveNurseId = useMemo(() => {
    const authUserId = currentUser?.id ? Number(currentUser.id) : null;
    if (loggedInNurseRecord?.id && Number(loggedInNurseRecord.id) !== 24 && (!authUserId || Number(loggedInNurseRecord.id) !== authUserId)) {
      return Number(loggedInNurseRecord.id);
    }
    return resolveActiveNurseId();
  }, [loggedInNurseRecord, currentUser, resolveActiveNurseId]);

  useEffect(() => {
    if (loggedInNurseRecord?.id && Number(loggedInNurseRecord.id) !== 24) {
      const authUserId = currentUser?.id ? Number(currentUser.id) : null;
      if (!authUserId || Number(loggedInNurseRecord.id) !== authUserId) {
        localStorage.setItem('nexacare_current_nurse_db_id', String(loggedInNurseRecord.id));
        localStorage.setItem('nexacare_current_nurse_numeric_id', String(loggedInNurseRecord.id));
        if (currentUser?.id) {
          localStorage.setItem(`nexacare_nurse_id_u_${currentUser.id}`, String(loggedInNurseRecord.id));
        }
      }
    }
  }, [loggedInNurseRecord, currentUser]);

  // Helper to determine if a patient record is active (not discharged, not inactive, not deceased)
  const isPatientActive = useCallback((p: any): boolean => {
    if (!p) return false;
    const status = String(p.status || p.patient_status || '').toLowerCase().trim();
    const admStatus = String(p.admission_status || p.admissionStatus || '').toLowerCase().trim();
    const dischargeDate = p.discharge_date || p.discharged_date || p.discharged_at;

    if (p.is_active === false) return false;
    if (status === 'discharged' || status === 'inactive' || status === 'deceased' || status === 'cancelled') return false;
    if (admStatus === 'discharged') return false;
    if (dischargeDate) return false;

    return true;
  }, []);

  // Backend Entities (Strictly Live from API)
  const [backendPatients, setBackendPatients] = useState<any[]>([]);
  const [assignedPatients, setAssignedPatients] = useState<any[]>([]);
  const [backendDoctors, setBackendDoctors] = useState<any[]>([]);
  const [backendMedicines, setBackendMedicines] = useState<any[]>([]);
  const [medications, setMedications] = useState<any[]>([]);
  const [apiSchedules, setApiSchedules] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<'schedule' | 'ehr' | 'logs'>('schedule');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [doctorFilter, setDoctorFilter] = useState<string>('All');
  const [discoveredDoctors, setDiscoveredDoctors] = useState<DoctorOption[]>([]);
  const [prescriptionStatusFilter, setPrescriptionStatusFilter] = useState<'All' | 'Active' | 'Completed'>('All');
  const [medicationLogs, setMedicationLogs] = useState<any[]>([]);
  const [loadingMedLogs, setLoadingMedLogs] = useState(false);
  const [logStatusFilter, setLogStatusFilter] = useState<'All' | 'Administered' | 'Missed' | 'Deleted'>('All');
  const [schedulePage, setSchedulePage] = useState(1);
  const [prescriptionPage, setPrescriptionPage] = useState(1);
  const [logHistoryPage, setLogHistoryPage] = useState(1);
  const pageSize = 20;
  const fetchSeqRef = useRef<number>(0);
  const medLogQuerySeqRef = useRef<number>(0);

  // Modals
  const [selectedMedDetail, setSelectedMedDetail] = useState<any | null>(null);
  const [selectedLogDetail, setSelectedLogDetail] = useState<any | null>(null);
  const [loadingLogDetail, setLoadingLogDetail] = useState(false);
  const [loadingPrescriptionDetail, setLoadingPrescriptionDetail] = useState(false);
  const [downloadingPrescription, setDownloadingPrescription] = useState(false);
  const [downloadingPrescriptionKey, setDownloadingPrescriptionKey] = useState<string | null>(null);

  // Table-driven Medication Log Modal State
  const [logModalData, setLogModalData] = useState<{
    prescriptionDbId: number | string;
    medicationId: string;
    source?: 'doctor' | 'nurse';
    nursePrescriptionId?: number | string | null;
    isMultiItem?: boolean;
    patientId?: number | string;
    patientName: string;
    room?: string;
    doctorId?: number | string;
    doctorName?: string;
    medicineName: string;
    dosage: string;
    frequency?: string;
    startDate?: string;
    endDate?: string;
    mealTiming?: string;
    times?: Record<string, string>;
    durationValue?: string | number;
    durationUnit?: string;
    specialInstructions?: string;
    timeSlot: string;
    availableSlots?: string[];
    status: 'Administered' | 'Missed';
    notes: string;
    timestamp: string;
  } | null>(null);
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);
  const [busyScheduleIds, setBusyScheduleIds] = useState<Record<string, boolean>>({});
  const medicationsRef = useRef<any[]>(medications);
  medicationsRef.current = medications;
  const resolvedNursePrescIdsRef = useRef<Record<string, number | string | undefined>>({});
  const pendingNursePrescCreationsRef = useRef<Record<string, Promise<number | string | null> | undefined>>({});

  // Extract list helper to safely handle arrays or wrapped backend responses
  const unwrapList = useCallback((res: any): any[] => {
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.items)) return res.data.items;
    if (Array.isArray(res.data?.data)) return res.data.data;
    if (Array.isArray(res.data?.data?.items)) return res.data.data.items;
    if (Array.isArray(res.items)) return res.items;
    if (Array.isArray(res.results)) return res.results;
    if (Array.isArray(res.result)) return res.result;
    return [];
  }, []);

  // Helper to extract a genuine patient name, ignoring placeholder strings like "Patient #246" or "Patient"
  const isPlaceholderPatientName = useCallback((name?: string | null): boolean => {
    if (!name) return true;
    const trimmed = String(name).trim();
    if (!trimmed) return true;
    return /^patient(\s*#?\d+)?$/i.test(trimmed);
  }, []);

  // Helper to detect if a value looks like a raw ID rather than a descriptive name
  const isIdLike = useCallback((val?: any): boolean => {
    if (val === undefined || val === null) return true;
    const s = String(val).trim();
    if (!s) return true;
    if (/^\d+$/.test(s)) return true; // e.g. "8", "1", "10"
    if (/^medicine\s*#?\s*\d+$/i.test(s)) return true; // e.g. "Medicine #8"
    if (/^item\s*#?\s*\d+$/i.test(s)) return true; // e.g. "Item #8"
    if (/^med(-\d+)?$/i.test(s)) return true; // e.g. "MED-008", "MED-8"
    if (/^rx(-\d+)?$/i.test(s)) return true; // e.g. "RX-001"
    if (/^prescription\s*#?\s*\d+$/i.test(s)) return true;
    return false;
  }, []);

  const getCleanPatientName = useCallback((p: any, fallbackId?: string | number): string => {
    if (!p) return fallbackId ? `Patient #${fallbackId}` : 'Patient';
    const first = (p.first_name || p.firstName || '').trim();
    const last = (p.last_name || p.lastName || '').trim();
    const fullName = first ? `${first} ${last}`.trim() : (p.name || p.full_name || p.patient_name || p.patientName || '');
    if (fullName && !isPlaceholderPatientName(fullName)) {
      return fullName.trim();
    }
    return fallbackId ? `Patient #${fallbackId}` : 'Patient';
  }, [isPlaceholderPatientName]);

  const resolvePatientNameFromRecord = useCallback((p: any): string => {
    if (!p) return '';
    const candidates = [
      p.patient_name,
      p.patientName,
      p.patient_full_name,
      p.patient?.full_name,
      p.patient?.name,
      p.patient?.first_name ? `${p.patient.first_name} ${p.patient.last_name || ''}`.trim() : '',
      p.patient_info?.name,
      p.patient_info?.full_name,
      p.patient_info?.first_name ? `${p.patient_info.first_name} ${p.patient_info.last_name || ''}`.trim() : '',
      p.appointment?.patient_name,
      p.appointment?.patientName,
      p.appointment?.patient?.name,
      p.appointment?.patient?.full_name,
      p.admission?.patient_name,
      p.admission?.patient?.name,
    ];
    for (const c of candidates) {
      if (typeof c === 'string') {
        const trimmed = c.trim();
        if (trimmed && !isPlaceholderPatientName(trimmed)) {
          return trimmed;
        }
      }
    }
    return '';
  }, [isPlaceholderPatientName]);

  // Load real backend patients, doctors, and medicines inventory
  useEffect(() => {
    let isMounted = true;
    async function loadMetadata() {
      try {
        const [nursesRes, patRes, docRes, nursePatRes, medRes] = await Promise.allSettled([
          listNursesApi({ page: 1, size: 100 }),
          listPatientsApi({ page: 1, size: 200 }),
          listDoctorsApi({ page: 1, size: 200 }),
          listNursePatientsApi(effectiveNurseId, { page: 1, size: 200 }),
          listMedicinesApi({ page: 1, size: 200 }),
        ]);

        if (!isMounted) return;

        if (nursesRes.status === 'fulfilled') {
          setAvailableNurses(unwrapList(nursesRes.value));
        }

        const rawAssignedFromNurseApi = nursePatRes.status === 'fulfilled' ? unwrapList(nursePatRes.value) : [];
        const rawHospitalPatients = patRes.status === 'fulfilled' ? unwrapList(patRes.value) : [];

        // Patients assigned to this nurse from context
        const assignedFromContext = (contextPatients || []).filter((p: any) =>
          p.isAssigned ||
          String(p.nurseId) === String(effectiveNurseId) ||
          String(p.assignedNurseId) === String(effectiveNurseId) ||
          (currentUser?.name && String(p.nurse_name || '').toLowerCase() === currentUser.name.toLowerCase())
        );

        // Patients assigned to this nurse from hospital list
        const assignedFromHospital = rawHospitalPatients.filter((p: any) =>
          Number(p.nurse_id) === Number(effectiveNurseId) ||
          String(p.assigned_nurse_id) === String(effectiveNurseId) ||
          (currentUser?.name && String(p.nurse_name || '').toLowerCase() === currentUser.name.toLowerCase())
        );

        // Merge all assigned patients for this nurse
        const mergedAssigned: any[] = [];
        const assignedSeenIds = new Set<string>();

        [...rawAssignedFromNurseApi, ...assignedFromContext, ...assignedFromHospital].forEach(p => {
          const id = String(p.id ?? p.dbId ?? p.patient_id ?? '').trim();
          if (id && !assignedSeenIds.has(id)) {
            assignedSeenIds.add(id);
            mergedAssigned.push(p);
          }
        });

        // Keep strictly ACTIVE patients of the nurse - remove all others
        const activeAssigned = mergedAssigned.filter(p => isPatientActive(p));
        const activeHospitalPatients = rawHospitalPatients.filter(p => isPatientActive(p));

        setAssignedPatients(activeAssigned);
        setBackendPatients(activeAssigned.length > 0 ? activeAssigned : activeHospitalPatients);

        if (docRes.status === 'fulfilled') {
          const docItems = unwrapList(docRes.value);
          if (docItems.length > 0) {
            setBackendDoctors(docItems);
          }
        }

        const combinedMeds: any[] = [];
        if (medRes.status === 'fulfilled') {
          const medItems = unwrapList(medRes.value);
          combinedMeds.push(...medItems);
        }
        if (combinedMeds.length > 0) {
          setBackendMedicines(prev => {
            const map = new Map<string, any>();
            prev.forEach(m => {
              const id = String(m.id ?? m.item_id ?? m.medicine_id ?? '').trim();
              if (id) map.set(id, m);
            });
            combinedMeds.forEach(m => {
              const id = String(m.id ?? m.item_id ?? m.medicine_id ?? '').trim();
              if (id) map.set(id, m);
            });
            return Array.from(map.values());
          });
        }
      } catch (err) {
        console.warn('Failed to load metadata in NurseMedicationsPage:', err);
      }
    }
    loadMetadata();
    return () => {
      isMounted = false;
    };
  }, [effectiveNurseId, unwrapList, isPatientActive, contextPatients, currentUser]);

  // Compute patient options strictly from active backend data
  const patientOptions: PatientOption[] = useMemo(() => {
    const list: PatientOption[] = [];
    const seen = new Set<string>();

    backendPatients.forEach(p => {
      if (!isPatientActive(p)) return;
      const rawId = p.id ?? p.dbId ?? p.patient_id;
      const strId = String(rawId || '').trim();
      const numId = Number(strId);
      if (strId && !seen.has(strId)) {
        seen.add(strId);
        const name = getCleanPatientName(p, strId);
        list.push({
          id: numId || (strId as any),
          name,
          patientCode: p.patient_code || (p.id ? `P-${p.id}` : `PAT-${strId}`),
          room: p.room || p.bed || p.ward || (p.bed_allocation?.bed_number ? `Bed ${p.bed_allocation.bed_number}` : 'Inpatient Ward'),
        });
      }
    });

    return list;
  }, [backendPatients, getCleanPatientName, isPatientActive]);

  // Fast map of patient ID or code to patient details strictly from backend data
  const patientMap = useMemo(() => {
    const map: Record<string, PatientOption> = {};
    patientOptions.forEach(p => {
      if (p.id !== undefined && p.id !== null) {
        map[String(p.id)] = p;
      }
      if (p.patientCode) {
        map[p.patientCode] = p;
        map[p.patientCode.toLowerCase()] = p;
      }
    });
    return map;
  }, [patientOptions]);

  // Compute doctor options strictly from backend data
  const doctorOptions: DoctorOption[] = useMemo(() => {
    const list: DoctorOption[] = [];
    const seen = new Set<number>();

    backendDoctors.forEach(d => {
      const numId = Number(d.id || d.dbId || d.doctor_id);
      if (numId && !seen.has(numId)) {
        seen.add(numId);
        const fullName = d.full_name || d.doctor_name || d.user?.full_name || d.user?.name;
        const resolvedName = d.first_name
          ? `Dr. ${d.first_name} ${d.last_name || ''}`.trim()
          : fullName
          ? (String(fullName).trim().toLowerCase().startsWith('dr.') ? String(fullName).trim() : `Dr. ${String(fullName).trim()}`)
          : (d.name?.startsWith('Dr.') ? d.name : `Dr. ${d.name || 'Staff'}`);
        list.push({
          id: numId,
          name: resolvedName,
          specialization: d.specialization || d.department_name || 'General Medicine',
        });
      }
    });

    return list;
  }, [backendDoctors]);

  const doctorFilterOptions: DoctorOption[] = useMemo(() => {
    const merged = new Map<number, DoctorOption>();
    doctorOptions.forEach(d => merged.set(d.id, d));
    discoveredDoctors.forEach(d => {
      if (d.id > 0 && !merged.has(d.id)) {
        merged.set(d.id, d);
      }
    });
    return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [doctorOptions, discoveredDoctors]);

  // Fast map of medicine ID to name strictly from backend medicines inventory
  const medicinesMap = useMemo(() => {
    const map: Record<string, string> = {};
    backendMedicines.forEach(m => {
      const name = (
        m.name ||
        m.medicine_name ||
        m.item_name ||
        m.generic_name ||
        m.genericName ||
        m.brand_name ||
        m.brandName ||
        ''
      ).trim();
      if (!name) return;

      const idsToMap = [
        m.id,
        m.item_id,
        m.itemId,
        m.medicine_id,
        m.medicineId,
        m.dbId,
        m.sku,
        m.barcode,
        m.code,
        m.medicine_code,
      ];

      idsToMap.forEach(idVal => {
        if (idVal !== undefined && idVal !== null && String(idVal).trim() !== '') {
          const strId = String(idVal).trim();
          map[strId] = name;
          map[strId.toLowerCase()] = name;
          if (/^\d+$/.test(strId)) {
            map[`MED-${strId}`] = name;
            map[`MED-${strId.padStart(3, '0')}`] = name;
          }
        }
      });
    });
    return map;
  }, [backendMedicines]);

  // Clean medicine name resolver ensuring genuine medicine names are displayed instead of raw IDs
  const getCleanMedicineName = useCallback((record: any): string => {
    if (!record) return 'Prescribed Medicine';

    const rawMedId = record.medicine_id ?? record.item_id ?? record.medicineId ?? record.itemId ?? '';
    const medIdStr = String(rawMedId || '').trim();

    const rawMedName = String(
      record.medicine_name ??
      record.medicineName ??
      record.name ??
      record.item_name ??
      record.itemName ??
      record.generic_name ??
      record.genericName ??
      ''
    ).trim();

    // 1. If medIdStr matches a genuine name in medicinesMap
    if (medIdStr && medicinesMap[medIdStr] && !isIdLike(medicinesMap[medIdStr])) {
      return medicinesMap[medIdStr];
    }

    // 2. If rawMedName itself matches a genuine name in medicinesMap (e.g. if numeric ID was stored in medicine_name)
    if (rawMedName && medicinesMap[rawMedName] && !isIdLike(medicinesMap[rawMedName])) {
      return medicinesMap[rawMedName];
    }

    // 3. If rawMedName is an actual name (not an ID-like string)
    if (rawMedName && !isIdLike(rawMedName)) {
      return rawMedName;
    }

    // 4. Try lookup by medication_id or prescription_number if available
    const medCode = String(record.medication_id || record.prescription_number || '').trim();
    if (medCode && medicinesMap[medCode] && !isIdLike(medicinesMap[medCode])) {
      return medicinesMap[medCode];
    }

    // 5. Fallback: if rawMedName is not empty and doesn't start with "Medicine #"
    if (rawMedName && !rawMedName.toLowerCase().startsWith('medicine #')) {
      return rawMedName;
    }

    return medIdStr ? `Medicine #${medIdStr}` : 'Prescribed Medicine';
  }, [medicinesMap, isIdLike]);

  // Helper to format frequency into easily understandable dosing times per day
  const formatFrequencyDetails = useCallback((freq: string) => {
    const f = String(freq || '').toLowerCase().trim();
    if (f.includes('twice') || f.includes('bd') || f.includes('12')) {
      return {
        label: 'Twice Daily (BD)',
        countBadge: '2 times / day',
        badgeCls: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      };
    }
    if (f.includes('three') || f.includes('tds') || f.includes('8') || f.includes('tid')) {
      return {
        label: 'Three Times Daily (TDS)',
        countBadge: '3 times / day',
        badgeCls: 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
      };
    }
    if (f.includes('four') || f.includes('q6h') || f.includes('qid')) {
      return {
        label: '4 Times Daily (Q6H)',
        countBadge: '4 times / day',
        badgeCls: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
      };
    }
    if (f.includes('once') || f.includes('od') || f.includes('daily') || f.includes('24')) {
      return {
        label: 'Once Daily (OD)',
        countBadge: '1 time / day',
        badgeCls: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      };
    }
    if (f.includes('prn') || f.includes('need') || f.includes('sos')) {
      return {
        label: 'As Needed (PRN)',
        countBadge: 'PRN (As Needed)',
        badgeCls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    }
    if (f.includes('week')) {
      return {
        label: 'Weekly',
        countBadge: '1 time / week',
        badgeCls: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800',
      };
    }
    return {
      label: freq || 'Once Daily',
      countBadge: '1 time / day',
      badgeCls: 'bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-300 border-neutral-200 dark:border-slate-700',
    };
  }, []);

  // Generate scheduled dose records from active prescriptions
  const generateScheduleFromPrescriptions = useCallback((prescList: any[], rawSchedules: any[] = []) => {
    const schedules: any[] = [];
    const usedSchedIds = new Set<string>();
    const isActiveLog = (l: any) =>
      Boolean(l) &&
      !l.cancelled_at &&
      !l.is_deleted &&
      !['cancelled', 'canceled', 'deleted'].includes(String(l.status || '').trim().toLowerCase());

    prescList.forEach((p, pIdx) => {
      const prescId = p.id || pIdx + 1;
      const medCode = String(p.medication_id || `MED-${String(prescId).padStart(3, '0')}-${pIdx + 1}`);
      const isMultiItem = Boolean(
        p.is_multi_item ||
          (p.source !== 'nurse' && Array.isArray(p.prescription_items) && p.prescription_items.length > 1)
      );
      const allowLegacyFallback = !isMultiItem;
      const patId = p.patient_id;
      const patIdStr = String(patId || '').trim();
      const matchedFromMap = patIdStr ? patientMap[patIdStr] : null;
      const matchedFromOptions = patIdStr
        ? patientOptions.find(opt => String(opt.id) === patIdStr || String(opt.patientCode) === patIdStr)
        : null;
      const prescCandidate = resolvePatientNameFromRecord(p);
      const isPlaceholderPresc = isPlaceholderPatientName(p.patient_name);
      const patName =
        (matchedFromMap && !isPlaceholderPatientName(matchedFromMap.name) ? matchedFromMap.name : '') ||
        (matchedFromOptions && !isPlaceholderPatientName(matchedFromOptions.name) ? matchedFromOptions.name : '') ||
        prescCandidate ||
        (!isPlaceholderPresc && p.patient_name
          ? p.patient_name
          : (matchedFromMap?.name || matchedFromOptions?.name || (patId ? `Patient #${patId}` : 'Patient')));
      const patRoom = matchedFromMap?.room || matchedFromOptions?.room || p.room || 'Inpatient Ward';

      // Determine time slots
      let slots: string[] = Array.isArray(p.time_of_day) && p.time_of_day.length > 0 ? p.time_of_day : [];
      if (slots.length === 0) {
        const freqLower = String(p.frequency || '').toLowerCase();
        if (freqLower.includes('twice') || freqLower.includes('12') || freqLower.includes('bd')) {
          slots = ['Morning', 'Night'];
        } else if (freqLower.includes('three') || freqLower.includes('8') || freqLower.includes('tds')) {
          slots = ['Morning', 'Afternoon', 'Night'];
        } else if (freqLower.includes('four') || freqLower.includes('6') || freqLower.includes('q6h')) {
          slots = ['Morning', 'Afternoon', 'Evening', 'Night'];
        } else if (freqLower.includes('need') || freqLower.includes('prn')) {
          slots = ['As Needed'];
        } else {
          slots = ['Morning'];
        }
      }

      const defaultTimes: Record<string, string> = {
        Morning: '08:00 AM',
        Afternoon: '01:00 PM',
        Evening: '05:00 PM',
        Night: '08:00 PM',
        Bedtime: '10:00 PM',
        'As Needed': 'PRN',
      };

      slots.forEach((slot, sIdx) => {
        const schedTime = p.times?.[slot] || defaultTimes[slot] || '09:00 AM';
        const baseSchedId = `sched-${prescId}-${medCode}-${slot.toLowerCase()}`;
        const schedId = usedSchedIds.has(baseSchedId) ? `${baseSchedId}-${pIdx}` : baseSchedId;
        usedSchedIds.add(schedId);

        // Look for matching log from multiple sources scoped strictly to this medication item:
        // 1. Prescription logs attached to the record
        // 2. Persistent logs stored in localStorage (keyed by medication_id)
        // 3. Raw medication schedules from backend API
        const logFromPrescription = Array.isArray(p.logs)
          ? p.logs.find(
              (l: any) =>
                isActiveLog(l) &&
                String(l.time_of_day_slot || '').toLowerCase() === slot.toLowerCase()
            )
          : null;

        const logFromStored = getStoredMedLog(medCode, slot, prescId, allowLegacyFallback);

        const logFromSchedule = (rawSchedules || []).find((s: any) => {
          if (!isActiveLog(s)) return false;
          const slotMatch = String(s.time_of_day_slot || s.timeSlot || '').toLowerCase() === slot.toLowerCase();
          if (!slotMatch) return false;
          if (s.medication_id && String(s.medication_id) === String(medCode)) return true;
          if (p.nurse_prescription_id && String(s.prescription_db_id || s.prescription_id) === String(p.nurse_prescription_id)) return true;
          if (!isMultiItem && String(s.prescription_db_id || s.prescription_id) === String(prescId)) return true;
          return false;
        });

        const matchingLog = logFromPrescription || logFromStored || logFromSchedule;

        const rawStatus = String(matchingLog?.status || '').toLowerCase();
        const isGiven = rawStatus === 'administered' || rawStatus === 'given';
        const isMissed = rawStatus === 'missed';

        const rawTimestamp =
          matchingLog?.timestamp ||
          matchingLog?.administered_at ||
          matchingLog?.administered_time ||
          matchingLog?.created_at ||
          '';

        const formatAdministeredTimestamp = (ts?: string) => {
          if (!ts) return isGiven ? 'Done' : '—';
          const d = new Date(ts);
          if (isNaN(d.getTime())) return String(ts);
          return d.toLocaleString([], {
            month: 'short',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          });
        };

        schedules.push({
          id: schedId,
          admin_id: `ADM-${medCode}-${sIdx + 1}`,
          medication_id: medCode,
          prescription_db_id: prescId,
          source: p.source || 'doctor',
          nurse_prescription_id: p.nurse_prescription_id ?? (p.source === 'nurse' ? prescId : null),
          is_multi_item: isMultiItem,
          doctor_id: matchingLog?.doctor_id ?? p.doctor_id,
          doctor_name:
            matchingLog?.doctor_name ||
            p.doctor_name ||
            ((matchingLog?.doctor_id ?? p.doctor_id)
              ? doctorOptions.find(d => d.id === Number(matchingLog?.doctor_id ?? p.doctor_id))?.name
              : '') ||
            '—',
          start_date: p.start_date,
          end_date: p.end_date,
          time_of_day: p.time_of_day,
          times: p.times,
          duration_value: p.duration_value,
          duration_unit: p.duration_unit,
          time_of_day_slot: slot,
          patient_id: patId,
          patientName: patName,
          room: patRoom,
          medicine_id: p.medicine_id,
          medicine_name: getCleanMedicineName(p),
          dosage: p.dosage,
          frequency: p.frequency || 'Once Daily',
          scheduledTime: schedTime,
          nurse_name: matchingLog?.nurse_name || (isGiven ? (currentUser?.name || 'Duty Nurse') : '—'),
          nurse_id: matchingLog?.nurse_id || (isGiven ? 'NUR' : '—'),
          administered_time: formatAdministeredTimestamp(rawTimestamp),
          raw_timestamp: rawTimestamp || undefined,
          notes: matchingLog?.notes || '',
          status: isGiven ? 'Administered' : isMissed ? 'Missed' : 'Due',
          is_assigned: Boolean(p.is_assigned),
          log_id: matchingLog?.id || matchingLog?.log_id,
          special_instructions: p.special_instructions,
          meal_timing: matchingLog?.meal_timing || p.meal_timing || '',
        });
      });
    });

    return schedules;
  }, [patientOptions, patientMap, doctorOptions, currentUser, resolvePatientNameFromRecord, isPlaceholderPatientName, medicinesMap, getCleanMedicineName]);

  // Main fetch function strictly retrieving all records from the backend (including Swagger doctor_id filter)
  const fetchPrescriptionsAndSchedules = useCallback(async () => {
    const reqId = ++fetchSeqRef.current;
    setLoading(true);
    try {
      clearApiCache('/pharmacy/prescriptions');
      clearApiCache('/prescriptions');
      clearApiCache('/nurses/prescriptions');
      clearApiCache('/nurses/medication-logs');

      const doctorPrescParams: Record<string, any> = { page: 1, size: 200 };
      const selectedDoctorIdNum = doctorFilter !== 'All' ? Number(doctorFilter) : NaN;
      if (Number.isInteger(selectedDoctorIdNum) && selectedDoctorIdNum > 0) {
        doctorPrescParams.doctor_id = selectedDoctorIdNum;
      }

      const [nursePatRes, nursePrescRes, doctorPrescRes, schedRes, medLogsRes] = await Promise.allSettled([
        listNursePatientsApi(effectiveNurseId, { page: 1, size: 200 }),
        listNursePrescriptionsApi(),
        listPrescriptionsApi(doctorPrescParams),
        listNurseMedicationSchedulesApi(),
        listNurseMedicationLogsApi(),
      ]);

      if (reqId !== fetchSeqRef.current) return;

      const collectedDoctors = new Map<number, DoctorOption>();

      const assignedPatientIds = new Set<string>();
      const assignedPatientCodes = new Set<string>();
      const assignedPatientNames = new Set<string>();

      // Active assigned patients from nursePatRes
      if (nursePatRes.status === 'fulfilled') {
        const rawAssigned = unwrapList(nursePatRes.value);
        rawAssigned.forEach((p: any) => {
          if (!isPatientActive(p)) return;
          const id = String(p.id ?? p.dbId ?? p.patient_id ?? '').trim();
          if (id) assignedPatientIds.add(id);
          const code = String(p.patient_code || p.patientCode || '').trim().toLowerCase();
          if (code) assignedPatientCodes.add(code);
          const name = String(p.name || p.full_name || `${p.first_name || ''} ${p.last_name || ''}`).trim().toLowerCase();
          if (name && !isPlaceholderPatientName(name)) assignedPatientNames.add(name);
        });
      }

      // Also include assigned patients from assignedPatients state and contextPatients
      [...assignedPatients, ...(contextPatients || [])].forEach((p: any) => {
        const isAssignedToThisNurse =
          p.isAssigned ||
          String(p.nurseId) === String(effectiveNurseId) ||
          String(p.assignedNurseId) === String(effectiveNurseId) ||
          (currentUser?.name && String(p.nurse_name || '').toLowerCase() === currentUser.name.toLowerCase());
        if (isAssignedToThisNurse && isPatientActive(p)) {
          const id = String(p.id ?? p.dbId ?? p.patient_id ?? '').trim();
          if (id) assignedPatientIds.add(id);
          const code = String(p.patient_code || p.patientCode || '').trim().toLowerCase();
          if (code) assignedPatientCodes.add(code);
          const name = String(p.name || p.full_name || `${p.first_name || ''} ${p.last_name || ''}`).trim().toLowerCase();
          if (name && !isPlaceholderPatientName(name)) assignedPatientNames.add(name);
        }
      });

      let parsedPrescriptions: any[] = [];
      const seenKeys = new Set<string>();
      const freshResolvedIds: Record<string, number | string> = {};

      const isActiveMedLog = (l: any) =>
        Boolean(l) &&
        !l.cancelled_at &&
        !l.is_deleted &&
        !['cancelled', 'canceled', 'deleted'].includes(String(l.status || '').trim().toLowerCase());

      // Index real medication logs from GET /api/v1/nurses/medication-logs by prescription_id
      const medLogsByPrescId = new Map<string, any[]>();
      if (medLogsRes.status === 'fulfilled') {
        const rawMedLogs = unwrapList(medLogsRes.value);
        setMedicationLogs(sortMedicationLogsDesc(rawMedLogs.map(normalizeMedicationLogRecord)));
        rawMedLogs.forEach((log: any) => {
          if (!isActiveMedLog(log)) return;
          const pKey = String(log.prescription_id ?? log.prescription_db_id ?? '').trim();
          if (!pKey) return;
          const bucket = medLogsByPrescId.get(pKey) || [];
          bucket.push(log);
          medLogsByPrescId.set(pKey, bucket);
        });
      }

      const normalizeMedKey = (patIdVal: any, medNameVal: string) =>
        `${String(patIdVal || '').trim()}::${String(medNameVal || '')
          .replace(/\s+/g, ' ')
          .trim()
          .toLowerCase()}`;

      const resolveRecordPatId = (record: any): number | string => {
        const rawPatId = record.patient_id ?? record.patientId ?? record.patient?.id;
        let patId: number | string =
          rawPatId !== undefined && rawPatId !== null && String(rawPatId).trim() !== '' && !isNaN(Number(rawPatId))
            ? Number(rawPatId)
            : '';
        const patIdStr = String(patId || '').trim();
        const patNameRaw = resolvePatientNameFromRecord(record);
        const matchedPat =
          (patIdStr ? (patientMap[patIdStr] || patientOptions.find(opt => String(opt.id) === patIdStr)) : null) ||
          (patNameRaw
            ? patientOptions.find(opt => opt.name.toLowerCase().trim() === String(patNameRaw).toLowerCase().trim())
            : null);
        if (matchedPat) patId = matchedPat.id;
        return patId;
      };

      const resolveRecordMedName = (record: any): string => {
        const rawMedId = record.medicine_id ?? record.medicineId ?? record.item_id ?? record.itemId ?? '';
        const medIdStr = String(rawMedId || '').trim();
        const rawNameCandidate =
          record.medicine_name ||
          record.medicineName ||
          record.name ||
          record.item_name ||
          record.itemName ||
          record.generic_name ||
          record.genericName;
        return (
          (medIdStr && medicinesMap[medIdStr] && !isIdLike(medicinesMap[medIdStr]) ? medicinesMap[medIdStr] : '') ||
          (rawNameCandidate && !isIdLike(rawNameCandidate) ? String(rawNameCandidate).trim() : '') ||
          (rawNameCandidate && medicinesMap[String(rawNameCandidate).trim()] && !isIdLike(medicinesMap[String(rawNameCandidate).trim()])
            ? medicinesMap[String(rawNameCandidate).trim()]
            : '') ||
          ''
        );
      };

      // Pre-index nurse prescriptions (/api/v1/nurses/prescriptions) so doctor items link to valid nurse prescription IDs
      const rawNursePrescsList = nursePrescRes.status === 'fulfilled' ? unwrapList(nursePrescRes.value) : [];
      const nursePrescBuckets = new Map<string, any[]>();
      const matchedNursePrescIds = new Set<string>();
      rawNursePrescsList.forEach((np: any) => {
        const npId = np.id ?? np.prescription_id;
        if (npId === undefined || npId === null) return;
        const npPatId = resolveRecordPatId(np);
        const npMedName = resolveRecordMedName(np);
        if (!npPatId || !npMedName) return;
        const bucketKey = normalizeMedKey(npPatId, npMedName);
        const bucket = nursePrescBuckets.get(bucketKey) || [];
        bucket.push({ ...np, _resolvedId: npId, _resolvedMedName: npMedName });
        nursePrescBuckets.set(bucketKey, bucket);
      });

      // 1. Process Doctor Prescriptions from Swagger API (/api/v1/pharmacy/prescriptions)
      if (doctorPrescRes.status === 'fulfilled') {
        const rawDoctorPrescs = unwrapList(doctorPrescRes.value);
        rawDoctorPrescs.forEach((p: any, pIdx: number) => {
          const pId = p.id ?? p.prescription_id ?? pIdx + 1;
          const prescNumber = p.prescription_number || `RX-${String(pId).padStart(3, '0')}`;

          // Cleanly resolve patient ID & name
          const rawPatId = p.patient_id ?? p.patientId ?? p.patient?.id;
          let patId: number | string =
            rawPatId !== undefined && rawPatId !== null && String(rawPatId).trim() !== '' && !isNaN(Number(rawPatId))
              ? Number(rawPatId)
              : '';

          const patIdStr = String(patId || '').trim();
          const patNameRaw = resolvePatientNameFromRecord(p);
          const matchedPat =
            (patIdStr ? (patientMap[patIdStr] || patientOptions.find(opt => String(opt.id) === patIdStr)) : null) ||
            (patNameRaw
              ? patientOptions.find(opt => opt.name.toLowerCase().trim() === String(patNameRaw).toLowerCase().trim())
              : null);

          if (matchedPat) {
            patId = matchedPat.id;
          }

          // Check if this prescription belongs to an assigned patient of this nurse
          const patNameLower = String(patNameRaw || matchedPat?.name || p.patient_name || '').trim().toLowerCase();
          const patCodeLower = String(matchedPat?.patientCode || p.patient_code || '').trim().toLowerCase();
          const isRecordForActiveNursePatient =
            (patIdStr && assignedPatientIds.has(patIdStr)) ||
            (patCodeLower && assignedPatientCodes.has(patCodeLower)) ||
            (patNameLower && assignedPatientNames.has(patNameLower)) ||
            (matchedPat && assignedPatientIds.has(String(matchedPat.id))) ||
            (p.nurse_id && Number(p.nurse_id) === Number(effectiveNurseId)) ||
            (p.nurseId && Number(p.nurseId) === Number(effectiveNurseId)) ||
            (currentUser?.name && p.nurse_name && String(p.nurse_name).trim().toLowerCase() === currentUser.name.trim().toLowerCase());
          const isAssigned = Boolean(isRecordForActiveNursePatient);

          if (matchedPat && !isPatientActive(matchedPat)) {
            return;
          }

          if (
            p.patient_is_active === false ||
            p.is_patient_active === false ||
            p.patient?.is_active === false ||
            String(p.patient_status || p.patient?.status || '').toLowerCase() === 'discharged' ||
            String(p.patient_status || p.patient?.status || '').toLowerCase() === 'inactive' ||
            String(p.patient_status || p.patient?.status || '').toLowerCase() === 'deceased'
          ) {
            return;
          }

          const patName =
            (matchedPat && !isPlaceholderPatientName(matchedPat.name) ? matchedPat.name : '') ||
            patNameRaw ||
            matchedPat?.name ||
            (patId ? `Patient #${patId}` : 'Patient');
          const roomName = matchedPat?.room || p.room || 'Inpatient Ward';

          // Cleanly resolve doctor ID & name
          const rawDocId = p.doctor_id ?? p.doctorId ?? p.doctor?.id;
          let docId: number | string =
            rawDocId !== undefined && rawDocId !== null && String(rawDocId).trim() !== '' && !isNaN(Number(rawDocId))
              ? Number(rawDocId)
              : '';
          const docNameRaw = p.doctor_name || p.doctor?.name || '';
          const matchedDoc =
            (docId ? doctorOptions.find(d => d.id === Number(docId)) : null) ||
            (docNameRaw
              ? doctorOptions.find(d => d.name.toLowerCase().trim() === String(docNameRaw).toLowerCase().trim())
              : null);

          if (matchedDoc) {
            docId = matchedDoc.id;
          }
          const docName = docNameRaw || matchedDoc?.name || (docId ? `Dr. #${docId}` : 'Physician');

          const rawPrescStatus = String(p.prescription_status || p.status || p.state || '').trim();
          const hasExplicitPrescStatus =
            p.prescription_status !== undefined &&
            p.prescription_status !== null &&
            String(p.prescription_status).trim() !== '';
          const prescStatusLower = String(p.prescription_status || '').trim().toLowerCase();
          const isExplicitPrescCompleted = hasExplicitPrescStatus
            ? (['completed', 'complete', 'stopped', 'discontinued', 'inactive', 'cancelled'].includes(prescStatusLower) ||
               prescStatusLower.includes('complet') ||
               prescStatusLower.includes('stop') ||
               prescStatusLower.includes('discontinu'))
            : (p.is_active === false ||
               ['completed', 'complete', 'stopped', 'discontinued', 'inactive', 'cancelled'].includes(
                 String(p.status || p.state || '').trim().toLowerCase()
               ));

          const prescItems: any[] = Array.isArray(p.items) && p.items.length > 0 ? p.items : [p];
          const isMulti = prescItems.length > 1;

          prescItems.forEach((item: any, itemIdx: number) => {
            const itemKey = `${pId}-${item.medicine_id || item.id || itemIdx}`;
            const docSeenKey = `doc-${itemKey}`;
            if (seenKeys.has(docSeenKey)) return;
            seenKeys.add(docSeenKey);

            const rawMedId = item.medicine_id ?? item.medicineId ?? item.item_id ?? item.itemId ?? p.medicine_id ?? p.item_id ?? '';
            const medIdStr = String(rawMedId || '').trim();

            const rawNameCandidate =
              item.medicine_name ||
              item.medicineName ||
              item.name ||
              item.item_name ||
              item.itemName ||
              item.generic_name ||
              item.genericName ||
              item.medicine?.name ||
              item.item?.name ||
              (prescItems.length === 1 ? (p.medicine_name || p.medicineName || p.name || p.item_name || p.generic_name) : '');

            const resolvedMedName =
              (medIdStr && medicinesMap[medIdStr] && !isIdLike(medicinesMap[medIdStr]) ? medicinesMap[medIdStr] : '') ||
              (rawNameCandidate && !isIdLike(rawNameCandidate) ? String(rawNameCandidate).trim() : '') ||
              (rawNameCandidate && medicinesMap[String(rawNameCandidate).trim()] && !isIdLike(medicinesMap[String(rawNameCandidate).trim()]) ? medicinesMap[String(rawNameCandidate).trim()] : '');

            const medName = resolvedMedName || (medIdStr ? `Medicine #${medIdStr}` : 'Prescribed Medicine');

            const baseMedCode = isMulti
              ? `${prescNumber}-${itemIdx + 1}`
              : prescNumber;
            const medCode = !seenKeys.has(`code-${baseMedCode}`)
              ? baseMedCode
              : `${baseMedCode}-p${pId}-${itemIdx + 1}`;
            seenKeys.add(`code-${medCode}`);

            const bucket = nursePrescBuckets.get(normalizeMedKey(patId, medName)) || [];
            const itemDosageLower = String(item.dosage || p.dosage || '').trim().toLowerCase();
            const matchedNurseEntry =
              bucket.find(
                cand =>
                  !matchedNursePrescIds.has(String(cand._resolvedId)) &&
                  itemDosageLower &&
                  String(cand.dosage || '').trim().toLowerCase() === itemDosageLower
              ) || bucket.find(cand => !matchedNursePrescIds.has(String(cand._resolvedId)));
            const linkedNursePrescId = matchedNurseEntry?._resolvedId ?? null;
            if (linkedNursePrescId !== null && linkedNursePrescId !== undefined) {
              matchedNursePrescIds.add(String(linkedNursePrescId));
              freshResolvedIds[medCode] = linkedNursePrescId;
            }

            const rawItemPrescStatus = String(item.prescription_status || item.status || rawPrescStatus || '').trim();
            const rawItemPrescLower = rawItemPrescStatus.toLowerCase();
            const itemMarkedInactive =
              isExplicitPrescCompleted ||
              rawItemPrescLower.includes('stop') ||
              rawItemPrescLower.includes('discontinu') ||
              rawItemPrescLower.includes('complet') ||
              rawItemPrescLower === 'inactive' ||
              rawItemPrescLower === 'cancelled';

            const rawStartInput =
              item.start_date ||
              item.startDate ||
              p.start_date ||
              p.startDate ||
              matchedNurseEntry?.start_date ||
              p.created_at;
            const parsedStartDt = parseLocalDateOnly(rawStartInput) || new Date();
            const startDate = formatLocalIsoDate(parsedStartDt);

            const durationVal = String(item.duration_days ?? p.duration_value ?? p.duration ?? matchedNurseEntry?.duration_value ?? '7');
            const durationUnit = String(item.duration_unit || p.duration_unit || matchedNurseEntry?.duration_unit || 'Days');
            const durationInfo = computePrescriptionDurationInfo(
              startDate,
              durationVal,
              durationUnit,
              item.end_date || p.end_date || matchedNurseEntry?.end_date
            );
            const endDate = durationInfo.endIso || startDate;

            const normalizedPrescStatus: 'Active' | 'Completed' =
              itemMarkedInactive || durationInfo.isCompleted ? 'Completed' : 'Active';

            const inactive_reason =
              p.inactive_reason ||
              p.stopped_reason ||
              (normalizedPrescStatus === 'Completed'
                ? (rawItemPrescLower.includes('stop') || rawItemPrescLower.includes('discontinu') ? 'Stopped by Doctor' : 'Completed Dosage')
                : '');
            const dosage_status =
              normalizedPrescStatus === 'Completed'
                ? (rawItemPrescLower.includes('stop') || rawItemPrescLower.includes('discontinu') ? 'Stopped by Doctor' : 'Completed Dosage')
                : 'Active';

            const rawTimeOfDay = item.time_of_day || p.time_of_day;
            const timeOfDayArr = Array.isArray(rawTimeOfDay) && rawTimeOfDay.length > 0
              ? rawTimeOfDay
              : (rawTimeOfDay ? [rawTimeOfDay] : []);

            parsedPrescriptions.push({
              id: pId,
              medication_id: medCode,
              prescription_number: prescNumber,
              source: 'doctor',
              nurse_prescription_id: linkedNursePrescId,
              prescription_item_id: item.id ?? null,
              is_multi_item: isMulti,
              patient_id: patId,
              patient_name: patName,
              room: roomName,
              doctor_id: docId || 1,
              doctor_name: docName,
              medicine_id: medIdStr,
              medicine_name: medName,
              dosage: item.dosage || p.dosage || 'Standard dose',
              frequency: item.frequency || p.frequency || 'Once Daily',
              start_date: startDate,
              end_date: endDate,
              meal_timing: item.meal_timing || p.meal_timing || matchedNurseEntry?.meal_timing || 'after_food',
              time_of_day: timeOfDayArr.length > 0 ? timeOfDayArr : ['Morning'],
              times: p.times || { Morning: '08:00 AM' },
              duration_value: durationVal,
              duration_unit: 'Days',
              special_instructions: item.instructions || p.instructions || p.special_instructions || '',
              logs: (() => {
                const localLogs = getStoredMedLogsForMedication(medCode, pId, !isMulti);
                const docLevelLogs = Array.isArray(p.logs)
                  ? p.logs.filter((l: any) => {
                      if (!isActiveMedLog(l)) return false;
                      if (!isMulti) return true;
                      if (l.medication_id && String(l.medication_id) === String(medCode)) return true;
                      if (l.medicine_name && String(l.medicine_name).trim().toLowerCase() === medName.trim().toLowerCase()) return true;
                      return false;
                    })
                  : [];
                const itemLevelLogs = Array.isArray(item.logs) ? item.logs.filter(isActiveMedLog) : [];
                const embeddedNurseLogs = Array.isArray(matchedNurseEntry?.logs)
                  ? matchedNurseEntry.logs.filter(isActiveMedLog)
                  : [];
                const apiNurseLogs =
                  linkedNursePrescId !== null && linkedNursePrescId !== undefined
                    ? (medLogsByPrescId.get(String(linkedNursePrescId)) || [])
                    : [];
                const mergedLogsMap = new Map<string, any>();
                localLogs.forEach(l => {
                  if (l.time_of_day_slot) mergedLogsMap.set(l.time_of_day_slot.toLowerCase(), l);
                });
                [...docLevelLogs, ...itemLevelLogs, ...embeddedNurseLogs, ...apiNurseLogs].forEach((l: any) => {
                  if (l.time_of_day_slot) mergedLogsMap.set(String(l.time_of_day_slot).toLowerCase(), l);
                });
                return Array.from(mergedLogsMap.values());
              })(),
              prescription_status: normalizedPrescStatus,
              status: normalizedPrescStatus,
              is_active: normalizedPrescStatus === 'Active',
              is_assigned: Boolean(isAssigned),
              dosage_status,
              inactive_reason,
              appointment_id: p.appointment_id ?? p.appointmentId ?? null,
              pharmacy_status: p.status || '',
              created_at: p.created_at || '',
              dispensed_at: p.dispensed_at || null,
              prescription_items: Array.isArray(p.items) ? p.items : [],
            });
          });
        });
      }

      // 2. Process genuine Nurse Prescriptions from backend (/api/v1/nurses/prescriptions)
      if (nursePrescRes.status === 'fulfilled') {
        rawNursePrescsList.forEach((p: any, idx: number) => {
          const id = p.id ?? p.prescription_id ?? p.medication_id ?? idx + 1;
          if (matchedNursePrescIds.has(String(id))) {
            return;
          }
          const key = `nurse-${id}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);

            // Cleanly resolve patient ID & name to avoid "ID: NaN"
            const rawPatId = p.patient_id ?? p.patientId ?? p.patient?.id;
            let patId: number | string =
              rawPatId !== undefined && rawPatId !== null && String(rawPatId).trim() !== '' && !isNaN(Number(rawPatId))
                ? Number(rawPatId)
                : '';

            const patIdStr = String(patId || '').trim();
            const patNameRaw = resolvePatientNameFromRecord(p);
            const matchedPat =
              (patIdStr ? (patientMap[patIdStr] || patientOptions.find(opt => String(opt.id) === patIdStr)) : null) ||
              (patNameRaw
                ? patientOptions.find(opt => opt.name.toLowerCase().trim() === String(patNameRaw).toLowerCase().trim())
                : null);

            if (matchedPat) {
              patId = matchedPat.id;
            }

            // Check if this prescription belongs to an assigned patient of this nurse
            const patNameLower = String(patNameRaw || matchedPat?.name || p.patient_name || '').trim().toLowerCase();
            const patCodeLower = String(matchedPat?.patientCode || p.patient_code || '').trim().toLowerCase();
            const isRecordForActiveNursePatient =
              (patIdStr && assignedPatientIds.has(patIdStr)) ||
              (patCodeLower && assignedPatientCodes.has(patCodeLower)) ||
              (patNameLower && assignedPatientNames.has(patNameLower)) ||
              (matchedPat && assignedPatientIds.has(String(matchedPat.id))) ||
              (p.nurse_id && Number(p.nurse_id) === Number(effectiveNurseId)) ||
              (p.nurseId && Number(p.nurseId) === Number(effectiveNurseId)) ||
              (currentUser?.name && p.nurse_name && String(p.nurse_name).trim().toLowerCase() === currentUser.name.trim().toLowerCase());
            const isAssigned = Boolean(isRecordForActiveNursePatient);

            if (matchedPat && !isPatientActive(matchedPat)) {
              return;
            }

            if (
              p.patient_is_active === false ||
              p.is_patient_active === false ||
              p.patient?.is_active === false ||
              String(p.patient_status || p.patient?.status || '').toLowerCase() === 'discharged' ||
              String(p.patient_status || p.patient?.status || '').toLowerCase() === 'inactive' ||
              String(p.patient_status || p.patient?.status || '').toLowerCase() === 'deceased'
            ) {
              return;
            }

            const patName =
              (matchedPat && !isPlaceholderPatientName(matchedPat.name) ? matchedPat.name : '') ||
              patNameRaw ||
              matchedPat?.name ||
              (patId ? `Patient #${patId}` : 'Patient');
            const roomName = matchedPat?.room || p.room || 'Inpatient Ward';

            // Cleanly resolve doctor ID & name
            const rawDocId = p.doctor_id ?? p.doctorId ?? p.doctor?.id;
            let docId: number | string =
              rawDocId !== undefined && rawDocId !== null && String(rawDocId).trim() !== '' && !isNaN(Number(rawDocId))
                ? Number(rawDocId)
                : '';
            const docNameRaw = p.doctor_name || p.doctor?.name || '';
            const matchedDoc =
              (docId ? doctorOptions.find(d => d.id === Number(docId)) : null) ||
              (docNameRaw
                ? doctorOptions.find(d => d.name.toLowerCase().trim() === String(docNameRaw).toLowerCase().trim())
                : null);

            if (matchedDoc) {
              docId = matchedDoc.id;
            }
            const docName = docNameRaw || matchedDoc?.name || (docId ? `Dr. #${docId}` : 'Physician');

            const rawMedId = p.medicine_id ?? p.medicineId ?? p.item_id ?? p.itemId ?? '';
            const medIdStr = String(rawMedId || '').trim();

            const rawNameCandidate =
              p.medicine_name ||
              p.medicineName ||
              p.name ||
              p.item_name ||
              p.itemName ||
              p.generic_name ||
              p.genericName;

            const resolvedMedName =
              (medIdStr && medicinesMap[medIdStr] && !isIdLike(medicinesMap[medIdStr]) ? medicinesMap[medIdStr] : '') ||
              (rawNameCandidate && !isIdLike(rawNameCandidate) ? String(rawNameCandidate).trim() : '') ||
              (rawNameCandidate && medicinesMap[String(rawNameCandidate).trim()] && !isIdLike(medicinesMap[String(rawNameCandidate).trim()]) ? medicinesMap[String(rawNameCandidate).trim()] : '');

            const medName = resolvedMedName || (medIdStr ? `Medicine #${medIdStr}` : 'Prescribed Medicine');

            const baseMedCode = p.medication_id || `MED-${String(id).padStart(3, '0')}`;
            const medCode = !seenKeys.has(`code-${baseMedCode}`)
              ? baseMedCode
              : `${baseMedCode}-n${id}-${idx + 1}`;
            seenKeys.add(`code-${medCode}`);
            freshResolvedIds[medCode] = id;

            const rawPrescField = String(p.prescription_status || '').trim();
            const hasExplicitPresc = rawPrescField !== '';
            const rawStatus = String(hasExplicitPresc ? rawPrescField : (p.status || p.dosage_status || '')).trim();
            const rawStatusLower = rawStatus.toLowerCase();
            const isExplicitInactive = hasExplicitPresc
              ? (['completed', 'complete', 'stopped', 'discontinued', 'inactive', 'cancelled'].includes(rawStatusLower) ||
                 rawStatusLower.includes('complet') ||
                 rawStatusLower.includes('stop') ||
                 rawStatusLower.includes('discontinu'))
              : (p.is_active === false ||
                 ['completed', 'complete', 'stopped', 'discontinued', 'inactive', 'cancelled'].includes(rawStatusLower) ||
                 rawStatusLower.includes('stop') ||
                 rawStatusLower.includes('discontinu') ||
                 rawStatusLower.includes('complet'));

            const rawNurseStartDt = parseLocalDateOnly(p.start_date || p.startDate || p.created_at) || new Date();
            const nurseStartDate = formatLocalIsoDate(rawNurseStartDt);
            const nurseDurationVal = String(p.duration_value ?? p.duration_days ?? p.duration ?? '7');
            const nurseDurationUnit = String(p.duration_unit || 'Days');
            const nurseDurationInfo = computePrescriptionDurationInfo(
              nurseStartDate,
              nurseDurationVal,
              nurseDurationUnit,
              p.end_date || p.endDate
            );

            const normalizedPrescStatus: 'Active' | 'Completed' =
              isExplicitInactive || nurseDurationInfo.isCompleted ? 'Completed' : 'Active';

            const inactive_reason =
              p.inactive_reason ||
              p.stopped_reason ||
              (normalizedPrescStatus === 'Completed'
                ? (rawStatusLower.includes('stop') || rawStatusLower.includes('discontinu') ? 'Stopped by Doctor' : 'Completed Dosage')
                : '');
            const dosage_status =
              p.dosage_status ||
              (normalizedPrescStatus === 'Completed'
                ? (rawStatusLower.includes('stop') || rawStatusLower.includes('discontinu') ? 'Stopped by Doctor' : 'Completed Dosage')
                : 'Active');

            parsedPrescriptions.push({
              id,
              medication_id: medCode,
              prescription_number: p.prescription_number || medCode,
              source: 'nurse',
              nurse_prescription_id: id,
              is_multi_item: false,
              patient_id: patId,
              patient_name: patName,
              room: roomName,
              doctor_id: docId || 1,
              doctor_name: docName,
              medicine_id: medIdStr,
              medicine_name: medName,
              dosage: p.dosage || 'Standard dose',
              frequency: p.frequency || 'Once Daily',
              start_date: nurseDurationInfo.startIso || nurseStartDate,
              end_date: nurseDurationInfo.endIso || nurseStartDate,
              meal_timing: p.meal_timing || 'after_food',
              time_of_day: Array.isArray(p.time_of_day) && p.time_of_day.length > 0 ? p.time_of_day : ['Morning'],
              times: p.times || { Morning: '08:00 AM' },
              duration_value: nurseDurationVal,
              duration_unit: nurseDurationUnit,
              special_instructions: p.special_instructions || '',
              logs: (() => {
                const localLogs = getStoredMedLogsForMedication(medCode, id, true);
                const embeddedLogs = Array.isArray(p.logs) ? p.logs.filter(isActiveMedLog) : [];
                const apiLogs = medLogsByPrescId.get(String(id)) || [];
                const mergedLogsMap = new Map<string, any>();
                localLogs.forEach(l => {
                  if (l.time_of_day_slot) mergedLogsMap.set(l.time_of_day_slot.toLowerCase(), l);
                });
                [...embeddedLogs, ...apiLogs].forEach((l: any) => {
                  if (l.time_of_day_slot) mergedLogsMap.set(String(l.time_of_day_slot).toLowerCase(), l);
                });
                return Array.from(mergedLogsMap.values());
              })(),
              prescription_status: normalizedPrescStatus,
              status: normalizedPrescStatus,
              is_active: normalizedPrescStatus === 'Active',
              is_assigned: Boolean(isAssigned),
              dosage_status,
              inactive_reason,
              appointment_id: p.appointment_id ?? p.appointmentId ?? null,
              pharmacy_status: p.status || '',
              created_at: p.created_at || '',
              dispensed_at: p.dispensed_at || null,
              prescription_items: Array.isArray(p.items) ? p.items : [],
            });
          }
        });
      }

      resolvedNursePrescIdsRef.current = freshResolvedIds;
      setMedications(parsedPrescriptions);

      parsedPrescriptions.forEach(rec => {
        const dId = Number(rec.doctor_id);
        const dName = String(rec.doctor_name || '').trim();
        if (Number.isInteger(dId) && dId > 0 && dName && dName !== 'Physician' && !collectedDoctors.has(dId)) {
          collectedDoctors.set(dId, { id: dId, name: dName });
        }
      });
      if (collectedDoctors.size > 0) {
        setDiscoveredDoctors(prev => {
          const next = new Map<number, DoctorOption>();
          prev.forEach(d => next.set(d.id, d));
          collectedDoctors.forEach((d, id) => {
            if (!next.has(id)) next.set(id, d);
          });
          return Array.from(next.values());
        });
      }

      // On-demand fetch any missing medicines by ID to resolve real medicine names
      const missingMedIds = Array.from(
        new Set(
          parsedPrescriptions
            .flatMap(item => [
              String(item.medicine_id || '').trim(),
              String(item.medicine_name || '').trim(),
            ])
            .filter(id => {
              if (!id || isNaN(Number(id))) return false;
              return !medicinesMap[id];
            })
        )
      );

      if (missingMedIds.length > 0) {
        Promise.allSettled(missingMedIds.map(id => getMedicineByIdApi(id))).then(results => {
          const loadedMeds: any[] = [];
          results.forEach(r => {
            if (r.status === 'fulfilled' && r.value) {
              const mData = (r.value as any)?.data ?? r.value;
              if (mData) {
                const id = String(mData.id ?? mData.item_id ?? mData.medicine_id ?? '').trim();
                const name = mData.name || mData.medicine_name || mData.item_name || mData.generic_name;
                if (id && name) {
                  loadedMeds.push(mData);
                }
              }
            }
          });
          if (loadedMeds.length > 0) {
            setBackendMedicines(prev => {
              const map = new Map<string, any>();
              prev.forEach(m => map.set(String(m.id ?? m.item_id ?? m.medicine_id), m));
              loadedMeds.forEach(m => map.set(String(m.id ?? m.item_id ?? m.medicine_id), m));
              return Array.from(map.values());
            });
          }
        }).catch(() => {});
      }

      // On-demand fetch any missing patients by ID to resolve real patient names
      const missingPatIds = Array.from(
        new Set(
          parsedPrescriptions
            .map(item => String(item.patient_id || '').trim())
            .filter(id => {
              if (!id || isNaN(Number(id))) return false;
              const existing = patientMap[id];
              return !existing || isPlaceholderPatientName(existing.name);
            })
        )
      );

      if (missingPatIds.length > 0) {
        Promise.allSettled(missingPatIds.map(id => getPatientByIdApi(id))).then(results => {
          const loadedPats: any[] = [];
          results.forEach(r => {
            if (r.status === 'fulfilled' && r.value) {
              const pData = (r.value as any)?.data ?? r.value;
              if (pData && (pData.id || pData.patient_id || pData.first_name)) {
                loadedPats.push(pData);
              }
            }
          });
          if (loadedPats.length > 0) {
            setBackendPatients(prev => {
              const map = new Map<string, any>();
              prev.forEach(p => map.set(String(p.id ?? p.dbId ?? p.patient_id), p));
              loadedPats.forEach(p => map.set(String(p.id ?? p.dbId ?? p.patient_id), p));
              return Array.from(map.values());
            });
          }
        }).catch(() => {});
      }

      if (reqId !== fetchSeqRef.current) return;
      const rawApiSchedules = schedRes.status === 'fulfilled' ? unwrapList(schedRes.value) : [];
      setApiSchedules(rawApiSchedules);
    } catch (err) {
      if (reqId !== fetchSeqRef.current) return;
      console.error('Failed to load medication/prescription data from backend API:', err);
      setMedications([]);
    } finally {
      if (reqId === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [effectiveNurseId, doctorFilter, unwrapList, patientOptions, patientMap, doctorOptions, medicinesMap, resolvePatientNameFromRecord, isPlaceholderPatientName, isPatientActive, assignedPatients, contextPatients, currentUser, isIdLike]);

  useEffect(() => {
    fetchPrescriptionsAndSchedules();
  }, [fetchPrescriptionsAndSchedules]);

  const isPrescriptionInactive = useCallback((m: any) => {
    const durationInfo = computePrescriptionDurationInfo(
      m.start_date,
      m.duration_value,
      m.duration_unit,
      m.end_date
    );
    if (durationInfo.isCompleted) return true;

    const explicitPrescSt = String(m.prescription_status || '').toLowerCase().trim();
    if (explicitPrescSt === 'active' && m.is_active !== false) return false;
    if (
      explicitPrescSt === 'completed' ||
      explicitPrescSt === 'complete' ||
      explicitPrescSt === 'stopped' ||
      explicitPrescSt === 'discontinued' ||
      explicitPrescSt === 'inactive' ||
      explicitPrescSt === 'cancelled'
    ) {
      return true;
    }
    const st = String(m.status || '').toLowerCase().trim();
    const reason = String(m.inactive_reason || '').toLowerCase().trim();
    const dosageSt = String(m.dosage_status || '').toLowerCase().trim();
    return (
      m.is_active === false ||
      st === 'completed' ||
      st === 'stopped' ||
      st === 'discontinued' ||
      st === 'cancelled' ||
      st === 'inactive' ||
      reason.includes('stop') ||
      reason.includes('complet') ||
      dosageSt.includes('stop') ||
      dosageSt.includes('complet')
    );
  }, []);

  const getPrescriptionDisplayStatus = useCallback((m: any): 'Active' | 'Completed' => {
    return isPrescriptionInactive(m) ? 'Completed' : 'Active';
  }, [isPrescriptionInactive]);

  const scopedMedications = useMemo(() => {
    return medications.filter(m => m.is_assigned);
  }, [medications]);

  const activePrescriptions = useMemo(() => {
    return scopedMedications.filter(m => !isPrescriptionInactive(m));
  }, [scopedMedications, isPrescriptionInactive]);

  const loggableMedications = useMemo(() => {
    return activePrescriptions.length > 0 ? activePrescriptions : scopedMedications;
  }, [activePrescriptions, scopedMedications]);

  const getLogPatientKey = useCallback((row: any): string => {
    const pid = row?.patient_id ?? row?.patientId;
    if (pid !== undefined && pid !== null && String(pid).trim() !== '') {
      return String(pid).trim();
    }
    return String(row?.patient_name ?? row?.patientName ?? '').trim().toLowerCase();
  }, []);

  const resolveLogPatientName = useCallback(
    (row: any): string => {
      const pid = row?.patient_id ?? row?.patientId;
      const mapped = pid !== undefined && pid !== null ? patientMap[String(pid)]?.name : undefined;
      if (mapped && !isPlaceholderPatientName(mapped)) return mapped;
      return row?.patient_name || row?.patientName || 'Unknown Patient';
    },
    [patientMap, isPlaceholderPatientName]
  );

  const loggablePatients = useMemo(() => {
    const seen = new Map<string, { key: string; name: string; room?: string; patientId?: number | string }>();
    loggableMedications.forEach(med => {
      const key = getLogPatientKey(med);
      if (!key || seen.has(key)) return;
      seen.set(key, {
        key,
        name: resolveLogPatientName(med),
        room: med.room,
        patientId: med.patient_id,
      });
    });
    return Array.from(seen.values());
  }, [loggableMedications, getLogPatientKey, resolveLogPatientName]);

  // Generate enriched scheduled records strictly from active prescriptions
  const enrichedMeds = useMemo(() => {
    return generateScheduleFromPrescriptions(activePrescriptions, apiSchedules);
  }, [generateScheduleFromPrescriptions, activePrescriptions, apiSchedules]);

  const dueCount = enrichedMeds.filter(m => m.status === 'Due').length;
  const adminCount = enrichedMeds.filter(m => m.status === 'Administered').length;
  const missedCount = enrichedMeds.filter(m => m.status === 'Missed').length;

  // Derive nurse-facing dose status: pending doses are "Due" once their scheduled time
  // has been reached (or PRN), otherwise "Upcoming".
  const getDoseDisplayStatus = useCallback((m: any): 'Given' | 'Missed' | 'Due' | 'Upcoming' => {
    if (m?.status === 'Administered') return 'Given';
    if (m?.status === 'Missed') return 'Missed';
    const raw = String(m?.scheduledTime || '').trim();
    const match = raw.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (!match) return 'Due';
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridiem = (match[3] || '').toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    const scheduled = new Date();
    scheduled.setHours(hours, minutes, 0, 0);
    return scheduled.getTime() <= Date.now() ? 'Due' : 'Upcoming';
  }, []);

  // Derive medication administration log status (Given / Missed / Due) for a prescription row
  const getPrescriptionLogStatus = useCallback(
    (row: any): 'Given' | 'Missed' | 'Due' => {
      const isActiveLog = (l: any) =>
        Boolean(l) &&
        !l.cancelled_at &&
        !l.is_deleted &&
        !['cancelled', 'canceled', 'deleted'].includes(String(l.status || '').trim().toLowerCase());

      const directLogs = Array.isArray(row?.logs) ? row.logs.filter(isActiveLog) : [];
      const matchingScheduleLogs = (apiSchedules || []).filter((s: any) => {
        if (!isActiveLog(s)) return false;
        if (s.medication_id && row?.medication_id && String(s.medication_id) === String(row.medication_id)) return true;
        if (
          row?.nurse_prescription_id &&
          String(s.prescription_db_id || s.prescription_id) === String(row.nurse_prescription_id)
        ) {
          return true;
        }
        if (
          !row?.is_multi_item &&
          row?.id !== undefined &&
          String(s.prescription_db_id || s.prescription_id) === String(row.id)
        ) {
          return true;
        }
        return false;
      });

      const combinedLogs = [...directLogs, ...matchingScheduleLogs];
      if (combinedLogs.length === 0) return 'Due';

      combinedLogs.sort((a: any, b: any) => {
        const tA = new Date(a.timestamp || a.administered_at || a.administered_time || a.created_at || 0).getTime();
        const tB = new Date(b.timestamp || b.administered_at || b.administered_time || b.created_at || 0).getTime();
        return (Number.isFinite(tB) ? tB : 0) - (Number.isFinite(tA) ? tA : 0);
      });

      const latestStatus = String(combinedLogs[0]?.status || '').trim().toLowerCase();
      if (latestStatus === 'administered' || latestStatus === 'given') return 'Given';
      if (latestStatus === 'missed') return 'Missed';
      return 'Due';
    },
    [apiSchedules]
  );

  // Filter schedules strictly for nurse's active patients
  const filteredSchedules = enrichedMeds.filter(m => {
    const medName = getCleanMedicineName(m);
    const q = search.toLowerCase();
    const matchSearch =
      m.patientName.toLowerCase().includes(q) ||
      medName.toLowerCase().includes(q) ||
      m.medication_id.toLowerCase().includes(q) ||
      m.admin_id.toLowerCase().includes(q) ||
      String(m.doctor_name || '').toLowerCase().includes(q) ||
      formatMealTiming(m.meal_timing).toLowerCase().includes(q) ||
      String(m.start_date || '').toLowerCase().includes(q) ||
      formatDisplayDate(m.start_date).toLowerCase().includes(q) ||
      (m.frequency || '').toLowerCase().includes(q);

    const matchFilter = filter === 'All' || getDoseDisplayStatus(m) === filter;
    const matchDoctor =
      doctorFilter === 'All' || String(m.doctor_id ?? '') === String(doctorFilter);
    return matchSearch && matchFilter && matchDoctor;
  });

  // Filter all prescriptions (Active + Completed) strictly for nurse's assigned patients
  const filteredPrescriptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedMedications.filter(m => {
      const medName = getCleanMedicineName(m);
      const displayStatus = getPrescriptionDisplayStatus(m);
      const logStatus = getPrescriptionLogStatus(m);
      const matchSearch =
        !q ||
        m.patient_name.toLowerCase().includes(q) ||
        medName.toLowerCase().includes(q) ||
        m.medication_id.toLowerCase().includes(q) ||
        String(m.prescription_number || '').toLowerCase().includes(q) ||
        String(m.patient_id).toLowerCase().includes(q) ||
        String(m.doctor_name || '').toLowerCase().includes(q) ||
        formatMealTiming(m.meal_timing).toLowerCase().includes(q) ||
        String(m.start_date || '').toLowerCase().includes(q) ||
        formatDisplayDate(m.start_date).toLowerCase().includes(q) ||
        logStatus.toLowerCase().includes(q) ||
        displayStatus.toLowerCase().includes(q);

      const matchStatus =
        prescriptionStatusFilter === 'All' || displayStatus === prescriptionStatusFilter;

      const matchDoctor =
        doctorFilter === 'All' || String(m.doctor_id ?? '') === String(doctorFilter);

      return matchSearch && matchStatus && matchDoctor;
    });
  }, [scopedMedications, search, prescriptionStatusFilter, doctorFilter, getCleanMedicineName, getPrescriptionDisplayStatus, getPrescriptionLogStatus]);

  const fetchMedicationLogsHistory = useCallback(
    async (opts?: { status?: string; search?: string }) => {
      const seq = ++medLogQuerySeqRef.current;
      setLoadingMedLogs(true);
      try {
        const params = buildMedicationLogsQueryParams({
          status: opts?.status ?? logStatusFilter,
          search: opts?.search ?? search,
        });
        const res = await listNurseMedicationLogsApi(params);
        if (seq !== medLogQuerySeqRef.current) return;
        const rawItems = unwrapList(res);
        setMedicationLogs(sortMedicationLogsDesc(rawItems.map(normalizeMedicationLogRecord)));
      } catch (err) {
        console.warn('Failed to fetch medication log history:', err);
      } finally {
        if (seq === medLogQuerySeqRef.current) {
          setLoadingMedLogs(false);
        }
      }
    },
    [logStatusFilter, search, unwrapList]
  );

  // Trigger GET /api/v1/nurses/medication-logs with search & status filters on the Log History tab
  useEffect(() => {
    if (activeTab !== 'logs') return;
    const timer = window.setTimeout(() => {
      void fetchMedicationLogsHistory({ status: logStatusFilter, search });
    }, 300);
    return () => {
      window.clearTimeout(timer);
    };
  }, [activeTab, search, logStatusFilter, fetchMedicationLogsHistory]);

  const enrichedMedicationLogs = useMemo(() => {
    return medicationLogs.map((log: any) => {
      const pidStr = String(log.patient_id ?? '').trim();
      const patInfo = pidStr ? patientMap[pidStr] : undefined;
      const linkedMed = medications.find(
        (m: any) => String(m.id) === String(log.prescription_id) || String(m.nurse_prescription_id) === String(log.prescription_id)
      );
      const docOpt = log.doctor_id
        ? doctorOptions.find((d) => String(d.id) === String(log.doctor_id))
        : undefined;
      const medIdStr = String(linkedMed?.medicine_id ?? '').trim();
      const resolvedPatientName =
        (log.patient_name && !isPlaceholderPatientName(log.patient_name) ? log.patient_name : '') ||
        (patInfo?.name && !isPlaceholderPatientName(patInfo.name) ? patInfo.name : '') ||
        linkedMed?.patient_name ||
        (pidStr ? `Patient #${pidStr}` : '—');
      const resolvedMedicineName =
        log.medicine_name ||
        linkedMed?.medicine_name ||
        (medIdStr && medicinesMap[medIdStr]) ||
        'Prescribed Medicine';
      const resolvedDoctorName =
        log.doctor_name || docOpt?.name || linkedMed?.doctor_name || '—';

      return {
        ...log,
        patient_name: resolvedPatientName,
        patientName: resolvedPatientName,
        room: patInfo?.room || linkedMed?.room || '—',
        doctor_name: resolvedDoctorName,
        medicine_name: resolvedMedicineName,
        medicineName: resolvedMedicineName,
        dosage: log.dosage || linkedMed?.dosage || '—',
        frequency: log.frequency || linkedMed?.frequency || '—',
        meal_timing: log.meal_timing || linkedMed?.meal_timing || '',
        start_date: log.start_date || linkedMed?.start_date || '',
        nurse_name: log.nurse_name || (log.nurse_id ? `Nurse #${log.nurse_id}` : '—'),
        administered_time: formatLogTimestamp(log.timestamp || log.created_at),
      };
    });
  }, [medicationLogs, patientMap, medications, doctorOptions, medicinesMap]);

  const filteredMedicationLogs = useMemo(() => {
    return enrichedMedicationLogs.filter((log: any) =>
      matchesMedicationLogFilters(log, {
        search,
        status: logStatusFilter,
        doctorFilter,
      })
    );
  }, [enrichedMedicationLogs, search, logStatusFilter, doctorFilter]);

  const scheduleTotalPages = Math.max(1, Math.ceil(filteredSchedules.length / pageSize));
  const prescriptionTotalPages = Math.max(1, Math.ceil(filteredPrescriptions.length / pageSize));
  const logHistoryTotalPages = Math.max(1, Math.ceil(filteredMedicationLogs.length / pageSize));

  const paginatedSchedules = filteredSchedules.slice(
    (schedulePage - 1) * pageSize,
    schedulePage * pageSize
  );
  const paginatedPrescriptions = filteredPrescriptions.slice(
    (prescriptionPage - 1) * pageSize,
    prescriptionPage * pageSize
  );
  const paginatedMedicationLogs = filteredMedicationLogs.slice(
    (logHistoryPage - 1) * pageSize,
    logHistoryPage * pageSize
  );

  useEffect(() => {
    setSchedulePage(1);
    setPrescriptionPage(1);
    setLogHistoryPage(1);
  }, [search, filter, doctorFilter, prescriptionStatusFilter, logStatusFilter, activeTab]);

  useEffect(() => {
    if (schedulePage > scheduleTotalPages) {
      setSchedulePage(scheduleTotalPages);
    }
  }, [schedulePage, scheduleTotalPages]);

  useEffect(() => {
    if (prescriptionPage > prescriptionTotalPages) {
      setPrescriptionPage(prescriptionTotalPages);
    }
  }, [prescriptionPage, prescriptionTotalPages]);

  useEffect(() => {
    if (logHistoryPage > logHistoryTotalPages) {
      setLogHistoryPage(logHistoryTotalPages);
    }
  }, [logHistoryPage, logHistoryTotalPages]);

  // Open Medication Log Details modal & fetch complete record via GET /api/v1/nurses/medication-logs/{log_id}
  const handleViewLogDetails = useCallback(
    async (row: any) => {
      setSelectedLogDetail(row);
      const rawLogId = Number(row?.log_id ?? (row?.prescription_id ? row?.id : 0) ?? 0);
      if (!Number.isFinite(rawLogId) || rawLogId <= 0) return;

      setLoadingLogDetail(true);
      try {
        const res = await getNurseMedicationLogByIdApi(rawLogId);
        const unwrapped = unwrapMedicationLogDetail(res);
        if (unwrapped && (unwrapped.id || unwrapped.prescription_id)) {
          const norm = normalizeMedicationLogRecord(unwrapped);
          setSelectedLogDetail((prev: any) => {
            if (!prev) return prev;
            const prevLogId = Number(prev?.log_id ?? (prev?.prescription_id ? prev?.id : 0) ?? 0);
            if (prevLogId > 0 && prevLogId !== rawLogId) return prev;
            return {
              ...prev,
              ...norm,
              patientName:
                (norm.patient_name && !isPlaceholderPatientName(norm.patient_name) ? norm.patient_name : '') ||
                prev.patientName ||
                prev.patient_name,
              patient_name:
                (norm.patient_name && !isPlaceholderPatientName(norm.patient_name) ? norm.patient_name : '') ||
                prev.patient_name ||
                prev.patientName,
              medicineName: norm.medicine_name || prev.medicineName || prev.medicine_name,
              medicine_name: norm.medicine_name || prev.medicine_name || prev.medicineName,
              doctor_name: norm.doctor_name || prev.doctor_name,
              dosage: norm.dosage || prev.dosage,
              frequency: norm.frequency || prev.frequency,
              meal_timing: norm.meal_timing || prev.meal_timing,
              special_instructions: norm.special_instructions ?? prev.special_instructions,
              nurse_name: norm.nurse_name || prev.nurse_name,
              administered_time: formatLogTimestamp(norm.timestamp || norm.created_at) || prev.administered_time,
            };
          });
        }
      } catch (err) {
        console.warn('Could not load medication log detail by ID:', err);
      } finally {
        setLoadingLogDetail(false);
      }
    },
    []
  );

  const handleViewPrescription = async (row: any) => {
    setSelectedMedDetail(row);
    const numericId = Number(row?.id);
    if (!row?.id || isNaN(numericId) || numericId <= 0) return;

    setLoadingPrescriptionDetail(true);
    try {
      const res = await getPrescriptionByIdApi(numericId);
      const fresh = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      if (fresh && typeof fresh === 'object' && (fresh.id || fresh.prescription_number || Array.isArray(fresh.items))) {
        const rawFreshPrescSt = String(fresh.prescription_status || fresh.status || '').trim().toLowerCase();
        const freshIsCompleted =
          ['completed', 'complete', 'stopped', 'discontinued', 'inactive', 'cancelled'].includes(rawFreshPrescSt) ||
          rawFreshPrescSt.includes('complet') ||
          rawFreshPrescSt.includes('stop') ||
          rawFreshPrescSt.includes('discontinu');
        const durInfo = computePrescriptionDurationInfo(
          fresh.start_date || row.start_date,
          fresh.duration_value ?? row.duration_value,
          fresh.duration_unit ?? row.duration_unit,
          fresh.end_date || row.end_date
        );
        const resolvedPrescStatus: 'Active' | 'Completed' = durInfo.isCompleted
          ? 'Completed'
          : fresh.prescription_status
            ? (freshIsCompleted ? 'Completed' : 'Active')
            : getPrescriptionDisplayStatus({ ...row, ...fresh, start_date: durInfo.startIso, end_date: durInfo.endIso });

        setSelectedMedDetail((prev: any) => {
          if (!prev || (String(prev.id) !== String(row.id) && String(prev.medication_id) !== String(row.medication_id))) {
            return prev;
          }
          return {
            ...prev,
            prescription_number: fresh.prescription_number || prev.prescription_number,
            prescription_status: resolvedPrescStatus,
            status: resolvedPrescStatus,
            is_active: resolvedPrescStatus === 'Active',
            pharmacy_status: fresh.status || prev.pharmacy_status,
            appointment_id: fresh.appointment_id ?? prev.appointment_id,
            start_date: fresh.start_date || prev.start_date,
            created_at: fresh.created_at || prev.created_at,
            dispensed_at: fresh.dispensed_at ?? prev.dispensed_at,
            special_instructions: fresh.instructions || prev.special_instructions,
            prescription_items:
              Array.isArray(fresh.items) && fresh.items.length > 0 ? fresh.items : prev.prescription_items,
          };
        });
      }
    } catch {
      // Keep cached row details gracefully if prescription is nurse-local or detail endpoint returns 404
    } finally {
      setLoadingPrescriptionDetail(false);
    }
  };

  const resolvePrescriptionDownloadId = (row: any): number | null => {
    const candidates = [
      row?.prescription_id,
      row?.prescription_db_id,
      row?.id,
      row?.nurse_prescription_id,
    ];
    for (const candidate of candidates) {
      if (candidate === undefined || candidate === null || typeof candidate === 'boolean') continue;
      if (typeof candidate === 'number') {
        if (Number.isInteger(candidate) && candidate > 0 && candidate < 100000000) return candidate;
        continue;
      }
      const str = String(candidate).trim();
      if (!str) continue;
      if (/^\d+$/.test(str)) {
        const parsed = Number(str);
        if (Number.isInteger(parsed) && parsed > 0 && parsed < 100000000) return parsed;
      }
      const prefixed = str.match(/^(?:PRSC|RX)-(\d+)$/i);
      if (prefixed) {
        const parsed = Number(prefixed[1]);
        if (Number.isInteger(parsed) && parsed > 0 && parsed < 100000000) return parsed;
      }
    }
    return null;
  };

  const handleDownloadPrescription = async (row: any, rowKey?: string) => {
    const numericId = resolvePrescriptionDownloadId(row);
    if (!numericId) {
      toast.error('Prescription PDF is not available for this record.');
      return;
    }

    const activeKey = rowKey ?? String(row?.medication_id ?? row?.id ?? numericId);
    setDownloadingPrescription(true);
    setDownloadingPrescriptionKey(activeKey);
    try {
      const { blob, filename } = await downloadPrescriptionApi(numericId);
      if (!blob || blob.size === 0) {
        toast.error('Empty prescription PDF received from server.');
        return;
      }
      if (blob.type?.includes('application/json')) {
        const text = await blob.text();
        try {
          const parsed = JSON.parse(text);
          showApiError(parsed, 'Failed to download prescription.');
          return;
        } catch {
          // Proceed if not JSON
        }
      }
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `prescription_${row.prescription_number || numericId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.success('Prescription downloaded successfully.');
    } catch (err) {
      console.error('Failed to download prescription:', err);
      showApiError(err, 'Failed to download prescription.');
    } finally {
      setDownloadingPrescription(false);
      setDownloadingPrescriptionKey(null);
    }
  };

  const isNotFoundError = (err: any): boolean =>
    err?.status === 404 ||
    err?.response?.status === 404 ||
    String(err?.message || err?.detail || '').toLowerCase().includes('not found');

  const ensureNursePrescriptionId = useCallback(
    async (record: any, forceCreate = false): Promise<number | string | null> => {
      const medKey = String(record?.medication_id || record?.medicationId || '').trim();
      const latestMed = medKey
        ? medicationsRef.current.find(m => String(m.medication_id) === medKey)
        : null;
      const source = record?.source || latestMed?.source;

      if (forceCreate && medKey) {
        delete resolvedNursePrescIdsRef.current[medKey];
      }

      if (!forceCreate) {
        if (source === 'nurse') {
          const directId =
            latestMed?.nurse_prescription_id ??
            latestMed?.id ??
            record?.nurse_prescription_id ??
            record?.nursePrescriptionId ??
            record?.prescription_db_id ??
            record?.prescriptionDbId ??
            record?.id;
          if (directId !== undefined && directId !== null && String(directId).trim() !== '') {
            return directId;
          }
        }
        const cachedId = medKey ? resolvedNursePrescIdsRef.current[medKey] : undefined;
        if (cachedId !== undefined && cachedId !== null && String(cachedId).trim() !== '') {
          return cachedId;
        }
        const existingId =
          latestMed?.nurse_prescription_id ??
          record?.nurse_prescription_id ??
          record?.nursePrescriptionId;
        if (existingId !== undefined && existingId !== null && String(existingId).trim() !== '') {
          if (medKey) resolvedNursePrescIdsRef.current[medKey] = existingId;
          return existingId;
        }
      }

      if (medKey && pendingNursePrescCreationsRef.current[medKey]) {
        return pendingNursePrescCreationsRef.current[medKey];
      }

      const task = (async (): Promise<number | string | null> => {
        const merged = { ...(latestMed || {}), ...(record || {}) };
        const rawPatId = merged.patient_id ?? merged.patientId;
        const matchedPat =
          patientOptions.find(opt => String(opt.id) === String(rawPatId || '').trim()) ||
          (merged.patient_name || merged.patientName
            ? patientOptions.find(
                opt =>
                  opt.name.toLowerCase().trim() ===
                  String(merged.patient_name || merged.patientName).toLowerCase().trim()
              )
            : null);
        const numericPatId = parseInt(String(matchedPat?.id ?? rawPatId ?? '').replace(/\D/g, ''), 10);
        if (!Number.isFinite(numericPatId) || numericPatId <= 0) {
          return null;
        }

        const cleanMedName =
          String(
            merged.medicineName ||
              getCleanMedicineName(merged) ||
              merged.medicine_name ||
              ''
          ).trim() || 'Prescribed Medicine';
        const cleanMedLower = cleanMedName.replace(/\s+/g, ' ').trim().toLowerCase();

        if (!forceCreate) {
          try {
            const claimedIds = new Set(
              medicationsRef.current
                .filter(m => String(m.medication_id) !== medKey && m.nurse_prescription_id)
                .map(m => String(m.nurse_prescription_id))
            );
            const existingRes = await listNursePrescriptionsApi();
            const existingList = unwrapList(existingRes);
            const matchedExisting = existingList.find((np: any) => {
              const npId = np.id ?? np.prescription_id;
              if (npId === undefined || npId === null || claimedIds.has(String(npId))) return false;
              const npPatId = parseInt(String(np.patient_id ?? np.patientId ?? '').replace(/\D/g, ''), 10);
              if (npPatId !== numericPatId) return false;
              const npName = String(np.medicine_name || np.name || '').replace(/\s+/g, ' ').trim().toLowerCase();
              if (npName !== cleanMedLower) return false;
              const itemDosage = String(merged.dosage || '').trim().toLowerCase();
              const npDosage = String(np.dosage || '').trim().toLowerCase();
              return !itemDosage || !npDosage || itemDosage === npDosage;
            });
            const matchedId = matchedExisting?.id ?? matchedExisting?.prescription_id;
            if (matchedId !== undefined && matchedId !== null) {
              if (medKey) {
                resolvedNursePrescIdsRef.current[medKey] = matchedId;
                setMedications(prev =>
                  prev.map(m => (String(m.medication_id) === medKey ? { ...m, nurse_prescription_id: matchedId } : m))
                );
              }
              return matchedId;
            }
          } catch {
            // Fall through to creating a new nurse prescription record
          }
        }

        const formatIsoDate = (val?: string, offsetDays = 0) => {
          if (val && /^\d{4}-\d{2}-\d{2}/.test(String(val))) return String(val).slice(0, 10);
          const d = val ? new Date(val) : new Date(Date.now() + offsetDays * 86400000);
          return (!isNaN(d.getTime()) ? d : new Date(Date.now() + offsetDays * 86400000))
            .toISOString()
            .split('T')[0];
        };

        const rawDocId = parseInt(String(merged.doctor_id ?? merged.doctorId ?? '').replace(/\D/g, ''), 10);
        const durNum = parseInt(String(merged.duration_value ?? merged.durationValue ?? '7'), 10);
        const timeOfDay =
          Array.isArray(merged.time_of_day) && merged.time_of_day.length > 0
            ? merged.time_of_day
            : Array.isArray(merged.availableSlots) && merged.availableSlots.length > 0
              ? merged.availableSlots
              : ['Morning'];

        const createPayload: any = {
          patient_id: numericPatId,
          ...(Number.isFinite(rawDocId) && rawDocId > 0 ? { doctor_id: rawDocId } : {}),
          ...(merged.doctor_name || merged.doctorName
            ? { doctor_name: String(merged.doctor_name || merged.doctorName) }
            : {}),
          medicine_name: cleanMedName,
          dosage: String(merged.dosage || 'Standard dose'),
          frequency: String(merged.frequency || 'Once Daily'),
          start_date: formatIsoDate(merged.start_date || merged.startDate, 0),
          end_date: formatIsoDate(merged.end_date || merged.endDate, 7),
          meal_timing: String(merged.meal_timing || merged.mealTiming || 'after meal'),
          time_of_day: timeOfDay,
          times:
            merged.times && typeof merged.times === 'object'
              ? merged.times
              : { [timeOfDay[0] || 'Morning']: '08:00 AM' },
          duration_value: String(Number.isFinite(durNum) && durNum > 0 ? durNum : 7),
          duration_unit: String(merged.duration_unit || merged.durationUnit || 'Days'),
          special_instructions: String(merged.special_instructions || merged.specialInstructions || ''),
        };

        const createdRes = await createNursePrescriptionApi(createPayload);
        const createdRaw = createdRes?.data ?? createdRes;
        const createdObj = Array.isArray(createdRaw) ? createdRaw[0] : createdRaw;
        const createdId = createdObj?.id ?? createdObj?.prescription_id;
        if (createdId !== undefined && createdId !== null) {
          if (medKey) {
            resolvedNursePrescIdsRef.current[medKey] = createdId;
            setMedications(prev =>
              prev.map(m => (String(m.medication_id) === medKey ? { ...m, nurse_prescription_id: createdId } : m))
            );
          }
          return createdId;
        }
        return null;
      })();

      if (medKey) {
        pendingNursePrescCreationsRef.current[medKey] = task;
      }
      try {
        return await task;
      } finally {
        if (medKey && pendingNursePrescCreationsRef.current[medKey] === task) {
          delete pendingNursePrescCreationsRef.current[medKey];
        }
      }
    },
    [patientOptions, unwrapList, getCleanMedicineName]
  );

  const syncMedicationLogToBackend = useCallback(
    async (
      record: any,
      logPayload: {
        status: string;
        time_of_day_slot?: string;
        notes?: string;
        timestamp?: string;
      }
    ): Promise<{ nursePrescriptionId: number | string; response: any } | null> => {
      const nursePrescId = await ensureNursePrescriptionId(record, false);
      if (nursePrescId === null || nursePrescId === undefined || String(nursePrescId).trim() === '') {
        return null;
      }
      try {
        const response = await logNurseMedicationApi(nursePrescId, logPayload);
        return { nursePrescriptionId: nursePrescId, response };
      } catch (err) {
        if (isNotFoundError(err)) {
          const freshNursePrescId = await ensureNursePrescriptionId(record, true);
          if (freshNursePrescId !== null && freshNursePrescId !== undefined && String(freshNursePrescId).trim() !== '') {
            const response = await logNurseMedicationApi(freshNursePrescId, logPayload);
            return { nursePrescriptionId: freshNursePrescId, response };
          }
        }
        throw err;
      }
    },
    [ensureNursePrescriptionId]
  );

  // Administration Logging Handlers
  const handleQuickLogStatus = async (id: string, targetStatus: 'Administered' | 'Missed') => {
    const sched = enrichedMeds.find(s => s.id === id);
    if (!sched || busyScheduleIds[id]) return;

    setBusyScheduleIds(prev => ({ ...prev, [id]: true }));
    const timestamp = new Date().toISOString();
    const notes = targetStatus === 'Administered' ? 'Administered on time' : 'Marked as missed by nurse';
    const newLog: StoredMedLog = {
      prescription_db_id: sched.prescription_db_id,
      medication_id: sched.medication_id,
      nurse_prescription_id: sched.nurse_prescription_id ?? null,
      time_of_day_slot: sched.time_of_day_slot,
      status: targetStatus,
      nurse_name: currentUser?.name || 'Duty Nurse',
      nurse_id: (currentUser as any)?.nurseId || 'NUR',
      notes,
      timestamp,
      id: Date.now(),
    };

    // Save locally keyed by medication_id and optimistically update ONLY this medicine item
    saveStoredMedLog(newLog);
    if (targetStatus === 'Administered') {
      toast.success(`Administered ${sched.medicine_name} for ${sched.patientName}!`);
    } else {
      toast.info(`Marked dose of ${sched.medicine_name} as missed.`);
    }

    setMedications(prev =>
      prev.map(p => {
        if (String(p.medication_id) === String(sched.medication_id)) {
          const logs = Array.isArray(p.logs) ? p.logs : [];
          return {
            ...p,
            logs: [
              ...logs.filter((l: any) => l.time_of_day_slot?.toLowerCase() !== sched.time_of_day_slot?.toLowerCase()),
              newLog,
            ],
          };
        }
        return p;
      })
    );

    try {
      const syncRes = await syncMedicationLogToBackend(sched, {
        status: targetStatus,
        time_of_day_slot: sched.time_of_day_slot,
        notes,
        timestamp,
      });
      if (syncRes) {
        const createdRaw = syncRes.response?.data ?? syncRes.response;
        const createdLog = Array.isArray(createdRaw) ? createdRaw[0] : createdRaw;
        const persistedLog: StoredMedLog = {
          ...newLog,
          nurse_prescription_id: syncRes.nursePrescriptionId,
          id: createdLog?.id ?? createdLog?.log_id ?? newLog.id,
        };
        saveStoredMedLog(persistedLog);
        setMedications(prev =>
          prev.map(p => {
            if (String(p.medication_id) === String(sched.medication_id)) {
              const logs = Array.isArray(p.logs) ? p.logs : [];
              return {
                ...p,
                nurse_prescription_id: syncRes.nursePrescriptionId,
                logs: [
                  ...logs.filter((l: any) => l.time_of_day_slot?.toLowerCase() !== sched.time_of_day_slot?.toLowerCase()),
                  persistedLog,
                ],
              };
            }
            return p;
          })
        );
      }
    } catch (err) {
      console.warn('Backend sync warning for medication log:', err);
      showApiError(err, 'Unable to sync medication log to server.');
    } finally {
      setBusyScheduleIds(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleMarkGiven = (id: string) => handleQuickLogStatus(id, 'Administered');
  const handleMarkMissed = (id: string) => handleQuickLogStatus(id, 'Missed');

  const handleDeleteLog = async (id: string) => {
    const sched = enrichedMeds.find(s => s.id === id);
    if (!sched || busyScheduleIds[id]) return;

    setBusyScheduleIds(prev => ({ ...prev, [id]: true }));
    removeStoredMedLog(sched.medication_id, sched.time_of_day_slot, sched.prescription_db_id);

    toast.success('Medication administration status reset to Due!');

    setMedications(prev =>
      prev.map(p => {
        if (String(p.medication_id) === String(sched.medication_id)) {
          return {
            ...p,
            logs: (p.logs || []).filter(
              (l: any) => l.time_of_day_slot?.toLowerCase() !== sched.time_of_day_slot?.toLowerCase()
            ),
          };
        }
        return p;
      })
    );

    try {
      const matchedMed = medicationsRef.current.find(m => String(m.medication_id) === String(sched.medication_id));
      const targetPrescId =
        sched.nurse_prescription_id ??
        matchedMed?.nurse_prescription_id ??
        resolvedNursePrescIdsRef.current[String(sched.medication_id || '')] ??
        (sched.source === 'nurse' ? sched.prescription_db_id : null);
      if (targetPrescId && sched.log_id) {
        await deleteNurseMedicationLogApi(targetPrescId, sched.log_id);
      }
    } catch (err) {
      console.warn('Backend delete log warning:', err);
    } finally {
      setBusyScheduleIds(prev => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleDeletePrescription = async (row: any) => {
    const rawId = row?.id ?? row?.medication_id ?? row;
    try {
      await deleteNursePrescriptionApi(rawId);
      toast.success('Prescription deleted successfully!');
      setMedications(prev =>
        prev.filter(
          m =>
            String(m.id) !== String(rawId) &&
            String(m.medication_id) !== String(row?.medication_id || rawId) &&
            (row?.id === undefined || String(m.id) !== String(row.id))
        )
      );
    } catch (err) {
      console.error('Failed to delete prescription:', err);
      showApiError(err, 'Failed to delete prescription.');
    }
  };

  const buildLogModalDataFromMedication = (row: any, preferredSlot?: string) => {
    const rawId = row.id ?? row.medication_id;
    const isMulti = Boolean(
      row.is_multi_item ||
        (row.source !== 'nurse' && Array.isArray(row.prescription_items) && row.prescription_items.length > 1)
    );
    const slots =
      Array.isArray(row.time_of_day) && row.time_of_day.length > 0
        ? row.time_of_day
        : ['Morning', 'Afternoon', 'Evening', 'Night', 'Bedtime', 'As Needed'];
    const defaultSlot = preferredSlot || slots[0] || 'Morning';
    const existingLog =
      getStoredMedLog(row.medication_id, defaultSlot, rawId, !isMulti) ||
      (Array.isArray(row.logs)
        ? row.logs.find((l: any) => String(l.time_of_day_slot || '').toLowerCase() === String(defaultSlot).toLowerCase())
        : null);
    return {
      prescriptionDbId: rawId,
      medicationId: row.medication_id,
      source: row.source || 'doctor',
      nursePrescriptionId: row.nurse_prescription_id ?? null,
      isMultiItem: isMulti,
      patientId: row.patient_id,
      patientName: resolveLogPatientName(row),
      room: row.room,
      doctorId: row.doctor_id,
      doctorName: row.doctor_name,
      medicineName: getCleanMedicineName(row),
      dosage: row.dosage,
      frequency: row.frequency,
      startDate: row.start_date,
      endDate: row.end_date,
      mealTiming: row.meal_timing,
      times: row.times,
      durationValue: row.duration_value,
      durationUnit: row.duration_unit,
      specialInstructions: row.special_instructions,
      timeSlot: defaultSlot,
      availableSlots: slots,
      status: (existingLog?.status === 'Missed' ? 'Missed' : 'Administered') as 'Administered' | 'Missed',
      notes: existingLog?.notes || '',
      timestamp: toLocalDateTimeInputValue(existingLog?.timestamp),
    };
  };

  const handleOpenStandaloneLogModal = () => {
    if (loggableMedications.length === 0) {
      toast.info('No prescribed medications available to log for your assigned patients.');
      return;
    }
    setLogModalData(buildLogModalDataFromMedication(loggableMedications[0]));
  };

  const handleLogModalPatientChange = (patientKey: string) => {
    const matchingMed = loggableMedications.find(m => getLogPatientKey(m) === patientKey);
    if (matchingMed) {
      setLogModalData(buildLogModalDataFromMedication(matchingMed));
    }
  };

  const handleLogModalMedicationChange = (medicationId: string) => {
    const selectedMed = loggableMedications.find(m => String(m.medication_id) === String(medicationId));
    if (selectedMed) {
      setLogModalData(buildLogModalDataFromMedication(selectedMed));
    }
  };

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logModalData) return;

    const modalData = { ...logModalData };
    setIsSubmittingLog(true);
    const parsedDate = modalData.timestamp ? new Date(modalData.timestamp) : new Date();
    const timestamp = !isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : new Date().toISOString();
    const notes =
      modalData.notes?.trim() ||
      (modalData.status === 'Administered' ? 'Administered on time' : 'Marked as missed by nurse');
    const newLog: StoredMedLog = {
      prescription_db_id: modalData.prescriptionDbId,
      medication_id: modalData.medicationId,
      nurse_prescription_id: modalData.nursePrescriptionId ?? null,
      time_of_day_slot: modalData.timeSlot,
      status: modalData.status,
      nurse_name: currentUser?.name || 'Duty Nurse',
      nurse_id: (currentUser as any)?.nurseId || 'NUR',
      notes,
      timestamp,
      id: Date.now(),
    };

    // Save keyed by medication_id and optimistically update ONLY the target medicine item
    saveStoredMedLog(newLog);

    toast.success(
      modalData.status === 'Administered'
        ? `Administered ${modalData.medicineName} for ${modalData.patientName}!`
        : `Marked dose of ${modalData.medicineName} as missed.`
    );

    setMedications(prev =>
      prev.map(p => {
        if (String(p.medication_id) === String(modalData.medicationId)) {
          const logs = Array.isArray(p.logs) ? p.logs : [];
          return {
            ...p,
            logs: [
              ...logs.filter((l: any) => l.time_of_day_slot?.toLowerCase() !== modalData.timeSlot?.toLowerCase()),
              newLog,
            ],
          };
        }
        return p;
      })
    );

    setLogModalData(null);

    try {
      const targetMedRecord =
        medicationsRef.current.find(m => String(m.medication_id) === String(modalData.medicationId)) || {
          medication_id: modalData.medicationId,
          id: modalData.prescriptionDbId,
          source: modalData.source,
          nurse_prescription_id: modalData.nursePrescriptionId,
          patient_id: modalData.patientId,
          patient_name: modalData.patientName,
          doctor_id: modalData.doctorId,
          doctor_name: modalData.doctorName,
          medicine_name: modalData.medicineName,
          medicineName: modalData.medicineName,
          dosage: modalData.dosage,
          frequency: modalData.frequency,
          start_date: modalData.startDate,
          end_date: modalData.endDate,
          meal_timing: modalData.mealTiming,
          time_of_day: modalData.availableSlots,
          times: modalData.times,
          duration_value: modalData.durationValue,
          duration_unit: modalData.durationUnit,
          special_instructions: modalData.specialInstructions,
        };

      const syncRes = await syncMedicationLogToBackend(targetMedRecord, {
        status: modalData.status,
        time_of_day_slot: modalData.timeSlot,
        notes,
        timestamp,
      });
      if (syncRes) {
        const createdRaw = syncRes.response?.data ?? syncRes.response;
        const createdLog = Array.isArray(createdRaw) ? createdRaw[0] : createdRaw;
        saveStoredMedLog({
          ...newLog,
          nurse_prescription_id: syncRes.nursePrescriptionId,
          id: createdLog?.id ?? createdLog?.log_id ?? newLog.id,
        });
      }
      await fetchPrescriptionsAndSchedules();
      if (activeTab === 'logs') {
        await fetchMedicationLogsHistory({ status: logStatusFilter, search });
      }
    } catch (err) {
      console.warn('Backend sync warning for medication log:', err);
      showApiError(err, 'Failed to sync medication log to server.');
    } finally {
      setIsSubmittingLog(false);
    }
  };

  // Helper string generator for instructions
  const getMedInstructionString = (med: any) => {
    const dosage = med.dosage || '';
    const freq = med.frequency || '';

    let mealStr = '';
    if (med.meal_timing) {
      const mapping: Record<string, string> = {
        before_food: 'before food',
        after_food: 'after food',
        with_food: 'with food',
        empty_stomach: 'on an empty stomach',
        anytime: 'anytime'
      };
      mealStr = mapping[med.meal_timing] || med.meal_timing.replace('_', ' ');
    }

    let timeStr = '';
    if (med.time_of_day && med.time_of_day.length > 0) {
      const list = med.time_of_day.map((t: string) => t.toLowerCase());

      if (list.length === 1) {
        timeStr = `in the ${list[0]}`;
      } else if (list.length === 2) {
        timeStr = `in the ${list[0]} and ${list[1]}`;
      } else {
        timeStr = `in the ${list.slice(0, -1).join(', ')}, and ${list[list.length - 1]}`;
      }
    }

    const durStr = med.duration_value ? ` for ${med.duration_value} ${med.duration_unit || 'days'}` : '';
    const inst = `Take ${dosage} ${freq.toLowerCase()} ${mealStr} ${timeStr}${durStr}.`.replace(/\s+/g, ' ').trim();
    return (inst.charAt(0).toUpperCase() + inst.slice(1)).replace(/\.\./g, '.');
  };



  return (
    <AppThemeProvider>
      <ResponsiveLayout className="space-y-6 text-neutral-800 dark:text-slate-100 p-4 md:p-6 min-h-full" fullWidth padding="none" noOverflow>
        {/* Header section with light/dark theme capability */}
        <div className="flex flex-wrap justify-between items-center gap-4 border-b border-neutral-200 dark:border-slate-800 pb-4 min-w-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-neutral-900 dark:text-white tracking-tight break-words">
                {nt.medications.pageTitle}
              </h1>
              {loading && (
                <span className="inline-flex items-center text-[11px] text-cyan-600 dark:text-cyan-400 gap-1 bg-cyan-50 dark:bg-cyan-950/40 px-2.5 py-0.5 rounded-full border border-cyan-200 dark:border-cyan-800 font-medium whitespace-nowrap">
                  <Loader2 size={11} className="animate-spin" /> {nt.common.syncing}
                </span>
              )}
            </div>
            <p className="text-neutral-500 dark:text-slate-400 text-xs sm:text-sm mt-1 break-words">
              {nt.medications.pageSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 items-center shrink-0">
            <Button
              type="button"
              onClick={handleOpenStandaloneLogModal}
              title={nt.medications.btnLogDose}
              className="bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs h-9 px-3.5 rounded-xl flex items-center gap-1.5 shadow-sm shadow-cyan-600/20 cursor-pointer transition hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
            >
              <ClipboardCheck size={14} />
              <span>{nt.medications.btnLog}</span>
            </Button>
            <RefreshButton
              onRefresh={() =>
                activeTab === 'logs'
                  ? fetchMedicationLogsHistory({ status: logStatusFilter, search })
                  : fetchPrescriptionsAndSchedules()
              }
            />
          </div>
        </div>

        {/* Statistics Cards matching Patient Management BentoGrid */}
        <BentoGrid className="!grid !grid-cols-[repeat(auto-fit,minmax(190px,1fr))] !gap-3 min-w-0">
          <BentoCell>
            <StatCard
              title={nt.medications.totalPrescriptions}
              value={scopedMedications.length}
              hint={nt.medications.totalPrescriptionsHint}
              icon={FileSpreadsheet}
              color="blue"
              className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
              role="button"
              tabIndex={0}
              onClick={() => { setActiveTab('ehr'); setSearch(''); }}
            />
          </BentoCell>

          <BentoCell>
            <StatCard
              title={nt.medications.givenToday}
              value={adminCount}
              hint={nt.medications.givenTodayHint}
              icon={UserCheck}
              color="emerald"
              className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
              role="button"
              tabIndex={0}
              onClick={() => { setActiveTab('schedule'); setSearch('Administered'); }}
            />
          </BentoCell>

          <BentoCell>
            <StatCard
              title={nt.medications.pendingDue}
              value={dueCount}
              hint={nt.medications.pendingDueHint}
              icon={Clock}
              color="amber"
              showAlertDot={dueCount > 0}
              className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
              role="button"
              tabIndex={0}
              onClick={() => { setActiveTab('schedule'); setSearch('Due Soon'); }}
            />
          </BentoCell>

          <BentoCell>
            <StatCard
              title={nt.medications.missedDoses}
              value={missedCount}
              hint={nt.medications.missedDosesHint}
              icon={AlertCircle}
              color="rose"
              showAlertDot={missedCount > 0}
              className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
              role="button"
              tabIndex={0}
              onClick={() => { setActiveTab('schedule'); setSearch('Missed'); }}
            />
          </BentoCell>
        </BentoGrid>

        {/* Tabs switches */}
        <div className="flex flex-wrap border-b border-neutral-200 dark:border-slate-800 gap-x-5 gap-y-1 min-w-0">
          <button
            onClick={() => { setActiveTab('schedule'); setSearch(''); }}
            className={`pb-3 px-1 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer whitespace-nowrap ${activeTab === 'schedule'
              ? 'border-cyan-600 text-cyan-600 dark:text-cyan-400'
              : 'border-transparent text-neutral-500 dark:text-slate-400 hover:text-neutral-800 dark:hover:text-slate-200'
              }`}
          >
            {nt.medications.tabSchedule} ({enrichedMeds.length})
          </button>
          <button
            onClick={() => { setActiveTab('ehr'); setSearch(''); }}
            className={`pb-3 px-1 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer whitespace-nowrap ${activeTab === 'ehr'
              ? 'border-cyan-600 text-cyan-600 dark:text-cyan-400'
              : 'border-transparent text-neutral-500 dark:text-slate-400 hover:text-neutral-800 dark:hover:text-slate-200'
              }`}
          >
            {nt.medications.tabPrescriptions} ({scopedMedications.length})
          </button>
          <button
            onClick={() => { setActiveTab('logs'); setSearch(''); setLogHistoryPage(1); }}
            className={`pb-3 px-1 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer whitespace-nowrap ${activeTab === 'logs'
              ? 'border-cyan-600 text-cyan-600 dark:text-cyan-400'
              : 'border-transparent text-neutral-500 dark:text-slate-400 hover:text-neutral-800 dark:hover:text-slate-200'
              }`}
          >
            {nt.medications.tabLogHistory} ({medicationLogs.length})
          </button>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-800 p-3.5 sm:p-4 rounded-2xl shadow-sm min-w-0">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[180px] sm:max-w-xs">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-slate-500" />
              <input
                type="text"
                placeholder={
                  activeTab === 'schedule'
                    ? nt.medications.searchPlaceholder
                    : activeTab === 'logs'
                    ? 'Search logs by patient, medicine, nurse, notes, ID...'
                    : 'Search prescriptions by patient, medicine, ID, status...'
                }
                className="pl-9 pr-8 h-9 py-2 w-full bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-slate-700 rounded-xl text-xs text-neutral-800 dark:text-slate-100 placeholder-neutral-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              {activeTab === 'logs' && loadingMedLogs && (
                <Loader2 size={14} className="absolute right-2.5 top-2.5 text-cyan-600 dark:text-cyan-400 animate-spin" />
              )}
            </div>

            {/* Assigned Patients Badge */}
            <div className="inline-flex items-center gap-1.5 px-3 h-9 bg-neutral-100 dark:bg-slate-800/80 rounded-xl border border-neutral-200 dark:border-slate-700 text-xs font-bold text-cyan-700 dark:text-cyan-300 shrink-0 whitespace-nowrap">
              <UserCheck size={14} className="text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span>Assigned Patients ({scopedMedications.length})</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-start sm:justify-end">
            <select
              id="medication-doctor-filter"
              value={doctorFilter}
              onChange={e => setDoctorFilter(e.target.value)}
              className="flex-1 sm:flex-none sm:w-44 min-w-[140px] h-9 px-3 bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-neutral-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
              aria-label="Filter by Doctor"
            >
              <option value="All">{nt.medications.allDoctors}</option>
              {doctorFilterOptions.map(doc => (
                <option key={doc.id} value={String(doc.id)}>
                  {doc.name}
                </option>
              ))}
            </select>

            {activeTab === 'schedule' && (
              <select
                id="medication-status-filter"
                value={filter}
                onChange={e => setFilter(e.target.value)}
                aria-label="Filter by Status"
                className="flex-1 sm:flex-none sm:w-44 min-w-[140px] h-9 px-3 bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-neutral-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
              >
                <option value="All">{nt.common.allStatus}</option>
                <option value="Upcoming">{nt.medications.statusUpcoming}</option>
                <option value="Due">{nt.medications.statusDue}</option>
                <option value="Given">{nt.medications.filterGiven}</option>
                <option value="Missed">{nt.medications.filterMissed}</option>
              </select>
            )}

            {activeTab === 'ehr' && (
              <select
                id="prescription-status-filter"
                value={prescriptionStatusFilter}
                onChange={e => setPrescriptionStatusFilter(e.target.value as 'All' | 'Active' | 'Completed')}
                aria-label="Filter by Prescription Status"
                className="flex-1 sm:flex-none sm:w-44 min-w-[140px] h-9 px-3 bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-neutral-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
              >
                <option value="All">{nt.common.allStatus}</option>
                <option value="Active">{nt.common.active}</option>
                <option value="Completed">{nt.common.completed}</option>
              </select>
            )}

            {activeTab === 'logs' && (
              <select
                id="medication-log-status-filter"
                value={logStatusFilter}
                onChange={e => setLogStatusFilter(e.target.value as 'All' | 'Administered' | 'Missed' | 'Deleted')}
                aria-label="Filter Log History by Status"
                className="flex-1 sm:flex-none sm:w-44 min-w-[140px] h-9 px-3 bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-neutral-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
              >
                <option value="All">{nt.common.allStatus}</option>
                <option value="Administered">{nt.medications.statusGiven}</option>
                <option value="Missed">{nt.medications.filterMissed}</option>
                <option value="Deleted">{nt.common.deleted}</option>
              </select>
            )}

            {(doctorFilter !== 'All' ||
              search.trim() !== '' ||
              (activeTab === 'schedule'
                ? filter !== 'All'
                : activeTab === 'logs'
                ? logStatusFilter !== 'All'
                : prescriptionStatusFilter !== 'All')) && (
              <button
                type="button"
                onClick={() => {
                  setDoctorFilter('All');
                  setSearch('');
                  setFilter('All');
                  setPrescriptionStatusFilter('All');
                  setLogStatusFilter('All');
                }}
                className="h-9 px-3 bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 border border-neutral-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-neutral-700 dark:text-slate-200 transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                {nt.common.reset}
              </button>
            )}
          </div>
        </div>

        {/* Main Tables */}
        {activeTab === 'schedule' ? (
          <>
            <div className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden min-w-0 w-full">
              <div className="w-full overflow-x-auto table-scroll-safe min-w-0">
                <table className="w-full min-w-[960px] table-auto text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-slate-800/90 text-neutral-500 dark:text-slate-400 border-b border-neutral-200 dark:border-slate-800 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-3 text-center w-14 whitespace-nowrap">Sr. No.</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thPatient}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t('nurse.medications.thDoctorName', 'Doctor Name')}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thMedicineDosage}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thFrequency || 'FREQUENCY'}</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">{t('nurse.medications.thTimeOfDay', 'Time of Day')}</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">{t('nurse.medications.thMealTiming', 'Meal Timing')}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t('nurse.medications.thStartDate', 'Start Date')}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thGivenBy}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thGivenTime}</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">{t('nurse.medications.thLogStatus', 'Log Status')}</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">{nt.medications.thActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-slate-800/80 text-neutral-700 dark:text-slate-200">
                    {filteredSchedules.length === 0 ? (
                      <tr>
                        <td colSpan={12} className="py-12 px-4 text-center">
                          <div className="flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 space-y-2">
                            <Pill size={28} className="text-neutral-300 dark:text-slate-600" />
                            <p className="font-semibold text-neutral-600 dark:text-slate-300 text-xs">
                              No doses found for assigned patients
                            </p>
                            <p className="text-[11px] text-neutral-400 dark:text-slate-500">
                              Currently no active doses scheduled for your assigned patients.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedSchedules.map((row, idx) => {
                        const formattedMealTiming = formatMealTiming(row.meal_timing);
                        const schedPatientName =
                          patientMap[String(row.patient_id)]?.name &&
                          !isPlaceholderPatientName(patientMap[String(row.patient_id)].name)
                            ? patientMap[String(row.patient_id)].name
                            : row.patientName;
                        const cleanMedName = getCleanMedicineName(row);
                        return (
                        <tr key={row.id} className="hover:bg-neutral-50/50 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-3 text-center font-mono font-bold text-neutral-500 dark:text-slate-400 whitespace-nowrap">
                            {(schedulePage - 1) * pageSize + idx + 1}
                          </td>
                          <td className="py-3 px-3 max-w-[160px] min-w-0">
                            <div className="font-semibold text-neutral-900 dark:text-slate-100 truncate" title={schedPatientName}>
                              {schedPatientName}
                            </div>
                            <div className="text-[10px] text-neutral-400 dark:text-slate-500 truncate">
                              {row.room}{row.patient_id && !isNaN(Number(row.patient_id)) ? ` · ID: ${row.patient_id}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-3 max-w-[150px] min-w-0">
                            <span className="font-medium text-neutral-800 dark:text-slate-200 block truncate" title={row.doctor_name || '—'}>
                              {row.doctor_name || '—'}
                            </span>
                          </td>
                          <td className="py-3 px-3 max-w-[180px] min-w-0">
                            <div className="font-semibold text-neutral-800 dark:text-slate-200 flex items-center gap-1.5 min-w-0">
                              <Pill size={12} className="text-cyan-500 shrink-0" />
                              <span className="truncate" title={cleanMedName}>{cleanMedName}</span>
                            </div>
                            <div className="text-[10px] text-neutral-400 dark:text-slate-500 truncate">Dosage: {row.dosage}</div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {(() => {
                              const details = formatFrequencyDetails(row.frequency);
                              return (
                                <div>
                                  <div className="font-semibold text-neutral-800 dark:text-slate-200 text-xs">
                                    {details.label}
                                  </div>
                                  <div className="mt-0.5">
                                    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border', details.badgeCls)}>
                                      {details.countBadge}
                                    </span>
                                  </div>
                                </div>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            <span className="px-2.5 py-1 rounded-full bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800/80 text-cyan-800 dark:text-cyan-300 font-bold text-[11px] whitespace-nowrap">
                              {row.time_of_day_slot || 'Morning'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {formattedMealTiming !== '—' ? (
                              <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300 font-bold text-[11px] whitespace-nowrap">
                                {formattedMealTiming}
                              </span>
                            ) : (
                              <span className="text-neutral-400 dark:text-slate-500">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] font-semibold text-neutral-700 dark:text-slate-300">
                            {formatDisplayDate(row.start_date)}
                          </td>
                          <td className="py-3 px-3 max-w-[140px] min-w-0 text-neutral-600 dark:text-slate-300">
                            {row.nurse_name !== '—' ? (
                              <div className="min-w-0">
                                <span className="font-semibold text-neutral-800 dark:text-slate-200 block truncate" title={row.nurse_name}>{row.nurse_name}</span>
                                <span className="block text-[9px] text-neutral-400 dark:text-slate-500 truncate">Code: {row.nurse_id}</span>
                              </div>
                            ) : '—'}
                          </td>
                          <td className="py-3 px-3 font-mono text-neutral-500 dark:text-slate-400 whitespace-nowrap">{row.administered_time}</td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">
                            {row.status === 'Administered' ? (
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                                Given
                              </span>
                            ) : row.status === 'Missed' ? (
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 whitespace-nowrap">
                                Missed
                              </span>
                            ) : getDoseDisplayStatus(row) === 'Due' ? (
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-800/80 text-orange-700 dark:text-orange-300 whitespace-nowrap">
                                Due
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/80 text-sky-700 dark:text-sky-300 whitespace-nowrap">
                                Upcoming
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            {row.status === 'Administered' || row.status === 'Missed' ? (
                              <div className="flex gap-1.5 justify-end items-center">
                                <ViewActionButton
                                  onClick={() => handleViewLogDetails(row)}
                                  title="View Log Details"
                                  size={16}
                                />
                                <button
                                  onClick={() => handleDeleteLog(row.id)}
                                  disabled={Boolean(busyScheduleIds[row.id])}
                                  title="Reset Status to Due"
                                  className="p-1 text-neutral-400 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            ) : (
                              <div className="flex gap-1.5 justify-end items-center">
                                <button
                                  onClick={() => handleMarkGiven(row.id)}
                                  disabled={Boolean(busyScheduleIds[row.id])}
                                  title="Quick Give (Administer now)"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded-lg shadow-xs transition-colors cursor-pointer flex items-center gap-1 disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  {busyScheduleIds[row.id] ? (
                                    <Loader2 size={11} className="animate-spin" />
                                  ) : (
                                    <UserCheck size={11} />
                                  )} {nt.medications.btnGive}
                                </button>
                                <button
                                  onClick={() => handleMarkMissed(row.id)}
                                  disabled={Boolean(busyScheduleIds[row.id])}
                                  title="Mark dose as Missed"
                                  className="border border-neutral-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 text-[10px] font-bold px-2 py-1 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  {nt.medications.btnMiss}
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                  </tbody>
                </table>
              </div>
            </div>
            <Pagination
              page={schedulePage}
              totalPages={scheduleTotalPages}
              totalItems={filteredSchedules.length}
              pageSize={pageSize}
              onPageChange={setSchedulePage}
              className="border-neutral-200 dark:border-slate-800"
            />
          </>
        ) : activeTab === 'ehr' ? (
          <>
            <div key="ehr-table" className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden min-w-0 w-full">
              <div className="w-full overflow-x-auto table-scroll-safe min-w-0">
                <table className="w-full min-w-[1080px] table-auto text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-slate-800/90 text-neutral-500 dark:text-slate-400 border-b border-neutral-200 dark:border-slate-800 font-bold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-3 px-3 text-center w-14 whitespace-nowrap">Sr. No.</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thPatient}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thMedicineDosage}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t('nurse.medications.schedule', 'Schedule')}</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">{t('nurse.medications.thMealTiming', 'Meal Timing')}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t('nurse.medications.thStartDate', 'Start Date')}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t('nurse.medications.duration', 'Duration')}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t('nurse.medications.thDoctorName', 'Doctor Name')}</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">
                        {t('nurse.medications.thPrescriptionStatus', 'Prescription Status')}
                      </th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">
                        {t('nurse.medications.thLogStatus', 'Log Status')}
                      </th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">{nt.medications.thActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-slate-800/80 text-neutral-700 dark:text-slate-200">
                    {filteredPrescriptions.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-12 px-4 text-center">
                          <div className="flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 space-y-2">
                            <FileText size={28} className="text-neutral-300 dark:text-slate-600" />
                            <p className="font-semibold text-neutral-600 dark:text-slate-300 text-xs">
                              No prescriptions found for assigned patients
                            </p>
                            <p className="text-[11px] text-neutral-400 dark:text-slate-500">
                              Currently no doctor or nurse prescriptions for your assigned patients.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedPrescriptions.map((row, rowIdx) => {
                        const resolvedName =
                          (patientMap[String(row.patient_id)]?.name && !isPlaceholderPatientName(patientMap[String(row.patient_id)].name))
                            ? patientMap[String(row.patient_id)].name
                            : row.patient_name;
                        const freq = formatFrequencyDetails(row.frequency);
                        const slots: string[] = Array.isArray(row.time_of_day) ? row.time_of_day : [];
                        const prescDisplayStatus = getPrescriptionDisplayStatus(row);
                        const durationInfo = computePrescriptionDurationInfo(
                          row.start_date,
                          row.duration_value,
                          row.duration_unit,
                          row.end_date
                        );
                        const isDurationCompleted = durationInfo.isCompleted || prescDisplayStatus === 'Completed';

                        return (
                          <tr
                            key={`ehr-${row.id}-${row.medication_id}-${rowIdx}`}
                            className="hover:bg-neutral-50/60 dark:hover:bg-slate-800/50 transition-colors align-middle"
                          >
                            <td className="py-3 px-3 text-center font-mono font-bold text-neutral-500 dark:text-slate-400 whitespace-nowrap">
                              {(prescriptionPage - 1) * pageSize + rowIdx + 1}
                            </td>
                            {/* Patient */}
                            <td className="py-3 px-3 max-w-[160px] min-w-0">
                              <div className="font-semibold text-neutral-900 dark:text-slate-100 truncate" title={resolvedName}>
                                {resolvedName}
                              </div>
                              <div className="text-[10px] text-neutral-400 dark:text-slate-500 truncate">
                                {row.room || 'Inpatient Ward'}
                                {row.patient_id && !isNaN(Number(row.patient_id)) ? ` · ID: ${row.patient_id}` : ''}
                              </div>
                            </td>

                            {/* Medicine & Dosage */}
                            <td className="py-3 px-3 max-w-[190px] min-w-0">
                              <div className="flex items-start gap-2 min-w-0">
                                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-100 dark:border-cyan-900">
                                  <Pill size={12} className="text-cyan-600 dark:text-cyan-400" />
                                </span>
                                <div className="min-w-0">
                                  <div className="font-semibold text-neutral-900 dark:text-slate-100 leading-snug break-words">
                                    {getCleanMedicineName(row)}
                                  </div>
                                  <div className="text-[10px] text-neutral-500 dark:text-slate-400 truncate">
                                    Dosage: <span className="font-medium text-neutral-700 dark:text-slate-300">{row.dosage}</span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Schedule */}
                            <td className="py-3 px-3 max-w-[150px] min-w-0">
                              <div className="font-semibold text-neutral-800 dark:text-slate-200 text-[11px] truncate">{freq.label}</div>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {slots.length > 0 ? (
                                  slots.map(slot => (
                                    <span
                                      key={slot}
                                      className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800/80 text-cyan-800 dark:text-cyan-300 whitespace-nowrap"
                                    >
                                      {slot}
                                    </span>
                                  ))
                                ) : (
                                  <span className={cn('px-1.5 py-0.5 rounded-md text-[9px] font-bold border whitespace-nowrap', freq.badgeCls)}>
                                    {freq.countBadge}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Meal Timing */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              {formatMealTiming(row.meal_timing) !== '—' ? (
                                <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300 font-bold text-[11px] whitespace-nowrap">
                                  {formatMealTiming(row.meal_timing)}
                                </span>
                              ) : (
                                <span className="text-neutral-400 dark:text-slate-500">—</span>
                              )}
                            </td>

                            {/* Start Date */}
                            <td className="py-3 px-3 whitespace-nowrap font-mono text-[11px] font-semibold text-neutral-700 dark:text-slate-300">
                              {formatDisplayDate(durationInfo.startIso || row.start_date)}
                            </td>

                            {/* Duration */}
                            <td className="py-3 px-3 max-w-[190px] min-w-0">
                              <div className="flex items-center gap-1 text-[11px] font-medium text-neutral-700 dark:text-slate-300 whitespace-nowrap">
                                <Clock size={11} className="text-neutral-400 dark:text-slate-500 shrink-0" />
                                <span>{durationInfo.durationLabel}</span>
                                <span className="text-neutral-400 dark:text-slate-500 font-mono text-[10px]">
                                  ({formatDisplayDate(durationInfo.startIso || row.start_date, false)} → {formatDisplayDate(durationInfo.endIso || row.end_date, false)})
                                </span>
                              </div>
                              {durationInfo.validRange && (
                                <>
                                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-neutral-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                      className={cn(
                                        'h-full rounded-full',
                                        isDurationCompleted
                                          ? 'bg-gradient-to-r from-sky-500 to-emerald-500'
                                          : 'bg-gradient-to-r from-cyan-500 to-teal-500'
                                      )}
                                      style={{ width: `${isDurationCompleted ? 100 : durationInfo.progressPct}%` }}
                                    />
                                  </div>
                                  <div
                                    className={cn(
                                      'mt-1 text-[10px] truncate',
                                      isDurationCompleted
                                        ? 'font-bold text-sky-600 dark:text-sky-400'
                                        : 'text-neutral-400 dark:text-slate-500'
                                    )}
                                  >
                                    {isDurationCompleted
                                      ? 'Completed'
                                      : durationInfo.isEndsToday
                                      ? 'Ends today'
                                      : durationInfo.isUpcoming
                                      ? `Starts ${formatDisplayDate(durationInfo.startIso || row.start_date, false)}`
                                      : `${durationInfo.remainingDays} day${durationInfo.remainingDays === 1 ? '' : 's'} left`}
                                  </div>
                                </>
                              )}
                            </td>

                            {/* Prescribed By */}
                            <td className="py-3 px-3 max-w-[150px] min-w-0">
                              <div className="font-medium text-neutral-800 dark:text-slate-200 truncate" title={row.doctor_name}>
                                {row.doctor_name}
                              </div>
                            </td>

                            {/* Prescription Status */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              {prescDisplayStatus === 'Active' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                  Active
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/80 text-sky-700 dark:text-sky-300 whitespace-nowrap">
                                  <CheckCircle2 size={11} />
                                  Completed
                                </span>
                              )}
                            </td>

                            {/* Log Status (Given / Missed / Due) */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              {(() => {
                                const logStatus = getPrescriptionLogStatus(row);
                                return logStatus === 'Given' ? (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                                    Given
                                  </span>
                                ) : logStatus === 'Missed' ? (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 whitespace-nowrap">
                                    Missed
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border bg-orange-50 dark:bg-orange-950/50 border-orange-200 dark:border-orange-800/80 text-orange-700 dark:text-orange-300 whitespace-nowrap">
                                    Due
                                  </span>
                                );
                              })()}
                            </td>

                            {/* Actions */}
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              {(() => {
                                const rowKey = `ehr-${row.id}-${row.medication_id}-${rowIdx}`;
                                const downloadId = resolvePrescriptionDownloadId(row);
                                const isDownloadingRow = downloadingPrescriptionKey === rowKey;
                                const downloadLabel = nt.medications.btnDownloadPrescription || 'Download Prescription';
                                return (
                                  <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => handleViewPrescription(row)}
                                      title="View Prescription"
                                      aria-label="View Prescription"
                                      className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 transition-colors cursor-pointer"
                                    >
                                      <Eye size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={!downloadId || isDownloadingRow}
                                      onClick={() => handleDownloadPrescription(row, rowKey)}
                                      title={downloadLabel}
                                      aria-label={downloadLabel}
                                      className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                                    >
                                      {isDownloadingRow ? (
                                        <Loader2 size={14} className="animate-spin" />
                                      ) : (
                                        <Download size={14} />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePrescription(row)}
                                      title="Delete Prescription"
                                      aria-label="Delete Prescription"
                                      className="inline-flex items-center justify-center h-8 w-8 rounded-lg border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-neutral-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                );
                              })()}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <Pagination
              page={prescriptionPage}
              totalPages={prescriptionTotalPages}
              totalItems={filteredPrescriptions.length}
              pageSize={pageSize}
              onPageChange={setPrescriptionPage}
              className="border-neutral-200 dark:border-slate-800"
            />
          </>
        ) : (
          <>
            <div className="rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden min-w-0 w-full">
              <div className="w-full overflow-x-auto table-scroll-safe min-w-0">
                <table className="w-full min-w-[980px] table-auto text-left text-xs">
                  <thead className="bg-neutral-50 dark:bg-slate-800/90 text-neutral-500 dark:text-slate-400 border-b border-neutral-200 dark:border-slate-800 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-3 text-center w-14 whitespace-nowrap">Sr. No.</th>
                      <th className="py-3 px-3 whitespace-nowrap">Log ID</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thPatient}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{t('nurse.medications.thDoctorName', 'Doctor Name')}</th>
                      <th className="py-3 px-3 whitespace-nowrap">{nt.medications.thMedicineDosage}</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">{t('nurse.medications.thTimeOfDay', 'Time of Day')}</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">{t('nurse.medications.thMealTiming', 'Meal Timing')}</th>
                      <th className="py-3 px-3 whitespace-nowrap">Recorded By</th>
                      <th className="py-3 px-3 whitespace-nowrap">Logged At</th>
                      <th className="py-3 px-3 text-center whitespace-nowrap">Status</th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">{nt.medications.thActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-slate-800/80 text-neutral-700 dark:text-slate-200">
                    {loadingMedLogs && filteredMedicationLogs.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-12 px-4 text-center">
                          <div className="flex items-center justify-center gap-2 text-neutral-500 dark:text-slate-400 text-xs">
                            <Loader2 size={16} className="animate-spin text-cyan-600 dark:text-cyan-400" />
                            <span>Loading medication log history...</span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredMedicationLogs.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="py-12 px-4 text-center">
                          <div className="flex flex-col items-center justify-center text-neutral-400 dark:text-slate-500 space-y-2">
                            <FileText size={28} className="text-neutral-300 dark:text-slate-600" />
                            <p className="font-semibold text-neutral-600 dark:text-slate-300 text-xs">
                              No medication logs found
                            </p>
                            <p className="text-[11px] text-neutral-400 dark:text-slate-500">
                              Try adjusting the search or status filter criteria.
                            </p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedMedicationLogs.map((log: any, idx: number) => {
                        const logStatusLabel = formatMedicationLogStatus(log.status);
                        const formattedMeal = formatMealTiming(log.meal_timing);
                        return (
                          <tr key={`${log.id ?? 'log'}-${idx}`} className="hover:bg-neutral-50/50 dark:hover:bg-slate-800/50 transition-colors">
                            <td className="py-3 px-3 text-center font-mono font-bold text-neutral-500 dark:text-slate-400 whitespace-nowrap">
                              {(logHistoryPage - 1) * pageSize + idx + 1}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap font-mono">
                              <div className="font-bold text-cyan-700 dark:text-cyan-300">#{log.id ?? '—'}</div>
                              {log.prescription_id && (
                                <div className="text-[10px] text-neutral-400 dark:text-slate-500">Rx #{log.prescription_id}</div>
                              )}
                            </td>
                            <td className="py-3 px-3 max-w-[160px] min-w-0">
                              <div className="font-semibold text-neutral-900 dark:text-slate-100 truncate" title={log.patient_name}>
                                {log.patient_name || '—'}
                              </div>
                              <div className="text-[10px] text-neutral-400 dark:text-slate-500 truncate">
                                {log.room && log.room !== '—' ? `${log.room} · ` : ''}
                                {log.patient_id ? `ID: ${log.patient_id}` : ''}
                              </div>
                            </td>
                            <td className="py-3 px-3 max-w-[150px] min-w-0">
                              <span className="font-medium text-neutral-800 dark:text-slate-200 block truncate" title={log.doctor_name}>
                                {log.doctor_name || '—'}
                              </span>
                            </td>
                            <td className="py-3 px-3 max-w-[190px] min-w-0">
                              <div className="font-semibold text-neutral-800 dark:text-slate-200 flex items-center gap-1.5 min-w-0">
                                <Pill size={12} className="text-cyan-500 shrink-0" />
                                <span className="truncate" title={log.medicine_name}>{log.medicine_name || '—'}</span>
                              </div>
                              <div className="text-[10px] text-neutral-400 dark:text-slate-500 truncate">
                                {log.dosage || '—'}{log.frequency && log.frequency !== '—' ? ` · ${log.frequency}` : ''}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className="px-2.5 py-1 rounded-full bg-cyan-50 dark:bg-cyan-950/50 border border-cyan-200 dark:border-cyan-800/80 text-cyan-800 dark:text-cyan-300 font-bold text-[11px] whitespace-nowrap">
                                {log.time_of_day_slot || '—'}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              {formattedMeal !== '—' ? (
                                <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 text-amber-800 dark:text-amber-300 font-bold text-[11px] whitespace-nowrap">
                                  {formattedMeal}
                                </span>
                              ) : (
                                <span className="text-neutral-400 dark:text-slate-500">—</span>
                              )}
                            </td>
                            <td className="py-3 px-3 max-w-[140px] min-w-0">
                              <div className="font-semibold text-neutral-800 dark:text-slate-200 truncate" title={log.nurse_name}>
                                {log.nurse_name || '—'}
                              </div>
                              {log.nurse_id && (
                                <div className="text-[10px] text-neutral-400 dark:text-slate-500 font-mono">
                                  Nurse ID: {log.nurse_id}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-neutral-600 dark:text-slate-300 whitespace-nowrap">
                              {formatLogTimestamp(log.timestamp || log.created_at)}
                            </td>
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span
                                className={cn(
                                  'px-2.5 py-1 rounded-full text-[10px] font-bold border whitespace-nowrap inline-block',
                                  logStatusLabel === 'Given'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300'
                                    : logStatusLabel === 'Missed'
                                    ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300'
                                    : 'bg-neutral-100 dark:bg-slate-800 border-neutral-200 dark:border-slate-700 text-neutral-600 dark:text-slate-300'
                                )}
                              >
                                {logStatusLabel}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <div className="flex justify-end">
                                <ViewActionButton
                                  onClick={() => handleViewLogDetails(log)}
                                  title="View All Log Details"
                                  size={16}
                                />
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
            <Pagination
              page={logHistoryPage}
              totalPages={logHistoryTotalPages}
              totalItems={filteredMedicationLogs.length}
              pageSize={pageSize}
              onPageChange={setLogHistoryPage}
              className="border-neutral-200 dark:border-slate-800"
            />
          </>
        )}

        {/* Log Medication Modal (Triggered via Header Log Button) */}
        <Sheet open={!!logModalData} onOpenChange={(val) => { if (!val) setLogModalData(null); }}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2 text-sm">
                <ClipboardCheck className="text-cyan-500" size={16} /> Log Medication Dose
              </SheetTitle>
              <SheetCloseButton />
            </SheetHeader>
            <SheetBody>
              {logModalData && (() => {
                const selectedPatientKey = getLogPatientKey({
                  patient_id: logModalData.patientId,
                  patient_name: logModalData.patientName,
                });
                const patientMedications = loggableMedications.filter(
                  m => getLogPatientKey(m) === selectedPatientKey
                );
                const medicationSelectList =
                  patientMedications.length > 0 ? patientMedications : loggableMedications;

                return (
                <form onSubmit={handleLogSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-1.5">
                        Patient *
                      </label>
                      <select
                        className="w-full bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                        value={selectedPatientKey}
                        onChange={e => handleLogModalPatientChange(e.target.value)}
                      >
                        {loggablePatients.map(pat => (
                          <option key={pat.key} value={pat.key}>
                            {pat.name}
                            {pat.patientId && !isNaN(Number(pat.patientId)) ? ` (ID: ${pat.patientId})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-1.5">
                        Medication / Prescription *
                      </label>
                      <select
                        className="w-full bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                        value={logModalData.medicationId}
                        onChange={e => handleLogModalMedicationChange(e.target.value)}
                      >
                        {medicationSelectList.map(med => (
                          <option key={med.medication_id} value={med.medication_id}>
                            {getCleanMedicineName(med)} · {med.dosage}
                            {med.frequency ? ` (${med.frequency})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Selected Patient & Medication Card */}
                  <div className="bg-cyan-50/50 dark:bg-cyan-950/30 border border-cyan-100 dark:border-cyan-900/60 rounded-xl p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-neutral-900 dark:text-slate-100">{logModalData.patientName}</span>
                      <span className="font-mono text-[10px] text-cyan-700 dark:text-cyan-300 bg-cyan-100/60 dark:bg-cyan-900/60 px-2 py-0.5 rounded font-semibold">
                        {logModalData.medicationId}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-neutral-700 dark:text-slate-300">
                      <Pill size={12} className="text-cyan-600 dark:text-cyan-400" />
                      <span className="font-semibold text-neutral-800 dark:text-slate-200">{logModalData.medicineName}</span>
                      <span className="text-neutral-500 dark:text-slate-400">· {logModalData.dosage}</span>
                    </div>
                    {logModalData.room && (
                      <p className="text-[10px] text-neutral-500 dark:text-slate-400">Room / Bed: {logModalData.room}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-1.5">
                        Session of Day *
                      </label>
                      <select
                        className="w-full bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                        value={logModalData.timeSlot}
                        onChange={e => {
                          const newSlot = e.target.value;
                          const existingSlotLog = getStoredMedLog(
                            logModalData.medicationId,
                            newSlot,
                            logModalData.prescriptionDbId,
                            !logModalData.isMultiItem
                          );
                          setLogModalData({
                            ...logModalData,
                            timeSlot: newSlot,
                            timestamp: existingSlotLog?.timestamp
                              ? toLocalDateTimeInputValue(existingSlotLog.timestamp)
                              : logModalData.timestamp,
                            ...(existingSlotLog
                              ? {
                                  status: (existingSlotLog.status === 'Missed' ? 'Missed' : 'Administered') as
                                    | 'Administered'
                                    | 'Missed',
                                  notes: existingSlotLog.notes || '',
                                }
                              : {}),
                          });
                        }}
                      >
                        {(logModalData.availableSlots && logModalData.availableSlots.length > 0
                          ? logModalData.availableSlots
                          : ['Morning', 'Afternoon', 'Evening', 'Night', 'Bedtime', 'As Needed']
                        ).map(slot => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-1.5">
                        Status *
                      </label>
                      <select
                        className="w-full bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                        value={logModalData.status}
                        onChange={e => setLogModalData({ ...logModalData, status: e.target.value as any })}
                      >
                        <option value="Administered">{nt.medications.statusGiven}</option>
                        <option value="Missed">{nt.medications.statusMissedDelayed}</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        <Clock size={11} className="text-cyan-600 dark:text-cyan-400" />
                        Administration Timestamp (Date & Time) *
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setLogModalData({
                            ...logModalData,
                            timestamp: toLocalDateTimeInputValue(),
                          })
                        }
                        className="text-[10px] font-semibold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
                      >
                        {nt.common.now}
                      </button>
                    </div>
                    <input
                      type="datetime-local"
                      required
                      className="w-full bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
                      value={logModalData.timestamp}
                      onChange={e => setLogModalData({ ...logModalData, timestamp: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-1.5">
                      Duty Nurse
                    </label>
                    <input
                      type="text"
                      disabled
                      className="w-full bg-neutral-100 dark:bg-slate-800/60 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-neutral-600 dark:text-slate-300 font-medium"
                      value={currentUser?.name || 'Duty Nurse'}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-1.5">
                      Administration Notes
                    </label>
                    <textarea
                      placeholder="e.g., Patient ingested full oral dose with water, vitals stable."
                      rows={3}
                      className="w-full bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-slate-100 placeholder-neutral-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none"
                      value={logModalData.notes}
                      onChange={e => setLogModalData({ ...logModalData, notes: e.target.value })}
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-slate-800">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setLogModalData(null)}
                      className="text-xs font-semibold cursor-pointer"
                    >
                      {nt.common.cancel}
                    </Button>
                    <Button
                      type="submit"
                      disabled={isSubmittingLog}
                      className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs cursor-pointer shadow-sm"
                    >
                      {isSubmittingLog && <Loader2 size={13} className="mr-1.5 animate-spin" />}
                      {nt.medications.btnSaveLog}
                    </Button>
                  </div>
                </form>
                );
              })()}
            </SheetBody>
          </SheetContent>
        </Sheet>


        {/* Prescription Details Drawer / Modal */}
        <Sheet open={!!selectedMedDetail} onOpenChange={(val) => { if (!val) setSelectedMedDetail(null); }}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-1.5 text-sm">
                <FileText className="text-cyan-500" size={16} /> Prescription Record Details
                {loadingPrescriptionDetail && <Loader2 size={13} className="animate-spin text-cyan-500 ml-1" />}
              </SheetTitle>
              <SheetCloseButton />
            </SheetHeader>
            <SheetBody>
              {selectedMedDetail && (
                <DetailViewBody onClose={() => setSelectedMedDetail(null)}>
                  {resolvePrescriptionDownloadId(selectedMedDetail) && (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={downloadingPrescription}
                        onClick={() => handleDownloadPrescription(selectedMedDetail)}
                        className="h-8 text-xs font-semibold border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300 bg-cyan-50/70 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 cursor-pointer"
                      >
                        {downloadingPrescription ? (
                          <Loader2 size={13} className="mr-1.5 animate-spin" />
                        ) : (
                          <Download size={13} className="mr-1.5" />
                        )}
                        {nt.medications.btnDownloadPrescription}
                      </Button>
                    </div>
                  )}

                  <DetailViewGrid>
                    <DetailViewField
                      label="Prescription Number"
                      value={selectedMedDetail.prescription_number || selectedMedDetail.medication_id}
                      variant="highlight"
                    />
                    <DetailViewField
                      label="Prescription Status"
                      value={getPrescriptionDisplayStatus(selectedMedDetail)}
                      variant="badge"
                      badgeActive={getPrescriptionDisplayStatus(selectedMedDetail) === 'Active'}
                    />
                    <DetailViewField
                      label="Log Status"
                      value={getPrescriptionLogStatus(selectedMedDetail)}
                      variant="badge"
                      badgeActive={getPrescriptionLogStatus(selectedMedDetail) === 'Given'}
                    />
                    <DetailViewField
                      label="Patient Name"
                      value={
                        (patientMap[String(selectedMedDetail.patient_id)]?.name && !isPlaceholderPatientName(patientMap[String(selectedMedDetail.patient_id)].name))
                          ? patientMap[String(selectedMedDetail.patient_id)].name
                          : selectedMedDetail.patient_name
                      }
                    />
                    <DetailViewField
                      label="Patient ID"
                      value={selectedMedDetail.patient_id && !isNaN(Number(selectedMedDetail.patient_id)) ? String(selectedMedDetail.patient_id) : '—'}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Appointment ID"
                      value={selectedMedDetail.appointment_id ? `#${selectedMedDetail.appointment_id}` : '—'}
                      variant="mono"
                    />
                    <DetailViewField label="Prescribed By" value={selectedMedDetail.doctor_name} />
                    <DetailViewField
                      label="Doctor ID"
                      value={selectedMedDetail.doctor_id && !isNaN(Number(selectedMedDetail.doctor_id)) ? String(selectedMedDetail.doctor_id) : '—'}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Medicine Name"
                      value={getCleanMedicineName(selectedMedDetail)}
                    />
                    <DetailViewField label="Dosage" value={selectedMedDetail.dosage} />
                    <DetailViewField label="Frequency" value={selectedMedDetail.frequency} />
                    <DetailViewField label="Start Date" value={selectedMedDetail.start_date} variant="mono" />
                    <DetailViewField label="End Date" value={selectedMedDetail.end_date} variant="mono" />
                    <DetailViewField
                      label="Meal Timing"
                      value={formatMealTiming(selectedMedDetail.meal_timing)}
                    />
                    <DetailViewField label="Duration" value={`${selectedMedDetail.duration_value || '7'} ${selectedMedDetail.duration_unit || 'Days'}`} />
                  </DetailViewGrid>

                  {Array.isArray(selectedMedDetail.prescription_items) && selectedMedDetail.prescription_items.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-slate-400">
                        Prescribed Medicines
                      </span>
                      <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-slate-800">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead>
                            <tr className="bg-neutral-50 dark:bg-slate-800/80 border-b border-neutral-200 dark:border-slate-700 text-neutral-500 dark:text-slate-400 font-bold uppercase text-[9px]">
                              <th className="p-2.5">Medicine</th>
                              <th className="p-2.5">Dosage</th>
                              <th className="p-2.5">Frequency</th>
                              <th className="p-2.5">Duration</th>
                              <th className="p-2.5 text-right">Qty</th>
                              <th className="p-2.5">Instructions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-100 dark:divide-slate-800">
                            {selectedMedDetail.prescription_items.map((item: any, idx: number) => (
                              <tr key={item.id ?? idx} className="hover:bg-neutral-50/50 dark:hover:bg-slate-800/40">
                                <td className="p-2.5 font-semibold text-neutral-900 dark:text-slate-100">
                                  {(item.medicine_id && medicinesMap[String(item.medicine_id)]) ||
                                    item.medicine_name ||
                                    (item.medicine_id ? `Medicine #${item.medicine_id}` : '—')}
                                </td>
                                <td className="p-2.5 text-neutral-700 dark:text-slate-300">{item.dosage || '—'}</td>
                                <td className="p-2.5 text-neutral-700 dark:text-slate-300">{item.frequency || '—'}</td>
                                <td className="p-2.5 text-neutral-700 dark:text-slate-300">
                                  {item.duration_days ? `${item.duration_days} Days` : '—'}
                                </td>
                                <td className="p-2.5 text-right font-semibold text-neutral-900 dark:text-slate-100">
                                  {item.quantity ?? '—'}
                                </td>
                                <td className="p-2.5 text-neutral-600 dark:text-slate-300">{item.instructions || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {(selectedMedDetail.meal_timing || selectedMedDetail.time_of_day) && (
                    <div className="space-y-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-slate-400">
                        Sig / Clinical Instructions
                      </span>
                      <p className="text-cyan-800 dark:text-cyan-300 bg-cyan-50/50 dark:bg-cyan-950/30 p-2.5 rounded-xl border border-cyan-100/50 dark:border-cyan-900/60 font-medium leading-relaxed text-xs">
                        {getMedInstructionString(selectedMedDetail)}
                      </p>
                    </div>
                  )}

                  {selectedMedDetail.special_instructions && (
                    <div className="space-y-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-slate-400">
                        Special Notes
                      </span>
                      <p className="text-neutral-700 dark:text-slate-300 bg-neutral-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-neutral-100 dark:border-slate-700 italic text-xs">
                        {selectedMedDetail.special_instructions}
                      </p>
                    </div>
                  )}
                </DetailViewBody>
              )}
            </SheetBody>
          </SheetContent>
        </Sheet>

        {/* Log Details Modal (GET /api/v1/nurses/medication-logs/{log_id}) */}
        <Sheet open={!!selectedLogDetail} onOpenChange={(val) => { if (!val) setSelectedLogDetail(null); }}>
          <SheetContent>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-1.5 text-sm">
                <FileText className="text-cyan-500" size={16} /> Medication Log Details
                {loadingLogDetail && <Loader2 size={13} className="animate-spin text-cyan-500 ml-1" />}
              </SheetTitle>
              <SheetCloseButton />
            </SheetHeader>
            <SheetBody>
              {selectedLogDetail && (
                <DetailViewBody onClose={() => setSelectedLogDetail(null)}>
                  <DetailViewGrid>
                    <DetailViewField
                      label="Log ID"
                      value={selectedLogDetail.log_id || selectedLogDetail.id ? `#${selectedLogDetail.log_id || selectedLogDetail.id}` : '—'}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Prescription ID"
                      value={selectedLogDetail.prescription_id ? `#${selectedLogDetail.prescription_id}` : '—'}
                      variant="mono"
                    />
                    <DetailViewField
                      label="Patient"
                      value={
                        (patientMap[String(selectedLogDetail.patient_id)]?.name && !isPlaceholderPatientName(patientMap[String(selectedLogDetail.patient_id)].name))
                          ? `${patientMap[String(selectedLogDetail.patient_id)].name}${selectedLogDetail.patient_id ? ` (ID: ${selectedLogDetail.patient_id})` : ''}`
                          : `${selectedLogDetail.patientName || selectedLogDetail.patient_name || '—'}${selectedLogDetail.patient_id ? ` (ID: ${selectedLogDetail.patient_id})` : ''}`
                      }
                      fullWidth
                    />
                    <DetailViewField
                      label="Doctor Name"
                      value={selectedLogDetail.doctor_name || '—'}
                    />
                    <DetailViewField
                      label="Medicine Name"
                      value={selectedLogDetail.medicine_name || getCleanMedicineName(selectedLogDetail)}
                    />
                    <DetailViewField label="Dosage" value={selectedLogDetail.dosage || '—'} />
                    <DetailViewField label="Frequency" value={selectedLogDetail.frequency || '—'} />
                    <DetailViewField label="Time of Day" value={selectedLogDetail.time_of_day_slot || selectedLogDetail.scheduledTime || '—'} />
                    <DetailViewField
                      label="Meal Timing"
                      value={formatMealTiming(selectedLogDetail.meal_timing)}
                    />
                    {selectedLogDetail.start_date && (
                      <DetailViewField
                        label="Start Date"
                        value={formatDisplayDate(selectedLogDetail.start_date)}
                        variant="mono"
                      />
                    )}
                    <DetailViewField
                      label="Status"
                      value={formatMedicationLogStatus(selectedLogDetail.status)}
                      variant="badge"
                      badgeActive={formatMedicationLogStatus(selectedLogDetail.status) === 'Given'}
                    />
                    <DetailViewField
                      label="Recorded By"
                      value={
                        selectedLogDetail.nurse_name && selectedLogDetail.nurse_name !== '—'
                          ? `${selectedLogDetail.nurse_name}${selectedLogDetail.nurse_id && selectedLogDetail.nurse_id !== '—' && selectedLogDetail.nurse_id !== 'NUR' ? ` (ID: ${selectedLogDetail.nurse_id})` : ''}`
                          : selectedLogDetail.nurse_id
                          ? `Nurse #${selectedLogDetail.nurse_id}`
                          : '—'
                      }
                    />
                    <DetailViewField
                      label="Logged / Given Time"
                      value={
                        selectedLogDetail.timestamp
                          ? formatLogTimestamp(selectedLogDetail.timestamp)
                          : selectedLogDetail.administered_time || '—'
                      }
                      variant="mono"
                    />
                    <DetailViewField
                      label="Created At"
                      value={selectedLogDetail.created_at ? formatLogTimestamp(selectedLogDetail.created_at) : '—'}
                      variant="mono"
                    />
                  </DetailViewGrid>

                  <div className="space-y-1">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-slate-400">Notes</span>
                    <p className="text-neutral-700 dark:text-slate-300 bg-neutral-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-neutral-100 dark:border-slate-700 italic text-xs">
                      <ExpandableText text={selectedLogDetail.notes || 'No notes recorded.'} maxLength={160} />
                    </p>
                  </div>

                  {selectedLogDetail.special_instructions && (
                    <div className="space-y-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-slate-400">Special Instructions</span>
                      <p className="text-neutral-700 dark:text-slate-300 bg-neutral-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-neutral-100 dark:border-slate-700 text-xs">
                        {selectedLogDetail.special_instructions}
                      </p>
                    </div>
                  )}

                  {(selectedLogDetail.cancelled_at ||
                    selectedLogDetail.cancellation_reason ||
                    selectedLogDetail.cancelled_by_name ||
                    formatMedicationLogStatus(selectedLogDetail.status) === 'Deleted') && (
                    <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 space-y-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                        Cancellation / Deletion Details
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <DetailViewField
                          label="Cancelled By"
                          value={
                            selectedLogDetail.cancelled_by_name ||
                            (selectedLogDetail.cancelled_by ? `User #${selectedLogDetail.cancelled_by}` : '—')
                          }
                        />
                        <DetailViewField
                          label="Cancelled At"
                          value={selectedLogDetail.cancelled_at ? formatLogTimestamp(selectedLogDetail.cancelled_at) : '—'}
                          variant="mono"
                        />
                        <DetailViewField
                          label="Cancellation Reason"
                          value={selectedLogDetail.cancellation_reason || '—'}
                          fullWidth
                        />
                      </div>
                    </div>
                  )}
                </DetailViewBody>
              )}
            </SheetBody>
          </SheetContent>
        </Sheet>

      </ResponsiveLayout>
    </AppThemeProvider>
  );
}
