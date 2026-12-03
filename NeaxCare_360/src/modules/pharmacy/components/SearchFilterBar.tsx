import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { RotateCcw, Search, ChevronDown, Check, X } from 'lucide-react';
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
  labelPlacement?: 'outside' | 'inside';
  children?: React.ReactNode;
}

function InlineFilterDropdown({
  label,
  value,
  options = ['All'],
  onChange,
  className,
}: {
  label: string;
  value: string;
  options: (string | FilterOption)[];
  onChange: (value: string) => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Normalize options to { value: string; label: string }
  const normalizedOptions: FilterOption[] = useMemo(() => {
    return (options || ['All']).map((opt) => {
      if (typeof opt === 'string') {
        const lower = opt.toLowerCase().trim();
        let lbl = opt;
        if (lower === 'all') lbl = t('tokenQueuePage.statuses.all', t('common.all', 'All'));
        else if (lower === 'all departments') lbl = t('tokenQueuePage.allDepartments', 'All Departments');
        else if (lower === 'all doctors') lbl = t('tokenQueuePage.allDoctors', 'All Doctors');
        else if (lower === 'pending') lbl = t('tokenQueuePage.statuses.pending', 'Pending');
        else if (lower === 'waiting') lbl = t('tokenQueuePage.statuses.waiting', 'Waiting');
        else if (lower === 'scheduled') lbl = t('tokenQueuePage.statuses.scheduled', 'Scheduled');
        else if (lower === 'confirmed') lbl = t('tokenQueuePage.statuses.confirmed', 'Confirmed');
        else if (lower === 'completed') lbl = t('tokenQueuePage.statuses.completed', 'Completed');
        else if (lower === 'cancelled' || lower === 'canceled') lbl = t('tokenQueuePage.statuses.cancelled', 'Cancelled');
        return { value: opt, label: lbl };
      }
      if (opt && typeof opt === 'object') {
        const valLower = String(opt.value || '').toLowerCase().trim();
        const lblLower = String(opt.label || '').toLowerCase().trim();
        if (valLower === 'all' && lblLower === 'all') {
          return { value: opt.value, label: t('tokenQueuePage.statuses.all', t('common.all', 'All')) };
        }
        if (valLower === 'all departments' && (lblLower === 'all departments' || lblLower === 'all')) {
          return { value: opt.value, label: t('tokenQueuePage.allDepartments', 'All Departments') };
        }
        if (valLower === 'all doctors' && (lblLower === 'all doctors' || lblLower === 'all')) {
          return { value: opt.value, label: t('tokenQueuePage.allDoctors', 'All Doctors') };
        }
        return opt;
      }
      return opt;
    });
  }, [options, t]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Focus search input on open
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
    if (!isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  // Find selected option
  const selectedOpt = normalizedOptions.find((opt) => String(opt.value) === String(value));
  const defaultOption = normalizedOptions[0] || { value: 'All', label: 'All' };
  const isDefaultAll =
    !value ||
    String(value).toLowerCase() === 'all' ||
    String(value).toLowerCase() === 'all departments' ||
    String(value).toLowerCase() === 'all doctors' ||
    (selectedOpt && (
      selectedOpt.value.toLowerCase() === 'all' || 
      selectedOpt.label.toLowerCase() === 'all' ||
      selectedOpt.value.toLowerCase() === 'all departments' ||
      selectedOpt.value.toLowerCase() === 'all doctors'
    ));

  // Filter options for search if many options
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return normalizedOptions;
    const q = searchQuery.toLowerCase().trim();
    return normalizedOptions.filter(
      (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    );
  }, [normalizedOptions, searchQuery]);

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold shadow-xs transition-all cursor-pointer outline-none ${
          !isDefaultAll
            ? 'bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-500/40 text-sky-800 dark:text-sky-200 ring-1 ring-sky-400/20'
            : 'bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:border-neutral-300 dark:hover:border-white/20'
        } ${className || ''}`}
        title={`${label}: ${selectedOpt?.label || value}`}
      >
        <span className="truncate max-w-[240px] text-left">
          {isDefaultAll ? (
            <span className="font-semibold text-neutral-800 dark:text-neutral-100">{label}</span>
          ) : (
            <>
              <span className="font-medium text-neutral-500 dark:text-neutral-400 mr-1">{label}:</span>
              <span className="font-bold text-sky-700 dark:text-sky-300">{selectedOpt?.label || value}</span>
            </>
          )}
        </span>
        <div className="flex items-center gap-1 shrink-0 text-neutral-400 dark:text-neutral-500">
          {!isDefaultAll && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onChange(defaultOption.value);
              }}
              className="p-0.5 rounded-full hover:bg-sky-200/50 dark:hover:bg-white/10 hover:text-sky-800 dark:hover:text-white transition-colors cursor-pointer"
              title={`Clear ${label} filter`}
            >
              <X size={12} className="stroke-[2.5]" />
            </span>
          )}
          <ChevronDown
            size={14}
            className={`transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-sky-600 dark:text-sky-400' : ''
            }`}
          />
        </div>
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1.5 z-50 min-w-[200px] max-w-[320px] rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-xl p-1.5 animate-in fade-in zoom-in-95 duration-100">
          {normalizedOptions.length > 6 && (
            <div className="px-1 pb-1.5 mb-1 border-b border-neutral-100 dark:border-white/10">
              <div className="relative flex items-center">
                <Search size={12} className="absolute left-2.5 text-neutral-400" />
                <input
                  ref={searchInputRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('common.searchField', { field: label, defaultValue: `Search ${label.toLowerCase()}...` })}
                  className="w-full pl-7 pr-2.5 py-1 text-xs rounded-lg bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 placeholder:text-neutral-400 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-2 text-xs text-neutral-400 text-center">{t('common.noOptions', 'No options found')}</div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 font-bold'
                        : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/5 font-medium'
                    }`}
                  >
                    <span className="break-words text-left pr-2">{opt.label}</span>
                    {isSelected && <Check size={13} className="shrink-0 text-sky-600 dark:text-sky-400 ml-1" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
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
  labelPlacement = 'outside',
  children,
}: SearchFilterBarProps) {
  const { t } = useTranslation();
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
    <div className="flex flex-wrap items-center justify-between gap-2.5 w-full min-w-0 h-auto">
      <div className="flex flex-wrap items-center gap-2.5 flex-1 basis-auto min-w-0">
        <div className="relative flex-1 min-w-[160px] sm:max-w-[280px]">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-xs font-medium text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-xs"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          {labelPlacement === 'inside'
            ? filterList.map((f, idx) => (
                <InlineFilterDropdown
                  key={`${f.label}-${idx}`}
                  label={f.label}
                  value={f.value}
                  options={f.options || ['All']}
                  onChange={f.onChange}
                  className={f.className}
                />
              ))
            : filterList.map((f, idx) => (
                <div key={`${f.label}-${idx}`} className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 shrink-0">{f.label}</span>
                  <select
                    value={f.value}
                    onChange={(e) => f.onChange(e.target.value)}
                    className={`bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 cursor-pointer shadow-xs transition-all ${f.className || 'w-auto min-w-[130px] max-w-[220px]'}`}
                  >
                    {(f.options || ['All']).map((opt) => {
                      const val = typeof opt === 'string' ? opt : opt.value;
                      let lbl = typeof opt === 'string' ? opt : opt.label;
                      if (val.toLowerCase() === 'all' && lbl.toLowerCase() === 'all') {
                        lbl = t('common.all', 'All');
                      }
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
              {t('common.clearFilters', 'Clear Filters')}
            </button>
          )}
        </div>
      </div>
      {children && (
        <div className="flex items-center gap-2 flex-wrap shrink-0 max-w-full">
          {children}
        </div>
      )}
    </div>
  );
}
