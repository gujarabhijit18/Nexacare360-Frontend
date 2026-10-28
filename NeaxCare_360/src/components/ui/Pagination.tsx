import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppTheme } from '../../theme/AppTheme';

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
  const { t } = useTranslation();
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
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-3 sm:px-4 py-3 border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-transparent min-w-0 ${className}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
          {t('common.pagination.showing', 'Showing {{start}}–{{end}} of {{total}} records', {
            start,
            end,
            total: totalItems,
          })}
        </span>
        {onPageSizeChange && pageSizeOptions && pageSizeOptions.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 font-medium">
            <span>{t('common.pagination.show', 'Show:')}</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              aria-label={t('common.pagination.show', 'Show:')}
              className="px-2 py-0.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer shadow-2xs"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-1.5 min-w-0">
        <button
          type="button"
          disabled={!canGoPrev}
          onClick={() => handlePageChange(1)}
          title={t('common.pagination.first', 'First page')}
          aria-label={t('common.pagination.first', 'First page')}
          className="h-8 w-8 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-all text-neutral-700 dark:text-neutral-300 text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
        >
          «
        </button>
        <button
          type="button"
          disabled={!canGoPrev}
          onClick={() => handlePageChange(safePage - 1)}
          title={t('common.pagination.prev', 'Previous page')}
          aria-label={t('common.pagination.prev', 'Previous page')}
          className="h-8 w-8 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-all text-neutral-700 dark:text-neutral-300 text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
        >
          <ChevronLeft size={14} />
        </button>

        {startPage > 1 && <span className="px-1 text-xs text-neutral-400 dark:text-neutral-500">...</span>}

        {pageNumbers.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => handlePageChange(p)}
            style={p === safePage ? { backgroundColor: AppTheme.colors.brand.primary } : {}}
            className={`h-8 w-8 rounded-full text-xs font-bold transition-all ${
              p === safePage
                ? 'text-white shadow-sm'
                : 'border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700'
            }`}
          >
            {p}
          </button>
        ))}

        {endPage < totalPages && <span className="px-1 text-xs text-neutral-400 dark:text-neutral-500">...</span>}

        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => handlePageChange(safePage + 1)}
          title={t('common.pagination.next', 'Next page')}
          aria-label={t('common.pagination.next', 'Next page')}
          className="h-8 w-8 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-all text-neutral-700 dark:text-neutral-300 text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
        >
          <ChevronRight size={14} />
        </button>
        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => handlePageChange(totalPages)}
          title={t('common.pagination.last', 'Last page')}
          aria-label={t('common.pagination.last', 'Last page')}
          className="h-8 w-8 rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-all text-neutral-700 dark:text-neutral-300 text-sm font-bold shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
        >
          »
        </button>
      </div>
    </div>
  );
}
