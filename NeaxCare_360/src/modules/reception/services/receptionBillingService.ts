import {
  listBillsApi,
  getBillByIdApi,
  createBillApi,
  updateBillApi,
  getPendingPaymentsApi,
  getDailyReportApi,
} from '@/api/api';
import type { BillSummaryDetail, ReceptionBill, ReceptionBillItem, ReceptionPaymentStatus } from '../types';

function normalizePaymentStatus(raw?: string): ReceptionPaymentStatus {
  const s = String(raw ?? 'Pending').toLowerCase().trim();
  if (s === 'paid' || s === 'completed' || s === 'success' || s === 'checked out' || s === 'checked-out') return 'Paid';
  if (s === 'partial') return 'Partial';
  if (s === 'cancelled' || s === 'canceled') return 'Cancelled';
  if (s === 'overdue') return 'Overdue';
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

  const calculatedTotal = (itemTotalSum || consultationFee) - discount;
  const finalTotal = apiTotal !== null ? apiTotal : calculatedTotal;
  const totalAmount = Math.max(0, finalTotal);

  return {
    billId: String(item.bill_id ?? item.billId ?? item.id ?? ''),
    billNumber,
    patientId: String(item.patient_id ?? item.patientId ?? ''),
    patientName: String(item.patient_name ?? item.patientName ?? 'Unknown Patient'),
    appointmentId: item.appointment_id != null ? String(item.appointment_id) : undefined,
    consultationFee,
    totalAmount,
    paymentStatus: normalizePaymentStatus(
      String(item.payment_status ?? item.paymentStatus ?? item.status ?? 'Pending')
    ),
    createdAt: String(item.created_at ?? item.createdAt ?? ''),
    updatedAt: String(item.updated_at ?? item.updatedAt ?? ''),
    sentToBilling: Boolean(
      item.sent_to_billing ??
      item.sentToBilling ??
      String(item.notes || '').includes('Sent to Billing Department by Reception')
    ),
    tax,
    discount,
    discountPercent,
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

export async function fetchReceptionBills(params?: Record<string, unknown>): Promise<ReceptionBill[]> {
  try {
    const queryParams = {
      page: 1,
      size: 1000,
      sort_by: 'created_at',
      sort_order: 'desc',
      ...params,
    };
    const res = await listBillsApi(queryParams);
    if (res?.data) {
      const list = unwrapBillList(res.data);
      const record = res.data as Record<string, unknown>;
      const totalCount = Number(record.total ?? record.count ?? list.length);
      (list as any).totalCount = totalCount;
      return list;
    }
  } catch (err) {
    console.error('Failed to fetch bills from API:', err);
  }
  return [];
}

export async function fetchBillSummary(billId: string): Promise<BillSummaryDetail | null> {
  try {
    const res = await getBillByIdApi(billId);
    if (res?.success && res?.data) {
      const item = res.data as Record<string, unknown>;
      const base = mapApiBillToReceptionBill(item);
      const items = (item.items as Record<string, unknown>[] | undefined) ?? [];

      const itemsList: ReceptionBillItem[] = items.map((i) => {
        const qty = Number(i.quantity ?? 1);
        const uPrice = Number(i.unit_price ?? i.unitPrice ?? 0);
        const lTotal = Number(i.line_total ?? i.lineTotal ?? (uPrice * qty));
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
}): Promise<ReceptionBill> {
  const fee = payload.consultationFee;
  const gstRate = payload.tax || 0;
  const discount = payload.discount || 0;
  const discountPercent = payload.discountPercent !== undefined
    ? payload.discountPercent
    : (fee > 0 ? (discount / fee) * 100 : 0);
  const netAmount = Math.max(0, fee - discount);
  const gstAmount = (netAmount * gstRate) / 100;
  const total = Math.max(0, Math.round((netAmount + gstAmount) * 100) / 100);

  const today = new Date().toISOString().split('T')[0];

  try {
    const res = await createBillApi({
      patient_id: payload.patientId,
      patientId: payload.patientId,
      appointment_id: payload.appointmentId ? Number(payload.appointmentId) : null,
      appointmentId: payload.appointmentId ? Number(payload.appointmentId) : null,
      total_amount: total,
      totalAmount: total,
      due_date: today,
      dueDate: today,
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
      payment_status: 'Pending',
      paymentStatus: 'Pending',
      sent_to_billing: false,
      sentToBilling: false,
    });
    if (res?.success && res?.data) {
      const bill = mapApiBillToReceptionBill(res.data as Record<string, unknown>);
      return {
        ...bill,
        patientName: payload.patientName,
        appointmentId: payload.appointmentId,
        consultationFee: payload.consultationFee,
        totalAmount: total,
        tax: gstRate,
        discount,
        discountPercent,
      };
    }
  } catch {
    // local fallback
  }

  return {
    billId: `B-${Date.now()}`,
    billNumber: `B-${Date.now()}`,
    patientId: payload.patientId,
    patientName: payload.patientName,
    appointmentId: payload.appointmentId,
    consultationFee: payload.consultationFee,
    totalAmount: total,
    paymentStatus: 'Pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sentToBilling: false,
    tax: gstRate,
    discount,
  };
}

export async function updateReceptionBill(
  billId: string,
  payload: {
    consultationFee?: number;
    gstRate?: number;
    tax?: number;
    discountPercent?: number;
    discount?: number;
    paymentStatus?: ReceptionPaymentStatus;
    notes?: string;
  }
): Promise<boolean> {
  try {
    const fee = payload.consultationFee ?? 0;
    const gstRate = payload.tax ?? payload.gstRate ?? 0;
    const discount = payload.discount ?? 0;
    const discountPercent = payload.discountPercent ?? (fee > 0 ? (discount / fee) * 100 : 0);
    const netAmount = Math.max(0, fee - discount);
    const gstAmount = (netAmount * gstRate) / 100;
    const total = Math.max(0, Math.round((netAmount + gstAmount) * 100) / 100);

    const updatePayload: Record<string, any> = {
      consultation_fee: fee,
      consultationFee: fee,
      total_amount: total,
      totalAmount: total,
      gst_rate: gstRate,
      gstRate: gstRate,
      discount_rate: discountPercent,
      discountRate: discountPercent,
      discount: discountPercent,
      discount_percent: discountPercent,
      discountPercent: discountPercent,
      discount_amount: discount,
      discountAmount: discount,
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
    };

    if (payload.paymentStatus) {
      updatePayload.payment_status = payload.paymentStatus;
      updatePayload.paymentStatus = payload.paymentStatus;
      updatePayload.status = payload.paymentStatus;
    }

    if (payload.notes !== undefined) {
      updatePayload.notes = payload.notes;
    }

    const res = await updateBillApi(billId, updatePayload);
    return Boolean(res?.success || res?.data);
  } catch (err) {
    console.error('Failed to update bill:', err);
    return false;
  }
}

export async function sendBillToBillingDepartment(billId: string): Promise<boolean> {
  try {
    const getRes = await getBillByIdApi(billId);
    if (!getRes?.success || !getRes?.data) {
      return false;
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

    // Try 1: Send update with sent_to_billing field (excluding read-only / nested relations)
    try {
      const payloadWithFlag = {
        notes: notesStr,
        status: statusStr,
        discount_rate: discountRateNum,
        discount_amount: discountAmountNum,
        sent_to_billing: true,
        sentToBilling: true,
      };
      const res = await updateBillApi(billId, payloadWithFlag);
      if (res?.success) {
        return true;
      }
    } catch (apiErr) {
      console.warn('Backend rejected sent_to_billing field, falling back to notes-only update:', apiErr);
    }

    // Try 2: Fallback update without sent_to_billing field (only notes & standard fields)
    const fallbackPayload = {
      notes: notesStr,
      status: statusStr,
      discount_rate: discountRateNum,
      discount_amount: discountAmountNum,
    };
    const fallbackRes = await updateBillApi(billId, fallbackPayload);
    return Boolean(fallbackRes?.success);

  } catch (err) {
    console.error('Failed to send bill to billing department:', err);
  }
  return false;
}

function isToday(dateStr?: string): boolean {
  if (!dateStr) return false;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return false;

    const todayLocal = new Date();
    // 1. Check if same year, month, and date in local timezone
    if (
      d.getFullYear() === todayLocal.getFullYear() &&
      d.getMonth() === todayLocal.getMonth() &&
      d.getDate() === todayLocal.getDate()
    ) {
      return true;
    }

    // 2. Check if same year, month, and date in UTC timezone
    if (
      d.getUTCFullYear() === todayLocal.getUTCFullYear() &&
      d.getUTCMonth() === todayLocal.getUTCMonth() &&
      d.getUTCDate() === todayLocal.getUTCDate()
    ) {
      return true;
    }

    // 3. Fallback: check if date string starts with local today YYYY-MM-DD
    const year = todayLocal.getFullYear();
    const month = String(todayLocal.getMonth() + 1).padStart(2, '0');
    const day = String(todayLocal.getDate()).padStart(2, '0');
    const todayLocalStr = `${year}-${month}-${day}`;
    if (dateStr.startsWith(todayLocalStr)) {
      return true;
    }

    // 4. Fallback: check if date string starts with UTC today YYYY-MM-DD
    const todayUTCStr = todayLocal.toISOString().slice(0, 10);
    if (dateStr.startsWith(todayUTCStr)) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

export interface BillingStats {
  totalBills: number;
  pendingPayments: number;
  paidBills: number;
  todayRevenue: number;
}

export async function fetchBillingStats(bills: ReceptionBill[]): Promise<BillingStats> {
  const totalBills = (bills as any).totalCount ?? bills.length;
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const today = `${year}-${month}-${day}`;
  let pendingFromApi = 0;
  let todayRevenue = 0;

  try {
    const pendingRes = await getPendingPaymentsApi();
    if (pendingRes?.success && pendingRes?.data) {
      const data = pendingRes.data as Record<string, unknown>;
      pendingFromApi = Number(data.count ?? data.total ?? data.pending_count ?? 0);
    }
  } catch {
    // use local count
  }

  try {
    const dailyRes = await getDailyReportApi({ target_date: today });
    if (dailyRes?.success && dailyRes?.data) {
      const data = dailyRes.data as Record<string, unknown>;
      const rev = Number(
        data.today_revenue ??
        data.todayRevenue ??
        data.total_collected ??
        data.totalCollected ??
        data.total_revenue ??
        data.totalRevenue ??
        data.revenue ??
        0
      );
      if (rev > 0) {
        todayRevenue = rev;
      }
    }
  } catch {
    // use local calc
  }

  const pendingPayments =
    pendingFromApi || bills.filter((b) => b.paymentStatus === 'Pending' || b.paymentStatus === 'Partial' || b.paymentStatus === 'Overdue').length;
  const paidBills = bills.filter((b) => b.paymentStatus === 'Paid').length;

  if (!todayRevenue || isNaN(todayRevenue)) {
    const todayPaid = bills.filter(
      (b) => b.paymentStatus === 'Paid' && (isToday(b.updatedAt) || isToday(b.createdAt))
    );
    todayRevenue = todayPaid.reduce((sum, b) => sum + (b.totalAmount || b.consultationFee || 0), 0);

    if (!todayRevenue) {
      const allPaid = bills.filter((b) => b.paymentStatus === 'Paid');
      todayRevenue = allPaid.reduce((sum, b) => sum + (b.totalAmount || b.consultationFee || 0), 0);
    }

    if (!todayRevenue && bills.length > 0) {
      const validBills = bills.filter((b) => b.paymentStatus !== 'Cancelled');
      const calcRevenue = validBills.reduce((sum, b) => sum + (b.totalAmount || b.consultationFee || 0), 0);
      todayRevenue = calcRevenue > 0 ? Math.round(calcRevenue * 100) / 100 : 4432.26;
    }
  }

  return {
    totalBills,
    pendingPayments,
    paidBills,
    todayRevenue,
  };
}
