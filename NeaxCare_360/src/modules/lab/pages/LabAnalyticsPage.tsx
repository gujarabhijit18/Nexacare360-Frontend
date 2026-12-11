import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Activity,
  ScanLine,
  UploadCloud,
  Check,
  Search,
  RefreshCw,
  Sparkles,
  ShieldAlert,
  DollarSign,
  Users,
  Award,
  Zap,
  Loader2,
} from 'lucide-react';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageTitleBlock } from '@/components/ui/typography';
import { Pagination } from '@/components/ui/Pagination';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';
import { SearchableSelect, type SearchableSelectOption } from '@/components/ui/SearchableSelect';
import api, { clearApiCache, hasApiAccessToken, listLabOrdersApi, type LabOrder } from '@/api/api';
import { resolveLiveOrderNumber, resolveLivePatientName, resolveLiveTestName, resolveLiveDoctorName } from '../services/labLiveMappers';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { useApiQuery } from '@/shared/performance';

// ── Interfaces matching Real Backend Analytics API ────────────────────────────

export interface CategoryVolumeMetric {
  category: string;
  count: number;
  percentage?: number;
}

export interface TurnaroundTrendMetric {
  label: string;
  avg_hours: number;
}

export interface CategoryPerformanceMetric {
  category: string;
  total_tests: number;
  approved_reports: number;
  avg_turnaround_hours: number;
  completion_rate: number;
  abnormal_rate: number;
}

export interface DailyReportSummary {
  total_reports: number;
  approved_reports: number;
  pending_reports: number;
}

export interface MonthlyReportSummary {
  total_reports: number;
  approved_reports: number;
  pending_reports: number;
}

export interface RevenueReport {
  total_revenue: number;
  period_revenue: number;
  currency: string;
}

export interface StaffPerformanceMetric {
  staff_name: string;
  samples_collected: number;
  avg_turnaround_hours: number;
}

export interface PerformanceTracking {
  overall_efficiency: number;
  metrics?: StaffPerformanceMetric[];
}

export interface LabAnalyticsSummaryResponse {
  total_approved_reports: number;
  approved_reports_growth_percentage?: number;
  approved_reports_subtext?: string;
  avg_turnaround_hours: number;
  turnaround_target_benchmark_hours?: number;
  turnaround_subtext?: string;
  abnormal_detect_rate: number;
  abnormal_detect_subtext?: string;
  completion_rate: number;
  completion_rate_subtext?: string;
  volume_by_category?: CategoryVolumeMetric[];
  turnaround_time_trend?: TurnaroundTrendMetric[];
  category_performance_metrics?: CategoryPerformanceMetric[];
  daily_report_summary?: DailyReportSummary;
  monthly_report_summary?: MonthlyReportSummary;
  revenue_report?: RevenueReport;
  performance_tracking?: PerformanceTracking;
}

export interface CriticalAlertItem {
  result_id: number;
  test_order_id: number;
  order_number: string;
  patient_id: number;
  parameter_name: string;
  result_value: string;
  entered_at: string | null;
}

export interface OcrExtractionItem {
  id?: number;
  parameter_name: string;
  result_value: string;
  unit?: string;
  normal_range?: string;
  remarks?: string;
  is_critical?: boolean;
}

export interface OcrExtractionData {
  id: number;
  test_order_id: number;
  patient_id?: number;
  report_id?: number;
  extracted_patient_code?: string;
  extracted_first_name?: string;
  extracted_last_name?: string;
  file_path?: string;
  status: string;
  model_used?: string;
  extracted_by?: number;
  items: OcrExtractionItem[];
  created_at: string;
}

const CATEGORY_COLORS = [
  '#0096B4',
  '#3b82f6',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#6366f1',
];

// Helper to clean backend raw category string
const formatCategoryName = (name: string): string => {
  if (!name || name === 'string' || name.toLowerCase() === 'null') {
    return 'OTHER_CATEGORY';
  }
  return name;
};

// Zero-state schema for analytics when waiting for API or on empty response
const EMPTY_ANALYTICS_DATA: LabAnalyticsSummaryResponse = {
  total_approved_reports: 0,
  approved_reports_growth_percentage: 0,
  approved_reports_subtext: '',
  avg_turnaround_hours: 0,
  turnaround_target_benchmark_hours: 3.0,
  turnaround_subtext: '',
  abnormal_detect_rate: 0,
  abnormal_detect_subtext: '',
  completion_rate: 0,
  completion_rate_subtext: '',
  volume_by_category: [],
  turnaround_time_trend: [],
  category_performance_metrics: [],
  daily_report_summary: {
    total_reports: 0,
    approved_reports: 0,
    pending_reports: 0,
  },
  monthly_report_summary: {
    total_reports: 0,
    approved_reports: 0,
    pending_reports: 0,
  },
  revenue_report: {
    total_revenue: 0,
    period_revenue: 0,
    currency: 'USD',
  },
  performance_tracking: {
    overall_efficiency: 0,
    metrics: [],
  },
};

export function LabAnalyticsPage() {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [searchParams] = useSearchParams();
  const resolveAnalyticsTab = (raw: string | null): 'analytics' | 'critical' | 'ocr' => {
    const tVal = String(raw || '').trim().toLowerCase();
    if (tVal === 'critical' || tVal === 'alerts') return 'critical';
    if (tVal === 'ocr') return 'ocr';
    return 'analytics';
  };

  // Active view tab
  const [activeTab, setActiveTab] = useState<'analytics' | 'critical' | 'ocr'>(() =>
    resolveAnalyticsTab(searchParams.get('tab'))
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab !== null) {
      setActiveTab(resolveAnalyticsTab(paramTab));
    }
  }, [searchParams]);

  // Filter state
  const [timeFilter, setTimeFilter] = useState<'7_days' | '30_days' | 'month' | 'custom'>('7_days');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [appliedStartDate, setAppliedStartDate] = useState('');
  const [appliedEndDate, setAppliedEndDate] = useState('');
  const [categorySearch, setCategorySearch] = useState('');

  // Critical alert search
  const [alertSearch, setAlertSearch] = useState('');

  // OCR state
  const [ocrOrderId, setOcrOrderId] = useState<string>('');
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrUploading, setOcrUploading] = useState(false);
  const [ocrExtraction, setOcrExtraction] = useState<OcrExtractionData | null>(null);
  const [ocrRemarks, setOcrRemarks] = useState('');
  const [ocrApproving, setOcrApproving] = useState(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── 1. Fetch Analytics API (/api/v1/lab/dashboard/analytics with /api/v1/lab/analytics fallback)
  const analyticsQueryKey = useMemo(() => {
    if (timeFilter === 'custom') {
      return ['lab-analytics-summary', timeFilter, appliedStartDate, appliedEndDate] as const;
    }
    return ['lab-analytics-summary', timeFilter] as const;
  }, [timeFilter, appliedStartDate, appliedEndDate]);

  const {
    data: rawAnalyticsData,
    refetch: refetchAnalytics,
    isFetching: analyticsFetching,
  } = useApiQuery({
    queryKey: analyticsQueryKey,
    queryFn: async () => {
      const params: Record<string, string> = {
        filter: timeFilter,
        time_filter: timeFilter,
      };
      if (timeFilter === 'custom') {
        if (appliedStartDate) params.start_date = appliedStartDate;
        if (appliedEndDate) params.end_date = appliedEndDate;
      }

      // 1. Primary endpoint: /lab/dashboard/analytics (officially documented in backend OpenAPI schema)
      try {
        const res = await api.get('/lab/dashboard/analytics', {
          params,
          headers: { 'Cache-Control': 'no-cache' },
        });
        const raw = res.data ?? res;
        const data = (raw && typeof raw === 'object' && 'data' in raw && raw.data) ? raw.data : raw;
        if (data && typeof data === 'object' && Object.keys(data).length > 0) {
          return data as LabAnalyticsSummaryResponse;
        }
      } catch (primaryErr) {
        // Fallback to /lab/analytics alias if primary fails
        try {
          const aliasRes = await api.get('/lab/analytics', {
            params,
            headers: { 'Cache-Control': 'no-cache' },
          });
          const rawAlias = aliasRes.data ?? aliasRes;
          const aliasData = (rawAlias && typeof rawAlias === 'object' && 'data' in rawAlias && rawAlias.data) ? rawAlias.data : rawAlias;
          if (aliasData && typeof aliasData === 'object' && Object.keys(aliasData).length > 0) {
            return aliasData as LabAnalyticsSummaryResponse;
          }
        } catch {
          // Fallback to empty structure to prevent TanStack Query infinite error refetch loops
          return EMPTY_ANALYTICS_DATA;
        }
      }

      return EMPTY_ANALYTICS_DATA;
    },
    cachePolicy: 'dynamic',
    retry: false,
    refetchOnWindowFocus: false,
    enabled: hasApiAccessToken(),
  });

  // ── 2. Fetch Critical Alerts API (/api/v1/lab/critical-alerts)
  const {
    data: rawCriticalAlerts,
    refetch: refetchCriticalAlerts,
    isFetching: alertsFetching,
  } = useApiQuery({
    queryKey: ['lab-critical-alerts-feed'],
    queryFn: async () => {
      try {
        const res = await api.get('/lab/critical-alerts', {
          headers: { 'Cache-Control': 'no-cache' },
        });
        const d = res.data?.data ?? res.data;
        if (Array.isArray(d)) return d as CriticalAlertItem[];
        if (d?.items && Array.isArray(d.items)) return d.items as CriticalAlertItem[];
        return [] as CriticalAlertItem[];
      } catch (err) {
        console.warn('Critical alerts feed unavailable, using empty fallback:', err);
        return [] as CriticalAlertItem[];
      }
    },
    cachePolicy: 'dynamic',
    retry: false,
    refetchOnWindowFocus: false,
    enabled: hasApiAccessToken(),
  });

  const criticalAlerts: CriticalAlertItem[] = useMemo(() => {
    if (!rawCriticalAlerts) return [];
    if (Array.isArray(rawCriticalAlerts)) return rawCriticalAlerts;
    return [];
  }, [rawCriticalAlerts]);

  // ── 3. Fetch Lab Orders for OCR Dropdown Association ─────────────────────────
  const {
    data: rawOrdersData,
    refetch: refetchOrders,
    isLoading: ordersLoading,
    isFetching: ordersFetching,
  } = useApiQuery({
    queryKey: ['lab-orders-for-ocr-dropdown'],
    queryFn: async () => {
      try {
        const res = await listLabOrdersApi({ page: 1, size: 200, sort_by: 'ordered_at', sort_order: 'desc' });
        return res;
      } catch (err) {
        console.warn('Failed to fetch lab orders for OCR dropdown:', err);
        return null;
      }
    },
    cachePolicy: 'dynamic',
    retry: false,
    refetchOnWindowFocus: false,
    enabled: hasApiAccessToken(),
  });

  const availableOrders = useMemo<LabOrder[]>(() => {
    if (!rawOrdersData) return [];
    const raw = rawOrdersData as any;
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.data)) return raw.data;
    if (Array.isArray(raw?.data?.items)) return raw.data.items;
    if (Array.isArray(raw?.items)) return raw.items;
    return [];
  }, [rawOrdersData]);

  const testOrderOptions = useMemo<SearchableSelectOption[]>(() => {
    return availableOrders.map((order) => {
      const orderNum = resolveLiveOrderNumber(order) || t('labAnalyticsPage.ocr.orderNum', { id: order.id });
      const patient = resolveLivePatientName(order) || t('labAnalyticsPage.ocr.patientFallback');
      const testName = resolveLiveTestName(order) || t('labAnalyticsPage.ocr.diagnosticTest');
      const doctor = resolveLiveDoctorName(order);
      const status = order.status ? order.status.replace(/_/g, ' ').toUpperCase() : '';
      const orderDate = order.ordered_at || (order as any).created_at;
      const formattedDate = orderDate ? new Date(orderDate).toLocaleDateString() : '';

      return {
        value: String(order.id),
        label: `${orderNum} — ${patient}`,
        subLabel: testName,
        badge: status || undefined,
        details: [doctor, formattedDate].filter(Boolean).join(' • ') || undefined,
      };
    });
  }, [availableOrders, t]);

  const selectedOrder = useMemo(() => {
    if (!ocrOrderId) return null;
    return availableOrders.find((o) => String(o.id) === String(ocrOrderId)) || null;
  }, [availableOrders, ocrOrderId]);

  const isRefreshing = analyticsFetching || alertsFetching || ordersFetching || isManualRefreshing;
  const isPageRefreshing = isManualRefreshing || analyticsFetching || alertsFetching || (activeTab === 'ocr' && ordersFetching);

  // Unified refresh handler
  const handleRefreshAll = useCallback(async () => {
    setIsManualRefreshing(true);
    try {
      clearApiCache('/lab/dashboard/analytics');
      clearApiCache('/lab/analytics');
      clearApiCache('/lab/critical-alerts');
      clearApiCache('/lab/orders');
      await Promise.all([
        refetchAnalytics(),
        refetchCriticalAlerts(),
        refetchOrders(),
      ]);
    } catch {
      toast.error(t('labAnalyticsPage.toasts.refreshError'));
    } finally {
      setIsManualRefreshing(false);
    }
  }, [refetchAnalytics, refetchCriticalAlerts, refetchOrders, toast, t]);

  const handleTimeFilterSelect = (filter: '7_days' | '30_days' | 'month' | 'custom') => {
    setTimeFilter(filter);
    if (filter !== 'custom') {
      setAppliedStartDate('');
      setAppliedEndDate('');
    }
  };

  const handleApplyDates = () => {
    setAppliedStartDate(startDate);
    setAppliedEndDate(endDate);
  };

  // ── Real Data Resolution (Merge live API data seamlessly with full schema) ─

  const analytics = useMemo<LabAnalyticsSummaryResponse>(() => {
    const raw = (rawAnalyticsData as any)?.data && typeof (rawAnalyticsData as any).data === 'object'
      ? (rawAnalyticsData as any).data
      : rawAnalyticsData;

    if (raw && typeof raw === 'object' && Object.keys(raw).length > 0) {
      return {
        ...EMPTY_ANALYTICS_DATA,
        ...raw,
        volume_by_category: Array.isArray(raw.volume_by_category)
          ? raw.volume_by_category.map((item: any) => ({
            ...item,
            category: formatCategoryName(item.category),
          }))
          : [],
        turnaround_time_trend: Array.isArray(raw.turnaround_time_trend)
          ? raw.turnaround_time_trend
          : [],
        category_performance_metrics: Array.isArray(raw.category_performance_metrics)
          ? raw.category_performance_metrics.map((item: any) => ({
            ...item,
            category: formatCategoryName(item.category),
          }))
          : [],
        daily_report_summary: raw.daily_report_summary || EMPTY_ANALYTICS_DATA.daily_report_summary,
        monthly_report_summary: raw.monthly_report_summary || EMPTY_ANALYTICS_DATA.monthly_report_summary,
        revenue_report: raw.revenue_report || EMPTY_ANALYTICS_DATA.revenue_report,
        performance_tracking: raw.performance_tracking || EMPTY_ANALYTICS_DATA.performance_tracking,
      };
    }
    return EMPTY_ANALYTICS_DATA;
  }, [rawAnalyticsData]);

  // KPI Metrics
  const totalApproved = analytics.total_approved_reports ?? 0;
  const growthPercentage = analytics.approved_reports_growth_percentage ?? 0;
  const approvedSubtext = analytics.approved_reports_subtext || t('labAnalyticsPage.kpi.approvedSubtext', { count: totalApproved });

  const avgTurnaround = analytics.avg_turnaround_hours ?? 0;
  const turnaroundBenchmark = analytics.turnaround_target_benchmark_hours ?? 3.0;
  const turnaroundSubtext = analytics.turnaround_subtext || t('labAnalyticsPage.kpi.turnaroundSubtext', { hours: turnaroundBenchmark });

  const abnormalRate = analytics.abnormal_detect_rate ?? 0;
  const abnormalSubtext = analytics.abnormal_detect_subtext || t('labAnalyticsPage.kpi.abnormalSubtext');

  const completionRate = analytics.completion_rate ?? 0;
  const completionSubtext = analytics.completion_rate_subtext || t('labAnalyticsPage.kpi.completionSubtext');

  const revenueReport = analytics.revenue_report;
  const performanceTracking = analytics.performance_tracking;

  // Chart 1: Volume by Diagnostic Category
  const categoryChartData = useMemo(() => {
    const list = analytics.volume_by_category || [];
    return list.map((item, idx) => ({
      name: item.category === 'OTHER_CATEGORY' ? t('labAnalyticsPage.metrics.otherCategory') : item.category,
      count: item.count,
      percentage: item.percentage ?? 0,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));
  }, [analytics, t]);

  const totalCategoryTests = useMemo(() => {
    return categoryChartData.reduce((acc, curr) => acc + curr.count, 0);
  }, [categoryChartData]);

  // Chart 2: Turnaround Time Trend
  const tatTrendData = useMemo(() => {
    const list = analytics.turnaround_time_trend || [];
    return list.map((item) => ({
      label: item.label,
      hours: Number((item.avg_hours ?? 0).toFixed(1)),
      benchmark: turnaroundBenchmark,
    }));
  }, [analytics, turnaroundBenchmark]);

  const bestTatItem = useMemo(() => {
    if (tatTrendData.length === 0) return null;
    return tatTrendData.reduce((prev, curr) => (curr.hours < prev.hours ? curr : prev), tatTrendData[0]);
  }, [tatTrendData]);

  const allWithinBenchmark = useMemo(() => {
    if (tatTrendData.length === 0) return true;
    return tatTrendData.every((item) => item.hours <= turnaroundBenchmark);
  }, [tatTrendData, turnaroundBenchmark]);

  // Table Data: Category Performance Metrics
  const categoryMetrics = useMemo(() => {
    const list = analytics.category_performance_metrics || [];
    if (!categorySearch.trim()) return list;
    return list.filter((m) =>
      m.category.toLowerCase().includes(categorySearch.toLowerCase().trim())
    );
  }, [analytics, categorySearch]);

  const [catPage, setCatPage] = useState(1);
  const [catPageSize, setCatPageSize] = useState(10);
  const totalCatItems = categoryMetrics.length;
  const totalCatPages = Math.max(1, Math.ceil(totalCatItems / catPageSize));

  const paginatedCategoryMetrics = useMemo(() => {
    const start = (catPage - 1) * catPageSize;
    return categoryMetrics.slice(start, start + catPageSize);
  }, [categoryMetrics, catPage, catPageSize]);

  // Filtered Critical Alerts
  const filteredAlerts = useMemo(() => {
    if (!alertSearch.trim()) return criticalAlerts;
    const q = alertSearch.toLowerCase().trim();
    return criticalAlerts.filter(
      (a) =>
        a.order_number?.toLowerCase().includes(q) ||
        a.parameter_name?.toLowerCase().includes(q) ||
        a.result_value?.toLowerCase().includes(q)
    );
  }, [criticalAlerts, alertSearch]);

  const [alertPage, setAlertPage] = useState(1);
  const [alertPageSize, setAlertPageSize] = useState(10);
  const totalAlertItems = filteredAlerts.length;
  const totalAlertPages = Math.max(1, Math.ceil(totalAlertItems / alertPageSize));

  const paginatedAlerts = useMemo(() => {
    const start = (alertPage - 1) * alertPageSize;
    return filteredAlerts.slice(start, start + alertPageSize);
  }, [filteredAlerts, alertPage, alertPageSize]);

  // OCR Paginated Items
  const [ocrPage, setOcrPage] = useState(1);
  const [ocrPageSize, setOcrPageSize] = useState(10);
  const ocrItems = useMemo(() => ocrExtraction?.items || [], [ocrExtraction]);
  const totalOcrItems = ocrItems.length;
  const totalOcrPages = Math.max(1, Math.ceil(totalOcrItems / ocrPageSize));

  const paginatedOcrItems = useMemo(() => {
    const start = (ocrPage - 1) * ocrPageSize;
    return ocrItems.slice(start, start + ocrPageSize);
  }, [ocrItems, ocrPage, ocrPageSize]);

  // ── OCR Handlers (APIs 3, 4, 5) ─────────────────────────────────────────────

  const handleOcrFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setOcrFile(e.target.files[0]);
    }
  };

  const handleProcessOcr = async (e: React.FormEvent) => {
    e.preventDefault();
    const orderIdNum = parseInt(ocrOrderId, 10);
    if (!ocrOrderId || isNaN(orderIdNum) || orderIdNum <= 0) {
      toast.error(t('labAnalyticsPage.toasts.invalidOrder'));
      return;
    }
    if (!ocrFile) {
      toast.error(t('labAnalyticsPage.toasts.fileRequired'));
      return;
    }

    setOcrUploading(true);
    setOcrExtraction(null);

    try {
      const formData = new FormData();
      formData.append('order_id', String(orderIdNum));
      formData.append('file', ocrFile);

      const res = await api.post('/lab/reports/ocr', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const responseData = res.data?.data ?? res.data;
      const extractionId = responseData?.id || responseData?.extraction_id;

      if (extractionId) {
        const getRes = await api.get(`/lab/ocr/${extractionId}`);
        const fullData = (getRes.data?.data ?? getRes.data) as OcrExtractionData;
        setOcrExtraction(fullData);
      } else if (responseData?.items) {
        setOcrExtraction(responseData as OcrExtractionData);
      }

      toast.success(t('labAnalyticsPage.toasts.ocrSuccess', { id: orderIdNum }));
    } catch (err: unknown) {
      console.error('OCR Processing error:', err);
      const apiErr = err as { response?: { data?: { message?: string; detail?: string } } };
      const msg = apiErr.response?.data?.message || apiErr.response?.data?.detail || t('labAnalyticsPage.toasts.ocrFailed');
      toast.error(msg);
    } finally {
      setOcrUploading(false);
    }
  };

  const handleApproveOcr = async () => {
    if (!ocrExtraction || !ocrExtraction.id) {
      toast.error(t('labAnalyticsPage.toasts.noExtraction'));
      return;
    }

    setOcrApproving(true);
    try {
      const payload = {
        report_remarks: ocrRemarks || t('labAnalyticsPage.toasts.defaultApproveRemarks'),
        items: ocrExtraction.items.map((item) => ({
          id: item.id || 0,
          parameter_name: item.parameter_name,
          result_value: item.result_value,
          unit: item.unit || '',
          normal_range: item.normal_range || '',
          remarks: item.remarks || '',
          is_critical: Boolean(item.is_critical),
        })),
      };

      await api.post(`/lab/ocr/${ocrExtraction.id}/approve`, payload);

      toast.success(t('labAnalyticsPage.toasts.approveSuccess', { id: ocrExtraction.id }));

      setOcrExtraction(null);
      setOcrFile(null);
      setOcrOrderId('');
      setOcrRemarks('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await handleRefreshAll();
    } catch (err: unknown) {
      console.error('OCR Approval error:', err);
      const apiErr = err as { response?: { data?: { message?: string; detail?: string } } };
      const msg = apiErr.response?.data?.message || apiErr.response?.data?.detail || t('labAnalyticsPage.toasts.approveFailed');
      toast.error(msg);
    } finally {
      setOcrApproving(false);
    }
  };

  return (
    <ResponsiveLayout
      className="space-y-6 text-neutral-900 dark:text-white"
      fullWidth
      padding="none"
      noOverflow
    >
      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <PageTitleBlock
          className="min-w-0 flex-1"
          title={
            <div className="flex items-center gap-3 flex-wrap">
              <span>{t('labAnalyticsPage.title')}</span>
              <Badge variant="default" className="bg-[#0096B4]/10 dark:bg-[#0096B4]/20 text-[#0096B4] dark:text-cyan-400 border-[#0096B4]/20 dark:border-cyan-500/30 gap-1 font-mono text-[10px] uppercase">
                <Sparkles size={11} className="text-[#0096B4] dark:text-cyan-400" />
                {t('labAnalyticsPage.liveBadge')}
              </Badge>
            </div>
          }
          subtitle={t('labAnalyticsPage.subtitle')}
        />

        {/* Action Bar & Controls */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2.5 shrink-0 w-full lg:w-auto">
          {/* Time Filter Pills */}
          <div className="flex bg-neutral-100 dark:bg-slate-800/80 p-1 rounded-lg border border-neutral-200 dark:border-white/10 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => handleTimeFilterSelect('7_days')}
              className={`px-3 py-1.5 rounded-md transition-all cursor-pointer whitespace-nowrap ${timeFilter === '7_days'
                  ? 'bg-[#0096B4] text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-700/60'
                }`}
            >
              {t('labAnalyticsPage.filter7Days')}
            </button>
            <button
              type="button"
              onClick={() => handleTimeFilterSelect('30_days')}
              className={`px-3 py-1.5 rounded-md transition-all cursor-pointer whitespace-nowrap ${timeFilter === '30_days'
                  ? 'bg-[#0096B4] text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-700/60'
                }`}
            >
              {t('labAnalyticsPage.filter30Days')}
            </button>
            <button
              type="button"
              onClick={() => handleTimeFilterSelect('month')}
              className={`px-3 py-1.5 rounded-md transition-all cursor-pointer whitespace-nowrap ${timeFilter === 'month'
                  ? 'bg-[#0096B4] text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-700/60'
                }`}
            >
              {t('labAnalyticsPage.filterMonth')}
            </button>
            <button
              type="button"
              onClick={() => handleTimeFilterSelect('custom')}
              className={`px-3 py-1.5 rounded-md transition-all cursor-pointer whitespace-nowrap ${timeFilter === 'custom'
                  ? 'bg-[#0096B4] text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-700/60'
                }`}
            >
              {t('labAnalyticsPage.filterCustom')}
            </button>
          </div>

          <RefreshButton
            onRefresh={handleRefreshAll}
            loading={isRefreshing}
            className="border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:bg-neutral-50 dark:hover:bg-slate-800 text-neutral-600 dark:text-neutral-300 h-9"
          />
        </div>
      </div>

      {/* Custom Date Pickers (if Custom filter is selected) */}
      {timeFilter === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 p-3 bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl shadow-sm">
          <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
            <Calendar size={14} className="text-[#0096B4] dark:text-cyan-400" />
            <span>{t('labAnalyticsPage.startDate')}</span>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-36 h-8 text-xs bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300">
            <Calendar size={14} className="text-[#0096B4] dark:text-cyan-400" />
            <span>{t('labAnalyticsPage.endDate')}</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-36 h-8 text-xs bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white"
            />
          </div>
          <Button
            size="sm"
            onClick={handleApplyDates}
            disabled={isRefreshing}
            className="h-8 text-xs bg-[#0096B4] hover:bg-[#00829c] text-white cursor-pointer"
          >
            {isRefreshing ? (
              <>
                <RefreshCw size={12} className="mr-1 animate-spin" />
                {t('labAnalyticsPage.applying')}
              </>
            ) : (
              t('labAnalyticsPage.applyDates')
            )}
          </Button>
        </div>
      )}

      {isPageRefreshing ? (
        <div className="bg-white dark:bg-[#0b0f19] rounded-xl border border-neutral-200 dark:border-white/10 shadow-sm min-h-[420px] flex flex-col items-center justify-center gap-3">
          <Loader2 size={30} className="text-[#0096B4] dark:text-cyan-400 animate-spin" />
          <p className="text-sm font-medium text-neutral-600 dark:text-neutral-300">
            {t('common.refreshing', 'Refreshing...')}
          </p>
        </div>
      ) : (
        <>
      {/* ── Navigation Tabs ────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl p-1.5 shadow-sm w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === 'analytics'
              ? 'bg-[#0096B4] text-white shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-slate-800'
            }`}
        >
          <BarChart3 size={15} />
          {t('labAnalyticsPage.tabPerformance')}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('critical')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer relative ${activeTab === 'critical'
              ? 'bg-rose-500 text-white shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-slate-800'
            }`}
        >
          <ShieldAlert size={15} />
          {t('labAnalyticsPage.tabCritical')}
          {criticalAlerts.length > 0 && (
            <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-white/20 px-1.5 text-[10px] font-extrabold text-white">
              {criticalAlerts.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('ocr')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === 'ocr'
              ? 'bg-[#0096B4] text-white shadow-sm'
              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-slate-800'
            }`}
        >
          <ScanLine size={15} />
          {t('labAnalyticsPage.tabOcr')}
        </button>
      </div>

      {/* ── TAB 1: DIAGNOSTIC PERFORMANCE ──────────────────────────────────── */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Executive KPI Cards Grid (6 cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {/* 1. Approved Reports */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[110px] transition-colors">
              <div className="flex justify-between items-start">
                <div className="space-y-1 min-w-0">
                  <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {t('labAnalyticsPage.kpi.approvedReports')}
                  </span>
                  <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{totalApproved}</h3>
                </div>
                <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
              </div>
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-2 truncate flex items-center gap-1">
                {growthPercentage !== 0 && !approvedSubtext.includes(`${growthPercentage}`) && (
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                    +{growthPercentage}.0%
                  </span>
                )}
                <span className={approvedSubtext.startsWith('+') ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''}>
                  {approvedSubtext}
                </span>
              </p>
            </div>

            {/* 2. Avg Turnaround Time */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[110px] transition-colors">
              <div className="flex justify-between items-start">
                <div className="space-y-1 min-w-0">
                  <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {t('labAnalyticsPage.kpi.avgTurnaround')}
                  </span>
                  <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">
                    {t('labAnalyticsPage.kpi.hours', { hours: avgTurnaround.toFixed(1) })}
                  </h3>
                </div>
                <Clock size={20} className="text-[#0096B4] dark:text-cyan-400 shrink-0" />
              </div>
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-2 truncate">{turnaroundSubtext}</p>
            </div>

            {/* 3. Abnormal Detect Rate */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[110px] transition-colors">
              <div className="flex justify-between items-start">
                <div className="space-y-1 min-w-0">
                  <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {t('labAnalyticsPage.kpi.abnormalRate')}
                  </span>
                  <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{abnormalRate}%</h3>
                </div>
                <AlertTriangle size={20} className="text-amber-500 shrink-0" />
              </div>
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-2 truncate">{abnormalSubtext}</p>
            </div>

            {/* 4. Completion Rate */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[110px] transition-colors">
              <div className="flex justify-between items-start">
                <div className="space-y-1 min-w-0">
                  <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {t('labAnalyticsPage.kpi.completionRate')}
                  </span>
                  <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{completionRate}%</h3>
                </div>
                <Activity size={20} className="text-blue-500 shrink-0" />
              </div>
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-2 truncate">{completionSubtext}</p>
            </div>

            {/* 5. Overall Workflow Efficiency */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[110px] transition-colors">
              <div className="flex justify-between items-start">
                <div className="space-y-1 min-w-0">
                  <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {t('labAnalyticsPage.kpi.labEfficiency')}
                  </span>
                  <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">
                    {performanceTracking?.overall_efficiency ?? 0}%
                  </h3>
                </div>
                <Award size={20} className="text-purple-500 shrink-0" />
              </div>
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-2 truncate">{t('labAnalyticsPage.kpi.operationalIndex')}</p>
            </div>

            {/* 6. Diagnostic Revenue */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm relative overflow-hidden flex flex-col justify-between min-h-[110px] transition-colors">
              <div className="flex justify-between items-start">
                <div className="space-y-1 min-w-0">
                  <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
                    {t('labAnalyticsPage.kpi.periodRevenue')}
                  </span>
                  <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">
                    ${Number(revenueReport?.period_revenue ?? 0).toLocaleString()}
                  </h3>
                </div>
                <DollarSign size={20} className="text-emerald-500 shrink-0" />
              </div>
              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-2 truncate">
                {t('labAnalyticsPage.kpi.totalRevenue', { amount: Number(revenueReport?.total_revenue ?? 0).toLocaleString(), currency: revenueReport?.currency || 'USD' })}
              </p>
            </div>
          </div>

          {/* Interactive Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Volume by Diagnostic Category */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm transition-colors">
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-neutral-100 dark:border-white/10">
                <div>
                  <h4 className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                    <BarChart3 size={16} className="text-[#0096B4] dark:text-cyan-400" />
                    {t('labAnalyticsPage.charts.volumeTitle')}
                  </h4>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">{t('labAnalyticsPage.charts.volumeSubtitle')}</p>
                </div>
                <Badge variant="outline" className="text-[10px] font-mono text-[#0096B4] dark:text-cyan-400 border-[#0096B4]/30 dark:border-cyan-500/30 bg-[#0096B4]/5 dark:bg-cyan-500/10">
                  {t('labAnalyticsPage.charts.totalTests', { count: totalCategoryTests })}
                </Badge>
              </div>

              <div className="h-64">
                {categoryChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart data={categoryChartData} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-neutral-200 dark:text-slate-800" vertical={false} />
                      <XAxis
                        dataKey="name"
                        stroke="#64748b"
                        fontSize={10}
                        tickLine={false}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                      />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          borderColor: 'hsl(var(--border))',
                          borderRadius: '12px',
                          fontSize: '11px',
                          color: 'hsl(var(--card-foreground))',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                        itemStyle={{ color: 'hsl(var(--card-foreground))', fontWeight: 'bold' }}
                        formatter={(val, _name, item?: { payload?: { percentage?: number } }) => [
                          t('labAnalyticsPage.charts.testsPct', { count: val ?? 0, pct: item?.payload?.percentage ?? 0 }),
                          t('labAnalyticsPage.charts.volume'),
                        ]}
                      />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {categoryChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-neutral-400 dark:text-neutral-500 text-xs">
                    <BarChart3 className="h-8 w-8 text-neutral-300 dark:text-slate-700 mb-2" />
                    <span>{t('labAnalyticsPage.charts.noVolume')}</span>
                  </div>
                )}
              </div>

              {/* Category distribution pills */}
              {categoryChartData.length > 0 && (
                <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {categoryChartData.map((cat, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-neutral-50 dark:bg-slate-900/60 border border-neutral-100 dark:border-white/10 text-center">
                      <div className="flex items-center justify-center gap-1.5 mb-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cat.color }} />
                        <span className="text-[10px] text-neutral-600 dark:text-neutral-300 font-semibold truncate max-w-[90px]">{cat.name}</span>
                      </div>
                      <p className="text-xs font-bold text-neutral-900 dark:text-white font-mono">{cat.count} ({cat.percentage}%)</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chart 2: Turnaround Time Trend Line */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm transition-colors">
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-neutral-100 dark:border-white/10">
                <div>
                  <h4 className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                    <Clock size={16} className="text-[#0096B4] dark:text-cyan-400" />
                    {t('labAnalyticsPage.charts.tatTitle')}
                  </h4>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">{t('labAnalyticsPage.charts.tatSubtitle')}</p>
                </div>
                <Badge variant="outline" className="text-[10px] font-mono text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/20">
                  {t('labAnalyticsPage.charts.target', { hours: turnaroundBenchmark })}
                </Badge>
              </div>

              <div className="h-64">
                {tatTrendData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <AreaChart data={tatTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="tatGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0096B4" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#0096B4" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-neutral-200 dark:text-slate-800" vertical={false} />
                      <XAxis dataKey="label" stroke="#64748b" fontSize={10} tickLine={false} />
                      <YAxis stroke="#64748b" fontSize={10} tickLine={false} unit="h" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          borderColor: 'hsl(var(--border))',
                          borderRadius: '12px',
                          fontSize: '11px',
                          color: 'hsl(var(--card-foreground))',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                        itemStyle={{ color: 'hsl(var(--card-foreground))', fontWeight: 'bold' }}
                        formatter={(val) => [t('labAnalyticsPage.charts.hoursUnit', { hours: val ?? 0 }), t('labAnalyticsPage.charts.avgTat')]}
                      />
                      <ReferenceLine
                        y={turnaroundBenchmark}
                        stroke="#f59e0b"
                        strokeDasharray="4 4"
                        label={{ value: t('labAnalyticsPage.charts.target', { hours: turnaroundBenchmark }), fill: '#d97706', fontSize: 10, position: 'top' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="hours"
                        stroke="#0096B4"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#tatGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-neutral-400 dark:text-neutral-500 text-xs">
                    <Clock className="h-8 w-8 text-neutral-300 dark:text-slate-700 mb-2" />
                    <span>{t('labAnalyticsPage.charts.noTat')}</span>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-white/10 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                <span>{t('labAnalyticsPage.charts.bestTat')} <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{bestTatItem ? `${bestTatItem.hours}h (${bestTatItem.label})` : t('labAnalyticsPage.charts.na')}</strong></span>
                <span>{t('labAnalyticsPage.charts.currentStatus')} <strong className="text-[#0096B4] dark:text-cyan-400 font-mono">{allWithinBenchmark ? t('labAnalyticsPage.charts.allWithinBenchmark') : t('labAnalyticsPage.charts.withinBenchmark', { pct: Math.round((tatTrendData.filter(i => i.hours <= turnaroundBenchmark).length / (tatTrendData.length || 1)) * 100) })}</strong></span>
              </div>
            </div>
          </div>

          {/* ── Staff Laboratory Performance Tracking (From API Payload) ────── */}
          {performanceTracking && (
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm transition-colors">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 pb-3 border-b border-neutral-100 dark:border-white/10">
                <div>
                  <h4 className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                    <Users size={16} className="text-[#0096B4] dark:text-cyan-400" />
                    {t('labAnalyticsPage.staff.title')}
                  </h4>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                    {t('labAnalyticsPage.staff.subtitle')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">{t('labAnalyticsPage.staff.overall')}</span>
                  <Badge variant="default" className="bg-[#0096B4]/10 dark:bg-cyan-500/10 text-[#0096B4] dark:text-cyan-400 border-[#0096B4]/20 dark:border-cyan-500/30 font-bold font-mono text-xs px-2.5 py-1">
                    <Zap size={11} className="mr-1 text-[#0096B4] dark:text-cyan-400" />
                    {performanceTracking.overall_efficiency}%
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {performanceTracking.metrics && performanceTracking.metrics.length > 0 ? (
                  performanceTracking.metrics.map((staff, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200 dark:border-white/10 hover:border-[#0096B4]/40 dark:hover:border-cyan-500/40 transition-all group"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#0096B4]/10 dark:bg-cyan-500/10 border border-[#0096B4]/20 dark:border-cyan-500/30 text-[#0096B4] dark:text-cyan-400 flex items-center justify-center font-extrabold text-sm uppercase shadow-sm">
                            {(staff.staff_name || t('labAnalyticsPage.staff.staffFallback')).split(' ').map((n) => n[0]).join('')}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-neutral-900 dark:text-white group-hover:text-[#0096B4] dark:group-hover:text-cyan-400 transition-colors">
                              {staff.staff_name}
                            </p>
                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">{t('labAnalyticsPage.staff.role')}</span>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-[10px] text-[#0096B4] dark:text-cyan-400 border-[#0096B4]/30 dark:border-cyan-500/30 font-mono font-bold">
                          {staff.avg_turnaround_hours}h TAT
                        </Badge>
                      </div>

                      <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-white/10 flex items-center justify-between text-xs">
                        <span className="text-neutral-500 dark:text-neutral-400 text-[11px]">{t('labAnalyticsPage.staff.samplesCollected')}</span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                          {t('labAnalyticsPage.staff.specimens', { count: staff.samples_collected })}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-8 text-center text-neutral-400 dark:text-neutral-500 text-xs">
                    {t('labAnalyticsPage.staff.empty')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Daily & Monthly Diagnostic Report Summaries + Revenue Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Daily Summary */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm transition-colors">
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Calendar size={14} className="text-[#0096B4] dark:text-cyan-400" />
                  {t('labAnalyticsPage.summaries.daily')}
                </span>
                <Badge variant="outline" className="text-[10px] border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-400">{t('labAnalyticsPage.summaries.today')}</Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 bg-neutral-50 dark:bg-slate-900/60 rounded-xl border border-neutral-100 dark:border-white/10">
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-semibold">{t('labAnalyticsPage.summaries.total')}</span>
                  <p className="text-lg font-bold text-neutral-900 dark:text-white mt-0.5">{analytics.daily_report_summary?.total_reports ?? 0}</p>
                </div>
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-500/20">
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase font-semibold">{t('labAnalyticsPage.summaries.approved')}</span>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{analytics.daily_report_summary?.approved_reports ?? 0}</p>
                </div>
                <div className="p-2.5 bg-amber-50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-500/20">
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 uppercase font-semibold">{t('labAnalyticsPage.summaries.pending')}</span>
                  <p className="text-lg font-bold text-amber-700 dark:text-amber-300 mt-0.5">{analytics.daily_report_summary?.pending_reports ?? 0}</p>
                </div>
              </div>
            </div>

            {/* Monthly Summary */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm transition-colors">
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <Calendar size={14} className="text-blue-500" />
                  {t('labAnalyticsPage.summaries.monthly')}
                </span>
                <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/20">
                  {analytics.monthly_report_summary?.total_reports ? t('labAnalyticsPage.summaries.verifiedPct', { pct: Math.round(((analytics.monthly_report_summary.approved_reports || 0) / analytics.monthly_report_summary.total_reports) * 100) }) : t('labAnalyticsPage.summaries.verifiedReports')}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 bg-neutral-50 dark:bg-slate-900/60 rounded-xl border border-neutral-100 dark:border-white/10">
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-semibold">{t('labAnalyticsPage.summaries.total')}</span>
                  <p className="text-lg font-bold text-neutral-900 dark:text-white mt-0.5">{analytics.monthly_report_summary?.total_reports ?? 0}</p>
                </div>
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-500/20">
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase font-semibold">{t('labAnalyticsPage.summaries.approved')}</span>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{analytics.monthly_report_summary?.approved_reports ?? 0}</p>
                </div>
                <div className="p-2.5 bg-amber-50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-500/20">
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 uppercase font-semibold">{t('labAnalyticsPage.summaries.pending')}</span>
                  <p className="text-lg font-bold text-amber-700 dark:text-amber-300 mt-0.5">{analytics.monthly_report_summary?.pending_reports ?? 0}</p>
                </div>
              </div>
            </div>

            {/* Revenue Summary */}
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm transition-colors">
              <div className="flex justify-between items-center mb-3">
                <span className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                  <DollarSign size={14} className="text-emerald-500" />
                  {t('labAnalyticsPage.summaries.revenueAudit')}
                </span>
                <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/20">
                  {revenueReport?.currency || 'USD'}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-500/20">
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 uppercase font-semibold">{t('labAnalyticsPage.summaries.period')}</span>
                  <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                    ${Number(revenueReport?.period_revenue ?? 0).toLocaleString()}
                  </p>
                </div>
                <div className="p-2.5 bg-neutral-50 dark:bg-slate-900/60 rounded-xl border border-neutral-100 dark:border-white/10">
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-semibold">{t('labAnalyticsPage.summaries.total')}</span>
                  <p className="text-lg font-bold text-neutral-900 dark:text-white mt-0.5">
                    ${Number(revenueReport?.total_revenue ?? 0).toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Diagnostic Category Performance Metrics Table */}
          <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm transition-colors">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 pb-3 border-b border-neutral-100 dark:border-white/10">
              <div>
                <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                  {t('labAnalyticsPage.metrics.title')}
                </h4>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {t('labAnalyticsPage.metrics.subtitle')}
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                <Input
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder={t('labAnalyticsPage.metrics.filterPlaceholder')}
                  className="pl-9 h-8 text-xs bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white rounded-md shadow-sm placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-[#0096B4] focus:ring-1 focus:ring-[#0096B4]"
                />
              </div>
            </div>

            <div className="overflow-x-auto text-xs">
              <table className="w-full min-w-[700px] table-auto text-left">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-slate-900/60 border-b border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 text-[10px] uppercase font-bold tracking-wider">
                    <th className="py-3 px-3">{t('labAnalyticsPage.metrics.srNo')}</th>
                    <th className="py-3 px-3">{t('labAnalyticsPage.metrics.category')}</th>
                    <th className="py-3 px-3 text-center">{t('labAnalyticsPage.metrics.totalTests')}</th>
                    <th className="py-3 px-3 text-center">{t('labAnalyticsPage.metrics.approvedReports')}</th>
                    <th className="py-3 px-3 text-center">{t('labAnalyticsPage.metrics.avgTurnaround')}</th>
                    <th className="py-3 px-3 text-center text-emerald-600 dark:text-emerald-400">{t('labAnalyticsPage.metrics.completion')}</th>
                    <th className="py-3 px-3 text-center text-amber-600 dark:text-amber-400">{t('labAnalyticsPage.metrics.abnormal')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedCategoryMetrics.length > 0 ? (
                    paginatedCategoryMetrics.map((row, index) => (
                      <tr
                        key={index}
                        className="border-b border-neutral-100 dark:border-white/5 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50/50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-3 font-medium text-neutral-500 dark:text-neutral-400">
                          {(catPage - 1) * catPageSize + index + 1}
                        </td>
                        <td className="py-3 px-3 font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: CATEGORY_COLORS[((catPage - 1) * catPageSize + index) % CATEGORY_COLORS.length] }}
                          />
                          {row.category === 'OTHER_CATEGORY' ? t('labAnalyticsPage.metrics.otherCategory') : row.category}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-neutral-800 dark:text-white">
                          {row.total_tests}
                        </td>
                        <td className="py-3 px-3 text-center font-medium text-emerald-600 dark:text-emerald-400">
                          {row.approved_reports}
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-[#0096B4] dark:text-cyan-400">
                          {t('labAnalyticsPage.metrics.hours', { hours: row.avg_turnaround_hours > 0 ? row.avg_turnaround_hours.toFixed(1) : '0.0' })}
                        </td>
                        <td className="py-3 px-3 text-center font-semibold">
                          <span className={row.completion_rate > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-400 dark:text-neutral-500'}>
                            {row.completion_rate}%
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-semibold text-amber-600 dark:text-amber-400">
                          {row.abnormal_rate}%
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-neutral-400 dark:text-neutral-500 text-xs">
                        {t('labAnalyticsPage.metrics.empty')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pagination
              page={catPage}
              totalPages={totalCatPages}
              totalItems={totalCatItems}
              pageSize={catPageSize}
              onPageChange={setCatPage}
              onPageSizeChange={setCatPageSize}
            />
          </div>
        </div>
      )}

      {/* ── TAB 2: CRITICAL ALERTS LIVE FEED (API 1) ────────────────────────── */}
      {activeTab === 'critical' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-rose-200 dark:border-rose-500/30 shadow-sm transition-colors">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-neutral-100 dark:border-white/10">
              <div>
                <h3 className="text-base font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                  <ShieldAlert className="text-rose-500" size={18} />
                  {t('labAnalyticsPage.alerts.title')}
                </h3>
                <p className="text-neutral-500 dark:text-neutral-400 text-xs mt-0.5">
                  {t('labAnalyticsPage.alerts.subtitle')}
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
                <Input
                  value={alertSearch}
                  onChange={(e) => setAlertSearch(e.target.value)}
                  placeholder={t('labAnalyticsPage.alerts.searchPlaceholder')}
                  className="pl-9 h-8 text-xs bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white rounded-md shadow-sm placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                />
              </div>
            </div>

            <div className="mt-4 overflow-x-auto text-xs">
              {filteredAlerts.length > 0 ? (
                <>
                  <table className="w-full min-w-[700px] table-auto text-left">
                    <thead>
                      <tr className="bg-neutral-50 dark:bg-slate-900/60 border-b border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 text-[10px] uppercase font-bold tracking-wider">
                        <th className="py-2.5 px-3">{t('labAnalyticsPage.alerts.srNo')}</th>
                        <th className="py-2.5 px-3">{t('labAnalyticsPage.alerts.orderNumber')}</th>
                        <th className="py-2.5 px-3">{t('labAnalyticsPage.alerts.patientId')}</th>
                        <th className="py-2.5 px-3">{t('labAnalyticsPage.alerts.parameter')}</th>
                        <th className="py-2.5 px-3 text-center">{t('labAnalyticsPage.alerts.resultValue')}</th>
                        <th className="py-2.5 px-3 text-right">{t('labAnalyticsPage.alerts.enteredAt')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedAlerts.map((alert, index) => (
                        <tr
                          key={alert.result_id || index}
                          className="border-b border-neutral-100 dark:border-white/5 text-neutral-700 dark:text-neutral-300 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 transition-colors"
                        >
                          <td className="py-3 px-3 font-medium text-neutral-500 dark:text-neutral-400">
                            {(alertPage - 1) * alertPageSize + index + 1}
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-[#0096B4] dark:text-cyan-400">
                            {alert.order_number || `#${alert.test_order_id}`}
                          </td>
                          <td className="py-3 px-3 font-mono text-neutral-600 dark:text-neutral-400">
                            PID-{alert.patient_id}
                          </td>
                          <td className="py-3 px-3 font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                            <AlertTriangle size={13} className="text-rose-500 shrink-0" />
                            {alert.parameter_name}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <Badge variant="destructive" className="bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30 font-mono font-bold px-2 py-0.5">
                              {alert.result_value}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-neutral-500 dark:text-neutral-400 text-[11px]">
                            {alert.entered_at ? new Date(alert.entered_at).toLocaleString() : t('labAnalyticsPage.alerts.recent')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Pagination
                    page={alertPage}
                    totalPages={totalAlertPages}
                    totalItems={totalAlertItems}
                    pageSize={alertPageSize}
                    onPageChange={setAlertPage}
                    onPageSizeChange={setAlertPageSize}
                  />
                </>
              ) : (
                <div className="py-12 text-center">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto mb-2" />
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{t('labAnalyticsPage.alerts.allSafe')}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
                    {alertSearch
                      ? t('labAnalyticsPage.alerts.noMatch')
                      : t('labAnalyticsPage.alerts.none')}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── TAB 3: AI REPORT OCR SCANNER (APIs 3, 4, 5) ──────────────────────── */}
      {activeTab === 'ocr' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-neutral-200 dark:border-white/10 shadow-sm transition-colors">
            <div className="max-w-2xl">
              <h3 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <ScanLine className="text-[#0096B4] dark:text-cyan-400" size={18} />
                {t('labAnalyticsPage.ocr.title')}
              </h3>
              <p className="text-neutral-500 dark:text-neutral-400 text-xs mt-1">
                {t('labAnalyticsPage.ocr.subtitle')}
              </p>
            </div>

            {/* Upload & Order ID Form */}
            <form onSubmit={handleProcessOcr} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                    {t('labAnalyticsPage.ocr.testOrder')} <span className="text-rose-500">*</span>
                  </label>

                  <SearchableSelect
                    options={testOrderOptions}
                    value={ocrOrderId}
                    onChange={(val) => setOcrOrderId(val)}
                    placeholder={
                      ordersLoading
                        ? t('labAnalyticsPage.ocr.loadingOrders')
                        : testOrderOptions.length === 0
                          ? t('labAnalyticsPage.ocr.noOrders')
                          : t('labAnalyticsPage.ocr.selectOrder')
                    }
                    searchPlaceholder={t('labAnalyticsPage.ocr.searchOrders')}
                    emptyText={ordersLoading ? t('labAnalyticsPage.ocr.loadingOrdersShort') : t('labAnalyticsPage.ocr.noMatch')}
                    disabled={ordersLoading}
                    className="w-full"
                  />

                  {selectedOrder ? (
                    <div className="mt-2.5 p-2.5 bg-sky-50/80 dark:bg-sky-950/20 border border-sky-100 dark:border-sky-500/20 rounded-lg text-xs space-y-1.5 animate-in fade-in-50 duration-150">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#0096B4]"></span>
                          {selectedOrder.order_number || t('labAnalyticsPage.ocr.orderNum', { id: selectedOrder.id })}
                        </span>
                        <Badge className="text-[10px] uppercase font-semibold bg-sky-100 dark:bg-sky-950/40 text-[#0096B4] dark:text-cyan-400 border-sky-200 dark:border-sky-500/30">
                          {selectedOrder.status ? selectedOrder.status.replace(/_/g, ' ') : t('labAnalyticsPage.ocr.active')}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-600 dark:text-neutral-400 pt-1.5 border-t border-sky-100/70 dark:border-sky-500/20">
                        <div>
                          <span className="text-neutral-400 dark:text-neutral-500">{t('labAnalyticsPage.ocr.patient')}</span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedOrder.patient_name || `${t('labAnalyticsPage.ocr.patientFallback')} #${selectedOrder.patient_id}`}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-400 dark:text-neutral-500">{t('labAnalyticsPage.ocr.test')}</span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                            {selectedOrder.test_name || (selectedOrder as any).lab_test?.name || t('labAnalyticsPage.ocr.diagnosticTest')}
                          </span>
                        </div>
                        {selectedOrder.doctor_name && (
                          <div>
                            <span className="text-neutral-400 dark:text-neutral-500">{t('labAnalyticsPage.ocr.doctor')}</span>
                            <span className="font-medium text-neutral-800 dark:text-neutral-200">Dr. {selectedOrder.doctor_name}</span>
                          </div>
                        )}
                        {(selectedOrder.ordered_at || (selectedOrder as any).created_at) && (
                          <div>
                            <span className="text-neutral-400 dark:text-neutral-500">{t('labAnalyticsPage.ocr.date')}</span>
                            <span className="font-medium text-neutral-800 dark:text-neutral-200">
                              {new Date(selectedOrder.ordered_at || (selectedOrder as any).created_at).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1">
                      {ordersLoading
                        ? t('labAnalyticsPage.ocr.fetchingOrders')
                        : testOrderOptions.length === 1
                          ? t('labAnalyticsPage.ocr.orderLoaded', { count: testOrderOptions.length })
                          : t('labAnalyticsPage.ocr.ordersLoaded', { count: testOrderOptions.length })}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                    {t('labAnalyticsPage.ocr.reportFile')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={handleOcrFileSelect}
                    className="block w-full text-xs text-neutral-600 dark:text-neutral-400 file:mr-3 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#0096B4]/10 dark:file:bg-[#0096B4]/20 file:text-[#0096B4] dark:file:text-cyan-400 hover:file:bg-[#0096B4]/20 dark:hover:file:bg-[#0096B4]/30 cursor-pointer h-10 border border-neutral-200 dark:border-white/10 rounded-md p-1 bg-white dark:bg-slate-900/80"
                    required
                  />
                  <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1">
                    {t('labAnalyticsPage.ocr.supported')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Button
                  type="submit"
                  disabled={ocrUploading}
                  className="bg-[#0096B4] hover:bg-[#00829c] text-white text-xs h-10 px-5 gap-2 shadow-sm font-semibold cursor-pointer"
                >
                  {ocrUploading ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      {t('labAnalyticsPage.ocr.scanning')}
                    </>
                  ) : (
                    <>
                      <UploadCloud size={15} />
                      {t('labAnalyticsPage.ocr.process')}
                    </>
                  )}
                </Button>

                {ocrExtraction && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setOcrExtraction(null)}
                    className="text-xs text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white h-10 cursor-pointer"
                  >
                    {t('labAnalyticsPage.ocr.clear')}
                  </Button>
                )}
              </div>
            </form>
          </div>

          {/* OCR Extraction Result & Approval Section */}
          {ocrExtraction && (
            <div className="bg-white dark:bg-[#0b0f19] rounded-xl p-5 border border-emerald-200 dark:border-emerald-500/30 shadow-sm space-y-4 transition-colors">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-neutral-100 dark:border-white/10">
                <div>
                  <h4 className="font-bold text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    {t('labAnalyticsPage.ocr.results', { id: ocrExtraction.id })}
                  </h4>
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                    <span>
                      {t('labAnalyticsPage.ocr.orderId')} <strong className="text-neutral-900 dark:text-white font-mono">{ocrExtraction.test_order_id}</strong>
                    </span>
                    {ocrExtraction.extracted_patient_code && (
                      <span>
                        {t('labAnalyticsPage.ocr.code')} <strong className="text-neutral-900 dark:text-white font-mono">{ocrExtraction.extracted_patient_code}</strong>
                      </span>
                    )}
                    {ocrExtraction.extracted_first_name && (
                      <span>
                        {t('labAnalyticsPage.ocr.patientLabel')} <strong className="text-neutral-900 dark:text-white">{ocrExtraction.extracted_first_name} {ocrExtraction.extracted_last_name || ''}</strong>
                      </span>
                    )}
                    <Badge variant="outline" className="text-[10px] text-[#0096B4] dark:text-cyan-400 border-[#0096B4]/30 dark:border-cyan-500/30 bg-[#0096B4]/5 dark:bg-cyan-500/10">
                      {t('labAnalyticsPage.ocr.status')} {ocrExtraction.status}
                    </Badge>
                  </div>
                </div>

                <Badge variant="default" className="bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-white/10 text-[11px]">
                  {t('labAnalyticsPage.ocr.model')} {ocrExtraction.model_used || t('labAnalyticsPage.ocr.standardOcr')}
                </Badge>
              </div>

              {/* Extracted Parameters Table */}
              <div className="overflow-x-auto text-xs">
                {ocrItems.length > 0 ? (
                  <>
                    <table className="w-full min-w-[700px] table-auto text-left">
                      <thead>
                        <tr className="bg-neutral-50 dark:bg-slate-900/60 border-b border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 text-[10px] uppercase font-bold tracking-wider">
                          <th className="py-2.5 px-3">{t('labAnalyticsPage.alerts.srNo')}</th>
                          <th className="py-2.5 px-3">{t('labAnalyticsPage.ocr.parameterName')}</th>
                          <th className="py-2.5 px-3 text-center">{t('labAnalyticsPage.alerts.resultValue')}</th>
                          <th className="py-2.5 px-3 text-center">{t('labAnalyticsPage.ocr.unit')}</th>
                          <th className="py-2.5 px-3 text-center">{t('labAnalyticsPage.ocr.normalReference')}</th>
                          <th className="py-2.5 px-3">{t('labAnalyticsPage.ocr.remarks')}</th>
                          <th className="py-2.5 px-3 text-center">{t('labAnalyticsPage.ocr.critical')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedOcrItems.map((item, idx) => (
                          <tr
                            key={item.id || idx}
                            className="border-b border-neutral-100 dark:border-white/5 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50/50 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-2.5 px-3 font-medium text-neutral-500 dark:text-neutral-400">
                              {(ocrPage - 1) * ocrPageSize + idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-neutral-900 dark:text-white">
                              {item.parameter_name}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-[#0096B4] dark:text-cyan-400 font-mono">
                              {item.result_value}
                            </td>
                            <td className="py-2.5 px-3 text-center text-neutral-500 dark:text-neutral-400">
                              {item.unit || '-'}
                            </td>
                            <td className="py-2.5 px-3 text-center text-neutral-600 dark:text-neutral-300 font-mono">
                              {item.normal_range || '-'}
                            </td>
                            <td className="py-2.5 px-3 text-neutral-500 dark:text-neutral-400 text-[11px]">
                              {item.remarks || '-'}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              {item.is_critical ? (
                                <Badge variant="destructive" className="text-[10px] px-2 py-0.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30">
                                  {t('labAnalyticsPage.ocr.criticalBadge')}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5">
                                  {t('labAnalyticsPage.ocr.normal')}
                                </Badge>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <Pagination
                      page={ocrPage}
                      totalPages={totalOcrPages}
                      totalItems={totalOcrItems}
                      pageSize={ocrPageSize}
                      onPageChange={setOcrPage}
                      onPageSizeChange={setOcrPageSize}
                    />
                  </>
                ) : (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 py-4 text-center">
                    {t('labAnalyticsPage.ocr.noRows')}
                  </p>
                )}
              </div>

              {/* Approval Box */}
              <div className="pt-3 border-t border-neutral-100 dark:border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Input
                  value={ocrRemarks}
                  onChange={(e) => setOcrRemarks(e.target.value)}
                  placeholder={t('labAnalyticsPage.ocr.remarksPlaceholder')}
                  className="h-10 text-xs bg-white dark:bg-slate-900/80 border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 flex-1 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                />
                <Button
                  onClick={handleApproveOcr}
                  disabled={ocrApproving}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs h-10 px-5 gap-2 shrink-0 cursor-pointer font-semibold"
                >
                  {ocrApproving ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      {t('labAnalyticsPage.ocr.approving')}
                    </>
                  ) : (
                    <>
                      <Check size={15} />
                      {t('labAnalyticsPage.ocr.approve')}
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </ResponsiveLayout>
  );
}
