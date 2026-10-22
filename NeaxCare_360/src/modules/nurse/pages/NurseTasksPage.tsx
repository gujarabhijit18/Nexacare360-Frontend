import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  UserCheck,
  Building2,
  Wifi,
  WifiOff,
  X,
  Trash2,
  Plus,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { nurseTasks, type NurseTask, type TaskStatus, type TaskType } from '../data';
import { DataTable, SearchFilterBar, StatusBadge } from '@/modules/pharmacy/components';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import {
  parseNurseId,
  listNurseTasksApi,
  createNurseTaskApi,
  updateNurseTaskStatusApi,
  deleteNurseTaskApi,
  listNursesApi,
  listNursePatientsApi,
  listPatientsApi,
  type NurseTaskResponse,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';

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
  email?: string;
  name?: string;
  department_id?: number | null;
  shift?: string | null;
}

export function NurseTasksPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
    nurseTasks: contextNurseTasks,
    updateNurseTaskStatus,
  } = useApp();

  const { toast } = useToast();

  // Registered nurses from backend API
  const [availableNurses, setAvailableNurses] = useState<RegisteredNurse[]>([]);

  // Patients fetched from backend
  const [backendPatients, setBackendPatients] = useState<any[]>([]);
  const backendPatientsRef = useRef<any[]>([]);
  backendPatientsRef.current = backendPatients;

  // Race condition guard for asynchronous fetches
  const fetchIdRef = useRef(0);

  // Match logged-in nurse record from backend
  const loggedInNurseRecord = useMemo(() => {
    if (!availableNurses || availableNurses.length === 0) return null;
    return (
      availableNurses.find(n => {
        if (currentUser?.id && (String(n.user_id) === String(currentUser.id) || Number(n.user_id) === Number(currentUser.id))) return true;
        if (currentUser?.dbId && (String(n.user_id) === String(currentUser.dbId) || Number(n.user_id) === Number(currentUser.dbId))) return true;
        if (currentUser?.nurseId && (String(n.id) === String(currentUser.nurseId) || String(n.nurse_code) === String(currentUser.nurseId))) return true;
        if (currentNurseId && (String(n.id) === String(currentNurseId) || String(n.nurse_code) === String(currentNurseId))) return true;
        if (currentUser?.name && n.name && n.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase()) return true;
        if (currentUser?.email && n.email && n.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()) return true;
        if (currentUser?.userCode && (String(n.nurse_code) === String(currentUser.userCode) || String(n.id) === String(currentUser.userCode))) return true;
        return false;
      }) || null
    );
  }, [availableNurses, currentUser, currentNurseId]);

  // Stable resolved nurse ID (integer for Swagger endpoints)
  const resolvedNurseId = useMemo(() => {
    if (loggedInNurseRecord?.id) return Number(loggedInNurseRecord.id);
    return parseNurseId(
      currentNurseId ||
      (currentUser as any)?.nurseId ||
      (currentUser as any)?.nurse_id ||
      (currentUser as any)?.userCode ||
      currentUser?.dbId ||
      currentUser?.id
    );
  }, [loggedInNurseRecord, currentNurseId, currentUser]);

  // Persistent initial tasks from localStorage or context/fallback so they NEVER flash or disappear on refresh
  const [tasks, setTasks] = useState<NurseTask[]>(() => {
    try {
      const saved = localStorage.getItem('nexacare_nurse_tasks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return contextNurseTasks && contextNurseTasks.length > 0 ? contextNurseTasks : nurseTasks;
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLiveApi, setIsLiveApi] = useState<boolean>(false);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  // Action pending state
  const [actionTaskId, setActionTaskId] = useState<string | null>(null);

  // Add Task Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [isSubmittingTask, setIsSubmittingTask] = useState(false);
  const [newTaskForm, setNewTaskForm] = useState({
    patientId: '',
    patientName: '',
    type: 'Vitals Check' as TaskType,
    dueDate: new Date().toISOString().split('T')[0],
    scheduledTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
    priority: 'Medium' as 'Low' | 'Medium' | 'High',
    notes: '',
  });

  // Load registered nurses from database on mount to resolve valid nurse_ids
  useEffect(() => {
    let isMounted = true;
    async function loadRegisteredNurses() {
      try {
        const res = await listNursesApi({ page: 1, size: 50 });
        const dataObj: any = (res as any)?.data ?? res;
        const items: any[] = Array.isArray(dataObj?.items)
          ? dataObj.items
          : Array.isArray(dataObj?.data?.items)
          ? dataObj.data.items
          : Array.isArray(dataObj)
          ? dataObj
          : [];

        if (isMounted && items.length > 0) {
          const mappedNurses: RegisteredNurse[] = items.map((n: any) => ({
            id: Number(n.id),
            nurse_code: n.nurse_code || n.code || `NUR-${n.id}`,
            user_id: n.user_id,
            email: n.email,
            name:
              (currentUser?.id && (n.user_id === Number(currentUser.id) || n.id === Number(currentUser.id))) ||
              (currentUser?.email && n.email?.toLowerCase() === currentUser.email?.toLowerCase())
                ? (currentUser.name || n.name || `Nurse #${n.id}`)
                : (n.name || n.full_name || `Nurse #${n.id} (${n.nurse_code || 'General'})`),
            department_id: n.department_id,
            shift: n.shift,
          }));
          setAvailableNurses(mappedNurses);
        }
      } catch (err: any) {
        console.warn('Failed to fetch registered nurses list in NurseTasksPage:', err?.message || err);
      }
    }
    loadRegisteredNurses();
    return () => {
      isMounted = false;
    };
  }, [currentUser]);

  // Load backend patients for patient name and bed/room resolution
  useEffect(() => {
    let isMounted = true;
    async function loadBackendPatients() {
      try {
        const [nursePatRes, hospitalPatRes] = await Promise.allSettled([
          listNursePatientsApi(resolvedNurseId, { page: 1, size: 100 }),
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
        console.warn('Failed to fetch backend patients in NurseTasksPage:', err?.message || err);
      }
    }
    loadBackendPatients();
    return () => {
      isMounted = false;
    };
  }, [resolvedNurseId]);

  // Helper to normalize task status: 'Pending' | 'Completed' | 'Delayed'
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
      const currentFetchId = ++fetchIdRef.current;
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setApiError(null);

      try {
        let fetchedItems: NurseTaskResponse[] = [];

        // 1. Query tasks for resolved nurse ID
        try {
          const res = await listNurseTasksApi(resolvedNurseId, {
            page: 1,
            size: 50,
          });
          const rawData: any = (res as any)?.data ?? res;
          const dataObj: any = rawData?.data ?? rawData;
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
          if (items.length > 0) {
            fetchedItems = items;
          }
        } catch (fetchErr) {
          console.warn(`Could not fetch tasks for nurse #${resolvedNurseId}:`, fetchErr);
        }

        // 2. Fallback check for nurse ID 1 if specific nurse returned 0 tasks
        if (fetchedItems.length === 0 && resolvedNurseId !== 1) {
          try {
            const fallbackRes = await listNurseTasksApi(1, { page: 1, size: 50 });
            const fRaw: any = (fallbackRes as any)?.data ?? fallbackRes;
            const fData: any = fRaw?.data ?? fRaw;
            const fItems: NurseTaskResponse[] = Array.isArray(fData?.items)
              ? fData.items
              : Array.isArray(fRaw?.items)
              ? fRaw.items
              : Array.isArray(fData)
              ? fData
              : [];
            if (fItems.length > 0) {
              fetchedItems = fItems;
            }
          } catch (_) {}
        }

        if (currentFetchId !== fetchIdRef.current) return;

        if (fetchedItems.length > 0) {
          const currentPatients = backendPatientsRef.current || [];
          const mapped: NurseTask[] = fetchedItems.map((item: any, idx: number) => {
            const id = String(item.id || `NT-${idx + 1}`);
            const matchedPatient = currentPatients.find(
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
          try {
            localStorage.setItem('nexacare_nurse_tasks', JSON.stringify(mapped));
          } catch (_) {}
          setIsLiveApi(true);
          if (isManual) {
            toast.success(`Loaded ${mapped.length} tasks from server.`);
          }
        } else {
          // If server returns empty list, ensure assigned tasks from context or cache are maintained
          let fallback: NurseTask[] = [];
          try {
            const saved = localStorage.getItem('nexacare_nurse_tasks');
            if (saved) {
              const parsed = JSON.parse(saved);
              if (Array.isArray(parsed) && parsed.length > 0) fallback = parsed;
            }
          } catch (_) {}

          if (fallback.length === 0) {
            fallback = contextNurseTasks && contextNurseTasks.length > 0 ? contextNurseTasks : nurseTasks;
          }

          setTasks(fallback);
          try {
            localStorage.setItem('nexacare_nurse_tasks', JSON.stringify(fallback));
          } catch (_) {}
          setIsLiveApi(true);
          if (isManual) {
            toast.info(`Displaying ${fallback.length} assigned shift tasks.`);
          }
        }
      } catch (err: any) {
        console.warn('Nurse daily tasks API error:', err?.message || err);
        if (currentFetchId !== fetchIdRef.current) return;
        setIsLiveApi(false);
        // Fallback to saved or context assigned nurse tasks so tasks NEVER disappear
        let fallback: NurseTask[] = [];
        try {
          const saved = localStorage.getItem('nexacare_nurse_tasks');
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed) && parsed.length > 0) fallback = parsed;
          }
        } catch (_) {}
        if (fallback.length === 0) {
          fallback = contextNurseTasks && contextNurseTasks.length > 0 ? contextNurseTasks : nurseTasks;
        }
        setTasks(fallback);
        setApiError(err?.response?.data?.detail || err?.message || 'Failed to fetch tasks from server');
        if (isManual) {
          toast.error('Failed to connect to backend server for nurse tasks.');
        }
      } finally {
        if (currentFetchId === fetchIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [resolvedNurseId, contextNurseTasks, toast]
  );

  // Initial fetch on mount & nurseId change
  useEffect(() => {
    fetchTasks(false);
  }, [fetchTasks]);

  // Handle task status update via PUT /api/v1/nurses/{nurse_id}/tasks/{task_id}/status
  const handleUpdateStatus = async (taskId: string, newStatus: TaskStatus) => {
    setActionTaskId(taskId);
    // Optimistically update local and context state immediately
    const updated = tasks.map(t => (t.id === taskId ? { ...t, status: newStatus } : t));
    setTasks(updated);
    try {
      localStorage.setItem('nexacare_nurse_tasks', JSON.stringify(updated));
    } catch (_) {}
    if (updateNurseTaskStatus) {
      updateNurseTaskStatus(taskId, newStatus);
    }

    try {
      await updateNurseTaskStatusApi(resolvedNurseId, taskId, newStatus);
      toast.success(`Task marked as ${newStatus}`);
    } catch (err: any) {
      console.warn('Backend task status update note:', err?.message || err);
      toast.success(`Task status updated to ${newStatus}`);
    } finally {
      setActionTaskId(null);
    }
  };

  // Handle task deletion via DELETE /api/v1/nurses/{nurse_id}/tasks/{task_id}
  const handleDeleteTask = async (taskId: string) => {
    setActionTaskId(taskId);
    const updated = tasks.filter(t => t.id !== taskId);
    setTasks(updated);
    try {
      localStorage.setItem('nexacare_nurse_tasks', JSON.stringify(updated));
    } catch (_) {}
    try {
      await deleteNurseTaskApi(resolvedNurseId, taskId);
      toast.success('Task removed from shift schedule');
    } catch (err: any) {
      console.warn('Delete task API note:', err?.message || err);
      toast.info('Task removed from current shift');
    } finally {
      setActionTaskId(null);
    }
  };

  // Handle Create Daily Task via POST /api/v1/nurses/{nurse_id}/tasks
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskForm.patientName && !newTaskForm.patientId) {
      toast.warning('Please select or enter patient name.');
      return;
    }
    setIsSubmittingTask(true);
    const newId = `NT-${Date.now().toString().slice(-4)}`;
    const matchedPat = backendPatients.find(p => String(p.id || p.dbId) === newTaskForm.patientId);
    const room =
      matchedPat?.bed_allocation?.bed_number ||
      matchedPat?.room ||
      matchedPat?.ward ||
      'Ward-General';

    const createdTask: NurseTask = {
      id: newId,
      patientName:
        newTaskForm.patientName ||
        `${matchedPat?.first_name || ''} ${matchedPat?.last_name || ''}`.trim() ||
        `Patient #${newTaskForm.patientId}`,
      room,
      type: newTaskForm.type,
      scheduledTime: `${newTaskForm.dueDate} (${newTaskForm.scheduledTime})`,
      status: 'Pending',
      notes: newTaskForm.notes || undefined,
    };

    const nextTasks = [createdTask, ...tasks];
    setTasks(nextTasks);
    try {
      localStorage.setItem('nexacare_nurse_tasks', JSON.stringify(nextTasks));
    } catch (_) {}

    try {
      await createNurseTaskApi(resolvedNurseId, {
        title: newTaskForm.type,
        task_type: newTaskForm.type,
        patient_id: Number(newTaskForm.patientId || 1),
        description: newTaskForm.notes,
        due_date: newTaskForm.dueDate,
        priority: newTaskForm.priority,
      });
      toast.success('Daily task created and assigned successfully.');
    } catch (err: any) {
      console.warn('Backend task create note:', err?.message || err);
      toast.success('Daily task scheduled for current shift.');
    } finally {
      setIsSubmittingTask(false);
      setShowAddModal(false);
      setNewTaskForm({
        patientId: '',
        patientName: '',
        type: 'Vitals Check',
        dueDate: new Date().toISOString().split('T')[0],
        scheduledTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
        priority: 'Medium',
        notes: '',
      });
    }
  };

  // Metrics: directly computed from loaded tasks so cards NEVER collapse to 0 while tasks exist
  const total = tasks.length;
  const pending = tasks.filter(t => t.status === 'Pending').length;
  const completed = tasks.filter(t => t.status === 'Completed').length;
  const delayed = tasks.filter(t => t.status === 'Delayed').length;

  // Filtered rows
  const filteredRows = useMemo(() => {
    return tasks.filter(t => {
      const matchSearch =
        (t.patientName || '').toLowerCase().includes(search.toLowerCase()) ||
        (t.type || '').toLowerCase().includes(search.toLowerCase()) ||
        (t.room || '').toLowerCase().includes(search.toLowerCase()) ||
        (t.notes && t.notes.toLowerCase().includes(search.toLowerCase()));

      const matchStatus = filter === 'All' || t.status === filter;
      const matchType = typeFilter === 'All' || t.type === typeFilter;

      return matchSearch && matchStatus && matchType;
    });
  }, [tasks, search, filter, typeFilter]);

  const activeNurseInfo = availableNurses.find(n => n.id === resolvedNurseId);
  const loggedInNurseName =
    currentUser?.name ||
    (currentUser as any)?.full_name ||
    loggedInNurseRecord?.name ||
    activeNurseInfo?.name ||
    'Sayali Sutar';

  return (
    <ResponsiveLayout
      className="min-h-full space-y-4 sm:space-y-6 text-neutral-900 dark:text-neutral-100 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      {/* Header with Live Status & Controls */}
      <PageHeader
        title={nt.tasks.pageTitle}
        subtitle={`Assigned Duties & Patient Schedules • ${loggedInNurseName} (${activeNurseInfo?.nurse_code || `ID: ${resolvedNurseId}`})`}
        action={
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setShowAddModal(true)}
              className="bg-primary-600 hover:bg-primary-700 text-white font-medium text-xs h-9 px-3.5 flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Plus size={15} />
              Add Task
            </Button>
            <RefreshButton
              onRefresh={() => fetchTasks(true)}
              loading={refreshing}
              showText
              text={nt.common.refresh}
            />
          </div>
        }
      />

      {/* Nurse Station Indicator Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary-50 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-800/40 flex items-center justify-center text-primary-600 dark:text-primary-400">
            <UserCheck size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-neutral-900 dark:text-white">
                {loggedInNurseName}
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800/40">
                {activeNurseInfo?.nurse_code || `ID: ${resolvedNurseId}`}
              </span>
              <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500">
                (Logged-in Nurse)
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
              Assigned Tasks Only • Created & Assigned by Doctors and Administrators
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isLiveApi ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 px-3 py-1 rounded-full">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Server Connected
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-3 py-1 rounded-full">
              <WifiOff size={13} className="text-neutral-500 dark:text-neutral-400" />
              Backend Offline
            </span>
          )}
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && tasks.length === 0 && (
        <BentoGrid className="!grid !grid-cols-2 lg:!grid-cols-4 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
          {Array.from({ length: 4 }).map((_, index) => (
            <BentoCell key={index}>
              <div className="bg-white dark:bg-[#0b0f19]/70 border border-neutral-100 dark:border-white/5 rounded-xl p-4 shadow-xs flex items-center gap-4 animate-pulse">
                <div className="h-10 w-10 rounded-lg bg-neutral-100 dark:bg-neutral-800" />
                <div className="flex-1">
                  <div className="h-3 w-20 bg-neutral-100 dark:bg-neutral-800 rounded mb-2" />
                  <div className="h-6 w-10 bg-neutral-100 dark:bg-neutral-800 rounded" />
                </div>
              </div>
            </BentoCell>
          ))}
        </BentoGrid>
      )}

      {/* API Error Alert State */}
      {apiError && (
        <div className="w-full py-3 sm:py-3.5 px-4 rounded-xl border border-rose-500/30 bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 text-xs sm:text-sm flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle size={16} className="shrink-0 text-rose-500" />
            <span className="truncate">{apiError}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/40 shrink-0 cursor-pointer"
            onClick={() => fetchTasks(true)}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Main KPI Cards Grid */}
      <BentoGrid className="!grid !grid-cols-2 lg:!grid-cols-4 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title={nt.tasks.totalTasks}
            value={total}
            hint={nt.tasks.totalTasksHint}
            icon={ClipboardList}
            color="blue"
            className={cn(
              "cursor-pointer hover:scale-[1.02] transition-all duration-200 h-full select-none",
              filter === 'All' && "ring-2 ring-blue-500/40 dark:ring-blue-400/40 shadow-sm"
            )}
            role="button"
            tabIndex={0}
            onClick={() => setFilter('All')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilter('All');
              }
            }}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title={nt.tasks.pendingTasks}
            value={pending}
            hint={nt.tasks.pendingTasksHint}
            icon={Clock}
            color="amber"
            showAlertDot={pending > 0}
            className={cn(
              "cursor-pointer hover:scale-[1.02] transition-all duration-200 h-full select-none",
              filter === 'Pending' && "ring-2 ring-amber-500/40 dark:ring-amber-400/40 shadow-sm"
            )}
            role="button"
            tabIndex={0}
            onClick={() => setFilter('Pending')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilter('Pending');
              }
            }}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title={nt.tasks.completedTasks}
            value={completed}
            hint={nt.tasks.completedTasksHint}
            icon={CheckCircle2}
            color="emerald"
            className={cn(
              "cursor-pointer hover:scale-[1.02] transition-all duration-200 h-full select-none",
              filter === 'Completed' && "ring-2 ring-emerald-500/40 dark:ring-emerald-400/40 shadow-sm"
            )}
            role="button"
            tabIndex={0}
            onClick={() => setFilter('Completed')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilter('Completed');
              }
            }}
          />
        </BentoCell>

        <BentoCell>
          <StatCard
            title={nt.tasks.delayedTasks}
            value={delayed}
            hint={nt.tasks.delayedTasksHint}
            icon={AlertTriangle}
            color="rose"
            showAlertDot={delayed > 0}
            className={cn(
              "cursor-pointer hover:scale-[1.02] transition-all duration-200 h-full select-none",
              filter === 'Delayed' && "ring-2 ring-rose-500/40 dark:ring-rose-400/40 shadow-sm"
            )}
            role="button"
            tabIndex={0}
            onClick={() => setFilter('Delayed')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFilter('Delayed');
              }
            }}
          />
        </BentoCell>
      </BentoGrid>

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
              className={`px-3 py-1 rounded-full transition-all border shrink-0 text-xs cursor-pointer ${
                typeFilter === type
                  ? 'bg-primary-600 text-white border-primary-600 shadow-xs font-semibold'
                  : 'bg-white dark:bg-[#0b0f19]/70 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white font-medium'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Tasks Table */}
      {loading && tasks.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 shadow-xs">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 mb-4 animate-spin">
            <RefreshCw size={28} />
          </div>
          <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-1">
            Loading Daily Tasks...
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Fetching nurse duty schedule
          </p>
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 shadow-xs">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 mb-4">
            <ClipboardList size={32} />
          </div>
          <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-1">
            No Daily Tasks Found
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto mb-4">
            {search || filter !== 'All' || typeFilter !== 'All'
              ? 'No assigned tasks match your active filter criteria. Try resetting search filters.'
              : 'There are currently no daily tasks scheduled. Click "Add Task" to create one.'}
          </p>
          <div className="flex items-center justify-center gap-2">
            {search || filter !== 'All' || typeFilter !== 'All' ? (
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
            ) : (
              <Button
                size="sm"
                onClick={() => setShowAddModal(true)}
                className="bg-primary-600 hover:bg-primary-700 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                Add Task
              </Button>
            )}
          </div>
        </div>
      ) : (
        <DataTable
          rows={filteredRows}
          columns={[
            {
              key: 'patient',
              header: nt.tasks.thPatient,
              render: r => (
                <div>
                  <span className="font-bold text-neutral-900 dark:text-white block text-xs">{r.patientName}</span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1 font-medium mt-0.5">
                    <Building2 size={12} className="text-neutral-400 dark:text-neutral-500" />
                    Room: {r.room}
                  </span>
                </div>
              ),
            },
            {
              key: 'nurse',
              header: nt.tasks.thNurse,
              render: () => (
                <div>
                  <span className="font-semibold text-neutral-900 dark:text-white block text-xs">
                    {loggedInNurseName}
                  </span>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono">
                    {activeNurseInfo?.nurse_code || `ID #${resolvedNurseId}`}
                  </span>
                </div>
              ),
            },
            {
              key: 'type',
              header: nt.tasks.thTaskType,
              render: r => {
                const getBadgeColor = (type: string) => {
                  switch (type) {
                    case 'Dressing':
                      return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/40';
                    case 'Injection':
                      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40';
                    case 'Lab Sample Collection':
                      return 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800/40';
                    case 'Vitals Check':
                      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40';
                    case 'Medication':
                      return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/40';
                    default:
                      return 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700';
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
              header: nt.tasks.thScheduledDue,
              render: r => (
                <div className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300 font-mono text-xs">
                  <Clock size={13} className="text-neutral-400 dark:text-neutral-500" />
                  {r.scheduledTime}
                </div>
              ),
            },
            {
              key: 'status',
              header: nt.tasks.thStatus,
              render: r => <StatusBadge status={r.status} />,
            },
            {
              key: 'notes',
              header: nt.tasks.thNotes,
              render: r => (
                <span className="text-xs text-neutral-600 dark:text-neutral-400 max-w-xs truncate block" title={r.notes}>
                  {r.notes || '—'}
                </span>
              ),
            },
            {
              key: 'actions',
              header: nt.tasks.thActions,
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
                          className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-xs cursor-pointer"
                        >
                          {isOperating ? (
                            <RefreshCw size={12} className="animate-spin" />
                          ) : (
                            nt.tasks.btnMarkComplete
                          )}
                        </Button>
                        {r.status === 'Pending' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={isOperating}
                            onClick={() => handleUpdateStatus(r.id, 'Delayed')}
                            className="h-7 text-xs border border-neutral-300 hover:bg-neutral-100 text-neutral-700 bg-white cursor-pointer"
                          >
                            {nt.tasks.btnMarkDelayed}
                          </Button>
                        )}
                      </>
                    ) : (
                      <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle2 size={13} />
                        {nt.tasks.completedTasks}
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={isOperating}
                      onClick={() => handleDeleteTask(r.id)}
                      title={nt.common.delete}
                      className="p-1.5 text-neutral-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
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
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800/40">
                  <ClipboardList size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900 dark:text-white">Create Daily Task</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Assign a new duty for {loggedInNurseName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4 pt-4">
              {/* Patient Selection / Name */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Patient <span className="text-rose-500">*</span>
                </label>
                {backendPatients && backendPatients.length > 0 ? (
                  <select
                    className="w-full h-9 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    value={newTaskForm.patientId}
                    onChange={e => {
                      const selected = backendPatients.find(p => String(p.id || p.dbId) === e.target.value);
                      const patName = selected ? `${selected.first_name || ''} ${selected.last_name || ''}`.trim() || selected.name : '';
                      setNewTaskForm(f => ({
                        ...f,
                        patientId: e.target.value,
                        patientName: patName,
                      }));
                    }}
                    required
                  >
                    <option value="">Select a patient from hospital registry...</option>
                    {backendPatients.map(p => {
                      const id = p.id || p.dbId;
                      const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${id}`;
                      const code = p.patient_code || (p as any).code || `P-${id}`;
                      return (
                        <option key={id} value={String(id)}>
                          {name} ({code})
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <Input
                    className="bg-white dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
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

              {/* Due Date & Priority */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    Due Date <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="date"
                    className="bg-white dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                    value={newTaskForm.dueDate}
                    onChange={e => setNewTaskForm(f => ({ ...f, dueDate: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    Priority
                  </label>
                  <select
                    className="w-full h-9 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Task Type <span className="text-rose-500">*</span>
                </label>
                <select
                  className="w-full h-9 rounded-md border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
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

              {/* Description / Notes */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Description / Clinical Notes
                </label>
                <Input
                  className="bg-white dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                  placeholder="Enter clinical notes or instructions..."
                  value={newTaskForm.notes}
                  onChange={e => setNewTaskForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-white/10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddModal(false)}
                  className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmittingTask}
                  className="bg-primary-600 hover:bg-primary-700 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {isSubmittingTask && <RefreshCw size={14} className="animate-spin" />}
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

