import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { getChartTheme, type ChartThemeVariant } from './chartTheme';
import { CHART_ANIMATION_DURATION } from './chartConfig';
import { createChartTooltipContent } from './ChartTooltip';

interface PieDataItem {
  name: string;
  value: number;
  color?: string;
}

interface PieAnalyticsChartProps {
  data: PieDataItem[];
  variant?: ChartThemeVariant;
  donut?: boolean;
  showLegend?: boolean;
}

export function PieAnalyticsChart({
  data,
  variant = 'light',
  donut = true,
  showLegend = true,
}: PieAnalyticsChartProps) {
  const theme = getChartTheme(variant);
  const TooltipContent = createChartTooltipContent(variant);

  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={donut ? '52%' : 0}
          outerRadius="78%"
          paddingAngle={3}
          dataKey="value"
          nameKey="name"
          animationDuration={CHART_ANIMATION_DURATION}
        >
          {data.map((entry, index) => (
            <Cell
              key={entry.name}
              fill={entry.color ?? theme.series[index % theme.series.length]}
            />
          ))}
        </Pie>
        <Tooltip content={<TooltipContent />} animationDuration={CHART_ANIMATION_DURATION} />
        {showLegend && (
          <Legend
            verticalAlign="bottom"
            wrapperStyle={{ fontSize: 11, fontWeight: 600, paddingTop: 8 }}
            iconType="circle"
          />
        )}
      </PieChart>
    </ResponsiveContainer>
  );
}
