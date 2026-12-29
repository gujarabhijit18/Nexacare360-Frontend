import { memo } from 'react';
import type { LucideIcon } from 'lucide-react';

export type StatColor = 'indigo' | 'cyan' | 'emerald' | 'amber' | 'orange' | 'rose' | 'violet' | 'fuchsia' | 'sky' | 'green' | 'blue' | 'teal' | 'neutral' | 'purple';

export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  color?: StatColor;
  accent?: StatColor; // Alias for backward compatibility
  showAlertDot?: boolean;
}

const colorMap: Record<StatColor, { bg: string; text: string; border: string; darkBg: string; darkText: string }> = {
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-600', border: 'border-l-indigo-600', darkBg: 'dark:bg-indigo-500/10', darkText: 'dark:text-indigo-400' },
  cyan: { bg: 'bg-cyan-50', text: 'text-cyan-600', border: 'border-l-cyan-500', darkBg: 'dark:bg-cyan-500/10', darkText: 'dark:text-cyan-400' },
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-l-emerald-500', darkBg: 'dark:bg-emerald-500/10', darkText: 'dark:text-emerald-400' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-600', border: 'border-l-amber-500', darkBg: 'dark:bg-amber-500/10', darkText: 'dark:text-amber-400' },
  orange: { bg: 'bg-orange-50', text: 'text-orange-600', border: 'border-l-orange-500', darkBg: 'dark:bg-orange-500/10', darkText: 'dark:text-orange-400' },
  rose: { bg: 'bg-rose-50', text: 'text-rose-600', border: 'border-l-rose-500', darkBg: 'dark:bg-rose-500/10', darkText: 'dark:text-rose-400' },
  violet: { bg: 'bg-violet-50', text: 'text-violet-600', border: 'border-l-violet-600', darkBg: 'dark:bg-violet-500/10', darkText: 'dark:text-violet-400' },
  fuchsia: { bg: 'bg-fuchsia-50', text: 'text-fuchsia-600', border: 'border-l-fuchsia-500', darkBg: 'dark:bg-fuchsia-500/10', darkText: 'dark:text-fuchsia-400' },
  sky: { bg: 'bg-sky-50', text: 'text-sky-600', border: 'border-l-sky-500', darkBg: 'dark:bg-sky-500/10', darkText: 'dark:text-sky-400' },
  green: { bg: 'bg-green-50', text: 'text-green-600', border: 'border-l-green-500', darkBg: 'dark:bg-green-500/10', darkText: 'dark:text-green-400' },
  blue: { bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-l-blue-600', darkBg: 'dark:bg-blue-500/10', darkText: 'dark:text-blue-400' },
  teal: { bg: 'bg-teal-50', text: 'text-teal-600', border: 'border-l-teal-500', darkBg: 'dark:bg-teal-500/10', darkText: 'dark:text-teal-400' },
  neutral: { bg: 'bg-neutral-50', text: 'text-neutral-600', border: 'border-l-neutral-500', darkBg: 'dark:bg-neutral-500/10', darkText: 'dark:text-neutral-400' },
  purple: { bg: 'bg-purple-50', text: 'text-purple-600', border: 'border-l-purple-500', darkBg: 'dark:bg-purple-500/10', darkText: 'dark:text-purple-400' },
};

function StatCardComponent({
  title,
  value,
  hint,
  icon: Icon,
  color,
  accent,
  showAlertDot = false,
  className,
  ...props
}: StatCardProps) {
  const finalColor = color || accent || 'indigo';
  const styles = colorMap[finalColor] || colorMap.indigo;
  const valueStr = String(value ?? '');
  const valueSizeClass =
    valueStr.length > 12
      ? 'text-sm sm:text-base'
      : valueStr.length > 8
      ? 'text-base sm:text-[17px]'
      : 'text-xl sm:text-2xl';

  return (
    <div
      className={`rounded-xl border border-neutral-100 dark:border-white/5 bg-white dark:bg-[#0b0f19]/70 p-4 shadow-sm border-l-[4px] hover:shadow-md transition-shadow w-full max-w-full min-w-0 box-border overflow-hidden flex flex-col justify-between ${styles.border} ${className || ''}`}
      {...props}
    >
      <div className="flex flex-col flex-1 justify-between gap-3 min-w-0">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${styles.bg} ${styles.text} ${styles.darkBg} ${styles.darkText}`}>
            <Icon size={18} strokeWidth={2.5} />
          </div>
          <span
            className={`stat-card-value flex-1 min-w-0 text-right font-bold text-neutral-900 dark:text-white leading-tight break-words tabular-nums ${valueSizeClass}`}
          >
            {value}
          </span>
        </div>
        <div className="flex flex-col w-full min-w-0">
          <span className="text-xs sm:text-[13px] font-semibold text-neutral-600 dark:text-neutral-300 break-words leading-snug">{title}</span>
          {hint && hint.trim().toLowerCase() !== title.trim().toLowerCase() && (
            <span className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400 break-words leading-snug">{hint}</span>
          )}
        </div>
      </div>
      {showAlertDot && (
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          {/* Pending queue active */}
        </div>
      )}
    </div>
  );
}

export const StatCard = memo(StatCardComponent);
