import { useMemo, useState } from 'react';
import { RefreshCw, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/Pagination';
import { useAnalyticsReports } from '@/hooks/useAnalyticsReports';
import type { AnalyticsReportItem } from '@/types/analytics';

const REPORT_TYPES = [
  'All',
  'Revenue',
  'Appointments',
  'Patients',
  'Doctors',
  'Inventory',
];

const STATUS_OPTIONS = ['All', 'Active', 'Inactive'];

const TableSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    {[...Array(5)].map((_, i) => (
      <div key={i} className="flex gap-4 p-4 border-b border-neutral-100 dark:border-neutral-800 items-center">
        <div className="h-4 bg-neutral-200 rounded w-16" />
        <div className="h-4 bg-neutral-200 rounded w-48" />
        <div className="h-4 bg-neutral-200 rounded w-24" />
        <div className="h-4 bg-neutral-200 rounded w-32" />
        <div className="h-4 bg-neutral-200 rounded w-28" />
        <div className="h-4 bg-neutral-200 rounded w-16 ml-auto" />
      </div>
    ))}
  </div>
);

const EmptyState = () => (
  <div className="flex flex-col items-center justify-center py-16 px-4 text-center rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800">
    <div className="h-16 w-16 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 flex items-center justify-center mb-4">
      <FileText size={28} className="text-neutral-400 dark:text-neutral-500" />
    </div>
    <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100">No Reports Found</h3>
    <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm">No analytical reports are available for the selected filters.</p>
  </div>
);

export function ReportsAnalyticsSection() {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [searchQuery, setSearchQuery] = useState('');
  const [reportType, setReportType] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const { data, isLoading, isFetching, isError, error, refetch } = useAnalyticsReports({
    page,
    size: pageSize,
    ...(reportType !== 'All' ? { report_type: reportType.toLowerCase() } : {}),
    ...(statusFilter !== 'All' ? { status: statusFilter.toLowerCase() } : {}),
  });

  const filteredItems = useMemo(() => {
    if (!data?.items) return [];
    let items = data.items;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      items = items.filter((item) => item.report_name.toLowerCase().includes(q));
    }
    return items;
  }, [data, searchQuery]);

  const formatDate = (dateString?: string) => {
    if (!dateString) return '--';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '--';
    }
  };

  const getStatusBadge = (status?: string) => {
    if (!status) return <span className="text-neutral-400 dark:text-neutral-500">--</span>;
    const s = status.toLowerCase();
    if (s === 'active') return <Badge variant="success">Active</Badge>;
    if (s === 'inactive') return <Badge variant="secondary">Inactive</Badge>;
    return <Badge variant="secondary" className="text-neutral-500 dark:text-neutral-400 border-neutral-300 capitalize">{status}</Badge>;
  };

  return (
    <section className="space-y-4">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-neutral-800 dark:text-neutral-200">Analytics Section</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">Generated analytical reports</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Input
            placeholder="Search by Report Name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 w-full sm:w-56 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-xs"
          />
          <select
            value={reportType}
            onChange={(e) => {
              setReportType(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 text-xs text-neutral-700 dark:text-neutral-300 outline-none focus:ring-2 focus:ring-indigo-500/40 shadow-sm flex-1 sm:flex-none"
          >
            {REPORT_TYPES.map((type) => (
              <option key={type} value={type}>{type === 'All' ? 'All Types' : type}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-3 text-xs text-neutral-700 dark:text-neutral-300 outline-none focus:ring-2 focus:ring-indigo-500/40 shadow-sm flex-1 sm:flex-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt === 'All' ? 'All Status' : opt}</option>
            ))}
          </select>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="h-9 w-full sm:w-auto shrink-0"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      <Card className="border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm overflow-hidden">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4"><TableSkeleton /></div>
          ) : isError ? (
             <div className="p-6">
                <Card className="border-rose-500/30 bg-rose-500/10">
                  <CardHeader>
                    <CardTitle className="text-rose-200">Unable to load reports.</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-rose-100/90">
                      {(error as Error)?.message || 'Please try again later.'}
                    </p>
                    <Button type="button" variant="secondary" onClick={() => void refetch()}>
                      <RefreshCw className="h-4 w-4" />
                      Retry
                    </Button>
                  </CardContent>
                </Card>
             </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-4"><EmptyState /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] table-auto text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider">
                    <th className="p-4">#</th>
                    <th className="p-4 min-w-[150px]">Report Name</th>
                    <th className="p-4">Report Type</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Period Start</th>
                    <th className="p-4">Period End</th>
                    <th className="p-4">Created At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs text-neutral-700 dark:text-neutral-300">
                  {filteredItems.map((item: AnalyticsReportItem, idx: number) => (
                    <tr key={item.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/50 transition-colors">
                      <td className="p-4 font-bold text-neutral-500 dark:text-neutral-400">
                        {data?.page && data?.size ? (data.page - 1) * data.size + idx + 1 : idx + 1}
                      </td>
                      <td className="p-4 font-semibold text-neutral-900 dark:text-neutral-100">{item.report_name}</td>
                      <td className="p-4">
                        <Badge variant="secondary" className="text-neutral-600 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 capitalize">
                          {item.report_type}
                        </Badge>
                      </td>
                      <td className="p-4">{getStatusBadge(item.status)}</td>
                      <td className="p-4 text-neutral-500 dark:text-neutral-400">{formatDate(item.period_start)}</td>
                      <td className="p-4 text-neutral-500 dark:text-neutral-400">{formatDate(item.period_end)}</td>
                      <td className="p-4 text-neutral-500 dark:text-neutral-400">{formatDate(item.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
        {!isLoading && !isError && (data?.total || 0) > 0 && (
          <div className="border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <Pagination
              page={page}
              pageSize={pageSize}
              totalItems={data?.total || 0}
              totalPages={data?.pages || 0}
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>
    </section>
  );
}
