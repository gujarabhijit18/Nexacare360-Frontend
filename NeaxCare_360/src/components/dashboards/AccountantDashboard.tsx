import React, { useState, useEffect } from 'react';
import { DollarSign, CreditCard, TrendingUp, Loader2, Coins } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { getInsightsForRole, getRecommendationsForRole } from '@/utils/dataSelectors';
import { revenueForecast } from '@/data/forecast';
import { getAccountantDashboardApi } from '@/api/api';
import type { AccountantDashboardData } from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const formatCurrency = (amount: number, showDecimals = false) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(isNaN(amount) ? 0 : amount);

export function AccountantDashboard() {
  const { transactions, insuranceClaims } = useApp();
  const insights = getInsightsForRole('accountant');
  const recs = getRecommendationsForRole('accountant');

  const [dashboardData, setDashboardData] = useState<AccountantDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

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

  const renderKpiValue = (value: React.ReactNode) => {
    if (loading) {
      return (
        <span className="inline-block h-6 w-20 bg-slate-100/10 animate-pulse rounded mt-1" />
      );
    }
    return value;
  };

  const monthlyRevStr = dashboardData
    ? formatCurrency(dashboardData.monthly_revenue)
    : '₹0';

  const pendingBillsStr = dashboardData
    ? String(dashboardData.pending_bills)
    : '0';

  const todayCollectionStr = dashboardData
    ? formatCurrency(dashboardData.today_collection)
    : '₹0';

  const totalPaymentsStr = dashboardData
    ? formatCurrency(dashboardData.total_payments)
    : '₹0';

  const monthlyRevChange = dashboardData
    ? `Yearly: ${formatCurrency(dashboardData.yearly_revenue)} | Total: ${formatCurrency(dashboardData.total_revenue)}`
    : 'AI billing forecast';

  const pendingBillsChange = dashboardData
    ? `Amt: ${formatCurrency(dashboardData.pending_amount)} | ${dashboardData.overdue_bills} overdue`
    : 'AI billing assist';

  const todayCollectionChange = dashboardData
    ? `Total Billed: ${formatCurrency(dashboardData.total_billed)}`
    : 'Today\'s billed summary';

  const paymentsChange = dashboardData
    ? `Refunds: ${formatCurrency(dashboardData.total_refunds)} | Bills: ${dashboardData.total_bills} | Paid: ${dashboardData.paid_bills}`
    : 'Total paid payments';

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
        <BentoCell>
          <KpiCard
            title="Monthly Revenue"
            value={renderKpiValue(monthlyRevStr)}
            change={monthlyRevChange}
            icon={DollarSign}
            color="emerald"
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Pending Payments"
            value={renderKpiValue(pendingBillsStr)}
            change={pendingBillsChange}
            icon={CreditCard}
            color="amber"
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Today's Collection"
            value={renderKpiValue(todayCollectionStr)}
            change={todayCollectionChange}
            icon={Coins}
            color="blue"
          />
        </BentoCell>
        <BentoCell>
          <KpiCard
            title="Total Payments"
            value={renderKpiValue(totalPaymentsStr)}
            change={paymentsChange}
            icon={TrendingUp}
            color="purple"
          />
        </BentoCell>
        {insights.map(i => <BentoCell key={i.id}><AIInsightCard {...i} /></BentoCell>)}
        <BentoCell span={2}><RevenueForecastChart /></BentoCell>
        <BentoCell span={2}>
          <AIPredictionChart title="Expense Prediction" data={revenueForecast.slice(0, 4).map(r => ({ label: r.month, actual: r.actual ? r.actual * 0.18 : null, predicted: (r.predicted ?? 0) * 0.18 }))} labelKey="label" />
        </BentoCell>
        <BentoCell span={2}>
          <AISmartTable title="Daily Transactions Summary" columns={[
            { key: 'department', label: 'Type' },
            { key: 'amount', label: 'Amount', render: (r) => formatCurrency(r.amount, true) },
            { key: 'status', label: 'Status' },
            { key: 'date', label: 'Date/Time' },
          ]} data={transactions} />
        </BentoCell>
        <BentoCell span={2}><AIRecommendationPanel recommendations={recs} /></BentoCell>
      </BentoGrid>
    </ResponsiveLayout>
  );
}

export default AccountantDashboard;
