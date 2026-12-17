/**
 * Pure helper utilities for computing nurse attendance work hours and
 * Early/Late Login & Early Logout timing indicators. Kept strictly erasable
 * TypeScript so Node `--test` can import directly.
 */

export function parseClockTimeToMinutes(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return null;

  if (trimmed.includes('T')) {
    const dt = new Date(trimmed);
    if (!isNaN(dt.getTime())) {
      return dt.getHours() * 60 + dt.getMinutes();
    }
  }

  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || minutes < 0 || minutes > 59) {
    return null;
  }

  const ampm = match[3]?.toUpperCase();
  if (ampm === 'PM' && hours < 12) hours += 12;
  if (ampm === 'AM' && hours === 12) hours = 0;
  if (hours < 0 || hours > 23) return null;

  return hours * 60 + minutes;
}

export function formatDurationMinutes(totalMinutes: number): string {
  const safeMins = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safeMins / 60);
  const mins = safeMins % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

/**
 * Parses backend `total_work_hours` strings (e.g. "00:00", "08:30", "08:30:00",
 * "8h 30m", "45m", "7.5") or numeric hours into non-negative whole minutes.
 */
export function parseWorkHoursDurationToMinutes(
  raw?: string | number | null
): number | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return null;
    return Math.round(raw * 60);
  }

  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return null;

  // Match "HH:MM" or "HH:MM:SS"
  const colonMatch = trimmed.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (colonMatch) {
    const hrs = Number(colonMatch[1]);
    const mins = Number(colonMatch[2]);
    const secs = colonMatch[3] ? Number(colonMatch[3]) : 0;
    if (mins >= 60 || secs >= 60) return null;
    return Math.round(hrs * 60 + mins + secs / 60);
  }

  // Match "Xh Ym", "Xh", or "Ym"
  const hmMatch = trimmed.match(/^(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m)?$/i);
  if (hmMatch && (hmMatch[1] !== undefined || hmMatch[2] !== undefined)) {
    const hrs = hmMatch[1] ? Number(hmMatch[1]) : 0;
    const mins = hmMatch[2] ? Number(hmMatch[2]) : 0;
    if (!Number.isFinite(hrs) || !Number.isFinite(mins) || hrs < 0 || mins < 0) {
      return null;
    }
    return Math.round(hrs * 60 + mins);
  }

  // Match plain decimal hours string (e.g. "8" or "7.5")
  const numeric = Number(trimmed);
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Math.round(numeric * 60);
  }

  return null;
}
export function computeWorkHoursSummary(params: {
  checkIn?: string | null;
  checkOut?: string | null;
  nowMinutes?: number | null;
  apiTotalWorkHours?: string | number | null;
}): { minutes: number | null; formatted: string; isLive: boolean } {
  const apiMinutes = parseWorkHoursDurationToMinutes(params.apiTotalWorkHours);
  const inMin = parseClockTimeToMinutes(params.checkIn);
  const outMin = parseClockTimeToMinutes(params.checkOut);

  if (outMin !== null) {
    if (apiMinutes !== null && apiMinutes > 0) {
      return {
        minutes: apiMinutes,
        formatted: formatDurationMinutes(apiMinutes),
        isLive: false,
      };
    }
    if (inMin !== null) {
      let diff = outMin - inMin;
      if (diff < 0) diff += 1440;
      return {
        minutes: diff,
        formatted: formatDurationMinutes(diff),
        isLive: false,
      };
    }
    if (apiMinutes !== null) {
      return {
        minutes: apiMinutes,
        formatted: formatDurationMinutes(apiMinutes),
        isLive: false,
      };
    }
    return { minutes: null, formatted: '—', isLive: false };
  }

  if (inMin === null) {
    if (apiMinutes !== null) {
      return {
        minutes: apiMinutes,
        formatted: formatDurationMinutes(apiMinutes),
        isLive: false,
      };
    }
    return { minutes: null, formatted: '—', isLive: false };
  }

  // Active session (checked in, not checked out):
  // If backend already reports positive work hours, prefer it;
  // when backend returns "00:00" or null while active, calculate live elapsed minutes.
  if (apiMinutes !== null && apiMinutes > 0) {
    return {
      minutes: apiMinutes,
      formatted: formatDurationMinutes(apiMinutes),
      isLive: true,
    };
  }

  if (typeof params.nowMinutes === 'number' && Number.isFinite(params.nowMinutes)) {
    let diff = Math.round(params.nowMinutes) - inMin;
    if (diff < 0) diff = 0;
    return {
      minutes: diff,
      formatted: formatDurationMinutes(diff),
      isLive: true,
    };
  }

  if (apiMinutes !== null) {
    return {
      minutes: apiMinutes,
      formatted: formatDurationMinutes(apiMinutes),
      isLive: false,
    };
  }

  return { minutes: null, formatted: '—', isLive: false };
}

export function computeDailyTotalWorkHours(
  records: Array<{
    checkIn?: string | null;
    checkOut?: string | null;
    totalWorkHours?: string | number | null;
    apiTotalWorkHours?: string | number | null;
  }>,
  nowMinutes?: number | null
): {
  minutes: number | null;
  formatted: string;
  isLive: boolean;
  sessionCount: number;
  hasBackendSync: boolean;
} {
  if (!Array.isArray(records) || records.length === 0) {
    return {
      minutes: null,
      formatted: '—',
      isLive: false,
      sessionCount: 0,
      hasBackendSync: false,
    };
  }

  let totalMinutes = 0;
  let hasValidDuration = false;
  let hasLive = false;
  let hasBackendSync = false;

  for (const record of records) {
    const rawApiHours = record.totalWorkHours ?? record.apiTotalWorkHours ?? null;
    if (parseWorkHoursDurationToMinutes(rawApiHours) !== null) {
      hasBackendSync = true;
    }
    const summary = computeWorkHoursSummary({
      checkIn: record.checkIn,
      checkOut: record.checkOut,
      apiTotalWorkHours: rawApiHours,
      nowMinutes,
    });
    if (summary.minutes !== null) {
      totalMinutes += summary.minutes;
      hasValidDuration = true;
    }
    if (summary.isLive) {
      hasLive = true;
    }
  }

  return {
    minutes: hasValidDuration ? totalMinutes : null,
    formatted: hasValidDuration ? formatDurationMinutes(totalMinutes) : '—',
    isLive: hasLive,
    sessionCount: records.length,
    hasBackendSync,
  };
}
export interface TimingFlag {
  kind: 'early' | 'late' | 'on_time' | 'in_progress' | 'none';
  label: string;
  detail: string;
}

export function evaluateAttendanceTimingFlags(params: {
  checkIn?: string | null;
  checkOut?: string | null;
  dutyStart?: string | null;
  dutyEnd?: string | null;
  status?: string | null;
  notes?: string | null;
}): { loginTag: TimingFlag; logoutTag: TimingFlag } {
  const inMin = parseClockTimeToMinutes(params.checkIn);
  const outMin = parseClockTimeToMinutes(params.checkOut);
  const startMin = parseClockTimeToMinutes(params.dutyStart);
  const endMin = parseClockTimeToMinutes(params.dutyEnd);
  const statusLower = String(params.status ?? '').toLowerCase();
  const notesStr = String(params.notes ?? '');

  let loginTag: TimingFlag = { kind: 'none', label: '', detail: '' };
  if (inMin !== null) {
    if (startMin !== null) {
      const diff = inMin - startMin;
      if (diff > 15) {
        loginTag = {
          kind: 'late',
          label: 'Late Login',
          detail: `${formatDurationMinutes(diff)} late`,
        };
      } else if (diff < -10) {
        loginTag = {
          kind: 'early',
          label: 'Early Login',
          detail: `${formatDurationMinutes(Math.abs(diff))} early`,
        };
      } else {
        loginTag = {
          kind: 'on_time',
          label: 'On-Time Login',
          detail: 'On schedule',
        };
      }
    } else if (statusLower === 'late' || /late\s*(check-?in|arrival|login)/i.test(notesStr)) {
      loginTag = {
        kind: 'late',
        label: 'Late Login',
        detail: 'Late arrival',
      };
    } else if (/early\s*(arrival|check-?in|login)/i.test(notesStr)) {
      loginTag = {
        kind: 'early',
        label: 'Early Login',
        detail: 'Early arrival',
      };
    } else {
      loginTag = {
        kind: 'on_time',
        label: 'On-Time Login',
        detail: 'Checked in',
      };
    }
  }

  let logoutTag: TimingFlag = { kind: 'none', label: '', detail: '' };
  if (outMin !== null) {
    if (endMin !== null) {
      const diff = endMin - outMin;
      if (diff > 15) {
        logoutTag = {
          kind: 'early',
          label: 'Early Logout',
          detail: `${formatDurationMinutes(diff)} early`,
        };
      } else {
        logoutTag = {
          kind: 'on_time',
          label: 'On-Time Logout',
          detail: 'Shift completed',
        };
      }
    } else if (
      statusLower.includes('early') ||
      statusLower.includes('departure') ||
      /early\s*(departure|check-?out|logout)/i.test(notesStr)
    ) {
      logoutTag = {
        kind: 'early',
        label: 'Early Logout',
        detail: 'Left before shift end',
      };
    } else {
      logoutTag = {
        kind: 'on_time',
        label: 'On-Time Logout',
        detail: 'Shift completed',
      };
    }
  } else if (inMin !== null) {
    logoutTag = {
      kind: 'in_progress',
      label: 'Active Session',
      detail: 'Not checked out yet',
    };
  }

  return { loginTag, logoutTag };
}

/**
 * Extracts a normalized `YYYY-MM-DD` date string from plain dates or ISO timestamps.
 */
export function normalizeIsoDateString(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === '—' || trimmed === '-') return null;

  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:$|T|\s)/);
  if (!match) return null;

  const iso = match[1];
  const [yStr, mStr, dStr] = iso.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    return null;
  }
  return iso;
}

/**
 * Formats minutes from midnight (`0..1439`) to `HH:MM AM/PM`.
 */
export function formatMinutesToClock12h(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.round(totalMinutes)));
  const hours24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${String(hours12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${ampm}`;
}

export function classifyAttendanceRecordDate(
  recordDate?: string | null,
  todayIsoDate?: string | null
): 'past' | 'today' | 'future' | 'invalid' {
  const normRecord = normalizeIsoDateString(recordDate);
  const normToday = normalizeIsoDateString(todayIsoDate);
  if (!normRecord || !normToday) return 'invalid';
  if (normRecord < normToday) return 'past';
  if (normRecord > normToday) return 'future';
  return 'today';
}

export function canCheckOutAttendanceRecord(params: {
  recordDate?: string | null;
  checkOut?: string | null;
  todayIsoDate: string;
}): {
  allowed: boolean;
  reason: 'ok' | 'already_checked_out' | 'past_date' | 'future_date' | 'invalid_date';
  message: string;
} {
  const checkOutTrimmed = String(params.checkOut ?? '').trim();
  if (checkOutTrimmed && checkOutTrimmed !== '—' && checkOutTrimmed !== '-') {
    return {
      allowed: false,
      reason: 'already_checked_out',
      message: 'Check-out has already been recorded for this attendance entry.',
    };
  }

  const dateClass = classifyAttendanceRecordDate(params.recordDate, params.todayIsoDate);
  if (dateClass === 'past') {
    return {
      allowed: false,
      reason: 'past_date',
      message: 'Check-out is not allowed for past attendance dates.',
    };
  }
  if (dateClass === 'future') {
    return {
      allowed: false,
      reason: 'future_date',
      message: 'Check-out is not allowed for future attendance dates.',
    };
  }
  if (dateClass === 'invalid') {
    return {
      allowed: false,
      reason: 'invalid_date',
      message: 'Check-out is unavailable because the attendance date is invalid.',
    };
  }

  return { allowed: true, reason: 'ok', message: '' };
}

export function evaluateAutoCheckOut(params: {
  recordDate?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  dutyStart?: string | null;
  dutyEnd?: string | null;
  todayIsoDate: string;
  nowMinutes: number;
  graceMinutes?: number;
}): {
  shouldAutoCheckOut: boolean;
  reason: 'shift_ended' | 'end_of_day' | 'none';
  triggerAtMinutes: number | null;
  note: string;
} {
  const validity = canCheckOutAttendanceRecord({
    recordDate: params.recordDate,
    checkOut: params.checkOut,
    todayIsoDate: params.todayIsoDate,
  });
  if (!validity.allowed) {
    return {
      shouldAutoCheckOut: false,
      reason: 'none',
      triggerAtMinutes: null,
      note: '',
    };
  }

  const inMin = parseClockTimeToMinutes(params.checkIn);
  if (inMin === null || !Number.isFinite(params.nowMinutes)) {
    return {
      shouldAutoCheckOut: false,
      reason: 'none',
      triggerAtMinutes: null,
      note: '',
    };
  }

  const startMin = parseClockTimeToMinutes(params.dutyStart);
  const endMin = parseClockTimeToMinutes(params.dutyEnd);
  const grace = Math.max(0, Math.round(params.graceMinutes ?? 0));

  if (endMin !== null) {
    const isOvernightShift = startMin !== null && endMin <= startMin;
    if (isOvernightShift) {
      if (inMin < endMin) {
        const triggerAtMinutes = Math.min(1439, endMin + grace);
        return {
          shouldAutoCheckOut: params.nowMinutes >= triggerAtMinutes,
          reason: params.nowMinutes >= triggerAtMinutes ? 'shift_ended' : 'none',
          triggerAtMinutes,
          note:
            params.nowMinutes >= triggerAtMinutes
              ? `Auto check-out triggered at end of scheduled shift (${params.dutyEnd})`
              : '',
        };
      }
      return {
        shouldAutoCheckOut: params.nowMinutes >= 1439,
        reason: params.nowMinutes >= 1439 ? 'end_of_day' : 'none',
        triggerAtMinutes: 1439,
        note:
          params.nowMinutes >= 1439
            ? 'Auto check-out triggered at end of day (11:59 PM)'
            : '',
      };
    }

    // Daytime shift
    if (inMin < endMin) {
      const triggerAtMinutes = Math.min(1439, endMin + grace);
      return {
        shouldAutoCheckOut: params.nowMinutes >= triggerAtMinutes,
        reason: params.nowMinutes >= triggerAtMinutes ? 'shift_ended' : 'none',
        triggerAtMinutes,
        note:
          params.nowMinutes >= triggerAtMinutes
            ? `Auto check-out triggered at end of scheduled shift (${params.dutyEnd})`
            : '',
      };
    }

    // Checked in at or after scheduled shift end -> fallback to end of day (11:59 PM)
    return {
      shouldAutoCheckOut: params.nowMinutes >= 1439,
      reason: params.nowMinutes >= 1439 ? 'end_of_day' : 'none',
      triggerAtMinutes: 1439,
      note:
        params.nowMinutes >= 1439
          ? 'Auto check-out triggered at end of day (11:59 PM)'
          : '',
    };
  }

  // No scheduled shift -> auto check-out at end of day (11:59 PM)
  return {
    shouldAutoCheckOut: params.nowMinutes >= 1439,
    reason: params.nowMinutes >= 1439 ? 'end_of_day' : 'none',
    triggerAtMinutes: 1439,
    note:
      params.nowMinutes >= 1439
        ? 'Auto check-out triggered at end of day (11:59 PM)'
        : '',
  };
}

export function canCheckInForToday(params: {
  records: Array<{ date?: string | null; checkOut?: string | null }>;
  todayIsoDate: string;
}): {
  allowed: boolean;
  reason: 'ok' | 'already_checked_in' | 'already_completed_today';
  message: string;
} {
  const normToday = normalizeIsoDateString(params.todayIsoDate);
  if (!normToday || !Array.isArray(params.records)) {
    return { allowed: true, reason: 'ok', message: '' };
  }

  const todayRecords = params.records.filter(
    (r) => normalizeIsoDateString(r.date) === normToday
  );

  const hasOpenSession = todayRecords.some((r) => {
    const out = String(r.checkOut ?? '').trim();
    return !out || out === '—' || out === '-';
  });
  if (hasOpenSession) {
    return {
      allowed: false,
      reason: 'already_checked_in',
      message: 'Already checked in for today.',
    };
  }

  if (todayRecords.length > 0) {
    return {
      allowed: false,
      reason: 'already_completed_today',
      message: 'You have already checked out for today. Re-check-in is not allowed.',
    };
  }

  return { allowed: true, reason: 'ok', message: '' };
}

/**
 * Strips auto-generated late/early/scheduled timing boilerplate from attendance
 * notes while preserving any user-entered remarks.
 */
export function cleanAttendanceNotes(raw?: string | null): string {
  if (!raw) return '';
  let text = String(raw);
  text = text.replace(
    /\s*\[(?:Late check-in|Early arrival|On-time check-in|Early departure|Shift completed on schedule|Check-in recorded at|Check-out recorded at|Duty shift concluded at)[^\]]*\]/gi,
    ''
  );
  text = text.replace(
    /^\s*(?:Late check-in by [^\n]+|Early arrival by [^\n]+|On-time check-in\s*\(Scheduled:[^)]*\)|Early departure by [^\n]+|Shift completed on schedule\s*\([^)]*\)|Check-in recorded at [^\n]+|Check-out recorded at [^\n]+|Duty shift concluded at [^\n]+)\s*$/gi,
    ''
  );
  text = text.replace(/\s*\(Scheduled(?:\s+duty\s+end)?:\s*[^)]*\)/gi, '');
  const trimmed = text.trim();
  if (!trimmed || /^(?:string|null|undefined|n\/a|none)$/i.test(trimmed)) {
    return '';
  }
  return trimmed;
}

/**
 * Resolves attendance display status into clear check-in / check-out states.
 */
export function resolveAttendanceCheckStatus(record: {
  checkIn?: string | null;
  checkOut?: string | null;
  status?: string | null;
}): 'Checked In' | 'Checked Out' | 'Absent' {
  const cleanOut = String(record.checkOut ?? '').trim();
  if (cleanOut && cleanOut !== '—' && cleanOut !== '-') {
    return 'Checked Out';
  }
  const cleanIn = String(record.checkIn ?? '').trim();
  if (cleanIn && cleanIn !== '—' && cleanIn !== '-') {
    return 'Checked In';
  }
  return 'Absent';
}

export interface NurseAttendanceQueryInput {
  page?: number;
  size?: number;
  start_date?: string | null;
  end_date?: string | null;
  sort_by?: string | null;
  sort_order?: 'asc' | 'desc' | null;
}

/**
 * Builds clean query parameters for Swagger `GET /api/v1/nurses/{nurse_id}/attendance`.
 */
export function buildNurseAttendanceQueryParams(
  opts: NurseAttendanceQueryInput = {}
): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: Math.max(1, Number(opts.page || 1) || 1),
    size: Math.max(1, Number(opts.size || 20) || 20),
    sort_by: opts.sort_by?.trim() || 'attendance_date',
    sort_order: opts.sort_order === 'asc' ? 'asc' : 'desc',
  };

  const normalizedStart = normalizeIsoDateString(opts.start_date);
  if (normalizedStart) {
    params.start_date = normalizedStart;
  }

  const normalizedEnd = normalizeIsoDateString(opts.end_date);
  if (normalizedEnd) {
    params.end_date = normalizedEnd;
  }

  return params;
}

/**
 * Filters attendance records inclusively by normalized `YYYY-MM-DD` start/end bounds.
 * Returns empty when an inverted range (`startDate > endDate`) is provided.
 */
export function filterAttendanceByDateRange<T extends { date?: string | null }>(
  records: T[],
  range: { startDate?: string | null; endDate?: string | null }
): T[] {
  if (!Array.isArray(records) || records.length === 0) return [];
  const start = normalizeIsoDateString(range?.startDate);
  const end = normalizeIsoDateString(range?.endDate);
  if (!start && !end) return records;
  if (start && end && start > end) return [];

  return records.filter((rec) => {
    const recDate = normalizeIsoDateString(rec?.date);
    if (!recDate) return false;
    if (start && recDate < start) return false;
    if (end && recDate > end) return false;
    return true;
  });
}
