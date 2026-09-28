import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { getChartTheme, type ChartThemeVariant } from './chartTheme';
import { CHART_ANIMATION_DURATION, chartMargins } from './chartConfig';
import { createChartTooltipContent } from './ChartTooltip';

export interface LineSeriesConfig {
  dataKey: string;
  name?: string;
  color?: string;
  strokeDasharray?: string;
}

interface LineAnalyticsChartProps {
  data: object[];
  xKey: string;
  lines: LineSeriesConfig[];
  variant?: ChartThemeVariant;
  showLegend?: boolean;
  yTickFormatter?: (value: number) => string;
  yAxisWidth?: number;
}

export function LineAnalyticsChart({
  data,
  xKey,
  lines,
  variant = 'light',
  showLegend = true,
  yTickFormatter,
  yAxisWidth = 65,
}: LineAnalyticsChartProps) {
  const theme = getChartTheme(variant);
  const TooltipContent = createChartTooltipContent(variant);

  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <LineChart data={data} margin={showLegend ? chartMargins.withLegend : chartMargins.default}>
        <CartesianGrid strokeDasharray="3 3" stroke={theme.colors.grid} />
        <XAxis dataKey={xKey} stroke={theme.colors.text} fontSize={11} tickLine={false} />
        <YAxis
          stroke={theme.colors.text}
          fontSize={11}
          tickLine={false}
          tickFormatter={yTickFormatter}
          width={yAxisWidth}
        />
        <Tooltip content={<TooltipContent />} animationDuration={CHART_ANIMATION_DURATION} />
        {showLegend && (
          <Legend
            wrapperStyle={{ fontSize: 11, fontWeight: 600 }}
            iconType="circle"
          />
        )}
        {lines.map((line, i) => (
          <Line
            key={line.dataKey}
            type="monotone"
            dataKey={line.dataKey}
            name={line.name ?? line.dataKey}
            stroke={line.color ?? theme.series[i % theme.series.length]}
            strokeWidth={2}
            strokeDasharray={line.strokeDasharray}
            dot={false}
            animationDuration={CHART_ANIMATION_DURATION}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
