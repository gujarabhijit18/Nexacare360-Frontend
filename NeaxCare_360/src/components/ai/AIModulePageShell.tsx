import { useEffect, useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Sparkles, TrendingUp, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { StatCard, StatColor } from '@/components/cards/StatCard';

export interface AIModuleKpi {
  title: string;
  value: string | number;
  trend: string;
  icon: LucideIcon;
  color?: StatColor;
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
      <PageHeader
        title={
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2">
              <Icon className="text-indigo-600 h-7 w-7" />
              <span>{title}</span>
            </div>
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
            </span>
          </div>
        }
        subtitle={
          <div className="flex flex-col">
            <span>{subtitle}</span>
            {lastUpdated && (
              <span className="text-[10px] text-neutral-400 mt-1 font-mono">Last updated: {lastUpdated}</span>
            )}
          </div>
        }
        action={
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50 dark:bg-emerald-500/10 flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">{statusLabel}</span>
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
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((c, i) => (
          <StatCard
            key={i}
            title={c.title}
            value={c.value}
            hint={c.trend}
            icon={c.icon}
            color={c.color || 'indigo'}
          />
        ))}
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
