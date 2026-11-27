export function isTempPatientId(id: string | number | null | undefined): boolean {
  if (id == null) return false;
  const n = Number(id);
  return Number.isFinite(n) && n < 0;
}

export function isTempAppointmentId(id: string | number | null | undefined): boolean {
  return String(id || '').startsWith('tmp_');
}

export function createTempPatientId(): number {
  return -Date.now();
}

export function createTempAppointmentId(): string {
  return `tmp_apt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function isTempDischargeId(id: string | number | null | undefined): boolean {
  if (id == null) return false;
  const n = Number(id);
  return Number.isFinite(n) && n < 0;
}

export function createTempDischargeId(): number {
  return -Date.now();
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
