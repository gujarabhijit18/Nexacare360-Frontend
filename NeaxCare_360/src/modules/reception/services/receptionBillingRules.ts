export type ReceptionPaymentStatus =
  | 'Pending'
  | 'Paid'
  | 'Partial'
  | 'Cancelled'
  | 'Overdue'
  | 'Refunded';

export interface BillStatusCandidate {
  paymentStatus?: string;
  status?: string;
  payment_status?: string;
  paidAmount?: number;
  paid_amount?: number;
  totalAmount?: number;
  total_amount?: number;
  balanceAmount?: number;
  balance_amount?: number;
  refundAmount?: number;
  refund_amount?: number;
  refund?: number;
  dueDate?: string;
  due_date?: string;
  due_at?: string;
}

export function getLocalTodayDateStr(referenceDate: Date = new Date()): string {
  return `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}-${String(referenceDate.getDate()).padStart(2, '0')}`;
}

/**
 * Parse a backend timestamp or YYYY-MM-DD date string into a valid local Date.
 * Naive ISO datetimes without an offset are treated as UTC (matching parseApiDate),
 * while bare YYYY-MM-DD dates stay anchored to local midnight.
 */
export function parseBillTimestamp(raw?: unknown): Date | null {
  if (raw == null || raw === '') return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  let str = String(raw).trim();
  if (!str) return null;

  const ymdOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (ymdOnly) {
    const d = new Date(Number(ymdOnly[1]), Number(ymdOnly[2]) - 1, Number(ymdOnly[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(str)) {
    str += 'Z';
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Resolve a bill's canonical local YYYY-MM-DD date string so the table Bill Date
 * column, table date filter, and KPI summary cards evaluate dates identically.
 */
export function getReceptionBillLocalDateStr(bill: Record<string, unknown> | null | undefined): string {
  if (!bill || typeof bill !== 'object') return '';
  const raw =
    bill.createdAt ??
    bill.created_at ??
    bill.billDate ??
    bill.bill_date ??
    bill.date;
  if (raw == null || raw === '') return '';

  const parsed = parseBillTimestamp(raw);
  if (parsed) {
    return getLocalTodayDateStr(parsed);
  }
  const str = String(raw).trim();
  return /^\d{4}-\d{2}-\d{2}/.test(str) ? str.substring(0, 10) : '';
}

/**
 * Shared reception bill date-range matcher used by both UI table filtering and KPI stats.
 */
export function matchesReceptionDateFilter(
  bill: Record<string, unknown>,
  dateFilter: string,
  startDate?: string,
  endDate?: string,
  referenceDate: Date = new Date()
): boolean {
  const norm = String(dateFilter ?? 'All').toLowerCase().trim();
  if (!norm || norm === 'all') return true;

  const billLocalDate = getReceptionBillLocalDateStr(bill);
  if (!billLocalDate) {
    if ((norm === 'custom' || norm === 'custom range') && !startDate && !endDate) {
      return true;
    }
    return false;
  }

  const todayStr = getLocalTodayDateStr(referenceDate);

  if (norm === 'today') {
    return billLocalDate === todayStr;
  }

  if (norm === 'yesterday') {
    const y = new Date(referenceDate);
    y.setDate(y.getDate() - 1);
    return billLocalDate === getLocalTodayDateStr(y);
  }

  if (norm === 'last 1 month' || norm === 'last 30 days' || norm === '30 days') {
    const start = new Date(referenceDate);
    start.setDate(start.getDate() - 30);
    return billLocalDate >= getLocalTodayDateStr(start) && billLocalDate <= todayStr;
  }

  if (norm === 'last 3 months' || norm === '90 days') {
    const start = new Date(referenceDate);
    start.setDate(start.getDate() - 90);
    return billLocalDate >= getLocalTodayDateStr(start) && billLocalDate <= todayStr;
  }

  if (norm === 'quarterly' || norm === 'quarter') {
    const qMonth = Math.floor(referenceDate.getMonth() / 3) * 3;
    const qStart = new Date(referenceDate.getFullYear(), qMonth, 1);
    const qEnd = new Date(referenceDate.getFullYear(), qMonth + 3, 0);
    return billLocalDate >= getLocalTodayDateStr(qStart) && billLocalDate <= getLocalTodayDateStr(qEnd);
  }

  if (norm === 'yearly' || norm === 'year') {
    const yStart = new Date(referenceDate.getFullYear(), 0, 1);
    const yEnd = new Date(referenceDate.getFullYear(), 11, 31);
    return billLocalDate >= getLocalTodayDateStr(yStart) && billLocalDate <= getLocalTodayDateStr(yEnd);
  }

  if (norm === 'this week') {
    const startOfWeek = new Date(referenceDate);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 6);
    return billLocalDate >= getLocalTodayDateStr(startOfWeek) && billLocalDate <= getLocalTodayDateStr(endOfWeek);
  }

  if (norm === 'this month') {
    const mStart = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
    const mEnd = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 0);
    return billLocalDate >= getLocalTodayDateStr(mStart) && billLocalDate <= getLocalTodayDateStr(mEnd);
  }

  if (norm === 'custom' || norm === 'custom range') {
    if (startDate && billLocalDate < startDate) return false;
    if (endDate && billLocalDate > endDate) return false;
    return true;
  }

  return true;
}

export function normalizePaymentStatus(raw?: string): ReceptionPaymentStatus {
  const s = String(raw ?? 'Pending').toLowerCase().trim();
  if (s === 'paid' || s === 'completed' || s === 'success' || s === 'checked out' || s === 'checked-out') return 'Paid';
  if (s === 'partial' || s === 'partially paid' || s === 'partially_paid' || s === 'partially') return 'Partial';
  if (s === 'cancelled' || s === 'canceled') return 'Cancelled';
  if (s === 'overdue' || s === 'expired') return 'Overdue';
  if (s === 'refunded' || s === 'refund') return 'Refunded';
  if (s === 'unpaid' || s === 'due' || s === 'pending') return 'Pending';
  return 'Pending';
}

export function getEffectiveReceptionBillStatus(
  bill: BillStatusCandidate,
  referenceDate: Date = new Date()
): ReceptionPaymentStatus {
  const normalizedRaw = normalizePaymentStatus(
    String(bill.paymentStatus ?? bill.payment_status ?? bill.status ?? 'Pending')
  );
  if (normalizedRaw === 'Cancelled') return 'Cancelled';

  const totalAmount = Math.max(0, Number(bill.totalAmount ?? bill.total_amount ?? 0));
  const rawPaid = bill.paidAmount ?? bill.paid_amount;
  const paidAmount =
    rawPaid !== undefined && rawPaid !== null && !Number.isNaN(Number(rawPaid))
      ? Math.max(0, Number(rawPaid))
      : normalizedRaw === 'Paid'
      ? totalAmount
      : 0;
  const rawBalance = bill.balanceAmount ?? bill.balance_amount;
  const balanceAmount =
    rawBalance !== undefined && rawBalance !== null && !Number.isNaN(Number(rawBalance))
      ? Math.max(0, Number(rawBalance))
      : normalizedRaw === 'Paid'
      ? 0
      : Math.max(0, Math.round((totalAmount - paidAmount) * 100) / 100);
  const refundAmt = Number(bill.refundAmount ?? bill.refund_amount ?? bill.refund ?? 0);
  const rawDueDate = bill.dueDate ?? bill.due_date ?? bill.due_at;
  const dueDateStr = rawDueDate ? String(rawDueDate).split('T')[0].trim() : '';
  const localTodayStr = getLocalTodayDateStr(referenceDate);

  if (normalizedRaw === 'Refunded' || (refundAmt > 0 && paidAmount > 0 && refundAmt >= paidAmount)) {
    return 'Refunded';
  }
  if ((paidAmount >= totalAmount && totalAmount > 0 && balanceAmount <= 0) || (normalizedRaw === 'Paid' && balanceAmount <= 0)) {
    return 'Paid';
  }
  if ((paidAmount > 0 && balanceAmount > 0) || normalizedRaw === 'Partial') {
    return 'Partial';
  }
  if ((/^\d{4}-\d{2}-\d{2}$/.test(dueDateStr) && dueDateStr < localTodayStr && balanceAmount > 0) || normalizedRaw === 'Overdue') {
    return 'Overdue';
  }
  return 'Pending';
}

export function matchesReceptionStatusFilter(
  bill: BillStatusCandidate,
  statusFilter: string,
  referenceDate: Date = new Date()
): boolean {
  const rawFilter = String(statusFilter ?? '').trim().toLowerCase();
  if (!rawFilter || rawFilter === 'all' || rawFilter === 'all status') {
    return true;
  }
  const effectiveStatus = getEffectiveReceptionBillStatus(bill, referenceDate);
  return effectiveStatus.toLowerCase() === normalizePaymentStatus(rawFilter).toLowerCase();
}

export function isDeletedBillRecord(bill: unknown): boolean {
  if (!bill || typeof bill !== 'object') return false;
  const rec = bill as Record<string, unknown>;
  const patient = rec.patient as Record<string, unknown> | undefined;
  const appointment = rec.appointment as Record<string, unknown> | undefined;
  return Boolean(
    rec.is_deleted ||
      rec.deleted ||
      String(rec.status ?? '').toLowerCase().trim() === 'deleted' ||
      patient?.is_deleted ||
      patient?.deleted ||
      rec.patient_is_deleted ||
      appointment?.is_deleted ||
      appointment?.deleted
  );
}

export function isPharmacyBill(rawItem: unknown): boolean {
  if (!rawItem || typeof rawItem !== 'object') return false;
  const outer = rawItem as Record<string, unknown>;
  const item =
    outer.data && typeof outer.data === 'object' && !Array.isArray(outer.data)
      ? (outer.data as Record<string, unknown>)
      : outer;

  if (
    item.is_pharmacy === true ||
    item.isPharmacy === true ||
    item.is_pharmacy_bill === true ||
    item.isPharmacyBill === true
  ) {
    return true;
  }

  const explicitBillType = String(item.bill_type ?? item.billType ?? '').toLowerCase().trim();
  const explicitSource = `${String(item.source ?? '')} ${String(item.source_type ?? '')} ${String(item.sourceType ?? '')} ${String(item.department ?? '')} ${String(item.department_name ?? '')}`
    .toLowerCase()
    .trim();

  if (explicitBillType === 'pharmacy') {
    return true;
  }
  if (
    (explicitBillType === 'consultation' || explicitBillType === 'ipd') &&
    !explicitSource.includes('pharmacy') &&
    !explicitSource.includes('pharma')
  ) {
    return false;
  }

  // Structured source / department / creator role markers
  if (
    explicitSource.includes('pharmacy') ||
    explicitSource.includes('pharma') ||
    explicitSource.includes('dispense')
  ) {
    return true;
  }

  const role = `${String(item.created_by_role ?? '')} ${String(item.createdByRole ?? '')} ${String(item.created_by ?? '')} ${String(item.createdBy ?? '')}`
    .toLowerCase()
    .trim();
  if (role.includes('pharmacist') || role.includes('pharmacy') || role.includes('pharma')) {
    return true;
  }

  const rawType = `${String(item.record_type ?? '')} ${String(item.recordType ?? '')} ${explicitBillType} ${String(item.type ?? '')} ${String(item.category ?? '')} ${String(item.invoice_type ?? '')} ${String(item.invoiceType ?? '')}`
    .toLowerCase()
    .trim();
  if (
    rawType.includes('pharmacy') ||
    rawType.includes('dispense') ||
    rawType === 'pharmacy_item'
  ) {
    return true;
  }

  // Structured pharmacy/prescription/dispense bill or invoice prefixes
  const billNum = `${String(item.bill_number ?? '')} ${String(item.billNumber ?? '')} ${String(item.bill_no ?? '')} ${String(item.billNo ?? '')} ${String(item.invoice_number ?? '')} ${String(item.invoiceNumber ?? '')} ${String(item.billId ?? '')} ${String(item.bill_id ?? '')}`.trim();
  if (
    /(?:^|\s)(PHR|RX|PHARM|DISP)-/i.test(billNum) ||
    /-(PHR|RX|PHARM|DISP)(?:$|\s)/i.test(billNum)
  ) {
    return true;
  }

  // Structured header pharmacy foreign keys
  if (
    item.prescription_id != null ||
    item.prescriptionId != null ||
    item.dispense_id != null ||
    item.dispenseId != null ||
    item.medicine_id != null ||
    item.medicineId != null ||
    item.drug_id != null ||
    item.drugId != null
  ) {
    return true;
  }

  // Structured line-item pharmacy markers (item_type or pharmacy foreign keys)
  let rawItems: unknown =
    item.items ??
    item.bill_items ??
    item.invoice_items ??
    item.itemsList ??
    item.line_items ??
    item.lineItems ??
    item.components ??
    item.details ??
    item.bill_details ??
    item.billDetails ??
    item.lines;

  if (typeof rawItems === 'string') {
    try {
      rawItems = JSON.parse(rawItems);
    } catch {
      rawItems = [];
    }
  }

  const items = Array.isArray(rawItems) ? (rawItems as Record<string, unknown>[]) : [];
  if (items.length > 0) {
    const hasPharmacyItem = items.some((it) => {
      if (!it || typeof it !== 'object') return false;
      const itType = String(it.item_type ?? it.itemType ?? it.type ?? it.category ?? '')
        .toLowerCase()
        .trim();
      return (
        itType === 'pharmacy_item' ||
        itType === 'pharmacy' ||
        itType === 'pharmacy_sale' ||
        itType === 'dispense' ||
        it.medicine_id != null ||
        it.medicineId != null ||
        it.prescription_id != null ||
        it.prescriptionId != null ||
        it.drug_id != null ||
        it.drugId != null ||
        it.dispense_id != null ||
        it.dispenseId != null ||
        it.batch_no != null ||
        it.batchNo != null ||
        it.expiry_date != null ||
        it.expiryDate != null
      );
    });
    if (hasPharmacyItem) {
      return true;
    }
  }

  let rawCharges: unknown = item.additionalCharges ?? item.charges ?? item.additional_charges;
  if (typeof rawCharges === 'string') {
    try {
      rawCharges = JSON.parse(rawCharges);
    } catch {
      rawCharges = [];
    }
  }
  const additionalCharges = Array.isArray(rawCharges) ? (rawCharges as Record<string, unknown>[]) : [];
  if (additionalCharges.length > 0) {
    const hasPharmacyCharge = additionalCharges.some((it) => {
      if (!it || typeof it !== 'object') return false;
      const type = String(it.type ?? it.category ?? it.item_type ?? '').toLowerCase().trim();
      return type === 'pharmacy' || type === 'pharmacy_item' || type === 'pharmacy_sale';
    });
    if (hasPharmacyCharge) {
      return true;
    }
  }

  return false;
}

export function isLabBill(rawItem: unknown): boolean {
  if (!rawItem || typeof rawItem !== 'object') return false;
  const outer = rawItem as Record<string, unknown>;
  const item =
    outer.data && typeof outer.data === 'object' && !Array.isArray(outer.data)
      ? (outer.data as Record<string, unknown>)
      : outer;

  if (
    item.is_lab === true ||
    item.isLab === true ||
    item.is_lab_bill === true ||
    item.isLabBill === true
  ) {
    return true;
  }

  const explicitBillType = String(item.bill_type ?? item.billType ?? '').toLowerCase().trim();
  if (explicitBillType === 'lab' || explicitBillType === 'laboratory' || explicitBillType === 'pathology') {
    return true;
  }

  const explicitSource = `${String(item.source ?? '')} ${String(item.source_type ?? '')} ${String(item.sourceType ?? '')} ${String(item.department ?? '')} ${String(item.department_name ?? '')}`
    .toLowerCase()
    .trim();
  const sourceTokens = explicitSource.split(/[\s,;|/]+/).filter(Boolean);
  if (
    sourceTokens.includes('lab') ||
    explicitSource.includes('laboratory') ||
    explicitSource.includes('pathology')
  ) {
    return true;
  }

  const billNum = `${String(item.bill_number ?? '')} ${String(item.billNumber ?? '')} ${String(item.bill_no ?? '')} ${String(item.billNo ?? '')} ${String(item.invoice_number ?? '')} ${String(item.invoiceNumber ?? '')} ${String(item.billId ?? '')} ${String(item.bill_id ?? '')}`.trim();
  if (
    /(?:^|\s)(LAB|PATH)-/i.test(billNum) ||
    /-(LAB|PATH)(?:$|\s)/i.test(billNum)
  ) {
    return true;
  }

  if (
    item.lab_order_id != null ||
    item.labOrderId != null ||
    item.lab_test_id != null ||
    item.labTestId != null ||
    item.lab_request_id != null ||
    item.labRequestId != null
  ) {
    return true;
  }

  let rawItems: unknown =
    item.items ??
    item.bill_items ??
    item.invoice_items ??
    item.itemsList ??
    item.line_items ??
    item.lineItems ??
    item.components ??
    item.details ??
    item.bill_details ??
    item.billDetails ??
    item.lines;

  if (typeof rawItems === 'string') {
    try {
      rawItems = JSON.parse(rawItems);
    } catch {
      rawItems = [];
    }
  }

  const items = Array.isArray(rawItems) ? (rawItems as Record<string, unknown>[]) : [];
  const relevantItems = items.filter((it) => {
    if (!it || typeof it !== 'object') return false;
    const itType = String(it.item_type ?? it.itemType ?? it.type ?? '').toLowerCase().trim();
    const desc = String(it.description ?? '').toLowerCase().trim();
    return itType !== 'tax' && itType !== 'discount' && desc !== 'tax' && desc !== 'discount';
  });

  if (relevantItems.length > 0) {
    const hasConsultItem = relevantItems.some((it) => {
      const itType = String(it.item_type ?? it.itemType ?? it.type ?? '').toLowerCase().trim();
      return itType === 'consultation';
    });
    const allLabItems = relevantItems.every((it) => {
      const itType = String(it.item_type ?? it.itemType ?? it.type ?? it.category ?? '').toLowerCase().trim();
      return itType === 'lab' || itType === 'lab_test' || itType === 'laboratory' || itType === 'pathology';
    });
    if (!hasConsultItem && allLabItems) {
      return true;
    }
  }

  return false;
}

export function isReceptionConsultationBill(rawItem: unknown): boolean {
  if (!rawItem || typeof rawItem !== 'object') return false;
  if (isDeletedBillRecord(rawItem) || isPharmacyBill(rawItem) || isLabBill(rawItem)) {
    return false;
  }

  const outer = rawItem as Record<string, unknown>;
  const item =
    outer.data && typeof outer.data === 'object' && !Array.isArray(outer.data)
      ? (outer.data as Record<string, unknown>)
      : outer;

  const explicitBillType = String(item.bill_type ?? item.billType ?? '').toLowerCase().trim();
  if (
    explicitBillType &&
    explicitBillType !== 'consultation' &&
    explicitBillType !== 'opd' &&
    explicitBillType !== 'reception'
  ) {
    return false;
  }

  const explicitSource = String(item.source ?? item.source_type ?? item.sourceType ?? '')
    .toLowerCase()
    .trim();
  if (
    explicitSource === 'lab' ||
    explicitSource === 'pharmacy' ||
    explicitSource === 'ipd' ||
    explicitSource === 'discharge'
  ) {
    return false;
  }

  const billNum = `${String(item.bill_number ?? '')} ${String(item.billNumber ?? '')} ${String(item.bill_no ?? '')} ${String(item.billNo ?? '')} ${String(item.invoice_number ?? '')} ${String(item.invoiceNumber ?? '')} ${String(item.billId ?? '')} ${String(item.bill_id ?? '')}`.trim();
  if (/(?:^|\s)(LAB|PATH|PHR|RX|PHARM|DISP|IPD)-/i.test(billNum)) {
    return false;
  }

  return true;
}
