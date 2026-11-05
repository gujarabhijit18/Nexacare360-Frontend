import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { ChartCardShell } from '@/components/charts/ChartCardShell';
import type { PaymentMethodBreakdownItem } from '@/types/analytics';
import { formatCurrencyINR } from '@/utils/analyticsFormat';

interface PaymentMethodChartProps {
  data: PaymentMethodBreakdownItem[];
}

const COLOR_PALETTE = [
  '#06b6d4', // Cyan
  '#6366f1', // Indigo
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#8b5cf6', // Purple
  '#3b82f6', // Blue
];

function formatMethodName(method: string, unknownLabel: string): string {
  if (!method) return unknownLabel;
  const trimmed = String(method).trim();
  const upper = trimmed.toUpperCase();
  if (['UPI', 'POS', 'NEFT', 'RTGS', 'DD', 'COD', 'IMPS'].includes(upper)) {
    return upper;
  }
  return trimmed
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function normalizeBreakdown(data: PaymentMethodBreakdownItem[], unknownLabel: string, methodFallback: (index: number) => string) {
  return (data || [])
    .map((item, index) => {
      const rawMethod = item.label ?? item.method ?? item.name ?? methodFallback(index + 1);
      const rawName = formatMethodName(rawMethod, unknownLabel);
      const rawValue = item.value ?? item.amount ?? 0;
      const value = Number(Number(rawValue).toFixed(2));
      return {
        name: rawName,
        rawName,
        value,
        color: COLOR_PALETTE[index % COLOR_PALETTE.length],
      };
    })
    .filter((item) => item.value > 0);
}

// Custom tooltip on slice hover
function CustomTooltip({ active, payload }: any) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  const formattedVal = formatCurrencyINR(item.value);

  return (
    <div className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm px-3 py-2 shadow-lg text-xs space-y-1">
      <div className="flex items-center gap-2">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span className="font-bold text-neutral-800 dark:text-neutral-200">
          {item.rawName || item.name}
        </span>
      </div>
      <p className="font-mono font-bold text-cyan-600 dark:text-cyan-400 pl-4 text-xs">
        {formattedVal}
      </p>
    </div>
  );
}

// Custom label rendered directly on and around the circle with leader lines
const renderCustomizedLabel = (props: any) => {
  const {
    cx,
    cy,
    midAngle,
    outerRadius,
    rawName,
    name,
    value,
    color,
    percent,
  } = props;

  const RADIAN = Math.PI / 180;
  const sin = Math.sin(-RADIAN * midAngle);
  const cos = Math.cos(-RADIAN * midAngle);

  // Offset points for leader line
  const sx = cx + (outerRadius + 2) * cos;
  const sy = cy + (outerRadius + 2) * sin;
  const mx = cx + (outerRadius + 14) * cos;
  const my = cy + (outerRadius + 14) * sin;
  const isRight = cos >= 0;
  const ex = mx + (isRight ? 12 : -12);
  const ey = my;
  const textAnchor = isRight ? 'start' : 'end';

  const formattedVal = `₹${Number(value).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;

  const pctString = percent < 0.01 && percent > 0 
    ? '<1%' 
    : `${Math.round(percent * 100)}%`;

  return (
    <g>
      <path
        d={`M${sx},${sy}L${mx},${my}L${ex},${ey}`}
        stroke={color || '#0ea5e9'}
        fill="none"
        strokeWidth={1.5}
      />
      <circle cx={ex} cy={ey} r={2} fill={color || '#0ea5e9'} />
      <text
        x={ex + (isRight ? 4 : -4)}
        y={ey - 6}
        textAnchor={textAnchor}
        dominantBaseline="central"
        className="fill-neutral-800 dark:fill-neutral-100 font-bold text-[11px]"
      >
        {rawName || name}
      </text>
      <text
        x={ex + (isRight ? 4 : -4)}
        y={ey + 8}
        textAnchor={textAnchor}
        dominantBaseline="central"
        className="fill-cyan-600 dark:fill-cyan-400 font-semibold font-mono text-[10px]"
      >
        {formattedVal} ({pctString})
      </text>
    </g>
  );
};

export function PaymentMethodChart({ data }: PaymentMethodChartProps) {
  const { t } = useTranslation();
  const pieData = useMemo(
    () =>
      normalizeBreakdown(
        data,
        t('analyticsReportsPage.common.unknown'),
        (index) => t('analyticsReportsPage.common.methodFallback', { index })
      ),
    [data, t]
  );
  const total = useMemo(
    () => pieData.reduce((sum, item) => sum + item.value, 0),
    [pieData]
  );

  return (
    <ChartCardShell
      title={t('analyticsReportsPage.revenue.paymentBreakdownTitle')}
      subtitle={t('analyticsReportsPage.revenue.paymentBreakdownSubtitle')}
      variant="light"
      height="large"
      isEmpty={pieData.length === 0}
      emptyMessage={t('analyticsReportsPage.revenue.paymentBreakdownEmpty')}
    >
      <div className="h-full flex flex-col justify-between">
        <div className="flex-1 min-h-[190px] relative">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <PieChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={46}
                outerRadius={68}
                paddingAngle={pieData.length > 1 ? 4 : 0}
                minAngle={pieData.length > 1 ? 28 : 0}
                dataKey="value"
                nameKey="name"
                animationDuration={300}
                label={renderCustomizedLabel}
                labelLine={false}
              >
                {pieData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.color}
                    stroke="none"
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
              {/* Total Summary in the Donut Hole */}
              <text
                x="50%"
                y="46%"
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-neutral-400 dark:fill-neutral-500 font-semibold text-[9px] uppercase tracking-wider"
              >
                {t('analyticsReportsPage.common.total')}
              </text>
              <text
                x="50%"
                y="57%"
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-neutral-900 dark:fill-white font-extrabold text-xs font-mono"
              >
                {formatCurrencyINR(total)}
              </text>
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Clean bottom legend displaying all payment methods and amounts */}
        {pieData.length > 0 && (
          <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 px-2">
            {pieData.map((item) => {
              const share = total > 0 ? (item.value / total) * 100 : 0;
              const pctStr = share < 0.1 && share > 0 ? '<0.1%' : `${share.toFixed(1)}%`;
              return (
                <div key={item.name} className="flex items-center gap-1.5 text-xs">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0 shadow-sm"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                    {item.rawName}:
                  </span>
                  <span className="font-mono text-neutral-900 dark:text-neutral-100 font-bold">
                    {formatCurrencyINR(item.value)}
                  </span>
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-medium">
                    ({pctStr})
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ChartCardShell>
  );
}
