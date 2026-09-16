import { RadialBarChart, RadialBar, ResponsiveContainer, PolarAngleAxis } from 'recharts';
import { getChartTheme, type ChartThemeVariant } from './chartTheme';
import { CHART_ANIMATION_DURATION } from './chartConfig';
import { cn } from '@/lib/utils';

interface RadialKpiChartProps {
  value: number;
  max?: number;
  label: string;
  sublabel?: string;
  color?: string;
  variant?: ChartThemeVariant;
}

export function RadialKpiChart({
  value,
  max = 100,
  label,
  sublabel,
  color,
  variant = 'light',
}: RadialKpiChartProps) {
  const theme = getChartTheme(variant);
  const fillColor = color ?? theme.colors.primary;
  const percent = Math.min(100, Math.round((value / max) * 100));
  const data = [{ name: label, value: percent, fill: fillColor }];

  return (
    <div className="relative h-full min-h-[140px] flex flex-col items-center justify-center">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <RadialBarChart
          cx="50%"
          cy="50%"
          innerRadius="68%"
          outerRadius="100%"
          barSize={10}
          data={data}
          startAngle={90}
          endAngle={-270}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
          <RadialBar
            background={{ fill: variant === 'light' ? '#f1f5f9' : 'rgba(255,255,255,0.06)' }}
            dataKey="value"
            cornerRadius={6}
            animationDuration={CHART_ANIMATION_DURATION}
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span
          className={cn(
            'text-2xl font-bold',
            variant === 'light' ? 'text-neutral-900' : 'text-white'
          )}
        >
          {percent}%
        </span>
        <span
          className={cn(
            'text-[10px] font-semibold uppercase tracking-wider mt-0.5 text-center px-2',
            variant === 'light' ? 'text-neutral-500' : 'text-neutral-400'
          )}
        >
          {label}
        </span>
        {sublabel && (
          <span className={cn('text-[9px] mt-0.5', variant === 'light' ? 'text-cyan-600' : 'text-cyan-400')}>
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}
