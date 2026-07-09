import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { GlassCard } from '@/components/cards/GlassCard';
import { Pagination } from '@/components/ui/Pagination';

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
  pageSize?: number;
}

export function AISmartTable<T extends object>({
  title,
  columns,
  data,
  aiBadgeKey,
  pageSize = 20,
}: AISmartTableProps<T>) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const clampedPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [data.length, pageSize]);

  useEffect(() => {
    if (page !== clampedPage) {
      setPage(clampedPage);
    }
  }, [page, clampedPage]);

  const pagedData = useMemo(() => {
    const startIdx = (clampedPage - 1) * pageSize;
    return data.slice(startIdx, startIdx + pageSize);
  }, [data, clampedPage, pageSize]);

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
            {pagedData.map((row, i) => (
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
      <Pagination
        page={clampedPage}
        totalPages={totalPages}
        totalItems={data.length}
        pageSize={pageSize}
        onPageChange={setPage}
        className="bg-transparent"
      />
    </GlassCard>
  );
}
