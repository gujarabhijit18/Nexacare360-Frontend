export function isTempPatientId(id: string | number | null | undefined): boolean {
  if (id == null) return false;
  const n = Number(id);
  return Number.isFinite(n) && n < 0;
}

export function isTempAppointmentId(id: string | number | null | undefined): boolean {
  return String(id || '').startsWith('tmp_');
}

export function isTempPrescriptionId(id: string | number | null | undefined): boolean {
  return String(id || '').startsWith('tmp_rx_');
}

export function isTempMedicalRecordId(id: string | number | null | undefined): boolean {
  const clean = String(id || '').replace(/^REC-/, '');
  return clean.startsWith('tmp_mr_');
}

export function isTempLabOrderId(id: string | number | null | undefined): boolean {
  return String(id || '').startsWith('tmp_lo_');
}

export function isTempExpenseId(id: string | number | null | undefined): boolean {
  const clean = String(id || '').replace(/^EXP-/, '');
  return clean.startsWith('tmp_exp_');
}

export function isTempExpenseCategoryId(id: string | number | null | undefined): boolean {
  const clean = String(id || '').replace(/^CAT-/, '');
  return clean.startsWith('tmp_cat_');
}

export function isTempVendorId(id: string | number | null | undefined): boolean {
  const clean = String(id || '').replace(/^VND-/, '');
  return clean.startsWith('tmp_vnd_');
}

export function isTempTransactionId(id: string | number | null | undefined): boolean {
  return String(id || '').startsWith('tmp_txn_');
}

export function isTempHistoryId(id: string | number | null | undefined): boolean {
  return String(id || '').startsWith('tmp_hist_');
}

export function isTempBillId(id: string | number | null | undefined): boolean {
  return String(id || '').startsWith('tmp_bill_');
}

export function isTempPharmacyInvoiceId(id: string | number | null | undefined): boolean {
  return String(id || '').startsWith('tmp_phinv_');
}

export function createTempPatientId(): number {
  return -Date.now();
}

export function createTempAppointmentId(): string {
  return `tmp_apt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempPrescriptionId(): string {
  return `tmp_rx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempMedicalRecordId(): string {
  return `tmp_mr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempLabOrderId(): string {
  return `tmp_lo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempExpenseId(): string {
  return `tmp_exp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempExpenseCategoryId(): string {
  return `tmp_cat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempVendorId(): string {
  return `tmp_vnd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempTransactionId(): string {
  return `tmp_txn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempHistoryId(): string {
  return `tmp_hist_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempBillId(): string {
  return `tmp_bill_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempPharmacyInvoiceId(): string {
  return `tmp_phinv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function isTempDischargeId(id: string | number | null | undefined): boolean {
  if (id == null) return false;
  const n = Number(id);
  return Number.isFinite(n) && n < 0;
}

export function createTempDischargeId(): number {
  return -Date.now();
}

export function createTempPrescriptionId(): string {
  return `tmp_rx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempMedicalRecordId(): string {
  return `tmp_mr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempLabOrderId(): string {
  return `tmp_lo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempExpenseId(): string {
  return `tmp_exp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempExpenseCategoryId(): string {
  return `tmp_cat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempVendorId(): string {
  return `tmp_vnd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempTransactionId(): string {
  return `tmp_txn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempHistoryId(): string {
  return `tmp_hist_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempBillId(): string {
  return `tmp_bill_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createTempPharmacyInvoiceId(): string {
  return `tmp_phinv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function serializeFormData(formData: FormData): Record<string, string> {
  const payload: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === 'string') payload[key] = value;
  });
  return payload;
}

export function payloadToFormData(payload: Record<string, unknown>): FormData {
  const formData = new FormData();
  Object.entries(payload || {}).forEach(([key, value]) => {
    if (value == null || value === '') return;
    formData.append(key, String(value));
  });
  return formData;
}
