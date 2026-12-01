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
import { exportAnalyticsPdf, exportAnalyticsExcel } from '@/services/analyticsService';

const REPORT_TYPES = [
  'Revenue',
  'Appointments',
  'Patients',
  'Doctors',
  'Inventory',
];

interface ExportReportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  exportType: 'pdf' | 'excel' | 'list' | 'download' | null;
}

export function ExportReportDialog({ open, onOpenChange, exportType }: ExportReportDialogProps) {
  const { t } = useTranslation();
  const [reportType, setReportType] = useState('Doctors');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async () => {
    try {
      setIsExporting(true);
      setError(null);
      const params = {
        report_type: reportType.toLowerCase(),
        start_date: startDate || null,
        end_date: endDate || null,
      };
      
      if (exportType === 'pdf') {
        await exportAnalyticsPdf(params);
      } else if (exportType === 'excel') {
        await exportAnalyticsExcel(params);
      } else {
        // Placeholder for list/download
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
      onOpenChange(false);
    } catch (err) {
      setError((err as Error).message || t('analyticsReportsPage.export.failed', { type: exportType?.toUpperCase() || 'Report' }));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {exportType === 'excel'
              ? t('analyticsReportsPage.export.titleExcel')
              : exportType === 'pdf'
                ? t('analyticsReportsPage.export.titlePdf')
                : t('analyticsReportsPage.export.titleGeneric')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {error && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {t('analyticsReportsPage.export.reportType')} <span className="text-rose-500">*</span>
            </label>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/20"
            >
              {REPORT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`analyticsReportsPage.reportsSection.types.${type}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {t('analyticsReportsPage.common.startDate')}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/20"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {t('analyticsReportsPage.common.endDate')}
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/20"
              />
            </div>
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
            disabled={isExporting}
          >
            {isExporting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            {t('analyticsReportsPage.export.exportReport')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
