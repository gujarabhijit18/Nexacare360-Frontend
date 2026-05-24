import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { GlassCard } from '@/components/cards/GlassCard';
import { chartColors } from '@/components/charts/chartTheme';

interface AIPredictionChartProps {
  title: string;
  subtitle?: string;
  data: { label: string; actual?: number | null; predicted: number }[];
  dataKeyActual?: string;
  dataKeyPredicted?: string;
  labelKey?: string;
}

export function AIPredictionChart({ title, subtitle, data, labelKey = 'label' }: AIPredictionChartProps) {
  const mapped = data.map(d => ({ [labelKey]: d.label, actual: d.actual ?? undefined, predicted: d.predicted }));
  return (
    <GlassCard>
      <div className="flex items-center justify-between mb-1">
        <h4 className="font-bold text-sm uppercase tracking-wider text-white">{title}</h4>
        <span className="text-[10px] font-bold text-cyan-400 uppercase">AI Forecast</span>
      </div>
      {subtitle && <p className="text-xs text-slate-400 mb-4">{subtitle}</p>}
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={mapped}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
            <XAxis dataKey={labelKey} stroke={chartColors.text} fontSize={10} />
            <YAxis stroke={chartColors.text} fontSize={10} />
            <Tooltip contentStyle={{ background: '#0b0f19', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} />
            <Legend />
            <Line type="monotone" dataKey="actual" stroke={chartColors.actual} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="predicted" stroke={chartColors.predicted} strokeWidth={2} strokeDasharray="5 5" dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}
