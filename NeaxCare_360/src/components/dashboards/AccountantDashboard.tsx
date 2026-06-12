import { DollarSign, CreditCard, FileCheck, TrendingUp } from 'lucide-react';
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

export function AccountantDashboard() {
  const { transactions, insuranceClaims } = useApp();
  const insights = getInsightsForRole('accountant');
  const recs = getRecommendationsForRole('accountant');
  const pending = transactions.filter(t => t.status === 'Pending').length;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Financial Command</h1>
      <BentoGrid>
        <BentoCell><KpiCard title="Monthly Revenue" value="$240K" change="+8.2% forecast" icon={DollarSign} color="emerald" /></BentoCell>
        <BentoCell><KpiCard title="Pending Payments" value={`${pending}`} change="AI billing assist" icon={CreditCard} color="amber" /></BentoCell>
        <BentoCell><KpiCard title="Insurance Claims" value={`${insuranceClaims.length}`} change="5 pending verify" icon={FileCheck} color="blue" /></BentoCell>
        <BentoCell><KpiCard title="Expenses" value="$42K" change="-3% vs last month" icon={TrendingUp} color="purple" /></BentoCell>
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
