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
    formatMedicationFrequencyPattern(log.frequency, log.time_of_day_slot),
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

function parseNumericFrequencyTuple(freq?: string | null): number[] | null {
  const raw = String(freq ?? '').trim();
  if (!raw) return null;
  const match = raw.match(/\b(\d+)\s*-\s*(\d+)(?:\s*-\s*(\d+))?(?:\s*-\s*(\d+))?\b/);
  if (!match) return null;
  const parts = [match[1], match[2], match[3], match[4]]
    .filter((v): v is string => v !== undefined)
    .map((v) => Number(v));
  return parts.length >= 2 && parts.every((n) => Number.isFinite(n)) ? parts : null;
}

/**
 * Formats a medication frequency into standard numeric `X-X-X` (`0-0-1`, `1-0-0`,
 * `1-0-1`, `1-1-1`, `1-1-1-1`) notation derived from explicit pattern,
 * time-of-day slots, or clinical frequency text.
 */
export function formatMedicationFrequencyPattern(
  freq?: string | null,
  timeOfDay?: string | string[] | null
): string {
  const numericTuple = parseNumericFrequencyTuple(freq);
  if (numericTuple) {
    if (numericTuple.length === 2) {
      return `${numericTuple[0]}-0-${numericTuple[1]}`;
    }
    return numericTuple.join('-');
  }

  const slotList = Array.isArray(timeOfDay)
    ? timeOfDay
    : typeof timeOfDay === 'string' && timeOfDay.trim()
    ? timeOfDay.split(/[,/|]+/)
    : [];

  let morning = false;
  let afternoon = false;
  let evening = false;
  let night = false;
  let matchedSlot = false;

  for (const rawSlot of slotList) {
    const token = String(rawSlot || '').toLowerCase().trim();
    if (!token) continue;
    if (token.includes('morning') || token.includes('breakfast') || token === 'am') {
      morning = true;
      matchedSlot = true;
    } else if (token.includes('afternoon') || token.includes('noon') || token.includes('lunch')) {
      afternoon = true;
      matchedSlot = true;
    } else if (token.includes('evening')) {
      evening = true;
      matchedSlot = true;
    } else if (
      token.includes('night') ||
      token.includes('bed') ||
      token.includes('hs') ||
      token.includes('dinner') ||
      token === 'pm'
    ) {
      night = true;
      matchedSlot = true;
    }
  }

  if (matchedSlot) {
    if (morning && afternoon && evening && night) {
      return '1-1-1-1';
    }
    return `${morning ? 1 : 0}-${afternoon ? 1 : 0}-${evening || night ? 1 : 0}`;
  }

  const f = String(freq ?? '').toLowerCase().trim();
  if (!f) return '1-0-0';
  if (f.includes('prn') || f.includes('need') || f.includes('sos')) return 'PRN';
  if (f.includes('four') || f.includes('4 times') || f.includes('qid') || f.includes('q6h') || f.includes('every 6')) {
    return '1-1-1-1';
  }
  if (
    f.includes('three') ||
    f.includes('3 times') ||
    f.includes('thrice') ||
    f.includes('tds') ||
    f.includes('tid') ||
    f.includes('q8h') ||
    f.includes('every 8')
  ) {
    return '1-1-1';
  }
  if (
    f.includes('twice') ||
    f.includes('2 times') ||
    /\bbd\b/.test(f) ||
    /\bbid\b/.test(f) ||
    f.includes('q12h') ||
    f.includes('every 12')
  ) {
    return '1-0-1';
  }
  if (
    f.includes('night') ||
    f.includes('bedtime') ||
    /\bhs\b/.test(f) ||
    f.includes('evening') ||
    f.includes('dinner')
  ) {
    return '0-0-1';
  }
  if (f.includes('afternoon') || f.includes('noon') || f.includes('lunch')) {
    return '0-1-0';
  }
  if (
    f.includes('once') ||
    f.includes('1 time') ||
    /\bod\b/.test(f) ||
    f.includes('daily') ||
    f.includes('morning') ||
    f.includes('breakfast') ||
    f.includes('q24h') ||
    f.includes('every 24')
  ) {
    return '1-0-0';
  }

  return String(freq).trim();
}

/**
 * Derives time-of-day administration slots when a prescription omits `time_of_day`.
 */
export function deriveTimeSlotsFromFrequency(freq?: string | null): string[] {
  const numericTuple = parseNumericFrequencyTuple(freq);
  if (numericTuple) {
    if (numericTuple.length === 4) {
      const labels = ['Morning', 'Afternoon', 'Evening', 'Night'];
      const picked = labels.filter((_, i) => numericTuple[i] > 0);
      return picked.length > 0 ? picked : ['Morning'];
    }
    const [m, a, n] =
      numericTuple.length === 2
        ? [numericTuple[0], 0, numericTuple[1]]
        : [numericTuple[0], numericTuple[1], numericTuple[2]];
    const picked: string[] = [];
    if (m > 0) picked.push('Morning');
    if (a > 0) picked.push('Afternoon');
    if (n > 0) picked.push('Night');
    return picked.length > 0 ? picked : ['Morning'];
  }

  const f = String(freq ?? '').toLowerCase().trim();
  if (f.includes('four') || f.includes('4 times') || f.includes('q6h') || f.includes('qid')) {
    return ['Morning', 'Afternoon', 'Evening', 'Night'];
  }
  if (f.includes('three') || f.includes('3 times') || f.includes('thrice') || f.includes('tds') || f.includes('tid') || f.includes('q8h')) {
    return ['Morning', 'Afternoon', 'Night'];
  }
  if (f.includes('twice') || f.includes('2 times') || /\bbd\b/.test(f) || /\bbid\b/.test(f) || f.includes('q12h')) {
    return ['Morning', 'Night'];
  }
  if (f.includes('night') || f.includes('bedtime') || /\bhs\b/.test(f)) {
    return ['Night'];
  }
  if (f.includes('afternoon')) {
    return ['Afternoon'];
  }
  if (f.includes('prn') || f.includes('need') || f.includes('sos')) {
    return ['As Needed'];
  }
  return ['Morning'];
}
