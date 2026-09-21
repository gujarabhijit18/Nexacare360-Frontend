import React, { useState, useEffect, useCallback } from 'react';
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
  UserCheck
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import {
  type HandoverNote,
  type ShiftEntry,
  type AttendanceRecord,
  nurseShiftSchedule as defaultShiftSchedule,
  nurseAttendance as defaultAttendance,
  handoverNotes as defaultHandoverNotes,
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
  type NurseShiftDetail,
} from '@/api/api';

export function NurseShiftsPage() {
  const {
    currentUser,
    nurseShifts: contextShifts,
    nurseAttendance: contextAttendance,
    handoverNotes: contextNotes,
    addHandoverNote: addContextHandoverNote,
    markAttendance: markContextAttendance,
  } = useApp();

  const { toast } = useToast();

  // Active Nurse Identification
  const [activeNurseId, setActiveNurseId] = useState<number | string>(() => {
    return (currentUser as any)?.nurseId || (currentUser as any)?.nurse_id || currentUser?.id || 1;
  });

  // State for live API data
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Shift Details from GET /api/v1/nurses/{nurse_id}/shift_details
  const [currentShiftDetail, setCurrentShiftDetail] = useState<NurseShiftDetail | null>(null);

  // Lists
  const [shifts, setShifts] = useState<ShiftEntry[]>(contextShifts?.length ? contextShifts : defaultShiftSchedule);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(contextAttendance?.length ? contextAttendance : defaultAttendance);
  const [notes, setNotes] = useState<HandoverNote[]>(contextNotes?.length ? contextNotes : defaultHandoverNotes);

  // Filter & Search states
  const [shiftFilter, setShiftFilter] = useState<string>('All');
  const [shiftSearch, setShiftSearch] = useState<string>('');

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

  useOverlayScrollLock(showAddShiftModal);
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
    if (currentUser) {
      const candidateId = (currentUser as any)?.nurseId || (currentUser as any)?.nurse_id || currentUser.id;
      if (candidateId) {
        setActiveNurseId(candidateId);
      }
    }
  }, [currentUser]);

  // Fetch all live data for the active nurse
  const fetchShiftData = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setApiError(null);

    const nurseId = activeNurseId || 1;

    try {
      // 1. Fetch Current Shift Details (FastAPI: get_nurse_shift_details_api_v1_nurses__nurse_id__shift_details_get)
      try {
        const detailsRes = await getNurseShiftDetailsApi(nurseId);
        const shiftDetailsData: any = (detailsRes as any)?.data ?? detailsRes;
        if (shiftDetailsData) {
          setCurrentShiftDetail(shiftDetailsData);
        }
      } catch (err: any) {
        console.warn('Nurse shift details endpoint returned fallback:', err?.message || err);
      }

      // 2. Fetch Shift Schedule List
      try {
        const shiftsRes = await listNurseShiftsApi(nurseId);
        const rawShifts: any = (shiftsRes as any)?.data ?? shiftsRes;
        const shiftItems: any[] = Array.isArray(rawShifts)
          ? rawShifts
          : Array.isArray(rawShifts?.items)
          ? rawShifts.items
          : [];

        if (shiftItems.length > 0) {
          const mappedShifts: ShiftEntry[] = shiftItems.map((s, idx) => ({
            id: String(s.id || `SS-${idx + 1}`),
            date: s.shift_date || (s.created_at ? s.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
            shift: s.shift_name ? `${s.shift_name} (${(s.start_time || '').slice(0, 5)} - ${(s.end_time || '').slice(0, 5)})` : (s.shift || 'Day (07:00 - 19:00)'),
            ward: s.ward || s.department || 'ICU & General',
            status: (s.status === 'Completed' ? 'Completed' : s.status === 'Absent' ? 'Absent' : 'Scheduled') as ShiftEntry['status'],
          }));
          setShifts(mappedShifts);
        }
      } catch (err: any) {
        console.warn('Nurse shifts list API note:', err?.message || err);
      }

      // 3. Fetch Attendance Records
      try {
        const attendanceRes = await listNurseAttendanceApi(nurseId);
        const rawAttendance: any = (attendanceRes as any)?.data ?? attendanceRes;
        const attendanceItems: any[] = Array.isArray(rawAttendance)
          ? rawAttendance
          : Array.isArray(rawAttendance?.items)
          ? rawAttendance.items
          : [];

        if (attendanceItems.length > 0) {
          const mappedAttendance: AttendanceRecord[] = attendanceItems.map((a, idx) => ({
            id: String(a.id || `AT-${idx + 1}`),
            date: a.attendance_date || (a.created_at ? a.created_at.split('T')[0] : new Date().toISOString().split('T')[0]),
            checkIn: a.check_in_time ? a.check_in_time.slice(0, 5) : '07:00 AM',
            checkOut: a.check_out_time ? a.check_out_time.slice(0, 5) : undefined,
            status: (a.status === 'Late' ? 'Late' : a.status === 'Absent' ? 'Absent' : 'Present') as AttendanceRecord['status'],
          }));
          setAttendance(mappedAttendance);
        }
      } catch (err: any) {
        console.warn('Nurse attendance list API note:', err?.message || err);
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
        }
      } catch (err: any) {
        console.warn('Nurse handover notes list API note:', err?.message || err);
      }

      if (isManualRefresh) {
        toast.success('Shift management data refreshed from backend');
      }
    } catch (err: any) {
      console.error('Failed to load shift details:', err);
      setApiError('Unable to sync shift details with backend. Showing cached session data.');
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

  // Handle Mark Attendance (Check In / Check Out)
  const handleToggleAttendance = async () => {
    setIsMarkingAttendance(true);
    const action = isCheckedIn ? 'check_out' : 'check_in';
    const timeNow = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    try {
      const nurseId = activeNurseId || 1;
      await recordNurseAttendanceApi(nurseId, {
        action: action as 'check_in' | 'check_out',
        notes: `Recorded via Shift Portal at ${timeNow}`,
      });

      // Update local state
      setAttendance(prev => {
        const existing = prev.find(a => a.date === todayStr);
        if (existing) {
          return prev.map(a => a.date === todayStr ? { ...a, checkOut: timeNow } : a);
        } else {
          return [{
            id: `AT-${Date.now()}`,
            date: todayStr,
            checkIn: timeNow,
            status: 'Present' as const,
          }, ...prev];
        }
      });

      // Sync AppContext
      markContextAttendance();

      toast.success(action === 'check_in' ? 'Successfully checked in for shift!' : 'Successfully checked out of shift!');
    } catch (err: any) {
      console.warn('Backend attendance API error, updating local state:', err);
      // Fallback local update
      setAttendance(prev => {
        const existing = prev.find(a => a.date === todayStr);
        if (existing) {
          return prev.map(a => a.date === todayStr ? { ...a, checkOut: timeNow } : a);
        } else {
          return [{
            id: `AT-${Date.now()}`,
            date: todayStr,
            checkIn: timeNow,
            status: 'Present' as const,
          }, ...prev];
        }
      });
      markContextAttendance();
      toast.success(action === 'check_in' ? 'Checked in locally (demo mode)' : 'Checked out locally (demo mode)');
    } finally {
      setIsMarkingAttendance(false);
    }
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

  // Handle Create Shift
  const handleCreateShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShiftForm.shift_name.trim() || !newShiftForm.shift_date) {
      toast.error('Please enter shift name and date');
      return;
    }

    setIsCreatingShift(true);
    const nurseId = activeNurseId || 1;

    try {
      await createNurseShiftApi(nurseId, {
        shift_name: newShiftForm.shift_name,
        shift_date: newShiftForm.shift_date,
        start_time: newShiftForm.start_time,
        end_time: newShiftForm.end_time,
        notes: newShiftForm.notes || undefined,
      });

      const createdShift: ShiftEntry = {
        id: `SS-${Date.now()}`,
        date: newShiftForm.shift_date,
        shift: `${newShiftForm.shift_name} (${newShiftForm.start_time.slice(0, 5)} - ${newShiftForm.end_time.slice(0, 5)})`,
        ward: newShiftForm.ward || 'ICU & General',
        status: 'Scheduled',
      };

      setShifts(prev => [createdShift, ...prev]);
      setShowAddShiftModal(false);
      setNewShiftForm({
        shift_name: 'Day Shift',
        shift_date: new Date().toISOString().split('T')[0],
        start_time: '07:00:00',
        end_time: '19:00:00',
        ward: 'ICU & General',
        notes: '',
      });
      toast.success('New shift scheduled successfully!');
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
      toast.success('Shift added locally');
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
              variant="outline"
              size="sm"
              onClick={() => setShowAddShiftModal(true)}
              className="border-white/10 hover:bg-white/5 text-white"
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

      {/* Live Current Shift Hero Card */}
      <GlassCard className="p-5 relative overflow-hidden border-primary/20 bg-gradient-to-r from-primary/10 via-neutral-900/60 to-neutral-900/80">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-semibold uppercase tracking-wider text-primary-400">
                Active Assignment
              </span>
              <StatusBadge status={shiftStatus} />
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

            <Button
              variant={isCheckedIn ? 'destructive' : isCompletedToday ? 'secondary' : 'default'}
              size="default"
              disabled={isMarkingAttendance}
              onClick={handleToggleAttendance}
              className="shadow-lg shadow-primary/20 font-semibold"
            >
              {isMarkingAttendance ? (
                <RefreshCw size={16} className="mr-2 animate-spin" />
              ) : (
                <ClipboardCheck size={16} className="mr-2" />
              )}
              {isCheckedIn ? 'Check Out of Shift' : isCompletedToday ? 'Checked Out ✓' : 'Mark Attendance (Check In)'}
            </Button>
          </div>
        </div>
      </GlassCard>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
              <CalendarDays size={20} />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{shifts.length}</p>
              <p className="text-xs text-neutral-400 font-medium">Scheduled Shifts</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{attendance.filter(a => a.status === 'Present').length}</p>
              <p className="text-xs text-neutral-400 font-medium">Days Present</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
              <FileText size={20} />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{notes.length}</p>
              <p className="text-xs text-neutral-400 font-medium">Handover Notes</p>
            </div>
          </div>
        </GlassCard>

        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <UserCheck size={20} />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{isCheckedIn ? 'On Duty' : 'Off Duty'}</p>
              <p className="text-xs text-neutral-400 font-medium">Current Status</p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Main Grid: Schedules, Attendance, Handover Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Schedule & Attendance (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Shift Schedule Card */}
          <GlassCard className="p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Calendar size={16} className="text-primary-400" />
                Shift Schedule & Rosters
              </h4>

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
                  header: 'Date',
                  render: (r: ShiftEntry) => (
                    <span className="font-medium text-white">{r.date}</span>
                  ),
                },
                {
                  key: 'shift',
                  header: 'Shift Timing',
                  render: (r: ShiftEntry) => (
                    <div className="space-y-0.5">
                      <p className="text-xs font-semibold text-neutral-200">{r.shift}</p>
                    </div>
                  ),
                },
                {
                  key: 'ward',
                  header: 'Ward / Unit',
                  render: (r: ShiftEntry) => (
                    <span className="text-xs text-neutral-300 bg-white/5 px-2 py-0.5 rounded-md border border-white/5">
                      {r.ward}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (r: ShiftEntry) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </GlassCard>

          {/* Attendance History Card */}
          <GlassCard className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Clock size={16} className="text-emerald-400" />
                Attendance Log & Check-In History
              </h4>
              <span className="text-xs text-neutral-400">
                Total Logs: {attendance.length}
              </span>
            </div>

            <DataTable
              rows={attendance}
              pageSize={8}
              columns={[
                {
                  key: 'date',
                  header: 'Date',
                  render: (r: AttendanceRecord) => (
                    <span className="font-medium text-white">{r.date}</span>
                  ),
                },
                {
                  key: 'in',
                  header: 'Check In',
                  render: (r: AttendanceRecord) => (
                    <span className="text-xs font-semibold text-emerald-400">{r.checkIn}</span>
                  ),
                },
                {
                  key: 'out',
                  header: 'Check Out',
                  render: (r: AttendanceRecord) => (
                    <span className="text-xs text-neutral-300">{r.checkOut || '—'}</span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (r: AttendanceRecord) => <StatusBadge status={r.status} />,
                },
              ]}
            />
          </GlassCard>
        </div>

        {/* Right Column: Shift Handover Notes (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          <GlassCard className="p-5 flex flex-col h-full">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <FileText size={16} className="text-purple-400" />
                Shift Handover Notes
              </h4>
              <span className="text-[11px] text-neutral-400 bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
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
                    className="p-3.5 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px] text-neutral-400 mb-1.5">
                      <span className="font-medium text-white">{n.date}</span>
                      <span className="text-primary-400 bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20">
                        {n.fromNurse} → {n.toNurse}
                      </span>
                    </div>

                    <p className="text-xs text-neutral-200 leading-relaxed">{n.summary}</p>

                    {n.criticalPatients && n.criticalPatients.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {n.criticalPatients.map((p: string) => (
                          <span
                            key={p}
                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-center gap-1"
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
            <div className="border-t border-white/10 pt-4 mt-auto space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles size={13} className="text-amber-400" />
                  Record Shift Handover
                </p>
                <span className="text-[10px] text-neutral-400">Date: {todayStr}</span>
              </div>

              <div className="space-y-2">
                <textarea
                  className="w-full bg-neutral-900/80 border border-white/10 rounded-xl p-2.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-primary/50 resize-none h-20"
                  placeholder="Detailed summary of patients, events, and shift status..."
                  value={newNote.summary}
                  onChange={e => setNewNote(n => ({ ...n, summary: e.target.value }))}
                />

                <Input
                  className="bg-neutral-900/80 border-white/10 text-xs h-9"
                  placeholder="Critical patients (e.g. Eleanor Vance, Tony Stark)"
                  value={newNote.criticalPatients}
                  onChange={e => setNewNote(n => ({ ...n, criticalPatients: e.target.value }))}
                />

                <Input
                  className="bg-neutral-900/80 border-white/10 text-xs h-9"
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
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CalendarDays size={18} className="text-primary-400" />
                Schedule Nurse Shift
              </h3>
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
    </ResponsiveLayout>
  );
}

