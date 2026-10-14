import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  CalendarPlus,
  Search,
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
  parseNurseId,
  type NurseShiftDetail,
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

export function NurseShiftsPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
    resolveNurseId,
    addHandoverNote: addContextHandoverNote,
    markAttendance: markContextAttendance,
  } = useApp();

  const { toast } = useToast();

  // Active Nurse Identification (parsed to valid integer for Swagger endpoints)
  const resolvedNurseId = useMemo(() => {
    return parseNurseId(
      currentNurseId ||
      (currentUser as any)?.nurseId ||
      (currentUser as any)?.nurse_id ||
      (currentUser as any)?.userCode ||
      currentUser?.dbId ||
      currentUser?.id
    );
  }, [currentNurseId, currentUser]);

  const [activeNurseId, setActiveNurseId] = useState<number>(resolvedNurseId);

  // State for live API data
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Shift Details from GET /api/v1/nurses/{nurse_id}/shift_details
  const [currentShiftDetail, setCurrentShiftDetail] = useState<NurseShiftDetail | null>(null);

  // Lists - strictly fetched from backend
  const [shifts, setShifts] = useState<ShiftEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [notes, setNotes] = useState<HandoverNote[]>([]);

  // Filter & Search states
  const [shiftFilter, setShiftFilter] = useState<string>('All');
  const [shiftSearch, setShiftSearch] = useState<string>('');
  const [attendanceFilter, setAttendanceFilter] = useState<string>('All');
  const [attendanceSearch, setAttendanceSearch] = useState<string>('');

  // Active Tab state: 'shifts' | 'attendance' | 'handover'
  const [activeTab, setActiveTab] = useState<'shifts' | 'attendance' | 'handover'>('shifts');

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
  const [newShiftForm, setNewShiftForm] = useState({
    shift_name: 'Day Shift',
    shift_date: new Date().toISOString().split('T')[0],
    start_time: '07:00:00',
    end_time: '19:00:00',
    ward: 'ICU & General',
    notes: '',
  });
  const [isCreatingShift, setIsCreatingShift] = useState<boolean>(false);

  useOverlayScrollLock(showAttendanceModal || showAddShiftModal);

  // Resolve Nurse ID from current user / API lookup
  useEffect(() => {
    if (resolvedNurseId && resolvedNurseId !== activeNurseId) {
      setActiveNurseId(resolvedNurseId);
    }
  }, [resolvedNurseId, activeNurseId]);

  useEffect(() => {
    let isMounted = true;
    if (resolveNurseId) {
      resolveNurseId()
        .then(id => {
          if (isMounted && id && id !== activeNurseId) {
            setActiveNurseId(id);
          }
        })
        .catch(() => {});
    }
    return () => {
      isMounted = false;
    };
  }, [resolveNurseId, activeNurseId]);

  // Fetch all live data for the active nurse
  const fetchShiftData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setApiError(null);

    const nurseId = parseNurseId(activeNurseId);

    try {
      // 1. Fetch Current Shift Details (Swagger: GET /api/v1/nurses/{nurse_id}/shift-details)
      try {
        const detailsRes = await getNurseShiftDetailsApi(nurseId);
        const shiftDetailsData: any = (detailsRes as any)?.data ?? detailsRes;
        if (shiftDetailsData && (shiftDetailsData.shift_name || shiftDetailsData.status)) {
          setCurrentShiftDetail(shiftDetailsData);
        }
      } catch (err: any) {
        console.warn('Nurse shift details endpoint returned fallback:', err?.message || err);
      }

      // 2. Fetch Shift Schedule List (Swagger: GET /api/v1/nurses/{nurse_id}/shifts)
      try {
        const shiftsRes = await listNurseShiftsApi(nurseId, {
          page: 1,
          size: 20,
          sort_by: 'shift_date',
          sort_order: 'desc',
        });
        const resData: any = shiftsRes;
        const shiftItems: any[] = Array.isArray(resData)
          ? resData
          : Array.isArray(resData?.data?.items)
          ? resData.data.items
          : Array.isArray(resData?.items)
          ? resData.items
          : Array.isArray(resData?.data)
          ? resData.data
          : Array.isArray(resData?.data?.data?.items)
          ? resData.data.data.items
          : [];

        const formatShiftTime = (t?: string) => {
          if (!t) return '';
          const parts = String(t).trim().split(':');
          if (parts.length >= 2) {
            const h = parseInt(parts[0], 10);
            const m = parts[1];
            if (!isNaN(h)) {
              const ampm = h >= 12 ? 'PM' : 'AM';
              const displayH = h % 12 === 0 ? 12 : h % 12;
              return `${String(displayH).padStart(2, '0')}:${m} ${ampm}`;
            }
          }
          return t;
        };

        if (shiftItems.length > 0) {
          const mappedShifts: ShiftEntry[] = shiftItems.map((s, idx) => {
            const startFmt = s.start_time ? formatShiftTime(s.start_time) : '07:00 AM';
            const endFmt = s.end_time ? formatShiftTime(s.end_time) : '07:00 PM';
            const shiftNameStr = s.shift_name || 'Shift';
            const timingLabel = `${shiftNameStr} (${startFmt} - ${endFmt})`;

            return {
              id: String(s.id || `SS-${idx + 1}`),
              date: s.shift_date || (s.created_at ? s.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
              shift: timingLabel,
              ward: s.ward || s.notes || s.department || 'ICU & General Ward',
              status: (s.status === 'Completed' ? 'Completed' : s.status === 'Absent' ? 'Absent' : 'Scheduled') as ShiftEntry['status'],
              notes: s.notes || null,
            };
          });
          setShifts(mappedShifts);
        } else {
          setShifts([]);
        }
      } catch (err: any) {
        console.warn('Nurse shifts list API note:', err?.message || err);
        setShifts(nurseShiftSchedule);
      }

      // 3. Fetch Attendance Records via Swagger API GET /api/v1/nurses/{nurse_id}/attendance
      // OperationId: list_nurse_attendance_api_v1_nurses__nurse_id__attendance_get
      try {
        const attendanceRes = await listNurseAttendanceApi(nurseId, {
          page: 1,
          size: 50,
          sort_by: 'attendance_date',
          sort_order: 'desc',
        });
        const rawAttendance: any = (attendanceRes as any)?.data ?? attendanceRes;
        const innerData: any = rawAttendance?.data ?? rawAttendance;
        const attendanceItems: any[] = Array.isArray(innerData)
          ? innerData
          : Array.isArray(innerData?.items)
          ? innerData.items
          : Array.isArray(rawAttendance?.items)
          ? rawAttendance.items
          : [];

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

        if (attendanceItems.length > 0) {
          const mappedAttendance: AttendanceRecord[] = attendanceItems.map((a, idx) => ({
            id: String(a.id || `AT-${idx + 1}`),
            date: a.attendance_date || (a.created_at ? a.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
            checkIn: a.check_in_time ? formatTimeString(a.check_in_time)! : '07:00 AM',
            checkOut: formatTimeString(a.check_out_time),
            status: (a.status === 'Late' ? 'Late' : a.status === 'Absent' ? 'Absent' : 'Present') as AttendanceRecord['status'],
            notes: a.notes || null,
            nurseId: a.nurse_id || nurseId,
            source: 'Cloud Synced',
          }));
          setAttendance(mappedAttendance);
        } else {
          // If backend has no records recorded yet for this nurse, supply baseline records
          setAttendance(nurseAttendance.map(a => ({ ...a, source: 'Baseline' })));
        }
      } catch (err: any) {
        console.warn('Nurse attendance list note:', err?.message || err);
        setAttendance(nurseAttendance.map(a => ({ ...a, source: 'Cached' })));
      }

      // 4. Fetch Shift Handover Notes
      try {
        const notesRes = await listNurseHandoverNotesApi(nurseId);
        const rawNotes: any = (notesRes as any)?.data ?? notesRes;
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
      } catch (err: any) {
        console.warn('Nurse handover notes list API note:', err?.message || err);
        setNotes([]);
      }

      if (isManualRefresh) {
        toast.success('Shift management data refreshed from backend');
      }
    } catch (err: any) {
      console.error('Failed to load shift details:', err);
      setApiError('Unable to sync shift details with backend.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeNurseId, currentUser, toast]);

  useEffect(() => {
    fetchShiftData();
  }, [fetchShiftData]);

  // Determine current attendance state
  const todayStr = new Date().toISOString().split('T')[0];
  const todayAttendance = attendance.find(a => a.date === todayStr);
  const isCheckedIn = !!todayAttendance && !todayAttendance.checkOut;
  const isCompletedToday = !!todayAttendance && !!todayAttendance.checkOut;

  // Dedicated Check-Out Handler via Swagger API (POST /api/v1/nurses/{nurse_id}/attendance with action: 'check_out')
  const handleCheckOut = async (customNotes?: string) => {
    setIsMarkingAttendance(true);
    const timeNow = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const notesText = customNotes?.trim() || `Nurse check-out recorded at ${timeNow}`;

    try {
      const nurseId = parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_out',
        notes: notesText,
      });

      // Sync AppContext
      markContextAttendance();

      toast.success('Check-out recorded successfully!');
      await fetchShiftData(true);
    } catch (err: any) {
      console.warn('Backend check-out API note, updating local state:', err);
      // Fallback local update
      setAttendance(prev => {
        const existing = prev.find(a => a.date === todayStr);
        if (existing) {
          return prev.map(a => a.date === todayStr ? { ...a, checkOut: timeNow, notes: notesText } : a);
        } else {
          return [{
            id: `AT-${Date.now()}`,
            date: todayStr,
            checkIn: '07:00 AM',
            checkOut: timeNow,
            status: 'Present' as const,
            notes: notesText,
            nurseId: activeNurseId,
            source: 'Check-Out Recorded',
          }, ...prev];
        }
      });
      markContextAttendance();
      toast.success('Check-out recorded locally');
    } finally {
      setIsMarkingAttendance(false);
      setShowAttendanceModal(false);
    }
  };

  // Dedicated Check-In Handler via Swagger API (POST /api/v1/nurses/{nurse_id}/attendance with action: 'check_in')
  const handleCheckIn = async (customNotes?: string) => {
    setIsMarkingAttendance(true);
    const timeNow = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const notesText = customNotes?.trim() || `Nurse check-in recorded at ${timeNow}`;

    try {
      const nurseId = parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_in',
        notes: notesText,
      });

      markContextAttendance();
      toast.success('Check-in recorded successfully!');
      await fetchShiftData(true);
    } catch (err: any) {
      console.warn('Backend check-in API note, updating local state:', err);
      setAttendance(prev => {
        const existing = prev.find(a => a.date === todayStr);
        if (existing) {
          return prev.map(a => a.date === todayStr ? { ...a, checkIn: timeNow, notes: notesText } : a);
        } else {
          return [{
            id: `AT-${Date.now()}`,
            date: todayStr,
            checkIn: timeNow,
            status: 'Present' as const,
            notes: notesText,
            nurseId: activeNurseId,
            source: 'Check-In Recorded',
          }, ...prev];
        }
      });
      markContextAttendance();
      toast.success('Check-in recorded locally');
    } finally {
      setIsMarkingAttendance(false);
      setShowAttendanceModal(false);
    }
  };

  // Dedicated Handler to Check-Out a specific row from the Attendance Table
  const handleCheckOutRow = async (record: AttendanceRecord) => {
    setIsMarkingAttendance(true);
    const timeNow = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const notesText = record.notes || `Duty concluded on ${record.date} at ${timeNow}`;

    try {
      const nurseId = parseNurseId(activeNurseId);
      await recordNurseAttendanceApi(nurseId, {
        action: 'check_out',
        notes: notesText,
      });

      markContextAttendance();
      toast.success(`Check-out recorded for ${record.date}!`);
      await fetchShiftData(true);
    } catch (err: any) {
      console.warn('Backend row check-out API note, updating local state:', err);
      setAttendance(prev =>
        prev.map(a =>
          a.id === record.id || a.date === record.date
            ? { ...a, checkOut: timeNow, notes: notesText }
            : a
        )
      );
      markContextAttendance();
      toast.success(`Check-out recorded locally for ${record.date}`);
    } finally {
      setIsMarkingAttendance(false);
    }
  };

  // Handle Quick Attendance Toggle (Check In / Check Out via POST /api/v1/nurses/{nurse_id}/attendance)
  const handleToggleAttendance = async () => {
    if (isCheckedIn) {
      await handleCheckOut();
    } else {
      await handleCheckIn();
    }
  };

  // Handle Detailed Attendance Submission via Modal (POST /api/v1/nurses/{nurse_id}/attendance)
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
    const nurseId = activeNurseId || 1;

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
    const nurseId = parseNurseId(activeNurseId);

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
  const shiftTitle = currentShiftDetail?.shift_name || currentUser?.shift || 'Day Shift (07:00 AM - 07:00 PM)';
  const shiftTiming = currentShiftDetail?.start_time && currentShiftDetail?.end_time
    ? `${currentShiftDetail.start_time.slice(0, 5)} - ${currentShiftDetail.end_time.slice(0, 5)}`
    : '07:00 AM - 07:00 PM';
  const shiftStatus = currentShiftDetail?.status || (isCheckedIn ? 'In-Progress' : isCompletedToday ? 'Completed' : 'Scheduled');
  const shiftWard = currentShiftDetail?.ward || currentShiftDetail?.department || 'ICU & Emergency Ward';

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
            <Button
              variant="default"
              size="sm"
              onClick={() => setShowAddShiftModal(true)}
              className="bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white hover:text-white font-bold text-xs sm:text-sm px-3.5 py-2 h-9 rounded-xl shadow-md shadow-blue-600/30 border border-blue-500/50 flex items-center gap-2 transition-all cursor-pointer"
              title="Schedule Nurse Shift"
            >
              <CalendarPlus size={16} className="text-white stroke-[2.2] shrink-0" />
              <span className="font-bold tracking-wide text-white">{nt.shifts.scheduleNurseShift || 'Schedule Nurse Shift'}</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setAttendanceForm({
                  action: isCheckedIn ? 'check_out' : 'check_in',
                  notes: '',
                });
                setShowAttendanceModal(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white hover:text-white font-bold text-xs sm:text-sm px-3.5 py-2 h-9 rounded-xl shadow-md shadow-emerald-600/30 border border-emerald-500/50 flex items-center gap-2 transition-all cursor-pointer"
            >
              <ClipboardCheck size={16} className="text-white stroke-[2.2] shrink-0" />
              <span className="font-bold tracking-wide text-white">{nt.shifts.recordAttendance}</span>
            </Button>

            <RefreshButton
              onClick={() => fetchShiftData(true)}
              isRefreshing={refreshing}
            />
          </div>
        }
      />

      {/* Backend / API status feedback banner if any */}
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
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                <span>{shiftTiming}</span>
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
                <span>Nurse ID: #{activeNurseId} ({currentUser?.name || 'Sayali Sutar'})</span>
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
              <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-400 dark:text-neutral-500 block">
                {nt.shifts.todaysAttendance}
              </span>
              <span className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-white mt-0.5 block">
                {isCheckedIn
                  ? `Checked In at ${todayAttendance?.checkIn || '07:00 AM'}`
                  : isCompletedToday
                  ? `Shift Completed (${todayAttendance?.checkIn} - ${todayAttendance?.checkOut})`
                  : 'Not Checked In Yet'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isCheckedIn ? (
                <>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckOut()}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs h-8 px-3 rounded-lg shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                    title="Mark Attendance Check-Out"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={13} className="animate-spin text-white" />
                    ) : (
                      <LogOut size={13} className="text-white stroke-[2.2]" />
                    )}
                    <span>{nt.shifts.checkOutDuty}</span>
                  </Button>
                </>
              ) : isCompletedToday ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckIn()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8 px-3 rounded-lg shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={13} className="animate-spin text-white" />
                    ) : (
                      <LogIn size={13} className="text-white stroke-[2.2]" />
                    )}
                    <span>{nt.shifts.checkInAgain}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckOut()}
                    className="border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold text-xs h-8 px-3 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                    title="Mark attendance check-out"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={13} className="animate-spin text-neutral-500" />
                    ) : (
                      <LogOut size={13} className="text-neutral-500 dark:text-neutral-400 stroke-[2.2]" />
                    )}
                    <span>{nt.shifts.thCheckOut}</span>
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckIn()}
                    className="bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-semibold text-xs h-8 px-3 rounded-lg shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={13} className="animate-spin text-white" />
                    ) : (
                      <LogIn size={13} className="text-white stroke-[2.2]" />
                    )}
                    <span>Check In</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckOut()}
                    className="border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold text-xs h-8 px-3 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                    title="Mark attendance check-out"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={13} className="animate-spin text-neutral-500" />
                    ) : (
                      <LogOut size={13} className="text-neutral-500 dark:text-neutral-400 stroke-[2.2]" />
                    )}
                    <span>Check Out</span>
                  </Button>
                </>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setAttendanceForm({
                    action: isCheckedIn ? 'check_out' : 'check_in',
                    notes: '',
                  });
                  setShowAttendanceModal(true);
                }}
                className="border-neutral-300 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold text-xs h-8 px-2.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                title="Open attendance details modal"
              >
                <ClipboardCheck size={14} className="text-neutral-600 dark:text-neutral-400 stroke-[2.2] shrink-0" />
                <span>Record Attendance</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Row matching Patient Management BentoGrid */}
      <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title={nt.shifts.scheduledShifts}
            value={shifts.length}
            hint={nt.shifts.scheduledShiftsHint}
            icon={CalendarDays}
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

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="default"
                size="sm"
                onClick={() => setShowAddShiftModal(true)}
                className="h-9 px-3.5 text-xs sm:text-sm bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold flex items-center gap-2 rounded-xl shadow-xs border border-blue-500/50 transition-all cursor-pointer whitespace-nowrap"
                title="Schedule Nurse Shift"
              >
                <Plus size={16} className="text-white stroke-[2.2] shrink-0" />
                <span className="font-bold tracking-wide text-white">{nt.shifts.scheduleNurseShift || 'Schedule Nurse Shift'}</span>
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

      {/* 2. Attendance Log Tab */}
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

            {/* Action Buttons: Check Out, Record Attendance, Refresh */}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap shrink-0">
              <Button
                variant="destructive"
                size="sm"
                disabled={isMarkingAttendance}
                onClick={() => handleCheckOut()}
                className="h-9 px-3.5 text-xs bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold flex items-center gap-1.5 rounded-xl shadow-xs border border-rose-500/40 transition-all cursor-pointer whitespace-nowrap"
                title="Record Attendance Check-Out"
              >
                <LogOut size={14} className="text-white stroke-[2.2]" />
                <span>{nt.shifts.thCheckOut}</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setAttendanceForm({
                    action: isCheckedIn ? 'check_out' : 'check_in',
                    notes: '',
                  });
                  setShowAttendanceModal(true);
                }}
                className="h-9 px-3.5 text-xs sm:text-sm bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold flex items-center gap-1.5 rounded-xl shadow-xs border border-emerald-500/50 transition-all cursor-pointer whitespace-nowrap"
              >
                <ClipboardCheck size={16} className="text-white stroke-[2.2] shrink-0" />
                <span>{nt.shifts.recordAttendance}</span>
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
                {['All', 'Present', 'Late', 'Absent'].map((opt) => (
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
                key: 'in',
                header: nt.shifts.thCheckIn,
                render: (r: AttendanceRecord) => (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {r.checkIn}
                  </span>
                ),
              },
              {
                key: 'out',
                header: nt.shifts.thCheckOut,
                render: (r: AttendanceRecord) => (
                  r.checkOut ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                      {r.checkOut}
                    </span>
                  ) : (
                    <span className="text-xs text-amber-600 dark:text-amber-400 font-medium italic">
                      In Progress
                    </span>
                  )
                ),
              },
              {
                key: 'status',
                header: nt.shifts.thStatus,
                render: (r: AttendanceRecord) => <StatusBadge status={r.status} />,
              },
              {
                key: 'notes',
                header: nt.shifts.thNotes,
                render: (r: AttendanceRecord) => (
                  <span className="text-xs text-neutral-700 dark:text-neutral-300 truncate max-w-[200px] block" title={r.notes || 'Normal attendance'}>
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
                      className="h-7 px-2.5 text-[11px] bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-1 shadow-sm transition-all"
                      title="Mark Attendance Check-Out"
                    >
                      <LogOut size={12} />
                      <span>{nt.shifts.thCheckOut}</span>
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={13} />
                      <span>Checked Out</span>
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Recorded Handover Notes (7 cols) */}
          <div className="lg:col-span-7">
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
              </div>

              {/* Existing Handover Notes Stream */}
              <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
                {notes.length === 0 ? (
                  <div className="text-center py-12 text-neutral-500 text-xs flex flex-col items-center justify-center gap-2">
                    <FileText size={28} className="text-neutral-400 dark:text-neutral-600" />
                    <span>No handover notes recorded yet.</span>
                    <span className="text-[11px] text-neutral-400">Use the form on the right to document your shift handoff note.</span>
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

          {/* Right Column: Record New Handover Note (5 cols) */}
          <div className="lg:col-span-5">
            <GlassCard className="p-5 flex flex-col h-full sticky top-4">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-neutral-100 dark:border-slate-800/80">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60">
                    <Sparkles size={16} className="stroke-[2.2]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-neutral-900 dark:text-white">
                      Record New Handover Note
                    </h4>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Shift handoff for relieving nurse
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded-md">
                  {todayStr}
                </span>
              </div>

              <div className="space-y-3">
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
                  className="w-full font-bold h-10 mt-2 bg-purple-600 hover:bg-purple-700 active:bg-purple-800 text-white shadow-xs"
                  size="sm"
                  disabled={isSubmittingNote}
                  onClick={handleAddHandoverNote}
                >
                  {isSubmittingNote ? (
                    <RefreshCw size={14} className="mr-2 animate-spin" />
                  ) : (
                    <Plus size={14} className="mr-2 stroke-[2.2]" />
                  )}
                  {nt.shifts.saveHandoverNote}
                </Button>
              </div>
            </GlassCard>
          </div>
        </div>
      )}



      {/* Record Nurse Attendance Modal (POST /api/v1/nurses/{nurse_id}/attendance) */}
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
                    Record Nurse Attendance
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Record shift duty check-in or check-out attendance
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

              {/* Date & Current Time Summary */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-200 dark:border-white/10">
                <div>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase tracking-wider block font-semibold">Date</span>
                  <span className="text-xs font-bold text-neutral-900 dark:text-white mt-0.5 block">{todayStr}</span>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase tracking-wider block font-semibold">Recorded At</span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                    {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              {/* Optional Notes / Remarks */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                  Remarks / Notes (Optional)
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
                    {attendanceForm.action === 'check_in' ? 'Record Attendance (Check In)' : 'Record Attendance (Check Out)'}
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

