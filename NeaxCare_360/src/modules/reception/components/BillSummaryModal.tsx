import { CheckCircle2, Loader2, Send } from 'lucide-react';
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
}

export function BillSummaryModal({ open, loading, bill, onClose, onSendToBilling }: BillSummaryModalProps) {
  const additionalCharges = bill?.additionalCharges || [];
  const discountCharge = additionalCharges.find((c) => c.description.toLowerCase() === 'discount');
  const otherCharges = additionalCharges.filter(
    (c) => c.description.toLowerCase() !== 'tax' && c.description.toLowerCase() !== 'discount'
  );

  const cleanPatientName = bill ? bill.patientName.replace(/\s*\(?#\d+\)?/g, '').trim() : '';
  const gstRate = bill?.tax ?? 0;

  const discountAmount = bill?.discount || (discountCharge ? discountCharge.amount : 0);
  const consultationFee = bill?.consultationFee ?? 0;
  const rawTotal = bill?.totalAmount ?? 0;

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
      <DialogContent className="bg-white border border-slate-200 text-slate-900 sm:max-w-lg p-0 max-h-[90vh] flex flex-col overflow-hidden shadow-2xl rounded-2xl">
        {/* Pinned Fixed Header */}
        <DialogHeader className="px-6 py-4 border-b border-slate-150 bg-white shrink-0 sticky top-0 z-20 flex flex-row items-center justify-between">
          <DialogTitle className="text-sm font-bold text-slate-900 uppercase tracking-wider pr-8 truncate break-all">
            Bill Summary {bill && `#${bill.billNumber || bill.billId}`}
          </DialogTitle>
        </DialogHeader>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-4 space-y-4 bg-white">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            </div>
          ) : bill ? (
            <div className="space-y-4 text-xs text-slate-700">
              <DetailViewGrid className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 shadow-2xs">
                <DetailViewField
                  label="Patient Name"
                  value={<span className="text-slate-900 font-semibold text-sm break-words">{cleanPatientName}</span>}
                  fullWidth
                />
                <DetailViewField
                  label="Bill ID"
                  value={<span className="font-mono font-bold text-indigo-600 break-all">{bill.billNumber || bill.billId}</span>}
                />
                <DetailViewField
                  label="Appointment ID"
                  value={<span className="text-slate-800 font-mono font-semibold break-all">{bill.appointmentId}</span>}
                />
                <DetailViewField
                  label="Payment Status"
                  value={bill.paymentStatus}
                  variant="badge"
                  badgeActive={bill.paymentStatus === 'Paid'}
                />
                {bill.createdAt && (
                  <DetailViewField
                    label="Created At"
                    value={<span className="text-slate-700 font-mono text-xs break-words">{formatDetailDate(bill.createdAt)}</span>}
                  />
                )}
              </DetailViewGrid>

              <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-4 space-y-2.5 text-xs text-slate-700 overflow-x-hidden shadow-2xs">
                <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Charges</p>
                {hasItemsList ? (
                  <div className="space-y-1.5">
                    {displayItems.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center gap-2 min-w-0">
                        <span className="text-slate-800 capitalize font-medium break-words min-w-0 flex-1">
                          <ExpandableText text={item.description} maxLength={50} />
                          {item.quantity > 1 && (
                            <span className="text-[10px] text-slate-500 font-mono ml-1">
                              ({item.quantity} × Rs. {item.unitPrice.toLocaleString()})
                            </span>
                          )}
                        </span>
                        <span className="text-slate-900 font-semibold font-mono shrink-0">
                          Rs. {item.lineTotal.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-800 font-medium break-words min-w-0 flex-1">Consultation Fee</span>
                    <span className="text-slate-900 font-semibold font-mono shrink-0">Rs. {consultationFee.toLocaleString()}</span>
                  </div>
                )}
                {otherCharges.length > 0 && !hasItemsList && (
                  <div className="space-y-1 pt-1 border-t border-slate-200">
                    <p className="text-[10px] uppercase text-slate-500 font-bold">Additional Charges</p>
                    {otherCharges.map((charge, idx) => (
                      <div key={idx} className="flex justify-between items-center gap-2">
                        <span className="text-slate-800 font-medium break-words min-w-0 flex-1"><ExpandableText text={charge.description} maxLength={50} /></span>
                        <span className="text-slate-900 font-semibold font-mono shrink-0">Rs. {charge.amount.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
                {gstRate > 0 && gstAmount > 0 && (
                  <div className="flex justify-between items-center gap-2 pt-1 border-t border-slate-200">
                    <span className="text-slate-600 font-medium">GST ({gstRate}%)</span>
                    <span className="text-slate-900 font-semibold font-mono shrink-0">Rs. {Math.round(gstAmount).toLocaleString()}</span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div className="flex justify-between items-center gap-2 pt-1 border-t border-slate-200">
                    <span className="text-slate-600 font-medium">
                      Discount {bill?.discountPercent ? `(${bill.discountPercent}%)` : ''}
                    </span>
                    <span className="text-emerald-600 font-semibold font-mono shrink-0">-Rs. {Math.abs(discountAmount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between items-center gap-2 pt-2 border-t border-slate-200 font-bold text-slate-900 text-sm">
                  <span>Total Amount</span>
                  <span className="font-mono shrink-0 text-slate-900">Rs. {bill.totalAmount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center gap-2 pt-1 font-semibold text-xs text-emerald-700">
                  <span>Paid Amount {bill.paymentMode ? `(${bill.paymentMode})` : ''}</span>
                  <span className="font-mono shrink-0">Rs. {(bill.paidAmount ?? (bill.paymentStatus === 'Paid' ? bill.totalAmount : 0)).toLocaleString()}</span>
                </div>
                {Boolean(bill.refundAmount && bill.refundAmount > 0) && (
                  <div className="space-y-0.5 pt-1 border-t border-slate-200/60">
                    <div className="flex justify-between items-center gap-2 font-semibold text-xs text-rose-600">
                      <span>Refunded Amount {bill.refundMode ? `(${bill.refundMode})` : ''}</span>
                      <span className="font-mono shrink-0">-Rs. {bill.refundAmount!.toLocaleString()}</span>
                    </div>
                    {bill.refundReason && (
                      <p className="text-[10px] text-slate-500 italic">Reason: {bill.refundReason}</p>
                    )}
                  </div>
                )}
                <div className="flex justify-between items-center gap-2 pt-1 font-semibold text-xs text-amber-700">
                  <span>Balance Amount</span>
                  <span className="font-mono shrink-0">Rs. {(bill.balanceAmount ?? Math.max(0, bill.totalAmount - (bill.paidAmount ?? (bill.paymentStatus === 'Paid' ? bill.totalAmount : 0)))).toLocaleString()}</span>
                </div>
              </div>

              {bill.notes && (
                <p className="text-slate-500 italic border-t border-slate-200 pt-2 break-words text-xs"><ExpandableText text={bill.notes} maxLength={100} /></p>
              )}
            </div>
          ) : (
            <p className="text-center text-slate-500 py-8">Bill details unavailable.</p>
          )}
        </div>

        {/* Pinned Fixed Footer */}
        <div className="px-6 py-3.5 border-t border-slate-150 bg-white flex items-center justify-end shrink-0 sticky bottom-0 z-20">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-all cursor-pointer shadow-sm active:scale-95"
          >
            Close
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
