/**
 * Pure helper functions for querying, normalizing, filtering, and sorting
 * nurse medication administration logs (Swagger: /api/v1/nurses/medication-logs).
 * Kept strictly erasable TypeScript so Node `--test` can import directly.
 */

function isPlainRecord(value: any): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Maps UI status filter values to Swagger `/api/v1/nurses/medication-logs`
 * `status` query values and attaches trimmed `search` and numeric IDs.
 */
export function buildMedicationLogsQueryParams(opts: {
  status?: string;
  search?: string;
  nurseId?: number | string;
  patientId?: number | string;
  prescriptionId?: number | string;
}): Record<string, string | number> {
  const params: Record<string, string | number> = {};

  const statusToken = String(opts.status ?? '').trim();
  const statusLower = statusToken.toLowerCase();
  if (statusToken && statusLower !== 'all') {
    if (statusLower === 'given' || statusLower === 'administered') {
      params.status = 'Administered';
    } else if (statusLower === 'missed') {
      params.status = 'Missed';
    } else if (statusLower === 'deleted' || statusLower === 'cancelled' || statusLower === 'canceled') {
      params.status = 'Deleted';
    } else {
      params.status = statusToken;
    }
  }

  const trimmedSearch = typeof opts.search === 'string' ? opts.search.trim() : '';
  if (trimmedSearch) {
    params.search = trimmedSearch;
  }

  const addPositiveInt = (key: string, val: number | string | undefined) => {
    if (val === undefined || val === null || val === '') return;
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) {
      params[key] = Math.floor(num);
    }
  };

  addPositiveInt('nurse_id', opts.nurseId);
  addPositiveInt('patient_id', opts.patientId);
  addPositiveInt('prescription_id', opts.prescriptionId);

  return params;
}

/**
 * Unwraps single or nested object responses for `GET /nurses/medication-logs/{log_id}`.
 */
export function unwrapMedicationLogDetail(res: any): Record<string, any> | null {
  if (!isPlainRecord(res)) return null;
  let current: Record<string, any> = res;
  for (let i = 0; i < 3; i += 1) {
    if (!isPlainRecord(current.data)) break;
    current = current.data;
  }
  return isPlainRecord(current) ? current : null;
}

/**
 * Normalizes a raw Swagger `NurseMedicationLogDetailResponse` object cleanly
 * while preserving display convenience fields.
 */
export function normalizeMedicationLogRecord(raw: any): Record<string, any> {
  if (!isPlainRecord(raw)) return {};
  const idVal = raw.id ?? raw.log_id;
  const numericId = Number(idVal);
  const resolvedId = Number.isFinite(numericId) && numericId > 0 ? numericId : idVal;

  return {
    id: resolvedId,
    log_id: resolvedId,
    prescription_id: raw.prescription_id ?? raw.prescription_db_id ?? null,
    patient_id: raw.patient_id ?? null,
    patient_name: raw.patient_name ?? null,
    doctor_id: raw.doctor_id ?? null,
    doctor_name: raw.doctor_name ?? null,
    nurse_id: raw.nurse_id ?? null,
    nurse_name: raw.nurse_name ?? null,
    medicine_name: raw.medicine_name ?? null,
    dosage: raw.dosage ?? null,
    frequency: raw.frequency ?? null,
    time_of_day_slot: raw.time_of_day_slot ?? null,
    meal_timing: raw.meal_timing ?? null,
    special_instructions: raw.special_instructions ?? null,
    status: raw.status || 'Due',
    timestamp: raw.timestamp || raw.administered_at || raw.created_at || null,
    created_at: raw.created_at ?? null,
    notes: raw.notes ?? null,
    cancellation_reason: raw.cancellation_reason ?? null,
    cancelled_by: raw.cancelled_by ?? null,
    cancelled_by_name: raw.cancelled_by_name ?? null,
    cancelled_at: raw.cancelled_at ?? null,
  };
}

/**
 * Formats medication log status tokens into consistent UI display labels.
 */
export function formatMedicationLogStatus(status?: string | null): string {
  const normalized = String(status ?? '').trim().toLowerCase();
  if (normalized === 'administered' || normalized === 'given') return 'Given';
  if (normalized === 'missed') return 'Missed';
  if (normalized === 'deleted' || normalized === 'cancelled' || normalized === 'canceled') {
    return 'Deleted';
  }
  if (!normalized || normalized === 'due') return 'Due';
  return normalized.replace(/[_-]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/**
 * Matches a normalized medication log against status filter, doctor filter, and search query.
 */
export function matchesMedicationLogFilters(
  log: Record<string, any>,
  filters: {
    search?: string;
    status?: string;
    doctorFilter?: string;
  }
): boolean {
  const statusFilterLower = String(filters.status ?? '').trim().toLowerCase();
  if (statusFilterLower && statusFilterLower !== 'all') {
    const logStatusLower = String(log.status ?? '').trim().toLowerCase();
    const isDeleted =
      logStatusLower === 'deleted' ||
      logStatusLower === 'cancelled' ||
      logStatusLower === 'canceled' ||
      Boolean(log.cancelled_at);

    if (statusFilterLower === 'administered' || statusFilterLower === 'given') {
      if (isDeleted || (logStatusLower !== 'administered' && logStatusLower !== 'given')) {
        return false;
      }
    } else if (statusFilterLower === 'missed') {
      if (isDeleted || logStatusLower !== 'missed') {
        return false;
      }
    } else if (statusFilterLower === 'deleted' || statusFilterLower === 'cancelled') {
      if (!isDeleted) {
        return false;
      }
    } else if (logStatusLower !== statusFilterLower) {
      return false;
    }
  }

  const docFilter = String(filters.doctorFilter ?? '').trim();
  if (docFilter && docFilter.toLowerCase() !== 'all') {
    if (String(log.doctor_id ?? '') !== docFilter) {
      return false;
    }
  }

  const q = typeof filters.search === 'string' ? filters.search.trim().toLowerCase() : '';
  if (!q) return true;

  const searchableValues = [
    log.id,
    log.log_id,
    log.prescription_id,
    log.patient_id,
    log.patient_name,
    log.patientName,
    log.doctor_name,
    log.nurse_name,
    log.nurse_id,
    log.medicine_name,
    log.dosage,
    log.frequency,
    log.time_of_day_slot,
    log.meal_timing,
    log.status,
    formatMedicationLogStatus(log.status),
    log.notes,
    log.special_instructions,
    log.cancellation_reason,
    log.cancelled_by_name,
  ];

  return searchableValues
    .filter((v) => v !== undefined && v !== null && v !== '')
    .some((v) => String(v).toLowerCase().includes(q));
}

/**
 * Sorts medication logs newest-first by `timestamp` / `created_at` descending,
 * tie-breaking by descending numeric `id`.
 */
export function sortMedicationLogsDesc<T extends Record<string, any>>(logs: T[]): T[] {
  return [...logs].sort((a, b) => {
    const tA = Date.parse(String(a?.timestamp || a?.created_at || '')) || 0;
    const tB = Date.parse(String(b?.timestamp || b?.created_at || '')) || 0;
    if (tB !== tA) return tB - tA;
    const idA = Number(a?.id ?? a?.log_id ?? 0) || 0;
    const idB = Number(b?.id ?? b?.log_id ?? 0) || 0;
    return idB - idA;
  });
}
