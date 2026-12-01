/**
 * Pure Swagger-aligned payload builder and validators for Pharmacy Invoices.
 * Matches `PharmacyInvoiceCreate` and `PharmacyInvoiceUpdate` in OpenAPI `/api/v1/openapi.json`.
 * Kept framework-free with erasable TypeScript so Node `--test` can run directly on this module.
 */

export const MAX_DB_ID = 99_999_999;

export const PHARMACY_PAYMENT_MODES = ['Cash', 'Card', 'UPI', 'Net Banking', 'Online'] as const;
export type PharmacyPaymentMode = (typeof PHARMACY_PAYMENT_MODES)[number];

export type PharmacyPaymentStatusApi = 'paid' | 'pending' | 'cancelled';

export const PHARMACY_INVOICE_CREATE_KEYS = [
  'patient_id',
  'prescription_id',
  'payment_mode',
  'payment_status',
  'discount_amount',
  'discount_percentage',
  'tax_percentage',
  'tax_amount',
  'items',
] as const;

export const PHARMACY_INVOICE_ITEM_KEYS = [
  'medicine_id',
  'quantity',
  'unit_price',
  'batch_number',
] as const;

const PLACEHOLDER_BATCH_VALUES = new Set([
  '',
  '-',
  '—',
  '--',
  'n/a',
  'na',
  'none',
  'null',
  'undefined',
]);

export interface InvoicePayloadMedicineInput {
  id: string | number;
  dbId?: number;
  name: string;
  price?: number;
  batchNumber?: string | null;
  batch_number?: string | null;
}

export interface InvoicePayloadPatientInput {
  id?: string | number;
  dbId?: number | string;
  patient_id?: string | number;
  name?: string;
  full_name?: string;
  patient_name?: string;
  first_name?: string;
  last_name?: string;
}

export interface InvoicePayloadPrescriptionInput {
  id: string | number;
  dbId?: number;
}

export interface InvoiceItemBuildInput {
  medicineId?: string | number | null;
  medicineName?: string | null;
  quantity?: number | string | null;
  unitPrice?: number | string | null;
  unit_price?: number | string | null;
  batchNumber?: string | null;
  batch_number?: string | null;
}

export interface PharmacyInvoiceItemCreatePayload {
  medicine_id: number;
  quantity: number;
  unit_price: number | null;
  batch_number: string | null;
}

export interface PharmacyInvoiceCreatePayload {
  patient_id: number | null;
  prescription_id: number | null;
  payment_mode: string | null;
  payment_status: PharmacyPaymentStatusApi;
  discount_amount: number;
  discount_percentage: number;
  tax_percentage: number;
  tax_amount: number;
  items: PharmacyInvoiceItemCreatePayload[];
}

export interface PharmacyInvoiceUpdatePayload extends PharmacyInvoiceCreatePayload {
  status: string | null;
}

export interface BuildInvoicePayloadInput {
  patientId?: string | number | null;
  patientName?: string | null;
  prescriptionId?: string | number | null;
  prescriptionDbId?: string | number | null;
  paymentMethod?: string | null;
  paymentMode?: string | null;
  paymentStatus?: string | null;
  discount?: number | string | null;
  discountAmount?: number | string | null;
  discountPercent?: number | string | null;
  taxPercent?: number | string | null;
  taxAmount?: number | string | null;
  items: InvoiceItemBuildInput[];
  patients?: InvoicePayloadPatientInput[];
  prescriptions?: InvoicePayloadPrescriptionInput[];
  medicines?: InvoicePayloadMedicineInput[];
  fallbackSubtotal?: number;
}

export function round2(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(2));
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function sanitizeBatchNumber(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || PLACEHOLDER_BATCH_VALUES.has(trimmed.toLowerCase())) {
    return null;
  }
  return trimmed;
}

export function normalizeInvoicePaymentStatus(
  val: unknown,
  fallback: PharmacyPaymentStatusApi = 'paid'
): PharmacyPaymentStatusApi {
  if (val === undefined || val === null) return fallback;
  const raw = String(val).trim().toLowerCase();
  if (!raw) return fallback;
  if (raw === 'paid' || raw === 'completed') return 'paid';
  if (raw === 'cancelled' || raw === 'canceled' || raw === 'refunded' || raw === 'void') {
    return 'cancelled';
  }
  if (raw === 'pending' || raw === 'unpaid' || raw === 'due' || raw === 'partial') {
    return 'pending';
  }
  return fallback;
}

export function normalizeInvoicePaymentMode(val: unknown, fallback = 'Cash'): string {
  if (val === undefined || val === null) return fallback;
  const trimmed = String(val).trim();
  if (!trimmed) return fallback;
  const lower = trimmed.toLowerCase();
  if (lower === 'cash') return 'Cash';
  if (lower === 'card' || lower.includes('credit card') || lower.includes('debit card')) return 'Card';
  if (lower === 'upi') return 'UPI';
  if (lower === 'net banking' || lower === 'net_banking' || lower === 'netbanking') {
    return 'Net Banking';
  }
  if (lower === 'online') return 'Online';
  return trimmed;
}

export function resolvePositiveDbId(value: unknown, maxId = MAX_DB_ID): number | null {
  if (value === undefined || value === null || typeof value === 'boolean') return null;
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 && value <= maxId ? value : null;
  }
  const str = String(value).trim();
  if (!/^\d+$/.test(str)) return null;
  const parsed = Number(str);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= maxId ? parsed : null;
}

function getPatientDisplayCandidateName(p: InvoicePayloadPatientInput): string {
  const explicit =
    p.name ??
    p.full_name ??
    p.patient_name ??
    `${p.first_name ?? ''} ${p.last_name ?? ''}`;
  return String(explicit || '').trim().toLowerCase();
}

export function resolvePatientDbId({
  patientId,
  patientName,
  patients = [],
}: {
  patientId?: string | number | null;
  patientName?: string | null;
  patients?: InvoicePayloadPatientInput[];
}): number | null {
  const direct = resolvePositiveDbId(patientId);
  if (direct !== null) return direct;

  if (typeof patientId === 'string') {
    const patPrefixed = patientId.trim().match(/^(?:PAT-|#)?(\d+)$/i);
    if (patPrefixed) {
      const parsed = resolvePositiveDbId(patPrefixed[1]);
      if (parsed !== null) return parsed;
    }
  }

  const rawName = String(patientName ?? '');
  const tagMatch = rawName.match(/\(#(\d+)\)/) || rawName.match(/#(\d+)\b/);
  if (tagMatch) {
    const fromTag = resolvePositiveDbId(tagMatch[1]);
    if (fromTag !== null) return fromTag;
  }

  const cleanTarget = rawName.replace(/\s*\(?#\d+\)?/g, '').trim().toLowerCase();
  if (!cleanTarget) return null;

  const exactMatch = patients.find((p) => p && getPatientDisplayCandidateName(p) === cleanTarget);
  const partialMatch =
    exactMatch ||
    patients.find((p) => {
      if (!p) return false;
      const candidate = getPatientDisplayCandidateName(p);
      return Boolean(candidate) && (candidate.includes(cleanTarget) || cleanTarget.includes(candidate));
    });

  if (!partialMatch) return null;
  return (
    resolvePositiveDbId(partialMatch.dbId) ??
    resolvePositiveDbId(partialMatch.id) ??
    resolvePositiveDbId(partialMatch.patient_id) ??
    (typeof partialMatch.id === 'string' && /^(?:PAT-)?(\d+)$/i.test(partialMatch.id.trim())
      ? resolvePositiveDbId(partialMatch.id.trim().replace(/^PAT-/i, ''))
      : null)
  );
}

export function resolvePrescriptionDbId({
  prescriptionId,
  prescriptionDbId,
  prescriptions = [],
}: {
  prescriptionId?: string | number | null;
  prescriptionDbId?: string | number | null;
  prescriptions?: InvoicePayloadPrescriptionInput[];
}): number | null {
  const directDbId = resolvePositiveDbId(prescriptionDbId);
  if (directDbId !== null) return directDbId;

  if (prescriptionId !== undefined && prescriptionId !== null) {
    const rawStr = String(prescriptionId).trim();
    if (rawStr) {
      const matched = prescriptions.find(
        (p) =>
          String(p.id) === rawStr ||
          (p.dbId !== undefined && p.dbId !== null && String(p.dbId) === rawStr)
      );
      if (matched) {
        const fromMatched = resolvePositiveDbId(matched.dbId);
        if (fromMatched !== null) return fromMatched;
      }

      const directNumeric = resolvePositiveDbId(rawStr);
      if (directNumeric !== null) return directNumeric;

      const prscMatch = rawStr.match(/^PRSC-(\d+)$/i);
      if (prscMatch) {
        return resolvePositiveDbId(prscMatch[1]);
      }
    }
  }

  return null;
}

export function resolveMedicineDbId(
  item: InvoiceItemBuildInput,
  medicines: InvoicePayloadMedicineInput[] = []
): number | null {
  const rawMedIdStr = item.medicineId !== undefined && item.medicineId !== null ? String(item.medicineId).trim() : '';
  const isTempId = /^MED-TEMP-/i.test(rawMedIdStr);
  const nameLower = String(item.medicineName ?? '').trim().toLowerCase();

  const matchedMed = medicines.find((m) => {
    if (!m) return false;
    if (!isTempId && rawMedIdStr) {
      if (String(m.id) === rawMedIdStr) return true;
      if (m.dbId !== undefined && m.dbId !== null && String(m.dbId) === rawMedIdStr) return true;
    }
    if (nameLower && m.name && m.name.trim().toLowerCase() === nameLower) return true;
    return false;
  });

  if (matchedMed) {
    const fromMed = resolvePositiveDbId(matchedMed.dbId) ?? resolvePositiveDbId(matchedMed.id);
    if (fromMed !== null) return fromMed;
    if (typeof matchedMed.id === 'string' && /^MED-(\d+)$/i.test(matchedMed.id.trim())) {
      const fromPrefix = resolvePositiveDbId(matchedMed.id.trim().replace(/^MED-/i, ''));
      if (fromPrefix !== null) return fromPrefix;
    }
  }

  if (isTempId || !rawMedIdStr) return null;

  const direct = resolvePositiveDbId(rawMedIdStr);
  if (direct !== null) return direct;

  const medPrefix = rawMedIdStr.match(/^MED-(\d+)$/i);
  if (medPrefix) {
    return resolvePositiveDbId(medPrefix[1]);
  }

  return null;
}

function buildNormalizedItemsAndSubtotal(
  items: InvoiceItemBuildInput[],
  medicines: InvoicePayloadMedicineInput[]
): {
  builtItems: PharmacyInvoiceItemCreatePayload[];
  computedSubtotal: number;
  errors: string[];
} {
  const errors: string[] = [];
  const builtItems: PharmacyInvoiceItemCreatePayload[] = [];
  let computedSubtotal = 0;

  items.forEach((rawItem, index) => {
    if (!rawItem || typeof rawItem !== 'object') return;
    const label = String(rawItem.medicineName || `Item #${index + 1}`);
    const medId = resolveMedicineDbId(rawItem, medicines);
    if (medId === null) {
      errors.push(`Medicine '${label}' is missing a valid catalog ID and cannot be billed.`);
      return;
    }

    const matchedMed = medicines.find(
      (m) => resolveMedicineDbId({ medicineId: m.id, medicineName: m.name }, [m]) === medId
    );

    const qtyNum = Number(rawItem.quantity ?? 1);
    if (!Number.isFinite(qtyNum) || qtyNum < 1) {
      errors.push(`Quantity for '${label}' must be at least 1.`);
      return;
    }
    const quantity = Math.max(1, Math.floor(qtyNum));

    const explicitUnitPrice = rawItem.unitPrice ?? rawItem.unit_price;
    const rawPriceVal =
      explicitUnitPrice !== undefined && explicitUnitPrice !== null && explicitUnitPrice !== ''
        ? Number(explicitUnitPrice)
        : Number(matchedMed?.price ?? 0);

    if (
      explicitUnitPrice !== undefined &&
      explicitUnitPrice !== null &&
      explicitUnitPrice !== '' &&
      (!Number.isFinite(rawPriceVal) || rawPriceVal <= 0)
    ) {
      errors.push(`Unit price for '${label}' must be greater than 0.`);
      return;
    }

    const unit_price = Number.isFinite(rawPriceVal) && rawPriceVal > 0 ? round2(rawPriceVal) : null;
    if (unit_price !== null) {
      computedSubtotal += unit_price * quantity;
    }

    const batch_number =
      sanitizeBatchNumber(rawItem.batchNumber ?? rawItem.batch_number) ??
      sanitizeBatchNumber(matchedMed?.batchNumber ?? matchedMed?.batch_number);

    builtItems.push({
      medicine_id: medId,
      quantity,
      unit_price,
      batch_number,
    });
  });

  return {
    builtItems,
    computedSubtotal: round2(computedSubtotal),
    errors,
  };
}

function buildCommonPayload(input: BuildInvoicePayloadInput): {
  payload: PharmacyInvoiceCreatePayload;
  errors: string[];
} {
  const patients = input.patients ?? [];
  const prescriptions = input.prescriptions ?? [];
  const medicines = input.medicines ?? [];

  const patient_id = resolvePatientDbId({
    patientId: input.patientId,
    patientName: input.patientName,
    patients,
  });

  const prescription_id = resolvePrescriptionDbId({
    prescriptionId: input.prescriptionId,
    prescriptionDbId: input.prescriptionDbId,
    prescriptions,
  });

  const { builtItems, computedSubtotal, errors } = buildNormalizedItemsAndSubtotal(
    Array.isArray(input.items) ? input.items : [],
    medicines
  );

  if (builtItems.length === 0 && prescription_id === null && errors.length === 0) {
    errors.push('Please add at least one medicine item before creating an invoice.');
  }

  const effectiveSubtotal =
    computedSubtotal > 0 ? computedSubtotal : Math.max(0, round2(input.fallbackSubtotal ?? 0));

  const hasDiscountPct =
    input.discountPercent !== undefined && input.discountPercent !== null && input.discountPercent !== '';
  const hasDiscountAmt =
    (input.discountAmount ?? input.discount) !== undefined &&
    (input.discountAmount ?? input.discount) !== null &&
    (input.discountAmount ?? input.discount) !== '';

  let discount_percentage = hasDiscountPct
    ? clamp(round2(input.discountPercent), 0, 100)
    : 0;
  let discount_amount = hasDiscountAmt
    ? Math.max(0, round2(input.discountAmount ?? input.discount))
    : 0;

  if (discount_percentage > 0 && discount_amount === 0 && effectiveSubtotal > 0) {
    discount_amount = round2((effectiveSubtotal * discount_percentage) / 100);
  } else if (discount_amount > 0 && discount_percentage === 0 && effectiveSubtotal > 0) {
    discount_percentage = clamp(round2((discount_amount / effectiveSubtotal) * 100), 0, 100);
  }

  const hasTaxPct =
    input.taxPercent !== undefined && input.taxPercent !== null && input.taxPercent !== '';
  const hasTaxAmt =
    input.taxAmount !== undefined && input.taxAmount !== null && input.taxAmount !== '';

  let tax_percentage = hasTaxPct ? clamp(round2(input.taxPercent), 0, 100) : 0;
  let tax_amount = hasTaxAmt ? Math.max(0, round2(input.taxAmount)) : 0;

  if (tax_percentage > 0 && tax_amount === 0 && effectiveSubtotal > 0) {
    tax_amount = round2((effectiveSubtotal * tax_percentage) / 100);
  } else if (tax_amount > 0 && tax_percentage === 0 && effectiveSubtotal > 0) {
    tax_percentage = clamp(round2((tax_amount / effectiveSubtotal) * 100), 0, 100);
  }

  const payment_mode = normalizeInvoicePaymentMode(input.paymentMethod ?? input.paymentMode, 'Cash');
  const payment_status = normalizeInvoicePaymentStatus(input.paymentStatus, 'paid');

  return {
    payload: {
      patient_id,
      prescription_id,
      payment_mode,
      payment_status,
      discount_amount,
      discount_percentage,
      tax_percentage,
      tax_amount,
      items: builtItems,
    },
    errors,
  };
}

/**
 * Picks ONLY the exact keys allowed by Swagger `PharmacyInvoiceCreate` and `PharmacyInvoiceItemCreate`.
 */
export function toStrictCreateInvoicePayload(
  payload: PharmacyInvoiceCreatePayload
): PharmacyInvoiceCreatePayload {
  return {
    patient_id: payload.patient_id ?? null,
    prescription_id: payload.prescription_id ?? null,
    payment_mode: payload.payment_mode ?? 'Cash',
    payment_status: payload.payment_status ?? 'paid',
    discount_amount: payload.discount_amount ?? 0,
    discount_percentage: payload.discount_percentage ?? 0,
    tax_percentage: payload.tax_percentage ?? 0,
    tax_amount: payload.tax_amount ?? 0,
    items: (Array.isArray(payload.items) ? payload.items : []).map((it) => ({
      medicine_id: it.medicine_id,
      quantity: it.quantity,
      unit_price: it.unit_price ?? null,
      batch_number: it.batch_number ?? null,
    })),
  };
}

export function buildCreatePharmacyInvoicePayload(input: BuildInvoicePayloadInput): {
  payload: PharmacyInvoiceCreatePayload;
  errors: string[];
} {
  const { payload, errors } = buildCommonPayload(input);
  return {
    payload: toStrictCreateInvoicePayload(payload),
    errors,
  };
}

export function buildUpdatePharmacyInvoicePayload(input: BuildInvoicePayloadInput): {
  payload: PharmacyInvoiceUpdatePayload;
  errors: string[];
} {
  const { payload, errors } = buildCommonPayload(input);
  return {
    payload: {
      ...payload,
      status: payload.payment_status,
    },
    errors,
  };
}
