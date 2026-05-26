import { occupancyForecast } from '@/data/forecast';
import { ChartCardShell } from './ChartCardShell';
import { AreaAnalyticsChart } from './AreaAnalyticsChart';
import { getChartTheme } from './chartTheme';

export function OccupancyChart() {
  const theme = getChartTheme('dark');
  const isEmpty = occupancyForecast.length === 0;

  return (
    <ChartCardShell
      title="AI Bed Occupancy Prediction"
      subtitle="7-day forecast vs actual"
      variant="dark"
      isEmpty={isEmpty}
      className="h-full"
    >
      <AreaAnalyticsChart
        data={occupancyForecast}
        xKey="day"
        areas={[
          { dataKey: 'actual', name: 'Actual', color: theme.colors.actual },
          { dataKey: 'predicted', name: 'Predicted', color: theme.colors.predicted, strokeDasharray: '4 4' },
        ]}
        variant="dark"
        gradientIdPrefix="occ"
      />
    </ChartCardShell>
  );
}
