import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Printer, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { BillDocument } from './BillDocument';
import { buildBillPrintModel, type BillPrintModel, type HospitalPrintProfile } from './billPrintModel';
import { downloadBillPdf } from './downloadBillPdf';
import { loadHospitalPrintProfile } from './loadHospitalProfile';
import { PAPER_SIZE_OPTIONS, readStoredPaperSize, storePaperSize, type PaperSizeId } from './paperSizes';
import { printBillDocument } from './printBillDocument';
import { APP_PRINT_GUARD_CSS } from './printCss';

export interface BillPreviewSource {
  bill: unknown;
  patient?: unknown;
  appointment?: unknown;
}

interface BillPreviewDialogProps {
  source: BillPreviewSource | null;
  onClose: () => void;
  onNotify: (message: string, tone: 'success' | 'error') => void;
  resolveServerPdf?: (model: BillPrintModel) => Promise<Blob | null>;
}

export function BillPreviewDialog({ source, onClose, onNotify, resolveServerPdf }: BillPreviewDialogProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [paperId, setPaperId] = useState<PaperSizeId>(() => readStoredPaperSize().id);
  const [hospital, setHospital] = useState<HospitalPrintProfile | null>(null);
  const [hospitalLoading, setHospitalLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const paper = PAPER_SIZE_OPTIONS.find((option) => option.id === paperId) ?? PAPER_SIZE_OPTIONS[3];

  useEffect(() => {
    if (!source) return;
    let active = true;
    setHospitalLoading(true);
    loadHospitalPrintProfile()
      .then((profile) => {
        if (active) setHospital(profile);
      })
      .catch(() => {
        if (active) setHospital(null);
      })
      .finally(() => {
        if (active) setHospitalLoading(false);
      });
    return () => {
      active = false;
    };
  }, [source]);

  const model = useMemo(() => {
    if (!source) return null;
    return buildBillPrintModel({
      bill: source.bill,
      patient: source.patient,
      appointment: source.appointment,
      hospital,
    });
  }, [source, hospital]);

  const handlePaperChange = (id: PaperSizeId) => {
    setPaperId(id);
    storePaperSize(id);
  };

  const handlePrint = () => {
    if (!printRef.current || !model) return;
    if (model.items.length === 0) {
      onNotify('This invoice has no billing items to print.', 'error');
      return;
    }
    setPrinting(true);
    try {
      printBillDocument(printRef.current, paper);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The print dialog could not be opened.';
      onNotify(`${message} The invoice is saved and can be reprinted.`, 'error');
    } finally {
      window.setTimeout(() => setPrinting(false), 400);
    }
  };

  const handleDownload = async () => {
    if (!model) return;
    if (model.items.length === 0) {
      onNotify('This invoice has no billing items to download.', 'error');
      return;
    }
    setDownloading(true);
    try {
      let serverPdf: Blob | null = null;
      if (resolveServerPdf) {
        try {
          serverPdf = await resolveServerPdf(model);
        } catch {
          serverPdf = null;
        }
      }
      await downloadBillPdf({ model, paper, serverPdf });
      onNotify(`Invoice ${model.invoiceNumber} downloaded.`, 'success');
    } catch (error) {
      console.error(error);
      onNotify('The invoice PDF could not be created. The saved invoice was not changed.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={Boolean(source)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="w-[min(960px,calc(100vw-1rem))] max-w-none gap-0 overflow-hidden bg-neutral-100 p-0 dark:bg-neutral-950">
        <style>{`${APP_PRINT_GUARD_CSS}
          @media print {
            @page { size: ${paper.pageSize}; margin: ${paper.marginMm}mm; }
          }`}</style>
        <div className="bill-preview-chrome flex flex-col gap-3 border-b border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 pr-8">
            <DialogTitle className="text-base text-neutral-900 dark:text-neutral-100">Bill preview</DialogTitle>
            <p className="mt-0.5 text-[11px] leading-snug text-neutral-500">
              Review the saved invoice, then print it on any printer installed on this computer. The print dialog is where the printer and paper size are chosen.
            </p>
          </div>
          <label className="flex shrink-0 items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
            Paper
            <select
              value={paper.id}
              onChange={(event) => handlePaperChange(event.target.value as PaperSizeId)}
              className="rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs font-medium normal-case tracking-normal text-neutral-800 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-100"
            >
              {PAPER_SIZE_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="max-h-[min(68vh,720px)] overflow-auto px-3 py-4 sm:px-6">
          {hospitalLoading && !hospital?.name && (
            <p className="bill-preview-chrome mb-2 flex items-center justify-center gap-2 text-[11px] text-neutral-500">
              <Loader2 size={12} className="animate-spin" /> Loading hospital details
            </p>
          )}
          {model && (
            <div
              ref={printRef}
              className="bill-print-root mx-auto bg-white px-3 py-4 text-neutral-900 shadow-sm sm:px-5"
              style={{ width: '100%', maxWidth: `${paper.previewWidthMm}mm` }}
            >
              <BillDocument model={model} paper={paper} />
            </div>
          )}
        </div>

        <div className="bill-preview-chrome flex flex-col-reverse gap-2 border-t border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 px-4 py-2 text-xs font-bold text-neutral-700 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            <X size={14} /> Close
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading || !model}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 px-4 py-2 text-xs font-bold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Download PDF
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={printing || !model}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {printing ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
            Print Bill
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
