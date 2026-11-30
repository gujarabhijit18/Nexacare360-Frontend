import { Search, X, Calendar } from 'lucide-react';

interface SearchFilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  dateFilter?: string;
  onDateFilterChange?: (value: string) => void;
  dateOptions?: string[];
}

export function SearchFilterBar({
  searchValue,
  onSearchChange,
  placeholder = 'Search...',
  dateFilter,
  onDateFilterChange,
  dateOptions = ['All Dates', 'This Month', 'Last 3 Months', 'This Year'],
}: SearchFilterBarProps) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between min-w-0 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
      <div className="relative w-full min-w-0 md:max-w-md lg:max-w-sm">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          aria-label="Search"
          className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-slate-50/90 border border-slate-200 text-slate-900 placeholder:text-slate-400 shadow-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
        />
        {searchValue && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 rounded-md"
            aria-label="Clear search"
          >
            <X size={12} />
          </button>
        )}
      </div>

      {onDateFilterChange && (
        <div className="flex items-center gap-2">
          <Calendar size={14} className="text-slate-400 shrink-0 hidden sm:block" />
          <select
            value={dateFilter}
            onChange={(e) => onDateFilterChange(e.target.value)}
            aria-label="Date filter"
            className="w-full min-w-0 sm:max-w-[14rem] md:w-auto bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 shadow-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          >
            {dateOptions.map((opt) => (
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
