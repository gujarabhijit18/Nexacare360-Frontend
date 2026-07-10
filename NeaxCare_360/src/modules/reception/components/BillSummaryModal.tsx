import { Loader2 } from 'lucide-react';
import type { BillSummaryDetail } from '../types';
import { StatusBadge } from '@/modules/pharmacy/components/StatusBadge';

interface BillSummaryModalProps {
  open: boolean;
  loading: boolean;
  bill: BillSummaryDetail | null;
  onClose: () => void;
}

export function BillSummaryModal({ open, loading, bill, onClose }: BillSummaryModalProps) {
  if (!open) return null;

  const additionalCharges = bill?.additionalCharges || [];
  const taxCharge = additionalCharges.find((c) => c.description.toLowerCase() === 'tax');
  const discountCharge = additionalCharges.find((c) => c.description.toLowerCase() === 'discount');
  const otherCharges = additionalCharges.filter(
    (c) => c.description.toLowerCase() !== 'tax' && c.description.toLowerCase() !== 'discount'
  );

  const cleanPatientName = bill ? bill.patientName.replace(/\s*\(?#\d+\)?/g, '').trim() : '';
  const gstRate = bill?.tax ?? 0;
  const taxAmount = bill ? (bill.consultationFee * gstRate) / 100 : (taxCharge ? taxCharge.amount : 0);
  const discountAmount = bill?.discount || (discountCharge ? discountCharge.amount : 0);

  return (
    <>
      <div className="fixed inset-0 bg-black/60 z-40" onClick={onClose} />
      <div className="fixed inset-0 m-auto h-fit max-h-[90vh] overflow-y-auto w-[92%] sm:w-[520px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            Bill Summary {bill && `#${bill.billNumber || bill.billId}`}
          </h3>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-white/5 text-slate-300 text-xs">
            Close
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
          </div>
        ) : bill ? (
          <div className="space-y-4 text-xs text-slate-300">
            <div className="rounded-xl border border-white/10 p-3 space-y-2">
              <p className="text-[10px] uppercase font-bold text-slate-500">Patient Information</p>
              <p>
                Name: <span className="font-bold text-white">{cleanPatientName}</span>
              </p>
            </div>

            <div className="rounded-xl border border-white/10 p-3 space-y-2">
              <p className="text-[10px] uppercase font-bold text-slate-500">Appointment Information</p>
              <p>
                Appointment ID:{' '}
                <span className="text-white">{bill.appointmentId ?? 'N/A'}</span>
              </p>
            </div>

            <div className="rounded-xl border border-white/10 p-3 space-y-2">
              <p className="text-[10px] uppercase font-bold text-slate-500">Charges</p>
              <div className="flex justify-between">
                <span>Consultation Fee</span>
                <span className="text-white font-semibold">Rs. {bill.consultationFee.toLocaleString()}</span>
              </div>
              {otherCharges.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-white/10">
                  <p className="text-[10px] uppercase text-slate-500 font-bold">Additional Charges</p>
                  {otherCharges.map((charge, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>{charge.description}</span>
                      <span className="text-white font-semibold">Rs. {charge.amount.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex justify-between pt-1 border-t border-white/10">
                <span>Tax ({gstRate}%)</span>
                <span className="text-white font-semibold">Rs. {taxAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-white/10">
                <span>Discount</span>
                <span className="text-emerald-400 font-semibold">-Rs. {Math.abs(discountAmount).toLocaleString()}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-white/10 font-bold text-white">
                <span>Total Amount</span>
                <span>Rs. {bill.totalAmount.toLocaleString()}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span>Payment Status</span>
              <StatusBadge status={bill.paymentStatus} />
            </div>

            {bill.notes && (
              <p className="text-slate-400 italic border-t border-white/10 pt-2">{bill.notes}</p>
            )}
          </div>
        ) : (
          <p className="text-center text-slate-500 py-8">Bill details unavailable.</p>
        )}
      </div>
    </>
  );
}
