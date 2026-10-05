import React, { useEffect, useMemo, useState } from 'react';
import { Pagination } from '@/components/ui/Pagination';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface Column<T> {
  key: string;
  header: React.ReactNode | string;
  render: (row: T, index?: number, rowIndex?: number) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  emptyText?: string;
  pageSize?: number;
  dense?: boolean;
  alwaysShowPagination?: boolean;
  cellPadding?: string;
  tableLayout?: 'auto' | 'fixed';
}

export function DataTable<T>({
  columns,
  rows,
  emptyText = 'No records found.',
  pageSize = 20,
  dense = true,
  alwaysShowPagination = true,
  cellPadding = 'px-4',
  tableLayout = 'auto',
}: DataTableProps<T>) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const clampedPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [rows, pageSize]);

  useEffect(() => {
    if (page !== clampedPage) {
      setPage(clampedPage);
    }
  }, [page, clampedPage]);

  const pagedRows = useMemo(() => {
    const startIdx = (clampedPage - 1) * pageSize;
    return rows.slice(startIdx, startIdx + pageSize);
  }, [rows, clampedPage, pageSize]);

  const cellPy = dense ? 'py-3' : 'py-3.5';
  const cellPx = cellPadding;

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-xs">
      <div className="overflow-x-auto min-w-0 table-scroll-safe">
        <table className={`w-full min-w-[720px] text-left text-xs text-neutral-800 table-auto ${tableLayout === 'fixed' ? 'table-fixed' : ''}`}>
          <thead className="sticky top-0 bg-neutral-50 border-b border-neutral-200 z-10">
            <tr className="text-[11px] uppercase tracking-wider text-neutral-500 font-bold">
              {columns.map((column) => (
                <th key={column.key} className={`${cellPy} ${cellPx} ${column.className ?? ''}`}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 bg-white font-medium">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-8 text-center text-neutral-500 italic">
                  {emptyText}
                </td>
              </tr>
            ) : (
              pagedRows.map((row, index) => {
                const globalRowIndex = (clampedPage - 1) * pageSize + index + 1;
                return (
                  <tr key={index} className="hover:bg-neutral-50/80 transition-colors">
                    {columns.map((column) => (
                      <td key={column.key} className={`${cellPy} ${cellPx} ${column.className ?? ''}`}>
                        {column.render(row, index, globalRowIndex)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <Pagination
        page={clampedPage}
        totalPages={totalPages}
        totalItems={rows.length}
        pageSize={pageSize}
        onPageChange={setPage}
        alwaysShow={alwaysShowPagination}
        className="bg-neutral-50/50 border-t border-neutral-200 text-neutral-600"
      />
    </div>
  );
}
