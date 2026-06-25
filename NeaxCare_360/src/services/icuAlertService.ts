import {
  acknowledgeIcuAlertApi,
  getApiErrorMessage,
  listIcuAlertsApi,
} from '@/api/api';
import type { IcuAlert } from '@/types/icuAlert';

function unwrapAlertList(res: unknown): IcuAlert[] {
  const root = res as { data?: IcuAlert | IcuAlert[] };
  if (Array.isArray(root?.data)) return root.data;
  if (root?.data && typeof root.data === 'object' && 'id' in root.data) {
    return [root.data as IcuAlert];
  }
  if (Array.isArray(res)) return res as IcuAlert[];
  return [];
}

function unwrapAlert(res: unknown): IcuAlert | null {
  const root = res as { data?: IcuAlert };
  if (root?.data && typeof root.data === 'object' && 'id' in root.data) {
    return root.data;
  }
  if (res && typeof res === 'object' && 'id' in res) {
    return res as IcuAlert;
  }
  return null;
}

function toServiceError(error: unknown): Error {
  return new Error(getApiErrorMessage(error));
}

export async function listAlerts(): Promise<IcuAlert[]> {
  try {
    const res = await listIcuAlertsApi();
    return unwrapAlertList(res);
  } catch (error) {
    throw toServiceError(error);
  }
}

export async function acknowledgeAlert(alertId: number): Promise<IcuAlert> {
  try {
    const res = await acknowledgeIcuAlertApi(alertId);
    const alert = unwrapAlert(res);
    if (!alert) throw new Error('Invalid response from server');
    return alert;
  } catch (error) {
    throw toServiceError(error);
  }
}

export function formatAlertType(alert: IcuAlert): string {
  const { vital_type, value, threshold_max, threshold_min } = alert;

  if (vital_type === 'heart_rate') {
    if (threshold_max != null && value > threshold_max) return 'High Heart Rate';
    if (threshold_min != null && value < threshold_min) return 'Low Heart Rate';
    return 'Heart Rate Alert';
  }

  if (vital_type === 'spo2' || vital_type === 'sp_o2') return 'Low SpO₂';
  if (vital_type === 'blood_pressure' || vital_type === 'bp') return 'Blood Pressure Alert';
  if (vital_type === 'temperature') return 'High Temperature';
  if (vital_type === 'respiratory_rate') return 'Respiratory Rate Alert';

  return vital_type
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatAlertDateTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatAcknowledgedBy(
  acknowledgedBy: string | number | null,
  currentUserName?: string,
  currentUserId?: string | number | null
): string {
  if (acknowledgedBy == null) return 'Handled By Medical Staff';
  if (currentUserId != null && String(acknowledgedBy) === String(currentUserId)) {
    return currentUserName || 'Current User';
  }
  if (typeof acknowledgedBy === 'string' && acknowledgedBy.trim()) return acknowledgedBy;
  return `Staff #${acknowledgedBy}`;
}

export function isAlertActive(alert: IcuAlert): boolean {
  return alert.status === 'active' && alert.acknowledged_at == null;
}
