const HOSPITAL_ID_KEYS = [
  'hospital_id',
  'hospitalId',
  'hosp_id',
  'hid',
  'hospital_profile_id',
] as const;

function toPositiveInt(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.trunc(n);
}

function pickHospitalId(source: unknown): number | null {
  if (!source || typeof source !== 'object') return null;
  const obj = source as Record<string, unknown>;
  for (const key of HOSPITAL_ID_KEYS) {
    const id = toPositiveInt(obj[key]);
    if (id) return id;
  }
  for (const nestedKey of ['user', 'profile', 'data']) {
    const nested = pickHospitalId(obj[nestedKey]);
    if (nested) return nested;
  }
  return null;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(json);
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}

function getAccessToken(): string {
  return (
    localStorage.getItem('access_token') ||
    localStorage.getItem('token') ||
    localStorage.getItem('auth_token') ||
    localStorage.getItem('jwt') ||
    ''
  );
}

/**
 * Hospital ID that matches the authenticated tenant.
 * JWT claims win so Settings URLs cannot drift from the Bearer token
 * (which is what triggers "Cross-tenant access denied").
 */
export function resolveTenantHospitalId(): number | null {
  const fromJwt = pickHospitalId(decodeJwtPayload(getAccessToken()));
  if (fromJwt) {
    localStorage.setItem('hospital_id', String(fromJwt));
    return fromJwt;
  }

  const stored =
    toPositiveInt(localStorage.getItem('hospital_id')) ||
    toPositiveInt(localStorage.getItem('hospitalId'));
  if (stored) return stored;

  try {
    const rawSession = localStorage.getItem('nexacare_session');
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      const fromSession = pickHospitalId(parsed?.user || parsed);
      if (fromSession) {
        localStorage.setItem('hospital_id', String(fromSession));
        return fromSession;
      }
    }
  } catch {
    // ignore malformed session
  }

  return null;
}
