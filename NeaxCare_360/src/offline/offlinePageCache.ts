import { getOfflineDataScope, isOfflineScopeAuthenticated } from './offlineScope';

const PAGE_CACHE_KEY = 'nexacare_offline_pages_v1';

export const OFFLINE_PAGE_IDS = {
  adminDashboard: 'admin-dashboard',
  doctorDashboard: 'doctor-dashboard',
  nurseDashboard: 'nurse-dashboard',
  labDashboard: 'lab-dashboard',
  accountantDashboard: 'accountant-dashboard',
  pharmacyDashboard: 'pharmacy-dashboard',
  receptionDashboard: 'reception-dashboard',
  dischargeClearances: 'discharge-clearances',
  transactionHistorySummary: 'transaction-history-summary',
  billingDashboard: 'billing-dashboard',
  billingReports: 'billing-reports',
} as const;

export interface OfflinePageSnapshot<T = unknown> {
  pageId: string;
  scopeKey: string;
  savedAt: number;
  data: T;
}

function readAll(): Record<string, OfflinePageSnapshot> {
  try {
    const raw = localStorage.getItem(PAGE_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, OfflinePageSnapshot>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function snapshotKey(pageId: string, scopeKey: string): string {
  return `${scopeKey}::${pageId}`;
}

export function saveOfflinePageSnapshot(pageId: string, data: unknown): boolean {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || data == null) return false;
  try {
    const all = readAll();
    const key = snapshotKey(pageId, scope.key);
    all[key] = {
      pageId,
      scopeKey: scope.key,
      savedAt: Date.now(),
      data,
    };
    localStorage.setItem(PAGE_CACHE_KEY, JSON.stringify(all));
    return true;
  } catch (err) {
    console.warn('Failed to save offline page snapshot:', err);
    return false;
  }
}

export function readOfflinePageSnapshot<T>(pageId: string): OfflinePageSnapshot<T> | null {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return null;
  try {
    const all = readAll();
    const row = all[snapshotKey(pageId, scope.key)];
    if (!row || row.data == null) return null;
    return row as OfflinePageSnapshot<T>;
  } catch {
    return null;
  }
}
