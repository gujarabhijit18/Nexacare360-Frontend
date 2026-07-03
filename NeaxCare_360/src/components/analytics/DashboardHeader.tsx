import { RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';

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
        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
          <p className="font-semibold text-slate-700">Last Updated</p>
          <p className="text-slate-500">{formatLastUpdated(lastUpdated)}</p>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="h-10 px-3"
          onClick={onRefresh}
          disabled={isRefreshing}
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>
    </div>
  );
}
