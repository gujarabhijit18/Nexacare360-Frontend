import {
  createPasswordVerifier,
  decryptJson,
  encryptJson,
  verifyPassword,
} from './offlineAuthCrypto';
import type { UnlockedOfflineSession, VerifiedAuthProfile } from './offlineAuthTypes';
import { MAX_OFFLINE_SESSION_MS } from './offlineAuth';

export const DEVICE_PIN_LENGTH = 4;
export const MAX_DEVICE_PIN_ATTEMPTS = 5;
export const DEVICE_PIN_STORAGE_KEY = 'nexacare_device_pin_v1';
export const PATIENT_DEVICE_PIN_STORAGE_KEY = 'nexacare_patient_device_pin_v1';

function getStorageKey(portal: DevicePinPortal = 'organization'): string {
  return portal === 'patient' ? PATIENT_DEVICE_PIN_STORAGE_KEY : DEVICE_PIN_STORAGE_KEY;
}

function isMatchingPortalRole(record: DevicePinRecord, portal: DevicePinPortal): boolean {
  if (record.portal !== portal) return false;
  const normalizedRole = String(record.roleName || record.profile?.role_name || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (portal === 'patient') {
    return !normalizedRole || normalizedRole === 'patient' || normalizedRole === 'patients';
  }
  return normalizedRole !== 'patient' && normalizedRole !== 'patients';
}

const WEAK_PINS = new Set(['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321', '1212', '2580']);

export type DevicePinPortal = 'organization' | 'patient';

export interface DevicePinMeta {
  portal: DevicePinPortal;
  displayName: string;
  email: string;
  phone?: string;
  userId: string;
  roleName: string;
  failedAttempts: number;
  createdAt: number;
}

interface DevicePinRecord extends DevicePinMeta {
  profile: VerifiedAuthProfile;
  pinVerifier: {
    salt: string;
    hash: string;
    iterations: number;
  };
  tokenCipher: {
    salt: string;
    iv: string;
    ciphertext: string;
  };
  expiresAt: number;
}

export type UnlockDevicePinResult =
  | { ok: true; session: UnlockedOfflineSession }
  | { ok: false; reason: 'missing' | 'locked' | 'invalid_pin' | 'expired' | 'unavailable' | 'attempts_left'; attemptsLeft?: number };

function readRecord(portal: DevicePinPortal = 'organization'): DevicePinRecord | null {
  try {
    const key = getStorageKey(portal);
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as DevicePinRecord;
      if (parsed?.pinVerifier && parsed?.tokenCipher && parsed?.profile?.id && isMatchingPortalRole(parsed, portal)) {
        return parsed;
      }
    }
    // Migrate/fallback only if a valid patient record was saved under the legacy shared key
    if (portal === 'patient') {
      const legacyRaw = localStorage.getItem(DEVICE_PIN_STORAGE_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as DevicePinRecord;
        if (parsed?.pinVerifier && parsed?.tokenCipher && parsed?.profile?.id && isMatchingPortalRole(parsed, 'patient')) {
          return parsed;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

function writeRecord(record: DevicePinRecord): void {
  localStorage.setItem(getStorageKey(record.portal), JSON.stringify(record));
}

export function normalizePin(value: string): string {
  return value.replace(/\D/g, '').slice(0, DEVICE_PIN_LENGTH);
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export function isWeakPin(pin: string): boolean {
  return WEAK_PINS.has(pin);
}

export function getDevicePinMeta(portal: DevicePinPortal = 'organization'): DevicePinMeta | null {
  const record = readRecord(portal);
  if (!record) return null;
  return {
    portal: record.portal,
    displayName: record.displayName,
    email: record.email,
    phone: record.phone,
    userId: record.userId,
    roleName: record.roleName,
    failedAttempts: record.failedAttempts,
    createdAt: record.createdAt,
  };
}

export function hasDevicePin(portal: DevicePinPortal = 'organization'): boolean {
  return Boolean(getDevicePinMeta(portal));
}

export function isDevicePinLocked(portal: DevicePinPortal = 'organization'): boolean {
  const meta = getDevicePinMeta(portal);
  if (!meta) return false;
  return meta.failedAttempts >= MAX_DEVICE_PIN_ATTEMPTS;
}

export function clearDevicePin(portal?: DevicePinPortal): void {
  if (!portal || portal === 'organization') {
    localStorage.removeItem(DEVICE_PIN_STORAGE_KEY);
  }
  if (!portal || portal === 'patient') {
    localStorage.removeItem(PATIENT_DEVICE_PIN_STORAGE_KEY);
    try {
      const legacyRaw = localStorage.getItem(DEVICE_PIN_STORAGE_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as Partial<DevicePinRecord>;
        if (parsed?.portal === 'patient') {
          localStorage.removeItem(DEVICE_PIN_STORAGE_KEY);
        }
      }
    } catch {
      /* ignore */
    }
  }
}

export async function saveDevicePin(input: {
  pin: string;
  portal: DevicePinPortal;
  profile: VerifiedAuthProfile;
  accessToken: string;
  refreshToken?: string;
  email?: string;
  phone?: string;
  expiresAt?: number;
}): Promise<boolean> {
  const pin = normalizePin(input.pin);
  if (!isValidPinFormat(pin) || !input.accessToken || !input.profile?.id) {
    return false;
  }
  try {
    const email = (input.email || input.profile.email || '').trim().toLowerCase();
    const record: DevicePinRecord = {
      portal: input.portal,
      displayName: input.profile.full_name || email || 'Staff',
      email,
      phone: (input.phone || '').replace(/\D/g, ''),
      userId: String(input.profile.id),
      roleName: input.profile.role_name,
      failedAttempts: 0,
      createdAt: Date.now(),
      profile: {
        ...input.profile,
        email: email || input.profile.email,
      },
      pinVerifier: await createPasswordVerifier(pin),
      tokenCipher: await encryptJson(pin, {
        accessToken: input.accessToken,
        refreshToken: input.refreshToken || '',
      }),
      expiresAt: input.expiresAt || Date.now() + MAX_OFFLINE_SESSION_MS,
    };
    writeRecord(record);
    return true;
  } catch (err) {
    console.warn('Failed to save device PIN:', err);
    return false;
  }
}

export async function unlockWithDevicePin(
  pin: string,
  portal: DevicePinPortal = 'organization'
): Promise<UnlockDevicePinResult> {
  const record = readRecord(portal);
  if (!record || record.portal !== portal) return { ok: false, reason: 'missing' };

  if (record.failedAttempts >= MAX_DEVICE_PIN_ATTEMPTS) {
    return { ok: false, reason: 'locked' };
  }

  const normalized = normalizePin(pin);
  if (!isValidPinFormat(normalized)) {
    return { ok: false, reason: 'invalid_pin', attemptsLeft: MAX_DEVICE_PIN_ATTEMPTS - record.failedAttempts };
  }

  const pinOk = await verifyPassword(normalized, record.pinVerifier);
  if (!pinOk) {
    const nextAttempts = record.failedAttempts + 1;
    if (nextAttempts >= MAX_DEVICE_PIN_ATTEMPTS) {
      clearDevicePin(portal);
      return { ok: false, reason: 'locked' };
    }
    writeRecord({ ...record, failedAttempts: nextAttempts });
    return {
      ok: false,
      reason: 'attempts_left',
      attemptsLeft: MAX_DEVICE_PIN_ATTEMPTS - nextAttempts,
    };
  }

  try {
    const tokens = await decryptJson<{ accessToken: string; refreshToken: string }>(
      normalized,
      record.tokenCipher
    );
    if (!tokens?.accessToken) return { ok: false, reason: 'unavailable' };

    if (Date.now() >= (record.createdAt || 0) + MAX_OFFLINE_SESSION_MS) {
      return { ok: false, reason: 'expired' };
    }

    writeRecord({ ...record, failedAttempts: 0 });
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
    return { ok: false, reason: 'unavailable' };
  }
}
