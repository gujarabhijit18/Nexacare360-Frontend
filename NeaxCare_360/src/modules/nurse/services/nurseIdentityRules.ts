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
    if (byExplicitStaffId) return byExplicitStaffId;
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
  if (profileUserId !== null && identityAuthId !== null && profileUserId !== identityAuthId) {
    return false;
  }

  const profileEmail = normalizeIdentityString(profile.email);
  const identityEmail = normalizeIdentityString(identity.email);
  if (profileEmail && identityEmail && profileEmail !== identityEmail) {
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

  const profileName = normalizeIdentityString(profile.full_name ?? profile.name);
  const identityName = normalizeIdentityString(identity.name);
  if (profileName && identityName && profileName !== identityName) {
    return false;
  }

  return true;
}
