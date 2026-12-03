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
  emptyText?: React.ReactNode;
  pageSize?: number;
  pageSizeOptions?: number[];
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
  pageSizeOptions = [10, 20, 50, 100],
  dense = true,
  alwaysShowPagination = true,
  cellPadding = 'px-4',
  tableLayout = 'auto',
}: DataTableProps<T>) {
  const [page, setPage] = useState(1);
  const [currentPageSize, setCurrentPageSize] = useState(pageSize);

  useEffect(() => {
    setCurrentPageSize(pageSize);
  }, [pageSize]);

  const totalPages = Math.max(1, Math.ceil(rows.length / currentPageSize));
  const clampedPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [rows, currentPageSize]);

  useEffect(() => {
    if (page !== clampedPage) {
      setPage(clampedPage);
    }
  }, [page, clampedPage]);

  const pagedRows = useMemo(() => {
    const startIdx = (clampedPage - 1) * currentPageSize;
    return rows.slice(startIdx, startIdx + currentPageSize);
  }, [rows, clampedPage, currentPageSize]);

  const cellPy = dense ? 'py-3' : 'py-3.5';
  const cellPx = cellPadding;
  const minWidthClass =
    columns.length <= 3 ? 'min-w-full' : columns.length <= 5 ? 'min-w-[520px]' : 'min-w-[720px]';

  return (
    <div className="w-full min-w-0 rounded-2xl border border-neutral-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
      <div className="overflow-x-auto min-w-0 table-scroll-safe">
        <table className={`w-full ${minWidthClass} text-left text-xs text-neutral-800 dark:text-slate-100 table-auto ${tableLayout === 'fixed' ? 'table-fixed' : ''}`}>
          <thead className="sticky top-0 bg-neutral-50 dark:bg-slate-950 border-b border-neutral-200 dark:border-slate-800 z-10">
            <tr className="text-[11px] uppercase tracking-wider text-neutral-500 dark:text-slate-400 font-bold">
              {columns.map((column) => (
                <th key={column.key} className={`${cellPy} ${cellPx} ${column.className ?? ''}`}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-slate-800 bg-white dark:bg-slate-900 font-medium">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className={
                    typeof emptyText === 'string'
                      ? 'py-8 text-center text-neutral-500 dark:text-slate-400 italic'
                      : 'py-10 px-4 text-center'
                  }
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              pagedRows.map((row, index) => {
                const globalRowIndex = (clampedPage - 1) * currentPageSize + index + 1;
                return (
                  <tr key={index} className="hover:bg-neutral-50/80 dark:hover:bg-slate-800/60 transition-colors">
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
        pageSize={currentPageSize}
        pageSizeOptions={pageSizeOptions}
        onPageSizeChange={setCurrentPageSize}
        onPageChange={setPage}
        alwaysShow={alwaysShowPagination}
        className="bg-neutral-50/50 dark:bg-slate-900/90 border-t border-neutral-200 dark:border-slate-800 text-neutral-600 dark:text-slate-400"
      />
    </div>
  );
}
