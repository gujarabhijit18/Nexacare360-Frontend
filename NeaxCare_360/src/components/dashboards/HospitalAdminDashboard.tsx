import type { LucideIcon } from 'lucide-react';
import { Heart, Bed, UserCheck, TrendingUp, Calendar } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { cn } from '@/lib/utils';
import { OccupancyChart } from '@/components/charts/OccupancyChart';
import { RevenueForecastChart } from '@/components/charts/RevenueForecastChart';
import { AIInsightCard } from '@/components/ai/AIInsightCard';
import { AIRecommendationPanel } from '@/components/ai/AIRecommendationPanel';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { AIReportWidget } from '@/components/ai/AIReportWidget';
import { AIPredictionChart } from '@/components/ai/AIPredictionChart';
import { getInsightsForRole, getRecommendationsForRole } from '@/utils/dataSelectors';
import { demoStaff } from '@/data/staff';
import { queuePrediction, appointmentTrends } from '@/data/forecast';
import { demoInventory } from '@/data/inventory';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { RadialKpiChart } from '@/components/charts/RadialKpiChart';

const kpiIconColorMap = {
  blue: 'text-blue-600 bg-blue-50 border-blue-200',
  cyan: 'text-cyan-600 bg-cyan-50 border-cyan-200',
  emerald: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  rose: 'text-rose-600 bg-rose-50 border-rose-200',
} as const;

function AdminKpiStatCard({
  title,
  value,
  change,
  icon: Icon,
  color = 'blue',
}: {
  title: string;
  value: string;
  change?: string;
  icon: LucideIcon;
  color?: keyof typeof kpiIconColorMap;
}) {
  return (
    <GlassCard className="relative h-full" hover={false}>
      <div className="flex justify-between items-start">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <h3 className="text-2xl font-bold tracking-tight text-black">{value}</h3>
          {change && (
            <span className="text-[10px] text-cyan-600 font-semibold block">{change}</span>
          )}
        </div>
        <div className={cn('p-3 rounded-xl border', kpiIconColorMap[color])}>
          <Icon size={20} />
        </div>
      </div>
    </GlassCard>
  );
}

export function HospitalAdminDashboard() {
  const { patients, appointments } = useApp();
  const { role } = useParams();
  const navigate = useNavigate();
  const insights = getInsightsForRole('admin');
  const recommendations = getRecommendationsForRole('admin');
  const lowStock = demoInventory.filter(i => i.status !== 'In Stock').length;

  const onDutyCount = demoStaff.filter((s) => s.status === 'on-duty').length;
  const staffDutyPercent = demoStaff.length
    ? Math.round((onDutyCount / demoStaff.length) * 100)
    : 0;

  const metrics = [
    { title: 'Current Inpatients', value: `${patients.filter(p => ['Inpatient', 'ICU'].includes(p.status)).length}`, change: '94% discharge index', icon: Heart, color: 'rose' as const },
    { title: 'Bed Occupancy', value: '84.2%', change: '34 beds available', icon: Bed, color: 'cyan' as const },
    { title: 'Clinicians On Duty', value: `${onDutyCount}`, change: 'AI staff scheduling', icon: UserCheck, color: 'blue' as const },
    { title: 'Daily Revenue', value: '$24,890', change: '+18.4% vs yesterday', icon: TrendingUp, color: 'emerald' as const },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-white">Hospital Operations</h1>
        <p className="text-slate-400 text-sm mt-1">AI-powered command center — Metro Health</p>
      </div>
      <BentoGrid>
        {metrics.map((m) => (
          <BentoCell key={m.title}>
            <AdminKpiStatCard {...m} />
          </BentoCell>
        ))}
        <BentoCell>
          <ChartCardShell title="Bed Occupancy" variant="dark" className="h-full">
            <RadialKpiChart value={84.2} max={100} label="Occupancy" sublabel="34 beds free" color="#22d3ee" variant="dark" />
          </ChartCardShell>
        </BentoCell>
        <BentoCell>
          <ChartCardShell title="Discharge Index" variant="dark" className="h-full">
            <RadialKpiChart value={94} max={100} label="Discharge" sublabel="94% index" color="#10b981" variant="dark" />
          </ChartCardShell>
        </BentoCell>
        <BentoCell>
          <ChartCardShell title="Staff On Duty" variant="dark" className="h-full">
            <RadialKpiChart value={staffDutyPercent} max={100} label="Clinicians" sublabel={`${onDutyCount} active`} color="#3b82f6" variant="dark" />
          </ChartCardShell>
        </BentoCell>
        <BentoCell span={2}>
          <OccupancyChart />
        </BentoCell>
        <BentoCell span={2}>
          <AIPredictionChart title="AI Queue Prediction" subtitle="Wait times by hour" data={queuePrediction.map(q => ({ label: q.hour, actual: q.wait, predicted: q.predicted }))} labelKey="label" />
        </BentoCell>
        {insights.map((ins) => (
          <BentoCell key={ins.id}>
            <AIInsightCard title={ins.title} description={ins.description} confidence={ins.confidence} trend={ins.trend} />
          </BentoCell>
        ))}
        <BentoCell span={2}>
          <RevenueForecastChart />
        </BentoCell>
        <BentoCell span={2}>
          <AIRecommendationPanel recommendations={recommendations} />
        </BentoCell>
        <BentoCell>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Patient Registration</h4>
            <p className="text-3xl font-bold text-cyan-400">{patients.length}</p>
            <p className="text-xs text-slate-400 mt-1">Total registered</p>
            <Button className="mt-4 w-full" size="sm" onClick={() => navigate(`/${role}/patients`)}>Manage Patients</Button>
          </GlassCard>
        </BentoCell>
        <BentoCell>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Appointments Today</h4>
            <p className="text-3xl font-bold text-blue-400">
              {appointments.filter(a => a.date === new Date().toISOString().split('T')[0]).length}
            </p>
            <Button variant="secondary" className="mt-4 w-full" size="sm" onClick={() => navigate(`/${role}/appointments`)}><Calendar size={14} className="mr-1" /> Schedule</Button>
          </GlassCard>
        </BentoCell>
        <BentoCell>
          <GlassCard>
            <h4 className="font-bold text-sm text-white mb-3">Inventory Alerts</h4>
            <p className="text-3xl font-bold text-amber-400">{lowStock}</p>
            <p className="text-xs text-slate-400">Low / out of stock</p>
          </GlassCard>
        </BentoCell>
        <BentoCell span={2}>
          <AISmartTable title="Staff Management" columns={[
            { key: 'name', label: 'Name' },
            { key: 'department', label: 'Department' },
            { key: 'shift', label: 'Shift' },
            { key: 'status', label: 'Status', render: (r) => <span className="capitalize">{String(r.status).replace('-', ' ')}</span> },
          ]} data={demoStaff} />
        </BentoCell>
        <BentoCell span={2}>
          <AIReportWidget title="AI Smart Reports" summary="Weekly operations report generated with 96% confidence. Revenue, occupancy, and staffing metrics included." confidence={96} />
        </BentoCell>
        <BentoCell span={2}>
          <AIPredictionChart title="Appointment Trends" data={appointmentTrends.map(d => ({ label: d.day, actual: d.scheduled, predicted: d.completed }))} labelKey="label" />
        </BentoCell>
      </BentoGrid>
    </div>
  );
}
