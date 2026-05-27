import React from 'react';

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
}

export function DataTable<T>({ columns, rows, emptyText = 'No records found.' }: DataTableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/5 bg-[#0b0f19]/70">
      <table className="w-full text-left text-xs text-slate-300">
        <thead className="sticky top-0 bg-[#0b0f19] z-10">
          <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
            {columns.map((column) => (
              <th key={column.key} className={`py-3 px-3 ${column.className ?? ''}`}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="py-8 text-center text-slate-500 italic">
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={index} className="hover:bg-white/[0.02] transition-colors">
                {columns.map((column) => (
                  <td key={column.key} className={`py-3 px-3 ${column.className ?? ''}`}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
