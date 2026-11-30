import { useNavigate } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';

interface QuickActionButtonProps {
  label: string;
  icon: LucideIcon;
  to: string;
  color?: string;
  description?: string;
}

export function QuickActionButton({
  label,
  icon: Icon,
  to,
  color = 'indigo',
  description,
}: QuickActionButtonProps) {
  const navigate = useNavigate();

  const colorMap: Record<
    string,
    { card: string; iconBg: string; text: string; iconColor: string }
  > = {
    indigo: {
      card: 'hover:border-indigo-300 hover:shadow-indigo-500/10',
      iconBg: 'bg-indigo-50 border-indigo-100/80',
      text: 'text-slate-900 group-hover:text-indigo-600',
      iconColor: 'text-indigo-600',
    },
    cyan: {
      card: 'hover:border-cyan-300 hover:shadow-cyan-500/10',
      iconBg: 'bg-cyan-50 border-cyan-100/80',
      text: 'text-slate-900 group-hover:text-cyan-700',
      iconColor: 'text-cyan-600',
    },
    emerald: {
      card: 'hover:border-emerald-300 hover:shadow-emerald-500/10',
      iconBg: 'bg-emerald-50 border-emerald-100/80',
      text: 'text-slate-900 group-hover:text-emerald-700',
      iconColor: 'text-emerald-600',
    },
    amber: {
      card: 'hover:border-amber-300 hover:shadow-amber-500/10',
      iconBg: 'bg-amber-50 border-amber-100/80',
      text: 'text-slate-900 group-hover:text-amber-700',
      iconColor: 'text-amber-600',
    },
    violet: {
      card: 'hover:border-violet-300 hover:shadow-violet-500/10',
      iconBg: 'bg-violet-50 border-violet-100/80',
      text: 'text-slate-900 group-hover:text-violet-700',
      iconColor: 'text-violet-600',
    },
    rose: {
      card: 'hover:border-rose-300 hover:shadow-rose-500/10',
      iconBg: 'bg-rose-50 border-rose-100/80',
      text: 'text-slate-900 group-hover:text-rose-700',
      iconColor: 'text-rose-600',
    },
  };

  const style = colorMap[color] || colorMap.indigo;

  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      className={`group flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 bg-white hover:bg-slate-50/50 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 text-left w-full min-w-0 ${style.card}`}
    >
      <div
        className={`h-11 w-11 rounded-xl flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs ${style.iconBg} ${style.iconColor}`}
      >
        <Icon size={20} />
      </div>
      <div className="min-w-0 flex-1">
        <span className={`text-xs font-bold block truncate transition-colors ${style.text}`}>
          {label}
        </span>
        {description && (
          <span className="text-[11px] text-slate-500 block truncate font-medium mt-0.5">
            {description}
          </span>
        )}
      </div>
    </button>
  );
}
