import { GlassCard } from '@/components/cards/GlassCard';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';

interface AIAnalyticsCardProps {
  label: string;
  value: string;
  delta: string;
  sparkData: { v: number }[];
}

export function AIAnalyticsCard({ label, value, delta, sparkData }: AIAnalyticsCardProps) {
  const chartData = sparkData.map((d, i) => ({ i: String(i), v: d.v }));

  return (
    <GlassCard>
      <p className="text-xs text-neutral-400 uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold text-white mt-1">{value}</p>
      <p className="text-xs text-cyan-400 mt-1">{delta}</p>
      <div className="h-12 mt-3 overflow-hidden">
        {chartData.length > 0 ? (
          <LineAnalyticsChart
            data={chartData}
            xKey="i"
            lines={[{ dataKey: 'v', name: 'Trend', color: '#22d3ee' }]}
            variant="dark"
            showLegend={false}
          />
        ) : null}
      </div>
    </GlassCard>
  );
}
