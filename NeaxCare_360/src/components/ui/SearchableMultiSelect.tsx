import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import type { SearchableSelectOption } from '@/components/ui/SearchableSelect';

export interface SearchableMultiSelectProps {
  options: SearchableSelectOption[];
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
}

export function SearchableMultiSelect({
  options,
  values,
  onChange,
  placeholder = 'Select options...',
  searchPlaceholder = 'Type to search...',
  emptyText = 'No options found',
  disabled = false,
  className = '',
}: SearchableMultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const selectedSet = useMemo(() => new Set(values), [values]);
  const selectedOptions = useMemo(
    () => options.filter((opt) => selectedSet.has(opt.value)),
    [options, selectedSet]
  );

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setHighlightedIndex(0);
      searchInputRef.current?.focus();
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

  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchTerm]);

  const toggleValue = (optionValue: string) => {
    if (selectedSet.has(optionValue)) {
      onChange(values.filter((id) => id !== optionValue));
    } else {
      onChange([...values, optionValue]);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
    setSearchTerm('');
  };

  const removeChip = (optionValue: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(values.filter((id) => id !== optionValue));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredOptions.length > 0) {
        const targetIndex = highlightedIndex >= 0 && highlightedIndex < filteredOptions.length ? highlightedIndex : 0;
        toggleValue(filteredOptions[targetIndex].value);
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

  const summaryLabel =
    selectedOptions.length === 0
      ? placeholder
      : selectedOptions.length === 1
        ? selectedOptions[0].label
        : `${selectedOptions.length} patients selected`;

  return (
    <div ref={containerRef} className={`relative w-full min-w-0 ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full max-w-full flex items-center justify-between bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-left transition-all duration-150 outline-none focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 ${
          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-neutral-300 dark:hover:border-white/20'
        }`}
      >
        <span className={`truncate mr-2 ${selectedOptions.length ? 'font-semibold text-neutral-900 dark:text-white' : 'text-neutral-400 dark:text-neutral-500 font-normal'}`}>
          {summaryLabel}
        </span>
        <div className="flex items-center gap-1 shrink-0 text-neutral-400 dark:text-neutral-500">
          {selectedOptions.length > 0 && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              onKeyDown={(e) => e.key === 'Enter' && handleClear(e as unknown as React.MouseEvent)}
              className="p-0.5 rounded-full hover:bg-neutral-200 dark:hover:bg-slate-700 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors cursor-pointer"
              title="Clear selection"
            >
              <X size={12} />
            </span>
          )}
          <ChevronDown size={14} className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''}`} />
        </div>
      </button>

      {selectedOptions.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {selectedOptions.map((opt) => (
            <span
              key={opt.value}
              className="inline-flex items-center gap-1 max-w-full rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-0.5 text-[10px] font-semibold"
            >
              <span className="truncate">{opt.label}</span>
              <button
                type="button"
                onClick={(e) => removeChip(opt.value, e)}
                className="p-0.5 rounded hover:bg-indigo-100 cursor-pointer"
                title="Remove"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-xl overflow-hidden">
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

          <div className="max-h-[260px] overflow-y-auto p-1 bg-white dark:bg-[#0b0f19]">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-6 text-center text-xs text-neutral-400 dark:text-neutral-500 font-medium">
                {emptyText}
              </div>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = selectedSet.has(opt.value);
                const isHighlighted = index === highlightedIndex;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected || isHighlighted
                        ? 'bg-indigo-50/90 dark:bg-indigo-500/20 text-indigo-950 dark:text-indigo-200 font-semibold'
                        : 'hover:bg-neutral-100/80 dark:hover:bg-slate-800/60 text-neutral-700 dark:text-neutral-300 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 pr-2">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-neutral-300 bg-white dark:border-white/20 dark:bg-slate-900'
                        }`}
                      >
                        {isSelected && <Check size={10} />}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-semibold text-neutral-900 dark:text-white truncate">{opt.label}</span>
                        {opt.details && (
                          <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-normal truncate">
                            {opt.details}
                          </span>
                        )}
                      </div>
                    </div>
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
