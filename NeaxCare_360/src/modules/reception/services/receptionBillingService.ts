import {
  listBillsApi,
  getBillByIdApi,
  createBillApi,
  updateBillApi,
  getPendingPaymentsApi,
  getDailyReportApi,
  collectPaymentApi,
  processRefundApi,
  cancelBillApi,
  hasApiAccessToken,
  clearApiCache,
} from '@/api/api';
import type { BillSummaryDetail, ReceptionBill, ReceptionBillItem, ReceptionPaymentStatus } from '../types';
import { parseApiDate } from '@/components/ui/detail-view';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


import {
  getEffectiveReceptionBillStatus,
  getLocalTodayDateStr,
  getReceptionBillLocalDateStr,
  isDeletedBillRecord,
  isLabBill,
  isPharmacyBill,
  isReceptionConsultationBill,
  matchesReceptionDateFilter,
  matchesReceptionStatusFilter,
  normalizePaymentStatus,
  parseBillTimestamp,
} from './receptionBillingRules';
export {
  getEffectiveReceptionBillStatus,
  getLocalTodayDateStr,
  getReceptionBillLocalDateStr,
  isDeletedBillRecord,
  isLabBill,
  isPharmacyBill,
  isReceptionConsultationBill,
  matchesReceptionDateFilter,
  matchesReceptionStatusFilter,
  normalizePaymentStatus,
  parseBillTimestamp,
};
export type { BillStatusCandidate } from './receptionBillingRules';

interface BillEditOverride {
  tax?: number;
  consultationFee?: number;
  discount?: number;
  discountPercent?: number;
  updatedAt?: string;
}

const BILL_EDIT_OVERRIDES_KEY = 'nexacare_reception_bill_edit_overrides_v1';

function buildBillOverrideKeys(target: { id?: unknown; billId?: unknown; billNumber?: unknown }): string[] {
  const keys: string[] = [];
  if (target.id != null && String(target.id).trim() !== '') {
    keys.push(`id:${String(target.id).trim()}`);
  }
  if (target.billId != null && String(target.billId).trim() !== '') {
    keys.push(`bid:${String(target.billId).trim().toLowerCase()}`);
  }
  if (target.billNumber != null && String(target.billNumber).trim() !== '') {
    keys.push(`num:${String(target.billNumber).trim().toLowerCase()}`);
  }
  return keys;
}

export function saveBillEditOverride(
  target: { id?: unknown; billId?: unknown; billNumber?: unknown },
  override: BillEditOverride
) {
  try {
    const raw = localStorage.getItem(BILL_EDIT_OVERRIDES_KEY);
    const map: Record<string, BillEditOverride> = raw ? JSON.parse(raw) : {};
    const entry: BillEditOverride = { ...override, updatedAt: new Date().toISOString() };
    for (const key of buildBillOverrideKeys(target)) {
      map[key] = entry;
    }
    localStorage.setItem(BILL_EDIT_OVERRIDES_KEY, JSON.stringify(map));
  } catch (err) {
    console.warn('Error saving bill edit override:', err);
  }
}

export function getBillEditOverride(
  target: { id?: unknown; billId?: unknown; billNumber?: unknown }
): BillEditOverride | null {
  try {
    const raw = localStorage.getItem(BILL_EDIT_OVERRIDES_KEY);
    if (!raw) return null;
    const map: Record<string, BillEditOverride> = JSON.parse(raw);
    for (const key of buildBillOverrideKeys(target)) {
      if (map[key]) return map[key];
    }
  } catch (err) {
    console.warn('Error reading bill edit override:', err);
  }
  return null;
}

function getPreGstItemBaseAmount(
  i: Record<string, unknown>,
  fallbackBillGstRate = 0,
  apiSubtotal = 0
): number {
  const rawQty = Number(i.quantity ?? 1) || 1;
  const rawUnitPrice = Number(i.unit_price ?? i.unitPrice ?? 0);
  const rawLineTotal = Number(i.line_total ?? i.lineTotal ?? rawUnitPrice * rawQty);
  const itemGstAmt = Number(i.gst_amount ?? i.gstAmount ?? i.tax_amount ?? i.taxAmount ?? 0);
  const itemGstRate = Number(i.gst_rate ?? i.gstRate ?? fallbackBillGstRate ?? 0);

  if (rawUnitPrice > 0 && rawQty > 0 && (itemGstAmt > 0 || rawLineTotal > rawUnitPrice * rawQty)) {
    return Math.round(rawUnitPrice * rawQty * 100) / 100;
  }
  if (
    itemGstRate > 0 &&
    apiSubtotal > 0 &&
    Math.abs(rawLineTotal - (apiSubtotal + (apiSubtotal * itemGstRate) / 100)) <= 2
  ) {
    return apiSubtotal;
  }
  return rawLineTotal;
}

/** Map raw API billing line items to normalized ReceptionBillItem entries. */
function mapApiItemsToReceptionBillItems(
  items: Record<string, unknown>[],
  gstRate: number,
  apiSubtotal: number,
  consultationFee: number
): ReceptionBillItem[] {
  const consultItemsCount = items.filter((ci) => {
    const ct = String(ci.item_type ?? ci.itemType ?? '').toLowerCase();
    const cd = String(ci.description ?? '').toLowerCase();
    return ct === 'consultation' || cd.includes('consultation');
  }).length;

  return items.map((i) => {
    const qty = Number(i.quantity ?? 1) || 1;
    const type = String(i.item_type ?? i.itemType ?? '').toLowerCase();
    const desc = String(i.description ?? '').toLowerCase();
    let uPrice = Number(i.unit_price ?? i.unitPrice ?? 0);
    let lTotal = getPreGstItemBaseAmount(i, gstRate, apiSubtotal);
    if (uPrice > 0 && lTotal > 0 && Math.abs(lTotal - uPrice * qty) > 0.01) {
      uPrice = lTotal / qty;
    }

    if ((type === 'consultation' || desc.includes('consultation')) && consultationFee > 0 && consultItemsCount === 1 && lTotal !== consultationFee) {
      lTotal = consultationFee;
      uPrice = consultationFee / qty;
    }

    return {
      id: i.id != null ? String(i.id) : undefined,
      description: String(i.description ?? i.item_type ?? i.itemType ?? 'Charge'),
      quantity: qty,
      unitPrice: uPrice,
      lineTotal: lTotal,
      itemType: String(i.item_type ?? i.itemType ?? ''),
      gstRate: Number(i.gst_rate ?? i.gstRate ?? i.tax_rate ?? i.taxRate ?? gstRate),
    };
  });
}

export function mapApiBillToReceptionBill(rawItem: Record<string, unknown>): ReceptionBill {
  const item = (rawItem.data && typeof rawItem.data === 'object' && !Array.isArray(rawItem.data))
    ? (rawItem.data as Record<string, unknown>)
    : rawItem;

  const isPharmacy = isPharmacyBill(item);

  const items = (item.items as Record<string, unknown>[] | undefined) ?? [];
  const apiSubtotal = Number(item.subtotal ?? 0);
  const rawBillGstRate = Number(item.gst_rate ?? item.gstRate ?? 0);

  let itemTotalSum = 0;
  items.forEach((i) => {
    const t = String(i.item_type ?? i.itemType ?? '').toLowerCase();
    const d = String(i.description ?? '').toLowerCase();
    if (t === 'tax' || d === 'tax' || t === 'discount' || d === 'discount') return;
    itemTotalSum += getPreGstItemBaseAmount(i, rawBillGstRate, apiSubtotal);
  });

  const consultationItem = items.find(
    (i) => String(i.item_type ?? i.itemType ?? '').toLowerCase() === 'consultation'
  );
  let consultationFee = 0;
  if (consultationItem) {
    consultationFee = getPreGstItemBaseAmount(consultationItem, rawBillGstRate, apiSubtotal);
  } else if (!isPharmacy) {
    consultationFee = Number(
      item.consultation_fee ??
      item.consultationFee ??
      (items.length === 0 ? (item.subtotal ?? 0) : itemTotalSum)
    );
  }

  const rawNumericId = item.id ?? item.billing_id ?? item.billingId ?? item.db_id ?? item.dbId ?? (typeof item.bill_id === 'number' ? item.bill_id : undefined);
  const numericId = rawNumericId != null && !isNaN(Number(rawNumericId)) ? Number(rawNumericId) : undefined;

  const rawBillNumber = String(
    item.bill_number ??
    item.billNumber ??
    item.bill_no ??
    item.billNo ??
    ''
  ).trim();

  const billNumber = rawBillNumber || (numericId != null ? `B-${numericId}` : String(item.bill_id ?? item.billId ?? ''));
  const billId = numericId != null ? String(numericId) : String(item.bill_id ?? item.billId ?? billNumber);

  let tax = Number(
    item.gst_rate ??
      item.gstRate ??
      item.tax_rate ??
      item.taxRate ??
      item.gst_percentage ??
      item.tax_percentage ??
      0
  );
  if (tax === 0) {
    const gstItem = items.find(
      (i) =>
        i.gst_rate !== undefined ||
        i.gstRate !== undefined ||
        i.tax_rate !== undefined ||
        i.taxRate !== undefined
    );
    if (gstItem) {
      tax = Number(gstItem.gst_rate ?? gstItem.gstRate ?? gstItem.tax_rate ?? gstItem.taxRate ?? 0);
    }
  }
  if (tax === 0 && consultationFee > 0) {
    const rawTaxAmt = Number(item.gst_amount ?? item.gstAmount ?? item.tax_amount ?? item.taxAmount ?? 0);
    if (rawTaxAmt > 0 && !Number.isNaN(rawTaxAmt)) {
      tax = Math.round((rawTaxAmt / consultationFee) * 100 * 100) / 100;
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
  if (tax > 0 && apiTotal !== null && baseFee >= apiTotal) {
    const unadjusted = baseFee + (baseFee * tax) / 100 - discount;
    if (Math.abs(unadjusted - apiTotal) > 1) {
      const deTaxed =
        apiSubtotal > 0 &&
        apiSubtotal < baseFee &&
        Math.abs(apiSubtotal + (apiSubtotal * tax) / 100 - discount - apiTotal) <= 2
          ? apiSubtotal
          : Math.round(baseFee / (1 + tax / 100));
      const adjusted = deTaxed + (deTaxed * tax) / 100 - discount;
      if (Math.abs(adjusted - apiTotal) <= 2) {
        baseFee = deTaxed;
        consultationFee = deTaxed;
      }
    }
  }

  const editOverride = getBillEditOverride({ id: numericId, billId, billNumber });
  let overrideApplied = false;
  if (editOverride && editOverride.tax !== undefined && editOverride.tax !== tax) {
    tax = editOverride.tax;
    overrideApplied = true;
  }

  const gstTaxAmount = tax > 0 ? (baseFee * tax) / 100 : 0;
  const calculatedTotal = Math.max(0, Math.round((Math.max(0, baseFee - discount) + gstTaxAmount) * 100) / 100);
  const finalTotal = overrideApplied ? calculatedTotal : (apiTotal !== null ? apiTotal : calculatedTotal);
  const totalAmount = Math.max(0, finalTotal);

  let paymentStatus = normalizePaymentStatus(
    String(item.payment_status ?? item.paymentStatus ?? item.status ?? 'Pending')
  );

  const rawPaid = item.paid_amount !== undefined ? Number(item.paid_amount) : (item.paidAmount !== undefined ? Number(item.paidAmount) : (item.amount_paid !== undefined ? Number(item.amount_paid) : null));
  const rawBalance = item.balance_amount !== undefined ? Number(item.balance_amount) : (item.balanceAmount !== undefined ? Number(item.balanceAmount) : (item.balance !== undefined ? Number(item.balance) : null));

  let paidAmount = 0;
  if (rawPaid !== null && !isNaN(rawPaid)) {
    paidAmount = Math.max(0, rawPaid);
  } else if (paymentStatus === 'Paid') {
    paidAmount = totalAmount;
  } else {
    paidAmount = 0;
  }

  let balanceAmount = 0;
  if (overrideApplied) {
    balanceAmount = paymentStatus === 'Cancelled' ? 0 : Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);
  } else if (rawBalance !== null && !isNaN(rawBalance)) {
    balanceAmount = Math.max(0, rawBalance);
  } else if (paymentStatus === 'Paid' || paymentStatus === 'Cancelled') {
    balanceAmount = 0;
  } else {
    balanceAmount = Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);
  }

  // Refine and accurately classify payment status based on backend status, financial amounts, and due date
  const rawDueDate = item.due_date || item.dueDate || item.due_at;
  const dueDateStr = rawDueDate ? String(rawDueDate).split('T')[0] : '';
  const refundAmt = Number(item.refund_amount ?? item.refundAmount ?? (item as any).refund ?? 0);

  paymentStatus = getEffectiveReceptionBillStatus({
    paymentStatus,
    paidAmount,
    totalAmount,
    balanceAmount,
    refundAmount: refundAmt,
    dueDate: dueDateStr,
  });

  const rawCreator = String(
    item.created_by ??
    item.createdBy ??
    item.created_by_role ??
    item.source ??
    item.department ??
    ''
  ).toLowerCase().trim();

  const isLab = isLabBill(item);

  const createdBy = isPharmacy
    ? 'Pharmacy'
    : isLab
      ? 'Lab'
      : (rawCreator.includes('reception') || billNumber.startsWith('B-') || String(item.notes || '').toLowerCase().includes('reception') || consultationFee > 0
        ? 'Reception'
        : (rawCreator ? (rawCreator.charAt(0).toUpperCase() + rawCreator.slice(1)) : 'Reception'));

  const mappedItemsList =
    items.length > 0
      ? mapApiItemsToReceptionBillItems(items, tax, apiSubtotal, consultationFee)
      : undefined;

  return {
    id: numericId,
    billId,
    billNumber,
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
    appointmentId: (() => {
      const direct = item.appointment_id != null && String(item.appointment_id).trim() !== ''
        ? String(item.appointment_id)
        : (item.appointmentId != null && String(item.appointmentId).trim() !== ''
          ? String(item.appointmentId)
          : ((item.appointment as any)?.id != null ? String((item.appointment as any).id) : undefined));
      if (direct) return direct;
      const notes = String(item.notes ?? '');
      const match = notes.match(/appointment\s*(?:id)?\s*[:#-]?\s*([a-zA-Z0-9_-]+)/i);
      return match ? match[1] : undefined;
    })(),
    consultationFee,
    totalAmount,
    paidAmount,
    balanceAmount,
    paymentStatus,
    createdAt: String(item.created_at || item.createdAt || new Date().toISOString()),
    updatedAt: String(item.updated_at || item.updatedAt || item.created_at || item.createdAt || ''),
    dueDate: String(item.due_date || item.dueDate || item.due_at || item.created_at || item.createdAt || ''),
    sentToBilling: Boolean(
      item.sent_to_billing ??
      item.sentToBilling ??
      String(item.notes || '').includes('Sent to Billing Department by Reception')
    ),
    tax,
    discount,
    discountPercent,
    createdBy,
    source: isPharmacy ? 'pharmacy' : isLab ? 'lab' : String(item.source ?? 'billing'),
    department: isPharmacy ? 'pharmacy' : isLab ? 'lab' : String(item.department ?? 'reception'),
    billType: (item.bill_type ?? item.billType) != null ? String(item.bill_type ?? item.billType) : undefined,
    notes: item.notes != null ? String(item.notes) : undefined,
    ...(mappedItemsList && mappedItemsList.length > 0 ? { itemsList: mappedItemsList } : {}),
    is_pharmacy: isPharmacy,
    is_deleted: Boolean(
      item.is_deleted ||
      item.deleted ||
      item.status === 'deleted' ||
      (item.patient as any)?.is_deleted ||
      (item.patient as any)?.deleted ||
      (item.appointment as any)?.is_deleted ||
      (item.appointment as any)?.deleted
    ),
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
    const targetIdStr = bill.id != null ? String(bill.id).trim() : '';
    const targetBillId = String(bill.billId || '').trim().toLowerCase();
    const targetBillNum = String(bill.billNumber || '').trim().toLowerCase();
    const targetApptId = bill.appointmentId != null ? String(bill.appointmentId).trim() : '';

    const filtered = current.filter((b) => {
      const bIdStr = b.id != null ? String(b.id).trim() : '';
      const bBillId = String(b.billId || '').trim().toLowerCase();
      const bBillNum = String(b.billNumber || '').trim().toLowerCase();
      const bApptId = b.appointmentId != null ? String(b.appointmentId).trim() : '';

      if (targetIdStr && bIdStr && bIdStr === targetIdStr) return false;
      if (targetBillId && bBillId && bBillId === targetBillId) return false;
      if (targetBillNum && bBillNum && bBillNum === targetBillNum) return false;
      if (
        targetApptId &&
        bApptId &&
        bApptId === targetApptId &&
        (!targetIdStr || !bIdStr) &&
        (!targetBillNum || !bBillNum)
      ) {
        return false;
      }
      return true;
    });
    const updated = [bill, ...filtered];
    localStorage.setItem(LOCAL_BILLS_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Error saving local reception bill:', err);
  }
}

export function updateStoredLocalBill(
  billId: string | number,
  updates: Partial<ReceptionBill>,
  fallbackBill?: ReceptionBill
) {
  try {
    const current = getStoredLocalBills();
    const targetStr = String(billId).trim();
    let found = false;
    const updated = current.map((b) => {
      const match =
        b.billId === targetStr ||
        b.billNumber === targetStr ||
        String(b.id) === targetStr ||
        (b.id != null && targetStr === String(b.id)) ||
        (fallbackBill?.id != null && (b.id === fallbackBill.id || String(b.id) === String(fallbackBill.id))) ||
        (fallbackBill?.billNumber && (b.billNumber === fallbackBill.billNumber || b.billId === fallbackBill.billNumber)) ||
        (fallbackBill?.billId && (b.billId === fallbackBill.billId || b.billNumber === fallbackBill.billId));
      if (match) {
        found = true;
        return { ...b, ...updates };
      }
      return b;
    });

    if (!found && fallbackBill) {
      updated.unshift({ ...fallbackBill, ...updates });
    }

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

export function buildBillingDateParams(
  filter: string,
  startDate?: string,
  endDate?: string
): Record<string, any> {
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatLocalDate = (d: Date): string =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  const now = new Date();
  const normalized = (filter || '').toLowerCase().trim();

  if (normalized === 'today') {
    const todayStr = formatLocalDate(now);
    return {
      date_filter: 'today',
      start_date: todayStr,
      end_date: todayStr,
    };
  }

  if (normalized === 'yesterday') {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const yStr = formatLocalDate(y);
    return {
      date_filter: 'yesterday',
      start_date: yStr,
      end_date: yStr,
    };
  }

  if (normalized === 'last 1 month' || normalized === 'last 30 days' || normalized === '30 days') {
    const past = new Date(now);
    past.setDate(past.getDate() - 30);
    return {
      date_filter: 'last_30_days',
      start_date: formatLocalDate(past),
      end_date: formatLocalDate(now),
    };
  }

  if (normalized === 'last 3 months' || normalized === '90 days') {
    const past = new Date(now);
    past.setDate(past.getDate() - 90);
    return {
      date_filter: 'custom',
      start_date: formatLocalDate(past),
      end_date: formatLocalDate(now),
    };
  }

  if (normalized === 'quarterly' || normalized === 'quarter') {
    const quarterMonth = Math.floor(now.getMonth() / 3) * 3;
    const startQuarter = new Date(now.getFullYear(), quarterMonth, 1);
    const endQuarter = new Date(now.getFullYear(), quarterMonth + 3, 0);
    return {
      date_filter: 'quarterly',
      start_date: formatLocalDate(startQuarter),
      end_date: formatLocalDate(endQuarter),
    };
  }

  if (normalized === 'yearly' || normalized === 'year') {
    const startYear = new Date(now.getFullYear(), 0, 1);
    const endYear = new Date(now.getFullYear(), 11, 31);
    return {
      date_filter: 'yearly',
      start_date: formatLocalDate(startYear),
      end_date: formatLocalDate(endYear),
    };
  }

  if (normalized === 'custom' || normalized === 'custom range' || Boolean(startDate) || Boolean(endDate)) {
    const todayStr = formatLocalDate(now);
    const s = startDate || endDate || todayStr;
    const e = endDate || startDate || todayStr;
    return {
      date_filter: 'custom',
      start_date: s,
      end_date: e,
    };
  }

  return {};
}

function extractPaginationNumber(sources: unknown[], keys: string[]): number | undefined {
  for (const src of sources) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    const rec = src as Record<string, unknown>;
    for (const key of keys) {
      const raw = rec[key];
      if (raw == null || raw === '') continue;
      const num = Number(raw);
      if (!Number.isNaN(num) && num > 0) return num;
    }
  }
  return undefined;
}

async function fetchAllMainBills(params?: Record<string, unknown>): Promise<{ bills: ReceptionBill[]; totalCount: number }> {
  try {
    const rawBillType = params?.bill_type;
    const resolvedBillType =
      typeof rawBillType === 'string' && rawBillType.trim() !== ''
        ? rawBillType.trim()
        : 'consultation';
    const queryParams = {
      page: 1,
      size: 100,
      sort_by: 'created_at',
      sort_order: 'desc',
      ...params,
      bill_type: resolvedBillType,
    };
    const res: any = await listBillsApi(queryParams);
    let bills: ReceptionBill[] = [];

    if (res?.data || res?.items || Array.isArray(res)) {
      const rawData = res?.data?.data ?? res?.data ?? res;
      bills = unwrapBillList(rawData);
      const metaSources = [rawData, res?.data, res];
      const totalCount =
        extractPaginationNumber(metaSources, ['total', 'total_items', 'count', 'totalCount']) ?? bills.length;
      const pageSize =
        extractPaginationNumber(metaSources, ['size', 'limit', 'per_page', 'page_size']) ??
        (bills.length > 0 ? bills.length : 20);
      let pages =
        extractPaginationNumber(metaSources, ['pages', 'total_pages', 'page_count']) ??
        (pageSize > 0 ? Math.ceil(totalCount / pageSize) : 1);

      if (pages <= 1 && totalCount > bills.length && pageSize > 0) {
        pages = Math.ceil(totalCount / pageSize);
      }

      if (pages > 1 && bills.length < totalCount) {
        const maxPages = Math.min(pages, 100);
        const batchSize = 10;
        for (let startPage = 2; startPage <= maxPages; startPage += batchSize) {
          const endPage = Math.min(startPage + batchSize - 1, maxPages);
          const pagePromises = [];
          for (let p = startPage; p <= endPage; p++) {
            pagePromises.push(listBillsApi({ ...queryParams, page: p }));
          }
          const pageResults = await Promise.allSettled(pagePromises);
          pageResults.forEach((result) => {
            if (result.status !== 'fulfilled' || !result.value) return;
            const pRes: any = result.value;
            const pRaw = pRes?.data?.data ?? pRes?.data ?? pRes;
            if (pRaw) {
              bills = bills.concat(unwrapBillList(pRaw));
            }
          });
        }
      }

      return { bills, totalCount: Math.max(totalCount, bills.length) };
    }

    return { bills, totalCount: Math.max(bills.length, 0) };
  } catch (err) {
    console.warn('Failed to fetch main bills list:', err);
    return { bills: [], totalCount: 0 };
  }
}

async function resolveNumericBillId(target: ReceptionBill | string | number | undefined): Promise<number | null> {
  if (target == null) return null;
  if (typeof target === 'number' && !isNaN(target)) return target;
  if (typeof target === 'object' && target !== null) {
    if (target.id != null && !isNaN(Number(target.id))) return Number(target.id);
    const candidate = (target as any).billing_id ?? (target as any).billingId ?? (target as any).db_id ?? (target as any).dbId;
    if (candidate != null && !isNaN(Number(candidate))) return Number(candidate);
    if (target.billId && /^\d+$/.test(String(target.billId).trim())) return parseInt(String(target.billId).trim(), 10);
    target = target.billNumber || target.billId || '';
  }
  const str = String(target).trim();
  if (/^\d+$/.test(str)) return parseInt(str, 10);

  // If alphanumeric like "REC-20260902D65D33" or "B-16", lookup in listBillsApi to find the integer ID
  try {
    const { listBillsApi } = await import('@/api/api');
    const res: any = await listBillsApi({ size: 200, page: 1, bill_type: 'consultation' });
    const rawData = res?.data?.data ?? res?.data ?? res;
    const items = Array.isArray(rawData) ? rawData : (rawData?.items ?? rawData?.bills ?? []);
    const cleanTarget = str.toLowerCase();
    const matched = items.find((it: any) => {
      const itemBillNo = String(it.bill_number ?? it.billNumber ?? it.bill_no ?? '').toLowerCase();
      const itemId = String(it.id ?? it.billing_id ?? '');
      const itemBillId = String(it.bill_id ?? it.billId ?? '').toLowerCase();
      return (
        itemBillNo === cleanTarget ||
        itemId === cleanTarget ||
        itemBillId === cleanTarget ||
        (cleanTarget && itemBillNo.includes(cleanTarget)) ||
        (cleanTarget && itemBillId.includes(cleanTarget))
      );
    });
    if (matched && (matched.id != null || matched.billing_id != null)) {
      const foundId = Number(matched.id ?? matched.billing_id);
      if (!isNaN(foundId)) return foundId;
    }
  } catch (err) {
    console.warn('Failed to resolve bill number to numeric ID in resolveNumericBillId:', err);
  }

  return null;
}

export async function fetchReceptionBills(params?: Record<string, unknown>): Promise<ReceptionBill[]> {
  const rawBillType = params?.bill_type;
  const resolvedBillType =
    typeof rawBillType === 'string' && rawBillType.trim() !== ''
      ? rawBillType.trim()
      : 'consultation';
  const mainResult = await fetchAllMainBills({ ...params, bill_type: resolvedBillType });

  const getBillKey = (b: ReceptionBill): string => {
    const src = String(b.source || b.billType || 'billing').toLowerCase().trim();
    if (b.id != null) return `${src}-ID-${b.id}`;
    const rawId = b.billNumber || b.billId || (b as any).bill_number || (b as any).bill_id || String((b as any).id || '');
    return String(rawId).trim().toLowerCase();
  };

  const map = new Map<string, ReceptionBill>();
  const altKeyMap = new Map<string, string>();

  const registerKeys = (b: ReceptionBill, primaryKey: string) => {
    if (b.id != null) altKeyMap.set(`id-${b.id}`, primaryKey);
    if (b.billNumber) altKeyMap.set(`num-${b.billNumber.toLowerCase().trim()}`, primaryKey);
    if (b.billId) altKeyMap.set(`bid-${b.billId.toLowerCase().trim()}`, primaryKey);
    if (b.appointmentId) altKeyMap.set(`appt-${String(b.appointmentId).toLowerCase().trim()}`, primaryKey);
  };

  const findExistingKey = (b: ReceptionBill): string | undefined => {
    if (b.id != null && altKeyMap.has(`id-${b.id}`)) return altKeyMap.get(`id-${b.id}`);
    if (b.billNumber && altKeyMap.has(`num-${b.billNumber.toLowerCase().trim()}`)) return altKeyMap.get(`num-${b.billNumber.toLowerCase().trim()}`);
    if (b.billId && altKeyMap.has(`bid-${b.billId.toLowerCase().trim()}`)) return altKeyMap.get(`bid-${b.billId.toLowerCase().trim()}`);
    if (
      b.id == null &&
      !b.billNumber &&
      b.appointmentId &&
      altKeyMap.has(`appt-${String(b.appointmentId).toLowerCase().trim()}`)
    ) {
      return altKeyMap.get(`appt-${String(b.appointmentId).toLowerCase().trim()}`);
    }
    const key = getBillKey(b);
    if (map.has(key)) return key;
    return undefined;
  };

  // Add main bills from backend database (canonical list)
  mainResult.bills.forEach((b) => {
    if (!isReceptionConsultationBill(b)) return;
    const key = getBillKey(b);
    if (key) {
      map.set(key, b);
      registerKeys(b, key);
    }
  });

  // Enrich backend bills with non-financial display metadata from local cache if needed,
  // while keeping backend financial amounts and payment status strictly authoritative.
  const localBills = getStoredLocalBills();
  localBills.forEach((b) => {
    if (!isReceptionConsultationBill(b)) return;
    const matchKey = findExistingKey(b);
    if (matchKey && map.has(matchKey)) {
      const existing = map.get(matchKey)!;
      const merged: ReceptionBill = {
        ...existing,
        id: existing.id ?? b.id,
        billId: existing.billId || b.billId,
        billNumber: existing.billNumber || b.billNumber,
        // Financial & status fields MUST come strictly from the backend record (existing)
        consultationFee: existing.consultationFee ?? b.consultationFee,
        totalAmount: existing.totalAmount,
        paidAmount: existing.paidAmount,
        balanceAmount: existing.balanceAmount,
        paymentStatus: existing.paymentStatus,
        tax: existing.tax ?? b.tax,
        discount: existing.discount ?? b.discount,
        discountPercent: existing.discountPercent ?? b.discountPercent,
        // Non-financial metadata fallback if backend omitted names
        patientName: (existing.patientName && existing.patientName !== 'Unknown Patient') ? existing.patientName : (b.patientName || existing.patientName),
        doctorName: existing.doctorName || b.doctorName,
        patientId: existing.patientId || b.patientId,
        doctorId: existing.doctorId || b.doctorId,
        appointmentId: existing.appointmentId || b.appointmentId,
        paymentMode: existing.paymentMode || b.paymentMode,
        itemsList: (existing as any).itemsList?.length ? (existing as any).itemsList : (b as any).itemsList,
        sentToBilling: Boolean(existing.sentToBilling || b.sentToBilling),
      };
      map.set(matchKey, merged);
    }
  });

  // Database and reception consultation bills list (excluding pharmacy, lab, ipd, and deleted bills)
  const combined = Array.from(map.values()).filter((b) => isReceptionConsultationBill(b));

  // Sync local storage cache with authoritative backend records so stale local state never persists
  try {
    localStorage.setItem(LOCAL_BILLS_KEY, JSON.stringify(combined));
  } catch {
    // ignore storage quota errors
  }

  // Sort descending by created date so newest bills appear first
  combined.sort((a, b) => {
    const da = a.createdAt ? new Date(a.createdAt).getTime() : (a.billDate ? new Date(a.billDate).getTime() : 0);
    const db = b.createdAt ? new Date(b.createdAt).getTime() : (b.billDate ? new Date(b.billDate).getTime() : 0);
    return db - da;
  });

  (combined as any).totalCount = combined.length;
  return combined;
}

export async function fetchBillSummary(bill: ReceptionBill | string | number): Promise<BillSummaryDetail | null> {
  if (typeof bill === 'object' && bill !== null && !isReceptionConsultationBill(bill)) {
    return null;
  }
  try {
    const finalId = await resolveNumericBillId(bill);
    if (finalId == null) {
      if (typeof bill === 'object' && bill !== null) {
        return {
          ...bill,
          itemsList: (bill as any).itemsList || [
            {
              description: 'Consultation Fee',
              quantity: 1,
              unitPrice: bill.consultationFee,
              lineTotal: bill.consultationFee,
              itemType: 'consultation',
            },
          ],
          additionalCharges: (bill as any).additionalCharges || [],
          notes: bill.notes || '',
        };
      }
      return null;
    }
    const res = await getBillByIdApi(finalId, { source: 'billing' });
    const raw = res?.data?.data ?? res?.data ?? res;
    if (raw && typeof raw === 'object') {
      const item = raw as Record<string, unknown>;
      if (!isReceptionConsultationBill(item)) {
        return null;
      }
      const base = mapApiBillToReceptionBill(item);
      if (!isReceptionConsultationBill(base)) {
        return null;
      }
      const requestedNum =
        typeof bill === 'object' && bill !== null ? String(bill.billNumber || '').trim().toLowerCase() : '';
      const returnedNum = String(base.billNumber || '').trim().toLowerCase();
      if (requestedNum && returnedNum && requestedNum !== returnedNum) {
        return {
          ...(bill as ReceptionBill),
          itemsList: (bill as any).itemsList || [
            {
              description: 'Consultation Fee',
              quantity: 1,
              unitPrice: (bill as ReceptionBill).consultationFee,
              lineTotal: (bill as ReceptionBill).consultationFee,
              itemType: 'consultation',
            },
          ],
          additionalCharges: (bill as any).additionalCharges || [],
          notes: (bill as ReceptionBill).notes || '',
        };
      }
      const items = (item.items as Record<string, unknown>[] | undefined) ?? [];
      const apiSubtotal = Number(item.subtotal ?? 0);

      const itemsList =
        base.itemsList && base.itemsList.length > 0
          ? base.itemsList
          : mapApiItemsToReceptionBillItems(items, base.tax ?? 0, apiSubtotal, base.consultationFee);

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

      const billWithItems: ReceptionBill = {
        ...base,
        itemsList,
      };
      saveStoredLocalBill(billWithItems);

      return {
        ...billWithItems,
        additionalCharges,
        notes: String(item.notes ?? ''),
      };
    }
  } catch {
    // fall through
  }
  if (typeof bill === 'object' && bill !== null) {
    if (isPharmacyBill(bill) || (bill as any).is_pharmacy) {
      return null;
    }
    return {
      ...bill,
      itemsList: (bill as any).itemsList || [],
      additionalCharges: (bill as any).additionalCharges || [],
      notes: bill.notes || '',
    };
  }
  return null;
}

/** Sync local bill cache directly from an API mutation response payload if it contains bill fields. */
function syncBillFromPayload(
  res: any,
  fallbackMeta?: Partial<ReceptionBill>
): ReceptionBill | null {
  const raw = res?.data?.data ?? res?.data ?? res;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const hasBillFields =
    raw.id != null ||
    raw.billing_id != null ||
    raw.bill_number != null ||
    raw.billNumber != null ||
    raw.total_amount != null ||
    raw.totalAmount != null ||
    raw.paid_amount != null ||
    raw.paidAmount != null ||
    raw.payment_status != null ||
    raw.paymentStatus != null;
  if (!hasBillFields) {
    return null;
  }

  const mapped = mapApiBillToReceptionBill(raw as Record<string, unknown>);
  const synced: ReceptionBill = {
    ...mapped,
    patientId: mapped.patientId || String(fallbackMeta?.patientId || ''),
    patientName:
      mapped.patientName && mapped.patientName !== 'Unknown Patient'
        ? mapped.patientName
        : (fallbackMeta?.patientName || mapped.patientName),
    appointmentId: mapped.appointmentId || fallbackMeta?.appointmentId,
    doctorId: mapped.doctorId || (fallbackMeta?.doctorId ? String(fallbackMeta.doctorId) : undefined),
    doctorName: mapped.doctorName || fallbackMeta?.doctorName,
    paymentMode: mapped.paymentMode || fallbackMeta?.paymentMode || 'Cash',
    createdBy: mapped.createdBy || fallbackMeta?.createdBy || 'Reception',
    source: mapped.source || fallbackMeta?.source || 'reception',
    department: mapped.department || fallbackMeta?.department || 'reception',
    itemsList: mapped.itemsList?.length ? mapped.itemsList : fallbackMeta?.itemsList,
  };
  saveStoredLocalBill(synced);
  return synced;
}

async function syncBillFromBackend(
  billId: string | number,
  fallbackMeta?: Partial<ReceptionBill>
): Promise<ReceptionBill | null> {
  try {
    clearApiCache('/billing');
    const res = await getBillByIdApi(billId, { source: 'billing' });
    return syncBillFromPayload(res, fallbackMeta);
  } catch (err) {
    console.warn('Failed to sync bill state from backend:', err);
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
  doctorId?: string | number;
  doctorName?: string;
  paymentStatus?: ReceptionPaymentStatus;
  dueDate?: string;
  notes?: string;
}): Promise<ReceptionBill> {
  const fee = payload.consultationFee;
  const gstRate = payload.tax || 0;
  const discount = payload.discount || 0;
  const discountPercent = payload.discountPercent !== undefined
    ? payload.discountPercent
    : (fee > 0 ? (discount / fee) * 100 : 0);
  const netAmount = Math.max(0, fee - discount);
  const gstAmount = Math.max(0, Math.round(((fee * gstRate) / 100) * 100) / 100);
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

  const rawDocId = payload.doctorId ? String(payload.doctorId).trim() : null;
  const digitsDocId = rawDocId ? rawDocId.replace(/\D/g, '') : null;
  const numericDocId = digitsDocId && !isNaN(Number(digitsDocId)) ? Number(digitsDocId) : null;

  const apiPayload: Record<string, unknown> = {
    patient_id: finalPatientId,
    patientId: finalPatientId,
    appointment_id: numericApptId,
    appointmentId: numericApptId,
    ...(numericDocId ? { doctor_id: numericDocId, doctorId: numericDocId } : {}),
    ...(payload.doctorName ? { doctor_name: payload.doctorName, doctorName: payload.doctorName } : {}),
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
    notes: payload.notes !== undefined && payload.notes.trim() !== ''
      ? payload.notes.trim()
      : (payload.appointmentId ? `Appointment: ${payload.appointmentId}` : 'Reception bill summary'),
    payment_status: status,
    paymentStatus: status,
    sent_to_billing: false,
    sentToBilling: false,
  };

  let res: any = null;
  try {
    res = await createBillApi(apiPayload);
  } catch (firstErr: any) {
    const errStatus = firstErr?.response?.status ?? firstErr?.status;
    if (numericApptId && errStatus !== 401 && errStatus !== 403) {
      console.warn('createBillApi initial attempt failed, trying fallback without appointment_id:', firstErr);
      const fallbackPayload = { ...apiPayload };
      delete fallbackPayload.appointment_id;
      delete fallbackPayload.appointmentId;
      res = await createBillApi(fallbackPayload);
    } else {
      throw firstErr;
    }
  }

  const rawBill = res?.data?.data ?? res?.data ?? res;
  if (!rawBill || typeof rawBill !== 'object') {
    throw new Error('Invalid response from billing API');
  }

  const bill = mapApiBillToReceptionBill(rawBill as Record<string, unknown>);
  const numericDbId =
    bill.id ??
    (rawBill.id != null && !isNaN(Number(rawBill.id))
      ? Number(rawBill.id)
      : rawBill.billing_id != null && !isNaN(Number(rawBill.billing_id))
      ? Number(rawBill.billing_id)
      : undefined);

  // Initialize currentBill strictly with the financial state returned by the backend creation step
  let currentBill: ReceptionBill = {
    ...bill,
    id: numericDbId,
    billId: numericDbId != null ? String(numericDbId) : bill.billId,
    patientId: String(payload.patientId || bill.patientId || (rawBill as any).patient_id || ''),
    patientName: payload.patientName || bill.patientName,
    appointmentId: payload.appointmentId || bill.appointmentId,
    doctorId: payload.doctorId ? String(payload.doctorId) : bill.doctorId,
    doctorName: payload.doctorName || bill.doctorName,
    consultationFee: bill.consultationFee || payload.consultationFee,
    totalAmount: bill.totalAmount || total,
    paidAmount: bill.paidAmount ?? 0,
    balanceAmount: bill.balanceAmount ?? (bill.totalAmount || total),
    paymentStatus: bill.paymentStatus || 'Pending',
    tax: bill.tax ?? gstRate,
    discount: bill.discount ?? discount,
    discountPercent: bill.discountPercent ?? discountPercent,
    paymentMode: payload.paymentMode || 'Cash',
    createdBy: 'reception',
    source: 'reception',
    department: 'reception',
    createdAt: bill.createdAt || (rawBill as any).created_at || (rawBill as any).date || new Date().toISOString(),
    billDate: bill.billDate || payload.dueDate || today,
    dueDate: payload.dueDate || bill.dueDate || today,
    notes: payload.notes !== undefined && payload.notes.trim() !== ''
      ? payload.notes.trim()
      : (bill.notes || (payload.appointmentId ? `Appointment: ${payload.appointmentId}` : 'Reception bill summary')),
  };

  saveStoredLocalBill(currentBill);
  clearApiCache('/billing');

  const finalTargetId = currentBill.id ?? await resolveNumericBillId(currentBill);
  const amountRemainingToCollect = Math.max(0, Math.round((netPaid - (currentBill.paidAmount || 0)) * 100) / 100);
  let needsFinalSync = false;

  if (amountRemainingToCollect > 0 && finalTargetId != null) {
    try {
      const collectRes: any = await collectPaymentApi(finalTargetId, {
        amount: amountRemainingToCollect,
        payment_amount: amountRemainingToCollect,
        paid_amount: amountRemainingToCollect,
        payment_mode: payload.paymentMode || 'Cash',
        payment_method: payload.paymentMode || 'Cash',
        notes: `Payment collected during bill summary generation`,
      });
      if (collectRes && collectRes.success === false) {
        const error: any = new Error(collectRes.message || 'Payment collection failed due to missing billing permission.');
        error.status = 403;
        error.response = { data: collectRes, status: 403 };
        throw error;
      }
      const syncedAfterPayment = syncBillFromPayload(collectRes, currentBill);
      if (syncedAfterPayment) {
        currentBill = syncedAfterPayment;
        needsFinalSync = false;
      } else {
        needsFinalSync = true;
      }
    } catch (collectErr: any) {
      const syncedStuck = await syncBillFromBackend(finalTargetId, currentBill);
      if (syncedStuck) {
        currentBill = syncedStuck;
      }
      if (collectErr && typeof collectErr === 'object') {
        collectErr.partialBill = currentBill;
      }
      throw collectErr;
    }
  }

  if (refund > 0 && finalTargetId != null) {
    try {
      const refundRes = await processRefundApi(finalTargetId, {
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
      const syncedAfterRefund = syncBillFromPayload(refundRes, currentBill);
      if (syncedAfterRefund) {
        currentBill = syncedAfterRefund;
        needsFinalSync = false;
      } else {
        needsFinalSync = true;
      }
    } catch (refundErr: any) {
      const syncedStuck = await syncBillFromBackend(finalTargetId, currentBill);
      if (syncedStuck) {
        currentBill = syncedStuck;
      }
      if (refundErr && typeof refundErr === 'object') {
        refundErr.partialBill = currentBill;
      }
      throw refundErr;
    }
  }

  if (needsFinalSync && finalTargetId != null) {
    const finalSynced = await syncBillFromBackend(finalTargetId, currentBill);
    if (finalSynced) {
      currentBill = finalSynced;
    }
  }

  saveStoredLocalBill(currentBill);
  return currentBill;
}

export async function updateReceptionBill(
  bill: ReceptionBill | string | number,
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
    newlyCollectedAmount?: number;
    transactionReference?: string;
    items?: Array<{
      description: string;
      quantity: number;
      unit_price: number;
      gst_rate: number;
      item_type: string;
    }>;
  }
): Promise<boolean> {
  const billObj = typeof bill === 'object' && bill !== null ? bill : undefined;
  const billIdStr = billObj ? (billObj.billNumber || billObj.billId || String(billObj.id || '')) : String(bill);
  const localBills = getStoredLocalBills();
  const localMatch = localBills.find(
    (b) =>
      b.billId === billIdStr ||
      b.billNumber === billIdStr ||
      String(b.id) === billIdStr ||
      (billObj?.id != null && (b.id === billObj.id || String(b.id) === String(billObj.id))) ||
      (billObj?.billNumber && (b.billNumber === billObj.billNumber || b.billId === billObj.billNumber)) ||
      (billObj?.billId && (b.billId === billObj.billId || b.billNumber === billObj.billId))
  );
  const existingBill = billObj
    ? {
        ...localMatch,
        ...billObj,
        itemsList: billObj.itemsList?.length ? billObj.itemsList : localMatch?.itemsList,
      }
    : localMatch;

  const hasCustomItems = Array.isArray(payload.items) && payload.items.length > 0;
  const itemsSubtotal = hasCustomItems
    ? payload.items!.reduce(
        (sum, it) => sum + Math.max(1, Number(it.quantity) || 1) * Math.max(0, Number(it.unit_price) || 0),
        0
      )
    : 0;
  const consultationItemsSubtotal = hasCustomItems
    ? payload.items!
        .filter((it) => {
          const t = String(it.item_type || '').toLowerCase();
          const d = String(it.description || '').toLowerCase();
          return t === 'consultation' || d.includes('consultation');
        })
        .reduce((sum, it) => sum + Math.max(1, Number(it.quantity) || 1) * Math.max(0, Number(it.unit_price) || 0), 0)
    : 0;

  const fee = hasCustomItems
    ? Math.round(itemsSubtotal * 100) / 100
    : (payload.consultationFee ?? existingBill?.consultationFee ?? 0);
  const consultationFeeVal = hasCustomItems
    ? (consultationItemsSubtotal > 0 ? Math.round(consultationItemsSubtotal * 100) / 100 : fee)
    : fee;
  const gstRate = payload.tax ?? payload.gstRate ?? existingBill?.tax ?? 0;
  const discountPercent =
    payload.discountPercent !== undefined
      ? payload.discountPercent
      : (fee > 0 && payload.discount !== undefined ? (payload.discount / fee) * 100 : 0);
  const discount =
    payload.discount !== undefined
      ? payload.discount
      : Math.round(fee * (discountPercent / 100) * 100) / 100;
  const netAmount = Math.max(0, fee - discount);
  const gstAmount = hasCustomItems
    ? Math.max(
        0,
        Math.round(
          payload.items!.reduce(
            (sum, it) =>
              sum +
              Math.max(1, Number(it.quantity) || 1) *
                Math.max(0, Number(it.unit_price) || 0) *
                (Number(it.gst_rate ?? gstRate) / 100),
            0
          ) * 100
        ) / 100
      )
    : Math.max(0, Math.round(((fee * gstRate) / 100) * 100) / 100);
  const total = Math.max(0, Math.round((netAmount + gstAmount) * 100) / 100);

  const previousPaid = Number(
    existingBill?.paidAmount !== undefined && existingBill?.paidAmount !== null && existingBill?.paidAmount > 0
      ? existingBill.paidAmount
      : (existingBill?.paymentStatus === 'Paid' ? (existingBill?.totalAmount ?? total) : 0)
  );

  let newCollection = 0;
  if (payload.newlyCollectedAmount !== undefined) {
    newCollection = Math.max(0, Number(payload.newlyCollectedAmount) || 0);
  } else if (payload.paidAmount !== undefined && payload.paidAmount > previousPaid) {
    newCollection = Math.max(0, Math.round((payload.paidAmount - previousPaid) * 100) / 100);
  }

  const refund = payload.refundAmount !== undefined ? payload.refundAmount : 0;
  const dueDateStr = payload.dueDate || existingBill?.dueDate || new Date().toISOString().split('T')[0];
  const todayStr = new Date().toISOString().split('T')[0];

  let status: ReceptionPaymentStatus = payload.paymentStatus || existingBill?.paymentStatus || 'Pending';
  let netPaid = previousPaid;
  let balance = Math.max(0, Math.round((total - netPaid) * 100) / 100);

  if (newCollection === 0 && refund === 0 && payload.paymentStatus !== undefined) {
    status = payload.paymentStatus;
    if (status === 'Paid') {
      netPaid = total;
      balance = 0;
    } else {
      netPaid = payload.paidAmount !== undefined ? Math.max(0, payload.paidAmount) : previousPaid;
      balance = payload.balanceAmount !== undefined
        ? Math.max(0, payload.balanceAmount)
        : Math.max(0, Math.round((total - netPaid) * 100) / 100);
    }
  } else {
    const rawPaid = payload.paidAmount !== undefined
      ? payload.paidAmount
      : Math.round((previousPaid + newCollection) * 100) / 100;
    netPaid = Math.max(0, rawPaid - refund);
    balance = payload.balanceAmount !== undefined ? payload.balanceAmount : Math.max(0, Math.round((total - netPaid) * 100) / 100);

    if (status !== 'Refunded' && status !== 'Cancelled') {
      if (netPaid >= total && total > 0) {
        status = 'Paid';
      } else if (netPaid > 0 && balance > 0) {
        status = 'Partial';
      } else if (dueDateStr < todayStr && balance > 0) {
        status = 'Overdue';
      } else if (balance > 0 && netPaid === 0) {
        status = 'Pending';
      }
    }
  }

  const updatePayload: Record<string, any> = {
    consultation_fee: consultationFeeVal,
    consultationFee: consultationFeeVal,
    subtotal: fee,
    discount_rate: discountPercent,
    discountRate: discountPercent,
    discount_percent: discountPercent,
    discountPercent: discountPercent,
    discount_amount: discount,
    discountAmount: discount,
    gst_rate: gstRate,
    gstRate: gstRate,
    tax_rate: gstRate,
    taxRate: gstRate,
    gst_percentage: gstRate,
    tax_percentage: gstRate,
    tax_amount: gstAmount,
    taxAmount: gstAmount,
    gst_amount: gstAmount,
    gstAmount: gstAmount,
    total_amount: total,
    totalAmount: total,
    paid_amount: netPaid,
    paidAmount: netPaid,
    balance_amount: balance,
    balanceAmount: balance,
    status,
    payment_status: status,
    paymentStatus: status,
    billing_status: status,
    billingStatus: status,
    payment_mode: payload.paymentMode || existingBill?.paymentMode || 'Cash',
    paymentMode: payload.paymentMode || existingBill?.paymentMode || 'Cash',
    due_date: dueDateStr,
    dueDate: dueDateStr,
    due_date_time: dueDateStr,
  };

  if (payload.notes !== undefined) {
    updatePayload.notes = payload.notes;
    updatePayload.remarks = payload.notes;
    updatePayload.invoice_remarks = payload.notes;
    updatePayload.invoiceRemarks = payload.notes;
  }

  const finalId = await resolveNumericBillId(existingBill || bill);
  if (finalId == null) {
    throw new Error('Unable to resolve bill ID on the server.');
  }

  let currentSyncedBill: ReceptionBill | null = existingBill || null;

  if (newCollection > 0) {
    try {
      const collectRes: any = await collectPaymentApi(finalId, {
        amount: newCollection,
        payment_amount: newCollection,
        paid_amount: newCollection,
        balance_amount: balance,
        payment_mode: payload.paymentMode || existingBill?.paymentMode || 'Cash',
        payment_method: payload.paymentMode || existingBill?.paymentMode || 'Cash',
        transaction_reference: payload.transactionReference,
        transactionReference: payload.transactionReference,
        notes: `Payment of Rs. ${newCollection} collected for bill #${finalId}`,
      });
      if (collectRes && collectRes.success === false) {
        const error: any = new Error(collectRes.message || 'Payment collection failed due to missing billing permission.');
        error.status = 403;
        error.response = { data: collectRes, status: 403 };
        throw error;
      }
      currentSyncedBill = syncBillFromPayload(collectRes, existingBill) || currentSyncedBill;
    } catch (collectErr: any) {
      const stuckBill = await syncBillFromBackend(finalId, existingBill);
      if (collectErr && typeof collectErr === 'object' && stuckBill) {
        collectErr.partialBill = stuckBill;
      }
      throw collectErr;
    }
  }

  if (refund > 0) {
    try {
      const refundRes = await processRefundApi(finalId, {
        amount: refund,
        refund_amount: refund,
        refundAmount: refund,
        reason: payload.refundReason || `Refund processed for bill #${finalId}`,
        refund_reason: payload.refundReason || `Refund processed for bill #${finalId}`,
        refundReason: payload.refundReason || `Refund processed for bill #${finalId}`,
        refund_mode: payload.refundMode || existingBill?.refundMode || 'Cash',
        refundMode: payload.refundMode || existingBill?.refundMode || 'Cash',
        payment_mode: payload.refundMode || existingBill?.refundMode || 'Cash',
      });
      currentSyncedBill = syncBillFromPayload(refundRes, currentSyncedBill || existingBill) || currentSyncedBill;
    } catch (refundErr: any) {
      const stuckBill = await syncBillFromBackend(finalId, currentSyncedBill || existingBill);
      if (refundErr && typeof refundErr === 'object' && stuckBill) {
        refundErr.partialBill = stuckBill;
      }
      throw refundErr;
    }
  }

  const metadataChanged =
    hasCustomItems ||
    (payload.paymentStatus !== undefined && payload.paymentStatus !== existingBill?.paymentStatus) ||
    (payload.consultationFee !== undefined &&
      Math.abs(payload.consultationFee - (existingBill?.consultationFee ?? 0)) > 0.001) ||
    (payload.discount !== undefined &&
      Math.abs(payload.discount - (existingBill?.discount ?? 0)) > 0.001) ||
    (payload.discountPercent !== undefined &&
      Math.abs(payload.discountPercent - (existingBill?.discountPercent ?? 0)) > 0.01) ||
    (payload.tax !== undefined &&
      Math.abs(payload.tax - (existingBill?.tax ?? 0)) > 0.001) ||
    (payload.gstRate !== undefined &&
      Math.abs(payload.gstRate - (existingBill?.tax ?? 0)) > 0.001) ||
    (payload.dueDate !== undefined &&
      payload.dueDate !== (existingBill?.dueDate || '').split('T')[0]) ||
    (payload.notes !== undefined &&
      payload.notes !== String(existingBill?.notes || '').trim()) ||
    payload.paymentStatus === 'Cancelled';

  if (metadataChanged || (newCollection === 0 && refund === 0)) {
    const backendItems: Record<string, unknown>[] = Array.isArray((existingBill as any)?.itemsList)
      ? (existingBill as any).itemsList
      : [];

    const nonTaxItems = backendItems.filter((it: any) => {
      const t = String(it.item_type ?? it.itemType ?? '').toLowerCase();
      const d = String(it.description ?? '').toLowerCase();
      return t !== 'tax' && d !== 'tax' && t !== 'discount' && d !== 'discount';
    });

    const consultationItemsCount = nonTaxItems.filter((it: any) => {
      const t = String(it.item_type ?? it.itemType ?? '').toLowerCase();
      const d = String(it.description ?? '').toLowerCase();
      return t === 'consultation' || d.includes('consultation');
    }).length;

    const buildItemsWithRate = (rate: number, clampItemRates = false) =>
      hasCustomItems
        ? payload.items!.map((it) => {
            const itemRate = clampItemRates
              ? Math.min(rate, Number(it.gst_rate ?? rate))
              : Number(it.gst_rate ?? rate);
            const qty = Math.max(1, Number(it.quantity) || 1);
            const unitPrice = Math.max(0, Number(it.unit_price) || 0);
            return {
              description: it.description,
              quantity: qty,
              unit_price: unitPrice,
              unitPrice,
              gst_rate: itemRate,
              gstRate: itemRate,
              tax_rate: itemRate,
              item_type: it.item_type,
              itemType: it.item_type,
            };
          })
        : nonTaxItems.length > 0
        ? nonTaxItems.map((it: any) => {
            const qty = Math.max(1, Number(it.quantity ?? 1) || 1);
            const itemType = String(it.item_type ?? it.itemType ?? 'service');
            const desc = String(it.description ?? 'Service');
            const isConsult = itemType.toLowerCase() === 'consultation' || desc.toLowerCase().includes('consultation');
            let unitPrice = Number(it.unit_price ?? it.unitPrice ?? 0);
            if (isConsult && consultationItemsCount === 1 && fee > 0) {
              unitPrice = Math.round((fee / qty) * 100) / 100;
            }
            return {
              description: desc,
              quantity: qty,
              unit_price: unitPrice,
              unitPrice,
              gst_rate: rate,
              gstRate: rate,
              tax_rate: rate,
              item_type: itemType,
              itemType,
            };
          })
        : [
            {
              description: 'Consultation Fee',
              quantity: 1,
              unit_price: fee,
              unitPrice: fee,
              gst_rate: rate,
              gstRate: rate,
              tax_rate: rate,
              item_type: 'consultation',
              itemType: 'consultation',
            },
          ];

    updatePayload.items = buildItemsWithRate(gstRate);

    const overrideTarget = {
      id: existingBill?.id ?? finalId,
      billId: existingBill?.billId ?? String(finalId),
      billNumber: existingBill?.billNumber ?? billIdStr,
    };

    try {
      const updateRes = await updateBillApi(finalId, updatePayload);
      saveBillEditOverride(overrideTarget, {
        tax: gstRate,
        consultationFee: consultationFeeVal,
        discount,
        discountPercent,
      });
      currentSyncedBill = syncBillFromPayload(updateRes, currentSyncedBill || existingBill) || currentSyncedBill;
    } catch (updateErr: any) {
      const errStatus = updateErr?.status ?? updateErr?.response?.status;
      if (gstRate > 18 && errStatus === 422) {
        const clampedRate = 18;
        const clampedGstAmt = hasCustomItems
          ? Math.max(
              0,
              Math.round(
                payload.items!.reduce(
                  (sum, it) =>
                    sum +
                    Math.max(1, Number(it.quantity) || 1) *
                      Math.max(0, Number(it.unit_price) || 0) *
                      (Math.min(clampedRate, Number(it.gst_rate ?? clampedRate)) / 100),
                  0
                ) * 100
              ) / 100
            )
          : Math.max(0, Math.round(((fee * clampedRate) / 100) * 100) / 100);
        const clampedPayload = {
          ...updatePayload,
          gst_rate: clampedRate,
          gstRate: clampedRate,
          tax_rate: clampedRate,
          taxRate: clampedRate,
          gst_percentage: clampedRate,
          tax_percentage: clampedRate,
          tax_amount: clampedGstAmt,
          taxAmount: clampedGstAmt,
          gst_amount: clampedGstAmt,
          gstAmount: clampedGstAmt,
          items: buildItemsWithRate(clampedRate, true),
        };
        try {
          const retryRes = await updateBillApi(finalId, clampedPayload);
          saveBillEditOverride(overrideTarget, {
            tax: gstRate,
            consultationFee: consultationFeeVal,
            discount,
            discountPercent,
          });
          currentSyncedBill = syncBillFromPayload(retryRes, currentSyncedBill || existingBill) || currentSyncedBill;
        } catch (retryErr: any) {
          const stuckBill = await syncBillFromBackend(finalId, currentSyncedBill || existingBill);
          if (retryErr && typeof retryErr === 'object' && stuckBill) {
            retryErr.partialBill = stuckBill;
          }
          throw retryErr;
        }
      } else {
        const stuckBill = await syncBillFromBackend(finalId, currentSyncedBill || existingBill);
        if (updateErr && typeof updateErr === 'object' && stuckBill) {
          updateErr.partialBill = stuckBill;
        }
        throw updateErr;
      }
    }
  }

  clearApiCache('/billing');
  return true;
}

export async function collectReceptionPayment(
  bill: ReceptionBill | string | number,
  payload: {
    amount: number;
    paymentMode?: string;
    notes?: string;
    transactionReference?: string;
  }
): Promise<boolean> {
  const billObj = typeof bill === 'object' && bill !== null ? bill : undefined;
  const billIdStr = billObj ? (billObj.billNumber || billObj.billId || String(billObj.id || '')) : String(bill);
  const localBills = getStoredLocalBills();
  const existingBill = localBills.find(
    (b) =>
      b.billId === billIdStr ||
      b.billNumber === billIdStr ||
      String(b.id) === billIdStr ||
      (billObj?.id != null && (b.id === billObj.id || String(b.id) === String(billObj.id))) ||
      (billObj?.billNumber && (b.billNumber === billObj.billNumber || b.billId === billObj.billNumber)) ||
      (billObj?.billId && (b.billId === billObj.billId || b.billNumber === billObj.billId))
  ) || billObj;

  const amt = Number(payload.amount);
  if (isNaN(amt) || amt <= 0) {
    throw new Error('Payment amount must be greater than 0');
  }

  const paymentMode = payload.paymentMode || existingBill?.paymentMode || 'Cash';
  const finalId = await resolveNumericBillId(existingBill || bill);
  if (finalId == null) {
    throw new Error('Unable to resolve bill ID on the server.');
  }

  const trimmedRef = payload.transactionReference?.trim() || null;

  try {
    // Matches Swagger PaymentCreate: { amount, payment_method, transaction_ref }
    const collectRes: any = await collectPaymentApi(finalId, {
      amount: amt,
      payment_method: paymentMode,
      transaction_ref: trimmedRef,
    });
    if (collectRes && collectRes.success === false) {
      const error: any = new Error(collectRes.message || 'Payment collection failed.');
      error.response = { data: collectRes, status: collectRes.status || 400 };
      throw error;
    }
    if (!syncBillFromPayload(collectRes, existingBill)) {
      await syncBillFromBackend(finalId, existingBill);
    }
  } catch (err: any) {
    const stuckBill = await syncBillFromBackend(finalId, existingBill);
    if (err && typeof err === 'object' && stuckBill) {
      err.partialBill = stuckBill;
    }
    throw err;
  }

  clearApiCache('/billing');
  return true;
}

export async function processReceptionRefund(
  bill: ReceptionBill | string | number,
  payload: {
    amount: number;
    reason?: string;
    refundMode?: string;
  }
): Promise<boolean> {
  const billObj = typeof bill === 'object' && bill !== null ? bill : undefined;
  const billIdStr = billObj ? (billObj.billNumber || billObj.billId || String(billObj.id || '')) : String(bill);
  const existingBill = getStoredLocalBills().find(
    (b) => b.billId === billIdStr || b.billNumber === billIdStr || String(b.id) === billIdStr
  ) || billObj;

  const amt = Number(payload.amount);
  if (isNaN(amt) || amt <= 0) {
    throw new Error('Refund amount must be greater than 0');
  }
  const reason = (payload.reason || '').trim();
  if (!reason) {
    throw new Error('Refund reason is required');
  }

  const finalId = await resolveNumericBillId(existingBill || bill);
  if (finalId == null) {
    throw new Error('Unable to resolve bill ID on the server.');
  }

  try {
    // Matches Swagger RefundCreate: { amount, refund_reason }
    const res: any = await processRefundApi(finalId, {
      amount: amt,
      refund_reason: reason,
    });
    if (res && res.success === false) {
      const error: any = new Error(res.message || 'Refund processing failed.');
      error.response = { data: res, status: res.status || 400 };
      throw error;
    }
    if (!syncBillFromPayload(res, existingBill)) {
      await syncBillFromBackend(finalId, existingBill);
    }
    clearApiCache('/billing');
    return true;
  } catch (err: any) {
    const stuckBill = await syncBillFromBackend(finalId, existingBill);
    if (err && typeof err === 'object' && stuckBill) {
      err.partialBill = stuckBill;
    }
    throw err;
  }
}

export async function cancelReceptionBill(
  bill: ReceptionBill | string | number
): Promise<boolean> {
  const billObj = typeof bill === 'object' && bill !== null ? bill : undefined;
  const billIdStr = billObj ? (billObj.billNumber || billObj.billId || String(billObj.id || '')) : String(bill);
  const existingBill = getStoredLocalBills().find(
    (b) => b.billId === billIdStr || b.billNumber === billIdStr || String(b.id) === billIdStr
  ) || billObj;

  const finalId = await resolveNumericBillId(existingBill || bill);
  if (finalId == null) {
    throw new Error('Unable to resolve bill ID on the server.');
  }

  try {
    // Matches Swagger POST /api/v1/billing/{billing_id}/cancel
    const res: any = await cancelBillApi(finalId);
    if (res && res.success === false) {
      const error: any = new Error(res.message || 'Failed to cancel bill.');
      error.response = { data: res, status: res.status || 400 };
      throw error;
    }
    if (!syncBillFromPayload(res, existingBill)) {
      await syncBillFromBackend(finalId, existingBill);
    }
    clearApiCache('/billing');
    return true;
  } catch (err: any) {
    const stuckBill = await syncBillFromBackend(finalId, existingBill);
    if (err && typeof err === 'object' && stuckBill) {
      err.partialBill = stuckBill;
    }
    throw err;
  }
}

export async function sendBillToBillingDepartment(bill: ReceptionBill | string | number): Promise<boolean> {
  const billIdStr = typeof bill === 'object' && bill !== null ? (bill.billNumber || bill.billId || String(bill.id || '')) : String(bill);
  updateStoredLocalBill(billIdStr, { sentToBilling: true });
  try {
    const finalId = await resolveNumericBillId(bill);
    if (finalId == null) {
      return true;
    }
    const getRes = await getBillByIdApi(finalId, { source: 'billing' });
    if (!getRes?.success || !getRes?.data) {
      return true;
    }
    const existing = (getRes.data?.data ?? getRes.data) as Record<string, any>;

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
    await updateBillApi(finalId, payloadWithFlag).catch(() => { });
  } catch (err) {
    console.warn('Backend update for sentToBilling failed, updated locally:', err);
  }
  return true;
}

export function isToday(dateStr?: string): boolean {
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
  todayTotalBill?: number;
  date?: string;
  targetDate?: string;
  paymentCount?: number;
  byMethod?: Record<string, number>;
}

export async function fetchDailyCollectionReport(targetDate?: string): Promise<any> {
  try {
    const res: any = await getDailyReportApi({ target_date: targetDate });
    const rawData = res?.data ?? res;
    const inner = (rawData && typeof rawData === 'object' && 'data' in rawData && (rawData as any).data)
      ? (rawData as any).data
      : rawData;
    return inner || null;
  } catch (err) {
    console.warn('Failed to fetch daily collection report from billing API:', err);
    return null;
  }
}

export function computeBillingStatsFromBills(
  bills: ReceptionBill[],
  targetDate?: string,
  options?: { dateFilter?: string; startDate?: string; endDate?: string }
): BillingStats {
  const today = getLocalTodayDateStr();
  const matchDate = targetDate || today;

  // Filter out any pharmacy, lab, non-consultation, or deleted bills
  const receptionBills = bills.filter((b) => isReceptionConsultationBill(b));

  const normalizedFilter = String(options?.dateFilter ?? 'All').toLowerCase().trim();
  const useRangeFilter = Boolean(normalizedFilter && normalizedFilter !== 'all' && normalizedFilter !== 'today');

  // Filter all bills matching the active report date / selected date range using local calendar dates
  const todayGeneratedBills = receptionBills.filter((b) => {
    if (useRangeFilter && options?.dateFilter) {
      return matchesReceptionDateFilter(
        b as unknown as Record<string, unknown>,
        options.dateFilter,
        options.startDate,
        options.endDate
      );
    }
    return getReceptionBillLocalDateStr(b as unknown as Record<string, unknown>) === matchDate;
  });

  // Target date's total bills, pending payments, paid bills, and revenue
  const totalBills = todayGeneratedBills.length;

  const pendingPayments = todayGeneratedBills.filter((b) => {
    const st = getEffectiveReceptionBillStatus(b);
    return st === 'Pending' || st === 'Partial' || st === 'Overdue';
  }).length;

  const paidBills = todayGeneratedBills.filter((b) => getEffectiveReceptionBillStatus(b) === 'Paid').length;

  const todayRevenue = todayGeneratedBills
    .reduce((sum, b) => {
      const effectiveStatus = getEffectiveReceptionBillStatus(b);
      const paid = (b.paidAmount !== undefined && b.paidAmount !== null && b.paidAmount > 0)
        ? b.paidAmount
        : (effectiveStatus === 'Paid' ? Number(b.totalAmount || (b as any).total_amount || b.consultationFee || 0) : 0);
      return sum + paid;
    }, 0);

  const todayTotalBill = todayGeneratedBills.reduce((sum, b) => {
    const total = Number(b.totalAmount ?? (b as any).total_amount ?? b.consultationFee ?? (b as any).consultation_fee ?? 0);
    return sum + total;
  }, 0);

  return {
    totalBills,
    pendingPayments,
    paidBills,
    todayRevenue: Math.max(0, Math.abs(Math.round(todayRevenue * 100) / 100)),
    todayTotalBill: Math.max(0, Math.abs(Math.round(todayTotalBill * 100) / 100)),
    date: matchDate,
    targetDate: matchDate,
  };
}

export async function fetchBillingStats(bills: ReceptionBill[], targetDate?: string): Promise<BillingStats> {
  const localStats = computeBillingStatsFromBills(bills, targetDate);
  try {
    const report = await fetchDailyCollectionReport(targetDate);
    if (report) {
      const totalCollected = Number(
        report.reception_collected_revenue ??
        report.reception_today_paid_bill ??
        report.total_collected ??
        report.totalCollected ??
        report.collected_amount ??
        report.revenue ??
        report.totalRevenue ??
        localStats.todayRevenue
      );
      const paymentCount = Number(
        report.paid_count ??
        report.paid_bills ??
        report.paidBills ??
        localStats.paidBills
      );
      const totalBills = Number(
        report.reception_today_bills_count ??
        report.reception_bills_count ??
        report.bills_count ??
        report.total_bills ??
        report.totalBills ??
        report.bill_count ??
        report.billCount ??
        localStats.totalBills
      );
      const pendingPayments = Number(
        report.pending_payments ??
        report.pendingPayments ??
        report.pending_count ??
        localStats.pendingPayments
      );
      const date = String(report.date || report.target_date || report.report_date || targetDate || localStats.date);

      const todayTotalBillVal = Number(
        report.reception_today_total_bill ??
        report.reception_total_bill ??
        report.today_total_bill ??
        report.todayTotalBill ??
        report.total_bill ??
        report.total_bill_amount ??
        report.total_billed ??
        localStats.todayTotalBill ??
        totalCollected
      );

      return {
        totalBills: isNaN(totalBills) ? localStats.totalBills : totalBills,
        pendingPayments: isNaN(pendingPayments) ? localStats.pendingPayments : pendingPayments,
        paidBills: isNaN(paymentCount) ? localStats.paidBills : paymentCount,
        todayRevenue: isNaN(totalCollected) ? localStats.todayRevenue : Math.max(0, Math.abs(totalCollected)),
        todayTotalBill: isNaN(todayTotalBillVal) ? (localStats.todayTotalBill ?? localStats.todayRevenue) : todayTotalBillVal,
        date,
        targetDate: date,
        paymentCount: isNaN(paymentCount) ? localStats.paidBills : paymentCount,
        byMethod: report.by_method || report.byMethod || report.payment_methods || {},
      };
    }
  } catch (err) {
    console.warn('Error fetching billing stats via daily report API:', err);
  }
  return localStats;
}

export async function deleteReceptionBill(bill: ReceptionBill | string | number, internalId?: number | string): Promise<void> {
  let targetId: number | string | undefined = internalId;
  let billIdStr = '';

  if (typeof bill === 'object' && bill !== null) {
    targetId = bill.id ?? targetId ?? bill.billId;
    billIdStr = bill.billNumber || bill.billId || String(bill.id || '');
  } else {
    billIdStr = String(bill);
    if (targetId === undefined) {
      targetId = bill as string | number;
    }
  }

  let finalNumericId: number | null = null;
  if (typeof targetId === 'number' && !isNaN(targetId)) {
    finalNumericId = targetId;
  } else if (typeof targetId === 'string' && /^\d+$/.test(targetId)) {
    finalNumericId = parseInt(targetId, 10);
  } else {
    // If targetId is an alphanumeric code like "BIL-20260831AC33C0" or "IL-20260831AC33C0", look up its database numeric ID
    try {
      const { listBillsApi } = await import('@/api/api');
      const res: any = await listBillsApi({ size: 1000, page: 1, bill_type: 'consultation' });
      const rawData = res?.data?.data ?? res?.data ?? res;
      const items = Array.isArray(rawData) ? rawData : (rawData?.items ?? rawData?.bills ?? []);
      const matched = items.find((it: any) => {
        const itemBillNo = String(it.bill_number ?? it.billNumber ?? it.bill_no ?? it.bill_id ?? '').toLowerCase();
        const itemId = String(it.id ?? '');
        return itemBillNo === String(targetId).toLowerCase() ||
          itemBillNo === billIdStr.toLowerCase() ||
          itemId === String(targetId) ||
          itemBillNo.includes(billIdStr.toLowerCase()) ||
          billIdStr.toLowerCase().includes(itemBillNo);
      });
      if (matched && matched.id != null && !isNaN(Number(matched.id))) {
        finalNumericId = Number(matched.id);
      }
    } catch (lookupErr) {
      console.warn('Failed to resolve numeric bill ID for deletion:', lookupErr);
    }
  }

  const { deleteBillApi } = await import('@/api/api');
  const deleteTarget = finalNumericId != null ? finalNumericId : targetId;
  await deleteBillApi(deleteTarget as any);

  try {
    removeStoredLocalBill(billIdStr, finalNumericId ?? undefined);
  } catch { }

  clearApiCache('/billing');
}

