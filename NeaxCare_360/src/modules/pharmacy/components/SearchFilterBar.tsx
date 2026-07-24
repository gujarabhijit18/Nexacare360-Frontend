import { Search } from 'lucide-react';

export interface FilterConfig {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}

interface SearchFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  filterLabel?: string;
  filterValue?: string;
  filterOptions?: string[];
  onFilterChange?: (value: string) => void;
  secondaryFilterLabel?: string;
  secondaryFilterValue?: string;
  secondaryFilterOptions?: string[];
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
      <div className="flex items-center gap-3 flex-wrap">
        {filterList.map((f, idx) => (
          <div key={`${f.label}-${idx}`} className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold text-slate-500 shrink-0">{f.label}</span>
            <select
              value={f.value}
              onChange={(e) => f.onChange(e.target.value)}
              className="bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              {(f.options || ['All']).map((opt) => (
                <option key={opt} value={opt} className="bg-slate-900 text-slate-200">
                  {opt}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}
