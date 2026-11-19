import { getOfflineDb } from './offlineDb';
import { createPasswordVerifier, decryptJson, encryptJson, verifyPassword } from './offlineAuthCrypto';
import type {
  AuthSource,
  CipherBundle,
  OfflineLoginMethod,
  UnlockedOfflineSession,
  VerifiedAuthProfile,
  VerifiedOfflineSessionRecord,
} from './offlineAuthTypes';

export type { AuthSource, UnlockedOfflineSession, VerifiedAuthProfile, VerifiedOfflineSessionRecord };

export const MAX_OFFLINE_SESSION_MS = 72 * 60 * 60 * 1000;
export const OFFLINE_MODE_FLAG_KEY = 'nexacare_offline_verified_mode';
export const AUTH_SOURCE_STORAGE_KEY = 'nexacare_auth_source';
export const LAST_OFFLINE_EMAIL_KEY = 'nexacare_last_offline_email';
export const LAST_OFFLINE_PHONE_KEY = 'nexacare_last_offline_phone';
const DEVICE_WRAP_KEY = 'nexacare_offline_device_wrap';

export interface SavedOfflineLoginHint {
  email: string;
  phone: string;
  fullName: string;
  expired: boolean;
}

export function rememberOfflineLoginIdentity(email?: string | null, phone?: string | null): void {
  try {
    const normalizedEmail = email ? normalizeEmail(email) : '';
    const normalizedPhone = normalizePhone(phone);
    if (normalizedEmail) localStorage.setItem(LAST_OFFLINE_EMAIL_KEY, normalizedEmail);
    if (normalizedPhone.length === 10) localStorage.setItem(LAST_OFFLINE_PHONE_KEY, normalizedPhone);
  } catch {
    /* ignore */
  }
}

export function getRememberedOfflineEmail(): string {
  try {
    return localStorage.getItem(LAST_OFFLINE_EMAIL_KEY) || localStorage.getItem('nexacare_remember_email') || '';
  } catch {
    return '';
  }
}

export function getRememberedOfflinePhone(): string {
  try {
    return normalizePhone(localStorage.getItem(LAST_OFFLINE_PHONE_KEY) || '');
  } catch {
    return '';
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone?: string | null): string {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

function getOrCreateDeviceWrapSecret(): string {
  try {
    const existing = localStorage.getItem(DEVICE_WRAP_KEY);
    if (existing) return existing;
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    const secret = btoa(binary);
    localStorage.setItem(DEVICE_WRAP_KEY, secret);
    return secret;
  } catch {
    return 'nexacare-offline-device';
  }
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

export async function findVerifiedOfflineSession(input: {
  email?: string;
  phone?: string;
}): Promise<VerifiedOfflineSessionRecord | null> {
  try {
    const db = await getOfflineDb();
    if (!db) return null;
    const email = input.email ? normalizeEmail(input.email) : '';
    const phone = normalizePhone(input.phone);
    if (email) {
      const byEmail = await db.get('auth_sessions', email);
      if (byEmail) return byEmail;
    }
    if (phone && phone.length === 10) {
      const matches = await db.getAllFromIndex('auth_sessions', 'by-phone', phone);
      if (matches.length) {
        return matches.sort((a, b) => b.verifiedAt - a.verifiedAt)[0];
      }
      const all = await db.getAll('auth_sessions');
      const fallback = all
        .filter((row) => normalizePhone(row.phone) === phone || normalizePhone(row.profile?.phone) === phone)
        .sort((a, b) => b.verifiedAt - a.verifiedAt)[0];
      return fallback ?? null;
    }
    return null;
  } catch (err) {
    console.warn('Failed to find verified offline session:', err);
    return null;
  }
}

export async function saveVerifiedOfflineSession(input: {
  profile: VerifiedAuthProfile;
  accessToken: string;
  refreshToken?: string;
  password?: string;
  hospitalId?: string | null;
  phone?: string | null;
  loginMethod?: OfflineLoginMethod;
}): Promise<boolean> {
  if (!input.accessToken || !input.profile?.id) {
    return false;
  }
  const emailFromProfile = input.profile.email ? normalizeEmail(input.profile.email) : '';
  const phone = normalizePhone(input.phone || input.profile.phone);
  if (!emailFromProfile && phone.length !== 10) return false;

  try {
    const db = await getOfflineDb();
    if (!db) return false;
    const existing = await findVerifiedOfflineSession({
      email: emailFromProfile,
      phone,
    });
    const email =
      existing?.email ||
      emailFromProfile ||
      (phone ? `${phone}@nexacare.ai` : '');
    if (!email) return false;

    const hospitalId = String(
      input.hospitalId ||
        input.profile.hospital_id ||
        localStorage.getItem('hospital_id') ||
        localStorage.getItem('hospitalId') ||
        'default'
    );
    const tokens = {
      accessToken: input.accessToken,
      refreshToken: input.refreshToken || '',
    };
    const deviceSecret = getOrCreateDeviceWrapSecret();
    const deviceTokenCipher = await encryptJson(deviceSecret, tokens);
    let tokenCipher: CipherBundle | undefined = existing?.tokenCipher;
    let passwordVerifier = existing?.passwordVerifier;
    if (input.password) {
      tokenCipher = await encryptJson(input.password, tokens);
      passwordVerifier = await createPasswordVerifier(input.password);
    }

    const record: VerifiedOfflineSessionRecord = {
      email,
      phone: phone.length === 10 ? phone : existing?.phone || '',
      userId: String(input.profile.id),
      hospitalId,
      profile: {
        ...input.profile,
        email,
        phone: phone.length === 10 ? phone : input.profile.phone,
        hospital_id: hospitalId,
      },
      tokenCipher,
      deviceTokenCipher,
      passwordVerifier,
      verifiedAt: Date.now(),
      expiresAt: computeExpiresAt(input.accessToken, input.refreshToken),
      source: 'backend',
      lastLoginMethod: input.loginMethod,
    };
    await db.put('auth_sessions', record);
    rememberOfflineLoginIdentity(email, record.phone);
    return true;
  } catch (err) {
    console.warn('Failed to save verified offline session:', err);
    return false;
  }
}

export async function getVerifiedOfflineSessionRecord(
  email: string
): Promise<VerifiedOfflineSessionRecord | null> {
  return findVerifiedOfflineSession({ email });
}

export async function hasUnexpiredVerifiedSession(email?: string, userId?: string | number): Promise<boolean> {
  try {
    const db = await getOfflineDb();
    if (!db) return false;
    if (email) {
      const record = await findVerifiedOfflineSession({ email });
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

export async function listSavedOfflineLoginHints(): Promise<SavedOfflineLoginHint[]> {
  try {
    const db = await getOfflineDb();
    if (!db) return [];
    const rows = await db.getAll('auth_sessions');
    return rows
      .filter((row) => row.source === 'backend')
      .sort((a, b) => b.verifiedAt - a.verifiedAt)
      .map((row) => ({
        email: row.email,
        phone: normalizePhone(row.phone || row.profile?.phone),
        fullName: row.profile?.full_name || '',
        expired: isVerifiedSessionExpired(row),
      }));
  } catch {
    return [];
  }
}

export async function getVerifiedOfflineProfileForRestore(): Promise<VerifiedAuthProfile | null> {
  try {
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
    const record = await findVerifiedOfflineSession({ email });
    if (!record || record.source !== 'backend' || isVerifiedSessionExpired(record)) return null;
    return record.profile;
  } catch {
    return null;
  }
}

export type UnlockOfflineSessionResult =
  | { ok: true; session: UnlockedOfflineSession }
  | { ok: false; reason: 'missing' | 'expired' | 'invalid_password' | 'unavailable' };

async function decryptSessionTokens(
  record: VerifiedOfflineSessionRecord,
  password?: string
): Promise<{ accessToken: string; refreshToken: string } | null> {
  if (password && record.tokenCipher) {
    try {
      return await decryptJson(password, record.tokenCipher);
    } catch {
      /* fall through to device wrap */
    }
  }
  if (record.deviceTokenCipher) {
    try {
      return await decryptJson(getOrCreateDeviceWrapSecret(), record.deviceTokenCipher);
    } catch {
      return null;
    }
  }
  return null;
}

function toUnlocked(record: VerifiedOfflineSessionRecord, tokens: { accessToken: string; refreshToken: string }): UnlockedOfflineSession {
  return {
    profile: record.profile,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken || '',
    expiresAt: record.expiresAt,
  };
}

export async function unlockVerifiedOfflineSession(
  email: string,
  password: string
): Promise<UnlockOfflineSessionResult> {
  if (!email.trim() || !password) {
    return { ok: false, reason: 'missing' };
  }
  const record = await findVerifiedOfflineSession({ email });
  if (!record) return { ok: false, reason: 'missing' };
  if (record.source !== 'backend') return { ok: false, reason: 'missing' };
  if (isVerifiedSessionExpired(record)) return { ok: false, reason: 'expired' };
  if (!record.passwordVerifier) return { ok: false, reason: 'unavailable' };

  const passwordOk = await verifyPassword(password, record.passwordVerifier);
  if (!passwordOk) return { ok: false, reason: 'invalid_password' };

  try {
    const tokens = await decryptSessionTokens(record, password);
    if (!tokens?.accessToken) return { ok: false, reason: 'unavailable' };
    return { ok: true, session: toUnlocked(record, tokens) };
  } catch {
    return { ok: false, reason: 'invalid_password' };
  }
}

export async function unlockVerifiedOfflineSessionByIdentifier(input: {
  email?: string;
  phone?: string;
}): Promise<UnlockOfflineSessionResult> {
  const email = input.email?.trim() || '';
  const phone = normalizePhone(input.phone);
  if (!email && phone.length !== 10) {
    return { ok: false, reason: 'missing' };
  }
  const record = await findVerifiedOfflineSession({ email, phone });
  if (!record) return { ok: false, reason: 'missing' };
  if (record.source !== 'backend') return { ok: false, reason: 'missing' };
  if (isVerifiedSessionExpired(record)) return { ok: false, reason: 'expired' };
  if (!record.deviceTokenCipher && !record.tokenCipher) return { ok: false, reason: 'unavailable' };

  try {
    const tokens = await decryptSessionTokens(record);
    if (!tokens?.accessToken) return { ok: false, reason: 'unavailable' };
    return { ok: true, session: toUnlocked(record, tokens) };
  } catch {
    return { ok: false, reason: 'unavailable' };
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
