import { RotateCcw, Search } from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterConfig {
  label: string;
  value: string;
  options: (string | FilterOption)[];
  onChange: (value: string) => void;
  className?: string;
}

interface SearchFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  filterLabel?: string;
  filterValue?: string;
  filterOptions?: (string | FilterOption)[];
  onFilterChange?: (value: string) => void;
  secondaryFilterLabel?: string;
  secondaryFilterValue?: string;
  secondaryFilterOptions?: (string | FilterOption)[];
  onSecondaryFilterChange?: (value: string) => void;
  filters?: FilterConfig[];
  onClearFilters?: () => void;
  hasActiveFilters?: boolean;
  children?: React.ReactNode;
}

export function SearchFilterBar({
  searchValue,
  onSearchChange,
  placeholder = 'Search...',
  filterLabel = 'Filter',
  filterValue = 'All',
  filterOptions = ['All'],
  onFilterChange,
  secondaryFilterLabel = 'Category',
  secondaryFilterValue = 'All',
  secondaryFilterOptions = ['All'],
  onSecondaryFilterChange,
  filters,
  onClearFilters,
  hasActiveFilters,
  children,
}: SearchFilterBarProps) {
  const filterList: FilterConfig[] = filters || [
    ...(onFilterChange
      ? [{ label: filterLabel, value: filterValue, options: filterOptions || ['All'], onChange: onFilterChange }]
      : []),
    ...(onSecondaryFilterChange
      ? [
          {
            label: secondaryFilterLabel,
            value: secondaryFilterValue,
            options: secondaryFilterOptions || ['All'],
            onChange: onSecondaryFilterChange,
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between flex-wrap">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-start flex-wrap flex-1 min-w-0">
        <div className="relative w-full md:w-80">
          <Search size={14} className="absolute left-3 top-3 text-neutral-400" />
          <input
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-xs font-medium text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-xs"
          />
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {filterList.map((f, idx) => (
            <div key={`${f.label}-${idx}`} className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 shrink-0">{f.label}</span>
              <select
                value={f.value}
                onChange={(e) => f.onChange(e.target.value)}
                className={`bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 cursor-pointer truncate shadow-xs transition-all ${f.className || 'w-auto max-w-[130px]'}`}
              >
                {(f.options || ['All']).map((opt) => {
                  const val = typeof opt === 'string' ? opt : opt.value;
                  const lbl = typeof opt === 'string' ? opt : opt.label;
                  return (
                    <option key={val} value={val} className="bg-white dark:bg-slate-900 text-neutral-800 dark:text-neutral-100 font-medium">
                      {lbl}
                    </option>
                  );
                })}
              </select>
            </div>
          ))}
          {onClearFilters && (hasActiveFilters ?? true) && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 font-bold text-xs px-3.5 py-2 shadow-xs transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0"
              title="Reset search and filters to default"
            >
              <RotateCcw size={14} className="stroke-[2.5]" />
              Clear Filters
            </button>
          )}
        </div>
      </div>
      {children && (
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {children}
        </div>
      )}
    </div>
  );
}
