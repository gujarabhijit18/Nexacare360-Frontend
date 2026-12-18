import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  FlaskConical,
  FileText,
  TestTube,
  TestTube2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
  User,
  Stethoscope,
  Calendar,
  X,
  Sparkles,
  ShieldAlert,
  Info,
  Eye,
  Filter,
  Check,
  Building2,
  FileCheck2,
  ClipboardList,
  Printer,
  ChevronRight,
  ShieldCheck,
  ExternalLink,
  Tag,
  Activity,
  CheckCheck,
  QrCode,
  UserCheck,
  Search,
  Inbox,
  Loader2,
  Edit2,
  Save,
  Download,
} from 'lucide-react';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, SearchFilterBar, StatusBadge } from '@/modules/pharmacy/components';
import { Pagination } from '@/components/ui/Pagination';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import {
  collectSampleApi,
  listLabOrdersApi,
  getLabOrderByIdApi,
  listLabTestsApi,
  listLabSamplesApi,
  getLabSampleByIdApi,
  updateLabSampleApi,
  listLabReportsApi,
  getLabReportByIdApi,
  downloadLabReportFileApi,
  listNursePatientsApi,
  listNursePatientLabTestsApi,
  listPatientsApi,
  listNursesApi,
  listDoctorsApi,
  listDepartmentsApi,
  parseNurseId,
  clearApiCache,
  fetchAllPaginatedApi,
  resolveAuthenticatedNurseIdApi,
  type LabReport as ApiLabReport,
  type LabSample as ApiLabSample,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';
import { matchLoggedInNurse, resolveValidEntityId } from '../services/nurseIdentityRules';
import {
  unwrapApiObject,
  unwrapApiPaginated,
  isCollectedSampleStatus,
  resolveLabOrderEffectiveStatus,
  formatLabStatusLabel,
  selectBestSampleForOrder,
  selectBestLabReportForOrder,
  buildLabOrdersQueryParams,
  matchesLabOrderPriority,
  matchesLabOrderFilters,
  flattenGroupedLabOrderItems,
  mergeLabOrderItems,
} from '../services/nurseLabStatusRules';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const SAMPLE_TYPES = [
  'Blood (Venous / Whole Blood)',
  'Blood (Serum - Clot Activator)',
  'Blood (Plasma - Heparin/EDTA)',
  'Blood (Arterial - ABG)',
  'Urine (Clean Catch / Midstream)',
  'Swab (Throat / Nasopharyngeal)',
  'Sputum',
  'Stool',
  'Cerebrospinal Fluid (CSF)',
  'Biopsy / Tissue',
  'Peritoneal / Pleural Fluid',
  'Other (Clinical Specimen)',
];

const SAMPLE_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'collected', label: 'Collected' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
];

interface EnhancedTestOrder {
  id: string;
  testOrderId?: number;
  labTestId?: number;
  orderNumber?: string;
  patientId: string;
  patientName: string;
  patientCode?: string;
  testType: string;
  testCode?: string;
  department?: string;
  priority: string;
  status?: string;
  orderDate?: string;
  orderedAt?: string;
  orderedBy?: string;
  doctorCode?: string;
  createdBy?: string;
  appointmentId?: string | number | null;
  turnaroundTime?: string;
  createdAt?: string;
  sampleCollected: boolean;
  sampleId?: number | string;
  sampleCode?: string;
  sampleStatus?: string;
  sampleVolume?: string;
  sampleNotes?: string;
  eta: string;
  doctorName: string;
  doctorInstruction: string;
  room: string;
  sampleType: string;
  collectedAt?: string;
}

export interface EnhancedLabSample {
  id: string | number;
  sampleCode: string;
  testOrderId: number;
  labTestId?: number;
  orderNumber?: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  room: string;
  testType: string;
  testCode?: string;
  department?: string;
  priority?: string;
  turnaroundTime?: string;
  orderedBy?: string;
  doctorCode?: string;
  createdBy?: string;
  orderedAt?: string;
  appointmentId?: string | number | null;
  sampleType: string;
  collectedAt: string;
  collectionDate: string;
  collectedBy: string;
  status: string;
  volume: string;
  vialCondition?: string;
  notes: string;
  doctorName: string;
  createdAt: string;
}

interface EnhancedLabReport {
  id: string;
  reportId?: number | null;
  reportNumber: string;
  orderNumber?: string;
  testOrderId: number;
  patientId: string;
  patientName: string;
  patientCode?: string;
  room?: string;
  testType: string;
  testCode?: string;
  category?: string;
  sampleType?: string;
  priority?: string;
  orderedBy: string;
  status: string;
  result: string;
  remarks?: string | null;
  date: string;
  critical: boolean;
  technicianVerifiedBy?: number | null;
  technicianVerifiedAt?: string | null;
  technicianRemarks?: string | null;
  doctorVerifiedBy?: number | null;
  doctorVerifiedAt?: string | null;
  doctorRemarks?: string | null;
  approvedBy?: number | null;
  approvedAt?: string | null;
  generatedAt?: string | null;
  createdAt?: string | null;
  orderedAt?: string | null;
  completedAt?: string | null;
  reportPath?: string | null;
}

function priorityBadgeClass(priority?: string) {
  const p = (priority || 'normal').toLowerCase();
  if (p.includes('critical') || p.includes('stat')) return 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400';
  if (p.includes('urgent') || p.includes('high')) return 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400';
  return 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20 text-blue-700 dark:text-blue-400';
}

function statusBadgeClass(status?: string) {
  const s = (status || 'pending').toLowerCase().trim();
  if (s.includes('reject') || s.includes('declin') || s.includes('cancel')) {
    return 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400';
  }
  if (s.includes('collect') || s.includes('appr') || s.includes('verif')) {
    return 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400';
  }
  if (s.includes('complete')) {
    return 'bg-purple-50 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20 text-purple-700 dark:text-purple-400';
  }
  if (s.includes('progress') || s.includes('transit') || s.includes('receiv') || s.includes('process')) {
    return 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20 text-blue-700 dark:text-blue-400';
  }
  return 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400';
}

function formatLabDateTime(dateStr?: string | null): string {
  if (!dateStr || dateStr === '—' || !dateStr.trim()) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return dateStr;
  }
}

function toDateTimeLocalInput(dateStr?: string | null): string {
  if (!dateStr || dateStr === '—' || !dateStr.trim()) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function NurseLabPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
  } = useApp();

  const { toast } = useToast();

  const toastRef = useRef(toast);
  toastRef.current = toast;

  const fetchIdRef = useRef(0);
  const lastAutoFetchKeyRef = useRef<string | null>(null);
  const hasLoadedReportsRef = useRef<boolean>(false);
  const reportsSeqRef = useRef(0);
  const sampleModalReqRef = useRef(0);
  const reportModalReqRef = useRef(0);
  const printTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (printTimerRef.current !== null) {
        window.clearTimeout(printTimerRef.current);
      }
    };
  }, []);

  // Registered nurses from backend API to accurately resolve nurse primary key
  const [availableNurses, setAvailableNurses] = useState<any[]>([]);
  const [resolvedNurseId, setResolvedNurseId] = useState<number | null>(null);
  const [nursesLoaded, setNursesLoaded] = useState<boolean>(false);

  // Load registered nurses from database on mount to resolve authoritative nurse_id
  useEffect(() => {
    let isMounted = true;
    setNursesLoaded(false);
    async function loadRegisteredNurses() {
      try {
        const [items, authoritativeId] = await Promise.all([
          fetchAllPaginatedApi((p) => listNursesApi(p)),
          resolveAuthenticatedNurseIdApi(currentUser, { forceRefresh: false }),
        ]);

        if (!isMounted) return;
        const mapped = items.map((n: any) => ({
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
        setAvailableNurses(mapped);

        const matchedRecord = matchLoggedInNurse(mapped, {
          authUserId: resolveValidEntityId(currentUser?.id),
          dbId: resolveValidEntityId(currentUser?.dbId),
          email: currentUser?.email,
          name: currentUser?.name,
          userCode: currentUser?.userCode,
          explicitStaffId: resolveValidEntityId((currentUser as any)?.nurseId ?? currentNurseId),
        });
        const finalId =
          resolveValidEntityId(authoritativeId) ??
          resolveValidEntityId(matchedRecord?.id) ??
          (parseNurseId(currentNurseId || (currentUser as any)?.nurseId || (currentUser as any)?.nurse_id) || null);
        setResolvedNurseId(finalId);
      } catch (err) {
        console.warn('Failed to load registered nurses in NurseLabPage:', err);
        if (isMounted) {
          const fallbackId = parseNurseId(
            currentNurseId || (currentUser as any)?.nurseId || (currentUser as any)?.nurse_id || currentUser?.dbId
          );
          setResolvedNurseId(fallbackId || null);
        }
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
  }, [currentUser, currentNurseId]);

  // Match logged-in nurse in database registered nurses list if available using strict identity matching
  const loggedInNurseRecord = useMemo(() => {
    if (!availableNurses || availableNurses.length === 0) return null;
    return matchLoggedInNurse(availableNurses, {
      authUserId: resolveValidEntityId(currentUser?.id),
      dbId: resolveValidEntityId(currentUser?.dbId),
      email: currentUser?.email,
      name: currentUser?.name,
      userCode: currentUser?.userCode,
      explicitStaffId: resolveValidEntityId((currentUser as any)?.nurseId ?? currentNurseId ?? resolvedNurseId),
    });
  }, [availableNurses, currentUser, currentNurseId, resolvedNurseId]);

  const nurseId = useMemo(() => {
    return Number(loggedInNurseRecord?.id || resolvedNurseId || 0);
  }, [loggedInNurseRecord, resolvedNurseId]);

  const nurseDisplayName = currentUser?.name || (currentUser as any)?.full_name || loggedInNurseRecord?.name || 'Nurse';
  const nurseDisplayNameRef = useRef(nurseDisplayName);
  nurseDisplayNameRef.current = nurseDisplayName;

  const [tab, setTab] = useState<'requests' | 'reports'>('requests');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchingOrders, setSearchingOrders] = useState(false);
  const [searchedOrders, setSearchedOrders] = useState<EnhancedTestOrder[] | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Nurse's assigned patients state - GET /api/v1/nurses/{nurse_id}/patients
  const [assignedPatients, setAssignedPatients] = useState<any[]>([]);
  // Hospital patients fetched from GET /api/v1/patients
  const [backendPatients, setBackendPatients] = useState<any[]>([]);

  // Lab Orders state - strictly fetched from GET /api/v1/lab/orders
  const [orders, setOrders] = useState<EnhancedTestOrder[]>([]);

  // Lab Samples state - strictly fetched from GET /api/v1/lab/samples (Swagger: List Samples)
  const [samples, setSamples] = useState<EnhancedLabSample[]>([]);

  // Lab Reports state - strictly fetched from GET /api/v1/lab/reports
  const [reports, setReports] = useState<EnhancedLabReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);

  const assignedPatientsRef = useRef<any[]>([]);
  assignedPatientsRef.current = assignedPatients;
  const backendPatientsRef = useRef<any[]>([]);
  backendPatientsRef.current = backendPatients;
  const ordersRef = useRef<EnhancedTestOrder[]>([]);
  ordersRef.current = orders;
  const samplesRef = useRef<EnhancedLabSample[]>([]);
  samplesRef.current = samples;
  const rawSampleLookupRef = useRef<Map<number, any>>(new Map());
  const orderQuerySeqRef = useRef(0);
  const hasActiveOrderQueryRef = useRef(false);

  // Sample Detail Modal state - GET /api/v1/lab/samples/{sample_id}
  const [selectedSample, setSelectedSample] = useState<EnhancedLabSample | null>(null);
  const [isSampleDetailModalOpen, setIsSampleDetailModalOpen] = useState(false);
  const [loadingSampleDetail, setLoadingSampleDetail] = useState(false);
  const [isEditingSample, setIsEditingSample] = useState(false);
  const [isUpdatingSample, setIsUpdatingSample] = useState(false);
  const [editSampleForm, setEditSampleForm] = useState({
    sampleType: 'Blood (Venous / Whole Blood)',
    status: 'collected',
    volume: '',
    vialCondition: '',
    collectionDate: '',
    notes: '',
  });

  // Reference caches for Lab Tests, Doctors, and Departments to enrich order/sample tracking details
  const labTestsByIdRef = useRef<Map<number, any>>(new Map());
  const labTestsByNameRef = useRef<Map<string, any>>(new Map());
  const doctorsLookupRef = useRef<Map<number, string>>(new Map());
  const departmentsLookupRef = useRef<Map<number, string>>(new Map());
  const availableNursesRef = useRef<any[]>([]);
  availableNursesRef.current = availableNurses;
  // Preserves newly collected samples against momentary stale refresh responses
  const recentlyCollectedSamplesRef = useRef<Map<number, any>>(new Map());

  // Sample Collection Modal state - POST /api/v1/lab/samples
  const [collectingOrder, setCollectingOrder] = useState<EnhancedTestOrder | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sampleForm, setSampleForm] = useState({
    testOrderId: 1,
    sampleType: 'Blood (Venous / Whole Blood)',
    volume: '5 ml',
    notes: '',
    collectionDate: new Date().toISOString().slice(0, 16),
  });

  // Report Detail Modal state - GET /api/v1/lab/reports/{report_id}
  const [selectedReport, setSelectedReport] = useState<EnhancedLabReport | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [loadingReportDetail, setLoadingReportDetail] = useState(false);
  const [downloadingReportId, setDownloadingReportId] = useState<string | null>(null);

  // Comprehensive match for patients assigned to the logged-in nurse
  const isPatientAssigned = useCallback(
    (pId?: string | number, pCode?: string, pName?: string) => {
      if (!assignedPatients || assignedPatients.length === 0) return false;
      const cleanPid = pId !== undefined && pId !== null ? String(pId).trim().toLowerCase() : '';
      const numPid = cleanPid ? Number(cleanPid.replace(/\D/g, '')) : NaN;
      const cleanPCode = pCode ? String(pCode).trim().toLowerCase() : '';
      const cleanPName = pName ? String(pName).trim().toLowerCase() : '';

      return assignedPatients.some(p => {
        const assignedIdStr = String(p.id || (p as any).dbId || (p as any).patient_id || '').trim().toLowerCase();
        const assignedNum = assignedIdStr ? Number(assignedIdStr.replace(/\D/g, '')) : NaN;
        const assignedCode = String(p.patient_code || (p as any).code || (p as any).patientCode || '').trim().toLowerCase();
        const assignedName = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || (p as any).patient_name || '';
        const cleanAssignedName = assignedName.toLowerCase().trim();

        // 1. Direct ID match (string or numeric)
        if (cleanPid && (assignedIdStr === cleanPid || (!isNaN(numPid) && !isNaN(assignedNum) && numPid === assignedNum))) return true;
        // 2. Patient code match
        if (cleanPCode && assignedCode && (cleanPCode === assignedCode || cleanPCode.includes(assignedCode) || assignedCode.includes(cleanPCode))) return true;
        // 3. Name match
        if (cleanPName && cleanAssignedName && (cleanPName === cleanAssignedName || cleanPName.includes(cleanAssignedName) || cleanAssignedName.includes(cleanPName))) return true;

        return false;
      });
    },
    [assignedPatients]
  );

  // Dropdown options populated with assigned patients and all hospital patients
  const patientOptions = useMemo(() => {
    const map = new Map<string, { id: string; name: string; code: string; room?: string; isAssigned?: boolean }>();

    assignedPatients.forEach(p => {
      const id = String(p.id || (p as any).dbId);
      const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${id}`;
      const code = p.patient_code || (p as any).code || `P-${id}`;
      const room =
        p.bed_allocation?.bed_number ||
        p.room ||
        p.ward ||
        (p.bed_allocation ? `Bed ${p.bed_allocation.bed_id}` : undefined);
      map.set(id, { id, name, code, room, isAssigned: true });
    });

    backendPatients.forEach(p => {
      const id = String(p.id || (p as any).dbId);
      if (!map.has(id)) {
        const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${id}`;
        const code = p.patient_code || (p as any).code || `P-${id}`;
        const room =
          p.bed_allocation?.bed_number ||
          p.room ||
          p.ward ||
          (p.bed_allocation ? `Bed ${p.bed_allocation.bed_id}` : undefined);
        map.set(id, { id, name, code, room, isAssigned: false });
      }
    });

    return Array.from(map.values());
  }, [assignedPatients, backendPatients]);



  const fetchAllPages = useCallback(
    async (
      fetcher: (params: { page: number; size: number }) => Promise<any>,
      maxPages = 10
    ): Promise<any[]> => {
      const firstRes = await fetcher({ page: 1, size: 20 });
      const firstPage = unwrapApiPaginated(firstRes);
      const allItems = [...firstPage.items];
      const totalPages = Math.min(firstPage.pages, maxPages);
      if (totalPages > 1) {
        const rest = await Promise.allSettled(
          Array.from({ length: totalPages - 1 }, (_, i) => fetcher({ page: i + 2, size: 20 }))
        );
        rest.forEach((entry) => {
          if (entry.status === 'fulfilled' && entry.value) {
            allItems.push(...unwrapApiPaginated(entry.value).items);
          }
        });
      }
      const seenIds = new Set<string>();
      return allItems.filter((item) => {
        const key = item?.id !== undefined && item?.id !== null ? String(item.id) : '';
        if (!key) return true;
        if (seenIds.has(key)) return false;
        seenIds.add(key);
        return true;
      });
    },
    []
  );

  // Fetch GET /api/v1/lab/orders scoped by each assigned patient_id as well as hospital-wide
  const fetchLabOrdersForAssignedPatients = useCallback(
    async (
      patientsList: any[],
      queryOpts?: { search?: string; priority?: string; status?: string }
    ): Promise<{ items: any[]; succeeded: boolean }> => {
      const uniquePatientIds = Array.from(
        new Set(
          (Array.isArray(patientsList) ? patientsList : [])
            .map((p) => Number(p?.dbId || p?.patient_id || String(p?.id ?? '').replace(/\D/g, '')))
            .filter((id) => Number.isInteger(id) && id > 0)
        )
      );

      const baseParams = buildLabOrdersQueryParams({
        page: 1,
        size: 20,
        search: queryOpts?.search,
        priority: queryOpts?.priority,
        status: queryOpts?.status,
      });

      const [hospitalSettled, ...perPatientSettled] = await Promise.allSettled([
        fetchAllPages((p) => listLabOrdersApi({ ...baseParams, page: p.page, size: p.size }), 25),
        ...uniquePatientIds.map((pid) =>
          fetchAllPages((p) => listLabOrdersApi({ ...baseParams, patient_id: pid, page: p.page, size: p.size }), 50)
        ),
      ]);

      const collectedLists: any[][] = [];
      let succeeded = false;

      if (hospitalSettled.status === 'fulfilled' && Array.isArray(hospitalSettled.value)) {
        collectedLists.push(hospitalSettled.value);
        succeeded = true;
      }

      perPatientSettled.forEach((res) => {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
          collectedLists.push(res.value);
          succeeded = true;
        }
      });

      return {
        items: mergeLabOrderItems(collectedLists),
        succeeded,
      };
    },
    [fetchAllPages]
  );

  const patchOrderInLists = useCallback(
    (updater: (list: EnhancedTestOrder[]) => EnhancedTestOrder[]) => {
      setOrders(updater);
      setSearchedOrders((prev) => (prev ? updater(prev) : null));
    },
    []
  );

  const mapRawLabOrders = useCallback(
    (
      rawOrdersList: any[],
      sampleMap: Map<number, any>,
      assignedPatList: any[],
      hospPatList: any[]
    ): EnhancedTestOrder[] => {
      const resolvePat = (pId: any) => {
        if (!pId) return { name: '', code: '', room: '—' };
        const sId = String(pId);
        const found =
          assignedPatList.find((p) => String(p.id || (p as any).dbId) === sId) ||
          hospPatList.find((p) => String(p.id || (p as any).dbId) === sId);
        if (found) {
          const fullName = `${found.first_name || ''} ${found.last_name || ''}`.trim() || found.name;
          const code = found.patient_code || `P-${found.id || (found as any).dbId}`;
          const room =
            found.bed_allocation?.bed_number ||
            found.room ||
            found.ward ||
            (found.bed_allocation ? `Bed ${found.bed_allocation.bed_id}` : '—');
          return { name: fullName || `Patient #${sId}`, code, room };
        }
        return { name: `Patient #${sId}`, code: `P-${sId}`, room: '—' };
      };

      const flattenedOrders = flattenGroupedLabOrderItems(rawOrdersList);

      return flattenedOrders.map((item, idx) => {
        const pInfo = resolvePat(item.patient_id);
        const orderIdNum = Number(
          item.id || item.order_id || item.test_order_id || (item as any).orderId || (item as any).testOrderId || 0
        );
        const recentSample = orderIdNum ? recentlyCollectedSamplesRef.current.get(orderIdNum) : undefined;
        const linkedSample =
          recentSample ||
          (orderIdNum ? sampleMap.get(orderIdNum) : sampleMap.get(Number(item.id)));

        const testId = Number(item?.lab_test_id || item?.test_id || linkedSample?.lab_test_id || 0);
        const candidateTestName =
          item?.lab_test?.test_name ||
          item?.test_name ||
          item?.test_type ||
          item?.testType ||
          linkedSample?.test_name ||
          linkedSample?.test_type ||
          '';
        const matchedTest =
          item?.lab_test ||
          (testId ? labTestsByIdRef.current.get(testId) : undefined) ||
          (candidateTestName
            ? labTestsByNameRef.current.get(String(candidateTestName).trim().toLowerCase())
            : undefined);

        const testName = matchedTest?.test_name || candidateTestName || 'Laboratory Test';
        const testCode =
          item?.lab_test?.test_code ||
          matchedTest?.test_code ||
          item?.test_code ||
          linkedSample?.test_code ||
          '—';

        const deptId = Number(item?.department_id || matchedTest?.department_id || 0);
        const department =
          item?.department_name ||
          item?.department ||
          item?.lab_test?.department ||
          matchedTest?.department ||
          (deptId ? departmentsLookupRef.current.get(deptId) : undefined) ||
          item?.lab_test?.category ||
          matchedTest?.category ||
          linkedSample?.department ||
          '—';

        const rawTurnaroundHours =
          item?.lab_test?.turnaround_hours ??
          matchedTest?.turnaround_hours ??
          item?.turnaround_hours;
        const turnaroundTime =
          rawTurnaroundHours !== undefined && rawTurnaroundHours !== null && rawTurnaroundHours !== ''
            ? `${rawTurnaroundHours} hrs`
            : item?.turnaround_time || item?.eta || linkedSample?.turnaround_time || '—';

        const docId = Number(item?.doctor_id || linkedSample?.doctor_id || 0);
        const orderedBy =
          item?.doctor_name ||
          item?.ordered_by ||
          (docId ? doctorsLookupRef.current.get(docId) : undefined) ||
          item?.doctor?.name ||
          linkedSample?.doctor_name ||
          item?.created_by_name ||
          '—';
        const doctorCode =
          item?.doctor_code ||
          item?.doctor?.doctor_code ||
          linkedSample?.doctor_code ||
          '';
        const rawCreatedById = item?.created_by ?? linkedSample?.created_by;
        const createdBy =
          item?.created_by_name ||
          linkedSample?.created_by_name ||
          (rawCreatedById !== undefined && rawCreatedById !== null && rawCreatedById !== ''
            ? `#${rawCreatedById}`
            : '—');

        const orderedAt =
          item?.ordered_at ||
          item?.request_date ||
          item?.created_at ||
          item?.order_date ||
          linkedSample?.ordered_at ||
          linkedSample?.created_at ||
          '—';
        const appointmentId =
          item?.appointment_id !== undefined && item?.appointment_id !== null
            ? item.appointment_id
            : linkedSample?.appointment_id !== undefined && linkedSample?.appointment_id !== null
            ? linkedSample.appointment_id
            : '—';
        const sampleType =
          (linkedSample?.sample_type && linkedSample.sample_type !== '—' ? linkedSample.sample_type : '') ||
          item?.sample_type ||
          item?.lab_test?.sample_type ||
          matchedTest?.sample_type ||
          '—';
        const priority = String(item?.priority || linkedSample?.priority || 'normal').toLowerCase();

        const isSampleCollected =
          Boolean(linkedSample) ||
          isCollectedSampleStatus(item.status) ||
          Boolean(item.sample_collected) ||
          Boolean(item.sample_id || item.sampleId || item.sample_code);
        const effectiveStatus = resolveLabOrderEffectiveStatus({
          orderStatus: item.status,
          sampleStatus: linkedSample?.status,
          sampleCollected: isSampleCollected,
        });

        return {
          id: String(item.id || item.order_id || item.test_order_id || `TO-${100 + idx}`),
          testOrderId: orderIdNum || undefined,
          labTestId: testId || Number(matchedTest?.id || 0) || undefined,
          orderNumber: item.order_number,
          patientId: String(item.patient_id || ''),
          patientName: item.patient_name || item.patientName || pInfo.name,
          patientCode: item.patient_code || pInfo.code,
          testType: testName,
          testCode,
          department,
          priority,
          status: effectiveStatus,
          orderDate: item.order_date || (item.created_at ? item.created_at.split('T')[0] : '—'),
          orderedAt,
          orderedBy,
          doctorCode,
          createdBy,
          appointmentId,
          turnaroundTime,
          createdAt: item.created_at || item.order_date || new Date().toISOString(),
          sampleCollected: isSampleCollected,
          sampleId: linkedSample?.id || item.sample_id || item.sampleId,
          sampleCode: linkedSample?.sample_code || item.sample_code,
          sampleStatus: effectiveStatus,
          sampleVolume: linkedSample?.volume,
          sampleNotes: linkedSample?.notes || item.notes || item.instructions,
          eta: turnaroundTime,
          doctorName: orderedBy,
          doctorInstruction: item.instructions || item.clinical_notes || item.notes || '—',
          room: pInfo.room || item.room || '—',
          sampleType,
          collectedAt: linkedSample?.collected_at
            ? new Date(linkedSample.collected_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : undefined,
        };
      });
    },
    []
  );

  // Fetch Swagger GET /api/v1/nurses/{nurse_id}/patients/{patient_id}/lab-tests for assigned patients
  const fetchNursePatientLabTestsForAssigned = useCallback(
    async (activeNurseId: number, patientsList: any[]) => {
      if (!activeNurseId || activeNurseId <= 0 || !Array.isArray(patientsList) || patientsList.length === 0) {
        return [] as Array<{ patient: any; item: any }>;
      }
      const uniquePatients = new Map<number, any>();
      patientsList.forEach((p) => {
        const numericPid = Number(p?.dbId || p?.patient_id || String(p?.id ?? '').replace(/\D/g, ''));
        if (Number.isInteger(numericPid) && numericPid > 0 && !uniquePatients.has(numericPid)) {
          uniquePatients.set(numericPid, p);
        }
      });
      const patientEntries = Array.from(uniquePatients.entries());
      const settled = await Promise.allSettled(
        patientEntries.map(([pId]) =>
          fetchAllPages((p) =>
            listNursePatientLabTestsApi(activeNurseId, pId, {
              ...p,
              sort_by: 'ordered_at',
              sort_order: 'desc',
            })
          )
        )
      );
      const pairs: Array<{ patient: any; item: any }> = [];
      settled.forEach((res, idx) => {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
          const pat = patientEntries[idx][1];
          res.value.forEach((item: any) => {
            if (item && typeof item === 'object') {
              pairs.push({ patient: pat, item });
            }
          });
        }
      });
      return pairs;
    },
    [fetchAllPages]
  );

  // Build unified report/test rows combining GET /nurses/{nurse_id}/patients/{patient_id}/lab-tests with /lab/reports
  const buildAssignedLabReportRows = useCallback(
    (opts: {
      nurseLabTestPairs: Array<{ patient: any; item: any }>;
      rawReportItems: any[];
      orderById: Map<number, any>;
      sampleByOrderId: Map<number, any>;
      resolvePatient: (pId: any) => { name: string; code: string; room: string; patientObj: any };
    }): EnhancedLabReport[] => {
      const { nurseLabTestPairs, rawReportItems, orderById, sampleByOrderId, resolvePatient } = opts;
      const reportByOrderId = new Map<number, any>();
      const candidateOrderIds = new Set<number>();
      rawReportItems.forEach((r: any) => {
        const oid = Number(r?.test_order_id || r?.order_id || 0);
        if (oid > 0) candidateOrderIds.add(oid);
      });
      candidateOrderIds.forEach((oid) => {
        const bestReport = selectBestLabReportForOrder(rawReportItems, { testOrderId: oid });
        if (bestReport) {
          reportByOrderId.set(oid, bestReport);
        }
      });

      const formatShortDate = (rawDate?: string | null) => {
        if (!rawDate) return '—';
        if (String(rawDate).includes('T')) return String(rawDate).split('T')[0];
        const parsed = new Date(String(rawDate));
        return isNaN(parsed.getTime()) ? String(rawDate) : parsed.toLocaleDateString();
      };

      const seenOrderIds = new Set<number>();
      const rows: EnhancedLabReport[] = [];

      nurseLabTestPairs.forEach(({ patient, item: lt }, idx) => {
        const orderId = Number(lt.id || lt.test_order_id || lt.order_id || 0);
        if (orderId > 0) seenOrderIds.add(orderId);

        const linkedOrder = orderId > 0 ? orderById.get(orderId) : undefined;
        const linkedSample = orderId > 0 ? sampleByOrderId.get(orderId) : undefined;
        const linkedReport =
          selectBestLabReportForOrder(rawReportItems, {
            testOrderId: orderId,
            reportNumber: lt.order_number || linkedOrder?.order_number,
          }) || (orderId > 0 ? reportByOrderId.get(orderId) : undefined);

        const effectivePatientId =
          linkedReport?.patient_id ||
          linkedOrder?.patient_id ||
          linkedSample?.patient_id ||
          patient?.dbId ||
          patient?.patient_id ||
          patient?.id ||
          '';
        const pInfo = resolvePatient(effectivePatientId);

        const patientFullName =
          `${patient?.first_name || ''} ${patient?.last_name || ''}`.trim() || patient?.name || '';
        const displayPatientName =
          linkedReport?.patient_name ||
          linkedOrder?.patient_name ||
          linkedSample?.patient_name ||
          patientFullName ||
          pInfo.name ||
          (effectivePatientId ? `Patient #${effectivePatientId}` : '—');

        const displayPatientCode =
          linkedReport?.patient_code ||
          linkedOrder?.patient_code ||
          linkedSample?.patient_code ||
          patient?.patient_code ||
          pInfo.code ||
          (effectivePatientId ? `P-${effectivePatientId}` : '—');

        const displayRoom =
          linkedOrder?.room ||
          linkedSample?.room ||
          patient?.bed_allocation?.bed_number ||
          patient?.room ||
          pInfo.room ||
          '—';

        const displayTestType =
          lt.test_name ||
          linkedReport?.test_name ||
          linkedReport?.test_type ||
          linkedOrder?.lab_test?.test_name ||
          linkedOrder?.test_name ||
          linkedSample?.test_type ||
          'Diagnostic Investigation';

        const docId = Number(linkedOrder?.doctor_id || linkedSample?.doctor_id || 0);
        const displayDoctor =
          linkedReport?.doctor_name ||
          linkedReport?.ordered_by ||
          lt.doctor_name ||
          lt.ordered_by ||
          linkedOrder?.doctor_name ||
          (docId ? doctorsLookupRef.current.get(docId) : undefined) ||
          linkedSample?.doctor_name ||
          '—';

        const rawStatus = String(linkedReport?.status || lt.status || 'pending').toLowerCase().trim();
        const displayDate = formatShortDate(
          linkedReport?.approved_at ||
            linkedReport?.generated_at ||
            lt.completed_at ||
            lt.request_date ||
            linkedReport?.created_at ||
            lt.created_at
        );

        const displayResult =
          linkedReport?.summary ||
          linkedReport?.remarks ||
          linkedReport?.result ||
          linkedReport?.findings ||
          lt.result_summary ||
          lt.notes ||
          (rawStatus.includes('comp') || rawStatus.includes('appr') || rawStatus.includes('verif')
            ? 'Verified Diagnostic Report'
            : 'Pending laboratory result');

        const isCritical = Boolean(
          linkedReport?.is_critical ||
            linkedReport?.critical ||
            String(lt.priority || '').toLowerCase() === 'stat' ||
            rawStatus === 'critical' ||
            (displayResult && String(displayResult).toLowerCase().includes('critical'))
        );

        const numericReportId = linkedReport?.id || linkedReport?.report_id
          ? Number(linkedReport.id || linkedReport.report_id)
          : null;

        rows.push({
          id: numericReportId ? String(numericReportId) : `LT-${orderId || idx + 1}`,
          reportId: numericReportId,
          reportNumber:
            linkedReport?.report_number ||
            lt.order_number ||
            linkedOrder?.order_number ||
            `ORD-${orderId || idx + 1}`,
          orderNumber: lt.order_number || linkedOrder?.order_number,
          testOrderId: orderId,
          patientId: String(effectivePatientId || ''),
          patientName: displayPatientName,
          patientCode: displayPatientCode,
          room: displayRoom,
          testType: displayTestType,
          testCode: lt.test_code || linkedOrder?.lab_test?.test_code || linkedOrder?.test_code,
          category: lt.category,
          sampleType: lt.sample_type || linkedSample?.sample_type || linkedOrder?.sample_type || linkedOrder?.lab_test?.sample_type || '',
          priority: lt.priority || linkedOrder?.priority || linkedReport?.priority || '',
          orderedBy: displayDoctor,
          status: rawStatus,
          result: displayResult,
          remarks: linkedReport?.remarks || lt.notes || '',
          date: displayDate,
          critical: isCritical,
          technicianVerifiedBy: linkedReport?.technician_verified_by,
          technicianVerifiedAt: linkedReport?.technician_verified_at,
          technicianRemarks: linkedReport?.technician_remarks,
          doctorVerifiedBy: linkedReport?.doctor_verified_by,
          doctorVerifiedAt: linkedReport?.doctor_verified_at,
          doctorRemarks: linkedReport?.doctor_remarks,
          approvedBy: linkedReport?.approved_by,
          approvedAt: linkedReport?.approved_at || lt.completed_at,
          generatedAt: linkedReport?.generated_at,
          createdAt: linkedReport?.created_at || lt.created_at || lt.request_date,
          orderedAt:
            lt.ordered_at ||
            lt.request_date ||
            linkedOrder?.ordered_at ||
            linkedOrder?.order_date ||
            linkedOrder?.created_at ||
            lt.created_at ||
            null,
          completedAt:
            lt.completed_at ||
            linkedReport?.completed_at ||
            linkedReport?.approved_at ||
            linkedOrder?.completed_at ||
            null,
          reportPath: linkedReport?.report_path || null,
        });
      });

      rawReportItems.forEach((r: any, idx: number) => {
        const oid = Number(r?.test_order_id || 0);
        if (oid > 0 && seenOrderIds.has(oid)) return;

        const linkedOrder = oid > 0 ? orderById.get(oid) : undefined;
        const linkedSample = oid > 0 ? sampleByOrderId.get(oid) : undefined;
        const effectivePatientId = r.patient_id || linkedOrder?.patient_id || linkedSample?.patient_id || '';
        const pInfo = resolvePatient(effectivePatientId);
        const docId = Number(r.doctor_id || linkedOrder?.doctor_id || linkedSample?.doctor_id || 0);

        const displayResult =
          r.summary ||
          r.remarks ||
          r.result ||
          r.findings ||
          (r.status === 'completed' || r.status === 'approved' ? 'Verified Diagnostic Report' : 'Specimen in analysis');
        const statusVal = String(r.status || 'pending').toLowerCase().trim();
        const isCritical = Boolean(
          r.is_critical ||
            r.critical ||
            statusVal === 'critical' ||
            (displayResult && String(displayResult).toLowerCase().includes('critical')) ||
            (r.remarks && String(r.remarks).toLowerCase().includes('critical'))
        );
        const numericReportId = r.id || r.report_id ? Number(r.id || r.report_id) : null;

        rows.push({
          id: String(r.id || r.report_id || `LAB-${100 + idx}`),
          reportId: numericReportId,
          reportNumber: r.report_number || `REP-2026-${String(r.id || idx + 100).padStart(4, '0')}`,
          testOrderId: oid,
          patientId: String(effectivePatientId || ''),
          patientName: r.patient_name || linkedOrder?.patient_name || linkedSample?.patient_name || pInfo.name || '—',
          patientCode: r.patient_code || linkedOrder?.patient_code || linkedSample?.patient_code || pInfo.code || '—',
          room: linkedOrder?.room || linkedSample?.room || pInfo.room || '—',
          testType:
            r.test_name ||
            r.test_type ||
            linkedOrder?.lab_test?.test_name ||
            linkedOrder?.test_name ||
            linkedSample?.test_type ||
            'Diagnostic Investigation',
          sampleType:
            r.sample_type ||
            linkedSample?.sample_type ||
            linkedOrder?.sample_type ||
            linkedOrder?.lab_test?.sample_type ||
            '',
          priority: r.priority || linkedOrder?.priority || '',
          orderedBy:
            r.doctor_name ||
            r.ordered_by ||
            linkedOrder?.doctor_name ||
            (docId ? doctorsLookupRef.current.get(docId) : undefined) ||
            linkedSample?.doctor_name ||
            '—',
          status: statusVal,
          result: displayResult,
          remarks: r.remarks || '',
          date: formatShortDate(r.approved_at || r.generated_at || r.created_at || r.report_date),
          critical: isCritical,
          technicianVerifiedBy: r.technician_verified_by,
          technicianVerifiedAt: r.technician_verified_at,
          technicianRemarks: r.technician_remarks,
          doctorVerifiedBy: r.doctor_verified_by,
          doctorVerifiedAt: r.doctor_verified_at,
          doctorRemarks: r.doctor_remarks,
          approvedBy: r.approved_by,
          approvedAt: r.approved_at,
          generatedAt: r.generated_at,
          createdAt: r.created_at,
          orderedAt:
            r.ordered_at ||
            r.request_date ||
            linkedOrder?.ordered_at ||
            linkedOrder?.order_date ||
            linkedOrder?.created_at ||
            r.created_at ||
            null,
          completedAt: r.completed_at || r.approved_at || linkedOrder?.completed_at || null,
          reportPath: r.report_path,
        });
      });

      return rows;
    },
    []
  );

  // Fetch live assigned patients, orders, samples & reports in one deduplicated API batch
  const handleRefresh = useCallback(
    async (isManual = false, silent = false) => {
      if (!nurseId || nurseId <= 0) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      const currentFetchId = ++fetchIdRef.current;
      if (isManual) {
        setRefreshing(true);
        clearApiCache('/lab');
        clearApiCache('/nurses');
        clearApiCache('/patients');
      } else if (!silent) {
        setLoading(true);
      }

      const unwrapItems = (res: any): any[] => unwrapApiPaginated(res).items;

      try {
        // Fetch all core datasets in a single parallel batch using proper pagination (size: 20)
        const [
          patRes,
          hospRes,
          resOrdersSettled,
          resTestsSettled,
          resDocsSettled,
          resDeptsSettled,
          resSamplesSettled,
          resReportsSettled,
        ] = await Promise.allSettled([
          fetchAllPages((p) => listNursePatientsApi(nurseId, p)),
          fetchAllPages((p) => listPatientsApi(p)),
          fetchAllPages((p) => listLabOrdersApi(p), 25),
          fetchAllPages((p) => listLabTestsApi(p)),
          fetchAllPages((p) => listDoctorsApi(p)),
          fetchAllPages((p) => listDepartmentsApi(p)),
          fetchAllPages((p) => listLabSamplesApi(p), 25),
          fetchAllPages((p) => listLabReportsApi(p), 25),
        ]);

        if (currentFetchId !== fetchIdRef.current) return;

        // 1. Patients resolution (preserve prior assigned patients on transient failure)
        const assignedSucceeded = patRes.status === 'fulfilled' && Array.isArray(patRes.value);
        const hospSucceeded = hospRes.status === 'fulfilled' && Array.isArray(hospRes.value);
        const fetchedAssignedPatients = assignedSucceeded ? patRes.value : [];
        const fetchedHospitalPatients = hospSucceeded ? hospRes.value : backendPatientsRef.current;
        if (hospSucceeded) {
          setBackendPatients(fetchedHospitalPatients);
        }

        const assignedFromHosp = fetchedHospitalPatients.filter(
          (p: any) => Number(p.nurse_id) === Number(nurseId) || String(p.assigned_nurse_id) === String(nurseId)
        );

        const mergedAssigned = assignedSucceeded
          ? [...fetchedAssignedPatients]
          : [...assignedPatientsRef.current];
        assignedFromHosp.forEach((p: any) => {
          const pId = String(p.id || p.dbId);
          if (!mergedAssigned.some(existing => String(existing.id || existing.dbId) === pId)) {
            mergedAssigned.push(p);
          }
        });
        if (assignedSucceeded || hospSucceeded) {
          setAssignedPatients(mergedAssigned);
        }

        // Ensure complete lab orders per assigned patient (Swagger: GET /api/v1/lab/orders?patient_id=...)
        const uniqueAssignedPatientIds = Array.from(
          new Set(
            mergedAssigned
              .map((p: any) => Number(p?.dbId || p?.patient_id || String(p?.id ?? '').replace(/\D/g, '')))
              .filter((id: number) => Number.isInteger(id) && id > 0)
          )
        );

        const perPatientOrdersSettled =
          uniqueAssignedPatientIds.length > 0
            ? await Promise.allSettled(
                uniqueAssignedPatientIds.map((pid) =>
                  fetchAllPages((p) => listLabOrdersApi({ ...p, patient_id: pid }), 50)
                )
              )
            : [];
        if (currentFetchId !== fetchIdRef.current) return;

        const resolvePatientInfo = (pId: any) => {
          if (!pId) {
            return { name: '', code: '', room: '—', patientObj: null };
          }
          const sId = String(pId);
          const found =
            mergedAssigned.find(p => String(p.id || (p as any).dbId) === sId) ||
            fetchedHospitalPatients.find(p => String(p.id || (p as any).dbId) === sId);

          if (found) {
            const fullName = `${found.first_name || ''} ${found.last_name || ''}`.trim() || found.name;
            const code = found.patient_code || `P-${found.id || (found as any).dbId}`;
            const room =
              found.bed_allocation?.bed_number ||
              found.room ||
              found.ward ||
              (found.bed_allocation ? `Bed ${found.bed_allocation.bed_id}` : '—');
            return { name: fullName || `Patient #${sId}`, code, room, patientObj: found };
          }
          return { name: `Patient #${sId}`, code: `P-${sId}`, room: '—', patientObj: null };
        };

        // 2. Metadata lookups (Lab Tests, Doctors, Departments)
        if (resTestsSettled.status === 'fulfilled' && Array.isArray(resTestsSettled.value)) {
          resTestsSettled.value.forEach((t: any) => {
            if (t?.id) labTestsByIdRef.current.set(Number(t.id), t);
            if (t?.test_name) labTestsByNameRef.current.set(String(t.test_name).trim().toLowerCase(), t);
          });
        }

        if (resDocsSettled.status === 'fulfilled' && Array.isArray(resDocsSettled.value)) {
          resDocsSettled.value.forEach((d: any) => {
            const rawName = `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.name || d.full_name || '';
            const formattedName = rawName ? (rawName.toLowerCase().startsWith('dr') ? rawName : `Dr. ${rawName}`) : '';
            if (formattedName) {
              if (d.id) doctorsLookupRef.current.set(Number(d.id), formattedName);
              if (d.user_id) doctorsLookupRef.current.set(Number(d.user_id), formattedName);
            }
          });
        }

        if (resDeptsSettled.status === 'fulfilled' && Array.isArray(resDeptsSettled.value)) {
          resDeptsSettled.value.forEach((dept: any) => {
            const deptName = dept.name || dept.department_name || dept.title || '';
            if (dept?.id && deptName) {
              departmentsLookupRef.current.set(Number(dept.id), String(deptName));
            }
          });
        }

        // 3. Orders (merge hospital-wide + per-assigned-patient /lab/orders; fallback per-patient /lab-tests ONLY if /lab/orders failed)
        const hospitalOrdersSucceeded =
          resOrdersSettled.status === 'fulfilled' && Array.isArray(resOrdersSettled.value);
        const orderListsToMerge: any[][] = [];
        if (hospitalOrdersSucceeded) {
          orderListsToMerge.push(resOrdersSettled.value);
        }
        let perPatientOrdersSucceeded = false;
        perPatientOrdersSettled.forEach((res) => {
          if (res.status === 'fulfilled' && Array.isArray(res.value)) {
            orderListsToMerge.push(res.value);
            perPatientOrdersSucceeded = true;
          }
        });
        const ordersApiSucceeded = hospitalOrdersSucceeded || perPatientOrdersSucceeded;
        let rawOrdersList: any[] = ordersApiSucceeded ? mergeLabOrderItems(orderListsToMerge) : [];

        if (!ordersApiSucceeded && mergedAssigned.length > 0) {
          try {
            const uniquePatients = new Map<string, any>();
            mergedAssigned.forEach(p => {
              const pId = String(p.dbId || Number(String(p.id).replace(/\D/g, '')) || p.id || '');
              if (pId && !uniquePatients.has(pId)) {
                uniquePatients.set(pId, p);
              }
            });
            const uniquePatientList = Array.from(uniquePatients.values());
            const patientLabTestResults = await Promise.allSettled(
              uniquePatientList.map(p => {
                const pId = p.dbId || Number(String(p.id).replace(/\D/g, '')) || p.id;
                return listNursePatientLabTestsApi(nurseId, pId).catch(() => null);
              })
            );
            patientLabTestResults.forEach((res, i) => {
              if (res.status === 'fulfilled' && res.value) {
                const pat = uniquePatientList[i];
                unwrapItems(res.value).forEach((lt: any) => {
                  const ltId = Number(lt.id || lt.test_order_id || lt.order_id);
                  if (ltId && !rawOrdersList.some(o => Number(o.id) === ltId)) {
                    rawOrdersList.push({
                      id: ltId,
                      order_number: lt.order_number || `ORD-${ltId}`,
                      patient_id: pat.id || pat.dbId,
                      patient_name: `${pat.first_name || ''} ${pat.last_name || ''}`.trim() || pat.name,
                      patient_code: pat.patient_code || `P-${pat.id}`,
                      lab_test_id: lt.lab_test_id || lt.test_id,
                      lab_test: lt.lab_test,
                      test_name: lt.test_name || lt.name || 'Laboratory Test',
                      test_code: lt.test_code || lt.lab_test?.test_code,
                      department_id: lt.department_id,
                      department: lt.department || lt.department_name,
                      appointment_id: lt.appointment_id ?? null,
                      status: lt.status || 'ordered',
                      priority: lt.priority || 'routine',
                      doctor_id: lt.doctor_id,
                      doctor_name: lt.doctor_name || lt.ordered_by || lt.created_by_name,
                      doctor_code: lt.doctor_code,
                      created_by: lt.created_by,
                      created_by_name: lt.created_by_name,
                      instructions: lt.instructions || lt.notes || '',
                      notes: lt.notes || lt.instructions || '',
                      ordered_at: lt.ordered_at || lt.created_at,
                      created_at: lt.created_at || lt.ordered_at || new Date().toISOString(),
                    });
                  }
                });
              }
            });
          } catch (err) {
            console.warn('Fallback nurse patient lab tests error:', err);
          }
        }

        const orderLookup = new Map<number, any>();
        rawOrdersList.forEach(o => {
          const oid = Number(o.id || o.test_order_id || 0);
          if (oid > 0) {
            orderLookup.set(oid, o);
          }
        });

        const extractOrderMeta = (orderObj: any, sampleObj?: any) => {
          const testId = Number(orderObj?.lab_test_id || orderObj?.test_id || sampleObj?.lab_test_id || 0);
          const candidateTestName =
            orderObj?.lab_test?.test_name ||
            orderObj?.test_name ||
            orderObj?.test_type ||
            orderObj?.testType ||
            sampleObj?.test_name ||
            sampleObj?.test_type ||
            '';
          const matchedTest =
            orderObj?.lab_test ||
            (testId ? labTestsByIdRef.current.get(testId) : undefined) ||
            (candidateTestName ? labTestsByNameRef.current.get(String(candidateTestName).trim().toLowerCase()) : undefined);

          const testName = matchedTest?.test_name || candidateTestName || 'Laboratory Test';
          const testCode =
            orderObj?.lab_test?.test_code ||
            matchedTest?.test_code ||
            orderObj?.test_code ||
            sampleObj?.test_code ||
            '—';

          const deptId = Number(orderObj?.department_id || matchedTest?.department_id || 0);
          const department =
            orderObj?.department_name ||
            orderObj?.department ||
            orderObj?.lab_test?.department ||
            matchedTest?.department ||
            (deptId ? departmentsLookupRef.current.get(deptId) : undefined) ||
            orderObj?.lab_test?.category ||
            matchedTest?.category ||
            sampleObj?.department ||
            '—';

          const rawTurnaroundHours =
            orderObj?.lab_test?.turnaround_hours ??
            matchedTest?.turnaround_hours ??
            orderObj?.turnaround_hours;
          const turnaroundTime =
            rawTurnaroundHours !== undefined && rawTurnaroundHours !== null && rawTurnaroundHours !== ''
              ? `${rawTurnaroundHours} hrs`
              : orderObj?.turnaround_time || orderObj?.eta || sampleObj?.turnaround_time || '—';

          const docId = Number(orderObj?.doctor_id || sampleObj?.doctor_id || 0);
          const orderedBy =
            orderObj?.doctor_name ||
            orderObj?.ordered_by ||
            (docId ? doctorsLookupRef.current.get(docId) : undefined) ||
            orderObj?.doctor?.name ||
            sampleObj?.doctor_name ||
            orderObj?.created_by_name ||
            '—';
          const doctorCode =
            orderObj?.doctor_code ||
            orderObj?.doctor?.doctor_code ||
            sampleObj?.doctor_code ||
            '';
          const rawCreatedById = orderObj?.created_by ?? sampleObj?.created_by;
          const createdBy =
            orderObj?.created_by_name ||
            sampleObj?.created_by_name ||
            (rawCreatedById !== undefined && rawCreatedById !== null && rawCreatedById !== '' ? `#${rawCreatedById}` : '—');

          const orderedAt =
            orderObj?.ordered_at ||
            orderObj?.created_at ||
            orderObj?.order_date ||
            sampleObj?.ordered_at ||
            sampleObj?.created_at ||
            '—';

          const appointmentId =
            orderObj?.appointment_id !== undefined && orderObj?.appointment_id !== null
              ? orderObj.appointment_id
              : sampleObj?.appointment_id !== undefined && sampleObj?.appointment_id !== null
              ? sampleObj.appointment_id
              : '—';

          const sampleType =
            sampleObj?.sample_type ||
            orderObj?.sample_type ||
            orderObj?.lab_test?.sample_type ||
            matchedTest?.sample_type ||
            '—';

          const priority = (orderObj?.priority || sampleObj?.priority || 'routine').toLowerCase();

          return {
            labTestId: testId || Number(matchedTest?.id || 0) || undefined,
            testName,
            testCode,
            department,
            turnaroundTime,
            orderedBy,
            doctorCode,
            createdBy,
            orderedAt,
            appointmentId,
            sampleType,
            priority,
          };
        };

        // 4. Samples mapping
        const fetchedSamplesList: any[] =
          resSamplesSettled.status === 'fulfilled'
            ? (Array.isArray(resSamplesSettled.value)
                ? resSamplesSettled.value
                : unwrapItems(resSamplesSettled.value))
            : [];

        // Reconcile newly collected local samples against backend list
        const rawSamplesList: any[] = [...fetchedSamplesList];
        const fetchedOrderIds = new Set(
          fetchedSamplesList.map((s) => Number(s.test_order_id || 0)).filter((id) => id > 0)
        );
        recentlyCollectedSamplesRef.current.forEach((cachedSample, cachedOrderId) => {
          if (fetchedOrderIds.has(cachedOrderId)) {
            recentlyCollectedSamplesRef.current.delete(cachedOrderId);
          } else {
            rawSamplesList.push(cachedSample);
          }
        });

        const sampleLookup = new Map<number, any>();
        rawSamplesList.forEach(s => {
          const sOrderId = Number(s.test_order_id || 0);
          if (sOrderId > 0 && !sampleLookup.has(sOrderId)) {
            const best = selectBestSampleForOrder(rawSamplesList, sOrderId) || s;
            sampleLookup.set(sOrderId, best);
          }
        });
        rawSampleLookupRef.current = sampleLookup;

        const resolveSampleNurseLabel = (collectedByVal: any): string => {
          if (collectedByVal === undefined || collectedByVal === null || collectedByVal === '' || collectedByVal === '—') {
            return nurseDisplayNameRef.current;
          }
          const num = Number(String(collectedByVal).replace(/\D/g, ''));
          if (!isNaN(num) && num > 0) {
            const matchedNurse = availableNursesRef.current.find(
              (n) => Number(n.id) === num || Number(n.user_id) === num
            );
            if (matchedNurse?.name) return matchedNurse.name;
            return `Nurse #${num}`;
          }
          return String(collectedByVal);
        };

        const mappedSamples: EnhancedLabSample[] = rawSamplesList.map((s, idx) => {
          const linkedOrder = orderLookup.get(Number(s.test_order_id));
          const effectivePatientId = linkedOrder?.patient_id || s.patient_id;
          const pInfo = resolvePatientInfo(effectivePatientId);
          const meta = extractOrderMeta(linkedOrder, s);

          const displayPatientName =
            linkedOrder?.patient_name ||
            s.patient_name ||
            (pInfo.patientObj ? pInfo.name : '') ||
            (effectivePatientId ? `Patient #${effectivePatientId}` : '') ||
            (s.test_order_id ? `Order #${s.test_order_id} Patient` : `Sample #${s.id || idx + 1}`);

          const displayPatientCode =
            linkedOrder?.patient_code ||
            s.patient_code ||
            (pInfo.patientObj ? pInfo.code : '') ||
            (effectivePatientId ? `P-${effectivePatientId}` : `SMP-${s.id || idx + 100}`);

          const resolvedSampleStatus = resolveLabOrderEffectiveStatus({
            orderStatus: linkedOrder?.status,
            sampleStatus: s.status,
            sampleCollected: true,
          });

          return {
            id: Number(s.id) || String(s.id || `SMP-${idx + 1}`),
            sampleCode: s.sample_code || `SMP-${s.id || idx + 100}`,
            testOrderId: Number(s.test_order_id || linkedOrder?.id || 0),
            labTestId: meta.labTestId,
            orderNumber: linkedOrder?.order_number || (s.test_order_id ? `ORD-${s.test_order_id}` : undefined),
            patientId: String(effectivePatientId || ''),
            patientName: displayPatientName,
            patientCode: displayPatientCode,
            room: linkedOrder?.room || pInfo.room || '—',
            testType: meta.testName,
            testCode: meta.testCode,
            department: meta.department,
            priority: meta.priority,
            turnaroundTime: meta.turnaroundTime,
            orderedBy: meta.orderedBy,
            doctorCode: meta.doctorCode,
            createdBy: meta.createdBy,
            orderedAt: meta.orderedAt,
            appointmentId: meta.appointmentId,
            sampleType: meta.sampleType,
            collectedAt: s.collected_at
              ? new Date(s.collected_at).toLocaleString()
              : s.collection_date
              ? new Date(s.collection_date).toLocaleString()
              : '—',
            collectionDate: s.collection_date || s.collected_at || '',
            collectedBy: resolveSampleNurseLabel(s.collected_by),
            status: resolvedSampleStatus,
            volume: s.volume || '—',
            vialCondition: s.vial_condition || '',
            notes: s.notes || linkedOrder?.notes || linkedOrder?.instructions || '—',
            doctorName: meta.orderedBy,
            createdAt: s.created_at || s.collection_date || '',
          };
        });
        if (resSamplesSettled.status === 'fulfilled') {
          setSamples(mappedSamples);
        }

        // 5. Orders mapping + synthetic fallback from orphan samples
        let combinedOrders: EnhancedTestOrder[] = [];
        if (rawOrdersList.length > 0) {
          combinedOrders = mapRawLabOrders(
            rawOrdersList,
            sampleLookup,
            mergedAssigned,
            fetchedHospitalPatients
          );
        }

        if (rawSamplesList.length > 0) {
          rawSamplesList.forEach((s) => {
            const orderIdNum = Number(s.test_order_id);
            if (orderIdNum && !orderLookup.has(orderIdNum)) {
              const pInfo = resolvePatientInfo(s.patient_id);
              const meta = extractOrderMeta(null, s);
              const effectiveStatus = resolveLabOrderEffectiveStatus({
                sampleStatus: s.status,
                sampleCollected: true,
              });
              combinedOrders.push({
                id: String(orderIdNum),
                testOrderId: orderIdNum,
                labTestId: meta.labTestId,
                orderNumber: `ORD-${orderIdNum}`,
                patientId: String(s.patient_id || ''),
                patientName: s.patient_name || pInfo.name || `Patient (Order #${orderIdNum})`,
                patientCode: s.patient_code || pInfo.code || `ORD-${orderIdNum}`,
                testType: meta.testName,
                testCode: meta.testCode,
                department: meta.department,
                priority: (meta.priority || 'routine') as 'routine' | 'urgent' | 'stat',
                status: effectiveStatus,
                orderDate: s.collection_date || (s.collected_at ? s.collected_at.split('T')[0] : '—'),
                orderedAt: meta.orderedAt,
                orderedBy: meta.orderedBy,
                doctorCode: meta.doctorCode,
                createdBy: meta.createdBy,
                appointmentId: meta.appointmentId,
                turnaroundTime: meta.turnaroundTime,
                createdAt: s.created_at || s.collected_at || new Date().toISOString(),
                sampleCollected: true,
                sampleId: s.id,
                sampleCode: s.sample_code,
                sampleStatus: effectiveStatus,
                sampleVolume: s.volume,
                sampleNotes: s.notes,
                eta: meta.turnaroundTime,
                doctorName: meta.orderedBy,
                doctorInstruction: s.notes || '—',
                room: pInfo.room || '—',
                sampleType: meta.sampleType,
                collectedAt: s.collected_at
                  ? new Date(s.collected_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : undefined,
              });
            }
          });
        }
        if (ordersApiSucceeded || combinedOrders.length > 0) {
          setOrders(combinedOrders);
          setSearchedOrders(null);
        }

        // 6. Lab Reports & Assigned Patient Lab Tests mapping (GET /nurses/{nurse_id}/patients/{patient_id}/lab-tests + GET /lab/reports)
        const reportItems: any[] =
          resReportsSettled.status === 'fulfilled'
            ? (Array.isArray(resReportsSettled.value)
                ? resReportsSettled.value
                : unwrapItems(resReportsSettled.value))
            : [];
        const nurseLabTestPairs = await fetchNursePatientLabTestsForAssigned(nurseId, mergedAssigned);
        if (currentFetchId !== fetchIdRef.current) return;

        const mappedReports = buildAssignedLabReportRows({
          nurseLabTestPairs,
          rawReportItems: reportItems,
          orderById: orderLookup,
          sampleByOrderId: sampleLookup,
          resolvePatient: resolvePatientInfo,
        });
        setReports(mappedReports);
        hasLoadedReportsRef.current = true;

        if (isManual) {
          const isAssignedLocally = (pId?: string | number, pCode?: string, pName?: string) => {
            if (!mergedAssigned || mergedAssigned.length === 0) return false;
            const cleanPid = pId !== undefined && pId !== null ? String(pId).trim().toLowerCase() : '';
            const numPid = cleanPid ? Number(cleanPid.replace(/\D/g, '')) : NaN;
            const cleanPCode = pCode ? String(pCode).trim().toLowerCase() : '';
            const cleanPName = pName ? String(pName).trim().toLowerCase() : '';

            return mergedAssigned.some(p => {
              const assignedIdStr = String(p.id || (p as any).dbId || (p as any).patient_id || '').trim().toLowerCase();
              const assignedNum = assignedIdStr ? Number(assignedIdStr.replace(/\D/g, '')) : NaN;
              const assignedCode = String(p.patient_code || (p as any).code || (p as any).patientCode || '').trim().toLowerCase();
              const assignedName = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || (p as any).patient_name || '';
              const cleanAssignedName = assignedName.toLowerCase().trim();

              if (cleanPid && (assignedIdStr === cleanPid || (!isNaN(numPid) && !isNaN(assignedNum) && numPid === assignedNum))) return true;
              if (cleanPCode && assignedCode && (cleanPCode === assignedCode || cleanPCode.includes(assignedCode) || assignedCode.includes(cleanPCode))) return true;
              if (cleanPName && cleanAssignedName && (cleanPName === cleanAssignedName || cleanPName.includes(cleanAssignedName) || cleanAssignedName.includes(cleanPName))) return true;

              return false;
            });
          };

          const matchingOrdersCount = combinedOrders.filter(o => isAssignedLocally(o.patientId, o.patientCode, o.patientName)).length;
          toastRef.current.success(
            `Lab data refreshed: ${matchingOrdersCount} test request(s), ${mappedReports.length} lab report record(s) for your assigned patients.`
          );
        }
      } finally {
        if (currentFetchId === fetchIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [nurseId, fetchAllPages, mapRawLabOrders, fetchNursePatientLabTestsForAssigned, buildAssignedLabReportRows]
  );

  // Dedicated function to fetch nurse patient lab tests (GET /api/v1/nurses/{nurse_id}/patients/{patient_id}/lab-tests) + /api/v1/lab/reports
  const fetchReportsList = useCallback(async () => {
    const seq = ++reportsSeqRef.current;
    setLoadingReports(true);
    try {
      let patientsList = assignedPatientsRef.current;
      if ((!patientsList || patientsList.length === 0) && nurseId && nurseId > 0) {
        patientsList = await fetchAllPages((p) => listNursePatientsApi(nurseId, p)).catch(() => []);
        if (patientsList.length > 0 && seq === reportsSeqRef.current) {
          setAssignedPatients(patientsList);
        }
      }

      const [labTestPairsSettled, reportsSettled] = await Promise.allSettled([
        fetchNursePatientLabTestsForAssigned(nurseId, patientsList),
        fetchAllPages((p) => listLabReportsApi(p)),
      ]);
      if (seq !== reportsSeqRef.current) return;

      const nurseLabTestPairs =
        labTestPairsSettled.status === 'fulfilled' ? labTestPairsSettled.value : [];
      const reportItems =
        reportsSettled.status === 'fulfilled' && Array.isArray(reportsSettled.value)
          ? reportsSettled.value
          : [];

      const currentOrders = ordersRef.current;
      const currentSamples = samplesRef.current;
      const orderById = new Map<number, any>();
      currentOrders.forEach((o) => {
        const oid = Number(o.testOrderId || o.id || 0);
        if (oid > 0) {
          orderById.set(oid, {
            ...o,
            patient_id: o.patientId,
            patient_name: o.patientName,
            patient_code: o.patientCode,
            test_name: o.testType,
            test_code: o.testCode,
            doctor_name: o.doctorName,
          });
        }
      });
      const sampleByOrderId = new Map<number, any>();
      currentSamples.forEach((s) => {
        const oid = Number(s.testOrderId || 0);
        if (oid > 0) {
          sampleByOrderId.set(oid, {
            ...s,
            patient_name: s.patientName,
            patient_code: s.patientCode,
            test_type: s.testType,
            sample_type: s.sampleType,
            doctor_name: s.doctorName,
          });
        }
      });

      const resolvePatient = (pId: any) => {
        const sId = String(pId ?? '');
        const pat =
          patientsList.find((p) => String(p.id || (p as any).dbId || (p as any).patient_id) === sId) ||
          backendPatientsRef.current.find((p) => String(p.id || (p as any).dbId) === sId);
        if (pat) {
          const fullName = `${pat.first_name || ''} ${pat.last_name || ''}`.trim() || pat.name;
          return {
            name: fullName || `Patient #${sId}`,
            code: pat.patient_code || `P-${pat.id || (pat as any).dbId || sId}`,
            room: pat.bed_allocation?.bed_number || pat.room || '—',
            patientObj: pat,
          };
        }
        return {
          name: sId ? `Patient #${sId}` : '—',
          code: sId ? `P-${sId}` : '—',
          room: '—',
          patientObj: null,
        };
      };

      const mappedReports = buildAssignedLabReportRows({
        nurseLabTestPairs,
        rawReportItems: reportItems,
        orderById,
        sampleByOrderId,
        resolvePatient,
      });

      setReports(mappedReports);
      hasLoadedReportsRef.current = true;
    } catch (err: any) {
      console.warn('Direct fetch nurse patient lab tests / reports note:', err?.message || err);
      toastRef.current.error('Could not refresh lab reports from the server.');
    } finally {
      if (seq === reportsSeqRef.current) {
        setLoadingReports(false);
      }
    }
  }, [nurseId, fetchAllPages, fetchNursePatientLabTestsForAssigned, buildAssignedLabReportRows]);

  // Mount effect: wait until authoritative nurseId resolves so initial fetch triggers only once cleanly
  useEffect(() => {
    if (!nursesLoaded) return;
    if (!nurseId || nurseId <= 0) {
      setAssignedPatients([]);
      setOrders([]);
      setSamples([]);
      setReports([]);
      setSearchedOrders(null);
      lastAutoFetchKeyRef.current = null;
      setLoading(false);
      return;
    }
    const key = String(nurseId);
    if (lastAutoFetchKeyRef.current === key) return;
    if (lastAutoFetchKeyRef.current !== null) {
      setAssignedPatients([]);
      setOrders([]);
      setSamples([]);
      setReports([]);
      setSearchedOrders(null);
    }
    lastAutoFetchKeyRef.current = key;
    handleRefresh(false);
  }, [nursesLoaded, nurseId, handleRefresh]);

  // Live API search & filters for Test Requests (GET /api/v1/lab/orders?search=...&priority=...&status=...&patient_id=...)
  useEffect(() => {
    if (!nursesLoaded || !nurseId || tab !== 'requests') return;

    const trimmedSearch = search.trim();
    const isDefaultQuery = !trimmedSearch && priorityFilter === 'All' && statusFilter === 'All';

    if (isDefaultQuery) {
      const wasActive = hasActiveOrderQueryRef.current;
      hasActiveOrderQueryRef.current = false;

      if (!wasActive) {
        orderQuerySeqRef.current++;
        setSearchedOrders(null);
        setSearchingOrders(false);
        return;
      }

      const seq = ++orderQuerySeqRef.current;
      setSearchingOrders(true);
      clearApiCache('/lab');

      Promise.allSettled([
        fetchLabOrdersForAssignedPatients(assignedPatientsRef.current),
        fetchAllPages((p) => listLabSamplesApi(p), 25),
      ])
        .then(([ordersResSettled, samplesResSettled]) => {
          if (seq !== orderQuerySeqRef.current) return;

          const nextSampleLookup = new Map(rawSampleLookupRef.current);
          if (samplesResSettled.status === 'fulfilled' && Array.isArray(samplesResSettled.value)) {
            samplesResSettled.value.forEach((s: any) => {
              const sOrderId = Number(s?.test_order_id || 0);
              if (sOrderId > 0) {
                nextSampleLookup.set(sOrderId, selectBestSampleForOrder(samplesResSettled.value, sOrderId) || s);
              }
            });
            recentlyCollectedSamplesRef.current.forEach((cachedSample, cachedOrderId) => {
              if (!nextSampleLookup.has(cachedOrderId)) {
                nextSampleLookup.set(cachedOrderId, cachedSample);
              }
            });
            rawSampleLookupRef.current = nextSampleLookup;
          }

          if (ordersResSettled.status === 'fulfilled' && ordersResSettled.value.succeeded) {
            const mapped = mapRawLabOrders(
              ordersResSettled.value.items,
              nextSampleLookup,
              assignedPatientsRef.current,
              backendPatientsRef.current
            );
            setOrders(mapped);
          }
          setSearchedOrders(null);
        })
        .catch((err) => {
          console.warn('Lab orders reset refetch error:', err);
        })
        .finally(() => {
          if (seq === orderQuerySeqRef.current) {
            setSearchingOrders(false);
          }
        });

      return;
    }

    hasActiveOrderQueryRef.current = true;
    const seq = ++orderQuerySeqRef.current;

    const timer = window.setTimeout(async () => {
      setSearchingOrders(true);
      try {
        // Backend stores initial orders as "ordered"; map UI "pending" filter accordingly
        const apiStatusParam =
          statusFilter === 'pending'
            ? 'ordered'
            : statusFilter !== 'All'
            ? statusFilter
            : undefined;

        const [ordersResSettled, samplesResSettled] = await Promise.allSettled([
          fetchLabOrdersForAssignedPatients(assignedPatientsRef.current, {
            search: trimmedSearch,
            priority: priorityFilter,
            status: apiStatusParam,
          }),
          statusFilter === 'collected'
            ? fetchAllPages((p) => listLabSamplesApi({ ...p, status: 'collected' }))
            : Promise.resolve(null),
        ]);

        if (seq !== orderQuerySeqRef.current) return;

        // Merge any freshly fetched samples into rawSampleLookupRef
        const mergedSampleMap = new Map(rawSampleLookupRef.current);
        if (samplesResSettled.status === 'fulfilled' && Array.isArray(samplesResSettled.value)) {
          samplesResSettled.value.forEach((s: any) => {
            const sOrderId = Number(s?.test_order_id || 0);
            if (sOrderId > 0) {
              mergedSampleMap.set(sOrderId, s);
            }
          });
        }

        const rawItems =
          ordersResSettled.status === 'fulfilled' && ordersResSettled.value.succeeded
            ? ordersResSettled.value.items
            : null;

        if (rawItems !== null) {
          // If backend returned 0 orders for status=collected because test_orders.status stays "ordered",
          // keep collected orders resolved from full orders + collected samples so the filtered view works accurately.
          if (statusFilter === 'collected' && rawItems.length === 0 && ordersRef.current.length > 0) {
            const collectedFromKnown = ordersRef.current.filter((o) =>
              matchesLabOrderFilters(o, {
                search: trimmedSearch,
                priority: priorityFilter,
                status: 'collected',
              })
            );
            setSearchedOrders(collectedFromKnown);
            return;
          }

          const mapped = mapRawLabOrders(
            rawItems,
            mergedSampleMap,
            assignedPatientsRef.current,
            backendPatientsRef.current
          );

          setSearchedOrders(mapped);
          if (mapped.length > 0) {
            setOrders((prev) => mergeLabOrderItems([prev, mapped]));
          }
        }
      } catch (err) {
        console.warn('Lab order search API error:', err);
      } finally {
        if (seq === orderQuerySeqRef.current) {
          setSearchingOrders(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [tab, search, priorityFilter, statusFilter, nursesLoaded, nurseId, fetchAllPages, fetchLabOrdersForAssignedPatients, mapRawLabOrders]);

  // Open Sample Collection Modal with intelligent doctor instruction handling
  const handleOpenCollectModal = (order: EnhancedTestOrder) => {
    setCollectingOrder(order);

    const docInst = (order.doctorInstruction || '').toLowerCase();
    const testDesc = (order.testType || '').toLowerCase();
    const combinedDesc = `${docInst} ${testDesc}`;

    let defaultSample = 'Blood (Venous / Whole Blood)';
    if (order.sampleType && order.sampleType !== '—') {
      defaultSample = order.sampleType;
    } else if (combinedDesc.includes('urine') || combinedDesc.includes('urinalysis')) {
      defaultSample = 'Urine (Clean Catch / Midstream)';
    } else if (combinedDesc.includes('swab') || combinedDesc.includes('throat') || combinedDesc.includes('nasal') || combinedDesc.includes('covid')) {
      defaultSample = 'Swab (Throat / Nasopharyngeal)';
    } else if (combinedDesc.includes('sputum')) {
      defaultSample = 'Sputum';
    } else if (combinedDesc.includes('stool')) {
      defaultSample = 'Stool';
    } else if (combinedDesc.includes('csf') || combinedDesc.includes('cerebrospinal')) {
      defaultSample = 'Cerebrospinal Fluid (CSF)';
    } else if (combinedDesc.includes('biopsy') || combinedDesc.includes('tissue')) {
      defaultSample = 'Biopsy / Tissue';
    } else if (combinedDesc.includes('serum')) {
      defaultSample = 'Blood (Serum - Clot Activator)';
    } else if (combinedDesc.includes('plasma')) {
      defaultSample = 'Blood (Plasma - Heparin/EDTA)';
    } else if (combinedDesc.includes('arterial') || combinedDesc.includes('abg')) {
      defaultSample = 'Blood (Arterial - ABG)';
    }

    const defaultVolume =
      order.sampleVolume && order.sampleVolume !== '—'
        ? order.sampleVolume
        : defaultSample.includes('Urine')
        ? '10 ml'
        : defaultSample.includes('Arterial')
        ? '2 ml'
        : '5 ml';

    const orderIdNum =
      order.testOrderId ||
      Number(String(order.id).replace(/\D/g, '')) ||
      1;

    setSampleForm({
      testOrderId: orderIdNum,
      sampleType: defaultSample,
      volume: defaultVolume,
      notes: order.doctorInstruction && order.doctorInstruction !== '—' ? order.doctorInstruction : '',
      collectionDate: new Date().toISOString().slice(0, 16),
    });
  };

  // Open sample collection modal from PageHeader (Swagger: POST /api/v1/lab/samples)
  const handleOpenTopCollectModal = () => {
    const pendingOrder = assignedOrders.find(o => !o.sampleCollected);

    if (pendingOrder) {
      handleOpenCollectModal(pendingOrder);
    } else if (assignedOrders.length > 0) {
      handleOpenCollectModal(assignedOrders[0]);
    } else {
      toast.info('No active test requisitions found for your assigned patients. A physician must order a lab test before specimen collection.');
    }
  };

  // Dedicated state for row-level loading indicator when collecting directly from the table
  const [collectingRowId, setCollectingRowId] = useState<string | null>(null);

  // Directly collect sample and trigger Swagger API POST /api/v1/lab/samples immediately
  const handleDirectCollectSample = async (order: EnhancedTestOrder) => {
    if (collectingRowId) return;
    setCollectingRowId(order.id);

    const orderIdNum =
      order.testOrderId ||
      Number(order.id) ||
      parseInt(String(order.id).replace(/\D/g, ''), 10) ||
      1;

    let sampleType = order.sampleType && order.sampleType !== '—' ? order.sampleType : '';
    if (!sampleType) {
      const lower = `${order.doctorInstruction || ''} ${order.testType || ''}`.toLowerCase();
      if (lower.includes('urine') || lower.includes('urinalysis')) sampleType = 'Urine (Clean Catch / Midstream)';
      else if (lower.includes('swab') || lower.includes('throat') || lower.includes('nasal')) sampleType = 'Swab (Throat / Nasopharyngeal)';
      else if (lower.includes('sputum')) sampleType = 'Sputum';
      else if (lower.includes('stool')) sampleType = 'Stool';
      else if (lower.includes('csf')) sampleType = 'Cerebrospinal Fluid (CSF)';
      else sampleType = 'Blood (Venous / Whole Blood)';
    }

    const defaultVolume =
      order.sampleVolume && order.sampleVolume !== '—'
        ? order.sampleVolume
        : sampleType.includes('Urine')
        ? '10 ml'
        : '5 ml';

    const isoDate = new Date().toISOString();

    const payload = {
      test_order_id: orderIdNum,
      sample_type: sampleType,
      collection_date: isoDate,
      status: 'collected',
      volume: defaultVolume,
      notes: order.doctorInstruction && order.doctorInstruction !== '—' ? order.doctorInstruction : 'Routine specimen collection by ward nurse',
      collected_by: nurseId || undefined,
    };

    try {
      // 1. Trigger official Swagger API: POST /api/v1/lab/samples
      const res = await collectSampleApi(payload);
      const resData = unwrapApiObject(res) || {};
      const sampleCode = resData?.sample_code || `SMP-${orderIdNum}`;
      const sampleId = resData?.id || Date.now();
      const collectedStatus = resolveLabOrderEffectiveStatus({
        sampleStatus: resData?.status,
        sampleCollected: true,
      });
      const collectedByRaw = resData?.collected_by ?? nurseId;
      const collectedAtIso = resData?.collected_at || isoDate;
      const resolvedVolume = resData?.volume || defaultVolume;
      const resolvedSampleType = resData?.sample_type || sampleType;
      const resolvedNotes = resData?.notes ?? payload.notes ?? '—';

      recentlyCollectedSamplesRef.current.set(orderIdNum, {
        ...resData,
        id: sampleId,
        test_order_id: orderIdNum,
        sample_code: sampleCode,
        sample_type: resolvedSampleType,
        status: collectedStatus,
        collected_by: collectedByRaw,
        collected_at: collectedAtIso,
        collection_date: resData?.collection_date || isoDate,
        volume: resolvedVolume,
        notes: resolvedNotes,
      });

      const resolvedCollectorName = collectedByRaw
        ? (availableNurses.find(
            (n) => Number(n.id) === Number(collectedByRaw) || Number(n.user_id) === Number(collectedByRaw)
          )?.name || `Nurse #${collectedByRaw}`)
        : nurseDisplayName;

      // 2. Optimistically update local orders state so UI reflects collected immediately
      patchOrderInLists(prev =>
        prev.map(o => {
          if (o.id === order.id || o.testOrderId === orderIdNum) {
            return {
              ...o,
              status: collectedStatus,
              sampleCollected: true,
              sampleId,
              sampleCode,
              sampleStatus: collectedStatus,
              sampleType: resolvedSampleType,
              sampleVolume: resolvedVolume,
              sampleNotes: resolvedNotes,
              collectedAt: new Date(collectedAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
          }
          return o;
        })
      );

      // Prepend to samples list for immediate live tracking
      const newSample: EnhancedLabSample = {
        id: sampleId,
        sampleCode: sampleCode,
        testOrderId: orderIdNum,
        orderNumber: order.orderNumber || `ORD-${orderIdNum}`,
        patientId: order.patientId,
        patientName: order.patientName,
        patientCode: order.patientCode || '',
        room: order.room,
        testType: order.testType,
        testCode: order.testCode,
        department: order.department,
        priority: order.priority,
        turnaroundTime: order.turnaroundTime,
        orderedBy: order.orderedBy,
        doctorCode: order.doctorCode,
        createdBy: order.createdBy,
        orderedAt: order.orderedAt,
        appointmentId: order.appointmentId,
        sampleType: resolvedSampleType,
        collectedAt: new Date(collectedAtIso).toLocaleString(),
        collectionDate: resData?.collection_date || isoDate,
        collectedBy: resolvedCollectorName,
        status: collectedStatus,
        volume: resolvedVolume,
        vialCondition: resData?.vial_condition || '',
        notes: resolvedNotes || '—',
        doctorName: order.doctorName,
        createdAt: resData?.created_at || isoDate,
      };
      setSamples(prev => [newSample, ...prev.filter(s => s.testOrderId !== orderIdNum)]);
      setSelectedSample(prev =>
        prev && (Number(prev.testOrderId) === orderIdNum || prev.orderNumber === order.orderNumber)
          ? {
              ...prev,
              id: sampleId,
              sampleCode,
              status: collectedStatus,
              sampleType: resolvedSampleType,
              volume: resolvedVolume,
              notes: resolvedNotes || prev.notes,
              collectedBy: resolvedCollectorName,
              collectedAt: newSample.collectedAt,
            }
          : prev
      );

      toast.success(
        `Sample collected & registered successfully! Specimen ID: ${sampleCode} (Order #${order.orderNumber || orderIdNum})`
      );

      // 3. Properly fetch latest live samples and orders from Swagger GET endpoints in background
      clearApiCache('/lab');
      await handleRefresh(false, true);
    } catch (err: any) {
      console.error('Backend collect sample API note:', err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to collect sample. Please try again.');
    } finally {
      setCollectingRowId(null);
    }
  };

  // Submit Sample Collection to POST /api/v1/lab/samples (Swagger: Collect Sample)
  const handleConfirmCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingOrder) return;

    setIsSubmitting(true);
    const orderIdNum =
      Number(sampleForm.testOrderId) ||
      collectingOrder.testOrderId ||
      Number(String(collectingOrder.id).replace(/\D/g, '')) ||
      1;

    let isoDate: string;
    try {
      isoDate = sampleForm.collectionDate
        ? new Date(sampleForm.collectionDate).toISOString()
        : new Date().toISOString();
    } catch {
      isoDate = new Date().toISOString();
    }

    const payload = {
      test_order_id: orderIdNum,
      sample_type: sampleForm.sampleType,
      collection_date: isoDate,
      status: 'collected',
      volume: sampleForm.volume?.trim() || '5 ml',
      notes: sampleForm.notes?.trim() || '',
    };

    try {
      const res = await collectSampleApi(payload);
      const resData = unwrapApiObject(res) || {};
      const sampleCode = resData?.sample_code || `SMP-${orderIdNum}`;
      const sampleId = resData?.id || Date.now();
      const collectedStatus = resolveLabOrderEffectiveStatus({
        sampleStatus: resData?.status,
        sampleCollected: true,
      });
      const collectedByRaw = resData?.collected_by ?? nurseId;
      const collectedAtIso = resData?.collected_at || isoDate;
      const resolvedVolume = resData?.volume || sampleForm.volume?.trim() || '5 ml';
      const resolvedSampleType = resData?.sample_type || sampleForm.sampleType;
      const resolvedNotes = resData?.notes ?? sampleForm.notes ?? '';

      recentlyCollectedSamplesRef.current.set(orderIdNum, {
        ...resData,
        id: sampleId,
        test_order_id: orderIdNum,
        sample_code: sampleCode,
        sample_type: resolvedSampleType,
        status: collectedStatus,
        collected_by: collectedByRaw,
        collected_at: collectedAtIso,
        collection_date: resData?.collection_date || isoDate,
        volume: resolvedVolume,
        notes: resolvedNotes,
      });

      const resolvedCollectorName = collectedByRaw
        ? (availableNurses.find(
            (n) => Number(n.id) === Number(collectedByRaw) || Number(n.user_id) === Number(collectedByRaw)
          )?.name || `Nurse #${collectedByRaw}`)
        : nurseDisplayName;

      // Immediately reflect collection in local orders state
      patchOrderInLists(prev =>
        prev.map(o => {
          if (o.id === collectingOrder.id || o.testOrderId === orderIdNum) {
            return {
              ...o,
              status: collectedStatus,
              sampleCollected: true,
              sampleId: sampleId,
              sampleCode: sampleCode,
              sampleStatus: collectedStatus,
              sampleType: resolvedSampleType,
              sampleVolume: resolvedVolume,
              sampleNotes: resolvedNotes,
              collectedAt: new Date(collectedAtIso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
          }
          return o;
        })
      );

      // Prepend to samples list for immediate live tracking
      const newSample: EnhancedLabSample = {
        id: sampleId,
        sampleCode: sampleCode,
        testOrderId: orderIdNum,
        labTestId: collectingOrder.labTestId || Number(resData?.lab_test_id || 0) || undefined,
        orderNumber: collectingOrder.orderNumber || `ORD-${orderIdNum}`,
        patientId: collectingOrder.patientId,
        patientName: collectingOrder.patientName,
        patientCode: collectingOrder.patientCode || '',
        room: collectingOrder.room,
        testType: collectingOrder.testType,
        testCode: collectingOrder.testCode,
        department: collectingOrder.department,
        priority: collectingOrder.priority,
        turnaroundTime: collectingOrder.turnaroundTime,
        orderedBy: collectingOrder.orderedBy,
        doctorCode: collectingOrder.doctorCode,
        createdBy: collectingOrder.createdBy,
        orderedAt: collectingOrder.orderedAt,
        appointmentId: collectingOrder.appointmentId,
        sampleType: resolvedSampleType,
        collectedAt: new Date(collectedAtIso).toLocaleString(),
        collectionDate: resData?.collection_date || isoDate,
        collectedBy: resolvedCollectorName,
        status: collectedStatus,
        volume: resolvedVolume,
        vialCondition: resData?.vial_condition || '',
        notes: resolvedNotes || '—',
        doctorName: collectingOrder.doctorName,
        createdAt: resData?.created_at || isoDate,
      };
      setSamples(prev => [newSample, ...prev.filter(s => s.testOrderId !== orderIdNum)]);
      setSelectedSample(prev =>
        prev && (Number(prev.testOrderId) === orderIdNum || prev.orderNumber === collectingOrder.orderNumber)
          ? {
              ...prev,
              id: sampleId,
              sampleCode,
              status: collectedStatus,
              sampleType: resolvedSampleType,
              volume: resolvedVolume,
              notes: resolvedNotes || prev.notes,
              collectedBy: resolvedCollectorName,
              collectedAt: newSample.collectedAt,
            }
          : prev
      );

      toast.success(
        `Sample collected & registered successfully! Specimen ID: ${sampleCode} (Order #${orderIdNum})`
      );

      // Refresh live samples and orders immediately from backend in background
      clearApiCache('/lab');
      await handleRefresh(false, true);
    } catch (err: any) {
      console.warn('Backend collect sample API note:', err?.message || err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to register sample collection. Please try again.');
    } finally {
      setIsSubmitting(false);
      setCollectingOrder(null);
    }
  };

  // View and track sample for a specific test request (GET /api/v1/lab/samples/{sample_id} + GET /api/v1/lab/orders/{order_id})
  const handleTrackOrderSample = async (order: EnhancedTestOrder) => {
    const reqSeq = ++sampleModalReqRef.current;
    const orderIdNum = Number(order.testOrderId || order.id || 0);
    const cachedRecentSample = orderIdNum > 0 ? recentlyCollectedSamplesRef.current.get(orderIdNum) : undefined;
    const linkedSample = samples.find(
      s => s.testOrderId === orderIdNum ||
           s.testOrderId === Number(order.id) ||
           (order.orderNumber && s.orderNumber === order.orderNumber) ||
           (order.sampleId && String(s.id) === String(order.sampleId)) ||
           (order.sampleCode && s.sampleCode === order.sampleCode)
    );

    const resolveNurseLabel = (collectedByVal: any, fallbackCollected: boolean) => {
      if (collectedByVal !== undefined && collectedByVal !== null && collectedByVal !== '' && collectedByVal !== '—') {
        const num = Number(String(collectedByVal).replace(/\D/g, ''));
        if (!isNaN(num) && num > 0) {
          const matchedNurse = availableNurses.find(n => Number(n.id) === num || Number(n.user_id) === num);
          if (matchedNurse?.name) return matchedNurse.name;
          return `Nurse #${num}`;
        }
        return String(collectedByVal);
      }
      if (fallbackCollected) {
        return nurseId ? `Nurse #${nurseId}` : nurseDisplayName;
      }
      return '—';
    };

    const initialNotes =
      (cachedRecentSample?.notes && String(cachedRecentSample.notes).trim() && cachedRecentSample.notes !== '—' ? cachedRecentSample.notes : '') ||
      (linkedSample?.notes && linkedSample.notes !== '—' ? linkedSample.notes : '') ||
      (order.sampleNotes && order.sampleNotes !== '—' ? order.sampleNotes : '') ||
      (order.doctorInstruction && order.doctorInstruction !== '—' ? order.doctorInstruction : '');

    const initialHasSample = Boolean(
      linkedSample ||
      cachedRecentSample ||
      order.sampleCollected ||
      isCollectedSampleStatus(order.sampleStatus) ||
      isCollectedSampleStatus(order.status)
    );
    const initialEffectiveStatus = resolveLabOrderEffectiveStatus({
      orderStatus: order.status,
      sampleStatus: cachedRecentSample?.status ?? linkedSample?.status ?? order.sampleStatus,
      sampleCollected: initialHasSample,
    });

    let baseSample: EnhancedLabSample;
    if (linkedSample) {
      baseSample = {
        ...linkedSample,
        labTestId:
          linkedSample.labTestId ||
          order.labTestId ||
          (Number(cachedRecentSample?.lab_test_id || 0) || undefined),
        status: initialEffectiveStatus,
        testType: (!linkedSample.testType || linkedSample.testType === '—') ? order.testType : linkedSample.testType,
        testCode: (linkedSample.testCode && linkedSample.testCode !== '—') ? linkedSample.testCode : (order.testCode || '—'),
        department: (linkedSample.department && linkedSample.department !== '—') ? linkedSample.department : (order.department || '—'),
        priority: linkedSample.priority || order.priority || 'routine',
        turnaroundTime: (linkedSample.turnaroundTime && linkedSample.turnaroundTime !== '—')
          ? linkedSample.turnaroundTime
          : (order.turnaroundTime || order.eta || '—'),
        orderedBy: (linkedSample.orderedBy && linkedSample.orderedBy !== '—')
          ? linkedSample.orderedBy
          : (order.orderedBy || order.doctorName || '—'),
        doctorCode: linkedSample.doctorCode || order.doctorCode || '',
        createdBy: (linkedSample.createdBy && linkedSample.createdBy !== '—')
          ? linkedSample.createdBy
          : (order.createdBy || '—'),
        orderedAt: (linkedSample.orderedAt && linkedSample.orderedAt !== '—')
          ? linkedSample.orderedAt
          : (order.orderedAt || order.createdAt || order.orderDate || '—'),
        appointmentId:
          linkedSample.appointmentId !== undefined && linkedSample.appointmentId !== null && linkedSample.appointmentId !== '—'
            ? linkedSample.appointmentId
            : (order.appointmentId ?? '—'),
        sampleType: (cachedRecentSample?.sample_type) || ((linkedSample.sampleType && linkedSample.sampleType !== '—')
          ? linkedSample.sampleType
          : (order.sampleType && order.sampleType !== '—' ? order.sampleType : '—')),
        doctorName: (!linkedSample.doctorName || linkedSample.doctorName === '—') ? (order.doctorName || '—') : linkedSample.doctorName,
        notes: initialNotes,
        vialCondition: cachedRecentSample?.vial_condition || linkedSample.vialCondition || '',
        collectedAt: order.collectedAt || linkedSample.collectedAt || new Date().toISOString(),
        collectedBy: cachedRecentSample?.collected_by
          ? resolveNurseLabel(cachedRecentSample.collected_by, true)
          : linkedSample.collectedBy,
      };
    } else {
      baseSample = {
        id: cachedRecentSample?.id || order.sampleId || (order.sampleCode ? order.sampleCode : `SMP-${order.id}`),
        sampleCode: cachedRecentSample?.sample_code || order.sampleCode || `SMP-${order.id}`,
        testOrderId: orderIdNum,
        labTestId: order.labTestId || (Number(cachedRecentSample?.lab_test_id || 0) || undefined),
        orderNumber: order.orderNumber,
        patientId: order.patientId,
        patientName: order.patientName,
        patientCode: order.patientCode || `P-${order.patientId}`,
        room: order.room,
        testType: order.testType,
        testCode: order.testCode || '—',
        department: order.department || '—',
        priority: order.priority || 'routine',
        turnaroundTime: order.turnaroundTime || order.eta || '—',
        orderedBy: order.orderedBy || order.doctorName || '—',
        doctorCode: order.doctorCode || '',
        createdBy: order.createdBy || '—',
        orderedAt: order.orderedAt || order.createdAt || order.orderDate || '—',
        appointmentId: order.appointmentId ?? '—',
        sampleType: cachedRecentSample?.sample_type || (order.sampleType && order.sampleType !== '—' ? order.sampleType : 'Blood (Venous / Whole Blood)'),
        collectedAt: cachedRecentSample?.collected_at || order.collectedAt || ((order as any).collectionDate ? (order as any).collectionDate : new Date().toISOString()),
        collectionDate: cachedRecentSample?.collection_date || (order as any).collectionDate || new Date().toISOString(),
        collectedBy: resolveNurseLabel(cachedRecentSample?.collected_by, initialHasSample),
        status: initialEffectiveStatus,
        volume: cachedRecentSample?.volume || (order.sampleVolume && order.sampleVolume !== '—' ? order.sampleVolume : '5 ml'),
        vialCondition: cachedRecentSample?.vial_condition || '',
        notes: initialNotes,
        doctorName: order.doctorName,
        createdAt: cachedRecentSample?.created_at || order.createdAt || new Date().toISOString(),
      };
    }

    setSelectedSample(baseSample);
    setIsEditingSample(false);
    setIsSampleDetailModalOpen(true);
    setLoadingSampleDetail(true);

    let rawSampleId = cachedRecentSample?.id || order.sampleId || linkedSample?.id;
    let numericId = typeof rawSampleId === 'number' ? rawSampleId : parseInt(String(rawSampleId).replace(/\D/g, ''), 10);
    let fallbackFoundSample: any = null;

    if (isNaN(numericId) || numericId <= 0) {
      try {
        const firstListRes = await listLabSamplesApi({ page: 1, size: 20 });
        const firstPage = unwrapApiPaginated(firstListRes);
        const collectedPages = [...firstPage.items];
        const totalPages = Math.min(firstPage.pages, 10);
        if (totalPages > 1) {
          const rest = await Promise.allSettled(
            Array.from({ length: totalPages - 1 }, (_, i) => listLabSamplesApi({ page: i + 2, size: 20 }))
          );
          rest.forEach((entry) => {
            if (entry.status === 'fulfilled' && entry.value) {
              collectedPages.push(...unwrapApiPaginated(entry.value).items);
            }
          });
        }
        const found = selectBestSampleForOrder(
          collectedPages,
          orderIdNum || Number(order.id) || 0,
          order.sampleCode
        );
        if (found) {
          fallbackFoundSample = found;
          if (found.id) {
            numericId = Number(found.id);
          }
        }
      } catch (e) {
        console.warn('Could not locate sample by order id:', e);
      }
    }

    let orderDetail: any = null;
    let sampleDetail: any = null;

    await Promise.allSettled([
      orderIdNum > 0
        ? getLabOrderByIdApi(orderIdNum).then(res => {
            orderDetail = unwrapApiObject(res);
          })
        : Promise.resolve(),
      !isNaN(numericId) && numericId > 0
        ? getLabSampleByIdApi(numericId).then(res => {
            sampleDetail = unwrapApiObject(res);
          })
        : Promise.resolve(),
    ]);

    if (!sampleDetail) {
      sampleDetail = fallbackFoundSample || cachedRecentSample || null;
    }

    if (reqSeq !== sampleModalReqRef.current) return;

    if (orderDetail || sampleDetail) {
      const testId = Number(orderDetail?.lab_test_id || orderDetail?.test_id || sampleDetail?.lab_test_id || 0);
      const candidateTestName =
        orderDetail?.lab_test?.test_name ||
        orderDetail?.test_name ||
        sampleDetail?.test_name ||
        baseSample.testType ||
        '';
      const matchedTest =
        orderDetail?.lab_test ||
        (testId ? labTestsByIdRef.current.get(testId) : undefined) ||
        (candidateTestName ? labTestsByNameRef.current.get(String(candidateTestName).trim().toLowerCase()) : undefined);

      const resolvedTestName = matchedTest?.test_name || candidateTestName || baseSample.testType || '—';
      const resolvedTestCode =
        orderDetail?.lab_test?.test_code ||
        matchedTest?.test_code ||
        orderDetail?.test_code ||
        (baseSample.testCode && baseSample.testCode !== '—' ? baseSample.testCode : '—');

      const deptId = Number(orderDetail?.department_id || matchedTest?.department_id || 0);
      const resolvedDepartment =
        orderDetail?.department_name ||
        orderDetail?.department ||
        orderDetail?.lab_test?.department ||
        matchedTest?.department ||
        (deptId ? departmentsLookupRef.current.get(deptId) : undefined) ||
        orderDetail?.lab_test?.category ||
        matchedTest?.category ||
        (baseSample.department && baseSample.department !== '—' ? baseSample.department : '—');

      const rawTurnaroundHours =
        orderDetail?.lab_test?.turnaround_hours ??
        matchedTest?.turnaround_hours ??
        orderDetail?.turnaround_hours;
      const resolvedTurnaround =
        rawTurnaroundHours !== undefined && rawTurnaroundHours !== null && rawTurnaroundHours !== ''
          ? `${rawTurnaroundHours} hrs`
          : orderDetail?.turnaround_time ||
            (baseSample.turnaroundTime && baseSample.turnaroundTime !== '—' ? baseSample.turnaroundTime : '—');

      const docId = Number(orderDetail?.doctor_id || sampleDetail?.doctor_id || 0);
      const resolvedOrderedBy =
        orderDetail?.doctor_name ||
        orderDetail?.ordered_by ||
        (docId ? doctorsLookupRef.current.get(docId) : undefined) ||
        orderDetail?.doctor?.name ||
        sampleDetail?.doctor_name ||
        (baseSample.orderedBy && baseSample.orderedBy !== '—' ? baseSample.orderedBy : baseSample.doctorName || '—');
      const resolvedDoctorCode =
        orderDetail?.doctor_code ||
        orderDetail?.doctor?.doctor_code ||
        sampleDetail?.doctor_code ||
        baseSample.doctorCode ||
        '';
      const rawCreatedById = orderDetail?.created_by ?? sampleDetail?.created_by;
      const resolvedCreatedBy =
        orderDetail?.created_by_name ||
        sampleDetail?.created_by_name ||
        (rawCreatedById !== undefined && rawCreatedById !== null && rawCreatedById !== ''
          ? `#${rawCreatedById}`
          : baseSample.createdBy || '—');

      const resolvedOrderedAt =
        orderDetail?.ordered_at ||
        orderDetail?.created_at ||
        (baseSample.orderedAt && baseSample.orderedAt !== '—' ? baseSample.orderedAt : baseSample.createdAt || '—');

      const resolvedAppointId =
        orderDetail?.appointment_id !== undefined && orderDetail?.appointment_id !== null
          ? orderDetail.appointment_id
          : baseSample.appointmentId ?? '—';

      const resolvedPriority = (orderDetail?.priority || baseSample.priority || 'routine').toLowerCase();

      const resolvedSampleType =
        sampleDetail?.sample_type ||
        orderDetail?.sample_type ||
        orderDetail?.lab_test?.sample_type ||
        matchedTest?.sample_type ||
        baseSample.sampleType ||
        '—';

      const hasCollectedSample = Boolean(
        sampleDetail ||
        linkedSample ||
        order.sampleCollected ||
        isCollectedSampleStatus(baseSample.status)
      );

      const resolvedStatus = resolveLabOrderEffectiveStatus({
        orderStatus: orderDetail?.status,
        sampleStatus: sampleDetail?.status ?? linkedSample?.status ?? (hasCollectedSample ? baseSample.status : undefined),
        sampleCollected: hasCollectedSample,
      });

      const resolvedNotes =
        (sampleDetail?.notes && String(sampleDetail.notes).trim() && sampleDetail.notes !== '—' ? sampleDetail.notes : '') ||
        (orderDetail?.notes && String(orderDetail.notes).trim() && orderDetail.notes !== '—' ? orderDetail.notes : '') ||
        (orderDetail?.instructions && String(orderDetail.instructions).trim() && orderDetail.instructions !== '—' ? orderDetail.instructions : '') ||
        baseSample.notes ||
        '';

      const resolvedCollectedBy =
        sampleDetail?.collected_by !== undefined && sampleDetail?.collected_by !== null
          ? resolveNurseLabel(sampleDetail.collected_by, true)
          : baseSample.collectedBy && baseSample.collectedBy !== '—'
          ? baseSample.collectedBy
          : resolveNurseLabel(undefined, hasCollectedSample);

      setSelectedSample(prev => ({
        ...(prev || baseSample),
        id: sampleDetail?.id || numericId || baseSample.id,
        testOrderId: sampleDetail?.test_order_id ?? orderDetail?.id ?? (prev?.testOrderId || baseSample.testOrderId),
        labTestId: testId || Number(matchedTest?.id || 0) || prev?.labTestId || baseSample.labTestId || undefined,
        orderNumber: orderDetail?.order_number || order.orderNumber || baseSample.orderNumber,
        sampleCode: sampleDetail?.sample_code || baseSample.sampleCode,
        testType: resolvedTestName,
        testCode: resolvedTestCode,
        department: resolvedDepartment,
        priority: resolvedPriority,
        turnaroundTime: resolvedTurnaround,
        orderedBy: resolvedOrderedBy,
        doctorCode: resolvedDoctorCode,
        createdBy: resolvedCreatedBy,
        orderedAt: resolvedOrderedAt,
        appointmentId: resolvedAppointId,
        sampleType: resolvedSampleType,
        status: resolvedStatus,
        volume: sampleDetail?.volume || baseSample.volume,
        vialCondition: sampleDetail?.vial_condition ?? baseSample.vialCondition ?? '',
        notes: resolvedNotes,
        collectedAt: sampleDetail?.collected_at || baseSample.collectedAt,
        collectionDate: sampleDetail?.collection_date || baseSample.collectionDate,
        collectedBy: resolvedCollectedBy,
        createdAt: sampleDetail?.created_at || orderDetail?.created_at || baseSample.createdAt,
        doctorName: resolvedOrderedBy,
        patientName: orderDetail?.patient_name || order.patientName || baseSample.patientName,
        patientCode: order.patientCode || baseSample.patientCode,
      }));

      // Keep orders table & KPIs synchronized if backend returned a collected sample not yet reflected in row state
      if (hasCollectedSample) {
        patchOrderInLists(prev =>
          prev.map(o => {
            const matchOrder =
              (orderIdNum > 0 && (o.testOrderId === orderIdNum || Number(o.id) === orderIdNum)) ||
              o.id === order.id;
            if (!matchOrder) return o;
            const needsSync =
              !o.sampleCollected ||
              o.status !== resolvedStatus ||
              o.sampleStatus !== resolvedStatus ||
              (!o.sampleCode && Boolean(sampleDetail?.sample_code));
            if (!needsSync) return o;
            return {
              ...o,
              status: resolvedStatus,
              sampleCollected: true,
              sampleId: sampleDetail?.id || o.sampleId,
              sampleCode: sampleDetail?.sample_code || o.sampleCode,
              sampleStatus: resolvedStatus,
              sampleType: resolvedSampleType !== '—' ? resolvedSampleType : o.sampleType,
              sampleVolume: sampleDetail?.volume || o.sampleVolume,
              sampleNotes: resolvedNotes || o.sampleNotes,
            };
          })
        );
      }
    }

    if (reqSeq === sampleModalReqRef.current) {
      setLoadingSampleDetail(false);
    }
  };

  const startEditingSample = (sample: EnhancedLabSample) => {
    const cleanField = (val?: string | null) =>
      val && val !== '—' ? String(val).trim() : '';

    const rawStatus = cleanField(sample.status).toLowerCase().replace(/\s+/g, '_');
    let normalizedStatus = 'collected';
    if (SAMPLE_STATUS_OPTIONS.some(opt => opt.value === rawStatus)) {
      normalizedStatus = rawStatus;
    } else if (rawStatus.includes('reject') || rawStatus.includes('cancel') || rawStatus.includes('declin')) {
      normalizedStatus = 'rejected';
    } else if (rawStatus.includes('comp')) {
      normalizedStatus = 'completed';
    } else if (rawStatus.includes('pend') || rawStatus.includes('order') || !rawStatus) {
      normalizedStatus = 'pending';
    }

    setEditSampleForm({
      sampleType: cleanField(sample.sampleType) || SAMPLE_TYPES[0],
      status: normalizedStatus,
      volume: cleanField(sample.volume),
      vialCondition: cleanField(sample.vialCondition),
      collectionDate: toDateTimeLocalInput(sample.collectionDate || sample.collectedAt),
      notes: cleanField(sample.notes),
    });
    setIsEditingSample(true);
  };

  // Update specimen details: PUT /api/v1/lab/samples/{sample_id}
  const handleUpdateSample = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedSample) return;

    const numericId =
      typeof selectedSample.id === 'number'
        ? selectedSample.id
        : parseInt(String(selectedSample.id).replace(/\D/g, ''), 10);

    if (isNaN(numericId) || numericId <= 0) {
      toast.error('Cannot update sample: no persisted backend sample ID found.');
      return;
    }

    const payload: Record<string, any> = {};
    if (editSampleForm.sampleType.trim()) {
      payload.sample_type = editSampleForm.sampleType.trim();
    }
    if (editSampleForm.status.trim()) {
      payload.status = editSampleForm.status.trim();
    }
    payload.volume = editSampleForm.volume.trim();
    payload.vial_condition = editSampleForm.vialCondition.trim();
    payload.notes = editSampleForm.notes.trim();

    if (editSampleForm.collectionDate.trim()) {
      const parsedDate = new Date(editSampleForm.collectionDate);
      if (!isNaN(parsedDate.getTime())) {
        payload.collection_date = parsedDate.toISOString();
      }
    }

    setIsUpdatingSample(true);
    try {
      const updateRes = await updateLabSampleApi(numericId, payload);
      const updatedObj = unwrapApiObject(updateRes);
      clearApiCache('/lab');

      let latestSample: any = updatedObj;
      try {
        const fetchRes = await getLabSampleByIdApi(numericId);
        latestSample = unwrapApiObject(fetchRes) || updatedObj;
      } catch {
        // Fallback to PUT response or submitted payload
      }

      const nextStatusRaw =
        latestSample?.status || payload.status || selectedSample.status || 'collected';
      const nextStatus = resolveLabOrderEffectiveStatus({
        sampleStatus: nextStatusRaw,
        sampleCollected: true,
      });
      const nextSampleType =
        latestSample?.sample_type || payload.sample_type || selectedSample.sampleType;
      const nextVolume =
        latestSample?.volume ?? (payload.volume || selectedSample.volume || '—');
      const nextVialCondition =
        latestSample?.vial_condition ?? payload.vial_condition ?? '';
      const nextCollectionDate =
        latestSample?.collection_date ||
        payload.collection_date ||
        selectedSample.collectionDate;
      const nextNotes =
        latestSample?.notes ?? (payload.notes || '');

      setSelectedSample(prev =>
        prev
          ? {
              ...prev,
              sampleType: nextSampleType,
              status: nextStatus,
              volume: nextVolume || '—',
              vialCondition: nextVialCondition,
              collectionDate: nextCollectionDate,
              collectedAt: nextCollectionDate || prev.collectedAt,
              notes: nextNotes,
            }
          : null
      );

      setSamples(prev =>
        prev.map(s =>
          String(s.id) === String(selectedSample.id) || Number(s.id) === numericId
            ? {
                ...s,
                sampleType: nextSampleType,
                status: nextStatus,
                volume: nextVolume || '—',
                vialCondition: nextVialCondition,
                collectionDate: nextCollectionDate,
                notes: nextNotes || '—',
              }
            : s
        )
      );

      patchOrderInLists(prev =>
        prev.map(o =>
          o.testOrderId === selectedSample.testOrderId || Number(o.id) === selectedSample.testOrderId
            ? {
                ...o,
                status: nextStatus,
                sampleStatus: nextStatus,
                sampleType: nextSampleType,
                sampleVolume: nextVolume || o.sampleVolume,
                sampleNotes: nextNotes || o.sampleNotes,
              }
            : o
        )
      );

      setIsEditingSample(false);
      toast.success('Sample details updated successfully');
      await handleRefresh(false, true);
    } catch (err: any) {
      console.warn('Backend update sample API error:', err?.message || err);
      toast.error(
        err?.response?.data?.detail ||
          err?.message ||
          `Failed to update sample ${selectedSample.sampleCode}.`
      );
    } finally {
      setIsUpdatingSample(false);
    }
  };

  // View specific patient lab report via GET /api/v1/lab/reports/{report_id} when a formal report exists
  const handleViewReportDetail = async (report: EnhancedLabReport) => {
    const reqSeq = ++reportModalReqRef.current;
    setSelectedReport(report);
    setIsReportModalOpen(true);

    const numericReportId =
      report.reportId ??
      (typeof report.id === 'number'
        ? report.id
        : /^\d+$/.test(String(report.id))
        ? Number(report.id)
        : 0);

    if (!numericReportId || numericReportId <= 0) {
      setLoadingReportDetail(false);
      return;
    }

    setLoadingReportDetail(true);

    try {
      const res = await getLabReportByIdApi(numericReportId);
      if (reqSeq !== reportModalReqRef.current) return;
      const detail: any = (res as any)?.data ?? res;

      if (detail && (detail.id || detail.report_number)) {
        const orderIdNum = Number(detail.test_order_id || report.testOrderId);
        const linkedOrder = orders.find(o => o.testOrderId === orderIdNum || Number(o.id) === orderIdNum);
        const linkedSample = samples.find(s => Number(s.testOrderId) === orderIdNum);

        setSelectedReport(prev => ({
          ...(prev || report),
          id: String(detail.id || report.id),
          reportId: Number(detail.id || numericReportId),
          reportNumber: detail.report_number || report.reportNumber,
          testOrderId: orderIdNum,
          status: (detail.status || report.status || 'completed').toLowerCase(),
          result: detail.summary || detail.findings || report.result,
          remarks: detail.remarks !== undefined ? detail.remarks : report.remarks,
          patientName:
            linkedOrder?.patientName ||
            linkedSample?.patientName ||
            detail.patient_name ||
            report.patientName,
          patientCode:
            linkedOrder?.patientCode ||
            linkedSample?.patientCode ||
            detail.patient_code ||
            report.patientCode,
          room: linkedOrder?.room || linkedSample?.room || report.room || '—',
          testType:
            linkedOrder?.testType ||
            linkedSample?.testType ||
            detail.test_name ||
            report.testType,
          orderedBy:
            linkedOrder?.doctorName ||
            linkedSample?.doctorName ||
            detail.doctor_name ||
            report.orderedBy,
          technicianVerifiedBy: detail.technician_verified_by ?? report.technicianVerifiedBy,
          technicianVerifiedAt: detail.technician_verified_at ?? report.technicianVerifiedAt,
          technicianRemarks: detail.technician_remarks ?? report.technicianRemarks,
          doctorVerifiedBy: detail.doctor_verified_by ?? report.doctorVerifiedBy,
          doctorVerifiedAt: detail.doctor_verified_at ?? report.doctorVerifiedAt,
          doctorRemarks: detail.doctor_remarks ?? report.doctorRemarks,
          approvedBy: detail.approved_by ?? report.approvedBy,
          approvedAt: detail.approved_at ?? report.approvedAt,
          generatedAt: detail.generated_at ?? report.generatedAt,
          createdAt: detail.created_at ?? report.createdAt,
          reportPath: detail.report_path ?? report.reportPath,
        }));
      }
    } catch (err: any) {
      console.warn('Backend get lab report by ID note:', err?.message || err);
    } finally {
      if (reqSeq === reportModalReqRef.current) {
        setLoadingReportDetail(false);
      }
    }
  };

  // Download formal lab report via Swagger GET /api/v1/lab/reports/{report_id}/download
  const handleDownloadReport = async (report: EnhancedLabReport) => {
    const safeName = String(report.reportNumber || `Lab-Report-${report.testOrderId || report.id}`)
      .replace(/[^A-Za-z0-9._-]+/g, '-');
    const trackingId = String(report.id);
    setDownloadingReportId(trackingId);
    try {
      let resolvedReportId =
        report.reportId && Number(report.reportId) > 0
          ? Number(report.reportId)
          : /^\d+$/.test(String(report.id))
          ? Number(report.id)
          : 0;

      if (!resolvedReportId || resolvedReportId <= 0) {
        clearApiCache('/lab/reports');
        const freshReports = await fetchAllPages((p) => listLabReportsApi(p), 25);
        const matched = selectBestLabReportForOrder(freshReports, {
          testOrderId: report.testOrderId,
          reportNumber: report.reportNumber,
          reportId: report.reportId,
        });
        const matchedId = Number(matched?.id || matched?.report_id || 0);
        if (matchedId > 0) {
          resolvedReportId = matchedId;
          setReports((prev) =>
            prev.map((item) =>
              item.id === report.id ||
              (report.testOrderId > 0 && item.testOrderId === report.testOrderId)
                ? {
                    ...item,
                    id: String(matchedId),
                    reportId: matchedId,
                    reportNumber: matched?.report_number || item.reportNumber,
                    reportPath: matched?.report_path ?? item.reportPath,
                    status: matched?.status ? String(matched.status).toLowerCase().trim() : item.status,
                  }
                : item
            )
          );
          setSelectedReport((prev) =>
            prev && (prev.id === report.id || (report.testOrderId > 0 && prev.testOrderId === report.testOrderId))
              ? {
                  ...prev,
                  id: String(matchedId),
                  reportId: matchedId,
                  reportNumber: matched?.report_number || prev.reportNumber,
                  reportPath: matched?.report_path ?? prev.reportPath,
                  status: matched?.status ? String(matched.status).toLowerCase().trim() : prev.status,
                }
              : prev
          );
        }
      }

      if (!resolvedReportId || resolvedReportId <= 0) {
        toast.error('Lab report is not generated yet for this test.');
        return;
      }

      const { blob, filename } = await downloadLabReportFileApi(resolvedReportId);

      if (blob?.type?.includes('application/json')) {
        const text = await blob.text();
        let parsed: any = null;
        try {
          parsed = JSON.parse(text);
        } catch {
          // Non-JSON payload handled below
        }
        if (parsed && typeof parsed === 'object') {
          const directUrl =
            parsed.download_url ||
            parsed.report_url ||
            parsed.file_url ||
            parsed.url ||
            parsed.data?.download_url ||
            parsed.data?.report_url ||
            parsed.data?.file_url ||
            parsed.data?.url;
          if (typeof directUrl === 'string' && directUrl.trim()) {
            const link = document.createElement('a');
            link.href = directUrl.trim();
            link.download = filename || `${safeName}.pdf`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success(`Downloaded ${filename || `${safeName}.pdf`}`);
            return;
          }
          toast.error(parsed.detail || parsed.message || 'Failed to download lab report.');
          return;
        }
      }

      if (!blob || blob.size === 0) {
        throw new Error('Empty lab report file received from server.');
      }

      const mime = String(blob.type || '').toLowerCase();
      const inferredExt = mime.includes('png')
        ? '.png'
        : mime.includes('jpeg') || mime.includes('jpg')
        ? '.jpg'
        : mime.includes('csv')
        ? '.csv'
        : mime.includes('spreadsheetml') || mime.includes('xlsx')
        ? '.xlsx'
        : mime.includes('html')
        ? '.html'
        : '.pdf';
      const downloadName = filename || `${safeName}${inferredExt}`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${downloadName}`);
    } catch (err: any) {
      console.error('Download lab report failed:', err);
      const errMsg = err?.detail || err?.message || 'Failed to download lab report.';
      toast.error(typeof errMsg === 'string' ? errMsg : 'Failed to download lab report.');
    } finally {
      setDownloadingReportId((prev) => (prev === trackingId ? null : prev));
    }
  };

  // Sample collection is final and irreversible - undo retraction permanently removed
  const handleToggleSampleDirect = async (order: EnhancedTestOrder) => {
    if (!order.sampleCollected) {
      await handleDirectCollectSample(order);
    } else {
      toast.error('Sample has already been collected and registered. Specimen collection cannot be undone.');
    }
  };

  // Filter orders strictly for patients assigned to the logged-in nurse (never display overall hospital patients' orders)
  const assignedOrders = useMemo(() => {
    return orders.filter(o => isPatientAssigned(o.patientId, o.patientCode, o.patientName));
  }, [orders, isPatientAssigned]);

  // Filter reports strictly for patients assigned to the logged-in nurse
  const assignedReports = useMemo(() => {
    return reports.filter(r => isPatientAssigned(r.patientId, r.patientCode, r.patientName));
  }, [reports, isPatientAssigned]);

  // Strict pool of reports: assigned patients only, and only Pending or Approved/Completed records
  const displayReportsPool = useMemo(() => {
    return assignedReports.filter(r => {
      const s = (r.status || '').toLowerCase();
      if (s.includes('reject') || s.includes('declin') || s.includes('cancel')) {
        return false;
      }
      return true;
    });
  }, [assignedReports]);

  // Lookup map to quickly access lab reports by test order ID
  const reportByOrderLookup = useMemo(() => {
    const map = new Map<number, EnhancedLabReport>();
    reports.forEach(r => {
      if (r.testOrderId) {
        map.set(Number(r.testOrderId), r);
      }
    });
    return map;
  }, [reports]);

  // Request KPI metrics
  const pendingCollection = assignedOrders.filter(o => !o.sampleCollected).length;
  const collectedCount = assignedOrders.filter(o => o.sampleCollected).length;
  const statCount = assignedOrders.filter(
    o => matchesLabOrderPriority(o.priority, 'stat') || matchesLabOrderPriority(o.priority, 'urgent')
  ).length;
  const totalRequests = assignedOrders.length;

  // Report KPI metrics - accurately computed from displayReportsPool
  const isApprovedReportStatus = (statusStr?: string) => {
    const s = (statusStr || '').toLowerCase();
    return s.includes('appr') || s.includes('verif') || s.includes('comp');
  };
  const totalReportsCount = displayReportsPool.length;
  const approvedReportsCount = displayReportsPool.filter(r => isApprovedReportStatus(r.status)).length;
  const pendingReportsCount = displayReportsPool.filter(r => !isApprovedReportStatus(r.status)).length;
  const criticalReportsCount = displayReportsPool.filter(
    r => r.critical ||
      (r.result && (r.result.toLowerCase().includes('critical') || r.result.toLowerCase().includes('abnormal'))) ||
      (r.remarks && (r.remarks.toLowerCase().includes('critical') || r.remarks.toLowerCase().includes('abnormal')))
  ).length;

  // Filtered orders with live API search, Priority, Status & card filters
  const filteredOrders = useMemo(() => {
    const sourceOrders =
      searchedOrders !== null
        ? searchedOrders.filter((o) => isPatientAssigned(o.patientId, o.patientCode, o.patientName))
        : assignedOrders;

    return sourceOrders.filter((o) =>
      matchesLabOrderFilters(o, {
        search,
        priority: priorityFilter,
        status: statusFilter,
      })
    );
  }, [assignedOrders, searchedOrders, isPatientAssigned, search, priorityFilter, statusFilter]);

  // Filtered reports with search & status filters (All, Approved, Pending, Critical)
  const filteredReports = useMemo(() => {
    return displayReportsPool.filter(r => {
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        r.patientName.toLowerCase().includes(q) ||
        (r.patientCode && r.patientCode.toLowerCase().includes(q)) ||
        r.reportNumber.toLowerCase().includes(q) ||
        r.testType.toLowerCase().includes(q) ||
        r.orderedBy.toLowerCase().includes(q) ||
        (r.sampleType && r.sampleType.toLowerCase().includes(q)) ||
        (r.priority && r.priority.toLowerCase().includes(q)) ||
        r.result.toLowerCase().includes(q) ||
        (r.remarks && r.remarks.toLowerCase().includes(q));

      const statusLower = (r.status || '').toLowerCase();
      const isApproved = isApprovedReportStatus(statusLower);
      const matchFilter =
        filter === 'All' ||
        (filter === 'Approved' && isApproved) ||
        (filter === 'Critical' && (r.critical || statusLower.includes('crit'))) ||
        (filter === 'Completed' && isApproved) ||
        (filter === 'Pending' && !isApproved);

      return matchSearch && matchFilter;
    });
  }, [displayReportsPool, search, filter]);

  // Pagination calculations for matching Lab UI format
  const totalOrderItems = filteredOrders.length;
  const totalOrderPages = Math.max(1, Math.ceil(totalOrderItems / pageSize));
  const paginatedOrders = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, currentPage, pageSize]);

  const totalReportItems = filteredReports.length;
  const totalReportPages = Math.max(1, Math.ceil(totalReportItems / pageSize));
  const paginatedReports = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredReports.slice(start, start + pageSize);
  }, [filteredReports, currentPage, pageSize]);

  return (
    <AppThemeProvider>
      <ResponsiveLayout
        className="min-h-full space-y-6 text-neutral-900 dark:text-slate-100 p-4 md:p-6"
        fullWidth
        padding="none"
      >
        <PageHeader
          title={nt.lab.pageTitle}
          action={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenTopCollectModal}
                className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-slate-800 border border-neutral-200 dark:border-slate-700 hover:bg-neutral-50 dark:hover:bg-slate-700 text-neutral-800 dark:text-neutral-100 font-bold text-xs h-9 px-3.5 shadow-xs cursor-pointer transition-all"
              >
                <TestTube size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
                <span>{nt.lab.collectSample}</span>
              </button>
              <RefreshButton
                onRefresh={() => handleRefresh(true)}
                loading={refreshing || loading}
                showText
                text={nt.common.refresh}
              />
            </div>
          }
        />

        {/* Nurse Station Indicator Bar - Logged in nurse default display with no dropdown */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <UserCheck size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-neutral-900 dark:text-white">
                  {nurseDisplayName}
                </span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/40">
                  {loggedInNurseRecord?.nurse_code || `ID: ${nurseId}`}
                </span>
                <span className="text-[10px] font-medium text-neutral-400 dark:text-neutral-500">
                  (Logged-in Nurse)
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                {assignedPatients.length > 0
                  ? `Displaying lab test requests and diagnostic results strictly for your ${assignedPatients.length} assigned patient${assignedPatients.length !== 1 ? 's' : ''}`
                  : 'Assigned Patients Care Unit • Live Lab Monitoring'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 px-3 py-1 rounded-full">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Server Connected
            </span>
          </div>
        </div>

        {/* Tabs Bar with Clear Current Tab Indicator */}
        <div className="bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-neutral-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100/90 dark:bg-slate-800/80 rounded-xl border border-neutral-200/60 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setTab('requests');
                setFilter('All');
                setPriorityFilter('All');
                setStatusFilter('All');
                setSearchedOrders(null);
                hasActiveOrderQueryRef.current = false;
                setSearch('');
                setCurrentPage(1);
              }}
              className={cn(
                'px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer',
                tab === 'requests'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 font-semibold'
              )}
            >
              <FlaskConical size={15} />
              <span>{nt.lab.tabRequests}</span>
              <span
                data-badge={tab === 'requests' ? 'active' : 'inactive'}
                className={cn(
                  'ml-0.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all',
                  tab === 'requests'
                    ? 'tab-badge-active bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                    : 'bg-neutral-200/90 dark:bg-slate-700 text-neutral-800 dark:text-slate-200'
                )}
              >
                {assignedOrders.length}
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                setTab('reports');
                setFilter('All');
                setPriorityFilter('All');
                setStatusFilter('All');
                setSearchedOrders(null);
                hasActiveOrderQueryRef.current = false;
                setSearch('');
                setCurrentPage(1);
                await fetchReportsList();
              }}
              className={cn(
                'px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer',
                tab === 'reports'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white hover:bg-white dark:hover:bg-slate-700 font-semibold'
              )}
            >
              <FileText size={15} />
              <span>{nt.lab.tabReports}</span>
              <span
                data-badge={tab === 'reports' ? 'active' : 'inactive'}
                className={cn(
                  'ml-0.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold transition-all',
                  tab === 'reports'
                    ? 'tab-badge-active bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-2xs'
                    : 'bg-neutral-200/90 dark:bg-slate-700 text-neutral-800 dark:text-slate-200'
                )}
              >
                {loadingReports ? '...' : totalReportsCount}
              </span>
            </button>
          </div>
        </div>

        {tab === 'requests' && (
          <>
            {/* KPI Cards Grid for Test Requests matching Patient Management BentoGrid */}
            <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
              <BentoCell>
                <StatCard
                  title={nt.lab.pendingCollection}
                  value={pendingCollection}
                  hint={nt.lab.pendingCollectionHint}
                  icon={Clock}
                  color="amber"
                  showAlertDot={pendingCollection > 0}
                  className={cn(
                    "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                    statusFilter === 'pending' && "ring-2 ring-amber-500/50 border-amber-500 bg-amber-50/50 dark:bg-amber-900/20"
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setStatusFilter(prev => (prev === 'pending' ? 'All' : 'pending'));
                    setCurrentPage(1);
                  }}
                />
              </BentoCell>

              <BentoCell>
                <StatCard
                  title={nt.lab.samplesCollected}
                  value={collectedCount}
                  hint={nt.lab.samplesCollectedHint}
                  icon={CheckCircle2}
                  color="emerald"
                  className={cn(
                    "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                    statusFilter === 'collected' && "ring-2 ring-emerald-500/50 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20"
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setStatusFilter(prev => (prev === 'collected' ? 'All' : 'collected'));
                    setCurrentPage(1);
                  }}
                />
              </BentoCell>

              <BentoCell>
                <StatCard
                  title={nt.lab.statEmergency}
                  value={statCount}
                  hint={nt.lab.statEmergencyHint}
                  icon={AlertTriangle}
                  color="rose"
                  showAlertDot={statCount > 0}
                  className={cn(
                    "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                    (priorityFilter === 'stat' || priorityFilter === 'urgent') && "ring-2 ring-rose-500/50 border-rose-500 bg-rose-50/50 dark:bg-rose-900/20"
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    const hasStatOrders = assignedOrders.some(o => matchesLabOrderPriority(o.priority, 'stat'));
                    const targetPriority = hasStatOrders ? 'stat' : 'urgent';
                    setPriorityFilter(prev =>
                      prev === 'stat' || prev === 'urgent' ? 'All' : targetPriority
                    );
                    setCurrentPage(1);
                  }}
                />
              </BentoCell>

              <BentoCell>
                <StatCard
                  title={nt.lab.tabRequests}
                  value={totalRequests}
                  hint={nt.lab.pageSubtitle}
                  icon={FlaskConical}
                  color="blue"
                  className={cn(
                    "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                    priorityFilter === 'All' && statusFilter === 'All' && "ring-2 ring-blue-500/50 border-blue-500 bg-blue-50/50 dark:bg-blue-900/20"
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setPriorityFilter('All');
                    setStatusFilter('All');
                    setCurrentPage(1);
                  }}
                />
              </BentoCell>
            </BentoGrid>

            {/* Test Orders Table Container matching Lab UI */}
            <div className="w-full transition-colors overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-xs">
              {/* Search & Filter Header */}
              <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-3 px-4 sm:px-5 py-4 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
                    <Input
                      className="pl-9 pr-9 bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-sm placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                      placeholder="Search order, patient, test type..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setCurrentPage(1);
                      }}
                    />
                    {searchingOrders ? (
                      <Loader2 size={14} className="absolute right-3 top-2.5 text-blue-600 dark:text-blue-400 animate-spin" />
                    ) : search ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch('');
                          setCurrentPage(1);
                        }}
                        className="absolute right-2.5 top-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 p-0.5 cursor-pointer"
                        title="Clear search"
                      >
                        <X size={14} />
                      </button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      id="nurse-lab-orders-priority-filter"
                      aria-label="Priority"
                      value={
                        priorityFilter === 'low' ||
                        priorityFilter === 'normal' ||
                        priorityFilter === 'high' ||
                        priorityFilter === 'urgent'
                          ? priorityFilter
                          : 'All'
                      }
                      onChange={(e) => {
                        setPriorityFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="h-9 px-3 rounded-lg border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-neutral-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="All">Priority</option>
                      <option value="low">Low</option>
                      <option value="normal">{nt.common.normal}</option>
                      <option value="high">High</option>
                      <option value="urgent">{nt.common.urgent}</option>
                    </select>

                    <select
                      id="nurse-lab-orders-status-filter"
                      aria-label="Status"
                      value={
                        statusFilter === 'pending' || statusFilter === 'completed'
                          ? statusFilter
                          : 'All'
                      }
                      onChange={(e) => {
                        setStatusFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="h-9 px-3 rounded-lg border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-neutral-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    >
                      <option value="All">Status</option>
                      <option value="completed">{nt.common.completed}</option>
                      <option value="pending">{nt.lab.statusPendingOrdered}</option>
                    </select>
                  </div>
                </div>

                {(search.trim() !== '' || priorityFilter !== 'All' || statusFilter !== 'All') && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSearch('');
                        setPriorityFilter('All');
                        setStatusFilter('All');
                        setCurrentPage(1);
                      }}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold cursor-pointer underline"
                    >
                      {nt.common.resetFilters}
                    </button>
                  </div>
                )}
              </div>

              {/* Orders Table */}
              {loading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 size={28} className="text-neutral-600 dark:text-neutral-300 animate-spin" />
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="h-16 w-16 rounded-xl bg-neutral-50 dark:bg-slate-900/80 border border-neutral-100 dark:border-white/10 flex items-center justify-center mb-3">
                    <Inbox size={28} className="text-neutral-400 dark:text-neutral-500" />
                  </div>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">No lab test requests found</p>
                </div>
              ) : (
                <DataTable
                  rows={filteredOrders}
                emptyText={
                  loading
                    ? 'Loading laboratory orders...'
                    : 'No lab test requests found for your assigned patients.'
                }
                columns={[
                  {
                    key: 'id',
                    header: 'ORDER ID',
                    className: 'whitespace-nowrap min-w-[120px]',
                    render: (r: EnhancedTestOrder) => (
                      <div>
                        <span className="font-bold text-primary-600 dark:text-primary-400 font-mono text-xs block">
                          {r.orderNumber || r.id}
                        </span>
                        <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                          ETA: {r.eta || '—'}
                        </span>
                      </div>
                    ),
                  },
                  {
                    key: 'patient',
                    header: 'PATIENT DETAILS',
                    className: 'min-w-[160px]',
                    render: (r: EnhancedTestOrder) => (
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-neutral-900 dark:text-slate-100 text-xs">{r.patientName}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-500 dark:text-slate-400 font-mono">
                          <span>{r.patientCode || (r.patientId ? `PAT-${r.patientId}` : '—')}</span>
                          {r.room && (
                            <>
                              <span>•</span>
                              <span className="text-neutral-700 dark:text-slate-300 font-medium">{r.room}</span>
                            </>
                          )}
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: 'sampleType',
                    header: 'SPECIMEN',
                    className: 'whitespace-nowrap min-w-[100px]',
                    render: (r: EnhancedTestOrder) => (
                      r.sampleType && r.sampleType.trim() !== '' && r.sampleType.trim() !== '—' ? (
                        <span className="text-xs text-neutral-700 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-neutral-200 dark:border-slate-700 inline-block font-medium capitalize">
                          {r.sampleType}
                        </span>
                      ) : (
                        <span className="text-xs text-neutral-400 dark:text-slate-500 font-mono">—</span>
                      )
                    ),
                  },
                  {
                    key: 'orderedAt',
                    header: 'ORDERED AT',
                    className: 'whitespace-nowrap min-w-[155px]',
                    render: (r: EnhancedTestOrder) => (
                      r.orderedAt && r.orderedAt !== '—' ? (
                        <span className="font-mono text-xs text-neutral-700 dark:text-slate-300">
                          {formatLabDateTime(r.orderedAt)}
                        </span>
                      ) : (
                        <span className="text-xs text-neutral-400 font-mono">—</span>
                      )
                    ),
                  },
                  {
                    key: 'priority',
                    header: 'PRIORITY',
                    className: 'whitespace-nowrap min-w-[90px]',
                    render: (r: EnhancedTestOrder) => <StatusBadge status={r.priority} />,
                  },
                  {
                    key: 'status',
                    header: 'STATUS',
                    className: 'whitespace-nowrap min-w-[110px]',
                    render: (r: EnhancedTestOrder) => {
                      const effectiveStatus = resolveLabOrderEffectiveStatus({
                        orderStatus: r.status,
                        sampleStatus: r.sampleStatus,
                        sampleCollected: r.sampleCollected,
                      });
                      return (
                        <span
                          className={cn(
                            'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap',
                            statusBadgeClass(effectiveStatus)
                          )}
                        >
                          {formatLabStatusLabel(effectiveStatus)}
                        </span>
                      );
                    },
                  },
                  {
                    key: 'actions',
                    header: 'ACTIONS',
                    className: 'whitespace-nowrap min-w-[180px]',
                    render: (r: EnhancedTestOrder) => (
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        {!r.sampleCollected ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenCollectModal(r)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs h-8 px-3 whitespace-nowrap shrink-0 shadow-xs cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
                              title="Open Collect Sample form"
                            >
                              <TestTube size={13} className="text-white shrink-0" />
                              <span className="whitespace-nowrap leading-none">{nt.lab.collectSample}</span>
                            </button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleTrackOrderSample(r)}
                              className="text-xs text-primary-700 dark:text-primary-300 hover:text-primary-800 dark:hover:text-primary-200 border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/50 hover:bg-primary-100 dark:hover:bg-primary-900/60 h-8 px-2 flex items-center gap-1 font-medium whitespace-nowrap shrink-0"
                              title="View & Track Order Details"
                            >
                              <Eye size={12} />
                              <span>{nt.lab.btnTrack}</span>
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleTrackOrderSample(r)}
                              className="text-xs text-primary-700 dark:text-primary-300 hover:text-primary-800 dark:hover:text-primary-200 border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/50 hover:bg-primary-100 dark:hover:bg-primary-900/60 h-8 px-2.5 flex items-center gap-1 font-medium whitespace-nowrap shrink-0"
                              title="View & Track Sample Details"
                            >
                              <Eye size={12} />
                              <span>{nt.lab.btnTrackSample}</span>
                            </Button>
                            {(() => {
                              const linkedReport = reportByOrderLookup.get(r.testOrderId || Number(String(r.id).replace(/\D/g, '')));
                              if (linkedReport) {
                                return (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => handleViewReportDetail(linkedReport)}
                                    className="text-xs text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200 border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 h-8 px-2 flex items-center gap-1 font-medium whitespace-nowrap shrink-0"
                                    title="View Diagnostic Report"
                                  >
                                    <FileText size={12} />
                                    <span>{nt.lab.btnReport}</span>
                                  </Button>
                                );
                              }
                              return null;
                            })()}
                          </>
                        )}
                      </div>
                    ),
                  },
                ]}
              />
              )}
            </div>
          </>
        )}

      {tab === 'reports' && (
        <>
          {/* KPI Cards Grid for Diagnostic Reports (without Rejected Reports, Pending Verification, or informative hints) */}
          <BentoGrid className="!grid !grid-cols-1 sm:!grid-cols-3 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
            <BentoCell>
              <StatCard
                title={nt.lab.totalReports}
                value={totalReportsCount}
                icon={FileText}
                color="blue"
                className={cn(
                  "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                  filter === 'All' && "ring-2 ring-blue-500/50 border-blue-500 bg-blue-50/50 dark:bg-blue-900/20"
                )}
                role="button"
                tabIndex={0}
                onClick={() => setFilter('All')}
              />
            </BentoCell>

            <BentoCell>
              <StatCard
                title="Approved Reports"
                value={approvedReportsCount}
                icon={CheckCircle2}
                color="emerald"
                className={cn(
                  "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                  filter === 'Approved' && "ring-2 ring-emerald-500/50 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20"
                )}
                role="button"
                tabIndex={0}
                onClick={() => setFilter(filter === 'Approved' ? 'All' : 'Approved')}
              />
            </BentoCell>

            <BentoCell>
              <StatCard
                title={nt.lab.criticalAbnormal}
                value={criticalReportsCount}
                icon={ShieldAlert}
                color="rose"
                showAlertDot={criticalReportsCount > 0}
                className={cn(
                  "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                  filter === 'Critical' && "ring-2 ring-rose-500/50 border-rose-500 bg-rose-50/50 dark:bg-rose-900/20"
                )}
                role="button"
                tabIndex={0}
                onClick={() => setFilter(filter === 'Critical' ? 'All' : 'Critical')}
              />
            </BentoCell>
          </BentoGrid>

          {/* Diagnostic Reports Table Container matching Lab UI */}
          <div className="w-full transition-colors overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-xs">
            {/* Search & Filter Header with Status Dropdown matching UI */}
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 px-4 sm:px-5 py-3.5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                <div className="relative flex-1 min-w-[260px] max-w-md">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
                  <Input
                    className="pl-9 bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-xs placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 h-9"
                    placeholder="Search report ID, patient, test, findings or doctor..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>

                <select
                  id="nurse-lab-status-filter"
                  aria-label="Status"
                  value={filter === 'Pending' || filter === 'Approved' ? filter : 'All'}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-9 px-3 rounded-lg border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-neutral-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                >
                  <option value="All">Status ({totalReportsCount})</option>
                  <option value="Pending">{nt.common.pending} ({pendingReportsCount})</option>
                  <option value="Approved">{nt.common.approved} ({approvedReportsCount})</option>
                </select>
              </div>

              {filter !== 'All' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                    Filtered: <span className="font-bold text-neutral-800 dark:text-white">{filter}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => { setFilter('All'); setCurrentPage(1); }}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-semibold cursor-pointer underline"
                  >
                    Reset to All
                  </button>
                </div>
              )}
            </div>

            {/* Reports Table */}
            {(loading || loadingReports) ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 size={28} className="text-neutral-600 dark:text-neutral-300 animate-spin" />
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="h-16 w-16 rounded-xl bg-neutral-50 dark:bg-slate-900/80 border border-neutral-100 dark:border-white/10 flex items-center justify-center mb-3">
                  <Inbox size={28} className="text-neutral-400 dark:text-neutral-500" />
                </div>
                <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
                  {filter !== 'All' ? `No ${filter.toLowerCase()} lab reports found` : 'No lab reports found for your assigned patients.'}
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm">
                  {filter !== 'All' 
                    ? `Try selecting "All" or "Approved" to view all available diagnostic records.`
                    : 'No diagnostic reports have been generated yet.'}
                </p>
                {filter !== 'All' && (
                  <button
                    type="button"
                    onClick={() => { setFilter('All'); setSearch(''); }}
                    className="mt-3 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    Show All Reports
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="w-full overflow-x-auto bg-white dark:bg-[#0b0f19]">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                        <th className="py-3 px-4 w-12 text-center">#</th>
                        <th className="py-3 px-4">REPORT #</th>
                        <th className="py-3 px-4">PATIENT DETAILS</th>
                        <th className="py-3 px-4">TEST NAME</th>
                        <th className="py-3 px-4">DOCTOR NAME</th>
                        <th className="py-3 px-4">SAMPLE TYPE</th>
                        <th className="py-3 px-4 text-center">PRIORITY</th>
                        <th className="py-3 px-4">ORDERED AT</th>
                        <th className="py-3 px-4">COMPLETED AT</th>
                        <th className="py-3 px-4 text-center">STATUS</th>
                        <th className="py-3 px-4">RESULT</th>
                        <th className="py-3 px-4 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-white/10 text-neutral-700 dark:text-neutral-200 font-medium">
                      {paginatedReports.map((report, index) => {
                        const isApproved = isApprovedReportStatus(report.status);
                        const displayStatus = isApproved ? 'Approved' : 'Pending';

                        return (
                          <tr
                            key={report.id}
                            className="hover:bg-neutral-50/80 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-3 px-4 text-center text-xs text-neutral-400 dark:text-neutral-500 font-mono">
                              {(currentPage - 1) * pageSize + index + 1}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div>
                                <span className="font-bold text-blue-600 dark:text-blue-400 font-mono text-xs block">
                                  {report.reportNumber}
                                </span>
                                <span className="text-[10px] text-neutral-400 dark:text-slate-500 font-mono">
                                  Order #{report.testOrderId}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div>
                                <span className="font-bold text-neutral-900 dark:text-white block text-xs">
                                  {report.patientName}
                                </span>
                                <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                                  <span>{report.patientCode || `P-${report.patientId}`}</span>
                                  {report.room && report.room !== '—' && (
                                    <>
                                      <span>•</span>
                                      <span className="text-neutral-700 dark:text-slate-300 font-medium">{report.room}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <TestTube2 size={14} className="text-blue-500 dark:text-blue-400 shrink-0" />
                                <span className="text-neutral-900 dark:text-white font-semibold text-xs">
                                  {report.testType || '—'}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="text-xs font-medium text-neutral-700 dark:text-slate-300">
                                {!report.orderedBy || report.orderedBy.trim() === '' || report.orderedBy.trim() === '—'
                                  ? '—'
                                  : /^dr\.?\s/i.test(report.orderedBy.trim())
                                  ? report.orderedBy.trim()
                                  : `Dr. ${report.orderedBy.trim()}`}
                              </span>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {report.sampleType && report.sampleType.trim() !== '' && report.sampleType.trim() !== '—' ? (
                                <span className="text-xs text-neutral-700 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-neutral-200 dark:border-slate-700 inline-block font-medium capitalize">
                                  {report.sampleType}
                                </span>
                              ) : (
                                <span className="text-xs text-neutral-400 dark:text-slate-500 font-mono">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              {report.priority && report.priority.trim() !== '' && report.priority.trim() !== '—' ? (
                                <span
                                  className={cn(
                                    'inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border whitespace-nowrap',
                                    priorityBadgeClass(report.priority)
                                  )}
                                >
                                  {report.priority}
                                </span>
                              ) : (
                                <span className="text-xs text-neutral-400 dark:text-slate-500 font-mono">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-neutral-600 dark:text-slate-300">
                              {formatLabDateTime(report.orderedAt)}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-neutral-600 dark:text-slate-300">
                              {formatLabDateTime(report.completedAt)}
                            </td>
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              {displayStatus === 'Approved' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
                                  <span>Approved</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  <Clock size={12} className="shrink-0 text-amber-600" />
                                  <span>Pending</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 max-w-xs">
                              <span
                                className={`text-xs block truncate ${
                                  report.critical ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-neutral-700 dark:text-slate-300'
                                }`}
                                title={report.result}
                              >
                                {report.result || 'Verified Diagnostic Report'}
                              </span>
                              {report.critical && (
                                <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold uppercase tracking-wider block">
                                  Critical Value Alert
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={downloadingReportId === String(report.id)}
                                  onClick={() => void handleDownloadReport(report)}
                                  className="h-7 px-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer text-xs font-semibold flex items-center gap-1 disabled:opacity-60 disabled:cursor-wait"
                                  title="Download lab test report"
                                >
                                  {downloadingReportId === String(report.id) ? (
                                    <Loader2 size={13} className="animate-spin" />
                                  ) : (
                                    <Download size={13} />
                                  )}
                                  <span>Download</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={currentPage}
                  totalPages={totalReportPages}
                  totalItems={totalReportItems}
                  pageSize={pageSize}
                  pageSizeOptions={[10, 20, 50, 100]}
                  alwaysShow
                  onPageChange={setCurrentPage}
                  onPageSizeChange={(newSize) => {
                    setPageSize(newSize);
                    setCurrentPage(1);
                  }}
                />
              </>
            )}
          </div>
        </>
      )}

      {/* Collect Sample Modal (POST /api/v1/lab/samples) */}
      {collectingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/50">
                  <TestTube2 size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900 dark:text-white">Collect Laboratory Sample</h3>
                  <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                    Order #{collectingOrder.orderNumber || collectingOrder.id} • {collectingOrder.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCollectingOrder(null)}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleConfirmCollection} className="space-y-4 pt-4">
              {/* Order & Patient Summary Card (No Patient ID, No Nurse ID) */}
              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-slate-800/60 border border-neutral-200 dark:border-slate-700/80 text-xs">
                <div>
                  <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase tracking-wider">
                    Assigned Patient
                  </span>
                  <span className="font-bold text-neutral-900 dark:text-white block mt-0.5 text-sm truncate">
                    {collectingOrder.patientName}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase tracking-wider">
                    Ordered Test
                  </span>
                  <span className="font-bold text-neutral-900 dark:text-white block mt-0.5 truncate">
                    {collectingOrder.testType}
                  </span>
                  <span className="text-[11px] font-mono text-neutral-600 dark:text-slate-400 block mt-0.5">
                    Lab Test ID: {collectingOrder.labTestId ? `#${collectingOrder.labTestId}` : collectingOrder.testCode || '—'}
                  </span>
                  <span
                    className={`inline-block text-[10px] font-bold uppercase mt-1 px-1.5 py-0.5 rounded ${
                      collectingOrder.priority === 'stat'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                        : collectingOrder.priority === 'urgent'
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                        : 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                    }`}
                  >
                    {collectingOrder.priority}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase tracking-wider">
                    Duty Nurse
                  </span>
                  <span className="font-bold text-neutral-900 dark:text-white block mt-0.5 truncate">
                    {nurseDisplayName}
                  </span>
                </div>
              </div>

              {/* Lab Test ID & Sample Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                    Lab Test ID
                  </label>
                  <Input
                    readOnly
                    value={collectingOrder.labTestId ? `#${collectingOrder.labTestId}` : collectingOrder.testCode || '—'}
                    className="bg-neutral-50 dark:bg-slate-800/70 border-neutral-300 dark:border-slate-700 text-xs font-mono font-semibold text-neutral-800 dark:text-neutral-200 h-9 cursor-default"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                    Sample Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className="w-full h-9 rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-neutral-900 dark:text-white text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
                    value={sampleForm.sampleType}
                    onChange={e => setSampleForm(f => ({ ...f, sampleType: e.target.value }))}
                    required
                  >
                    {SAMPLE_TYPES.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Notes Card (Renamed from Doctor Instruction) */}
              <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/30 text-xs text-neutral-700 dark:text-slate-300 space-y-1">
                <div className="flex items-center justify-between font-semibold text-blue-800 dark:text-blue-300">
                  <div className="flex items-center gap-1.5">
                    <FileText size={14} className="text-blue-600 dark:text-blue-400" />
                    <span className="font-bold uppercase text-[11px] tracking-wide">Notes</span>
                  </div>
                  {collectingOrder.doctorName && collectingOrder.doctorName !== '—' && (
                    <span className="text-[10px] font-normal text-blue-700 dark:text-blue-400">
                      Physician: {collectingOrder.doctorName}
                    </span>
                  )}
                </div>
                <p className="text-neutral-700 dark:text-slate-300 leading-relaxed italic text-xs pl-5">
                  {collectingOrder.doctorInstruction && collectingOrder.doctorInstruction !== '—'
                    ? `"${collectingOrder.doctorInstruction}"`
                    : 'Collect laboratory specimen according to hospital clinical protocol.'}
                </p>
              </div>

              {/* Form Input Fields */}
              <div className="space-y-3.5">
                {/* Volume & Collection Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                      Sample Volume / Quantity <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      className="bg-white dark:bg-slate-900 border-neutral-300 dark:border-slate-700 text-xs text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 h-9"
                      placeholder="e.g. 5 ml"
                      value={sampleForm.volume}
                      onChange={e => setSampleForm(f => ({ ...f, volume: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                      Collection Date & Time <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      type="datetime-local"
                      className="bg-white dark:bg-slate-900 border-neutral-300 dark:border-slate-700 text-xs text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 h-9"
                      value={sampleForm.collectionDate}
                      onChange={e => setSampleForm(f => ({ ...f, collectionDate: e.target.value }))}
                      required
                    />
                  </div>
                </div>

                {/* Specimen Collection Notes */}
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                    Specimen Notes & Remarks
                  </label>
                  <Input
                    className="bg-white dark:bg-slate-900 border-neutral-300 dark:border-slate-700 text-xs text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 h-9"
                    placeholder="Enter nurse collection remarks (optional)..."
                    value={sampleForm.notes}
                    onChange={e => setSampleForm(f => ({ ...f, notes: e.target.value }))}
                  />
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-slate-800">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCollectingOrder(null)}
                  className="text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800"
                >
                  {nt.common.cancel}
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                  className="bg-primary-600 hover:bg-primary-700 text-white font-semibold flex items-center gap-1.5 shadow-md shadow-primary-500/20"
                >
                  {isSubmitting ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={14} />
                  )}
                  {nt.lab.btnConfirmRegisterSample}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sample Detail & Specimen Tracking Modal (GET /api/v1/lab/samples/{sample_id}) */}
      {isSampleDetailModalOpen && selectedSample && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 border border-primary-200 dark:border-primary-800">
                  <TestTube size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                      {isEditingSample ? 'Update Specimen & Sample Details' : 'Specimen & Sample Tracking'}
                    </h3>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5">
                    Order #{selectedSample.orderNumber || selectedSample.testOrderId} • {selectedSample.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsSampleDetailModalOpen(false);
                  setIsEditingSample(false);
                  setSelectedSample(null);
                }}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {loadingSampleDetail ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-neutral-500">
                <RefreshCw size={24} className="animate-spin text-primary-600" />
                <span className="text-xs text-neutral-600 dark:text-slate-400">
                  Loading sample details...
                </span>
              </div>
            ) : (
              <div className="space-y-4 py-4">
                {/* Highlighted Status & Priority Banner */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between p-3 rounded-xl border-2 border-primary-200 dark:border-primary-800/70 bg-primary-50/40 dark:bg-primary-950/20">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        Sample Status
                      </span>
                      <span className="text-xs text-neutral-600 dark:text-slate-300 font-medium">
                        Current Custody Stage
                      </span>
                    </div>
                    <span
                      className={cn(
                        'px-3 py-1 rounded-full text-xs font-bold border inline-flex items-center shadow-2xs',
                        statusBadgeClass(isEditingSample ? editSampleForm.status : selectedSample.status)
                      )}
                    >
                      {formatLabStatusLabel(isEditingSample ? editSampleForm.status : selectedSample.status)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl border-2 border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                        Order Priority
                      </span>
                      <span className="text-xs text-neutral-600 dark:text-slate-300 font-medium">
                        Clinical Urgency
                      </span>
                    </div>
                    <span
                      className={cn(
                        'px-3 py-1 rounded-full text-xs font-bold border uppercase inline-flex items-center shadow-2xs',
                        priorityBadgeClass(selectedSample.priority)
                      )}
                    >
                      {selectedSample.priority || 'Normal'}
                    </span>
                  </div>
                </div>

                {isEditingSample ? (
                  <form id="update-sample-form" onSubmit={handleUpdateSample} className="space-y-4">
                    {/* Section: Reference Details (Read-only) */}
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50/70 dark:bg-slate-800/40 space-y-3">
                      <div className="flex items-center gap-1.5 border-b border-neutral-200 dark:border-slate-700 pb-2">
                        <FlaskConical size={14} className="text-primary-600 dark:text-primary-400" />
                        <span className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                          Test & Order Reference
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-600 dark:text-slate-300 mb-1">
                            Lab Test ID
                          </label>
                          <Input
                            readOnly
                            value={
                              selectedSample.labTestId
                                ? `#${selectedSample.labTestId}`
                                : selectedSample.testCode && selectedSample.testCode !== '—'
                                ? selectedSample.testCode
                                : '—'
                            }
                            className="bg-white dark:bg-slate-900 border-neutral-200 dark:border-slate-700 text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200 h-9 cursor-default"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-600 dark:text-slate-300 mb-1">
                            Test Name
                          </label>
                          <Input
                            readOnly
                            value={selectedSample.testType || '—'}
                            className="bg-white dark:bg-slate-900 border-neutral-200 dark:border-slate-700 text-xs font-semibold text-neutral-800 dark:text-neutral-200 h-9 cursor-default"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Section: Specimen Details (Editable) */}
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 space-y-3.5">
                      <div className="flex items-center gap-1.5 border-b border-neutral-200 dark:border-slate-700 pb-2">
                        <TestTube2 size={14} className="text-primary-600 dark:text-primary-400" />
                        <span className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                          Specimen Details
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                            Sample Type <span className="text-rose-500">*</span>
                          </label>
                          <select
                            className="w-full h-9 rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-neutral-900 dark:text-white text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
                            value={editSampleForm.sampleType}
                            onChange={e => setEditSampleForm(f => ({ ...f, sampleType: e.target.value }))}
                            required
                          >
                            {editSampleForm.sampleType && !SAMPLE_TYPES.includes(editSampleForm.sampleType) && (
                              <option value={editSampleForm.sampleType}>{editSampleForm.sampleType}</option>
                            )}
                            {SAMPLE_TYPES.map(t => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-bold text-primary-700 dark:text-primary-300 mb-1">
                            <span>Status</span>
                            <span className="px-1.5 py-0.5 text-[9px] uppercase rounded bg-primary-100 dark:bg-primary-900/50 text-primary-700 dark:text-primary-300">
                              Highlighted
                            </span>
                          </label>
                          <select
                            className="w-full h-9 rounded-lg border-2 border-primary-300 dark:border-primary-700 bg-white dark:bg-slate-900 text-neutral-900 dark:text-white text-xs font-semibold px-3 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
                            value={editSampleForm.status}
                            onChange={e => setEditSampleForm(f => ({ ...f, status: e.target.value }))}
                          >
                            {SAMPLE_STATUS_OPTIONS.map(opt => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                            Volume
                          </label>
                          <Input
                            placeholder="e.g. 5 ml"
                            value={editSampleForm.volume}
                            onChange={e => setEditSampleForm(f => ({ ...f, volume: e.target.value }))}
                            className="bg-white dark:bg-slate-900 border-neutral-300 dark:border-slate-700 text-xs text-neutral-900 dark:text-white h-9"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                            Vial Condition
                          </label>
                          <Input
                            placeholder="e.g. Good, Intact"
                            value={editSampleForm.vialCondition}
                            onChange={e => setEditSampleForm(f => ({ ...f, vialCondition: e.target.value }))}
                            className="bg-white dark:bg-slate-900 border-neutral-300 dark:border-slate-700 text-xs text-neutral-900 dark:text-white h-9"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                            Collection Date & Time
                          </label>
                          <Input
                            type="datetime-local"
                            value={editSampleForm.collectionDate}
                            onChange={e => setEditSampleForm(f => ({ ...f, collectionDate: e.target.value }))}
                            className="bg-white dark:bg-slate-900 border-neutral-300 dark:border-slate-700 text-xs text-neutral-900 dark:text-white h-9"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-200 mb-1">
                            Notes
                          </label>
                          <textarea
                            rows={2}
                            placeholder="Enter specimen notes or remarks..."
                            value={editSampleForm.notes}
                            onChange={e => setEditSampleForm(f => ({ ...f, notes: e.target.value }))}
                            className="w-full rounded-lg border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-neutral-900 dark:text-white p-2.5 focus:outline-none focus:ring-2 focus:ring-primary-500"
                          />
                        </div>
                      </div>
                    </div>
                  </form>
                ) : (
                  <>
                    {/* Section 1: Patient & Order Details */}
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50/70 dark:bg-slate-800/50 space-y-3">
                      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-slate-700 pb-2">
                        <span className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                          <User size={14} className="text-primary-600 dark:text-primary-400" />
                          Patient & Order Details
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Patient
                          </span>
                          <span className="font-bold text-neutral-900 dark:text-white block">
                            {selectedSample.patientName}
                          </span>
                          <span className="text-neutral-600 dark:text-slate-400 font-mono text-[11px] block">
                            {selectedSample.patientCode || `PAT-${selectedSample.patientId}`}
                            {selectedSample.room && selectedSample.room !== '—' ? ` • Room: ${selectedSample.room}` : ''}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Appointment ID
                          </span>
                          <span className="font-mono font-bold text-neutral-900 dark:text-white">
                            {selectedSample.appointmentId !== undefined &&
                            selectedSample.appointmentId !== null &&
                            selectedSample.appointmentId !== '' &&
                            selectedSample.appointmentId !== '—'
                              ? String(selectedSample.appointmentId)
                              : '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Order Number
                          </span>
                          <span className="font-mono font-semibold text-neutral-900 dark:text-white">
                            #{selectedSample.orderNumber || selectedSample.testOrderId}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Ordered By
                          </span>
                          <span className="font-bold text-neutral-900 dark:text-white block">
                            {selectedSample.orderedBy || selectedSample.doctorName || '—'}
                          </span>
                          {selectedSample.doctorCode && (
                            <span className="text-neutral-600 dark:text-slate-400 font-mono text-[11px] block">
                              {selectedSample.doctorCode}
                            </span>
                          )}
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Department
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedSample.department || '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Order At
                          </span>
                          <span className="font-mono text-neutral-800 dark:text-neutral-200 text-[11px]">
                            {selectedSample.orderedAt && selectedSample.orderedAt !== '—'
                              ? formatLabDateTime(selectedSample.orderedAt)
                              : '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Created By
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedSample.createdBy || '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Section 2: Lab Test Details */}
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 space-y-3">
                      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-slate-700 pb-2">
                        <span className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                          <FlaskConical size={14} className="text-primary-600 dark:text-primary-400" />
                          Lab Test Details
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Lab Test ID
                          </span>
                          <span className="font-mono font-bold text-neutral-900 dark:text-white">
                            {selectedSample.labTestId ? `#${selectedSample.labTestId}` : '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Test Name
                          </span>
                          <span className="font-semibold text-neutral-900 dark:text-white">
                            {selectedSample.testType || '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Test Code
                          </span>
                          <span className="font-mono font-bold text-primary-700 dark:text-primary-300">
                            {selectedSample.testCode || '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Turnaround Time
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedSample.turnaroundTime || '—'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Section 3: Specimen / Sample Details */}
                    <div className="p-4 rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 space-y-3">
                      <div className="flex items-center justify-between border-b border-neutral-200 dark:border-slate-700 pb-2">
                        <span className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                          <TestTube2 size={14} className="text-primary-600 dark:text-primary-400" />
                          Specimen Details
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Sample Type
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedSample.sampleType || '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase mb-1">
                            Status
                          </span>
                          <span
                            className={cn(
                              'px-2.5 py-0.5 rounded-full text-xs font-bold border inline-flex items-center',
                              statusBadgeClass(selectedSample.status)
                            )}
                          >
                            {formatLabStatusLabel(selectedSample.status)}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase mb-1">
                            Priority
                          </span>
                          <span
                            className={cn(
                              'px-2.5 py-0.5 rounded-full text-xs font-bold border uppercase inline-flex items-center',
                              priorityBadgeClass(selectedSample.priority)
                            )}
                          >
                            {selectedSample.priority || 'Normal'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Volume
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedSample.volume || '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Vial Condition
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedSample.vialCondition && selectedSample.vialCondition.trim()
                              ? selectedSample.vialCondition
                              : '—'}
                          </span>
                        </div>

                        <div>
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Collected By
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedSample.collectedBy || '—'}
                          </span>
                        </div>

                        <div className="col-span-2">
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Collection Date
                          </span>
                          <span className="font-mono text-neutral-800 dark:text-neutral-200 text-[11px]">
                            {formatLabDateTime(selectedSample.collectionDate || selectedSample.collectedAt)}
                          </span>
                        </div>

                        <div className="col-span-2 sm:col-span-3 pt-2 border-t border-neutral-100 dark:border-slate-700/60">
                          <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">
                            Notes
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200 wrap-break-word">
                            {selectedSample.notes && selectedSample.notes !== '—' && selectedSample.notes.trim()
                              ? selectedSample.notes
                              : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200 dark:border-slate-700">
              {isEditingSample ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isUpdatingSample}
                    onClick={() => setIsEditingSample(false)}
                    className="h-8 text-xs border border-neutral-300 dark:border-slate-600 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 font-medium"
                  >
                    {nt.common.cancel}
                  </Button>
                  <button
                    type="submit"
                    form="update-sample-form"
                    disabled={isUpdatingSample}
                    style={{ color: '#ffffff' }}
                    className="h-8 px-3.5 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-[#ffffff] inline-flex items-center justify-center gap-1.5 font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {isUpdatingSample ? (
                      <RefreshCw size={13} className="animate-spin" />
                    ) : (
                      <Save size={13} />
                    )}
                    {isUpdatingSample ? nt.common.syncing : 'Save Changes'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={loadingSampleDetail}
                    onClick={() => startEditingSample(selectedSample)}
                    style={{ color: '#ffffff' }}
                    className="h-8 px-3.5 rounded-lg text-xs bg-blue-600 hover:bg-blue-700 text-[#ffffff] inline-flex items-center justify-center gap-1.5 font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                  >
                    <Edit2 size={13} />
                    Update Sample
                  </button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => window.print()}
                    className="h-8 text-xs border border-neutral-300 dark:border-slate-600 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1.5 font-medium"
                  >
                    <Printer size={13} />
                    {nt.lab.btnPrintSpecimen}
                  </Button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSampleDetailModalOpen(false);
                      setIsEditingSample(false);
                      setSelectedSample(null);
                    }}
                    style={{ color: '#ffffff' }}
                    className="h-8 px-3.5 rounded-lg text-xs font-semibold bg-neutral-900 hover:bg-neutral-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-[#ffffff] transition-colors cursor-pointer inline-flex items-center justify-center shadow-xs"
                  >
                    {nt.common.close}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lab Report Detail Modal (GET /api/v1/lab/reports/{report_id}) */}
      {isReportModalOpen && selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary-50 text-primary-600 border border-primary-200">
                  <FileCheck2 size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-neutral-900">
                      Diagnostic Laboratory Report
                    </h3>
                    <span className="text-xs font-mono font-bold text-primary-700 px-2 py-0.5 rounded bg-primary-50 border border-primary-200">
                      {selectedReport.reportNumber}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Order #{selectedReport.testOrderId ? `ORD-${selectedReport.testOrderId}` : selectedReport.reportNumber} • {selectedReport.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsReportModalOpen(false);
                  setSelectedReport(null);
                }}
                className="text-neutral-400 hover:text-neutral-700 p-1.5 rounded-lg hover:bg-neutral-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {loadingReportDetail ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-neutral-500">
                <RefreshCw size={24} className="animate-spin text-primary-600" />
                <span className="text-xs text-neutral-600">
                  Loading diagnostic report details...
                </span>
              </div>
            ) : (() => {
              const isReportRejected = Boolean(
                selectedReport.status &&
                (selectedReport.status.toLowerCase().includes('reject') ||
                 selectedReport.status.toLowerCase().includes('declin') ||
                 selectedReport.status.toLowerCase().includes('cancel'))
              );
              return (
              <div className="space-y-4 py-4">
                {/* Patient & Test Overview Banner */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-slate-800/60 border border-neutral-200 dark:border-slate-700 text-xs">
                  <div>
                    <span className="text-[11px] text-neutral-500 dark:text-slate-400 block">Patient</span>
                    <span className="font-bold text-neutral-900 dark:text-slate-100 block text-sm">
                      {selectedReport.patientName}
                    </span>
                    <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                      {selectedReport.patientCode}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 dark:text-slate-400 block">Ward / Bed</span>
                    <span className="font-semibold text-neutral-800 dark:text-slate-200 block">
                      {selectedReport.room || '—'}
                    </span>
                    <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                      Nurse #{nurseId}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 dark:text-slate-400 block">Investigation</span>
                    <span className="font-semibold text-primary-700 dark:text-primary-400 block">
                      {selectedReport.testType}
                    </span>
                    {selectedReport.orderedBy && selectedReport.orderedBy !== '—' && (
                      <span className="text-[10px] text-neutral-600 dark:text-slate-400 font-medium block">
                        {selectedReport.orderedBy.startsWith('Dr') ? selectedReport.orderedBy : `Dr. ${selectedReport.orderedBy}`}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 dark:text-slate-400 block">Report Status</span>
                    <div className="mt-0.5">
                      {isReportRejected ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-400">
                          <X size={12} className="shrink-0" />
                          <span>Rejected</span>
                        </span>
                      ) : isApprovedReportStatus(selectedReport.status) ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400">
                          <Check size={12} className="shrink-0" />
                          <span>Approved</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400">
                          <Clock size={12} className="shrink-0" />
                          <span>Pending</span>
                        </span>
                      )}
                    </div>
                    {selectedReport.critical && (
                      <span className="text-[10px] text-rose-600 font-bold block mt-1">
                        CRITICAL ALERT
                      </span>
                    )}
                  </div>
                </div>

                {/* Rejection Alert Banner if report was rejected */}
                {isReportRejected && (
                  <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-start gap-3">
                    <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5">
                      <AlertTriangle size={18} />
                    </div>
                    <div className="space-y-0.5 flex-1">
                      <h4 className="text-xs font-bold text-rose-900 dark:text-rose-200 uppercase tracking-wide">
                        Diagnostic Report Rejected
                      </h4>
                      <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed">
                        {selectedReport.remarks || selectedReport.doctorRemarks || selectedReport.technicianRemarks || 'This laboratory report was rejected during clinical verification and was returned for re-sampling or order review.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Diagnostic Findings / Summary */}
                <div className="p-4 rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50/70 dark:bg-slate-800/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-800 dark:text-slate-200 flex items-center gap-1.5 uppercase tracking-wide">
                      <ClipboardList size={14} className="text-primary-600 dark:text-primary-400" />
                      Summary & Diagnostic Findings
                    </span>
                    <span className="text-[11px] font-mono text-neutral-500 dark:text-slate-400">
                      Generated: {selectedReport.generatedAt || selectedReport.date}
                    </span>
                  </div>
                  <div
                    className={`p-3 rounded-lg text-xs leading-relaxed ${
                      isReportRejected
                        ? 'bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200'
                        : selectedReport.critical
                        ? 'bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-900 dark:text-rose-200'
                        : 'bg-white dark:bg-slate-900 border border-neutral-200 dark:border-slate-700 text-neutral-800 dark:text-slate-200'
                    }`}
                  >
                    <p className="font-medium whitespace-pre-wrap">{selectedReport.result}</p>
                  </div>
                </div>

                {/* Remarks & Clinical Notes */}
                {selectedReport.remarks && (
                  <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50/70 dark:bg-slate-800/40 space-y-1.5 text-xs">
                    <span className="font-semibold text-amber-800 dark:text-amber-400 flex items-center gap-1.5">
                      <Info size={13} className="text-amber-600" />
                      General Remarks & Observations
                    </span>
                    <p className="text-neutral-700 dark:text-slate-300 text-xs italic pl-5">
                      "{selectedReport.remarks}"
                    </p>
                  </div>
                )}

                {/* Verification & Review Sign-offs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Technician Verification */}
                  <div className="p-3 rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800/60 space-y-1">
                    <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <ShieldCheck size={14} />
                      <span>Technician Verification</span>
                    </div>
                    <div className="text-[11px] text-neutral-700 dark:text-slate-300 space-y-0.5 pl-5">
                      <p>
                        Verified By:{' '}
                        <span className="font-mono text-neutral-900 dark:text-slate-100 font-semibold">
                          {selectedReport.technicianVerifiedBy
                            ? `Lab Tech #${selectedReport.technicianVerifiedBy}`
                            : '—'}
                        </span>
                      </p>
                      <p className="text-neutral-500 dark:text-slate-400 text-[10px] font-mono">
                        {selectedReport.technicianVerifiedAt
                          ? `At: ${new Date(selectedReport.technicianVerifiedAt).toLocaleString()}`
                          : '—'}
                      </p>
                      {selectedReport.technicianRemarks && (
                        <p className="text-neutral-600 dark:text-slate-400 text-[10px] italic">
                          "{selectedReport.technicianRemarks}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Doctor Verification */}
                  <div className="p-3 rounded-xl border border-neutral-200 dark:border-slate-700 bg-neutral-50 dark:bg-slate-800/60 space-y-1">
                    <div className="flex items-center gap-1.5 text-primary-700 dark:text-primary-400 font-semibold">
                      <Stethoscope size={14} />
                      <span>Doctor Verification</span>
                    </div>
                    <div className="text-[11px] text-neutral-700 dark:text-slate-300 space-y-0.5 pl-5">
                      <p>
                        Verified By:{' '}
                        <span className="font-mono text-neutral-900 dark:text-slate-100 font-semibold">
                          {selectedReport.doctorVerifiedBy
                            ? `Physician #${selectedReport.doctorVerifiedBy}`
                            : (selectedReport.orderedBy && selectedReport.orderedBy !== '—'
                                ? (selectedReport.orderedBy.startsWith('Dr') ? selectedReport.orderedBy : `Dr. ${selectedReport.orderedBy}`)
                                : '—')}
                        </span>
                      </p>
                      <p className="text-neutral-500 dark:text-slate-400 text-[10px] font-mono">
                        {selectedReport.doctorVerifiedAt
                          ? `At: ${new Date(selectedReport.doctorVerifiedAt).toLocaleString()}`
                          : '—'}
                      </p>
                      {selectedReport.doctorRemarks && (
                        <p className="text-neutral-600 dark:text-slate-400 text-[10px] italic">
                          "{selectedReport.doctorRemarks}"
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Final Sign-off Details */}
                <div className="flex flex-wrap items-center justify-between p-3 rounded-xl bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-slate-700 text-[11px] text-neutral-600 dark:text-slate-300 font-mono">
                  {isReportRejected ? (
                    <>
                      <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-bold">
                        <X size={13} />
                        Status: <span>Rejected</span>
                      </span>
                      <span>
                        Reviewed By:{' '}
                        <strong className="text-neutral-900 dark:text-white">
                          {selectedReport.approvedBy ? `Staff #${selectedReport.approvedBy}` : 'Clinical Supervisor'}
                        </strong>
                      </span>
                      <span>
                        Review Date:{' '}
                        <strong className="text-neutral-900 dark:text-white">
                          {selectedReport.approvedAt
                            ? new Date(selectedReport.approvedAt).toLocaleDateString()
                            : selectedReport.date}
                        </strong>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold">
                        <Check size={13} />
                        Status: <span>Approved</span>
                      </span>
                      <span>
                        Approved By:{' '}
                        <strong className="text-neutral-900 dark:text-white">
                          {selectedReport.approvedBy ? `Staff #${selectedReport.approvedBy}` : 'Pathology Supervisor'}
                        </strong>
                      </span>
                      <span>
                        Approval Time:{' '}
                        <strong className="text-neutral-900 dark:text-white">
                          {selectedReport.approvedAt
                            ? new Date(selectedReport.approvedAt).toLocaleDateString()
                            : selectedReport.date}
                        </strong>
                      </span>
                    </>
                  )}
                  {selectedReport.reportPath && (
                    <button
                      type="button"
                      disabled={downloadingReportId === String(selectedReport.id)}
                      onClick={() => void handleDownloadReport(selectedReport)}
                      className="text-primary-600 dark:text-primary-400 hover:text-primary-700 hover:underline flex items-center gap-1 font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <ExternalLink size={11} />
                      Download Raw Report
                    </button>
                  )}
                </div>
              </div>
              );
            })()}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
              <span className="text-[10px] text-neutral-500 font-mono">
                Nexacare360 LIS • Patient Safety System
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={downloadingReportId === String(selectedReport.id)}
                  onClick={() => void handleDownloadReport(selectedReport)}
                  className="h-8 text-xs border border-emerald-300 text-emerald-700 hover:bg-emerald-50 bg-white flex items-center gap-1.5 font-medium"
                >
                  {downloadingReportId === String(selectedReport.id) ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Download size={13} />
                  )}
                  Download Report
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="h-8 text-xs border border-neutral-300 text-neutral-700 hover:bg-neutral-100 bg-white flex items-center gap-1.5 font-medium"
                >
                  <Printer size={13} />
                  Print Report
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setIsReportModalOpen(false);
                    setSelectedReport(null);
                  }}
                  style={{ color: '#ffffff' }}
                  className="h-8 px-3.5 rounded-lg text-xs font-semibold bg-neutral-900 hover:bg-neutral-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-[#ffffff] transition-colors cursor-pointer inline-flex items-center justify-center shadow-xs"
                >
                  {nt.common.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </ResponsiveLayout>
    </AppThemeProvider>
  );
}
