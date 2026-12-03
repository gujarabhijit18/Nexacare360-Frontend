import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeAppLanguage } from '@/i18n';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  Coins,
  Clock,
  FileText,
  Wallet,
  CreditCard,
  RotateCcw,
  Loader2,
  Calendar,
  ChevronDown,
  BarChart3,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { GlassCard } from '@/components/cards/GlassCard';
import { StatCard } from '@/components/cards/StatCard';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { getAccountantDashboardApi, listTransactionHistoriesApi } from '@/api/api';
import { OFFLINE_PAGE_IDS, readOfflinePageSnapshot, saveOfflinePageSnapshot } from '@/offline';
import { isBrowserOffline } from '@/utils/networkConnectivity';
import type { AccountantDashboardData } from '@/api/api';
import { cn } from '@/lib/utils';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { RefreshButton } from '@/components/ui/RefreshButton';

/* ────────────────────────── Helpers ────────────────────────── */

const formatCurrency = (amount: number, showDecimals = true) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(isNaN(amount) ? 0 : amount);

const formatTitle = (key: string) =>
  key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatValue = (key: string, rawVal: any) => {
  if (rawVal === undefined || rawVal === null) return '0';
  if (typeof rawVal === 'object') {
    if (typeof rawVal.amount === 'number') return formatValue(key, rawVal.amount);
    if (typeof rawVal.value === 'number') return formatValue(key, rawVal.value);
    if (typeof rawVal.total === 'number') return formatValue(key, rawVal.total);
    if (typeof rawVal.count === 'number') return formatValue(key, rawVal.count);
    return '0';
  }
  const isCurr =
    typeof rawVal === 'number' &&
    (key.includes('revenue') ||
      key.includes('amount') ||
      key.includes('billed') ||
      key.includes('collection') ||
      key.includes('refund'));

  if (isCurr && typeof rawVal === 'number') {
    return formatCurrency(Math.max(0, Math.abs(rawVal)));
  }
  if (typeof rawVal === 'number') {
    return (key.includes('revenue') || key.includes('billed') || key.includes('collection')
      ? Math.max(0, Math.abs(rawVal))
      : rawVal
    ).toLocaleString('en-IN');
  }
  return String(rawVal);
};

/* ────────────────────────── Component ────────────────────────── */

export function AccountantDashboard() {
  const { t, i18n } = useTranslation();
  const dateLocale = React.useMemo(() => {
    const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
    if (lang === 'hi') return 'hi-IN';
    if (lang === 'mr') return 'mr-IN';
    return 'en-IN';
  }, [i18n.language, i18n.resolvedLanguage]);

  const navigate = useNavigate();
  const { activeRole } = useApp();
  const defaultInsights = getInsightsForRole('accountant');

  /* ── State ── */
  const [dashboardData, setDashboardData] = useState<AccountantDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactionHistories, setTransactionHistories] = useState<any[]>([]);
  const [loadingHistories, setLoadingHistories] = useState(true);

  /* ── Insights memo (kept intact) ── */
  const insights = React.useMemo(() => {
    const baseInsights = defaultInsights.filter(
      (item) => item.id !== 'ai-a2' && item.title !== 'Claim Pending'
    );
    if (!dashboardData) return baseInsights;
    return baseInsights.map((item) => {
      if (item.id === 'ai-a1' && (dashboardData as any).revenue_forecast) {
        const rf = (dashboardData as any).revenue_forecast;
        if (typeof rf === 'string') {
          return { ...item, description: rf };
        } else if (typeof rf === 'object' && rf !== null) {
          const desc =
            rf.description ||
            rf.summary ||
            rf.message ||
            (rf.projected ? `Projected at ${formatCurrency(rf.projected)}` : item.description);
          return { ...item, description: desc };
        }
      }
      return item;
    });
  }, [defaultInsights, dashboardData]);

  /* ── Chart data memos (kept intact) ── */
  const revenueForecastChartData = React.useMemo(() => {
    const raw = dashboardData as any;
    const nested = raw?.ai_revenue_forecast?.chart_data;
    if (Array.isArray(nested) && nested.length > 0) return nested;
    const flat = raw?.ai_revenue_forecast;
    if (Array.isArray(flat) && flat.length > 0) return flat;
    const rf = raw?.revenue_forecast;
    if (Array.isArray(rf) && rf.length > 0) return rf;
    return [];
  }, [dashboardData]);

  const expensePredictionData = React.useMemo(() => {
    const raw = dashboardData as any;
    const nested = raw?.expense_prediction?.chart_data;
    const source = (Array.isArray(nested) && nested.length > 0)
      ? nested
      : (Array.isArray(raw?.expense_prediction) && raw.expense_prediction.length > 0)
        ? raw.expense_prediction
        : [];
    return source.map((r: any) => ({
      label: r.month || r.label || r.name || '',
      actual: typeof r.actual === 'number' ? r.actual : null,
      predicted: typeof r.predicted === 'number' ? r.predicted : (Number(r.predicted) || 0),
    }));
  }, [dashboardData]);

  /* ── Data fetching (kept intact) ── */
  const fetchDashboard = useCallback(async () => {
    if (isBrowserOffline()) {
      const snapshot = readOfflinePageSnapshot<{ dashboardData: AccountantDashboardData | null; transactionHistories: any[] }>(
        OFFLINE_PAGE_IDS.accountantDashboard
      );
      if (snapshot?.data?.dashboardData) setDashboardData(snapshot.data.dashboardData);
      if (snapshot?.data?.transactionHistories) setTransactionHistories(snapshot.data.transactionHistories);
      setLoading(false);
      return;
    }
    try {
      const res = await getAccountantDashboardApi();
      if (res?.success && res?.data) {
        setDashboardData(res.data);
        const existing = readOfflinePageSnapshot<any>(OFFLINE_PAGE_IDS.accountantDashboard);
        saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.accountantDashboard, {
          dashboardData: res.data,
          transactionHistories: existing?.data?.transactionHistories || [],
        });
      }
    } catch (err) {
      console.error('Failed to fetch accountant dashboard data:', err);
      const snapshot = readOfflinePageSnapshot<{ dashboardData: AccountantDashboardData | null }>(
        OFFLINE_PAGE_IDS.accountantDashboard
      );
      if (snapshot?.data?.dashboardData) setDashboardData(snapshot.data.dashboardData);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchHistories = useCallback(async () => {
    if (isBrowserOffline()) {
      setLoadingHistories(false);
      return;
    }
    try {
      const res = await listTransactionHistoriesApi({
        page: 1,
        size: 6,
        sort_by: 'created_at',
        sort_order: 'desc',
      });
      if (res?.success && res?.data) {
        const items = res.data.items || (Array.isArray(res.data) ? res.data : []);
        setTransactionHistories(items);
      }
    } catch (err) {
      console.error('Failed to fetch transaction histories:', err);
    } finally {
      setLoadingHistories(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    void fetchHistories();
  }, [fetchHistories]);

  const handleRefresh = useCallback(async () => {
    await Promise.all([fetchDashboard(), fetchHistories()]);
  }, [fetchDashboard, fetchHistories]);

  /* ── Transaction history formatting (kept intact for navigation) ── */
  const formattedHistories = React.useMemo(() => {
    if (!transactionHistories || transactionHistories.length === 0) return [];
    return transactionHistories.map((item: any) => {
      const rawType = item.event_type || item.description || item.source_module || 'Transaction';
      const formattedType = formatTitle(rawType);
      const statusRaw = String(item.status || 'Completed').toLowerCase();

      let statusBadgeClass = 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20';
      let statusLabel = 'COMPLETED';

      if (statusRaw.includes('pending')) {
        statusBadgeClass = 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20';
        statusLabel = 'PENDING';
      } else if (statusRaw.includes('refund') || statusRaw.includes('reject') || statusRaw.includes('failed')) {
        statusBadgeClass = 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20';
        statusLabel = statusRaw.includes('refund') ? 'REFUNDED' : 'REJECTED';
      } else if (statusRaw.includes('review')) {
        statusBadgeClass = 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20';
        statusLabel = 'UNDER REVIEW';
      } else {
        statusBadgeClass = 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20';
        statusLabel = statusRaw.includes('approved') ? 'APPROVED' : 'COMPLETED';
      }

      let dateStr = item.event_date || item.created_at || item.eventDate || item.createdAt || '—';
      if (dateStr && dateStr.includes('T')) {
        dateStr = dateStr.split('T')[0];
      }

      return {
        id: item.id,
        type: formattedType,
        reference: item.reference_no || `#${item.id}`,
        amount: Number(item.amount) || 0,
        status: statusLabel,
        statusBadgeClass,
        date: dateStr,
      };
    });
  }, [transactionHistories]);

  /* ── New derived data for redesigned layout ── */

  const currentMonthYear = React.useMemo(() => {
    return new Intl.DateTimeFormat(dateLocale, { month: 'long', year: 'numeric' }).format(new Date());
  }, [dateLocale]);

  const billingPieData = React.useMemo(() => {
    const d = dashboardData;
    return [
      { name: t('accountantDashboard.billingStatus.paidBills', 'Paid Bills'), value: d?.paid_bills ?? 0, color: '#10b981' },
      { name: t('accountantDashboard.billingStatus.pendingBills', 'Pending Bills'), value: d?.pending_bills ?? 0, color: '#f59e0b' },
      { name: t('accountantDashboard.billingStatus.overdueBills', 'Overdue Bills'), value: d?.overdue_bills ?? 0, color: '#ef4444' },
    ];
  }, [dashboardData, t]);

  const revenueOverviewData = React.useMemo(() => {
    return revenueForecastChartData.map((d: any) => ({
      label: d.month || d.label || d.name || '',
      actual: typeof d.actual === 'number' ? d.actual : undefined,
      predicted: typeof d.predicted === 'number' ? d.predicted : undefined,
    }));
  }, [revenueForecastChartData]);

  const forecastSummary = React.useMemo(() => {
    const raw = dashboardData as any;
    const rf = raw?.revenue_forecast;

    // --- Try API-provided revenue_forecast fields first ---
    if (rf && typeof rf === 'object' && !Array.isArray(rf)) {
      const projected =
        typeof rf.projected_revenue === 'number' ? rf.projected_revenue : 0;
      const growthFromApi =
        typeof rf.growth_percentage === 'number' ? rf.growth_percentage : null;
      const trendFromApi = rf.trend; // "up" | "down" | undefined

      // Determine month name from API message or chart data fallback
      const data = revenueForecastChartData;
      const lastEntry = data.length > 0 ? (data[data.length - 1] as any) : null;
      const monthName =
        (typeof rf.message === 'string' && rf.message.match(/^(\w+)/)?.[1]) ||
        lastEntry?.month ||
        lastEntry?.label ||
        lastEntry?.name ||
        '';

      // Growth: prefer API value, fall back to manual calc from chart data
      let growth: number;
      if (growthFromApi !== null) {
        growth = growthFromApi;
      } else {
        let lastActualValue = 0;
        for (let i = data.length - 1; i >= 0; i--) {
          const entry = data[i] as any;
          if (typeof entry.actual === 'number' && entry.actual > 0) {
            lastActualValue = entry.actual;
            break;
          }
        }
        growth = lastActualValue > 0
          ? ((projected - lastActualValue) / lastActualValue) * 100
          : 0;
      }

      // Trend direction: prefer API, else derive from growth sign
      const isUp = trendFromApi ? trendFromApi === 'up' : growth >= 0;

      return {
        projected,
        monthName,
        growth: growth.toFixed(1),
        isUp,
        projectedShort:
          projected >= 1000
            ? `₹${parseFloat((projected / 1000).toFixed(1))}K`
            : formatCurrency(projected),
      };
    }

    // --- Fallback: derive everything from chart data ---
    const data = revenueForecastChartData;
    if (!data || data.length === 0) return null;

    const lastEntry = data[data.length - 1] as any;
    const projected = typeof lastEntry?.predicted === 'number' ? lastEntry.predicted : 0;
    const monthName = lastEntry?.month || lastEntry?.label || lastEntry?.name || '';

    let lastActualValue = 0;
    for (let i = data.length - 1; i >= 0; i--) {
      const entry = data[i] as any;
      if (typeof entry.actual === 'number' && entry.actual > 0) {
        lastActualValue = entry.actual;
        break;
      }
    }

    const growth = lastActualValue > 0
      ? ((projected - lastActualValue) / lastActualValue * 100)
      : 0;

    return {
      projected,
      monthName,
      growth: growth.toFixed(1),
      isUp: growth >= 0,
      projectedShort: projected >= 1000
        ? `₹${parseFloat((projected / 1000).toFixed(1))}K`
        : formatCurrency(projected),
    };
  }, [dashboardData, revenueForecastChartData]);

  const renderKpiValue = (value: React.ReactNode) => {
    if (loading) {
      return (
        <span className="inline-block h-7 w-24 bg-neutral-200/60 dark:bg-neutral-700/50 animate-pulse rounded" />
      );
    }
    return value;
  };

  const d = dashboardData;

  /* ────────────────────────── Render ────────────────────────── */

  return (
    <ResponsiveLayout className="space-y-6 text-left relative min-h-screen pb-12 text-neutral-800 p-4 md:p-6" fullWidth padding="none">

      {/* ═══════════ Header ═══════════ */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 dark:border-white/10 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
            {t('accountantDashboard.title', 'Finance Dashboard')}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            {t('accountantDashboard.subtitle', 'Overview of billing, revenue, expenses and insurance claims')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <RefreshButton onRefresh={handleRefresh} />
          <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-200 shadow-xs select-none">
            <Calendar size={16} className="text-neutral-500 dark:text-neutral-400" />
            {currentMonthYear}
            <ChevronDown size={14} className="text-neutral-400" />
          </span>
        </div>
      </header>

      {/* ═══════════ Top KPI Row (4 cards) ═══════════ */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        <StatCard
          title={t('accountantDashboard.kpis.totalBilled', 'Total Billed')}
          value={renderKpiValue(formatValue('total_billed', d?.total_billed)) as any}
          icon={FileText}
          color="blue"
          hint={t('accountantDashboard.kpis.totalBills', '{{count}} Total Bills', { count: d?.total_bills ?? 0 })}
        />
        <StatCard
          title={t('accountantDashboard.kpis.totalRevenue', 'Total Revenue')}
          value={renderKpiValue(formatValue('total_revenue', d?.total_revenue)) as any}
          icon={Coins}
          color="emerald"
          hint={t('accountantDashboard.kpis.paymentsReceived', '{{count}} Payments Received', { count: d?.total_payments ?? 0 })}
        />
        <StatCard
          title={t('accountantDashboard.kpis.pendingAmount', 'Pending Amount')}
          value={renderKpiValue(formatValue('pending_amount', d?.pending_amount)) as any}
          icon={Clock}
          color="amber"
          hint={t('accountantDashboard.kpis.pendingOverdue', '{{pending}} Pending | {{overdue}} Overdue', { pending: d?.pending_bills ?? 0, overdue: d?.overdue_bills ?? 0 })}
        />
        <StatCard
          title={t('accountantDashboard.kpis.todayCollection', "Today's Collection")}
          value={renderKpiValue(formatValue('today_collection', d?.today_collection)) as any}
          icon={Wallet}
          color="indigo"
          hint={t('accountantDashboard.kpis.collectedToday', 'Collected Today')}
        />
      </section>

      {/* ═══════════ Financial Summary ═══════════ */}
      <section>
        <h3 className="font-bold text-lg text-neutral-900 dark:text-white mb-3 tracking-tight">
          {t('accountantDashboard.financialSummary.title', 'Financial Summary')}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
          <StatCard
            title={t('accountantDashboard.financialSummary.monthlyRevenue', 'Monthly Revenue')}
            value={renderKpiValue(formatCurrency(d?.monthly_revenue ?? 0)) as any}
            icon={BarChart3}
            color="blue"
          />
          <StatCard
            title={t('accountantDashboard.financialSummary.yearlyRevenue', 'Yearly Revenue')}
            value={renderKpiValue(formatCurrency(d?.yearly_revenue ?? 0)) as any}
            icon={Calendar}
            color="emerald"
          />
          <StatCard
            title={t('accountantDashboard.financialSummary.totalRefunds', 'Total Refunds')}
            value={renderKpiValue(formatCurrency(d?.total_refunds ?? 0)) as any}
            icon={RotateCcw}
            color="rose"
          />
          <StatCard
            title={t('accountantDashboard.financialSummary.totalPayments', 'Total Payments')}
            value={renderKpiValue(String(d?.total_payments ?? 0)) as any}
            icon={CreditCard}
            color="indigo"
          />
        </div>
      </section>

      {/* ═══════════ Middle Row: Billing Status | Revenue Overview | AI Forecast ═══════════ */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">

        {/* Billing Status — Donut */}
        <GlassCard className="!p-5 h-full" hover={false}>
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-bold text-sm text-neutral-900 dark:text-white">{t('accountantDashboard.billingStatus.title', 'Billing Status')}</h4>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">
              {t('accountantDashboard.billingStatus.totalBills', 'Total Bills : {{count}}', { count: d?.total_bills ?? 0 })}
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="animate-spin h-6 w-6 text-neutral-400" />
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-5">
              {/* Donut with center label */}
              <div className="relative shrink-0" style={{ width: 160, height: 160 }}>
                <PieAnalyticsChart data={billingPieData} variant="light" donut showLegend={false} />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold text-neutral-900 dark:text-white">
                    {d?.total_bills ?? 0}
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">{t('accountantDashboard.billingStatus.bills', 'Bills')}</span>
                </div>
              </div>

              {/* Legend */}
              <div className="flex-1 space-y-4">
                {billingPieData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-sm text-neutral-600 dark:text-neutral-300">{item.name}</span>
                    </div>
                    <span className="font-bold text-sm text-neutral-900 dark:text-white">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </GlassCard>

        {/* Revenue Overview — Line Chart */}
        <ChartCardShell
          title={t('accountantDashboard.revenueOverview.title', 'Revenue Overview')}
          variant="light"
          isEmpty={revenueOverviewData.length === 0}
          className="h-full"
        >
          <LineAnalyticsChart
            data={revenueOverviewData}
            xKey="label"
            lines={[
              { dataKey: 'actual', name: t('accountantDashboard.revenueOverview.actual', 'Actual'), color: '#3b82f6' },
              { dataKey: 'predicted', name: t('accountantDashboard.revenueOverview.predicted', 'Predicted'), color: '#8b5cf6', strokeDasharray: '5 5' },
            ]}
            variant="light"
          />
        </ChartCardShell>

        {/* AI Revenue Forecast — Summary Card */}
        <GlassCard className="!p-5 h-full flex flex-col" hover={false}>
          <div className="flex items-center gap-3 mb-5">
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/10">
              <TrendingUp size={20} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <h4 className="font-bold text-base text-neutral-900 dark:text-white">{t('accountantDashboard.aiForecast.title', 'AI Revenue Forecast')}</h4>
          </div>

          {loading ? (
            <div className="flex-1 space-y-3">
              <span className="block h-4 w-40 bg-neutral-200/60 dark:bg-neutral-700/50 animate-pulse rounded" />
              <span className="block h-9 w-48 bg-neutral-200/60 dark:bg-neutral-700/50 animate-pulse rounded" />
              <span className="block h-4 w-32 bg-neutral-200/60 dark:bg-neutral-700/50 animate-pulse rounded" />
            </div>
          ) : forecastSummary ? (
            <div className="flex-1 flex flex-col space-y-3">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                {t('accountantDashboard.aiForecast.projectedRevenue', '{{month}} projected revenue', { month: forecastSummary.monthName })}
              </p>
              <h3 className="text-3xl font-extrabold text-neutral-900 dark:text-white tracking-tight">
                {formatCurrency(forecastSummary.projected, true)}
              </h3>
              {Number(forecastSummary.growth) !== 0 && (
                <p className={cn(
                  'text-sm font-bold',
                  forecastSummary.isUp
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-red-500 dark:text-red-400'
                )}>
                  {forecastSummary.isUp ? '↑' : '↓'}{' '}
                  {forecastSummary.isUp ? '+' : ''}{t('accountantDashboard.aiForecast.growth', '{{growth}}% growth', { growth: forecastSummary.growth })}
                </p>
              )}
              <div className="bg-neutral-50 dark:bg-neutral-800/50 rounded-xl px-4 py-3 mt-auto">
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {t('accountantDashboard.aiForecast.projectedAt', '{{month}} projected at {{amount}}', { month: forecastSummary.monthName, amount: forecastSummary.projectedShort })}
                  {Number(forecastSummary.growth) !== 0 && ` (+${forecastSummary.growth}%)`}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-sm text-neutral-400 dark:text-neutral-500 italic">
                {insights[0]?.description || t('accountantDashboard.aiForecast.noData', 'No forecast data available')}
              </p>
            </div>
          )}
        </GlassCard>
      </section>

      {/* ═══════════ Lower Row: Revenue Forecast Bar | Expense Prediction Bar ═══════════ */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">

        {/* AI Revenue Forecast (Monthly) — Bar Chart */}
        <RevenueForecastChart data={revenueForecastChartData} variant="light" />

        {/* Expense Prediction (Monthly) — Bar Chart */}
        <ChartCardShell
          title={t('accountantDashboard.expensePrediction.title', 'Expense Prediction (Monthly)')}
          variant="light"
          isEmpty={expensePredictionData.length === 0}
          height="large"
          className="h-full"
        >
          <BarAnalyticsChart
            data={expensePredictionData}
            xKey="label"
            bars={[
              { dataKey: 'actual', name: t('accountantDashboard.expensePrediction.actualExpense', 'Actual Expense'), color: '#3b82f6' },
              { dataKey: 'predicted', name: t('accountantDashboard.expensePrediction.predictedExpense', 'Predicted Expense'), color: '#8b5cf6' },
            ]}
            variant="light"
            yTickFormatter={(v) => `₹${v >= 1000 ? `${parseFloat((v / 1000).toFixed(1))}K` : v}`}
            verticalLabels
          />
        </ChartCardShell>
      </section>
    </ResponsiveLayout>
  );
}

export default AccountantDashboard;
