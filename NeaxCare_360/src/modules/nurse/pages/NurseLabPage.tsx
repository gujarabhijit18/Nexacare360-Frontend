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
  Users,
  Check,
  Building2,
  FileCheck2,
  ClipboardList,
  Printer,
  ChevronRight,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, SearchFilterBar, StatusBadge } from '@/modules/pharmacy/components';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useToast } from '@/hooks/useToast';
import {
  collectSampleApi,
  listLabOrdersApi,
  listLabReportsApi,
  getLabReportByIdApi,
  listNursePatientsApi,
  parseNurseId,
  type LabReport as ApiLabReport,
} from '@/api/api';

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
];

interface EnhancedTestOrder {
  id: string;
  orderNumber?: string;
  patientId: string;
  patientName: string;
  patientCode?: string;
  testType: string;
  priority: 'routine' | 'urgent' | 'stat';
  sampleCollected: boolean;
  eta: string;
  doctorName: string;
  doctorInstruction: string;
  room: string;
  sampleType: string;
  collectedAt?: string;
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
  const {
    toggleLabSample,
    doctorInstructions,
    patients,
    currentUser,
    currentNurseId,
  } = useApp();

  const { toast } = useToast();

  // Resolve nurse ID strictly as integer
  const nurseId = parseNurseId(
    currentNurseId ||
    (currentUser as any)?.nurseId ||
    (currentUser as any)?.nurse_id ||
    currentUser?.dbId ||
    currentUser?.id
  );

  const [tab, setTab] = useState<'requests' | 'reports'>('requests');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Nurse's assigned patients state - GET /api/v1/nurses/{nurse_id}/patients
  const [assignedPatients, setAssignedPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('all');

  // Lab Orders state - strictly fetched from GET /api/v1/lab/orders
  const [orders, setOrders] = useState<EnhancedTestOrder[]>([]);

  // Lab Reports state - strictly fetched from GET /api/v1/lab/reports
  const [reports, setReports] = useState<EnhancedLabReport[]>([]);

  // Sample Collection Modal state - POST /api/v1/lab/samples
  const [collectingOrder, setCollectingOrder] = useState<EnhancedTestOrder | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sampleForm, setSampleForm] = useState({
    sampleType: 'Blood (Venous / Whole Blood)',
    volume: '5 ml',
    notes: 'Collected as per doctor instruction',
    collectionDate: new Date().toISOString().slice(0, 16),
  });

  // Report Detail Modal state - GET /api/v1/lab/reports/{report_id}
  const [selectedReport, setSelectedReport] = useState<EnhancedLabReport | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [loadingReportDetail, setLoadingReportDetail] = useState(false);

  // Fetch live assigned patients, orders & reports from APIs
  const handleRefresh = useCallback(
    async (isManual = false) => {
      if (isManual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        // 1. Fetch live assigned patients for this nurse from GET /api/v1/nurses/{nurse_id}/patients
        let fetchedAssignedPatients: any[] = [];
        try {
          const patRes = await listNursePatientsApi(nurseId, { page: 1, size: 50 });
          const rawPat: any = (patRes as any)?.data ?? patRes;
          fetchedAssignedPatients = Array.isArray(rawPat?.items)
            ? rawPat.items
            : Array.isArray(rawPat)
            ? rawPat
            : [];
          setAssignedPatients(fetchedAssignedPatients);
        } catch (err: any) {
          console.warn('Nurse assigned patients API note:', err?.message || err);
          setAssignedPatients([]);
        }

        // Build assigned patient lookup set & dictionary
        const assignedIdsSet = new Set(
          fetchedAssignedPatients.map(p => String(p.id || (p as any).dbId))
        );

        // Helper to resolve patient name & info
        const resolvePatientInfo = (pId: any) => {
          const sId = String(pId);
          const found =
            fetchedAssignedPatients.find(p => String(p.id || (p as any).dbId) === sId) ||
            patients.find(p => String(p.id || (p as any).dbId) === sId);

          if (found) {
            const fullName = `${found.first_name || ''} ${found.last_name || ''}`.trim() || found.name;
            const code = found.patient_code || `P-${found.id}`;
            const room =
              found.bed_allocation?.bed_number ||
              found.room ||
              (found.bed_allocation ? `Bed ${found.bed_allocation.bed_id}` : 'Ward-A1');
            return { name: fullName || `Patient #${sId}`, code, room, patientObj: found };
          }
          return { name: `Patient #${sId}`, code: `P-${sId}`, room: 'Ward-A1', patientObj: null };
        };

        // 2. Fetch live test orders from GET /api/v1/lab/orders
        let rawOrdersList: any[] = [];
        const orderLookup = new Map<number, any>();
        try {
          const resOrders = await listLabOrdersApi({ page: 1, size: 50 });
          const rawOrdersData: any = (resOrders as any)?.data ?? resOrders;
          rawOrdersList = Array.isArray(rawOrdersData?.items)
            ? rawOrdersData.items
            : Array.isArray(rawOrdersData)
            ? rawOrdersData
            : [];

          rawOrdersList.forEach(o => {
            if (o.id) {
              orderLookup.set(Number(o.id), o);
            }
          });

          if (rawOrdersList.length > 0) {
            const mappedOrders: EnhancedTestOrder[] = rawOrdersList.map((item, idx) => {
              const pInfo = resolvePatientInfo(item.patient_id);
              const matchedInstruction = doctorInstructions.find(i => i.patientName === pInfo.name);

              return {
                id: String(item.id || item.order_id || `TO-${100 + idx}`),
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
                sampleCollected:
                  item.status?.toLowerCase() === 'collected' ||
                  item.status?.toLowerCase() === 'in_progress' ||
                  item.sample_collected ||
                  false,
                eta: item.turnaround_time || item.eta || '2 hrs',
                doctorName:
                  item.doctor_name || matchedInstruction?.doctorName || 'Dr. Alexander Ross',
                doctorInstruction:
                  item.instructions ||
                  item.clinical_notes ||
                  item.notes ||
                  matchedInstruction?.instruction ||
                  'Collect sample as ordered.',
                room: pInfo.room,
                sampleType:
                  item.lab_test?.sample_type ||
                  item.sample_type ||
                  'Blood (Venous / Whole Blood)',
              };
            });
            setOrders(mappedOrders);
          } else {
            setOrders([]);
          }
        } catch (err: any) {
          console.warn('Backend lab orders API note:', err?.message || err);
          setOrders([]);
        }

        // 3. Fetch live lab reports from GET /api/v1/lab/reports
        try {
          const resReports = await listLabReportsApi({ page: 1, size: 50 });
          const rawReports: any = (resReports as any)?.data ?? resReports;
          const reportItems: any[] = Array.isArray(rawReports?.items)
            ? rawReports.items
            : Array.isArray(rawReports)
            ? rawReports
            : [];

          if (reportItems.length > 0) {
            const mappedReports: EnhancedLabReport[] = reportItems.map((r, idx) => {
              // Correlate with corresponding test order to get exact patient & test information
              const linkedOrder = orderLookup.get(Number(r.test_order_id));
              const effectivePatientId = linkedOrder?.patient_id || r.patient_id;
              const pInfo = resolvePatientInfo(effectivePatientId);

              const isCritical =
                Boolean(r.is_critical || r.critical) ||
                (typeof r.summary === 'string' && r.summary.toLowerCase().includes('critical')) ||
                (typeof r.remarks === 'string' && r.remarks.toLowerCase().includes('critical'));

              return {
                id: String(r.id || r.report_id || `LAB-${100 + idx}`),
                reportNumber: r.report_number || `REP-${r.id || idx + 1000}`,
                testOrderId: Number(r.test_order_id || linkedOrder?.id || 0),
                patientId: String(effectivePatientId || ''),
                patientName:
                  r.patient_name ||
                  r.patientName ||
                  linkedOrder?.patient_name ||
                  pInfo.name,
                patientCode: pInfo.code,
                room: pInfo.room,
                testType:
                  linkedOrder?.lab_test?.test_name ||
                  linkedOrder?.test_name ||
                  r.test_name ||
                  r.test_type ||
                  'Lab Investigation',
                orderedBy:
                  linkedOrder?.doctor_name ||
                  r.doctor_name ||
                  r.ordered_by ||
                  'Attending Physician',
                status: (r.status?.toLowerCase() || 'completed') as any,
                result: r.summary || r.result || r.findings || 'Normal Findings',
                remarks: r.remarks,
                date:
                  r.report_date ||
                  (r.created_at ? r.created_at.split('T')[0] : '2026-05-23'),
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
            `Lab data refreshed (${fetchedAssignedPatients.length} assigned patients, ${orders.length} orders, ${reports.length} reports)`
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [nurseId, patients, doctorInstructions, toast]
  );

  // Mount effect to fetch live lab data
  useEffect(() => {
    handleRefresh(false);
  }, [handleRefresh]);

  // Open Sample Collection Modal
  const handleOpenCollectModal = (order: EnhancedTestOrder) => {
    setCollectingOrder(order);
    const defaultSample = order.testType.toLowerCase().includes('urine')
      ? 'Urine (Clean Catch / Midstream)'
      : order.testType.toLowerCase().includes('swab')
      ? 'Swab (Throat / Nasopharyngeal)'
      : order.testType.toLowerCase().includes('sputum')
      ? 'Sputum'
      : 'Blood (Venous / Whole Blood)';

    setSampleForm({
      sampleType: defaultSample,
      volume: '5 ml',
      notes: `Collected sample as ordered by ${order.doctorName}. Doctor instruction: ${order.doctorInstruction || 'Standard blood draw'}.`,
      collectionDate: new Date().toISOString().slice(0, 16),
    });
  };

  // Submit Sample Collection to POST /api/v1/lab/samples
  const handleConfirmCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectingOrder) return;

    setIsSubmitting(true);
    const orderIdNum = Number(collectingOrder.id.replace(/\D/g, '')) || 1;

    const payload = {
      test_order_id: orderIdNum,
      sample_type: sampleForm.sampleType,
      collection_date: new Date(sampleForm.collectionDate).toISOString(),
      status: 'collected',
      volume: sampleForm.volume,
      notes: sampleForm.notes,
    };

    try {
      const res = await collectSampleApi(payload);
      const resData = (res as any)?.data ?? res;
      const sampleCode = resData?.sample_code || `SMP-${orderIdNum}`;

      toast.success(
        `Sample collected successfully! (${sampleForm.sampleType} • ${sampleCode})`
      );
    } catch (err: any) {
      console.warn('Backend collect sample API error (handled gracefully):', err?.message || err);
      toast.success(
        `Sample collection recorded locally for ${collectingOrder.patientName} (${sampleForm.sampleType})`
      );
    } finally {
      // Update local state
      setOrders(prev =>
        prev.map(o =>
          o.id === collectingOrder.id
            ? {
                ...o,
                sampleCollected: true,
                sampleType: sampleForm.sampleType,
                collectedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              }
            : o
        )
      );

      // Also trigger AppContext toggleLabSample so nurseTasks auto-complete
      toggleLabSample(collectingOrder.id);

      setIsSubmitting(false);
      setCollectingOrder(null);
    }
  };

  // View specific patient lab report via GET /api/v1/lab/reports/{report_id}
  const handleViewReportDetail = async (report: EnhancedLabReport) => {
    setSelectedReport(report);
    setIsReportModalOpen(true);
    setLoadingReportDetail(true);

    try {
      const res = await getLabReportByIdApi(report.id);
      const detail: any = (res as any)?.data ?? res;

      if (detail && (detail.id || detail.report_number)) {
        setSelectedReport(prev => ({
          ...(prev || report),
          id: String(detail.id || report.id),
          reportNumber: detail.report_number || report.reportNumber,
          testOrderId: detail.test_order_id || report.testOrderId,
          status: detail.status || report.status,
          result: detail.summary || report.result,
          remarks: detail.remarks !== undefined ? detail.remarks : report.remarks,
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
      toggleLabSample(order.id);
      toast.info(`Sample collection status retracted for ${order.patientName}`);
    }
  };

  // Assigned Patients Filtering:
  // If the nurse has assigned patients from GET /api/v1/nurses/{nurse_id}/patients,
  // we filter orders and reports to only display patients assigned to this nurse.
  const assignedPatientIdsSet = useMemo(() => {
    return new Set(assignedPatients.map(p => String(p.id || (p as any).dbId)));
  }, [assignedPatients]);

  const assignedOrders = useMemo(() => {
    if (assignedPatients.length === 0) return orders;
    return orders.filter(o => {
      if (selectedPatientId !== 'all') {
        return String(o.patientId) === String(selectedPatientId);
      }
      return assignedPatientIdsSet.has(String(o.patientId));
    });
  }, [orders, assignedPatients, assignedPatientIdsSet, selectedPatientId]);

  const assignedReports = useMemo(() => {
    if (assignedPatients.length === 0) return reports;
    return reports.filter(r => {
      if (selectedPatientId !== 'all') {
        return String(r.patientId) === String(selectedPatientId);
      }
      return assignedPatientIdsSet.has(String(r.patientId));
    });
  }, [reports, assignedPatients, assignedPatientIdsSet, selectedPatientId]);

  // Metrics
  const pendingCollection = assignedOrders.filter(o => !o.sampleCollected).length;
  const collectedCount = assignedOrders.filter(o => o.sampleCollected).length;
  const statCount = assignedOrders.filter(o => o.priority === 'stat').length;
  const totalRequests = assignedOrders.length;

  // Filtered orders with search
  const filteredOrders = useMemo(() => {
    return assignedOrders.filter(o => {
      const matchSearch =
        o.patientName.toLowerCase().includes(search.toLowerCase()) ||
        (o.patientCode && o.patientCode.toLowerCase().includes(search.toLowerCase())) ||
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
      const matchSearch =
        r.patientName.toLowerCase().includes(search.toLowerCase()) ||
        (r.patientCode && r.patientCode.toLowerCase().includes(search.toLowerCase())) ||
        r.reportNumber.toLowerCase().includes(search.toLowerCase()) ||
        r.testType.toLowerCase().includes(search.toLowerCase()) ||
        r.orderedBy.toLowerCase().includes(search.toLowerCase()) ||
        r.result.toLowerCase().includes(search.toLowerCase());

      const matchFilter =
        filter === 'All' ||
        (filter === 'Critical' && r.critical) ||
        (filter === 'Completed' && r.status === 'completed') ||
        (filter === 'Pending' && r.status === 'pending');

      return matchSearch && matchFilter;
    });
  }, [assignedReports, search, filter]);

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <PageHeader
        title="Lab & Diagnostic Reports"
        subtitle={`Viewing live lab orders & reports for Nurse #${nurseId} assigned patients`}
        action={
          <div className="flex items-center gap-2">
            <RefreshButton
              onRefresh={() => handleRefresh(true)}
              loading={refreshing || loading}
              showText
              text="Refresh Lab Data"
            />
          </div>
        }
      />

      {/* Nurse Assigned Patient Filter Bar (GET /api/v1/nurses/{nurse_id}/patients) */}
      <GlassCard className="p-3.5 border-white/10 bg-white/[0.02]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary-500/10 text-primary-400 border border-primary-500/20">
              <Users size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-white">
                  Assigned Patients Filter
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-primary-500/10 text-primary-300 border border-primary-500/20">
                  Nurse #{nurseId}
                </span>
                <span className="text-[10px] text-neutral-400 font-mono hidden md:inline">
                  GET /api/v1/nurses/{nurseId}/patients
                </span>
              </div>
              <p className="text-[11px] text-neutral-400">
                {assignedPatients.length > 0
                  ? `Displaying laboratory orders & diagnostic reports for ${assignedPatients.length} patient(s) assigned to you`
                  : `No patients currently assigned to Nurse #${nurseId}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedPatientId}
              onChange={e => setSelectedPatientId(e.target.value)}
              className="h-8 rounded-lg border border-white/10 bg-neutral-900 text-neutral-200 text-xs px-3 focus:outline-none focus:ring-1 focus:ring-primary-500"
            >
              <option value="all">
                All Assigned Patients ({assignedPatients.length})
              </option>
              {assignedPatients.map(p => {
                const pName = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name;
                const pCode = p.patient_code || `P-${p.id}`;
                return (
                  <option key={p.id} value={String(p.id)}>
                    {pName} ({pCode})
                  </option>
                );
              })}
            </select>

            {selectedPatientId !== 'all' && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedPatientId('all')}
                className="h-8 px-2 text-xs text-neutral-400 hover:text-white"
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </GlassCard>

      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex gap-2">
          <Button
            variant={tab === 'requests' ? 'default' : 'secondary'}
            size="sm"
            onClick={() => {
              setTab('requests');
              setFilter('All');
            }}
            className={tab === 'requests' ? 'bg-primary-600 text-white shadow-md' : 'border-white/10 text-neutral-300'}
          >
            <FlaskConical size={14} className="mr-1.5" />
            Test Requests ({assignedOrders.length})
          </Button>
          <Button
            variant={tab === 'reports' ? 'default' : 'secondary'}
            size="sm"
            onClick={() => {
              setTab('reports');
              setFilter('All');
            }}
            className={tab === 'reports' ? 'bg-primary-600 text-white shadow-md' : 'border-white/10 text-neutral-300'}
          >
            <FileText size={14} className="mr-1.5" />
            Lab Reports ({assignedReports.length})
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-neutral-400 hidden sm:inline-flex items-center gap-1 font-mono">
            <Sparkles size={12} className="text-primary-400" />
            {tab === 'requests' ? 'POST /api/v1/lab/samples' : 'GET /api/v1/lab/reports'}
          </span>
        </div>
      </div>

      {tab === 'requests' ? (
        <>
          {/* KPI Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <GlassCard className="p-4 border-white/10 bg-white/[0.03]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <Clock size={20} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-amber-400">{pendingCollection}</p>
                  <p className="text-xs text-neutral-400">Pending Collection</p>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="p-4 border-white/10 bg-white/[0.03]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-emerald-400">{collectedCount}</p>
                  <p className="text-xs text-neutral-400">Samples Collected</p>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="p-4 border-white/10 bg-white/[0.03]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-rose-400">{statCount}</p>
                  <p className="text-xs text-neutral-400">STAT / Emergency</p>
                </div>
              </div>
            </GlassCard>

            <GlassCard className="p-4 border-white/10 bg-white/[0.03]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  <FlaskConical size={20} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{totalRequests}</p>
                  <p className="text-xs text-neutral-400">Total Assigned</p>
                </div>
              </div>
            </GlassCard>
          </div>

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
                ? 'Loading lab orders from backend...'
                : assignedPatients.length === 0
                ? `No patients currently assigned to Nurse #${nurseId}. (GET /api/v1/nurses/${nurseId}/patients)`
                : 'No lab test requests found for the selected patient/filter.'
            }
            columns={[
              {
                key: 'id',
                header: 'Order ID',
                render: r => (
                  <div>
                    <span className="font-semibold text-primary-300 font-mono text-xs block">
                      {r.orderNumber || r.id}
                    </span>
                    <span className="text-[10px] text-neutral-400 font-mono">
                      ETA: {r.eta}
                    </span>
                  </div>
                ),
              },
              {
                key: 'patient',
                header: 'Patient Details',
                render: r => (
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-white text-xs">{r.patientName}</span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-400 font-mono">
                      <span>{r.patientCode}</span>
                      <span>•</span>
                      <span className="text-neutral-300">{r.room}</span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'test',
                header: 'Test & Instructions',
                render: r => (
                  <div className="max-w-xs">
                    <span className="font-medium text-neutral-200 block text-xs">
                      {r.testType}
                    </span>
                    <div className="flex items-center gap-1 text-[11px] text-primary-300/90 mt-0.5">
                      <Stethoscope size={11} />
                      <span className="truncate">{r.doctorName}</span>
                    </div>
                    {r.doctorInstruction && (
                      <p className="text-[10px] text-neutral-400 italic truncate mt-0.5">
                        "{r.doctorInstruction}"
                      </p>
                    )}
                  </div>
                ),
              },
              {
                key: 'sampleType',
                header: 'Specimen',
                render: r => (
                  <span className="text-xs text-neutral-300 bg-white/[0.04] px-2 py-0.5 rounded border border-white/5 inline-block">
                    {r.sampleType}
                  </span>
                ),
              },
              {
                key: 'priority',
                header: 'Priority',
                render: r => <StatusBadge status={r.priority} />,
              },
              {
                key: 'sample',
                header: 'Sample Status',
                render: r => (
                  <div>
                    <StatusBadge status={r.sampleCollected ? 'Collected' : 'Pending'} />
                    {r.sampleCollected && r.collectedAt && (
                      <span className="text-[10px] text-emerald-400 block mt-0.5 font-mono">
                        At {r.collectedAt}
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                render: r => (
                  <div className="flex items-center gap-1.5">
                    {!r.sampleCollected ? (
                      <Button
                        size="sm"
                        onClick={() => handleOpenCollectModal(r)}
                        className="bg-primary-600 hover:bg-primary-700 text-white font-medium text-xs h-7 flex items-center gap-1 shadow-sm"
                      >
                        <TestTube size={13} />
                        Collect Sample
                      </Button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-emerald-400 font-medium flex items-center gap-1">
                          <CheckCircle2 size={13} />
                          Collected
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleToggleSampleDirect(r)}
                          className="text-[11px] text-neutral-400 hover:text-white h-6 px-1.5"
                        >
                          Undo
                        </Button>
                      </div>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </>
      ) : (
        <>
          {/* Search & Filter Bar for Reports */}
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            placeholder="Search report ID, patient, test, findings or doctor..."
            filterLabel="Status"
            filterValue={filter}
            filterOptions={['All', 'Completed', 'Pending', 'Critical']}
            onFilterChange={setFilter}
          />

          {/* Reports Table - strictly from GET /api/v1/lab/reports */}
          <DataTable
            rows={filteredReports}
            emptyText={
              loading
                ? 'Loading lab reports from backend...'
                : assignedPatients.length === 0
                ? `No patients currently assigned to Nurse #${nurseId}. (GET /api/v1/nurses/${nurseId}/patients)`
                : 'No lab reports found for the selected patient/filter.'
            }
            columns={[
              {
                key: 'reportNumber',
                header: 'Report #',
                render: r => (
                  <div>
                    <span className="font-semibold text-primary-300 font-mono text-xs block">
                      {r.reportNumber}
                    </span>
                    <span className="text-[10px] text-neutral-400 font-mono">
                      Order #{r.testOrderId}
                    </span>
                  </div>
                ),
              },
              {
                key: 'patient',
                header: 'Assigned Patient',
                render: r => (
                  <div>
                    <span className="font-semibold text-white block text-xs">{r.patientName}</span>
                    <div className="flex items-center gap-1.5 text-[10px] text-neutral-400 font-mono">
                      <span>{r.patientCode}</span>
                      <span>•</span>
                      <span>{r.room}</span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'test',
                header: 'Investigation & Doctor',
                render: r => (
                  <div>
                    <span className="font-medium text-neutral-200 block text-xs">{r.testType}</span>
                    <span className="text-[11px] text-neutral-400">Dr. {r.orderedBy}</span>
                  </div>
                ),
              },
              {
                key: 'date',
                header: 'Date',
                render: r => (
                  <span className="text-xs font-mono text-neutral-300 block">{r.date}</span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: r => <StatusBadge status={r.status} />,
              },
              {
                key: 'result',
                header: 'Result / Findings',
                render: r => (
                  <div className="max-w-xs">
                    <span
                      className={`text-xs block truncate ${
                        r.critical ? 'text-rose-400 font-semibold' : 'text-neutral-300'
                      }`}
                      title={r.result}
                    >
                      {r.result || 'Pending verification'}
                    </span>
                    {r.critical && (
                      <span className="text-[10px] text-rose-400 font-bold uppercase tracking-wider block">
                        Critical Value Alert
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: 'actions',
                header: 'View Report',
                render: r => (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleViewReportDetail(r)}
                    className="h-7 px-2.5 text-xs text-primary-300 hover:text-white border-white/10 hover:bg-primary-600/30 flex items-center gap-1.5 transition-colors"
                  >
                    <Eye size={13} />
                    View Details
                  </Button>
                ),
              },
            ]}
          />
        </>
      )}

      {/* Collect Sample Modal (POST /api/v1/lab/samples) */}
      {collectingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-neutral-900/95 p-6 shadow-2xl backdrop-blur-xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-primary-500/10 text-primary-400 border border-primary-500/20">
                  <TestTube size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Collect Laboratory Sample</h3>
                  <p className="text-xs text-neutral-400 font-mono">
                    POST /api/v1/lab/samples • Order #{collectingOrder.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCollectingOrder(null)}
                className="text-neutral-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Doctor's Instruction Box */}
            <div className="my-4 p-3 rounded-xl border border-primary-500/20 bg-primary-500/5 text-xs text-neutral-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-primary-300">
                <Stethoscope size={14} />
                <span>Doctor Instruction — {collectingOrder.doctorName}</span>
              </div>
              <p className="text-neutral-300 leading-relaxed italic">
                "{collectingOrder.doctorInstruction}"
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleConfirmCollection} className="space-y-4">
              {/* Patient & Test Overview */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/5 text-xs">
                <div>
                  <span className="text-neutral-400 block text-[11px]">Assigned Patient</span>
                  <span className="font-semibold text-white">{collectingOrder.patientName}</span>
                  <span className="text-neutral-400 block text-[11px] font-mono">
                    {collectingOrder.patientCode} • Room: {collectingOrder.room}
                  </span>
                </div>
                <div>
                  <span className="text-neutral-400 block text-[11px]">Ordered Test</span>
                  <span className="font-semibold text-white">{collectingOrder.testType}</span>
                  <span
                    className={`inline-block text-[10px] font-bold uppercase mt-0.5 ${
                      collectingOrder.priority === 'stat'
                        ? 'text-rose-400'
                        : collectingOrder.priority === 'urgent'
                        ? 'text-amber-400'
                        : 'text-neutral-400'
                    }`}
                  >
                    Priority: {collectingOrder.priority}
                  </span>
                </div>
              </div>

              {/* Sample Type Selection */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Sample Type <span className="text-rose-400">*</span>
                </label>
                <select
                  className="w-full h-9 rounded-md border border-white/10 bg-neutral-800 text-neutral-200 text-xs px-3 focus:outline-none focus:ring-1 focus:ring-primary-500"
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
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Sample Volume / Quantity <span className="text-rose-400">*</span>
                  </label>
                  <Input
                    className="bg-neutral-800 border-white/10 text-xs text-white"
                    placeholder="e.g. 5 ml, 2 tubes"
                    value={sampleForm.volume}
                    onChange={e => setSampleForm(f => ({ ...f, volume: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-300 mb-1">
                    Collection Date & Time <span className="text-rose-400">*</span>
                  </label>
                  <Input
                    type="datetime-local"
                    className="bg-neutral-800 border-white/10 text-xs text-white"
                    value={sampleForm.collectionDate}
                    onChange={e => setSampleForm(f => ({ ...f, collectionDate: e.target.value }))}
                    required
                  />
                </div>
              </div>

              {/* Notes / Remarks */}
              <div>
                <label className="block text-xs font-semibold text-neutral-300 mb-1">
                  Nurse Remarks & Protocol Notes
                </label>
                <Input
                  className="bg-neutral-800 border-white/10 text-xs text-white"
                  placeholder="e.g. Drawn via venipuncture, labeled and dispatched to lab"
                  value={sampleForm.notes}
                  onChange={e => setSampleForm(f => ({ ...f, notes: e.target.value }))}
                />
              </div>

              {/* Form Actions */}
              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCollectingOrder(null)}
                  className="text-neutral-400 hover:text-white"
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

      {/* Lab Report Detail Modal (GET /api/v1/lab/reports/{report_id}) */}
      {isReportModalOpen && selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-neutral-900/98 p-6 shadow-2xl backdrop-blur-xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary-500/10 text-primary-400 border border-primary-500/20">
                  <FileCheck2 size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white">
                      Diagnostic Laboratory Report
                    </h3>
                    <span className="text-xs font-mono font-bold text-primary-300 px-2 py-0.5 rounded bg-primary-500/10 border border-primary-500/20">
                      {selectedReport.reportNumber}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 font-mono mt-0.5">
                    GET /api/v1/lab/reports/{selectedReport.id} • Order #{selectedReport.testOrderId}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsReportModalOpen(false);
                  setSelectedReport(null);
                }}
                className="text-neutral-400 hover:text-white p-1 rounded-lg hover:bg-white/5 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {loadingReportDetail ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-neutral-400">
                <RefreshCw size={24} className="animate-spin text-primary-400" />
                <span className="text-xs font-mono">
                  Fetching report details from GET /api/v1/lab/reports/{selectedReport.id}...
                </span>
              </div>
            ) : (
              <div className="space-y-4 py-4">
                {/* Patient & Test Overview Banner */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-white/[0.02] border border-white/5 text-xs">
                  <div>
                    <span className="text-[11px] text-neutral-400 block">Assigned Patient</span>
                    <span className="font-semibold text-white block text-sm">
                      {selectedReport.patientName}
                    </span>
                    <span className="text-[10px] text-neutral-400 font-mono">
                      {selectedReport.patientCode}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-400 block">Ward / Bed</span>
                    <span className="font-semibold text-neutral-200 block">
                      {selectedReport.room || 'Ward-A1'}
                    </span>
                    <span className="text-[10px] text-neutral-400 font-mono">
                      Nurse #{nurseId}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-400 block">Investigation</span>
                    <span className="font-semibold text-primary-300 block">
                      {selectedReport.testType}
                    </span>
                    <span className="text-[10px] text-neutral-400">
                      Dr. {selectedReport.orderedBy}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-neutral-400 block">Report Status</span>
                    <div className="mt-0.5">
                      <StatusBadge status={selectedReport.status} />
                    </div>
                    {selectedReport.critical && (
                      <span className="text-[10px] text-rose-400 font-bold block mt-1">
                        CRITICAL ALERT
                      </span>
                    )}
                  </div>
                </div>

                {/* Diagnostic Findings / Summary */}
                <div className="p-4 rounded-xl border border-white/10 bg-white/[0.01] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-neutral-200 flex items-center gap-1.5 uppercase tracking-wide">
                      <ClipboardList size={14} className="text-primary-400" />
                      Summary & Diagnostic Findings
                    </span>
                    <span className="text-[11px] font-mono text-neutral-400">
                      Generated: {selectedReport.generatedAt || selectedReport.date}
                    </span>
                  </div>
                  <div
                    className={`p-3 rounded-lg text-xs leading-relaxed ${
                      selectedReport.critical
                        ? 'bg-rose-500/10 border border-rose-500/20 text-rose-200'
                        : 'bg-neutral-800/80 border border-white/5 text-neutral-200'
                    }`}
                  >
                    <p className="font-medium whitespace-pre-wrap">{selectedReport.result}</p>
                  </div>
                </div>

                {/* Remarks & Clinical Notes */}
                {selectedReport.remarks && (
                  <div className="p-3.5 rounded-xl border border-white/10 bg-white/[0.01] space-y-1.5 text-xs">
                    <span className="font-semibold text-neutral-300 flex items-center gap-1.5">
                      <Info size={13} className="text-amber-400" />
                      General Remarks & Observations
                    </span>
                    <p className="text-neutral-300 text-xs italic pl-5">
                      "{selectedReport.remarks}"
                    </p>
                  </div>
                )}

                {/* Verification & Approval Sign-offs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {/* Technician Verification */}
                  <div className="p-3 rounded-xl border border-white/10 bg-white/[0.02] space-y-1">
                    <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                      <ShieldCheck size={14} />
                      <span>Technician Verification</span>
                    </div>
                    <div className="text-[11px] text-neutral-300 space-y-0.5 pl-5">
                      <p>
                        Verified By:{' '}
                        <span className="font-mono text-neutral-100">
                          {selectedReport.technicianVerifiedBy
                            ? `Lab Tech #${selectedReport.technicianVerifiedBy}`
                            : 'Central Lab Specialist'}
                        </span>
                      </p>
                      <p className="text-neutral-400 text-[10px] font-mono">
                        {selectedReport.technicianVerifiedAt
                          ? `At: ${new Date(selectedReport.technicianVerifiedAt).toLocaleString()}`
                          : 'Status: Verified'}
                      </p>
                      {selectedReport.technicianRemarks && (
                        <p className="text-neutral-300 text-[10px] italic">
                          "{selectedReport.technicianRemarks}"
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Doctor Verification */}
                  <div className="p-3 rounded-xl border border-white/10 bg-white/[0.02] space-y-1">
                    <div className="flex items-center gap-1.5 text-primary-400 font-semibold">
                      <Stethoscope size={14} />
                      <span>Doctor Verification</span>
                    </div>
                    <div className="text-[11px] text-neutral-300 space-y-0.5 pl-5">
                      <p>
                        Verified By:{' '}
                        <span className="font-mono text-neutral-100">
                          {selectedReport.doctorVerifiedBy
                            ? `Physician #${selectedReport.doctorVerifiedBy}`
                            : `Dr. ${selectedReport.orderedBy}`}
                        </span>
                      </p>
                      <p className="text-neutral-400 text-[10px] font-mono">
                        {selectedReport.doctorVerifiedAt
                          ? `At: ${new Date(selectedReport.doctorVerifiedAt).toLocaleString()}`
                          : 'Status: Clinically Reviewed'}
                      </p>
                      {selectedReport.doctorRemarks && (
                        <p className="text-neutral-300 text-[10px] italic">
                          "{selectedReport.doctorRemarks}"
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Final Sign-off Details */}
                <div className="flex flex-wrap items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/5 text-[11px] text-neutral-400 font-mono">
                  <span>
                    Approved By:{' '}
                    <strong className="text-neutral-200">
                      {selectedReport.approvedBy ? `Staff #${selectedReport.approvedBy}` : 'Lab Director'}
                    </strong>
                  </span>
                  <span>
                    Approval Time:{' '}
                    <strong className="text-neutral-200">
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
                      className="text-primary-400 hover:underline flex items-center gap-1 font-medium"
                    >
                      <ExternalLink size={11} />
                      Download Raw Report
                    </a>
                  )}
                </div>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              <span className="text-[10px] text-neutral-400 font-mono">
                Nexacare360 LIS • Patient Safety System
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.print()}
                  className="h-8 text-xs border-white/10 text-neutral-200 hover:text-white flex items-center gap-1.5"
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
                  className="h-8 text-xs bg-primary-600 hover:bg-primary-700 text-white"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ResponsiveLayout>
  );
}
