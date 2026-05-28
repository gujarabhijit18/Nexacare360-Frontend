import { Package, AlertTriangle, TrendingUp, Truck } from 'lucide-react';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { GlassCard } from '@/components/cards/GlassCard';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { demoMedicines, medicineDemand, expiryAnalytics } from '@/data/pharmacy';
import { inventoryForecast } from '@/data/forecast';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { BarAnalyticsChart } from '@/components/charts/BarAnalyticsChart';

export function PharmacyDashboard() {
  const insights = getInsightsForRole('pharmacy');
  const lowStock = demoMedicines.filter(m => m.stock < m.minStock).length;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Pharmacy Intelligence</h1>
      <BentoGrid>
        <BentoCell><KpiCard title="SKUs Tracked" value={`${demoMedicines.length}`} change="AI demand forecast" icon={Package} color="blue" /></BentoCell>
        <BentoCell><KpiCard title="Low Stock" value={`${lowStock}`} change="Reorder suggested" icon={AlertTriangle} color="amber" /></BentoCell>
        <BentoCell><KpiCard title="Expiring Soon" value="8" change="Within 30 days" icon={TrendingUp} color="rose" /></BentoCell>
        <BentoCell><KpiCard title="Dispensed Today" value="124" change="+12% vs avg" icon={Truck} color="emerald" /></BentoCell>
        {insights.map(i => <BentoCell key={i.id}><AIInsightCard {...i} /></BentoCell>)}
        <BentoCell span={2}>
          <AIPredictionChart title="AI Stock Prediction" data={inventoryForecast.map(f => ({ label: f.week, actual: f.stock, predicted: f.demand }))} labelKey="label" />
        </BentoCell>
        <BentoCell span={2}>
          <ChartCardShell title="Medicine Demand" subtitle="Predicted unit demand" variant="dark" isEmpty={medicineDemand.length === 0}>
            <BarAnalyticsChart
              data={medicineDemand}
              xKey="name"
              bars={[{ dataKey: 'demand', name: 'Demand', color: '#3b82f6' }]}
              variant="dark"
              showLegend={false}
            />
          </ChartCardShell>
        </BentoCell>
        <BentoCell span={2}>
          <ChartCardShell title="Expiry Analytics" subtitle="Items expiring by month" variant="dark" isEmpty={expiryAnalytics.length === 0}>
            <BarAnalyticsChart
              data={expiryAnalytics}
              xKey="month"
              bars={[{ dataKey: 'expiring', name: 'Expiring', color: '#f59e0b' }]}
              variant="dark"
              showLegend={false}
            />
          </ChartCardShell>
        </BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Inventory Heatmap</h4>
            <div className="grid grid-cols-5 gap-2">
              {demoMedicines.map(m => (
                <div key={m.id} className={`p-2 rounded-lg text-center text-[10px] border ${m.stock < m.minStock ? 'border-rose-500/50 bg-rose-500/10' : 'border-emerald-500/30 bg-emerald-500/10'}`}>
                  <p className="font-semibold text-white truncate">{m.name.split(' ')[0]}</p>
                  <p className="text-slate-400">{m.stock}</p>
                </div>
              ))}
            </div>
          </GlassCard>
        </BentoCell>
      </BentoGrid>
    </div>
  );
}
