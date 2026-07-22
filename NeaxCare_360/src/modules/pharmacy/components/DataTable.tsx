import React, { useEffect, useMemo, useState } from 'react';
import { Pagination } from '@/components/ui/Pagination';

interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  emptyText?: string;
  pageSize?: number;
  dense?: boolean;
}

export function DataTable<T>({
  columns,
  rows,
  emptyText = 'No records found.',
  pageSize = 20,
  dense = true,
}: DataTableProps<T>) {
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const clampedPage = Math.min(page, totalPages);

  useEffect(() => {
    setPage(1);
  }, [rows.length, pageSize]);

  useEffect(() => {
    if (page !== clampedPage) {
      setPage(clampedPage);
    }
  }, [page, clampedPage]);

  const pagedRows = useMemo(() => {
    const startIdx = (clampedPage - 1) * pageSize;
    return rows.slice(startIdx, startIdx + pageSize);
  }, [rows, clampedPage, pageSize]);

  const cellPy = dense ? 'py-1.5' : 'py-2';

  return (
    <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300">
          <thead className="sticky top-0 bg-[#0b0f19] z-10">
            <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
              {columns.map((column) => (
                <th key={column.key} className={`${cellPy} px-3 ${column.className ?? ''}`}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-6 text-center text-slate-500 italic">
                  {emptyText}
                </td>
              </tr>
            ) : (
              pagedRows.map((row, index) => (
                <tr key={index} className="hover:bg-white/[0.02] transition-colors">
                  {columns.map((column) => (
                    <td key={column.key} className={`${cellPy} px-3 ${column.className ?? ''}`}>
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))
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
        className="bg-transparent border-white/5"
      />
    </div>
  );
}
