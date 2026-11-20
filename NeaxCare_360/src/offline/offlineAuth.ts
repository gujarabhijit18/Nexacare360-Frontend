import { getOfflineDb } from './offlineDb';
import {
  bufferToBase64,
  createPasswordVerifier,
  decryptJson,
  encryptJson,
  randomBytes,
  verifyPassword,
} from './offlineAuthCrypto';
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
const DEVICE_WRAP_STORAGE_KEY = 'nexacare_offline_device_wrap';
const LAST_OFFLINE_EMAIL_KEY = 'nexacare_last_offline_email';
const SESSION_BACKUP_KEY = 'nexacare_offline_sessions_v1';

function readSessionBackupMap(): Record<string, VerifiedOfflineSessionRecord> {
  try {
    const raw = localStorage.getItem(SESSION_BACKUP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, VerifiedOfflineSessionRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeSessionBackup(record: VerifiedOfflineSessionRecord): void {
  const map = readSessionBackupMap();
  map[normalizeEmail(record.email)] = record;
  if (record.profile?.email) {
    map[normalizeEmail(record.profile.email)] = record;
  }
  localStorage.setItem(SESSION_BACKUP_KEY, JSON.stringify(map));
}

function readSessionBackup(email: string): VerifiedOfflineSessionRecord | null {
  const needle = normalizeEmail(email);
  const map = readSessionBackupMap();
  if (map[needle]) return map[needle];
  return (
    Object.values(map).find(
      (row) =>
        normalizeEmail(row.email || '') === needle ||
        normalizeEmail(row.profile?.email || '') === needle
    ) ?? null
  );
}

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

function getOrCreateDeviceWrapSecret(): string {
  const existing = localStorage.getItem(DEVICE_WRAP_STORAGE_KEY);
  if (existing) return existing;
  const secret = bufferToBase64(randomBytes(32));
  localStorage.setItem(DEVICE_WRAP_STORAGE_KEY, secret);
  return secret;
}

function computeExpiresAt(_accessToken: string, refreshToken?: string): number {
  const now = Date.now();
  const policyLimit = now + MAX_OFFLINE_SESSION_MS;
  const refreshExp = refreshToken ? readJwtExpiryMs(refreshToken) : null;
  if (refreshExp && refreshExp > now) {
    return Math.min(policyLimit, refreshExp);
  }
  return policyLimit;
}

export function isVerifiedSessionExpired(record: VerifiedOfflineSessionRecord): boolean {
  const policyEnd = (record.verifiedAt || 0) + MAX_OFFLINE_SESSION_MS;
  return Date.now() >= policyEnd;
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
  password?: string;
  loginEmail?: string | null;
  loginPhone?: string | null;
  hospitalId?: string | null;
}): Promise<boolean> {
  const password = input.password?.trim() || '';
  const profileEmail = input.profile?.email ? normalizeEmail(input.profile.email) : '';
  const typedEmail = input.loginEmail ? normalizeEmail(input.loginEmail) : '';
  const email = profileEmail || typedEmail;
  if (!input.accessToken || !email || !input.profile?.id) {
    return false;
  }
  try {
    const db = await getOfflineDb();
    const hospitalId =
      String(input.hospitalId || input.profile.hospital_id || localStorage.getItem('hospital_id') || localStorage.getItem('hospitalId') || 'default');
    const wrapSecret = getOrCreateDeviceWrapSecret();
    const tokens = {
      accessToken: input.accessToken,
      refreshToken: input.refreshToken || '',
    };
    const phone = (input.loginPhone || '').replace(/\D/g, '');
    const record: VerifiedOfflineSessionRecord = {
      email,
      phone,
      userId: String(input.profile.id),
      hospitalId,
      profile: {
        ...input.profile,
        email,
        hospital_id: hospitalId,
      },
      tokenCipher: await encryptJson(password || wrapSecret, tokens),
      deviceTokenCipher: await encryptJson(wrapSecret, tokens),
      passwordVerifier: password ? await createPasswordVerifier(password) : undefined,
      verifiedAt: Date.now(),
      expiresAt: computeExpiresAt(input.accessToken, input.refreshToken),
      source: 'backend',
    };
    if (db) {
      await db.put('auth_sessions', record);
      if (typedEmail && typedEmail !== email) {
        await db.put('auth_sessions', { ...record, email: typedEmail });
      }
    }
    writeSessionBackup(record);
    if (typedEmail && typedEmail !== email) {
      writeSessionBackup({ ...record, email: typedEmail });
    }
    localStorage.setItem(LAST_OFFLINE_EMAIL_KEY, typedEmail || email);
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
    if (!db) return readSessionBackup(email);
    const needle = normalizeEmail(email);
    const direct = await db.get('auth_sessions', needle);
    if (direct) return direct;
    const all = await db.getAll('auth_sessions');
    const matched =
      all.find(
        (row) =>
          normalizeEmail(row.email || '') === needle ||
          normalizeEmail(row.profile?.email || '') === needle
      ) ?? null;
    return matched ?? readSessionBackup(email);
  } catch (err) {
    console.warn('Failed to read verified offline session:', err);
    return readSessionBackup(email);
  }
}

export async function hasUnexpiredVerifiedSession(email?: string, userId?: string | number): Promise<boolean> {
  try {
    if (email) {
      const record = await getVerifiedOfflineSessionRecord(email);
      return Boolean(record && record.source === 'backend' && !isVerifiedSessionExpired(record));
    }
    const db = await getOfflineDb();
    const fromDb = db ? await db.getAll('auth_sessions') : [];
    const fromBackup = Object.values(readSessionBackupMap());
    const all = [...fromDb, ...fromBackup];
    if (userId != null) {
      return all.some(
        (row) => row.userId === String(userId) && row.source === 'backend' && !isVerifiedSessionExpired(row)
      );
    }
    return all.some((row) => row.source === 'backend' && !isVerifiedSessionExpired(row));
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

async function sessionFromTokens(
  record: VerifiedOfflineSessionRecord,
  tokens: { accessToken?: string; refreshToken?: string } | null
): Promise<UnlockOfflineSessionResult> {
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
}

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

  if (!record.passwordVerifier) {
    return { ok: false, reason: 'missing' };
  }

  const passwordOk = await verifyPassword(password, record.passwordVerifier);
  if (!passwordOk) return { ok: false, reason: 'invalid_password' };
  try {
    const tokens = await decryptJson<{ accessToken: string; refreshToken: string }>(
      password,
      record.tokenCipher
    );
    return sessionFromTokens(record, tokens);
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
