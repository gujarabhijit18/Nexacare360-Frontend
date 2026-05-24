import { Badge } from '@/components/ui/badge';
import { GlassCard } from '@/components/cards/GlassCard';

export interface TableColumn<T> {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
}

interface AISmartTableProps<T extends object> {
  title?: string;
  columns: TableColumn<T>[];
  data: T[];
  aiBadgeKey?: keyof T;
}

export function AISmartTable<T extends object>({ title, columns, data, aiBadgeKey }: AISmartTableProps<T>) {
  return (
    <GlassCard className="overflow-hidden p-0">
      {title && <div className="px-6 pt-6 pb-2"><h4 className="font-bold text-sm uppercase tracking-wider text-white">{title}</h4></div>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase tracking-wider text-slate-400">
              {columns.map((c) => <th key={String(c.key)} className="px-6 py-3 font-semibold">{c.label}</th>)}
              {aiBadgeKey && <th className="px-6 py-3">AI</th>}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                {columns.map((c) => (
                  <td key={String(c.key)} className="px-6 py-3 text-slate-300">
                    {c.render ? c.render(row) : String(row[c.key as keyof T] ?? '')}
                  </td>
                ))}
                {aiBadgeKey && (
                  <td className="px-6 py-3">
                    {row[aiBadgeKey] === 'high' || row[aiBadgeKey] === true ? <Badge variant="ai">AI Flag</Badge> : <Badge variant="secondary">Normal</Badge>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}
