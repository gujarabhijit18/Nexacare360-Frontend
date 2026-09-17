import React from 'react';
import type { LucideIcon } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { cn } from '@/lib/utils';

interface KpiCardProps {
  title: string;
  value: React.ReactNode;
  change?: string;
  icon: LucideIcon;
  color?: 'blue' | 'cyan' | 'emerald' | 'purple' | 'rose' | 'amber';
  delay?: number;
  onClick?: () => void;
  className?: string;
}

const colorMap = {
  blue: 'text-blue-600 bg-blue-50 border-blue-200 dark:text-blue-400 dark:bg-blue-500/10 dark:border-blue-500/20',
  cyan: 'text-cyan-600 bg-cyan-50 border-cyan-200 dark:text-cyan-400 dark:bg-cyan-500/10 dark:border-cyan-500/20',
  emerald: 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:text-emerald-400 dark:bg-emerald-500/10 dark:border-emerald-500/20',
  purple: 'text-purple-600 bg-purple-50 border-purple-200 dark:text-purple-400 dark:bg-purple-500/10 dark:border-purple-500/20',
  rose: 'text-rose-600 bg-rose-50 border-rose-200 dark:text-rose-400 dark:bg-rose-500/10 dark:border-rose-500/20',
  amber: 'text-amber-600 bg-amber-50 border-amber-200 dark:text-amber-400 dark:bg-amber-500/10 dark:border-amber-500/20',
};

const valueColorMap = {
  blue: 'text-blue-600 dark:text-blue-400',
  cyan: 'text-cyan-600 dark:text-cyan-400',
  emerald: 'text-emerald-600 dark:text-emerald-400',
  purple: 'text-purple-600 dark:text-purple-400',
  rose: 'text-rose-600 dark:text-rose-400',
  amber: 'text-amber-600 dark:text-amber-400',
};

export function KpiCard({ title, value, change, icon: Icon, color = 'blue', onClick, className }: KpiCardProps) {
  return (
    <GlassCard
      className={cn(
        "relative h-full !p-3.5 sm:!p-4 overflow-hidden transition-all duration-200 select-none",
        onClick && "cursor-pointer hover:scale-[1.02] hover:shadow-md hover:border-indigo-300 active:scale-[0.98]",
        className
      )}
      onClick={onClick}
      hover={false}
    >
      <div className="flex justify-between items-start gap-2.5 min-w-0">
        <div className="flex-1 min-w-0 pr-0.5 space-y-1">
          <p
            className="text-[11px] leading-tight font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 truncate whitespace-nowrap"
            title={title}
          >
            {title}
          </p>
          <h3 className={cn("text-xl sm:text-2xl font-extrabold tracking-tight truncate whitespace-nowrap", valueColorMap[color])}>
            {value}
          </h3>
          <span
            className="text-[10px] leading-tight text-neutral-500 dark:text-neutral-400 font-semibold block truncate whitespace-nowrap min-h-[14px]"
            title={change || ''}
          >
            {change || '\u00A0'}
          </span>
        </div>
        <div className={cn('p-2.5 rounded-xl border shrink-0', colorMap[color])}>
          <Icon size={18} />
        </div>
      </div>
    </GlassCard>
  );
}
