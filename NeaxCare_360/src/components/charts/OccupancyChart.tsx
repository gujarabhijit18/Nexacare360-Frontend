import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { occupancyForecast } from '@/data/forecast';
import { chartColors } from './chartTheme';
import { GlassCard } from '@/components/cards/GlassCard';

export function OccupancyChart() {
  return (
    <GlassCard>
      <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-1">AI Bed Occupancy Prediction</h4>
      <p className="text-xs text-slate-400 mb-4">7-day forecast vs actual</p>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={occupancyForecast}>
            <defs>
              <linearGradient id="occGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.4} />
                <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
            <XAxis dataKey="day" stroke={chartColors.text} fontSize={11} />
            <YAxis stroke={chartColors.text} fontSize={11} />
            <Tooltip contentStyle={{ background: '#0b0f19', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} />
            <Area type="monotone" dataKey="actual" stroke={chartColors.actual} fill="url(#occGrad)" strokeWidth={2} />
            <Area type="monotone" dataKey="predicted" stroke={chartColors.predicted} fill="none" strokeDasharray="4 4" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}
