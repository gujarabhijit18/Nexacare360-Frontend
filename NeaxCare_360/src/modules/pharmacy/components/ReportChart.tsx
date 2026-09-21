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

interface ReportChartProps {
  title: string;
  type: 'line' | 'bar' | 'pie';
  data: any[];
  xKey?: string;
  yKey?: string;
  pieNameKey?: string;
  pieValueKey?: string;
  colors?: string[];
}

export function ReportChart({
  title,
  type,
  data,
  xKey = 'label',
  yKey = 'sales',
  pieNameKey = 'name',
  pieValueKey = 'value',
  colors = ['#6366f1', '#10b981', '#f59e0b', '#06b6d4', '#a855f7'],
}: ReportChartProps) {
  return (
    <div className="h-80 w-full rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4">
      <p className="text-sm font-bold text-white mb-3">{title}</p>
      <ResponsiveContainer width="100%" height="90%" minWidth={0}>
        {type === 'line' ? (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey={xKey} tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <Tooltip />
            <Line type="monotone" dataKey={yKey} stroke="#6366f1" strokeWidth={2.5} />
          </LineChart>
        ) : type === 'bar' ? (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey={xKey} tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey={yKey} fill="#10b981" radius={[6, 6, 0, 0]} />
          </BarChart>
        ) : (
          <PieChart>
            <Pie data={data} nameKey={pieNameKey} dataKey={pieValueKey} cx="50%" cy="50%" outerRadius={95} label>
              {data.map((entry, index) => (
                <Cell key={`cell-${entry[pieNameKey]}-${index}`} fill={colors[index % colors.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
