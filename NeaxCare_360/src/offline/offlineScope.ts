export interface OfflineDataScope {
  userId: string;
  hospitalId: string;
  key: string;
}

const ANONYMOUS_USER = 'anonymous';
const DEFAULT_HOSPITAL = 'default';

function readHospitalId(): string {
  if (typeof localStorage === 'undefined') return DEFAULT_HOSPITAL;
  const raw =
    localStorage.getItem('hospital_id') ||
    localStorage.getItem('hospitalId') ||
    '';
  const trimmed = String(raw).trim();
  return trimmed || DEFAULT_HOSPITAL;
}

function readUserId(): string {
  if (typeof localStorage === 'undefined') return ANONYMOUS_USER;
  try {
    const raw = localStorage.getItem('nexacare_session');
    if (!raw) return ANONYMOUS_USER;
    const parsed = JSON.parse(raw) as {
      userId?: string | number;
      user?: { id?: string | number; dbId?: string | number; email?: string };
    };
    const id =
      parsed?.user?.id ??
      parsed?.user?.dbId ??
      parsed?.userId ??
      parsed?.user?.email;
    if (id != null && String(id).trim()) return String(id).trim();
  } catch {
    /* ignore parse errors */
  }
  return ANONYMOUS_USER;
}

export function getOfflineDataScope(): OfflineDataScope {
  const userId = readUserId();
  const hospitalId = readHospitalId();
  return {
    userId,
    hospitalId,
    key: `${userId}::${hospitalId}`,
  };
}

export function isOfflineScopeAuthenticated(scope: OfflineDataScope = getOfflineDataScope()): boolean {
  return scope.userId !== ANONYMOUS_USER;
}

export function makeOfflineRecordKey(scopeKey: string, recordId: string | number): string {
  return `${scopeKey}::${String(recordId)}`;
}
