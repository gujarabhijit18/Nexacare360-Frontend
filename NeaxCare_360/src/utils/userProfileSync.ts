import { resolveUploadFileUrl } from '@/api/api';

export const PROFILE_UPDATED_EVENT = 'profile-updated';

export function getProfileOverrideKey(email: string): string {
  return `profile_override_${email}`;
}

export function isValidAvatarValue(value: string | null | undefined): value is string {
  if (!value || value === 'removed' || value === 'string' || value === 'null') return false;
  return !value.includes('/media/null');
}

/** Turn API-relative profile paths into browser-loadable URLs. */
export function resolveUserAvatarUrl(avatar: string | null | undefined): string {
  if (!isValidAvatarValue(avatar)) return '';
  return resolveUploadFileUrl(avatar);
}

export function writeProfileOverrideCache(profile: {
  email: string;
  full_name?: string | null;
  profile_image?: string | null;
}): void {
  const userKey = getProfileOverrideKey(profile.email);
  const payload = {
    displayName: profile.full_name?.trim() || '',
    avatar: profile.profile_image ?? '',
  };
  localStorage.setItem(userKey, JSON.stringify(payload));
  window.dispatchEvent(new Event(PROFILE_UPDATED_EVENT));
}
