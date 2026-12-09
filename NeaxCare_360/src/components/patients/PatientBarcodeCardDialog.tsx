import { useState } from 'react';
import { Download, Loader2, Printer } from 'lucide-react';
import type { Patient } from '@/api/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PatientBarcodeCard } from '@/components/patients/PatientBarcodeCard';
import { showApiError } from '@/utils/showApiError';
import { DEFAULT_HOSPITAL_NAME, encodePatientBarcodeValue } from '@/utils/patientBarcode';
import { downloadPatientBarcodeCardPdf, printPatientBarcodeCard } from '@/utils/patientBarcodePdf';

interface PatientBarcodeCardDialogProps {
  open: boolean;
  patient: Patient | null;
  hospitalName?: string;
  title?: string;
  description?: string;
  onOpenChange: (open: boolean) => void;
}

export function PatientBarcodeCardDialog({
  open,
  patient,
  hospitalName = DEFAULT_HOSPITAL_NAME,
  title = 'Patient barcode card',
  description,
  onOpenChange,
}: PatientBarcodeCardDialogProps) {
  const [busy, setBusy] = useState<'print' | 'pdf' | null>(null);
  const encoded = patient ? encodePatientBarcodeValue(patient) : '';

  const handlePrint = () => {
    if (!patient) return;
    setBusy('print');
    try {
      printPatientBarcodeCard(patient, hospitalName);
    } catch (error) {
      showApiError(error);
    } finally {
      setBusy(null);
    }
  };

  const handleDownload = async () => {
    if (!patient) return;
    setBusy('pdf');
    try {
      await downloadPatientBarcodeCardPdf(patient, hospitalName);
    } catch (error) {
      showApiError(error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(100%,42rem)] max-w-[calc(100vw-1.5rem)] dark:bg-slate-900 dark:border-white/10">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-neutral-900 dark:text-white pr-6">
            {title}
          </DialogTitle>
          {description && (
            <p className="text-sm text-neutral-600 dark:text-neutral-300">{description}</p>
          )}
        </DialogHeader>

        {patient && encoded ? (
          <PatientBarcodeCard patient={patient} hospitalName={hospitalName} />
        ) : (
          <p className="text-sm text-rose-600">
            A Patient ID was not returned, so a barcode cannot be generated for this record.
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <Button
            variant="outline"
            disabled={busy !== null}
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            Close
          </Button>
          <Button
            variant="outline"
            disabled={!encoded || busy !== null}
            onClick={handlePrint}
            className="w-full sm:w-auto border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300"
          >
            {busy === 'print' ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
            Print barcode card
          </Button>
          <Button
            disabled={!encoded || busy !== null}
            onClick={handleDownload}
            className="bg-cyan-600 hover:bg-cyan-700 text-white w-full sm:w-auto"
          >
            {busy === 'pdf' ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Download PDF
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
