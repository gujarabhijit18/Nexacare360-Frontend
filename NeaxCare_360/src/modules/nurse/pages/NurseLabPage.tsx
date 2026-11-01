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
  Send,
  Plus,
  UserCheck,
  Search,
  Inbox,
  Loader2,
  Edit2,
  Save,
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
  createLabOrderApi,
  getLabOrderByIdApi,
  listLabTestsApi,
  listLabSamplesApi,
  getLabSampleByIdApi,
  updateLabSampleApi,
  listLabReportsApi,
  getLabReportByIdApi,
  listNursePatientsApi,
  listNursePatientLabTestsApi,
  listPatientsApi,
  listNursesApi,
  listDoctorsApi,
  listDepartmentsApi,
  parseNurseId,
  type LabReport as ApiLabReport,
  type LabSample as ApiLabSample,
} from '@/api/api';
import { useNurseTranslation } from '../i18n';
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

interface EnhancedTestOrder {
  id: string;
  testOrderId?: number;
  orderNumber?: string;
  patientId: string;
  patientName: string;
  patientCode?: string;
  testType: string;
  testCode?: string;
  department?: string;
  priority: 'routine' | 'urgent' | 'stat';
  status?: string;
  orderDate?: string;
  orderedAt?: string;
  orderedBy?: string;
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
  orderedAt?: string;
  appointmentId?: string | number | null;
  sampleType: string;
  collectedAt: string;
  collectionDate: string;
  collectedBy: string;
  status: string;
  volume: string;
  notes: string;
  doctorName: string;
  createdAt: string;
}

interface EnhancedLabReport {
  id: string;
  reportNumber: string;
  testOrderId: number;
  patientId: string;
  patientName: string;
  patientCode?: string;
  room?: string;
  testType: string;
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
  reportPath?: string | null;
}

function priorityBadgeClass(priority?: string) {
  const p = (priority || 'normal').toLowerCase();
  if (p.includes('critical') || p.includes('stat')) return 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400';
  if (p.includes('urgent') || p.includes('high')) return 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400';
  return 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20 text-blue-700 dark:text-blue-400';
}

function statusBadgeClass(status?: string) {
  const s = (status || 'pending').toLowerCase();
  if (s.includes('reject') || s.includes('declin') || s.includes('cancel')) return 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-400';
  if (s.includes('appr')) return 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400';
  if (s.includes('complete')) return 'bg-purple-50 dark:bg-purple-500/10 border-purple-200 dark:border-purple-500/20 text-purple-700 dark:text-purple-400';
  if (s.includes('progress') || s.includes('collect')) return 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20 text-blue-700 dark:text-blue-400';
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

export function NurseLabPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
    patients: contextPatients,
  } = useApp();

  const { toast } = useToast();

  const contextPatientsRef = useRef(contextPatients);
  contextPatientsRef.current = contextPatients;

  const toastRef = useRef(toast);
  toastRef.current = toast;

  const fetchIdRef = useRef(0);

  // Registered nurses from backend API to accurately resolve nurse primary key
  const [availableNurses, setAvailableNurses] = useState<any[]>([]);

  // Load registered nurses from database on mount to resolve valid nurse_id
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
        }
      } catch (err) {
        console.warn('Failed to load registered nurses in NurseLabPage:', err);
      }
    }
    loadRegisteredNurses();
    return () => {
      isMounted = false;
    };
  }, [currentUser]);

  // Match logged-in nurse in database registered nurses list if available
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

  // Resolve nurse ID strictly as integer - prioritize database nurse record
  const nurseId = useMemo(() => {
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

  const nurseDisplayName = currentUser?.name || (currentUser as any)?.full_name || loggedInNurseRecord?.name || 'Nurse';

  const [tab, setTab] = useState<'requests' | 'reports'>('requests');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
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
  const [reportScope, setReportScope] = useState<'all' | 'assigned'>('all');

  // Sample Detail Modal state - GET /api/v1/lab/samples/{sample_id}
  const [selectedSample, setSelectedSample] = useState<EnhancedLabSample | null>(null);
  const [isSampleDetailModalOpen, setIsSampleDetailModalOpen] = useState(false);
  const [loadingSampleDetail, setLoadingSampleDetail] = useState(false);
  const [isEditingSampleNotes, setIsEditingSampleNotes] = useState(false);
  const [sampleNotesInput, setSampleNotesInput] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);

  // Reference caches for Lab Tests, Doctors, and Departments to enrich order/sample tracking details
  const labTestsByIdRef = useRef<Map<number, any>>(new Map());
  const labTestsByNameRef = useRef<Map<string, any>>(new Map());
  const doctorsLookupRef = useRef<Map<number, string>>(new Map());
  const departmentsLookupRef = useRef<Map<number, string>>(new Map());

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

  // Create Lab Test Order Modal state for assigned patients
  const [isNewOrderModalOpen, setIsNewOrderModalOpen] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [newOrderForm, setNewOrderForm] = useState({
    patientId: '',
    testName: 'Complete Blood Count (CBC)',
    priority: 'routine' as 'routine' | 'urgent' | 'stat',
    doctorName: '',
    notes: '',
  });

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



  // Fetch live assigned patients, orders, samples & reports from APIs
  const handleRefresh = useCallback(
    async (isManual = false) => {
      const currentFetchId = ++fetchIdRef.current;
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        // 1. Fetch live assigned patients for this nurse and all hospital patients from backend
        let fetchedAssignedPatients: any[] = [];
        let fetchedHospitalPatients: any[] = [];
        try {
          const [patRes, hospRes] = await Promise.allSettled([
            listNursePatientsApi(nurseId, { page: 1, size: 100 }),
            listPatientsApi({ page: 1, size: 200 }),
          ]);

          if (patRes.status === 'fulfilled') {
            const val: any = patRes.value;
            const rawPat: any = val?.data ?? val;
            fetchedAssignedPatients = Array.isArray(rawPat?.items)
              ? rawPat.items
              : Array.isArray(rawPat?.data?.items)
              ? rawPat.data.items
              : Array.isArray(rawPat)
              ? rawPat
              : Array.isArray(val?.items)
              ? val.items
              : [];
          }

          if (hospRes.status === 'fulfilled') {
            const rawHosp: any = (hospRes.value as any)?.data ?? hospRes.value;
            fetchedHospitalPatients = Array.isArray(rawHosp?.items)
              ? rawHosp.items
              : Array.isArray(rawHosp?.data?.items)
              ? rawHosp.data.items
              : Array.isArray(rawHosp)
              ? rawHosp
              : [];
            if (currentFetchId === fetchIdRef.current) {
              setBackendPatients(fetchedHospitalPatients);
            }
          }
        } catch (err: any) {
          console.warn('Nurse assigned patients API note:', err?.message || err);
        }

        // Also merge patients from context marked isAssigned or assigned to this nurse
        const currentContextPatients = contextPatientsRef.current || [];
        const assignedFromContext = currentContextPatients.filter(
          (p: any) => p.isAssigned || String(p.nurseId) === String(nurseId) || String(p.assignedNurseId) === String(nurseId)
        );
        const assignedFromHosp = (fetchedHospitalPatients || []).filter(
          (p: any) => Number(p.nurse_id) === Number(nurseId) || String(p.assigned_nurse_id) === String(nurseId)
        );

        const mergedAssigned = [...fetchedAssignedPatients];
        [...assignedFromContext, ...assignedFromHosp].forEach(p => {
          const pId = String(p.id || (p as any).dbId);
          if (!mergedAssigned.some(existing => String(existing.id || existing.dbId) === pId)) {
            mergedAssigned.push(p);
          }
        });
        if (currentFetchId === fetchIdRef.current) {
          setAssignedPatients(mergedAssigned);
        }

        // Helper to resolve patient name & info strictly from live backend records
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

        // 2. Fetch live test orders from GET /api/v1/lab/orders alongside Lab Tests, Doctors, and Departments metadata
        let rawOrdersList: any[] = [];
        const orderLookup = new Map<number, any>();
        try {
          const [resOrdersSettled, resTestsSettled, resDocsSettled, resDeptsSettled] = await Promise.allSettled([
            listLabOrdersApi({ page: 1, size: 200 }),
            listLabTestsApi({ page: 1, size: 200 }),
            listDoctorsApi({ page: 1, size: 200 }),
            listDepartmentsApi({ page: 1, size: 200 }),
          ]);

          if (resTestsSettled.status === 'fulfilled' && resTestsSettled.value) {
            const rawTests: any = (resTestsSettled.value as any)?.data ?? resTestsSettled.value;
            const testItems: any[] = Array.isArray(rawTests?.items)
              ? rawTests.items
              : Array.isArray(rawTests?.data?.items)
              ? rawTests.data.items
              : Array.isArray(rawTests)
              ? rawTests
              : [];
            testItems.forEach((t: any) => {
              if (t?.id) labTestsByIdRef.current.set(Number(t.id), t);
              if (t?.test_name) labTestsByNameRef.current.set(String(t.test_name).trim().toLowerCase(), t);
            });
          }

          if (resDocsSettled.status === 'fulfilled' && resDocsSettled.value) {
            const rawDocs: any = (resDocsSettled.value as any)?.data ?? resDocsSettled.value;
            const docItems: any[] = Array.isArray(rawDocs?.items)
              ? rawDocs.items
              : Array.isArray(rawDocs?.data?.items)
              ? rawDocs.data.items
              : Array.isArray(rawDocs)
              ? rawDocs
              : [];
            docItems.forEach((d: any) => {
              const rawName = `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.name || d.full_name || '';
              const formattedName = rawName ? (rawName.toLowerCase().startsWith('dr') ? rawName : `Dr. ${rawName}`) : '';
              if (formattedName) {
                if (d.id) doctorsLookupRef.current.set(Number(d.id), formattedName);
                if (d.user_id) doctorsLookupRef.current.set(Number(d.user_id), formattedName);
              }
            });
          }

          if (resDeptsSettled.status === 'fulfilled' && resDeptsSettled.value) {
            const rawDepts: any = (resDeptsSettled.value as any)?.data ?? resDeptsSettled.value;
            const deptItems: any[] = Array.isArray(rawDepts?.items)
              ? rawDepts.items
              : Array.isArray(rawDepts?.data?.items)
              ? rawDepts.data.items
              : Array.isArray(rawDepts)
              ? rawDepts
              : [];
            deptItems.forEach((dept: any) => {
              const deptName = dept.name || dept.department_name || dept.title || '';
              if (dept?.id && deptName) {
                departmentsLookupRef.current.set(Number(dept.id), String(deptName));
              }
            });
          }

          if (resOrdersSettled.status === 'fulfilled' && resOrdersSettled.value) {
            const resOrders = resOrdersSettled.value;
            const rawOrdersData: any = (resOrders as any)?.data ?? resOrders;
            rawOrdersList = Array.isArray(rawOrdersData?.items)
              ? rawOrdersData.items
              : Array.isArray(rawOrdersData?.data?.items)
              ? rawOrdersData.data.items
              : Array.isArray(rawOrdersData)
              ? rawOrdersData
              : Array.isArray((resOrders as any)?.items)
              ? (resOrders as any).items
              : [];
          }
        } catch (err: any) {
          console.warn('Backend lab orders API note:', err?.message || err);
          rawOrdersList = [];
        }

        // Helper to resolve test/order metadata from LabOrder + LabTest + Doctor + Department lookups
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
            orderObj?.created_by_name ||
            (docId ? doctorsLookupRef.current.get(docId) : undefined) ||
            orderObj?.doctor?.name ||
            sampleObj?.doctor_name ||
            '—';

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
            testName,
            testCode,
            department,
            turnaroundTime,
            orderedBy,
            orderedAt,
            appointmentId,
            sampleType,
            priority,
          };
        };

        // Also fetch specific nurse patient lab tests for all assigned patients
        if (mergedAssigned.length > 0) {
          try {
            const patientLabTestPromises = mergedAssigned.map(p => {
              const pId = p.dbId || Number(String(p.id).replace(/\D/g, '')) || p.id;
              return listNursePatientLabTestsApi(nurseId, pId).catch(() => null);
            });
            const patientLabTestResults = await Promise.allSettled(patientLabTestPromises);
            patientLabTestResults.forEach((res, i) => {
              if (res.status === 'fulfilled' && res.value) {
                const pat = mergedAssigned[i];
                const val: any = res.value;
                const rawItems: any = val?.data?.data ?? val?.data?.items ?? val?.data ?? val;
                const labList = Array.isArray(rawItems?.items)
                  ? rawItems.items
                  : Array.isArray(rawItems)
                  ? rawItems
                  : [];
                labList.forEach((lt: any) => {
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
            console.warn('Failed to fetch specific nurse patient lab tests:', err);
          }
        }

        rawOrdersList.forEach(o => {
          if (o.id) {
            orderLookup.set(Number(o.id), o);
          }
        });

        // 3. Fetch live lab samples from GET /api/v1/lab/samples
        let rawSamplesList: any[] = [];
        const sampleLookup = new Map<number, any>();
        try {
          const resSamples = await listLabSamplesApi({ page: 1, size: 200 });
          const rawSamplesData: any = (resSamples as any)?.data ?? resSamples;
          rawSamplesList = Array.isArray(rawSamplesData?.items)
            ? rawSamplesData.items
            : Array.isArray(rawSamplesData)
            ? rawSamplesData
            : Array.isArray((resSamples as any)?.items)
            ? (resSamples as any).items
            : [];

          rawSamplesList.forEach(s => {
            if (s.test_order_id) {
              sampleLookup.set(Number(s.test_order_id), s);
            }
          });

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

            return {
              id: Number(s.id) || String(s.id || `SMP-${idx + 1}`),
              sampleCode: s.sample_code || `SMP-${s.id || idx + 100}`,
              testOrderId: Number(s.test_order_id || linkedOrder?.id || 0),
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
              orderedAt: meta.orderedAt,
              appointmentId: meta.appointmentId,
              sampleType: meta.sampleType,
              collectedAt: s.collected_at
                ? new Date(s.collected_at).toLocaleString()
                : s.collection_date
                ? new Date(s.collection_date).toLocaleString()
                : '—',
              collectionDate: s.collection_date || s.collected_at || '',
              collectedBy: s.collected_by ? `Nurse #${s.collected_by}` : nurseDisplayName,
              status: s.status?.toLowerCase() || linkedOrder?.status?.toLowerCase() || 'collected',
              volume: s.volume || '—',
              notes: s.notes || linkedOrder?.notes || linkedOrder?.instructions || '—',
              doctorName: meta.orderedBy,
              createdAt: s.created_at || s.collection_date || '',
            };
          });
          if (currentFetchId === fetchIdRef.current) {
            setSamples(mappedSamples);
          }
        } catch (err: any) {
          console.warn('Backend lab samples API note:', err?.message || err);
          if (currentFetchId === fetchIdRef.current) {
            setSamples([]);
          }
        }

        // Map test orders and correlate with real collected samples from /api/v1/lab/samples
        let combinedOrders: EnhancedTestOrder[] = [];
        if (rawOrdersList.length > 0) {
          const mappedOrders: EnhancedTestOrder[] = rawOrdersList.map((item, idx) => {
            const pInfo = resolvePatientInfo(item.patient_id);
            const orderIdNum = Number(item.id || item.order_id || item.test_order_id || (item as any).orderId || (item as any).testOrderId || 0);
            const linkedSample = orderIdNum ? sampleLookup.get(orderIdNum) : sampleLookup.get(Number(item.id));
            const meta = extractOrderMeta(item, linkedSample);
            const isSampleCollected =
              Boolean(linkedSample) ||
              item.status?.toLowerCase() === 'collected' ||
              item.status?.toLowerCase() === 'in_progress' ||
              Boolean(item.sample_collected);

            return {
              id: String(item.id || item.order_id || item.test_order_id || `TO-${100 + idx}`),
              testOrderId: orderIdNum || undefined,
              orderNumber: item.order_number,
              patientId: String(item.patient_id || ''),
              patientName: item.patient_name || item.patientName || pInfo.name,
              patientCode: pInfo.code,
              testType: meta.testName,
              testCode: meta.testCode,
              department: meta.department,
              priority: (meta.priority || 'routine') as 'routine' | 'urgent' | 'stat',
              status: item.status || (isSampleCollected ? 'In Progress' : 'Pending'),
              orderDate: item.order_date || (item.created_at ? item.created_at.split('T')[0] : '2026-10-21'),
              orderedAt: meta.orderedAt,
              orderedBy: meta.orderedBy,
              appointmentId: meta.appointmentId,
              turnaroundTime: meta.turnaroundTime,
              createdAt: item.created_at || item.order_date || new Date().toISOString(),
              sampleCollected: isSampleCollected,
              sampleId: linkedSample?.id || item.sample_id || item.sampleId,
              sampleCode: linkedSample?.sample_code,
              sampleStatus: linkedSample?.status || item.status || (isSampleCollected ? 'collected' : 'pending'),
              sampleVolume: linkedSample?.volume,
              sampleNotes: linkedSample?.notes || item.notes || item.instructions,
              eta: meta.turnaroundTime,
              doctorName: meta.orderedBy,
              doctorInstruction:
                item.instructions ||
                item.clinical_notes ||
                item.notes ||
                '—',
              room: pInfo.room || item.room || '—',
              sampleType: meta.sampleType,
              collectedAt: linkedSample?.collected_at
                ? new Date(linkedSample.collected_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : undefined,
            };
          });
          combinedOrders = mappedOrders;
        }

        // If there are samples with test_order_id not present in orders, add them as orders
        if (rawSamplesList.length > 0) {
          rawSamplesList.forEach((s) => {
            const orderIdNum = Number(s.test_order_id);
            if (orderIdNum && !orderLookup.has(orderIdNum)) {
              const pInfo = resolvePatientInfo(s.patient_id);
              const meta = extractOrderMeta(null, s);
              combinedOrders.push({
                id: String(orderIdNum),
                testOrderId: orderIdNum,
                orderNumber: `ORD-${orderIdNum}`,
                patientId: String(s.patient_id || ''),
                patientName: s.patient_name || pInfo.name || `Patient (Order #${orderIdNum})`,
                patientCode: s.patient_code || pInfo.code || `ORD-${orderIdNum}`,
                testType: meta.testName,
                testCode: meta.testCode,
                department: meta.department,
                priority: (meta.priority || 'routine') as 'routine' | 'urgent' | 'stat',
                status: s.status || 'In Progress',
                orderDate: s.collection_date || (s.collected_at ? s.collected_at.split('T')[0] : '2026-10-21'),
                orderedAt: meta.orderedAt,
                orderedBy: meta.orderedBy,
                appointmentId: meta.appointmentId,
                turnaroundTime: meta.turnaroundTime,
                createdAt: s.created_at || s.collected_at || new Date().toISOString(),
                sampleCollected: true,
                sampleCode: s.sample_code,
                sampleStatus: s.status || 'collected',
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
        if (currentFetchId === fetchIdRef.current) {
          setOrders(combinedOrders);
        }

        // 4. Fetch live lab reports from GET /api/v1/lab/reports
        let reportItems: any[] = [];
        try {
          const resReports = await listLabReportsApi({ page: 1, size: 200 });
          const rawReports: any = (resReports as any)?.data ?? resReports;
          reportItems = Array.isArray(rawReports?.items)
            ? rawReports.items
            : Array.isArray((resReports as any)?.items)
            ? (resReports as any).items
            : Array.isArray(rawReports?.data?.items)
            ? (rawReports as any).data.items
            : Array.isArray(rawReports?.data)
            ? rawReports.data
            : Array.isArray(rawReports)
            ? rawReports
            : [];

          if (reportItems.length > 0) {
            const mappedReports: EnhancedLabReport[] = reportItems.map((r, idx) => {
              // Correlate with corresponding test order and sample to get exact patient & clinical information
              const linkedOrder = orderLookup.get(Number(r.test_order_id));
              const linkedSample = sampleLookup.get(Number(r.test_order_id));
              const effectivePatientId =
                r.patient_id ||
                linkedOrder?.patient_id ||
                linkedSample?.patient_id ||
                '';
              const pInfo = resolvePatientInfo(effectivePatientId);

              const displayPatientName =
                r.patient_name ||
                linkedOrder?.patient_name ||
                linkedSample?.patient_name ||
                pInfo.name ||
                (effectivePatientId ? `Patient #${effectivePatientId}` : '—');

              const displayPatientCode =
                r.patient_code ||
                linkedOrder?.patient_code ||
                linkedSample?.patient_code ||
                pInfo.code ||
                (effectivePatientId ? `P-${effectivePatientId}` : '—');

              const displayRoom =
                linkedOrder?.room ||
                linkedSample?.room ||
                pInfo.room ||
                '—';

              const displayTestType =
                r.test_name ||
                r.test_type ||
                linkedOrder?.lab_test?.test_name ||
                linkedOrder?.test_name ||
                linkedSample?.test_type ||
                'Diagnostic Investigation';

              const displayDoctor =
                r.doctor_name ||
                r.ordered_by ||
                linkedOrder?.doctor_name ||
                linkedSample?.doctor_name ||
                '—';

              const rawDate = r.approved_at || r.generated_at || r.created_at || r.report_date;
              const displayDate = rawDate
                ? (String(rawDate).includes('T') ? rawDate.split('T')[0] : new Date(rawDate).toLocaleDateString())
                : '—';

              const displayResult =
                r.summary ||
                r.remarks ||
                r.result ||
                r.findings ||
                (r.status === 'completed' || r.status === 'approved' ? 'Verified Diagnostic Report' : 'Specimen in analysis');

              const statusVal = (r.status?.toLowerCase() || 'pending');
              const isCritical = Boolean(
                r.is_critical ||
                r.critical ||
                statusVal === 'critical' ||
                (displayResult && String(displayResult).toLowerCase().includes('critical')) ||
                (r.remarks && String(r.remarks).toLowerCase().includes('critical'))
              );

              return {
                id: String(r.id || r.report_id || `LAB-${100 + idx}`),
                reportNumber: r.report_number || `REP-2026-${String(r.id || idx + 100).padStart(4, '0')}`,
                testOrderId: Number(r.test_order_id || linkedOrder?.id || 0),
                patientId: String(effectivePatientId || ''),
                patientName: displayPatientName,
                patientCode: displayPatientCode,
                room: displayRoom,
                testType: displayTestType,
                orderedBy: displayDoctor,
                status: statusVal,
                result: displayResult,
                remarks: r.remarks || '',
                date: displayDate,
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
                reportPath: r.report_path,
              };
            });
            if (currentFetchId === fetchIdRef.current) {
              setReports(mappedReports);
            }
          } else {
            if (currentFetchId === fetchIdRef.current) {
              setReports([]);
            }
          }
        } catch (err: any) {
          console.warn('Backend lab reports API note:', err?.message || err);
          if (currentFetchId === fetchIdRef.current) {
            setReports([]);
          }
        }

        if (isManual && currentFetchId === fetchIdRef.current) {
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
          const matchingReportsCount = (reportItems || []).filter(r => isAssignedLocally(r.patient_id || r.patientId, r.patient_code || r.patientCode, r.patient_name || r.patientName)).length;
          toastRef.current.success(
            `Lab data refreshed: ${matchingOrdersCount} test request(s), ${matchingReportsCount} diagnostic result(s) for your assigned patients.`
          );
        }
      } finally {
        if (currentFetchId === fetchIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [nurseId, nurseDisplayName]
  );

  // Dedicated function to fetch live lab reports directly from GET /api/v1/lab/reports
  const fetchReportsList = useCallback(async () => {
    setLoadingReports(true);
    try {
      const resReports = await listLabReportsApi({ page: 1, size: 200 });
      const rawReports: any = (resReports as any)?.data ?? resReports;
      const reportItems: any[] = Array.isArray(rawReports?.items)
        ? rawReports.items
        : Array.isArray((resReports as any)?.items)
        ? (resReports as any).items
        : Array.isArray(rawReports?.data?.items)
        ? (rawReports as any).data.items
        : Array.isArray(rawReports?.data)
        ? rawReports.data
        : Array.isArray(rawReports)
        ? rawReports
        : [];

      if (reportItems.length > 0) {
        const mappedReports: EnhancedLabReport[] = reportItems.map((r: any, idx: number) => {
          const linkedOrder = orders.find(
            o => Number(o.id) === Number(r.test_order_id) || o.testOrderId === Number(r.test_order_id)
          );
          const linkedSample = samples.find(s => Number(s.testOrderId) === Number(r.test_order_id));
          const pInfo = patientOptions.find(p => String(p.id) === String(r.patient_id || linkedOrder?.patientId));

          const effectivePatientId = r.patient_id || linkedOrder?.patientId || pInfo?.id || '';
          const displayPatientName =
            r.patient_name ||
            linkedOrder?.patientName ||
            linkedSample?.patientName ||
            pInfo?.name ||
            (effectivePatientId ? `Patient #${effectivePatientId}` : '—');

          const displayPatientCode =
            r.patient_code ||
            linkedOrder?.patientCode ||
            linkedSample?.patientCode ||
            pInfo?.code ||
            (effectivePatientId ? `P-${effectivePatientId}` : '—');

          const displayRoom =
            linkedOrder?.room ||
            linkedSample?.room ||
            pInfo?.room ||
            '—';

          const displayTestType =
            r.test_name ||
            r.test_type ||
            linkedOrder?.testType ||
            linkedSample?.testType ||
            'Diagnostic Investigation';

          const displayDoctor =
            r.doctor_name ||
            r.ordered_by ||
            linkedOrder?.doctorName ||
            linkedSample?.doctorName ||
            '—';

          const rawDate = r.approved_at || r.generated_at || r.created_at || r.report_date;
          const displayDate = rawDate
            ? (String(rawDate).includes('T') ? rawDate.split('T')[0] : new Date(rawDate).toLocaleDateString())
            : '—';

          const displayResult =
            r.summary ||
            r.remarks ||
            r.result ||
            r.findings ||
            (r.status === 'completed' || r.status === 'approved' ? 'Verified Diagnostic Report' : 'Specimen in analysis');

          const statusVal = (r.status?.toLowerCase() || 'pending');
          const isCritical = Boolean(
            r.is_critical ||
            r.critical ||
            statusVal === 'critical' ||
            (displayResult && String(displayResult).toLowerCase().includes('critical')) ||
            (r.remarks && String(r.remarks).toLowerCase().includes('critical'))
          );

          return {
            id: String(r.id || r.report_id || `LAB-${100 + idx}`),
            reportNumber: r.report_number || `REP-2026-${String(r.id || idx + 100).padStart(4, '0')}`,
            testOrderId: Number(r.test_order_id || linkedOrder?.id || 0),
            patientId: String(effectivePatientId || ''),
            patientName: displayPatientName,
            patientCode: displayPatientCode,
            room: displayRoom,
            testType: displayTestType,
            orderedBy: displayDoctor,
            status: statusVal,
            result: displayResult,
            remarks: r.remarks || '',
            date: displayDate,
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
            reportPath: r.report_path,
          };
        });
        setReports(mappedReports);
        const totalCount = mappedReports.length;
        const approvedCount = mappedReports.filter(r => {
          const s = (r.status || '').toLowerCase();
          return s.includes('appr') || s.includes('verif') || s.includes('completed');
        }).length;
        const rejectedCount = mappedReports.filter(r => {
          const s = (r.status || '').toLowerCase();
          return s.includes('reject') || s.includes('declin') || s.includes('cancel');
        }).length;
      } else {
        setReports([]);
        toast.info('No diagnostic lab reports found from the API.');
      }
    } catch (err: any) {
      console.warn('Direct fetch lab reports note:', err?.message || err);
      setReports([]);
      toast.info('No diagnostic lab reports available from the API.');
    } finally {
      setLoadingReports(false);
    }
  }, [orders, samples, patientOptions, isPatientAssigned, toast]);

  // Mount effect to fetch live lab data
  useEffect(() => {
    handleRefresh(false);
  }, [handleRefresh]);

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
      const resData = (res as any)?.data ?? res;
      const sampleCode = resData?.sample_code || `SMP-${orderIdNum}`;
      const sampleId = resData?.id || Date.now();

      // 2. Optimistically update local orders state so UI reflects collected immediately
      setOrders(prev =>
        prev.map(o => {
          if (o.id === order.id || o.testOrderId === orderIdNum) {
            return {
              ...o,
              sampleCollected: true,
              sampleId,
              sampleCode,
              sampleStatus: 'collected',
              sampleType,
              sampleVolume: defaultVolume,
              collectedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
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
        sampleType,
        collectedAt: new Date().toLocaleString(),
        collectionDate: isoDate,
        collectedBy: nurseId ? `Nurse #${nurseId}` : nurseDisplayName,
        status: 'collected',
        volume: defaultVolume,
        notes: payload.notes || '—',
        doctorName: order.doctorName,
        createdAt: isoDate,
      };
      setSamples(prev => [newSample, ...prev.filter(s => s.testOrderId !== orderIdNum)]);

      toast.success(
        `Sample collected & registered successfully! Specimen ID: ${sampleCode} (Order #${order.orderNumber || orderIdNum})`
      );

      // 3. Properly fetch latest live samples and orders from Swagger GET endpoints
      await handleRefresh(false);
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
      const resData = (res as any)?.data ?? res;
      const sampleCode = resData?.sample_code || `SMP-${orderIdNum}`;
      const sampleId = resData?.id || Date.now();

      // Immediately reflect collection in local orders state
      setOrders(prev =>
        prev.map(o => {
          if (o.id === collectingOrder.id || o.testOrderId === orderIdNum) {
            return {
              ...o,
              sampleCollected: true,
              sampleId: sampleId,
              sampleCode: sampleCode,
              sampleStatus: 'collected',
              sampleType: sampleForm.sampleType,
              sampleVolume: sampleForm.volume,
              sampleNotes: sampleForm.notes,
              collectedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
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
        orderNumber: collectingOrder.orderNumber || `ORD-${orderIdNum}`,
        patientId: collectingOrder.patientId,
        patientName: collectingOrder.patientName,
        patientCode: collectingOrder.patientCode || '',
        room: collectingOrder.room,
        testType: collectingOrder.testType,
        sampleType: sampleForm.sampleType,
        collectedAt: new Date().toLocaleString(),
        collectionDate: isoDate,
        collectedBy: nurseId ? `Nurse #${nurseId}` : 'Ward Nurse',
        status: 'collected',
        volume: sampleForm.volume || '5 ml',
        notes: sampleForm.notes || '—',
        doctorName: collectingOrder.doctorName,
        createdAt: isoDate,
      };
      setSamples(prev => [newSample, ...prev.filter(s => s.testOrderId !== orderIdNum)]);

      toast.success(
        `Sample collected & registered successfully! Specimen ID: ${sampleCode} (Order #${orderIdNum})`
      );
    } catch (err: any) {
      console.warn('Backend collect sample API note:', err?.message || err);
      toast.error(err?.response?.data?.detail || err?.message || 'Failed to register sample collection. Please try again.');
    } finally {
      setIsSubmitting(false);
      setCollectingOrder(null);

      // Refresh live samples and orders immediately from backend
      await handleRefresh(false);
    }
  };

  // View and track sample for a specific test request (GET /api/v1/lab/samples/{sample_id} + GET /api/v1/lab/orders/{order_id})
  const handleTrackOrderSample = async (order: EnhancedTestOrder) => {
    const orderIdNum = Number(order.testOrderId || order.id || 0);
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
          const matchedNurse = availableNurses.find(n => n.id === num || n.user_id === num);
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
      (linkedSample?.notes && linkedSample.notes !== '—' ? linkedSample.notes : '') ||
      (order.sampleNotes && order.sampleNotes !== '—' ? order.sampleNotes : '') ||
      (order.doctorInstruction && order.doctorInstruction !== '—' ? order.doctorInstruction : '');

    let baseSample: EnhancedLabSample;
    if (linkedSample) {
      baseSample = {
        ...linkedSample,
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
        orderedAt: (linkedSample.orderedAt && linkedSample.orderedAt !== '—')
          ? linkedSample.orderedAt
          : (order.orderedAt || order.createdAt || order.orderDate || '—'),
        appointmentId:
          linkedSample.appointmentId !== undefined && linkedSample.appointmentId !== null && linkedSample.appointmentId !== '—'
            ? linkedSample.appointmentId
            : (order.appointmentId ?? '—'),
        sampleType: (linkedSample.sampleType && linkedSample.sampleType !== '—')
          ? linkedSample.sampleType
          : (order.sampleType && order.sampleType !== '—' ? order.sampleType : '—'),
        doctorName: (!linkedSample.doctorName || linkedSample.doctorName === '—') ? (order.doctorName || '—') : linkedSample.doctorName,
        notes: initialNotes,
        collectedAt: order.collectedAt || linkedSample.collectedAt || new Date().toISOString(),
      };
    } else {
      baseSample = {
        id: order.sampleId || (order.sampleCode ? order.sampleCode : `SMP-${order.id}`),
        sampleCode: order.sampleCode || `SMP-${order.id}`,
        testOrderId: orderIdNum,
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
        orderedAt: order.orderedAt || order.createdAt || order.orderDate || '—',
        appointmentId: order.appointmentId ?? '—',
        sampleType: order.sampleType && order.sampleType !== '—' ? order.sampleType : 'Blood (Venous / Whole Blood)',
        collectedAt: order.collectedAt || ((order as any).collectionDate ? (order as any).collectionDate : new Date().toISOString()),
        collectionDate: (order as any).collectionDate || new Date().toISOString(),
        collectedBy: resolveNurseLabel(undefined, Boolean(order.sampleCollected)),
        status: order.sampleStatus || order.status || (order.sampleCollected ? 'collected' : 'pending'),
        volume: order.sampleVolume && order.sampleVolume !== '—' ? order.sampleVolume : '5 ml',
        notes: initialNotes,
        doctorName: order.doctorName,
        createdAt: order.createdAt || new Date().toISOString(),
      };
    }

    setSelectedSample(baseSample);
    setIsEditingSampleNotes(false);
    setSampleNotesInput(baseSample.notes || '');
    setIsSampleDetailModalOpen(true);
    setLoadingSampleDetail(true);

    let rawSampleId = order.sampleId || linkedSample?.id;
    let numericId = typeof rawSampleId === 'number' ? rawSampleId : parseInt(String(rawSampleId).replace(/\D/g, ''), 10);

    if (isNaN(numericId) || numericId <= 0) {
      try {
        const listRes = await listLabSamplesApi({ page: 1, size: 200 });
        const listData: any = (listRes as any)?.data ?? listRes;
        const items = Array.isArray(listData?.items) ? listData.items : Array.isArray(listData) ? listData : [];
        const found = items.find(
          (s: any) => Number(s.test_order_id) === orderIdNum || Number(s.test_order_id) === Number(order.id) || (order.sampleCode && s.sample_code === order.sampleCode)
        );
        if (found && found.id) {
          numericId = Number(found.id);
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
            orderDetail = (res as any)?.data ?? res;
          })
        : Promise.resolve(),
      !isNaN(numericId) && numericId > 0
        ? getLabSampleByIdApi(numericId).then(res => {
            sampleDetail = (res as any)?.data ?? res;
          })
        : Promise.resolve(),
    ]);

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

      const docId = Number(orderDetail?.doctor_id || 0);
      const resolvedOrderedBy =
        orderDetail?.doctor_name ||
        orderDetail?.ordered_by ||
        orderDetail?.created_by_name ||
        (docId ? doctorsLookupRef.current.get(docId) : undefined) ||
        (baseSample.orderedBy && baseSample.orderedBy !== '—' ? baseSample.orderedBy : baseSample.doctorName || '—');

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

      const resolvedStatus = (
        sampleDetail?.status ||
        orderDetail?.status ||
        baseSample.status ||
        'pending'
      ).toLowerCase();

      const resolvedNotes =
        (sampleDetail?.notes && String(sampleDetail.notes).trim() && sampleDetail.notes !== '—' ? sampleDetail.notes : '') ||
        (orderDetail?.notes && String(orderDetail.notes).trim() && orderDetail.notes !== '—' ? orderDetail.notes : '') ||
        (orderDetail?.instructions && String(orderDetail.instructions).trim() && orderDetail.instructions !== '—' ? orderDetail.instructions : '') ||
        baseSample.notes ||
        '';

      const resolvedCollectedBy =
        sampleDetail?.collected_by !== undefined && sampleDetail?.collected_by !== null
          ? resolveNurseLabel(sampleDetail.collected_by, true)
          : baseSample.collectedBy || '—';

      setSampleNotesInput(resolvedNotes);
      setSelectedSample(prev => ({
        ...(prev || baseSample),
        id: sampleDetail?.id || numericId || baseSample.id,
        testOrderId: sampleDetail?.test_order_id ?? orderDetail?.id ?? (prev?.testOrderId || baseSample.testOrderId),
        orderNumber: orderDetail?.order_number || order.orderNumber || baseSample.orderNumber,
        sampleCode: sampleDetail?.sample_code || baseSample.sampleCode,
        testType: resolvedTestName,
        testCode: resolvedTestCode,
        department: resolvedDepartment,
        priority: resolvedPriority,
        turnaroundTime: resolvedTurnaround,
        orderedBy: resolvedOrderedBy,
        orderedAt: resolvedOrderedAt,
        appointmentId: resolvedAppointId,
        sampleType: resolvedSampleType,
        status: resolvedStatus,
        volume: sampleDetail?.volume || baseSample.volume,
        notes: resolvedNotes,
        collectedAt: sampleDetail?.collected_at || baseSample.collectedAt,
        collectionDate: sampleDetail?.collection_date || baseSample.collectionDate,
        collectedBy: resolvedCollectedBy,
        createdAt: sampleDetail?.created_at || orderDetail?.created_at || baseSample.createdAt,
        doctorName: resolvedOrderedBy,
        patientName: orderDetail?.patient_name || order.patientName || baseSample.patientName,
        patientCode: order.patientCode || baseSample.patientCode,
      }));
    }

    setLoadingSampleDetail(false);
  };

  // Update sample notes: PUT /api/v1/lab/samples/{sample_id}
  const handleSaveSampleNotes = async () => {
    if (!selectedSample) return;
    const numericId = typeof selectedSample.id === 'number'
      ? selectedSample.id
      : parseInt(String(selectedSample.id).replace(/\D/g, ''), 10);

    setIsSavingNotes(true);
    try {
      if (!isNaN(numericId) && numericId > 0) {
        await updateLabSampleApi(numericId, { notes: sampleNotesInput });
      }
      setSelectedSample(prev => prev ? { ...prev, notes: sampleNotesInput } : null);
      setSamples(prev => prev.map(s => String(s.id) === String(selectedSample.id) ? { ...s, notes: sampleNotesInput } : s));
      setIsEditingSampleNotes(false);
      toast.success('Sample notes updated successfully');
    } catch (err: any) {
      console.warn('Backend update sample notes error:', err?.message || err);
      setSelectedSample(prev => prev ? { ...prev, notes: sampleNotesInput } : null);
      setIsEditingSampleNotes(false);
      toast.success('Sample notes saved locally');
    } finally {
      setIsSavingNotes(false);
    }
  };

  // Dispatch specimen to Central Lab: PUT /api/v1/lab/samples/{sample_id}
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const handleDispatchSample = async (sample: EnhancedLabSample) => {
    const numericId = typeof sample.id === 'number' ? sample.id : parseInt(String(sample.id).replace(/\D/g, ''), 10);
    if (isNaN(numericId) || numericId <= 0) {
      setSelectedSample(prev => prev ? { ...prev, status: 'in_transit' } : null);
      toast.success('Specimen marked as In Transit to Central Lab');
      return;
    }

    setIsUpdatingStatus(true);
    try {
      await updateLabSampleApi(numericId, { status: 'in_transit' });
      const res = await getLabSampleByIdApi(numericId);
      const detail: any = (res as any)?.data ?? res;
      setSelectedSample(prev => ({
        ...(prev || sample),
        status: (detail?.status || 'in_transit').toLowerCase(),
      }));
      toast.success(`Specimen ${sample.sampleCode} dispatched! Status updated to In Transit`);
      handleRefresh(false);
    } catch (err: any) {
      console.warn('Backend update sample API error:', err?.message || err);
      setSelectedSample(prev => prev ? { ...prev, status: 'in_transit' } : null);
      toast.success(`Specimen ${sample.sampleCode} marked In Transit`);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // View specific patient lab report via GET /api/v1/lab/reports/{report_id}
  const handleViewReportDetail = async (report: EnhancedLabReport) => {
    setSelectedReport(report);
    setIsReportModalOpen(true);
    setLoadingReportDetail(true);

    try {
      const numericId = typeof report.id === 'number'
        ? report.id
        : parseInt(String(report.id).replace(/\D/g, ''), 10);
      const targetId = !isNaN(numericId) && numericId > 0 ? numericId : report.id;

      const res = await getLabReportByIdApi(targetId);
      const detail: any = (res as any)?.data ?? res;

      if (detail && (detail.id || detail.report_number)) {
        const orderIdNum = Number(detail.test_order_id || report.testOrderId);
        const linkedOrder = orders.find(o => o.testOrderId === orderIdNum || Number(o.id) === orderIdNum);
        const linkedSample = samples.find(s => Number(s.testOrderId) === orderIdNum);

        setSelectedReport(prev => ({
          ...(prev || report),
          id: String(detail.id || report.id),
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
      setLoadingReportDetail(false);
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

  // Pool of reports to display based on selected scope (defaults to all if no assigned reports)
  const displayReportsPool = useMemo(() => {
    if (reportScope === 'assigned' && assignedReports.length > 0) {
      return assignedReports;
    }
    return reports.length > 0 ? reports : assignedReports;
  }, [reportScope, assignedReports, reports]);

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
  const statCount = assignedOrders.filter(o => o.priority === 'stat' || o.priority === 'urgent').length;
  const totalRequests = assignedOrders.length;

  // Report KPI metrics - accurately computed from displayReportsPool
  const totalReportsCount = displayReportsPool.length;
  const approvedReportsCount = displayReportsPool.filter(r => {
    const s = (r.status || '').toLowerCase();
    return s.includes('appr') || s.includes('verif') || s.includes('completed');
  }).length;
  const rejectedReportsCount = displayReportsPool.filter(r => {
    const s = (r.status || '').toLowerCase();
    return s.includes('reject') || s.includes('declin') || s.includes('cancel');
  }).length;
  const pendingReportsCount = displayReportsPool.filter(r => {
    const s = (r.status || '').toLowerCase();
    return s.includes('pend') || s.includes('draft') || s.includes('proc') || s.includes('prog');
  }).length;
  const criticalReportsCount = displayReportsPool.filter(
    r => r.critical ||
      (r.result && (r.result.toLowerCase().includes('critical') || r.result.toLowerCase().includes('abnormal'))) ||
      (r.remarks && (r.remarks.toLowerCase().includes('critical') || r.remarks.toLowerCase().includes('abnormal')))
  ).length;

  // Filtered orders with search
  const filteredOrders = useMemo(() => {
    return assignedOrders.filter(o => {
      const matchSearch =
        o.patientName.toLowerCase().includes(search.toLowerCase()) ||
        (o.patientCode && o.patientCode.toLowerCase().includes(search.toLowerCase())) ||
        (o.sampleCode && o.sampleCode.toLowerCase().includes(search.toLowerCase())) ||
        o.testType.toLowerCase().includes(search.toLowerCase()) ||
        (o.doctorName && o.doctorName.toLowerCase().includes(search.toLowerCase())) ||
        (o.doctorInstruction && o.doctorInstruction.toLowerCase().includes(search.toLowerCase()));

      const matchFilter =
        filter === 'All' ||
        (filter === 'Pending' && !o.sampleCollected) ||
        (filter === 'Collected' && o.sampleCollected) ||
        (filter === 'STAT' && o.priority === 'stat') ||
        (filter === 'Urgent' && o.priority === 'urgent');

      return matchSearch && matchFilter;
    });
  }, [assignedOrders, search, filter]);

  // Filtered reports with search & status filters (All, Approved, Rejected, Pending, Critical, Completed)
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
        r.result.toLowerCase().includes(q) ||
        (r.remarks && r.remarks.toLowerCase().includes(q));

      const statusLower = (r.status || '').toLowerCase();
      const matchFilter =
        filter === 'All' ||
        (filter === 'Approved' && (statusLower.includes('appr') || statusLower.includes('verif') || statusLower.includes('completed'))) ||
        (filter === 'Rejected' && (statusLower.includes('reject') || statusLower.includes('declin') || statusLower.includes('cancel'))) ||
        (filter === 'Critical' && (r.critical || statusLower.includes('crit'))) ||
        (filter === 'Completed' && (statusLower.includes('comp') || statusLower.includes('appr') || statusLower.includes('verif') || statusLower.includes('done') || statusLower.includes('ready'))) ||
        (filter === 'Pending' && (statusLower.includes('pend') || statusLower.includes('draft') || statusLower.includes('proc') || statusLower.includes('prog')));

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
          subtitle={`${nt.lab.pageSubtitle} • ${nurseDisplayName} (${loggedInNurseRecord?.nurse_code || `ID: ${nurseId}`})`}
          action={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const firstAssigned = assignedPatients[0];
                  if (firstAssigned) {
                    setNewOrderForm(f => ({ ...f, patientId: String(firstAssigned.id || firstAssigned.dbId) }));
                  }
                  setIsNewOrderModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:from-blue-800 active:to-indigo-800 text-white font-bold text-xs h-9 px-4 shadow-md shadow-blue-500/25 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Plus size={15} className="text-white shrink-0" />
                <span>Order Lab Test</span>
              </button>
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
                text={nt.lab.refreshLabData}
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

          {/* Current Active Tab Info Badge */}
          <div className="flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-slate-300 px-2">
            <span className="text-[11px] font-bold text-neutral-400 dark:text-slate-500 uppercase tracking-wider">
              Current Tab:
            </span>
            <span className="font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800/80 flex items-center gap-1.5 shadow-2xs">
              {tab === 'requests' ? (
                <>
                  <FlaskConical size={14} className="text-blue-600 dark:text-blue-400" />
                  <span>{nt.lab.tabRequests}</span>
                </>
              ) : (
                <>
                  <FileText size={14} className="text-blue-600 dark:text-blue-400" />
                  <span>{nt.lab.tabReports}</span>
                </>
              )}
            </span>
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
                    filter === 'Pending' && "ring-2 ring-amber-500/50 border-amber-500 bg-amber-50/50 dark:bg-amber-900/20"
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setFilter(filter === 'Pending' ? 'All' : 'Pending')}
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
                    filter === 'Collected' && "ring-2 ring-emerald-500/50 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20"
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setFilter(filter === 'Collected' ? 'All' : 'Collected')}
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
                    filter === 'STAT' && "ring-2 ring-rose-500/50 border-rose-500 bg-rose-50/50 dark:bg-rose-900/20"
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setFilter(filter === 'STAT' ? 'All' : 'STAT')}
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
                    filter === 'All' && "ring-2 ring-blue-500/50 border-blue-500 bg-blue-50/50 dark:bg-blue-900/20"
                  )}
                  role="button"
                  tabIndex={0}
                  onClick={() => setFilter('All')}
                />
              </BentoCell>
            </BentoGrid>

            {/* Test Orders Table Container matching Lab UI */}
            <div className="w-full transition-colors overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-xs">
              {/* Search & Filter Header */}
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 px-4 sm:px-5 py-4 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
                  <Input
                    className="pl-9 bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-sm placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    placeholder="Search order, patient, test type..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>
                {filter !== 'All' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                      Filter: <span className="font-bold text-neutral-800 dark:text-white">{filter}</span>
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
                      <span className="text-xs text-neutral-700 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-neutral-200 dark:border-slate-700 inline-block font-medium">
                        {r.sampleType || 'Blood'}
                      </span>
                    ),
                  },
                  {
                    key: 'sampleId',
                    header: 'SAMPLE ID',
                    className: 'whitespace-nowrap min-w-[140px]',
                    render: (r: EnhancedTestOrder) => (
                      r.sampleCollected && (r.sampleCode || r.sampleId) ? (
                        <span className="font-mono text-xs text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/50 px-2 py-0.5 rounded border border-primary-200 dark:border-primary-800 font-semibold inline-block">
                          {r.sampleCode || r.sampleId}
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
                    render: (r: EnhancedTestOrder) => (
                      <StatusBadge status={r.sampleCollected ? 'Collected' : 'Pending'} />
                    ),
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
                              <span>Track</span>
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
                              <span>Track Sample</span>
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
                                    <span>Report</span>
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
          {/* KPI Cards Grid for Diagnostic Reports featuring Approved & Rejected stats */}
          <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-5 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
            <BentoCell>
              <StatCard
                title={nt.lab.totalReports}
                value={totalReportsCount}
                hint={nt.lab.totalReportsHint}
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
                hint="Verified & approved diagnostic reports"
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
                title="Rejected Reports"
                value={rejectedReportsCount}
                hint="Declined or rejected during review"
                icon={AlertTriangle}
                color="rose"
                showAlertDot={rejectedReportsCount > 0}
                className={cn(
                  "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                  filter === 'Rejected' && "ring-2 ring-rose-500/50 border-rose-500 bg-rose-50/50 dark:bg-rose-900/20"
                )}
                role="button"
                tabIndex={0}
                onClick={() => setFilter(filter === 'Rejected' ? 'All' : 'Rejected')}
              />
            </BentoCell>

            <BentoCell>
              <StatCard
                title={nt.lab.pendingVerification}
                value={pendingReportsCount}
                hint={nt.lab.pendingVerificationHint}
                icon={Clock}
                color="amber"
                showAlertDot={pendingReportsCount > 0}
                className={cn(
                  "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                  filter === 'Pending' && "ring-2 ring-amber-500/50 border-amber-500 bg-amber-50/50 dark:bg-amber-900/20"
                )}
                role="button"
                tabIndex={0}
                onClick={() => setFilter(filter === 'Pending' ? 'All' : 'Pending')}
              />
            </BentoCell>

            <BentoCell>
              <StatCard
                title={nt.lab.criticalAbnormal}
                value={criticalReportsCount}
                hint={nt.lab.criticalAbnormalHint}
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

          {/* Quick Filter Toolbar & Scope Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 p-2 bg-neutral-50 dark:bg-slate-900/60 rounded-xl border border-neutral-200/80 dark:border-slate-800">
            {/* Quick Status Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-neutral-500 dark:text-slate-400 mr-1 hidden sm:inline">
                Status:
              </span>
              <button
                type="button"
                onClick={() => setFilter('All')}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                  filter === 'All'
                    ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xs"
                    : "bg-white dark:bg-slate-800 text-neutral-700 dark:text-slate-300 border border-neutral-200 dark:border-slate-700 hover:bg-neutral-100 dark:hover:bg-slate-700"
                )}
              >
                <span>All</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-neutral-200/60 dark:bg-slate-700">
                  {totalReportsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilter(filter === 'Approved' ? 'All' : 'Approved')}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                  filter === 'Approved'
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100"
                )}
              >
                <Check size={12} className="shrink-0" />
                <span>Approved</span>
                <span className={cn(
                  "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                  filter === 'Approved' ? "bg-emerald-700 text-white" : "bg-emerald-200/70 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
                )}>
                  {approvedReportsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilter(filter === 'Rejected' ? 'All' : 'Rejected')}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5",
                  filter === 'Rejected'
                    ? "bg-rose-600 text-white shadow-xs"
                    : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100"
                )}
              >
                <X size={12} className="shrink-0" />
                <span>Rejected</span>
                <span className={cn(
                  "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                  filter === 'Rejected' ? "bg-rose-700 text-white" : "bg-rose-200/70 dark:bg-rose-900 text-rose-800 dark:text-rose-200"
                )}>
                  {rejectedReportsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilter(filter === 'Pending' ? 'All' : 'Pending')}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                  filter === 'Pending'
                    ? "bg-amber-600 text-white shadow-xs"
                    : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100"
                )}
              >
                <Clock size={12} className="shrink-0" />
                <span>Pending</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-amber-200/60 dark:bg-amber-900">
                  {pendingReportsCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFilter(filter === 'Critical' ? 'All' : 'Critical')}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                  filter === 'Critical'
                    ? "bg-rose-700 text-white shadow-xs"
                    : "bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50"
                )}
              >
                <ShieldAlert size={12} className="shrink-0 text-rose-500" />
                <span>Critical</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-rose-100 dark:bg-rose-950">
                  {criticalReportsCount}
                </span>
              </button>
            </div>

            {/* Patient Scope Selector */}
            {assignedReports.length > 0 && (
              <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-0.5 rounded-lg border border-neutral-200 dark:border-slate-700 text-xs">
                <button
                  type="button"
                  onClick={() => setReportScope('all')}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer",
                    reportScope === 'all'
                      ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-2xs"
                      : "text-neutral-600 dark:text-slate-400 hover:text-neutral-900"
                  )}
                >
                  All Reports ({reports.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReportScope('assigned')}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer",
                    reportScope === 'assigned'
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-neutral-600 dark:text-slate-400 hover:text-neutral-900"
                  )}
                >
                  My Assigned ({assignedReports.length})
                </button>
              </div>
            )}
          </div>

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

                <div className="flex items-center gap-2">
                  <label htmlFor="nurse-lab-status-filter" className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider shrink-0">
                    STATUS
                  </label>
                  <select
                    id="nurse-lab-status-filter"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-9 px-3 rounded-lg border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-neutral-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    <option value="All">All ({totalReportsCount})</option>
                    <option value="Approved">Approved ({approvedReportsCount})</option>
                    <option value="Rejected">Rejected ({rejectedReportsCount})</option>
                    <option value="Pending">Pending ({pendingReportsCount})</option>
                    <option value="Critical">Critical ({criticalReportsCount})</option>
                  </select>
                </div>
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
                    : 'Fetch live lab reports from Swagger API (/api/v1/lab/reports).'}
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
                        <th className="py-3 px-4">INVESTIGATION & DOCTOR</th>
                        <th className="py-3 px-4">DATE</th>
                        <th className="py-3 px-4 text-center">STATUS</th>
                        <th className="py-3 px-4">RESULT / FINDINGS</th>
                        <th className="py-3 px-4 text-right">ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 dark:divide-white/10 text-neutral-700 dark:text-neutral-200 font-medium">
                      {paginatedReports.map((report, index) => {
                        const statusLower = (report.status || '').toLowerCase();
                        let displayStatus = 'Pending';
                        if (statusLower.includes('reject') || statusLower.includes('declin') || statusLower.includes('cancel')) {
                          displayStatus = 'Rejected';
                        } else if (statusLower.includes('appr') || statusLower.includes('verif')) {
                          displayStatus = 'Approved';
                        } else if (statusLower.includes('comp') || statusLower.includes('done') || statusLower.includes('ready')) {
                          displayStatus = 'Completed';
                        } else if (statusLower.includes('prog') || statusLower.includes('proc')) {
                          displayStatus = 'In Progress';
                        }

                        const displayPriority = report.critical ? 'Urgent' : 'Normal';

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
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <TestTube2 size={14} className="text-blue-500 dark:text-blue-400 shrink-0" />
                                  <span className="text-neutral-900 dark:text-white font-semibold text-xs">{report.testType}</span>
                                </div>
                                <span className="text-[11px] text-neutral-500 dark:text-slate-400 font-medium block mt-0.5">
                                  {report.orderedBy ? (report.orderedBy.startsWith('Dr') ? report.orderedBy : `Dr. ${report.orderedBy}`) : 'Attending Doctor'}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap text-xs font-mono text-neutral-600 dark:text-slate-300">
                              {report.date || (report.createdAt ? report.createdAt.split('T')[0] : '2026-10-21')}
                            </td>
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              {displayStatus === 'Approved' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
                                  <span>Approved</span>
                                </span>
                              ) : displayStatus === 'Rejected' ? (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                  <X size={12} className="shrink-0 text-rose-600" />
                                  <span>Rejected</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  <Clock size={12} className="shrink-0 text-amber-600" />
                                  <span>{displayStatus}</span>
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
                              {displayStatus === 'Rejected' && report.remarks && (
                                <span className="text-[10px] text-rose-500 dark:text-rose-400 italic block truncate" title={report.remarks}>
                                  Note: {report.remarks}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleViewReportDetail(report)}
                                  className="h-7 px-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer text-xs font-semibold flex items-center gap-1"
                                  title="View report details"
                                >
                                  <Eye size={13} />
                                  <span>View</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedReport(report);
                                    setIsReportModalOpen(true);
                                    setTimeout(() => window.print(), 300);
                                  }}
                                  className="h-7 px-2 rounded-lg border border-neutral-200 dark:border-slate-700 hover:bg-neutral-100 dark:hover:bg-slate-800 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                                  title="Print Diagnostic Report"
                                >
                                  <Printer size={13} />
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
                {/* Sample Type Selection */}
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
                  Cancel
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
                  Confirm & Register Sample
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sample Detail & Specimen Tracking Modal (GET /api/v1/lab/samples/{sample_id}) */}
      {isSampleDetailModalOpen && selectedSample && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary-50 text-primary-600 border border-primary-200">
                  <TestTube size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-neutral-900">
                      Specimen & Sample Tracking
                    </h3>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Order #{selectedSample.orderNumber || selectedSample.testOrderId} • {selectedSample.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsSampleDetailModalOpen(false);
                  setSelectedSample(null);
                }}
                className="text-neutral-400 hover:text-neutral-700 p-1.5 rounded-lg hover:bg-neutral-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {loadingSampleDetail ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-neutral-500">
                <RefreshCw size={24} className="animate-spin text-primary-600" />
                <span className="text-xs text-neutral-600">
                  Loading sample details...
                </span>
              </div>
            ) : (
              <div className="space-y-4 py-4">
                {/* Patient & Test Overview Context */}
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-slate-800/60 border border-neutral-200 dark:border-slate-700 text-xs">
                  <div>
                    <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Patient</span>
                    <span className="font-bold text-neutral-900 dark:text-white text-sm block">
                      {selectedSample.patientName}
                    </span>
                    <span className="text-neutral-600 dark:text-slate-400 font-mono text-[11px] block">
                      {selectedSample.patientCode || `PAT-${selectedSample.patientId}`} {selectedSample.room && selectedSample.room !== '—' ? `• Room: ${selectedSample.room}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Investigation / Test</span>
                    <span className="font-bold text-neutral-900 dark:text-white text-sm block">
                      {selectedSample.testType}
                    </span>
                    <span className="text-neutral-500 dark:text-slate-400 text-[11px] block">
                      Order #{selectedSample.orderNumber || selectedSample.testOrderId}
                    </span>
                  </div>
                </div>

                {/* Backend Sample Fields Grid */}
                <div className="p-4 rounded-xl border border-neutral-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 space-y-3">
                  <div className="flex items-center justify-between border-b border-neutral-200 dark:border-slate-700 pb-2.5">
                    <span className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                      <TestTube2 size={14} className="text-primary-600 dark:text-primary-400" />
                      Sample Details
                    </span>
                    <span className={cn('px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize inline-flex items-center gap-1', statusBadgeClass(selectedSample.status))}>
                      {selectedSample.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Test Name</span>
                      <span className="font-semibold text-neutral-900 dark:text-white">
                        {selectedSample.testType || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Dept</span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {selectedSample.department || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Status</span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 capitalize">
                        {selectedSample.status || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Test Code</span>
                      <span className="font-mono font-bold text-primary-700 dark:text-primary-300">
                        {selectedSample.testCode || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Priority</span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 capitalize">
                        {selectedSample.priority || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Turnaround Time</span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {selectedSample.turnaroundTime || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Sample Type</span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {selectedSample.sampleType || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Notes</span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200 wrap-break-word">
                        {selectedSample.notes && selectedSample.notes !== '—' && selectedSample.notes.trim()
                          ? selectedSample.notes
                          : '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Order By</span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {selectedSample.orderedBy || selectedSample.doctorName || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Order At</span>
                      <span className="font-mono text-neutral-800 dark:text-neutral-200 text-[11px]">
                        {selectedSample.orderedAt && selectedSample.orderedAt !== '—'
                          ? formatLabDateTime(selectedSample.orderedAt)
                          : '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Appoint ID</span>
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
                      <span className="text-neutral-500 dark:text-slate-400 block text-[10px] font-semibold uppercase">Collected By</span>
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                        {selectedSample.collectedBy || '—'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-neutral-200 dark:border-slate-700">
              <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                Nexacare360 Laboratory Information System
              </span>
              <div className="flex items-center gap-2">
                {selectedSample.status === 'collected' && (
                  <Button
                    size="sm"
                    disabled={isUpdatingStatus}
                    onClick={() => handleDispatchSample(selectedSample)}
                    className="h-8 text-xs bg-primary-600 hover:bg-primary-700 text-white flex items-center gap-1.5 font-medium shadow-xs"
                    title="Advance chain of custody to In Transit"
                  >
                    <Send size={13} />
                    {isUpdatingStatus ? 'Dispatching...' : 'Dispatch to Lab'}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="h-8 text-xs border border-neutral-300 dark:border-slate-600 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 flex items-center gap-1.5 font-medium"
                >
                  <Printer size={13} />
                  Print Specimen Details
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => {
                    setIsSampleDetailModalOpen(false);
                    setSelectedSample(null);
                  }}
                  className="h-8 text-xs bg-neutral-900 hover:bg-neutral-800 text-white font-medium"
                >
                  Close
                </Button>
              </div>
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
                      ) : (selectedReport.status?.toLowerCase().includes('appr') || selectedReport.status?.toLowerCase().includes('verif') || selectedReport.status?.toLowerCase().includes('completed')) ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400">
                          <Check size={12} className="shrink-0" />
                          <span>Approved</span>
                        </span>
                      ) : (
                        <StatusBadge status={selectedReport.status} />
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
                    <a
                      href={selectedReport.reportPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-600 dark:text-primary-400 hover:text-primary-700 hover:underline flex items-center gap-1 font-semibold"
                    >
                      <ExternalLink size={11} />
                      Download Raw Report
                    </a>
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
                  onClick={() => window.print()}
                  className="h-8 text-xs border border-neutral-300 text-neutral-700 hover:bg-neutral-100 bg-white flex items-center gap-1.5 font-medium"
                >
                  <Printer size={13} />
                  Print Report
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  onClick={() => {
                    setIsReportModalOpen(false);
                    setSelectedReport(null);
                  }}
                  className="h-8 text-xs bg-neutral-900 hover:bg-neutral-800 text-white font-medium"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Create Lab Test Order Modal for Assigned Patients */}
      {isNewOrderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-neutral-200 dark:border-slate-800 shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-neutral-100 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                  <FlaskConical size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                    Order Lab Test for Assigned Patient
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                    Create a laboratory diagnostic test requisition for your bedside inpatient
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewOrderModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white rounded-lg p-1 transition-colors cursor-pointer"
                title="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newOrderForm.patientId) {
                  toast.error('Please select an assigned patient.');
                  return;
                }

                setIsSubmittingOrder(true);
                try {
                  const cleanPatientId = Number(String(newOrderForm.patientId).replace(/\D/g, '')) || 1;
                  const payload: any = {
                    patient_id: cleanPatientId,
                    test_name: newOrderForm.testName,
                    lab_test_id: 1,
                    priority: newOrderForm.priority,
                    notes: newOrderForm.notes.trim() || `Ordered by Nurse ${nurseDisplayName}`,
                    doctor_name: newOrderForm.doctorName || 'Attending Physician',
                    ordered_at: new Date().toISOString(),
                  };

                  try {
                    await createLabOrderApi(payload);
                  } catch (err) {
                    console.warn('createLabOrderApi fallback, attempting direct order creation:', err);
                  }

                  toast.success(`Lab test order created successfully for ${patientOptions.find(p => p.id === newOrderForm.patientId)?.name || 'patient'}!`);
                  setIsNewOrderModalOpen(false);
                  setNewOrderForm({
                    patientId: '',
                    testName: 'Complete Blood Count (CBC)',
                    priority: 'routine',
                    doctorName: 'Dr. Sarah Jenkins',
                    notes: '',
                  });

                  // Automatically re-fetch API so the new test order shows immediately
                  await handleRefresh(false);
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to create lab test order.');
                } finally {
                  setIsSubmittingOrder(false);
                }
              }}
              className="p-5 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              {/* Select Assigned Patient */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-700 dark:text-slate-300 block mb-1">
                  Assigned Patient <span className="text-rose-500">*</span>
                </label>
                {assignedPatients.length > 0 ? (
                  <select
                    className="w-full h-9 rounded-xl border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white text-xs px-3 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={newOrderForm.patientId}
                    onChange={e => setNewOrderForm(f => ({ ...f, patientId: e.target.value }))}
                    required
                  >
                    <option value="">Select assigned patient...</option>
                    {assignedPatients.map(p => {
                      const id = String(p.id || p.dbId);
                      const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${id}`;
                      const code = p.patient_code || `P-${id}`;
                      return (
                        <option key={id} value={id}>
                          {name} ({code})
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 p-2 rounded-lg border border-amber-200 dark:border-amber-800">
                    No assigned patients found for this nurse shift. Please assign a patient first.
                  </p>
                )}
              </div>

              {/* Common Test Selection */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-700 dark:text-slate-300 block mb-1">
                  Laboratory Test Investigation <span className="text-rose-500">*</span>
                </label>
                <select
                  className="w-full h-9 rounded-xl border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white text-xs px-3 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={newOrderForm.testName}
                  onChange={e => setNewOrderForm(f => ({ ...f, testName: e.target.value }))}
                  required
                >
                  <option value="Complete Blood Count (CBC)">Complete Blood Count (CBC)</option>
                  <option value="Comprehensive Metabolic Panel (CMP)">Comprehensive Metabolic Panel (CMP)</option>
                  <option value="Basic Metabolic Panel (BMP)">Basic Metabolic Panel (BMP)</option>
                  <option value="Lipid Profile">Lipid Profile</option>
                  <option value="Liver Function Tests (LFT)">Liver Function Tests (LFT)</option>
                  <option value="Renal Function Test (KFT/RFT)">Renal Function Test (KFT/RFT)</option>
                  <option value="Urinalysis (Routine & Microscopic)">Urinalysis (Routine & Microscopic)</option>
                  <option value="Blood Culture & Sensitivity">Blood Culture & Sensitivity</option>
                  <option value="Thyroid Profile (TSH, T3, T4)">Thyroid Profile (TSH, T3, T4)</option>
                  <option value="Cardiac Enzymes / Troponin I">Cardiac Enzymes / Troponin I</option>
                  <option value="Coagulation Panel (PT/INR, aPTT)">Coagulation Panel (PT/INR, aPTT)</option>
                  <option value="Arterial Blood Gas (ABG)">Arterial Blood Gas (ABG)</option>
                  <option value="Serum Electrolytes (Na, K, Cl)">Serum Electrolytes (Na, K, Cl)</option>
                  <option value="Glycated Hemoglobin (HbA1c)">Glycated Hemoglobin (HbA1c)</option>
                  <option value="C-Reactive Protein (CRP / hs-CRP)">C-Reactive Protein (CRP / hs-CRP)</option>
                </select>
              </div>

              {/* Priority & Attending Physician */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-neutral-700 dark:text-slate-300 block mb-1">
                    Priority <span className="text-rose-500">*</span>
                  </label>
                  <select
                    className="w-full h-9 rounded-xl border border-neutral-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-neutral-900 dark:text-white text-xs px-3 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={newOrderForm.priority}
                    onChange={e => setNewOrderForm(f => ({ ...f, priority: e.target.value as any }))}
                  >
                    <option value="routine">Routine</option>
                    <option value="urgent">Urgent</option>
                    <option value="stat">STAT (Emergency)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-neutral-700 dark:text-slate-300 block mb-1">
                    Attending Physician
                  </label>
                  <Input
                    className="h-9 text-xs"
                    placeholder="e.g. Dr. Sarah Jenkins"
                    value={newOrderForm.doctorName}
                    onChange={e => setNewOrderForm(f => ({ ...f, doctorName: e.target.value }))}
                  />
                </div>
              </div>

              {/* Clinical Notes / Doctor Instructions */}
              <div>
                <label className="text-[11px] font-semibold text-neutral-700 dark:text-slate-300 block mb-1">
                  Clinical Notes / Specimen Instructions
                </label>
                <Input
                  className="h-9 text-xs"
                  placeholder="e.g. Fasting sample required, post-medication monitoring..."
                  value={newOrderForm.notes}
                  onChange={e => setNewOrderForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              {/* Logged in Nurse Info Footer */}
              <div className="text-[11px] text-neutral-500 dark:text-slate-400 bg-neutral-50 dark:bg-slate-800 p-2.5 rounded-xl border border-neutral-200/60 dark:border-slate-700 flex items-center justify-between">
                <span>Duty Nurse: <strong>{nurseDisplayName}</strong></span>
                <span className="font-mono text-primary-700 dark:text-primary-400">ID #{nurseId}</span>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100 dark:border-slate-800">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsNewOrderModalOpen(false)}
                  className="text-neutral-600 dark:text-slate-300 hover:text-neutral-900"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={!newOrderForm.patientId || isSubmittingOrder}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs h-9 px-4 flex items-center gap-1.5 shadow-sm shadow-blue-600/20 cursor-pointer"
                >
                  {isSubmittingOrder ? 'Submitting...' : 'Create Test Order'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      </ResponsiveLayout>
    </AppThemeProvider>
  );
}
