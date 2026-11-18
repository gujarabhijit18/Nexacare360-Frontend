import { getOfflineDb } from './offlineDb';
import { createPasswordVerifier, decryptJson, encryptJson, verifyPassword } from './offlineAuthCrypto';
import type {
  AuthSource,
  UnlockedOfflineSession,
  VerifiedAuthProfile,
  VerifiedOfflineSessionRecord,
} from './offlineAuthTypes';

export type { AuthSource, UnlockedOfflineSession, VerifiedAuthProfile, VerifiedOfflineSessionRecord };

export const MAX_OFFLINE_SESSION_MS = 72 * 60 * 60 * 1000;
export const OFFLINE_MODE_FLAG_KEY = 'nexacare_offline_verified_mode';
export const AUTH_SOURCE_STORAGE_KEY = 'nexacare_auth_source';

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function readJwtExpiryMs(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    if (!payload?.exp) return null;
    return payload.exp * 1000;
  } catch {
    return null;
  }
}

function computeExpiresAt(accessToken: string, refreshToken?: string): number {
  const now = Date.now();
  const policyLimit = now + MAX_OFFLINE_SESSION_MS;
  const refreshExp = refreshToken ? readJwtExpiryMs(refreshToken) : null;
  const accessExp = readJwtExpiryMs(accessToken);
  const tokenLimit = refreshExp ?? accessExp ?? policyLimit;
  return Math.min(policyLimit, tokenLimit);
}

export function isVerifiedSessionExpired(record: VerifiedOfflineSessionRecord): boolean {
  return Date.now() >= record.expiresAt;
}

export function markOfflineVerifiedMode(active: boolean): void {
  try {
    if (active) sessionStorage.setItem(OFFLINE_MODE_FLAG_KEY, '1');
    else sessionStorage.removeItem(OFFLINE_MODE_FLAG_KEY);
  } catch {
    /* ignore */
  }
}

export function isOfflineVerifiedMode(): boolean {
  try {
    return sessionStorage.getItem(OFFLINE_MODE_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function setStoredAuthSource(source: AuthSource | null): void {
  try {
    if (!source) localStorage.removeItem(AUTH_SOURCE_STORAGE_KEY);
    else localStorage.setItem(AUTH_SOURCE_STORAGE_KEY, source);
  } catch {
    /* ignore */
  }
}

export function getStoredAuthSource(): AuthSource | null {
  try {
    const raw = localStorage.getItem(AUTH_SOURCE_STORAGE_KEY);
    if (raw === 'backend' || raw === 'demo') return raw;
  } catch {
    /* ignore */
  }
  return null;
}

export async function saveVerifiedOfflineSession(input: {
  profile: VerifiedAuthProfile;
  accessToken: string;
  refreshToken?: string;
  password: string;
  hospitalId?: string | null;
}): Promise<boolean> {
  const password = input.password;
  if (!password || !input.accessToken || !input.profile?.email || !input.profile?.id) {
    return false;
  }
  try {
    const db = await getOfflineDb();
    if (!db) return false;
    const email = normalizeEmail(input.profile.email);
    const hospitalId =
      String(input.hospitalId || input.profile.hospital_id || localStorage.getItem('hospital_id') || localStorage.getItem('hospitalId') || 'default');
    const record: VerifiedOfflineSessionRecord = {
      email,
      userId: String(input.profile.id),
      hospitalId,
      profile: {
        ...input.profile,
        email,
        hospital_id: hospitalId,
      },
      tokenCipher: await encryptJson(password, {
        accessToken: input.accessToken,
        refreshToken: input.refreshToken || '',
      }),
      passwordVerifier: await createPasswordVerifier(password),
      verifiedAt: Date.now(),
      expiresAt: computeExpiresAt(input.accessToken, input.refreshToken),
      source: 'backend',
    };
    await db.put('auth_sessions', record);
    return true;
  } catch (err) {
    console.warn('Failed to save verified offline session:', err);
    return false;
  }
}

export async function getVerifiedOfflineSessionRecord(
  email: string
): Promise<VerifiedOfflineSessionRecord | null> {
  try {
    const db = await getOfflineDb();
    if (!db) return null;
    const record = await db.get('auth_sessions', normalizeEmail(email));
    return record ?? null;
  } catch (err) {
    console.warn('Failed to read verified offline session:', err);
    return null;
  }
}

export async function hasUnexpiredVerifiedSession(email?: string, userId?: string | number): Promise<boolean> {
  try {
    const db = await getOfflineDb();
    if (!db) return false;
    if (email) {
      const record = await db.get('auth_sessions', normalizeEmail(email));
      return Boolean(record && record.source === 'backend' && !isVerifiedSessionExpired(record));
    }
    if (userId != null) {
      const all = await db.getAll('auth_sessions');
      return all.some(
        (row) => row.userId === String(userId) && row.source === 'backend' && !isVerifiedSessionExpired(row)
      );
    }
    return false;
  } catch {
    return false;
  }
}

export async function getVerifiedOfflineProfileForRestore(): Promise<VerifiedAuthProfile | null> {
  try {
    const db = await getOfflineDb();
    if (!db) return null;
    let email = '';
    try {
      const sessionRaw = localStorage.getItem('nexacare_session');
      if (sessionRaw) {
        const parsed = JSON.parse(sessionRaw) as { user?: { email?: string } };
        email = parsed?.user?.email || '';
      }
    } catch {
      /* ignore */
    }
    if (!email) return null;
    const record = await db.get('auth_sessions', normalizeEmail(email));
    if (!record || record.source !== 'backend' || isVerifiedSessionExpired(record)) return null;
    return record.profile;
  } catch {
    return null;
  }
}

export type UnlockOfflineSessionResult =
  | { ok: true; session: UnlockedOfflineSession }
  | { ok: false; reason: 'missing' | 'expired' | 'invalid_password' | 'unavailable' };

export async function unlockVerifiedOfflineSession(
  email: string,
  password: string
): Promise<UnlockOfflineSessionResult> {
  if (!email.trim() || !password) {
    return { ok: false, reason: 'missing' };
  }
  const record = await getVerifiedOfflineSessionRecord(email);
  if (!record) return { ok: false, reason: 'missing' };
  if (record.source !== 'backend') return { ok: false, reason: 'missing' };
  if (isVerifiedSessionExpired(record)) return { ok: false, reason: 'expired' };

  const passwordOk = await verifyPassword(password, record.passwordVerifier);
  if (!passwordOk) return { ok: false, reason: 'invalid_password' };

  try {
    const tokens = await decryptJson<{ accessToken: string; refreshToken: string }>(
      password,
      record.tokenCipher
    );
    if (!tokens?.accessToken) return { ok: false, reason: 'unavailable' };
    return {
      ok: true,
      session: {
        profile: record.profile,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken || '',
        expiresAt: record.expiresAt,
      },
    };
  } catch {
    return { ok: false, reason: 'invalid_password' };
  }
}

export async function clearVerifiedOfflineSessions(): Promise<void> {
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.clear('auth_sessions');
  } catch (err) {
    console.warn('Failed to clear verified offline sessions:', err);
  }
}

export function applyUnlockedTokens(session: UnlockedOfflineSession): void {
  localStorage.setItem('access_token', session.accessToken);
  if (session.refreshToken) {
    localStorage.setItem('refresh_token', session.refreshToken);
  }
  if (session.profile.hospital_id) {
    localStorage.setItem('hospital_id', String(session.profile.hospital_id));
  }
  setStoredAuthSource('backend');
  markOfflineVerifiedMode(true);
}
