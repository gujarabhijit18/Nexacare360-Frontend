import { Line, LineChart, ResponsiveContainer } from 'recharts';
import { GlassCard } from '@/components/cards/GlassCard';

interface AIAnalyticsCardProps {
  label: string;
  value: string;
  delta: string;
  sparkData: { v: number }[];
}

export function AIAnalyticsCard({ label, value, delta, sparkData }: AIAnalyticsCardProps) {
  return (
    <GlassCard>
      <p className="text-xs text-slate-400 uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold text-white mt-1">{value}</p>
      <p className="text-xs text-cyan-400 mt-1">{delta}</p>
      <div className="h-12 mt-3">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={sparkData}>
            <Line type="monotone" dataKey="v" stroke="#22d3ee" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  );
}
