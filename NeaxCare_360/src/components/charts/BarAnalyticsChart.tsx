import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { getChartTheme, type ChartThemeVariant } from './chartTheme';
import { CHART_ANIMATION_DURATION, chartMargins } from './chartConfig';
import { createChartTooltipContent } from './ChartTooltip';

export interface BarSeriesConfig {
  dataKey: string;
  name?: string;
  color?: string;
}

interface BarAnalyticsChartProps {
  data: object[];
  xKey: string;
  bars: BarSeriesConfig[];
  variant?: ChartThemeVariant;
  showLegend?: boolean;
  stacked?: boolean;
  yTickFormatter?: (value: number) => string;
  yAxisWidth?: number;
}

export function BarAnalyticsChart({
  data,
  xKey,
  bars,
  variant = 'light',
  showLegend = bars.length > 1,
  stacked = false,
  yTickFormatter,
  yAxisWidth = 65,
}: BarAnalyticsChartProps) {
  const theme = getChartTheme(variant);
  const TooltipContent = useMemo(() => createChartTooltipContent(variant), [variant]);

  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart data={data} margin={showLegend ? chartMargins.withLegend : chartMargins.default}>
        <CartesianGrid strokeDasharray="3 3" stroke={theme.colors.grid} />
        <XAxis dataKey={xKey} stroke={theme.colors.text} fontSize={11} tickLine={false} />
        <YAxis
          stroke={theme.colors.text}
          fontSize={11}
          tickLine={false}
          tickFormatter={yTickFormatter}
          width={yAxisWidth}
        />
        {/* eslint-disable-next-line react-hooks/static-components */}
        <Tooltip content={<TooltipContent />} animationDuration={CHART_ANIMATION_DURATION} />
        {showLegend && (
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} iconType="circle" />
        )}
        {bars.map((bar, i) => (
          <Bar
            key={bar.dataKey}
            dataKey={bar.dataKey}
            name={bar.name ?? bar.dataKey}
            fill={bar.color ?? theme.series[i % theme.series.length]}
            radius={[4, 4, 0, 0]}
            stackId={stacked ? 'stack' : undefined}
            animationDuration={CHART_ANIMATION_DURATION}
          >
            <LabelList dataKey={bar.dataKey} position={stacked ? "center" : "top"} style={{ fontSize: 10, fill: theme.colors.text }} />
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
