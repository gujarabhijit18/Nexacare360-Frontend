export type AccessActor = 'super_admin' | 'hospital_user' | 'demo';
export type AccessDenialKind = 'subscription' | 'module' | 'rbac' | 'limit' | 'none';
export type AccessReason = 'allowed' | 'subscription' | 'module' | 'rbac';
export type PlanLimit = 'doctors' | 'patients';

export interface ClassifiedAccessError {
  kind: AccessDenialKind;
  code: string | null;
  detail: string;
  limit: PlanLimit | null;
  moduleCode: string | null;
  status: number | null;
}

export interface AccessSnapshot {
  ready: boolean;
  actor: AccessActor;
  subscriptionValid: boolean;
  features: string | null;
  activeModules: string[] | null;
  blockedModules: string[];
  permissions: string[] | null;
}

export const SUBSCRIPTION_RESTRICTION_MESSAGE = 'Subscription Expired. Contact Super Admin.';
export const MODULE_RESTRICTION_MESSAGE = 'This module is disabled for your hospital. Contact Super Admin.';
export const ACCESS_REFRESH_EVENT = 'nexacare-access-refresh';
export const PLAN_LIMIT_EVENT = 'nexacare-plan-limit';

const ALWAYS_VISIBLE = new Set(['dashboard', 'subscription', 'profile']);

const PAGE_MODULE: Record<string, string> = {
  patients: 'PATIENT_MGMT',
  'medical-records': 'PATIENT_MGMT',
  appointments: 'APPOINTMENTS',
  'confirm-visit-list': 'APPOINTMENTS',
  'reception-token-queue': 'APPOINTMENTS',
  'reception-check-in': 'APPOINTMENTS',
  admissions: 'BED_MGMT',
  'bed-allocation': 'BED_MGMT',
  'room-charges-setup': 'BED_MGMT',
  'discharge-clearances': 'APPOINTMENTS',
  billing: 'BILLING',
  'reception-billing': 'BILLING',
  'pharmacy-billing': 'BILLING',
  'transaction-history': 'BILLING',
  expenses: 'INVENTORY',
  inventory: 'INVENTORY',
  'pharmacy-inventory': 'PHARMACY',
  'pharmacy-medicines': 'PHARMACY',
  'pharmacy-prescriptions': 'PHARMACY',
  'pharmacy-purchases': 'PHARMACY',
  medicines: 'PHARMACY',
  prescriptions: 'PHARMACY',
  'prescription-management': 'PHARMACY',
  'doctor-management': 'DOCTOR_MGMT',
  'department-management': 'STAFF_MGMT',
  'staff-management': 'STAFF_MGMT',
  'nurse-management': 'NURSE_MGMT',
  'nurse-vitals': 'NURSE_MGMT',
  'nurse-medications': 'NURSE_MGMT',
  'nurse-tasks': 'NURSE_MGMT',
  'nurse-lab': 'LABORATORY',
  'nurse-communication': 'NOTIFICATIONS',
  'nurse-shifts': 'NURSE_MGMT',
  reports: 'REPORTS',
  'pharmacy-reports': 'REPORTS',
  'lab-analytics': 'LABORATORY',
  notifications: 'NOTIFICATIONS',
  settings: 'SETTINGS',
  'lab-reports': 'LABORATORY',
  'lab-report-approval': 'LABORATORY',
  'lab-patient-test-management': 'LABORATORY',
  'lab-test-orders': 'LABORATORY',
  'lab-samples': 'LABORATORY',
  'lab-processing': 'LABORATORY',
  'lab-result-sharing': 'LABORATORY',
  'ai-whatsapp': 'WHATSAPP',
  'ai-faq': 'AI_ASSISTANT',
  'ai-insights': 'AI_ASSISTANT',
  'ai-revenue-forecast': 'AI_ASSISTANT',
  'ai-message-reminder': 'NOTIFICATIONS',
  'ai-email-reminder': 'NOTIFICATIONS',
  'ai-voice-reminder': 'VOICE_REMIND',
  'ai-incoming-call': 'VOICE_ASSISTANT',
  'voice-ai': 'VOICE_ASSISTANT',
  'cms-icu-dashboard': 'ICU_TELEMETRY',
  'cms-live-monitoring': 'ICU_TELEMETRY',
  'cms-critical-alerts': 'ICU_TELEMETRY',
  'cms-vital-history': 'ICU_TELEMETRY',
  'cms-reports': 'ICU_TELEMETRY',
  radiology: 'LABORATORY',
  'radiology-orders': 'LABORATORY',
  'radiology-schedule': 'LABORATORY',
  'radiology-processing': 'LABORATORY',
  'radiology-reports': 'LABORATORY',
};

const RESOURCE_MODULE: Record<string, string> = {
  patients: 'PATIENT_MGMT',
  'clinical-records': 'PATIENT_MGMT',
  vitals: 'PATIENT_MGMT',
  doctors: 'DOCTOR_MGMT',
  nurses: 'NURSE_MGMT',
  nurse: 'NURSE_MGMT',
  staff: 'STAFF_MGMT',
  departments: 'STAFF_MGMT',
  appointments: 'APPOINTMENTS',
  discharges: 'APPOINTMENTS',
  billing: 'BILLING',
  transactions: 'BILLING',
  tariffs: 'BILLING',
  pharmacy: 'PHARMACY',
  medicines: 'PHARMACY',
  prescriptions: 'PHARMACY',
  letterhead: 'PHARMACY',
  lab: 'LABORATORY',
  inventory: 'INVENTORY',
  vendors: 'INVENTORY',
  expenses: 'INVENTORY',
  beds: 'BED_MGMT',
  'bed-allocation': 'BED_MGMT',
  icu: 'ICU_TELEMETRY',
  reports: 'REPORTS',
  analytics: 'REPORTS',
  dashboard: 'REPORTS',
  settings: 'SETTINGS',
  roles: 'SETTINGS',
  admin: 'SETTINGS',
  notifications: 'NOTIFICATIONS',
  email: 'NOTIFICATIONS',
  'voice-reminder': 'VOICE_REMIND',
  'voice-assistant': 'VOICE_ASSISTANT',
  ai: 'AI_ASSISTANT',
  whatsapp: 'WHATSAPP',
};

const URL_MODULE_RULES: Array<[RegExp, string]> = [
  [/\/patients\b/i, 'PATIENT_MGMT'],
  [/\/clinical-records\b/i, 'PATIENT_MGMT'],
  [/\/vitals\b/i, 'PATIENT_MGMT'],
  [/\/doctors\b/i, 'DOCTOR_MGMT'],
  [/\/nurses?\b/i, 'NURSE_MGMT'],
  [/\/staff\b/i, 'STAFF_MGMT'],
  [/\/departments\b/i, 'STAFF_MGMT'],
  [/\/appointments\b/i, 'APPOINTMENTS'],
  [/\/discharges\b/i, 'APPOINTMENTS'],
  [/\/billing\b/i, 'BILLING'],
  [/\/transactions\b/i, 'BILLING'],
  [/\/tariffs\b/i, 'BILLING'],
  [/\/pharmacy\b/i, 'PHARMACY'],
  [/\/medicines\b/i, 'PHARMACY'],
  [/\/prescriptions\b/i, 'PHARMACY'],
  [/\/letterhead\b/i, 'PHARMACY'],
  [/\/lab\b/i, 'LABORATORY'],
  [/\/inventory\b/i, 'INVENTORY'],
  [/\/vendors\b/i, 'INVENTORY'],
  [/\/expenses\b/i, 'INVENTORY'],
  [/\/bed-allocation\b/i, 'BED_MGMT'],
  [/\/bed(s)?\b/i, 'BED_MGMT'],
  [/\/icu\b/i, 'ICU_TELEMETRY'],
  [/\/reports\b/i, 'REPORTS'],
  [/\/analytics\b/i, 'REPORTS'],
  [/\/dashboard\b/i, 'REPORTS'],
  [/\/settings\b/i, 'SETTINGS'],
  [/\/roles\b/i, 'SETTINGS'],
  [/\/admin\b/i, 'SETTINGS'],
  [/\/notifications\b/i, 'NOTIFICATIONS'],
  [/\/email\b/i, 'NOTIFICATIONS'],
  [/\/voice-reminder\b/i, 'VOICE_REMIND'],
  [/\/voice-assistant\b/i, 'VOICE_ASSISTANT'],
  [/\/ai(?:\/|$)/i, 'AI_ASSISTANT'],
  [/\/whatsapp\b/i, 'WHATSAPP'],
];

const SUBSCRIPTION_CODES = new Set([
  'SUBSCRIPTION_EXPIRED',
  'SUBSCRIPTION_INACTIVE',
  'SUBSCRIPTION_REQUIRED',
  'SUBSCRIPTION_CANCELLED',
  'SUBSCRIPTION_CANCELED',
  'SUBSCRIPTION_SUSPENDED',
]);

const MODULE_CODES = new Set([
  'MODULE_DISABLED',
  'MODULE_INACTIVE',
  'MODULE_NOT_ENABLED',
  'MODULE_SUSPENDED',
  'MODULE_EXPIRED',
]);

const LIMIT_CODES: Record<string, PlanLimit> = {
  DOCTOR_LIMIT: 'doctors',
  DOCTOR_LIMIT_REACHED: 'doctors',
  MAX_DOCTORS_REACHED: 'doctors',
  PATIENT_LIMIT: 'patients',
  PATIENT_LIMIT_REACHED: 'patients',
  MAX_PATIENTS_REACHED: 'patients',
};

export const openAccessSnapshot = (actor: AccessActor = 'demo'): AccessSnapshot => ({
  ready: true,
  actor,
  subscriptionValid: true,
  features: 'ALL',
  activeModules: null,
  blockedModules: [],
  permissions: null,
});

export function isSuperAdminRole(role: string | null | undefined): boolean {
  const normalized = (role ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  return normalized === 'super_admin' || normalized === 'superadmin';
}

export function pageModule(pageId: string): string | null {
  return PAGE_MODULE[pageId] ?? null;
}

export function moduleFromUrl(url: string | null | undefined): string | null {
  const path = url ?? '';
  for (const [pattern, moduleCode] of URL_MODULE_RULES) {
    if (pattern.test(path)) return moduleCode;
  }
  return null;
}

export function planIncludesModule(features: string | null | undefined, moduleCode: string): boolean {
  const raw = (features ?? '').trim();
  if (!raw) return false;
  if (raw.toUpperCase() === 'ALL') return true;
  return raw.split(',').map((item) => item.trim().toUpperCase()).filter(Boolean).includes(moduleCode.toUpperCase());
}

export function subscriptionIsUsable(subscription: {
  status?: string | null;
  is_currently_valid?: boolean | null;
} | null): boolean {
  if (!subscription) return false;
  if (subscription.is_currently_valid === false) return false;
  const status = (subscription.status ?? '').trim().toUpperCase();
  if (['EXPIRED', 'CANCELLED', 'CANCELED', 'SUSPENDED'].includes(status)) return false;
  if (subscription.is_currently_valid === true) return true;
  return status === 'ACTIVE' || status === 'TRIAL' || status === 'TRIALING';
}

function readText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) {
    return value.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        const record = item as { msg?: unknown; message?: unknown };
        return String(record.msg ?? record.message ?? '');
      }
      return '';
    }).filter(Boolean).join('; ');
  }
  return '';
}

function errorBody(error: unknown): Record<string, unknown> {
  if (!error || typeof error !== 'object') return {};
  const record = error as {
    response?: { status?: number; data?: unknown };
    status?: number;
    statusCode?: number;
  };
  const data = record.response?.data;
  if (data && typeof data === 'object') return data as Record<string, unknown>;
  return record as Record<string, unknown>;
}

function errorStatus(error: unknown, body: Record<string, unknown>): number | null {
  const record = error && typeof error === 'object'
    ? error as { response?: { status?: number }; status?: number; statusCode?: number }
    : {};
  const status = Number(record.response?.status ?? record.status ?? record.statusCode ?? body.status ?? body.statusCode);
  return Number.isFinite(status) && status > 0 ? status : null;
}

export function classifyAccessError(error: unknown, url?: string | null): ClassifiedAccessError {
  const body = errorBody(error);
  const detail = readText(body.detail) || readText(body.message) || readText((error as { message?: unknown })?.message);
  const code = readText(body.code) || readText(body.error_code) || readText(body.errorCode);
  const normalizedCode = code.toUpperCase();
  const haystack = `${normalizedCode} ${detail}`.toLowerCase();
  const status = errorStatus(error, body);
  const mentionedModule = (detail.match(/\b[A-Z][A-Z0-9_]{2,}\b/) ?? []).find((token) => !SUBSCRIPTION_CODES.has(token) && !MODULE_CODES.has(token) && !LIMIT_CODES[token]) ?? moduleFromUrl(url);

  if (LIMIT_CODES[normalizedCode] === 'doctors' || /doctor limit|maximum (?:number of )?doctors/.test(haystack)) {
    return { kind: 'limit', code: code || null, detail, limit: 'doctors', moduleCode: 'DOCTOR_MGMT', status };
  }
  if (LIMIT_CODES[normalizedCode] === 'patients' || /patient limit|maximum (?:number of )?patients/.test(haystack)) {
    return { kind: 'limit', code: code || null, detail, limit: 'patients', moduleCode: 'PATIENT_MGMT', status };
  }
  if (SUBSCRIPTION_CODES.has(normalizedCode) || /subscription (?:has )?expir|subscription (?:is )?inactive|no active subscription|subscription (?:is )?suspended|subscription (?:is )?cancel/.test(haystack)) {
    return { kind: 'subscription', code: code || null, detail, limit: null, moduleCode: null, status };
  }
  if (MODULE_CODES.has(normalizedCode) || /module is disabled|module is not (?:active|enabled)|disabled for your hospital|module .* inactive/.test(haystack)) {
    return { kind: 'module', code: code || null, detail, limit: null, moduleCode: mentionedModule, status };
  }
  if (status === 403) {
    return { kind: 'rbac', code: code || null, detail, limit: null, moduleCode: null, status };
  }
  return { kind: 'none', code: code || null, detail, limit: null, moduleCode: null, status };
}

function permissionAllows(permissions: string[] | null, moduleCode: string): boolean {
  if (!permissions || permissions.length === 0) return true;
  return permissions.some((permission) => {
    const name = permission.trim();
    if (!name) return false;
    if (name.toUpperCase() === moduleCode) return true;
    const resource = name.split(':')[0]?.trim().toLowerCase() ?? '';
    return RESOURCE_MODULE[resource] === moduleCode;
  });
}

export function evaluatePageAccess(pageId: string, snapshot: AccessSnapshot, roleAllows: boolean): { allowed: boolean; reason: AccessReason; pending: boolean } {
  if (!roleAllows) return { allowed: false, reason: 'rbac', pending: false };
  const moduleCode = pageModule(pageId);
  if (!moduleCode || ALWAYS_VISIBLE.has(pageId)) return { allowed: true, reason: 'allowed', pending: false };
  if (!snapshot.ready && snapshot.actor === 'hospital_user') {
    return { allowed: false, reason: 'allowed', pending: true };
  }
  if (snapshot.actor === 'super_admin' || snapshot.actor === 'demo') {
    return { allowed: true, reason: 'allowed', pending: false };
  }
  if (!snapshot.subscriptionValid || !planIncludesModule(snapshot.features, moduleCode)) {
    return { allowed: false, reason: 'subscription', pending: false };
  }
  if (snapshot.blockedModules.map((item) => item.toUpperCase()).includes(moduleCode)) {
    return { allowed: false, reason: 'module', pending: false };
  }
  if (snapshot.activeModules && !snapshot.activeModules.map((item) => item.toUpperCase()).includes(moduleCode)) {
    return { allowed: false, reason: 'module', pending: false };
  }
  if (!permissionAllows(snapshot.permissions, moduleCode)) {
    return { allowed: false, reason: 'rbac', pending: false };
  }
  return { allowed: true, reason: 'allowed', pending: false };
}

export function visiblePages<T extends string>(pageIds: T[], snapshot: AccessSnapshot, roleAllows: (pageId: T) => boolean = () => true): T[] {
  return pageIds.filter((pageId) => {
    const decision = evaluatePageAccess(pageId, snapshot, roleAllows(pageId));
    return decision.pending || decision.allowed;
  });
}

let publishedSnapshot = openAccessSnapshot('demo');

export function publishAccessSnapshot(snapshot: AccessSnapshot) {
  publishedSnapshot = snapshot;
}

export function getAccessSnapshot(): AccessSnapshot {
  return publishedSnapshot;
}

export function publishAccessEvent(error: unknown, url?: string | null) {
  const classified = classifyAccessError(error, url);
  if (typeof window === 'undefined') return classified;
  if (classified.kind === 'subscription' || classified.kind === 'module') {
    window.dispatchEvent(new CustomEvent(ACCESS_REFRESH_EVENT, { detail: classified }));
  }
  if (classified.kind === 'limit' && classified.limit) {
    window.dispatchEvent(new CustomEvent(PLAN_LIMIT_EVENT, { detail: classified }));
  }
  return classified;
}
