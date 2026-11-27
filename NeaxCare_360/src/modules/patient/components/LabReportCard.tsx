import { useState } from 'react';
import { Eye, Download } from 'lucide-react';
import type { LabReport } from '../types';
import { StatusBadge } from './StatusBadge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePatientPortal } from '../context/PatientPortalContext';
import { downloadLabReportAsset, extractAssetErrorMessage } from '../services/patientPortalApi';
import { patientCardHover, patientDialogContent } from '../styles';

export function LabReportCard({ report }: { report: LabReport }) {
  const { showToast } = usePatientPortal();
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const isPending = report.status === 'Pending';

  const handleDownload = async () => {
    try {
      setDownloading(true);
      await downloadLabReportAsset(report);
      showToast('Lab report opened for download');
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Unable to download lab report PDF'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className={`p-5 ${patientCardHover}`}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <StatusBadge status={report.status} />
              <span className="text-[10px] font-mono text-neutral-400">{report.id}</span>
            </div>
            <h4 className="font-bold text-neutral-900">{report.testName}</h4>
            <p className="text-xs text-neutral-500 mt-1">Ordered by {report.doctor}</p>
            <p className="text-xs text-neutral-500">Collected: {report.collectionDate}</p>
            {report.reportDate && <p className="text-xs text-neutral-500">Report: {report.reportDate}</p>}
            <p className="text-xs text-neutral-600 mt-2">{report.resultSummary}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button variant="outline" size="sm" className="border-neutral-200 bg-white" disabled={isPending} onClick={() => setOpen(true)}>
              <Eye size={12} /> View
            </Button>
            <Button variant="outline" size="sm" className="border-neutral-200 bg-white" disabled={isPending || downloading} onClick={handleDownload}>
              <Download size={12} /> {downloading ? 'Downloading...' : 'PDF'}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader><DialogTitle className="text-neutral-900">{report.testName}</DialogTitle></DialogHeader>
          <div className="space-y-2 text-sm text-neutral-700">
            <p><strong>ID:</strong> {report.id}</p>
            <p><strong>Doctor:</strong> {report.doctor}</p>
            <p><strong>Collection Date:</strong> {report.collectionDate}</p>
            <p><strong>Report Date:</strong> {report.reportDate ?? 'Pending'}</p>
            <p><strong>Status:</strong> {report.status}</p>
            <p><strong>Summary:</strong> {report.resultSummary}</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
