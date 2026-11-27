import { isBrowserOnline, subscribeNetworkStatus } from '@/utils/networkConnectivity';
import { getOfflineDataScope, isOfflineScopeAuthenticated } from './offlineScope';
import {
  countPendingSyncItems,
  deleteOfflineAppointment,
  deleteOfflineDischarge,
  deleteOfflinePatient,
  deleteSyncQueueItem,
  putSyncQueueItem,
  readScopeSyncQueue,
  rememberOfflineIdMap,
  resolveOfflineServerId,
  saveOfflineAppointments,
  saveOfflineDischarges,
  saveOfflinePatients,
  type OfflineSyncAction,
  type OfflineSyncEntity,
  type OfflineSyncQueueItem,
} from './offlineDb';
import { payloadToFormData } from './offlineIds';
import { isAppointmentSlotConflictError } from '@/components/appointments/appointmentSlotUtils';

const syncListeners = new Set<(count: number) => void>();
let draining = false;
let initialized = false;

function newQueueId(): string {
  return `q_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

async function notifyPendingCount(): Promise<void> {
  const count = await countPendingSyncItems();
  syncListeners.forEach((listener) => {
    try {
      listener(count);
    } catch {
      /* ignore */
    }
  });
}

export function subscribePendingSyncCount(listener: (count: number) => void): () => void {
  syncListeners.add(listener);
  void countPendingSyncItems().then(listener).catch(() => listener(0));
  return () => {
    syncListeners.delete(listener);
  };
}

export async function enqueueOfflineMutation(input: {
  entity: OfflineSyncEntity;
  action: OfflineSyncAction;
  apiKind: string;
  localId: string | number;
  payload?: Record<string, unknown>;
}): Promise<OfflineSyncQueueItem | null> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return null;

  const localId = String(input.localId);
  const existing = (await readScopeSyncQueue(scope)).filter(
    (row) => row.entity === input.entity && row.localId === localId && row.status !== 'syncing'
  );

  if (input.action === 'delete') {
    const pendingCreate = existing.find((row) => row.action === 'create');
    if (pendingCreate) {
      await Promise.all(existing.map((row) => deleteSyncQueueItem(row.id)));
      await notifyPendingCount();
      return null;
    }
  }

  if (input.action === 'update' || input.action === 'create') {
    const pendingCreate = existing.find((row) => row.action === 'create');
    if (pendingCreate && input.action === 'update') {
      const merged: OfflineSyncQueueItem = {
        ...pendingCreate,
        payload: { ...pendingCreate.payload, ...(input.payload || {}) },
        status: 'pending',
        error: undefined,
      };
      await putSyncQueueItem(merged);
      existing
        .filter((row) => row.id !== pendingCreate.id)
        .forEach((row) => {
          void deleteSyncQueueItem(row.id);
        });
      await notifyPendingCount();
      return merged;
    }
    const pendingSame = existing.find((row) => row.action === input.action && row.apiKind === input.apiKind);
    if (pendingSame) {
      const merged: OfflineSyncQueueItem = {
        ...pendingSame,
        payload: { ...pendingSame.payload, ...(input.payload || {}) },
        status: 'pending',
        error: undefined,
      };
      await putSyncQueueItem(merged);
      await notifyPendingCount();
      return merged;
    }
  }

  const item: OfflineSyncQueueItem = {
    id: newQueueId(),
    scopeKey: scope.key,
    entity: input.entity,
    action: input.action,
    apiKind: input.apiKind,
    localId,
    serverId: null,
    payload: input.payload || {},
    createdAt: Date.now(),
    status: 'pending',
  };
  await putSyncQueueItem(item);
  await notifyPendingCount();
  return item;
}

function extractRecordId(res: any): string | null {
  const candidate =
    res?.data?.id ??
    res?.data?.data?.id ??
    res?.data?.appointment?.id ??
    res?.data?.patient?.id ??
    res?.id;
  if (candidate == null) return null;
  return String(candidate);
}

async function remapPayloadIds(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const next = { ...payload };
  if (next.patient_id != null) {
    next.patient_id = Number(await resolveOfflineServerId('patients', String(next.patient_id))) || next.patient_id;
  }
  if (next.appointment_id != null) {
    const mapped = await resolveOfflineServerId('appointments', String(next.appointment_id));
    next.appointment_id = Number(mapped) || mapped;
  }
  if (next.discharge_id != null) {
    next.discharge_id = Number(await resolveOfflineServerId('discharges', String(next.discharge_id))) || next.discharge_id;
  }
  return next;
}

async function executeQueueItem(item: OfflineSyncQueueItem): Promise<void> {
  const api = await import('@/api/api');
  const payload = await remapPayloadIds(item.payload || {});
  const targetId = await resolveOfflineServerId(item.entity, item.localId);

  if (item.entity === 'patients') {
    if (item.action === 'create') {
      const res: any = await api.createPatientApi(payloadToFormData(payload));
      const serverId = extractRecordId(res);
      if (serverId && serverId !== item.localId) {
        const created = res?.data || { ...payload, id: Number(serverId) };
        await deleteOfflinePatient(item.localId);
        await saveOfflinePatients([{ ...created, id: Number(serverId) || created.id }]);
        await rememberOfflineIdMap('patients', item.localId, serverId);
      }
      return;
    }
    if (item.action === 'update') {
      await api.updatePatientApi(targetId, payloadToFormData(payload));
      return;
    }
    if (item.action === 'delete') {
      await api.deletePatientApi(targetId);
      await deleteOfflinePatient(item.localId);
      await deleteOfflinePatient(targetId);
      return;
    }
  }

  if (item.entity === 'appointments') {
    if (item.apiKind === 'confirm') {
      await api.confirmAppointmentApi({ appointment_id: Number(targetId), ...payload });
      return;
    }
    if (item.apiKind === 'checkIn') {
      await api.checkInAppointmentApi(targetId, payload);
      return;
    }
    if (item.apiKind === 'checkOut') {
      await api.checkOutAppointmentApi(targetId, payload);
      return;
    }
    if (item.apiKind === 'reschedule') {
      try {
        const res: any = await api.rescheduleAppointmentApi({
          ...payload,
          appointment_id: Number(targetId),
          appointment_date: String(payload.appointment_date ?? ''),
          appointment_time: String(payload.appointment_time ?? ''),
          ...(payload.notes !== undefined ? { notes: String(payload.notes) } : {}),
        });
        if (res?.success === false) {
          const err = new Error(res?.message || 'Reschedule failed');
          if (isAppointmentSlotConflictError(err) || isAppointmentSlotConflictError(res)) {
            throw Object.assign(err, { slotConflict: true });
          }
          throw err;
        }
      } catch (err) {
        if (isAppointmentSlotConflictError(err) || (err as { slotConflict?: boolean })?.slotConflict) {
          throw Object.assign(
            err instanceof Error
              ? err
              : new Error('This time slot is no longer available on the server.'),
            { slotConflict: true }
          );
        }
        throw err;
      }
      return;
    }
    if (item.action === 'create') {
      try {
        const res: any = await api.createAppointmentApi({
          ...payload,
          patient_id: Number(payload.patient_id),
          doctor_id: Number(payload.doctor_id),
          appointment_date: String(payload.appointment_date ?? ''),
          appointment_time: String(payload.appointment_time ?? ''),
        });
        if (res?.success === false) {
          const err = new Error(res?.message || 'Booking failed');
          if (isAppointmentSlotConflictError(err) || isAppointmentSlotConflictError(res)) {
            throw Object.assign(err, { slotConflict: true });
          }
          throw err;
        }
        const serverId = extractRecordId(res);
        if (serverId && serverId !== item.localId) {
          await rememberOfflineIdMap('appointments', item.localId, serverId);
        }
      } catch (err) {
        if (isAppointmentSlotConflictError(err) || (err as { slotConflict?: boolean })?.slotConflict) {
          throw Object.assign(
            err instanceof Error
              ? err
              : new Error('This time slot is no longer available on the server.'),
            { slotConflict: true }
          );
        }
        throw err;
      }
      return;
    }
    if (item.action === 'update') {
      await api.updateAppointmentApi(targetId, payload);
      return;
    }
    if (item.action === 'delete') {
      await api.deleteAppointmentApi(targetId);
      await deleteOfflineAppointment(item.localId);
      await deleteOfflineAppointment(targetId);
      return;
    }
  }

  if (item.entity === 'discharges') {
    const dischargeApi = await import('@/api/discharge.api');
    const numericId = Number(targetId);
    if (item.action === 'create' || item.apiKind === 'initiate') {
      const res: any = await dischargeApi.initiateDischargeApi(payload as any);
      const serverId = extractRecordId(res);
      if (serverId && serverId !== item.localId) {
        const created = res?.data || { ...payload, id: Number(serverId) };
        await deleteOfflineDischarge(item.localId);
        await saveOfflineDischarges([{ ...created, id: Number(serverId) || created.id }]);
        await rememberOfflineIdMap('discharges', item.localId, serverId);
      }
      return;
    }
    if (item.apiKind === 'clearPharmacy') {
      await dischargeApi.clearPharmacyApi(numericId, payload as any);
      return;
    }
    if (item.apiKind === 'generateBill') {
      await dischargeApi.generateFinalBillApi(numericId, payload as any);
      return;
    }
    if (item.apiKind === 'clearBilling') {
      await dischargeApi.clearBillingApi(numericId, payload as any);
      return;
    }
    if (item.apiKind === 'clearPayment') {
      await dischargeApi.clearPaymentApi(numericId, payload as any);
      return;
    }
    if (item.apiKind === 'approve') {
      await dischargeApi.approveDischargeiApi(numericId);
      return;
    }
    if (item.action === 'delete') {
      await deleteOfflineDischarge(item.localId);
      await deleteOfflineDischarge(targetId);
      return;
    }
  }
}

export async function drainOfflineSyncQueue(): Promise<void> {
  if (draining || !isBrowserOnline()) return;
  const token = localStorage.getItem('access_token');
  if (!token || token.startsWith('demo')) return;
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return;

  draining = true;
  try {
    const items = await readScopeSyncQueue(scope);
    for (const item of items) {
      if (!isBrowserOnline()) break;
      if (item.payload?._slotConflict) continue;
      item.status = 'syncing';
      await putSyncQueueItem(item);
      try {
        await executeQueueItem(item);
        await deleteSyncQueueItem(item.id);
      } catch (err) {
        const conflict =
          isAppointmentSlotConflictError(err) || Boolean((err as { slotConflict?: boolean })?.slotConflict);
        const message = conflict
          ? 'This time slot is no longer available on the server. The local booking was not overwritten.'
          : err instanceof Error
            ? err.message
            : 'Sync failed';
        item.status = 'failed';
        item.error = message;
        if (conflict) {
          item.payload = { ...item.payload, _slotConflict: true };
        }
        await putSyncQueueItem(item);
        if (!isBrowserOnline()) break;
      }
    }
  } finally {
    draining = false;
    await notifyPendingCount();
  }
}

export function initOfflineSync(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  subscribeNetworkStatus((status) => {
    if (status === 'online') {
      void drainOfflineSyncQueue();
    }
  });
  if (isBrowserOnline()) {
    void drainOfflineSyncQueue();
  }
}
