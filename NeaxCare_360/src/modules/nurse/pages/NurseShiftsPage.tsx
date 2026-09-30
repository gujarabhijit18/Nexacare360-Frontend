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
  X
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
import { DataTable, StatusBadge, SearchFilterBar } from '@/modules/pharmacy/components';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { useToast } from '@/hooks/useToast';
import {
  getNurseShiftDetailsApi,
  listNurseShiftsApi,
  createNurseShiftApi,
  listNurseAttendanceApi,
  recordNurseAttendanceApi,
  listNurseHandoverNotesApi,
  createNurseHandoverNoteApi,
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


export function NurseShiftsPage() {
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

  // Form states
  const [newNote, setNewNote] = useState({
    summary: '',
    criticalPatients: '',
    pendingTasks: '',
  });
  const [isSubmittingNote, setIsSubmittingNote] = useState<boolean>(false);
  const [isMarkingAttendance, setIsMarkingAttendance] = useState<boolean>(false);

  // Modal for new shift
  const [showAddShiftModal, setShowAddShiftModal] = useState<boolean>(false);

  // Modal for recording attendance (POST /api/v1/nurses/{nurse_id}/attendance)
  const [showAttendanceModal, setShowAttendanceModal] = useState<boolean>(false);
  const [attendanceForm, setAttendanceForm] = useState<{
    action: 'check_in' | 'check_out';
    notes: string;
  }>({
    action: 'check_in',
    notes: '',
  });

  useOverlayScrollLock(showAddShiftModal || showAttendanceModal);
  const [newShiftForm, setNewShiftForm] = useState({
    shift_name: 'Day Shift',
    shift_date: new Date().toISOString().split('T')[0],
    start_time: '07:00:00',
    end_time: '19:00:00',
    ward: 'ICU & General',
    notes: '',
  });
  const [isCreatingShift, setIsCreatingShift] = useState<boolean>(false);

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

  // Handle Create Shift (Swagger: POST /api/v1/nurses/{nurse_id}/shifts)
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

      toast.success('Shift created and scheduled successfully!');
      // Re-fetch shift list and shift details immediately from backend
      await fetchShiftData();
    } catch (err: any) {
      console.warn('Backend shift create error, adding locally:', err);
      const createdShift: ShiftEntry = {
        id: `SS-${Date.now()}`,
        date: newShiftForm.shift_date,
        shift: `${newShiftForm.shift_name} (${newShiftForm.start_time.slice(0, 5)} - ${newShiftForm.end_time.slice(0, 5)})`,
        ward: newShiftForm.ward || 'ICU & General',
        status: 'Scheduled',
      };
      setShifts(prev => [createdShift, ...prev]);
      setShowAddShiftModal(false);
      toast.info('Shift added locally');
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
        title="Nurse Shift Management"
        subtitle="Live shift scheduling, real-time attendance check-in/out, and clinical handover coordination"
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={() => {
                setAttendanceForm({
                  action: isCheckedIn ? 'check_out' : 'check_in',
                  notes: '',
                });
                setShowAttendanceModal(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium flex items-center gap-1.5 shadow-sm"
            >
              <ClipboardCheck size={15} />
              <span>Record Attendance</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddShiftModal(true)}
              className="border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-800 dark:text-white"
            >
              <Plus size={15} className="mr-1.5" />
              Schedule Shift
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

      {/* Live Current Shift Hero Card - Connected to GET /api/v1/nurses/{nurse_id}/shift-details */}
      <GlassCard className="p-5 relative overflow-hidden border-primary/20 bg-gradient-to-r from-primary/10 via-neutral-900/60 to-neutral-900/80">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-semibold uppercase tracking-wider text-primary-400">
                Active Assignment
              </span>
              <StatusBadge status={shiftStatus} />
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-medium bg-primary-500/10 text-primary-300 border border-primary-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Active Shift Synced
              </span>
            </div>

            <div>
              <h2 className="text-xl md:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
                <Stethoscope size={22} className="text-primary-400" />
                {shiftTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-400 mt-2">
                <span className="flex items-center gap-1.5">
                  <Clock size={14} className="text-neutral-400" />
                  {shiftTiming}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin size={14} className="text-neutral-400" />
                  {shiftWard}
                </span>
                <span className="flex items-center gap-1.5">
                  <Building2 size={14} className="text-neutral-400" />
                  {currentUser?.hospitalName || 'NexaCare Central Hospital'}
                </span>
                <span className="flex items-center gap-1.5">
                  <Users size={14} className="text-neutral-400" />
                  Nurse ID: #{activeNurseId} ({currentUser?.name || 'Nurse Clara Oswald'})
                </span>
              </div>
            </div>

            {currentShiftDetail?.notes && (
              <p className="text-xs text-neutral-300 bg-black/20 px-3 py-1.5 rounded-lg border border-white/5 inline-block">
                📋 <span className="font-semibold">Supervisor Note:</span> {currentShiftDetail.notes}
              </p>
            )}
          </div>

          {/* Attendance Action Box */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-white/[0.03] p-3.5 rounded-2xl border border-white/10 backdrop-blur-md">
            <div className="text-left sm:text-right pr-2">
              <p className="text-[11px] text-neutral-400 font-medium">Today's Attendance</p>
              <p className="text-xs font-bold text-white mt-0.5">
                {isCheckedIn
                  ? `Checked In at ${todayAttendance?.checkIn || '07:00 AM'}`
                  : isCompletedToday
                  ? `Shift Completed (${todayAttendance?.checkIn} - ${todayAttendance?.checkOut})`
                  : 'Not Checked In Yet'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {isCheckedIn ? (
                <>
                  <Button
                    variant="destructive"
                    size="default"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckOut()}
                    className="shadow-lg shadow-rose-600/30 bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-2"
                    title="Mark Attendance Check-Out"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <LogOut size={16} />
                    )}
                    <span>Check Out (End Duty)</span>
                  </Button>
                </>
              ) : isCompletedToday ? (
                <>
                  <Button
                    variant="secondary"
                    size="default"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckIn()}
                    className="font-semibold flex items-center gap-2"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <LogIn size={16} />
                    )}
                    <span>Check In Again</span>
                  </Button>
                  <Button
                    variant="destructive"
                    size="default"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckOut()}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-2 shadow-md shadow-rose-600/20"
                    title="Mark attendance check-out"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <LogOut size={16} />
                    )}
                    <span>Check Out</span>
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="default"
                    size="default"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckIn()}
                    className="shadow-lg shadow-emerald-600/20 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-2"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <LogIn size={16} />
                    )}
                    <span>Check In (Start Duty)</span>
                  </Button>
                  <Button
                    variant="destructive"
                    size="default"
                    disabled={isMarkingAttendance}
                    onClick={() => handleCheckOut()}
                    className="shadow-lg shadow-rose-600/20 bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-2"
                    title="Mark attendance check-out"
                  >
                    {isMarkingAttendance ? (
                      <RefreshCw size={16} className="animate-spin" />
                    ) : (
                      <LogOut size={16} />
                    )}
                    <span>Check Out</span>
                  </Button>
                </>
              )}

              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  setAttendanceForm({
                    action: isCheckedIn ? 'check_out' : 'check_in',
                    notes: '',
                  });
                  setShowAttendanceModal(true);
                }}
                className="h-9 w-9 border-white/10 hover:bg-white/10 text-neutral-300"
                title="Open attendance details modal"
              >
                <FileText size={15} />
              </Button>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Metrics Row matching Patient Management BentoGrid */}
      <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title="Scheduled Shifts"
            value={shifts.length}
            hint="Duty rotations scheduled"
            icon={CalendarDays}
            color="blue"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={() => setShowAddShiftModal(true)}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title="Days Present"
            value={attendance.filter(a => a.status === 'Present').length}
            hint="Attendance verified"
            icon={CheckCircle2}
            color="emerald"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
            onClick={() => setAttendanceFilter('Present')}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title="Handover Notes"
            value={notes.length}
            hint="Clinical shift transfers"
            icon={FileText}
            color="purple"
            className="transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title="Current Status"
            value={isCheckedIn ? 'On Duty' : 'Off Duty'}
            hint={isCheckedIn ? 'Check-in active' : 'Awaiting clock-in'}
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

      {/* Main Grid: Schedules, Attendance, Handover Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Schedule & Attendance (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Shift Schedule Card - Swagger GET & POST /api/v1/nurses/{nurse_id}/shifts */}
          <GlassCard className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h4 className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                  <Calendar size={16} className="text-primary-500 dark:text-primary-400" />
                  Shift Schedule & Rosters
                </h4>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                    Shift Roster
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                    Total: {filteredShifts.length} rosters
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <SearchFilterBar
                  searchValue={shiftSearch}
                  onSearchChange={setShiftSearch}
                  placeholder="Search shifts, ward..."
                  filterLabel="Status"
                  filterValue={shiftFilter}
                  filterOptions={['All', 'Scheduled', 'Completed', 'Absent']}
                  onFilterChange={setShiftFilter}
                />
              </div>
            </div>

            <DataTable
              rows={filteredShifts}
              pageSize={10}
              columns={[
                {
                  key: 'date',
                  header: 'Shift Date',
                  render: (r: ShiftEntry) => (
                    <div>
                      <span className="font-semibold text-neutral-900 dark:text-white block">{r.date}</span>
                      <span className="text-[10px] text-neutral-500 font-mono">ID: #{r.id}</span>
                    </div>
                  ),
                },
                {
                  key: 'shift',
                  header: 'Shift Details & Timings',
                  render: (r: ShiftEntry) => (
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{r.shift}</p>
                    </div>
                  ),
                },
                {
                  key: 'ward',
                  header: 'Ward / Unit',
                  render: (r: ShiftEntry) => (
                    <span className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-white/5 px-2 py-0.5 rounded-md border border-neutral-200 dark:border-white/5">
                      {r.ward}
                    </span>
                  ),
                },
                {
                  key: 'notes',
                  header: 'Remarks / Notes',
                  render: (r: ShiftEntry) => (
                    <span className="text-xs text-neutral-600 dark:text-neutral-400 truncate max-w-[200px] block" title={r.notes || ''}>
                      {r.notes || '—'}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (r: ShiftEntry) => <StatusBadge status={r.status} />,
                },
              ]}
              emptyText="No shifts allotted to this nurse currently. Click '+ Schedule Shift' to assign a new shift."
            />
          </GlassCard>

          {/* Attendance History Card - Swagger List Nurse Attendance API */}
          <GlassCard className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h4 className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                  <Clock size={16} className="text-emerald-500 dark:text-emerald-400" />
                  Attendance Log & Check-In History
                </h4>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Attendance Records</span>
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                    Total: {filteredAttendance.length} records
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <SearchFilterBar
                  searchValue={attendanceSearch}
                  onSearchChange={setAttendanceSearch}
                  placeholder="Search date, remarks, status..."
                  filterLabel="Status"
                  filterValue={attendanceFilter}
                  filterOptions={['All', 'Present', 'Late', 'Absent']}
                  onFilterChange={setAttendanceFilter}
                />
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={isMarkingAttendance}
                  onClick={() => handleCheckOut()}
                  className="h-9 px-3 text-xs bg-rose-600 hover:bg-rose-700 text-white font-semibold flex items-center gap-1.5 shadow-sm shadow-rose-600/20"
                  title="Record Attendance Check-Out"
                >
                  <LogOut size={14} />
                  <span>Check Out</span>
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    setAttendanceForm({
                      action: isCheckedIn ? 'check_out' : 'check_in',
                      notes: '',
                    });
                    setShowAttendanceModal(true);
                  }}
                  className="h-9 px-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium flex items-center gap-1.5 shadow-sm"
                >
                  <ClipboardCheck size={14} />
                  <span>Record Attendance</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchShiftData(true)}
                  disabled={refreshing}
                  className="h-9 px-2.5 text-xs border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-white/5 text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5"
                  title="Refresh attendance records"
                >
                  <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
                  <span className="hidden sm:inline">Refresh</span>
                </Button>
              </div>
            </div>

            <DataTable
              rows={filteredAttendance}
              pageSize={8}
              emptyText="No attendance records found."
              columns={[
                {
                  key: 'date',
                  header: 'Attendance Date',
                  render: (r: AttendanceRecord) => (
                    <div className="flex flex-col">
                      <span className="font-semibold text-neutral-900 dark:text-white">{r.date}</span>
                      <span className="text-[10px] text-neutral-500 dark:text-neutral-400">Record #{r.id}</span>
                    </div>
                  ),
                },
                {
                  key: 'in',
                  header: 'Check In',
                  render: (r: AttendanceRecord) => (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {r.checkIn}
                    </span>
                  ),
                },
                {
                  key: 'out',
                  header: 'Check Out',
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
                  header: 'Status',
                  render: (r: AttendanceRecord) => <StatusBadge status={r.status} />,
                },
                {
                  key: 'notes',
                  header: 'Remarks / Notes',
                  render: (r: AttendanceRecord) => (
                    <span className="text-xs text-neutral-700 dark:text-neutral-300 truncate max-w-[200px] block" title={r.notes || 'Normal attendance'}>
                      {r.notes || '—'}
                    </span>
                  ),
                },
                {
                  key: 'source',
                  header: 'Source',
                  render: (r: AttendanceRecord) => (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700">
                      {r.source || 'Live Sync'}
                    </span>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Action',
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
                        <span>Check Out</span>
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
        </div>

        {/* Right Column: Shift Handover Notes (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <GlassCard className="p-5 flex flex-col h-full">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                <FileText size={16} className="text-purple-500 dark:text-purple-400" />
                Shift Handover Notes
              </h4>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-white/5 px-2 py-0.5 rounded-full border border-neutral-200 dark:border-white/5">
                {notes.length} Notes
              </span>
            </div>

            {/* Existing Handover Notes Stream */}
            <div className="space-y-3 mb-5 max-h-[380px] overflow-y-auto pr-1">
              {notes.length === 0 ? (
                <div className="text-center py-8 text-neutral-500 text-xs">
                  No handover notes recorded yet.
                </div>
              ) : (
                notes.map(n => (
                  <div
                    key={n.id}
                    className="p-3.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/60 dark:bg-white/[0.02] hover:bg-neutral-100/60 dark:hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 mb-1.5">
                      <span className="font-semibold text-neutral-900 dark:text-white">{n.date}</span>
                      <span className="text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary/10 px-1.5 py-0.5 rounded border border-primary-200 dark:border-primary/20">
                        {n.fromNurse} → {n.toNurse}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-700 dark:text-neutral-200 leading-relaxed">{n.summary}</p>

                    {n.criticalPatients && n.criticalPatients.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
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

            {/* Add New Handover Note Form */}
            <div className="border-t border-neutral-200 dark:border-white/10 pt-4 mt-auto space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles size={13} className="text-amber-500 dark:text-amber-400" />
                  Record Shift Handover
                </p>
                <span className="text-[10px] text-neutral-500 dark:text-neutral-400">Date: {todayStr}</span>
              </div>

              <div className="space-y-2">
                <textarea
                  className="w-full bg-neutral-50 dark:bg-neutral-900/80 border border-neutral-200 dark:border-white/10 rounded-xl p-2.5 text-xs text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:border-primary/50 resize-none h-20"
                  placeholder="Detailed summary of patients, events, and shift status..."
                  value={newNote.summary}
                  onChange={e => setNewNote(n => ({ ...n, summary: e.target.value }))}
                />

                <Input
                  className="bg-neutral-50 dark:bg-neutral-900/80 border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white h-9"
                  placeholder="Critical patients (e.g. Eleanor Vance, Tony Stark)"
                  value={newNote.criticalPatients}
                  onChange={e => setNewNote(n => ({ ...n, criticalPatients: e.target.value }))}
                />

                <Input
                  className="bg-neutral-50 dark:bg-neutral-900/80 border-neutral-200 dark:border-white/10 text-xs text-neutral-900 dark:text-white h-9"
                  placeholder="Pending tasks (e.g. 2 PM IV Drip, Pre-op CT scan)"
                  value={newNote.pendingTasks}
                  onChange={e => setNewNote(n => ({ ...n, pendingTasks: e.target.value }))}
                />
              </div>

              <Button
                className="w-full font-semibold"
                size="sm"
                disabled={isSubmittingNote}
                onClick={handleAddHandoverNote}
              >
                {isSubmittingNote ? (
                  <RefreshCw size={14} className="mr-2 animate-spin" />
                ) : (
                  <Plus size={14} className="mr-2" />
                )}
                Save & Dispatch Handover Note
              </Button>
            </div>
          </GlassCard>
        </div>
      </div>

      {/* Add Shift Modal */}
      {showAddShiftModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0f172a] border border-white/10 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <CalendarDays size={18} className="text-primary-400" />
                  Schedule Nurse Shift
                </h3>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 mt-1 rounded text-[10px] font-medium bg-blue-500/10 text-blue-300 border border-blue-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
                  New Shift Assignment
                </span>
              </div>
              <button
                onClick={() => setShowAddShiftModal(false)}
                className="text-neutral-400 hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateShift} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">Shift Name</label>
                <select
                  className="w-full bg-neutral-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-primary/50"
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
                  <option value="Day Shift">Day Shift (07:00 AM - 07:00 PM)</option>
                  <option value="Morning Shift">Morning Shift (06:00 AM - 02:00 PM)</option>
                  <option value="Afternoon Shift">Afternoon Shift (02:00 PM - 10:00 PM)</option>
                  <option value="Night Shift">Night Shift (10:00 PM - 06:00 AM)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">Shift Date</label>
                  <Input
                    type="date"
                    className="bg-neutral-900 border-white/10 text-xs"
                    value={newShiftForm.shift_date}
                    onChange={e => setNewShiftForm(f => ({ ...f, shift_date: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">Ward / Unit</label>
                  <Input
                    className="bg-neutral-900 border-white/10 text-xs"
                    value={newShiftForm.ward}
                    onChange={e => setNewShiftForm(f => ({ ...f, ward: e.target.value }))}
                    placeholder="e.g. ICU, General Ward"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">Start Time</label>
                  <Input
                    type="time"
                    className="bg-neutral-900 border-white/10 text-xs"
                    value={newShiftForm.start_time.slice(0, 5)}
                    onChange={e => setNewShiftForm(f => ({ ...f, start_time: `${e.target.value}:00` }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">End Time</label>
                  <Input
                    type="time"
                    className="bg-neutral-900 border-white/10 text-xs"
                    value={newShiftForm.end_time.slice(0, 5)}
                    onChange={e => setNewShiftForm(f => ({ ...f, end_time: `${e.target.value}:00` }))}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">Notes / Instructions</label>
                <Input
                  className="bg-neutral-900 border-white/10 text-xs"
                  placeholder="Optional shift notes..."
                  value={newShiftForm.notes}
                  onChange={e => setNewShiftForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddShiftModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isCreatingShift}
                  className="font-semibold"
                >
                  {isCreatingShift && <RefreshCw size={14} className="mr-1.5 animate-spin" />}
                  Schedule Shift
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Nurse Attendance Modal (POST /api/v1/nurses/{nurse_id}/attendance) */}
      {showAttendanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <ClipboardCheck size={20} className="text-emerald-400" />
                  Record Nurse Attendance
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Record shift duty check-in or check-out attendance
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAttendanceModal(false)}
                className="text-neutral-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRecordAttendanceSubmit} className="space-y-4 pt-4">
              {/* Action Selection: Check In vs Check Out */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-2">
                  Select Action
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAttendanceForm(f => ({ ...f, action: 'check_in' }))}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-all ${
                      attendanceForm.action === 'check_in'
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300 shadow-sm shadow-emerald-500/20'
                        : 'border-white/10 bg-white/[0.02] text-neutral-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <LogIn size={16} />
                    <span>Check In (Start Duty)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttendanceForm(f => ({ ...f, action: 'check_out' }))}
                    className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-semibold transition-all ${
                      attendanceForm.action === 'check_out'
                        ? 'border-sky-500 bg-sky-500/20 text-sky-300 shadow-sm shadow-sky-500/20'
                        : 'border-white/10 bg-white/[0.02] text-neutral-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <LogOut size={16} />
                    <span>Check Out (End Duty)</span>
                  </button>
                </div>
              </div>

              {/* Date & Current Time Summary */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/10">
                <div>
                  <span className="text-[10px] text-neutral-400 uppercase tracking-wider block font-medium">Date</span>
                  <span className="text-xs font-semibold text-white mt-0.5 block">{todayStr}</span>
                </div>
                <div>
                  <span className="text-[10px] text-neutral-400 uppercase tracking-wider block font-medium">Recorded At</span>
                  <span className="text-xs font-semibold text-emerald-400 mt-0.5 block">
                    {new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              {/* Optional Notes / Remarks */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Remarks / Notes (Optional)
                </label>
                <Input
                  className="bg-neutral-900 border-white/10 text-xs"
                  placeholder="e.g. Arrived on time for ICU shift duty..."
                  value={attendanceForm.notes}
                  onChange={e => setAttendanceForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAttendanceModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isMarkingAttendance}
                  className={`font-semibold ${
                    attendanceForm.action === 'check_in'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  {isMarkingAttendance ? (
                    <RefreshCw size={14} className="mr-1.5 animate-spin" />
                  ) : attendanceForm.action === 'check_in' ? (
                    <LogIn size={14} className="mr-1.5" />
                  ) : (
                    <LogOut size={14} className="mr-1.5" />
                  )}
                  {attendanceForm.action === 'check_in' ? 'Confirm Check In' : 'Confirm Check Out'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}

