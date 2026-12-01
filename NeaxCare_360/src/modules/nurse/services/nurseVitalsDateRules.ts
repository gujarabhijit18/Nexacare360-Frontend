export interface VitalDateLike {
  patientId: string | number;
  recordedAt?: string | null;
  date?: string | null;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

/**
 * Formats a Date into local calendar YYYY-MM-DD so midnight boundaries match the nurse's clock.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Parses a timestamp or date label into epoch ms without UTC-midnight day shift on bare dates.
 */
function parseDateCandidate(raw?: string | null): Date | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  // Bare YYYY-MM-DD (no time component): keep local calendar date intact.
  const bareMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (bareMatch) {
    const year = Number(bareMatch[1]);
    const month = Number(bareMatch[2]) - 1;
    const day = Number(bareMatch[3]);
    const local = new Date(year, month, day, 12, 0, 0);
    return Number.isNaN(local.getTime()) ? null : local;
  }

  // Space-separated SQL timestamp without timezone e.g. "2026-12-01 09:30:00" -> treat as local time
  const sqlLocalMatch = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (sqlLocalMatch) {
    const local = new Date(
      Number(sqlLocalMatch[1]),
      Number(sqlLocalMatch[2]) - 1,
      Number(sqlLocalMatch[3]),
      Number(sqlLocalMatch[4]),
      Number(sqlLocalMatch[5]),
      Number(sqlLocalMatch[6] || 0)
    );
    return Number.isNaN(local.getTime()) ? null : local;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Extracts a normalized local calendar YYYY-MM-DD key from a vital record's timestamp or date field.
 */
export function extractVitalLocalDateKey(
  recordedAt?: string | null,
  fallbackDate?: string | null
): string | null {
  const fromTs = parseDateCandidate(recordedAt);
  if (fromTs) return getLocalDateKey(fromTs);

  const fromFallback = parseDateCandidate(fallbackDate);
  if (fromFallback) return getLocalDateKey(fromFallback);

  return null;
}

/**
 * Returns true if the vital record belongs to the reference local calendar day (defaults to today).
 */
export function isVitalRecordedToday(
  vital: Pick<VitalDateLike, 'recordedAt' | 'date'>,
  referenceNow: Date = new Date()
): boolean {
  const vitalDay = extractVitalLocalDateKey(vital.recordedAt, vital.date);
  if (!vitalDay) return false;
  return vitalDay === getLocalDateKey(referenceNow);
}

function getVitalSortTimeMs(vital: Pick<VitalDateLike, 'recordedAt' | 'date'>): number {
  const fromTs = parseDateCandidate(vital.recordedAt);
  if (fromTs) return fromTs.getTime();
  const fromDate = parseDateCandidate(vital.date);
  return fromDate ? fromDate.getTime() : 0;
}

/**
 * Builds a map of patientId -> latest vital recorded TODAY only.
 * Past-date records are intentionally omitted so daily roster monitoring resets each day
 * while historical records stay available in Recorded Vitals Log.
 */
export function buildTodayLatestVitalsMap<T extends VitalDateLike>(
  vitals: readonly T[],
  referenceNow: Date = new Date()
): Map<string, T> {
  const todayKey = getLocalDateKey(referenceNow);
  const todayVitals = vitals
    .filter((v) => extractVitalLocalDateKey(v.recordedAt, v.date) === todayKey)
    .slice()
    .sort((a, b) => getVitalSortTimeMs(b) - getVitalSortTimeMs(a));

  const map = new Map<string, T>();
  for (const vital of todayVitals) {
    const key = String(vital.patientId);
    if (!map.has(key)) {
      map.set(key, vital);
    }
  }
  return map;
}

/**
 * Partitions vitals into today's daily readings and historical past-date readings.
 */
export function partitionVitalsByDay<T extends Pick<VitalDateLike, 'recordedAt' | 'date'>>(
  vitals: readonly T[],
  referenceNow: Date = new Date()
): { todayVitals: T[]; pastVitals: T[] } {
  const todayKey = getLocalDateKey(referenceNow);
  const todayVitals: T[] = [];
  const pastVitals: T[] = [];

  for (const vital of vitals) {
    const dayKey = extractVitalLocalDateKey(vital.recordedAt, vital.date);
    if (dayKey === todayKey) {
      todayVitals.push(vital);
    } else {
      pastVitals.push(vital);
    }
  }

  return { todayVitals, pastVitals };
}
