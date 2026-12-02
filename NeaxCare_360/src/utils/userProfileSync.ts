import { getApiAccessToken, resolveUploadFileUrl } from '@/api/api';

export const PROFILE_UPDATED_EVENT = 'profile-updated';
const AVATAR_DATA_CACHE_PREFIX = 'profile_avatar_data_';

export function getProfileOverrideKey(email: string): string {
  return `profile_override_${email}`;
}

export function isValidAvatarValue(value: string | null | undefined): value is string {
  if (!value || value === 'removed' || value === 'string' || value === 'null') return false;
  return !value.includes('/media/null');
}

/** Pull a usable path/URL out of API strings or nested `{ url, path }` objects. */
export function extractProfileImagePath(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return isValidAvatarValue(trimmed) ? trimmed : null;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return (
      extractProfileImagePath(obj.url) ??
      extractProfileImagePath(obj.path) ??
      extractProfileImagePath(obj.file_url) ??
      extractProfileImagePath(obj.profile_image) ??
      extractProfileImagePath(obj.avatar)
    );
  }
  return null;
}

/** Turn API-relative profile paths into browser-loadable URLs. */
export function resolveUserAvatarUrl(avatar: string | null | undefined): string {
  const path = extractProfileImagePath(avatar);
  if (!path) return '';
  return resolveUploadFileUrl(path);
}

function avatarDataCacheKey(path: string): string {
  return `${AVATAR_DATA_CACHE_PREFIX}${path}`;
}

export function readLocalAvatarDataCache(path?: string | null): string {
  const resolved = extractProfileImagePath(path);
  if (!resolved) return '';
  try {
    return localStorage.getItem(avatarDataCacheKey(resolved)) || '';
  } catch {
    return '';
  }
}

export function writeLocalAvatarDataCache(
  path: string | null | undefined,
  dataUrl: string,
  email?: string | null,
): void {
  if (!dataUrl) return;
  try {
    const resolved = extractProfileImagePath(path);
    if (resolved) localStorage.setItem(avatarDataCacheKey(resolved), dataUrl);
    if (email) localStorage.setItem(avatarDataCacheKey(`email:${email}`), dataUrl);
  } catch {
    // Quota / private mode — DP still uses in-memory preview.
  }
}

export function clearLocalAvatarDataCache(path?: string | null, email?: string | null): void {
  try {
    const resolved = extractProfileImagePath(path);
    if (resolved) localStorage.removeItem(avatarDataCacheKey(resolved));
    if (email) localStorage.removeItem(avatarDataCacheKey(`email:${email}`));
  } catch {
    // ignore
  }
}

export function readLocalAvatarDataCacheForUser(path?: string | null, email?: string | null): string {
  return readLocalAvatarDataCache(path) || (email ? readLocalAvatarDataCache(`email:${email}`) : '');
}

export function fileToAvatarDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    };
    image.src = objectUrl;
  });
}

const avatarBlobCache = new Map<string, string>();
const avatarInflight = new Map<string, Promise<string>>();

function isUsableImageBlob(blob: Blob): boolean {
  const type = (blob.type || '').toLowerCase();
  if (type.includes('json') || type.includes('text/html')) return false;
  if (type.startsWith('image/')) return true;
  return blob.size > 32;
}

function avatarFetchCandidates(resolved: string): string[] {
  const urls = [resolved];
  if (resolved.startsWith('/')) {
    const origin = (import.meta.env.VITE_API_PROXY_TARGET || 'https://api-testing.nexacare360.com').replace(/\/+$/, '');
    urls.push(`${origin}${resolved}`);
    if (resolved.startsWith('/uploads/')) {
      urls.push(`${origin}/app${resolved}`);
    }
  }
  return [...new Set(urls)];
}

export async function loadAuthenticatedAvatarUrl(
  avatar: string | null | undefined,
  cacheBust?: string | null,
): Promise<string> {
  const rawPath = extractProfileImagePath(avatar);
  const resolved = resolveUserAvatarUrl(avatar);
  if (!resolved) return readLocalAvatarDataCache(rawPath);
  if (/^(blob:|data:)/i.test(resolved)) return resolved;

  const localCached = readLocalAvatarDataCache(rawPath || resolved);
  const cacheKey = cacheBust ? `${resolved}::${cacheBust}` : resolved;
  const cached = avatarBlobCache.get(cacheKey);
  if (cached) return cached;

  const pending = avatarInflight.get(cacheKey);
  if (pending) return pending;

  const task = (async () => {
    const token = getApiAccessToken();
    const headers: Record<string, string> = { Accept: 'image/*,*/*' };
    if (token) headers.Authorization = `Bearer ${token}`;

    for (const candidate of avatarFetchCandidates(resolved)) {
      try {
        const response = await fetch(candidate, { headers, credentials: 'include' });
        if (!response.ok) continue;
        const blob = await response.blob();
        if (!isUsableImageBlob(blob)) continue;
        const objectUrl = URL.createObjectURL(blob);
        avatarBlobCache.set(cacheKey, objectUrl);
        return objectUrl;
      } catch {
        // try next candidate
      }
    }

    if (localCached) return localCached;
    throw new Error('avatar fetch failed');
  })();

  avatarInflight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    avatarInflight.delete(cacheKey);
  }
}

export function writeProfileOverrideCache(profile: {
  email: string;
  full_name?: string | null;
  profile_image?: string | null;
}): void {
  const userKey = getProfileOverrideKey(profile.email);
  const payload = {
    displayName: profile.full_name?.trim() || '',
    avatar: extractProfileImagePath(profile.profile_image) ?? profile.profile_image ?? '',
  };
  localStorage.setItem(userKey, JSON.stringify(payload));
  window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
}
