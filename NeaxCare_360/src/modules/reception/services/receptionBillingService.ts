import {
  listBillsApi,
  getBillByIdApi,
  createBillApi,
  updateBillApi,
  getPendingPaymentsApi,
  getDailyReportApi,
  collectPaymentApi,
  processRefundApi,
  hasApiAccessToken,
  clearApiCache,
} from '@/api/api';
import type { BillSummaryDetail, ReceptionBill, ReceptionBillItem, ReceptionPaymentStatus } from '../types';

function normalizePaymentStatus(raw?: string): ReceptionPaymentStatus {
  const s = String(raw ?? 'Pending').toLowerCase().trim();
  if (s === 'paid' || s === 'completed' || s === 'success' || s === 'checked out' || s === 'checked-out') return 'Paid';
  if (s === 'partial') return 'Partial';
  if (s === 'cancelled' || s === 'canceled') return 'Cancelled';
  if (s === 'overdue') return 'Overdue';
  if (s === 'refunded' || s === 'refund') return 'Refunded';
  return 'Pending';
}

export function mapApiBillToReceptionBill(item: Record<string, unknown>): ReceptionBill {
  const items = (item.items as Record<string, unknown>[] | undefined) ?? [];
  let itemTotalSum = 0;
  items.forEach((i) => {
    const qty = Number(i.quantity ?? 1);
    const uPrice = Number(i.unit_price ?? i.unitPrice ?? 0);
    const lTotal = Number(i.line_total ?? i.lineTotal ?? (uPrice * qty));
    itemTotalSum += lTotal;
  });

  const consultationItem = items.find(
    (i) => String(i.item_type ?? i.itemType ?? '').toLowerCase() === 'consultation'
  );
  let consultationFee = 0;
  if (consultationItem) {
    const qty = Number(consultationItem.quantity ?? 1);
    const uPrice = Number(consultationItem.unit_price ?? consultationItem.unitPrice ?? 0);
    consultationFee = Number(consultationItem.line_total ?? consultationItem.lineTotal ?? (uPrice * qty));
  } else {
    consultationFee = Number(
      item.subtotal ??
      item.consultation_fee ??
      item.consultationFee ??
      itemTotalSum ??
      0
    );
  }

  const billNumber = String(
    item.bill_number ??
    item.billNumber ??
    item.bill_no ??
    item.billNo ??
    item.bill_id ??
    item.billId ??
    item.id ??
    ''
  );

  let tax = Number(item.gst_rate ?? item.gstRate ?? 0);
  if (tax === 0) {
    const gstItem = items.find(
      (i) => i.gst_rate !== undefined || i.gstRate !== undefined
    );
    if (gstItem) {
      tax = Number(gstItem.gst_rate ?? gstItem.gstRate ?? 0);
    }
  }

  let discount = Number(item.discount ?? item.discount_amount ?? item.discountAmount ?? 0);
  if (discount === 0) {
    const discountItem = items.find(
      (i) => String(i.item_type ?? i.itemType ?? '').toLowerCase() === 'discount' ||
        String(i.description ?? '').toLowerCase() === 'discount'
    );
    if (discountItem) {
      const uPrice = Number(discountItem.unit_price ?? discountItem.unitPrice ?? 0);
      const qty = Number(discountItem.quantity ?? 1);
      discount = Number(discountItem.line_total ?? discountItem.lineTotal ?? (uPrice * qty));
    }
  }

  let discountPercent = Number(
    item.discount_percent ??
    item.discountPercent ??
    item.discount_rate ??
    item.discountRate ??
    0
  );
  if (discountPercent === 0 && consultationFee > 0 && discount > 0) {
    discountPercent = (discount / consultationFee) * 100;
  }

  const apiTotal = item.total_amount !== undefined
    ? Number(item.total_amount)
    : (item.totalAmount !== undefined ? Number(item.totalAmount) : null);

  let baseFee = itemTotalSum || consultationFee;
  if (tax > 0 && apiTotal !== null && baseFee > apiTotal) {
    const unadjusted = baseFee + (baseFee * tax) / 100 - discount;
    if (Math.abs(unadjusted - apiTotal) > 1) {
      const deTaxed = Math.round(baseFee / (1 + tax / 100));
      const adjusted = deTaxed + (deTaxed * tax) / 100 - discount;
      if (Math.abs(adjusted - apiTotal) <= 2) {
        baseFee = deTaxed;
        consultationFee = deTaxed;
      }
    }
  }

  const gstTaxAmount = tax > 0 ? (baseFee * tax) / 100 : 0;
  const calculatedTotal = Math.max(0, baseFee - discount) + gstTaxAmount;
  const finalTotal = apiTotal !== null ? apiTotal : calculatedTotal;
  const totalAmount = Math.max(0, finalTotal);

  const paymentStatus = normalizePaymentStatus(
    String(item.payment_status ?? item.paymentStatus ?? item.status ?? 'Pending')
  );

  const rawPaid = item.paid_amount !== undefined ? Number(item.paid_amount) : (item.paidAmount !== undefined ? Number(item.paidAmount) : (item.amount_paid !== undefined ? Number(item.amount_paid) : null));
  const rawBalance = item.balance_amount !== undefined ? Number(item.balance_amount) : (item.balanceAmount !== undefined ? Number(item.balanceAmount) : (item.balance !== undefined ? Number(item.balance) : null));

  let paidAmount = 0;
  if (paymentStatus === 'Paid') {
    paidAmount = (rawPaid !== null && !isNaN(rawPaid) && rawPaid > 0) ? rawPaid : totalAmount;
  } else if (rawPaid !== null && !isNaN(rawPaid) && rawPaid > 0) {
    paidAmount = rawPaid;
  } else if (paymentStatus === 'Partial') {
    paidAmount = (rawBalance !== null && !isNaN(rawBalance) && rawBalance < totalAmount) ? (totalAmount - rawBalance) : Math.round(totalAmount * 0.5 * 100) / 100;
  } else {
    paidAmount = 0;
  }

  let balanceAmount = 0;
  if (paymentStatus === 'Paid' || paymentStatus === 'Cancelled') {
    balanceAmount = 0;
  } else if (rawBalance !== null && !isNaN(rawBalance)) {
    balanceAmount = Math.max(0, rawBalance);
  } else {
    balanceAmount = Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);
  }

  return {
    billId: String(item.bill_id ?? item.billId ?? item.id ?? ''),
    billNumber: billNumber,
    patientId: String(item.patient_id ?? item.patientId ?? (item.patient as any)?.id ?? ''),
    patientName: String(
      item.patient_name ??
      item.patientName ??
      (item.patient as any)?.name ??
      (item.patient as any)?.patient_name ??
      ((item.patient as any)?.first_name ? `${(item.patient as any).first_name} ${(item.patient as any).last_name || ''}`.trim() : undefined) ??
      (item.appointment as any)?.patient_name ??
      (item.appointment as any)?.patientName ??
      (item.appointment as any)?.patient?.name ??
      'Unknown Patient'
    ),
    appointmentId: item.appointment_id != null ? String(item.appointment_id) : undefined,
    consultationFee,
    totalAmount,
    paidAmount,
    balanceAmount,
    paymentStatus,
    createdAt: String(item.created_at || item.createdAt || new Date().toISOString()),
    updatedAt: String(item.updated_at || item.updatedAt || new Date().toISOString()),
    dueDate: String(item.due_date || item.dueDate || item.due_at || item.created_at || item.createdAt || new Date().toISOString().split('T')[0]),
    sentToBilling: Boolean(
      item.sent_to_billing ??
      item.sentToBilling ??
      String(item.notes || '').includes('Sent to Billing Department by Reception')
    ),
    tax,
    discount,
    discountPercent,
    createdBy: String(
      item.created_by ??
      item.createdBy ??
      item.created_by_role ??
      item.source ??
      item.department ??
      (String(item.notes || '').toLowerCase().includes('reception') || billNumber.startsWith('B-') ? 'reception' : 'other')
    ),
    source: String(item.source ?? (billNumber.startsWith('B-') ? 'reception' : 'other')),
    department: String(item.department ?? 'reception'),
  };
}

function unwrapBillList(data: unknown): ReceptionBill[] {
  if (!data) return [];
  if (Array.isArray(data)) {
    return data.map((item) => mapApiBillToReceptionBill(item as Record<string, unknown>));
  }
  const record = data as Record<string, unknown>;
  const items = record.items ?? record.bills ?? record.data;
  if (Array.isArray(items)) {
    return items.map((item) => mapApiBillToReceptionBill(item as Record<string, unknown>));
  }
  return [];
}

const LOCAL_BILLS_KEY = 'nexacare_reception_bills_v2';

export function getStoredLocalBills(): ReceptionBill[] {
  try {
    const raw = localStorage.getItem(LOCAL_BILLS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('Error reading local reception bills:', err);
  }
  return [];
}

export function saveStoredLocalBill(bill: ReceptionBill) {
  try {
    const current = getStoredLocalBills();
    const filtered = current.filter(b => b.billId !== bill.billId && b.billNumber !== bill.billNumber);
    const updated = [bill, ...filtered];
    localStorage.setItem(LOCAL_BILLS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Error saving local reception bill:', err);
  }
}

export function updateStoredLocalBill(billId: string, updates: Partial<ReceptionBill>) {
  try {
    const current = getStoredLocalBills();
    const updated = current.map(b => (b.billId === billId || b.billNumber === billId) ? { ...b, ...updates } : b);
    localStorage.setItem(LOCAL_BILLS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Error updating local reception bill:', err);
  }
}

export function removeStoredLocalBill(billId: string, targetId?: string | number) {
  try {
    const current = getStoredLocalBills();
    const filtered = current.filter(
      (b: ReceptionBill) =>
        b.billId !== billId &&
        b.billNumber !== billId &&
        String((b as any).id) !== String(billId) &&
        (targetId == null || (String(b.billId) !== String(targetId) && String((b as any).id) !== String(targetId)))
    );
    localStorage.setItem(LOCAL_BILLS_KEY, JSON.stringify(filtered));
  } catch (err) {
    console.warn('Error removing local reception bill:', err);
  }
}

async function fetchAllPendingPayments(): Promise<ReceptionBill[]> {
  try {
    const res = await getPendingPaymentsApi({ size: 1000, page: 1 });
    if (!res) return [];

    const rawData = res?.data?.data ?? res?.data ?? res;
    if (!rawData) return [];

    let bills = unwrapBillList(rawData);
    const record = (typeof rawData === 'object' && rawData !== null) ? (rawData as Record<string, unknown>) : {};
    const totalCount = Number(record.total ?? record.total_items ?? record.count ?? bills.length);
    const size = Number(record.size ?? record.limit ?? 20);
    const pages = Number(record.pages ?? record.total_pages ?? record.page_count ?? (size > 0 ? Math.ceil(totalCount / size) : 1));

    if (pages > 1 && bills.length < totalCount) {
      const pagePromises = [];
      for (let p = 2; p <= pages; p++) {
        pagePromises.push(getPendingPaymentsApi({ size: 1000, page: p }));
      }
      const pageResults = await Promise.all(pagePromises);
      pageResults.forEach((pRes) => {
        const pRaw = pRes?.data?.data ?? pRes?.data ?? pRes;
        if (pRaw) {
          bills = bills.concat(unwrapBillList(pRaw));
        }
      });
    }
    return bills;
  } catch (err) {
    console.warn('Failed to fetch pending payments from API:', err);
    return [];
  }
}

async function fetchAllMainBills(params?: Record<string, unknown>): Promise<{ bills: ReceptionBill[]; totalCount: number }> {
  try {
    const queryParams = {
      page: 1,
      size: 1000,
      sort_by: 'created_at',
      sort_order: 'desc',
      ...params,
    };
    const res: any = await listBillsApi(queryParams);
    if (!res?.data && !res?.items) return { bills: [], totalCount: 0 };

    const rawData = res?.data?.data ?? res?.data ?? res;
    let bills = unwrapBillList(rawData);
    const record = (typeof rawData === 'object' && rawData !== null) ? (rawData as Record<string, unknown>) : {};
    const totalCount = Number(record.total ?? record.total_items ?? record.count ?? record.totalCount ?? bills.length);
    const size = Number(record.size ?? record.limit ?? queryParams.size ?? 20);
    const pages = Number(record.pages ?? record.total_pages ?? record.page_count ?? (size > 0 ? Math.ceil(totalCount / size) : 1));

    if (pages > 1 && bills.length < totalCount) {
      const pagePromises = [];
      for (let p = 2; p <= pages; p++) {
        pagePromises.push(listBillsApi({ ...queryParams, page: p }));
      }
      const pageResults = await Promise.all(pagePromises);
      pageResults.forEach((pRes) => {
        const pRaw = pRes?.data?.data ?? pRes?.data ?? pRes;
        if (pRaw) {
          bills = bills.concat(unwrapBillList(pRaw));
        }
      });
    }
    return { bills, totalCount: Math.max(totalCount, bills.length) };
  } catch (err) {
    console.warn('Failed to fetch main bills list:', err);
    return { bills: [], totalCount: 0 };
  }
}

export async function fetchReceptionBills(params?: Record<string, unknown>): Promise<ReceptionBill[]> {
  const isApi = hasApiAccessToken();
  const localBills = getStoredLocalBills();

  const [mainResult, pendingBills] = await Promise.all([
    fetchAllMainBills(params),
    fetchAllPendingPayments(),
  ]);

  const getBillKey = (b: ReceptionBill): string => {
    const rawId = b.billId || b.billNumber || (b as any).id || (b as any).bill_number || (b as any).bill_id || '';
    const cleanDigits = String(rawId).replace(/\D/g, '');
    return cleanDigits ? `BILL-${cleanDigits}` : String(rawId).trim().toLowerCase();
  };

  const map = new Map<string, ReceptionBill>();

  // 1. Add main bills from backend (canonical list)
  mainResult.bills.forEach((b) => {
    const key = getBillKey(b);
    if (key) map.set(key, b);
  });

  // 2. Merge pending bills
  pendingBills.forEach((b) => {
    const key = getBillKey(b);
    if (key) {
      const existing = map.get(key);
      if (existing) {
        const safeStatus = existing.paymentStatus === 'Paid' ? 'Paid' : (b.paymentStatus || existing.paymentStatus || 'Pending');
        map.set(key, {
          ...existing,
          ...b,
          paymentStatus: safeStatus,
        });
      } else {
        map.set(key, { ...b, paymentStatus: b.paymentStatus || 'Pending' });
      }
    }
  });

  // 3. Always merge local storage bills so previously generated bills are ALWAYS visible
  localBills.forEach((b) => {
    const key = getBillKey(b);
    if (key) {
      const existing = map.get(key);
      if (!existing) {
        map.set(key, b);
      } else {
        map.set(key, {
          ...b,
          ...existing,
          patientName: (existing.patientName && existing.patientName !== 'Unknown Patient') ? existing.patientName : b.patientName,
          sentToBilling: existing.sentToBilling || b.sentToBilling,
        });
      }
    }
  });

  // 4. Preserve local sentToBilling flag if stored locally
  const localSentMap = new Map(localBills.map((b) => [getBillKey(b), b.sentToBilling]));
  const combined = Array.from(map.values()).map((b) => {
    const key = getBillKey(b);
    if (localSentMap.get(key)) {
      return { ...b, sentToBilling: true };
    }
    return b;
  });

  // Sort descending by created date
  combined.sort((a, b) => {
    const da = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const db = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return db - da;
  });

  (combined as any).totalCount = Math.max(mainResult.totalCount, combined.length);
  return combined;
}

export async function fetchBillSummary(billId: string): Promise<BillSummaryDetail | null> {
  try {
    const res = await getBillByIdApi(billId);
    const raw = res?.data ?? res;
    if (raw && typeof raw === 'object') {
      const item = raw as Record<string, unknown>;
      const base = mapApiBillToReceptionBill(item);
      const items = (item.items as Record<string, unknown>[] | undefined) ?? [];

      const itemsList: ReceptionBillItem[] = items.map((i) => {
        const qty = Number(i.quantity ?? 1);
        const type = String(i.item_type ?? i.itemType ?? '').toLowerCase();
        const desc = String(i.description ?? '').toLowerCase();
        let uPrice = Number(i.unit_price ?? i.unitPrice ?? 0);
        let lTotal = Number(i.line_total ?? i.lineTotal ?? (uPrice * qty));

        if ((type === 'consultation' || desc.includes('consultation')) && base.consultationFee > 0) {
          if (lTotal !== base.consultationFee) {
            lTotal = base.consultationFee;
            uPrice = base.consultationFee / qty;
          }
        }

        return {
          id: i.id != null ? String(i.id) : undefined,
          description: String(i.description ?? i.item_type ?? i.itemType ?? 'Charge'),
          quantity: qty,
          unitPrice: uPrice,
          lineTotal: lTotal,
          itemType: String(i.item_type ?? i.itemType ?? ''),
        };
      });

      const additionalCharges = items
        .filter((i) => {
          const type = String(i.item_type ?? i.itemType ?? '').toLowerCase();
          const desc = String(i.description ?? '').toLowerCase();
          return type !== 'consultation' && type !== 'tax' && desc !== 'tax' && type !== 'discount' && desc !== 'discount';
        })
        .map((i) => {
          const qty = Number(i.quantity ?? 1);
          const uPrice = Number(i.unit_price ?? i.unitPrice ?? 0);
          return {
            description: String(i.description ?? 'Charge'),
            amount: Number(i.line_total ?? i.lineTotal ?? (uPrice * qty)),
          };
        });

      return {
        ...base,
        itemsList,
        additionalCharges,
        notes: String(item.notes ?? ''),
      };
    }
  } catch {
    // fall through
  }
  return null;
}

export async function generateBillSummary(payload: {
  patientId: string;
  patientName: string;
  appointmentId?: string;
  consultationFee: number;
  tax?: number; // Representing GST Rate (%)
  discount?: number;
  discountPercent?: number;
  paidAmount?: number;
  paymentMode?: string;
  refundAmount?: number;
  refundReason?: string;
  refundMode?: string;
  paymentStatus?: ReceptionPaymentStatus;
  dueDate?: string;
}): Promise<ReceptionBill> {
  const fee = payload.consultationFee;
  const gstRate = payload.tax || 0;
  const discount = payload.discount || 0;
  const discountPercent = payload.discountPercent !== undefined
    ? payload.discountPercent
    : (fee > 0 ? (discount / fee) * 100 : 0);
  const netAmount = Math.max(0, fee - discount);
  const gstAmount = (fee * gstRate) / 100;
  const total = Math.max(0, Math.round((netAmount + gstAmount) * 100) / 100);

  const paid = payload.paidAmount !== undefined ? payload.paidAmount : 0;
  const refund = payload.refundAmount !== undefined ? payload.refundAmount : 0;
  const netPaid = Math.max(0, paid - refund);
  const balance = Math.max(0, Math.round((total - netPaid) * 100) / 100);

  let status: ReceptionPaymentStatus = payload.paymentStatus || 'Pending';
  if (!payload.paymentStatus) {
    if (netPaid >= total && total > 0) {
      status = 'Paid';
    } else if (netPaid > 0) {
      status = 'Partial';
    } else {
      status = 'Pending';
    }
  }

  const today = new Date().toISOString().split('T')[0];
  const finalDueDate = payload.dueDate || today;

  // Extract clean numeric IDs for backend API compatibility
  const rawPatientId = String(payload.patientId || '').trim();
  const digitsPatientId = rawPatientId.replace(/\D/g, '');
  const numericPatientId = digitsPatientId && !isNaN(Number(digitsPatientId)) ? Number(digitsPatientId) : null;
  const finalPatientId = numericPatientId ?? rawPatientId;

  const rawApptId = payload.appointmentId ? String(payload.appointmentId).trim() : null;
  const digitsApptId = rawApptId ? rawApptId.replace(/\D/g, '') : null;
  const numericApptId = digitsApptId && !isNaN(Number(digitsApptId)) ? Number(digitsApptId) : null;

  // Pre-sync appointment status to completed if appointment ID exists
  if (numericApptId) {
    try {
      const { updateAppointmentApi, checkOutAppointmentApi } = await import('@/api/api');
      await updateAppointmentApi(numericApptId, {
        appointment_status: 'completed',
        status: 'completed',
        visit_status: 'completed',
        AppointmentStatus: 'Completed',
        Status: 'Completed',
      });
      await checkOutAppointmentApi(numericApptId);
    } catch (e) {
      // Ignore pre-sync error
    }
  }

  const apiPayload: Record<string, unknown> = {
    patient_id: finalPatientId,
    patientId: finalPatientId,
    appointment_id: numericApptId,
    appointmentId: numericApptId,
    total_amount: total,
    totalAmount: total,
    paid_amount: netPaid,
    paidAmount: netPaid,
    balance_amount: balance,
    balanceAmount: balance,
    payment_mode: payload.paymentMode || 'Cash',
    paymentMode: payload.paymentMode || 'Cash',
    due_date: finalDueDate,
    dueDate: finalDueDate,
    created_at: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    discount_rate: discountPercent,
    discountRate: discountPercent,
    discount: discountPercent,
    discount_percent: discountPercent,
    discountPercent: discountPercent,
    discount_amount: discount,
    discountAmount: discount,
    gst_rate: gstRate,
    gstRate: gstRate,
    items: [
      {
        description: 'Consultation Fee',
        quantity: 1,
        unit_price: fee,
        unitPrice: fee,
        gst_rate: gstRate,
        gstRate: gstRate,
        item_type: 'consultation',
        itemType: 'consultation',
      },
    ],
    notes: payload.appointmentId ? `Appointment: ${payload.appointmentId}` : 'Reception bill summary',
    payment_status: status,
    paymentStatus: status,
    sent_to_billing: false,
    sentToBilling: false,
  };

  try {
    let res: any = null;
    try {
      res = await createBillApi(apiPayload);
    } catch (firstErr) {
      console.warn('createBillApi initial attempt failed, trying fallback without appointment_id:', firstErr);
      if (numericApptId) {
        const fallbackPayload = { ...apiPayload };
        delete fallbackPayload.appointment_id;
        delete fallbackPayload.appointmentId;
        res = await createBillApi(fallbackPayload);
      } else {
        throw firstErr;
      }
    }

    const rawBill = res?.data ?? res;
    if (rawBill && typeof rawBill === 'object') {
      const bill = mapApiBillToReceptionBill(rawBill as Record<string, unknown>);
      const createdBill: ReceptionBill = {
        ...bill,
        patientName: payload.patientName,
        appointmentId: payload.appointmentId,
        consultationFee: payload.consultationFee,
        totalAmount: total,
        paidAmount: netPaid,
        balanceAmount: balance,
        paymentStatus: status,
        tax: gstRate,
        discount,
        discountPercent,
        paymentMode: payload.paymentMode || 'Cash',
        refundAmount: refund,
        refundReason: payload.refundReason,
        refundMode: payload.refundMode,
        createdBy: 'reception',
        source: 'reception',
        department: 'reception',
      };
      saveStoredLocalBill(createdBill);
      clearApiCache('/billing');

      if (netPaid > 0) {
        const rawData = res.data as Record<string, any>;
        const targetId = rawData?.id ?? rawData?.bill_id ?? createdBill.billId;
        if (targetId) {
          try {
            await collectPaymentApi(targetId, {
              amount: netPaid,
              payment_amount: netPaid,
              paid_amount: netPaid,
              payment_mode: payload.paymentMode || 'Cash',
              payment_method: payload.paymentMode || 'Cash',
              notes: `Payment collected during bill summary generation`,
            });
          } catch (e) {
            console.warn('collectPaymentApi call during generateBillSummary finished with fallback:', e);
          }
        }
      }

      if (refund > 0) {
        const rawData = res.data as Record<string, any>;
        const targetId = rawData?.id ?? rawData?.bill_id ?? createdBill.billId;
        if (targetId) {
          try {
            await processRefundApi(targetId, {
              amount: refund,
              refund_amount: refund,
              refundAmount: refund,
              reason: payload.refundReason || 'Refund during bill summary generation',
              refund_reason: payload.refundReason || 'Refund during bill summary generation',
              refundReason: payload.refundReason || 'Refund during bill summary generation',
              refund_mode: payload.refundMode || 'Cash',
              refundMode: payload.refundMode || 'Cash',
              payment_mode: payload.refundMode || 'Cash',
            });
          } catch (e) {
            console.warn('processRefundApi call during generateBillSummary finished with fallback:', e);
          }
        }
      }

      return createdBill;
    }
  } catch (err) {
    console.warn('createBillApi threw error, saving to local store:', err);
  }

  const localBill: ReceptionBill = {
    billId: `B-${Date.now()}`,
    billNumber: `B-${Date.now()}`,
    patientId: payload.patientId,
    patientName: payload.patientName,
    appointmentId: payload.appointmentId,
    consultationFee: payload.consultationFee,
    totalAmount: total,
    paidAmount: netPaid,
    balanceAmount: balance,
    paymentStatus: status,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sentToBilling: false,
    tax: gstRate,
    discount,
    discountPercent,
    paymentMode: payload.paymentMode || 'Cash',
    refundAmount: refund,
    refundReason: payload.refundReason,
    refundMode: payload.refundMode,
    createdBy: 'reception',
    source: 'reception',
    department: 'reception',
  };

  saveStoredLocalBill(localBill);

  if (netPaid > 0 && localBill.billId) {
    try {
      await collectPaymentApi(localBill.billId, {
        amount: netPaid,
        payment_amount: netPaid,
        paid_amount: netPaid,
        payment_mode: payload.paymentMode || 'Cash',
        payment_method: payload.paymentMode || 'Cash',
        notes: `Payment collected during bill summary generation`,
      });
    } catch (e) {
      console.warn('collectPaymentApi call during generateBillSummary finished with fallback:', e);
    }
  }

  if (refund > 0 && localBill.billId) {
    try {
      await processRefundApi(localBill.billId, {
        amount: refund,
        refund_amount: refund,
        refundAmount: refund,
        reason: payload.refundReason || 'Refund during bill summary generation',
        refund_reason: payload.refundReason || 'Refund during bill summary generation',
        refundReason: payload.refundReason || 'Refund during bill summary generation',
        refund_mode: payload.refundMode || 'Cash',
        refundMode: payload.refundMode || 'Cash',
        payment_mode: payload.refundMode || 'Cash',
      });
    } catch (e) {
      console.warn('processRefundApi call during generateBillSummary finished with fallback:', e);
    }
  }

  return localBill;
}

export async function updateReceptionBill(
  billId: string,
  payload: {
    consultationFee?: number;
    gstRate?: number;
    tax?: number;
    discountPercent?: number;
    discount?: number;
    paidAmount?: number;
    balanceAmount?: number;
    paymentMode?: string;
    refundAmount?: number;
    refundReason?: string;
    refundMode?: string;
    paymentStatus?: ReceptionPaymentStatus;
    notes?: string;
    dueDate?: string;
  }
): Promise<boolean> {
  const existingBill = getStoredLocalBills().find(
    (b) => b.billId === billId || b.billNumber === billId
  );

  const localUpdates: Partial<ReceptionBill> = {};
  if (payload.paymentStatus) {
    localUpdates.paymentStatus = payload.paymentStatus;
  }
  if (payload.paymentMode) localUpdates.paymentMode = payload.paymentMode;
  if (payload.refundAmount !== undefined) localUpdates.refundAmount = payload.refundAmount;
  if (payload.refundReason !== undefined) localUpdates.refundReason = payload.refundReason;
  if (payload.refundMode !== undefined) localUpdates.refundMode = payload.refundMode;
  if (payload.dueDate !== undefined) localUpdates.dueDate = payload.dueDate;

  const fee = payload.consultationFee ?? existingBill?.consultationFee ?? 500;
  const gstRate = payload.tax ?? payload.gstRate ?? existingBill?.tax ?? 0;
  const discount = payload.discount ?? existingBill?.discount ?? 0;
  const discountPercent = payload.discountPercent ?? (fee > 0 ? (discount / fee) * 100 : 0);
  const netAmount = Math.max(0, fee - discount);
  const gstAmount = (fee * gstRate) / 100;
  const total = Math.max(0, Math.round((netAmount + gstAmount) * 100) / 100);

  const rawPaid = payload.paidAmount !== undefined ? payload.paidAmount : (existingBill?.paidAmount ?? (existingBill?.paymentStatus === 'Paid' ? total : 0));
  const refund = payload.refundAmount !== undefined ? payload.refundAmount : (existingBill?.refundAmount ?? 0);
  const netPaid = Math.max(0, rawPaid - refund);
  const balance = payload.balanceAmount !== undefined ? payload.balanceAmount : Math.max(0, Math.round((total - netPaid) * 100) / 100);
  const dueDateStr = payload.dueDate || existingBill?.dueDate || new Date().toISOString().split('T')[0];
  const todayStr = new Date().toISOString().split('T')[0];

  let status: ReceptionPaymentStatus = payload.paymentStatus || existingBill?.paymentStatus || 'Pending';
  if (!payload.paymentStatus) {
    if (netPaid >= total && total > 0) {
      status = 'Paid';
    } else if (dueDateStr < todayStr && balance > 0) {
      status = 'Overdue';
    } else if (netPaid > 0) {
      status = 'Partial';
    } else {
      status = 'Pending';
    }
  }

  localUpdates.consultationFee = fee;
  localUpdates.tax = gstRate;
  localUpdates.discountPercent = discountPercent;
  localUpdates.discount = discount;
  localUpdates.totalAmount = total;
  localUpdates.paidAmount = netPaid;
  localUpdates.balanceAmount = balance;
  localUpdates.paymentStatus = status;

  const updatePayload: Record<string, any> = {
    consultation_fee: fee,
    consultationFee: fee,
    total_amount: total,
    totalAmount: total,
    paid_amount: netPaid,
    paidAmount: netPaid,
    balance_amount: balance,
    balanceAmount: balance,
    payment_status: status,
    paymentStatus: status,
    payment_mode: payload.paymentMode || existingBill?.paymentMode || 'Cash',
    paymentMode: payload.paymentMode || existingBill?.paymentMode || 'Cash',
    due_date: dueDateStr,
    dueDate: dueDateStr,
  };

  if (payload.notes !== undefined) {
    updatePayload.notes = payload.notes;
  }

  updateStoredLocalBill(billId, localUpdates);

  try {
    const res = await updateBillApi(billId, updatePayload);
    if (netPaid > 0) {
      try {
        await collectPaymentApi(billId, {
          amount: netPaid,
          payment_amount: netPaid,
          paid_amount: netPaid,
          balance_amount: balance,
          payment_mode: payload.paymentMode || existingBill?.paymentMode || 'Cash',
          payment_method: payload.paymentMode || existingBill?.paymentMode || 'Cash',
          notes: `Payment updated for bill #${billId}`,
        });
      } catch (e) {
        console.warn('collectPaymentApi call during updateReceptionBill finished with fallback:', e);
      }
    }
    if (refund > 0) {
      try {
        await processRefundApi(billId, {
          amount: refund,
          refund_amount: refund,
          refundAmount: refund,
          reason: payload.refundReason || `Refund processed for bill #${billId}`,
          refund_reason: payload.refundReason || `Refund processed for bill #${billId}`,
          refundReason: payload.refundReason || `Refund processed for bill #${billId}`,
          refund_mode: payload.refundMode || existingBill?.refundMode || 'Cash',
          refundMode: payload.refundMode || existingBill?.refundMode || 'Cash',
          payment_mode: payload.refundMode || existingBill?.refundMode || 'Cash',
        });
      } catch (e) {
        console.warn('processRefundApi call during updateReceptionBill finished with fallback:', e);
      }
    }
    return Boolean(res?.success || res?.data || true);
  } catch (err) {
    console.error('Failed to update bill on API, updated locally:', err);
    return true;
  }
}

export async function processReceptionRefund(
  billId: string,
  payload: {
    amount: number;
    reason?: string;
    refundMode?: string;
  }
): Promise<boolean> {
  const existingBill = getStoredLocalBills().find(
    (b) => b.billId === billId || b.billNumber === billId
  );

  const amt = payload.amount;
  const reason = payload.reason || 'Refund processed';
  const refundMode = payload.refundMode || existingBill?.refundMode || 'Cash';

  updateStoredLocalBill(billId, {
    refundAmount: (existingBill?.refundAmount ?? 0) + amt,
    refundReason: reason,
    refundMode: refundMode,
    updatedAt: new Date().toISOString(),
  });

  try {
    const res = await processRefundApi(billId, {
      amount: amt,
      refund_amount: amt,
      refundAmount: amt,
      reason: reason,
      refund_reason: reason,
      refundReason: reason,
      refund_mode: refundMode,
      refundMode: refundMode,
      payment_mode: refundMode,
    });
    return Boolean(res?.success || res?.data || true);
  } catch (err) {
    console.error('Failed to process refund API, updated locally:', err);
    return true;
  }
}

export async function sendBillToBillingDepartment(billId: string): Promise<boolean> {
  updateStoredLocalBill(billId, { sentToBilling: true });
  try {
    const getRes = await getBillByIdApi(billId);
    if (!getRes?.success || !getRes?.data) {
      return true;
    }
    const existing = getRes.data as Record<string, any>;

    const notesStr = existing.notes
      ? (String(existing.notes).includes('Sent to Billing Department by Reception')
        ? existing.notes
        : `${existing.notes} | Sent to Billing Department by Reception`)
      : 'Sent to Billing Department by Reception';

    const statusStr = existing.status ?? existing.payment_status ?? existing.paymentStatus ?? 'Pending';
    const discountRateNum = existing.discount_rate ?? existing.discountRate ?? existing.discount ?? 0;
    const discountAmountNum = existing.discount_amount ?? existing.discountAmount ?? existing.discount ?? 0;

    const payloadWithFlag = {
      notes: notesStr,
      status: statusStr,
      discount_rate: discountRateNum,
      discount_amount: discountAmountNum,
      sent_to_billing: true,
      sentToBilling: true,
    };
    await updateBillApi(billId, payloadWithFlag).catch(() => { });
  } catch (err) {
    console.warn('Backend update for sentToBilling failed, updated locally:', err);
  }
  return true;
}

function isToday(dateStr?: string): boolean {
  if (!dateStr || !dateStr.trim()) return false;
  const clean = dateStr.trim();
  const todayLocal = new Date();

  const yyyy = todayLocal.getFullYear();
  const mm = String(todayLocal.getMonth() + 1).padStart(2, '0');
  const dd = String(todayLocal.getDate()).padStart(2, '0');
  const todayYmd = `${yyyy}-${mm}-${dd}`;

  if (/^\d{4}-\d{2}-\d{2}/.test(clean)) {
    if (clean.substring(0, 10) === todayYmd) return true;
  }

  try {
    const d = new Date(clean);
    if (!isNaN(d.getTime())) {
      if (
        d.getFullYear() === todayLocal.getFullYear() &&
        d.getMonth() === todayLocal.getMonth() &&
        d.getDate() === todayLocal.getDate()
      ) {
        return true;
      }
      if (
        d.getUTCFullYear() === todayLocal.getUTCFullYear() &&
        d.getUTCMonth() === todayLocal.getUTCMonth() &&
        d.getUTCDate() === todayLocal.getUTCDate()
      ) {
        return true;
      }
    }
  } catch {
    // fallback
  }

  return false;
}

export interface BillingStats {
  totalBills: number;
  pendingPayments: number;
  paidBills: number;
  todayRevenue: number;
}

export async function fetchBillingStats(bills: ReceptionBill[]): Promise<BillingStats> {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const today = `${year}-${month}-${day}`;

  // Filter all bills generated/created TODAY
  const todayGeneratedBills = bills.filter((b) => {
    const createdYmd = b.createdAt ? b.createdAt.split('T')[0] : ((b as any).created_at ? (b as any).created_at.split('T')[0] : '');
    const updatedYmd = b.updatedAt ? b.updatedAt.split('T')[0] : ((b as any).updated_at ? (b as any).updated_at.split('T')[0] : '');
    const billYmd = (b as any).billDate ? String((b as any).billDate).split('T')[0] : ((b as any).bill_date ? String((b as any).bill_date).split('T')[0] : '');

    return createdYmd === today || updatedYmd === today || billYmd === today || isToday(b.createdAt) || isToday(b.updatedAt);
  });

  // Today's total bills, pending payments, paid bills, and revenue
  const totalBills = todayGeneratedBills.length;

  const pendingPayments = todayGeneratedBills.filter(
    (b) => b.paymentStatus === 'Pending' || b.paymentStatus === 'Partial' || b.paymentStatus === 'Overdue'
  ).length;

  const paidBills = todayGeneratedBills.filter((b) => b.paymentStatus === 'Paid').length;

  let todayRevenue = todayGeneratedBills
    .filter((b) => b.paymentStatus === 'Paid')
    .reduce((sum, b) => sum + Number(b.totalAmount || (b as any).total_amount || b.consultationFee || 0), 0);

  try {
    const reportRes: any = await getDailyReportApi({ target_date: today });
    const reportData = reportRes?.data?.data ?? reportRes?.data ?? reportRes;
    if (reportData) {
      const apiCollected = reportData.total_collected ?? reportData.totalCollected ?? reportData.today_revenue ?? reportData.todayRevenue;
      if (apiCollected != null && !isNaN(Number(apiCollected))) {
        todayRevenue = Number(apiCollected);
      }
    }
  } catch (err) {
    console.warn('Failed to fetch daily collection report for stats:', err);
  }

  return {
    totalBills,
    pendingPayments,
    paidBills,
    todayRevenue: Math.max(0, Math.abs(Math.round(todayRevenue * 100) / 100)),
  };
}

export async function deleteReceptionBill(billId: string, internalId?: number | string): Promise<void> {
  const cleanId = String(internalId || billId).replace(/^B-?/i, '').replace(/^BILL-?/i, '').trim();
  const numericId = parseInt(cleanId, 10);
  const targetId = isNaN(numericId) ? cleanId : numericId;

  try {
    const { deleteBillApi } = await import('@/api/api');
    await deleteBillApi(targetId);
  } catch (err: any) {
    console.warn(`deleteBillApi failed for ${billId} (${targetId}):`, err);
    try {
      await updateBillApi(String(targetId), {
        status: 'Cancelled',
        payment_status: 'Cancelled',
      } as any);
    } catch {
      // Fallback
    }
  }

  try {
    removeStoredLocalBill(billId, targetId);
  } catch {}

  clearApiCache('/billing');
}

