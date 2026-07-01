import { memo } from 'react';
import type { LucideIcon } from 'lucide-react';

interface DashboardCardProps {
  title: string;
  value: string;
  subtitle: string;
  Icon: LucideIcon;
  iconClassName: string;
  iconContainerClassName: string;
  showAlertDot?: boolean;
}

function DashboardCardComponent({
  title,
  value,
  subtitle,
  Icon,
  iconClassName,
  iconContainerClassName,
  showAlertDot = false,
}: DashboardCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <h3 className="text-2xl font-bold text-slate-900">{value}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <div className={`rounded-xl p-2.5 ${iconContainerClassName}`}>
          <Icon className={`h-4 w-4 ${iconClassName}`} />
        </div>
      </div>
      {showAlertDot && (
        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
          Pending queue active
        </div>
      )}
    </div>
  );
}

export const DashboardCard = memo(DashboardCardComponent);
