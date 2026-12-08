import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Search, ShieldCheck, XCircle, Download, FileText,
  FileSignature, Loader2, Trash2, FilePlus,
  CheckCircle2, Clock, ClipboardList, AlertCircle,
  Stethoscope, UserCheck, CalendarDays,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import {
  hasApiAccessToken, listLabReportsApi, getLabReportByIdApi,
  approveLabReportApi, rejectLabReportApi, verifyLabReportTechnicianApi,
  verifyLabReportDoctorApi, deleteLabReportApi, downloadLabReportFileApi,
  createLabReportApi, getLabDashboardApi, listLabOrdersApi, listLabResultsApi,
  getLabOrderByIdApi, clearApiCache,
  type LabReport, type LabDashboardData, type LabOrder,
} from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { PageTitleBlock } from '@/components/ui/typography';
import { useApiQuery, TableLoadingSkeleton, EmptyDataState, QueryErrorState } from '@/shared/performance';
import { Pagination } from '@/components/ui/Pagination';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/SearchableSelect';
import { useApp } from '@/context/AppContext';
import { useLab } from '../context/LabContext';
import {
  resolveLivePatientName,
  resolveLiveTestName,
  resolveLiveOrderNumber,
  resolveLiveDoctorName,
} from '../services/labLiveMappers';

// ─── Types ────────────────────────────────────────────────────────────────────

type ReportStatusFilter =
  | 'all'
  | 'pending_review'
  | 'approved'
  | 'critical_rejected'
  | 'tech_verified'
  | 'doctor_approved';

function resolveReportStatusParam(raw: string | null): ReportStatusFilter {
  const s = String(raw || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'pending_review' || s === 'pending_approval' || s === 'pending') return 'pending_review';
  if (s === 'approved') return 'approved';
  if (s === 'critical_rejected' || s === 'critical' || s === 'rejected') return 'critical_rejected';
  if (s === 'tech_verified' || s === 'technician_verified') return 'tech_verified';
  if (s === 'doctor_approved' || s === 'doctor_verified') return 'doctor_approved';
  return 'all';
}

interface ReportsPayload {
  items?: LabReport[];
  total?: number;
  page?: number;
  size?: number;
  pages?: number;
  pending_review_count?: number;
  approved_count?: number;
  critical_rejected_count?: number;
  total_reports_count?: number;
  pending_review?: number;
  approved?: number;
  critical_rejected?: number;
  total_reports?: number;
  tech_verified?: number;
  tech_verified_count?: number;
  technician_verified?: number;
  technician_verified_count?: number;
  technician_verified_reports?: number;
  doctor_approved?: number;
  doctor_approved_count?: number;
  doctor_approved_reports?: number;
}

interface ReportsApiResponse extends ReportsPayload {
  data?: ReportsPayload;
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
      year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
    });
  } catch { return iso; }
}

function getStatusBadgeClass(status?: string): string {
  if (!status) return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
  const s = status.toLowerCase();
  if (s.includes('approved') || s.includes('completed')) {
    return 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20';
  }
  if (s.includes('rejected')) {
    return 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20';
  }
  if (s.includes('pending') || s.includes('verify') || s.includes('review')) {
    return 'bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20';
  }
  if (s.includes('draft')) {
    return 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700';
  }
  if (s.includes('verified') || s.includes('technician')) {
    return 'bg-teal-50 dark:bg-teal-500/10 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-500/20';
  }
  return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700';
}

function toPositiveIntId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const n = parseInt(value.trim(), 10);
    return n > 0 ? n : null;
  }
  return null;
}

function isDecided(status?: string): boolean {
  if (!status) return false;
  const s = status.toLowerCase();
  return s.includes('approved') || s.includes('rejected') || s.includes('completed');
}

function matchesReportStatusFilter(report: LabReport, filter: ReportStatusFilter): boolean {
  if (filter === 'all') return true;
  const s = (report.status || '').toLowerCase();
  if (filter === 'pending_review') {
    return !isDecided(report.status);
  }
  if (filter === 'approved') {
    return s.includes('approved') || s.includes('completed');
  }
  if (filter === 'tech_verified') {
    const hasTechVerified =
      Boolean(report.technician_verified_at) ||
      (report.technician_verified_by != null && Number(report.technician_verified_by) > 0) ||
      s.includes('technician');
    return hasTechVerified && !s.includes('rejected') && !s.includes('approved') && !report.approved_at;
  }
  if (filter === 'doctor_approved') {
    return (
      s.includes('approved') ||
      s.includes('completed') ||
      Boolean(report.approved_at) ||
      Boolean(report.doctor_verified_at) ||
      (report.doctor_verified_by != null && Number(report.doctor_verified_by) > 0) ||
      s.includes('doctor_verified')
    );
  }
  if (filter === 'critical_rejected') {
    const r = report as LabReport & { is_critical?: boolean; test_result?: { is_critical?: boolean } };
    return s.includes('reject') || s.includes('critical') || Boolean(r.is_critical) || Boolean(r.test_result?.is_critical);
  }
  return true;
}

// ─── Sub-Components ───────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  icon,
  loading,
  active,
  activeClassName,
  onClick,
}: {
  label: string;
  value: number | string | undefined;
  icon: React.ReactNode;
  loading?: boolean;
  active?: boolean;
  activeClassName?: string;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`w-full text-left bg-white dark:bg-[#0b0f19] rounded-xl p-5 border shadow-sm flex flex-col justify-between h-[100px] min-w-0 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0096B4] ${
        active
          ? (activeClassName || 'border-[#0096B4] ring-2 ring-[#0096B4]/20 bg-[#0096B4]/[0.03] dark:bg-[#0096B4]/10')
          : 'border-neutral-200 dark:border-white/10 hover:border-neutral-300 dark:hover:border-white/25 hover:shadow-md'
      }`}
    >
      <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400 truncate w-full">{label}</p>
      <div className="flex items-end justify-between gap-2 w-full">
        {loading ? <div className="h-7 w-16 rounded bg-neutral-100 dark:bg-white/10 animate-pulse" /> : <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{value ?? 0}</h3>}
        <div className="shrink-0 mb-0.5">{icon}</div>
      </div>
    </button>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const { t } = useTranslation();
  if (!status) {
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${getStatusBadgeClass(status)}`}>
        {t('labReportsManagementPage.statuses.unknown', 'Unknown')}
      </span>
    );
  }
  const norm = status.toLowerCase().replace(/[\s-]+/g, '_');
  const label = t(`labReportsManagementPage.statuses.${norm}`, status);
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide whitespace-nowrap ${getStatusBadgeClass(status)}`}>
      {label}
    </span>
  );
}

function WorkflowTimeline({ report }: { report: LabReport }) {
  const { t } = useTranslation();
  const rejected = report.status?.toLowerCase().includes('rejected');
  const steps = [
    { label: t('labReportsManagementPage.timeline.reportGenerated', 'Report Generated'), timestamp: report.generated_at, remarks: null as string | null | undefined, done: !!report.generated_at, isRejected: false },
    { label: t('labReportsManagementPage.timeline.technicianVerified', 'Technician Verified'), timestamp: report.technician_verified_at, remarks: report.technician_remarks, done: !!report.technician_verified_at, isRejected: false },
    { label: t('labReportsManagementPage.timeline.doctorVerified', 'Doctor Verified'), timestamp: report.doctor_verified_at, remarks: report.doctor_remarks, done: !!report.doctor_verified_at, isRejected: false },
    { label: rejected ? t('labReportsManagementPage.timeline.rejected', 'Rejected') : t('labReportsManagementPage.timeline.approved', 'Approved'), timestamp: report.approved_at, remarks: report.remarks, done: !!report.approved_at || rejected, isRejected: rejected },
  ];
  return (
    <div className="relative border-l-2 border-neutral-200 dark:border-slate-800 ml-3 space-y-5 pb-1">
      {steps.map((step, idx) => {
        const dotColor = step.isRejected ? 'bg-rose-500' : step.done ? 'bg-emerald-500' : 'bg-neutral-300 dark:bg-slate-700';
        return (
          <div key={idx} className="relative pl-6">
            <div className={`absolute -left-[9px] top-[3px] h-4 w-4 rounded-full border-2 border-white dark:border-[#0b0f19] shadow-sm ${dotColor}`} />
            <p className="text-xs font-bold text-neutral-800 dark:text-white">{step.label}</p>
            {step.done && step.timestamp ? (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">{formatDateTime(step.timestamp)}</p>
            ) : !step.done ? (
              <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5 italic">{t('labReportsManagementPage.timeline.pending', 'Pending')}</p>
            ) : (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">{t('labReportsManagementPage.timeline.completed', 'Completed')}</p>
            )}
            {step.remarks && <p className="text-[11px] italic text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">"{step.remarks}"</p>}
          </div>
        );
      })}
    </div>
  );
}

function DetailField({ label, value }: { label: string; value?: string | number | null }) {
  const { t } = useTranslation();
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className="text-sm text-neutral-800 dark:text-white font-medium mt-0.5 break-words">
        {value != null && value !== '' ? String(value) : <span className="text-neutral-400 dark:text-neutral-500 font-normal">{t('labReportsManagementPage.notAvailable', 'Not available')}</span>}
      </p>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export function LabReportsManagementPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { activeRole } = useApp();

  // ── Role-based permissions ────────────────────────────────────────────────────
  // Doctor: view, verify doctor + approve. Lab role: full access except doctor verification.
  const isDoctor = activeRole === 'doctor';
  const isLabRole = activeRole === 'lab';
  const canCreate = isLabRole;
  const canDelete = isLabRole;
  const canVerifyTech = isLabRole;
  const canVerifyDoctor = isDoctor;
  const canReject = isLabRole;
  const canApprove = isLabRole || isDoctor;

  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReportStatusFilter>(() =>
    resolveReportStatusParam(searchParams.get('status'))
  );
  const [page, setPage] = useState(1);

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    setStatusFilter(resolveReportStatusParam(paramStatus));
    setPage(1);
  }, [searchParams]);
  const limit = 20;
  const [savedApiCounts, setSavedApiCounts] = useState<{
    pendingReview?: number;
    techVerified?: number;
    doctorApproved?: number;
    approved?: number;
    criticalRejected?: number;
    totalReports?: number;
  }>({});

  const [showDetailDrawer, setShowDetailDrawer] = useState(false);
  const [selectedReport, setSelectedReport] = useState<LabReport | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [showVerifyTechModal, setShowVerifyTechModal] = useState(false);
  const [showVerifyDoctorModal, setShowVerifyDoctorModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { testOrders, refreshOrders } = useLab();
  const [fetchedOrders, setFetchedOrders] = useState<Map<number, any>>(new Map());
  const [isRefreshingList, setIsRefreshingList] = useState(false);

  const [technicianRemarks, setTechnicianRemarks] = useState('');
  const [doctorRemarks, setDoctorRemarks] = useState('');
  const [approvalRemarks, setApprovalRemarks] = useState('');
  const [rejectionRemarks, setRejectionRemarks] = useState('');
  const [createForm, setCreateForm] = useState({ test_order_id: '', test_result_id: '', summary: '', remarks: '' });

  // ── Queries ──────────────────────────────────────────────────────────────────

  const isStatusFiltered = statusFilter !== 'all';

  const { data: reportsRaw, isLoading: reportsLoading, isError: reportsError, refetch: refetchReports, isFetching: reportsFetching } = useApiQuery({
    queryKey: ['lrm-reports', isStatusFiltered ? 'all-for-filter' : page, isStatusFiltered ? 500 : limit],
    queryFn: () => listLabReportsApi({
      page: isStatusFiltered ? 1 : page,
      size: isStatusFiltered ? 500 : limit,
    }),
    cachePolicy: 'no-cache',
    enabled: hasApiAccessToken(),
  });

  const { data: dashboardRaw, refetch: refetchDashboard } = useApiQuery({
    queryKey: ['lrm-dashboard'],
    queryFn: () => getLabDashboardApi(),
    cachePolicy: 'dynamic',
    enabled: hasApiAccessToken(),
  });

  const { data: ordersRaw, isLoading: ordersLoading, refetch: refetchOrders } = useApiQuery({
    queryKey: ['lrm-orders-list'],
    queryFn: () => listLabOrdersApi({ page: 1, size: 500, sort_by: 'ordered_at', sort_order: 'desc' } as any),
    cachePolicy: 'dynamic',
    enabled: hasApiAccessToken(),
  });

  const { data: resultsRaw, isLoading: resultsLoading } = useApiQuery({
    queryKey: ['lrm-results-for-create'],
    queryFn: () => listLabResultsApi({ page: 1, size: 500 }),
    cachePolicy: 'dynamic',
    enabled: showCreateModal && hasApiAccessToken(),
  });

  // ── Derived data ─────────────────────────────────────────────────────────────

  const dashboardData = useMemo<Partial<LabDashboardData>>(() => {
    const raw = dashboardRaw as { data?: LabDashboardData } | LabDashboardData | undefined;
    if (!raw) return {};
    return (raw as { data?: LabDashboardData }).data ?? (raw as LabDashboardData) ?? {};
  }, [dashboardRaw]);

  const availableOrders = useMemo<LabOrder[]>(() => {
    const raw = ordersRaw as any;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.data)) return raw.data;
    if (Array.isArray(raw.data?.items)) return raw.data.items;
    if (Array.isArray(raw.items)) return raw.items;
    return [];
  }, [ordersRaw]);

  const orderMap = useMemo(() => {
    const map = new Map<number, { order_number?: string; patient_name?: string; test_name?: string; doctor_name?: string }>();

    const extractPatient = (order: any): string => resolveLivePatientName(order);
    const extractTest = (order: any): string => resolveLiveTestName(order);

    // 1. From LabContext testOrders
    if (Array.isArray(testOrders)) {
      for (const order of testOrders) {
        const dbId = Number(order.dbId ?? (typeof order.id === 'string' && order.id.startsWith('ORD-') ? order.id.replace('ORD-', '') : order.id));
        if (!isNaN(dbId) && dbId > 0) {
          map.set(dbId, {
            order_number: resolveLiveOrderNumber(order, dbId),
            patient_name: extractPatient(order),
            test_name: extractTest(order),
            doctor_name: resolveLiveDoctorName(order),
          });
        }
      }
    }

    // 2. From availableOrders query
    for (const order of availableOrders) {
      if (order?.id != null) {
        const idNum = Number(order.id);
        const existing = map.get(idNum) || {};
        map.set(idNum, {
          order_number: resolveLiveOrderNumber(order) || existing.order_number,
          patient_name: extractPatient(order) || existing.patient_name,
          test_name: extractTest(order) || existing.test_name,
          doctor_name: resolveLiveDoctorName(order) || existing.doctor_name,
        });
      }
    }

    // 3. From direct fetched orders
    for (const [id, order] of fetchedOrders.entries()) {
      const existing = map.get(id) || {};
      map.set(id, {
        order_number: resolveLiveOrderNumber(order, id) || existing.order_number,
        patient_name: extractPatient(order) || existing.patient_name,
        test_name: extractTest(order) || existing.test_name,
        doctor_name: resolveLiveDoctorName(order) || existing.doctor_name,
      });
    }

    return map;
  }, [availableOrders, testOrders, fetchedOrders]);

  const { reports, totalItems, totalPages, apiCounts } = useMemo(() => {
    const raw = reportsRaw as ReportsApiResponse | undefined;
    if (!raw) {
      return {
        reports: [],
        totalItems: 0,
        totalPages: 1,
        apiCounts: {} as {
          pendingReview?: number;
          techVerified?: number;
          doctorApproved?: number;
          approved?: number;
          criticalRejected?: number;
          totalReports?: number;
        },
      };
    }
    const inner = (raw.data ?? raw) as ReportsPayload | LabReport[];
    const payload = Array.isArray(inner) ? undefined : inner;
    const items: LabReport[] = Array.isArray(inner) ? inner : (payload?.items ?? []);
    const total = payload?.total ?? items.length;
    const pages = payload?.pages ?? (Math.ceil(total / limit) || 1);
    return {
      reports: items,
      totalItems: total,
      totalPages: pages,
      apiCounts: {
        pendingReview: payload?.pending_review ?? payload?.pending_review_count,
        techVerified:
          payload?.tech_verified ??
          payload?.tech_verified_count ??
          payload?.technician_verified ??
          payload?.technician_verified_count ??
          payload?.technician_verified_reports,
        doctorApproved:
          payload?.doctor_approved ??
          payload?.doctor_approved_count ??
          payload?.doctor_approved_reports,
        approved: payload?.approved ?? payload?.approved_count,
        criticalRejected: payload?.critical_rejected ?? payload?.critical_rejected_count,
        totalReports: payload?.total_reports ?? payload?.total_reports_count ?? payload?.total,
      },
    };
  }, [reportsRaw, limit]);

  useEffect(() => {
    if (
      apiCounts.pendingReview !== undefined ||
      apiCounts.techVerified !== undefined ||
      apiCounts.doctorApproved !== undefined ||
      apiCounts.approved !== undefined ||
      apiCounts.criticalRejected !== undefined ||
      apiCounts.totalReports !== undefined
    ) {
      setSavedApiCounts((prev) => ({
        pendingReview: apiCounts.pendingReview ?? prev.pendingReview,
        techVerified: apiCounts.techVerified ?? prev.techVerified,
        doctorApproved: apiCounts.doctorApproved ?? prev.doctorApproved,
        approved: apiCounts.approved ?? prev.approved,
        criticalRejected: apiCounts.criticalRejected ?? prev.criticalRejected,
        totalReports: apiCounts.totalReports ?? prev.totalReports,
      }));
    }
  }, [apiCounts]);

  const eligibleOrders = useMemo(() => {
    const reportedOrderIds = new Set(
      reports
        .map((r) => Number(r.test_order_id))
        .filter((id) => Number.isFinite(id) && id > 0)
    );

    return availableOrders.filter((order) => {
      if (!order?.id) return false;
      const orderIdNum = Number(order.id);
      if (reportedOrderIds.has(orderIdNum)) return false;
      const s = String(order.status || '').toLowerCase().replace(/\s+/g, '_');
      if (s.includes('completed') || s.includes('approved')) return false;
      return true;
    });
  }, [availableOrders, reports]);

  const testOrderOptions = useMemo<SearchableSelectOption[]>(() => {
    return eligibleOrders.map(order => ({
      value: String(order.id),
      label: `${resolveLiveOrderNumber(order) || `#${order.id}`} — ${resolveLivePatientName(order) || '—'}`,
      subLabel: resolveLiveTestName(order) || '—'
    }));
  }, [eligibleOrders]);

  const availableResults = useMemo<any[]>(() => {
    const raw = resultsRaw as any;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.data)) return raw.data;
    if (Array.isArray(raw.data?.items)) return raw.data.items;
    if (Array.isArray(raw.items)) return raw.items;
    return [];
  }, [resultsRaw]);

  const testResultOptions = useMemo<SearchableSelectOption[]>(() => {
    const eligibleOrderIds = new Set(eligibleOrders.map((o) => Number(o.id)));
    const selectedOrderId = Number(createForm.test_order_id);
    const filtered = selectedOrderId > 0
      ? availableResults.filter((r) => Number(r?.test_order_id) === selectedOrderId)
      : availableResults.filter((r) => !r?.test_order_id || eligibleOrderIds.has(Number(r.test_order_id)));

    return filtered
      .filter((r) => r?.id != null)
      .map((r) => ({
        value: String(r.id),
        label: `#${r.id} — ${r.parameter_name || 'Test Result'}${r.result_value ? `: ${r.result_value}${r.unit ? ` ${r.unit}` : ''}` : ''}`,
        subLabel: r.test_order_id ? `Order #${r.test_order_id}${r.status ? ` • ${r.status}` : ''}` : (r.status || undefined),
      }));
  }, [availableResults, createForm.test_order_id, eligibleOrders]);

  const eligibleOrders = useMemo(() => {
    const reportedOrderIds = new Set(
      reports
        .map((r) => Number(r.test_order_id))
        .filter((id) => Number.isFinite(id) && id > 0)
    );

    return availableOrders.filter((order) => {
      if (!order?.id) return false;
      const orderIdNum = Number(order.id);
      if (reportedOrderIds.has(orderIdNum)) return false;
      const s = String(order.status || '').toLowerCase().replace(/\s+/g, '_');
      if (s.includes('completed') || s.includes('approved')) return false;
      return true;
    });
  }, [availableOrders, reports]);

  const testOrderOptions = useMemo<SearchableSelectOption[]>(() => {
    return eligibleOrders.map(order => ({
      value: String(order.id),
      label: `${resolveLiveOrderNumber(order) || `#${order.id}`} — ${resolveLivePatientName(order) || '—'}`,
      subLabel: resolveLiveTestName(order) || '—'
    }));
  }, [eligibleOrders]);

  const availableResults = useMemo<any[]>(() => {
    const raw = resultsRaw as any;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.data)) return raw.data;
    if (Array.isArray(raw.data?.items)) return raw.data.items;
    if (Array.isArray(raw.items)) return raw.items;
    return [];
  }, [resultsRaw]);

  const testResultOptions = useMemo<SearchableSelectOption[]>(() => {
    const eligibleOrderIds = new Set(eligibleOrders.map((o) => Number(o.id)));
    const selectedOrderId = Number(createForm.test_order_id);
    const filtered = selectedOrderId > 0
      ? availableResults.filter((r) => Number(r?.test_order_id) === selectedOrderId)
      : availableResults.filter((r) => !r?.test_order_id || eligibleOrderIds.has(Number(r.test_order_id)));

    return filtered
      .filter((r) => r?.id != null)
      .map((r) => ({
        value: String(r.id),
        label: `#${r.id} — ${r.parameter_name || 'Test Result'}${r.result_value ? `: ${r.result_value}${r.unit ? ` ${r.unit}` : ''}` : ''}`,
        subLabel: r.test_order_id ? `Order #${r.test_order_id}${r.status ? ` • ${r.status}` : ''}` : (r.status || undefined),
      }));
  }, [availableResults, createForm.test_order_id, eligibleOrders]);

  useEffect(() => {
    if (!reports || reports.length === 0) return;
    const ids = Array.from(new Set(
      reports
        .map(r => Number(r.test_order_id))
        .filter(id => !isNaN(id) && id > 0 && !fetchedOrders.has(id))
    ));
    if (ids.length === 0) return;

    ids.forEach(async (id) => {
      try {
        const res = await getLabOrderByIdApi(id);
        const data = (res as any)?.data ?? res;
        if (data) {
          setFetchedOrders(prev => new Map(prev).set(id, data));
        }
      } catch {
        // ignore
      }
    });
  }, [reports, fetchedOrders]);

  const statusFilteredReports = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter((r) => matchesReportStatusFilter(r, statusFilter));
  }, [reports, statusFilter]);

  const filteredReports = useMemo(() => {
    if (!searchQuery.trim()) return statusFilteredReports;
    const q = searchQuery.toLowerCase().trim();
    return statusFilteredReports.filter((r) => {
      const matchedOrder = r.test_order_id ? orderMap.get(Number(r.test_order_id)) : undefined;
      const orderNum = (matchedOrder?.order_number || (r.test_order_id ? `ord-${r.test_order_id}` : '')).toLowerCase();
      const patient = (resolveLivePatientName(r) || matchedOrder?.patient_name || '').toLowerCase();
      const test = (resolveLiveTestName(r) || matchedOrder?.test_name || '').toLowerCase();
      const rptNum = (r.report_number || '').toLowerCase();
      const status = (r.status || '').toLowerCase();
      const summary = (r.summary || '').toLowerCase();
      return (
        rptNum.includes(q) ||
        orderNum.includes(q) ||
        patient.includes(q) ||
        test.includes(q) ||
        status.includes(q) ||
        summary.includes(q) ||
        String(r.id).includes(q) ||
        String(r.test_order_id || '').includes(q)
      );
    });
  }, [statusFilteredReports, searchQuery, orderMap]);

  const effectiveTotalItems = isStatusFiltered || searchQuery.trim()
    ? filteredReports.length
    : totalItems;
  const effectiveTotalPages = isStatusFiltered
    ? Math.max(1, Math.ceil(filteredReports.length / limit))
    : totalPages;
  const displayedReports = useMemo(() => {
    if (!isStatusFiltered) return filteredReports;
    const start = (page - 1) * limit;
    return filteredReports.slice(start, start + limit);
  }, [filteredReports, isStatusFiltered, page, limit]);

  const pendingCount =
    apiCounts.pendingReview ??
    savedApiCounts.pendingReview ??
    dashboardData.reports_pending_approval ??
    reports.filter((r) => !isDecided(r.status)).length;
  const techVerifiedCount =
    apiCounts.techVerified ??
    savedApiCounts.techVerified ??
    dashboardData.technician_verified_reports ??
    reports.filter((r) => matchesReportStatusFilter(r, 'tech_verified')).length;
  const doctorApprovedCount =
    apiCounts.doctorApproved ??
    savedApiCounts.doctorApproved ??
    dashboardData.doctor_approved_reports ??
    reports.filter((r) => matchesReportStatusFilter(r, 'doctor_approved')).length;
  const approvedCount =
    apiCounts.approved ??
    savedApiCounts.approved ??
    dashboardData.approved_reports ??
    reports.filter((r) => r.status?.toLowerCase().includes('approved')).length;
  const criticalCount =
    apiCounts.criticalRejected ??
    savedApiCounts.criticalRejected ??
    dashboardData.critical_reports ??
    reports.filter((r) => r.status?.toLowerCase().includes('reject') || r.status?.toLowerCase().includes('critical')).length;
  const totalCount =
    apiCounts.totalReports ??
    savedApiCounts.totalReports ??
    ((dashboardData.total_reports && dashboardData.total_reports > 0)
      ? dashboardData.total_reports
      : (totalItems || reports.length));

  const countsLoading =
    reportsLoading &&
    savedApiCounts.totalReports === undefined &&
    savedApiCounts.pendingReview === undefined &&
    !dashboardRaw;

  const handleStatCardClick = useCallback((filter: ReportStatusFilter) => {
    const next: ReportStatusFilter = filter === 'all' ? 'all' : statusFilter === filter ? 'all' : filter;
    setStatusFilter(next);
    setPage(1);
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'all') {
      nextParams.delete('status');
    } else {
      nextParams.set('status', next);
    }
    setSearchParams(nextParams, { replace: true });
  }, [statusFilter, searchParams, setSearchParams]);

  const activeFilterLabel = useMemo(() => {
    if (statusFilter === 'pending_review') return t('labReportsManagementPage.stats.pendingReview', 'Pending Review');
    if (statusFilter === 'approved') return t('labReportsManagementPage.stats.approved', 'Approved');
    if (statusFilter === 'critical_rejected') return t('labReportsManagementPage.stats.criticalRejected', 'Critical / Rejected');
    if (statusFilter === 'tech_verified') return t('labReportsManagementPage.stats.techVerified', 'Tech Verified');
    if (statusFilter === 'doctor_approved') return t('labReportsManagementPage.stats.doctorApproved', 'Doctor Approved');
    return null;
  }, [statusFilter, t]);

  const displayedCount = effectiveTotalItems;

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const refreshAllData = useCallback(async () => {
    setIsRefreshingList(true);
    try {
      clearApiCache('/lab/reports');
      clearApiCache('/lab/dashboard');
      clearApiCache('/lab/orders');
      setFetchedOrders(new Map());
      const [reportsRes] = await Promise.all([
        refetchReports(),
        refetchDashboard(),
        refetchOrders(),
        refreshOrders(),
      ]);
      return reportsRes;
    } finally {
      setIsRefreshingList(false);
    }
  }, [refetchReports, refetchDashboard, refetchOrders, refreshOrders]);

  const handleRefresh = useCallback(async () => {
    await refreshAllData();
  }, [refreshAllData]);

  const handleManualRefresh = useCallback(async () => {
    try {
      const reportsRes = await refreshAllData();
      if (reportsRes?.isError && reportsRes.error) {
        showApiError(reportsRes.error, t('labReportsManagementPage.toasts.refreshFailed', 'Failed to refresh lab reports.'));
        return;
      }
      toast.success(t('labReportsManagementPage.toasts.refreshed', 'Lab reports refreshed successfully.'));
    } catch (err) {
      showApiError(err, t('labReportsManagementPage.toasts.refreshFailed', 'Failed to refresh lab reports.'));
    }
  }, [refreshAllData, toast, t]);

  const loadReportDetails = useCallback(async (report: LabReport) => {
    setSelectedReport(report);
    setShowDetailDrawer(true);
    setDetailLoading(true);
    try {
      const res = await getLabReportByIdApi(report.id);
      const detail = (res as { data?: LabReport }).data ?? (res as unknown as LabReport);
      setSelectedReport(detail ?? report);
    } catch { toast.error('Failed to load report details.'); }
    finally { setDetailLoading(false); }
  }, [toast]);

  const handleVerifyTech = async () => {
    if (!selectedReport || !technicianRemarks.trim()) return;
    setActionLoading(true);
    try {
      await verifyLabReportTechnicianApi(selectedReport.id, { technician_remarks: technicianRemarks });
      toast.success('Technician verification completed.');
      setShowVerifyTechModal(false);
      await loadReportDetails(selectedReport);
      handleRefresh();
    } catch (err) { showApiError(err, 'Failed to verify technician.'); }
    finally { setActionLoading(false); }
  };

  const handleVerifyDoctor = async () => {
    if (!selectedReport || !doctorRemarks.trim()) return;
    setActionLoading(true);
    try {
      await verifyLabReportDoctorApi(selectedReport.id, { doctor_remarks: doctorRemarks });
      toast.success('Doctor verification completed.');
      setShowVerifyDoctorModal(false);
      await loadReportDetails(selectedReport);
      handleRefresh();
    } catch (err) { showApiError(err, 'Failed to verify doctor.'); }
    finally { setActionLoading(false); }
  };

  const handleApprove = async () => {
    if (!selectedReport) return;
    setActionLoading(true);
    try {
      await approveLabReportApi(selectedReport.id, { approved: true, summary: selectedReport.summary, remarks: approvalRemarks || undefined });
      toast.success(`Report ${selectedReport.report_number || selectedReport.id} approved.`);
      setShowApproveModal(false); setShowDetailDrawer(false); handleRefresh();
    } catch (err) { showApiError(err, 'Failed to approve report.'); }
    finally { setActionLoading(false); }
  };

  const handleReject = async () => {
    if (!selectedReport || !rejectionRemarks.trim()) return;
    setActionLoading(true);
    try {
      await rejectLabReportApi(selectedReport.id, { remarks: rejectionRemarks });
      toast.success(`Report ${selectedReport.report_number || selectedReport.id} rejected.`);
      setShowRejectModal(false); setShowDetailDrawer(false); handleRefresh();
    } catch (err) { showApiError(err, 'Failed to reject report.'); }
    finally { setActionLoading(false); }
  };

  const handleDelete = async () => {
    if (!selectedReport) return;
    setActionLoading(true);
    try {
      await deleteLabReportApi(selectedReport.id);
      toast.success('Report deleted successfully.');
      setShowDeleteModal(false); setShowDetailDrawer(false); handleRefresh();
    } catch (err) { showApiError(err, 'Failed to delete report.'); }
    finally { setActionLoading(false); }
  };

  const handleDownload = async (report: LabReport) => {
    try {
      toast.info(`Preparing download for ${report.report_number || report.id}…`);
      const result = await downloadLabReportFileApi(report.id) as { blob: Blob; filename: string | null };
      const url = window.URL.createObjectURL(result.blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', result.filename || `LabReport_${report.report_number || report.id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      if (report.report_path) {
        window.open(report.report_path, '_blank');
      } else {
        showApiError(err, 'Failed to download report.');
      }
    }
  };

  const handleCreate = async () => {
    const orderId = parseInt(createForm.test_order_id, 10);
    if (isNaN(orderId) || orderId <= 0) { toast.error('Please enter a valid Test Order.'); return; }
    if (!createForm.summary.trim()) { toast.error('Summary is required.'); return; }
    setActionLoading(true);
    try {
      // Resolve test_result_id required by the API
      let testResultId: number | null = toPositiveIntId(createForm.test_result_id);
      if (!testResultId) {
        const selectedOrder = availableOrders.find((o) => Number(o.id) === orderId);
        testResultId = toPositiveIntId((selectedOrder as any)?.test_result_id)
          ?? toPositiveIntId((selectedOrder as any)?.result_id);
      }

      if (!testResultId && availableResults.length > 0) {
        const found = availableResults.find((r: any) => Number(r.test_order_id) === orderId);
        testResultId = toPositiveIntId(found?.id);
      }

      if (!testResultId) {
        try {
          const directRes = await listLabResultsApi({ test_order_id: orderId });
          const items = (directRes as any)?.data?.items ?? (directRes as any)?.data ?? (directRes as any)?.items;
          if (Array.isArray(items)) {
            const found = items.find((r: any) => Number(r.test_order_id) === orderId);
            testResultId = toPositiveIntId(found?.id);
          }
        } catch (e) {
          console.warn('Failed to query results for order:', e);
        }
      }

      if (!testResultId) {
        toast.error('No test result was found for this order. Enter a test result before creating a report.');
        return;
      }

      await createLabReportApi({
        test_order_id: orderId,
        test_result_id: testResultId,
        summary: createForm.summary.trim(),
        remarks: createForm.remarks.trim(),
      });
      toast.success('Lab report created successfully.');
      setShowCreateModal(false); setCreateForm({ test_order_id: '', test_result_id: '', summary: '', remarks: '' }); handleRefresh();
    } catch (err) { showApiError(err, 'Failed to create report.'); }
    finally { setActionLoading(false); }
  };

  if (reportsError) {
    return <QueryErrorState error={new Error('Failed to load lab reports.')} onRetry={handleRefresh} />;
  }

  const isBusy = reportsLoading || reportsFetching || isRefreshingList;
  const reportNotDecided = selectedReport && !selectedReport.approved_at &&
    !selectedReport.status?.toLowerCase().includes('rejected') &&
    !selectedReport.status?.toLowerCase().includes('approved');

  return (
    <ResponsiveLayout className="space-y-5 text-neutral-900 dark:text-white" fullWidth padding="none" noOverflow>

      {/* Header */}
      <div className="flex flex-wrap justify-between items-start gap-3">
        <PageTitleBlock
          title={t('labReportsManagementPage.title', 'Lab Reports')}
          subtitle={t('labReportsManagementPage.subtitle', 'Manage, review, verify and approve laboratory reports.')}
        />
        <div className="flex flex-wrap items-center gap-2">
          <RefreshButton
            onRefresh={handleManualRefresh}
            loading={isBusy}
            className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:bg-neutral-50 dark:hover:bg-slate-800 text-neutral-600 dark:text-neutral-300 h-9"
          />
          {canCreate && (
            <Button
              className="bg-[#0096B4] hover:bg-[#00829c] text-white shadow-sm font-semibold cursor-pointer"
              onClick={() => { setCreateForm({ test_order_id: '', test_result_id: '', summary: '', remarks: '' }); setShowCreateModal(true); }}
              aria-label="Create new report"
            >
              <FilePlus size={15} className="mr-2" />{t('labReportsManagementPage.createReport', 'Create Report')}
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 md:gap-4">
        <StatCard
          label={t('labReportsManagementPage.stats.pendingReview', 'Pending Review')}
          value={pendingCount}
          icon={<Clock size={20} className="text-amber-500" />}
          loading={countsLoading}
          active={statusFilter === 'pending_review'}
          activeClassName="border-amber-400 dark:border-amber-500/70 ring-2 ring-amber-400/20 bg-amber-50/40 dark:bg-amber-500/10"
          onClick={() => handleStatCardClick('pending_review')}
        />
        <StatCard
          label={t('labReportsManagementPage.stats.techVerified', 'Tech Verified')}
          value={techVerifiedCount}
          icon={<CheckCircle2 size={20} className="text-indigo-500" />}
          loading={countsLoading}
          active={statusFilter === 'tech_verified'}
          activeClassName="border-indigo-400 dark:border-indigo-500/70 ring-2 ring-indigo-400/20 bg-indigo-50/40 dark:bg-indigo-500/10"
          onClick={() => handleStatCardClick('tech_verified')}
        />
        <StatCard
          label={t('labReportsManagementPage.stats.doctorApproved', 'Doctor Approved')}
          value={doctorApprovedCount}
          icon={<CheckCircle2 size={20} className="text-teal-500" />}
          loading={countsLoading}
          active={statusFilter === 'doctor_approved'}
          activeClassName="border-teal-400 dark:border-teal-500/70 ring-2 ring-teal-400/20 bg-teal-50/40 dark:bg-teal-500/10"
          onClick={() => handleStatCardClick('doctor_approved')}
        />
        <StatCard
          label={t('labReportsManagementPage.stats.approved', 'Approved')}
          value={approvedCount}
          icon={<CheckCircle2 size={20} className="text-emerald-500" />}
          loading={countsLoading}
          active={statusFilter === 'approved'}
          activeClassName="border-emerald-400 dark:border-emerald-500/70 ring-2 ring-emerald-400/20 bg-emerald-50/40 dark:bg-emerald-500/10"
          onClick={() => handleStatCardClick('approved')}
        />
        <StatCard
          label={t('labReportsManagementPage.stats.criticalRejected', 'Critical / Rejected')}
          value={criticalCount}
          icon={<XCircle size={20} className="text-rose-400" />}
          loading={countsLoading}
          active={statusFilter === 'critical_rejected'}
          activeClassName="border-rose-400 dark:border-rose-500/70 ring-2 ring-rose-400/20 bg-rose-50/40 dark:bg-rose-500/10"
          onClick={() => handleStatCardClick('critical_rejected')}
        />
        <StatCard
          label={t('labReportsManagementPage.stats.totalReports', 'Total Reports')}
          value={totalCount}
          icon={<FileText size={20} className="text-[#0096B4]" />}
          loading={countsLoading}
          active={statusFilter === 'all'}
          activeClassName="border-[#0096B4] dark:border-cyan-500/70 ring-2 ring-[#0096B4]/20 bg-cyan-50/40 dark:bg-cyan-500/10"
          onClick={() => handleStatCardClick('all')}
        />
      </div>

      {/* Table Card */}
      <div className="bg-white dark:bg-[#0b0f19] rounded-xl border border-neutral-200 dark:border-white/10 shadow-sm overflow-hidden flex flex-col">

        {/* Table Header & Search (Search box on left side) */}
        <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 border-b border-neutral-200 dark:border-white/10 p-4 bg-neutral-50/50 dark:bg-slate-900/60">
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 pointer-events-none" />
            <Input
              className="pl-9 bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white text-xs placeholder:text-neutral-400 dark:placeholder:text-neutral-500 rounded-md shadow-sm h-9 focus:border-[#0096B4] focus:ring-1 focus:ring-[#0096B4]"
              placeholder={t('labReportsManagementPage.searchPlaceholder', 'Search reports on this page…')}
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              aria-label="Search"
            />
          </div>
          <div className="flex items-center flex-wrap gap-2.5 self-end sm:self-auto">
            {activeFilterLabel && (
              <button
                type="button"
                onClick={() => handleStatCardClick('all')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#0096B4]/10 text-[#0096B4] dark:text-cyan-300 border border-[#0096B4]/30 hover:bg-[#0096B4]/20 transition-colors cursor-pointer"
                title={t('labReportsManagementPage.clearStatusFilter', 'Clear status filter')}
              >
                <span>{activeFilterLabel}</span>
                <span aria-hidden="true">×</span>
              </button>
            )}
            <h3 className="font-semibold text-neutral-800 dark:text-white text-sm md:text-base">{t('labReportsManagementPage.listTitle', 'Laboratory Reports List')}</h3>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-neutral-100 dark:bg-slate-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-white/10">
              {displayedCount === 1
                ? t('labReportsManagementPage.reportCountSingle', '{{count}} Report', { count: displayedCount })
                : t('labReportsManagementPage.reportCount', '{{count}} Reports', { count: displayedCount })}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="min-h-[360px]">
          {isBusy ? (
            <div className="p-5"><TableLoadingSkeleton rows={6} columns={7} /></div>
          ) : displayedReports.length === 0 ? (
            <EmptyDataState
              icon={<ClipboardList className="h-8 w-8 text-neutral-400" />}
              title={
                searchQuery
                  ? t('labReportsManagementPage.emptyState.noResultsTitle', 'No results found')
                  : activeFilterLabel
                    ? t('labReportsManagementPage.emptyState.noStatusReportsTitle', 'No {{status}} reports found', { status: activeFilterLabel })
                    : t('labReportsManagementPage.emptyState.noReportsTitle', 'No lab reports found')
              }
              description={
                searchQuery
                  ? t('labReportsManagementPage.emptyState.noResultsDesc', 'Try adjusting your search terms.')
                  : activeFilterLabel
                    ? t('labReportsManagementPage.emptyState.noStatusReportsDesc', 'No laboratory reports match the selected status filter.')
                    : t('labReportsManagementPage.emptyState.noReportsDesc', 'No laboratory reports have been generated yet.')
              }
            />
          ) : (
            <div className="overflow-x-auto min-w-0 bg-white dark:bg-[#0b0f19]">
              <table className="w-full min-w-[760px] table-auto text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-slate-900/60 border-b border-neutral-200 dark:border-white/10 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    <th className="px-4 py-3 text-center w-16">{t('labReportsManagementPage.table.srNo', 'Sr. No')}</th>
                    <th className="px-4 py-3">{t('labReportsManagementPage.table.report', 'Report')}</th>
                    <th className="px-4 py-3">{t('labReportsManagementPage.table.testOrder', 'Test Order')}</th>
                    <th className="px-4 py-3">{t('labReportsManagementPage.table.summary', 'Summary')}</th>
                    <th className="px-4 py-3">{t('labReportsManagementPage.table.generatedAt', 'Generated At')}</th>
                    <th className="px-4 py-3 text-center">{t('labReportsManagementPage.table.status', 'Status')}</th>
                    <th className="px-4 py-3 text-right">{t('labReportsManagementPage.table.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-white/5 text-sm text-neutral-700 dark:text-neutral-300">
                  {displayedReports.map((row, i) => {
                    const matchedOrder = row.test_order_id ? orderMap.get(Number(row.test_order_id)) : undefined;
                    const orderNumber = resolveLiveOrderNumber(row) || matchedOrder?.order_number || (row.test_order_id ? `ORD-${row.test_order_id}` : '—');
                    const patientName = resolveLivePatientName(row) || matchedOrder?.patient_name || '';
                    const testType = resolveLiveTestName(row) || matchedOrder?.test_name || '';

                    return (
                      <tr
                        key={row.id ?? i}
                        className="hover:bg-neutral-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group bg-white dark:bg-[#0b0f19]"
                        onClick={() => loadReportDetails(row)}
                      >
                        <td className="px-4 py-3 text-center font-medium text-neutral-500 dark:text-neutral-400 text-xs">
                          {(page - 1) * limit + i + 1}
                        </td>
                        <td className="px-4 py-3 font-medium text-neutral-800 dark:text-white font-mono text-xs whitespace-nowrap">
                          {row.report_number || `#${row.id}`}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1 min-w-[200px]">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/50 px-2.5 py-0.5 rounded-md inline-block">
                                {orderNumber}
                              </span>
                              {patientName && (
                                <span className="font-semibold text-neutral-900 dark:text-white text-xs">
                                  {patientName}
                                </span>
                              )}
                            </div>
                            {testType && (
                              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                                {testType}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 max-w-[240px]">
                          <span className="font-medium text-neutral-800 dark:text-neutral-200 block truncate" title={row.summary || undefined}>
                            {row.summary || <span className="text-neutral-400 dark:text-neutral-500 text-xs font-normal">{t('labReportsManagementPage.table.noSummary', 'No summary')}</span>}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-neutral-600 dark:text-neutral-400 font-medium whitespace-nowrap text-xs">
                          {formatDateTime(row.generated_at || row.created_at)}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <StatusBadge status={row.status} />
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex justify-end gap-1.5 items-center">
                            <Button
                              size="sm"
                              onClick={() => loadReportDetails(row)}
                              className="bg-[#0096B4] hover:bg-[#00829c] border-none text-white text-[10px] h-7 px-3 font-semibold rounded-md shadow-sm cursor-pointer"
                              aria-label={`View report ${row.report_number || row.id}`}
                            >
                              <ShieldCheck size={11} className="mr-1" />{t('labReportsManagementPage.table.view', 'View')}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedReport(row);
                                setShowDeleteModal(true);
                              }}
                              className="border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-[10px] h-7 px-2.5 font-semibold rounded-md shadow-sm cursor-pointer"
                              aria-label={`Delete report ${row.report_number || row.id}`}
                            >
                              <Trash2 size={11} className="mr-1" />{t('labReportsManagementPage.table.delete', 'Delete')}
                            </Button>
                            <button
                              onClick={() => handleDownload(row)}
                              className="p-1.5 text-neutral-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                              title={t('labReportsManagementPage.table.download', 'Download Report')}
                              aria-label="Download report"
                            >
                              <Download size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Pagination page={page} totalPages={effectiveTotalPages} totalItems={effectiveTotalItems} pageSize={limit} onPageChange={setPage} />
      </div>

      {/* Detail Drawer (Opens from right side) */}
      <Sheet open={showDetailDrawer} onOpenChange={(val) => { if (!val) setShowDetailDrawer(false); }}>
        <SheetContent className="w-full sm:max-w-[520px] md:max-w-[560px] border-l border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="px-6 py-4 border-b border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/60">
            <SheetTitle className="flex items-center gap-2 text-neutral-900 dark:text-white font-bold text-sm">
              <FileSignature size={17} className="text-[#0096B4]" />{t('labReportsManagementPage.details.title', 'Report Details')}
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 flex-1 overflow-y-auto bg-white dark:bg-[#0b0f19] text-neutral-700 dark:text-neutral-300">
            {detailLoading ? (
              <div className="flex flex-col items-center justify-center h-48 gap-3 text-[#0096B4]">
                <Loader2 size={26} className="animate-spin" />
                <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">{t('labReportsManagementPage.details.loading', 'Loading report details…')}</span>
              </div>
            ) : selectedReport ? (
              <div className="space-y-5 text-neutral-700 dark:text-neutral-300">
                {/* Identity */}
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-neutral-900 dark:text-white truncate">
                      {resolveLivePatientName(selectedReport) || (selectedReport.test_order_id ? orderMap.get(Number(selectedReport.test_order_id))?.patient_name : null) || <span className="text-neutral-400 font-normal text-sm">{t('labReportsManagementPage.details.patientNotAvailable', 'Patient not available')}</span>}
                    </h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 truncate">
                      {resolveLiveTestName(selectedReport) || (selectedReport.test_order_id ? orderMap.get(Number(selectedReport.test_order_id))?.test_name : null) || selectedReport.summary || <span className="text-neutral-400">{t('labReportsManagementPage.details.testNotAvailable', 'Test not available')}</span>}
                    </p>
                  </div>
                  <div className="shrink-0"><StatusBadge status={selectedReport.status} /></div>
                </div>

                {/* Core Info */}
                <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
                  <DetailField label={t('labReportsManagementPage.details.reportNumber', 'Report Number')} value={selectedReport.report_number || `#${selectedReport.id}`} />
                  <DetailField
                    label={t('labReportsManagementPage.details.testOrder', 'Test Order')}
                    value={
                      selectedReport.test_order_id
                        ? (orderMap.get(Number(selectedReport.test_order_id))?.order_number || `ORD-${selectedReport.test_order_id}`)
                        : '—'
                    }
                  />
                  <DetailField
                    label={t('labReportsManagementPage.details.doctor', 'Doctor')}
                    value={
                      resolveLiveDoctorName(selectedReport) ||
                      (selectedReport.test_order_id ? orderMap.get(Number(selectedReport.test_order_id))?.doctor_name : '') ||
                      ''
                    }
                  />
                  <DetailField label={t('labReportsManagementPage.details.generatedAt', 'Generated At')} value={formatDateTime(selectedReport.generated_at)} />
                  <DetailField label={t('labReportsManagementPage.details.createdAt', 'Created At')} value={formatDateTime(selectedReport.created_at)} />
                  {selectedReport.report_path && <div className="col-span-2"><DetailField label={t('labReportsManagementPage.details.reportPath', 'Report Path')} value={selectedReport.report_path} /></div>}
                </div>

                {/* Summary */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">{t('labReportsManagementPage.details.diagnosticSummary', 'Diagnostic Summary')}</p>
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap leading-relaxed min-h-[48px]">
                    {selectedReport.summary || <span className="text-neutral-400 dark:text-neutral-500 text-xs">{t('labReportsManagementPage.details.noSummaryProvided', 'No summary provided.')}</span>}
                  </div>
                </div>

                {/* Remarks */}
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">{t('labReportsManagementPage.details.remarks', 'Remarks')}</p>
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-wrap leading-relaxed min-h-[40px]">
                    {selectedReport.remarks || <span className="text-neutral-400 dark:text-neutral-500 text-xs">{t('labReportsManagementPage.details.noRemarksProvided', 'No remarks provided.')}</span>}
                  </div>
                </div>

                {/* Verification */}
                <div className="space-y-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">{t('labReportsManagementPage.details.verificationDetails', 'Verification Details')}</p>

                  <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/20 border border-teal-100 dark:border-teal-500/20">
                    <p className="text-xs font-bold text-teal-700 dark:text-teal-400 flex items-center gap-1.5 mb-2"><UserCheck size={13} />{t('labReportsManagementPage.details.technicianVerification', 'Technician Verification')}</p>
                    <div className="grid grid-cols-2 gap-3">
                      <DetailField label="Verified At" value={selectedReport.technician_verified_at ? formatDateTime(selectedReport.technician_verified_at) : null} />
                      <DetailField label="Verified By (ID)" value={selectedReport.technician_verified_by ?? null} />
                      {selectedReport.technician_remarks && <div className="col-span-2"><DetailField label="Remarks" value={selectedReport.technician_remarks} /></div>}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-500/20">
                    <p className="text-xs font-bold text-blue-700 dark:text-blue-400 flex items-center gap-1.5 mb-2"><Stethoscope size={13} />{t('labReportsManagementPage.details.doctorVerification', 'Doctor Verification')}</p>
                    <div className="grid grid-cols-2 gap-3">
                      <DetailField label="Verified At" value={selectedReport.doctor_verified_at ? formatDateTime(selectedReport.doctor_verified_at) : null} />
                      <DetailField label="Verified By (ID)" value={selectedReport.doctor_verified_by ?? null} />
                      {selectedReport.doctor_remarks && <div className="col-span-2"><DetailField label="Remarks" value={selectedReport.doctor_remarks} /></div>}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-500/20">
                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mb-2"><CheckCircle2 size={13} />{t('labReportsManagementPage.details.approval', 'Approval')}</p>
                    <div className="grid grid-cols-2 gap-3">
                      <DetailField label={t('labReportsManagementPage.details.approvedAt', 'Approved At')} value={selectedReport.approved_at ? formatDateTime(selectedReport.approved_at) : null} />
                      <DetailField label={t('labReportsManagementPage.details.approvedById', 'Approved By (ID)')} value={selectedReport.approved_by ?? null} />
                    </div>
                  </div>
                </div>

                {/* Timeline */}
                <div className="space-y-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5"><CalendarDays size={11} />{t('labReportsManagementPage.details.workflowTimeline', 'Workflow Timeline')}</p>
                  <WorkflowTimeline report={selectedReport} />
                </div>
              </div>
            ) : null}
          </SheetBody>

          {selectedReport && !detailLoading && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 shrink-0 bg-neutral-50 dark:bg-slate-900/80 border-t border-neutral-200 dark:border-white/10">
              <Button variant="outline" size="sm" onClick={() => setShowDetailDrawer(false)} className="text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10 hover:bg-neutral-100 dark:hover:bg-slate-800 cursor-pointer">
                {t('labReportsManagementPage.buttons.close', 'Close')}
              </Button>
              <div className="flex flex-wrap gap-2">
                {/* Download always visible */}
                <Button variant="outline" size="sm" onClick={() => handleDownload(selectedReport)} className="text-[#0096B4] dark:text-cyan-400 border-[#0096B4]/30 dark:border-cyan-500/30 hover:bg-[#0096B4]/5 dark:hover:bg-cyan-500/10 cursor-pointer" aria-label="Download">
                  <Download size={12} className="mr-1" />{t('labReportsManagementPage.buttons.download', 'Download')}
                </Button>

                {/* Lab-role-only actions */}
                {canDelete && (
                  <Button variant="outline" size="sm" onClick={() => setShowDeleteModal(true)} className="text-rose-500 dark:text-rose-400 border-rose-200 dark:border-rose-500/20 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer" aria-label="Delete">
                    <Trash2 size={12} className="mr-1" />{t('labReportsManagementPage.buttons.delete', 'Delete')}
                  </Button>
                )}
                {canVerifyTech && !selectedReport.technician_verified_at && (
                  <Button variant="outline" size="sm" onClick={() => { setTechnicianRemarks(''); setShowVerifyTechModal(true); }} className="text-teal-600 dark:text-teal-400 border-teal-200 dark:border-teal-500/30 hover:bg-teal-50 dark:hover:bg-teal-500/10 font-semibold cursor-pointer" aria-label="Verify Technician">
                    <UserCheck size={12} className="mr-1" />{t('labReportsManagementPage.buttons.verifyTech', 'Verify Tech')}
                  </Button>
                )}
                {canVerifyDoctor && selectedReport.technician_verified_at && !selectedReport.doctor_verified_at && (
                  <Button variant="outline" size="sm" onClick={() => { setDoctorRemarks(''); setShowVerifyDoctorModal(true); }} className="text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-500/30 hover:bg-blue-50 dark:hover:bg-blue-500/10 font-semibold cursor-pointer" aria-label="Verify Doctor">
                    <Stethoscope size={12} className="mr-1" />{t('labReportsManagementPage.buttons.verifyDoctor', 'Verify Doctor')}
                  </Button>
                )}

                {/* Reject: lab only */}
                {canReject && reportNotDecided && (
                  <Button variant="outline" size="sm" onClick={() => { setRejectionRemarks(''); setShowRejectModal(true); }} className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20 hover:bg-rose-50 dark:hover:bg-rose-500/10 font-semibold cursor-pointer" aria-label="Reject">
                    <XCircle size={12} className="mr-1" />{t('labReportsManagementPage.buttons.reject', 'Reject')}
                  </Button>
                )}

                {/* Approve: lab + doctor */}
                {canApprove && reportNotDecided && (
                  <Button size="sm" onClick={() => { setApprovalRemarks(''); setShowApproveModal(true); }} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer" aria-label="Approve">
                    <CheckCircle2 size={12} className="mr-1" />{t('labReportsManagementPage.buttons.approve', 'Approve')}
                  </Button>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Verify Technician Sheet (Opens from the right side) */}
      <Sheet open={showVerifyTechModal} onOpenChange={setShowVerifyTechModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-teal-500/10 text-teal-600 dark:text-teal-400">
                <UserCheck size={16} />
              </span>
              <span>Verify Technician</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Report Number</p>
              <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white">{selectedReport?.report_number || selectedReport?.id}</span>
            </div>
            <div>
              <label htmlFor="tech-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('labReportsManagementPage.modals.technicianRemarks', 'Technician Remarks')} <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="tech-remarks"
                className="w-full min-h-[120px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-teal-500 resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder="Enter verification remarks…"
                value={technicianRemarks}
                onChange={(e) => setTechnicianRemarks(e.target.value)}
              />
              {!technicianRemarks.trim() && <p className="text-[11px] text-rose-500 mt-1">Remarks are required.</p>}
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowVerifyTechModal(false)} disabled={actionLoading} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">{t('labReportsManagementPage.buttons.cancel', 'Cancel')}</Button>
            <Button onClick={handleVerifyTech} disabled={actionLoading || !technicianRemarks.trim()} className="bg-teal-600 hover:bg-teal-700 text-white cursor-pointer font-bold">
              {actionLoading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <UserCheck size={14} className="mr-1.5" />}
              {actionLoading ? 'Verifying…' : 'Verify Technician'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Verify Doctor Sheet (Opens from the right side) */}
      <Sheet open={showVerifyDoctorModal} onOpenChange={setShowVerifyDoctorModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <Stethoscope size={16} />
              </span>
              <span>{t('labReportsManagementPage.modals.verifyDoctorTitle', 'Verify Doctor')}</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Report Number</p>
              <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white">{selectedReport?.report_number || selectedReport?.id}</span>
            </div>
            <div>
              <label htmlFor="doctor-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('labReportsManagementPage.modals.doctorRemarks', 'Doctor Remarks')} <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="doctor-remarks"
                className="w-full min-h-[120px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder={t('labReportsManagementPage.modals.enterDoctorRemarks', 'Enter doctor verification remarks…')}
                value={doctorRemarks}
                onChange={(e) => setDoctorRemarks(e.target.value)}
              />
              {!doctorRemarks.trim() && <p className="text-[11px] text-rose-500 mt-1">Remarks are required.</p>}
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowVerifyDoctorModal(false)} disabled={actionLoading} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">{t('labReportsManagementPage.buttons.cancel', 'Cancel')}</Button>
            <Button onClick={handleVerifyDoctor} disabled={actionLoading || !doctorRemarks.trim()} className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer font-bold">
              {actionLoading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Stethoscope size={14} className="mr-1.5" />}
              {actionLoading ? t('labReportsManagementPage.buttons.verifying', 'Verifying…') : t('labReportsManagementPage.buttons.verifyDoctor', 'Verify Doctor')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Approve Report Sheet (Opens from the right side) */}
      <Sheet open={showApproveModal} onOpenChange={setShowApproveModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={16} />
              </span>
              <span>{t('labReportsManagementPage.modals.approveTitle', 'Approve Report')}</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-500/20 flex items-center justify-between">
              <div>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">{selectedReport?.report_number || `Report #${selectedReport?.id}`}</p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-300 mt-0.5">Status: <span className="font-bold">{selectedReport?.status || 'Unknown'}</span></p>
              </div>
              <CheckCircle2 size={24} className="text-emerald-500" />
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">{t('labReportsManagementPage.modals.approveConfirm', 'Are you sure you want to approve this report? This will finalize the report status.')}</p>
            <div>
              <label htmlFor="approve-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('labReportsManagementPage.modals.approvalRemarks', 'Approval Remarks')} <span className="text-neutral-400 dark:text-neutral-500 font-normal">{t('labReportsManagementPage.modals.optional', '(optional)')}</span>
              </label>
              <textarea
                id="approve-remarks"
                className="w-full min-h-[100px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder={t('labReportsManagementPage.modals.enterApproveRemarks', 'Optional approval remarks…')}
                value={approvalRemarks}
                onChange={(e) => setApprovalRemarks(e.target.value)}
              />
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowApproveModal(false)} disabled={actionLoading} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">{t('labReportsManagementPage.buttons.cancel', 'Cancel')}</Button>
            <Button onClick={handleApprove} disabled={actionLoading} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer">
              {actionLoading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <CheckCircle2 size={14} className="mr-1.5" />}
              {actionLoading ? t('labReportsManagementPage.buttons.approving', 'Approving…') : t('labReportsManagementPage.buttons.approve', 'Approve Report')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Reject Report Sheet (Opens from the right side) */}
      <Sheet open={showRejectModal} onOpenChange={setShowRejectModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <XCircle size={16} />
              </span>
              <span>Reject Report</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="flex items-center justify-between p-3 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10">
              <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Report Number</p>
              <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white">{selectedReport?.report_number || selectedReport?.id}</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">Please provide a reason for rejecting this report. This action cannot be undone.</p>
            <div>
              <label htmlFor="reject-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {t('labReportsManagementPage.modals.rejectionReason', 'Rejection Reason')} <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="reject-remarks"
                className="w-full min-h-[120px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-rose-500 resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder={t('labReportsManagementPage.modals.enterRejectionReason', 'Enter reason for rejection…')}
                value={rejectionRemarks}
                onChange={(e) => setRejectionRemarks(e.target.value)}
              />
              {!rejectionRemarks.trim() && <p className="text-[11px] text-rose-500 mt-1">Rejection reason is required.</p>}
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowRejectModal(false)} disabled={actionLoading} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">{t('labReportsManagementPage.buttons.cancel', 'Cancel')}</Button>
            <Button onClick={handleReject} disabled={actionLoading || !rejectionRemarks.trim()} className="bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer">
              {actionLoading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <XCircle size={14} className="mr-1.5" />}
              {actionLoading ? t('labReportsManagementPage.buttons.rejecting', 'Rejecting…') : t('labReportsManagementPage.buttons.reject', 'Reject Report')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Delete Report Sheet (Opens from the right side) */}
      <Sheet open={showDeleteModal} onOpenChange={setShowDeleteModal}>
        <SheetContent className="w-full sm:max-w-md bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <span className="p-1 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400">
                <Trash2 size={16} />
              </span>
              <span>{t('labReportsManagementPage.modals.deleteTitle', 'Delete Lab Report')}</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>
          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/20 border border-rose-100 dark:border-rose-500/20">
              <p className="text-sm font-semibold text-rose-800 dark:text-rose-300">{selectedReport?.report_number || `Report #${selectedReport?.id}`}</p>
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">Status: {selectedReport?.status || 'Unknown'}</p>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-500/20">
              <AlertCircle size={15} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 dark:text-amber-300 leading-relaxed">{t('labReportsManagementPage.modals.deleteWarning', 'This action is permanent and cannot be undone. All associated data will be permanently deleted.')}</p>
            </div>
          </SheetBody>
          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowDeleteModal(false)} disabled={actionLoading} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">{t('labReportsManagementPage.buttons.cancel', 'Cancel')}</Button>
            <Button onClick={handleDelete} disabled={actionLoading} className="bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer">
              {actionLoading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Trash2 size={14} className="mr-1.5" />}
              {actionLoading ? t('labReportsManagementPage.buttons.deleting', 'Deleting…') : t('labReportsManagementPage.buttons.delete', 'Delete Report')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Create Report Sheet (Opens from the right side) */}
      <Sheet open={showCreateModal} onOpenChange={setShowCreateModal}>
        <SheetContent className="w-full sm:max-w-md md:max-w-lg lg:max-w-xl bg-white dark:bg-[#0b0f19] border-l border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white p-0 flex flex-col shadow-2xl">
          <SheetHeader className="p-4 sm:p-5 border-b border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-slate-900/60 text-left">
            <SheetTitle className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
              <span className="p-1 rounded-md bg-[#0096B4]/10 text-[#0096B4]">
                <FilePlus size={16} />
              </span>
              <span>{t('labReportsManagementPage.modals.createTitle', 'Create Lab Report')}</span>
            </SheetTitle>
            <SheetCloseButton className="text-neutral-400 hover:text-neutral-700 dark:hover:text-white" />
          </SheetHeader>

          <SheetBody className="p-5 space-y-4 flex-1 overflow-y-auto text-xs bg-white dark:bg-[#0b0f19]">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {t('labReportsManagementPage.modals.createDesc', 'Create a new lab report by providing the test order reference and diagnostic summary.')}
            </p>
            <div>
              <label htmlFor="create-order-id" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Test Order <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                options={testOrderOptions}
                value={createForm.test_order_id}
                onChange={(val) => {
                  const orderIdNum = Number(val);
                  const matchingResult = orderIdNum > 0
                    ? availableResults.find((r) => Number(r?.test_order_id) === orderIdNum)
                    : undefined;
                  setCreateForm((f) => ({
                    ...f,
                    test_order_id: val,
                    test_result_id: matchingResult?.id != null ? String(matchingResult.id) : '',
                  }));
                }}
                placeholder={ordersLoading ? t('labReportsManagementPage.modals.loadingOrders', 'Loading orders...') : t('labReportsManagementPage.modals.selectTestOrder', 'Select a test order')}
                searchPlaceholder={t('labReportsManagementPage.modals.searchOrderPlaceholder', 'Search order number, patient or test...')}
                disabled={ordersLoading}
                className="w-full"
              />
            </div>
            <div>
              <label htmlFor="create-result-id" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Test Result <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                options={testResultOptions}
                value={createForm.test_result_id}
                onChange={(val) => {
                  const selectedRes = availableResults.find((r) => String(r?.id) === String(val));
                  setCreateForm((f) => ({
                    ...f,
                    test_result_id: val,
                    test_order_id: f.test_order_id || (selectedRes?.test_order_id ? String(selectedRes.test_order_id) : ''),
                  }));
                }}
                placeholder={resultsLoading ? 'Loading test results...' : 'Select a test result'}
                searchPlaceholder="Search result ID, parameter or value..."
                disabled={resultsLoading}
                className="w-full"
              />
            </div>
            <div>
              <label htmlFor="create-summary" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Diagnostic Summary <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="create-summary"
                className="w-full max-w-full min-h-[90px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#0096B4] resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder={t('labReportsManagementPage.modals.enterDiagnosticSummary', 'Enter diagnostic summary…')}
                value={createForm.summary}
                onChange={(e) => setCreateForm((f) => ({ ...f, summary: e.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="create-remarks" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Remarks <span className="text-neutral-400 dark:text-neutral-500 font-normal">(optional)</span>
              </label>
              <textarea
                id="create-remarks"
                className="w-full max-w-full min-h-[80px] rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900/80 text-neutral-900 dark:text-white p-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#0096B4] resize-none placeholder:text-neutral-400 dark:placeholder:text-neutral-500 shadow-sm"
                placeholder={t('labReportsManagementPage.modals.enterRemarks', 'Enter remarks…')}
                value={createForm.remarks}
                onChange={(e) => setCreateForm((f) => ({ ...f, remarks: e.target.value }))}
              />
            </div>
          </SheetBody>

          <div className="flex justify-end gap-2 p-4 border-t border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900/80">
            <Button variant="outline" onClick={() => setShowCreateModal(false)} disabled={actionLoading} className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-slate-800 cursor-pointer">{t('labReportsManagementPage.buttons.cancel', 'Cancel')}</Button>
            <Button onClick={handleCreate} disabled={actionLoading || !createForm.test_order_id.trim() || !createForm.test_result_id.trim() || !createForm.summary.trim()} className="bg-[#0096B4] hover:bg-[#00829c] text-white font-semibold cursor-pointer">
              {actionLoading ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <FilePlus size={14} className="mr-1.5" />}
              {actionLoading ? t('labReportsManagementPage.buttons.creating', 'Creating…') : t('labReportsManagementPage.buttons.createReport', 'Create Report')}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

    </ResponsiveLayout>
  );
}
