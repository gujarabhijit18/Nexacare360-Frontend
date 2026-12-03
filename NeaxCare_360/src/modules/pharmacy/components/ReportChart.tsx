import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface ReportChartProps {
  title: string;
  type: 'line' | 'bar' | 'pie';
  data: any[];
  xKey?: string;
  yKey?: string;
  pieNameKey?: string;
  pieValueKey?: string;
  colors?: string[];
  unit?: string;
  valueLabel?: string;
  formatValue?: (val: any) => string;
  headerAction?: React.ReactNode;
}

export function ReportChart({
  title,
  type,
  data,
  xKey = 'label',
  yKey = 'sales',
  pieNameKey = 'name',
  pieValueKey = 'value',
  colors = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#a855f7', '#ec4899', '#8b5cf6', '#94a3b8'],
  unit,
  valueLabel,
  formatValue,
  headerAction,
}: ReportChartProps) {
  const isMultiItem = data && data.length > 4;

  const formatTooltipValue = (val: any) => {
    if (formatValue) return formatValue(val);
    if (typeof val !== 'number') return val;
    if (unit === 'Rs.' || unit === 'currency') return `Rs. ${val.toLocaleString('en-IN')}`;
    if (unit === 'units' || unit === 'Qty') return `${val.toLocaleString()} units`;
    if (unit) return `${val.toLocaleString()} ${unit}`;
    if (yKey === 'count' || yKey === 'quantity' || yKey === 'value') return `${val.toLocaleString()} units`;
    return `Rs. ${val.toLocaleString('en-IN')}`;
  };

  const hasData = Array.isArray(data) && data.length > 0;

  return (
    <div className="min-h-[370px] w-full min-w-0 rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-2xs flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 min-h-[28px] min-w-0">
        <p className="text-sm font-bold text-neutral-900 dark:text-white min-w-0 break-words leading-snug">{title}</p>
        {headerAction && <div className="flex flex-wrap items-center gap-1.5 shrink-0 max-w-full">{headerAction}</div>}
      </div>

      {!hasData ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-neutral-400">
          <div className="p-3 rounded-2xl bg-neutral-50 dark:bg-slate-800 border border-neutral-100 dark:border-slate-700 mb-2 text-neutral-400">
            <BarChart3 size={28} className="stroke-[1.6]" />
          </div>
          <p className="text-xs font-bold text-neutral-700 dark:text-slate-200">No chart data available</p>
          <p className="text-[11px] text-neutral-400 mt-0.5 max-w-[200px]">
            No sales or medicine records found for the selected period
          </p>
        </div>
      ) : (
        <div className="w-full h-[295px] min-w-0 flex-1">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {type === 'line' ? (
            <LineChart data={data} margin={{ top: 8, right: 16, left: 12, bottom: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey={xKey} tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis width={76} tick={{ fill: '#64748b', fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                  fontSize: '12px',
                }}
                formatter={(val: any) => [formatTooltipValue(val), valueLabel || 'Value']}
              />
              <Line
                type="monotone"
                dataKey={yKey}
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#6366f1' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          ) : type === 'bar' ? (
            <BarChart data={data} margin={{ top: 8, right: 16, left: 12, bottom: isMultiItem ? 32 : 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey={xKey}
                tick={{ fill: '#64748b', fontSize: 10 }}
                interval={0}
                angle={isMultiItem ? -25 : 0}
                textAnchor={isMultiItem ? 'end' : 'middle'}
                height={isMultiItem ? 64 : 34}
              />
              <YAxis width={76} tick={{ fill: '#64748b', fontSize: 11 }} />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0];
                    const entry = item.payload;
                    const val = item.value;
                    return (
                      <div className="bg-white px-3 py-2.5 rounded-xl shadow-lg border border-neutral-200 text-xs">
                        <p className="font-bold text-neutral-900 border-b border-neutral-100 pb-1 mb-1.5">
                          {entry.fullName || entry[xKey] || 'Medicine'}
                        </p>
                        <div className="space-y-1">
                          <p className="font-semibold text-indigo-600 flex items-center justify-between gap-4">
                            <span className="text-neutral-500 font-normal">{valueLabel || 'Value'}:</span>
                            <span>{formatTooltipValue(val)}</span>
                          </p>
                          {entry.quantity !== undefined && yKey !== 'quantity' && (
                            <p className="text-neutral-700 flex items-center justify-between gap-4 text-[11px]">
                              <span className="text-neutral-500 font-normal">Units Sold:</span>
                              <span className="font-mono font-semibold">{Number(entry.quantity).toLocaleString()} units</span>
                            </p>
                          )}
                          {entry.revenue !== undefined && yKey !== 'revenue' && (
                            <p className="text-neutral-700 flex items-center justify-between gap-4 text-[11px]">
                              <span className="text-neutral-500 font-normal">Total Revenue:</span>
                              <span className="font-mono font-semibold text-emerald-600">Rs. {Number(entry.revenue).toLocaleString('en-IN')}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey={yKey} fill="#10b981" radius={[6, 6, 0, 0]}>
                {data.map((entry, index) => (
                  <Cell
                    key={`bar-cell-${index}`}
                    fill={entry.color || colors[index % colors.length]}
                  />
                ))}
              </Bar>
            </BarChart>
          ) : (
          <PieChart>
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const item = payload[0];
                  return (
                    <div className="bg-white px-3 py-2 rounded-xl shadow-lg border border-neutral-200 text-xs">
                      <p className="font-bold text-neutral-900">{item.name}</p>
                      <p className="font-semibold text-indigo-600 mt-0.5">
                        {formatTooltipValue(item.value)}
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Pie
              data={data}
              nameKey={pieNameKey}
              dataKey={pieValueKey}
              cx="50%"
              cy="40%"
              innerRadius={44}
              outerRadius={72}
              paddingAngle={2}
              label={({ percent }) => (percent && percent > 0.06 ? `${(percent * 100).toFixed(0)}%` : '')}
              labelLine={false}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${entry[pieNameKey] || index}-${index}`}
                  fill={entry.color || colors[index % colors.length]}
                />
              ))}
            </Pie>
            <Legend
              layout="horizontal"
              verticalAlign="bottom"
              align="center"
              wrapperStyle={{
                fontSize: '11px',
                paddingTop: '8px',
                maxHeight: '100px',
                overflowY: 'auto',
              }}
            />
          </PieChart>
        )}
      </ResponsiveContainer>
      </div>
      )}
    </div>
  );
}
