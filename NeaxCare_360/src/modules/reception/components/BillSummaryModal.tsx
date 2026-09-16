import { Download, Loader2 } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import type { BillSummaryDetail } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';

interface BillSummaryModalProps {
  open: boolean;
  loading: boolean;
  bill: BillSummaryDetail | null;
  onClose: () => void;
  onSendToBilling?: (billId: string) => void;
  onDownloadInvoice?: (bill: BillSummaryDetail) => void;
}

function cleanItemDescription(desc: string): string {
  if (!desc) return '';
  let cleaned = String(desc).trim();
  if (/^consultation\s*fee/i.test(cleaned)) {
    cleaned = cleaned
      .replace(/\s*[-–—(]\s*(?:Dr\.?|Doctor)?\s*.*$/i, '')
      .replace(/\s*for\s*(?:Dr\.?|Doctor)?\s*.*$/i, '')
      .trim();
    return cleaned || 'Consultation Fee';
  }
  return cleaned;
}

export function BillSummaryModal({ open, loading, bill, onClose, onDownloadInvoice }: BillSummaryModalProps) {
  const additionalCharges = bill?.additionalCharges || [];
  const discountCharge = additionalCharges.find((c) => c.description.toLowerCase() === 'discount');
  const otherCharges = additionalCharges.filter(
    (c) => c.description.toLowerCase() !== 'tax' && c.description.toLowerCase() !== 'discount'
  );

  const cleanPatientName = bill ? (bill.patientName || 'Patient').replace(/\s*\(?#\d+\)?/g, '').trim() : '';
  const cleanPatientId = bill?.patientId
    ? String(bill.patientId).startsWith('P-')
      ? bill.patientId
      : `P-${bill.patientId}`
    : '—';

  const cleanAppointmentId = (() => {
    const rawAppt = bill?.appointmentId ? String(bill.appointmentId).trim() : '';
    if (rawAppt && rawAppt !== '—' && rawAppt !== 'null' && rawAppt !== 'undefined') {
      return rawAppt.replace(/^#+/, '').trim();
    }
    if (bill?.notes) {
      const match = String(bill.notes).match(/appointment\s*(?:id)?\s*[:#-]?\s*([a-zA-Z0-9_-]+)/i);
      if (match && match[1]) {
        return match[1].replace(/^#+/, '').trim();
      }
    }
    return '—';
  })();

  const displayNotes = (() => {
    if (!bill?.notes) return null;
    const raw = String(bill.notes).trim();
    if (!raw) return null;

    // If it's only the auto-generated fallback note without custom user notes
    if (/^(appointment\s*(?:id)?\s*[:#-]?\s*\w+|reception bill summary)$/i.test(raw)) {
      return null;
    }

    const clean = raw
      .replace(/\|\s*sent to billing department by reception/gi, '')
      .replace(/sent to billing department by reception/gi, '')
      .replace(/^[|;,\s-]+|[|;,\s-]+$/g, '')
      .trim();
    return clean || null;
  })();

  const gstRate = bill?.tax ?? 0;

  const discountAmount = bill?.discount || (discountCharge ? discountCharge.amount : 0);
  const consultationFee = bill?.consultationFee ?? 0;
  const rawTotal = bill?.totalAmount ?? 0;

  const rawPaid = bill?.paidAmount;
  const rawBalance = bill?.balanceAmount;

  const effectivePaidAmount = bill
    ? (bill.paymentStatus === 'Paid'
        ? (rawPaid !== undefined && rawPaid !== null && rawPaid > 0 ? rawPaid : rawTotal)
        : (rawPaid !== undefined && rawPaid !== null && rawPaid > 0 ? rawPaid : 0))
    : 0;

  const effectiveBalanceAmount = bill
    ? (bill.paymentStatus === 'Paid' || bill.paymentStatus === 'Cancelled'
        ? 0
        : (rawBalance !== undefined && rawBalance !== null
            ? Math.max(0, rawBalance)
            : Math.max(0, rawTotal - effectivePaidAmount)))
    : 0;

  // Filter out tax/discount items from itemsList and normalize consultation item totals
  const displayItems = (bill?.itemsList || [])
    .filter((i) => {
      const type = String(i.itemType || '').toLowerCase();
      const desc = String(i.description || '').toLowerCase();
      return type !== 'tax' && desc !== 'tax' && type !== 'discount' && desc !== 'discount';
    })
    .map((i) => {
      const type = String(i.itemType || '').toLowerCase();
      const desc = String(i.description || '').toLowerCase();
      let lTotal = i.lineTotal;
      let uPrice = i.unitPrice;

      if ((type === 'consultation' || desc.includes('consultation')) && consultationFee > 0) {
        if (lTotal !== consultationFee && gstRate > 0 && Math.abs(lTotal - (consultationFee + (consultationFee * gstRate) / 100)) <= 2) {
          lTotal = consultationFee;
          uPrice = consultationFee / (i.quantity || 1);
        } else if (lTotal !== consultationFee && bill?.itemsList?.length === 1) {
          lTotal = consultationFee;
          uPrice = consultationFee / (i.quantity || 1);
        }
      }
      return { ...i, lineTotal: lTotal, unitPrice: uPrice };
    });

  const hasItemsList = displayItems.length > 0;

  const itemsSubtotal = hasItemsList
    ? displayItems.reduce((sum, item) => sum + item.lineTotal, 0)
    : consultationFee;

  const gstAmount = bill && gstRate > 0 ? (itemsSubtotal * gstRate) / 100 : 0;

  return (
    <Dialog open={open} onOpenChange={(val) => { if (!val) onClose(); }}>
      <DialogContent className="bg-white border border-neutral-200 text-neutral-900 sm:max-w-lg p-0 max-h-[90vh] flex flex-col overflow-hidden shadow-2xl rounded-2xl">
        {/* Pinned Fixed Header */}
        <DialogHeader className="px-6 py-4 border-b border-neutral-150 bg-white shrink-0 sticky top-0 z-20 flex flex-row items-center justify-between">
          <DialogTitle className="text-sm font-bold text-neutral-900 uppercase tracking-wider pr-8 truncate">
            Bill Summary
          </DialogTitle>
        </DialogHeader>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-4 space-y-4 bg-white">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            </div>
          ) : bill ? (
            <div className="space-y-4 text-xs text-neutral-700">
              <DetailViewGrid className="bg-neutral-50 border border-neutral-200/80 rounded-xl p-4 shadow-2xs">
                <DetailViewField
                  label="Patient Name"
                  value={<span className="text-neutral-900 font-semibold text-sm break-words">{cleanPatientName}</span>}
                />
                <DetailViewField
                  label="Patient ID"
                  value={<span className="font-mono font-semibold text-neutral-800 break-all">{cleanPatientId}</span>}
                />
                <DetailViewField
                  label="Bill ID"
                  value={<span className="font-mono font-bold text-neutral-800 break-all">{bill.id != null ? `#${bill.id}` : (bill.billId && /^\d+$/.test(bill.billId) ? `#${bill.billId}` : (bill.billNumber || bill.billId))}</span>}
                />
                {bill.billNumber && (bill.id == null || bill.billNumber !== String(bill.id)) && (
                  <DetailViewField
                    label="Bill Number"
                    value={<span className="font-mono font-semibold text-neutral-800 break-all">{bill.billNumber}</span>}
                  />
                )}
                <DetailViewField
                  label="Appointment ID"
                  value={<span className="text-neutral-800 font-mono font-semibold break-all">{cleanAppointmentId}</span>}
                />
                <DetailViewField
                  label="Payment Status"
                  value={
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        String(bill.paymentStatus).toLowerCase() === 'paid'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                          : String(bill.paymentStatus).toLowerCase() === 'partial'
                          ? 'bg-amber-50 border-amber-200 text-amber-600'
                          : 'bg-rose-50 border-rose-200 text-rose-600'
                      }`}
                    >
                      {bill.paymentStatus}
                    </span>
                  }
                />
                <DetailViewField
                  label="Due Date"
                  value={<span className="text-rose-600 font-mono font-bold text-xs break-words">{bill.dueDate ? formatDetailDate(bill.dueDate) : '—'}</span>}
                />
                <DetailViewField
                  label="Created At"
                  value={<span className="text-neutral-700 font-mono text-xs break-words">{bill.createdAt ? formatDetailDate(bill.createdAt) : '—'}</span>}
                />
                <DetailViewField
                  label="Payment Mode"
                  value={<span className="text-neutral-800 font-semibold text-xs">{bill.paymentMode || 'Cash'}</span>}
                />
              </DetailViewGrid>

              {/* Bill Details Table */}
<<<<<<< HEAD
              <div className="rounded-xl border border-slate-200 bg-slate-50/90 overflow-hidden shadow-2xs">
                <div className="bg-slate-100/90 px-4 py-2.5 border-b border-slate-200 flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Bill Details</span>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Component & Amount</span>
=======
              <div className="rounded-xl border border-neutral-200 bg-neutral-50/90 overflow-hidden shadow-2xs">
                <div className="bg-neutral-100/90 px-4 py-2.5 border-b border-neutral-200">
                  <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider">Bill Details</span>
>>>>>>> ff0cd95c37395305a1d369a1e78144e9cd3f3e56
                </div>
                <table className="w-full text-left text-xs border-collapse table-fixed">
                  <thead>
<<<<<<< HEAD
                    <tr className="border-b border-slate-200 bg-white/80 text-[11px] text-slate-600 uppercase tracking-wider font-bold">
                      <th className="w-7/12 px-4 py-2 text-left">Component</th>
                      <th className="w-5/12 px-4 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 bg-white text-xs">
                    {hasItemsList ? (
                      displayItems.map((item, idx) => {
                        const cleanDesc = cleanItemDescription(item.description);
                        return (
                          <tr key={idx} className="hover:bg-slate-50/60">
                            <td className="w-7/12 px-4 py-2.5 font-medium text-slate-800 truncate" title={cleanDesc}>
                              {cleanDesc} {item.quantity > 1 ? `(x${item.quantity})` : ''}
                            </td>
                            <td className="w-5/12 px-4 py-2.5 font-mono font-semibold text-right text-slate-900 whitespace-nowrap">
                              Rs. {Number(item.lineTotal || 0).toLocaleString()}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td className="w-7/12 px-4 py-2.5 font-medium text-slate-800">Consultation Fee</td>
                        <td className="w-5/12 px-4 py-2.5 font-mono font-semibold text-right text-slate-900 whitespace-nowrap">
                          Rs. {consultationFee.toLocaleString()}
                        </td>
                      </tr>
                    )}

                    {hasItemsList && consultationFee > 0 && !displayItems.some((i) => String(i.description).toLowerCase().includes('consultation')) && (
                      <tr>
                        <td className="w-7/12 px-4 py-2.5 font-medium text-slate-800">Consultation Fee</td>
                        <td className="w-5/12 px-4 py-2.5 font-mono font-semibold text-right text-slate-900 whitespace-nowrap">
                          Rs. {consultationFee.toLocaleString()}
                        </td>
                      </tr>
                    )}

                    <tr>
                      <td className="w-7/12 px-4 py-2.5 font-medium text-emerald-700">
                        Discount {bill?.discountPercent ? `(${bill.discountPercent}%)` : (discountAmount > 0 ? '' : '(0%)')}
=======
                    <tr className="border-b border-neutral-200 bg-white/60 text-xs text-neutral-600 uppercase tracking-wider font-bold">
                      <th className="px-4 py-2.5">Component</th>
                      <th className="px-4 py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/70 bg-white text-xs">
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-neutral-800">Consultation Fee</td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-right text-neutral-900">Rs. {consultationFee.toLocaleString()}</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-medium text-emerald-700">
                        Discount {bill?.discountPercent ? `(${bill.discountPercent}%)` : '(0%)'}
>>>>>>> ff0cd95c37395305a1d369a1e78144e9cd3f3e56
                      </td>
                      <td className="w-5/12 px-4 py-2.5 font-mono font-bold text-right text-emerald-600 whitespace-nowrap">
                        {discountAmount > 0 ? `-Rs. ${Math.abs(discountAmount).toLocaleString()}` : 'Rs. 0'}
                      </td>
                    </tr>
                    <tr>
<<<<<<< HEAD
                      <td className="w-7/12 px-4 py-2.5 font-medium text-slate-800">
                        GST / Tax {gstRate > 0 ? `(${gstRate}%)` : '(0%)'}
                      </td>
                      <td className="w-5/12 px-4 py-2.5 font-mono font-semibold text-right text-slate-900 whitespace-nowrap">
                        {gstAmount > 0 ? `+Rs. ${Math.round(gstAmount).toLocaleString()}` : 'Rs. 0'}
                      </td>
                    </tr>
                    <tr className="bg-slate-100/90 font-bold border-t-2 border-slate-300">
                      <td className="w-7/12 px-4 py-2.5 text-slate-900 uppercase text-xs tracking-wider font-extrabold">Grand Total</td>
                      <td className="w-5/12 px-4 py-2.5 font-mono text-right text-sm text-slate-900 font-extrabold whitespace-nowrap">
                        Rs. {rawTotal.toLocaleString()}
                      </td>
=======
                      <td className="px-4 py-2.5 font-medium text-neutral-800">
                        GST {gstRate > 0 ? `(${gstRate}%)` : '(0%)'}
                      </td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-right text-neutral-900">
                        {gstAmount > 0 ? `+Rs. ${Math.round(gstAmount).toLocaleString()}` : 'Rs. 0'}
                      </td>
                    </tr>
                    <tr className="bg-neutral-100/80 font-bold border-t-2 border-neutral-300">
                      <td className="px-4 py-2.5 text-neutral-900 uppercase text-xs tracking-wider font-bold">Grand Total</td>
                      <td className="px-4 py-2.5 font-mono text-right text-sm text-neutral-900 font-bold">Rs. {rawTotal.toLocaleString()}</td>
>>>>>>> ff0cd95c37395305a1d369a1e78144e9cd3f3e56
                    </tr>
                  </tbody>
                </table>

                {/* Paid and Balance Footer */}
                <div className="p-3.5 bg-neutral-50 border-t border-neutral-200 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-emerald-700 font-semibold">
                    <span>Paid Amount {bill.paymentMode ? `(${bill.paymentMode})` : ''}</span>
                    <span className="font-mono font-bold text-emerald-600">Rs. {effectivePaidAmount.toLocaleString()}</span>
                  </div>
                  {Boolean(bill.refundAmount && bill.refundAmount > 0) && (
                    <div className="space-y-0.5">
                      <div className="flex justify-between items-center text-rose-600 font-semibold">
                        <span>Refunded Amount {bill.refundMode ? `(${bill.refundMode})` : ''}</span>
                        <span className="font-mono font-bold">-Rs. {bill.refundAmount!.toLocaleString()}</span>
                      </div>
                      {bill.refundReason && (
                        <p className="text-[10px] text-neutral-500 italic">Reason: {bill.refundReason}</p>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between items-center text-rose-600 font-semibold pt-1 border-t border-neutral-200/80">
                    <span>Balance Amount</span>
                    <span className="font-mono font-bold text-rose-600">Rs. {effectiveBalanceAmount.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {displayNotes && (
                <div className="rounded-xl border border-neutral-200 bg-neutral-50/90 p-3.5 space-y-1 shadow-2xs">
                  <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">
                    Notes
                  </span>
                  <div className="text-neutral-700 text-xs break-words">
                    <ExpandableText text={displayNotes} maxLength={150} />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-neutral-500 py-8">Bill details unavailable.</p>
          )}
        </div>

        {/* Pinned Fixed Footer */}
        <div className="px-6 py-3.5 border-t border-neutral-150 bg-white flex items-center justify-between shrink-0 sticky bottom-0 z-20">
          <div className="flex items-center gap-2">
            {bill && onDownloadInvoice && (
              <button
                type="button"
                onClick={() => onDownloadInvoice(bill)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <Download size={14} />
                <span>Download Invoice</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs transition-all cursor-pointer shadow-sm active:scale-95"
          >
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
