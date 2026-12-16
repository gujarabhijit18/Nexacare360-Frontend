import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Printer, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { BillDocument } from './BillDocument';
import { buildBillPrintModel, type BillPrintModel, type HospitalPrintProfile } from './billPrintModel';
import { downloadBillPdf } from './downloadBillPdf';
import { enrichBillPreviewSource } from './enrichBillSource';
import { loadHospitalPrintProfile } from './loadHospitalProfile';
import { PAPER_SIZE_OPTIONS, readStoredPaperSize, storePaperSize, type PaperSizeId } from './paperSizes';
import { printBillDocument } from './printBillDocument';
import { APP_PRINT_GUARD_CSS, buildBillPreviewCss } from './printCss';

export interface BillPreviewSource {
  bill: unknown;
  patient?: unknown;
  appointment?: unknown;
  doctor?: unknown;
}

interface BillPreviewDialogProps {
  source: BillPreviewSource | null;
  onClose: () => void;
  onNotify: (message: string, tone: 'success' | 'error') => void;
  resolveServerPdf?: (model: BillPrintModel) => Promise<Blob | null>;
}

export function BillPreviewDialog({ source, onClose, onNotify }: BillPreviewDialogProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [paperId, setPaperId] = useState<PaperSizeId>(() => readStoredPaperSize().id);
  const [hospital, setHospital] = useState<HospitalPrintProfile | null>(null);
  const [enrichedState, setEnrichedState] = useState<{
    forSource: BillPreviewSource;
    value: BillPreviewSource;
  } | null>(null);
  const [loadedSource, setLoadedSource] = useState<BillPreviewSource | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const paper = PAPER_SIZE_OPTIONS.find((option) => option.id === paperId) ?? PAPER_SIZE_OPTIONS[3];

  useEffect(() => {
    if (!source) return;
    let active = true;
    Promise.all([
      loadHospitalPrintProfile().catch(() => null),
      enrichBillPreviewSource(source).catch(() => source),
    ])
      .then(([profile, enriched]) => {
        if (!active) return;
        if (profile) setHospital(profile);
        if (enriched) setEnrichedState({ forSource: source, value: enriched });
      })
      .finally(() => {
        if (active) setLoadedSource(source);
      });
    return () => {
      active = false;
    };
  }, [source]);

  const loadingDetails = Boolean(source) && loadedSource !== source;
  const effectiveSource =
    source && enrichedState?.forSource === source ? enrichedState.value : source;

  const model = useMemo(() => {
    if (!effectiveSource) return null;
    return buildBillPrintModel({
      bill: effectiveSource.bill,
      patient: effectiveSource.patient,
      appointment: effectiveSource.appointment,
      doctor: effectiveSource.doctor,
      hospital,
    });
  }, [effectiveSource, hospital]);

  const previewCss = useMemo(() => buildBillPreviewCss(paper), [paper]);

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
      await downloadBillPdf({ model, paper });
      onNotify(`Invoice ${model.invoiceNumber} (${paper.label}) downloaded.`, 'success');
    } catch (error) {
      console.error(error);
      onNotify('The invoice PDF could not be created. The saved invoice was not changed.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={Boolean(source)} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="w-[min(980px,calc(100vw-1rem))] max-w-none gap-0 overflow-hidden bg-neutral-100 p-0 dark:bg-neutral-950">
        <style>{`${previewCss}
          ${APP_PRINT_GUARD_CSS}
          @media print {
            @page { size: ${paper.pageSize}; margin: ${paper.marginMm}mm; }
          }`}</style>
        <div className="bill-preview-chrome flex flex-col gap-3 border-b border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 pr-8">
            <DialogTitle className="text-base text-neutral-900 dark:text-neutral-100">Bill preview</DialogTitle>
            <p className="mt-0.5 text-[11px] leading-snug text-neutral-500">
              {paper.id === 'system'
                ? 'Using your browser and OS printer default paper configuration. Choose a specific paper size for exact thermal or sheet PDFs.'
                : `Formatted for ${paper.label} (${paper.dimensionLabel}). Preview, Download PDF, and Print use this exact layout.`}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="rounded-md bg-neutral-100 px-2 py-1 text-[10px] font-medium text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
              {paper.dimensionLabel}
            </span>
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
        </div>

        <div className="max-h-[min(70vh,760px)] overflow-auto px-3 py-4 sm:px-6">
          {loadingDetails && (
            <p className="bill-preview-chrome mb-2 flex items-center justify-center gap-2 text-[11px] text-neutral-500">
              <Loader2 size={12} className="animate-spin" /> Loading invoice details
            </p>
          )}
          {model && (
            <div
              ref={printRef}
              className="bill-print-root mx-auto bg-white text-neutral-900 shadow-sm ring-1 ring-neutral-200/80"
              style={{
                width: `${paper.previewWidthMm}mm`,
                minWidth: `${paper.previewWidthMm}mm`,
                padding: `${paper.marginMm}mm`,
              }}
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
