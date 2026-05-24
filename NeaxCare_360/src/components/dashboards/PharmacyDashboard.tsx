import { Package, AlertTriangle, TrendingUp, Truck } from 'lucide-react';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { KpiCard } from '@/components/cards/KpiCard';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { GlassCard } from '@/components/cards/GlassCard';
import { getInsightsForRole } from '@/utils/dataSelectors';
import { demoMedicines, medicineDemand, expiryAnalytics } from '@/data/pharmacy';
import { inventoryForecast } from '@/data/forecast';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { chartColors } from '@/components/charts/chartTheme';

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
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-4">Medicine Demand</h4>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={medicineDemand}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
                  <XAxis dataKey="name" stroke={chartColors.text} fontSize={10} />
                  <YAxis stroke={chartColors.text} fontSize={10} />
                  <Tooltip contentStyle={{ background: '#0b0f19', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} />
                  <Bar dataKey="demand" fill={chartColors.primary} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </BentoCell>
        <BentoCell span={2}>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-4">Expiry Analytics</h4>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={expiryAnalytics}>
                  <XAxis dataKey="month" stroke={chartColors.text} fontSize={10} />
                  <YAxis stroke={chartColors.text} fontSize={10} />
                  <Bar dataKey="expiring" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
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
