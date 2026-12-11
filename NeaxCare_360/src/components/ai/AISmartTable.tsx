import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { GlassCard } from '@/components/cards/GlassCard';
import { Pagination } from '@/components/ui/Pagination';

export interface TableColumn<T> {
  key: keyof T | string;
  label: string;
  render?: (row: T, index: number) => React.ReactNode;
}

interface AISmartTableProps<T extends object> {
  title?: string;
  columns: TableColumn<T>[];
  data: T[];
  aiBadgeKey?: keyof T;
  pageSize?: number;
  hidePagination?: boolean;
  onRowClick?: (row: T) => void;
}

export function AISmartTable<T extends object>({
  title,
  columns,
  data,
  aiBadgeKey,
  pageSize = 20,
  hidePagination = false,
  onRowClick,
}: AISmartTableProps<T>) {
  const [page, setPage] = useState(1);
  const [internalPageSize, setInternalPageSize] = useState(pageSize);
  const totalPages = Math.max(1, Math.ceil(data.length / internalPageSize));
  const clampedPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [data.length, internalPageSize]);

  useEffect(() => {
    if (page !== clampedPage) {
      setPage(clampedPage);
    }
  }, [page, clampedPage]);

  const pagedData = useMemo(() => {
    const startIdx = (clampedPage - 1) * internalPageSize;
    return data.slice(startIdx, startIdx + internalPageSize);
  }, [data, clampedPage, internalPageSize]);

  return (
    <GlassCard className="overflow-hidden p-0">
      {title && <div className="px-6 pt-6 pb-2"><h4 className="font-bold text-sm uppercase tracking-wider text-white">{title}</h4></div>}
      <div className="overflow-x-auto min-w-0 table-scroll-safe">
        <table className="w-full min-w-[720px] table-auto text-sm">
          <thead>
            <tr className="border-b border-white/5 text-left text-xs uppercase tracking-wider text-neutral-400">
              {columns.map((c) => <th key={String(c.key)} className="px-6 py-3 font-semibold">{c.label}</th>)}
              {aiBadgeKey && <th className="px-6 py-3">AI</th>}
            </tr>
          </thead>
          <tbody>
            {pagedData.map((row, i) => (
              <tr
                key={i}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest('button, a, input, select, textarea, [role="button"]')) return;
                  onRowClick?.(row);
                }}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                  event.preventDefault();
                  onRowClick?.(row);
                }}
                className={`border-b border-white/5 hover:bg-white/[0.02] transition-colors ${onRowClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500' : ''}`}
              >
                {columns.map((c) => (
                  <td key={String(c.key)} className="px-6 py-3 text-neutral-300">
                    {c.render ? c.render(row, (clampedPage - 1) * internalPageSize + i) : String(row[c.key as keyof T] ?? '')}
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
      {!hidePagination && (
        <Pagination
          page={clampedPage}
          totalPages={totalPages}
          totalItems={data.length}
          pageSize={internalPageSize}
          onPageChange={setPage}
          onPageSizeChange={setInternalPageSize}
          className="bg-transparent"
        />
      )}
    </GlassCard>
  );
}
