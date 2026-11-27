import { useState } from 'react';
import { Eye, Download, FlaskConical, Calendar, Stethoscope, User, Clock } from 'lucide-react';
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
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0 shadow-xs">
              <FlaskConical size={20} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <StatusBadge status={report.status} />
                <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                  #{report.id}
                </span>
              </div>
              <h4 className="font-extrabold text-slate-900 text-base">{report.testName}</h4>
              <p className="text-xs text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                <Stethoscope size={12} className="text-indigo-500" />
                Ordered by {report.doctor}
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500 font-medium">
                <span className="flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                  <Calendar size={12} className="text-slate-400" />
                  Collected: {report.collectionDate}
                </span>
                {report.reportDate && (
                  <span className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-100">
                    <Clock size={12} className="text-emerald-500" />
                    Reported: {report.reportDate}
                  </span>
                )}
              </div>

              {report.resultSummary && (
                <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-700 font-medium">
                  {report.resultSummary}
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-2 shrink-0 self-start sm:self-center">
            <Button
              variant="outline"
              size="sm"
              className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs rounded-xl"
              disabled={isPending}
              onClick={() => setOpen(true)}
            >
              <Eye size={13} className="mr-1" /> View Details
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs rounded-xl font-semibold"
              disabled={isPending || downloading}
              onClick={handleDownload}
            >
              <Download size={13} className="mr-1" />
              {downloading ? 'Downloading...' : 'PDF'}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-slate-200 text-slate-900`}>
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center justify-between">
              <span>{report.testName}</span>
              <StatusBadge status={report.status} />
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs sm:text-sm text-slate-700 mt-2">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
              <p><strong>Report ID:</strong> {report.id}</p>
              <p><strong>Referring Doctor:</strong> {report.doctor}</p>
              <p><strong>Sample Collection:</strong> {report.collectionDate}</p>
              <p><strong>Report Released:</strong> {report.reportDate ?? 'Pending Verification'}</p>
              <p><strong>Status:</strong> {report.status}</p>
            </div>
            {report.resultSummary && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">Clinical Interpretation</p>
                <p className="font-medium text-slate-800">{report.resultSummary}</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
