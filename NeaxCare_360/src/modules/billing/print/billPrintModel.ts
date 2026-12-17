export interface BillPrintLine {
  description: string;
  itemType: string;
  quantity: number;
  rate: number;
  taxPercent: number;
  taxAmount: number;
  lineSubtotal: number;
  lineTotal: number;
}

export interface HospitalPrintProfile {
  name: string;
  address: string;
  phone: string;
  email: string;
  gstin: string;
  logoUrl: string;
}

export interface BillPrintModel {
  billingId: string | number | null;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  patientName: string;
  patientId: string;
  patientPhone: string;
  appointmentDetails: string;
  items: BillPrintLine[];
  subtotal: number;
  discountAmount: number;
  discountPercent: number;
  taxAmount: number;
  payableAmount: number;
  paymentMode: string;
  paymentStatus: string;
  notes: string;
  hospital: HospitalPrintProfile;
}

const ITEM_LIST_KEYS = ['items', 'bill_items', 'invoice_items', 'line_items', 'details', 'services'] as const;

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatBillDate(value: unknown): string {
  if (value == null || value === '') return '';
  const raw = String(value).trim();
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(parsed);
}

function asRecord(value: unknown): Record<string, any> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, any>;
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text && text !== 'null' && text !== 'undefined') return text;
  }
  return '';
}

function firstNumber(...values: unknown[]): number | null {
  for (const value of values) {
    if (value == null || value === '') continue;
    const parsed = typeof value === 'number' ? value : parseFloat(String(value).replace(/,/g, ''));
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function extractCreatedBill(response: unknown): Record<string, any> | null {
  const root = asRecord(response);
  if (!root) return null;
  const data = asRecord(root.data) ?? root;
  const nested =
    asRecord(data.bill) ??
    asRecord(data.invoice) ??
    asRecord(data.billing) ??
    asRecord(data.data) ??
    data;
  return nested;
}

function extractItems(source: Record<string, any> | null | undefined): any[] {
  if (!source) return [];
  for (const key of ITEM_LIST_KEYS) {
    if (Array.isArray(source[key]) && source[key].length > 0) return source[key];
  }
  return [];
}

function patientRecord(bill: Record<string, any>, patient?: Record<string, any> | null) {
  return asRecord(bill.patient) ?? patient ?? null;
}

function appointmentRecord(bill: Record<string, any>, appointment?: Record<string, any> | null) {
  return asRecord(bill.appointment) ?? appointment ?? null;
}

function buildPatientName(bill: Record<string, any>, patient: Record<string, any> | null): string {
  const fromPatient = patient
    ? firstText(
        patient.full_name,
        patient.patient_name,
        patient.name,
        [patient.first_name || patient.firstName, patient.last_name || patient.lastName].filter(Boolean).join(' '),
      )
    : '';
  return firstText(
    bill.patient_full_name,
    bill.patient_name,
    bill.patientName,
    fromPatient,
  );
}

function buildPatientId(bill: Record<string, any>, patient: Record<string, any> | null): string {
  return firstText(
    patient?.uhid,
    patient?.UHID,
    patient?.patient_uhid,
    patient?.patient_code,
    patient?.patientCode,
    bill.patient_uhid,
    bill.uhid,
    bill.patient_code,
    bill.patientCode,
    bill.patient_id,
    bill.patientId,
    patient?.id,
  );
}

function buildPatientPhone(bill: Record<string, any>, patient: Record<string, any> | null): string {
  return firstText(
    patient?.phone,
    patient?.phone_number,
    patient?.phoneNumber,
    patient?.mobile,
    patient?.contact_number,
    bill.patient_phone,
    bill.patientPhone,
    bill.phone,
    bill.mobile,
    bill.contact_number,
  );
}

function buildAppointmentDetails(bill: Record<string, any>, appointment: Record<string, any> | null): string {
  const id = firstText(
    appointment?.id,
    appointment?.appointment_id,
    appointment?.appointmentId,
    bill.appointment_id,
    bill.appointmentId,
  );
  if (!id && !appointment) return '';
  const when = firstText(appointment?.appointment_date, appointment?.date, bill.appointment_date);
  const time = firstText(appointment?.appointment_time, appointment?.time, bill.appointment_time);
  const doctor = firstText(
    appointment?.doctor_name,
    appointment?.doctorName,
    appointment?.doctor?.name,
    bill.doctor_name,
    bill.doctorName,
    bill.doctor,
  );
  const type = firstText(appointment?.appointment_type, appointment?.type, appointment?.reason, bill.appointment_type);
  const parts = [
    id ? `Appointment #${id}` : '',
    when ? formatBillDate(when) || when : '',
    time,
    doctor ? `Dr. ${doctor.replace(/^Dr\.?\s*/i, '')}` : '',
    type,
  ].filter(Boolean);
  return parts.join(' · ');
}

function mapLine(raw: any): BillPrintLine {
  const item = asRecord(raw) ?? {};
  const quantity = Math.max(0, firstNumber(item.quantity, item.qty, item.qty_ordered) ?? 0);
  const rate = Math.max(0, firstNumber(item.unit_price, item.unitPrice, item.rate, item.price, item.amount_per_unit) ?? 0);
  const taxPercent = Math.max(0, firstNumber(item.gst_rate, item.gstRate, item.tax_rate, item.taxRate, item.tax_percent, item.taxPercent) ?? 0);
  const lineSubtotal = roundMoney(quantity * rate);
  const storedTax = firstNumber(item.tax_amount, item.taxAmount, item.gst_amount, item.gstAmount);
  const taxAmount = roundMoney(storedTax != null ? Math.max(0, storedTax) : lineSubtotal * (taxPercent / 100));
  const storedTotal = firstNumber(item.line_total, item.lineTotal, item.net_amount, item.total);
  const computedLineTotal = roundMoney(lineSubtotal + taxAmount);
  const lineTotal = roundMoney(
    storedTotal != null && storedTotal > 0 && Math.abs(storedTotal - rate) > 0.009
      ? storedTotal
      : computedLineTotal,
  );
  return {
    description: firstText(item.description, item.item_name, item.itemName, item.name, item.medicine_name, item.service_name, item.service) || 'Service',
    itemType: titleCase(firstText(item.item_type, item.itemType, item.type, item.category) || 'Service'),
    quantity,
    rate: roundMoney(rate),
    taxPercent: roundMoney(taxPercent),
    taxAmount,
    lineSubtotal,
    lineTotal,
  };
}

function paymentStatus(bill: Record<string, any>): string {
  const raw = firstText(
    bill.payment_status,
    bill.paymentStatus,
    bill.billing_status,
    bill.billingStatus,
    bill.status,
  );
  if (!raw) return 'Pending';
  return titleCase(raw);
}

function paymentMode(bill: Record<string, any>): string {
  return firstText(
    bill.payment_method,
    bill.paymentMethod,
    bill.payment_mode,
    bill.paymentMode,
    bill.mode_of_payment,
  );
}

function notesText(bill: Record<string, any>): string {
  return firstText(
    bill.notes,
    bill.remarks,
    bill.invoice_remarks,
    bill.invoiceRemarks,
    bill.comments,
    bill.instructions,
  );
}

export function buildBillPrintModel(input: {
  bill: unknown;
  patient?: unknown;
  appointment?: unknown;
  hospital?: Partial<HospitalPrintProfile> | null;
  totals?: {
    subtotal?: number;
    discountAmount?: number;
    taxAmount?: number;
    payableAmount?: number;
  } | null;
}): BillPrintModel {
  const bill = asRecord(input.bill) ?? {};
  const patient = patientRecord(bill, asRecord(input.patient));
  const appointment = appointmentRecord(bill, asRecord(input.appointment));
  const rawItems = extractItems(bill);
  const items = rawItems.map(mapLine);

  const computedSubtotal = roundMoney(items.reduce((sum, item) => sum + item.lineSubtotal, 0));
  const computedTax = roundMoney(items.reduce((sum, item) => sum + item.taxAmount, 0));
  const storedSubtotal = firstNumber(bill.subtotal, bill.sub_total, bill.service_total, bill.serviceTotal, input.totals?.subtotal);
  const subtotal = roundMoney(storedSubtotal != null && (storedSubtotal > 0 || computedSubtotal === 0) ? storedSubtotal : computedSubtotal);
  const discountPercent = Math.max(0, firstNumber(bill.discount_percent, bill.discountPercent, bill.discount_rate, bill.discountRate, bill.discount) ?? 0);
  const storedDiscount = firstNumber(bill.discount_amount, bill.discountAmount, input.totals?.discountAmount);
  const percentDiscount = discountPercent > 0 && discountPercent <= 100 ? subtotal * (discountPercent / 100) : 0;
  const discountAmount = roundMoney(
    storedDiscount != null && (storedDiscount > 0 || percentDiscount === 0)
      ? Math.max(0, storedDiscount)
      : percentDiscount,
  );
  const storedTax = firstNumber(bill.tax_amount, bill.taxAmount, bill.gst_amount, bill.gstAmount, bill.total_tax, input.totals?.taxAmount);
  const taxAmount = roundMoney(storedTax != null && (storedTax > 0 || computedTax === 0) ? storedTax : computedTax);
  const computedPayable = roundMoney(Math.max(0, subtotal + taxAmount - discountAmount));
  const storedPayable = firstNumber(bill.total_amount, bill.totalAmount, bill.grand_total, bill.grandTotal, bill.payable_amount, bill.final_amount, input.totals?.payableAmount);
  const payableAmount = roundMoney(Math.max(0, storedPayable != null && (storedPayable > 0 || computedPayable === 0) ? storedPayable : computedPayable));

  const hospital = input.hospital ?? {};
  const invoiceNumber = firstText(
    bill.bill_number,
    bill.billNumber,
    bill.invoice_number,
    bill.invoiceNumber,
    bill.bill_id,
    bill.billId,
    bill.id,
  );

  return {
    billingId: firstNumber(bill.id, bill.billing_id, bill.billingId, bill.dbId) ?? (invoiceNumber || null),
    invoiceNumber: invoiceNumber || '—',
    invoiceDate: formatBillDate(firstText(bill.created_at, bill.createdAt, bill.invoice_date, bill.invoiceDate, bill.date, bill.bill_date)) || formatBillDate(new Date().toISOString()),
    dueDate: formatBillDate(firstText(bill.due_date, bill.dueDate, bill.due_date_time)),
    patientName: buildPatientName(bill, patient) || 'Patient',
    patientId: buildPatientId(bill, patient) || '—',
    patientPhone: buildPatientPhone(bill, patient),
    appointmentDetails: buildAppointmentDetails(bill, appointment),
    items,
    subtotal,
    discountAmount,
    discountPercent: roundMoney(discountPercent),
    taxAmount,
    payableAmount,
    paymentMode: paymentMode(bill),
    paymentStatus: paymentStatus(bill),
    notes: notesText(bill),
    hospital: {
      name: firstText(hospital.name),
      address: firstText(hospital.address),
      phone: firstText(hospital.phone),
      email: firstText(hospital.email),
      gstin: firstText(hospital.gstin),
      logoUrl: firstText(hospital.logoUrl),
    },
  };
}

export function mergeSavedBill(
  payload: Record<string, any>,
  saved: Record<string, any> | null | undefined,
  extras?: {
    patient?: Record<string, any> | null;
    appointment?: Record<string, any> | null;
    totals?: { subtotal: number; discountAmount: number; taxAmount: number; payableAmount: number };
  },
): Record<string, any> {
  const savedRecord = saved ?? {};
  const savedItems = extractItems(savedRecord);
  const payloadItems = extractItems(payload);
  const patient = extras?.patient;
  const patientName = patient
    ? firstText(
        patient.full_name,
        patient.patient_name,
        patient.name,
        [patient.first_name || patient.firstName, patient.last_name || patient.lastName].filter(Boolean).join(' '),
      )
    : '';
  return {
    ...payload,
    ...savedRecord,
    items: savedItems.length > 0 ? savedItems : payloadItems,
    patient_name: firstText(savedRecord.patient_name, savedRecord.patientName, payload.patient_name, patientName),
    patient_code: firstText(savedRecord.patient_code, savedRecord.patientCode, payload.patient_code, patient?.patient_code, patient?.patientCode),
    patient_phone: firstText(savedRecord.patient_phone, patient?.phone, patient?.phone_number, patient?.mobile),
    subtotal: firstNumber(savedRecord.subtotal, extras?.totals?.subtotal) ?? extras?.totals?.subtotal,
    discount_amount: firstNumber(savedRecord.discount_amount, savedRecord.discountAmount, extras?.totals?.discountAmount) ?? extras?.totals?.discountAmount,
    tax_amount: firstNumber(savedRecord.tax_amount, savedRecord.taxAmount, savedRecord.gst_amount, extras?.totals?.taxAmount) ?? extras?.totals?.taxAmount,
    total_amount: firstNumber(savedRecord.total_amount, savedRecord.totalAmount, extras?.totals?.payableAmount) ?? extras?.totals?.payableAmount,
    payment_status: firstText(savedRecord.payment_status, savedRecord.paymentStatus, savedRecord.status, 'Pending'),
    status: firstText(savedRecord.status, savedRecord.payment_status, 'Pending'),
    patient: patient ?? savedRecord.patient ?? null,
    appointment: extras?.appointment ?? savedRecord.appointment ?? null,
  };
}
