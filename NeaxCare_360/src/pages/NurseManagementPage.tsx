import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  HeartHandshake,
  Loader2,
  Pencil,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Pagination } from '@/components/ui/Pagination';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { StatCard } from '@/components/cards/StatCard';
import { ExpandableText } from '@/components/ui/expandable-text';
import { AssignPatientToNurseModal } from '@/components/patients/AssignPatientToNurseModal';
import {
  createNurseTaskApi,
  deleteNurseTaskApi,
  getApiErrorMessage,
  listAllNurseTasksApi,
  listNurseTasksApi,
  listNursesApi,
  listPatientsApi,
  listStaffApi,
  updateNurseTaskStatusApi,
  type Patient,
} from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  Sheet,
  SheetBody,
  SheetCloseButton,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';

const NURSE_TASK_TYPES = [
  'Vitals Check',
  'Medication',
  'Dressing',
  'Lab Sample Collection',
  'Monitor Patient',
  'Monitor IV',
] as const;

type TaskStatusFilter = 'All' | 'Pending' | 'In Progress' | 'Completed';
type TaskPriority = 'Low' | 'Medium' | 'High';

type NurseOption = {
  id: number;
  name: string;
  nurse_code?: string | null;
  status: number;
};

type AdminNurseTask = {
  id: number;
  nurseId: number | null;
  title: string;
  description: string;
  nurseName: string;
  patientName: string;
  patientId: number | null;
  priority: string;
  dueDate: string;
  status: string;
};

function asRecord(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
}

function unwrapList<T>(res: unknown): T[] {
  const data = asRecord(asRecord(res).data ?? res);
  if (Array.isArray(data.items)) return data.items as T[];
  if (Array.isArray(data.data)) return data.data as T[];
  if (Array.isArray(res)) return res as T[];
  return [];
}

function unwrapPaginated(res: unknown) {
  const data = asRecord(asRecord(res).data ?? res);
  const items = unwrapList<Record<string, any>>(res);
  const total = Number(data.total ?? data.total_tasks ?? items.length) || items.length;
  const size = Number(data.size ?? 20) || 20;
  const page = Number(data.page ?? 1) || 1;
  const pages = Number(data.pages ?? Math.max(1, Math.ceil(total / size))) || 1;
  return { items, total, size, page, pages };
}

function patientDisplayName(p: Patient | undefined, fallbackId?: number | null) {
  if (!p) return fallbackId ? `Patient #${fallbackId}` : '—';
  return (
    `${p.first_name || ''} ${p.last_name || ''}`.trim() ||
    p.full_name ||
    p.name ||
    `Patient #${p.id}`
  );
}

function patientLabel(p: Patient) {
  const code = p.patient_code ? ` · ${p.patient_code}` : '';
  return `${patientDisplayName(p)} (ID #${p.id}${code})`;
}

function nurseLabel(n: NurseOption) {
  const code = n.nurse_code ? ` [${n.nurse_code}]` : '';
  return `${n.name}${code} (ID #${n.id})`;
}

function isNurseRole(role?: string | null) {
  return (role || '').trim().toLowerCase() === 'nurse';
}

function isActiveStatus(value: unknown) {
  if (value === 1 || value === true || value === '1') return true;
  const text = String(value ?? '').trim().toLowerCase();
  return text === 'active' || text === 'enabled';
}

function normalizeNurse(raw: Record<string, any>): NurseOption | null {
  const id = Number(raw.id ?? raw.nurse_id);
  if (!Number.isFinite(id) || id <= 0) return null;
  const name =
    String(raw.name || raw.full_name || raw.user?.full_name || '').trim() || `Nurse #${id}`;
  const statusRaw = raw.status ?? raw.user?.status ?? raw.is_active;
  return {
    id,
    name,
    nurse_code: raw.nurse_code || raw.staff_code || null,
    status: isActiveStatus(statusRaw) || statusRaw == null ? 1 : 0,
  };
}

function formatDueDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    const dateOnly = String(value).slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
      const [y, m, d] = dateOnly.split('-').map(Number);
      return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
    return value;
  }
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function normalizeTaskStatus(raw?: string | null) {
  const value = String(raw || 'Pending').trim();
  const lower = value.toLowerCase();
  if (lower.includes('complete')) return 'Completed';
  if (lower.includes('progress') || lower.includes('delay') || lower.includes('active')) return 'In Progress';
  return 'Pending';
}

function mapApiTask(
  item: Record<string, any>,
  nurses: NurseOption[],
  patients: Patient[]
): AdminNurseTask | null {
  const id = Number(item.id ?? item.task_id);
  if (!Number.isFinite(id) || id <= 0) return null;
  const nurseId = Number(item.nurse_id ?? item.assigned_nurse_id ?? item.nurseId);
  const patientId = Number(item.patient_id ?? item.patientId);
  const nurseMatch = Number.isFinite(nurseId)
    ? nurses.find((n) => n.id === nurseId)
    : undefined;
  const patientMatch = Number.isFinite(patientId)
    ? patients.find((p) => p.id === patientId)
    : undefined;
  const nurseName =
    item.nurse_name ||
    item.assigned_nurse ||
    item.nurse?.full_name ||
    item.nurse?.name ||
    nurseMatch?.name ||
    (Number.isFinite(nurseId) ? `Nurse #${nurseId}` : '—');
  return {
    id,
    nurseId: Number.isFinite(nurseId) && nurseId > 0 ? nurseId : nurseMatch?.id ?? null,
    title: String(item.title || item.task_type || item.type || 'Nursing Task').trim(),
    description: String(item.description || item.notes || '').trim(),
    nurseName,
    patientName:
      item.patient_name ||
      item.patient_full_name ||
      item.patient?.full_name ||
      patientDisplayName(patientMatch, Number.isFinite(patientId) ? patientId : null),
    patientId: Number.isFinite(patientId) && patientId > 0 ? patientId : null,
    priority: String(item.priority || 'Medium'),
    dueDate: String(item.due_date || item.scheduled_at || item.created_at || ''),
    status: normalizeTaskStatus(item.status),
  };
}

function priorityClass(priority: string) {
  const value = priority.toLowerCase();
  if (value.includes('high')) return 'bg-rose-50 text-rose-600 border-rose-200';
  if (value.includes('low')) return 'bg-sky-50 text-sky-600 border-sky-200';
  return 'bg-amber-50 text-amber-700 border-amber-200';
}

function statusClass(status: string) {
  if (status === 'Completed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (status === 'In Progress') return 'bg-blue-50 text-blue-700 border-blue-200';
  return 'bg-orange-50 text-orange-700 border-orange-200';
}

export function NurseManagementPage() {
  const { toast } = useToast();
  const [nurses, setNurses] = useState<NurseOption[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [taskSubmitting, setTaskSubmitting] = useState(false);
  const [taskErrors, setTaskErrors] = useState<Record<string, string>>({});
  const [taskForm, setTaskForm] = useState({
    nurseId: '',
    patientId: '',
    title: 'Vitals Check' as (typeof NURSE_TASK_TYPES)[number] | string,
    description: '',
    dueDate: new Date().toISOString().split('T')[0],
    priority: 'Medium' as TaskPriority,
  });

  const [tasks, setTasks] = useState<AdminNurseTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [taskSearch, setTaskSearch] = useState('');
  const [debouncedTaskSearch, setDebouncedTaskSearch] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<TaskStatusFilter>('All');
  const [taskPagination, setTaskPagination] = useState({
    page: 1,
    size: 10,
    total: 0,
    pages: 1,
  });
  const [deleteTask, setDeleteTask] = useState<AdminNurseTask | null>(null);
  const [deletingTask, setDeletingTask] = useState(false);
  const [editTask, setEditTask] = useState<AdminNurseTask | null>(null);
  const [editStatus, setEditStatus] = useState<'Pending' | 'Completed' | 'Delayed'>('Pending');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [nursesRes, patientsRes, staffRes] = await Promise.allSettled([
        listNursesApi({ page: 1, size: 200 }),
        listPatientsApi({ page: 1, size: 200 }),
        listStaffApi({ page: 1, size: 200, role_name: 'Nurse' } as any),
      ]);

      if (nursesRes.status === 'rejected' && staffRes.status === 'rejected') {
        throw nursesRes.reason;
      }

      const nurseRows = (nursesRes.status === 'fulfilled' ? unwrapList<Record<string, any>>(nursesRes.value) : [])
        .map(normalizeNurse)
        .filter((n): n is NurseOption => n != null);

      const staffItems = staffRes.status === 'fulfilled' ? unwrapList<Record<string, any>>(staffRes.value) : [];
      const nurseStaff = staffItems.filter((s) => isNurseRole(s.role_name) || !s.role_name);
      const byEmail = new Map<string, Record<string, any>>();
      const byCode = new Map<string, Record<string, any>>();
      for (const s of nurseStaff) {
        const email = String(s.email || '').trim().toLowerCase();
        if (email) byEmail.set(email, s);
        const code = String(s.staff_code || s.nurse_code || '').trim().toUpperCase();
        if (code) byCode.set(code, s);
      }

      const mergedNurses: NurseOption[] =
        nurseRows.length > 0
          ? nurseRows.map((nurse) => {
              const staff =
                byCode.get(String(nurse.nurse_code || '').trim().toUpperCase()) ||
                byEmail.get(String((nurse as any).email || '').trim().toLowerCase());
              if (!staff) return nurse;
              return {
                ...nurse,
                status: isActiveStatus(staff.status) ? 1 : Number(staff.status) === 0 ? 0 : nurse.status,
              };
            })
          : nurseStaff
              .map((s) =>
                normalizeNurse({
                  ...s,
                  id: s.nurse_id ?? s.id,
                  name: s.full_name || s.name,
                })
              )
              .filter((n): n is NurseOption => n != null);

      const patientRows =
        patientsRes.status === 'fulfilled' ? unwrapList<Patient>(patientsRes.value) : [];

      setNurses(mergedNurses);
      setPatients(patientRows);
      setTaskForm((prev) => ({
        ...prev,
        nurseId: prev.nurseId || (mergedNurses[0] ? String(mergedNurses[0].id) : ''),
        patientId: prev.patientId || (patientRows[0] ? String(patientRows[0].id) : ''),
      }));
    } catch (err) {
      setLoadError(getApiErrorMessage(err));
      showApiError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTasks = useCallback(async (
    nurseDirectory: NurseOption[],
    patientDirectory: Patient[]
  ) => {
    setTasksLoading(true);
    try {
      const apiStatus =
        taskStatusFilter === 'Completed'
          ? 'Completed'
          : taskStatusFilter === 'Pending'
          ? 'Pending'
          : taskStatusFilter === 'In Progress'
          ? 'Delayed'
          : undefined;

      const params: Record<string, any> = {
        page: taskPagination.page,
        size: taskPagination.size,
        search: debouncedTaskSearch || undefined,
        status: apiStatus,
        sort_by: 'due_date',
        sort_order: 'desc',
      };

      let paginated = unwrapPaginated(await listAllNurseTasksApi(undefined, params));

      if (paginated.items.length === 0 && nurseDirectory.length > 0 && !debouncedTaskSearch) {
        const perNurse = await Promise.allSettled(
          nurseDirectory.slice(0, 40).map((nurse) =>
            listNurseTasksApi(nurse.id, {
              page: 1,
              size: 50,
              status: apiStatus,
              search: debouncedTaskSearch || undefined,
            })
          )
        );
        const combined: Record<string, any>[] = [];
        perNurse.forEach((entry, idx) => {
          if (entry.status !== 'fulfilled') return;
          unwrapList<Record<string, any>>(entry.value).forEach((item) => {
            combined.push({
              ...item,
              nurse_id: item.nurse_id ?? nurseDirectory[idx]?.id,
              nurse_name: item.nurse_name ?? nurseDirectory[idx]?.name,
            });
          });
        });
        paginated = {
          items: combined,
          total: combined.length,
          size: taskPagination.size,
          page: 1,
          pages: Math.max(1, Math.ceil(combined.length / taskPagination.size)),
        };
      }

      const mapped = paginated.items
        .map((item) => mapApiTask(item, nurseDirectory, patientDirectory))
        .filter((row): row is AdminNurseTask => row != null);

      const filtered =
        taskStatusFilter === 'All'
          ? mapped
          : mapped.filter((row) => row.status === taskStatusFilter);

      const fromFallback = paginated.total === mapped.length && mapped.length !== filtered.length;
      const paged = fromFallback
        ? filtered.slice(
            (taskPagination.page - 1) * taskPagination.size,
            taskPagination.page * taskPagination.size
          )
        : filtered;

      setTasks(paged);
      setTaskPagination((p) => ({
        ...p,
        total: fromFallback ? filtered.length : paginated.total || filtered.length,
        pages: fromFallback
          ? Math.max(1, Math.ceil(filtered.length / p.size))
          : paginated.pages || Math.max(1, Math.ceil((paginated.total || filtered.length) / p.size)),
      }));
    } catch (err) {
      setTasks([]);
      showApiError(err);
    } finally {
      setTasksLoading(false);
    }
  }, [debouncedTaskSearch, taskPagination.page, taskPagination.size, taskStatusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedTaskSearch(taskSearch.trim()), 350);
    return () => clearTimeout(timer);
  }, [taskSearch]);

  useEffect(() => {
    setTaskPagination((p) => ({ ...p, page: 1 }));
  }, [debouncedTaskSearch, taskStatusFilter]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  useEffect(() => {
    if (loading) return;
    void loadTasks(nurses, patients);
  }, [loading, nurses, patients, loadTasks]);

  const nurseStats = useMemo(() => {
    const total = nurses.length;
    const active = nurses.filter((n) => n.status === 1).length;
    return { total, active, inactive: Math.max(0, total - active) };
  }, [nurses]);

  const selectedPatient = useMemo(
    () => patients.find((p) => String(p.id) === String(taskForm.patientId)),
    [patients, taskForm.patientId]
  );

  const handleCreateTask = async (e: FormEvent) => {
    e.preventDefault();
    const errors: Record<string, string> = {};
    if (!taskForm.nurseId) errors.nurseId = 'Select a nurse.';
    if (!taskForm.patientId) errors.patientId = 'Select a patient.';
    if (!taskForm.title.trim()) errors.title = 'Task type is required.';
    if (!taskForm.dueDate) errors.dueDate = 'Due date is required.';
    if (Object.keys(errors).length > 0) {
      setTaskErrors(errors);
      return;
    }

    setTaskErrors({});
    setTaskSubmitting(true);
    try {
      const nurseId = Number(taskForm.nurseId);
      await createNurseTaskApi(nurseId, {
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || null,
        patient_id: Number(taskForm.patientId),
        due_date: taskForm.dueDate,
        priority: taskForm.priority,
      });
      const nurseName = nurses.find((n) => String(n.id) === String(nurseId))?.name || `Nurse #${nurseId}`;
      toast.success(`Task created for ${nurseName} · ${patientDisplayName(selectedPatient, Number(taskForm.patientId))}`);
      setTaskForm((prev) => ({
        ...prev,
        description: '',
        dueDate: new Date().toISOString().split('T')[0],
        priority: 'Medium',
      }));
      await loadTasks(nurses, patients);
    } catch (err) {
      showApiError(err);
    } finally {
      setTaskSubmitting(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!deleteTask?.id) return;
    setDeletingTask(true);
    try {
      await deleteNurseTaskApi(deleteTask.nurseId || 0, deleteTask.id);
      toast.success('Nurse task deleted.');
      setDeleteTask(null);
      await loadTasks(nurses, patients);
    } catch (err) {
      showApiError(err);
    } finally {
      setDeletingTask(false);
    }
  };

  const handleSaveTaskStatus = async () => {
    if (!editTask?.id || !editTask.nurseId) {
      toast.error('This task cannot be updated because the nurse id is missing.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateNurseTaskStatusApi(editTask.nurseId, editTask.id, editStatus);
      toast.success('Task status updated.');
      setEditTask(null);
      await loadTasks(nurses, patients);
    } catch (err) {
      showApiError(err);
    } finally {
      setSavingEdit(false);
    }
  };

  const refreshAll = async () => {
    await loadDirectory();
  };

  const statusFilters: TaskStatusFilter[] = ['All', 'Pending', 'In Progress', 'Completed'];

  return (
    <ResponsiveLayout
      className="min-h-full min-w-0 space-y-4 sm:space-y-6 bg-emerald-50 dark:bg-neutral-950 text-neutral-800 dark:text-neutral-200 p-3 sm:p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <div className="flex flex-col gap-3 border-b border-neutral-200 dark:border-neutral-800 pb-4 xl:flex-row xl:items-center xl:justify-between">
        <PageHeader
          title="Nurse Management"
          subtitle="Create nurse tasks and assign patients to nurses"
        />
        <RefreshButton onRefresh={refreshAll} loading={loading || tasksLoading} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
        <StatCard title="Total Nurses" value={loading ? '—' : nurseStats.total} icon={Users} color="blue" />
        <StatCard title="Active Nurses" value={loading ? '—' : nurseStats.active} icon={CheckCircle2} color="emerald" />
        <StatCard title="Inactive Nurses" value={loading ? '—' : nurseStats.inactive} icon={ShieldAlert} color="rose" />
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {loadError}{' '}
          <button type="button" className="font-semibold underline" onClick={loadDirectory}>
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 md:gap-6">
        <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xs overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-emerald-50/70 dark:bg-neutral-800/50">
            <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <ClipboardList size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Create Nurse Task</h2>
              <p className="text-xs text-neutral-500">Assign a care task to a nurse for a patient</p>
            </div>
          </div>

          <form onSubmit={handleCreateTask} className="p-5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Nurse *</Label>
              <select
                value={taskForm.nurseId}
                onChange={(e) => setTaskForm((prev) => ({ ...prev, nurseId: e.target.value }))}
                disabled={loading}
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium"
              >
                <option value="">-- Choose a nurse --</option>
                {nurses.map((n) => (
                  <option key={n.id} value={n.id}>
                    {nurseLabel(n)}
                  </option>
                ))}
              </select>
              {taskErrors.nurseId && <p className="text-[11px] text-rose-600">{taskErrors.nurseId}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Patient *</Label>
              <select
                value={taskForm.patientId}
                onChange={(e) => setTaskForm((prev) => ({ ...prev, patientId: e.target.value }))}
                disabled={loading}
                className="w-full h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium"
              >
                <option value="">-- Choose a patient --</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {patientLabel(p)}
                  </option>
                ))}
              </select>
              {taskErrors.patientId && <p className="text-[11px] text-rose-600">{taskErrors.patientId}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Task type *</Label>
                <select
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium"
                >
                  {NURSE_TASK_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                {taskErrors.title && <p className="text-[11px] text-rose-600">{taskErrors.title}</p>}
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Priority</Label>
                <select
                  value={taskForm.priority}
                  onChange={(e) =>
                    setTaskForm((prev) => ({ ...prev, priority: e.target.value as TaskPriority }))
                  }
                  className="w-full h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Due date *</Label>
              <Input
                type="date"
                value={taskForm.dueDate}
                onChange={(e) => setTaskForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                className="h-10 rounded-xl text-xs"
              />
              {taskErrors.dueDate && <p className="text-[11px] text-rose-600">{taskErrors.dueDate}</p>}
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">Notes</Label>
              <textarea
                rows={3}
                value={taskForm.description}
                onChange={(e) => setTaskForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Optional instructions for the nurse"
                className="w-full p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs resize-none"
              />
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                type="submit"
                disabled={taskSubmitting || loading}
                className="h-9 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 rounded-xl"
              >
                {taskSubmitting ? (
                  <>
                    <Loader2 size={14} className="animate-spin mr-1.5" />
                    Creating...
                  </>
                ) : (
                  <>
                    <ClipboardList size={14} className="mr-1.5" />
                    Create Task
                  </>
                )}
              </Button>
            </div>
          </form>
        </section>

        <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xs overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 bg-purple-50/70 dark:bg-neutral-800/50">
            <div className="h-10 w-10 rounded-xl bg-purple-600 text-white flex items-center justify-center">
              <UserCheck size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">Assign Patient to Nurse</h2>
              <p className="text-xs text-neutral-500">Link a patient to one or more nurses for care</p>
            </div>
          </div>

          <div className="p-5 space-y-4">
            <div className="rounded-xl border border-dashed border-purple-200 dark:border-purple-900/50 bg-purple-50/40 dark:bg-neutral-800/40 p-4 text-xs text-neutral-600 dark:text-neutral-300">
              <p className="flex items-center gap-2 font-semibold text-neutral-800 dark:text-neutral-100">
                <HeartHandshake size={14} className="text-purple-600" />
                Patient assignment
              </p>
              <p className="mt-2 leading-relaxed">
                Choose a patient, select the nurse(s), and add care status or handover notes. One patient can be assigned to multiple nurses.
              </p>
            </div>
            <Button
              type="button"
              disabled={loading || patients.length === 0}
              onClick={() => setAssignOpen(true)}
              className="h-10 w-full bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-xl"
            >
              <UserCheck size={14} className="mr-1.5" />
              Assign Patient
            </Button>
            {patients.length === 0 && !loading && (
              <p className="text-[11px] text-neutral-500 text-center">No patients available to assign.</p>
            )}
          </div>
        </section>
      </div>

      <section className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="flex flex-col gap-3 px-4 py-4 sm:px-5 border-b border-neutral-100 dark:border-neutral-800 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <ClipboardList size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">All Nurse Tasks</h2>
              <p className="text-xs text-neutral-500">View and manage all nurse tasks</p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center w-full lg:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400" />
              <Input
                value={taskSearch}
                onChange={(e) => setTaskSearch(e.target.value)}
                placeholder="Search tasks..."
                className="pl-9 h-9 text-xs rounded-xl"
              />
            </div>
            <div className="flex flex-wrap bg-neutral-100 dark:bg-neutral-800 p-1 rounded-xl">
              {statusFilters.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setTaskStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition ${
                    taskStatusFilter === status
                      ? 'bg-white dark:bg-neutral-900 text-indigo-600 shadow-sm'
                      : 'text-neutral-500 hover:text-neutral-800'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>
        </div>

        {tasksLoading ? (
          <div className="p-8 flex items-center justify-center text-sm text-neutral-500 gap-2">
            <Loader2 size={16} className="animate-spin" />
            Loading nurse tasks...
          </div>
        ) : tasks.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-400 italic">No nurse tasks found.</div>
        ) : (
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[980px] table-auto text-left border-collapse">
              <thead>
                <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-400 tracking-wider">
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Task Title</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Assigned Nurse</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-sm text-neutral-700 dark:text-neutral-300">
                {tasks.map((task, idx) => (
                  <tr key={task.id} className="hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40">
                    <td className="px-4 py-3 text-neutral-500">
                      {(taskPagination.page - 1) * taskPagination.size + idx + 1}
                    </td>
                    <td className="px-4 py-3 font-semibold text-neutral-900 dark:text-neutral-100">
                      <ExpandableText text={task.title} maxLength={28} />
                    </td>
                    <td className="px-4 py-3 text-neutral-500">
                      <ExpandableText text={task.description || '—'} maxLength={32} />
                    </td>
                    <td className="px-4 py-3">{task.nurseName}</td>
                    <td className="px-4 py-3">{task.patientName}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${priorityClass(task.priority)}`}>
                        {task.priority}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatDueDate(task.dueDate)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusClass(task.status)}`}>
                        {task.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          title="Edit status"
                          onClick={() => {
                            setEditTask(task);
                            setEditStatus(
                              task.status === 'Completed'
                                ? 'Completed'
                                : task.status === 'In Progress'
                                ? 'Delayed'
                                : 'Pending'
                            );
                          }}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-cyan-600 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          title="Delete task"
                          onClick={() => setDeleteTask(task)}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!tasksLoading && taskPagination.total > 0 && (
          <div className="px-4 py-3 border-t border-neutral-100 dark:border-neutral-800">
            <Pagination
              page={taskPagination.page}
              totalPages={taskPagination.pages}
              totalItems={taskPagination.total}
              pageSize={taskPagination.size}
              onPageChange={(page) => setTaskPagination((p) => ({ ...p, page }))}
              onPageSizeChange={(size) => setTaskPagination((p) => ({ ...p, size, page: 1 }))}
            />
          </div>
        )}
      </section>

      <AssignPatientToNurseModal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        patients={patients}
        onSuccess={loadDirectory}
      />

      <ConfirmDeleteDialog
        open={deleteTask != null}
        title="Delete nurse task"
        description="This will remove the selected nurse task."
        itemLabel={deleteTask?.title}
        isDeleting={deletingTask}
        onConfirm={handleDeleteTask}
        onCancel={() => setDeleteTask(null)}
      />

      <Sheet open={editTask != null} onOpenChange={(open) => { if (!open) setEditTask(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Update task status</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {editTask && (
              <div className="space-y-4 text-xs">
                <div>
                  <p className="font-semibold text-neutral-800 dark:text-neutral-100">{editTask.title}</p>
                  <p className="text-neutral-500 mt-1">{editTask.patientName} · {editTask.nurseName}</p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Status</Label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as 'Pending' | 'Completed' | 'Delayed')}
                    className="w-full h-10 px-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-medium"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Delayed">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setEditTask(null)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    disabled={savingEdit}
                    onClick={handleSaveTaskStatus}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    {savingEdit && <Loader2 size={14} className="animate-spin mr-1.5" />}
                    Save
                  </Button>
                </div>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}

export default NurseManagementPage;
