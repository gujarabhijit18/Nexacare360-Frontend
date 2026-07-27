import { Search } from 'lucide-react';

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
    <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-start flex-wrap">
      <div className="relative w-full md:w-80">
        <Search size={14} className="absolute left-3 top-3 text-slate-500" />
        <input
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/30 border border-white/10 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
        />
      </div>
      <div className="flex items-center gap-2.5 flex-wrap">
        {filterList.map((f, idx) => (
          <div key={`${f.label}-${idx}`} className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase font-bold text-slate-500 shrink-0">{f.label}</span>
            <select
              value={f.value}
              onChange={(e) => f.onChange(e.target.value)}
              className={`bg-black/30 border border-white/10 rounded-lg px-1.5 py-0.5 text-[10px] sm:text-[11px] text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer truncate ${f.className || 'w-auto max-w-[110px]'}`}
            >
              {(f.options || ['All']).map((opt) => {
                const val = typeof opt === 'string' ? opt : opt.value;
                const lbl = typeof opt === 'string' ? opt : opt.label;
                return (
                  <option key={val} value={val} className="bg-slate-900 text-slate-200">
                    {lbl}
                  </option>
                );
              })}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}
