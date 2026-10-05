import * as React from 'react'
import { cn } from '@/lib/utils'

export type DetailViewFieldVariant = 'default' | 'highlight' | 'mono' | 'badge'

export interface DetailViewFieldProps {
  label: string
  value?: React.ReactNode
  fullWidth?: boolean
  variant?: DetailViewFieldVariant
  /** For badge variant: true = Active/green, false = Inactive/red */
  badgeActive?: boolean
  className?: string
}

function formatDisplayValue(value: React.ReactNode): React.ReactNode {
  if (value === null || value === undefined || value === '') return '—'
  return value
}

const valueVariantClasses: Record<Exclude<DetailViewFieldVariant, 'badge'>, string> = {
  default: 'text-sm font-semibold text-neutral-900 dark:text-white break-words block',
  highlight: 'text-sm font-mono font-semibold text-indigo-600 dark:text-indigo-400 break-words block',
  mono: 'text-sm font-mono text-neutral-800 dark:text-neutral-200 break-words block',
}

export function DetailViewField({
  label,
  value,
  fullWidth = false,
  variant = 'default',
  badgeActive = true,
  className,
}: DetailViewFieldProps) {
  const displayValue = formatDisplayValue(value)

  return (
    <div className={cn('min-w-0', fullWidth && 'col-span-2', className)}>
      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
        {label}
      </span>
      {variant === 'badge' ? (
        <span
          className={cn(
            'inline-flex mt-0.5 items-center px-2 py-0.5 rounded-full text-[9px] font-bold border',
            badgeActive
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20 text-emerald-600'
              : 'bg-rose-50 dark:bg-rose-500/10 border-rose-100 dark:border-rose-500/20 text-rose-600'
          )}
        >
          {displayValue}
        </span>
      ) : (
        <span className={valueVariantClasses[variant]}>{displayValue}</span>
      )}
    </div>
  )
}

export interface DetailViewGridProps {
  children: React.ReactNode
  className?: string
}

export function DetailViewGrid({ children, className }: DetailViewGridProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-4 bg-neutral-50 dark:bg-[#0b0f19]/50 p-4 rounded-xl border border-neutral-150 dark:border-white/10',
        className
      )}
    >
      {children}
    </div>
  )
}

export interface DetailViewCloseButtonProps {
  onClick: () => void
  className?: string
}

export function DetailViewCloseButton({ onClick, className }: DetailViewCloseButtonProps) {
  return (
    <div className="flex justify-end pt-2">
      <button
        type="button"
        onClick={onClick}
        className={cn(
          'px-4 py-2 rounded-xl border border-neutral-200 text-neutral-600 dark:text-neutral-400 font-bold hover:bg-neutral-50 dark:bg-[#0b0f19]/50 transition-all cursor-pointer',
          className
        )}
      >
        Close
      </button>
    </div>
  )
}

export interface DetailViewBodyProps {
  children: React.ReactNode
  onClose?: () => void
  showClose?: boolean
  className?: string
}

export function DetailViewBody({
  children,
  onClose,
  showClose = true,
  className,
}: DetailViewBodyProps) {
  return (
    <div className={cn('space-y-4 text-xs text-neutral-700 dark:text-neutral-300', className)}>
      {children}
      {showClose && onClose && <DetailViewCloseButton onClick={onClose} />}
    </div>
  )
}

/** Helper to parse API ISO date strings accurately, appending 'Z' if timezone offset is missing so UTC timestamps are parsed correctly. */
export function parseApiDate(value?: string | Date | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  let str = String(value).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(str)) {
    str += 'Z';
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

/** Format a date string for detail views (matches Inventory Item view). */
export function formatDetailDate(value?: string | Date | null): string {
  if (!value) return '—';
  try {
    const d = parseApiDate(value);
    if (!d) return String(value || '—');
    return d.toLocaleString();
  } catch {
    return String(value || '—');
  }
}
