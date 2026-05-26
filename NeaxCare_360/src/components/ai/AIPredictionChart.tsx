import { ChartCardShell } from '@/components/charts/ChartCardShell';
import { LineAnalyticsChart } from '@/components/charts/LineAnalyticsChart';
import { getChartTheme } from '@/components/charts/chartTheme';

interface AIPredictionChartProps {
  title: string;
  subtitle?: string;
  data: { label: string; actual?: number | null; predicted: number }[];
  labelKey?: string;
}

export function AIPredictionChart({ title, subtitle, data, labelKey = 'label' }: AIPredictionChartProps) {
  const theme = getChartTheme('dark');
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
      variant="dark"
      isEmpty={isEmpty}
      badge={
        <span className="text-[10px] font-bold text-cyan-400 uppercase shrink-0">AI Forecast</span>
      }
      className="h-full"
    >
      <LineAnalyticsChart
        data={mapped}
        xKey={labelKey}
        lines={[
          { dataKey: 'actual', name: 'Actual', color: theme.colors.actual },
          { dataKey: 'predicted', name: 'Predicted', color: theme.colors.predicted, strokeDasharray: '5 5' },
        ]}
        variant="dark"
      />
    </ChartCardShell>
  );
}
