import React, { useState, useEffect } from 'react';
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
  Download,
  ChevronDown,
  BarChart3,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { GlassCard } from '@/components/cards/GlassCard';
import { PieAnalyticsChart } from '@/components/charts/PieAnalyticsChart';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { getAccountantDashboardApi, listTransactionHistoriesApi } from '@/api/api';
import type { AccountantDashboardData } from '@/api/api';
import { cn } from '@/lib/utils';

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
  useEffect(() => {
    async function fetchDashboard() {
      try {
        const res = await getAccountantDashboardApi();
        if (res?.success && res?.data) {
          setDashboardData(res.data);
        }
      } catch (err) {
        console.error('Failed to fetch accountant dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchDashboard();
  }, []);

  useEffect(() => {
    async function fetchHistories() {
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
    }
    fetchHistories();
  }, []);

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
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date());
  }, []);

  const billingPieData = React.useMemo(() => {
    const d = dashboardData;
    return [
      { name: 'Paid Bills', value: d?.paid_bills ?? 0, color: '#10b981' },
      { name: 'Pending Bills', value: d?.pending_bills ?? 0, color: '#f59e0b' },
      { name: 'Overdue Bills', value: d?.overdue_bills ?? 0, color: '#ef4444' },
    ];
  }, [dashboardData]);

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
    <div className="min-h-full space-y-6 p-4 md:p-6">

      {/* ═══════════ Header ═══════════ */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white tracking-tight">
            Finance Dashboard
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            Overview of billing, revenue, expenses and insurance claims
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-800 text-sm font-semibold text-neutral-700 dark:text-neutral-200 shadow-sm select-none">
            <Calendar size={16} className="text-neutral-500 dark:text-neutral-400" />
            {currentMonthYear}
            <ChevronDown size={14} className="text-neutral-400" />
          </span>
          <button
            type="button"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-800 text-sm font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-700/70 transition-colors shadow-sm cursor-pointer"
          >
            <Download size={16} />
            Export
          </button>
        </div>
      </header>

      {/* ═══════════ Top KPI Row (4 cards) ═══════════ */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">

        {/* Total Billed */}
        <GlassCard className="!p-5 overflow-hidden" hover={false}>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-500/10 shrink-0">
              <FileText size={22} className="text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tracking-wide">Total Billed</p>
              <h3 className="text-2xl font-bold text-neutral-900 dark:text-white mt-0.5 truncate">
                {renderKpiValue(formatValue('total_billed', d?.total_billed))}
              </h3>
            </div>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-3 font-medium">
            <span className="font-bold text-neutral-700 dark:text-neutral-300">{d?.total_bills ?? 0}</span> Total Bills
          </p>
        </GlassCard>

        {/* Total Revenue */}
        <GlassCard className="!p-5 overflow-hidden" hover={false}>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 shrink-0">
              <Coins size={22} className="text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tracking-wide">Total Revenue</p>
              <h3 className="text-2xl font-bold text-neutral-900 dark:text-white mt-0.5 truncate">
                {renderKpiValue(formatValue('total_revenue', d?.total_revenue))}
              </h3>
            </div>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-3 font-medium">
            <span className="font-bold text-neutral-700 dark:text-neutral-300">{d?.total_payments ?? 0}</span> Payments Received
          </p>
        </GlassCard>

        {/* Pending Amount */}
        <GlassCard className="!p-5 overflow-hidden" hover={false}>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 shrink-0">
              <Clock size={22} className="text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tracking-wide">Pending Amount</p>
              <h3 className="text-2xl font-bold text-neutral-900 dark:text-white mt-0.5 truncate">
                {renderKpiValue(formatValue('pending_amount', d?.pending_amount))}
              </h3>
            </div>
          </div>
          <p className="text-xs mt-3 font-medium">
            <span className="text-blue-600 dark:text-blue-400 font-bold">{d?.pending_bills ?? 0} Pending Bills</span>
            <span className="mx-1.5 text-neutral-300 dark:text-neutral-600">|</span>
            <span className="text-red-500 dark:text-red-400 font-bold">{d?.overdue_bills ?? 0} Overdue Bills</span>
          </p>
        </GlassCard>

        {/* Today's Collection */}
        <GlassCard className="!p-5 overflow-hidden" hover={false}>
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 shrink-0">
              <Wallet size={22} className="text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 tracking-wide">Today&apos;s Collection</p>
              <h3 className="text-2xl font-bold text-neutral-900 dark:text-white mt-0.5 truncate">
                {renderKpiValue(formatValue('today_collection', d?.today_collection))}
              </h3>
            </div>
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-3 font-medium">
            Collected Today
          </p>
        </GlassCard>
      </section>

      {/* ═══════════ Middle Row: Billing Status | Revenue Overview | AI Forecast ═══════════ */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">

        {/* Billing Status — Donut */}
        <GlassCard className="!p-5 h-full" hover={false}>
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-bold text-sm text-neutral-900 dark:text-white">Billing Status</h4>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">
              Total Bills : {d?.total_bills ?? 0}
            </span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="animate-spin h-6 w-6 text-neutral-400" />
            </div>
          ) : (
            <div className="flex items-center gap-5">
              {/* Donut with center label */}
              <div className="relative shrink-0" style={{ width: 160, height: 160 }}>
                <PieAnalyticsChart data={billingPieData} variant="light" donut showLegend={false} />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-bold text-neutral-900 dark:text-white">
                    {d?.total_bills ?? 0}
                  </span>
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">Bills</span>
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
          title="Revenue Overview"
          variant="light"
          isEmpty={revenueOverviewData.length === 0}
          className="h-full"
        >
          <LineAnalyticsChart
            data={revenueOverviewData}
            xKey="label"
            lines={[
              { dataKey: 'actual', name: 'Actual', color: '#3b82f6' },
              { dataKey: 'predicted', name: 'Predicted', color: '#8b5cf6', strokeDasharray: '5 5' },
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
            <h4 className="font-bold text-base text-neutral-900 dark:text-white">AI Revenue Forecast</h4>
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
                {forecastSummary.monthName} projected revenue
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
                  {forecastSummary.isUp ? '+' : ''}{forecastSummary.growth}% growth
                </p>
              )}
              <div className="bg-neutral-50 dark:bg-neutral-800/50 rounded-xl px-4 py-3 mt-auto">
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {forecastSummary.monthName} projected at {forecastSummary.projectedShort}
                  {Number(forecastSummary.growth) !== 0 && ` (+${forecastSummary.growth}%)`}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-sm text-neutral-400 dark:text-neutral-500 italic">
                {insights[0]?.description || 'No forecast data available'}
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
          title="Expense Prediction (Monthly)"
          variant="light"
          isEmpty={expensePredictionData.length === 0}
          className="h-full"
        >
          <BarAnalyticsChart
            data={expensePredictionData}
            xKey="label"
            bars={[
              { dataKey: 'actual', name: 'Actual Expense', color: '#3b82f6' },
              { dataKey: 'predicted', name: 'Predicted Expense', color: '#8b5cf6' },
            ]}
            variant="light"
            yTickFormatter={(v) => `₹${v >= 1000 ? `${parseFloat((v / 1000).toFixed(1))}K` : v}`}
          />
        </ChartCardShell>
      </section>

      {/* ═══════════ Financial Summary ═══════════ */}
      <section>
        <h3 className="font-bold text-lg text-neutral-900 dark:text-white mb-3 tracking-tight">
          Financial Summary
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">

          {/* Monthly Revenue */}
          <GlassCard className="!p-5" hover={false}>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-blue-100 dark:bg-blue-500/10 shrink-0">
                <BarChart3 size={22} className="text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Monthly Revenue</p>
                <h4 className="text-xl font-bold text-neutral-900 dark:text-white mt-0.5 truncate">
                  {renderKpiValue(formatCurrency(d?.monthly_revenue ?? 0))}
                </h4>
              </div>
            </div>
          </GlassCard>

          {/* Yearly Revenue */}
          <GlassCard className="!p-5" hover={false}>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-500/10 shrink-0">
                <Calendar size={22} className="text-emerald-600 dark:text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Yearly Revenue</p>
                <h4 className="text-xl font-bold text-neutral-900 dark:text-white mt-0.5 truncate">
                  {renderKpiValue(formatCurrency(d?.yearly_revenue ?? 0))}
                </h4>
              </div>
            </div>
          </GlassCard>

          {/* Total Refunds */}
          <GlassCard className="!p-5" hover={false}>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-500/10 shrink-0">
                <RotateCcw size={22} className="text-rose-600 dark:text-rose-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Total Refunds</p>
                <h4 className="text-xl font-bold text-neutral-900 dark:text-white mt-0.5 truncate">
                  {renderKpiValue(formatCurrency(d?.total_refunds ?? 0))}
                </h4>
              </div>
            </div>
          </GlassCard>

          {/* Total Payments */}
          <GlassCard className="!p-5" hover={false}>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-indigo-100 dark:bg-indigo-500/10 shrink-0">
                <CreditCard size={22} className="text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Total Payments</p>
                <h4 className="text-xl font-bold text-neutral-900 dark:text-white mt-0.5 truncate">
                  {renderKpiValue(String(d?.total_payments ?? 0))}
                </h4>
              </div>
            </div>
          </GlassCard>
        </div>
      </section>
    </div>
  );
}

export default AccountantDashboard;
