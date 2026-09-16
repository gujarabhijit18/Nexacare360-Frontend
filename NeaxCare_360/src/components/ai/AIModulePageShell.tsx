import { useEffect, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Sparkles, TrendingUp, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

export interface AIModuleKpi {
  title: string;
  value: string | number;
  trend: string;
  icon: LucideIcon;
  color?: 'blue' | 'emerald' | 'cyan' | 'indigo' | 'purple' | 'rose' | 'amber' | 'slate';
}

interface AIModulePageShellProps {
  title: string;
  subtitle: string;
  icon?: LucideIcon;
  lastUpdated?: string;
  statusLabel?: string;
  quickActionLabel?: string;
  onQuickAction?: () => void;
  onRefresh?: () => Promise<void> | void;
  isRefreshing?: boolean;
  kpis: AIModuleKpi[];
  main: ReactNode;
  sidebar?: ReactNode;
  empty?: boolean;
  emptyMessage?: string;
  mainColSpan?: string;
  sidebarColSpan?: string;
}

const colorMap: Record<string, string> = {
  emerald: 'text-emerald-600',
  cyan: 'text-cyan-600',
  rose: 'text-rose-600',
  amber: 'text-amber-600',
  purple: 'text-purple-600',
  indigo: 'text-indigo-600',
  blue: 'text-blue-600',
  slate: 'text-neutral-600',
};

export function AIModulePageShell({
  title,
  subtitle,
  icon: Icon = Sparkles,
  lastUpdated,
  statusLabel = 'AI Online',
  quickActionLabel,
  onQuickAction,
  onRefresh,
  isRefreshing,
  kpis,
  main,
  sidebar,
  empty,
  emptyMessage = 'No data available for this module.',
  mainColSpan = 'lg:col-span-7',
  sidebarColSpan = 'lg:col-span-5',
}: AIModulePageShellProps) {
  const [loading, setLoading] = useState(true);
  const [internalRefreshing, setInternalRefreshing] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 400);
    return () => clearTimeout(t);
  }, []);

  const handleRefreshClick = async () => {
    if (onRefresh) {
      await onRefresh();
    } else {
      setInternalRefreshing(true);
      await new Promise((resolve) => setTimeout(resolve, 600));
      setInternalRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-24 rounded-2xl bg-neutral-200" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-neutral-200" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-96 rounded-2xl bg-neutral-200" />
          <div className="lg:col-span-5 h-96 rounded-2xl bg-neutral-200" />
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout
      fullWidth
      padding="none"
      noOverflow
      className="space-y-6 text-left relative pb-16"
    >
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 p-6 rounded-2xl bg-white border border-neutral-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl md:text-3xl font-extrabold text-neutral-900 tracking-tight flex items-center gap-2">
              <Icon className="text-indigo-600 h-7 w-7" />
              {title}
            </h1>
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
            </span>
          </div>
          <p className="text-neutral-500 text-sm mt-1">{subtitle}</p>
          {lastUpdated && (
            <p className="text-[10px] text-neutral-400 mt-1 font-mono">Last updated: {lastUpdated}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="px-3.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-emerald-600" />
            <span className="text-[11px] font-bold text-emerald-700">{statusLabel}</span>
          </div>
          <RefreshButton
            onRefresh={handleRefreshClick}
            loading={isRefreshing || internalRefreshing}
          />
          {quickActionLabel && onQuickAction && (
            <Button size="sm" onClick={onQuickAction}>
              {quickActionLabel}
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((c, i) => {
          const KpiIcon = c.icon;
          const iconColor = colorMap[c.color || 'indigo'];
          return (
            <div
              key={i}
              className="p-4 bg-white border border-neutral-200 rounded-2xl shadow-sm transition-shadow duration-300 hover:shadow-md"
            >
              <div className="flex justify-between items-start">
                <p className="text-[10px] uppercase font-bold text-neutral-500 tracking-wider truncate w-[75%]">
                  {c.title}
                </p>
                <div className="p-1.5 rounded-lg bg-neutral-50 border border-neutral-100">
                  <KpiIcon size={14} className={iconColor} />
                </div>
              </div>
              <p className="text-2xl font-black text-neutral-900 mt-2 tracking-tight">{c.value}</p>
              <div className="flex items-center gap-1 mt-1 text-[9px] text-neutral-500 font-semibold font-mono">
                <TrendingUp size={10} className="text-emerald-600" />
                {c.trend}
              </div>
            </div>
          );
        })}
      </div>

      {empty ? (
        <div className="p-12 rounded-2xl bg-white border border-neutral-200 text-center">
          <Sparkles className="h-10 w-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500 text-sm">{emptyMessage}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className={`${sidebar ? mainColSpan : 'lg:col-span-12'} space-y-6`}>{main}</div>
          {sidebar && <div className={`${sidebarColSpan} space-y-6`}>{sidebar}</div>}
        </div>
      )}
    </ResponsiveLayout>
  );
}
