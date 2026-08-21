import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { getChartTheme, type ChartThemeVariant } from '@/components/charts/chartTheme';
import { cn } from '@/lib/utils';

interface AIPredictionChartProps {
  title: string;
  subtitle?: string;
  data: { label: string; actual?: number | null; predicted: number }[];
  labelKey?: string;
  variant?: ChartThemeVariant;
  className?: string;
}

export function AIPredictionChart({
  title,
  subtitle,
  data,
  labelKey = 'label',
  variant = 'light',
  className = 'h-full',
}: AIPredictionChartProps) {
  const theme = getChartTheme(variant);
  const mapped = data.map((d) => ({
    [labelKey]: d.label,
    actual: d.actual ?? undefined,
    predicted: d.predicted,
  }));
  const isEmpty = mapped.length === 0;

  return (
    <ChartCardShell
      title={title}
      subtitle={subtitle}
      variant={variant}
      isEmpty={isEmpty}
      badge={
        <span className={cn(
          "text-[11px] font-bold uppercase tracking-wider shrink-0",
          variant === 'light' ? "text-cyan-600" : "text-cyan-400"
        )}>
          AI FORECAST
        </span>
      }
      className={className}
    >
      <LineAnalyticsChart
        data={mapped}
        xKey={labelKey}
        lines={[
          { dataKey: 'actual', name: 'Actual', color: theme.colors.actual },
          { dataKey: 'predicted', name: 'Predicted', color: theme.colors.predicted, strokeDasharray: '5 5' },
        ]}
        variant={variant}
      />
    </ChartCardShell>
  );
}

