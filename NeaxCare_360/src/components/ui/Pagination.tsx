import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
  className?: string;
  alwaysShow?: boolean;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
}

const MAX_VISIBLE_PAGES = 5;

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize = 20,
  onPageChange,
  className = '',
  alwaysShow = false,
  pageSizeOptions = [10, 20, 50, 100],
  onPageSizeChange,
}: PaginationProps) {
  // Hide pagination only when there are 0 items, or if explicitly requested to hide on single page
  if (totalItems === 0) return null;
  if (!alwaysShow && (totalItems <= pageSize || totalPages <= 1)) return null;

  const safePage = Math.min(Math.max(1, page), totalPages);
  const canGoPrev = safePage > 1;
  const canGoNext = safePage < totalPages;
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);

  const halfWindow = Math.floor(MAX_VISIBLE_PAGES / 2);
  let startPage = Math.max(1, safePage - halfWindow);
  let endPage = Math.min(totalPages, startPage + MAX_VISIBLE_PAGES - 1);
  if (endPage - startPage + 1 < MAX_VISIBLE_PAGES) {
    startPage = Math.max(1, endPage - MAX_VISIBLE_PAGES + 1);
  }
  const pageNumbers = Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i);

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === safePage) return;
    onPageChange(nextPage);
  };

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 bg-white ${className}`}
    >
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <select
          value={pageSize}
          onChange={(e) => {
            if (onPageSizeChange) {
              onPageSizeChange(Number(e.target.value));
            }
          }}
          className="h-8 rounded-full border border-slate-200 bg-white px-2.5 text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-slate-100 cursor-pointer shadow-xs"
        >
          {pageSizeOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt} / page
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500 font-medium">
          Showing {start}–{end} of {totalItems} records
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={!canGoPrev}
          onClick={() => handlePageChange(1)}
          className="h-8 w-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-all text-slate-700 text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
        >
          «
        </button>
        <button
          type="button"
          disabled={!canGoPrev}
          onClick={() => handlePageChange(safePage - 1)}
          className="h-8 w-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-all text-slate-700 text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
        >
          <ChevronLeft size={14} />
        </button>

        {startPage > 1 && <span className="px-1 text-xs text-slate-400">...</span>}

        {pageNumbers.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => handlePageChange(p)}
            className={`h-8 w-8 rounded-full text-xs font-bold transition-all ${
              p === safePage
                ? 'bg-[#5B2D6E] text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {p}
          </button>
        ))}

        {endPage < totalPages && <span className="px-1 text-xs text-slate-400">...</span>}

        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => handlePageChange(safePage + 1)}
          className="h-8 w-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-all text-slate-700 text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
        >
          <ChevronRight size={14} />
        </button>
        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => handlePageChange(totalPages)}
          className="h-8 w-8 rounded-full border border-slate-200 bg-white hover:bg-slate-50 transition-all text-slate-700 text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
        >
          »
        </button>
      </div>
    </div>
  );
}
