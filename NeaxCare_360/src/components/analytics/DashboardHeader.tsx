import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';

interface DashboardHeaderProps {
  lastUpdated?: number;
  isRefreshing: boolean;
  onRefresh: () => void;
}

function formatLastUpdated(timestamp?: number) {
  if (!timestamp) return 'Waiting for data...';
  return new Date(timestamp).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export function DashboardHeader({ lastUpdated, isRefreshing, onRefresh }: DashboardHeaderProps) {
  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Hospital performance insights powered by AI"
      />
      <div className="flex items-center gap-3">
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 py-2 text-xs shadow-sm">
          <p className="font-semibold text-neutral-700 dark:text-neutral-300">Last Updated</p>
          <p className="text-neutral-500 dark:text-neutral-400">{formatLastUpdated(lastUpdated)}</p>
        </div>
        <RefreshButton
          onRefresh={onRefresh}
          loading={isRefreshing}
        />
      </div>
    </div>
  );
}
