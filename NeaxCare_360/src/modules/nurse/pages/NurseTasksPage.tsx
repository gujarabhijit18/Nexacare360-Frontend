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
  listNursePatientsApi,
  listPatientsApi,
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
  } = useApp();

  const { toast } = useToast();

  // Registered nurses from backend API
  const [availableNurses, setAvailableNurses] = useState<RegisteredNurse[]>([]);

  // Patients strictly fetched from backend
  const [backendPatients, setBackendPatients] = useState<any[]>([]);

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

  // Load backend patients for patient name resolution & task creation
  useEffect(() => {
    let isMounted = true;
    async function loadBackendPatients() {
      try {
        const [nursePatRes, hospitalPatRes] = await Promise.allSettled([
          listNursePatientsApi(activeNurseId, { page: 1, size: 100 }),
          listPatientsApi({ page: 1, size: 100 }),
        ]);

        const patMap = new Map<string, any>();

        if (nursePatRes.status === 'fulfilled') {
          const raw: any = (nursePatRes.value as any)?.data ?? nursePatRes.value;
          const items: any[] = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
          items.forEach(p => {
            const id = String(p.id || p.dbId);
            if (id) patMap.set(id, p);
          });
        }

        if (hospitalPatRes.status === 'fulfilled') {
          const raw: any = (hospitalPatRes.value as any)?.data ?? hospitalPatRes.value;
          const items: any[] = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
          items.forEach(p => {
            const id = String(p.id || p.dbId);
            if (id && !patMap.has(id)) patMap.set(id, p);
          });
        }

        if (isMounted) {
          setBackendPatients(Array.from(patMap.values()));
        }
      } catch (err: any) {
        console.warn('Failed to fetch backend patients:', err?.message || err);
      }
    }
    loadBackendPatients();
    return () => {
      isMounted = false;
    };
  }, [activeNurseId]);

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
        const dataObj: any = rawData?.data ?? rawData;

        // Swagger: APIResponse[NurseTaskListWithCountsResponse]
        const items: NurseTaskResponse[] = Array.isArray(dataObj?.items)
          ? dataObj.items
          : Array.isArray(rawData?.items)
          ? rawData.items
          : Array.isArray(dataObj)
          ? dataObj
          : Array.isArray(rawData)
          ? rawData
          : Array.isArray(rawData?.tasks)
          ? rawData.tasks
          : [];

        // Capture server counts if present
        if (
          dataObj?.total_tasks !== undefined ||
          dataObj?.pending_tasks !== undefined ||
          dataObj?.completed_tasks !== undefined ||
          dataObj?.delayed_tasks !== undefined
        ) {
          setServerCounts({
            total: dataObj.total_tasks ?? items.length,
            pending: dataObj.pending_tasks ?? 0,
            completed: dataObj.completed_tasks ?? 0,
            delayed: dataObj.delayed_tasks ?? 0,
          });
        } else {
          setServerCounts({
            total: items.length,
            pending: items.filter((it: any) => normalizeStatus(it.status) === 'Pending').length,
            completed: items.filter((it: any) => normalizeStatus(it.status) === 'Completed').length,
            delayed: items.filter((it: any) => normalizeStatus(it.status) === 'Delayed').length,
          });
        }

        if (items && items.length > 0) {
          const mapped: NurseTask[] = items.map((item: any, idx: number) => {
            const id = String(item.id || `NT-${idx + 1}`);

            // Match patient details strictly from backend patients
            const matchedPatient = backendPatients.find(
              p =>
                String(p.id) === String(item.patient_id) ||
                String((p as any).dbId) === String(item.patient_id)
            );

            const matchedName = matchedPatient
              ? `${matchedPatient.first_name || ''} ${matchedPatient.last_name || ''}`.trim() || matchedPatient.name
              : '';

            const patientName =
              item.patient_name ||
              item.patientName ||
              matchedName ||
              (item.patient_id ? `Patient #${item.patient_id}` : 'General Patient');

            const room =
              item.room ||
              item.room_number ||
              matchedPatient?.bed_allocation?.bed_number ||
              matchedPatient?.room ||
              matchedPatient?.ward ||
              '—';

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
          // Strictly show zero tasks if server returns empty list (no hardcoded fallbacks)
          setTasks([]);
          setIsLiveApi(true);
          if (isManual) {
            toast.info('0 daily tasks currently scheduled on server.');
          }
        }
      } catch (err: any) {
        console.warn('Nurse daily tasks API error:', err?.message || err);
        setIsLiveApi(false);
        setTasks([]);
        setApiError(err?.message || 'Failed to fetch tasks from server');
        if (isManual) {
          toast.error('Failed to connect to backend server for nurse tasks.');
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeNurseId, backendPatients, toast]
  );

  // Initial fetch on mount & nurseId change
  useEffect(() => {
    fetchTasks(false);
  }, [fetchTasks]);

  // Handle task status update via PUT /api/v1/nurses/{nurse_id}/tasks/{task_id}/status
  const handleUpdateStatus = async (taskId: string, newStatus: TaskStatus) => {
    setActionTaskId(taskId);
    try {
      await updateNurseTaskStatusApi(activeNurseId, taskId, newStatus);
      toast.success(`Task status marked as ${newStatus}`);
      await fetchTasks(false);
    } catch (err: any) {
      console.warn('Backend task status update error:', err?.message || err);
      toast.error('Failed to update task status on backend');
    } finally {
      setActionTaskId(null);
    }
  };

  // Handle task deletion via DELETE /api/v1/nurses/{nurse_id}/tasks/{task_id}
  const handleDeleteTask = async (taskId: string) => {
    setActionTaskId(taskId);
    try {
      await deleteNurseTaskApi(activeNurseId, taskId);
      toast.success('Task removed from server');
      await fetchTasks(false);
    } catch (err: any) {
      console.warn('Delete task API error:', err?.message || err);
      toast.error('Failed to delete task from backend');
    } finally {
      setActionTaskId(null);
    }
  };

  // Handle New Task creation via POST /api/v1/nurses/{nurse_id}/tasks
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskForm.patientName.trim()) {
      toast.error('Please select or enter a patient');
      return;
    }

    setIsSubmitting(true);

    const patientIdNum = Number(
      newTaskForm.patientId ||
      backendPatients.find(p => {
        const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name;
        return name === newTaskForm.patientName;
      })?.id ||
      1
    );

    try {
      await createNurseTaskApi(activeNurseId, {
        title: newTaskForm.type,
        description: newTaskForm.notes.trim() || null,
        patient_id: patientIdNum,
        due_date: newTaskForm.dueDate,
        priority: newTaskForm.priority,
      });

      toast.success('Daily task created on server successfully!');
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
      await fetchTasks(false);
    } catch (err: any) {
      console.warn('Create task API error:', err?.message || err);
      toast.error(err?.response?.data?.message || err?.message || 'Failed to create task on server');
    } finally {
      setIsSubmitting(false);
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
      className="min-h-full space-y-6 text-neutral-900 p-4 md:p-6"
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

      {/* Nurse Station Indicator Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-neutral-200/80 bg-white shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary-50 border border-primary-200 flex items-center justify-center text-primary-600">
            <UserCheck size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-neutral-900">
                {activeNurseDisplayName}
              </span>

              {/* Nurse Selector Dropdown */}
              {availableNurses.length > 1 ? (
                <div className="relative inline-block">
                  <select
                    className="text-[11px] font-semibold bg-neutral-50 text-primary-700 border border-neutral-200 rounded px-2 py-0.5 focus:outline-none cursor-pointer"
                    value={activeNurseId}
                    onChange={e => setActiveNurseId(Number(e.target.value))}
                  >
                    {availableNurses.map(n => (
                      <option key={n.id} value={n.id}>
                        {n.name} (ID: {n.id})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 border border-primary-200 font-mono">
                  Nurse ID: {activeNurseId}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 font-medium">
              {activeNurseInfo?.shift ? `Shift: ${activeNurseInfo.shift} • Active Duty Schedule` : 'Active Duty Schedule'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isLiveApi ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Server Connected
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 bg-neutral-100 border border-neutral-200 px-3 py-1 rounded-full">
              <WifiOff size={13} className="text-neutral-500" />
              Backend Offline
            </span>
          )}
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Total */}
        <div className="p-4 rounded-xl border border-neutral-200/80 bg-white shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
              <ClipboardList size={22} />
            </div>
            <div>
              <p className="text-2xl font-bold text-neutral-900 tracking-tight">{total}</p>
              <p className="text-xs text-neutral-500 font-medium">Total Tasks</p>
            </div>
          </div>
        </div>

        {/* Pending */}
        <div className="p-4 rounded-xl border border-neutral-200/80 bg-white shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
              <Clock size={22} />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-600 tracking-tight">{pending}</p>
              <p className="text-xs text-neutral-500 font-medium">Pending Tasks</p>
            </div>
          </div>
        </div>

        {/* Completed */}
        <div className="p-4 rounded-xl border border-neutral-200/80 bg-white shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
              <CheckCircle2 size={22} />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600 tracking-tight">{completed}</p>
              <p className="text-xs text-neutral-500 font-medium">Completed</p>
            </div>
          </div>
        </div>

        {/* Delayed */}
        <div className="p-4 rounded-xl border border-neutral-200/80 bg-white shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200">
              <AlertTriangle size={22} />
            </div>
            <div>
              <p className="text-2xl font-bold text-rose-600 tracking-tight">{delayed}</p>
              <p className="text-xs text-neutral-500 font-medium">Delayed</p>
            </div>
          </div>
        </div>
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
          <span className="text-neutral-500 shrink-0 font-medium">Filter Type:</span>
          {['All', ...TASK_TYPES].map(type => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1 rounded-full transition-all border shrink-0 text-xs ${
                typeFilter === type
                  ? 'bg-primary-600 text-white border-primary-600 shadow-xs font-semibold'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50 hover:text-neutral-900 font-medium'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Tasks Table */}
      {loading ? (
        <div className="p-12 text-center rounded-2xl border border-neutral-200 bg-white shadow-xs">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary-50 text-primary-600 mb-4 animate-spin">
            <RefreshCw size={28} />
          </div>
          <h3 className="text-base font-bold text-neutral-900 mb-1">
            Loading Daily Tasks...
          </h3>
          <p className="text-xs text-neutral-500">
            Fetching nurse duty schedule
          </p>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-neutral-200 bg-white shadow-xs">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-neutral-100 text-neutral-500 mb-4">
            <ClipboardList size={32} />
          </div>
          <h3 className="text-base font-bold text-neutral-900 mb-1">No Daily Tasks Found</h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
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
              className="bg-primary-600 hover:bg-primary-700 text-white font-medium"
            >
              <Plus size={14} className="mr-1" />
              Add Task
            </Button>
          </div>
        </div>
      ) : (
        <DataTable
          rows={filteredRows}
          columns={[
            {
              key: 'patient',
              header: 'Patient Name',
              render: r => (
                <div>
                  <span className="font-bold text-neutral-900 block text-xs">{r.patientName}</span>
                  <span className="text-[11px] text-neutral-500 flex items-center gap-1 font-medium mt-0.5">
                    <Building2 size={12} className="text-neutral-400" />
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
                      return 'bg-purple-50 text-purple-700 border-purple-200';
                    case 'Injection':
                      return 'bg-rose-50 text-rose-700 border-rose-200';
                    case 'Lab Sample Collection':
                      return 'bg-cyan-50 text-cyan-700 border-cyan-200';
                    case 'Vitals Check':
                      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    case 'Medication':
                      return 'bg-blue-50 text-blue-700 border-blue-200';
                    default:
                      return 'bg-neutral-100 text-neutral-700 border-neutral-200';
                  }
                };
                return (
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold border ${getBadgeColor(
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
                <div className="flex items-center gap-1.5 text-neutral-700 font-mono text-xs">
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
                <span className="text-xs text-neutral-600 max-w-xs truncate block" title={r.notes}>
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
                          className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs"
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
                            className="h-7 text-xs border border-neutral-300 hover:bg-neutral-100 text-neutral-700 bg-white"
                          >
                            Delay
                          </Button>
                        )}
                      </>
                    ) : (
                      <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle2 size={13} />
                        Done
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={isOperating}
                      onClick={() => handleDeleteTask(r.id)}
                      title="Delete task"
                      className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-primary-50 text-primary-600 border border-primary-200">
                  <ClipboardList size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900">Create Daily Task</h3>
                  <p className="text-xs text-neutral-500">
                    Assign a new nursing duty or medication schedule
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-neutral-400 hover:text-neutral-700 p-1 rounded-lg hover:bg-neutral-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4 pt-4">
              {/* Patient Selection / Name */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Patient <span className="text-rose-500">*</span>
                </label>
                {backendPatients && backendPatients.length > 0 ? (
                  <select
                    className="w-full h-9 rounded-md border border-neutral-300 bg-white text-neutral-900 text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    value={newTaskForm.patientId}
                    onChange={e => {
                      const selected = backendPatients.find(p => String(p.id || p.dbId) === e.target.value);
                      const patName = selected ? `${selected.first_name || ''} ${selected.last_name || ''}`.trim() || selected.name : '';
                      setNewTaskForm(f => ({
                        ...f,
                        patientId: e.target.value,
                        patientName: patName,
                        room: selected?.bed_allocation?.bed_number || selected?.room || selected?.ward || f.room || '—',
                      }));
                    }}
                    required
                  >
                    <option value="">Select a patient from backend...</option>
                    {backendPatients.map(p => {
                      const id = p.id || p.dbId;
                      const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${id}`;
                      const code = p.patient_code || `P-${id}`;
                      return (
                        <option key={id} value={String(id)}>
                          {name} ({code})
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <Input
                    className="bg-white border-neutral-300 text-xs text-neutral-900 focus:ring-2 focus:ring-primary-500"
                    placeholder="Enter patient name..."
                    value={newTaskForm.patientName}
                    onChange={e =>
                      setNewTaskForm(f => ({
                        ...f,
                        patientName: e.target.value,
                        patientId: f.patientId || '1',
                      }))
                    }
                    required
                  />
                )}
              </div>

              {/* Due Date & Priority (Swagger fields) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Due Date <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="date"
                    className="bg-white border-neutral-300 text-xs text-neutral-900 focus:ring-2 focus:ring-primary-500"
                    value={newTaskForm.dueDate}
                    onChange={e => setNewTaskForm(f => ({ ...f, dueDate: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Priority
                  </label>
                  <select
                    className="w-full h-9 rounded-md border border-neutral-300 bg-white text-neutral-900 text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Task Title / Type <span className="text-rose-500">*</span>
                </label>
                <select
                  className="w-full h-9 rounded-md border border-neutral-300 bg-white text-neutral-900 text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Room / Ward
                </label>
                <Input
                  className="bg-white border-neutral-300 text-xs text-neutral-900 focus:ring-2 focus:ring-primary-500"
                  placeholder="Enter room or ward (optional)..."
                  value={newTaskForm.room}
                  onChange={e => setNewTaskForm(f => ({ ...f, room: e.target.value }))}
                />
              </div>

              {/* Description / Notes */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Description / Clinical Notes
                </label>
                <Input
                  className="bg-white border-neutral-300 text-xs text-neutral-900 focus:ring-2 focus:ring-primary-500"
                  placeholder="Enter clinical notes or instructions..."
                  value={newTaskForm.notes}
                  onChange={e => setNewTaskForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddModal(false)}
                  className="text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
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
