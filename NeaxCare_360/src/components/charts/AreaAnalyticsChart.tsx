import {
  AreaChart,
  Area,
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

export interface AreaSeriesConfig {
  dataKey: string;
  name?: string;
  color?: string;
  strokeDasharray?: string;
  fillOpacity?: number;
  gradientTopOpacity?: number;
}

interface AreaAnalyticsChartProps {
  data: object[];
  xKey: string;
  areas: AreaSeriesConfig[];
  variant?: ChartThemeVariant;
  showLegend?: boolean;
  gradientIdPrefix?: string;
  yTickFormatter?: (value: number) => string;
  yAxisWidth?: number;
}

export function AreaAnalyticsChart({
  data,
  xKey,
  areas,
  variant = 'light',
  showLegend = true,
  gradientIdPrefix = 'area',
  yTickFormatter,
  yAxisWidth = 65,
}: AreaAnalyticsChartProps) {
  const theme = getChartTheme(variant);
  const TooltipContent = createChartTooltipContent(variant);

  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <AreaChart data={data} margin={showLegend ? chartMargins.withLegend : chartMargins.default}>
        <defs>
          {areas.map((area, i) => {
            const color = area.color ?? theme.series[i % theme.series.length];
            const id = `${gradientIdPrefix}-${area.dataKey}`;
            const topOpacity = area.gradientTopOpacity ?? 0.3;
            return (
              <linearGradient key={id} id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={topOpacity} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            );
          })}
        </defs>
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
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} iconType="circle" />
        )}
        {areas.map((area, i) => {
          const color = area.color ?? theme.series[i % theme.series.length];
          const gradId = `${gradientIdPrefix}-${area.dataKey}`;
          return (
            <Area
              key={area.dataKey}
              type="monotone"
              dataKey={area.dataKey}
              name={area.name ?? area.dataKey}
              stroke={color}
              fill={area.strokeDasharray ? 'none' : `url(#${gradId})`}
              strokeWidth={2}
              strokeDasharray={area.strokeDasharray}
              animationDuration={CHART_ANIMATION_DURATION}
            />
          );
        })}
      </AreaChart>
    </ResponsiveContainer>
  );
}
