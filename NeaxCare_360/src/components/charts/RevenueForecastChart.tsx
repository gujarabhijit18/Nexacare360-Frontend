import { revenueForecast } from '@/data/forecast';
import { ChartCardShell } from './ChartCardShell';
import { BarAnalyticsChart } from './BarAnalyticsChart';
import { getChartTheme, type ChartThemeVariant } from './chartTheme';

interface RevenueForecastChartProps {
  data?: { month: string; actual?: number | null; predicted?: number | null }[];
  variant?: ChartThemeVariant;
  className?: string;
}

export function RevenueForecastChart({ data: propData, variant = 'light', className = 'h-full' }: RevenueForecastChartProps) {
  const theme = getChartTheme(variant);
  const rawData = propData && Array.isArray(propData) && propData.length > 0 ? propData : revenueForecast;
  const data = rawData.map((d: any) => ({
    month: typeof d?.month === 'string' ? d.month : (d?.label || d?.name || String(d?.month ?? '')),
    actual: typeof d?.actual === 'number' ? d.actual : (d?.actual ?? 0),
    predicted: typeof d?.predicted === 'number' ? d.predicted : (d?.predicted ?? 0),
  }));
  const isEmpty = data.length === 0;

  return (
    <ChartCardShell
      title="AI Revenue Forecast"
      subtitle="Monthly actual vs AI prediction"
      variant={variant}
      isEmpty={isEmpty}
      className={className}
    >
      <BarAnalyticsChart
        data={data}
        xKey="month"
        bars={[
          { dataKey: 'actual', name: 'Actual', color: theme.colors.actual },
          { dataKey: 'predicted', name: 'Predicted', color: theme.colors.predicted },
        ]}
        variant={variant}
        yTickFormatter={(v) => `₹${v / 1000}k`}
      />
    </ChartCardShell>
  );
}


