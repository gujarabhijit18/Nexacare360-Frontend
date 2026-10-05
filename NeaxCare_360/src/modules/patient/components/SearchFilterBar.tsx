import { Search } from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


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
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between min-w-0">
      <div className="relative w-full min-w-0 md:max-w-md lg:max-w-sm">
        <Search size={14} className="absolute left-3 top-3 text-neutral-400" />
        <input
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={placeholder}
          aria-label="Search"
          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm text-neutral-900 placeholder:text-neutral-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-300"
        />
      </div>
      {onDateFilterChange && (
        <select
          value={dateFilter}
          onChange={(e) => onDateFilterChange(e.target.value)}
          aria-label="Date filter"
          className="w-full min-w-0 sm:max-w-[14rem] md:w-auto bg-white border border-neutral-200 rounded-xl px-3 py-2.5 text-sm text-neutral-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          {dateOptions.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
