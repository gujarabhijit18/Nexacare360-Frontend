import React, { useState, useEffect } from 'react';
import { DollarSign, CreditCard, FileCheck, TrendingUp, RefreshCw, Loader2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { GlassCard } from '@/components/cards/GlassCard';
import { getInsightsForRole, getRecommendationsForRole } from '@/utils/dataSelectors';
import { revenueForecast } from '@/data/forecast';
import { getAccountantDashboardApi } from '@/api/api';
import type { AccountantDashboardData } from '@/api/api';

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    isNaN(amount) ? 0 : amount
  );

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
    : '$0';

  const pendingBillsStr = dashboardData
    ? String(dashboardData.pending_bills)
    : '0';

  const insuranceClaimsStr = dashboardData
    ? String(dashboardData.insurance_claims)
    : '0';

  const totalPaymentsStr = dashboardData
    ? formatCurrency(dashboardData.total_payments)
    : '$0';

  const monthlyRevChange = dashboardData
    ? `Yearly: ${formatCurrency(dashboardData.yearly_revenue)}`
    : 'AI billing forecast';

  const pendingBillsChange = dashboardData
    ? `Amt: ${formatCurrency(dashboardData.pending_amount)} | ${dashboardData.overdue_bills} overdue`
    : 'AI billing assist';

  const claimsChange = dashboardData
    ? `Pending: ${dashboardData.pending_claims} | Approved: ${dashboardData.approved_claims}`
    : 'Pending verification';

  const paymentsChange = dashboardData
    ? `Refunds: ${formatCurrency(dashboardData.total_refunds)} | Bills: ${dashboardData.total_bills}`
    : 'Total paid payments';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Financial Command</h1>
        {loading && <Loader2 className="animate-spin text-slate-400 h-5 w-5" />}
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
            title="Insurance Claims"
            value={renderKpiValue(insuranceClaimsStr)}
            change={claimsChange}
            icon={FileCheck}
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
          <AISmartTable title="Insurance Tracker" columns={[
            { key: 'patientName', label: 'Patient' },
            { key: 'provider', label: 'Provider' },
            { key: 'amountClaimed', label: 'Amount', render: (r) => `$${r.amountClaimed}` },
            { key: 'status', label: 'Status' },
          ]} data={insuranceClaims} />
        </BentoCell>
        <BentoCell span={2}>
          <AISmartTable title="Daily Transactions Summary" columns={[
            { key: 'department', label: 'Type' },
            { key: 'amount', label: 'Amount', render: (r) => `$${r.amount.toFixed(2)}` },
            { key: 'status', label: 'Status' },
            { key: 'date', label: 'Date/Time' },
          ]} data={transactions} />
        </BentoCell>
        <BentoCell span={2}><AIRecommendationPanel recommendations={recs} /></BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-2">AI Billing Assistant</h4>
            <p className="text-sm text-slate-400">Suggesting batch verification for 5 claims — saves ~4.2 hours</p>
          </GlassCard>
        </BentoCell>
      </BentoGrid>
    </div>
  );
}

export default AccountantDashboard;
