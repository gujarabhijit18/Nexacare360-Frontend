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

export function computeWorkHoursSummary(params: {
  checkIn?: string | null;
  checkOut?: string | null;
  nowMinutes?: number | null;
}): { minutes: number | null; formatted: string; isLive: boolean } {
  const inMin = parseClockTimeToMinutes(params.checkIn);
  if (inMin === null) {
    return { minutes: null, formatted: '—', isLive: false };
  }

  const outMin = parseClockTimeToMinutes(params.checkOut);
  if (outMin !== null) {
    let diff = outMin - inMin;
    if (diff < 0) diff += 1440;
    return {
      minutes: diff,
      formatted: formatDurationMinutes(diff),
      isLive: false,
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

  return { minutes: null, formatted: '—', isLive: false };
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
