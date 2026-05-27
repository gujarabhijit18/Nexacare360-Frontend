import { Search } from 'lucide-react';

interface SearchFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  filterLabel?: string;
  filterValue?: string;
  filterOptions?: string[];
  onFilterChange?: (value: string) => void;
}

export function SearchFilterBar({
  searchValue,
  onSearchChange,
  placeholder = 'Search...',
  filterLabel = 'Filter',
  filterValue = 'All',
  filterOptions = ['All'],
  onFilterChange,
}: SearchFilterBarProps) {
  return (
    <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
      <div className="relative w-full md:w-80">
        <Search size={14} className="absolute left-3 top-3 text-slate-500" />
        <input
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/30 border border-white/10 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
        />
      </div>
      {onFilterChange && (
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase font-bold text-slate-500">{filterLabel}</span>
          <select
            value={filterValue}
            onChange={(e) => onFilterChange(e.target.value)}
            className="bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            {filterOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
