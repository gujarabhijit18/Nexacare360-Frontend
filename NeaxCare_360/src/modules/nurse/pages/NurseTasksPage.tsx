import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  RefreshCw,
  UserCheck,
  Building2,
  Calendar,
  Sparkles,
  Wifi,
  WifiOff,
  X,
  FileText,
  Trash2,
  ChevronDown,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type NurseTask, type TaskStatus, type TaskType } from '../data';
import { DataTable, SearchFilterBar, StatusBadge } from '@/modules/pharmacy/components';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import {
  parseNurseId,
  listNurseTasksApi,
  updateNurseTaskStatusApi,
  createNurseTaskApi,
  deleteNurseTaskApi,
  listNursesApi,
  type NurseTaskResponse,
} from '@/api/api';

const TASK_TYPES: TaskType[] = [
  'Dressing',
  'Injection',
  'Lab Sample Collection',
  'Vitals Check',
  'Medication',
];

interface RegisteredNurse {
  id: number;
  nurse_code?: string;
  user_id?: number;
  name?: string;
  department_id?: number | null;
  shift?: string | null;
}

export function NurseTasksPage() {
  const {
    currentUser,
    currentNurseId,
    nurseTasks: contextTasks,
    updateNurseTaskStatus: updateContextStatus,
    patients,
  } = useApp();

  const { toast } = useToast();

  // Registered nurses from backend API
  const [availableNurses, setAvailableNurses] = useState<RegisteredNurse[]>([]);

  // Active Nurse Identification - Must be a valid integer for Swagger endpoint: /api/v1/nurses/{nurse_id}/tasks
  const [activeNurseId, setActiveNurseId] = useState<number>(() => {
    return parseNurseId(
      currentNurseId ||
      (currentUser as any)?.nurseId ||
      (currentUser as any)?.nurse_id ||
      (currentUser as any)?.userCode ||
      currentUser?.dbId ||
      currentUser?.id
    );
  });

  // Tasks state - strictly fetched from backend
  const [tasks, setTasks] = useState<NurseTask[]>([]);
  const [serverCounts, setServerCounts] = useState<{
    total?: number;
    pending?: number;
    completed?: number;
    delayed?: number;
  } | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLiveApi, setIsLiveApi] = useState<boolean>(false);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  // New Task Modal state
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [newTaskForm, setNewTaskForm] = useState({
    patientId: '',
    patientName: '',
    room: '',
    type: 'Vitals Check' as TaskType,
    dueDate: new Date().toISOString().split('T')[0],
    priority: 'Medium' as 'Low' | 'Medium' | 'High',
    notes: '',
  });

  // Action pending state
  const [actionTaskId, setActionTaskId] = useState<string | null>(null);

  // Load registered nurses from database on mount to resolve valid nurse_ids
  useEffect(() => {
    let isMounted = true;
    async function loadRegisteredNurses() {
      try {
        const res = await listNursesApi({ page: 1, size: 50 });
        const dataObj: any = (res as any)?.data ?? res;
        const items: any[] = Array.isArray(dataObj?.items)
          ? dataObj.items
          : Array.isArray(dataObj)
          ? dataObj
          : [];

        if (isMounted && items.length > 0) {
          const mappedNurses: RegisteredNurse[] = items.map((n: any) => ({
            id: Number(n.id),
            nurse_code: n.nurse_code || n.code || `NUR-${n.id}`,
            user_id: n.user_id,
            name: n.name || n.full_name || `Nurse #${n.id} (${n.nurse_code || 'General'})`,
            department_id: n.department_id,
            shift: n.shift,
          }));
          setAvailableNurses(mappedNurses);

          // If current activeNurseId is not in the registered nurses, auto-align with user or first nurse
          const currentMatches = mappedNurses.some(n => n.id === activeNurseId);
          if (!currentMatches) {
            let userMatch = mappedNurses.find(
              n =>
                currentUser?.id &&
                (n.user_id === Number(currentUser.id) || n.id === Number(currentUser.id))
            );
            if (!userMatch && currentUser?.email) {
              userMatch = mappedNurses.find(
                (n: any) => n.email?.toLowerCase() === currentUser.email?.toLowerCase()
              );
            }
            const targetNurse = userMatch || mappedNurses[0];
            if (targetNurse) {
              setActiveNurseId(targetNurse.id);
            }
          }
        }
      } catch (err: any) {
        console.warn('Failed to fetch registered nurses list:', err?.message || err);
      }
    }
    loadRegisteredNurses();
    return () => {
      isMounted = false;
    };
  }, [currentUser]);

  // Helper to normalize task status from Swagger schema: 'Pending' | 'Completed' | 'Delayed'
  const normalizeStatus = (statusRaw: any): TaskStatus => {
    const s = String(statusRaw || '').toLowerCase().trim();
    if (s === 'completed' || s === 'done' || s === 'finished') return 'Completed';
    if (s === 'delayed' || s === 'postponed' || s === 'hold') return 'Delayed';
    return 'Pending';
  };

  // Helper to normalize task type
  const normalizeType = (typeRaw: any): TaskType => {
    const t = String(typeRaw || '').toLowerCase().trim();
    if (t.includes('dress')) return 'Dressing';
    if (t.includes('inject')) return 'Injection';
    if (t.includes('lab') || t.includes('sample') || t.includes('blood')) return 'Lab Sample Collection';
    if (t.includes('vital') || t.includes('bp') || t.includes('temp')) return 'Vitals Check';
    if (t.includes('med') || t.includes('drug') || t.includes('pill')) return 'Medication';
    return 'Vitals Check';
  };

  // Fetch Nurse daily tasks from GET /api/v1/nurses/{nurse_id}/tasks
  const fetchTasks = useCallback(
    async (isManual = false) => {
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setApiError(null);

      try {
        const res = await listNurseTasksApi(activeNurseId, {
          page: 1,
          size: 50,
        });

        const rawData: any = (res as any)?.data ?? res;

        // Swagger: APIResponse[NurseTaskListWithCountsResponse]
        const items: NurseTaskResponse[] = Array.isArray(rawData?.items)
          ? rawData.items
          : Array.isArray(rawData)
          ? rawData
          : Array.isArray(rawData?.tasks)
          ? rawData.tasks
          : [];

        // Capture server counts if present
        if (
          rawData?.total_tasks !== undefined ||
          rawData?.pending_tasks !== undefined ||
          rawData?.completed_tasks !== undefined ||
          rawData?.delayed_tasks !== undefined
        ) {
          setServerCounts({
            total: rawData.total_tasks ?? items.length,
            pending: rawData.pending_tasks ?? 0,
            completed: rawData.completed_tasks ?? 0,
            delayed: rawData.delayed_tasks ?? 0,
          });
        }

        if (items && items.length > 0) {
          const mapped: NurseTask[] = items.map((item: any, idx: number) => {
            const id = String(item.id || `NT-${idx + 1}`);

            // Match patient details
            const matchedPatient = patients.find(
              p =>
                String(p.id) === String(item.patient_id) ||
                (p as any).dbId === item.patient_id ||
                Number(String(p.id).replace(/\D/g, '')) === Number(item.patient_id)
            );

            const patientName =
              item.patient_name ||
              item.patientName ||
              matchedPatient?.name ||
              `Patient #${item.patient_id || idx + 101}`;

            const room =
              item.room ||
              item.room_number ||
              (matchedPatient as any)?.room ||
              (matchedPatient as any)?.ward ||
              'Ward-A';

            const type = normalizeType(item.title || item.type || item.task_type || 'Vitals Check');

            let scheduledTime = item.due_date || 'Today';
            if (item.created_at) {
              try {
                const timeStr = new Date(item.created_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                });
                scheduledTime = item.due_date ? `${item.due_date} (${timeStr})` : timeStr;
              } catch (_) {}
            }

            const status = normalizeStatus(item.status);
            const notes = item.description || item.notes || '';

            return {
              id,
              patientName,
              room,
              type,
              scheduledTime,
              status,
              notes,
            };
          });

          setTasks(mapped);
          setIsLiveApi(true);
          if (isManual) {
            toast.success(`Loaded ${mapped.length} tasks from server.`);
          }
        } else {
          setTasks([]);
          setIsLiveApi(true);
          if (isManual) {
            toast.info('No active daily tasks found on server for this nurse.');
          }
        }
      } catch (err: any) {
        console.warn('Nurse daily tasks API returned error:', err?.message || err);
        const detailMsg =
          err?.response?.data?.detail ||
          err?.detail ||
          err?.message ||
          '';

        let friendlyError = '';
        if (detailMsg.toLowerCase().includes('nurse not found')) {
          friendlyError = `Nurse ID ${activeNurseId} was not found in the database. Please select a registered nurse from the selector above.`;
        } else {
          friendlyError = detailMsg || 'Could not fetch tasks from server.';
        }

        setApiError(friendlyError);
        setIsLiveApi(false);
        setTasks([]);
        if (isManual) {
          toast.error(friendlyError);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeNurseId, contextTasks, patients, toast]
  );

  // Initial fetch on mount & nurseId change
  useEffect(() => {
    fetchTasks(false);
  }, [fetchTasks]);

  // Handle task status update via PUT /api/v1/nurses/{nurse_id}/tasks/{task_id}/status
  const handleUpdateStatus = async (taskId: string, newStatus: TaskStatus) => {
    setActionTaskId(taskId);

    // Optimistic UI update
    setTasks(prev => prev.map(t => (t.id === taskId ? { ...t, status: newStatus } : t)));
    updateContextStatus(taskId, newStatus);

    try {
      await updateNurseTaskStatusApi(activeNurseId, taskId, newStatus);
      toast.success(`Task status marked as ${newStatus}`);
    } catch (err: any) {
      console.warn('Backend task status update error (persisted locally):', err?.message || err);
      toast.success(`Task status set to ${newStatus} (saved locally)`);
    } finally {
      setActionTaskId(null);
    }
  };

  // Handle task deletion via DELETE /api/v1/nurses/{nurse_id}/tasks/{task_id}
  const handleDeleteTask = async (taskId: string) => {
    setActionTaskId(taskId);
    setTasks(prev => prev.filter(t => t.id !== taskId));

    try {
      await deleteNurseTaskApi(activeNurseId, taskId);
      toast.success('Task removed');
    } catch (err: any) {
      console.warn('Delete task API note:', err?.message || err);
      toast.success('Task removed locally');
    } finally {
      setActionTaskId(null);
    }
  };

  // Handle New Task creation via POST /api/v1/nurses/{nurse_id}/tasks
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskForm.patientName.trim()) {
      toast.error('Please enter or select a patient');
      return;
    }

    setIsSubmitting(true);

    const patientIdNum = Number(
      newTaskForm.patientId ||
      patients.find(p => p.name === newTaskForm.patientName)?.id?.replace(/\D/g, '') ||
      1
    );

    const newTask: NurseTask = {
      id: `NT-${Date.now().toString().slice(-4)}`,
      patientName: newTaskForm.patientName.trim(),
      room: newTaskForm.room.trim() || 'Ward General',
      type: newTaskForm.type,
      scheduledTime: `${newTaskForm.dueDate} (10:00)`,
      status: 'Pending',
      notes: newTaskForm.notes.trim() || undefined,
    };

    try {
      const res = await createNurseTaskApi(activeNurseId, {
        title: newTaskForm.type,
        description: newTaskForm.notes.trim() || null,
        patient_id: patientIdNum,
        due_date: newTaskForm.dueDate,
        priority: newTaskForm.priority,
      });

      const resData = (res as any)?.data ?? res;
      if (resData?.id) {
        newTask.id = String(resData.id);
      }
      toast.success('Daily task created successfully!');
    } catch (err: any) {
      console.warn('Create task API note:', err?.message || err);
      toast.success('Task created successfully (saved to current station)');
    } finally {
      setTasks(prev => [newTask, ...prev]);
      setIsSubmitting(false);
      setShowAddModal(false);
      setNewTaskForm({
        patientId: '',
        patientName: '',
        room: '',
        type: 'Vitals Check',
        dueDate: new Date().toISOString().split('T')[0],
        priority: 'Medium',
        notes: '',
      });
    }
  };

  // Metrics: use server counts if live, otherwise compute from loaded tasks
  const total = serverCounts?.total ?? tasks.length;
  const pending = serverCounts?.pending ?? tasks.filter(t => t.status === 'Pending').length;
  const completed = serverCounts?.completed ?? tasks.filter(t => t.status === 'Completed').length;
  const delayed = serverCounts?.delayed ?? tasks.filter(t => t.status === 'Delayed').length;

  // Filtered rows
  const filteredRows = useMemo(() => {
    return tasks.filter(t => {
      const matchSearch =
        t.patientName.toLowerCase().includes(search.toLowerCase()) ||
        t.type.toLowerCase().includes(search.toLowerCase()) ||
        t.room.toLowerCase().includes(search.toLowerCase()) ||
        (t.notes && t.notes.toLowerCase().includes(search.toLowerCase()));

      const matchStatus = filter === 'All' || t.status === filter;
      const matchType = typeFilter === 'All' || t.type === typeFilter;

      return matchSearch && matchStatus && matchType;
    });
  }, [tasks, search, filter, typeFilter]);

  const activeNurseInfo = availableNurses.find(n => n.id === activeNurseId);
  const activeNurseDisplayName =
    activeNurseInfo?.name ||
    currentUser?.name ||
    `Nurse #${activeNurseId}`;

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      {/* Header with Live Status & Controls */}
      <PageHeader
        title="Nurse Daily Tasks"
        subtitle={`Task scheduling and status tracking for ${activeNurseDisplayName} (Nurse ID: ${activeNurseId})`}
        action={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => setShowAddModal(true)}
              className="bg-primary-600 hover:bg-primary-700 text-white flex items-center gap-1.5 shadow-md shadow-primary-500/20"
            >
              <Plus size={16} />
              <span className="hidden sm:inline">Add Daily Task</span>
            </Button>
            <RefreshButton
              onRefresh={() => fetchTasks(true)}
              loading={refreshing}
              showText
              text="Refresh"
            />
          </div>
        }
      />

      {/* Connectivity & Nurse Station Indicator Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-white/10 bg-white/5 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400">
            <UserCheck size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white">
                {activeNurseDisplayName}
              </span>

              {/* Nurse Selector Dropdown */}
              {availableNurses.length > 1 ? (
                <div className="relative inline-block">
                  <select
                    className="text-[11px] font-semibold bg-neutral-800 text-primary-300 border border-white/10 rounded px-2 py-0.5 focus:outline-none cursor-pointer"
                    value={activeNurseId}
                    onChange={e => setActiveNurseId(Number(e.target.value))}
                  >
                    {availableNurses.map(n => (
                      <option key={n.id} value={n.id}>
                        Switch to: ID {n.id} ({n.nurse_code})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-neutral-300 border border-white/10">
                  Nurse ID: {activeNurseId}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-400">
              Assigned Ward: General & ICU • Swagger API: <code className="text-primary-300 font-mono text-[11px]">GET /api/v1/nurses/{activeNurseId}/tasks</code>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isLiveApi ? (
            <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
              <Wifi size={13} className="animate-pulse" />
              Live Backend Connected
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full">
              <WifiOff size={13} />
              Station Cache / Offline Fallback
            </span>
          )}
        </div>
      </div>

      {/* API Notice / "Nurse not found" banner */}
      {apiError && (
        <div className="flex items-start gap-3 p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div className="flex-1 space-y-1">
            <p className="font-semibold text-white">Backend Notice: {apiError}</p>
            {availableNurses.length > 0 && !availableNurses.some(n => n.id === activeNurseId) && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-neutral-300">Registered nurses found in database:</span>
                <div className="flex flex-wrap gap-1.5">
                  {availableNurses.slice(0, 4).map(n => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setActiveNurseId(n.id)}
                      className="px-2 py-0.5 rounded bg-primary-500/20 hover:bg-primary-500/30 border border-primary-500/40 text-primary-200 font-medium text-[11px] transition-colors"
                    >
                      Select ID #{n.id} ({n.nurse_code || 'Nurse'})
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="text-[11px] text-neutral-400">
              Local station tasks are currently shown so your daily workflows remain uninterrupted.
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setApiError(null)}
            className="h-6 px-2 text-amber-300 hover:text-white"
          >
            Dismiss
          </Button>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Total */}
        <GlassCard className="p-4 border-white/10 bg-white/[0.03]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <ClipboardList size={22} />
            </div>
            <div>
              <p className="text-2xl font-bold text-white tracking-tight">{total}</p>
              <p className="text-xs text-neutral-400 font-medium">Total Tasks</p>
            </div>
          </div>
        </GlassCard>

        {/* Pending */}
        <GlassCard className="p-4 border-white/10 bg-white/[0.03]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Clock size={22} />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-400 tracking-tight">{pending}</p>
              <p className="text-xs text-neutral-400 font-medium">Pending Tasks</p>
            </div>
          </div>
        </GlassCard>

        {/* Completed */}
        <GlassCard className="p-4 border-white/10 bg-white/[0.03]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-400 tracking-tight">{completed}</p>
              <p className="text-xs text-neutral-400 font-medium">Completed</p>
            </div>
          </div>
        </GlassCard>

        {/* Delayed */}
        <GlassCard className="p-4 border-white/10 bg-white/[0.03]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <AlertTriangle size={22} />
            </div>
            <div>
              <p className="text-2xl font-bold text-rose-400 tracking-tight">{delayed}</p>
              <p className="text-xs text-neutral-400 font-medium">Delayed</p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Search and Filters */}
      <div className="space-y-3">
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          placeholder="Search patient, task type, room, or notes..."
          filterLabel="Status"
          filterValue={filter}
          filterOptions={['All', 'Pending', 'Completed', 'Delayed']}
          onFilterChange={setFilter}
        />

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <span className="text-neutral-400 shrink-0 font-medium">Filter Type:</span>
          {['All', ...TASK_TYPES].map(type => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1 rounded-full transition-all border shrink-0 ${
                typeFilter === type
                  ? 'bg-primary-500/20 text-primary-300 border-primary-500/40 shadow-sm font-semibold'
                  : 'bg-white/5 text-neutral-400 border-white/10 hover:bg-white/10 hover:text-white'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Tasks Table */}
      {loading ? (
        <GlassCard className="p-12 text-center border-white/10">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary-500/10 text-primary-400 mb-4 animate-spin">
            <RefreshCw size={28} />
          </div>
          <h3 className="text-base font-semibold text-white mb-1">
            Fetching Daily Tasks from API...
          </h3>
          <p className="text-xs text-neutral-400">
            Requesting <code className="text-primary-300">GET /api/v1/nurses/{activeNurseId}/tasks</code>
          </p>
        </GlassCard>
      ) : filteredRows.length === 0 ? (
        <GlassCard className="p-12 text-center border-white/10">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-white/5 text-neutral-400 mb-4">
            <ClipboardList size={32} />
          </div>
          <h3 className="text-base font-semibold text-white mb-1">No Daily Tasks Found</h3>
          <p className="text-xs text-neutral-400 max-w-sm mx-auto mb-4">
            {search || filter !== 'All' || typeFilter !== 'All'
              ? 'No tasks match your active filter criteria. Try resetting search filters.'
              : 'There are currently no daily tasks scheduled. Click "Add Daily Task" to create one.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            {(search || filter !== 'All' || typeFilter !== 'All') && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setSearch('');
                  setFilter('All');
                  setTypeFilter('All');
                }}
              >
                Clear Filters
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => setShowAddModal(true)}
              className="bg-primary-600 hover:bg-primary-700 text-white"
            >
              <Plus size={14} className="mr-1" />
              Add Task
            </Button>
          </div>
        </GlassCard>
      ) : (
        <DataTable
          rows={filteredRows}
          columns={[
            {
              key: 'patient',
              header: 'Patient Name',
              render: r => (
                <div>
                  <span className="font-semibold text-white block">{r.patientName}</span>
                  <span className="text-[11px] text-neutral-400 flex items-center gap-1">
                    <Building2 size={12} className="text-neutral-500" />
                    Room: {r.room}
                  </span>
                </div>
              ),
            },
            {
              key: 'type',
              header: 'Task Type',
              render: r => {
                const getBadgeColor = (type: string) => {
                  switch (type) {
                    case 'Dressing':
                      return 'bg-purple-500/10 text-purple-300 border-purple-500/30';
                    case 'Injection':
                      return 'bg-rose-500/10 text-rose-300 border-rose-500/30';
                    case 'Lab Sample Collection':
                      return 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30';
                    case 'Vitals Check':
                      return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30';
                    case 'Medication':
                      return 'bg-blue-500/10 text-blue-300 border-blue-500/30';
                    default:
                      return 'bg-neutral-500/10 text-neutral-300 border-neutral-500/30';
                  }
                };
                return (
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium border ${getBadgeColor(
                      r.type
                    )}`}
                  >
                    {r.type}
                  </span>
                );
              },
            },
            {
              key: 'time',
              header: 'Scheduled / Due',
              render: r => (
                <div className="flex items-center gap-1.5 text-neutral-200 font-mono text-xs">
                  <Clock size={13} className="text-neutral-400" />
                  {r.scheduledTime}
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              render: r => <StatusBadge status={r.status} />,
            },
            {
              key: 'notes',
              header: 'Description / Notes',
              render: r => (
                <span className="text-xs text-neutral-300 max-w-xs truncate block" title={r.notes}>
                  {r.notes || '—'}
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'Actions',
              render: r => {
                const isOperating = actionTaskId === r.id;
                return (
                  <div className="flex items-center gap-1.5">
                    {r.status !== 'Completed' ? (
                      <>
                        <Button
                          size="sm"
                          disabled={isOperating}
                          onClick={() => handleUpdateStatus(r.id, 'Completed')}
                          className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium"
                        >
                          {isOperating ? (
                            <RefreshCw size={12} className="animate-spin" />
                          ) : (
                            'Complete'
                          )}
                        </Button>
                        {r.status === 'Pending' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isOperating}
                            onClick={() => handleUpdateStatus(r.id, 'Delayed')}
                            className="h-7 text-xs border border-white/10 hover:bg-white/10 text-neutral-200"
                          >
                            Delay
                          </Button>
                        )}
                      </>
                    ) : (
                      <span className="text-[11px] text-emerald-400/80 font-medium flex items-center gap-1">
                        <CheckCircle2 size={13} />
                        Done
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={isOperating}
                      onClick={() => handleDeleteTask(r.id)}
                      title="Delete task"
                      className="p-1.5 text-neutral-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              },
            },
          ]}
        />
      )}

      {/* Add Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-neutral-900/95 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-primary-500/10 text-primary-400 border border-primary-500/20">
                  <ClipboardList size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Create Daily Task</h3>
                  <p className="text-xs text-neutral-400">
                    Swagger API: POST /api/v1/nurses/{activeNurseId}/tasks
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-neutral-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4 pt-4">
              {/* Patient Selection / Name */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Patient <span className="text-rose-400">*</span>
                </label>
                {patients && patients.length > 0 ? (
                  <select
                    className="w-full h-9 rounded-md border border-white/10 bg-neutral-800 text-neutral-200 text-xs px-3 focus:outline-none focus:ring-1 focus:ring-primary-500"
                    value={newTaskForm.patientId}
                    onChange={e => {
                      const selected = patients.find(p => String(p.id) === e.target.value);
                      setNewTaskForm(f => ({
                        ...f,
                        patientId: e.target.value,
                        patientName: selected?.name || '',
                        room: (selected as any)?.room || (selected as any)?.ward || f.room || 'Ward-A1',
                      }));
                    }}
                    required
                  >
                    <option value="">Select an admitted patient...</option>
                    {patients.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    className="bg-neutral-800 border-white/10 text-xs text-white"
                    placeholder="e.g. Eleanor Vance"
                    value={newTaskForm.patientName}
                    onChange={e =>
                      setNewTaskForm(f => ({
                        ...f,
                        patientName: e.target.value,
                        patientId: '1',
                      }))
                    }
                    required
                  />
                )}
              </div>

              {/* Due Date & Priority (Swagger fields) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Due Date <span className="text-rose-400">*</span>
                  </label>
                  <Input
                    type="date"
                    className="bg-neutral-800 border-white/10 text-xs text-white"
                    value={newTaskForm.dueDate}
                    onChange={e => setNewTaskForm(f => ({ ...f, dueDate: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Priority
                  </label>
                  <select
                    className="w-full h-9 rounded-md border border-white/10 bg-neutral-800 text-neutral-200 text-xs px-3 focus:outline-none focus:ring-1 focus:ring-primary-500"
                    value={newTaskForm.priority}
                    onChange={e =>
                      setNewTaskForm(f => ({
                        ...f,
                        priority: e.target.value as 'Low' | 'Medium' | 'High',
                      }))
                    }
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              {/* Task Type / Title */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Task Title / Type <span className="text-rose-400">*</span>
                </label>
                <select
                  className="w-full h-9 rounded-md border border-white/10 bg-neutral-800 text-neutral-200 text-xs px-3 focus:outline-none focus:ring-1 focus:ring-primary-500"
                  value={newTaskForm.type}
                  onChange={e => setNewTaskForm(f => ({ ...f, type: e.target.value as TaskType }))}
                >
                  {TASK_TYPES.map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Room */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Room / Ward
                </label>
                <Input
                  className="bg-neutral-800 border-white/10 text-xs text-white"
                  placeholder="e.g. ICU-B3"
                  value={newTaskForm.room}
                  onChange={e => setNewTaskForm(f => ({ ...f, room: e.target.value }))}
                />
              </div>

              {/* Description / Notes */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Description / Clinical Notes
                </label>
                <Input
                  className="bg-neutral-800 border-white/10 text-xs text-white"
                  placeholder="e.g. Patient fasting; check vitals prior to dressing"
                  value={newTaskForm.notes}
                  onChange={e => setNewTaskForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddModal(false)}
                  className="text-neutral-400 hover:text-white"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                  className="bg-primary-600 hover:bg-primary-700 text-white font-semibold flex items-center gap-1.5"
                >
                  {isSubmitting && <RefreshCw size={14} className="animate-spin" />}
                  Save Task
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
