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
  website?: string;
  isNabhAccredited?: boolean;
  accreditationLogoUrl?: string;
}

export interface DoctorPrintProfile {
  name: string;
  designation: string;
  qualification: string;
  registrationNumber: string;
}

export interface BillPrintModel {
  billingId: string | number | null;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceDateTime: string;
  dueDate: string;
  patientName: string;
  patientHeaderName: string;
  patientAge: string;
  patientGender: string;
  patientId: string;
  patientPhone: string;
  patientEmail: string;
  patientAddress: string;
  appointmentDetails: string;
  consultationDateTime: string;
  doctor: DoctorPrintProfile;
  items: BillPrintLine[];
  subtotal: number;
  discountAmount: number;
  discountPercent: number;
  gstRate: number;
  gstAmount: number;
  otherTaxAmount: number;
  taxAmount: number;
  payableAmount: number;
  paidAmount: number;
  balanceAmount: number;
  paymentMode: string;
  paymentStatus: string;
  notes: string;
  qrPayload: string;
  hospital: HospitalPrintProfile;
}

type DataRecord = Record<string, unknown>;

const ITEM_LIST_KEYS = ['items', 'bill_items', 'invoice_items', 'line_items', 'details', 'services'] as const;

const PLACEHOLDER_TEXTS = new Set([
  '-',
  '--',
  'n/a',
  'na',
  'none',
  'null',
  'not recorded',
  'undefined',
  'walk-in patient',
  'anonymous patient',
]);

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

export function formatBillDateTime(value: unknown): string {
  if (value == null || value === '') return '';
  const raw = String(value).trim();
  if (!raw) return '';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  const datePart = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .format(parsed)
    .replace(/\//g, '-');
  const timePart = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);
  return `${datePart} ${timePart.toUpperCase()}`;
}

function asRecord(value: unknown): DataRecord | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as DataRecord;
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text && text !== 'null' && text !== 'undefined') return text;
  }
  return '';
}

function cleanMeaningfulText(...values: unknown[]): string {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text && !PLACEHOLDER_TEXTS.has(text.toLowerCase())) return text;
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

export function extractCreatedBill(response: unknown): DataRecord | null {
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

function extractItems(source: DataRecord | null | undefined): unknown[] {
  if (!source) return [];
  for (const key of ITEM_LIST_KEYS) {
    const candidate = source[key];
    if (Array.isArray(candidate) && candidate.length > 0) return candidate;
  }
  return [];
}

function patientRecord(bill: DataRecord, patient?: DataRecord | null): DataRecord | null {
  const billPatient = asRecord(bill.patient);
  if (!billPatient && !patient) return null;
  return { ...(billPatient ?? {}), ...(patient ?? {}) };
}

function appointmentRecord(bill: DataRecord, appointment?: DataRecord | null): DataRecord | null {
  const billAppt = asRecord(bill.appointment);
  if (!billAppt && !appointment) return null;
  return { ...(billAppt ?? {}), ...(appointment ?? {}) };
}

function doctorRecord(
  bill: DataRecord,
  appointment: DataRecord | null,
  explicitDoctor?: DataRecord | null,
): DataRecord | null {
  const billDoc = asRecord(bill.doctor);
  const apptDoc = asRecord(appointment?.doctor);
  if (!billDoc && !apptDoc && !explicitDoctor) return null;
  return { ...(billDoc ?? {}), ...(apptDoc ?? {}), ...(explicitDoctor ?? {}) };
}

function buildPatientName(bill: DataRecord, patient: DataRecord | null): string {
  const fromPatient = patient
    ? firstText(
        patient.full_name,
        patient.patient_name,
        patient.name,
        [patient.first_name || patient.firstName, patient.last_name || patient.lastName].filter(Boolean).join(' '),
      )
    : '';
  return firstText(
    fromPatient,
    bill.patient_full_name,
    bill.patient_name,
    bill.patientName,
  );
}

function buildPatientHeaderName(rawName: string, genderRaw: string, maritalRaw: string): string {
  const clean = cleanMeaningfulText(rawName);
  if (!clean) return 'Patient';
  const lower = clean.toLowerCase();
  const knownTitles = ['mr.', 'mr ', 'mrs.', 'mrs ', 'ms.', 'ms ', 'miss ', 'dr.', 'dr ', 'master ', 'baby ', 'shri ', 'smt '];
  if (knownTitles.some((t) => lower.startsWith(t))) {
    const idx = clean.indexOf(' ');
    return idx > 0 ? `${clean.slice(0, idx)} ${clean.slice(idx + 1).toUpperCase()}` : clean.toUpperCase();
  }
  const g = genderRaw.trim().toLowerCase();
  if (g === 'male') return `Mr. ${clean.toUpperCase()}`;
  if (g === 'female') {
    const title = maritalRaw.trim().toLowerCase() === 'married' ? 'Mrs.' : 'Ms.';
    return `${title} ${clean.toUpperCase()}`;
  }
  return clean.toUpperCase();
}

function buildPatientAge(bill: DataRecord, patient: DataRecord | null): string {
  const explicitAge = firstNumber(patient?.age, patient?.patient_age, bill.patient_age);
  if (explicitAge != null && explicitAge >= 0) {
    return `${Math.floor(explicitAge)} Yrs`;
  }
  const dobRaw = firstText(patient?.dob, patient?.date_of_birth, patient?.dateOfBirth, bill.patient_dob);
  if (!dobRaw) return '';
  const dob = new Date(dobRaw);
  if (Number.isNaN(dob.getTime())) return '';
  const now = new Date();
  let years = now.getFullYear() - dob.getFullYear();
  const mDiff = now.getMonth() - dob.getMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < dob.getDate())) {
    years -= 1;
  }
  return `${Math.max(0, years)} Yrs`;
}

function buildPatientGender(bill: DataRecord, patient: DataRecord | null): string {
  const raw = cleanMeaningfulText(patient?.gender, patient?.sex, bill.patient_gender);
  return raw ? titleCase(raw) : '';
}

function buildPatientId(bill: DataRecord, patient: DataRecord | null): string {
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

function buildPatientPhone(bill: DataRecord, patient: DataRecord | null): string {
  return cleanMeaningfulText(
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

function buildPatientEmail(bill: DataRecord, patient: DataRecord | null): string {
  return cleanMeaningfulText(
    patient?.email,
    patient?.email_address,
    patient?.patient_email,
    bill.patient_email,
    bill.patientEmail,
  );
}

function buildPatientAddress(bill: DataRecord, patient: DataRecord | null): string {
  const direct = cleanMeaningfulText(
    patient?.full_address,
    patient?.patient_full_address,
    bill.patient_address,
    bill.patient_full_address,
  );
  if (direct) return direct;

  const addrTokens: string[] = [];
  for (const part of [
    cleanMeaningfulText(patient?.address, patient?.street_address),
    cleanMeaningfulText(patient?.city),
    cleanMeaningfulText(patient?.state),
  ]) {
    if (!part) continue;
    const exists = addrTokens.some((tok) =>
      tok.split(',').some((seg) => seg.trim().toLowerCase() === part.toLowerCase()),
    );
    if (!exists) addrTokens.push(part);
  }
  const main = addrTokens.join(', ');
  const pin = cleanMeaningfulText(patient?.pincode, patient?.postal_code, patient?.zip_code);
  if (main && pin) return `${main} - ${pin}`;
  return main || pin;
}

function formatConsultationDateTime(
  bill: DataRecord,
  appointment: DataRecord | null,
): string {
  const preformatted = cleanMeaningfulText(bill.consultation_datetime, appointment?.consultation_datetime);
  if (preformatted) return preformatted;
  const dateRaw = firstText(appointment?.appointment_date, appointment?.date, bill.appointment_date);
  const timeRaw = firstText(appointment?.appointment_time, appointment?.time, bill.appointment_time);
  const checkIn = firstText(appointment?.check_in_time);
  if (!dateRaw && !checkIn) return '';

  const datePart = dateRaw
    ? (() => {
        const d = new Date(dateRaw);
        if (Number.isNaN(d.getTime())) return dateRaw;
        return new Intl.DateTimeFormat('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(d);
      })()
    : '';

  const formatTimeStr = (raw: string): string => {
    const match = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?/);
    if (match) {
      let hours = parseInt(match[1], 10);
      const mins = match[2];
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12 || 12;
      return `${hours}:${mins} ${ampm}`;
    }
    const dt = new Date(raw);
    if (!Number.isNaN(dt.getTime())) {
      return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
        .format(dt)
        .toUpperCase();
    }
    return '';
  };

  const timePart = timeRaw ? formatTimeStr(timeRaw) : checkIn ? formatTimeStr(checkIn) : '';
  if (datePart && timePart) return `${datePart} | ${timePart}`;
  return datePart || timePart;
}

function buildAppointmentDetails(bill: DataRecord, appointment: DataRecord | null): string {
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
  const apptDoc = asRecord(appointment?.doctor);
  const doctor = firstText(
    appointment?.doctor_name,
    appointment?.doctorName,
    apptDoc?.name,
    [apptDoc?.first_name, apptDoc?.last_name].filter(Boolean).join(' '),
    bill.doctor_name,
    bill.doctorName,
    typeof bill.doctor === 'string' ? bill.doctor : '',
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

function buildDoctorProfile(
  bill: DataRecord,
  appointment: DataRecord | null,
  doc: DataRecord | null,
): DoctorPrintProfile {
  const rawName = cleanMeaningfulText(
    doc ? [doc.first_name || doc.firstName, doc.last_name || doc.lastName].filter(Boolean).join(' ') : '',
    doc?.full_name,
    doc?.name,
    appointment?.doctor_name,
    appointment?.doctorName,
    bill.doctor_name,
    bill.doctorName,
    bill.prescribed_by,
    bill.prescribedBy,
    typeof bill.doctor === 'string' ? bill.doctor : '',
  );
  const cleanName = rawName.replace(/^dr\.?\s*/i, '').trim();
  const name = cleanName ? `Dr. ${cleanName.toUpperCase()}` : '';

  const spec = cleanMeaningfulText(doc?.specialization, bill.doctor_specialization);
  const deptObj = asRecord(doc?.department);
  const dept = cleanMeaningfulText(
    deptObj?.department_name,
    deptObj?.name,
    doc?.department_name,
    typeof doc?.department === 'string' ? doc.department : '',
    bill.department_name,
  );
  const explicitDesig = cleanMeaningfulText(bill.doctor_designation, doc?.designation);
  let designation = explicitDesig;
  if (!designation) {
    if (spec && dept && spec.toLowerCase() !== dept.toLowerCase()) {
      designation = `${spec} (${dept})`;
    } else {
      designation = spec || dept;
    }
  }

  const qualification = cleanMeaningfulText(doc?.qualification, bill.doctor_qualification);
  const registrationNumber = cleanMeaningfulText(
    doc?.license_number,
    doc?.registration_number,
    doc?.medical_registration_no,
    bill.doctor_license_number,
  );

  return { name, designation, qualification, registrationNumber };
}

function mapLine(raw: unknown): BillPrintLine {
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

function paymentStatus(bill: DataRecord): string {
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

function paymentMode(bill: DataRecord): string {
  const raw = cleanMeaningfulText(
    bill.payment_method,
    bill.paymentMethod,
    bill.payment_mode,
    bill.paymentMode,
    bill.mode_of_payment,
  );
  return raw ? titleCase(raw) : '';
}

function notesText(bill: DataRecord): string {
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
  doctor?: unknown;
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
  const doc = doctorRecord(bill, appointment, asRecord(input.doctor));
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

  const storedGst = firstNumber(bill.gst_amount, bill.gstAmount);
  const storedTax = firstNumber(bill.tax_amount, bill.taxAmount, bill.total_tax, input.totals?.taxAmount);
  const storedPayable = firstNumber(
    bill.total_amount,
    bill.totalAmount,
    bill.grand_total,
    bill.grandTotal,
    bill.payable_amount,
    bill.final_amount,
    input.totals?.payableAmount,
  );

  let gstAmount: number;
  let otherTaxAmount = 0;
  if (storedGst != null && storedGst > 0) {
    gstAmount = roundMoney(storedGst);
    if (storedTax != null && storedTax > 0 && Math.abs(storedTax - gstAmount) > 0.05) {
      const withBoth = Math.max(0, subtotal - discountAmount) + gstAmount + storedTax;
      const withGstOnly = Math.max(0, subtotal - discountAmount) + gstAmount;
      if (storedPayable != null && Math.abs(withBoth - storedPayable) <= 0.05 && Math.abs(withGstOnly - storedPayable) > 0.05) {
        otherTaxAmount = roundMoney(storedTax);
      }
    }
  } else if (storedTax != null && (storedTax > 0 || computedTax === 0)) {
    gstAmount = roundMoney(Math.max(0, storedTax));
  } else {
    gstAmount = computedTax;
  }

  const taxAmount = roundMoney(gstAmount + otherTaxAmount);
  const rawGstRate = firstNumber(bill.gst_rate, bill.gstRate);
  const gstRate = roundMoney(
    rawGstRate != null && (rawGstRate > 0 || gstAmount === 0)
      ? rawGstRate
      : items.length === 1
        ? items[0].taxPercent
        : subtotal > 0
          ? (gstAmount / subtotal) * 100
          : 0,
  );

  const computedPayable = roundMoney(Math.max(0, subtotal + taxAmount - discountAmount));
  const payableAmount = roundMoney(Math.max(0, storedPayable != null && (storedPayable > 0 || computedPayable === 0) ? storedPayable : computedPayable));

  const statusText = paymentStatus(bill);
  const statusLower = statusText.toLowerCase();
  const rawPaid = firstNumber(bill.paid_amount, bill.paidAmount, bill.amount_paid, bill.amountPaid);
  const paidAmount = roundMoney(Math.max(0, rawPaid ?? (statusLower === 'paid' ? payableAmount : 0)));
  const rawBalance = firstNumber(bill.balance_amount, bill.balanceAmount, bill.balance_due, bill.balanceDue);
  const balanceAmount = roundMoney(
    Math.max(0, rawBalance ?? (statusLower === 'paid' || statusLower === 'cancelled' || statusLower === 'void' ? 0 : payableAmount - paidAmount)),
  );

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

  const rawCreatedDate = firstText(bill.created_at, bill.createdAt, bill.invoice_date, bill.invoiceDate, bill.date, bill.bill_date);
  const invoiceDate = formatBillDate(rawCreatedDate) || formatBillDate(new Date().toISOString());
  const invoiceDateTime = formatBillDateTime(rawCreatedDate) || formatBillDateTime(new Date().toISOString());

  const patientName = buildPatientName(bill, patient) || 'Patient';
  const patientGender = buildPatientGender(bill, patient);
  const patientAge = buildPatientAge(bill, patient);
  const patientHeaderName = buildPatientHeaderName(
    patientName,
    patientGender,
    cleanMeaningfulText(patient?.marital_status),
  );
  const patientId = buildPatientId(bill, patient) || '—';

  const qrParts = [
    patientId && patientId !== '—' ? `UHID:${patientId}` : '',
    patientHeaderName && patientHeaderName !== 'Patient' ? `PAT:${patientHeaderName}` : '',
    invoiceNumber ? `INV:${invoiceNumber}` : '',
  ].filter(Boolean);

  return {
    billingId: firstNumber(bill.id, bill.billing_id, bill.billingId, bill.dbId) ?? (invoiceNumber || null),
    invoiceNumber: invoiceNumber || '—',
    invoiceDate,
    invoiceDateTime,
    dueDate: formatBillDate(firstText(bill.due_date, bill.dueDate, bill.due_date_time)),
    patientName,
    patientHeaderName,
    patientAge,
    patientGender,
    patientId,
    patientPhone: buildPatientPhone(bill, patient),
    patientEmail: buildPatientEmail(bill, patient),
    patientAddress: buildPatientAddress(bill, patient),
    appointmentDetails: buildAppointmentDetails(bill, appointment),
    consultationDateTime: formatConsultationDateTime(bill, appointment),
    doctor: buildDoctorProfile(bill, appointment, doc),
    items,
    subtotal,
    discountAmount,
    discountPercent: roundMoney(discountPercent),
    gstRate,
    gstAmount,
    otherTaxAmount,
    taxAmount,
    payableAmount,
    paidAmount,
    balanceAmount,
    paymentMode: paymentMode(bill),
    paymentStatus: statusText,
    notes: notesText(bill),
    qrPayload: qrParts.join('|'),
    hospital: {
      name: firstText(hospital.name),
      address: firstText(hospital.address),
      phone: firstText(hospital.phone),
      email: firstText(hospital.email),
      gstin: firstText(hospital.gstin),
      logoUrl: firstText(hospital.logoUrl),
      website: firstText(hospital.website),
      isNabhAccredited: Boolean(hospital.isNabhAccredited),
      accreditationLogoUrl: firstText(hospital.accreditationLogoUrl),
    },
  };
}

export function mergeSavedBill(
  payload: DataRecord,
  saved: DataRecord | null | undefined,
  extras?: {
    patient?: DataRecord | null;
    appointment?: DataRecord | null;
    totals?: { subtotal: number; discountAmount: number; taxAmount: number; payableAmount: number };
  },
): DataRecord {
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
    gst_amount: firstNumber(savedRecord.gst_amount, savedRecord.gstAmount, extras?.totals?.taxAmount) ?? extras?.totals?.taxAmount,
    tax_amount: firstNumber(savedRecord.tax_amount, savedRecord.taxAmount, savedRecord.gst_amount, extras?.totals?.taxAmount) ?? extras?.totals?.taxAmount,
    total_amount: firstNumber(savedRecord.total_amount, savedRecord.totalAmount, extras?.totals?.payableAmount) ?? extras?.totals?.payableAmount,
    paid_amount: firstNumber(savedRecord.paid_amount, savedRecord.paidAmount, 0) ?? 0,
    balance_amount: firstNumber(savedRecord.balance_amount, savedRecord.balanceAmount, savedRecord.total_amount, extras?.totals?.payableAmount) ?? extras?.totals?.payableAmount ?? 0,
    payment_status: firstText(savedRecord.payment_status, savedRecord.paymentStatus, savedRecord.status, 'Pending'),
    status: firstText(savedRecord.status, savedRecord.payment_status, 'Pending'),
    patient: patient ?? savedRecord.patient ?? null,
    appointment: extras?.appointment ?? savedRecord.appointment ?? null,
  };
}
