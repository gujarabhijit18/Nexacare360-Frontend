import { useMemo } from 'react';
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

const renderCustomizedLabel = ({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  value,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
}: any) => {
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * (Math.PI / 180));
  const y = cy + radius * Math.sin(-midAngle * (Math.PI / 180));

  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight="bold">
      {value}
    </text>
  );
};

export function PieAnalyticsChart({
  data,
  variant = 'light',
  donut = true,
  showLegend = true,
}: PieAnalyticsChartProps) {
  const theme = getChartTheme(variant);
  const TooltipContent = useMemo(() => createChartTooltipContent(variant), [variant]);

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
          label={renderCustomizedLabel}
          labelLine={false}
        >
          {data.map((entry, index) => (
            <Cell
              key={entry.name}
              fill={entry.color ?? theme.series[index % theme.series.length]}
            />
          ))}
        </Pie>
        {/* eslint-disable-next-line react-hooks/static-components */}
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
