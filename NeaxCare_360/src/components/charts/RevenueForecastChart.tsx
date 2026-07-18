import { revenueForecast } from '@/data/forecast';
import { ChartCardShell } from './ChartCardShell';
import { BarAnalyticsChart } from './BarAnalyticsChart';
import { getChartTheme } from './chartTheme';

export function RevenueForecastChart() {
  const theme = getChartTheme('dark');
  const data = revenueForecast.map((d) => ({ ...d, actual: d.actual ?? 0 }));
  const isEmpty = data.length === 0;

  return (
    <ChartCardShell
      title="AI Revenue Forecast"
      subtitle="Monthly actual vs AI prediction"
      variant="dark"
      isEmpty={isEmpty}
      className="h-full"
    >
      <BarAnalyticsChart
        data={data}
        xKey="month"
        bars={[
          { dataKey: 'actual', name: 'Actual', color: theme.colors.actual },
          { dataKey: 'predicted', name: 'Predicted', color: theme.colors.predicted },
        ]}
        variant="dark"
        yTickFormatter={(v) => `₹${v / 1000}k`}
      />
    </ChartCardShell>
  );
}
