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
  LucideIcon
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { getInsightsForRole, getRecommendationsForRole } from '@/utils/dataSelectors';
import { revenueForecast } from '@/data/forecast';
import { getAccountantDashboardApi, listTransactionHistoriesApi } from '@/api/api';
import type { AccountantDashboardData } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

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
  const insights = getInsightsForRole('accountant');
  const recs = getRecommendationsForRole('accountant');

  const expensePredictionData = React.useMemo(() => {
    return revenueForecast.slice(0, 4).map((r) => ({
      label: r.month,
      actual: r.actual ? r.actual * 0.18 : null,
      predicted: (r.predicted ?? 0) * 0.18,
    }));
  }, []);

  const [dashboardData, setDashboardData] = useState<AccountantDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const [transactionHistories, setTransactionHistories] = useState<any[]>([]);
  const [loadingHistories, setLoadingHistories] = useState(true);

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

      let statusBadgeClass = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      let statusLabel = 'COMPLETED';

      if (statusRaw.includes('pending')) {
        statusBadgeClass = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
        statusLabel = 'PENDING';
      } else if (statusRaw.includes('refund') || statusRaw.includes('reject') || statusRaw.includes('failed')) {
        statusBadgeClass = 'bg-rose-500/10 text-rose-400 border-rose-500/20';
        statusLabel = statusRaw.includes('refund') ? 'REFUNDED' : 'REJECTED';
      } else if (statusRaw.includes('review')) {
        statusBadgeClass = 'bg-blue-500/10 text-blue-400 border-blue-500/20';
        statusLabel = 'UNDER REVIEW';
      } else {
        statusBadgeClass = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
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
        <span className="inline-block h-6 w-20 bg-slate-100/10 animate-pulse rounded mt-1" />
      );
    }
    return value;
  };

  const activeKeys = React.useMemo(() => {
    const keysToUse = dashboardData
      ? Object.keys(dashboardData).filter(
        (k) => !k.includes('claim') && !k.includes('insurance')
      )
      : PREFERRED_ORDER;

    return keysToUse.sort((a, b) => {
      const idxA = PREFERRED_ORDER.indexOf(a);
      const idxB = PREFERRED_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [dashboardData]);

  return (
    <ResponsiveLayout
      className="min-h-full space-y-6 text-slate-800 p-4 md:p-6"
      fullWidth
      padding="none"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl md:text-3xl font-bold text-white">Financial Command</h1>
          {loading && <Loader2 className="animate-spin text-slate-400 h-5 w-5" />}
        </div>
      </div>
      <BentoGrid>
        {activeKeys.map((key) => {
          const config = FIELD_CONFIG[key] || {
            title: formatTitle(key),
            icon: Coins,
            color: 'blue' as const,
            isCurrency: false,
          };
          const rawVal = dashboardData ? (dashboardData as any)[key] : undefined;
          const displayVal = renderKpiValue(formatValue(key, rawVal));

          return (
            <BentoCell key={key}>
              <KpiCard
                title={config.title}
                value={displayVal}
                icon={config.icon}
                color={config.color}
              />
            </BentoCell>
          );
        })}

        {insights.map((i) => (
          <BentoCell key={i.id}>
            <AIInsightCard {...i} />
          </BentoCell>
        ))}

        <BentoCell span={2}>
          <RevenueForecastChart />
        </BentoCell>

        <BentoCell span={2}>
          <AIPredictionChart
            title="Expense Prediction"
            data={expensePredictionData}
            labelKey="label"
          />
        </BentoCell>

        <BentoCell span={2}>
          <div className="flex items-center justify-between mb-3 px-1">
            <div>
              <h4 className="font-bold text-sm uppercase tracking-wider text-white">Daily Transactions Summary</h4>
              <p className="text-[10px] text-slate-400 mt-0.5">Compact summary of latest audit events from Transaction History.</p>
            </div>
            <button
              onClick={() => navigate(`/${activeRole || 'accountant'}/transaction-history?tab=history`, { state: { tab: 'history' } })}
              className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer transition-colors"
            >
              View All <ArrowRight size={12} />
            </button>
          </div>
          <AISmartTable
            columns={[
              { key: 'type', label: 'Type', render: (r: any) => <span className="font-semibold text-white">{r.type}</span> },
              { key: 'reference', label: 'Reference', render: (r: any) => <span className="font-mono text-xs text-indigo-400">{r.reference}</span> },
              { key: 'amount', label: 'Amount', render: (r: any) => <span className="font-mono font-bold text-white">{formatCurrency(r.amount, true)}</span> },
              {
                key: 'status',
                label: 'Status',
                render: (r: any) => (
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${r.statusBadgeClass}`}>
                    {r.status}
                  </span>
                ),
              },
              { key: 'date', label: 'Date/Time', render: (r: any) => <span className="font-mono text-xs text-slate-400">{r.date}</span> },
            ]}
            data={formattedHistories}
          />
        </BentoCell>

        <BentoCell span={2}>
          <AIRecommendationPanel recommendations={recs} />
        </BentoCell>
      </BentoGrid>
    </ResponsiveLayout>
  );
}

export default AccountantDashboard;

