import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SearchableSelectOption {
  value: string;
  label: string;
  subLabel?: string;
  details?: string;
  badge?: string;
}

export interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Select an option...',
  searchPlaceholder = 'Type to search...',
  emptyText = 'No options found',
  disabled = false,
  className = '',
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-focus search input when opened
  useEffect(() => {
    if (isOpen) {
      setHighlightedIndex(0);
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    }
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return options;
    return options.filter((opt) => {
      return (
        opt.label.toLowerCase().includes(term) ||
        (opt.subLabel && opt.subLabel.toLowerCase().includes(term)) ||
        (opt.details && opt.details.toLowerCase().includes(term)) ||
        opt.value.toLowerCase().includes(term)
      );
    });
  }, [options, searchTerm]);

  // Reset highlighted index when filteredOptions change
  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchTerm]);

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setSearchTerm('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredOptions.length > 0) {
        const targetIndex = highlightedIndex >= 0 && highlightedIndex < filteredOptions.length ? highlightedIndex : 0;
        handleSelect(filteredOptions[targetIndex].value);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (filteredOptions.length > 0 ? (prev - 1 + filteredOptions.length) % filteredOptions.length : 0));
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full min-w-0 ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full max-w-full flex items-center justify-between bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-left transition-all duration-150 outline-none focus:outline-none focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 focus:ring-1 focus:ring-indigo-500/20 ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-neutral-300 dark:hover:border-white/20'
        }`}
      >
        <div className="flex items-center gap-2 overflow-hidden mr-2 min-w-0">
          {selectedOption ? (
            <div className="flex items-center gap-2 truncate min-w-0">
              <span className="font-semibold text-neutral-900 dark:text-white truncate min-w-0">{selectedOption.label}</span>
              {selectedOption.subLabel && (
                <span className="text-[10px] text-neutral-500 dark:text-neutral-300 bg-neutral-200/60 dark:bg-slate-800 border border-transparent dark:border-white/10 px-1.5 py-0.5 rounded font-mono shrink-0 truncate max-w-[120px]">
                  {selectedOption.subLabel}
                </span>
              )}
            </div>
          ) : (
            <span className="text-neutral-400 dark:text-neutral-500 font-normal">{placeholder}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0 text-neutral-400 dark:text-neutral-500">
          {selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => e.key === 'Enter' && handleClear(e as any)}
              className="p-0.5 rounded-full hover:bg-neutral-200 dark:hover:bg-slate-700 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors cursor-pointer"
              title="Clear selection"
            >
              <X size={12} />
            </span>
          )}
          <ChevronDown size={14} className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''}`} />
        </div>
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-100">
          {/* Search Input Bar */}
          <div className="p-2 border-b border-neutral-100 dark:border-white/10 bg-neutral-50/70 dark:bg-slate-900/80">
            <div className="relative flex items-center">
              <Search size={13} className="absolute left-2.5 text-neutral-400 dark:text-neutral-500 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                className="w-full bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 rounded-lg pl-8 pr-7 py-1.5 text-xs text-neutral-800 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-0.5 rounded-full"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-[300px] overflow-y-auto p-1 divide-y divide-neutral-100/50 dark:divide-white/5 bg-white dark:bg-[#0b0f19]">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-neutral-400 dark:text-neutral-500 font-medium">
                {emptyText}
              </div>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = opt.value === value;
                const isHighlighted = index === highlightedIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected || isHighlighted
                        ? 'bg-indigo-50/90 dark:bg-indigo-500/20 text-indigo-950 dark:text-indigo-200 font-semibold'
                        : 'hover:bg-neutral-100/80 dark:hover:bg-slate-800/60 text-neutral-700 dark:text-neutral-300 font-medium'
                    }`}
                  >
                    <div className="flex flex-col min-w-0 pr-2 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                        <span className="font-semibold text-neutral-900 dark:text-white">{opt.label}</span>
                        {opt.subLabel && (
                          <span className="text-[10px] font-mono text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-1.5 py-0.5 rounded shrink-0">
                            {opt.subLabel}
                          </span>
                        )}
                        {opt.badge && (
                          <span className="text-[9px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-100/70 dark:bg-indigo-500/20 px-1.5 py-0.5 rounded-full shrink-0">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      {opt.details && (
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-normal">
                          {opt.details}
                        </span>
                      )}
                    </div>
                    {isSelected && <Check size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0 ml-2" />}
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

