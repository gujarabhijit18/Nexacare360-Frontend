import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw, FileText } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Pagination } from '@/components/ui/Pagination';
import { useExportHistory } from '@/hooks/useExportHistory';
import type { ExportHistoryItem } from '@/types/analytics';

interface ExportListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TableSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    {[...Array(5)].map((_, i) => (
      <div key={i} className="flex gap-4 p-4 border-b border-neutral-100 dark:border-neutral-800 items-center">
        <div className="h-4 bg-neutral-200 rounded w-8" />
        <div className="h-4 bg-neutral-200 rounded w-24" />
        <div className="h-4 bg-neutral-200 rounded w-24" />
        <div className="h-4 bg-neutral-200 rounded w-32 ml-auto" />
      </div>
    ))}
  </div>
);

function dateLocale(lng: string) {
  if (lng.startsWith('hi')) return 'hi-IN';
  if (lng.startsWith('mr')) return 'mr-IN';
  return 'en-GB';
}

export function ExportListDialog({ open, onOpenChange }: ExportListDialogProps) {
  const { t, i18n } = useTranslation();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  // We only fetch when dialog is open
  const { data, isLoading, isFetching, isError, error, refetch } = useExportHistory({
    page,
    size: pageSize,
  });

  const formatDate = (dateString?: string) => {
    if (!dateString) return '--';
    try {
      const date = new Date(dateString);
      return date.toLocaleString(dateLocale(i18n.language), {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '--';
    }
  };

  const getStatusBadge = (status?: string) => {
    if (!status) return <span className="text-neutral-400 dark:text-neutral-500">--</span>;
    const s = status.toLowerCase();
    if (s === 'completed' || s === 'success') return <Badge variant="success">{t('analyticsReportsPage.export.completed')}</Badge>;
    if (s === 'failed' || s === 'error') return <Badge variant="destructive">{t('analyticsReportsPage.export.failedStatus')}</Badge>;
    if (s === 'pending' || s === 'processing') return <Badge variant="warning">{t('analyticsReportsPage.export.processing')}</Badge>;
    return <Badge variant="secondary" className="capitalize">{status}</Badge>;
  };



  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(56rem,calc(100vw-1.5rem))]">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle>{t('analyticsReportsPage.export.historyTitle')}</DialogTitle>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="mr-8 h-8"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
            {t('analyticsReportsPage.refresh')}
          </Button>
        </DialogHeader>

        <div className="py-4">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden shadow-sm">
            {isLoading ? (
              <div className="p-4"><TableSkeleton /></div>
            ) : isError ? (
              <div className="p-6 text-center">
                <p className="text-sm font-semibold text-rose-500 mb-2">{t('analyticsReportsPage.export.unableToLoadHistory')}</p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">{(error as Error)?.message}</p>
                <Button type="button" variant="outline" onClick={() => void refetch()} size="sm">
                  {t('analyticsReportsPage.retry')}
                </Button>
              </div>
            ) : !data?.items || data.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center bg-neutral-50 dark:bg-neutral-800">
                <div className="h-12 w-12 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 flex items-center justify-center mb-4">
                  <FileText size={24} className="text-neutral-400 dark:text-neutral-500" />
                </div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">{t('analyticsReportsPage.export.noExportsTitle')}</h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">{t('analyticsReportsPage.export.noExportsHint')}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] table-auto text-left border-collapse">
                  <thead>
                    <tr className="bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-100 dark:border-neutral-800 text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider">
                      <th className="p-4">{t('analyticsReportsPage.export.id')}</th>
                      <th className="p-4">{t('analyticsReportsPage.reportsSection.reportType')}</th>
                      <th className="p-4">{t('analyticsReportsPage.reportsSection.status')}</th>
                      <th className="p-4">{t('analyticsReportsPage.reportsSection.createdAt')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs text-neutral-700 dark:text-neutral-300">
                    {data.items.map((item: ExportHistoryItem) => (
                      <tr key={item.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/50 transition-colors">
                        <td className="p-4 font-bold text-neutral-500 dark:text-neutral-400">#{item.id}</td>
                        <td className="p-4">
                          <Badge variant="secondary" className="text-neutral-600 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 capitalize">
                            {item.report_type}
                          </Badge>
                        </td>
                        <td className="p-4">{getStatusBadge(item.status)}</td>
                        <td className="p-4 text-neutral-500 dark:text-neutral-400">{formatDate(item.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
