import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { revenueForecast } from '@/data/forecast';
import { chartColors } from './chartTheme';
import { GlassCard } from '@/components/cards/GlassCard';

export function RevenueForecastChart() {
  const data = revenueForecast.map(d => ({ ...d, actual: d.actual ?? 0 }));
  return (
    <GlassCard glow="blue">
      <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-1">AI Revenue Forecast</h4>
      <p className="text-xs text-slate-400 mb-4">Monthly actual vs AI prediction</p>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
            <XAxis dataKey="month" stroke={chartColors.text} fontSize={11} />
            <YAxis stroke={chartColors.text} fontSize={11} tickFormatter={(v) => `$${v / 1000}k`} />
            <Tooltip contentStyle={{ background: '#0b0f19', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} formatter={(v) => [`$${Number(v).toLocaleString()}`, '']} />
            <Bar dataKey="actual" fill={chartColors.actual} radius={[4, 4, 0, 0]} />
            <Bar dataKey="predicted" fill={chartColors.predicted} radius={[4, 4, 0, 0]} opacity={0.7} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}
