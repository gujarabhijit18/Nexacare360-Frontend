import { Loader2 } from 'lucide-react';
import type { BillSummaryDetail } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';

interface BillSummaryModalProps {
  open: boolean;
  loading: boolean;
  bill: BillSummaryDetail | null;
  onClose: () => void;
}

export function BillSummaryModal({ open, loading, bill, onClose }: BillSummaryModalProps) {
  const additionalCharges = bill?.additionalCharges || [];
  const discountCharge = additionalCharges.find((c) => c.description.toLowerCase() === 'discount');
  const otherCharges = additionalCharges.filter(
    (c) => c.description.toLowerCase() !== 'tax' && c.description.toLowerCase() !== 'discount'
  );

  const cleanPatientName = bill ? bill.patientName.replace(/\s*\(?#\d+\)?/g, '').trim() : '';
  const gstRate = bill?.tax ?? 0;

  const hasItemsList = Boolean(bill?.itemsList && bill.itemsList.length > 0);
  const itemsSubtotal = hasItemsList
    ? bill!.itemsList!.reduce((sum, item) => sum + item.lineTotal, 0)
    : (bill?.consultationFee ?? 0);

  const gstAmount = bill ? (itemsSubtotal * gstRate) / 100 : 0;
  const discountAmount = bill?.discount || (discountCharge ? discountCharge.amount : 0);

  return (
    <Dialog open={open} onOpenChange={(val) => { if (!val) onClose(); }}>
      <DialogContent className="bg-[#0b0f19] border border-white/10 text-slate-200 sm:max-w-md p-6 max-h-[90vh] overflow-y-auto">
        <DialogHeader className="pb-2 border-b border-white/10">
          <DialogTitle className="text-sm font-bold text-white uppercase tracking-wider">
            Bill Summary {bill && `#${bill.billNumber || bill.billId}`}
          </DialogTitle>
        </DialogHeader>
        <div className="pt-2">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
            </div>
          ) : bill ? (
            <DetailViewBody onClose={onClose}>
              <DetailViewGrid>
                <DetailViewField label="Patient Name" value={cleanPatientName} fullWidth />
                <DetailViewField
                  label="Bill ID"
                  value={bill.billNumber || bill.billId}
                  variant="highlight"
                />
                <DetailViewField label="Appointment ID" value={bill.appointmentId} variant="mono" />
                <DetailViewField
                  label="Payment Status"
                  value={bill.paymentStatus}
                  variant="badge"
                  badgeActive={bill.paymentStatus === 'Paid'}
                />
                {bill.createdAt && (
                  <DetailViewField
                    label="Created At"
                    value={formatDetailDate(bill.createdAt)}
                    variant="mono"
                  />
                )}
              </DetailViewGrid>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 text-xs text-slate-700">
                <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Charges</p>
                {hasItemsList ? (
                  <div className="space-y-1.5">
                    {bill!.itemsList!.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center">
                        <span className="text-slate-800 capitalize font-medium">
                          {item.description}
                          {item.quantity > 1 && (
                            <span className="text-[10px] text-slate-500 font-mono ml-1">
                              ({item.quantity} × Rs. {item.unitPrice.toLocaleString()})
                            </span>
                          )}
                        </span>
                        <span className="text-slate-900 font-semibold font-mono">
                          Rs. {item.lineTotal.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex justify-between">
                    <span>Consultation Fee</span>
                    <span className="text-slate-900 font-semibold font-mono">Rs. {bill.consultationFee.toLocaleString()}</span>
                  </div>
                )}
                {otherCharges.length > 0 && !hasItemsList && (
                  <div className="space-y-1 pt-1 border-t border-slate-200">
                    <p className="text-[10px] uppercase text-slate-500 font-bold">Additional Charges</p>
                    {otherCharges.map((charge, idx) => (
                      <div key={idx} className="flex justify-between">
                        <span>{charge.description}</span>
                        <span className="text-slate-900 font-semibold font-mono">Rs. {charge.amount.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span>GST ({gstRate}%)</span>
                  <span className="text-slate-900 font-semibold font-mono">Rs. {gstAmount.toLocaleString()}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between pt-1 border-t border-slate-200">
                    <span>Discount</span>
                    <span className="text-emerald-600 font-semibold font-mono">-Rs. {Math.abs(discountAmount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-slate-200 font-bold text-slate-900">
                  <span>Total Amount</span>
                  <span className="font-mono">Rs. {bill.totalAmount.toLocaleString()}</span>
                </div>
              </div>

              {bill.notes && (
                <p className="text-slate-500 italic border-t border-slate-200 pt-2">{bill.notes}</p>
              )}
            </DetailViewBody>
          ) : (
            <p className="text-center text-slate-500 py-8">Bill details unavailable.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
