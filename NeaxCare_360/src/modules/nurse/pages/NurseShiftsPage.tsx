import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Calendar,
  Clock,
  ClipboardCheck,
  FileText,
  Plus,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  CalendarDays,
  Sparkles,
  Users,
  UserCheck,
  LogIn,
  LogOut,
  X,
  Search,
  CalendarRange,
  Clock3,
  Briefcase,
  AlertTriangle,
  Eye,
  Pencil,
  Trash2,
  ListChecks,
  User,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { DataTable, StatusBadge } from '@/modules/pharmacy/components';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { useToast } from '@/hooks/useToast';
import {
  getNurseByIdApi,
  getNurseDashboardApi,
  getNurseShiftDetailsApi,
  listNurseShiftsApi,
  listNurseAttendanceApi,
  recordNurseAttendanceApi,
  listNurseHandoverNotesApi,
  getNurseHandoverNoteByIdApi,
  createNurseHandoverNoteApi,
  updateNurseHandoverNoteApi,
  createNurseShiftApi,
  getStaffByIdApi,
  getStaffScheduleApi,
  listStaffApi,
  listNursesApi,
  listNursePatientsApi,
  listPatientsApi,
  parseNurseId,
  type NurseShiftDetail,
  type Staff,
  type StaffScheduleSlot,
  type NurseHandoverNoteCreate,
  type NurseHandoverNoteUpdate,
  type PatientHandoverItemCreate,
  type PatientHandoverItemResponse,
} from '@/api/api';
import {
  buildWeeklySlotsFromNurseShifts,
  formatLocalIsoDate,
  isNurseProfileForUser,
  isStaffProfileForUser,
  matchLoggedInNurse,
  matchLoggedInStaff,
  normalizeScheduleDayOfWeek,
  resolveValidEntityId,
} from '../services/nurseIdentityRules';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';

import { useNurseTranslation } from '../i18n';
import {
  computeWorkHoursSummary,
  evaluateAttendanceTimingFlags,
} from '../services/nurseAttendanceRules';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export const DAY_FULL_NAMES: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export const DAY_TO_API: Record<string, number> = {
  Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6,
};

export function formatShiftTime(timeValue?: string): string {
  if (!timeValue) return '—';
  const trimmed = String(timeValue).trim();
  if (/^\d{1,2}:\d{2}\s*(AM|PM)$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (trimmed.includes('T')) {
    try {
      const date = new Date(trimmed);
      if (!isNaN(date.getTime())) {
        return new Intl.DateTimeFormat('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
          timeZone: 'UTC',
        }).format(date);
      }
    } catch {
      // fallback
    }
  }
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return trimmed;
  let hours = Number(match[1]);
  const minutes = match[2];
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

export function parseTimeToMinutes(t?: string | null): number | null {
  if (!t) return null;
  const trimmed = String(t).trim();
  const ampmMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = parseInt(ampmMatch[2], 10);
    const ampm = ampmMatch[3]?.toUpperCase();
    if (ampm === 'PM' && hours < 12) hours += 12;
    if (ampm === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  }
  return null;
}

export function AttendanceStatusBadge({ status }: { status?: string }) {
  const s = String(status || '').toLowerCase().trim();
  if (s === 'present' || s === 'on time' || s === 'completed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        {status || 'Present'}
      </span>
    );
  }
  if (s === 'late') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        Late
      </span>
    );
  }
  if (s.includes('early') || s.includes('departure')) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
        Early Departure
      </span>
    );
  }
  if (s === 'absent') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        Absent
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30">
      <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
      {status || 'Scheduled'}
    </span>
  );
}

interface ApiShiftOption {
  id: number;
  shift_name: string;
  shift_date: string;
  start_time?: string;
  end_time?: string;
  ward?: string;
}

interface DirectoryNurseOption {
  id: number;
  name: string;
  code?: string;
}

interface DirectoryPatientOption {
  id: number;
  name: string;
  ward?: string;
}

interface PatientHandoverFormRow {
  key: string;
  patient_id: string;
  incoming_nurse_id: string;
  patient_update: string;
  pending_tasks_text: string;
}

interface HandoverFormState {
  shift_id: string;
  upcoming_nurse_id: string;
  handover_date: string;
  status: string;
  summary: string;
  notes: string;
  patient_handovers: PatientHandoverFormRow[];
}

interface HandoverRecord {
  handover_id: number;
  outgoing_nurse_id: number;
  outgoing_nurse_name?: string | null;
  incoming_nurse_id?: number | null;
  incoming_nurse_name?: string | null;
  patient_id?: number | null;
  patient_name?: string | null;
  pending_tasks?: string | null;
  shift_id?: number | null;
  handover_date: string;
  summary: string;
  notes?: string | null;
  acceptance_status: string;
  patient_handovers: PatientHandoverItemResponse[];
  created_at?: string;
  updated_at?: string;
}

function createEmptyPatientHandoverRow(defaultIncomingNurseId = ''): PatientHandoverFormRow {
  return {
    key: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    patient_id: '',
    incoming_nurse_id: defaultIncomingNurseId,
    patient_update: '',
    pending_tasks_text: '',
  };
}

function parsePendingTasksText(text: string): string[] {
  return String(text || '')
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizeHandoverNote(n: any): HandoverRecord {
  const handoverId = Number(n?.handover_id ?? n?.id ?? 0);
  const rawPatientHandovers = Array.isArray(n?.patient_handovers) ? n.patient_handovers : [];
  return {
    handover_id: handoverId,
    outgoing_nurse_id: Number(n?.outgoing_nurse_id ?? n?.nurse_id ?? 0),
    outgoing_nurse_name: n?.outgoing_nurse_name ?? null,
    incoming_nurse_id: n?.incoming_nurse_id !== undefined && n?.incoming_nurse_id !== null
      ? Number(n.incoming_nurse_id)
      : n?.upcoming_nurse_id !== undefined && n?.upcoming_nurse_id !== null
      ? Number(n.upcoming_nurse_id)
      : null,
    incoming_nurse_name: n?.incoming_nurse_name ?? null,
    patient_id: n?.patient_id !== undefined && n?.patient_id !== null ? Number(n.patient_id) : null,
    patient_name: n?.patient_name ?? null,
    pending_tasks: typeof n?.pending_tasks === 'string'
      ? n.pending_tasks
      : Array.isArray(n?.pending_tasks)
      ? n.pending_tasks.join(', ')
      : null,
    shift_id: n?.shift_id !== undefined && n?.shift_id !== null ? Number(n.shift_id) : null,
    handover_date: n?.handover_date || (n?.created_at ? String(n.created_at).split('T')[0] : new Date().toISOString().split('T')[0]),
    summary: String(n?.summary || ''),
    notes: n?.notes ?? null,
    acceptance_status: String(n?.acceptance_status || n?.status || 'Pending'),
    patient_handovers: rawPatientHandovers.map((item: any) => ({
      patient_id: Number(item?.patient_id ?? 0),
      incoming_nurse_id: Number(item?.incoming_nurse_id ?? 0),
      patient_update: String(item?.patient_update || ''),
      pending_tasks: Array.isArray(item?.pending_tasks)
        ? item.pending_tasks.map((t: any) => String(t)).filter(Boolean)
        : typeof item?.pending_tasks === 'string'
        ? parsePendingTasksText(item.pending_tasks)
        : [],
    })),
    created_at: n?.created_at,
    updated_at: n?.updated_at,
  };
}

function extractApiErrorMessage(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((d: any) => {
        const loc = Array.isArray(d?.loc) ? d.loc.slice(1).join('.') : '';
        return loc ? `${loc}: ${d?.msg || 'Invalid value'}` : String(d?.msg || d);
      })
      .join(' | ');
  }
  if (typeof detail === 'string' && detail.trim()) return detail.trim();
  const msg = err?.response?.data?.message || err?.message;
  return typeof msg === 'string' && msg.trim() ? msg.trim() : fallback;
}

function HandoverStatusBadge({ status }: { status?: string }) {
  const raw = String(status || 'Pending').trim() || 'Pending';
  const s = raw.toLowerCase();
  if (s === 'accepted' || s === 'completed' || s === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        {raw}
      </span>
    );
  }
  if (s === 'rejected' || s === 'declined' || s === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
        {raw}
      </span>
    );
  }
  if (s === 'in progress' || s === 'in_progress') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/30">
        <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
        {raw}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
      {raw}
    </span>
  );
}

interface ShiftEntryRecord {
  id: string;
  date: string;
  shift: string;
  ward: string;
  status: string;
  notes?: string | null;
}

interface AttendanceRecordItem {
  id: string;
  date: string;
  checkIn: string;
  checkOut?: string;
  status: string;
  notes?: string | null;
  nurseId?: number | string;
  source?: string;
}

function formatSlotDuration(slot: StaffScheduleSlot): string {
  if (typeof slot.slot_duration_minutes === 'number' && slot.slot_duration_minutes > 0) {
    const mins = slot.slot_duration_minutes;
    return mins >= 60 && mins % 60 === 0 ? `${mins / 60}h` : `${mins}m`;
  }
  const startM = parseTimeToMinutes(slot.start_time);
  const endM = parseTimeToMinutes(slot.end_time);
  if (startM !== null && endM !== null) {
    const diff = endM >= startM ? endM - startM : 24 * 60 - startM + endM;
    if (diff > 0) {
      return diff >= 60 && diff % 60 === 0 ? `${diff / 60}h` : `${diff}m`;
    }
  }
  return '—';
}

function extractScheduleSlots(res: any): StaffScheduleSlot[] {
  if (!res) return [];
  const rawSched: any = res?.data?.data ?? res?.data ?? res;
  const rawList: StaffScheduleSlot[] = Array.isArray(rawSched)
    ? rawSched
    : Array.isArray(rawSched?.items)
    ? rawSched.items
    : Array.isArray(rawSched?.data)
    ? rawSched.data
    : [];

  const seen = new Set<string>();
  const unique: StaffScheduleSlot[] = [];
  for (const slot of rawList) {
    if (!slot) continue;
    const normalizedDay = normalizeScheduleDayOfWeek((slot as any).day_of_week);
    if (normalizedDay === null) continue;
    const normalizedSlot: StaffScheduleSlot = {
      ...slot,
      day_of_week: normalizedDay,
    };
    const key = normalizedSlot.id
      ? `id-${normalizedSlot.id}`
      : `${normalizedSlot.day_of_week}-${normalizedSlot.start_time}-${normalizedSlot.end_time}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(normalizedSlot);
    }
  }
  return unique.sort((a, b) =>
    String(a.start_time || '').localeCompare(String(b.start_time || ''))
  );
}

function extractPaginatedListAndPages(res: any): { items: any[]; pages: number } {
  if (!res) return { items: [], pages: 1 };
  const raw: any = res?.data ?? res;
  const inner: any = raw?.data ?? raw;
  const items: any[] = Array.isArray(inner?.items)
    ? inner.items
    : Array.isArray(raw?.items)
    ? raw.items
    : Array.isArray(inner)
    ? inner
    : Array.isArray(raw)
    ? raw
    : [];
  const total = Number(inner?.total ?? raw?.total ?? items.length);
  const size = Number(inner?.size ?? raw?.size ?? 20) || 20;
  const pages = Number(
    inner?.pages ?? raw?.pages ?? (total > 0 ? Math.ceil(total / size) : 1)
  );
  return { items, pages: Math.max(1, pages) };
}

// Module-level cache to remember verified nurse & staff IDs per authenticated user
let cachedNurseStaffIds: {
  authUserId: string | number | null;
  email: string;
  nurseId: number;
  staffId: number | null;
} | null = null;

export function NurseShiftsPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
    addHandoverNote: addContextHandoverNote,
    markAttendance: markContextAttendance,
  } = useApp();

  const { toast } = useToast();

  // Active Nurse Identification (scoped per user, resolved authoritatively from backend)
  const activeNurseId = useMemo(() => {
    const authUserId = resolveValidEntityId(currentUser?.id);
    const userKey = authUserId ? `nexacare_nurse_id_u_${authUserId}` : null;
    const userCached = userKey ? resolveValidEntityId(localStorage.getItem(userKey)) : null;
    if (userCached !== null) {
      return userCached;
    }
    const explicitUserNurse =
      resolveValidEntityId((currentUser as any)?.nurseId) ??
      resolveValidEntityId((currentUser as any)?.nurse_id);
    if (explicitUserNurse !== null) {
      return explicitUserNurse;
    }
    if (!authUserId) {
      return parseNurseId(currentNurseId || 1);
    }
    return 0;
  }, [currentNurseId, currentUser]);

  // State for live API data
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Nurse Profile from GET /api/v1/nurses/{nurse_id}
  const [resolvedNurseId, setResolvedNurseId] = useState<number | null>(null);
  const [nurseDetails, setNurseDetails] = useState<any | null>(null);

  // Shift Details from GET /api/v1/nurses/{nurse_id}/shift-details
  const [currentShiftDetail, setCurrentShiftDetail] = useState<NurseShiftDetail | null>(null);

  // Staff Details & Weekly Schedule from GET /api/v1/staff/{staff_id} and GET /api/v1/staff/{staff_id}/schedule
  const [resolvedStaffId, setResolvedStaffId] = useState<number | null>(null);
  const [staffDetails, setStaffDetails] = useState<Staff | null>(null);
  const [dutySchedule, setDutySchedule] = useState<StaffScheduleSlot[]>([]);

  // Lists - strictly fetched from backend
  const [shifts, setShifts] = useState<ShiftEntryRecord[]>([]);
  const [apiShifts, setApiShifts] = useState<ApiShiftOption[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecordItem[]>([]);
  const [notes, setNotes] = useState<HandoverRecord[]>([]);

  // Filter & Search states
  const [shiftFilter, setShiftFilter] = useState<string>('All');
  const [shiftSearch, setShiftSearch] = useState<string>('');
  const [attendanceFilter, setAttendanceFilter] = useState<string>('All');
  const [attendanceSearch, setAttendanceSearch] = useState<string>('');

  // Handover directory, filters & modal states
  const [availableNurses, setAvailableNurses] = useState<DirectoryNurseOption[]>([]);
  const [availablePatients, setAvailablePatients] = useState<DirectoryPatientOption[]>([]);
  const [handoverLoading, setHandoverLoading] = useState<boolean>(false);
  const [handoverSearch, setHandoverSearch] = useState<string>('');
  const [handoverStatusFilter, setHandoverStatusFilter] = useState<string>('');
  const [handoverStartDate, setHandoverStartDate] = useState<string>('');
  const [handoverEndDate, setHandoverEndDate] = useState<string>('');
  const [handoverShiftFilter, setHandoverShiftFilter] = useState<string>('');

  // Active Tab state: 'shifts' | 'attendance' | 'handover'
  const [activeTab, setActiveTab] = useState<'shifts' | 'attendance' | 'handover'>('shifts');

  // Create / Edit Handover form state (aligned to NurseHandoverNoteCreate/Update without duplicate fields)
  const [editingHandoverId, setEditingHandoverId] = useState<number | null>(null);
  const [loadingHandoverForEdit, setLoadingHandoverForEdit] = useState<boolean>(false);
  const [handoverForm, setHandoverForm] = useState<HandoverFormState>(() => ({
    shift_id: '',
    upcoming_nurse_id: '',
    handover_date: new Date().toISOString().split('T')[0],
    status: 'Pending',
    summary: '',
    notes: '',
    patient_handovers: [],
  }));
  const [isSubmittingNote, setIsSubmittingNote] = useState<boolean>(false);
  const [isMarkingAttendance, setIsMarkingAttendance] = useState<boolean>(false);

  // View Handover Detail modal state (GET /api/v1/nurses/{nurse_id}/handover-notes/{note_id})
  const [showViewHandoverModal, setShowViewHandoverModal] = useState<boolean>(false);
  const [loadingHandoverDetail, setLoadingHandoverDetail] = useState<boolean>(false);
  const [selectedHandoverDetail, setSelectedHandoverDetail] = useState<HandoverRecord | null>(null);

  // Modal for recording attendance (POST /api/v1/nurses/{nurse_id}/attendance)
  const [showAttendanceModal, setShowAttendanceModal] = useState<boolean>(false);
  const [attendanceForm, setAttendanceForm] = useState<{
    action: 'check_in' | 'check_out';
    notes: string;
  }>({
    action: 'check_in',
    notes: '',
  });

  // Modal for scheduling nurse shift (Swagger: POST /api/v1/nurses/{nurse_id}/shifts)
  const [showAddShiftModal, setShowAddShiftModal] = useState<boolean>(false);
  const [showCreateHandoverModal, setShowCreateHandoverModal] = useState<boolean>(false);
  const [newShiftForm, setNewShiftForm] = useState({
    shift_name: '',
    shift_date: new Date().toISOString().split('T')[0],
    start_time: '',
    end_time: '',
    notes: '',
  });
  const [isCreatingShift, setIsCreatingShift] = useState<boolean>(false);

  useOverlayScrollLock(showAttendanceModal || showAddShiftModal || showCreateHandoverModal || showViewHandoverModal);

  // Guard to prevent concurrent duplicate API calls and network storms
  const isFetchingRef = useRef<boolean>(false);
  // Cache to store the verified nurseId and staffId so lookup runs only once per user
  const resolvedDbIdsRef = useRef<{
    authUserId: string | number | null;
    email: string;
    nurseId: number;
    staffId: number | null;
  } | null>(cachedNurseStaffIds);
  // Guard to run mount fetch strictly once per page visit or user session
  const hasMountedRef = useRef<boolean>(false);
  const lastFetchedUserIdRef = useRef<string | number | null>(null);

  // Fetch all live data for the active nurse strictly from Swagger backend APIs
  const fetchShiftData = useCallback(async (isManualRefresh = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setApiError(null);

    const rawAuthId = currentUser?.id ?? null;
    const authUserId = resolveValidEntityId(rawAuthId);
    const currentEmail = String(currentUser?.email || '').trim().toLowerCase();
    const userIdentity = {
      authUserId,
      dbId: resolveValidEntityId(currentUser?.dbId),
      email: currentUser?.email ?? null,
      name: currentUser?.name ?? null,
      userCode: currentUser?.userCode ?? null,
      explicitStaffId: resolveValidEntityId(
        (currentUser as any)?.staff_id ?? (currentUser as any)?.staffId
      ),
    };

    const isCacheValidForUser = (
      entry: typeof cachedNurseStaffIds
    ): entry is NonNullable<typeof cachedNurseStaffIds> =>
      Boolean(
        entry &&
          entry.authUserId === rawAuthId &&
          (!currentEmail || entry.email === currentEmail) &&
          entry.nurseId > 0
      );

    const cachedForCurrentUser = !isManualRefresh
      ? isCacheValidForUser(resolvedDbIdsRef.current)
        ? resolvedDbIdsRef.current
        : isCacheValidForUser(cachedNurseStaffIds)
        ? cachedNurseStaffIds
        : null
      : null;

    const userKey = rawAuthId ? `nexacare_nurse_id_u_${rawAuthId}` : null;
    const staffUserKey = rawAuthId ? `nexacare_staff_id_u_${rawAuthId}` : null;
    const userCachedNurseId = userKey ? resolveValidEntityId(localStorage.getItem(userKey)) : null;
    const userCachedStaffId = staffUserKey
      ? resolveValidEntityId(localStorage.getItem(staffUserKey))
      : null;

    let validNurseId: number =
      cachedForCurrentUser?.nurseId ||
      (!isManualRefresh ? userCachedNurseId : null) ||
      0;

    let validStaffId: number | null =
      cachedForCurrentUser?.staffId ??
      (!isManualRefresh ? userCachedStaffId : null) ??
      null;

    const fetchAllRegisteredNurses = async (): Promise<any[]> => {
      const collected: any[] = [];
      try {
        const firstRes = await listNursesApi({ page: 1, size: 20 });
        const { items: firstItems, pages } = extractPaginatedListAndPages(firstRes);
        collected.push(...firstItems);
        const maxPages = Math.min(pages, 10);
        if (maxPages > 1) {
          const rest = await Promise.allSettled(
            Array.from({ length: maxPages - 1 }, (_, i) =>
              listNursesApi({ page: i + 2, size: 20 })
            )
          );
          rest.forEach((r) => {
            if (r.status === 'fulfilled') {
              collected.push(...extractPaginatedListAndPages(r.value).items);
            }
          });
        }
      } catch {
        // return collected so far
      }
      return collected;
    };

    const findMatchingStaffInBackend = async (
      lookupEmail?: string | null,
      lookupName?: string | null,
      lookupCode?: string | null,
      explicitStaff?: number | null
    ): Promise<number | null> => {
      const searchTerms = [lookupEmail, lookupName].filter(
        (v): v is string => Boolean(v && String(v).trim())
      );

      for (const term of searchTerms) {
        try {
          const qRes = await listStaffApi({ q: String(term).trim(), page: 1, size: 20 });
          const { items } = extractPaginatedListAndPages(qRes);
          const hit = matchLoggedInStaff(items, {
            email: lookupEmail,
            name: lookupName,
            userCode: lookupCode,
            explicitStaffId: explicitStaff,
          });
          if (hit?.id && resolveValidEntityId(hit.id)) {
            return resolveValidEntityId(hit.id);
          }
        } catch {
          // continue to paginated fallback
        }
      }

      try {
        const firstRes = await listStaffApi({ page: 1, size: 20 });
        const { items: firstItems, pages } = extractPaginatedListAndPages(firstRes);
        const allStaff: any[] = [...firstItems];
        const firstHit = matchLoggedInStaff(allStaff, {
          email: lookupEmail,
          name: lookupName,
          userCode: lookupCode,
          explicitStaffId: explicitStaff,
        });
        if (firstHit?.id && resolveValidEntityId(firstHit.id)) {
          return resolveValidEntityId(firstHit.id);
        }

        const maxPages = Math.min(pages, 10);
        for (let page = 2; page <= maxPages; page++) {
          const pageRes = await listStaffApi({ page, size: 20 });
          const pageItems = extractPaginatedListAndPages(pageRes).items;
          const hit = matchLoggedInStaff(pageItems, {
            email: lookupEmail,
            name: lookupName,
            userCode: lookupCode,
            explicitStaffId: explicitStaff,
          });
          if (hit?.id && resolveValidEntityId(hit.id)) {
            return resolveValidEntityId(hit.id);
          }
        }
      } catch {
        // ignore paginated staff failure
      }

      return null;
    };

    let matchedNurseFromDirectory: any = null;
    let dashShiftDetails: any[] = [];
    let dashboardLookupTried = false;
    const needsIdentityResolution =
      isManualRefresh || !cachedForCurrentUser || !validNurseId || validStaffId === null;

    if (needsIdentityResolution) {
      try {
        // 1. Authoritative nurse_id + shift_details for logged-in JWT via GET /api/v1/nurses/dashboard
        try {
          dashboardLookupTried = true;
          const dashRes = await getNurseDashboardApi();
          const dashPayload: any = (dashRes as any)?.data?.data ?? (dashRes as any)?.data ?? dashRes;
          if (Array.isArray(dashPayload?.shift_details)) {
            dashShiftDetails = dashPayload.shift_details;
          }
          const dashNurseId = resolveValidEntityId(dashPayload?.nurse_id);
          if (dashNurseId !== null) {
            validNurseId = dashNurseId;
            matchedNurseFromDirectory = {
              id: dashNurseId,
              nurse_code: dashPayload?.nurse_code,
              full_name: dashPayload?.nurse_name,
            };
          }
        } catch {
          // fallback to paginated directory lookup below
        }

        // 2. If still unresolved, search full paginated GET /api/v1/nurses directory
        if (!validNurseId) {
          const nurseItems = await fetchAllRegisteredNurses();
          const matched = matchLoggedInNurse(nurseItems, userIdentity);
          if (matched?.id && resolveValidEntityId(matched.id)) {
            validNurseId = resolveValidEntityId(matched.id)!;
            matchedNurseFromDirectory = matched;
          }
        }

        if (validNurseId > 0) {
          localStorage.setItem('nexacare_current_nurse_db_id', String(validNurseId));
          localStorage.setItem('nexacare_current_nurse_numeric_id', String(validNurseId));
          if (userKey) localStorage.setItem(userKey, String(validNurseId));
        } else {
          if (userKey) localStorage.removeItem(userKey);
        }

        // 3. Resolve matching staff_id by email / code / name (NEVER by authUserId === staff.id)
        if (validStaffId === null) {
          const resolvedSId = await findMatchingStaffInBackend(
            matchedNurseFromDirectory?.email ?? userIdentity.email,
            matchedNurseFromDirectory?.full_name ?? matchedNurseFromDirectory?.name ?? userIdentity.name,
            matchedNurseFromDirectory?.nurse_code ?? userIdentity.userCode,
            resolveValidEntityId(matchedNurseFromDirectory?.staff_id) ?? userIdentity.explicitStaffId
          );
          if (resolvedSId !== null) {
            validStaffId = resolvedSId;
            if (staffUserKey) localStorage.setItem(staffUserKey, String(validStaffId));
          }
        }
      } catch (lookupErr) {
        console.warn('Nurse/Staff directory lookup notice:', lookupErr);
      }
    }

    if (!validNurseId && !dashboardLookupTried && activeNurseId > 0) {
      validNurseId = activeNurseId;
    }

    try {
      const fetchNurseBundle = (targetNurseId: number) =>
        Promise.allSettled([
          targetNurseId > 0 ? getNurseByIdApi(targetNurseId) : Promise.resolve(null),
          targetNurseId > 0 ? getNurseShiftDetailsApi(targetNurseId) : Promise.resolve(null),
          targetNurseId > 0
            ? listNurseShiftsApi(targetNurseId, {
                page: 1,
                size: 50,
                sort_by: 'shift_date',
                sort_order: 'desc',
              })
            : Promise.resolve(null),
          targetNurseId > 0
            ? listNurseAttendanceApi(targetNurseId, {
                page: 1,
                size: 50,
                sort_by: 'attendance_date',
                sort_order: 'desc',
              })
            : Promise.resolve(null),
          targetNurseId > 0
            ? listNurseHandoverNotesApi(targetNurseId, {
                page: 1,
                size: 50,
                sort_by: 'handover_date',
                sort_order: 'desc',
              })
            : Promise.resolve(null),
        ]);

      // Execute relevant Swagger shift management API calls in parallel
      const [
        nurseResResult,
        staffResResult,
        scheduleResResult,
        shiftDetailsResResult,
        shiftsResResult,
        attendanceResResult,
        notesResResult,
      ] = await Promise.allSettled([
        validNurseId > 0 ? getNurseByIdApi(validNurseId) : Promise.resolve(null),
        validStaffId ? getStaffByIdApi(validStaffId) : Promise.resolve(null),
        validStaffId ? getStaffScheduleApi(validStaffId) : Promise.resolve(null),
        validNurseId > 0 ? getNurseShiftDetailsApi(validNurseId) : Promise.resolve(null),
        validNurseId > 0
          ? listNurseShiftsApi(validNurseId, {
              page: 1,
              size: 50,
              sort_by: 'shift_date',
              sort_order: 'desc',
            })
          : Promise.resolve(null),
        validNurseId > 0
          ? listNurseAttendanceApi(validNurseId, {
              page: 1,
              size: 50,
              sort_by: 'attendance_date',
              sort_order: 'desc',
            })
          : Promise.resolve(null),
        validNurseId > 0
          ? listNurseHandoverNotesApi(validNurseId, {
              page: 1,
              size: 50,
              sort_by: 'handover_date',
              sort_order: 'desc',
            })
          : Promise.resolve(null),
      ]);

      let effectiveShiftDetailsResult: PromiseSettledResult<any> = shiftDetailsResResult;
      let effectiveShiftsResult: PromiseSettledResult<any> = shiftsResResult;
      let effectiveAttendanceResult: PromiseSettledResult<any> = attendanceResResult;
      let effectiveNotesResult: PromiseSettledResult<any> = notesResResult;

      // 1. Nurse Profile (GET /api/v1/nurses/{nurse_id}) — verify it actually belongs to logged-in user
      let nurseProfile: any = null;
      if (nurseResResult.status === 'fulfilled' && nurseResResult.value) {
        const rawNurse: any =
          (nurseResResult.value as any)?.data?.data ??
          (nurseResResult.value as any)?.data ??
          nurseResResult.value;
        if (rawNurse && (rawNurse.id || rawNurse.full_name || rawNurse.nurse_code)) {
          if (isNurseProfileForUser(rawNurse, userIdentity)) {
            nurseProfile = rawNurse;
          } else {
            // Self-heal poisoned nurse ID via dashboard (if not tried) then /nurses directory
            let correctedNurse: any = null;
            let correctedId: number | null = null;

            if (!dashboardLookupTried) {
              try {
                dashboardLookupTried = true;
                const dashRes = await getNurseDashboardApi();
                const dashPayload: any = (dashRes as any)?.data?.data ?? (dashRes as any)?.data ?? dashRes;
                if (Array.isArray(dashPayload?.shift_details)) {
                  dashShiftDetails = dashPayload.shift_details;
                }
                const dashNurseId = resolveValidEntityId(dashPayload?.nurse_id);
                if (dashNurseId !== null) {
                  correctedId = dashNurseId;
                  correctedNurse = {
                    id: dashNurseId,
                    nurse_code: dashPayload?.nurse_code,
                    full_name: dashPayload?.nurse_name,
                  };
                }
              } catch {
                // fallback to directory below
              }
            }

            if (!correctedId) {
              const nurseItems = await fetchAllRegisteredNurses();
              correctedNurse = matchLoggedInNurse(nurseItems, userIdentity);
              correctedId = resolveValidEntityId(correctedNurse?.id);
            }

            if (correctedId && correctedId !== validNurseId) {
              validNurseId = correctedId;
              localStorage.setItem('nexacare_current_nurse_db_id', String(validNurseId));
              localStorage.setItem('nexacare_current_nurse_numeric_id', String(validNurseId));
              if (userKey) localStorage.setItem(userKey, String(validNurseId));

              // Re-fetch ALL nurse-dependent shift endpoints for the corrected nurse ID
              const [
                retryNurseRes,
                retryShiftDetailsRes,
                retryShiftsRes,
                retryAttendanceRes,
                retryNotesRes,
              ] = await fetchNurseBundle(validNurseId);

              if (retryNurseRes.status === 'fulfilled' && retryNurseRes.value) {
                const retryData =
                  (retryNurseRes.value as any)?.data?.data ??
                  (retryNurseRes.value as any)?.data ??
                  retryNurseRes.value;
                nurseProfile = isNurseProfileForUser(retryData, userIdentity) ? retryData : correctedNurse;
              } else {
                nurseProfile = correctedNurse;
              }
              effectiveShiftDetailsResult = retryShiftDetailsRes;
              effectiveShiftsResult = retryShiftsRes;
              effectiveAttendanceResult = retryAttendanceRes;
              effectiveNotesResult = retryNotesRes;
            } else {
              // Verified mismatch with no valid replacement — clear poisoned data so another nurse is never shown
              validNurseId = 0;
              nurseProfile = null;
              localStorage.removeItem('nexacare_current_nurse_db_id');
              localStorage.removeItem('nexacare_current_nurse_numeric_id');
              if (userKey) localStorage.removeItem(userKey);
              const emptyFulfilled: PromiseSettledResult<any> = { status: 'fulfilled', value: null };
              effectiveShiftDetailsResult = emptyFulfilled;
              effectiveShiftsResult = emptyFulfilled;
              effectiveAttendanceResult = emptyFulfilled;
              effectiveNotesResult = emptyFulfilled;
            }
          }
        }
      }
      setNurseDetails(nurseProfile);
      setResolvedNurseId(validNurseId > 0 ? validNurseId : null);

      // 2. Staff Profile (GET /api/v1/staff/{staff_id}) — verify it belongs to logged-in nurse
      let staffProfile: Staff | null = null;
      const verifiedIdentity = {
        ...userIdentity,
        email: nurseProfile?.email ?? userIdentity.email,
        name: nurseProfile?.full_name ?? userIdentity.name,
        userCode: nurseProfile?.nurse_code ?? userIdentity.userCode,
      };
      if (staffResResult.status === 'fulfilled' && staffResResult.value) {
        const rawStaff: any =
          (staffResResult.value as any)?.data?.data ??
          (staffResResult.value as any)?.data ??
          staffResResult.value;
        if (rawStaff && (rawStaff.id || rawStaff.full_name) && isStaffProfileForUser(rawStaff, verifiedIdentity)) {
          staffProfile = rawStaff;
        }
      }

      // Only accept staff schedule slots when staffProfile passed identity verification
      let staffScheduleSlots: StaffScheduleSlot[] =
        staffProfile && scheduleResResult.status === 'fulfilled'
          ? extractScheduleSlots(scheduleResResult.value)
          : [];

      if (!staffProfile && (verifiedIdentity.email || verifiedIdentity.name || verifiedIdentity.userCode)) {
        if (staffUserKey) localStorage.removeItem(staffUserKey);
        const correctedStaffId = await findMatchingStaffInBackend(
          verifiedIdentity.email,
          verifiedIdentity.name,
          verifiedIdentity.userCode,
          resolveValidEntityId(nurseProfile?.staff_id)
        );
        if (correctedStaffId) {
          validStaffId = correctedStaffId;
          if (staffUserKey) localStorage.setItem(staffUserKey, String(validStaffId));
          const [retryStaffRes, retrySchedRes] = await Promise.allSettled([
            getStaffByIdApi(validStaffId),
            getStaffScheduleApi(validStaffId),
          ]);
          if (retryStaffRes.status === 'fulfilled' && retryStaffRes.value) {
            const rawRetryStaff: any =
              (retryStaffRes.value as any)?.data?.data ??
              (retryStaffRes.value as any)?.data ??
              retryStaffRes.value;
            if (rawRetryStaff && isStaffProfileForUser(rawRetryStaff, verifiedIdentity)) {
              staffProfile = rawRetryStaff;
            }
          }
          if (staffProfile && retrySchedRes.status === 'fulfilled') {
            staffScheduleSlots = extractScheduleSlots(retrySchedRes.value);
          } else {
            staffScheduleSlots = [];
          }
        } else {
          validStaffId = null;
          staffScheduleSlots = [];
          if (staffUserKey) localStorage.removeItem(staffUserKey);
        }
      }

      setStaffDetails(staffProfile);

      const nextCache = {
        authUserId: rawAuthId,
        email: currentEmail,
        nurseId: validNurseId,
        staffId: validStaffId,
      };
      resolvedDbIdsRef.current = validNurseId > 0 ? nextCache : null;
      cachedNurseStaffIds = validNurseId > 0 ? nextCache : null;
      setResolvedStaffId(validStaffId);

      // 4. Nurse Shifts (GET /api/v1/nurses/{nurse_id}/shifts + verified dashboard shift_details)
      const resolvedDepartment =
        nurseProfile?.department?.department_name ||
        nurseProfile?.department?.name ||
        staffProfile?.department?.department_name ||
        staffProfile?.department?.name ||
        (staffProfile as any)?.department_name ||
        '';

      let rawShiftItems: any[] = [];
      if (effectiveShiftsResult.status === 'fulfilled' && effectiveShiftsResult.value) {
        const resData: any = (effectiveShiftsResult.value as any)?.data ?? effectiveShiftsResult.value;
        const innerShiftData: any = resData?.data ?? resData;
        rawShiftItems = Array.isArray(innerShiftData?.items)
          ? innerShiftData.items
          : Array.isArray(resData?.items)
          ? resData.items
          : Array.isArray(innerShiftData)
          ? innerShiftData
          : Array.isArray(resData)
          ? resData
          : [];
      }

      // Merge any shift_details returned by GET /api/v1/nurses/dashboard belonging to validNurseId
      const verifiedDashShifts =
        validNurseId > 0
          ? dashShiftDetails.filter(
              (s) => s && (s.nurse_id == null || resolveValidEntityId(s.nurse_id) === validNurseId)
            )
          : [];
      const seenShiftKeys = new Set<string>();
      const shiftItems: any[] = [];
      for (const s of [...rawShiftItems, ...verifiedDashShifts]) {
        if (!s) continue;
        const shiftKey =
          s.id !== undefined && s.id !== null && Number(s.id) > 0
            ? `id-${s.id}`
            : `${s.shift_date || ''}|${s.start_time || ''}|${s.end_time || ''}|${s.shift_name || ''}`;
        if (!seenShiftKeys.has(shiftKey)) {
          seenShiftKeys.add(shiftKey);
          shiftItems.push(s);
        }
      }

      let mappedShifts: ShiftEntryRecord[] = [];
      if (shiftItems.length > 0) {
        setApiShifts(
          shiftItems
            .filter((s) => s?.id !== undefined && s?.id !== null && Number(s.id) > 0)
            .map((s) => ({
              id: Number(s.id),
              shift_name: s.shift_name || 'Shift',
              shift_date: s.shift_date || (s.created_at ? String(s.created_at).split('T')[0] : ''),
              start_time: s.start_time,
              end_time: s.end_time,
              ward: s.ward || s.department || resolvedDepartment || undefined,
            }))
        );
        mappedShifts = shiftItems.map((s, idx) => {
          const startStr = s.start_time ? formatShiftTime(s.start_time) : '';
          const endStr = s.end_time ? formatShiftTime(s.end_time) : '';
          const shiftNameStr = s.shift_name || '—';
          const timingLabel = startStr && endStr ? `${shiftNameStr} (${startStr} - ${endStr})` : shiftNameStr;

          return {
            id: String(s.id ?? idx + 1),
            date: s.shift_date || (s.created_at ? String(s.created_at).split('T')[0] : '—'),
            shift: timingLabel,
            ward: s.ward || s.department || resolvedDepartment || '—',
            status: String(s.status || 'Scheduled'),
            notes: s.notes || null,
          };
        });
      } else {
        setApiShifts([]);
      }
      setShifts(mappedShifts);

      // 5. Current Shift Details (GET /api/v1/nurses/{nurse_id}/shift-details)
      let shiftDetailsData: any = null;
      if (effectiveShiftDetailsResult.status === 'fulfilled' && effectiveShiftDetailsResult.value) {
        shiftDetailsData =
          (effectiveShiftDetailsResult.value as any)?.data?.data ??
          (effectiveShiftDetailsResult.value as any)?.data ??
          effectiveShiftDetailsResult.value;
      }

      const now = new Date();
      const todayIso = formatLocalIsoDate(now);
      const jsDay = now.getDay();
      const apiDay = jsDay === 0 ? 6 : jsDay - 1;

      // 3. Weekly Staff Schedule Slots: prefer active staff schedule, otherwise derive from nurse shifts
      const dutyScheduleSlots: StaffScheduleSlot[] = staffScheduleSlots.some(
        (s) => s.is_active !== false
      )
        ? staffScheduleSlots
        : (buildWeeklySlotsFromNurseShifts(shiftItems, shiftDetailsData, now) as StaffScheduleSlot[]);
      setDutySchedule(dutyScheduleSlots);

      const todaySlot =
        dutyScheduleSlots.find((s) => s.day_of_week === apiDay && s.is_active !== false) ||
        dutyScheduleSlots.find((s) => s.is_active !== false);
      const todayShift = shiftItems.find((s) => s.shift_date === todayIso) || shiftItems[0] || null;

      const resolvedStartTime = shiftDetailsData?.start_time || todayShift?.start_time || todaySlot?.start_time || '';
      const resolvedEndTime = shiftDetailsData?.end_time || todayShift?.end_time || todaySlot?.end_time || '';
      const resolvedShiftName =
        shiftDetailsData?.shift_name ||
        todayShift?.shift_name ||
        nurseProfile?.shift ||
        staffProfile?.shift_name ||
        staffProfile?.shift ||
        '';
      const resolvedWard =
        shiftDetailsData?.ward ||
        todayShift?.ward ||
        resolvedDepartment ||
        '';

      if (shiftDetailsData || todayShift || todaySlot || nurseProfile?.shift) {
        setCurrentShiftDetail({
          nurse_id: nurseProfile?.id || validNurseId,
          nurse_name: nurseProfile?.full_name || staffProfile?.full_name || currentUser?.name || '',
          shift_name: resolvedShiftName,
          shift_date: shiftDetailsData?.shift_date || todayShift?.shift_date,
          start_time: resolvedStartTime ? formatShiftTime(resolvedStartTime) : '',
          end_time: resolvedEndTime ? formatShiftTime(resolvedEndTime) : '',
          status: shiftDetailsData?.status || todayShift?.status || '',
          ward: resolvedWard,
          department: resolvedWard,
          notes:
            shiftDetailsData?.notes ??
            todayShift?.notes ??
            (nurseProfile?.nurse_code
              ? `Nurse Code: ${nurseProfile.nurse_code}`
              : staffProfile?.staff_code
              ? `Staff Code: ${staffProfile.staff_code}`
              : null),
        });
      } else {
        setCurrentShiftDetail(null);
      }

      // 6. Attendance Records (GET /api/v1/nurses/{nurse_id}/attendance)
      const formatTimeString = (timeStr?: string | null) => {
        if (!timeStr) return undefined;
        const parts = String(timeStr).trim().split(':');
        if (parts.length >= 2) {
          const hours = parseInt(parts[0], 10);
          const minutes = parts[1];
          if (!isNaN(hours)) {
            const ampm = hours >= 12 ? 'PM' : 'AM';
            const formattedHours = hours % 12 === 0 ? 12 : hours % 12;
            return `${String(formattedHours).padStart(2, '0')}:${minutes} ${ampm}`;
          }
        }
        return timeStr;
      };

      if (effectiveAttendanceResult.status === 'fulfilled' && effectiveAttendanceResult.value) {
        const rawAttendance: any = (effectiveAttendanceResult.value as any)?.data ?? effectiveAttendanceResult.value;
        const innerData: any = rawAttendance?.data ?? rawAttendance;
        const attendanceItems: any[] = Array.isArray(innerData?.items)
          ? innerData.items
          : Array.isArray(rawAttendance?.items)
          ? rawAttendance.items
          : Array.isArray(innerData)
          ? innerData
          : [];

        const mappedAttendance: AttendanceRecordItem[] = attendanceItems.map((a, idx) => ({
          id: String(a.id ?? idx + 1),
          date: a.attendance_date || (a.created_at ? String(a.created_at).split('T')[0] : '—'),
          checkIn: formatTimeString(a.check_in_time) || '—',
          checkOut: formatTimeString(a.check_out_time),
          status: String(a.status || 'Present'),
          notes: a.notes || null,
          nurseId: a.nurse_id || validNurseId,
          source: 'API Synced',
        }));
        setAttendance(mappedAttendance);
      } else {
        setAttendance([]);
      }

      // 7. Handover Notes (GET /api/v1/nurses/{nurse_id}/handover-notes)
      if (effectiveNotesResult.status === 'fulfilled' && effectiveNotesResult.value) {
        const rawNotes: any = (effectiveNotesResult.value as any)?.data ?? effectiveNotesResult.value;
        const innerNotes: any = rawNotes?.data ?? rawNotes;
        const noteItems: any[] = Array.isArray(innerNotes?.items)
          ? innerNotes.items
          : Array.isArray(rawNotes?.items)
          ? rawNotes.items
          : Array.isArray(innerNotes)
          ? innerNotes
          : Array.isArray(rawNotes)
          ? rawNotes
          : [];

        setNotes(noteItems.map(normalizeHandoverNote));
      } else {
        setNotes([]);
      }

      if (isManualRefresh) {
        toast.success('Shift management data refreshed from backend');
      }
    } catch (err: any) {
      console.warn('Nurse shift details sync note:', err?.message || err);
      const errMsg = String(err?.response?.data?.detail || err?.message || '');
      if (err?.response?.status === 404 || errMsg.toLowerCase().includes('not found')) {
        setApiError(null);
      } else {
        setApiError('Unable to sync shift details with backend.');
      }
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeNurseId, currentNurseId, currentUser, toast]);

  // Trigger shift data fetch strictly once per page visit or when user account changes
  useEffect(() => {
    const currentUserId = currentUser?.id ?? null;
    if (hasMountedRef.current) {
      if (currentUserId && lastFetchedUserIdRef.current !== currentUserId) {
        lastFetchedUserIdRef.current = currentUserId;
        cachedNurseStaffIds = null;
        resolvedDbIdsRef.current = null;
        setResolvedNurseId(null);
        setResolvedStaffId(null);
        setNurseDetails(null);
        setStaffDetails(null);
        fetchShiftData();
      }
      return;
    }
    hasMountedRef.current = true;
    lastFetchedUserIdRef.current = currentUserId;
    fetchShiftData();
  }, [currentUser?.id, fetchShiftData]);

  // Determine current attendance state
  const todayStr = formatLocalIsoDate();
  const todayAttendance = attendance.find(a => a.date === todayStr);
  const isCheckedIn = !!todayAttendance && !todayAttendance.checkOut;
  const isCompletedToday = !!todayAttendance && !!todayAttendance.checkOut;

  // Helper to resolve duty schedule timing for today strictly from backend data
  const todayDutyTiming = useMemo(() => {
    const now = new Date();
    const jsDay = now.getDay();
    const apiDay = jsDay === 0 ? 6 : jsDay - 1;

    const todaySlot =
      dutySchedule.find((s) => s.day_of_week === apiDay && s.is_active !== false) ||
      dutySchedule.find((s) => s.is_active !== false);
    const todayApiShift = apiShifts.find((s) => s.shift_date === todayStr) || apiShifts[0];

    const rawStart =
      todaySlot?.start_time ||
      currentShiftDetail?.start_time ||
      todayApiShift?.start_time ||
      '';
    const rawEnd =
      todaySlot?.end_time ||
      currentShiftDetail?.end_time ||
      todayApiShift?.end_time ||
      '';

    const hasSchedule = Boolean(rawStart && rawEnd);
    const dutyStart = hasSchedule ? formatShiftTime(rawStart) : '—';
    const dutyEnd = hasSchedule ? formatShiftTime(rawEnd) : '—';
    const dutyStartMinutes = rawStart ? (parseTimeToMinutes(rawStart) ?? parseTimeToMinutes(dutyStart)) : null;
    const dutyEndMinutes = rawEnd ? (parseTimeToMinutes(rawEnd) ?? parseTimeToMinutes(dutyEnd)) : null;

    const shiftName =
      currentShiftDetail?.shift_name ||
      todayApiShift?.shift_name ||
      nurseDetails?.shift ||
      staffDetails?.shift_name ||
      staffDetails?.shift ||
      'Not Scheduled';

    return {
      shiftName,
      dutyStart,
      dutyEnd,
      dutyStartMinutes,
      dutyEndMinutes,
      hasSchedule,
      todaySlot,
    };
  }, [dutySchedule, currentShiftDetail, apiShifts, todayStr, nurseDetails, staffDetails]);

  const [clockNowMinutes, setClockNowMinutes] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const updateClock = () => {
      const d = new Date();
      setClockNowMinutes(d.getHours() * 60 + d.getMinutes());
    };
    updateClock();
    if (!isCheckedIn) return;
    const interval = window.setInterval(updateClock, 60000);
    return () => {
      window.clearInterval(interval);
    };
  }, [isCheckedIn]);

  const todayWorkHours = useMemo(
    () =>
      computeWorkHoursSummary({
        checkIn: todayAttendance?.checkIn,
        checkOut: todayAttendance?.checkOut,
        nowMinutes: clockNowMinutes,
      }),
    [todayAttendance?.checkIn, todayAttendance?.checkOut, clockNowMinutes]
  );

  const todayTimingFlags = useMemo(
    () =>
      evaluateAttendanceTimingFlags({
        checkIn: todayAttendance?.checkIn,
        checkOut: todayAttendance?.checkOut,
        dutyStart: todayDutyTiming.hasSchedule ? todayDutyTiming.dutyStart : null,
        dutyEnd: todayDutyTiming.hasSchedule ? todayDutyTiming.dutyEnd : null,
        status: todayAttendance?.status,
        notes: todayAttendance?.notes,
      }),
    [
      todayAttendance?.checkIn,
      todayAttendance?.checkOut,
      todayAttendance?.status,
      todayAttendance?.notes,
      todayDutyTiming.hasSchedule,
      todayDutyTiming.dutyStart,
      todayDutyTiming.dutyEnd,
    ]
  );

  // Evaluate check-in against assigned duty schedule timing
  const evaluateCheckIn = useCallback((customNotes?: string) => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const timeNow = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const timeNow24 = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;

    let status: 'Present' | 'Late' = 'Present';
    let diffMinutes = 0;
    let timingNote = '';

    if (todayDutyTiming.dutyStartMinutes !== null) {
      diffMinutes = currentMinutes - todayDutyTiming.dutyStartMinutes;
      // > 15 mins grace period is marked as Late
      if (diffMinutes > 15) {
        status = 'Late';
        timingNote = `Late check-in by ${diffMinutes}m (Scheduled: ${todayDutyTiming.dutyStart})`;
      } else if (diffMinutes < -10) {
        timingNote = `Early arrival by ${Math.abs(diffMinutes)}m (Scheduled: ${todayDutyTiming.dutyStart})`;
      } else {
        timingNote = `On-time check-in (Scheduled: ${todayDutyTiming.dutyStart})`;
      }
    } else {
      timingNote = `Check-in recorded at ${timeNow}`;
    }

    const fullNotes = customNotes?.trim()
      ? `${customNotes.trim()} [${timingNote}]`
      : timingNote;

    return {
      timeNow,
      timeNow24,
      status,
      diffMinutes,
      timingNote,
      fullNotes,
    };
  }, [todayDutyTiming]);

  // Evaluate check-out against assigned duty schedule timing
  const evaluateCheckOut = useCallback((customNotes?: string) => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const timeNow = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const timeNow24 = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;

    let status: 'Completed' | 'Early Departure' = 'Completed';
    let diffMinutes = 0;
    let timingNote = '';

    if (todayDutyTiming.dutyEndMinutes !== null) {
      diffMinutes = todayDutyTiming.dutyEndMinutes - currentMinutes;
      // > 15 mins before scheduled shift end is marked as Early Departure
      if (diffMinutes > 15) {
        status = 'Early Departure';
        timingNote = `Early departure by ${diffMinutes}m (Scheduled duty end: ${todayDutyTiming.dutyEnd})`;
      } else {
        status = 'Completed';
        timingNote = `Shift completed on schedule (${todayDutyTiming.dutyEnd})`;
      }
    } else {
      timingNote = `Duty shift concluded at ${timeNow}`;
    }

    const fullNotes = customNotes?.trim()
      ? `${customNotes.trim()} [${timingNote}]`
      : timingNote;

    return {
      timeNow,
      timeNow24,
      status,
      diffMinutes,
      timingNote,
      fullNotes,
    };
  }, [todayDutyTiming]);

  // Dedicated Check-Out Handler via API (POST /api/v1/nurses/{nurse_id}/attendance with action: 'check_out')
  const handleCheckOut = async (customNotes?: string) => {
    if (!isCheckedIn) {
      toast.error('Check-out is only available after check-in.');
      return;
    }
    setIsMarkingAttendance(true);
    const evalResult = evaluateCheckOut(customNotes);

    try {
      const nurseId = resolvedDbIdsRef.current?.nurseId || resolvedNurseId || parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_out',
        notes: evalResult.fullNotes,
      });

      markContextAttendance();

      if (evalResult.status === 'Early Departure') {
        toast.warning(
          `Early check-out recorded at ${evalResult.timeNow}${todayDutyTiming.hasSchedule ? ` (${evalResult.diffMinutes} mins before scheduled ${todayDutyTiming.dutyEnd})` : ''}.`
        );
      } else {
        toast.success(
          `Duty completed and checked out successfully at ${evalResult.timeNow}!`
        );
      }

      setShowAttendanceModal(false);
      await fetchShiftData(true);
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err, 'Failed to record attendance check-out'));
    } finally {
      setIsMarkingAttendance(false);
    }
  };

  // Dedicated Check-In Handler via API (POST /api/v1/nurses/{nurse_id}/attendance with action: 'check_in')
  const handleCheckIn = async (customNotes?: string) => {
    setIsMarkingAttendance(true);
    const evalResult = evaluateCheckIn(customNotes);

    try {
      const nurseId = resolvedDbIdsRef.current?.nurseId || resolvedNurseId || parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_in',
        notes: evalResult.fullNotes,
      });

      markContextAttendance();

      if (evalResult.status === 'Late') {
        toast.warning(
          `Checked in at ${evalResult.timeNow}. Marked as Late (${evalResult.diffMinutes} mins after scheduled ${todayDutyTiming.dutyStart}).`
        );
      } else {
        toast.success(
          todayDutyTiming.hasSchedule
            ? `Checked in on time at ${evalResult.timeNow} against scheduled ${todayDutyTiming.dutyStart} shift!`
            : `Checked in at ${evalResult.timeNow}!`
        );
      }

      setShowAttendanceModal(false);
      await fetchShiftData(true);
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err, 'Failed to record attendance check-in'));
    } finally {
      setIsMarkingAttendance(false);
    }
  };

  // Dedicated Handler to Check-Out a specific row from the Attendance Table
  const handleCheckOutRow = async (record: AttendanceRecordItem) => {
    setIsMarkingAttendance(true);
    const evalResult = evaluateCheckOut(record.notes || undefined);

    try {
      const nurseId = resolvedDbIdsRef.current?.nurseId || resolvedNurseId || parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_out',
        notes: evalResult.fullNotes,
      });

      markContextAttendance();
      toast.success(`Check-out recorded for ${record.date} at ${evalResult.timeNow}!`);
      await fetchShiftData(true);
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err, `Failed to record check-out for ${record.date}`));
    } finally {
      setIsMarkingAttendance(false);
    }
  };

  // Handle Quick Attendance Toggle
  const handleToggleAttendance = async () => {
    if (isCheckedIn) {
      await handleCheckOut();
    } else {
      await handleCheckIn();
    }
  };

  // Handle Detailed Attendance Submission via Modal
  const handleRecordAttendanceSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (attendanceForm.action === 'check_out') {
      await handleCheckOut(attendanceForm.notes);
    } else {
      await handleCheckIn(attendanceForm.notes);
    }
    setAttendanceForm({ action: 'check_in', notes: '' });
  };

  const hasLoadedHandoverDirectoryRef = useRef<boolean>(false);
  const isLoadingDirectoryRef = useRef<boolean>(false);
  const isFetchingHandoversRef = useRef<boolean>(false);

  const resolveActiveNurseId = useCallback(() => {
    return (
      resolvedDbIdsRef.current?.nurseId ||
      resolvedNurseId ||
      parseNurseId(activeNurseId)
    );
  }, [activeNurseId, resolvedNurseId]);

  const nurseNameById = useMemo(() => {
    const map = new Map<number, string>();
    availableNurses.forEach((n) => {
      if (n.id > 0 && n.name) map.set(n.id, n.name);
    });
    const ownId = resolvedDbIdsRef.current?.nurseId || resolvedNurseId || activeNurseId;
    const ownName = nurseDetails?.full_name || staffDetails?.full_name || currentUser?.name;
    if (ownId && ownName && !map.has(Number(ownId))) {
      map.set(Number(ownId), ownName);
    }
    return map;
  }, [availableNurses, activeNurseId, resolvedNurseId, nurseDetails?.full_name, staffDetails?.full_name, currentUser?.name]);

  const patientNameById = useMemo(() => {
    const map = new Map<number, string>();
    availablePatients.forEach((p) => {
      if (p.id > 0 && p.name) map.set(p.id, p.name);
    });
    return map;
  }, [availablePatients]);

  const shiftById = useMemo(() => {
    const map = new Map<number, ApiShiftOption>();
    apiShifts.forEach((s) => {
      if (s.id > 0) map.set(s.id, s);
    });
    return map;
  }, [apiShifts]);

  const loadHandoverDirectory = useCallback(async (force = false) => {
    if (isLoadingDirectoryRef.current) return;
    if (!force && hasLoadedHandoverDirectoryRef.current) return;

    isLoadingDirectoryRef.current = true;
    const nurseId = resolveActiveNurseId();

    try {
      const [nursesRes, nursePatientsRes] = await Promise.allSettled([
        listNursesApi({ size: 100 }),
        listNursePatientsApi(nurseId, { size: 100 }),
      ]);

      if (nursesRes.status === 'fulfilled') {
        const rawNurses: any = (nursesRes.value as any)?.data ?? nursesRes.value;
        const innerNurses: any = rawNurses?.data ?? rawNurses;
        const nurseItems: any[] = Array.isArray(innerNurses?.items)
          ? innerNurses.items
          : Array.isArray(rawNurses?.items)
          ? rawNurses.items
          : Array.isArray(innerNurses)
          ? innerNurses
          : Array.isArray(rawNurses)
          ? rawNurses
          : [];

        const mappedNurses: DirectoryNurseOption[] = nurseItems
          .filter((n) => n?.id !== undefined && n?.id !== null && Number(n.id) > 0)
          .map((n) => ({
            id: Number(n.id),
            name: String(n.full_name || n.name || `Nurse #${n.id}`),
            code: n.nurse_code || n.staff_code,
          }));
        if (mappedNurses.length > 0) {
          setAvailableNurses(mappedNurses);
        }
      }

      let mappedPatients: DirectoryPatientOption[] = [];
      if (nursePatientsRes.status === 'fulfilled') {
        const rawPatients: any = (nursePatientsRes.value as any)?.data ?? nursePatientsRes.value;
        const innerPatients: any = rawPatients?.data ?? rawPatients;
        const patientItems: any[] = Array.isArray(innerPatients?.items)
          ? innerPatients.items
          : Array.isArray(rawPatients?.items)
          ? rawPatients.items
          : Array.isArray(innerPatients)
          ? innerPatients
          : Array.isArray(rawPatients)
          ? rawPatients
          : [];

        mappedPatients = patientItems
          .filter((p) => (p?.patient_id ?? p?.id) !== undefined && (p?.patient_id ?? p?.id) !== null)
          .map((p) => {
            const pId = Number(p.patient_id ?? p.id);
            const fullName = p.full_name || p.patient_name || p.name || [p.first_name, p.last_name].filter(Boolean).join(' ');
            return {
              id: pId,
              name: String(fullName || `Patient #${pId}`),
              ward: p.ward || p.room_number || p.bed_number,
            };
          })
          .filter((p) => p.id > 0);
      }

      if (mappedPatients.length === 0) {
        try {
          const allPatientsRes = await listPatientsApi({ page: 1, size: 100 });
          const rawAll: any = (allPatientsRes as any)?.data ?? allPatientsRes;
          const innerAll: any = rawAll?.data ?? rawAll;
          const allItems: any[] = Array.isArray(innerAll?.items)
            ? innerAll.items
            : Array.isArray(rawAll?.items)
            ? rawAll.items
            : Array.isArray(innerAll)
            ? innerAll
            : Array.isArray(rawAll)
            ? rawAll
            : [];
          mappedPatients = allItems
            .filter((p) => p?.id !== undefined && p?.id !== null && Number(p.id) > 0)
            .map((p) => {
              const pId = Number(p.id);
              const fullName = p.full_name || p.name || [p.first_name, p.last_name].filter(Boolean).join(' ');
              return {
                id: pId,
                name: String(fullName || `Patient #${pId}`),
                ward: p.ward || p.room_number,
              };
            });
        } catch {
          // ignore fallback error
        }
      }

      if (mappedPatients.length > 0) {
        setAvailablePatients(mappedPatients);
      }

      hasLoadedHandoverDirectoryRef.current = true;
    } catch (err) {
      console.warn('Handover directory lookup notice:', err);
    } finally {
      isLoadingDirectoryRef.current = false;
    }
  }, [resolveActiveNurseId]);

  const fetchHandoverNotes = useCallback(
    async (showToast = false) => {
      if (isFetchingHandoversRef.current) return;
      isFetchingHandoversRef.current = true;
      setHandoverLoading(true);
      const nurseId = resolveActiveNurseId();

      try {
        const params: Record<string, any> = {
          page: 1,
          size: 50,
          sort_by: 'handover_date',
          sort_order: 'desc',
        };
        if (handoverStatusFilter) params.status = handoverStatusFilter;
        if (handoverStartDate) params.start_date = handoverStartDate;
        if (handoverEndDate) params.end_date = handoverEndDate;
        if (handoverShiftFilter) params.shift_id = Number(handoverShiftFilter);

        const res = await listNurseHandoverNotesApi(nurseId, params);
        const rawNotes: any = (res as any)?.data ?? res;
        const innerNotes: any = rawNotes?.data ?? rawNotes;
        const noteItems: any[] = Array.isArray(innerNotes?.items)
          ? innerNotes.items
          : Array.isArray(rawNotes?.items)
          ? rawNotes.items
          : Array.isArray(innerNotes)
          ? innerNotes
          : Array.isArray(rawNotes)
          ? rawNotes
          : [];

        setNotes(noteItems.map(normalizeHandoverNote));
        if (showToast) {
          toast.success('Handover notes refreshed');
        }
      } catch (err: any) {
        toast.error(extractApiErrorMessage(err, 'Failed to fetch handover notes'));
      } finally {
        isFetchingHandoversRef.current = false;
        setHandoverLoading(false);
      }
    },
    [
      resolveActiveNurseId,
      handoverStatusFilter,
      handoverStartDate,
      handoverEndDate,
      handoverShiftFilter,
      toast,
    ]
  );

  useEffect(() => {
    if (activeTab !== 'handover') return;
    loadHandoverDirectory();
    fetchHandoverNotes();
  }, [activeTab, loadHandoverDirectory, fetchHandoverNotes]);

  const openCreateHandoverModal = useCallback(() => {
    setEditingHandoverId(null);
    setLoadingHandoverForEdit(false);
    setHandoverForm({
      shift_id: apiShifts[0]?.id ? String(apiShifts[0].id) : '',
      upcoming_nurse_id: '',
      handover_date: new Date().toISOString().split('T')[0],
      status: 'Pending',
      summary: '',
      notes: '',
      patient_handovers: [],
    });
    setShowCreateHandoverModal(true);
    loadHandoverDirectory();
  }, [apiShifts, loadHandoverDirectory]);

  const handleViewHandover = useCallback(
    async (note: HandoverRecord) => {
      setSelectedHandoverDetail(note);
      setShowViewHandoverModal(true);
      setLoadingHandoverDetail(true);
      loadHandoverDirectory();

      const nurseId = resolveActiveNurseId();
      try {
        const res = await getNurseHandoverNoteByIdApi(nurseId, note.handover_id);
        const rawDetail: any = (res as any)?.data?.data ?? (res as any)?.data ?? res;
        if (rawDetail && (rawDetail.handover_id || rawDetail.id || rawDetail.summary)) {
          setSelectedHandoverDetail(normalizeHandoverNote(rawDetail));
        }
      } catch (err: any) {
        toast.error(extractApiErrorMessage(err, 'Failed to fetch handover details'));
      } finally {
        setLoadingHandoverDetail(false);
      }
    },
    [loadHandoverDirectory, resolveActiveNurseId, toast]
  );

  const populateFormFromRecord = useCallback((record: HandoverRecord) => {
    setHandoverForm({
      shift_id: record.shift_id ? String(record.shift_id) : '',
      upcoming_nurse_id: record.incoming_nurse_id ? String(record.incoming_nurse_id) : '',
      handover_date: record.handover_date || new Date().toISOString().split('T')[0],
      status: record.acceptance_status || 'Pending',
      summary: record.summary || '',
      notes: record.notes || '',
      patient_handovers: (record.patient_handovers || []).map((item, idx) => ({
        key: `ph-edit-${idx}-${item.patient_id}-${Date.now()}`,
        patient_id: item.patient_id ? String(item.patient_id) : '',
        incoming_nurse_id: item.incoming_nurse_id ? String(item.incoming_nurse_id) : '',
        patient_update: item.patient_update || '',
        pending_tasks_text: Array.isArray(item.pending_tasks) ? item.pending_tasks.join(', ') : '',
      })),
    });
  }, []);

  const handleOpenEditHandover = useCallback(
    async (note: HandoverRecord) => {
      setShowViewHandoverModal(false);
      setEditingHandoverId(note.handover_id);
      populateFormFromRecord(note);
      setShowCreateHandoverModal(true);
      setLoadingHandoverForEdit(true);
      loadHandoverDirectory();

      const nurseId = resolveActiveNurseId();
      try {
        const res = await getNurseHandoverNoteByIdApi(nurseId, note.handover_id);
        const rawDetail: any = (res as any)?.data?.data ?? (res as any)?.data ?? res;
        if (rawDetail && (rawDetail.handover_id || rawDetail.id || rawDetail.summary)) {
          populateFormFromRecord(normalizeHandoverNote(rawDetail));
        }
      } catch (err: any) {
        toast.error(extractApiErrorMessage(err, 'Unable to load latest handover note details'));
      } finally {
        setLoadingHandoverForEdit(false);
      }
    },
    [loadHandoverDirectory, populateFormFromRecord, resolveActiveNurseId, toast]
  );

  const handleAddPatientHandoverRow = useCallback(() => {
    setHandoverForm((prev) => ({
      ...prev,
      patient_handovers: [
        ...prev.patient_handovers,
        createEmptyPatientHandoverRow(prev.upcoming_nurse_id),
      ],
    }));
  }, []);

  const handleRemovePatientHandoverRow = useCallback((rowKey: string) => {
    setHandoverForm((prev) => ({
      ...prev,
      patient_handovers: prev.patient_handovers.filter((row) => row.key !== rowKey),
    }));
  }, []);

  const handleUpdatePatientHandoverRow = useCallback(
    (rowKey: string, field: keyof Omit<PatientHandoverFormRow, 'key'>, value: string) => {
      setHandoverForm((prev) => ({
        ...prev,
        patient_handovers: prev.patient_handovers.map((row) =>
          row.key === rowKey ? { ...row, [field]: value } : row
        ),
      }));
    },
    []
  );

  // Handle Create or Update Handover Note (aligned to Swagger request body without duplicate fields)
  const handleSubmitHandoverNote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const parsedShiftId = parseInt(handoverForm.shift_id, 10);
    if (!parsedShiftId || parsedShiftId <= 0) {
      toast.error('Please select or enter a valid Shift ID');
      return;
    }
    if (!handoverForm.handover_date.trim()) {
      toast.error('Please select a handover date');
      return;
    }
    if (!handoverForm.summary.trim()) {
      toast.error('Please enter a shift summary');
      return;
    }

    const formattedPatientHandovers: PatientHandoverItemCreate[] = [];
    for (let i = 0; i < handoverForm.patient_handovers.length; i++) {
      const row = handoverForm.patient_handovers[i];
      const patientIdNum = parseInt(row.patient_id, 10);
      const incomingNurseIdNum = parseInt(row.incoming_nurse_id || handoverForm.upcoming_nurse_id, 10);
      if (!patientIdNum || patientIdNum <= 0) {
        toast.error(`Patient Handover #${i + 1}: Please select a patient`);
        return;
      }
      if (!incomingNurseIdNum || incomingNurseIdNum <= 0) {
        toast.error(`Patient Handover #${i + 1}: Please select an incoming nurse`);
        return;
      }
      if (!row.patient_update.trim()) {
        toast.error(`Patient Handover #${i + 1}: Please enter a patient update`);
        return;
      }
      const rowTasks = parsePendingTasksText(row.pending_tasks_text);
      formattedPatientHandovers.push({
        patient_id: patientIdNum,
        incoming_nurse_id: incomingNurseIdNum,
        patient_update: row.patient_update.trim(),
        ...(rowTasks.length > 0 ? { pending_tasks: rowTasks } : {}),
      });
    }

    const parsedUpcomingNurseId = handoverForm.upcoming_nurse_id
      ? parseInt(handoverForm.upcoming_nurse_id, 10)
      : null;

    setIsSubmittingNote(true);
    const nurseId = resolveActiveNurseId();

    try {
      if (editingHandoverId !== null) {
        const updatePayload: NurseHandoverNoteUpdate = {
          shift_id: parsedShiftId,
          upcoming_nurse_id: parsedUpcomingNurseId && parsedUpcomingNurseId > 0 ? parsedUpcomingNurseId : null,
          handover_date: handoverForm.handover_date,
          summary: handoverForm.summary.trim(),
          status: handoverForm.status.trim() || undefined,
          notes: handoverForm.notes.trim() || null,
          patient_handovers: formattedPatientHandovers,
        };
        const updatedRes = await updateNurseHandoverNoteApi(nurseId, editingHandoverId, updatePayload);
        const rawUpdated: any = (updatedRes as any)?.data?.data ?? (updatedRes as any)?.data ?? updatedRes;
        if (rawUpdated && (rawUpdated.handover_id || rawUpdated.id) && selectedHandoverDetail?.handover_id === editingHandoverId) {
          setSelectedHandoverDetail(normalizeHandoverNote(rawUpdated));
        }
        toast.success(`Handover note #${editingHandoverId} updated successfully!`);
      } else {
        const createPayload: NurseHandoverNoteCreate = {
          shift_id: parsedShiftId,
          ...(parsedUpcomingNurseId && parsedUpcomingNurseId > 0
            ? { upcoming_nurse_id: parsedUpcomingNurseId }
            : {}),
          handover_date: handoverForm.handover_date,
          summary: handoverForm.summary.trim(),
          ...(handoverForm.notes.trim() ? { notes: handoverForm.notes.trim() } : {}),
          ...(formattedPatientHandovers.length > 0
            ? { patient_handovers: formattedPatientHandovers }
            : {}),
        };
        await createNurseHandoverNoteApi(nurseId, createPayload);
        const patientSummaryNames = formattedPatientHandovers
          .map((item) => patientNameById.get(item.patient_id) || `Patient #${item.patient_id}`)
          .join(', ');
        addContextHandoverNote(handoverForm.summary.trim(), patientSummaryNames);
        toast.success('Shift handover note created successfully!');
      }

      setShowCreateHandoverModal(false);
      setEditingHandoverId(null);
      await fetchHandoverNotes();
    } catch (err: any) {
      toast.error(
        extractApiErrorMessage(
          err,
          editingHandoverId !== null
            ? 'Failed to update handover note'
            : 'Failed to create handover note'
        )
      );
    } finally {
      setIsSubmittingNote(false);
    }
  };

  // Handle Create Nurse Shift (Swagger: POST /api/v1/nurses/{nurse_id}/shifts)
  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShiftForm.shift_name.trim() || !newShiftForm.shift_date || !newShiftForm.start_time || !newShiftForm.end_time) {
      toast.error('Please enter shift name, date, start time, and end time');
      return;
    }

    setIsCreatingShift(true);
    const nurseId = resolveActiveNurseId();

    const formatTimeToSeconds = (t: string) => {
      const parts = t.trim().split(':');
      if (parts.length === 2) return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:00`;
      if (parts.length === 3) return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:${parts[2].padStart(2, '0')}`;
      return t;
    };

    try {
      await createNurseShiftApi(nurseId, {
        shift_name: newShiftForm.shift_name.trim(),
        shift_date: newShiftForm.shift_date,
        start_time: formatTimeToSeconds(newShiftForm.start_time),
        end_time: formatTimeToSeconds(newShiftForm.end_time),
        notes: newShiftForm.notes?.trim() || null,
      });

      setShowAddShiftModal(false);
      setNewShiftForm({
        shift_name: '',
        shift_date: new Date().toISOString().split('T')[0],
        start_time: '',
        end_time: '',
        notes: '',
      });

      toast.success('Shift scheduled successfully!');
      await fetchShiftData(true);
    } catch (err: any) {
      toast.error(extractApiErrorMessage(err, 'Failed to schedule nurse shift'));
    } finally {
      setIsCreatingShift(false);
    }
  };



  // Filtered shifts
  const filteredShifts = shifts.filter(s => {
    const matchesFilter = shiftFilter === 'All' || s.status === shiftFilter;
    const matchesSearch =
      s.shift.toLowerCase().includes(shiftSearch.toLowerCase()) ||
      s.ward.toLowerCase().includes(shiftSearch.toLowerCase()) ||
      s.date.toLowerCase().includes(shiftSearch.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  // Filtered attendance from Swagger API
  const filteredAttendance = attendance.filter(a => {
    const matchesFilter = attendanceFilter === 'All' || a.status === attendanceFilter;
    const searchLower = attendanceSearch.toLowerCase().trim();
    const matchesSearch =
      !searchLower ||
      a.date.toLowerCase().includes(searchLower) ||
      a.status.toLowerCase().includes(searchLower) ||
      (a.notes && a.notes.toLowerCase().includes(searchLower)) ||
      (a.checkIn && a.checkIn.toLowerCase().includes(searchLower)) ||
      (a.checkOut && a.checkOut.toLowerCase().includes(searchLower));
    return matchesFilter && matchesSearch;
  });

  const filteredHandoverNotes = useMemo(() => {
    const searchLower = handoverSearch.toLowerCase().trim();
    if (!searchLower) return notes;
    return notes.filter((n) => {
      const outgoing = (n.outgoing_nurse_name || nurseNameById.get(n.outgoing_nurse_id) || '').toLowerCase();
      const incoming = (
        n.incoming_nurse_name ||
        (n.incoming_nurse_id ? nurseNameById.get(n.incoming_nurse_id) : '') ||
        ''
      ).toLowerCase();
      const patientText = (n.patient_handovers || [])
        .map((ph) => {
          const pName = patientNameById.get(ph.patient_id) || `patient #${ph.patient_id}`;
          return `${pName} ${ph.patient_update} ${(ph.pending_tasks || []).join(' ')}`.toLowerCase();
        })
        .join(' ');
      return (
        String(n.handover_id).includes(searchLower) ||
        n.handover_date.toLowerCase().includes(searchLower) ||
        n.summary.toLowerCase().includes(searchLower) ||
        (n.notes && n.notes.toLowerCase().includes(searchLower)) ||
        (n.acceptance_status && n.acceptance_status.toLowerCase().includes(searchLower)) ||
        (n.patient_name && n.patient_name.toLowerCase().includes(searchLower)) ||
        (n.pending_tasks && n.pending_tasks.toLowerCase().includes(searchLower)) ||
        outgoing.includes(searchLower) ||
        incoming.includes(searchLower) ||
        patientText.includes(searchLower)
      );
    });
  }, [notes, handoverSearch, nurseNameById, patientNameById]);

  // Current Shift Display Values (strictly derived from live Swagger APIs)
  const displayNurseName =
    nurseDetails?.full_name ||
    staffDetails?.full_name ||
    currentShiftDetail?.nurse_name ||
    currentUser?.name ||
    '—';
  const displayNurseCode = nurseDetails?.nurse_code || staffDetails?.staff_code || '';
  const shiftTitle =
    currentShiftDetail?.shift_name ||
    nurseDetails?.shift ||
    staffDetails?.shift_name ||
    staffDetails?.shift ||
    'No Shift Assigned';
  const shiftTiming =
    currentShiftDetail?.start_time && currentShiftDetail?.end_time
      ? `${formatShiftTime(currentShiftDetail.start_time)} - ${formatShiftTime(currentShiftDetail.end_time)}`
      : todayDutyTiming.hasSchedule
      ? `${todayDutyTiming.dutyStart} - ${todayDutyTiming.dutyEnd}`
      : 'Not Scheduled';
  const shiftStatus =
    currentShiftDetail?.status ||
    (isCheckedIn ? 'On Duty' : isCompletedToday ? 'Completed' : 'Unscheduled');
  const shiftWard =
    currentShiftDetail?.ward ||
    currentShiftDetail?.department ||
    nurseDetails?.department?.department_name ||
    nurseDetails?.department?.name ||
    staffDetails?.department?.department_name ||
    staffDetails?.department?.name ||
    '—';

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      {/* Header */}
      <PageHeader
        title={
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 border border-blue-500/30">
                <CalendarDays size={13} className="stroke-[2.2] text-blue-500 dark:text-blue-400" />
                Schedule Nurse Shift
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
              {nt.shifts.pageTitle}
            </h1>
          </div>
        }
        subtitle={nt.shifts.pageSubtitle}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <RefreshButton
              onClick={() => fetchShiftData(true)}
              isRefreshing={refreshing}
            />
          </div>
        }
      />

      {/* Feedback banner if any */}
      {apiError && (
        <div className="flex items-center gap-3 p-3.5 rounded-xl border border-amber-500/20 bg-amber-500/10 text-amber-300 text-xs">
          <AlertCircle size={18} className="shrink-0 text-amber-400" />
          <p className="flex-1">{apiError}</p>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => fetchShiftData(true)}
            className="text-amber-300 hover:bg-amber-500/20 h-7 text-xs"
          >
            Retry Sync
          </Button>
        </div>
      )}

      {/* Today's Attendance & Work Hours Card (Check-In/Out, Times, Total Hours, Timing Flags) */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200/90 dark:border-neutral-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Header Strip: Title, Timing Badges, Check In/Out Actions Only */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-neutral-100 dark:border-neutral-800/80">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 ring-1 ring-blue-100 dark:ring-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <ClipboardCheck size={19} className="stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white tracking-tight leading-tight">
                {nt.shifts.todaysAttendance}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <AttendanceStatusBadge
                  status={
                    isCheckedIn
                      ? todayAttendance?.status || 'Present'
                      : isCompletedToday
                      ? todayAttendance?.status || 'Completed'
                      : shiftStatus
                  }
                />
                {(todayTimingFlags.loginTag.kind === 'early' ||
                  todayTimingFlags.loginTag.kind === 'late') && (
                  <span
                    className={
                      todayTimingFlags.loginTag.kind === 'late'
                        ? 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 whitespace-nowrap'
                        : 'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/30 whitespace-nowrap'
                    }
                  >
                    {todayTimingFlags.loginTag.label} ({todayTimingFlags.loginTag.detail})
                  </span>
                )}
                {todayTimingFlags.logoutTag.kind === 'early' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-500/30 whitespace-nowrap">
                    {todayTimingFlags.logoutTag.label} ({todayTimingFlags.logoutTag.detail})
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Check In Button */}
            <Button
              variant={!isCheckedIn ? 'secondary' : 'outline'}
              size="sm"
              disabled={isCheckedIn || isMarkingAttendance}
              onClick={() => handleCheckIn()}
              className={
                isCheckedIn
                  ? 'border-neutral-300 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500 bg-neutral-100/60 dark:bg-neutral-800/40 font-semibold text-xs sm:text-[13px] h-9 px-4 rounded-xl flex items-center gap-1.5 cursor-not-allowed opacity-60 whitespace-nowrap'
                  : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-semibold text-xs sm:text-[13px] h-9 px-4 rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap'
              }
              title={isCheckedIn ? 'Already checked in for today' : 'Mark attendance check-in against duty schedule'}
            >
              {isMarkingAttendance && !isCheckedIn ? (
                <RefreshCw size={14} className="animate-spin text-white" />
              ) : (
                <LogIn size={14} className={isCheckedIn ? 'text-neutral-400 dark:text-neutral-500 stroke-[2.2]' : 'text-white stroke-[2.2]'} />
              )}
              <span>{isCompletedToday ? nt.shifts.checkInAgain || nt.shifts.btnCheckIn : nt.shifts.btnCheckIn}</span>
            </Button>

            {/* Check Out Button - only available after checked in */}
            <Button
              variant={isCheckedIn ? 'destructive' : 'outline'}
              size="sm"
              disabled={!isCheckedIn || isMarkingAttendance}
              onClick={() => handleCheckOut()}
              className={
                !isCheckedIn
                  ? 'border-neutral-300 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500 bg-neutral-100/60 dark:bg-neutral-800/40 font-semibold text-xs sm:text-[13px] h-9 px-4 rounded-xl flex items-center gap-1.5 cursor-not-allowed opacity-60 whitespace-nowrap'
                  : 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-semibold text-xs sm:text-[13px] h-9 px-4 rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap'
              }
              title={!isCheckedIn ? 'Check-out is only available after checked in' : 'Mark Attendance Check-Out against duty schedule'}
            >
              {isMarkingAttendance && isCheckedIn ? (
                <RefreshCw size={14} className="animate-spin text-white" />
              ) : (
                <LogOut size={14} className={!isCheckedIn ? 'text-neutral-400 dark:text-neutral-500 stroke-[2.2]' : 'text-white stroke-[2.2]'} />
              )}
              <span>{nt.shifts.btnCheckOut}</span>
            </Button>
          </div>
        </div>

        {/* 3-Card Attendance Metrics: Checked-In Time, Checked-Out Time, Total Work Hours */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 p-4 sm:p-5 bg-neutral-50/70 dark:bg-neutral-950/30">
          {/* Card 1: Checked-In Time & Early/Late Login */}
          <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <LogIn size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{nt.shifts.checkedInTime}</span>
              </span>
              {todayTimingFlags.loginTag.kind !== 'none' && (
                <span
                  className={
                    todayTimingFlags.loginTag.kind === 'late'
                      ? 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 whitespace-nowrap'
                      : todayTimingFlags.loginTag.kind === 'early'
                      ? 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25 whitespace-nowrap'
                      : 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 whitespace-nowrap'
                  }
                >
                  {todayTimingFlags.loginTag.kind === 'early'
                    ? nt.shifts.earlyLogin
                    : todayTimingFlags.loginTag.kind === 'late'
                    ? nt.shifts.lateLogin
                    : nt.shifts.onTimeLogin}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-base sm:text-lg font-bold font-mono text-neutral-900 dark:text-white leading-snug">
                {todayAttendance?.checkIn && todayAttendance.checkIn !== '—'
                  ? todayAttendance.checkIn
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {todayTimingFlags.loginTag.kind !== 'none'
                  ? todayTimingFlags.loginTag.detail
                  : '—'}
              </p>
            </div>
          </div>

          {/* Card 2: Checked-Out Time & Early Logout */}
          <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <LogOut size={14} className="text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{nt.shifts.checkedOutTime}</span>
              </span>
              {todayTimingFlags.logoutTag.kind === 'early' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-500/25 whitespace-nowrap">
                  {nt.shifts.earlyLogout}
                </span>
              ) : todayTimingFlags.logoutTag.kind === 'on_time' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 whitespace-nowrap">
                  {nt.shifts.onTimeLogout}
                </span>
              ) : todayTimingFlags.logoutTag.kind === 'in_progress' ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/25 whitespace-nowrap">
                  {nt.shifts.activeSession}
                </span>
              ) : null}
            </div>
            <div className="min-w-0">
              <p className="text-base sm:text-lg font-bold font-mono text-neutral-900 dark:text-white leading-snug">
                {todayAttendance?.checkOut && todayAttendance.checkOut !== '—'
                  ? todayAttendance.checkOut
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {todayTimingFlags.logoutTag.kind !== 'none'
                  ? todayTimingFlags.logoutTag.detail
                  : '—'}
              </p>
            </div>
          </div>

          {/* Card 3: Total Work Hours */}
          <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-900/80 p-3.5 sm:p-4 min-w-0 flex flex-col justify-between gap-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <Clock size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>{nt.shifts.totalWorkHours}</span>
              </span>
              {todayWorkHours.isLive && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {nt.shifts.liveBadge}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-base sm:text-lg font-bold font-mono text-neutral-900 dark:text-white leading-snug">
                {todayWorkHours.formatted}
              </p>
              <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                {isCheckedIn
                  ? 'Running elapsed work duration'
                  : isCompletedToday
                  ? 'Total duration recorded today'
                  : 'Starts automatically on check-in'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Row matching Patient Management BentoGrid */}
      <BentoGrid className="!grid !grid-cols-[repeat(auto-fit,minmax(190px,1fr))] !gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title="Shift Timing"
            value={shiftTiming}
            hint={shiftTitle}
            icon={Clock}
            color="blue"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${
              activeTab === 'shifts' ? 'ring-2 ring-blue-500 shadow-md shadow-blue-500/10' : ''
            }`}
            role="button"
            tabIndex={0}
            onClick={() => setActiveTab('shifts')}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title={nt.shifts.scheduledShifts}
            value={shifts.length}
            hint={nt.shifts.scheduledShiftsHint}
            icon={CalendarDays}
            color="indigo"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${
              activeTab === 'shifts' ? 'ring-2 ring-indigo-500 shadow-md shadow-indigo-500/10' : ''
            }`}
            role="button"
            tabIndex={0}
            onClick={() => setActiveTab('shifts')}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title={nt.shifts.daysPresent}
            value={attendance.filter(a => ['present', 'completed', 'on time'].includes(String(a.status || '').toLowerCase().trim())).length}
            hint={nt.shifts.daysPresentHint}
            icon={CheckCircle2}
            color="emerald"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${
              activeTab === 'attendance' ? 'ring-2 ring-emerald-500 shadow-md shadow-emerald-500/10' : ''
            }`}
            role="button"
            tabIndex={0}
            onClick={() => setActiveTab('attendance')}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title={nt.shifts.handoverNotes}
            value={notes.length}
            hint={nt.shifts.handoverNotesHint}
            icon={FileText}
            color="purple"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${
              activeTab === 'handover' ? 'ring-2 ring-purple-500 shadow-md shadow-purple-500/10' : ''
            }`}
            role="button"
            tabIndex={0}
            onClick={() => setActiveTab('handover')}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title={nt.shifts.currentStatus}
            value={isCheckedIn ? 'On Duty' : 'Off Duty'}
            hint={isCheckedIn ? nt.shifts.currentStatusHint : nt.shifts.currentStatusHint}
            icon={UserCheck}
            color={isCheckedIn ? 'emerald' : 'amber'}
            showAlertDot={!isCheckedIn}
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={handleToggleAttendance}
          />
        </BentoCell>
      </BentoGrid>

      {/* Tab Navigation for Tables */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('shifts')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'shifts'
                ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                : 'bg-neutral-100 dark:bg-neutral-800/70 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
            }`}
          >
            <Calendar size={16} className={activeTab === 'shifts' ? 'text-white' : 'text-blue-500'} />
            <span>{nt.shifts.scheduledShifts}</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              activeTab === 'shifts' ? 'bg-white/20 text-white' : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
            }`}>
              {shifts.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('attendance')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'attendance'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/20'
                : 'bg-neutral-100 dark:bg-neutral-800/70 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
            }`}
          >
            <ClipboardCheck size={16} className={activeTab === 'attendance' ? 'text-white' : 'text-emerald-500'} />
            <span>{nt.shifts.attendanceLogTitle}</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              activeTab === 'attendance' ? 'bg-white/20 text-white' : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
            }`}>
              {attendance.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('handover')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'handover'
                ? 'bg-purple-600 text-white shadow-sm shadow-purple-500/20'
                : 'bg-neutral-100 dark:bg-neutral-800/70 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
            }`}
          >
            <FileText size={16} className={activeTab === 'handover' ? 'text-white' : 'text-purple-500'} />
            <span>{nt.shifts.handoverNotes}</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              activeTab === 'handover' ? 'bg-white/20 text-white' : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
            }`}>
              {notes.length}
            </span>
          </button>
        </div>
      </div>

      {/* Tab Panels */}
      {/* 1. Scheduled Shifts & Weekly Staff Schedule Tab */}
      {activeTab === 'shifts' && (
        <div className="space-y-5">
          {/* Weekly Staff Schedule (GET /api/v1/staff/{staff_id}/schedule) */}
          <GlassCard className="p-5 space-y-5 min-w-0 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800/60 shrink-0">
                  <CalendarRange size={18} className="stroke-[2.2]" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                      {nt.shifts.weeklyStaffSchedule}
                    </h4>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                      {dutySchedule.filter((s) => s.is_active !== false).length} {nt.shifts.activeSlots}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {nt.shifts.weeklyScheduleSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="inline-flex items-center gap-1.5 flex-wrap max-w-full px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                  <Clock3 size={14} className="text-indigo-500 shrink-0" />
                  <span>{nt.shifts.activeShiftLabel}</span>
                  <strong className="text-neutral-900 dark:text-white break-words">{shiftTiming}</strong>
                </span>
                <RefreshButton
                  onClick={() => fetchShiftData(true)}
                  isRefreshing={refreshing}
                />
              </div>
            </div>

            {/* 7-Day Weekly Shift Timings Grid */}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(155px,1fr))] gap-3 min-w-0">
              {DAYS.map((dayKey) => {
                const apiDay = DAY_TO_API[dayKey];
                const slotsForDay = dutySchedule.filter(
                  (s) => s.day_of_week === apiDay && s.is_active !== false
                );
                const nowDay = new Date().getDay();
                const isToday = (nowDay === 0 ? 6 : nowDay - 1) === apiDay;

                return (
                  <div
                    key={dayKey}
                    className={`rounded-xl p-3.5 border transition-all min-w-0 overflow-hidden ${
                      isToday
                        ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700/60 ring-2 ring-blue-500/20 shadow-xs'
                        : slotsForDay.length > 0
                        ? 'bg-neutral-50/80 dark:bg-neutral-850 border-neutral-200 dark:border-neutral-800'
                        : 'bg-neutral-50/40 dark:bg-neutral-900/40 border-dashed border-neutral-200 dark:border-neutral-800/60 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 min-w-0 mb-2">
                      <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 min-w-0 truncate">
                        {nt.shifts.days[dayKey] || DAY_FULL_NAMES[dayKey]}
                      </span>
                      {isToday && (
                        <span className="shrink-0 leading-none text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-600 text-white tracking-wide">
                          {nt.common.today}
                        </span>
                      )}
                    </div>

                    {slotsForDay.length > 0 ? (
                      <div className="space-y-2 min-w-0">
                        {slotsForDay.map((slot) => (
                          <div
                            key={slot.id}
                            className="bg-white dark:bg-neutral-900 p-2.5 rounded-lg border border-neutral-200/80 dark:border-neutral-800 shadow-2xs min-w-0 overflow-hidden"
                          >
                            <div className="flex items-start gap-1.5 min-w-0 text-xs font-bold text-blue-700 dark:text-blue-400">
                              <Clock size={12} className="shrink-0 mt-0.5" />
                              <span className="min-w-0 break-words leading-snug">
                                {formatShiftTime(slot.start_time)} - {formatShiftTime(slot.end_time)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-1.5 flex-wrap mt-1.5 min-w-0 text-[11px] text-neutral-500 dark:text-neutral-400">
                              <span className="min-w-0 break-words">{(slot as any).shift_name || shiftTitle}</span>
                              <span className="shrink-0 whitespace-nowrap font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatSlotDuration(slot)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-4 text-center">
                        <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 block">
                          {nt.shifts.offDutyRest}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Staff Member Assignment Details */}
            <div className="bg-neutral-50 dark:bg-neutral-900/60 rounded-xl p-4 border border-neutral-200/80 dark:border-neutral-800 min-w-0 overflow-hidden">
              <h5 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-3 flex items-center gap-2">
                <Briefcase size={14} className="text-indigo-500 shrink-0" />
                {nt.shifts.assignedStaffProfile}
              </h5>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3 text-xs min-w-0">
                <div className="min-w-0">
                  <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">{nt.shifts.staffName}</span>
                  <span className="font-bold text-neutral-900 dark:text-white break-words block">
                    {displayNurseName}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">
                    {resolvedStaffId || staffDetails?.id ? nt.shifts.staffIdCode : nt.shifts.nurseIdCode}
                  </span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 break-words block">
                    {resolvedStaffId || staffDetails?.id
                      ? `#${resolvedStaffId || staffDetails?.id}`
                      : nurseDetails?.id || resolvedNurseId
                      ? `#${nurseDetails?.id || resolvedNurseId}`
                      : '—'}{' '}
                    {displayNurseCode ? `(${displayNurseCode})` : ''}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">{nt.shifts.departmentUnit}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 break-words block">
                    {shiftWard}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">{nt.shifts.roleLabel}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 break-words block">
                    {nurseDetails?.role_name || staffDetails?.role_name || currentUser?.role || '—'}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">{nt.shifts.assignedShiftLabel}</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400 break-words block">
                    {shiftTitle}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">{nt.shifts.shiftTimingLabel}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 break-words block">
                    {shiftTiming}
                  </span>
                </div>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-5 min-w-0 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-800/60 shrink-0">
                  <Calendar size={18} className="stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                      {nt.shifts.scheduledShifts}
                    </h4>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                      {filteredShifts.length} shifts
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Assigned ward duties, timings, and shift schedules
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <RefreshButton
                  onClick={() => fetchShiftData(true)}
                  isRefreshing={refreshing}
                />
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setShowAddShiftModal(true)}
                  className="h-9 px-3.5 text-xs sm:text-sm bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold flex items-center gap-2 rounded-xl shadow-xs border border-blue-500/50 transition-all cursor-pointer whitespace-nowrap"
                  title="Schedule Nurse Shift"
                >
                  <Plus size={16} className="text-white stroke-[2.2] shrink-0" />
                  <span className="font-bold tracking-wide text-white">{nt.shifts.btnScheduleShift}</span>
                </Button>
              </div>
            </div>

            {/* Toolbar: Search input & Status Dropdown Filter */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 pb-4 border-t border-neutral-100 dark:border-slate-800/80">
              <div className="relative flex-1 max-w-md">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  value={shiftSearch}
                  onChange={(e) => setShiftSearch(e.target.value)}
                  placeholder={nt.shifts.searchShiftsPlaceholder}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 text-xs font-medium text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-xs"
                />
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-[11px] uppercase font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                  {nt.common.status}
                </span>
                <select
                  value={shiftFilter}
                  onChange={(e) => setShiftFilter(e.target.value)}
                  className="bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:border-blue-500 cursor-pointer shadow-xs transition-all"
                >
                  <option value="All">{nt.common.allStatus}</option>
                  <option value="Scheduled">{nt.common.scheduled}</option>
                  <option value="Completed">{nt.common.completed}</option>
                  <option value="Absent">{nt.common.absent}</option>
                </select>
              </div>
            </div>

            <DataTable
              rows={filteredShifts}
              pageSize={10}
              columns={[
                {
                  key: 'date',
                  header: nt.shifts.thDate,
                  render: (r: ShiftEntryRecord) => (
                    <div>
                      <span className="font-semibold text-neutral-900 dark:text-white block">{r.date}</span>
                      <span className="text-[10px] text-neutral-500 font-mono">ID: #{r.id}</span>
                    </div>
                  ),
                },
                {
                  key: 'shift',
                  header: nt.shifts.thShift,
                  render: (r: ShiftEntryRecord) => (
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{r.shift}</p>
                    </div>
                  ),
                },
                {
                  key: 'ward',
                  header: nt.shifts.thWard,
                  render: (r: ShiftEntryRecord) => (
                    <span className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-white/5 px-2 py-0.5 rounded-md border border-neutral-200 dark:border-white/5">
                      {r.ward}
                    </span>
                  ),
                },
                {
                  key: 'notes',
                  header: nt.shifts.thNotes,
                  render: (r: ShiftEntryRecord) => (
                    <span className="text-xs text-neutral-600 dark:text-neutral-400 truncate max-w-[200px] block" title={r.notes || ''}>
                      {r.notes || '—'}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: nt.shifts.thStatus,
                  render: (r: ShiftEntryRecord) => <StatusBadge status={r.status} />,
                },
              ]}
              emptyText="No shifts allotted to this nurse currently. Click 'Schedule Shift' to assign a new shift."
            />
          </GlassCard>
        </div>
      )}

      {/* 2. Attendance Log Tab */}
      {activeTab === 'attendance' && (
        <GlassCard className="p-5 min-w-0 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/60 shrink-0">
                <Clock size={18} className="stroke-[2.2]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                    {nt.shifts.attendanceLogTitle}
                  </h4>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {filteredAttendance.length} records
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Track daily nurse check-ins, check-outs, and punch history
                </p>
              </div>
            </div>

            {/* Action Buttons: Check In, Check Out, Record With Notes, Refresh */}
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant={!isCheckedIn ? 'secondary' : 'outline'}
                size="sm"
                disabled={isCheckedIn || isMarkingAttendance}
                onClick={() => handleCheckIn()}
                className={
                  isCheckedIn
                    ? 'h-9 px-3.5 text-xs border-neutral-300 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500 bg-neutral-100/60 dark:bg-neutral-800/40 font-semibold flex items-center gap-1.5 rounded-xl cursor-not-allowed opacity-60 whitespace-nowrap'
                    : 'h-9 px-3.5 text-xs bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold flex items-center gap-1.5 rounded-xl shadow-xs border border-emerald-500/50 transition-all cursor-pointer whitespace-nowrap'
                }
                title={isCheckedIn ? 'Already checked in for today' : 'Mark attendance check-in against duty schedule'}
              >
                {isMarkingAttendance && !isCheckedIn ? (
                  <RefreshCw size={14} className="animate-spin text-white" />
                ) : (
                  <LogIn size={14} className={isCheckedIn ? 'text-neutral-400 dark:text-neutral-500 stroke-[2.2]' : 'text-white stroke-[2.2]'} />
                )}
                <span>{isCompletedToday ? nt.shifts.checkInAgain || 'Check In Again' : 'Check In'}</span>
              </Button>

              <Button
                variant={isCheckedIn ? 'destructive' : 'outline'}
                size="sm"
                disabled={!isCheckedIn || isMarkingAttendance}
                onClick={() => handleCheckOut()}
                className={
                  !isCheckedIn
                    ? 'h-9 px-3.5 text-xs border-neutral-300 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500 bg-neutral-100/60 dark:bg-neutral-800/40 font-semibold flex items-center gap-1.5 rounded-xl cursor-not-allowed opacity-60 whitespace-nowrap'
                    : 'h-9 px-3.5 text-xs bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold flex items-center gap-1.5 rounded-xl shadow-xs border border-rose-500/40 transition-all cursor-pointer whitespace-nowrap'
                }
                title={!isCheckedIn ? 'Check-out is only available after checked in' : 'Mark attendance check-out against duty schedule'}
              >
                {isMarkingAttendance && isCheckedIn ? (
                  <RefreshCw size={14} className="animate-spin text-white" />
                ) : (
                  <LogOut size={14} className={!isCheckedIn ? 'text-neutral-400 dark:text-neutral-500 stroke-[2.2]' : 'text-white stroke-[2.2]'} />
                )}
                <span>Check Out</span>
              </Button>

              <RefreshButton
                onClick={() => fetchShiftData(true)}
                isRefreshing={refreshing}
              />
            </div>
          </div>

          {/* Toolbar: Search input & Status Dropdown Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 pb-4 border-t border-neutral-100 dark:border-slate-800/80">
            <div className="relative flex-1 max-w-md">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={attendanceSearch}
                onChange={(e) => setAttendanceSearch(e.target.value)}
                placeholder={nt.shifts.searchAttendancePlaceholder}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 text-xs font-medium text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-xs"
              />
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-[11px] uppercase font-bold text-neutral-500 dark:text-neutral-400 shrink-0">
                {nt.common.status}
              </span>
              <select
                value={attendanceFilter}
                onChange={(e) => setAttendanceFilter(e.target.value)}
                className="bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:border-emerald-500 cursor-pointer shadow-xs transition-all"
              >
                <option value="All">{nt.common.allStatus}</option>
                <option value="Present">{nt.common.present}</option>
                <option value="Completed">{nt.common.completed}</option>
                <option value="Late">{nt.common.late}</option>
                <option value="Early Departure">{nt.common.earlyDeparture}</option>
                <option value="Absent">{nt.common.absent}</option>
              </select>
            </div>
          </div>

          <DataTable
            rows={filteredAttendance}
            pageSize={10}
            emptyText={nt.shifts.noAttendanceRecords}
            columns={[
              {
                key: 'date',
                header: nt.shifts.thDate,
                render: (r: AttendanceRecordItem) => (
                  <div className="flex flex-col">
                    <span className="font-semibold text-neutral-900 dark:text-white">{r.date}</span>
                    <span className="text-[10px] text-neutral-500 dark:text-neutral-400">Record #{r.id}</span>
                  </div>
                ),
              },
              {
                key: 'dutySchedule',
                header: 'Duty Schedule',
                render: () => (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    <Clock size={12} className="text-blue-500 shrink-0" />
                    <span>{todayDutyTiming.hasSchedule ? `${todayDutyTiming.dutyStart} - ${todayDutyTiming.dutyEnd}` : '—'}</span>
                  </div>
                ),
              },
              {
                key: 'in',
                header: nt.shifts.thCheckIn,
                render: (r: AttendanceRecordItem) => (
                  <div className="flex flex-col items-start gap-0.5">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {r.checkIn}
                    </span>
                    {r.status === 'Late' && (
                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-0.5">
                        <AlertTriangle size={10} />
                        Late Start
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'out',
                header: nt.shifts.thCheckOut,
                render: (r: AttendanceRecordItem) => (
                  r.checkOut ? (
                    <div className="flex flex-col items-start gap-0.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                        {r.checkOut}
                      </span>
                      {r.status === 'Early Departure' && (
                        <span className="text-[10px] font-bold text-orange-600 dark:text-orange-400 flex items-center gap-0.5">
                          <AlertTriangle size={10} />
                          Early Exit
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                      In Progress
                    </span>
                  )
                ),
              },
              {
                key: 'status',
                header: nt.shifts.thStatus,
                render: (r: AttendanceRecordItem) => <AttendanceStatusBadge status={r.status} />,
              },
              {
                key: 'notes',
                header: 'Timing & Notes',
                render: (r: AttendanceRecordItem) => (
                  <span className="text-xs text-neutral-700 dark:text-neutral-300 truncate max-w-[240px] block" title={r.notes || ''}>
                    {r.notes || '—'}
                  </span>
                ),
              },
              {
                key: 'source',
                header: nt.shifts.thSource,
                render: (r: AttendanceRecordItem) => (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                    {r.source || 'API Synced'}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: nt.common.actions,
                render: (r: AttendanceRecordItem) => (
                  !r.checkOut ? (
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={isMarkingAttendance}
                      onClick={() => handleCheckOutRow(r)}
                      className="h-7 px-2.5 text-[11px] bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-1 shadow-sm transition-all cursor-pointer"
                      title="Mark Attendance Check-Out against duty schedule"
                    >
                      <LogOut size={12} />
                      <span>{nt.shifts.thCheckOut}</span>
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={13} />
                      <span>Completed</span>
                    </span>
                  )
                ),
              },
            ]}
          />
        </GlassCard>
      )}

      {/* 4. Handover Notes Tab */}
      {activeTab === 'handover' && (
        <div className="w-full">
          <GlassCard className="p-5 flex flex-col h-full">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-neutral-100 dark:border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-800/60 shrink-0">
                  <FileText size={18} className="stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                      {nt.shifts.handoverNotes}
                    </h4>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                      <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse" />
                      {filteredHandoverNotes.length} Notes
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Patient handoffs, relieving nurse assignments, clinical updates, and pending tasks between shifts
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <RefreshButton
                  onClick={() => fetchHandoverNotes(true)}
                  isRefreshing={handoverLoading}
                />
                <Button
                  variant="default"
                  size="sm"
                  onClick={openCreateHandoverModal}
                  className="h-9 px-3.5 text-xs sm:text-sm bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white font-bold flex items-center gap-2 rounded-xl shadow-xs border border-purple-500/50 transition-all cursor-pointer whitespace-nowrap"
                  title="Create Handover"
                >
                  <Plus size={16} className="text-white stroke-[2.2] shrink-0" />
                  <span className="font-bold tracking-wide text-white">{nt.shifts.btnAddHandoverNote}</span>
                </Button>
              </div>
            </div>

            {/* Handover Filters Toolbar */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pb-4 mb-3 border-b border-neutral-100 dark:border-slate-800/80">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  value={handoverSearch}
                  onChange={(e) => setHandoverSearch(e.target.value)}
                  placeholder={nt.common.search}
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 text-xs font-medium text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-purple-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={handoverStatusFilter}
                  onChange={(e) => setHandoverStatusFilter(e.target.value)}
                  className="bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:border-purple-500 cursor-pointer shadow-xs"
                  title="Filter by handover status"
                >
                  <option value="">{nt.common.allStatus}</option>
                  <option value="Pending">{nt.common.pending}</option>
                  <option value="In Progress">{nt.common.inProgress}</option>
                  <option value="Accepted">{nt.common.accepted}</option>
                  <option value="Completed">{nt.common.completed}</option>
                  <option value="Rejected">{nt.common.rejected}</option>
                </select>

                {apiShifts.length > 0 && (
                  <select
                    value={handoverShiftFilter}
                    onChange={(e) => setHandoverShiftFilter(e.target.value)}
                    className="bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:border-purple-500 cursor-pointer shadow-xs max-w-[190px]"
                    title="Filter by shift"
                  >
                    <option value="">{nt.shifts.allShifts}</option>
                    {apiShifts.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        #{s.id} {s.shift_name} ({s.shift_date})
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="date"
                  value={handoverStartDate}
                  onChange={(e) => setHandoverStartDate(e.target.value)}
                  className="bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 focus:outline-none focus:border-purple-500"
                  title="Start date filter"
                />
                <input
                  type="date"
                  value={handoverEndDate}
                  onChange={(e) => setHandoverEndDate(e.target.value)}
                  className="bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 focus:outline-none focus:border-purple-500"
                  title="End date filter"
                />

                {(handoverSearch || handoverStatusFilter || handoverStartDate || handoverEndDate || handoverShiftFilter) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setHandoverSearch('');
                      setHandoverStatusFilter('');
                      setHandoverStartDate('');
                      setHandoverEndDate('');
                      setHandoverShiftFilter('');
                    }}
                    className="h-8 px-2.5 text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl"
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>

            {/* Existing Handover Notes Stream */}
            <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
              {handoverLoading && notes.length === 0 ? (
                <div className="flex items-center justify-center py-12 text-xs text-neutral-500 gap-2">
                  <RefreshCw size={16} className="animate-spin text-purple-500" />
                  <span>Loading handover notes...</span>
                </div>
              ) : filteredHandoverNotes.length === 0 ? (
                <div className="text-center py-12 text-neutral-500 text-xs flex flex-col items-center justify-center gap-2">
                  <FileText size={28} className="text-neutral-400 dark:text-neutral-600" />
                  <span>No handover notes found.</span>
                  <span className="text-[11px] text-neutral-400">
                    Click &apos;Create Handover&apos; to document a shift handoff note.
                  </span>
                </div>
              ) : (
                filteredHandoverNotes.map((n) => {
                  const fromName =
                    n.outgoing_nurse_name ||
                    nurseNameById.get(n.outgoing_nurse_id) ||
                    (n.outgoing_nurse_id ? `Nurse #${n.outgoing_nurse_id}` : currentUser?.name || 'Nurse');
                  const toName =
                    n.incoming_nurse_name ||
                    (n.incoming_nurse_id ? nurseNameById.get(n.incoming_nurse_id) : undefined) ||
                    (n.incoming_nurse_id ? `Nurse #${n.incoming_nurse_id}` : 'Relieving Nurse');
                  const matchedShift = n.shift_id ? shiftById.get(n.shift_id) : undefined;

                  return (
                    <div
                      key={n.handover_id}
                      className="p-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/60 dark:bg-white/[0.02] hover:bg-neutral-100/60 dark:hover:bg-white/[0.04] transition-colors space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-neutral-200/70 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                            #{n.handover_id}
                          </span>
                          <span className="font-bold text-neutral-900 dark:text-white">{n.handover_date}</span>
                          <HandoverStatusBadge status={n.acceptance_status} />
                          {n.shift_id && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60">
                              {matchedShift
                                ? `Shift #${n.shift_id}: ${matchedShift.shift_name}`
                                : `Shift #${n.shift_id}`}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary/10 px-2 py-0.5 rounded-md border border-primary-200 dark:border-primary/20 font-semibold text-[11px]">
                            {fromName} → {toName}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewHandover(n)}
                            className="h-7 px-2.5 text-[11px] font-semibold rounded-lg border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center gap-1 cursor-pointer"
                            title="View Handover Details"
                          >
                            <Eye size={12} />
                            <span>View</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEditHandover(n)}
                            className="h-7 px-2.5 text-[11px] font-semibold rounded-lg border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 flex items-center gap-1 cursor-pointer"
                            title="Edit Handover Note"
                          >
                            <Pencil size={12} />
                            <span>Edit</span>
                          </Button>
                        </div>
                      </div>

                      <p className="text-xs text-neutral-800 dark:text-neutral-200 leading-relaxed font-medium">
                        {n.summary}
                      </p>

                      {n.notes && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 bg-white/70 dark:bg-neutral-900/50 px-2.5 py-1.5 rounded-lg border border-neutral-200/70 dark:border-neutral-800">
                          <span className="font-semibold text-neutral-700 dark:text-neutral-300">Notes:</span> {n.notes}
                        </p>
                      )}

                      {n.patient_handovers && n.patient_handovers.length > 0 ? (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mr-1">
                            Patient Handoffs ({n.patient_handovers.length}):
                          </span>
                          {n.patient_handovers.map((ph, idx) => {
                            const pName = patientNameById.get(ph.patient_id) || `Patient #${ph.patient_id}`;
                            const rNurse = nurseNameById.get(ph.incoming_nurse_id) || `Nurse #${ph.incoming_nurse_id}`;
                            return (
                              <span
                                key={`${n.handover_id}-ph-${idx}-${ph.patient_id}`}
                                className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-500/10 border border-purple-500/30 text-purple-700 dark:text-purple-300 flex items-center gap-1"
                                title={ph.patient_update}
                              >
                                <User size={10} />
                                {pName} → {rNurse}
                              </span>
                            );
                          })}
                        </div>
                      ) : (n.patient_name || n.pending_tasks) ? (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                          {n.patient_name && (
                            <span className="px-2 py-0.5 rounded-full font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 flex items-center gap-1">
                              <AlertCircle size={10} />
                              {n.patient_name}
                            </span>
                          )}
                          {n.pending_tasks && (
                            <span className="px-2 py-0.5 rounded-full font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 flex items-center gap-1">
                              <ListChecks size={10} />
                              {n.pending_tasks}
                            </span>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </GlassCard>
        </div>
      )}

      {/* Create / Edit Handover Note Modal (Redesigned per Swagger schema without duplicate fields) */}
      {showCreateHandoverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-neutral-100 dark:border-slate-800/80 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border border-purple-200/60 dark:border-purple-800/60">
                  <Sparkles size={16} className="stroke-[2.2]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                    <span>
                      {editingHandoverId !== null
                        ? `Update Handover Note #${editingHandoverId}`
                        : 'Record New Handover Note'}
                    </span>
                    {loadingHandoverForEdit && (
                      <RefreshCw size={13} className="animate-spin text-purple-500" />
                    )}
                  </h4>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Shift handoff details, relieving nurse, and patient-specific handovers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCreateHandoverModal(false);
                  setEditingHandoverId(null);
                }}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form onSubmit={handleSubmitHandoverNote} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
                {/* Shift, Handover Date & Upcoming Nurse */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Shift <span className="text-rose-500">*</span>
                    </label>
                    {apiShifts.length > 0 ? (
                      <select
                        value={handoverForm.shift_id}
                        onChange={(e) => setHandoverForm((f) => ({ ...f, shift_id: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-white/10 text-xs font-medium text-neutral-900 dark:text-white focus:outline-none focus:border-purple-500"
                        required
                      >
                        <option value="">{nt.shifts.selectShift}</option>
                        {handoverForm.shift_id && !apiShifts.some((s) => String(s.id) === handoverForm.shift_id) && (
                          <option value={handoverForm.shift_id}>Shift #{handoverForm.shift_id}</option>
                        )}
                        {apiShifts.map((s) => (
                          <option key={s.id} value={String(s.id)}>
                            #{s.id} — {s.shift_name} ({s.shift_date}
                            {s.start_time ? `, ${formatShiftTime(s.start_time)}` : ''})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        type="number"
                        min={1}
                        required
                        className="bg-neutral-50 dark:bg-neutral-900/80 border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white h-9"
                        placeholder="Enter numeric Shift ID (e.g. 1)"
                        value={handoverForm.shift_id}
                        onChange={(e) => setHandoverForm((f) => ({ ...f, shift_id: e.target.value }))}
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Handover Date <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      type="date"
                      required
                      className="bg-neutral-50 dark:bg-neutral-900/80 border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white h-9"
                      value={handoverForm.handover_date}
                      onChange={(e) => setHandoverForm((f) => ({ ...f, handover_date: e.target.value }))}
                    />
                  </div>
                </div>

                <div className={`grid grid-cols-1 ${editingHandoverId !== null ? 'sm:grid-cols-2' : ''} gap-3.5`}>
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                      Upcoming / Relieving Nurse
                    </label>
                    {availableNurses.length > 0 ? (
                      <select
                        value={handoverForm.upcoming_nurse_id}
                        onChange={(e) => setHandoverForm((f) => ({ ...f, upcoming_nurse_id: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-white/10 text-xs font-medium text-neutral-900 dark:text-white focus:outline-none focus:border-purple-500"
                      >
                        <option value="">{nt.shifts.selectRelievingNurse}</option>
                        {availableNurses.map((n) => (
                          <option key={n.id} value={String(n.id)}>
                            {n.name} (#{n.id}{n.code ? ` • ${n.code}` : ''})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        type="number"
                        min={1}
                        className="bg-neutral-50 dark:bg-neutral-900/80 border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white h-9"
                        placeholder="Relieving Nurse ID (optional)"
                        value={handoverForm.upcoming_nurse_id}
                        onChange={(e) => setHandoverForm((f) => ({ ...f, upcoming_nurse_id: e.target.value }))}
                      />
                    )}
                  </div>

                  {editingHandoverId !== null && (
                    <div>
                      <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                        Handover Status
                      </label>
                      <select
                        value={handoverForm.status}
                        onChange={(e) => setHandoverForm((f) => ({ ...f, status: e.target.value }))}
                        className="w-full h-9 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-white/10 text-xs font-medium text-neutral-900 dark:text-white focus:outline-none focus:border-purple-500"
                      >
                        <option value="Pending">{nt.common.pending}</option>
                        <option value="In Progress">{nt.common.inProgress}</option>
                        <option value="Accepted">{nt.common.accepted}</option>
                        <option value="Completed">{nt.common.completed}</option>
                        <option value="Rejected">{nt.common.rejected}</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Shift Summary */}
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Shift Summary <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    className="w-full bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-white/10 rounded-xl p-3 text-xs text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:border-purple-500 resize-none h-24 shadow-xs"
                    placeholder="Overall shift summary, ward status, and key handoff events..."
                    value={handoverForm.summary}
                    onChange={(e) => setHandoverForm((f) => ({ ...f, summary: e.target.value }))}
                  />
                </div>

                {/* Additional Notes */}
                <div>
                  <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                    Additional Notes
                  </label>
                  <textarea
                    className="w-full bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-white/10 rounded-xl p-3 text-xs text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:border-purple-500 resize-none h-16 shadow-xs"
                    placeholder="Optional operational instructions, equipment checks, or remarks..."
                    value={handoverForm.notes}
                    onChange={(e) => setHandoverForm((f) => ({ ...f, notes: e.target.value }))}
                  />
                </div>

                {/* Dynamic Patient Handovers List */}
                <div className="pt-2 border-t border-neutral-200/80 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h5 className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                        Patient-Specific Handovers ({handoverForm.patient_handovers.length})
                      </h5>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                        Assign individual patient updates, receiving nurse, and pending tasks
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleAddPatientHandoverRow}
                      className="h-8 px-3 text-xs font-semibold border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Add Patient Handover</span>
                    </Button>
                  </div>

                  {handoverForm.patient_handovers.length === 0 ? (
                    <div className="p-3 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-center text-[11px] text-neutral-500 dark:text-neutral-400">
                      No patient-specific handovers added yet. Click &quot;Add Patient Handover&quot; to attach patient updates and tasks.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {handoverForm.patient_handovers.map((row, idx) => (
                        <div
                          key={row.key}
                          className="p-3.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.03] space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                              Patient Handover #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemovePatientHandoverRow(row.key)}
                              className="text-rose-500 hover:text-rose-600 p-1 rounded-md hover:bg-rose-500/10 transition-colors cursor-pointer"
                              title="Remove patient handover"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                                Patient <span className="text-rose-500">*</span>
                              </label>
                              {availablePatients.length > 0 ? (
                                <select
                                  value={row.patient_id}
                                  onChange={(e) =>
                                    handleUpdatePatientHandoverRow(row.key, 'patient_id', e.target.value)
                                  }
                                  className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-purple-500"
                                  required
                                >
                                  <option value="">{nt.shifts.selectPatient}</option>
                                  {row.patient_id &&
                                    !availablePatients.some((p) => String(p.id) === row.patient_id) && (
                                      <option value={row.patient_id}>Patient #{row.patient_id}</option>
                                    )}
                                  {availablePatients.map((p) => (
                                    <option key={p.id} value={String(p.id)}>
                                      {p.name} (#{p.id}{p.ward ? ` • ${p.ward}` : ''})
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <Input
                                  type="number"
                                  min={1}
                                  required
                                  className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-white/10 text-xs h-9"
                                  placeholder="Patient ID"
                                  value={row.patient_id}
                                  onChange={(e) =>
                                    handleUpdatePatientHandoverRow(row.key, 'patient_id', e.target.value)
                                  }
                                />
                              )}
                            </div>

                            <div>
                              <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                                Incoming Nurse <span className="text-rose-500">*</span>
                              </label>
                              {availableNurses.length > 0 ? (
                                <select
                                  value={row.incoming_nurse_id}
                                  onChange={(e) =>
                                    handleUpdatePatientHandoverRow(row.key, 'incoming_nurse_id', e.target.value)
                                  }
                                  className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-purple-500"
                                  required
                                >
                                  <option value="">{nt.shifts.selectIncomingNurse}</option>
                                  {row.incoming_nurse_id &&
                                    !availableNurses.some((n) => String(n.id) === row.incoming_nurse_id) && (
                                      <option value={row.incoming_nurse_id}>Nurse #{row.incoming_nurse_id}</option>
                                    )}
                                  {availableNurses.map((n) => (
                                    <option key={n.id} value={String(n.id)}>
                                      {n.name} (#{n.id})
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <Input
                                  type="number"
                                  min={1}
                                  required
                                  className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-white/10 text-xs h-9"
                                  placeholder="Incoming Nurse ID"
                                  value={row.incoming_nurse_id}
                                  onChange={(e) =>
                                    handleUpdatePatientHandoverRow(row.key, 'incoming_nurse_id', e.target.value)
                                  }
                                />
                              )}
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                              Patient Update <span className="text-rose-500">*</span>
                            </label>
                            <textarea
                              required
                              className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-lg p-2.5 text-xs text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:border-purple-500 resize-none h-16"
                              placeholder="Clinical update for this patient (vitals, IV fluids, observations)..."
                              value={row.patient_update}
                              onChange={(e) =>
                                handleUpdatePatientHandoverRow(row.key, 'patient_update', e.target.value)
                              }
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                              Pending Tasks
                            </label>
                            <Input
                              className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white h-9"
                              placeholder="e.g. 2 PM IV Drip, Pre-op CT scan"
                              value={row.pending_tasks_text}
                              onChange={(e) =>
                                handleUpdatePatientHandoverRow(row.key, 'pending_tasks_text', e.target.value)
                              }
                            />
                            <span className="text-[10px] text-neutral-400 mt-0.5 block">
                              Separate multiple tasks with commas or new lines
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="px-5 sm:px-6 py-3.5 border-t border-neutral-100 dark:border-slate-800/80 flex items-center justify-end gap-2 bg-neutral-50/70 dark:bg-neutral-900 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowCreateHandoverModal(false);
                    setEditingHandoverId(null);
                  }}
                  className="rounded-xl text-xs font-semibold"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmittingNote}
                  className="font-bold h-9 px-4 bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white shadow-xs rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  {isSubmittingNote ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : editingHandoverId !== null ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <Plus size={14} className="stroke-[2.2]" />
                  )}
                  <span>
                    {editingHandoverId !== null
                      ? 'Update Handover Note'
                      : 'Save & Dispatch Handover Note'}
                  </span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Handover Details Modal (GET /api/v1/nurses/{nurse_id}/handover-notes/{note_id}) */}
      {showViewHandoverModal && selectedHandoverDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-neutral-100 dark:border-slate-800/80 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 border border-purple-200/60 dark:border-purple-800/60">
                  <FileText size={16} className="stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
                      Handover Note #{selectedHandoverDetail.handover_id}
                    </h4>
                    <HandoverStatusBadge status={selectedHandoverDetail.acceptance_status} />
                    {loadingHandoverDetail && (
                      <RefreshCw size={13} className="animate-spin text-purple-500" />
                    )}
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Handover Date: {selectedHandoverDetail.handover_date}
                    {selectedHandoverDetail.shift_id ? ` • Shift #${selectedHandoverDetail.shift_id}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowViewHandoverModal(false)}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200/80 dark:border-white/10">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
                    Outgoing Nurse
                  </span>
                  <span className="font-bold text-neutral-900 dark:text-white mt-0.5 block">
                    {selectedHandoverDetail.outgoing_nurse_name ||
                      nurseNameById.get(selectedHandoverDetail.outgoing_nurse_id) ||
                      `Nurse #${selectedHandoverDetail.outgoing_nurse_id}`}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 block">
                    Incoming / Relieving Nurse
                  </span>
                  <span className="font-bold text-neutral-900 dark:text-white mt-0.5 block">
                    {selectedHandoverDetail.incoming_nurse_name ||
                      (selectedHandoverDetail.incoming_nurse_id
                        ? nurseNameById.get(selectedHandoverDetail.incoming_nurse_id) ||
                          `Nurse #${selectedHandoverDetail.incoming_nurse_id}`
                        : 'Not assigned')}
                  </span>
                </div>
              </div>

              <div>
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                  Shift Summary
                </h5>
                <p className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200/80 dark:border-white/10 text-neutral-800 dark:text-neutral-200 leading-relaxed whitespace-pre-wrap">
                  {selectedHandoverDetail.summary}
                </p>
              </div>

              {selectedHandoverDetail.notes && (
                <div>
                  <h5 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1.5">
                    Additional Notes
                  </h5>
                  <p className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200/80 dark:border-white/10 text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
                    {selectedHandoverDetail.notes}
                  </p>
                </div>
              )}

              <div>
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
                  Patient Handovers ({selectedHandoverDetail.patient_handovers.length})
                </h5>
                {selectedHandoverDetail.patient_handovers.length > 0 ? (
                  <div className="space-y-2.5">
                    {selectedHandoverDetail.patient_handovers.map((ph, idx) => {
                      const pName = patientNameById.get(ph.patient_id) || `Patient #${ph.patient_id}`;
                      const rNurse = nurseNameById.get(ph.incoming_nurse_id) || `Nurse #${ph.incoming_nurse_id}`;
                      return (
                        <div
                          key={`detail-ph-${idx}-${ph.patient_id}`}
                          className="p-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.02] space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                              <User size={13} className="text-purple-500" />
                              {pName} (#{ph.patient_id})
                            </span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/60">
                              Incoming: {rNurse}
                            </span>
                          </div>
                          <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                            {ph.patient_update}
                          </p>
                          {ph.pending_tasks && ph.pending_tasks.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {ph.pending_tasks.map((task, tIdx) => (
                                <span
                                  key={`task-${tIdx}`}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300"
                                >
                                  {task}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : selectedHandoverDetail.patient_name || selectedHandoverDetail.pending_tasks ? (
                  <div className="p-3 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.02] space-y-1.5">
                    {selectedHandoverDetail.patient_name && (
                      <p className="font-semibold text-neutral-800 dark:text-neutral-200">
                        Patient: {selectedHandoverDetail.patient_name}
                      </p>
                    )}
                    {selectedHandoverDetail.pending_tasks && (
                      <p className="text-neutral-600 dark:text-neutral-300">
                        Pending Tasks: {selectedHandoverDetail.pending_tasks}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-neutral-400 italic">No patient-specific handovers attached.</p>
                )}
              </div>

              {(selectedHandoverDetail.created_at || selectedHandoverDetail.updated_at) && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-200/80 dark:border-white/10 text-[11px] text-neutral-400">
                  {selectedHandoverDetail.created_at && (
                    <span>Created: {new Date(selectedHandoverDetail.created_at).toLocaleString()}</span>
                  )}
                  {selectedHandoverDetail.updated_at && (
                    <span>Updated: {new Date(selectedHandoverDetail.updated_at).toLocaleString()}</span>
                  )}
                </div>
              )}
            </div>

            <div className="px-5 sm:px-6 py-3.5 border-t border-neutral-100 dark:border-slate-800/80 flex items-center justify-end gap-2 bg-neutral-50/70 dark:bg-neutral-900 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleOpenEditHandover(selectedHandoverDetail)}
                className="rounded-xl text-xs font-semibold border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil size={13} />
                <span>Edit Handover</span>
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => setShowViewHandoverModal(false)}
                className="rounded-xl text-xs font-semibold bg-neutral-800 hover:bg-neutral-900 text-white cursor-pointer"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}



      {/* Record Nurse Attendance Modal */}
      {showAttendanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/20 border border-emerald-200 dark:border-emerald-500/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                  <ClipboardCheck size={22} className="stroke-[2.2]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-900 dark:text-white tracking-tight">
                    Duty Attendance Tracking
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Track check-in/out timestamps against scheduled duty timing
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAttendanceModal(false)}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordAttendanceSubmit} className="space-y-4 pt-4">
              {/* Duty Schedule Reference Card */}
              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-800/60 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <Clock size={16} />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider block">
                      Assigned Duty Schedule
                    </span>
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-100">
                      {todayDutyTiming.shiftName}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-100/70 dark:bg-blue-900/50 px-2 py-0.5 rounded-md block">
                    {todayDutyTiming.dutyStart} - {todayDutyTiming.dutyEnd}
                  </span>
                </div>
              </div>

              {/* Action Selection: Check In vs Check Out */}
              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-200 mb-2">
                  Select Action
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAttendanceForm(f => ({ ...f, action: 'check_in' }))}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      attendanceForm.action === 'check_in'
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/25 text-emerald-700 dark:text-emerald-200 shadow-md shadow-emerald-500/20'
                        : 'border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/[0.02] text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <LogIn size={16} className="stroke-[2.2]" />
                    <span>{nt.shifts.btnCheckInStart}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceForm(f => ({ ...f, action: 'check_out' }))}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      attendanceForm.action === 'check_out'
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-500/25 text-sky-700 dark:text-sky-200 shadow-md shadow-sky-500/20'
                        : 'border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/[0.02] text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <LogOut size={16} className="stroke-[2.2]" />
                    <span>{nt.shifts.btnCheckOutEnd}</span>
                  </button>
                </div>
              </div>

              {/* Live Status Evaluation Preview */}
              {(() => {
                const previewEval = attendanceForm.action === 'check_in'
                  ? evaluateCheckIn(attendanceForm.notes)
                  : evaluateCheckOut(attendanceForm.notes);

                const isWarning = previewEval.status === 'Late' || previewEval.status === 'Early Departure';

                return (
                  <div
                    className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 transition-all ${
                      isWarning
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                    }`}
                  >
                    {isWarning ? (
                      <AlertTriangle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[11px] uppercase tracking-wider">
                          Evaluation against Duty Timing
                        </span>
                        <AttendanceStatusBadge status={previewEval.status} />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed font-medium">
                        {previewEval.timingNote}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Date & Current Time Summary */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200 dark:border-white/10">
                <div>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase tracking-wider block font-semibold">
                    Attendance Date
                  </span>
                  <span className="text-xs font-bold text-neutral-900 dark:text-white mt-0.5 block">
                    {todayStr}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase tracking-wider block font-semibold">
                    Current Timestamp
                  </span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                    {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              {/* Optional Notes / Remarks */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Duty Remarks / Notes (Optional)
                </label>
                <Input
                  className="bg-white dark:bg-neutral-900 border-neutral-300 dark:border-white/15 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400"
                  placeholder="Optional attendance remarks..."
                  value={attendanceForm.notes}
                  onChange={e => setAttendanceForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-white/10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAttendanceModal(false)}
                  className="text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 font-medium"
                >
                  {nt.common.cancel}
                </Button>
                <Button
                  type="submit"
                  variant="secondary"
                  size="default"
                  disabled={isMarkingAttendance}
                  className={`font-bold text-white text-sm px-5 py-2.5 rounded-xl shadow-lg border transition-all cursor-pointer ${
                    attendanceForm.action === 'check_in'
                      ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white hover:text-white border-emerald-500/50 shadow-emerald-600/30'
                      : 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white hover:text-white border-rose-500/50 shadow-rose-600/30'
                  }`}
                >
                  {isMarkingAttendance ? (
                    <RefreshCw size={16} className="mr-2 animate-spin text-white" />
                  ) : attendanceForm.action === 'check_in' ? (
                    <LogIn size={16} className="mr-2 text-white stroke-[2.2]" />
                  ) : (
                    <LogOut size={16} className="mr-2 text-white stroke-[2.2]" />
                  )}
                  <span className="font-bold tracking-wide text-white">
                    {attendanceForm.action === 'check_in' ? nt.shifts.btnCheckInStart : nt.shifts.btnCheckOutEnd}
                  </span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Nurse Shift Modal (Swagger: POST /api/v1/nurses/{nurse_id}/shifts) */}
      {showAddShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-2xl w-full max-w-lg p-6 shadow-2xl relative space-y-4">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-white/10">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-blue-50 dark:bg-blue-500/20 border border-blue-200 dark:border-blue-500/40 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 shadow-xs">
                  <CalendarDays size={22} className="stroke-[2.2] text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg md:text-xl font-bold text-neutral-900 dark:text-white tracking-tight flex items-center gap-2">
                      Schedule Nurse Shift
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/20">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 dark:bg-blue-400 animate-pulse" />
                      New Shift Assignment
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium mt-0.5">
                    Configure duty rotation, timing, and ward assignment for nurse
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddShiftModal(false)}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateShift} className="space-y-4 pt-2">
              {/* Nurse Identification Banner */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.04] border border-neutral-200 dark:border-white/10 text-xs">
                <span className="text-neutral-500 dark:text-neutral-400 font-semibold">Assigned Nurse:</span>
                <span className="text-neutral-900 dark:text-white font-bold flex items-center gap-1.5">
                  <Users size={14} className="text-primary-600 dark:text-primary-400" />
                  {displayNurseName} (ID: #{nurseDetails?.id || activeNurseId})
                </span>
              </div>

              {/* Shift Name & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-800 dark:text-neutral-100 mb-1.5">
                    Shift Name <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    className="bg-white dark:bg-neutral-950 border-neutral-300 dark:border-white/15 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-10 rounded-xl font-medium"
                    value={newShiftForm.shift_name}
                    onChange={e => setNewShiftForm(f => ({ ...f, shift_name: e.target.value }))}
                    placeholder="e.g. Morning, Afternoon, Night"
                    maxLength={50}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-800 dark:text-neutral-100 mb-1.5">
                    Shift Date <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="date"
                    className="bg-white dark:bg-neutral-950 border-neutral-300 dark:border-white/15 text-xs text-neutral-900 dark:text-white h-10 rounded-xl font-medium"
                    value={newShiftForm.shift_date}
                    onChange={e => setNewShiftForm(f => ({ ...f, shift_date: e.target.value }))}
                    required
                  />
                </div>
              </div>

              {/* Start Time and End Time */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-800 dark:text-neutral-100 mb-1.5">
                    Start Time <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="time"
                    className="bg-white dark:bg-neutral-950 border-neutral-300 dark:border-white/15 text-xs text-neutral-900 dark:text-white h-10 rounded-xl font-medium"
                    value={newShiftForm.start_time.slice(0, 5)}
                    onChange={e => setNewShiftForm(f => ({ ...f, start_time: `${e.target.value}:00` }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-800 dark:text-neutral-100 mb-1.5">
                    End Time <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="time"
                    className="bg-white dark:bg-neutral-950 border-neutral-300 dark:border-white/15 text-xs text-neutral-900 dark:text-white h-10 rounded-xl font-medium"
                    value={newShiftForm.end_time.slice(0, 5)}
                    onChange={e => setNewShiftForm(f => ({ ...f, end_time: `${e.target.value}:00` }))}
                    required
                  />
                </div>
              </div>

              {/* Notes / Instructions */}
              <div>
                <label className="block text-xs font-bold text-neutral-800 dark:text-neutral-100 mb-1.5">
                  Notes / Instructions
                </label>
                <Input
                  className="bg-white dark:bg-neutral-950 border-neutral-300 dark:border-white/15 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-10 rounded-xl font-medium"
                  placeholder="Optional shift notes..."
                  value={newShiftForm.notes}
                  onChange={e => setNewShiftForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end items-center gap-2 pt-3 border-t border-neutral-200 dark:border-white/10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddShiftModal(false)}
                  className="text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 rounded-xl font-medium"
                >
                  {nt.common.cancel}
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  disabled={isCreatingShift}
                  className="bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-sm px-5 py-2.5 rounded-xl shadow-lg shadow-blue-600/30 border border-blue-500/50 flex items-center gap-2 transition-all cursor-pointer"
                >
                  {isCreatingShift ? (
                    <RefreshCw size={16} className="animate-spin text-white" />
                  ) : (
                    <CalendarDays size={16} className="text-white stroke-[2.2]" />
                  )}
                  <span className="font-bold tracking-wide text-white">{nt.shifts.btnScheduleShift}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}

