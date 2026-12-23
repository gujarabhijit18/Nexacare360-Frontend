import { useState, useEffect, useCallback, useMemo, type KeyboardEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { normalizeAppLanguage } from '@/i18n';
import { useApp } from '@/context/AppContext';
import {
  FlaskConical, AlertTriangle, Clock, FileText, CheckCircle, Beaker,
  ClipboardList, ShieldAlert, Activity, Send, Filter, Loader2, ChevronDown, Download,
} from 'lucide-react';
import { GlassCard } from '@/components/cards/GlassCard';
import { StatCard } from '@/components/cards/StatCard';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { getLabDashboardApi, getLabAnalyticsApi, downloadLabDashboardPdfApi } from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { resolveLivePatientName, resolveLiveTestName, resolveLiveOrderNumber } from '@/modules/lab/services/labLiveMappers';
import { OFFLINE_PAGE_IDS, readOfflinePageSnapshot, saveOfflinePageSnapshot } from '@/offline';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';

type TimeFilter = '30_days' | '3_month' | '7_days' | 'custom' | 'month' | 'overall' | 'today';

const FILTER_KEYS: { id: TimeFilter; key: string; defaultLabel: string }[] = [
  { id: 'today', key: 'today', defaultLabel: 'Today' },
  { id: '7_days', key: '7_days', defaultLabel: 'Last 7 Days' },
  { id: '30_days', key: '30_days', defaultLabel: 'Last 30 Days' },
  { id: 'month', key: 'month', defaultLabel: 'This Month' },
  { id: '3_month', key: '3_month', defaultLabel: 'Last 3 Months' },
  { id: 'overall', key: 'overall', defaultLabel: 'Overall' },
  { id: 'custom', key: 'custom', defaultLabel: 'Custom' },
];

function formatRelativeTime(iso: string, t: any, dateLocale: string): string {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return t('labDashboard.relativeTime.justNow', 'Just now');
  if (mins < 60) return t('labDashboard.relativeTime.mAgo', '{{count}}m ago', { count: mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t('labDashboard.relativeTime.hAgo', '{{count}}h ago', { count: hrs });
  return new Date(iso).toLocaleDateString(dateLocale, { day: 'numeric', month: 'short' });
}

function priorityClass(priority: string) {
  const p = priority?.toLowerCase() ?? '';
  if (p.includes('critical') || p.includes('stat')) return 'bg-rose-500/10 text-rose-400 border-rose-500/25';
  if (p.includes('urgent') || p.includes('high')) return 'bg-amber-500/10 text-amber-400 border-amber-500/25';
  return 'bg-blue-500/10 text-blue-400 border-blue-500/25';
}

function statusClass(status: string) {
  const s = status?.toLowerCase() ?? '';
  if (s.includes('approved') || s.includes('completed') || s.includes('delivered')) return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25';
  if (s.includes('progress') || s.includes('processing')) return 'bg-blue-500/10 text-blue-400 border-blue-500/25';
  if (s.includes('pending') || s.includes('awaiting') || s.includes('ordered')) return 'bg-amber-500/10 text-amber-400 border-amber-500/25';
  if (s.includes('reject')) return 'bg-rose-500/10 text-rose-400 border-rose-500/25';
  return 'bg-neutral-500/10 text-neutral-400 border-neutral-500/25';
}

function StatSkeleton() {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 animate-pulse">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="h-10 w-10 bg-white/5 rounded-lg" />
          <div className="h-6 w-12 bg-white/5 rounded" />
        </div>
        <div className="space-y-1">
          <div className="h-3 w-20 bg-white/5 rounded" />
        </div>
      </div>
    </div>
  );
}

function SectionHeader({
  title, subtitle, badge, action,
}: {
  title: string; subtitle?: string; badge?: number; action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
      <div className="flex items-center gap-2">
        <h4 className="font-bold text-sm text-white">{title}</h4>
        {badge != null && badge > 0 && (
          <span className="h-5 min-w-5 px-1.5 bg-rose-500 text-[10px] font-bold text-white rounded-full flex items-center justify-center">
            {badge}
          </span>
        )}
        {subtitle && <span className="text-[10px] text-neutral-500 hidden sm:inline">· {subtitle}</span>}
      </div>
      {action}
    </div>
  );
}

export function LabDashboard() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { role: routeRole } = useParams<{ role: string }>();
  const { activeRole } = useApp();
  const role = routeRole || activeRole || 'lab';
  const currentLang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
  const dateLocale = currentLang === 'hi' ? 'hi-IN' : currentLang === 'mr' ? 'mr-IN' : 'en-IN';

  const cardNavProps = useCallback(
    (subPath: string) => {
      const target = `/${role}/${subPath}`;
      return {
        role: 'button' as const,
        tabIndex: 0,
        onClick: () => navigate(target),
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(target);
          }
        },
        className:
          'cursor-pointer hover:-translate-y-0.5 hover:border-[#0096B4]/40 dark:hover:border-cyan-500/30 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0096B4]',
      };
    },
    [navigate, role]
  );

  const filterOptions = useMemo(() => FILTER_KEYS.map((opt) => ({
    id: opt.id,
    label: t(`labDashboard.timeFilters.${opt.key}`, opt.defaultLabel),
  })), [t]);

  const [data, setData] = useState<any>(null);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('today');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isCustomPopupOpen, setIsCustomPopupOpen] = useState(false);
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [isDownloadFilterOpen, setIsDownloadFilterOpen] = useState(false);
  const [isDownloadCustomPopupOpen, setIsDownloadCustomPopupOpen] = useState(false);
  const [downloadCustomStartDate, setDownloadCustomStartDate] = useState('');
  const [downloadCustomEndDate, setDownloadCustomEndDate] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);

  const currentFilterLabel = filterOptions.find((opt) => opt.id === timeFilter)?.label ?? t('labDashboard.timeFilters.today', 'Today');

  const formatStatus = useCallback((status: string) => {
    if (!status) return '—';
    const cleanKey = status.toLowerCase().trim();
    const fallback = status.replace(/_/g, ' ');
    return t(`labDashboard.statuses.${cleanKey}`, fallback);
  }, [t]);

  const formatPriority = useCallback((priority: string) => {
    if (!priority) return '—';
    const cleanKey = priority.toLowerCase().trim();
    return t(`labDashboard.priorities.${cleanKey}`, priority);
  }, [t]);

  const downloadPdf = async (filter: TimeFilter, startDate?: string, endDate?: string) => {
    setIsDownloading(true);
    try {
      const params: Record<string, string> = { filter, time_filter: filter };
      if (filter === 'custom' && startDate && endDate) {
        params.start_date = startDate;
        params.end_date = endDate;
      }

      const response = await downloadLabDashboardPdfApi(params);
      const contentType = response?.headers?.['content-type'] || 'application/pdf';
      const disposition = String(response?.headers?.['content-disposition'] || '');
      const filenameMatch = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)/i);
      const filename = filenameMatch?.[1]?.replace(/"/g, '').trim() || `lab-dashboard-${filter}.pdf`;

      const blob = new Blob([response.data], { type: contentType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(t('labDashboard.downloadSuccess', 'Lab dashboard summary downloaded.'));
    } catch (err) {
      console.error('Failed to download PDF', err);
      showApiError(err, t('labDashboard.errors.downloadFailed', 'Failed to download dashboard PDF. Please try again.'));
    } finally {
      setIsDownloading(false);
    }
  };

  const fetchDashboard = useCallback(async (filter: TimeFilter = timeFilter, startDate?: string, endDate?: string) => {
    if (filter === 'custom' && (!startDate || !endDate)) {
      return;
    }
    
    setLoading(true);
    setAnalyticsLoading(true);
    setError(null);
    if (isBrowserOffline()) {
      const snapshot = readOfflinePageSnapshot<{ data: any; analyticsData: any }>(OFFLINE_PAGE_IDS.labDashboard);
      if (snapshot?.data) {
        setData(snapshot.data.data ?? null);
        setAnalyticsData(snapshot.data.analyticsData ?? null);
        setError(null);
      } else {
        setError(t('labDashboard.errors.unableToLoad', 'Unable to load dashboard data. Please check your connection and try again.'));
      }
      setLoading(false);
      setAnalyticsLoading(false);
      return;
    }
    try {
      const params: any = { filter, time_filter: filter };
      if (filter === 'custom' && startDate && endDate) {
        params.start_date = startDate;
        params.end_date = endDate;
      }

      const [res, analyticsRes] = await Promise.all([
        getLabDashboardApi(params),
        getLabAnalyticsApi(params).catch(() => null),
      ]);

      const dashboardPayload = (res as any)?.data?.data ?? (res as any)?.data ?? ((res as any)?.total_tests != null || (res as any)?.total_test_orders != null ? res : null);
      if (dashboardPayload && typeof dashboardPayload === 'object') {
        setData(dashboardPayload);
      } else {
        setData(null);
        setError(t('labDashboard.errors.unableToLoad', 'Unable to load dashboard data. Please check your connection and try again.'));
      }

      const rawAnalytics = (analyticsRes as any)?.data?.data ?? (analyticsRes as any)?.data ?? analyticsRes;
      const analyticsPayload =
        rawAnalytics && typeof rawAnalytics === 'object' && ('total_approved_reports' in rawAnalytics || 'avg_turnaround_hours' in rawAnalytics || 'revenue_report' in rawAnalytics || 'daily_report_summary' in rawAnalytics)
          ? rawAnalytics
          : null;

      if (analyticsPayload) {
        setAnalyticsData(analyticsPayload);
      } else {
        setAnalyticsData(null);
      }

      if (dashboardPayload && typeof dashboardPayload === 'object') {
        setLastUpdated(new Date());
        saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.labDashboard, {
          data: dashboardPayload,
          analyticsData: analyticsPayload,
        });
      }
    } catch (err) {
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        const snapshot = readOfflinePageSnapshot<{ data: any; analyticsData: any }>(OFFLINE_PAGE_IDS.labDashboard);
        if (snapshot?.data) {
          setData(snapshot.data.data ?? null);
          setAnalyticsData(snapshot.data.analyticsData ?? null);
          setError(null);
        } else {
          setError(t('labDashboard.errors.fetchFailed', 'Failed to fetch lab dashboard. Please try again.'));
        }
      } else {
        setError(t('labDashboard.errors.fetchFailed', 'Failed to fetch lab dashboard. Please try again.'));
      }
    } finally {
      setLoading(false);
      setAnalyticsLoading(false);
    }
  }, [timeFilter, t]);

  useEffect(() => {
    fetchDashboard(timeFilter);
  }, [fetchDashboard, timeFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
              <FlaskConical size={20} className="text-cyan-400" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">{t('labDashboard.title', 'Laboratory Dashboard')}</h1>
              <p className="text-neutral-400 text-sm mt-0.5">
                {t('labDashboard.subtitle', 'Real-time test pipeline and recent orders')}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <button
              onClick={() => setIsDownloadFilterOpen(!isDownloadFilterOpen)}
              disabled={isDownloading}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-sm disabled:opacity-50"
            >
              {isDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              {t('labDashboard.download', 'Download')}
              <ChevronDown size={14} className="opacity-70" />
            </button>
            
            {isDownloadFilterOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40"
                  onClick={() => setIsDownloadFilterOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-44 bg-white dark:bg-[#0f1423] border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg z-50 py-1">
                  {filterOptions.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        if (opt.id === 'custom') {
                          setIsDownloadFilterOpen(false);
                          setIsDownloadCustomPopupOpen(true);
                        } else {
                          setIsDownloadFilterOpen(false);
                          downloadPdf(opt.id);
                        }
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {isDownloadCustomPopupOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40"
                  onClick={() => setIsDownloadCustomPopupOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#0f1423] border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg z-50 p-4">
                  <h4 className="text-xs font-bold text-neutral-800 dark:text-white mb-3">{t('labDashboard.customDownloadRange', 'Custom Date Range (Download)')}</h4>
                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] font-semibold text-neutral-500 mb-1 block">{t('labDashboard.startDate', 'Start Date')}</label>
                      <input 
                        type="date" 
                        value={downloadCustomStartDate}
                        onChange={(e) => setDownloadCustomStartDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg text-xs bg-neutral-50 dark:bg-black/20 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-neutral-500 mb-1 block">{t('labDashboard.endDate', 'End Date')}</label>
                      <input 
                        type="date" 
                        value={downloadCustomEndDate}
                        onChange={(e) => setDownloadCustomEndDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg text-xs bg-neutral-50 dark:bg-black/20 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <button
                      onClick={() => {
                        setIsDownloadCustomPopupOpen(false);
                        downloadPdf('custom', downloadCustomStartDate, downloadCustomEndDate);
                      }}
                      disabled={!downloadCustomStartDate || !downloadCustomEndDate || isDownloading}
                      className="w-full mt-2 py-2 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex justify-center items-center gap-2"
                    >
                      {isDownloading && <Loader2 size={14} className="animate-spin" />}
                      {t('labDashboard.downloadReport', 'Download Report')}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="relative">
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.03] border border-neutral-200 dark:border-white/5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-white/[0.06] transition-colors cursor-pointer shadow-sm"
            >
              <Filter size={14} className="text-cyan-600 dark:text-cyan-400" />
              {currentFilterLabel}
              <ChevronDown size={14} className="text-neutral-400 dark:text-neutral-500" />
            </button>
            
            {isFilterOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40"
                  onClick={() => setIsFilterOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-44 bg-white dark:bg-[#0f1423] border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg z-50 py-1">
                  {filterOptions.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        if (opt.id === 'custom') {
                          setTimeFilter('custom');
                          setIsFilterOpen(false);
                          setIsCustomPopupOpen(true);
                        } else {
                          setTimeFilter(opt.id);
                          setIsFilterOpen(false);
                        }
                      }}
                      className={`w-full text-left px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        timeFilter === opt.id 
                          ? 'text-cyan-600 bg-cyan-50 dark:text-cyan-400 dark:bg-cyan-500/10' 
                          : 'text-neutral-600 hover:bg-neutral-50 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {isCustomPopupOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40"
                  onClick={() => setIsCustomPopupOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-[#0f1423] border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg z-50 p-4">
                  <h4 className="text-xs font-bold text-neutral-800 dark:text-white mb-3">{t('labDashboard.customDateRange', 'Custom Date Range')}</h4>
                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] font-semibold text-neutral-500 mb-1 block">{t('labDashboard.startDate', 'Start Date')}</label>
                      <input 
                        type="date" 
                        value={customStartDate}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg text-xs bg-neutral-50 dark:bg-black/20 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-neutral-500 mb-1 block">{t('labDashboard.endDate', 'End Date')}</label>
                      <input 
                        type="date" 
                        value={customEndDate}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg text-xs bg-neutral-50 dark:bg-black/20 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-cyan-500"
                      />
                    </div>
                    <button
                      onClick={() => {
                        setIsCustomPopupOpen(false);
                        fetchDashboard('custom', customStartDate, customEndDate);
                      }}
                      disabled={!customStartDate || !customEndDate}
                      className="w-full mt-2 py-2 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    >
                      {t('labDashboard.applyFilter', 'Apply Filter')}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          <RefreshButton
            onRefresh={() => fetchDashboard(timeFilter)}
            loading={loading}
            className="!border-white/10 !bg-white/[0.03] hover:!bg-white/[0.06] !text-neutral-300"
          />


        </div>
      </div>

      {/* Error banner */}
      {error && !loading && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl border border-rose-500/25 bg-rose-500/5">
          <div className="flex items-center gap-2 text-sm text-rose-300">
            <AlertTriangle size={16} />
            {error}
          </div>
          <button
            onClick={() => fetchDashboard(timeFilter)}
            className="text-xs font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
          >
            {t('labDashboard.retry', 'Retry')}
          </button>
        </div>
      )}

      {/* KPI Grid — 2 Rows of 5 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {loading ? (
          Array.from({ length: 10 }).map((_, i) => <StatSkeleton key={i} />)
        ) : (
          <>
            <StatCard title={t('labDashboard.kpis.totalTestOrders', 'Total Test Orders')} value={data?.total_test_orders ?? data?.total_tests ?? data?.total_orders ?? 0} icon={ClipboardList} color="blue" {...cardNavProps('lab-test-orders?status=All')} />
            <StatCard title={t('labDashboard.kpis.pendingTests', 'Pending Tests')} value={data?.pending_tests ?? data?.pending_orders ?? 0} icon={Clock} color="amber" {...cardNavProps('lab-test-orders?status=Pending')} />
            <StatCard title={t('labDashboard.kpis.inProgress', 'In Progress')} value={data?.tests_in_progress ?? data?.in_progress_tests ?? data?.in_progress ?? 0} icon={Activity} color="cyan" {...cardNavProps('lab-test-orders?status=In%20Progress')} />
            <StatCard title={t('labDashboard.kpis.completedTests', 'Completed Tests')} value={data?.completed_tests ?? data?.completed_orders ?? 0} icon={CheckCircle} color="emerald" {...cardNavProps('lab-test-orders?status=Completed')} />
            <StatCard title={t('labDashboard.kpis.samplesCollected', 'Samples Collected')} value={data?.samples_collected ?? data?.collected_samples ?? 0} icon={Beaker} color="purple" {...cardNavProps('lab-samples?status=collected')} />
            
            <StatCard title={t('labDashboard.kpis.pendingApproval', 'Pending Approval')} value={data?.reports_pending_approval ?? data?.pending_approval_reports ?? data?.pending_approvals ?? 0} icon={FileText} color="amber" {...cardNavProps('lab-report-approval?status=pending_review')} />
            <StatCard title={t('labDashboard.kpis.techVerified', 'Tech Verified')} value={data?.technician_verified_reports ?? data?.tech_verified_reports ?? data?.tech_verified ?? 0} icon={CheckCircle} color="indigo" {...cardNavProps('lab-report-approval?status=tech_verified')} />
            <StatCard title={t('labDashboard.kpis.doctorApproved', 'Doctor Approved')} value={data?.doctor_approved_reports ?? data?.approved_reports ?? 0} icon={CheckCircle} color="teal" {...cardNavProps('lab-report-approval?status=doctor_approved')} />
            <StatCard title={t('labDashboard.kpis.criticalReports', 'Critical Reports')} value={data?.critical_reports ?? data?.critical_alerts_count ?? 0} icon={ShieldAlert} color="rose" {...cardNavProps('lab-analytics?tab=critical')} />
            <StatCard title={t('labDashboard.kpis.reportsDelivered', 'Reports Delivered')} value={data?.reports_delivered ?? data?.delivered_reports ?? 0} icon={Send} color="green" {...cardNavProps('lab-result-sharing?tab=logs')} />
          </>
        )}
      </div>

      {/* Recent Test Orders Table */}
      <GlassCard hover={false} className="flex flex-col mt-2">
        <SectionHeader title={t('labDashboard.recentOrders.title', 'Recent Test Orders')} />
        <div className="overflow-x-auto overflow-y-auto max-h-[320px] custom-scrollbar rounded-b-xl">
          <div className="min-w-[700px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#0f1423] shadow-sm z-10">
                <tr className="border-b border-white/5 text-xs text-neutral-400">
                  <th className="py-3 px-4 font-semibold">{t('labDashboard.recentOrders.orderNumber', 'Order Number')}</th>
                  <th className="py-3 px-4 font-semibold">{t('labDashboard.recentOrders.patientName', 'Patient Name')}</th>
                  <th className="py-3 px-4 font-semibold">{t('labDashboard.recentOrders.testName', 'Test Name')}</th>
                  <th className="py-3 px-4 font-semibold">{t('labDashboard.recentOrders.status', 'Status')}</th>
                  <th className="py-3 px-4 font-semibold">{t('labDashboard.recentOrders.priority', 'Priority')}</th>
                  <th className="py-3 px-4 font-semibold">{t('labDashboard.recentOrders.orderedAt', 'Ordered At')}</th>
                </tr>
              </thead>
              <tbody>
                {data?.recent_test_orders?.map((order: any, idx: number) => (
                  <tr key={order.id ?? order.order_number ?? idx} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors text-sm">
                    <td className="py-3 px-4 text-white font-medium">{resolveLiveOrderNumber(order) || order.order_number || '—'}</td>
                    <td className="py-3 px-4 text-neutral-300">{resolveLivePatientName(order) || order.patient_name || '—'}</td>
                    <td className="py-3 px-4 text-neutral-400">{resolveLiveTestName(order) || order.test_name || '—'}</td>
                    <td className="py-3 px-4 capitalize">
                      <span className={`text-[10px] px-2 py-0.5 rounded-lg font-semibold border ${statusClass(order.status)}`}>
                        {formatStatus(order.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border ${priorityClass(order.priority)}`}>
                        {formatPriority(order.priority)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-neutral-500 text-xs">{formatRelativeTime(order.ordered_at || order.created_at, t, dateLocale)}</td>
                  </tr>
                ))}
                {!data?.recent_test_orders?.length && !loading && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-neutral-500 text-sm">
                      {t('labDashboard.recentOrders.noOrders', 'No recent test orders found')}
                    </td>
                  </tr>
                )}
                {loading && (
                   <tr>
                    <td colSpan={6} className="py-8 text-center text-neutral-500 text-sm">
                      <Loader2 size={24} className="animate-spin mx-auto text-neutral-600" />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </GlassCard>

      {/* Analytics Section */}
      {analyticsData && (
        <div className="mt-8 space-y-6">
          <SectionHeader 
            title={t('labDashboard.analytics.title', 'Lab Analytics')} 
            subtitle={`${t('labDashboard.analytics.performanceAndTrends', 'Performance & Trends')} · ${currentFilterLabel}`} 
          />
          
          {/* Top Analytics Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard 
              title={t('labDashboard.analytics.approvedReports', 'Approved Reports')} 
              value={analyticsData.total_approved_reports ?? 0} 
              hint={analyticsData.approved_reports_subtext || ''}
              icon={CheckCircle} 
              color="emerald" 
              {...cardNavProps('lab-report-approval?status=approved')}
            />
            <StatCard 
              title={t('labDashboard.analytics.avgTurnaround', 'Avg Turnaround')} 
              value={`${analyticsData.avg_turnaround_hours ?? 0}h`} 
              hint={analyticsData.turnaround_subtext || ''}
              icon={Clock} 
              color="amber" 
              {...cardNavProps('lab-analytics?tab=analytics')}
            />
            <StatCard 
              title={t('labDashboard.analytics.abnormalDetectRate', 'Abnormal Detect Rate')} 
              value={`${analyticsData.abnormal_detect_rate ?? 0}%`} 
              hint={analyticsData.abnormal_detect_subtext || ''}
              icon={AlertTriangle} 
              color="rose" 
              {...cardNavProps('lab-analytics?tab=critical')}
            />
            <StatCard 
              title={t('labDashboard.analytics.completionRate', 'Completion Rate')} 
              value={`${analyticsData.completion_rate ?? 0}%`} 
              hint={analyticsData.completion_rate_subtext || ''}
              icon={Activity} 
              color="blue" 
              {...cardNavProps('lab-analytics?tab=analytics')}
            />
          </div>

          {/* Volume by Category & Staff Performance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <GlassCard hover={false} className="flex flex-col">
              <h4 className="font-bold text-sm text-neutral-800 dark:text-white mb-4">
                {t('labDashboard.analytics.volumeByCategory', 'Volume by Category')}
              </h4>
              <div className="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar">
                {analyticsData.volume_by_category?.length ? (
                  analyticsData.volume_by_category.map((item: any, idx: number) => (
                    <div key={`${item.category ?? 'cat'}-${idx}`} className="flex items-center justify-between p-3 rounded-xl border border-neutral-100 dark:border-white/5 bg-white dark:bg-white/[0.02]">
                      <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                        {!item.category || item.category === 'string' || String(item.category).toLowerCase() === 'null' ? 'Other' : item.category}
                      </span>
                      <div className="flex items-center gap-4">
                        <span className="text-xs text-neutral-500">
                          {t('labDashboard.analytics.testsCount', '{{count}} tests', { count: item.count ?? 0 })}
                        </span>
                        <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400">{item.percentage ?? 0}%</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-neutral-500 py-4 text-center">
                    {t('labDashboard.analytics.noCategoryVolume', 'No category volume data available')}
                  </p>
                )}
              </div>
            </GlassCard>

            <GlassCard hover={false} className="flex flex-col">
              <h4 className="font-bold text-sm text-neutral-800 dark:text-white mb-4">
                {t('labDashboard.analytics.staffPerformanceTracking', 'Staff Performance Tracking')}
              </h4>
              <div className="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar">
                {analyticsData.performance_tracking?.metrics?.length ? (
                  analyticsData.performance_tracking.metrics.map((metric: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-xl border border-neutral-100 dark:border-white/5 bg-white dark:bg-white/[0.02]">
                      <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">{metric.staff_name || metric.name || 'Staff'}</span>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="text-neutral-500">
                          {t('labDashboard.analytics.samplesCount', '{{count}} samples', { count: metric.samples_collected ?? metric.count ?? 0 })}
                        </span>
                        <span className="font-bold text-amber-600 dark:text-amber-400">
                          {t('labDashboard.analytics.hAvg', '{{count}}h avg', { count: metric.avg_turnaround_hours ?? 0 })}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-neutral-500 py-4 text-center">
                    {t('labDashboard.analytics.noStaffPerformance', 'No staff performance data available')}
                  </p>
                )}
              </div>
            </GlassCard>
          </div>

          {/* Detailed Summaries */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <GlassCard hover={false} className="flex flex-col">
              <h4 className="font-bold text-sm text-neutral-800 dark:text-white mb-4">
                {t('labDashboard.analytics.dailyReportSummary', 'Daily Report Summary')}
              </h4>
              <div className="space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">{t('labDashboard.analytics.totalReports', 'Total Reports')}</span>
                  <span className="font-bold text-neutral-800 dark:text-neutral-200">{analyticsData.daily_report_summary?.total_reports ?? 0}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">{t('labDashboard.analytics.approved', 'Approved')}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{analyticsData.daily_report_summary?.approved_reports ?? 0}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">{t('labDashboard.analytics.pending', 'Pending')}</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">{analyticsData.daily_report_summary?.pending_reports ?? 0}</span>
                </div>
              </div>
            </GlassCard>

            <GlassCard hover={false} className="flex flex-col">
              <h4 className="font-bold text-sm text-neutral-800 dark:text-white mb-4">
                {t('labDashboard.analytics.monthlyReportSummary', 'Monthly Report Summary')}
              </h4>
              <div className="space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">{t('labDashboard.analytics.totalReports', 'Total Reports')}</span>
                  <span className="font-bold text-neutral-800 dark:text-neutral-200">{analyticsData.monthly_report_summary?.total_reports ?? 0}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">{t('labDashboard.analytics.approved', 'Approved')}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{analyticsData.monthly_report_summary?.approved_reports ?? 0}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">{t('labDashboard.analytics.pending', 'Pending')}</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">{analyticsData.monthly_report_summary?.pending_reports ?? 0}</span>
                </div>
              </div>
            </GlassCard>

            <GlassCard hover={false} className="flex flex-col">
              <h4 className="font-bold text-sm text-neutral-800 dark:text-white mb-4">
                {t('labDashboard.analytics.revenueReport', 'Revenue Report')}
              </h4>
              <div className="space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">{t('labDashboard.analytics.totalRevenue', 'Total Revenue')}</span>
                  <span className="font-bold text-neutral-800 dark:text-neutral-200">
                    {(analyticsData.revenue_report?.total_revenue ?? 0).toLocaleString()} {analyticsData.revenue_report?.currency || ''}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-neutral-500">{t('labDashboard.analytics.periodRevenue', 'Period Revenue')}</span>
                  <span className="font-bold text-cyan-600 dark:text-cyan-400">
                    {(analyticsData.revenue_report?.period_revenue ?? 0).toLocaleString()} {analyticsData.revenue_report?.currency || ''}
                  </span>
                </div>
              </div>
            </GlassCard>
          </div>

          {/* Turnaround Time Trend */}
          <GlassCard hover={false}>
            <h4 className="font-bold text-sm text-neutral-800 dark:text-white mb-4">
              {t('labDashboard.analytics.turnaroundTimeTrend', 'Turnaround Time Trend (Avg Hours)')}
            </h4>
            {analyticsData.turnaround_time_trend?.length ? (
              <div className="flex items-end gap-2 h-36 mt-4 pt-4 border-t border-neutral-100 dark:border-white/5 overflow-x-auto">
                {analyticsData.turnaround_time_trend.map((item: any, idx: number) => {
                  const avgHours = Number(item.avg_hours ?? 0);
                  const maxHours = Math.max(...(analyticsData.turnaround_time_trend?.map((tItem: any) => Number(tItem.avg_hours ?? 0)) || [1]));
                  const heightPercent = maxHours > 0 ? (avgHours / maxHours) * 100 : 0;
                  return (
                    <div key={idx} className="flex flex-col items-center flex-1 min-w-[40px] group cursor-pointer h-full justify-end">
                      <span className="text-[10px] text-neutral-500 mb-1 opacity-0 group-hover:opacity-100 transition-opacity font-bold">
                        {avgHours}h
                      </span>
                      <div 
                        className="w-full bg-cyan-500/20 rounded-t-sm group-hover:bg-cyan-500/40 transition-colors relative"
                        style={{ height: `${Math.max(heightPercent, 2)}%` }}
                      >
                        <div className="absolute top-0 left-0 right-0 h-1 bg-cyan-500 rounded-t-sm" />
                      </div>
                      <span className="text-[10px] text-neutral-500 mt-2 font-semibold">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-neutral-500 py-6 text-center">
                {t('labDashboard.analytics.noTurnaroundTrend', 'No turnaround trend data available')}
              </p>
            )}
          </GlassCard>

          {/* Category Performance Table */}
          <GlassCard hover={false}>
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-bold text-sm text-neutral-800 dark:text-white">
                {t('labDashboard.analytics.categoryPerformanceMetrics', 'Category Performance Metrics')}
              </h4>
            </div>
            <div className="overflow-x-auto rounded-xl border border-neutral-100 dark:border-white/5 bg-white dark:bg-white/[0.01]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-100 dark:border-white/5 text-[11px] text-neutral-500 bg-neutral-50 dark:bg-[#0f1423]">
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">{t('labDashboard.analytics.category', 'Category')}</th>
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">{t('labDashboard.analytics.totalTests', 'Total Tests')}</th>
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">{t('labDashboard.analytics.approvedCol', 'Approved')}</th>
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">{t('labDashboard.analytics.avgTurnaroundCol', 'Avg Turnaround')}</th>
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">{t('labDashboard.analytics.completionRateCol', 'Completion Rate')}</th>
                    <th className="py-3 px-4 font-semibold uppercase tracking-wider">{t('labDashboard.analytics.abnormalRateCol', 'Abnormal Rate')}</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-neutral-100 dark:divide-white/5">
                  {analyticsData.category_performance_metrics?.map((cat: any, idx: number) => (
                    <tr key={idx} className="hover:bg-neutral-50 dark:hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 text-neutral-800 dark:text-neutral-200 font-semibold text-xs">
                        {!cat.category || cat.category === 'string' || String(cat.category).toLowerCase() === 'null' ? 'Other' : cat.category}
                      </td>
                      <td className="py-3 px-4 text-neutral-500 text-xs">{cat.total_tests ?? 0}</td>
                      <td className="py-3 px-4 text-emerald-600 dark:text-emerald-400 font-medium text-xs">{cat.approved_reports ?? 0}</td>
                      <td className="py-3 px-4 text-amber-600 dark:text-amber-400 font-medium text-xs">{cat.avg_turnaround_hours ?? 0}h</td>
                      <td className="py-3 px-4 text-neutral-500 text-xs">{cat.completion_rate ?? 0}%</td>
                      <td className="py-3 px-4 text-rose-500 dark:text-rose-400 font-medium text-xs">{cat.abnormal_rate ?? 0}%</td>
                    </tr>
                  ))}
                  {!analyticsData.category_performance_metrics?.length && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-neutral-500 text-xs">
                        {t('labDashboard.analytics.noMetrics', 'No performance metrics available')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}