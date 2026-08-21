import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DollarSign,
  TrendingUp,
  Coins,
  Clock,
  FileText,
  Wallet,
  CreditCard,
  RotateCcw,
  Receipt,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Loader2,
  LucideIcon,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { GlassCard } from '@/components/cards/GlassCard';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
import { getInsightsForRole, getRecommendationsForRole } from '@/utils/dataSelectors';
import { revenueForecast } from '@/data/forecast';
import { getAccountantDashboardApi, listTransactionHistoriesApi } from '@/api/api';
import type { AccountantDashboardData } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { cn } from '@/lib/utils';

const formatCurrency = (amount: number, showDecimals = false) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(isNaN(amount) ? 0 : amount);

interface CardMeta {
  title: string;
  icon: LucideIcon;
  color: 'blue' | 'cyan' | 'emerald' | 'purple' | 'rose' | 'amber';
  isCurrency: boolean;
}

const colorMap = {
  blue: 'text-blue-600 bg-blue-50 border-blue-200 dark:text-blue-400 dark:bg-blue-500/10 dark:border-blue-500/20',
  cyan: 'text-cyan-600 bg-cyan-50 border-cyan-200 dark:text-cyan-400 dark:bg-cyan-500/10 dark:border-cyan-500/20',
  emerald: 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/20',
  purple: 'text-purple-600 bg-purple-50 border-purple-200 dark:text-purple-400 dark:bg-purple-500/10 dark:border-purple-500/20',
  rose: 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/20',
  amber: 'text-amber-600 bg-amber-50 border-amber-200 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/20',
};

const FIELD_CONFIG: Record<string, CardMeta> = {
  monthly_revenue: {
    title: 'Monthly Revenue',
    icon: DollarSign,
    color: 'emerald',
    isCurrency: true,
  },
  yearly_revenue: {
    title: 'Yearly Revenue',
    icon: TrendingUp,
    color: 'emerald',
    isCurrency: true,
  },
  total_revenue: {
    title: 'Total Revenue',
    icon: Coins,
    color: 'purple',
    isCurrency: true,
  },
  pending_amount: {
    title: 'Pending Amount',
    icon: Clock,
    color: 'amber',
    isCurrency: true,
  },
  total_billed: {
    title: 'Total Billed',
    icon: FileText,
    color: 'blue',
    isCurrency: true,
  },
  today_collection: {
    title: 'Today Collection',
    icon: Wallet,
    color: 'cyan',
    isCurrency: true,
  },
  total_payments: {
    title: 'Total Payments',
    icon: CreditCard,
    color: 'purple',
    isCurrency: true,
  },
  total_refunds: {
    title: 'Total Refunds',
    icon: RotateCcw,
    color: 'rose',
    isCurrency: true,
  },
  total_bills: {
    title: 'Total Bills',
    icon: Receipt,
    color: 'blue',
    isCurrency: false,
  },
  paid_bills: {
    title: 'Paid Bills',
    icon: CheckCircle2,
    color: 'emerald',
    isCurrency: false,
  },
  pending_bills: {
    title: 'Pending Bills',
    icon: Clock,
    color: 'amber',
    isCurrency: false,
  },
  overdue_bills: {
    title: 'Overdue Bills',
    icon: AlertCircle,
    color: 'rose',
    isCurrency: false,
  },
};

const PREFERRED_ORDER = [
  'monthly_revenue',
  'yearly_revenue',
  'total_revenue',
  'pending_amount',
  'total_billed',
  'today_collection',
  'total_payments',
  'total_refunds',
  'total_bills',
  'paid_bills',
  'pending_bills',
  'overdue_bills',
];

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
  const config = FIELD_CONFIG[key];
  const isCurr =
    config?.isCurrency ??
    (typeof rawVal === 'number' &&
      (key.includes('revenue') ||
        key.includes('amount') ||
        key.includes('billed') ||
        key.includes('collection') ||
        key.includes('refund') ||
        key.includes('payment')));

  if (isCurr && typeof rawVal === 'number') {
    return formatCurrency(Math.max(0, Math.abs(rawVal)));
  }
  if (typeof rawVal === 'number') {
    return (key.includes('revenue') || key.includes('billed') || key.includes('collection') ? Math.max(0, Math.abs(rawVal)) : rawVal).toLocaleString('en-IN');
  }
  return String(rawVal);
};

export function AccountantDashboard() {
  const navigate = useNavigate();
  const { activeRole } = useApp();
  const defaultInsights = getInsightsForRole('accountant');
  const recs = getRecommendationsForRole('accountant');

  const [dashboardData, setDashboardData] = useState<AccountantDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const [transactionHistories, setTransactionHistories] = useState<any[]>([]);
  const [loadingHistories, setLoadingHistories] = useState(true);

  const insights = React.useMemo(() => {
    if (!dashboardData) return defaultInsights;
    return defaultInsights.map((item) => {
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

  const revenueForecastChartData = React.useMemo(() => {
    if (dashboardData && (dashboardData as any).ai_revenue_forecast && Array.isArray((dashboardData as any).ai_revenue_forecast)) {
      return (dashboardData as any).ai_revenue_forecast;
    }
    if (dashboardData && (dashboardData as any).revenue_forecast && Array.isArray((dashboardData as any).revenue_forecast)) {
      return (dashboardData as any).revenue_forecast;
    }
    return revenueForecast;
  }, [dashboardData]);

  const expensePredictionData = React.useMemo(() => {
    if (dashboardData && (dashboardData as any).expense_prediction && Array.isArray((dashboardData as any).expense_prediction)) {
      return (dashboardData as any).expense_prediction.map((r: any) => ({
        label: r.month || r.label || r.name || '',
        actual: typeof r.actual === 'number' ? r.actual : null,
        predicted: typeof r.predicted === 'number' ? r.predicted : (Number(r.predicted) || 0),
      }));
    }
    return revenueForecast.slice(0, 4).map((r) => ({
      label: r.month,
      actual: r.actual ? r.actual * 0.18 : null,
      predicted: (r.predicted ?? 0) * 0.18,
    }));
  }, [dashboardData]);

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

  const formattedHistories = React.useMemo(() => {
    if (!transactionHistories || transactionHistories.length === 0) {
      return [];
    }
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

  const renderKpiValue = (value: React.ReactNode) => {
    if (loading) {
      return (
        <span className="inline-block h-6 w-20 bg-slate-200/60 dark:bg-slate-700/50 animate-pulse rounded mt-1" />
      );
    }
    return value;
  };

  const activeKeys = PREFERRED_ORDER;

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-slate-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <BentoGrid>
        {/* Row 1, 2, 3: 12 Summary KPI Cards */}
        {activeKeys.map((key) => {
          const config = FIELD_CONFIG[key] || {
            title: formatTitle(key),
            icon: Coins,
            color: 'blue' as const,
            isCurrency: false,
          };
          const rawVal = dashboardData ? (dashboardData as any)[key] : undefined;
          const displayVal = renderKpiValue(formatValue(key, rawVal));
          const Icon = config.icon;

          return (
            <BentoCell key={key}>
              <GlassCard className="relative h-full !p-4 sm:!p-5 overflow-hidden" hover={false}>
                <div className="flex justify-between items-start gap-2.5 min-w-0">
                  <div className="flex-1 min-w-0 pr-0.5 space-y-1">
                    <p className="text-[11px] sm:text-xs leading-tight font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                      {config.title}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white truncate mt-1">
                      {displayVal}
                    </h3>
                  </div>
                  <div className={cn('p-2.5 rounded-xl border shrink-0', colorMap[config.color])}>
                    <Icon size={18} />
                  </div>
                </div>
              </GlassCard>
            </BentoCell>
          );
        })}

        {/* Row 4: AI Insight Cards (Revenue Forecast, Claim Pending) & AI Revenue Forecast Chart */}
        {insights.map((i) => (
          <BentoCell key={i.id}>
            <AIInsightCard {...i} />
          </BentoCell>
        ))}

        <BentoCell span={2}>
          <RevenueForecastChart data={revenueForecastChartData} variant="light" />
        </BentoCell>


        {/* Row 5: Expense Prediction Chart & Daily Transactions Summary */}
        <BentoCell span={2}>
          <AIPredictionChart
            title="EXPENSE PREDICTION"
            data={expensePredictionData}
            labelKey="label"
            variant="light"
          />
        </BentoCell>

        <BentoCell span={2}>
          <GlassCard className="p-5 overflow-hidden h-full flex flex-col">
            <div className="flex items-center justify-between mb-4 pb-1 shrink-0">
              <div>
                <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900 dark:text-white">
                  Daily Transactions Summary
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Compact summary of latest audit events from Transaction History.
                </p>
              </div>
              <button
                onClick={() =>
                  navigate(`/${activeRole || 'accountant'}/transaction-history?tab=history`, {
                    state: { tab: 'history' },
                  })
                }
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1 cursor-pointer transition-colors"
              >
                View All <ArrowRight size={12} />
              </button>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-white/5 text-slate-500 dark:text-slate-400 text-xs uppercase font-semibold tracking-wider">
                    <th className="pb-3 pr-4">Type</th>
                    <th className="pb-3 px-4">Reference</th>
                    <th className="pb-3 px-4">Amount</th>
                    <th className="pb-3 px-4">Status</th>
                    <th className="pb-3 pl-4">Date/Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                  {loadingHistories ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        <Loader2 className="animate-spin h-5 w-5 mx-auto text-slate-400" />
                      </td>
                    </tr>
                  ) : formattedHistories.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400 italic">
                        No transactions found
                      </td>
                    </tr>
                  ) : (
                    formattedHistories.slice(0, 6).map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 pr-4 font-semibold text-slate-800 dark:text-white uppercase tracking-tight">
                          {item.type}
                        </td>
                        <td className="py-3 px-4 font-mono text-blue-600 dark:text-indigo-400 font-medium">
                          {item.reference}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(item.amount, true)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${item.statusBadgeClass}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="py-3 pl-4 font-mono text-slate-500 dark:text-slate-400">
                          {item.date}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </GlassCard>
        </BentoCell>

        {/* Row 6: AI Recommendations */}
        <BentoCell span={2}>
          <AIRecommendationPanel recommendations={recs} />
        </BentoCell>
      </BentoGrid>
    </ResponsiveLayout>
  );
}

export default AccountantDashboard;
