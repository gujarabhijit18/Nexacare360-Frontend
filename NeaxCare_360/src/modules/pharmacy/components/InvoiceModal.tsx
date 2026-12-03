import { Printer, Download } from 'lucide-react';
import type { InvoiceItem } from '../types';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetBody, SheetCloseButton } from '@/components/ui/sheet';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface InvoiceModalProps {
  open: boolean;
  patientName: string;
  items: InvoiceItem[];
  taxPercent: number;
  discountPercent: number;
  onClose: () => void;
  onDownload?: () => void;
  onPrint?: () => void;
}

export function InvoiceModal({ open, patientName, items, taxPercent, discountPercent, onClose, onDownload, onPrint }: InvoiceModalProps) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const tax = (subtotal * taxPercent) / 100;
  const discount = (subtotal * discountPercent) / 100;
  const total = subtotal + tax - discount;

  const cleanPatientName = patientName.replace(/\s*\(?#\d+\)?/g, '').trim();

  return (
    <Sheet open={open} onOpenChange={(val) => { if (!val) onClose(); }}>
      <SheetContent className="bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10">
        <SheetHeader className="border-neutral-200 dark:border-white/10">
          <SheetTitle className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">Invoice Preview</SheetTitle>
          <SheetCloseButton className="text-neutral-500 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/5" />
        </SheetHeader>
        <SheetBody>
          <div className="space-y-3 text-xs text-neutral-700 dark:text-neutral-300">
            <p>
              Patient: <span className="font-bold text-neutral-900 dark:text-white">{cleanPatientName}</span>
            </p>
            <div className="rounded-xl border border-neutral-200 dark:border-white/10 overflow-hidden">
              <div className="w-full overflow-x-auto min-w-0">
                <table className="w-full min-w-[420px] table-auto text-left">
                  <thead className="bg-neutral-50 dark:bg-white/5 text-[10px] uppercase text-neutral-600 dark:text-neutral-400">
                    <tr>
                      <th className="py-2 px-3">Medicine</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Unit Price</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Qty</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={`${item.medicineId || item.medicineName}-${idx}`} className="border-t border-neutral-200 dark:border-white/10">
                        <td className="py-2 px-3 text-neutral-900 dark:text-neutral-100 font-medium">{item.medicineName}</td>
                        <td className="py-2 px-3 text-right whitespace-nowrap font-mono">Rs. {Number(item.unitPrice || 0).toFixed(2)}</td>
                        <td className="py-2 px-3 text-center whitespace-nowrap font-mono">{item.quantity}</td>
                        <td className="py-2 px-3 text-right whitespace-nowrap font-mono font-semibold text-neutral-900 dark:text-white">Rs. {(Number(item.unitPrice || 0) * Number(item.quantity || 0)).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="space-y-1">
              <p>Subtotal: Rs. {subtotal.toFixed(2)}</p>
              <p>Tax ({taxPercent}%): Rs. {tax.toFixed(2)}</p>
              <p>Discount ({discountPercent}%): -Rs. {discount.toFixed(2)}</p>
              <p className="font-bold text-neutral-900 dark:text-white">Final Amount: Rs. {total.toFixed(2)}</p>
            </div>
            <div className="flex gap-2 pt-2">
              <button 
                type="button"
                onClick={onPrint}
                className="flex-1 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-colors cursor-pointer"
              >
                <Printer size={14} /> Print Bill
              </button>
              <button 
                type="button"
                onClick={onDownload}
                className="flex-1 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition-colors cursor-pointer"
              >
                <Download size={14} /> Download Bill
              </button>
            </div>
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
