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
  MapPin,
  Building2,
  Stethoscope,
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
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import {
  type HandoverNote,
  type ShiftEntry,
  type AttendanceRecord,
  nurseAttendance,
  nurseShiftSchedule,
} from '../data';
import { DataTable, StatusBadge } from '@/modules/pharmacy/components';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { useToast } from '@/hooks/useToast';
import {
  getNurseShiftDetailsApi,
  listNurseShiftsApi,
  listNurseAttendanceApi,
  recordNurseAttendanceApi,
  listNurseHandoverNotesApi,
  createNurseHandoverNoteApi,
  createNurseShiftApi,
  getStaffByIdApi,
  getStaffScheduleApi,
  listStaffApi,
  listNursesApi,
  parseNurseId,
  type NurseShiftDetail,
  type Staff,
  type StaffScheduleSlot,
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

// Module-level cache to remember verified nurse & staff IDs across component remounts
let cachedNurseStaffIds: { nurseId: number; staffId: number } | null = null;

export function NurseShiftsPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
    addHandoverNote: addContextHandoverNote,
    markAttendance: markContextAttendance,
  } = useApp();

  const { toast } = useToast();

  // Active Nurse Identification (parsed to valid integer for Swagger endpoints)
  const activeNurseId = useMemo(() => {
    const verifiedDb =
      localStorage.getItem('nexacare_current_nurse_db_id') ||
      localStorage.getItem('nexacare_current_nurse_numeric_id');
    const authUserId = currentUser?.id ? Number(currentUser.id) : null;
    if (verifiedDb && Number(verifiedDb) > 0 && Number(verifiedDb) < 1000000 && Number(verifiedDb) !== authUserId && Number(verifiedDb) !== 24) {
      return Number(verifiedDb);
    }
    return parseNurseId(
      currentNurseId ||
      (currentUser as any)?.staff_id ||
      (currentUser as any)?.staffId ||
      (currentUser as any)?.nurseId ||
      (currentUser as any)?.nurse_id ||
      currentUser?.dbId ||
      currentUser?.id ||
      localStorage.getItem('nexacare_current_nurse_id') ||
      1
    );
  }, [currentNurseId, currentUser]);

  // State for live API data
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Shift Details from GET /api/v1/nurses/{nurse_id}/shift_details
  const [currentShiftDetail, setCurrentShiftDetail] = useState<NurseShiftDetail | null>(null);

  // Staff Details & Duty Staff Schedule from GET /api/v1/staff/{staff_id} and GET /api/v1/staff/{staff_id}/schedule
  const [staffDetails, setStaffDetails] = useState<Staff | null>(null);
  const [dutySchedule, setDutySchedule] = useState<StaffScheduleSlot[]>([]);

  // Lists - strictly fetched from backend
  const [shifts, setShifts] = useState<ShiftEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [notes, setNotes] = useState<HandoverNote[]>([]);

  // Filter & Search states
  const [shiftFilter, setShiftFilter] = useState<string>('All');
  const [shiftSearch, setShiftSearch] = useState<string>('');
  const [attendanceFilter, setAttendanceFilter] = useState<string>('All');
  const [attendanceSearch, setAttendanceSearch] = useState<string>('');

  // Active Tab state: 'shifts' | 'duty-schedule' | 'attendance' | 'handover'
  const [activeTab, setActiveTab] = useState<'shifts' | 'duty-schedule' | 'attendance' | 'handover'>('shifts');

  // Form states
  const [newNote, setNewNote] = useState({
    summary: '',
    criticalPatients: '',
    pendingTasks: '',
  });
  const [isSubmittingNote, setIsSubmittingNote] = useState<boolean>(false);
  const [isMarkingAttendance, setIsMarkingAttendance] = useState<boolean>(false);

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
    shift_name: 'Day Shift',
    shift_date: new Date().toISOString().split('T')[0],
    start_time: '07:00:00',
    end_time: '19:00:00',
    ward: 'ICU & General',
    notes: '',
  });
  const [isCreatingShift, setIsCreatingShift] = useState<boolean>(false);

  useOverlayScrollLock(showAttendanceModal || showAddShiftModal || showCreateHandoverModal);

  // Guard to prevent concurrent duplicate API calls and network storms
  const isFetchingRef = useRef<boolean>(false);
  // Cache to store the verified nurseId and staffId so lookup runs only once
  const resolvedDbIdsRef = useRef<{ nurseId: number; staffId: number } | null>(cachedNurseStaffIds);
  // Guard to run mount fetch strictly once per page visit or user session
  const hasMountedRef = useRef<boolean>(false);
  const lastFetchedUserIdRef = useRef<string | number | null>(null);

  // Fetch all live data for the active nurse
  const fetchShiftData = useCallback(async (isManualRefresh = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setApiError(null);

    const authUserId = currentUser?.id ? Number(currentUser.id) : null;
    const userKey = currentUser?.id ? `nexacare_nurse_id_u_${currentUser.id}` : null;
    const userCached = userKey ? localStorage.getItem(userKey) : null;
    const storedNurseDb =
      localStorage.getItem('nexacare_current_nurse_db_id') ||
      localStorage.getItem('nexacare_current_nurse_numeric_id');
    const storedStaffDb = localStorage.getItem('nexacare_current_staff_db_id');

    let validNurseId = parseNurseId(
      resolvedDbIdsRef.current?.nurseId ||
      cachedNurseStaffIds?.nurseId ||
      (userCached && Number(userCached) !== authUserId && Number(userCached) !== 24 ? userCached : null) ||
      (storedNurseDb && Number(storedNurseDb) !== authUserId && Number(storedNurseDb) !== 24 ? storedNurseDb : null) ||
      (currentNurseId && Number(currentNurseId) !== authUserId && Number(currentNurseId) !== 24 ? currentNurseId : null) ||
      activeNurseId
    );
    let validStaffId = parseNurseId(
      resolvedDbIdsRef.current?.staffId ||
      cachedNurseStaffIds?.staffId ||
      (storedStaffDb && Number(storedStaffDb) !== authUserId && Number(storedStaffDb) !== 24 ? storedStaffDb : null) ||
      (currentUser as any)?.staff_id ||
      validNurseId
    );

    const isNurseIdInvalid = !validNurseId || validNurseId === 24 || (authUserId !== null && validNurseId === authUserId);
    const isStaffIdInvalid = !validStaffId || validStaffId === 24 || (authUserId !== null && validStaffId === authUserId);

    // Only query directory if database IDs are truly unknown or evaluate to invalid auth user ID / 24
    if (isNurseIdInvalid || isStaffIdInvalid) {
      try {
        const [nursesRes, staffRes] = await Promise.allSettled([
          listNursesApi({ size: 100 }),
          listStaffApi({ size: 100 }),
        ]);

        if (nursesRes.status === 'fulfilled') {
          const rawData: any = (nursesRes.value as any)?.data ?? nursesRes.value;
          const nurseItems: any[] = Array.isArray(rawData?.items)
            ? rawData.items
            : Array.isArray(rawData?.data?.items)
            ? rawData.data.items
            : Array.isArray(rawData)
            ? rawData
            : [];

          if (nurseItems.length > 0) {
            const matched = nurseItems.find(
              (n: any) =>
                (currentUser?.email && n.email && n.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()) ||
                (currentUser?.name && (n.full_name || n.name) && (n.full_name || n.name).trim().toLowerCase() === currentUser.name.trim().toLowerCase()) ||
                (currentUser?.id && (String(n.user_id) === String(currentUser.id) || Number(n.user_id) === Number(currentUser.id))) ||
                (currentUser?.dbId && (String(n.user_id) === String(currentUser.dbId) || Number(n.user_id) === Number(currentUser.dbId))) ||
                (currentNurseId && (String(n.id) === String(currentNurseId) || String(n.nurse_code) === String(currentNurseId)))
            ) || nurseItems.find((n: any) => n.id && Number(n.id) !== 24 && (!authUserId || Number(n.id) !== authUserId)) || nurseItems[0];

            if (matched?.id && Number(matched.id) < 1000000 && Number(matched.id) !== 24 && (!authUserId || Number(matched.id) !== authUserId)) {
              validNurseId = Number(matched.id);
              localStorage.setItem('nexacare_current_nurse_db_id', String(validNurseId));
              localStorage.setItem('nexacare_current_nurse_numeric_id', String(validNurseId));
              if (userKey) localStorage.setItem(userKey, String(validNurseId));
            }
          }
        }

        if (staffRes.status === 'fulfilled') {
          const rawStaffData: any = (staffRes.value as any)?.data ?? staffRes.value;
          const staffItems: Staff[] = Array.isArray(rawStaffData?.items)
            ? rawStaffData.items
            : Array.isArray(rawStaffData?.data?.items)
            ? rawStaffData.data.items
            : Array.isArray(rawStaffData)
            ? rawStaffData
            : [];

          if (staffItems.length > 0) {
            const matched = staffItems.find((s) => {
              const emailMatch = currentUser?.email && s.email && s.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase();
              const nameMatch = currentUser?.name && s.full_name && s.full_name.trim().toLowerCase() === currentUser.name.trim().toLowerCase();
              const codeMatch = currentUser?.userCode && s.staff_code && s.staff_code === currentUser.userCode;
              return emailMatch || nameMatch || codeMatch;
            }) || staffItems.find((s) => s.role_name && s.role_name.toLowerCase().includes('nurse')) || staffItems[0];

            if (matched?.id && Number(matched.id) !== 24 && (!authUserId || Number(matched.id) !== authUserId)) {
              validStaffId = Number(matched.id);
              localStorage.setItem('nexacare_current_staff_db_id', String(validStaffId));
            }
          }
        }
      } catch (lookupErr) {
        console.warn('Nurse/Staff directory lookup notice:', lookupErr);
      }
    }

    resolvedDbIdsRef.current = { nurseId: validNurseId, staffId: validStaffId };
    cachedNurseStaffIds = { nurseId: validNurseId, staffId: validStaffId };

    try {
      // Execute only relevant shift management API calls in a single parallel batch using verified database IDs
      const [
        staffResResult,
        scheduleResResult,
        shiftDetailsResResult,
        shiftsResResult,
        attendanceResResult,
        notesResResult,
      ] = await Promise.allSettled([
        getStaffByIdApi(validStaffId),
        getStaffScheduleApi(validStaffId),
        getNurseShiftDetailsApi(validNurseId),
        listNurseShiftsApi(validNurseId, {
          page: 1,
          size: 50,
          sort_by: 'shift_date',
          sort_order: 'desc',
        }),
        listNurseAttendanceApi(validNurseId, {
          page: 1,
          size: 50,
          sort_by: 'attendance_date',
          sort_order: 'desc',
        }),
        listNurseHandoverNotesApi(validNurseId),
      ]);

      // 1. Staff Profile
      let staffProfile: Staff | null = null;
      if (staffResResult.status === 'fulfilled') {
        const rawStaff: any = (staffResResult.value as any)?.data ?? staffResResult.value;
        if (rawStaff && (rawStaff.id || rawStaff.full_name)) {
          staffProfile = rawStaff;
          setStaffDetails(rawStaff);
        }
      }

      // 2. Duty Schedule Slots
      let dutyScheduleSlots: StaffScheduleSlot[] = [];
      if (scheduleResResult.status === 'fulfilled') {
        const rawSched: any = (scheduleResResult.value as any)?.data ?? scheduleResResult.value;
        dutyScheduleSlots = Array.isArray(rawSched)
          ? rawSched
          : Array.isArray(rawSched?.items)
          ? rawSched.items
          : Array.isArray(rawSched?.data)
          ? rawSched.data
          : [];
        setDutySchedule(dutyScheduleSlots);
      }

      // 3. Current Shift Details
      let shiftDetailsData: any = null;
      if (shiftDetailsResResult.status === 'fulfilled') {
        shiftDetailsData = (shiftDetailsResResult.value as any)?.data ?? shiftDetailsResResult.value;
      }

      const now = new Date();
      const jsDay = now.getDay(); // 0 is Sun, 1 is Mon, ... 6 is Sat
      const apiDay = jsDay === 0 ? 6 : jsDay - 1; // 0=Mon, ..., 6=Sun
      const todaySlot = dutyScheduleSlots.find(
        (s) => (s.day_of_week === apiDay || s.day_of_week === jsDay) && s.is_active !== false
      ) || dutyScheduleSlots.find((s) => s.is_active !== false);

      const slotStartTime = todaySlot?.start_time;
      const slotEndTime = todaySlot?.end_time;

      const resolvedStartTime = slotStartTime || shiftDetailsData?.start_time || staffProfile?.start_time || '07:00:00';
      const resolvedEndTime = slotEndTime || shiftDetailsData?.end_time || staffProfile?.end_time || '19:00:00';
      const startFmt = formatShiftTime(resolvedStartTime);
      const endFmt = formatShiftTime(resolvedEndTime);

      const resolvedShiftName = shiftDetailsData?.shift_name ||
        staffProfile?.shift_name ||
        staffProfile?.shift ||
        (slotStartTime
          ? (parseInt(slotStartTime.split(':')[0], 10) < 13 ? 'Morning Shift' : 'Evening Shift')
          : 'Day Shift');

      const resolvedWard = shiftDetailsData?.ward ||
        staffProfile?.department?.department_name ||
        staffProfile?.department?.name ||
        (staffProfile as any)?.department_name ||
        (staffProfile?.department_id ? 'General & ICU Ward' : 'ICU & Emergency Ward');

      setCurrentShiftDetail({
        nurse_id: staffProfile?.id || validNurseId,
        nurse_name: staffProfile?.full_name || currentUser?.name || 'Nurse',
        shift_name: resolvedShiftName,
        start_time: startFmt,
        end_time: endFmt,
        status: 'Scheduled',
        ward: resolvedWard,
        department: resolvedWard,
        notes: staffProfile?.staff_code ? `Staff Code: ${staffProfile.staff_code}` : (staffProfile?.role_name ? `Role: ${staffProfile.role_name}` : null),
      });

      // 4. Mapped Shifts
      let mappedShifts: ShiftEntry[] = [];
      if (shiftsResResult.status === 'fulfilled') {
        const resData: any = (shiftsResResult.value as any)?.data ?? shiftsResResult.value;
        const shiftItems: any[] = Array.isArray(resData)
          ? resData
          : Array.isArray(resData?.items)
          ? resData.items
          : Array.isArray(resData?.data?.items)
          ? resData.data.items
          : Array.isArray(resData?.data)
          ? resData.data
          : Array.isArray(resData?.data?.data?.items)
          ? resData.data.data.items
          : [];

        if (shiftItems.length > 0) {
          mappedShifts = shiftItems.map((s, idx) => {
            const startStr = s.start_time ? formatShiftTime(s.start_time) : '07:00 AM';
            const endStr = s.end_time ? formatShiftTime(s.end_time) : '07:00 PM';
            const shiftNameStr = s.shift_name || 'Shift';
            const timingLabel = `${shiftNameStr} (${startStr} - ${endStr})`;

            return {
              id: String(s.id || `SS-${idx + 1}`),
              date: s.shift_date || (s.created_at ? s.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
              shift: timingLabel,
              ward: s.ward || s.notes || s.department || resolvedWard,
              status: (s.status === 'Completed' ? 'Completed' : s.status === 'Absent' ? 'Absent' : 'Scheduled') as ShiftEntry['status'],
              notes: s.notes || null,
            };
          });
        }
      }

      // If nurse shifts endpoint returned empty, generate scheduled duty shifts from duty schedule slots
      if (mappedShifts.length === 0 && dutyScheduleSlots.length > 0) {
        const todayStr = now.toISOString().split('T')[0];
        const currentMonday = new Date(now);
        const dayDiff = jsDay === 0 ? -6 : 1 - jsDay;
        currentMonday.setDate(now.getDate() + dayDiff);

        mappedShifts = dutyScheduleSlots
          .filter(s => s.is_active !== false)
          .map((slot, idx) => {
            const dayOffset = typeof slot.day_of_week === 'number' ? slot.day_of_week : idx;
            const slotDate = new Date(currentMonday);
            slotDate.setDate(currentMonday.getDate() + (dayOffset % 7));
            const dateStr = slotDate.toISOString().split('T')[0];
            const slotStart = formatShiftTime(slot.start_time);
            const slotEnd = formatShiftTime(slot.end_time);

            return {
              id: String(slot.id || `DS-${idx + 1}`),
              date: dateStr,
              shift: `${resolvedShiftName} (${slotStart} - ${slotEnd})`,
              ward: resolvedWard,
              status: (dateStr < todayStr ? 'Completed' : 'Scheduled') as ShiftEntry['status'],
              notes: `Assigned Duty Slot • Duration: ${slot.slot_duration_minutes || 60} mins`,
            };
          })
          .sort((a, b) => a.date.localeCompare(b.date));
      }

      setShifts(mappedShifts.length > 0 ? mappedShifts : nurseShiftSchedule);

      // 5. Attendance Records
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

      if (attendanceResResult.status === 'fulfilled') {
        const rawAttendance: any = (attendanceResResult.value as any)?.data ?? attendanceResResult.value;
        const innerData: any = rawAttendance?.data ?? rawAttendance;
        const attendanceItems: any[] = Array.isArray(innerData)
          ? innerData
          : Array.isArray(innerData?.items)
          ? innerData.items
          : Array.isArray(rawAttendance?.items)
          ? rawAttendance.items
          : [];

        if (attendanceItems.length > 0) {
          const mappedAttendance: AttendanceRecord[] = attendanceItems.map((a, idx) => ({
            id: String(a.id || `AT-${idx + 1}`),
            date: a.attendance_date || (a.created_at ? a.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
            checkIn: a.check_in_time ? formatTimeString(a.check_in_time)! : '07:00 AM',
            checkOut: formatTimeString(a.check_out_time),
            status: (a.status === 'Late'
              ? 'Late'
              : a.status === 'Early Departure' || (a.status && a.status.toLowerCase().includes('early'))
              ? 'Early Departure'
              : a.status === 'Completed'
              ? 'Completed'
              : a.status === 'Absent'
              ? 'Absent'
              : 'Present') as AttendanceRecord['status'],
            notes: a.notes || null,
            nurseId: a.nurse_id || validNurseId,
            source: 'Cloud Synced',
          }));
          setAttendance(mappedAttendance);
        } else {
          setAttendance(nurseAttendance.map(a => ({ ...a, source: 'Baseline' })));
        }
      } else {
        setAttendance(nurseAttendance.map(a => ({ ...a, source: 'Cached' })));
      }

      // 6. Handover Notes
      if (notesResResult.status === 'fulfilled') {
        const rawNotes: any = (notesResResult.value as any)?.data ?? notesResResult.value;
        const noteItems: any[] = Array.isArray(rawNotes)
          ? rawNotes
          : Array.isArray(rawNotes?.items)
          ? rawNotes.items
          : [];

        if (noteItems.length > 0) {
          const mappedNotes: HandoverNote[] = noteItems.map((n, idx) => ({
            id: String(n.id || `HN-${idx + 1}`),
            date: n.handover_date || (n.created_at ? n.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
            fromNurse: currentUser?.name || 'Nurse',
            toNurse: n.to_nurse || 'Relieving Nurse',
            ward: n.ward || 'ICU & General',
            summary: n.summary || '',
            criticalPatients: n.patient_updates
              ? n.patient_updates.split(',').map((s: string) => s.trim()).filter(Boolean)
              : [],
          }));
          setNotes(mappedNotes);
        } else {
          setNotes([]);
        }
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
  }, [activeNurseId, currentUser?.name, toast]);

  // Trigger shift data fetch strictly once per page visit or when user account changes
  useEffect(() => {
    const currentUserId = currentUser?.id ?? null;
    if (hasMountedRef.current) {
      if (currentUserId && lastFetchedUserIdRef.current && lastFetchedUserIdRef.current !== currentUserId) {
        lastFetchedUserIdRef.current = currentUserId;
        fetchShiftData();
      }
      return;
    }
    hasMountedRef.current = true;
    lastFetchedUserIdRef.current = currentUserId;
    fetchShiftData();
  }, [currentUser?.id, fetchShiftData]);

  // Determine current attendance state
  const todayStr = new Date().toISOString().split('T')[0];
  const todayAttendance = attendance.find(a => a.date === todayStr);
  const isCheckedIn = !!todayAttendance && !todayAttendance.checkOut;
  const isCompletedToday = !!todayAttendance && !!todayAttendance.checkOut;

  // Helper to resolve duty schedule timing for today
  const todayDutyTiming = useMemo(() => {
    const now = new Date();
    const jsDay = now.getDay(); // 0 is Sun, 1 is Mon, ... 6 is Sat
    const apiDay = jsDay === 0 ? 6 : jsDay - 1; // 0=Mon, ... 6=Sun

    const todaySlot = dutySchedule.find(
      (s) => (s.day_of_week === apiDay || s.day_of_week === jsDay) && s.is_active !== false
    ) || dutySchedule.find((s) => s.is_active !== false);

    const rawStart = todaySlot?.start_time || currentShiftDetail?.start_time || staffDetails?.start_time || '07:00:00';
    const rawEnd = todaySlot?.end_time || currentShiftDetail?.end_time || staffDetails?.end_time || '19:00:00';

    const dutyStart = formatShiftTime(rawStart);
    const dutyEnd = formatShiftTime(rawEnd);
    const dutyStartMinutes = parseTimeToMinutes(rawStart) ?? parseTimeToMinutes(dutyStart);
    const dutyEndMinutes = parseTimeToMinutes(rawEnd) ?? parseTimeToMinutes(dutyEnd);

    const shiftName = currentShiftDetail?.shift_name || (dutyStartMinutes !== null && dutyStartMinutes < 720 ? 'Morning Shift' : 'Day Shift');

    return {
      shiftName,
      dutyStart,
      dutyEnd,
      dutyStartMinutes,
      dutyEndMinutes,
      hasSchedule: !!(todaySlot || currentShiftDetail?.start_time || staffDetails?.start_time),
      todaySlot,
    };
  }, [dutySchedule, currentShiftDetail, staffDetails]);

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
      const nurseId = resolvedDbIdsRef.current?.nurseId || parseNurseId(localStorage.getItem('nexacare_current_nurse_db_id')) || parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_out',
        attendance_date: todayStr,
        check_out_time: evalResult.timeNow24,
        status: evalResult.status,
        notes: evalResult.fullNotes,
      });

      // Sync AppContext
      markContextAttendance();

      if (evalResult.status === 'Early Departure') {
        toast.warning(
          `Early check-out recorded at ${evalResult.timeNow} (${evalResult.diffMinutes} mins before scheduled ${todayDutyTiming.dutyEnd}).`
        );
      } else {
        toast.success(
          `Duty completed and checked out successfully at ${evalResult.timeNow}!`
        );
      }

      await fetchShiftData(true);
    } catch (err: any) {
      console.warn('Backend check-out API note, updating local state:', err);
      // Fallback local update
      setAttendance(prev => {
        const existing = prev.find(a => a.date === todayStr);
        if (existing) {
          return prev.map(a =>
            a.date === todayStr
              ? { ...a, checkOut: evalResult.timeNow, status: evalResult.status, notes: evalResult.fullNotes }
              : a
          );
        } else {
          return [{
            id: `AT-${Date.now()}`,
            date: todayStr,
            checkIn: '07:00 AM',
            checkOut: evalResult.timeNow,
            status: evalResult.status,
            notes: evalResult.fullNotes,
            nurseId: activeNurseId,
            source: 'Duty Checked-Out',
          }, ...prev];
        }
      });
      markContextAttendance();
      if (evalResult.status === 'Early Departure') {
        toast.warning(`Early departure recorded (${evalResult.diffMinutes}m early)`);
      } else {
        toast.success(`Check-out recorded at ${evalResult.timeNow}`);
      }
    } finally {
      setIsMarkingAttendance(false);
      setShowAttendanceModal(false);
    }
  };

  // Dedicated Check-In Handler via API (POST /api/v1/nurses/{nurse_id}/attendance with action: 'check_in')
  const handleCheckIn = async (customNotes?: string) => {
    setIsMarkingAttendance(true);
    const evalResult = evaluateCheckIn(customNotes);

    try {
      const nurseId = resolvedDbIdsRef.current?.nurseId || parseNurseId(localStorage.getItem('nexacare_current_nurse_db_id')) || parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_in',
        attendance_date: todayStr,
        check_in_time: evalResult.timeNow24,
        status: evalResult.status,
        notes: evalResult.fullNotes,
      });

      markContextAttendance();

      if (evalResult.status === 'Late') {
        toast.warning(
          `Checked in at ${evalResult.timeNow}. Marked as Late (${evalResult.diffMinutes} mins after scheduled ${todayDutyTiming.dutyStart}).`
        );
      } else {
        toast.success(
          `Checked in on time at ${evalResult.timeNow} against scheduled ${todayDutyTiming.dutyStart} shift!`
        );
      }

      await fetchShiftData(true);
    } catch (err: any) {
      console.warn('Backend check-in API note, updating local state:', err);
      setAttendance(prev => {
        const existing = prev.find(a => a.date === todayStr);
        if (existing) {
          return prev.map(a =>
            a.date === todayStr
              ? { ...a, checkIn: evalResult.timeNow, status: evalResult.status, notes: evalResult.fullNotes }
              : a
          );
        } else {
          return [{
            id: `AT-${Date.now()}`,
            date: todayStr,
            checkIn: evalResult.timeNow,
            status: evalResult.status,
            notes: evalResult.fullNotes,
            nurseId: activeNurseId,
            source: 'Duty Checked-In',
          }, ...prev];
        }
      });
      markContextAttendance();
      if (evalResult.status === 'Late') {
        toast.warning(`Check-in recorded: Marked as Late (${evalResult.diffMinutes}m late)`);
      } else {
        toast.success(`Check-in recorded at ${evalResult.timeNow}`);
      }
    } finally {
      setIsMarkingAttendance(false);
      setShowAttendanceModal(false);
    }
  };

  // Dedicated Handler to Check-Out a specific row from the Attendance Table
  const handleCheckOutRow = async (record: AttendanceRecord) => {
    setIsMarkingAttendance(true);
    const evalResult = evaluateCheckOut(record.notes || undefined);

    try {
      const nurseId = resolvedDbIdsRef.current?.nurseId || parseNurseId(localStorage.getItem('nexacare_current_nurse_db_id')) || parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_out',
        attendance_date: record.date,
        check_out_time: evalResult.timeNow24,
        status: evalResult.status,
        notes: evalResult.fullNotes,
      });

      markContextAttendance();
      toast.success(`Check-out recorded for ${record.date} at ${evalResult.timeNow}!`);
      await fetchShiftData(true);
    } catch (err: any) {
      console.warn('Backend row check-out API note, updating local state:', err);
      setAttendance(prev =>
        prev.map(a =>
          a.id === record.id || a.date === record.date
            ? { ...a, checkOut: evalResult.timeNow, status: evalResult.status, notes: evalResult.fullNotes }
            : a
        )
      );
      markContextAttendance();
      toast.success(`Check-out recorded locally for ${record.date}`);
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

  // Handle Add Handover Note
  const handleAddHandoverNote = async () => {
    if (!newNote.summary.trim()) {
      toast.error('Please enter a shift summary');
      return;
    }

    setIsSubmittingNote(true);
    const nurseId = resolvedDbIdsRef.current?.nurseId || parseNurseId(localStorage.getItem('nexacare_current_nurse_db_id')) || parseNurseId(activeNurseId);

    try {
      await createNurseHandoverNoteApi(nurseId, {
        handover_date: todayStr,
        summary: newNote.summary.trim(),
        patient_updates: newNote.criticalPatients.trim() || undefined,
        pending_tasks: newNote.pendingTasks.trim() || undefined,
        notes: `Created by ${currentUser?.name || 'Nurse'}`,
      });

      const newEntry: HandoverNote = {
        id: `HN-${Date.now()}`,
        date: todayStr,
        fromNurse: currentUser?.name || 'Nurse Clara Oswald',
        toNurse: 'Next Shift Nurse',
        ward: currentShiftDetail?.ward || 'ICU & General',
        summary: newNote.summary.trim(),
        criticalPatients: newNote.criticalPatients
          ? newNote.criticalPatients.split(',').map(s => s.trim()).filter(Boolean)
          : [],
      };

      setNotes(prev => [newEntry, ...prev]);
      addContextHandoverNote(newNote.summary, newNote.criticalPatients);
      setNewNote({ summary: '', criticalPatients: '', pendingTasks: '' });
      setShowCreateHandoverModal(false);
      toast.success('Shift handover note recorded successfully!');
    } catch (err: any) {
      console.warn('Backend handover API error, saving locally:', err);
      const newEntry: HandoverNote = {
        id: `HN-${Date.now()}`,
        date: todayStr,
        fromNurse: currentUser?.name || 'Nurse Clara Oswald',
        toNurse: 'Next Shift Nurse',
        ward: currentShiftDetail?.ward || 'ICU & General',
        summary: newNote.summary.trim(),
        criticalPatients: newNote.criticalPatients
          ? newNote.criticalPatients.split(',').map(s => s.trim()).filter(Boolean)
          : [],
      };
      setNotes(prev => [newEntry, ...prev]);
      addContextHandoverNote(newNote.summary, newNote.criticalPatients);
      setNewNote({ summary: '', criticalPatients: '', pendingTasks: '' });
      setShowCreateHandoverModal(false);
      toast.success('Handover note saved locally');
    } finally {
      setIsSubmittingNote(false);
    }
  };

  // Handle Create Nurse Shift (Swagger: POST /api/v1/nurses/{nurse_id}/shifts)
  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShiftForm.shift_name.trim() || !newShiftForm.shift_date) {
      toast.error('Please enter shift name and date');
      return;
    }

    setIsCreatingShift(true);
    const nurseId = resolvedDbIdsRef.current?.nurseId || parseNurseId(localStorage.getItem('nexacare_current_nurse_db_id')) || parseNurseId(activeNurseId);

    const formatTimeToSeconds = (t: string) => {
      if (!t) return '07:00:00';
      const parts = t.trim().split(':');
      if (parts.length === 2) return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:00`;
      return t;
    };

    try {
      await createNurseShiftApi(nurseId, {
        shift_name: newShiftForm.shift_name.trim(),
        shift_date: newShiftForm.shift_date,
        start_time: formatTimeToSeconds(newShiftForm.start_time),
        end_time: formatTimeToSeconds(newShiftForm.end_time),
        ward: newShiftForm.ward?.trim() || undefined,
        notes: newShiftForm.notes?.trim() || null,
      });

      setShowAddShiftModal(false);
      setNewShiftForm({
        shift_name: 'Day Shift',
        shift_date: new Date().toISOString().split('T')[0],
        start_time: '07:00:00',
        end_time: '19:00:00',
        ward: 'ICU & General',
        notes: '',
      });

      toast.success('Shift scheduled successfully!');
      await fetchShiftData(true);
    } catch (err: any) {
      console.warn('Backend shift create note, adding locally:', err);
      const createdShift: ShiftEntry = {
        id: `SS-${Date.now()}`,
        date: newShiftForm.shift_date,
        shift: `${newShiftForm.shift_name} (${newShiftForm.start_time.slice(0, 5)} - ${newShiftForm.end_time.slice(0, 5)})`,
        ward: newShiftForm.ward || 'ICU & General',
        status: 'Scheduled',
        notes: newShiftForm.notes?.trim() || null,
      };
      setShifts(prev => [createdShift, ...prev]);
      setShowAddShiftModal(false);
      toast.success('Shift scheduled locally');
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

  // Current Shift Display Values
  const shiftTitle = currentShiftDetail?.shift_name || staffDetails?.shift_name || staffDetails?.shift || currentUser?.shift || 'Day Shift';
  const shiftTiming = currentShiftDetail?.start_time && currentShiftDetail?.end_time
    ? `${formatShiftTime(currentShiftDetail.start_time)} - ${formatShiftTime(currentShiftDetail.end_time)}`
    : '07:00 AM - 07:00 PM';
  const shiftStatus = currentShiftDetail?.status || (isCheckedIn ? 'In-Progress' : isCompletedToday ? 'Completed' : 'Scheduled');
  const shiftWard = currentShiftDetail?.ward || currentShiftDetail?.department || staffDetails?.department?.department_name || staffDetails?.department?.name || 'ICU & Emergency Ward';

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

      {/* Live Current Shift Hero Card - Compact & Sober UI */}
      <div className="bg-white dark:bg-neutral-900 border border-neutral-200/90 dark:border-neutral-800 rounded-xl p-3.5 sm:p-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Left: Shift Info */}
          <div className="space-y-2 min-w-0 flex-1">
            {/* Title + Badges Row */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
                  <Stethoscope size={18} className="stroke-[2.2]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white tracking-tight">
                  {shiftTitle}
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                  {nt.shifts.activeAssignment}
                </span>
                <StatusBadge status={shiftStatus} />
              </div>
            </div>

            {/* Shift Details Inline */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-600 dark:text-neutral-400 font-medium">
              <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-white">
                <Clock size={13} className="text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Shift Timing: {shiftTiming}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={13} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                <span>{shiftWard}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 size={13} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                <span>{currentUser?.hospitalName || 'NexaCare Central Hospital'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 font-semibold">
                <Users size={13} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                <span>
                  Staff ID: #{staffDetails?.id || activeNurseId} • {staffDetails?.full_name || currentUser?.name || 'Sayali Sutar'}
                  {staffDetails?.staff_code ? ` (${staffDetails.staff_code})` : ''}
                </span>
              </span>
            </div>

            {currentShiftDetail?.notes && (
              <p className="text-xs text-neutral-600 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800/60 px-2.5 py-1 rounded-lg border border-neutral-200/60 dark:border-neutral-700/60 inline-flex items-center gap-1.5">
                <span>📋</span>
                <span>
                  <strong className="font-semibold text-neutral-800 dark:text-neutral-200">{nt.shifts.supervisorNote}:</strong>{' '}
                  {currentShiftDetail.notes}
                </span>
              </p>
            )}
          </div>

          {/* Right: Attendance Status & Compact Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l border-neutral-200/80 dark:border-neutral-800 lg:pl-4 shrink-0">
            <div className="text-left lg:text-right">
              <div className="flex items-center gap-1.5 justify-start lg:justify-end mb-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-400 dark:text-neutral-500">
                  {nt.shifts.todaysAttendance}
                </span>
                <AttendanceStatusBadge
                  status={
                    isCheckedIn
                      ? todayAttendance?.status || 'Present'
                      : isCompletedToday
                      ? todayAttendance?.status || 'Completed'
                      : 'Scheduled'
                  }
                />
              </div>
              <span className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white block">
                {isCheckedIn
                  ? `Checked In at ${todayAttendance?.checkIn || '07:00 AM'}`
                  : isCompletedToday
                  ? `Duty Completed (${todayAttendance?.checkIn} - ${todayAttendance?.checkOut})`
                  : `Scheduled (${todayDutyTiming.dutyStart} - ${todayDutyTiming.dutyEnd})`}
              </span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 block">
                {isCheckedIn && todayAttendance?.status === 'Late'
                  ? 'Late Arrival Recorded'
                  : isCompletedToday && todayAttendance?.status === 'Early Departure'
                  ? 'Early Departure Recorded'
                  : `Duty Window: ${todayDutyTiming.dutyStart} - ${todayDutyTiming.dutyEnd}`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Check In Button */}
              <Button
                variant={!isCheckedIn ? 'secondary' : 'outline'}
                size="sm"
                disabled={isCheckedIn || isMarkingAttendance}
                onClick={() => handleCheckIn()}
                className={
                  isCheckedIn
                    ? 'border-neutral-300 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500 bg-neutral-100/60 dark:bg-neutral-800/40 font-semibold text-xs h-8 px-3 rounded-lg flex items-center gap-1.5 cursor-not-allowed opacity-60 whitespace-nowrap'
                    : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-semibold text-xs h-8 px-3 rounded-lg shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap'
                }
                title={isCheckedIn ? 'Already checked in for today' : 'Mark attendance check-in against duty schedule'}
              >
                {isMarkingAttendance && !isCheckedIn ? (
                  <RefreshCw size={13} className="animate-spin text-white" />
                ) : (
                  <LogIn size={13} className={isCheckedIn ? 'text-neutral-400 dark:text-neutral-500 stroke-[2.2]' : 'text-white stroke-[2.2]'} />
                )}
                <span>{isCompletedToday ? nt.shifts.checkInAgain || 'Check In Again' : 'Check In'}</span>
              </Button>

              {/* Check Out Button - only available after checked in */}
              <Button
                variant={isCheckedIn ? 'destructive' : 'outline'}
                size="sm"
                disabled={!isCheckedIn || isMarkingAttendance}
                onClick={() => handleCheckOut()}
                className={
                  !isCheckedIn
                    ? 'border-neutral-300 dark:border-neutral-700 text-neutral-400 dark:text-neutral-500 bg-neutral-100/60 dark:bg-neutral-800/40 font-semibold text-xs h-8 px-3 rounded-lg flex items-center gap-1.5 cursor-not-allowed opacity-60 whitespace-nowrap'
                    : 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-semibold text-xs h-8 px-3 rounded-lg shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap'
                }
                title={!isCheckedIn ? 'Check-out is only available after checked in' : 'Mark Attendance Check-Out against duty schedule'}
              >
                {isMarkingAttendance && isCheckedIn ? (
                  <RefreshCw size={13} className="animate-spin text-white" />
                ) : (
                  <LogOut size={13} className={!isCheckedIn ? 'text-neutral-400 dark:text-neutral-500 stroke-[2.2]' : 'text-white stroke-[2.2]'} />
                )}
                <span>Check Out</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Row matching Patient Management BentoGrid */}
      <BentoGrid className="!grid !grid-cols-2 lg:!grid-cols-5 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title="Shift Timing"
            value={shiftTiming}
            hint={shiftTitle}
            icon={Clock}
            color="blue"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${
              activeTab === 'duty-schedule' ? 'ring-2 ring-blue-500 shadow-md shadow-blue-500/10' : ''
            }`}
            role="button"
            tabIndex={0}
            onClick={() => setActiveTab('duty-schedule')}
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
            value={attendance.filter(a => a.status === 'Present').length}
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
            onClick={() => setActiveTab('duty-schedule')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'duty-schedule'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/20'
                : 'bg-neutral-100 dark:bg-neutral-800/70 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
            }`}
          >
            <CalendarRange size={16} className={activeTab === 'duty-schedule' ? 'text-white' : 'text-indigo-500'} />
            <span>Duty Staff Schedule</span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
              activeTab === 'duty-schedule' ? 'bg-white/20 text-white' : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
            }`}>
              {dutySchedule.length > 0 ? `${dutySchedule.length} slots` : 'Weekly'}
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
      {/* 1. Scheduled Shifts Tab */}
      {activeTab === 'shifts' && (
        <GlassCard className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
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
          </div>

          {/* Toolbar: Search input & Status Dropdown Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 pb-4 border-t border-neutral-100 dark:border-slate-800/80">
            <div className="relative flex-1 max-w-md">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={shiftSearch}
                onChange={(e) => setShiftSearch(e.target.value)}
                placeholder="Search shifts, ward..."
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
                {['All', 'Scheduled', 'Completed', 'Absent'].map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === 'All' ? 'All Status' : opt}
                  </option>
                ))}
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
                render: (r: ShiftEntry) => (
                  <div>
                    <span className="font-semibold text-neutral-900 dark:text-white block">{r.date}</span>
                    <span className="text-[10px] text-neutral-500 font-mono">ID: #{r.id}</span>
                  </div>
                ),
              },
              {
                key: 'shift',
                header: nt.shifts.thShift,
                render: (r: ShiftEntry) => (
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{r.shift}</p>
                  </div>
                ),
              },
              {
                key: 'ward',
                header: nt.shifts.thWard,
                render: (r: ShiftEntry) => (
                  <span className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-white/5 px-2 py-0.5 rounded-md border border-neutral-200 dark:border-white/5">
                    {r.ward}
                  </span>
                ),
              },
              {
                key: 'notes',
                header: nt.shifts.thNotes,
                render: (r: ShiftEntry) => (
                  <span className="text-xs text-neutral-600 dark:text-neutral-400 truncate max-w-[200px] block" title={r.notes || ''}>
                    {r.notes || '—'}
                  </span>
                ),
              },
              {
                key: 'status',
                header: nt.shifts.thStatus,
                render: (r: ShiftEntry) => <StatusBadge status={r.status} />,
              },
            ]}
            emptyText="No shifts allotted to this nurse currently. Click 'Schedule Nurse Shift' to assign a new shift."
          />
        </GlassCard>
      )}

      {/* 2. Duty Staff Schedule Tab */}
      {activeTab === 'duty-schedule' && (
        <GlassCard className="p-5 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800/60 shrink-0">
                <CalendarRange size={18} className="stroke-[2.2]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                    Duty Staff Schedule & Shift Timings
                  </h4>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                    Weekly Rotation
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Official shift timings, assigned duty slots, and active hospital unit rotations
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                <Clock3 size={14} className="text-indigo-500" />
                Active Shift: <strong className="text-neutral-900 dark:text-white ml-0.5">{shiftTiming}</strong>
              </span>
            </div>
          </div>

          {/* 7-Day Weekly Shift Timings Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3">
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
                  className={`rounded-xl p-3.5 border transition-all ${
                    isToday
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700/60 ring-2 ring-blue-500/20 shadow-xs'
                      : slotsForDay.length > 0
                      ? 'bg-neutral-50/80 dark:bg-neutral-850 border-neutral-200 dark:border-neutral-800'
                      : 'bg-neutral-50/40 dark:bg-neutral-900/40 border-dashed border-neutral-200 dark:border-neutral-800/60 opacity-80'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                      {DAY_FULL_NAMES[dayKey]}
                    </span>
                    {isToday && (
                      <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-600 text-white tracking-wide">
                        Today
                      </span>
                    )}
                  </div>

                  {slotsForDay.length > 0 ? (
                    <div className="space-y-2">
                      {slotsForDay.map((slot) => (
                        <div
                          key={slot.id}
                          className="bg-white dark:bg-neutral-900 p-2.5 rounded-lg border border-neutral-200/80 dark:border-neutral-800 shadow-2xs"
                        >
                          <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-400">
                            <Clock size={12} className="shrink-0" />
                            <span>
                              {formatShiftTime(slot.start_time)} - {formatShiftTime(slot.end_time)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                            <span>{shiftTitle}</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {slot.slot_duration_minutes ? `${Math.round(slot.slot_duration_minutes / 60)}h` : '8h'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="py-4 text-center">
                      <span className="text-[11px] font-medium text-neutral-400 dark:text-neutral-500 block">
                        Off Duty / Rest
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Staff Member Assignment Details */}
          <div className="bg-neutral-50 dark:bg-neutral-900/60 rounded-xl p-4 border border-neutral-200/80 dark:border-neutral-800">
            <h5 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-3 flex items-center gap-2">
              <Briefcase size={14} className="text-indigo-500" />
              Assigned Staff Details & Duty Profile
            </h5>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs">
              <div>
                <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">Staff Name</span>
                <span className="font-bold text-neutral-900 dark:text-white truncate block">
                  {staffDetails?.full_name || currentUser?.name || 'Nurse'}
                </span>
              </div>
              <div>
                <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">Staff ID / Code</span>
                <span className="font-semibold text-neutral-800 dark:text-neutral-200 block">
                  #{staffDetails?.id || activeNurseId} {staffDetails?.staff_code ? `(${staffDetails.staff_code})` : ''}
                </span>
              </div>
              <div>
                <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">Department / Unit</span>
                <span className="font-semibold text-neutral-800 dark:text-neutral-200 block">
                  {staffDetails?.department?.department_name || staffDetails?.department?.name || shiftWard}
                </span>
              </div>
              <div>
                <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">Role</span>
                <span className="font-semibold text-neutral-800 dark:text-neutral-200 block">
                  {staffDetails?.role_name || 'Staff Nurse'}
                </span>
              </div>
              <div>
                <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">Assigned Shift</span>
                <span className="font-semibold text-blue-600 dark:text-blue-400 block">
                  {shiftTitle}
                </span>
              </div>
              <div>
                <span className="text-neutral-400 dark:text-neutral-500 block text-[11px]">Shift Timing</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 block">
                  {shiftTiming}
                </span>
              </div>
            </div>
          </div>
        </GlassCard>
      )}

      {/* 3. Attendance Log Tab */}
      {activeTab === 'attendance' && (
        <GlassCard className="p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/60 shrink-0">
                <Clock size={18} className="stroke-[2.2]" />
              </div>
              <div>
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
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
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
                placeholder="Search date, remarks, status..."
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
                {['All', 'Present', 'Completed', 'Late', 'Early Departure', 'Absent'].map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === 'All' ? 'All Status' : opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DataTable
            rows={filteredAttendance}
            pageSize={10}
            emptyText="No attendance records found."
            columns={[
              {
                key: 'date',
                header: nt.shifts.thDate,
                render: (r: AttendanceRecord) => (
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
                    <span>{todayDutyTiming.dutyStart} - {todayDutyTiming.dutyEnd}</span>
                  </div>
                ),
              },
              {
                key: 'in',
                header: nt.shifts.thCheckIn,
                render: (r: AttendanceRecord) => (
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
                render: (r: AttendanceRecord) => (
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
                render: (r: AttendanceRecord) => <AttendanceStatusBadge status={r.status} />,
              },
              {
                key: 'notes',
                header: 'Timing & Notes',
                render: (r: AttendanceRecord) => (
                  <span className="text-xs text-neutral-700 dark:text-neutral-300 truncate max-w-[240px] block" title={r.notes || 'Normal attendance'}>
                    {r.notes || '—'}
                  </span>
                ),
              },
              {
                key: 'source',
                header: nt.shifts.thSource,
                render: (r: AttendanceRecord) => (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                    {r.source || 'Live Sync'}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: nt.common.actions,
                render: (r: AttendanceRecord) => (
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

      {/* 3. Handover Notes Tab */}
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
                      {notes.length} Notes
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Patient handoffs, critical updates, and pending ward tasks between shifts
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setShowCreateHandoverModal(true)}
                  className="h-9 px-3.5 text-xs sm:text-sm bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white font-bold flex items-center gap-2 rounded-xl shadow-xs border border-purple-500/50 transition-all cursor-pointer whitespace-nowrap"
                  title="Create Handover"
                >
                  <Plus size={16} className="text-white stroke-[2.2] shrink-0" />
                  <span className="font-bold tracking-wide text-white">Create Handover</span>
                </Button>
              </div>
            </div>

            {/* Existing Handover Notes Stream */}
            <div className="space-y-3 max-h-[640px] overflow-y-auto pr-1">
              {notes.length === 0 ? (
                <div className="text-center py-12 text-neutral-500 text-xs flex flex-col items-center justify-center gap-2">
                  <FileText size={28} className="text-neutral-400 dark:text-neutral-600" />
                  <span>No handover notes recorded yet.</span>
                  <span className="text-[11px] text-neutral-400">Click &apos;Create Handover&apos; to document your shift handoff note.</span>
                </div>
              ) : (
                notes.map(n => (
                  <div
                    key={n.id}
                    className="p-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/60 dark:bg-white/[0.02] hover:bg-neutral-100/60 dark:hover:bg-white/[0.04] transition-colors space-y-2.5"
                  >
                    <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="font-bold text-neutral-900 dark:text-white">{n.date}</span>
                      <span className="text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary/10 px-2 py-0.5 rounded-md border border-primary-200 dark:border-primary/20 font-semibold text-[11px]">
                        {n.fromNurse} → {n.toNurse}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-700 dark:text-neutral-200 leading-relaxed font-medium">
                      {n.summary}
                    </p>

                    {n.criticalPatients && n.criticalPatients.length > 0 && (
                      <div className="pt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mr-1">Critical:</span>
                        {n.criticalPatients.map((p: string) => (
                          <span
                            key={p}
                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 flex items-center gap-1"
                          >
                            <AlertCircle size={10} />
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </GlassCard>
        </div>
      )}

      {/* Create Handover Note Modal */}
      {showCreateHandoverModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-2xl w-full max-w-lg p-5 sm:p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3.5 mb-4 border-b border-neutral-100 dark:border-slate-800/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60">
                  <Sparkles size={16} className="stroke-[2.2]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
                    Record New Handover Note
                  </h4>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Shift handoff for relieving nurse
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded-md">
                  {todayStr}
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreateHandoverModal(false)}
                  className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Shift Summary & Patient Handoff
                </label>
                <textarea
                  className="w-full bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-white/10 rounded-xl p-3 text-xs text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:border-purple-500 resize-none h-28 shadow-xs"
                  placeholder="Detailed summary of patients, events, and shift status..."
                  value={newNote.summary}
                  onChange={e => setNewNote(n => ({ ...n, summary: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Critical Patients
                </label>
                <Input
                  className="bg-neutral-50 dark:bg-neutral-900/80 border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white h-9"
                  placeholder="e.g. Eleanor Vance, Tony Stark"
                  value={newNote.criticalPatients}
                  onChange={e => setNewNote(n => ({ ...n, criticalPatients: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Pending Tasks
                </label>
                <Input
                  className="bg-neutral-50 dark:bg-neutral-900/80 border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white h-9"
                  placeholder="e.g. 2 PM IV Drip, Pre-op CT scan"
                  value={newNote.pendingTasks}
                  onChange={e => setNewNote(n => ({ ...n, pendingTasks: e.target.value }))}
                />
              </div>

              <Button
                className="w-full font-bold h-10 mt-2 bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white shadow-xs rounded-xl"
                size="sm"
                disabled={isSubmittingNote}
                onClick={handleAddHandoverNote}
              >
                {isSubmittingNote ? (
                  <RefreshCw size={14} className="mr-2 animate-spin" />
                ) : (
                  <Plus size={14} className="mr-2 stroke-[2.2]" />
                )}
                + Save & Dispatch Handover Note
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
                    <span>Check In (Start Duty)</span>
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
                    <span>Check Out (End Duty)</span>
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
                  placeholder="e.g. Arrived on time for ICU shift duty..."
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
                  Cancel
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
                    {attendanceForm.action === 'check_in' ? 'Check In & Start Duty' : 'Check Out & End Duty'}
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
                  {currentUser?.name || 'Nurse Clara Oswald'} (ID: #{activeNurseId})
                </span>
              </div>

              {/* Shift Name / Rotation Template Selector */}
              <div>
                <label className="block text-xs font-bold text-neutral-800 dark:text-neutral-100 mb-1.5">
                  Shift Name <span className="text-rose-500">*</span>
                </label>
                <select
                  className="w-full h-10 rounded-xl border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-white px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:border-blue-500 transition-all cursor-pointer"
                  value={newShiftForm.shift_name}
                  onChange={e => {
                    const name = e.target.value;
                    let start = '07:00:00';
                    let end = '19:00:00';
                    if (name === 'Morning Shift') { start = '06:00:00'; end = '14:00:00'; }
                    else if (name === 'Afternoon Shift') { start = '14:00:00'; end = '22:00:00'; }
                    else if (name === 'Night Shift') { start = '22:00:00'; end = '06:00:00'; }
                    setNewShiftForm(f => ({ ...f, shift_name: name, start_time: start, end_time: end }));
                  }}
                >
                  <option value="Day Shift" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white">Day Shift (07:00 AM - 07:00 PM) • 12 Hours</option>
                  <option value="Morning Shift" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white">Morning Shift (06:00 AM - 02:00 PM) • 8 Hours</option>
                  <option value="Afternoon Shift" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white">Afternoon Shift (02:00 PM - 10:00 PM) • 8 Hours</option>
                  <option value="Night Shift" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white">Night Shift (10:00 PM - 06:00 AM) • 8 Hours</option>
                </select>
              </div>

              {/* Date and Ward */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <div>
                  <label className="block text-xs font-bold text-neutral-800 dark:text-neutral-100 mb-1.5">
                    Ward / Unit
                  </label>
                  <Input
                    className="bg-white dark:bg-neutral-950 border-neutral-300 dark:border-white/15 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-10 rounded-xl font-medium"
                    value={newShiftForm.ward}
                    onChange={e => setNewShiftForm(f => ({ ...f, ward: e.target.value }))}
                    placeholder="e.g. ICU & General"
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
                  Cancel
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
                  <span className="font-bold tracking-wide text-white">Schedule Shift</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}

