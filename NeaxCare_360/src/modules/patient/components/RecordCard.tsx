import { useState } from 'react';
import { ExpandableText } from '@/components/ui/expandable-text';
import { Eye, Download } from 'lucide-react';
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
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono text-neutral-400">{record.id}</span>
            <h4 className="font-bold text-neutral-900 mt-1">{record.diagnosis}</h4>
            <p className="text-xs text-neutral-500 mt-1">Dr. {record.doctor} · {record.visitDate}</p>
            <p className="text-xs text-neutral-500 mt-2 line-clamp-2">{record.treatment}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button variant="outline" size="sm" className="border-neutral-200 bg-white" onClick={() => setOpen(true)}><Eye size={12} /> View</Button>
            <Button variant="outline" size="sm" className="border-neutral-200 bg-white" disabled={downloading} onClick={handleDownload}>
              <Download size={12} /> {downloading ? 'Downloading...' : 'Download'}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={`${patientDialogContent} bg-white border-neutral-200 text-neutral-900`}>
          <DialogHeader><DialogTitle className="text-neutral-900">{record.id} — Medical Record</DialogTitle></DialogHeader>
          <div className="space-y-2 text-sm text-neutral-700">
            <p><strong>Visit Date:</strong> {record.visitDate}</p>
            <p><strong>Doctor:</strong> {record.doctor}</p>
            <p><strong>Diagnosis:</strong> {record.diagnosis}</p>
            <p><strong>Treatment:</strong> {record.treatment}</p>
            <p><strong>Prescription:</strong> {record.prescription}</p>
            <p><strong>Notes:</strong> <ExpandableText text={record.notes} maxLength={50} /></p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
