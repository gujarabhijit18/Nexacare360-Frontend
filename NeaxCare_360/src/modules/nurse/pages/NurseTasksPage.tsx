import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ClipboardList,
  Clock,
  Check,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  UserCheck,
  Building2,
  WifiOff,
  SlidersHorizontal,
  Calendar,
  RotateCcw,
  Flag,
  Loader2,
  History,
  User,
  FileText,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { showApiError } from '@/utils/showApiError';
import { type NurseTask, type TaskStatus, type TaskType, type TaskPriority } from '../data';
import { DataTable, SearchFilterBar } from '@/modules/pharmacy/components';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import {
  listNurseTasksApi,
  listAllNurseTasksApi,
  getNurseTaskByIdApi,
  updateNurseTaskStatusApi,
  listNursesApi,
  listNursePatientsApi,
  listPatientsApi,
  getPatientByIdApi,
  fetchAllPaginatedApi,
  resolveAuthenticatedNurseIdApi,
  clearApiCache,
  type NurseTaskResponse,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';
import {
  formatLocalIsoDate,
  matchLoggedInNurse,
  resolveValidEntityId,
} from '../services/nurseIdentityRules';
import {
  buildNurseDailyTasksQueryParams,
  cleanTaskDescription,
  enrichTaskWithPatientLookup,
  extractIsoDateOnly,
  extractNurseTaskCounts,
  extractPatientDisplayName,
  extractPatientRoom,
  isPlaceholderPatientName,
  isTaskDueDateOver,
  type PatientLookupEntry,
} from '../services/nurseTaskRules';

const TASK_TYPES: TaskType[] = [
  'Dressing',
  'Lab Sample Collection',
  'Vitals Check',
  'Medication',
  'Monitor Patient',
  'Monitor IV',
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
  } = useApp();

  const { toast } = useToast();
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const toastRef = useRef(toast);
  toastRef.current = toast;
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Registered nurses from backend API
  const [availableNurses, setAvailableNurses] = useState<RegisteredNurse[]>([]);
  const [nursesLoaded, setNursesLoaded] = useState<boolean>(false);
  const [authResolvedNurseId, setAuthResolvedNurseId] = useState<number | null>(null);

  // Patients fetched from backend & on-demand per-patient fallback cache
  const [assignedPatientsList, setAssignedPatientsList] = useState<any[]>([]);
  const [backendPatients, setBackendPatients] = useState<any[]>([]);
  const [patientsLoaded, setPatientsLoaded] = useState<boolean>(false);
  const [resolvedPatientsById, setResolvedPatientsById] = useState<
    Record<string, PatientLookupEntry>
  >({});
  const requestedPatientIdsRef = useRef<Set<string>>(new Set());
  const backendPatientsRef = useRef<any[]>([]);
  backendPatientsRef.current = backendPatients;

  // Race condition guards for asynchronous fetches
  const fetchIdRef = useRef(0);
  const historyFetchIdRef = useRef(0);
  const viewTaskReqRef = useRef(0);
  const lastDailyQueryKeyRef = useRef<string>('');
  const lastHistoryQueryKeyRef = useRef<string>('');
  const lastDailyCountScopeRef = useRef<string>('');

  // Match logged-in nurse record strictly from backend identity rules
  const loggedInNurseRecord = useMemo(() => {
    if (!availableNurses || availableNurses.length === 0) return null;
    const matched = matchLoggedInNurse(availableNurses, {
      authUserId: resolveValidEntityId(currentUser?.id),
      dbId: resolveValidEntityId(currentUser?.dbId),
      email: currentUser?.email ?? null,
      name: currentUser?.name ?? null,
      userCode: currentUser?.userCode ?? null,
    });
    if (matched) return matched;
    const targetNurseId =
      resolveValidEntityId((currentUser as any)?.nurseId) ??
      resolveValidEntityId((currentUser as any)?.nurse_id) ??
      resolveValidEntityId(currentNurseId);
    if (targetNurseId !== null) {
      return availableNurses.find((n) => resolveValidEntityId(n.id) === targetNurseId) || null;
    }
    return null;
  }, [availableNurses, currentUser, currentNurseId]);

  // Authoritative resolved nurse ID (null until resolved — never falls back to raw authUserId or 1)
  const resolvedNurseId = useMemo(() => {
    if (loggedInNurseRecord?.id) return Number(loggedInNurseRecord.id);
    if (authResolvedNurseId !== null) return authResolvedNurseId;
    const authUserId = resolveValidEntityId(currentUser?.id);
    const scopedStored = authUserId
      ? resolveValidEntityId(localStorage.getItem(`nexacare_nurse_id_u_${authUserId}`))
      : null;
    if (scopedStored !== null) return scopedStored;

    const explicitNurse =
      resolveValidEntityId((currentUser as any)?.nurseId) ??
      resolveValidEntityId((currentUser as any)?.nurse_id) ??
      resolveValidEntityId(currentNurseId);
    if (explicitNurse !== null) return explicitNurse;

    return null;
  }, [loggedInNurseRecord, authResolvedNurseId, currentNurseId, currentUser]);

  // Active tab: 'daily' (today/upcoming daily tasks) vs 'history' (all assigned tasks including past-due)
  const [activeTab, setActiveTab] = useState<'daily' | 'history'>('daily');
  const activeTabRef = useRef<'daily' | 'history'>(activeTab);
  activeTabRef.current = activeTab;

  // Assigned tasks fetched strictly from the backend for the logged-in nurse
  const [tasks, setTasks] = useState<NurseTask[]>([]);
  const [serverCounts, setServerCounts] = useState<{
    total: number;
    pending: number;
    completed: number;
    delayed: number;
  } | null>(null);

  // All assigned tasks for Tasks History tab (GET /api/v1/nurses/all-tasks)
  const [historyTasks, setHistoryTasks] = useState<NurseTask[]>([]);
  const [historyServerCounts, setHistoryServerCounts] = useState<{
    total: number;
    pending: number;
    completed: number;
    delayed: number;
  } | null>(null);
  const [historyLoading, setHistoryLoading] = useState<boolean>(true);
  const [historyApiError, setHistoryApiError] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isLiveApi, setIsLiveApi] = useState<boolean>(false);
  const [hasFetchedOnce, setHasFetchedOnce] = useState<boolean>(false);

  // Helper for today's date in YYYY-MM-DD (local / IST)
  const getTodayDateStr = () => formatLocalIsoDate();

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [patientFilter, setPatientFilter] = useState<string>('All');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [isAdvanceFilterOpen, setIsAdvanceFilterOpen] = useState<boolean>(false);

  // Debounce search input before sending to backend search param
  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, debouncedSearch]);

  // Action pending state
  const [actionTaskId, setActionTaskId] = useState<string | null>(null);

  // View Task modal/drawer states
  const [viewingTask, setViewingTask] = useState<NurseTask | null>(null);
  const [loadingViewTask, setLoadingViewTask] = useState<boolean>(false);

  // Load registered nurses (all pages) & resolve authenticated nurse ID on mount/user change
  useEffect(() => {
    let isMounted = true;
    setNursesLoaded(false);
    async function loadRegisteredNurses() {
      const u = currentUserRef.current;
      try {
        const [authId, items] = await Promise.all([
          resolveAuthenticatedNurseIdApi(u),
          fetchAllPaginatedApi((p) => listNursesApi(p), {}, 15).catch(() => []),
        ]);
        if (!isMounted) return;
        setAuthResolvedNurseId(authId);

        if (Array.isArray(items) && items.length > 0) {
          const mappedNurses: RegisteredNurse[] = items.map((n: any) => ({
            id: Number(n.id),
            nurse_code: n.nurse_code || n.code || `NUR-${n.id}`,
            user_id: n.user_id,
            email: n.email,
            name:
              (u?.id && n.user_id !== undefined && Number(n.user_id) === Number(u.id)) ||
              (u?.email && n.email?.toLowerCase() === u.email?.toLowerCase())
                ? (u.name || n.name || `Nurse #${n.id}`)
                : (n.name || n.full_name || `Nurse #${n.id} (${n.nurse_code || 'General'})`),
            department_id: n.department_id,
            shift: n.shift,
          }));
          setAvailableNurses(mappedNurses);

          const matched = matchLoggedInNurse(mappedNurses, {
            authUserId: resolveValidEntityId(u?.id),
            dbId: resolveValidEntityId(u?.dbId),
            email: u?.email ?? null,
            name: u?.name ?? null,
            userCode: u?.userCode ?? null,
          });

          if (matched?.id) {
            const authUserId = resolveValidEntityId(u?.id);
            localStorage.setItem('nexacare_current_nurse_db_id', String(matched.id));
            localStorage.setItem('nexacare_current_nurse_numeric_id', String(matched.id));
            if (authUserId) {
              localStorage.setItem(`nexacare_nurse_id_u_${authUserId}`, String(matched.id));
            }
          }
        }
      } catch (err: any) {
        console.warn('Failed to fetch registered nurses list in NurseTasksPage:', err?.message || err);
      } finally {
        if (isMounted) {
          setNursesLoaded(true);
        }
      }
    }
    loadRegisteredNurses();
    return () => {
      isMounted = false;
    };
  }, [currentUser?.id, currentNurseId]);

  // Reset nurse-scoped state cleanly whenever resolvedNurseId changes
  const prevResolvedNurseRef = useRef<number | null>(resolvedNurseId);
  useEffect(() => {
    if (prevResolvedNurseRef.current !== resolvedNurseId) {
      prevResolvedNurseRef.current = resolvedNurseId;
      fetchIdRef.current += 1;
      historyFetchIdRef.current += 1;
      lastDailyQueryKeyRef.current = '';
      lastHistoryQueryKeyRef.current = '';
      lastDailyCountScopeRef.current = '';
      requestedPatientIdsRef.current.clear();
      setTasks([]);
      setHistoryTasks([]);
      setServerCounts(null);
      setHistoryServerCounts(null);
      setAssignedPatientsList([]);
      setBackendPatients([]);
      setPatientsLoaded(false);
    }
  }, [resolvedNurseId]);

  // Load all backend patients (assigned + hospital-wide) with size:20 pagination for patient name resolution
  useEffect(() => {
    if (!nursesLoaded || !resolvedNurseId) return;
    const nurseId = resolvedNurseId;
    let isMounted = true;
    setPatientsLoaded(false);

    async function loadBackendPatients() {
      try {
        const [nursePats, hospitalPats] = await Promise.allSettled([
          fetchAllPaginatedApi((p) => listNursePatientsApi(nurseId, p), {}, 15),
          fetchAllPaginatedApi((p) => listPatientsApi(p), {}, 15),
        ]);

        const patMap = new Map<string, any>();
        const collectPatient = (p: any) => {
          if (!p || typeof p !== 'object') return;
          const primaryKey = String(p.id ?? p.dbId ?? p.patient_id ?? '').trim();
          if (primaryKey && !patMap.has(primaryKey)) {
            patMap.set(primaryKey, p);
          }
        };

        if (nursePats.status === 'fulfilled' && Array.isArray(nursePats.value)) {
          nursePats.value.forEach(collectPatient);
          if (isMounted) {
            setAssignedPatientsList(nursePats.value);
          }
        }
        if (hospitalPats.status === 'fulfilled' && Array.isArray(hospitalPats.value)) {
          hospitalPats.value.forEach(collectPatient);
        }

        if (isMounted) {
          setBackendPatients(Array.from(patMap.values()));
        }
      } catch (err: any) {
        console.warn('Failed to fetch backend patients in NurseTasksPage:', err?.message || err);
      } finally {
        if (isMounted) {
          setPatientsLoaded(true);
        }
      }
    }
    loadBackendPatients();
    return () => {
      isMounted = false;
    };
  }, [nursesLoaded, resolvedNurseId]);

  // Helper to normalize task status: 'Pending' | 'Completed' | 'Delayed'
  const normalizeStatus = (statusRaw: any): TaskStatus => {
    const s = String(statusRaw || '').toLowerCase().trim();
    if (s === 'completed' || s === 'complete' || s === 'done' || s === 'finished') return 'Completed';
    if (s === 'delayed' || s === 'delay' || s === 'postponed' || s === 'hold') return 'Delayed';
    return 'Pending';
  };

  // Helper to normalize task type
  const normalizeType = (typeRaw: any): TaskType => {
    const t = String(typeRaw || '').toLowerCase().trim();
    if (t.includes('dress')) return 'Dressing';
    if (t.includes('monitor iv') || t.includes('iv drip') || t.includes('iv fluid') || /\biv\b/.test(t)) return 'Monitor IV';
    if (t.includes('monitor') || t.includes('observ')) return 'Monitor Patient';
    if (t.includes('lab') || t.includes('sample') || t.includes('blood')) return 'Lab Sample Collection';
    if (t.includes('vital') || t.includes('bp') || t.includes('temp')) return 'Vitals Check';
    if (t.includes('med') || t.includes('drug') || t.includes('pill')) return 'Medication';
    if (t.includes('inject')) return 'Injection';
    return 'Vitals Check';
  };

  // Helper to normalize task priority: 'High' | 'Medium' | 'Low'
  const normalizePriority = (priorityRaw: any): TaskPriority => {
    const p = String(priorityRaw || '').toLowerCase().trim();
    if (p.includes('high') || p.includes('urgent') || p.includes('stat') || p.includes('crit')) return 'High';
    if (p.includes('low') || p.includes('routine')) return 'Low';
    return 'Medium';
  };

  const extractTaskResponse = (res: any) => {
    const rawData: any = (res as any)?.data ?? res;
    const dataObj: any = rawData?.data ?? rawData;
    const fetchedItems: NurseTaskResponse[] = Array.isArray(dataObj?.items)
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
    return { rawData, dataObj, fetchedItems };
  };

  const formatTaskDateTime = useCallback((iso?: string): string => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }, []);

  const mapApiTaskToNurseTask = useCallback(
    (item: any, idx = 0, patientsOverride?: any[]): NurseTask => {
      const id = String(item?.id ?? `NT-${idx + 1}`);
      const patientsSource = patientsOverride || backendPatientsRef.current || [];
      const matchedPatient = patientsSource.find(
        (p) =>
          String(p?.id ?? '') === String(item?.patient_id ?? '') ||
          String((p as any)?.dbId ?? '') === String(item?.patient_id ?? '') ||
          String((p as any)?.patient_id ?? '') === String(item?.patient_id ?? '')
      );

      const matchedName = extractPatientDisplayName(matchedPatient);
      const itemDirectName = extractPatientDisplayName({
        full_name: item?.patient_full_name,
        patient_name: item?.patient_name,
        patientName: item?.patientName,
      });

      const patientName =
        itemDirectName ||
        matchedName ||
        (item?.patient_id ? `Patient #${item.patient_id}` : '—');

      const matchedRoom = extractPatientRoom(matchedPatient);
      const room =
        item?.room ||
        item?.room_number ||
        matchedRoom ||
        '—';

      const rawTitle = String(item?.title || item?.type || item?.task_type || 'Vitals Check').trim();
      const type = normalizeType(rawTitle);
      const priority = normalizePriority(item?.priority);

      let scheduledTime = item?.due_date || '—';
      if (item?.created_at) {
        try {
          const timeStr = new Date(item.created_at).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });
          scheduledTime = item?.due_date ? `${item.due_date} (${timeStr})` : timeStr;
        } catch (_) {}
      }

      const status = normalizeStatus(item?.status);
      const notes = cleanTaskDescription(item?.description || item?.notes);

      return {
        id,
        title: rawTitle,
        patientId: item?.patient_id ?? undefined,
        patientName,
        room,
        type,
        priority,
        scheduledTime,
        dueDate: item?.due_date || '',
        createdAt: item?.created_at || '',
        updatedAt: item?.updated_at || '',
        status,
        notes,
      };
    },
    []
  );

  // Shared status/priority-cased + paginated fetch helper so all pages are loaded properly
  const fetchTaskEndpointWithStatusFallback = useCallback(
    async (
      fetcher: (params: Record<string, any>) => Promise<any>,
      baseParams: Record<string, any>,
      statusFilter: string
    ) => {
      let resolvedStatusParam: string | undefined =
        statusFilter !== 'All' ? statusFilter : undefined;
      let effectiveBaseParams = { ...baseParams };
      const initialRes = await fetcher({
        ...effectiveBaseParams,
        status: resolvedStatusParam,
      });
      const initialParsed = extractTaskResponse(initialRes);
      let activeDataObj = initialParsed.dataObj;
      let activeItems = initialParsed.fetchedItems;

      // Retry Title Case priority if lowercase priority returned 0 items
      if (effectiveBaseParams.priority && activeItems.length === 0) {
        const lowerPrio = String(effectiveBaseParams.priority);
        const titlePrio = lowerPrio.charAt(0).toUpperCase() + lowerPrio.slice(1).toLowerCase();
        if (titlePrio !== lowerPrio) {
          try {
            const prioRes = await fetcher({
              ...effectiveBaseParams,
              priority: titlePrio,
              status: resolvedStatusParam,
            });
            const prioParsed = extractTaskResponse(prioRes);
            if (prioParsed.fetchedItems.length > 0) {
              effectiveBaseParams = { ...effectiveBaseParams, priority: titlePrio };
              activeDataObj = prioParsed.dataObj;
              activeItems = prioParsed.fetchedItems;
            }
          } catch (_) {}
        }
      }

      if (statusFilter !== 'All' && activeItems.length === 0) {
        try {
          const lowerRes = await fetcher({
            ...effectiveBaseParams,
            status: statusFilter.toLowerCase(),
          });
          const lowerParsed = extractTaskResponse(lowerRes);
          if (lowerParsed.fetchedItems.length > 0) {
            activeDataObj = lowerParsed.dataObj;
            activeItems = lowerParsed.fetchedItems;
            resolvedStatusParam = statusFilter.toLowerCase();
          } else {
            const targetCountKey =
              statusFilter === 'Completed'
                ? 'completed_tasks'
                : statusFilter === 'Delayed'
                ? 'delayed_tasks'
                : 'pending_tasks';
            const expectedCount = activeDataObj?.[targetCountKey];
            if (expectedCount === undefined || expectedCount === null || Number(expectedCount) > 0) {
              const allRes = await fetcher(effectiveBaseParams);
              const allParsed = extractTaskResponse(allRes);
              if (allParsed.fetchedItems.length > 0) {
                activeDataObj = allParsed.dataObj;
                activeItems = allParsed.fetchedItems;
                resolvedStatusParam = undefined;
              }
            }
          }
        } catch (_) {}
      }

      const totalCount = Number(activeDataObj?.total ?? activeDataObj?.total_tasks ?? 0);
      const perPage = Math.max(1, Number(activeDataObj?.size ?? (activeItems.length || 20)) || 20);
      const computedPages = Math.max(
        1,
        Number(activeDataObj?.pages || (totalCount > 0 ? Math.ceil(totalCount / perPage) : 1)) || 1
      );
      const maxPages = Math.min(computedPages, 15);

      if (maxPages > 1 && activeItems.length > 0) {
        const extraResults = await Promise.allSettled(
          Array.from({ length: maxPages - 1 }, (_, i) =>
            fetcher({
              ...effectiveBaseParams,
              page: i + 2,
              status: resolvedStatusParam,
            })
          )
        );
        const combined = [...activeItems];
        extraResults.forEach((entry) => {
          if (entry.status === 'fulfilled' && entry.value) {
            combined.push(...extractTaskResponse(entry.value).fetchedItems);
          }
        });
        const seenIds = new Set<string>();
        activeItems = combined.filter((item: any) => {
          const idKey = item?.id !== undefined && item?.id !== null ? String(item.id) : '';
          if (!idKey) return true;
          if (seenIds.has(idKey)) return false;
          seenIds.add(idKey);
          return true;
        });
      }

      return { activeDataObj, activeItems };
    },
    []
  );

  // Fetch Nurse daily tasks from GET /api/v1/nurses/{nurse_id}/tasks (Swagger: Get Nurse Daily Tasks by ID)
  const fetchDailyTasks = useCallback(
    async (isManual = false, silent = false) => {
      if (!resolvedNurseId) return;
      const currentFetchId = ++fetchIdRef.current;
      if (isManual) {
        setRefreshing(true);
      } else if (!silent) {
        setLoading(true);
      }
      setApiError(null);

      try {
        try {
          localStorage.removeItem('nexacare_nurse_tasks');
        } catch (_) {}

        const todayDate = getTodayDateStr();
        const baseParams = buildNurseDailyTasksQueryParams({
          date: todayDate,
          page: 1,
          size: 20,
          patient_id: patientFilter !== 'All' ? patientFilter : undefined,
          priority: priorityFilter !== 'All' ? priorityFilter : undefined,
          search: debouncedSearch || undefined,
        });

        const countScope = `${resolvedNurseId}|${todayDate}|${priorityFilter}|${patientFilter}|${debouncedSearch}`;
        const shouldFetchUnfilteredCounts =
          filter !== 'All' && (lastDailyCountScopeRef.current !== countScope || isManual);

        const [mainSettled, countSettled] = await Promise.allSettled([
          fetchTaskEndpointWithStatusFallback(
            (params) => listNurseTasksApi(resolvedNurseId, params),
            baseParams,
            filter
          ),
          shouldFetchUnfilteredCounts
            ? listNurseTasksApi(resolvedNurseId, { ...baseParams, page: 1, size: 1 })
            : Promise.resolve(null),
        ]);

        if (mainSettled.status !== 'fulfilled') {
          throw mainSettled.reason;
        }

        const { activeDataObj, activeItems } = mainSettled.value;

        if (!mountedRef.current || currentFetchId !== fetchIdRef.current) return;

        const currentPatients = backendPatientsRef.current || [];
        const mapped: NurseTask[] = activeItems.map((item: any, idx: number) =>
          mapApiTaskToNurseTask(item, idx, currentPatients)
        );

        if (filter === 'All') {
          setServerCounts(extractNurseTaskCounts(activeDataObj, mapped));
          lastDailyCountScopeRef.current = countScope;
        } else if (
          countSettled.status === 'fulfilled' &&
          countSettled.value
        ) {
          const parsedCounts = extractTaskResponse(countSettled.value);
          setServerCounts(extractNurseTaskCounts(parsedCounts.dataObj, mapped));
          lastDailyCountScopeRef.current = countScope;
        } else if (
          activeDataObj &&
          typeof activeDataObj.total_tasks === 'number' &&
          (Number(activeDataObj.completed_tasks || 0) > 0 ||
            Number(activeDataObj.delayed_tasks || 0) > 0 ||
            Number(activeDataObj.pending_tasks || 0) !== Number(activeDataObj.total_tasks || 0))
        ) {
          setServerCounts(extractNurseTaskCounts(activeDataObj, mapped));
          lastDailyCountScopeRef.current = countScope;
        }

        setTasks(mapped);
        setIsLiveApi(true);
        setHasFetchedOnce(true);
        if (isManual && activeTabRef.current === 'daily') {
          toastRef.current.success(
            mapped.length > 0
              ? `Loaded ${mapped.length} daily task(s) from server.`
              : 'No active daily tasks found on server.'
          );
        }
      } catch (err: any) {
        console.warn('Nurse daily tasks API error:', err?.message || err);
        if (!mountedRef.current || currentFetchId !== fetchIdRef.current) return;
        setIsLiveApi(false);
        setHasFetchedOnce(true);
        const errMsg = String(err?.response?.data?.detail || err?.message || '');
        if (err?.response?.status === 404 || errMsg.toLowerCase().includes('not found')) {
          setTasks([]);
          if (filter === 'All') setServerCounts(null);
          setApiError(null);
        } else {
          setApiError(errMsg || 'Failed to fetch tasks from server');
        }
        if (isManual && activeTabRef.current === 'daily') {
          toastRef.current.error('Failed to connect to backend server for nurse tasks.');
        }
      } finally {
        if (mountedRef.current && currentFetchId === fetchIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      resolvedNurseId,
      filter,
      patientFilter,
      priorityFilter,
      debouncedSearch,
      mapApiTaskToNurseTask,
      fetchTaskEndpointWithStatusFallback,
    ]
  );

  // Fetch ALL assigned tasks (Tasks History) from GET /api/v1/nurses/all-tasks (Swagger: List All Assigned Tasks)
  const fetchHistoryTasks = useCallback(
    async (isManual = false, silent = false) => {
      if (!resolvedNurseId) return;
      const currentFetchId = ++historyFetchIdRef.current;
      if (isManual) {
        setRefreshing(true);
      } else if (!silent) {
        setHistoryLoading(true);
      }
      setHistoryApiError(null);

      try {
        const baseParams: Record<string, any> = {
          page: 1,
          size: 20,
          sort_by: 'due_date',
          sort_order: 'desc',
        };
        if (patientFilter !== 'All' && /^\d+$/.test(patientFilter)) {
          baseParams.patient_id = Number(patientFilter);
        }
        if (priorityFilter !== 'All') {
          baseParams.priority = priorityFilter.toLowerCase();
        }
        if (debouncedSearch) {
          baseParams.search = debouncedSearch;
        }

        const { activeDataObj, activeItems } = await fetchTaskEndpointWithStatusFallback(
          (params) => listAllNurseTasksApi(resolvedNurseId, params),
          baseParams,
          filter
        );

        if (!mountedRef.current || currentFetchId !== historyFetchIdRef.current) return;

        const currentPatients = backendPatientsRef.current || [];
        const mappedHistory: NurseTask[] = activeItems.map((item: any, idx: number) =>
          mapApiTaskToNurseTask(item, idx, currentPatients)
        );

        if (filter === 'All') {
          setHistoryServerCounts(extractNurseTaskCounts(activeDataObj, mappedHistory));
        } else if (
          activeDataObj &&
          typeof activeDataObj.total_tasks === 'number' &&
          (Number(activeDataObj.completed_tasks || 0) > 0 ||
            Number(activeDataObj.delayed_tasks || 0) > 0)
        ) {
          setHistoryServerCounts(extractNurseTaskCounts(activeDataObj, mappedHistory));
        }

        setHistoryTasks(mappedHistory);
        setIsLiveApi(true);
        setHasFetchedOnce(true);
        if (isManual && activeTabRef.current === 'history') {
          toastRef.current.success(
            mappedHistory.length > 0
              ? `Loaded ${mappedHistory.length} assigned task(s) from Tasks History.`
              : 'No assigned tasks found in Tasks History.'
          );
        }
      } catch (err: any) {
        console.warn('Nurse all-tasks history API error:', err?.message || err);
        if (!mountedRef.current || currentFetchId !== historyFetchIdRef.current) return;
        setHasFetchedOnce(true);
        const errMsg = String(err?.response?.data?.detail || err?.message || '');
        if (err?.response?.status === 404 || errMsg.toLowerCase().includes('not found')) {
          setHistoryTasks([]);
          if (filter === 'All') setHistoryServerCounts(null);
          setHistoryApiError(null);
        } else {
          setHistoryApiError(errMsg || 'Failed to fetch tasks history from server');
        }
        if (isManual && activeTabRef.current === 'history') {
          toastRef.current.error('Failed to connect to backend server for tasks history.');
        }
      } finally {
        if (mountedRef.current && currentFetchId === historyFetchIdRef.current) {
          setHistoryLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      resolvedNurseId,
      filter,
      patientFilter,
      priorityFilter,
      debouncedSearch,
      mapApiTaskToNurseTask,
      fetchTaskEndpointWithStatusFallback,
    ]
  );

  // Single initial coordinated load once nurse directory resolves, plus active-tab updates on filter changes
  useEffect(() => {
    if (!nursesLoaded || !resolvedNurseId) return;

    const dailyQueryKey = `${resolvedNurseId}|${getTodayDateStr()}|${filter}|${patientFilter}|${priorityFilter}|${debouncedSearch}`;
    const historyQueryKey = `${resolvedNurseId}|${filter}|${patientFilter}|${priorityFilter}|${debouncedSearch}`;
    const isInitialLoad = !lastDailyQueryKeyRef.current && !lastHistoryQueryKeyRef.current;

    if (isInitialLoad) {
      lastDailyQueryKeyRef.current = dailyQueryKey;
      lastHistoryQueryKeyRef.current = historyQueryKey;
      void Promise.all([fetchDailyTasks(false), fetchHistoryTasks(false)]);
      return;
    }

    if (activeTab === 'daily' && lastDailyQueryKeyRef.current !== dailyQueryKey) {
      lastDailyQueryKeyRef.current = dailyQueryKey;
      void fetchDailyTasks(false);
    } else if (activeTab === 'history' && lastHistoryQueryKeyRef.current !== historyQueryKey) {
      lastHistoryQueryKeyRef.current = historyQueryKey;
      void fetchHistoryTasks(false);
    }
  }, [
    nursesLoaded,
    resolvedNurseId,
    activeTab,
    filter,
    patientFilter,
    priorityFilter,
    debouncedSearch,
    fetchDailyTasks,
    fetchHistoryTasks,
  ]);

  const handleManualRefresh = useCallback(() => {
    clearApiCache('/nurses');
    clearApiCache('/patients');
    const dailyQueryKey = `${resolvedNurseId}|${getTodayDateStr()}|${filter}|${patientFilter}|${priorityFilter}|${debouncedSearch}`;
    const historyQueryKey = `${resolvedNurseId}|${filter}|${patientFilter}|${priorityFilter}|${debouncedSearch}`;
    lastDailyQueryKeyRef.current = dailyQueryKey;
    lastHistoryQueryKeyRef.current = historyQueryKey;
    void Promise.all([fetchDailyTasks(true), fetchHistoryTasks(true)]);
  }, [resolvedNurseId, filter, patientFilter, priorityFilter, debouncedSearch, fetchDailyTasks, fetchHistoryTasks]);

  const applyServerCountStatusTransition = useCallback(
    (
      oldStatus: TaskStatus,
      newStatus: TaskStatus,
      targets: { inDaily: boolean; inHistory: boolean }
    ) => {
      if (oldStatus === newStatus) return;
      const updateCounts = (
        prev: { total: number; pending: number; completed: number; delayed: number } | null
      ) => {
        if (!prev) return prev;
        const next = { ...prev };
        if (oldStatus === 'Pending') next.pending = Math.max(0, next.pending - 1);
        else if (oldStatus === 'Completed') next.completed = Math.max(0, next.completed - 1);
        else if (oldStatus === 'Delayed') next.delayed = Math.max(0, next.delayed - 1);

        if (newStatus === 'Pending') next.pending += 1;
        else if (newStatus === 'Completed') next.completed += 1;
        else if (newStatus === 'Delayed') next.delayed += 1;
        return next;
      };
      if (targets.inDaily) setServerCounts(updateCounts);
      if (targets.inHistory) setHistoryServerCounts(updateCounts);
    },
    []
  );

  // Handle task status update via PUT /api/v1/nurses/{nurse_id}/tasks/{task_id}/status
  const handleUpdateStatus = async (taskId: string, newStatus: TaskStatus) => {
    if (!resolvedNurseId) return;
    const inDaily = tasks.some(t => t.id === taskId);
    const inHistory = historyTasks.some(t => t.id === taskId);
    const prevTask = tasks.find(t => t.id === taskId) || historyTasks.find(t => t.id === taskId);
    const oldStatus = prevTask?.status;
    setActionTaskId(taskId);
    setTasks(prev => prev.map(t => (t.id === taskId ? { ...t, status: newStatus } : t)));
    setHistoryTasks(prev => prev.map(t => (t.id === taskId ? { ...t, status: newStatus } : t)));
    setViewingTask(prev => (prev && prev.id === taskId ? { ...prev, status: newStatus } : prev));
    if (oldStatus) {
      applyServerCountStatusTransition(oldStatus, newStatus, { inDaily, inHistory });
    }

    try {
      await updateNurseTaskStatusApi(resolvedNurseId, taskId, newStatus);
      clearApiCache('/nurses');
      toast.success(`Task marked as ${newStatus}`);
      void Promise.all([fetchDailyTasks(false, true), fetchHistoryTasks(false, true)]);
    } catch (err: any) {
      if (oldStatus && oldStatus !== newStatus) {
        setTasks(prev => prev.map(t => (t.id === taskId ? { ...t, status: oldStatus } : t)));
        setHistoryTasks(prev => prev.map(t => (t.id === taskId ? { ...t, status: oldStatus } : t)));
        setViewingTask(prev => (prev && prev.id === taskId ? { ...prev, status: oldStatus } : prev));
        applyServerCountStatusTransition(newStatus, oldStatus, { inDaily, inHistory });
      }
      showApiError(err, 'Failed to update task status.');
    } finally {
      setActionTaskId(null);
    }
  };

  // Shared single-task fetch for View drawer (GET /api/v1/nurses/{nurse_id}/tasks/{task_id})
  const fetchTaskDetailWithPatient = useCallback(
    async (row: NurseTask): Promise<NurseTask | null> => {
      if (!resolvedNurseId) return null;
      const res = await getNurseTaskByIdApi(resolvedNurseId, row.id);
      const raw: any = (res as any)?.data ?? res;
      const fresh: any = raw?.data ?? raw;
      if (!fresh || typeof fresh !== 'object') return null;

      let mapped = mapApiTaskToNurseTask(fresh);
      const needsPatientLookup =
        fresh.patient_id &&
        (!mapped.patientName || /^Patient\s*#\d+$/i.test(mapped.patientName) || mapped.room === '—');

      if (needsPatientLookup) {
        try {
          const patRes = await getPatientByIdApi(fresh.patient_id);
          const patRaw: any = (patRes as any)?.data ?? patRes;
          const patObj: any = patRaw?.data ?? patRaw;
          if (patObj && typeof patObj === 'object') {
            const pName =
              `${patObj.first_name || ''} ${patObj.last_name || ''}`.trim() ||
              patObj.full_name ||
              patObj.name;
            const pRoom = patObj.bed_allocation?.bed_number || patObj.room || patObj.ward;
            mapped = {
              ...mapped,
              patientName: pName || mapped.patientName,
              room: pRoom || mapped.room,
            };
          }
        } catch (_) {}
      }

      return mapped;
    },
    [resolvedNurseId, mapApiTaskToNurseTask]
  );

  const handleOpenViewTask = async (row: NurseTask) => {
    const reqId = ++viewTaskReqRef.current;
    setViewingTask(row);
    setLoadingViewTask(true);
    try {
      const detailed = await fetchTaskDetailWithPatient(row);
      if (reqId !== viewTaskReqRef.current) return;
      if (detailed) {
        setViewingTask(prev => (prev && prev.id === row.id ? detailed : prev));
      }
    } catch (err) {
      console.warn('Failed to fetch nurse task details:', err);
    } finally {
      if (reqId === viewTaskReqRef.current) {
        setLoadingViewTask(false);
      }
    }
  };

  // Unified reactive lookup map strictly from backend patient lists and direct ID lookups (no demoPatients)
  const patientLookupMap = useMemo(() => {
    const map = new Map<string, PatientLookupEntry>();
    const registerRecord = (p: any) => {
      if (!p || typeof p !== 'object') return;
      const name = extractPatientDisplayName(p);
      const room = extractPatientRoom(p);
      if (!name && !room) return;

      const keys = [p.id, p.dbId, p.patient_id]
        .filter((k) => k !== undefined && k !== null && String(k).trim() !== '')
        .map((k) => String(k).trim());

      for (const key of keys) {
        const existing = map.get(key);
        map.set(key, {
          name: existing?.name || name,
          room: existing?.room || room,
        });
      }
    };

    backendPatients.forEach(registerRecord);
    Object.entries(resolvedPatientsById).forEach(([idKey, entry]) => {
      const existing = map.get(idKey);
      map.set(idKey, {
        name: existing?.name || entry.name,
        room: existing?.room || entry.room,
      });
    });

    return map;
  }, [backendPatients, resolvedPatientsById]);

  // Fetch individual patient details once for any task still missing a real patient name after bulk load completes
  useEffect(() => {
    if (!patientsLoaded) return;
    const missingIds: string[] = [];
    for (const task of [...tasks, ...historyTasks]) {
      if (task.patientId === undefined || task.patientId === null) continue;
      const pidKey = String(task.patientId).trim();
      if (!pidKey || !isPlaceholderPatientName(task.patientName)) continue;
      const existing = patientLookupMap.get(pidKey);
      if (existing?.name) continue;
      if (requestedPatientIdsRef.current.has(pidKey)) continue;
      requestedPatientIdsRef.current.add(pidKey);
      missingIds.push(pidKey);
    }

    if (missingIds.length === 0) return;

    let cancelled = false;
    void (async () => {
      const results = await Promise.allSettled(
        missingIds.map((pid) => getPatientByIdApi(pid))
      );
      if (cancelled) {
        missingIds.forEach(id => requestedPatientIdsRef.current.delete(id));
        return;
      }

      const additions: Record<string, PatientLookupEntry> = {};
      results.forEach((res, idx) => {
        if (res.status !== 'fulfilled' || !res.value) {
          requestedPatientIdsRef.current.delete(missingIds[idx]);
          return;
        }
        const patRaw: any = (res.value as any)?.data ?? res.value;
        const patObj: any = patRaw?.data ?? patRaw;
        if (!patObj || typeof patObj !== 'object') return;
        const name = extractPatientDisplayName(patObj);
        const room = extractPatientRoom(patObj);
        if (name || room) {
          additions[missingIds[idx]] = { name, room };
        }
      });

      if (Object.keys(additions).length > 0) {
        setResolvedPatientsById((prev) => ({ ...prev, ...additions }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [patientsLoaded, tasks, historyTasks, patientLookupMap]);

  const enrichedDailyTasks = useMemo(
    () => tasks.map((t) => enrichTaskWithPatientLookup(t, patientLookupMap)),
    [tasks, patientLookupMap]
  );

  const enrichedHistoryTasks = useMemo(
    () => historyTasks.map((t) => enrichTaskWithPatientLookup(t, patientLookupMap)),
    [historyTasks, patientLookupMap]
  );

  const resolvedViewingTask = useMemo(
    () => (viewingTask ? enrichTaskWithPatientLookup(viewingTask, patientLookupMap) : null),
    [viewingTask, patientLookupMap]
  );

  const todayIso = getTodayDateStr();
  const activeRawTasks = activeTab === 'daily' ? enrichedDailyTasks : enrichedHistoryTasks;
  const activeServerCounts = activeTab === 'daily' ? serverCounts : historyServerCounts;
  const activeLoading = activeTab === 'daily' ? loading : historyLoading;
  const activeApiError = activeTab === 'daily' ? apiError : historyApiError;

  // Metrics: prioritize backend summary counts for the active tab so active filter doesn't zero out KPI cards
  const total = activeServerCounts ? activeServerCounts.total : activeRawTasks.length;
  const pending = activeServerCounts
    ? activeServerCounts.pending
    : activeRawTasks.filter(t => t.status === 'Pending').length;
  const completed = activeServerCounts
    ? activeServerCounts.completed
    : activeRawTasks.filter(t => t.status === 'Completed').length;
  const delayed = activeServerCounts
    ? activeServerCounts.delayed
    : activeRawTasks.filter(t => t.status === 'Delayed').length;

  const dailyTabCount = serverCounts ? serverCounts.total : tasks.length;
  const historyTabCount = historyServerCounts ? historyServerCounts.total : historyTasks.length;

  // Assigned patient dropdown options built from assigned patients + active tasks
  const patientFilterOptions = useMemo(() => {
    const map = new Map<string, string>();
    assignedPatientsList.forEach((p) => {
      const pid = String(p?.id ?? p?.dbId ?? p?.patient_id ?? '').trim();
      const name = extractPatientDisplayName(p);
      if (pid) {
        map.set(pid, name || `Patient #${pid}`);
      }
    });
    [...enrichedDailyTasks, ...enrichedHistoryTasks].forEach((t) => {
      if (t.patientId !== undefined && t.patientId !== null) {
        const pid = String(t.patientId).trim();
        if (pid && (!map.has(pid) || isPlaceholderPatientName(map.get(pid)))) {
          map.set(pid, !isPlaceholderPatientName(t.patientName) ? t.patientName : `Patient #${pid}`);
        }
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [assignedPatientsList, enrichedDailyTasks, enrichedHistoryTasks]);

  // Filtered & sorted rows for whichever tab is active
  const filteredRows = useMemo(() => {
    const priorityRank: Record<string, number> = {
      High: 3,
      Medium: 2,
      Low: 1,
    };

    const normalizedDateFilter = extractIsoDateOnly(dateFilter);
    const q = search.trim().toLowerCase();

    const filtered = activeRawTasks.filter(t => {
      const matchSearch =
        !q ||
        (t.patientName || '').toLowerCase().includes(q) ||
        (t.title || '').toLowerCase().includes(q) ||
        (t.type || '').toLowerCase().includes(q) ||
        (t.room || '').toLowerCase().includes(q) ||
        (t.priority || '').toLowerCase().includes(q) ||
        (t.status || '').toLowerCase().includes(q) ||
        (t.dueDate || '').toLowerCase().includes(q) ||
        Boolean(t.notes && t.notes.toLowerCase().includes(q));

      const matchStatus =
        filter === 'All' ||
        String(t.status || '').toLowerCase().trim() === String(filter || '').toLowerCase().trim();
      const matchType = typeFilter === 'All' || t.type === typeFilter;
      const matchPatient =
        patientFilter === 'All' || String(t.patientId ?? '').trim() === String(patientFilter);
      const matchPriority =
        priorityFilter === 'All' ||
        String(t.priority || 'Medium').toLowerCase() === priorityFilter.toLowerCase();
      const matchDate =
        activeTab === 'daily'
          ? (() => {
              const taskDate = extractIsoDateOnly(t.dueDate);
              return !taskDate || taskDate === todayIso;
            })()
          : !normalizedDateFilter || extractIsoDateOnly(t.dueDate) === normalizedDateFilter;

      return matchSearch && matchStatus && matchType && matchPatient && matchPriority && matchDate;
    });

    return [...filtered].sort((a, b) => {
      if (activeTab === 'history') {
        const dateA = a.dueDate || a.scheduledTime || '';
        const dateB = b.dueDate || b.scheduledTime || '';
        return String(dateB).localeCompare(String(dateA));
      }
      const rankA = priorityRank[a.priority || 'Medium'] || 2;
      const rankB = priorityRank[b.priority || 'Medium'] || 2;
      return rankB - rankA;
    });
  }, [activeRawTasks, activeTab, todayIso, search, filter, typeFilter, patientFilter, priorityFilter, dateFilter]);

  const activeAdvanceFilterCount = useMemo(() => {
    let count = 0;
    if (activeTab === 'history' && dateFilter) count += 1;
    if (priorityFilter !== 'All') count += 1;
    if (patientFilter !== 'All') count += 1;
    return count;
  }, [activeTab, dateFilter, priorityFilter, patientFilter]);

  const activeNurseInfo = availableNurses.find(n => n.id === resolvedNurseId);
  const loggedInNurseName =
    currentUser?.name ||
    (currentUser as any)?.full_name ||
    loggedInNurseRecord?.name ||
    activeNurseInfo?.name ||
    'Nurse';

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
            <RefreshButton
              onRefresh={handleManualRefresh}
              loading={refreshing}
              showText
              text={nt.common.refresh}
            />
          </div>
        }
      />

      {/* Nurse Station Indicator Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 shadow-xs min-w-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="h-10 w-10 shrink-0 rounded-xl bg-primary-50 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-800/40 flex items-center justify-center text-primary-600 dark:text-primary-400">
            <UserCheck size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-bold text-neutral-900 dark:text-white break-words">
                {loggedInNurseName}
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-primary-50 dark:bg-primary-950/30 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800/40 whitespace-nowrap">
                {activeNurseInfo?.nurse_code || `ID: ${resolvedNurseId}`}
              </span>
              <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500 whitespace-nowrap">
                (Logged-in Nurse)
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium break-words">
              {activeTab === 'daily'
                ? 'Assigned Daily Tasks • Synced with Nurse Daily Tasks API'
                : 'Tasks History • All assigned tasks fetched for this nurse'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!hasFetchedOnce && (!nursesLoaded || loading) ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/40 px-3 py-1 rounded-full whitespace-nowrap">
              <Loader2 size={13} className="animate-spin shrink-0" />
              {nt.common.syncing || 'Syncing...'}
            </span>
          ) : isLiveApi ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 px-3 py-1 rounded-full whitespace-nowrap">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              Live Server Connected
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-3 py-1 rounded-full whitespace-nowrap">
              <WifiOff size={13} className="text-neutral-500 dark:text-neutral-400 shrink-0" />
              Backend Offline
            </span>
          )}
        </div>
      </div>

      {/* Navigation Tabs: Daily Tasks vs Tasks History */}
      <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 w-fit max-w-full overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('daily')}
          className={cn(
            'px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap',
            activeTab === 'daily'
              ? 'bg-primary-600 text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
          )}
        >
          <ClipboardList size={14} className="shrink-0" />
          <span>{nt.tasks.tabDailyTasks}</span>
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-full text-[10px] font-bold',
              activeTab === 'daily'
                ? 'bg-white/20 text-white'
                : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
            )}
          >
            {dailyTabCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={cn(
            'px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap',
            activeTab === 'history'
              ? 'bg-primary-600 text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
          )}
        >
          <History size={14} className="shrink-0" />
          <span>{nt.tasks.tabTasksHistory}</span>
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-full text-[10px] font-bold',
              activeTab === 'history'
                ? 'bg-white/20 text-white'
                : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
            )}
          >
            {historyTabCount}
          </span>
        </button>
      </div>

      {/* API Error Alert State */}
      {activeApiError && (
        <div className="w-full py-3 sm:py-3.5 px-4 rounded-xl border border-rose-500/30 bg-rose-50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-400 text-xs sm:text-sm flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle size={16} className="shrink-0 text-rose-500" />
            <span className="truncate">{activeApiError}</span>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/40 shrink-0 cursor-pointer"
            onClick={handleManualRefresh}
          >
            {nt.common.retry}
          </Button>
        </div>
      )}

      {/* Main KPI Cards Grid (Skeleton while initial load, real StatCards once ready) */}
      {(!nursesLoaded || activeLoading) && activeRawTasks.length === 0 ? (
        <BentoGrid className="!grid !grid-cols-[repeat(auto-fit,minmax(165px,1fr))] !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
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
      ) : (
      <BentoGrid className="!grid !grid-cols-[repeat(auto-fit,minmax(165px,1fr))] !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title={nt.tasks.totalTasks}
            value={total}
            hint={activeTab === 'history' ? 'All assigned tasks' : nt.tasks.totalTasksHint}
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
      )}

      {/* Search and Filters */}
      <div className="space-y-3 min-w-0">
        <SearchFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          placeholder="Search patient, task type, room, priority, or notes..."
          filterLabel={nt.common.status}
          filterValue={filter}
          filterOptions={[
            { value: 'All', label: nt.common.all },
            { value: 'Pending', label: nt.common.pending },
            { value: 'Completed', label: nt.common.completed },
            { value: 'Delayed', label: nt.tasks.statusDelayed },
          ]}
          onFilterChange={setFilter}
        >
          {/* Advance Filter Icon Toggle Button */}
          <button
            type="button"
            onClick={() => setIsAdvanceFilterOpen(prev => !prev)}
            title="Advance Filters (Date, Priority, Patient)"
            className={cn(
              'h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 whitespace-nowrap shadow-2xs',
              isAdvanceFilterOpen || activeAdvanceFilterCount > 0
                ? 'bg-primary-600 text-white border-primary-600 shadow-xs'
                : 'bg-white dark:bg-[#0b0f19]/70 text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-neutral-800'
            )}
          >
            <SlidersHorizontal size={15} className="shrink-0" />
            <span>{nt.tasks.btnAdvanceFilter}</span>
            {activeAdvanceFilterCount > 0 && (
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold shrink-0',
                  isAdvanceFilterOpen || activeAdvanceFilterCount > 0
                    ? 'bg-white/20 text-white'
                    : 'bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300'
                )}
              >
                {activeAdvanceFilterCount}
              </span>
            )}
          </button>
        </SearchFilterBar>

        {/* Advance Filter Panel (Date Filter, Priority Filter, Patient Filter) */}
        {isAdvanceFilterOpen && (
          <div className="p-4 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/90 shadow-sm space-y-3 animate-in fade-in duration-150 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 dark:border-white/10 pb-2.5 min-w-0">
              <div className="flex items-center gap-2 text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider min-w-0">
                <SlidersHorizontal size={14} className="text-primary-600 dark:text-primary-400 shrink-0" />
                <span className="truncate">{nt.tasks.advanceTaskFilters}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (activeTab === 'history') {
                    setDateFilter('');
                  }
                  setPriorityFilter('All');
                  setPatientFilter('All');
                }}
                className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:text-primary-700 flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <RotateCcw size={12} className="shrink-0" />
                <span>{nt.tasks.btnResetDefaults}</span>
              </button>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3.5 text-xs min-w-0">
              {/* 1. Date Filter (Tasks History only; Daily Tasks displays today's tasks only) */}
              {activeTab === 'history' && (
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                    <label
                      htmlFor="nurse-task-date-filter"
                      className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap"
                    >
                      <Calendar size={12} className="text-primary-600 dark:text-primary-400 shrink-0" />
                      <span>{nt.tasks.dateFilter}</span>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDateFilter(getTodayDateStr())}
                        className={cn(
                          'text-[10px] px-1.5 py-0.5 rounded font-semibold cursor-pointer transition-colors whitespace-nowrap',
                          dateFilter === getTodayDateStr()
                            ? 'bg-primary-100 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300'
                            : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-white'
                        )}
                      >
                        {nt.common.today}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDateFilter('')}
                        className={cn(
                          'text-[10px] px-1.5 py-0.5 rounded font-semibold cursor-pointer transition-colors whitespace-nowrap',
                          !dateFilter
                            ? 'bg-primary-100 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300'
                            : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-white'
                        )}
                      >
                        {nt.common.allDates}
                      </button>
                    </div>
                  </div>
                  <input
                    id="nurse-task-date-filter"
                    type="date"
                    value={dateFilter}
                    onChange={e => setDateFilter(e.target.value)}
                    className="w-full min-w-0 max-w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-slate-900 text-xs font-medium text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              )}

              {/* 2. Priority Filter (High, Medium, Low) */}
              <div className="space-y-1.5 min-w-0">
                <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap">
                  <Flag size={12} className="text-primary-600 dark:text-primary-400 shrink-0" />
                  <span>{nt.tasks.priorityLabel}</span>
                </label>
                <select
                  value={priorityFilter}
                  onChange={e => setPriorityFilter(e.target.value as 'All' | 'High' | 'Medium' | 'Low')}
                  className="w-full min-w-0 max-w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-slate-900 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
                >
                  <option value="All">{nt.common.allPriorities}</option>
                  <option value="High">{nt.common.high}</option>
                  <option value="Medium">{nt.common.medium}</option>
                  <option value="Low">{nt.common.low}</option>
                </select>
              </div>

              {/* 3. Patient Filter (GET /api/v1/nurses/{nurse_id}/tasks?patient_id=...) */}
              <div className="space-y-1.5 min-w-0">
                <label
                  htmlFor="nurse-task-patient-filter"
                  className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider flex items-center gap-1 whitespace-nowrap"
                >
                  <UserCheck size={12} className="text-primary-600 dark:text-primary-400 shrink-0" />
                  <span>Patient</span>
                </label>
                <select
                  id="nurse-task-patient-filter"
                  value={patientFilter}
                  onChange={e => setPatientFilter(e.target.value)}
                  className="w-full min-w-0 max-w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-slate-900 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
                >
                  <option value="All">All Patients</option>
                  {patientFilterOptions.map((pat) => (
                    <option key={pat.id} value={pat.id}>
                      {pat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
          <span className="text-neutral-500 shrink-0 font-medium whitespace-nowrap">{nt.tasks.filterTypeLabel}</span>
          {['All', ...TASK_TYPES].map(type => {
            const typeLabelMap: Record<string, string> = {
              All: nt.common.all,
              Dressing: nt.tasks.typeDressing,
              'Lab Sample Collection': nt.tasks.typeLabSample,
              'Vitals Check': nt.tasks.typeVitalsCheck,
              Medication: nt.tasks.typeMedication,
              'Monitor Patient': nt.tasks.typeMonitorPatient,
              'Monitor IV': nt.tasks.typeMonitorIv,
            };
            return (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                className={`px-3 py-1 rounded-full transition-all border shrink-0 whitespace-nowrap text-xs cursor-pointer ${
                  typeFilter === type
                    ? 'bg-primary-600 text-white border-primary-600 shadow-xs font-semibold'
                    : 'bg-white dark:bg-[#0b0f19]/70 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-white font-medium'
                }`}
              >
                {typeLabelMap[type] || type}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tasks Table */}
      {(!nursesLoaded || activeLoading) && activeRawTasks.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 shadow-xs">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 mb-4 animate-spin">
            <RefreshCw size={28} />
          </div>
          <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-1">
            {activeTab === 'history' ? 'Loading Tasks History...' : 'Loading Daily Tasks...'}
          </h3>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            {activeTab === 'history' ? 'Fetching all assigned tasks for nurse' : 'Fetching nurse duty schedule'}
          </p>
        </div>
      ) : (
        <DataTable
          rows={filteredRows}
          emptyText={
            <div className="py-4 px-2 text-center">
              <div className="inline-flex items-center justify-center p-4 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 mb-4">
                {activeTab === 'history' ? <History size={32} /> : <ClipboardList size={32} />}
              </div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-1">
                {activeTab === 'history' ? 'No Tasks History Found' : 'No Assigned Tasks Found'}
              </h3>
              {(() => {
                const hasActiveDateFilter = activeTab === 'history' && Boolean(dateFilter);
                const hasAnyFilter = Boolean(
                  search || filter !== 'All' || typeFilter !== 'All' || priorityFilter !== 'All' || hasActiveDateFilter
                );
                return (
                  <>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto mb-4">
                      {hasAnyFilter
                        ? activeTab === 'history'
                          ? 'No assigned tasks match your active filter criteria. Try resetting filters or switching to All Dates.'
                          : 'No today tasks match your active filter criteria. Try clearing filters to view all tasks scheduled for today.'
                        : activeTab === 'history'
                        ? 'There are no assigned historical or active tasks recorded for this nurse.'
                        : 'There are currently no tasks scheduled for today. Overdue or past tasks are available in Tasks History.'}
                    </p>
                    {hasAnyFilter && (
                      <div className="flex items-center justify-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setSearch('');
                            setFilter('All');
                            setTypeFilter('All');
                            setPriorityFilter('All');
                            if (activeTab === 'history') {
                              setDateFilter('');
                            }
                          }}
                        >
                          {nt.common.clearFilters}
                        </Button>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          }
          columns={[
            {
              key: 'srNo',
              header: 'SR. NO.',
              className: 'w-16 text-center whitespace-nowrap',
              render: (_r, _idx, globalRowIndex) => (
                <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400 font-semibold block text-center">
                  {globalRowIndex}
                </span>
              ),
            },
            {
              key: 'patient',
              header: nt.tasks.thPatient,
              className: 'min-w-[140px]',
              render: r => (
                <div className="min-w-0">
                  <span className="font-bold text-neutral-900 dark:text-white block text-xs break-words">{r.patientName}</span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1 font-medium mt-0.5 whitespace-nowrap">
                    <Building2 size={12} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                    <span>Room: {r.room}</span>
                  </span>
                </div>
              ),
            },
            {
              key: 'nurse',
              header: nt.tasks.thNurse,
              className: 'min-w-[130px]',
              render: () => (
                <div className="min-w-0">
                  <span className="font-semibold text-neutral-900 dark:text-white block text-xs whitespace-nowrap">
                    {loggedInNurseName}
                  </span>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-mono whitespace-nowrap block">
                    {activeNurseInfo?.nurse_code || `ID #${resolvedNurseId}`}
                  </span>
                </div>
              ),
            },
            {
              key: 'type',
              header: nt.tasks.thTaskType,
              className: 'whitespace-nowrap',
              render: r => {
                const getBadgeColor = (type: string) => {
                  switch (type) {
                    case 'Dressing':
                      return 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/40';
                    case 'Monitor Patient':
                      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/40';
                    case 'Monitor IV':
                      return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/40';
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
                    className={`inline-block px-2.5 py-0.5 rounded-md text-xs font-semibold border whitespace-nowrap ${getBadgeColor(
                      r.type
                    )}`}
                  >
                    {r.type}
                  </span>
                );
              },
            },
            {
              key: 'priority',
              header: 'PRIORITY',
              className: 'whitespace-nowrap',
              render: r => {
                const p = String(r.priority || 'Medium');
                const pLower = p.toLowerCase();
                const priorityStyles = pLower.includes('high')
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40'
                  : pLower.includes('low')
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40'
                  : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40';
                return (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize whitespace-nowrap ${priorityStyles}`}
                  >
                    {p}
                  </span>
                );
              },
            },
            {
              key: 'time',
              header: nt.tasks.thScheduledDue,
              className: 'whitespace-nowrap',
              render: r => {
                const isOverdue = isTaskDueDateOver(r.dueDate, todayIso) && r.status !== 'Completed';
                return (
                  <div className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300 font-mono text-xs whitespace-nowrap">
                    <Clock size={13} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                    <span>{r.scheduledTime}</span>
                    {isOverdue && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40">
                        Past Due
                      </span>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'status',
              header: nt.tasks.thStatus,
              className: 'whitespace-nowrap',
              render: r => {
                const statusStyles =
                  r.status === 'Completed'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/40'
                    : r.status === 'Delayed'
                    ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40'
                    : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/40';
                return (
                  <span
                    className={cn(
                      'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap',
                      statusStyles
                    )}
                  >
                    {r.status}
                  </span>
                );
              },
            },
            ...(activeTab === 'history'
              ? [
                  {
                    key: 'notes',
                    header: nt.tasks.thNotes,
                    className: 'min-w-[160px] max-w-[260px]',
                    render: (r: NurseTask) => (
                      <span className="text-xs text-neutral-700 dark:text-neutral-300 line-clamp-2 break-words">
                        {cleanTaskDescription(r.notes) || '—'}
                      </span>
                    ),
                  },
                ]
              : []),
            {
              key: 'actions',
              header: nt.tasks.thActions,
              className: 'whitespace-nowrap',
              render: r => {
                const isOperating = actionTaskId === r.id;
                const isCompleted = r.status === 'Completed';
                return (
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <ViewActionButton
                      onClick={() => handleOpenViewTask(r)}
                      title="View Task Details"
                      size={14}
                    />
                    {!isCompleted ? (
                      <button
                        type="button"
                        disabled={isOperating}
                        onClick={() => handleUpdateStatus(r.id, 'Completed')}
                        title="Complete Task"
                        aria-label="Complete Task"
                        style={{ color: '#ffffff' }}
                        className="inline-flex items-center gap-1.5 px-3 h-7 rounded-lg border border-emerald-600 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-[#ffffff] text-xs font-semibold shadow-sm transition-colors cursor-pointer shrink-0 disabled:opacity-50 whitespace-nowrap"
                      >
                        {isOperating ? (
                          <Loader2 size={13} className="animate-spin shrink-0" />
                        ) : (
                          <Check size={13} className="stroke-[2.5] shrink-0" />
                        )}
                        <span>{nt.tasks.btnComplete}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 size={12} className="shrink-0" />
                        <span>{nt.common.completed}</span>
                      </span>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      )}

      {/* View Task Details Sheet (GET /api/v1/nurses/{nurse_id}/tasks/{task_id}) */}
      <Sheet open={!!resolvedViewingTask} onOpenChange={(open) => { if (!open) setViewingTask(null); }}>
        <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col gap-0">
          <SheetHeader className="px-5 py-4 border-b border-neutral-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/40 shrink-0">
                <ClipboardList size={18} />
              </div>
              <div className="min-w-0">
                <SheetTitle className="flex items-center gap-2 text-base font-bold">
                  <span>Task Details</span>
                  {resolvedViewingTask && (
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-300 border border-neutral-200 dark:border-white/10">
                      #{resolvedViewingTask.id}
                    </span>
                  )}
                  {loadingViewTask && (
                    <Loader2 size={14} className="animate-spin text-primary-600 dark:text-primary-400" />
                  )}
                </SheetTitle>
              </div>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {resolvedViewingTask && (() => {
              const isCompleted = resolvedViewingTask.status === 'Completed';
              const isDelayed = resolvedViewingTask.status === 'Delayed';
              const isOverdue = isTaskDueDateOver(resolvedViewingTask.dueDate, todayIso) && !isCompleted;
              const priorityStr = String(resolvedViewingTask.priority || 'Medium');
              const priorityLower = priorityStr.toLowerCase();
              const isHighPriority = priorityLower.includes('high') || priorityLower.includes('urgent');
              const isLowPriority = priorityLower.includes('low');

              return (
                <>
                  {/* Highlight Strip: Status & Priority */}
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={cn(
                        'p-3.5 rounded-xl border flex items-center justify-between gap-2',
                        isCompleted
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                          : isDelayed
                          ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40'
                          : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40'
                      )}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        Status
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border',
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-700'
                            : isDelayed
                            ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/40 dark:text-rose-300 dark:border-rose-700'
                            : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700'
                        )}
                      >
                        {resolvedViewingTask.status}
                      </span>
                    </div>

                    <div
                      className={cn(
                        'p-3.5 rounded-xl border flex items-center justify-between gap-2',
                        isHighPriority
                          ? 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40'
                          : isLowPriority
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                          : 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40'
                      )}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400 flex items-center gap-1">
                        <Flag size={11} className="shrink-0" />
                        <span>Priority</span>
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border capitalize',
                          isHighPriority
                            ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/40 dark:text-rose-300 dark:border-rose-700'
                            : isLowPriority
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-700'
                            : 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-700'
                        )}
                      >
                        {priorityStr}
                      </span>
                    </div>
                  </div>

                  {/* Section 1: Patient Information */}
                  <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                    <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-white/10 pb-2">
                      <User size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-neutral-900 dark:text-white">
                        Patient Information
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                          Patient Name
                        </span>
                        <span className="font-bold text-neutral-900 dark:text-white block">
                          {resolvedViewingTask.patientName || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                          Patient ID
                        </span>
                        <span className="font-mono font-semibold text-neutral-800 dark:text-slate-200 block">
                          {resolvedViewingTask.patientId != null ? `#${resolvedViewingTask.patientId}` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                          Room / Bed
                        </span>
                        <span className="font-semibold text-neutral-800 dark:text-slate-200 flex items-center gap-1">
                          <Building2 size={12} className="text-neutral-400 shrink-0" />
                          <span>{resolvedViewingTask.room && resolvedViewingTask.room !== '-' ? resolvedViewingTask.room : '—'}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Task Information */}
                  <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/50 p-4 space-y-4 shadow-2xs">
                    <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-white/10 pb-2">
                      <ClipboardList size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-neutral-900 dark:text-white">
                        Task Information
                      </h4>
                    </div>

                    <div>
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                        Task Title
                      </span>
                      <p className="text-sm font-bold text-neutral-900 dark:text-white">
                        {resolvedViewingTask.title || resolvedViewingTask.type}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                          Task ID
                        </span>
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400 block">
                          #{resolvedViewingTask.id}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-1">
                          Task Type
                        </span>
                        <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-semibold border bg-neutral-100 dark:bg-slate-800 text-neutral-800 dark:text-neutral-200 border-neutral-200 dark:border-white/10">
                          {resolvedViewingTask.type}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                          Assigned Nurse
                        </span>
                        <span className="font-semibold text-neutral-900 dark:text-white block">
                          {loggedInNurseName}
                        </span>
                        <span className="text-[11px] font-mono text-neutral-500 dark:text-slate-400 block">
                          {activeNurseInfo?.nurse_code || `ID #${resolvedNurseId}`}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                          Due Date / Schedule
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-neutral-800 dark:text-slate-200">
                          <Calendar size={12} className="text-neutral-400 shrink-0" />
                          <span>{resolvedViewingTask.dueDate || '—'}</span>
                          {isOverdue && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-sans font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/40">
                              Past Due
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                          Created At
                        </span>
                        <span className="font-mono text-neutral-700 dark:text-slate-300 block">
                          {formatTaskDateTime(resolvedViewingTask.createdAt)}
                        </span>
                      </div>

                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-slate-400 mb-0.5">
                          Last Updated
                        </span>
                        <span className="font-mono text-neutral-700 dark:text-slate-300 block">
                          {formatTaskDateTime(resolvedViewingTask.updatedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-neutral-100 dark:border-white/10 space-y-1.5">
                      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        <FileText size={11} className="shrink-0" />
                        <span>{nt.tasks.thNotes}</span>
                      </span>
                      <p className="text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-slate-800/60 p-3 rounded-lg border border-neutral-200/70 dark:border-white/10 leading-relaxed whitespace-pre-wrap">
                        {cleanTaskDescription(resolvedViewingTask.notes) || '—'}
                      </p>
                    </div>
                  </div>
                </>
              );
            })()}
          </SheetBody>

          {/* Sticky Footer Actions */}
          <div className="px-5 py-3.5 border-t border-neutral-200 dark:border-white/10 bg-neutral-50/80 dark:bg-slate-900/80 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewingTask(null)}
              className="h-9 px-4 rounded-lg border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              {nt.common.close}
            </button>
            {resolvedViewingTask && resolvedViewingTask.status !== 'Completed' && (
              <button
                type="button"
                disabled={actionTaskId === resolvedViewingTask.id}
                onClick={() => handleUpdateStatus(resolvedViewingTask.id, 'Completed')}
                style={{ color: '#ffffff' }}
                className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[#ffffff] border border-emerald-600 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {actionTaskId === resolvedViewingTask.id ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Check size={14} className="stroke-[2.5]" />
                )}
                <span>{nt.tasks.btnComplete}</span>
              </button>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}

