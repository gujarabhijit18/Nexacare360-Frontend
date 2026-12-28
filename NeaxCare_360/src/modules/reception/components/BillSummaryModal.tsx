import { useTranslation } from 'react-i18next';
import { Ban, CreditCard, Download, Loader2, RotateCcw } from 'lucide-react';
import { ExpandableText } from '@/components/ui/expandable-text';
import type { BillSummaryDetail } from '../types';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface BillSummaryModalProps {
  open: boolean;
  loading: boolean;
  bill: BillSummaryDetail | null;
  onClose: () => void;
  onSendToBilling?: (billId: string) => void;
  onDownloadInvoice?: (bill: BillSummaryDetail) => void;
  onCollectPayment?: (bill: BillSummaryDetail) => void;
  onProcessRefund?: (bill: BillSummaryDetail) => void;
  onCancelBill?: (bill: BillSummaryDetail) => void;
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

function isPharmacyOrMedicineItem(itemType?: string, description?: string): boolean {
  const t = String(itemType || '').toLowerCase().trim();
  const d = String(description || '').toLowerCase().trim();
  return (
    t === 'pharmacy' ||
    t === 'pharmacy_item' ||
    t === 'medicine' ||
    t === 'drug' ||
    t === 'medication' ||
    t === 'prescription' ||
    t === 'dispense' ||
    t === 'pharmacy_sale' ||
    d === 'medicine' ||
    d.includes('medicine') ||
    d.includes('prescription') ||
    d.includes('medication') ||
    d.includes('tablet') ||
    d.includes('capsule') ||
    d.includes('syrup') ||
    d.includes('injection') ||
    d.includes('pharma') ||
    d.includes('ointment') ||
    d.includes('drops') ||
    d.includes('dosage') ||
    d.includes('dispensed')
  );
}

export function BillSummaryModal({
  open,
  loading,
  bill,
  onClose,
  onDownloadInvoice,
  onCollectPayment,
  onProcessRefund,
  onCancelBill,
}: BillSummaryModalProps) {
  const { t } = useTranslation();
  const additionalCharges = bill?.additionalCharges || [];
  const discountCharge = additionalCharges.find((c) => c.description.toLowerCase() === 'discount');
  const otherCharges = additionalCharges.filter(
    (c) =>
      c.description.toLowerCase() !== 'tax' &&
      c.description.toLowerCase() !== 'discount' &&
      !isPharmacyOrMedicineItem((c as any).type || (c as any).itemType, c.description)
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

  // Filter out tax/discount/pharmacy items from itemsList and normalize consultation item totals
  const displayItems = (bill?.itemsList || [])
    .filter((i) => {
      const type = String(i.itemType || '').toLowerCase();
      const desc = String(i.description || '').toLowerCase();
      if (type === 'tax' || desc === 'tax' || type === 'discount' || desc === 'discount') return false;
      if (isPharmacyOrMedicineItem(type, desc)) return false;
      return true;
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

  const billStatusLower = String(bill?.paymentStatus || '').toLowerCase().trim();
  const isBillCancelled = billStatusLower === 'cancelled' || billStatusLower === 'canceled' || billStatusLower === 'void' || billStatusLower === 'voided';
  const existingRefundAmt = Number(bill?.refundAmount || 0);
  const isBillRefunded = billStatusLower === 'refunded' || (existingRefundAmt > 0 && effectivePaidAmount > 0 && existingRefundAmt >= effectivePaidAmount);
  const canCollectPayment = Boolean(bill && effectiveBalanceAmount > 0 && billStatusLower !== 'paid' && !isBillCancelled && !isBillRefunded);
  const canProcessRefund = Boolean(bill && effectivePaidAmount > 0 && !isBillCancelled && !isBillRefunded);
  const canCancelBill = Boolean(bill && billStatusLower !== 'paid' && !isBillCancelled && !isBillRefunded);

  return (
    <Dialog open={open} onOpenChange={(val) => { if (!val) onClose(); }}>
      <DialogContent className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-neutral-100 sm:max-w-lg p-0 max-h-[90vh] flex flex-col overflow-hidden shadow-2xl rounded-2xl">
        {/* Pinned Fixed Header */}
        <DialogHeader className="px-6 py-4 border-b border-neutral-100 dark:border-white/10 bg-white dark:bg-[#0b0f19] shrink-0 sticky top-0 z-20 flex flex-row items-center justify-between">
          <DialogTitle className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider pr-8 truncate">
            {t('receptionBilling.modals.summaryTitle', 'Bill Summary')}
          </DialogTitle>
        </DialogHeader>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 py-4 space-y-4 bg-white dark:bg-[#0b0f19]">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600 dark:text-indigo-400" />
            </div>
          ) : bill ? (
            <div className="space-y-4 text-xs text-neutral-700 dark:text-neutral-300">
              <DetailViewGrid className="bg-neutral-50 dark:bg-slate-900/60 border border-neutral-200/80 dark:border-white/10 rounded-xl p-4 shadow-2xs">
                <DetailViewField
                  label={t('receptionBilling.table.patientName', 'Patient Name')}
                  value={<span className="text-neutral-900 dark:text-white font-semibold text-sm break-words">{cleanPatientName}</span>}
                />
                <DetailViewField
                  label={t('billingPage.details.patientId', 'Patient ID')}
                  value={<span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200 break-all">{cleanPatientId}</span>}
                />
                <DetailViewField
                  label={t('receptionBilling.table.billId', 'Bill ID')}
                  value={<span className="font-mono font-bold text-neutral-800 dark:text-neutral-200 break-all">{bill.id != null ? `#${bill.id}` : (bill.billId && /^\d+$/.test(bill.billId) ? `#${bill.billId}` : (bill.billNumber || bill.billId))}</span>}
                />
                {bill.billNumber && (bill.id == null || bill.billNumber !== String(bill.id)) && (
                  <DetailViewField
                    label={t('receptionBilling.table.billNumber', 'Bill Number')}
                    value={<span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200 break-all">{bill.billNumber}</span>}
                  />
                )}
                <DetailViewField
                  label={t('receptionBilling.table.apptId', 'Appointment ID')}
                  value={<span className="text-neutral-800 dark:text-neutral-200 font-mono font-semibold break-all">{cleanAppointmentId}</span>}
                />
                <DetailViewField
                  label={t('receptionBilling.table.status', 'Payment Status')}
                  value={
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        String(bill.paymentStatus).toLowerCase() === 'paid'
                          ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                          : String(bill.paymentStatus).toLowerCase() === 'partial'
                          ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-600 dark:text-amber-400'
                          : 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {(() => {
                        const s = String(bill.paymentStatus || '').toLowerCase().trim();
                        if (s === 'paid') return t('receptionBilling.statuses.paid', t('billingPage.statuses.paid', 'Paid'));
                        if (s === 'partial' || s.includes('partial')) return t('receptionBilling.statuses.partial', t('billingPage.statuses.partiallyPaid', 'Partial'));
                        if (s === 'pending') return t('receptionBilling.statuses.pending', t('billingPage.statuses.pending', 'Pending'));
                        if (s === 'overdue') return t('receptionBilling.statuses.overdue', t('billingPage.statuses.overdue', 'Overdue'));
                        if (s === 'cancelled' || s === 'canceled') return t('receptionBilling.statuses.cancelled', t('billingPage.statuses.cancelled', 'Cancelled'));
                        if (s === 'refunded') return t('receptionBilling.statuses.refunded', t('billingPage.statuses.refunded', 'Refunded'));
                        return bill.paymentStatus;
                      })()}
                    </span>
                  }
                />
                <DetailViewField
                  label={t('receptionBilling.modals.dueDate', 'Due Date').replace(' *', '')}
                  value={<span className="text-rose-600 dark:text-rose-400 font-mono font-bold text-xs break-words">{bill.dueDate ? formatDetailDate(bill.dueDate) : '—'}</span>}
                />
                <DetailViewField
                  label={t('billingPage.details.created', 'Created At')}
                  value={<span className="text-neutral-700 dark:text-neutral-300 font-mono text-xs break-words">{bill.createdAt ? formatDetailDate(bill.createdAt) : '—'}</span>}
                />
                <DetailViewField
                  label={t('receptionBilling.modals.paymentMode', 'Payment Mode')}
                  value={<span className="text-neutral-800 dark:text-neutral-200 font-semibold text-xs">{bill.paymentMode || 'Cash'}</span>}
                />
              </DetailViewGrid>

              {/* Bill Details Table */}
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-slate-900/60 overflow-hidden shadow-2xs">
                <div className="bg-slate-100/90 dark:bg-slate-800/80 px-4 py-2.5 border-b border-slate-200 dark:border-white/10 flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">{t('receptionBilling.modals.billDetails', 'Bill Details')}</span>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t('receptionBilling.modals.componentAmount', 'Component & Amount')}</span>
                </div>
                <table className="w-full text-left text-xs border-collapse table-fixed">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 text-[11px] text-slate-600 dark:text-slate-400 uppercase tracking-wider font-bold">
                      <th className="w-7/12 px-4 py-2 text-left">{t('receptionBilling.modals.component', 'Component')}</th>
                      <th className="w-5/12 px-4 py-2 text-right">{t('receptionBilling.modals.amount', 'Amount')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-white/10 bg-white dark:bg-slate-900 text-xs">
                    {hasItemsList ? (
                      displayItems.map((item, idx) => {
                        const cleanDesc = cleanItemDescription(item.description);
                        return (
                          <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/50">
                            <td className="w-7/12 px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200 truncate" title={cleanDesc}>
                              {cleanDesc} {item.quantity > 1 ? `(x${item.quantity})` : ''}
                            </td>
                            <td className="w-5/12 px-4 py-2.5 font-mono font-semibold text-right text-slate-900 dark:text-white whitespace-nowrap">
                              Rs. {Number(item.lineTotal || 0).toLocaleString()}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td className="w-7/12 px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">{t('receptionBilling.table.consultationFee', 'Consultation Fee')}</td>
                        <td className="w-5/12 px-4 py-2.5 font-mono font-semibold text-right text-slate-900 dark:text-white whitespace-nowrap">
                          Rs. {consultationFee.toLocaleString()}
                        </td>
                      </tr>
                    )}

                    {hasItemsList && consultationFee > 0 && !displayItems.some((i) => String(i.description).toLowerCase().includes('consultation')) && (
                      <tr>
                        <td className="w-7/12 px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">{t('receptionBilling.table.consultationFee', 'Consultation Fee')}</td>
                        <td className="w-5/12 px-4 py-2.5 font-mono font-semibold text-right text-slate-900 dark:text-white whitespace-nowrap">
                          Rs. {consultationFee.toLocaleString()}
                        </td>
                      </tr>
                    )}

                    <tr>
                      <td className="w-7/12 px-4 py-2.5 font-medium text-emerald-700 dark:text-emerald-400">
                        {t('billingPage.details.discount', 'Discount')} {bill?.discountPercent ? `(${bill.discountPercent}%)` : (discountAmount > 0 ? '' : '(0%)')}
                      </td>
                      <td className="w-5/12 px-4 py-2.5 font-mono font-bold text-right text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {discountAmount > 0 ? `-Rs. ${Math.abs(discountAmount).toLocaleString()}` : 'Rs. 0'}
                      </td>
                    </tr>
                    <tr>
                      <td className="w-7/12 px-4 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                        {t('billingPage.details.gst', 'GST / Tax')} {gstRate > 0 ? `(${gstRate}%)` : '(0%)'}
                      </td>
                      <td className="w-5/12 px-4 py-2.5 font-mono font-semibold text-right text-slate-900 dark:text-white whitespace-nowrap">
                        {gstAmount > 0 ? `+Rs. ${Math.round(gstAmount).toLocaleString()}` : 'Rs. 0'}
                      </td>
                    </tr>
                    <tr className="bg-slate-100/90 dark:bg-slate-800/80 font-bold border-t-2 border-slate-300 dark:border-white/20">
                      <td className="w-7/12 px-4 py-2.5 text-slate-900 dark:text-white uppercase text-xs tracking-wider font-extrabold">{t('receptionBilling.modals.grandTotal', 'Grand Total')}</td>
                      <td className="w-5/12 px-4 py-2.5 font-mono text-right text-sm text-slate-900 dark:text-white font-extrabold whitespace-nowrap">
                        Rs. {rawTotal.toLocaleString()}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Paid and Balance Footer */}
                <div className="p-3.5 bg-neutral-50 dark:bg-slate-900/90 border-t border-neutral-200 dark:border-white/10 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-emerald-700 dark:text-emerald-400 font-semibold">
                    <span>{t('receptionBilling.table.paidAmount', 'Paid Amount')} {bill.paymentMode ? `(${bill.paymentMode})` : ''}</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Rs. {effectivePaidAmount.toLocaleString()}</span>
                  </div>
                  {Boolean(bill.refundAmount && bill.refundAmount > 0) && (
                    <div className="space-y-0.5">
                      <div className="flex justify-between items-center text-rose-600 dark:text-rose-400 font-semibold">
                        <span>{t('receptionBilling.modals.refundedAmount', 'Refunded Amount')} {bill.refundMode ? `(${bill.refundMode})` : ''}</span>
                        <span className="font-mono font-bold">-Rs. {bill.refundAmount!.toLocaleString()}</span>
                      </div>
                      {bill.refundReason && (
                        <p className="text-[10px] text-neutral-500 dark:text-neutral-400 italic">{t('receptionBilling.modals.reason', 'Reason')}: {bill.refundReason}</p>
                      )}
                    </div>
                  )}
                  <div className="flex justify-between items-center text-rose-600 dark:text-rose-400 font-semibold pt-1 border-t border-neutral-200/80 dark:border-white/10">
                    <span>{t('receptionBilling.table.balanceAmount', 'Balance Amount')}</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">Rs. {effectiveBalanceAmount.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {displayNotes && (
                <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/90 dark:bg-slate-900/60 p-3.5 space-y-1 shadow-2xs">
                  <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider block">
                    {t('receptionBilling.modals.notes', 'Notes')}
                  </span>
                  <div className="text-neutral-700 dark:text-neutral-300 text-xs break-words">
                    <ExpandableText text={displayNotes} maxLength={150} />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-neutral-500 dark:text-neutral-400 py-8">{t('receptionBilling.table.emptyText', 'Bill details unavailable.')}</p>
          )}
        </div>

        {/* Pinned Fixed Footer */}
        <div className="px-5 py-3.5 border-t border-neutral-100 dark:border-white/10 bg-white dark:bg-[#0b0f19] flex flex-wrap items-center justify-between gap-2 shrink-0 sticky bottom-0 z-20">
          <div className="flex flex-wrap items-center gap-2">
            {bill && onCollectPayment && canCollectPayment && (
              <button
                type="button"
                onClick={() => onCollectPayment(bill)}
                style={{ color: '#ffffff' }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-[#ffffff] font-bold text-xs transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <CreditCard size={14} />
                <span>{t('billingPage.actions.collectPayment', 'Collect Payment')}</span>
              </button>
            )}
            {bill && onProcessRefund && canProcessRefund && (
              <button
                type="button"
                onClick={() => onProcessRefund(bill)}
                style={{ color: '#ffffff' }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-[#ffffff] font-bold text-xs transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <RotateCcw size={14} />
                <span>{t('billingPage.actions.processRefund', 'Process Refund')}</span>
              </button>
            )}
            {bill && onCancelBill && canCancelBill && (
              <button
                type="button"
                onClick={() => onCancelBill(bill)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-bold text-xs transition-all cursor-pointer shadow-2xs active:scale-95"
              >
                <Ban size={14} />
                <span>{t('receptionBilling.actions.cancelBill', 'Cancel Bill')}</span>
              </button>
            )}
            {bill && onDownloadInvoice && (
              <button
                type="button"
                onClick={() => onDownloadInvoice(bill)}
                style={{ color: '#ffffff' }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-[#ffffff] font-bold text-xs transition-all cursor-pointer shadow-sm active:scale-95"
              >
                <Download size={14} />
                <span>{t('receptionBilling.actions.downloadInvoice', 'Download Invoice')}</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-800 dark:text-neutral-100 font-bold text-xs transition-all cursor-pointer shadow-xs active:scale-95 ml-auto"
          >
            {t('receptionBilling.modals.close', 'Close')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
