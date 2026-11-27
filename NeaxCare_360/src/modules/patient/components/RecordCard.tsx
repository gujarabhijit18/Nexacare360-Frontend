import { useState } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Eye, Download, FileText, Calendar, Stethoscope, Pill } from 'lucide-react';
import type { MedicalRecord } from '../types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { usePatientPortal } from '../context/PatientPortalContext';
import { downloadMedicalRecordAsset, extractAssetErrorMessage } from '../services/patientPortalApi';
import { patientCardHover, patientDialogContent } from '../styles';

export function RecordCard({ record }: { record: MedicalRecord }) {
  const { showToast } = usePatientPortal();
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    try {
      setDownloading(true);
      await downloadMedicalRecordAsset(record);
      showToast('Medical record downloaded');
    } catch (err) {
      showToast(extractAssetErrorMessage(err, 'Unable to download medical record file'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className={`p-5 ${patientCardHover}`}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center text-violet-600 shrink-0 shadow-xs">
              <FileText size={20} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                  #{record.id}
                </span>
                <span className="text-[11px] font-semibold text-violet-700 bg-violet-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                  <Calendar size={11} />
                  {record.visitDate}
                </span>
              </div>

              <h4 className="font-extrabold text-slate-900 text-base">{record.diagnosis}</h4>
              <p className="text-xs text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                <Stethoscope size={12} className="text-violet-500" />
                Attending: Dr. {record.doctor}
              </p>

              {record.treatment && (
                <p className="text-xs text-slate-600 mt-2 line-clamp-2 bg-slate-50 p-2.5 rounded-xl border border-slate-100 font-medium">
                  <strong className="text-slate-800">Treatment:</strong> {record.treatment}
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-2 shrink-0 self-start sm:self-center">
            <Button
              variant="outline"
              size="sm"
              className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs rounded-xl"
              onClick={() => setOpen(true)}
            >
              <Eye size={13} className="mr-1" /> View Full Record
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs rounded-xl font-semibold"
              disabled={downloading}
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
            <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="text-violet-600" size={18} />
              Visit Record — {record.id}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs sm:text-sm text-slate-700 mt-2">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2">
              <p><strong>Visit Date:</strong> {record.visitDate}</p>
              <p><strong>Attending Doctor:</strong> Dr. {record.doctor}</p>
              <p><strong>Diagnosis:</strong> {record.diagnosis}</p>
              <p><strong>Treatment:</strong> {record.treatment}</p>
              <p><strong>Prescription ID:</strong> {record.prescription}</p>
            </div>
            {record.notes && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">Clinical Notes</p>
                <ExpandableText text={record.notes} maxLength={60} />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
