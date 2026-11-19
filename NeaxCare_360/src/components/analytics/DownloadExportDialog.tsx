import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { downloadAnalyticsExport } from '@/services/analyticsService';
import { useExportHistory } from '@/hooks/useExportHistory';

interface DownloadExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DownloadExportDialog({ open, onOpenChange }: DownloadExportDialogProps) {
  const { t } = useTranslation();
  const [exportId, setExportId] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useExportHistory({
    page: 1,
    size: 50,
  });

  const handleExport = async () => {
    if (!exportId.trim()) {
      setError(t('analyticsReportsPage.export.enterValidId'));
      return;
    }
    
    try {
      setIsExporting(true);
      setError(null);
      await downloadAnalyticsExport(exportId);
      onOpenChange(false);
      setExportId(''); // Reset for next time
    } catch (err) {
      setError((err as Error).message || t('analyticsReportsPage.export.downloadFailed'));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('analyticsReportsPage.export.downloadTitle')}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {t('analyticsReportsPage.export.exportLabel')} <span className="text-rose-500">*</span>
            </label>
            <select
              value={exportId}
              onChange={(e) => setExportId(e.target.value)}
              disabled={isLoading}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/20"
            >
              <option value="">{t('analyticsReportsPage.export.selectExport')}</option>
              {data?.items?.map((item) => (
                <option key={item.id} value={item.id}>
                  #{item.id} - {item.report_type} ({(item.status || t('analyticsReportsPage.export.unknownStatus')).toLowerCase()})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-neutral-100 dark:border-neutral-800 pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300"
            disabled={isExporting}
          >
            {t('analyticsReportsPage.common.cancel')}
          </Button>
          <Button
            type="button"
            onClick={handleExport}
            className="bg-indigo-600 text-white hover:bg-indigo-700"
            disabled={isExporting || !exportId.trim()}
          >
            {isExporting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            {t('analyticsReportsPage.export.download')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
