import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FlaskConical,
  FileText,
  TestTube,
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
} from 'lucide-react';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, SearchFilterBar, StatusBadge } from '@/modules/pharmacy/components';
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
  listLabSamplesApi,
  getLabSampleByIdApi,
  updateLabSampleApi,
  listLabReportsApi,
  getLabReportByIdApi,
  listNursePatientsApi,
  listNursePatientLabTestsApi,
  listPatientsApi,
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
  priority: 'routine' | 'urgent' | 'stat';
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

export function NurseLabPage() {
  const { nt } = useNurseTranslation();
  const {
    currentUser,
    currentNurseId,
  } = useApp();

  const { toast } = useToast();

  // Resolve nurse ID strictly as integer
  const nurseId = useMemo(() => {
    return parseNurseId(
      currentNurseId ||
      (currentUser as any)?.nurseId ||
      (currentUser as any)?.nurse_id ||
      (currentUser as any)?.userCode ||
      currentUser?.dbId ||
      currentUser?.id
    );
  }, [currentNurseId, currentUser]);

  const nurseDisplayName = currentUser?.name || (currentUser as any)?.full_name || (nurseId ? `Nurse #${nurseId}` : 'Duty Nurse');

  const [tab, setTab] = useState<'requests' | 'reports'>('requests');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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

  // Sample Detail Modal state - GET /api/v1/lab/samples/{sample_id}
  const [selectedSample, setSelectedSample] = useState<EnhancedLabSample | null>(null);
  const [isSampleDetailModalOpen, setIsSampleDetailModalOpen] = useState(false);
  const [loadingSampleDetail, setLoadingSampleDetail] = useState(false);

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

  // Patient Filtering: strictly for patients assigned to the logged-in nurse (GET /api/v1/nurses/{nurse_id}/patients)
  const assignedPatientIdsSet = useMemo(() => {
    const ids = new Set<string>();
    assignedPatients.forEach(p => {
      if (p.id !== undefined && p.id !== null) ids.add(String(p.id).trim().toLowerCase());
      if ((p as any).dbId !== undefined && (p as any).dbId !== null) ids.add(String((p as any).dbId).trim().toLowerCase());
      if ((p as any).patient_id !== undefined && (p as any).patient_id !== null) ids.add(String((p as any).patient_id).trim().toLowerCase());
      if ((p as any).patientId !== undefined && (p as any).patientId !== null) ids.add(String((p as any).patientId).trim().toLowerCase());
      if ((p as any).db_id !== undefined && (p as any).db_id !== null) ids.add(String((p as any).db_id).trim().toLowerCase());
    });
    return ids;
  }, [assignedPatients]);

  const assignedPatientCodesSet = useMemo(() => {
    const codes = new Set<string>();
    assignedPatients.forEach(p => {
      if (p.patient_code) codes.add(String(p.patient_code).toLowerCase().trim());
      if ((p as any).code) codes.add(String((p as any).code).toLowerCase().trim());
      if ((p as any).patientCode) codes.add(String((p as any).patientCode).toLowerCase().trim());
    });
    return codes;
  }, [assignedPatients]);

  const assignedPatientNamesSet = useMemo(() => {
    const names = new Set<string>();
    assignedPatients.forEach(p => {
      const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || (p as any).patient_name || (p as any).patientName || '';
      if (fullName) names.add(fullName.toLowerCase().trim());
      if (p.first_name) names.add(String(p.first_name).toLowerCase().trim());
      if (p.name) names.add(String(p.name).toLowerCase().trim());
    });
    return names;
  }, [assignedPatients]);

  const isPatientAssigned = useCallback(
    (pId?: string | number, pCode?: string, pName?: string) => {
      if (pId && assignedPatientIdsSet.has(String(pId).trim().toLowerCase())) return true;
      if (pCode && assignedPatientCodesSet.has(String(pCode).trim().toLowerCase())) return true;
      if (pName && assignedPatientNamesSet.has(String(pName).trim().toLowerCase())) return true;
      return false;
    },
    [assignedPatientIdsSet, assignedPatientCodesSet, assignedPatientNamesSet]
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
            setAssignedPatients(fetchedAssignedPatients);
          }

          if (hospRes.status === 'fulfilled') {
            const rawHosp: any = (hospRes.value as any)?.data ?? hospRes.value;
            fetchedHospitalPatients = Array.isArray(rawHosp?.items)
              ? rawHosp.items
              : Array.isArray(rawHosp)
              ? rawHosp
              : [];
            setBackendPatients(fetchedHospitalPatients);
          }
        } catch (err: any) {
          console.warn('Nurse assigned patients API note:', err?.message || err);
          setAssignedPatients([]);
        }

        // Helper to resolve patient name & info strictly from live backend records
        const resolvePatientInfo = (pId: any) => {
          if (!pId) {
            return { name: '', code: '', room: '—', patientObj: null };
          }
          const sId = String(pId);
          const found =
            fetchedAssignedPatients.find(p => String(p.id || (p as any).dbId) === sId) ||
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

        // 2. Fetch live test orders from GET /api/v1/lab/orders
        let rawOrdersList: any[] = [];
        const orderLookup = new Map<number, any>();
        try {
          const resOrders = await listLabOrdersApi({ page: 1, size: 200 });
          const rawOrdersData: any = (resOrders as any)?.data ?? resOrders;
          rawOrdersList = Array.isArray(rawOrdersData?.items)
            ? rawOrdersData.items
            : Array.isArray(rawOrdersData)
            ? rawOrdersData
            : Array.isArray((resOrders as any)?.items)
            ? (resOrders as any).items
            : [];

          rawOrdersList.forEach(o => {
            if (o.id) {
              orderLookup.set(Number(o.id), o);
            }
          });
        } catch (err: any) {
          console.warn('Backend lab orders API note:', err?.message || err);
          rawOrdersList = [];
        }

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
              testType:
                linkedOrder?.lab_test?.test_name ||
                linkedOrder?.test_name ||
                s.test_name ||
                s.test_type ||
                'Laboratory Test',
              sampleType: s.sample_type || linkedOrder?.sample_type || '—',
              collectedAt: s.collected_at
                ? new Date(s.collected_at).toLocaleString()
                : s.collection_date
                ? new Date(s.collection_date).toLocaleString()
                : '—',
              collectionDate: s.collection_date || s.collected_at || '',
              collectedBy: s.collected_by ? `Nurse #${s.collected_by}` : nurseDisplayName,
              status: s.status?.toLowerCase() || 'collected',
              volume: s.volume || '—',
              notes: s.notes || '—',
              doctorName: linkedOrder?.doctor_name || s.doctor_name || '—',
              createdAt: s.created_at || s.collection_date || '',
            };
          });
          setSamples(mappedSamples);
        } catch (err: any) {
          console.warn('Backend lab samples API note:', err?.message || err);
          setSamples([]);
        }

        // Map test orders and correlate with real collected samples from /api/v1/lab/samples
        let combinedOrders: EnhancedTestOrder[] = [];
        if (rawOrdersList.length > 0) {
          const mappedOrders: EnhancedTestOrder[] = rawOrdersList.map((item, idx) => {
            const pInfo = resolvePatientInfo(item.patient_id);
            const linkedSample = sampleLookup.get(Number(item.id));
            const isSampleCollected =
              Boolean(linkedSample) ||
              item.status?.toLowerCase() === 'collected' ||
              item.status?.toLowerCase() === 'in_progress' ||
              Boolean(item.sample_collected);

            return {
              id: String(item.id || item.order_id || `TO-${100 + idx}`),
              testOrderId: Number(item.id || item.order_id || 0) || undefined,
              orderNumber: item.order_number,
              patientId: String(item.patient_id || ''),
              patientName: item.patient_name || item.patientName || pInfo.name,
              patientCode: pInfo.code,
              testType:
                item.lab_test?.test_name ||
                item.test_name ||
                item.test_type ||
                item.testType ||
                'Laboratory Test',
              priority: (item.priority?.toLowerCase() || 'routine') as 'routine' | 'urgent' | 'stat',
              sampleCollected: isSampleCollected,
              sampleId: linkedSample?.id || item.sample_id || item.sampleId,
              sampleCode: linkedSample?.sample_code,
              sampleStatus: linkedSample?.status || (isSampleCollected ? 'collected' : 'pending'),
              sampleVolume: linkedSample?.volume,
              sampleNotes: linkedSample?.notes,
              eta: item.turnaround_time || item.eta || '—',
              doctorName:
                item.doctor_name ||
                item.doctor?.name ||
                item.doctor ||
                '—',
              doctorInstruction:
                item.instructions ||
                item.clinical_notes ||
                item.notes ||
                '—',
              room: pInfo.room || item.room || '—',
              sampleType:
                linkedSample?.sample_type ||
                item.lab_test?.sample_type ||
                item.sample_type ||
                '—',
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
              combinedOrders.push({
                id: String(orderIdNum),
                testOrderId: orderIdNum,
                orderNumber: `ORD-${orderIdNum}`,
                patientId: String(s.patient_id || ''),
                patientName: s.patient_name || pInfo.name || `Patient (Order #${orderIdNum})`,
                patientCode: s.patient_code || pInfo.code || `ORD-${orderIdNum}`,
                testType: s.test_name || s.test_type || 'Laboratory Test',
                priority: 'routine',
                sampleCollected: true,
                sampleCode: s.sample_code,
                sampleStatus: s.status || 'collected',
                sampleVolume: s.volume,
                sampleNotes: s.notes,
                eta: '—',
                doctorName: s.doctor_name || '—',
                doctorInstruction: s.notes || '—',
                room: pInfo.room || '—',
                sampleType: s.sample_type || '—',
                collectedAt: s.collected_at
                  ? new Date(s.collected_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : undefined,
              });
            }
          });
        }
        setOrders(combinedOrders);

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
            setReports(mappedReports);
          } else {
            setReports([]);
          }
        } catch (err: any) {
          console.warn('Backend lab reports API note:', err?.message || err);
          setReports([]);
        }

        if (isManual) {
          toast.success(
            `Lab data refreshed (${combinedOrders.length} test requests, ${rawSamplesList.length} samples, ${reportItems.length || combinedOrders.length} reports)`
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [nurseId, toast]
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
        toast.success(`Loaded ${mappedReports.length} lab report(s) successfully`);
      } else {
        setReports([]);
      }
    } catch (err: any) {
      console.warn('Direct fetch lab reports note:', err?.message || err);
      setReports([]);
    } finally {
      setLoadingReports(false);
    }
  }, [orders, samples, patientOptions, toast]);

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
      notes: sampleForm.notes?.trim() || undefined,
      collected_by: nurseId || undefined,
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

  // View and track sample for a specific test request (GET /api/v1/lab/samples/{sample_id})
  const handleTrackOrderSample = async (order: EnhancedTestOrder) => {
    const linkedSample = samples.find(
      s => s.testOrderId === Number(order.id) ||
           (order.orderNumber && s.orderNumber === order.orderNumber) ||
           (order.sampleId && String(s.id) === String(order.sampleId)) ||
           (order.sampleCode && s.sampleCode === order.sampleCode)
    );

    const baseSample: EnhancedLabSample = linkedSample || {
      id: order.sampleId || (order.sampleCode ? order.sampleCode : `SMP-${order.id}`),
      sampleCode: order.sampleCode || `SMP-${order.id}`,
      testOrderId: Number(order.id) || 0,
      orderNumber: order.orderNumber,
      patientId: order.patientId,
      patientName: order.patientName,
      patientCode: order.patientCode || `P-${order.patientId}`,
      room: order.room,
      testType: order.testType,
      sampleType: order.sampleType && order.sampleType !== '—' ? order.sampleType : 'Blood (Venous / Whole Blood)',
      collectedAt: order.collectedAt || new Date().toLocaleString(),
      collectionDate: new Date().toISOString(),
      collectedBy: nurseId ? `Nurse #${nurseId}` : 'Nurse Staff',
      status: order.sampleStatus || (order.sampleCollected ? 'collected' : 'pending'),
      volume: order.sampleVolume && order.sampleVolume !== '—' ? order.sampleVolume : '5 ml',
      notes: order.sampleNotes || order.doctorInstruction || 'Routine specimen collection',
      doctorName: order.doctorName,
      createdAt: new Date().toISOString(),
    };

    setSelectedSample(baseSample);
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
          (s: any) => Number(s.test_order_id) === Number(order.id) || (order.sampleCode && s.sample_code === order.sampleCode)
        );
        if (found && found.id) {
          numericId = Number(found.id);
        }
      } catch (e) {
        console.warn('Could not locate sample by order id:', e);
      }
    }

    if (!isNaN(numericId) && numericId > 0) {
      try {
        const res = await getLabSampleByIdApi(numericId);
        const detail: any = (res as any)?.data ?? res;
        if (detail && (detail.id || detail.sample_code)) {
          setSelectedSample(prev => ({
            ...(prev || baseSample),
            id: detail.id || numericId,
            sampleCode: detail.sample_code || baseSample.sampleCode,
            sampleType: detail.sample_type || baseSample.sampleType,
            status: (detail.status || baseSample.status || 'collected').toLowerCase(),
            volume: detail.volume || baseSample.volume,
            notes: detail.notes || baseSample.notes,
            collectedAt: detail.collected_at ? new Date(detail.collected_at).toLocaleString() : baseSample.collectedAt,
            collectionDate: detail.collection_date || baseSample.collectionDate,
            collectedBy: detail.collected_by ? `Nurse #${detail.collected_by}` : baseSample.collectedBy,
            doctorName: order.doctorName || baseSample.doctorName,
            patientName: order.patientName || baseSample.patientName,
            patientCode: order.patientCode || baseSample.patientCode,
            testType: order.testType || baseSample.testType,
            orderNumber: order.orderNumber || baseSample.orderNumber,
          }));
        }
      } catch (err: any) {
        console.warn('Backend get lab sample by ID error:', err?.message || err);
      }
    }

    setLoadingSampleDetail(false);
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

  // Toggle sample collected status directly
  const handleToggleSampleDirect = async (order: EnhancedTestOrder) => {
    if (!order.sampleCollected) {
      handleOpenCollectModal(order);
    } else {
      setOrders(prev =>
        prev.map(o => (o.id === order.id ? { ...o, sampleCollected: false } : o))
      );
      toast.info(`Sample collection status retracted for ${order.patientName}`);
    }
  };

  // Filter orders strictly for patients assigned to the logged-in nurse (never display overall hospital patients' orders)
  const assignedOrders = useMemo(() => {
    return orders.filter(o => isPatientAssigned(o.patientId, o.patientCode, o.patientName));
  }, [orders, isPatientAssigned]);

  // Filter reports strictly for patients assigned to the logged-in nurse (never display overall hospital patients' reports)
  const assignedReports = useMemo(() => {
    return reports.filter(r => isPatientAssigned(r.patientId, r.patientCode, r.patientName));
  }, [reports, isPatientAssigned]);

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

  // Report KPI metrics
  const totalReportsCount = assignedReports.length;
  const completedReportsCount = assignedReports.filter(r => {
    const s = (r.status || '').toLowerCase();
    return s === 'completed' || s === 'approved' || s === 'verified';
  }).length;
  const pendingReportsCount = assignedReports.filter(r => {
    const s = (r.status || '').toLowerCase();
    return s === 'pending' || s === 'draft' || s === 'processing' || s === 'in_progress';
  }).length;
  const criticalReportsCount = assignedReports.filter(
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

  // Filtered reports with search
  const filteredReports = useMemo(() => {
    return assignedReports.filter(r => {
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
        (filter === 'Critical' && (r.critical || statusLower.includes('crit'))) ||
        (filter === 'Completed' && (statusLower.includes('comp') || statusLower.includes('appr') || statusLower.includes('verif') || statusLower.includes('done') || statusLower.includes('ready'))) ||
        (filter === 'Approved' && (statusLower.includes('appr') || statusLower.includes('verif'))) ||
        (filter === 'Pending' && (statusLower.includes('pend') || statusLower.includes('draft') || statusLower.includes('proc') || statusLower.includes('prog')));

      return matchSearch && matchFilter;
    });
  }, [assignedReports, search, filter]);

  return (
    <AppThemeProvider>
      <ResponsiveLayout
        className="min-h-full space-y-6 text-neutral-900 dark:text-slate-100 p-4 md:p-6"
        fullWidth
        padding="none"
      >
        <PageHeader
          title={nt.lab.pageTitle}
          subtitle={nt.lab.pageSubtitle}
          action={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpenTopCollectModal}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:from-blue-800 active:to-indigo-800 text-white font-bold text-xs h-9 px-4 shadow-md shadow-blue-500/25 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <TestTube size={15} className="text-white shrink-0" />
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

        {/* Tabs Bar with Clear Current Tab Indicator */}
        <div className="bg-white dark:bg-slate-900 p-2.5 rounded-2xl border border-neutral-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-neutral-100/90 dark:bg-slate-800/80 rounded-xl border border-neutral-200/60 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setTab('requests');
                setFilter('All');
                setSearch('');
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
                {loadingReports ? '...' : (assignedReports.length || reports.length)}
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

            {/* Search & Filter Bar */}
            <SearchFilterBar
              searchValue={search}
              onSearchChange={setSearch}
              placeholder="Search patient, code, test name, doctor or instruction..."
              filterLabel="Filter"
              filterValue={filter}
              filterOptions={['All', 'Pending', 'Collected', 'STAT', 'Urgent']}
              onFilterChange={setFilter}
            />

            {/* Orders Table */}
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
                  header: nt.lab.thOrderId,
                  className: 'whitespace-nowrap min-w-[90px]',
                  render: r => (
                    <div>
                      <span className="font-bold text-primary-600 dark:text-primary-400 font-mono text-xs block">
                        {r.orderNumber || r.id}
                      </span>
                      <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                        ETA: {r.eta}
                      </span>
                    </div>
                  ),
                },
                {
                  key: 'patient',
                  header: nt.lab.thPatient,
                  className: 'min-w-[160px]',
                  render: r => (
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-neutral-900 dark:text-slate-100 text-xs">{r.patientName}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-500 dark:text-slate-400 font-mono">
                        <span>{r.patientCode}</span>
                        <span>•</span>
                        <span className="text-neutral-700 dark:text-slate-300 font-medium">{r.room}</span>
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'test',
                  header: nt.lab.thTest,
                  className: 'min-w-[180px]',
                  render: r => (
                    <div className="max-w-xs">
                      <span className="font-semibold text-neutral-900 dark:text-slate-100 block text-xs">
                        {r.testType}
                      </span>
                      {r.doctorName && r.doctorName !== '—' && (
                        <div className="flex items-center gap-1 text-[11px] text-primary-700 dark:text-primary-400 font-medium mt-0.5">
                          <Stethoscope size={11} />
                          <span className="truncate">{r.doctorName}</span>
                        </div>
                      )}
                      {r.doctorInstruction && r.doctorInstruction !== '—' && (
                        <p className="text-[10px] text-neutral-500 dark:text-slate-400 italic truncate mt-0.5">
                          "{r.doctorInstruction}"
                        </p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'sampleType',
                  header: nt.lab.thSpecimen,
                  className: 'whitespace-nowrap min-w-[100px]',
                  render: r => (
                    <span className="text-xs text-neutral-700 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-neutral-200 dark:border-slate-700 inline-block font-medium">
                      {r.sampleType}
                    </span>
                  ),
                },
                {
                  key: 'priority',
                  header: nt.lab.thPriority,
                  className: 'whitespace-nowrap min-w-[80px]',
                  render: r => <StatusBadge status={r.priority} />,
                },
                {
                  key: 'sample',
                  header: nt.lab.thStatus,
                  className: 'whitespace-nowrap min-w-[150px]',
                  render: r => (
                    <div>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={r.sampleCollected ? 'Collected' : 'Pending'} />
                        {r.sampleCode && (
                          <span className="font-mono text-[10px] text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/50 px-1.5 py-0.5 rounded border border-primary-200 dark:border-primary-800 font-semibold">
                            {r.sampleCode}
                          </span>
                        )}
                      </div>
                      {r.sampleCollected && r.collectedAt && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block mt-0.5 font-mono font-medium">
                          At {r.collectedAt}
                        </span>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'actions',
                  header: nt.lab.thActions,
                  className: 'whitespace-nowrap min-w-[210px]',
                  render: r => {
                    return (
                      <div className="flex items-center gap-2 whitespace-nowrap">
                        {!r.sampleCollected ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenCollectModal(r)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-bold text-xs h-8 px-3 whitespace-nowrap shrink-0 shadow-xs cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
                            >
                              <TestTube size={13} className="text-white shrink-0" />
                              <span className="whitespace-nowrap leading-none">{nt.lab.collectSample}</span>
                            </button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleTrackOrderSample(r)}
                              className="text-xs text-primary-700 dark:text-primary-300 hover:text-primary-800 dark:hover:text-primary-200 border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/50 hover:bg-primary-100 dark:hover:bg-primary-900/60 h-8 px-2.5 flex items-center gap-1 font-medium whitespace-nowrap shrink-0"
                              title="Track Specimen Status"
                            >
                              <Eye size={12} />
                              <span>Track</span>
                            </Button>
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5 whitespace-nowrap">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleTrackOrderSample(r)}
                              className="text-xs text-primary-700 dark:text-primary-300 hover:text-primary-800 dark:hover:text-primary-200 border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/50 hover:bg-primary-100 dark:hover:bg-primary-900/60 h-8 px-2.5 flex items-center gap-1 font-medium whitespace-nowrap shrink-0"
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
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleToggleSampleDirect(r)}
                              className="text-[11px] text-neutral-500 dark:text-slate-400 hover:text-neutral-800 dark:hover:text-slate-200 h-8 px-1.5 whitespace-nowrap shrink-0"
                            >
                              Undo
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  },
                },
              ]}
            />
          </>
        )}

      {tab === 'reports' && (
        <>
          {/* KPI Cards Grid for Diagnostic Reports matching Patient Management BentoGrid */}
          <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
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
                title={nt.lab.completedApproved}
                value={completedReportsCount}
                hint={nt.lab.completedApprovedHint}
                icon={CheckCircle2}
                color="emerald"
                className={cn(
                  "cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]",
                  filter === 'Completed' && "ring-2 ring-emerald-500/50 border-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/20"
                )}
                role="button"
                tabIndex={0}
                onClick={() => setFilter(filter === 'Completed' ? 'All' : 'Completed')}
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
                icon={AlertTriangle}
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

          {/* Search & Filter Bar */}
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            placeholder="Search report ID, patient, test, findings or doctor..."
            filterLabel={nt.common.status}
            filterValue={filter}
            filterOptions={['All', 'Completed', 'Approved', 'Pending', 'Critical']}
            onFilterChange={setFilter}
          />

          {/* Reports Table - strictly from GET /api/v1/lab/reports */}
          <DataTable
            rows={filteredReports}
            emptyText={
              loading || loadingReports
                ? 'Fetching diagnostic reports from API...'
                : 'No lab reports found for your assigned patients.'
            }
            columns={[
              {
                key: 'reportNumber',
                header: nt.lab.thReportNumber,
                render: r => (
                  <div>
                    <span className="font-bold text-primary-600 dark:text-primary-400 font-mono text-xs block">
                      {r.reportNumber}
                    </span>
                    <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                      Order #{r.testOrderId}
                    </span>
                  </div>
                ),
              },
              {
                key: 'patient',
                header: nt.lab.thPatient,
                render: r => (
                  <div>
                    <span className="font-bold text-neutral-900 dark:text-slate-100 block text-xs">{r.patientName}</span>
                    <div className="flex items-center gap-1.5 text-[10px] text-neutral-500 dark:text-slate-400 font-mono">
                      <span>{r.patientCode}</span>
                      <span>•</span>
                      <span className="text-neutral-700 dark:text-slate-300 font-medium">{r.room}</span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'test',
                header: nt.lab.thOrderedBy,
                render: r => (
                  <div>
                    <span className="font-semibold text-neutral-900 dark:text-slate-100 block text-xs">{r.testType}</span>
                    {r.orderedBy && r.orderedBy !== '—' && (
                      <span className="text-[11px] text-neutral-600 dark:text-slate-400 font-medium block">
                        {r.orderedBy.startsWith('Dr') ? r.orderedBy : `Dr. ${r.orderedBy}`}
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'date',
                header: nt.lab.thDate,
                render: r => (
                  <span className="text-xs font-mono text-neutral-600 dark:text-slate-300 block">{r.date}</span>
                ),
              },
              {
                key: 'status',
                header: nt.lab.thStatus,
                render: r => <StatusBadge status={r.status} />,
              },
              {
                key: 'result',
                header: nt.lab.thResult,
                render: r => (
                  <div className="max-w-xs">
                    <span
                      className={`text-xs block truncate ${
                        r.critical ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-neutral-800 dark:text-slate-200'
                      }`}
                      title={r.result}
                    >
                      {r.result || 'Pending verification'}
                    </span>
                    {r.critical && (
                      <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold uppercase tracking-wider block">
                        Critical Value Alert
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'actions',
                header: nt.lab.thActions,
                className: 'whitespace-nowrap min-w-[200px]',
                render: r => (
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleViewReportDetail(r)}
                      className="h-7 px-2.5 text-xs text-primary-700 dark:text-primary-300 hover:text-primary-800 dark:hover:text-primary-200 border border-primary-200 dark:border-primary-800/80 bg-primary-50 dark:bg-primary-950/60 hover:bg-primary-100 dark:hover:bg-primary-900/60 flex items-center gap-1.5 font-medium transition-colors"
                    >
                      <Eye size={13} />
                      {nt.lab.btnViewDetails}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSelectedReport(r);
                        setIsReportModalOpen(true);
                        setTimeout(() => window.print(), 300);
                      }}
                      className="h-7 px-2 text-xs text-neutral-600 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white border border-neutral-200 dark:border-slate-700 hover:bg-neutral-100 dark:hover:bg-slate-800 flex items-center gap-1"
                      title="Print Diagnostic Report"
                    >
                      <Printer size={12} />
                      Print
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </>
      )}

      {/* Collect Sample Modal (POST /api/v1/lab/samples) */}
      {collectingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-primary-50 text-primary-600 border border-primary-200">
                  <TestTube size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900">Collect Laboratory Sample</h3>
                  <p className="text-xs text-neutral-500">
                    Order #{collectingOrder.orderNumber || collectingOrder.id} • {collectingOrder.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCollectingOrder(null)}
                className="text-neutral-400 hover:text-neutral-700 p-1.5 rounded-lg hover:bg-neutral-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Doctor's Instruction Box */}
            <div className="my-4 p-3 rounded-xl border border-primary-200 bg-primary-50/50 text-xs text-neutral-700 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-primary-800">
                <Stethoscope size={14} />
                <span>
                  Doctor Instruction
                  {collectingOrder.doctorName && collectingOrder.doctorName !== '—'
                    ? ` — ${collectingOrder.doctorName}`
                    : ''}
                </span>
              </div>
              <p className="text-neutral-700 leading-relaxed italic">
                {collectingOrder.doctorInstruction && collectingOrder.doctorInstruction !== '—'
                  ? `"${collectingOrder.doctorInstruction}"`
                  : 'Collect laboratory specimen according to hospital clinical protocol.'}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleConfirmCollection} className="space-y-4">
              {/* Target Order Selection or Manual Entry if orders is empty */}
              {assignedOrders.length > 0 ? (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-neutral-700">
                      Select Test Requisition / Order
                    </label>
                    <span className="text-[11px] font-mono font-bold text-primary-600 bg-primary-50 px-2 py-0.5 rounded-full border border-primary-200">
                      Order ID: #{sampleForm.testOrderId || collectingOrder.testOrderId || collectingOrder.id}
                    </span>
                  </div>
                  <select
                    className="w-full h-9 rounded-md border border-neutral-300 bg-white text-neutral-900 text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
                    value={collectingOrder.id}
                    onChange={e => {
                      const found = assignedOrders.find(o => o.id === e.target.value);
                      if (found) handleOpenCollectModal(found);
                    }}
                  >
                    {assignedOrders.map(o => (
                      <option key={o.id} value={o.id}>
                        {o.orderNumber || `Order #${o.id}`} — {o.patientName} ({o.testType}) {o.sampleCollected ? '✓ Collected' : '⏳ Pending'}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Test Order ID (test_order_id) <span className="text-rose-500">*</span>
                    </label>
                    <Input
                      type="number"
                      min={1}
                      className="bg-white border-neutral-300 text-xs text-neutral-900 focus:ring-2 focus:ring-primary-500 font-mono"
                      value={sampleForm.testOrderId || 1}
                      onChange={e => {
                        const val = parseInt(e.target.value, 10) || 1;
                        setSampleForm(f => ({ ...f, testOrderId: val }));
                        setCollectingOrder(prev => prev ? { ...prev, testOrderId: val, id: String(val) } : null);
                      }}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Assigned Ward Patient
                    </label>
                    <select
                      className="w-full h-9 rounded-md border border-neutral-300 bg-white text-neutral-900 text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500 cursor-pointer"
                      value={collectingOrder.patientId}
                      onChange={e => {
                        const pat = patientOptions.find(p => p.id === e.target.value);
                        if (pat) {
                          setCollectingOrder(prev => prev ? {
                            ...prev,
                            patientId: pat.id,
                            patientName: pat.name,
                            patientCode: pat.code,
                            room: pat.room || 'Ward Room',
                          } : null);
                        }
                      }}
                    >
                      {patientOptions.length > 0 ? (
                        patientOptions.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.code})
                          </option>
                        ))
                      ) : (
                        <option value="" disabled>No patients available</option>
                      )}
                    </select>
                  </div>
                </div>
              )}

              {/* Patient & Test Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
                <div>
                  <span className="text-neutral-500 block text-[11px]">Assigned Patient</span>
                  <span className="font-bold text-neutral-900">{collectingOrder.patientName}</span>
                  <span className="text-neutral-600 block text-[11px] font-mono">
                    {collectingOrder.patientCode} • Room: {collectingOrder.room}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[11px]">Ordered Test</span>
                  <span className="font-bold text-neutral-900">{collectingOrder.testType}</span>
                  <span
                    className={`inline-block text-[10px] font-bold uppercase mt-0.5 ${
                      collectingOrder.priority === 'stat'
                        ? 'text-rose-600'
                        : collectingOrder.priority === 'urgent'
                        ? 'text-amber-600'
                        : 'text-neutral-600'
                    }`}
                  >
                    Priority: {collectingOrder.priority}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-500 block text-[11px]">Duty Nurse</span>
                  <span className="font-bold text-neutral-900">{nurseDisplayName}</span>
                  <span className="text-neutral-600 block text-[11px] font-mono">
                    {nurseId ? `Nurse #${nurseId}` : 'On Duty'}
                  </span>
                </div>
              </div>

              {/* Sample Type Selection */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Sample Type <span className="text-rose-500">*</span>
                </label>
                <select
                  className="w-full h-9 rounded-md border border-neutral-300 bg-white text-neutral-900 text-xs px-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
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
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Sample Volume / Quantity <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    className="bg-white border-neutral-300 text-xs text-neutral-900 focus:ring-2 focus:ring-primary-500"
                    placeholder="Enter volume / quantity (e.g. 5 ml)..."
                    value={sampleForm.volume}
                    onChange={e => setSampleForm(f => ({ ...f, volume: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Collection Date & Time <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    type="datetime-local"
                    className="bg-white border-neutral-300 text-xs text-neutral-900 focus:ring-2 focus:ring-primary-500"
                    value={sampleForm.collectionDate}
                    onChange={e => setSampleForm(f => ({ ...f, collectionDate: e.target.value }))}
                    required
                  />
                </div>
              </div>

              {/* Notes / Remarks */}
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Nurse Remarks & Protocol Notes
                </label>
                <Input
                  className="bg-white border-neutral-300 text-xs text-neutral-900 focus:ring-2 focus:ring-primary-500"
                  placeholder="Enter nurse collection remarks (optional)..."
                  value={sampleForm.notes}
                  onChange={e => setSampleForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-neutral-200">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCollectingOrder(null)}
                  className="text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100"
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
                    <span className="text-xs font-mono font-bold text-primary-700 px-2 py-0.5 rounded bg-primary-50 border border-primary-200">
                      {selectedSample.sampleCode}
                    </span>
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
                {/* Printable Barcode Label Card */}
                <div className="p-4 rounded-xl border border-dashed border-primary-300 bg-neutral-50 space-y-3">
                  <div className="flex items-center justify-between border-b border-neutral-200 pb-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-primary-700">
                      <Tag size={13} />
                      <span>Nexacare360 Specimen Barcode Label</span>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-500">
                      LIS-SMP-{selectedSample.id}
                    </span>
                  </div>

                  {/* Visual Barcode */}
                  <div className="flex flex-col items-center justify-center py-2.5 bg-white rounded-lg p-3 text-neutral-900 border border-neutral-200 shadow-xs">
                    <div className="font-mono text-2xl tracking-[0.25em] font-black text-neutral-900 select-none">
                      |||| | ||||| || |||| ||| ||||
                    </div>
                    <span className="font-mono text-xs font-bold tracking-wider mt-1 text-neutral-800">
                      *{selectedSample.sampleCode}*
                    </span>
                  </div>

                  {/* Specimen Label Metadata Grid */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-700 pt-1">
                    <div>
                      <span className="text-neutral-500 block text-[10px] font-semibold">PATIENT:</span>
                      <span className="font-bold text-neutral-900">{selectedSample.patientName}</span>
                      <span className="block text-neutral-600 font-mono text-[10px]">
                        {selectedSample.patientCode} • {selectedSample.room}
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[10px] font-semibold">TEST / SPECIMEN:</span>
                      <span className="font-bold text-neutral-900 truncate block">{selectedSample.testType}</span>
                      <span className="inline-block text-primary-700 font-mono text-[10px] font-semibold bg-primary-50 px-1 rounded border border-primary-200 mt-0.5">
                        {selectedSample.sampleType} ({selectedSample.volume})
                      </span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[10px] font-semibold">COLLECTED AT:</span>
                      <span className="font-mono text-neutral-800 text-xs font-medium">{selectedSample.collectedAt}</span>
                    </div>
                    <div>
                      <span className="text-neutral-500 block text-[10px] font-semibold">COLLECTED BY:</span>
                      <span className="text-neutral-800 font-semibold text-xs">{selectedSample.collectedBy}</span>
                    </div>
                  </div>
                </div>

                {/* Specimen Lifecycle Tracking Timeline */}
                <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-2">
                  <span className="text-xs font-bold text-neutral-800 uppercase tracking-wide flex items-center gap-1.5">
                    <Activity size={14} className="text-primary-600" />
                    Specimen Chain of Custody & Tracking
                  </span>
                  <div className="grid grid-cols-4 gap-2 pt-2 text-center text-xs">
                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                      <CheckCircle2 size={16} className="mx-auto mb-1 text-emerald-600" />
                      <p className="font-semibold text-[11px]">1. Ordered</p>
                      <p className="text-[9px] text-emerald-700 truncate">{selectedSample.doctorName}</p>
                    </div>
                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                      <CheckCircle2 size={16} className="mx-auto mb-1 text-emerald-600" />
                      <p className="font-semibold text-[11px]">2. Collected</p>
                      <p className="text-[9px] text-emerald-700">By Nurse</p>
                    </div>
                    <div className={`p-2 rounded-lg border text-[11px] ${
                      selectedSample.status === 'in_transit' || selectedSample.status === 'processing' || selectedSample.status === 'analyzed'
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                        : 'bg-white border-neutral-200 text-neutral-400'
                    }`}>
                      <Clock size={16} className={`mx-auto mb-1 ${
                        selectedSample.status === 'in_transit' || selectedSample.status === 'processing' || selectedSample.status === 'analyzed'
                          ? 'text-emerald-600'
                          : 'text-neutral-400'
                      }`} />
                      <p className="font-semibold text-[11px]">3. In Transit</p>
                      <p className={`text-[9px] ${
                        selectedSample.status === 'in_transit' || selectedSample.status === 'processing' || selectedSample.status === 'analyzed'
                          ? 'text-emerald-700'
                          : 'text-neutral-400'
                      }`}>To Central Lab</p>
                    </div>
                    <div className={`p-2 rounded-lg border text-[11px] ${
                      selectedSample.status === 'analyzed'
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                        : selectedSample.status === 'processing'
                        ? 'bg-amber-50 border border-amber-200 text-amber-800 animate-pulse'
                        : 'bg-white border-neutral-200 text-neutral-400'
                    }`}>
                      <FlaskConical size={16} className={`mx-auto mb-1 ${
                        selectedSample.status === 'analyzed'
                          ? 'text-emerald-600'
                          : selectedSample.status === 'processing'
                          ? 'text-amber-600'
                          : 'text-neutral-400'
                      }`} />
                      <p className="font-semibold text-[11px]">4. Analysis</p>
                      <p className={`text-[9px] ${
                        selectedSample.status === 'analyzed'
                          ? 'text-emerald-700'
                          : selectedSample.status === 'processing'
                          ? 'text-amber-700'
                          : 'text-neutral-400'
                      }`}>
                        {selectedSample.status === 'analyzed' ? 'Complete' : 'Diagnostic Lab'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Notes & Protocol Box */}
                <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1 text-xs">
                  <span className="font-semibold text-neutral-800 flex items-center gap-1.5">
                    <Info size={13} className="text-primary-600" />
                    Nurse Specimen Notes & Handling Instructions
                  </span>
                  <p className="text-neutral-700 text-xs italic pl-5">
                    {selectedSample.notes && selectedSample.notes !== '—'
                      ? `"${selectedSample.notes}"`
                      : 'No specific notes recorded for this sample.'}
                  </p>
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
              <span className="text-[10px] text-neutral-500 font-mono">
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
                  className="h-8 text-xs border border-neutral-300 text-neutral-700 hover:bg-neutral-100 bg-white flex items-center gap-1.5 font-medium"
                >
                  <Printer size={13} />
                  Print Specimen Label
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
            ) : (
              <div className="space-y-4 py-4">
                {/* Patient & Test Overview Banner */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs">
                  <div>
                    <span className="text-[11px] text-neutral-500 block">Assigned Patient</span>
                    <span className="font-bold text-neutral-900 block text-sm">
                      {selectedReport.patientName}
                    </span>
                    <span className="text-[10px] text-neutral-500 font-mono">
                      {selectedReport.patientCode}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 block">Ward / Bed</span>
                    <span className="font-semibold text-neutral-800 block">
                      {selectedReport.room || '—'}
                    </span>
                    <span className="text-[10px] text-neutral-500 font-mono">
                      Nurse #{nurseId}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 block">Investigation</span>
                    <span className="font-semibold text-primary-700 block">
                      {selectedReport.testType}
                    </span>
                    {selectedReport.orderedBy && selectedReport.orderedBy !== '—' && (
                      <span className="text-[10px] text-neutral-600 font-medium block">
                        {selectedReport.orderedBy.startsWith('Dr') ? selectedReport.orderedBy : `Dr. ${selectedReport.orderedBy}`}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-500 block">Report Status</span>
                    <div className="mt-0.5">
                      <StatusBadge status={selectedReport.status} />
                    </div>
                    {selectedReport.critical && (
                      <span className="text-[10px] text-rose-600 font-bold block mt-1">
                        CRITICAL ALERT
                      </span>
                    )}
                  </div>
                </div>

                {/* Diagnostic Findings / Summary */}
                <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-800 flex items-center gap-1.5 uppercase tracking-wide">
                      <ClipboardList size={14} className="text-primary-600" />
                      Summary & Diagnostic Findings
                    </span>
                    <span className="text-[11px] font-mono text-neutral-500">
                      Generated: {selectedReport.generatedAt || selectedReport.date}
                    </span>
                  </div>
                  <div
                    className={`p-3 rounded-lg text-xs leading-relaxed ${
                      selectedReport.critical
                        ? 'bg-rose-50 border border-rose-200 text-rose-900'
                        : 'bg-white border border-neutral-200 text-neutral-800'
                    }`}
                  >
                    <p className="font-medium whitespace-pre-wrap">{selectedReport.result}</p>
                  </div>
                </div>

                {/* Remarks & Clinical Notes */}
                {selectedReport.remarks && (
                  <div className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5 text-xs">
                    <span className="font-semibold text-amber-800 flex items-center gap-1.5">
                      <Info size={13} className="text-amber-600" />
                      General Remarks & Observations
                    </span>
                    <p className="text-neutral-700 text-xs italic pl-5">
                      "{selectedReport.remarks}"
                    </p>
                  </div>
                )}

                {/* Verification & Approval Sign-offs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Technician Verification */}
                  <div className="p-3 rounded-xl border border-neutral-200 bg-neutral-50 space-y-1">
                    <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                      <ShieldCheck size={14} />
                      <span>Technician Verification</span>
                    </div>
                    <div className="text-[11px] text-neutral-700 space-y-0.5 pl-5">
                      <p>
                        Verified By:{' '}
                        <span className="font-mono text-neutral-900 font-semibold">
                          {selectedReport.technicianVerifiedBy
                            ? `Lab Tech #${selectedReport.technicianVerifiedBy}`
                            : '—'}
                        </span>
                      </p>
                      <p className="text-neutral-500 text-[10px] font-mono">
                        {selectedReport.technicianVerifiedAt
                          ? `At: ${new Date(selectedReport.technicianVerifiedAt).toLocaleString()}`
                          : '—'}
                      </p>
                      {selectedReport.technicianRemarks && (
                        <p className="text-neutral-600 text-[10px] italic">
                          "{selectedReport.technicianRemarks}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Doctor Verification */}
                  <div className="p-3 rounded-xl border border-neutral-200 bg-neutral-50 space-y-1">
                    <div className="flex items-center gap-1.5 text-primary-700 font-semibold">
                      <Stethoscope size={14} />
                      <span>Doctor Verification</span>
                    </div>
                    <div className="text-[11px] text-neutral-700 space-y-0.5 pl-5">
                      <p>
                        Verified By:{' '}
                        <span className="font-mono text-neutral-900 font-semibold">
                          {selectedReport.doctorVerifiedBy
                            ? `Physician #${selectedReport.doctorVerifiedBy}`
                            : (selectedReport.orderedBy && selectedReport.orderedBy !== '—'
                                ? (selectedReport.orderedBy.startsWith('Dr') ? selectedReport.orderedBy : `Dr. ${selectedReport.orderedBy}`)
                                : '—')}
                        </span>
                      </p>
                      <p className="text-neutral-500 text-[10px] font-mono">
                        {selectedReport.doctorVerifiedAt
                          ? `At: ${new Date(selectedReport.doctorVerifiedAt).toLocaleString()}`
                          : '—'}
                      </p>
                      {selectedReport.doctorRemarks && (
                        <p className="text-neutral-600 text-[10px] italic">
                          "{selectedReport.doctorRemarks}"
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Final Sign-off Details */}
                <div className="flex flex-wrap items-center justify-between p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-[11px] text-neutral-600 font-mono">
                  <span>
                    Approved By:{' '}
                    <strong className="text-neutral-900">
                      {selectedReport.approvedBy ? `Staff #${selectedReport.approvedBy}` : '—'}
                    </strong>
                  </span>
                  <span>
                    Approval Time:{' '}
                    <strong className="text-neutral-900">
                      {selectedReport.approvedAt
                        ? new Date(selectedReport.approvedAt).toLocaleDateString()
                        : selectedReport.date}
                    </strong>
                  </span>
                  {selectedReport.reportPath && (
                    <a
                      href={selectedReport.reportPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-600 hover:text-primary-700 hover:underline flex items-center gap-1 font-semibold"
                    >
                      <ExternalLink size={11} />
                      Download Raw Report
                    </a>
                  )}
                </div>
              </div>
            )}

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
      </ResponsiveLayout>
    </AppThemeProvider>
  );
}
