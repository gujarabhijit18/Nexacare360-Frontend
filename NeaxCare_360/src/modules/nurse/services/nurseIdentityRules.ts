/**
 * Pure identity resolution and ownership verification helpers for Nurse Shift Management.
 * Kept framework-free with erasable TypeScript so Node `--test` can run directly on this module.
 */

export interface LoggedInUserIdentity {
  authUserId?: number | null;
  dbId?: number | null;
  email?: string | null;
  name?: string | null;
  userCode?: string | null;
  explicitStaffId?: number | null;
}

export interface NurseDirectoryCandidate {
  id?: number | string | null;
  user_id?: number | string | null;
  staff_id?: number | string | null;
  email?: string | null;
  full_name?: string | null;
  name?: string | null;
  nurse_code?: string | null;
}

export interface StaffDirectoryCandidate {
  id?: number | string | null;
  user_id?: number | string | null;
  email?: string | null;
  full_name?: string | null;
  name?: string | null;
  staff_code?: string | null;
  role_name?: string | null;
}

const MAX_ENTITY_ID = 99_999_999;

export function normalizeIdentityString(val: unknown): string {
  if (val === undefined || val === null) return '';
  return String(val).trim().toLowerCase();
}

export function resolveValidEntityId(value: unknown): number | null {
  if (value === undefined || value === null || typeof value === 'boolean') return null;
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 && value <= MAX_ENTITY_ID ? value : null;
  }
  const trimmed = String(value).trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= MAX_ENTITY_ID ? parsed : null;
}

export function matchLoggedInNurse<T extends NurseDirectoryCandidate>(
  nurses: T[],
  identity: LoggedInUserIdentity
): T | null {
  if (!Array.isArray(nurses) || nurses.length === 0) return null;

  const authId = resolveValidEntityId(identity.authUserId);
  const dbId = resolveValidEntityId(identity.dbId);
  const targetEmail = normalizeIdentityString(identity.email);
  const targetCode = normalizeIdentityString(identity.userCode);
  const targetName = normalizeIdentityString(identity.name);

  if (authId !== null || dbId !== null) {
    const byUserId = nurses.find((n) => {
      const nUserId = resolveValidEntityId(n?.user_id);
      return nUserId !== null && (nUserId === authId || nUserId === dbId);
    });
    if (byUserId) return byUserId;
  }

  if (targetEmail) {
    const byEmail = nurses.find((n) => normalizeIdentityString(n?.email) === targetEmail);
    if (byEmail) return byEmail;
  }

  if (targetCode) {
    const byCode = nurses.find((n) => normalizeIdentityString(n?.nurse_code) === targetCode);
    if (byCode) return byCode;
  }

  if (targetName) {
    const byName = nurses.find(
      (n) => normalizeIdentityString(n?.full_name ?? n?.name) === targetName
    );
    if (byName) return byName;
  }

  return null;
}

export function matchLoggedInStaff<T extends StaffDirectoryCandidate>(
  staffList: T[],
  identity: LoggedInUserIdentity
): T | null {
  if (!Array.isArray(staffList) || staffList.length === 0) return null;

  const targetEmail = normalizeIdentityString(identity.email);
  const targetCode = normalizeIdentityString(identity.userCode);
  const targetName = normalizeIdentityString(identity.name);
  const explicitStaffId = resolveValidEntityId(identity.explicitStaffId);

  if (targetEmail) {
    const byEmail = staffList.find((s) => normalizeIdentityString(s?.email) === targetEmail);
    if (byEmail) return byEmail;
  }

  if (targetCode) {
    const byCode = staffList.find((s) => normalizeIdentityString(s?.staff_code) === targetCode);
    if (byCode) return byCode;
  }

  if (targetName) {
    const nameMatches = staffList.filter(
      (s) => normalizeIdentityString(s?.full_name ?? s?.name) === targetName
    );
    if (nameMatches.length > 0) {
      const nurseRoleMatch = nameMatches.find((s) =>
        normalizeIdentityString(s?.role_name).includes('nurse')
      );
      return nurseRoleMatch ?? nameMatches[0];
    }
  }

  if (explicitStaffId !== null) {
    const byExplicitStaffId = staffList.find(
      (s) => resolveValidEntityId(s?.id) === explicitStaffId
    );
    if (byExplicitStaffId) {
      const hasComparableIdentity = Boolean(targetEmail || targetCode || targetName);
      if (!hasComparableIdentity || isStaffProfileForUser(byExplicitStaffId, identity)) {
        return byExplicitStaffId;
      }
    }
  }

  return null;
}

export function isNurseProfileForUser(
  profile: NurseDirectoryCandidate | null | undefined,
  identity: LoggedInUserIdentity
): boolean {
  if (!profile) return false;

  const profileUserId = resolveValidEntityId(profile.user_id);
  const identityAuthId = resolveValidEntityId(identity.authUserId);
  const identityDbId = resolveValidEntityId(identity.dbId);

  let matchedAny = false;
  let hadComparableField = false;

  if (profileUserId !== null && (identityAuthId !== null || identityDbId !== null)) {
    hadComparableField = true;
    const userMatches =
      (identityAuthId !== null && profileUserId === identityAuthId) ||
      (identityDbId !== null && profileUserId === identityDbId);
    if (!userMatches) {
      return false;
    }
    matchedAny = true;
  }

  const profileEmail = normalizeIdentityString(profile.email);
  const identityEmail = normalizeIdentityString(identity.email);
  if (profileEmail && identityEmail) {
    hadComparableField = true;
    if (profileEmail !== identityEmail) {
      return false;
    }
    matchedAny = true;
  }

  const profileCode = normalizeIdentityString(profile.nurse_code);
  const identityCode = normalizeIdentityString(identity.userCode);
  if (profileCode && identityCode) {
    hadComparableField = true;
    if (profileCode === identityCode) {
      matchedAny = true;
    } else if (!matchedAny) {
      // Only treat differing userCode vs nurse_code as mismatch when user_id/email didn't already confirm
      const hasStrongerConfirm =
        (profileUserId !== null && (identityAuthId !== null || identityDbId !== null)) ||
        Boolean(profileEmail && identityEmail);
      if (!hasStrongerConfirm && profileCode.startsWith('nur')) {
        return false;
      }
    }
  }

  const profileName = normalizeIdentityString(profile.full_name ?? profile.name);
  const identityName = normalizeIdentityString(identity.name);
  if (profileName && identityName) {
    hadComparableField = true;
    if (profileName === identityName) {
      matchedAny = true;
    } else if (!matchedAny) {
      return false;
    }
  }

  const hasIdentityInfo = Boolean(
    identityAuthId !== null ||
      identityDbId !== null ||
      identityEmail ||
      identityCode ||
      identityName
  );
  if (hasIdentityInfo && hadComparableField && !matchedAny) {
    return false;
  }

  return true;
}

export function isStaffProfileForUser(
  profile: StaffDirectoryCandidate | null | undefined,
  identity: LoggedInUserIdentity
): boolean {
  if (!profile) return false;

  const profileEmail = normalizeIdentityString(profile.email);
  const identityEmail = normalizeIdentityString(identity.email);
  if (profileEmail && identityEmail) {
    return profileEmail === identityEmail;
  }

  const profileCode = normalizeIdentityString(profile.staff_code);
  const identityCode = normalizeIdentityString(identity.userCode);
  if (profileCode && identityCode && profileCode === identityCode) {
    return true;
  }

  const profileName = normalizeIdentityString(profile.full_name ?? profile.name);
  const identityName = normalizeIdentityString(identity.name);
  if (profileName && identityName) {
    return profileName === identityName;
  }

  const hasIdentityInfo = Boolean(identityEmail || identityCode || identityName);
  if (hasIdentityInfo) {
    return false;
  }

  return true;
}

export function formatLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const DAY_NAME_TO_INDEX: Record<string, number> = {
  mon: 0,
  monday: 0,
  tue: 1,
  tues: 1,
  tuesday: 1,
  wed: 2,
  weds: 2,
  wednesday: 2,
  thu: 3,
  thur: 3,
  thurs: 3,
  thursday: 3,
  fri: 4,
  friday: 4,
  sat: 5,
  saturday: 5,
  sun: 6,
  sunday: 6,
};

export function normalizeScheduleDayOfWeek(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0 && value <= 6 ? value : null;
  }
  const trimmed = normalizeIdentityString(value);
  if (!trimmed) return null;
  if (/^[0-6]$/.test(trimmed)) {
    return Number(trimmed);
  }
  if (trimmed in DAY_NAME_TO_INDEX) {
    return DAY_NAME_TO_INDEX[trimmed];
  }
  return null;
}

export interface NurseShiftSourceItem {
  id?: number | string | null;
  shift_name?: string | null;
  shift_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  status?: string | null;
  notes?: string | null;
}

export interface DerivedWeeklyScheduleSlot {
  id: number;
  staff_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes?: number;
  is_active: boolean;
  shift_name?: string;
  shift_date?: string;
}

function parseLocalDateOnly(isoDate?: string | null): Date | null {
  if (!isoDate) return null;
  const match = String(isoDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const parsed = new Date(year, month, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function buildWeeklySlotsFromNurseShifts(
  shifts: NurseShiftSourceItem[],
  currentShiftDetail?: NurseShiftSourceItem | null,
  referenceDate: Date = new Date()
): DerivedWeeklyScheduleSlot[] {
  const refLocal = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const jsDay = refLocal.getDay();
  const offsetFromMonday = jsDay === 0 ? 6 : jsDay - 1;
  const weekStart = new Date(refLocal);
  weekStart.setDate(refLocal.getDate() - offsetFromMonday);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const weekStartIso = formatLocalIsoDate(weekStart);
  const weekEndIso = formatLocalIsoDate(weekEnd);

  const isValidShift = (s: NurseShiftSourceItem | null | undefined): s is NurseShiftSourceItem => {
    if (!s) return false;
    const status = normalizeIdentityString(s.status);
    if (status === 'cancelled' || status === 'canceled') return false;
    return Boolean(s.shift_date && s.start_time && s.end_time);
  };

  const candidates = (Array.isArray(shifts) ? shifts : []).filter((s) => {
    if (!isValidShift(s)) return false;
    const dateKey = String(s.shift_date).slice(0, 10);
    return dateKey >= weekStartIso && dateKey <= weekEndIso;
  });

  const sourceList: NurseShiftSourceItem[] =
    candidates.length > 0
      ? candidates
      : isValidShift(currentShiftDetail)
      ? [currentShiftDetail]
      : [];

  const seen = new Set<string>();
  const derived: DerivedWeeklyScheduleSlot[] = [];
  let syntheticId = 1;

  for (const item of sourceList) {
    const parsedDate = parseLocalDateOnly(item.shift_date);
    if (!parsedDate) continue;
    const d = parsedDate.getDay();
    const dayOfWeek = d === 0 ? 6 : d - 1;
    const startTime = String(item.start_time).trim();
    const endTime = String(item.end_time).trim();
    const dedupeKey = `${dayOfWeek}|${startTime}|${endTime}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const numericId = resolveValidEntityId(item.id) ?? 900000 + syntheticId++;
    derived.push({
      id: numericId,
      staff_id: 0,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
      is_active: true,
      shift_name: item.shift_name ? String(item.shift_name).trim() : undefined,
      shift_date: formatLocalIsoDate(parsedDate),
    });
  }

  return derived.sort((a, b) =>
    a.day_of_week !== b.day_of_week
      ? a.day_of_week - b.day_of_week
      : String(a.start_time).localeCompare(String(b.start_time))
  );
}
