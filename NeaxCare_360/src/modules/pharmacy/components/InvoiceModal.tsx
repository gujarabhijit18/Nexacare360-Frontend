import { Printer, Download, X } from 'lucide-react';
import type { InvoiceItem } from '../types';

interface InvoiceModalProps {
  open: boolean;
  patientName: string;
  items: InvoiceItem[];
  taxPercent: number;
  discountPercent: number;
  onClose: () => void;
}

export function InvoiceModal({ open, patientName, items, taxPercent, discountPercent, onClose }: InvoiceModalProps) {
  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const tax = (subtotal * taxPercent) / 100;
  const discount = (subtotal * discountPercent) / 100;
  const total = subtotal + tax - discount;

  const cleanPatientName = patientName.replace(/\s*\(?#\d+\)?/g, '').trim();

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-40" onClick={onClose} />
      <div className="fixed inset-0 m-auto h-fit max-h-[90vh] overflow-y-auto w-[92%] sm:w-[520px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">Invoice Preview</h3>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/5 text-slate-300">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 text-xs text-slate-300">
          <p>
            Patient: <span className="font-bold text-white">{cleanPatientName}</span>
          </p>
          <div className="rounded-xl border border-white/10 overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-black/20 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="py-2 px-3">Medicine</th>
                  <th className="py-2 px-3">Qty</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.medicineId} className="border-t border-white/10">
                    <td className="py-2 px-3">{item.medicineName}</td>
                    <td className="py-2 px-3">{item.quantity}</td>
                    <td className="py-2 px-3 text-right">Rs. {(item.unitPrice * item.quantity).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-1">
            <p>Subtotal: Rs. {subtotal.toFixed(2)}</p>
            <p>Tax ({taxPercent}%): Rs. {tax.toFixed(2)}</p>
            <p>Discount ({discountPercent}%): -Rs. {discount.toFixed(2)}</p>
            <p className="font-bold text-white">Final Amount: Rs. {total.toFixed(2)}</p>
          </div>
          <div className="flex gap-2 pt-2">
            <button className="flex-1 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2">
              <Printer size={14} /> Print Bill
            </button>
            <button className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 px-3 py-2 text-xs font-semibold flex items-center justify-center gap-2">
              <Download size={14} /> Download Bill
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
