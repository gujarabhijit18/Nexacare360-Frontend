import { isBrowserOnline, subscribeNetworkStatus } from '@/utils/networkConnectivity';
import { getOfflineDataScope, isOfflineScopeAuthenticated } from './offlineScope';
import {
  countPendingSyncItems,
  deleteOfflineAppointment,
  deleteOfflineBill,
  deleteOfflineDischarge,
  deleteOfflineMedicalRecord,
  deleteOfflineMedicalRecordFile,
  deleteOfflinePatient,
  deleteOfflinePrescription,
  deleteSyncQueueItem,
  putSyncQueueItem,
  readOfflineMedicalRecordFile,
  readScopeSyncQueue,
  rememberOfflineIdMap,
  resolveOfflineServerId,
  saveOfflineAppointments,
  saveOfflineBills,
  saveOfflineDischarges,
  saveOfflineMedicalRecordFile,
  saveOfflineMedicalRecords,
  saveOfflinePatients,
  saveOfflinePrescriptions,
  type OfflineSyncAction,
  type OfflineSyncEntity,
  type OfflineSyncQueueItem,
} from './offlineDb';
import { isTempMedicalRecordId, isTempPrescriptionId, payloadToFormData } from './offlineIds';
import { isAppointmentSlotConflictError } from '@/components/appointments/appointmentSlotUtils';
import {
  isTempExpenseCategoryId,
  isTempExpenseId,
  isTempLabOrderId,
  isTempMedicalRecordId,
  isTempPrescriptionId,
  isTempTransactionId,
  isTempHistoryId,
  isTempBillId,
  isTempPharmacyInvoiceId,
  isTempVendorId,
  payloadToFormData,
} from './offlineIds';

export interface OfflineSyncResultEvent {
  entity: OfflineSyncEntity;
  action: OfflineSyncAction;
  localId: string;
  serverId?: string;
  success: boolean;
  error?: string;
}

export interface OfflineSyncResultEvent {
  entity: OfflineSyncEntity;
  action: OfflineSyncAction;
  localId: string;
  serverId?: string;
  success: boolean;
  error?: string;
}

const syncListeners = new Set<(count: number) => void>();
const syncResultListeners = new Set<(event: OfflineSyncResultEvent) => void>();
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

export function subscribeOfflineSyncResult(
  listener: (event: OfflineSyncResultEvent) => void
): () => void {
  syncResultListeners.add(listener);
  return () => {
    syncResultListeners.delete(listener);
  };
}

function notifySyncResult(event: OfflineSyncResultEvent): void {
  syncResultListeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      /* ignore */
    }
  });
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
    const supersededUpdates = existing.filter((row) => row.action === 'update');
    if (supersededUpdates.length > 0) {
      await Promise.all(supersededUpdates.map((row) => deleteSyncQueueItem(row.id)));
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
    res?.data?.transaction?.id ??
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
  if (next.category_id != null) {
    const mapped = await resolveOfflineServerId('expense_categories', String(next.category_id));
    next.category_id = Number(mapped) || mapped;
  }
  if (next.vendor_id != null) {
    const mapped = await resolveOfflineServerId('expense_vendors', String(next.vendor_id));
    next.vendor_id = Number(mapped) || mapped;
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

  if (item.entity === 'prescriptions') {
    const cleanPayload: Record<string, unknown> = { ...payload };
    delete cleanPayload._localId;
    delete cleanPayload._offlineSyncStatus;
    delete cleanPayload._offlineSyncError;

    if (item.action === 'create') {
      // Idempotency: if localId was already mapped to a serverId on a previous attempt, do not duplicate
      if (targetId !== item.localId && !isTempPrescriptionId(targetId)) {
        await deleteOfflinePrescription(item.localId);
        return;
      }

      let res: any;
      try {
        res = await api.createPrescriptionApi(cleanPayload as any);
      } catch (err: any) {
        const errMsg = err?.response?.data?.detail || err?.response?.data?.message || err?.message || '';
        if (/confirmed or completed/i.test(errMsg) && cleanPayload.appointment_id) {
          await api.updateAppointmentApi(Number(cleanPayload.appointment_id), {
            appointment_status: 'completed',
          });
          res = await api.createPrescriptionApi(cleanPayload as any);
        } else {
          throw err;
        }
      }

      const serverId = extractRecordId(res);
      if (serverId) {
        await rememberOfflineIdMap('prescriptions', item.localId, serverId);
        await deleteOfflinePrescription(item.localId);
        const created = res?.data || { ...cleanPayload, id: Number(serverId) || serverId };
        await saveOfflinePrescriptions([{ ...created, id: Number(serverId) || created.id }]);
      }
      return;
    }

    if (item.action === 'update') {
      if (isTempPrescriptionId(targetId)) {
        throw new Error('Prescription is waiting for initial creation sync');
      }
      const res: any = await api.updatePrescriptionApi(targetId, cleanPayload);
      const updated = res?.data || { ...cleanPayload, id: Number(targetId) || targetId };
      await saveOfflinePrescriptions([{ ...updated, id: Number(targetId) || updated.id }]);
      return;
    }

    if (item.action === 'delete') {
      if (!isTempPrescriptionId(targetId)) {
        try {
          await api.deletePrescriptionApi(targetId);
        } catch (err: any) {
          const status = err?.response?.status ?? err?.status;
          if (status !== 404) {
            throw err;
          }
        }
      }
      await deleteOfflinePrescription(item.localId);
      await deleteOfflinePrescription(targetId);
      return;
    }
  }

  if (item.entity === 'medical_records') {
    const cleanPayload: Record<string, unknown> = { ...payload };
    delete cleanPayload._localId;
    delete cleanPayload._offlineSyncStatus;
    delete cleanPayload._offlineSyncError;

    const buildMedicalRecordFormData = async (
      fields: string[],
      fileLookupIds: string[],
      includeFile: boolean
    ): Promise<{ formData: FormData; attachedFile: Awaited<ReturnType<typeof readOfflineMedicalRecordFile>> }> => {
      const formData = new FormData();
      for (const key of fields) {
        const val = cleanPayload[key];
        if (val !== undefined && val !== null) {
          formData.append(key, String(val));
        }
      }
      let attachedFile: Awaited<ReturnType<typeof readOfflineMedicalRecordFile>> = null;
      if (includeFile) {
        for (const lookupId of fileLookupIds) {
          attachedFile = await readOfflineMedicalRecordFile(lookupId);
          if (attachedFile?.blob) break;
        }
        if (attachedFile?.blob) {
          formData.append('file', attachedFile.blob, attachedFile.fileName);
        }
      }
      return { formData, attachedFile };
    };

    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempMedicalRecordId(targetId)) {
        await deleteOfflineMedicalRecord(item.localId);
        return;
      }

      const { formData, attachedFile } = await buildMedicalRecordFormData(
        ['patient_id', 'appointment_id', 'doctor_id', 'diagnosis', 'symptoms', 'report_title', 'report_type', 'notes'],
        [item.localId],
        Boolean(cleanPayload.hasFile)
      );

      const res: any = await api.uploadMedicalRecordApi(formData);
      const serverId = extractRecordId(res);
      if (serverId) {
        item.serverId = serverId;
        await putSyncQueueItem(item);
        await rememberOfflineIdMap('medical_records', item.localId, serverId);
        await deleteOfflineMedicalRecord(item.localId);
        const created = res?.data || { ...cleanPayload, id: Number(serverId) || serverId };
        await saveOfflineMedicalRecords([{ ...created, id: Number(serverId) || created.id }]);
        if (attachedFile?.blob) {
          await saveOfflineMedicalRecordFile(serverId, {
            blob: attachedFile.blob,
            fileName: attachedFile.fileName,
            fileType: attachedFile.fileType,
            fileSize: attachedFile.fileSize,
          });
          await deleteOfflineMedicalRecordFile(item.localId);
        }
      }
      return;
    }

    if (item.action === 'update') {
      if (isTempMedicalRecordId(targetId)) {
        throw new Error('Medical record is waiting for initial upload sync');
      }

      const { formData } = await buildMedicalRecordFormData(
        ['report_title', 'report_type', 'diagnosis', 'symptoms', 'notes'],
        [targetId, item.localId],
        Boolean(cleanPayload.hasNewFile)
      );

      const res: any = await api.updateMedicalRecordApi(targetId, formData);
      const updated = res?.data || { ...cleanPayload, id: Number(targetId) || targetId };
      await saveOfflineMedicalRecords([{ ...updated, id: Number(targetId) || updated.id }]);
      return;
    }

    if (item.action === 'delete') {
      if (!isTempMedicalRecordId(targetId)) {
        try {
          await api.deleteMedicalRecordApi(targetId);
        } catch (err: any) {
          const status = err?.response?.status ?? err?.status;
          if (status !== 404) {
            throw err;
          }
        }
      }
      await deleteOfflineMedicalRecord(item.localId);
      await deleteOfflineMedicalRecord(targetId);
      await deleteOfflineMedicalRecordFile(item.localId);
      await deleteOfflineMedicalRecordFile(targetId);
      return;
    }
  }

  if (item.entity === 'lab_orders') {
    const cleanPayload: Record<string, unknown> = { ...payload };
    delete cleanPayload._localId;
    delete cleanPayload._offlineSyncStatus;
    delete cleanPayload._offlineSyncError;

    const buildApiPayload = (includeStatus: boolean) => {
      const next: Record<string, unknown> = {};
      if (cleanPayload.patient_id != null) next.patient_id = Number(cleanPayload.patient_id);
      if (cleanPayload.lab_test_id != null) next.lab_test_id = Number(cleanPayload.lab_test_id);
      if (cleanPayload.priority != null) next.priority = String(cleanPayload.priority);
      if (cleanPayload.doctor_id !== undefined) {
        next.doctor_id = cleanPayload.doctor_id != null ? Number(cleanPayload.doctor_id) : null;
      }
      if (cleanPayload.appointment_id !== undefined) {
        next.appointment_id =
          cleanPayload.appointment_id != null ? Number(cleanPayload.appointment_id) : null;
      }
      if (typeof cleanPayload.notes === 'string' && cleanPayload.notes.trim()) {
        next.notes = cleanPayload.notes.trim();
      }
      if (includeStatus && cleanPayload.status != null) {
        next.status = String(cleanPayload.status);
      }
      return next;
    };

    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempLabOrderId(targetId)) {
        await deleteOfflineLabOrder(item.localId);
        return;
      }

      const apiPayload = buildApiPayload(false);
      let res: any;
      try {
        res = await api.createLabOrderApi(apiPayload as any);
      } catch (err: any) {
        const errMsg = String(
          err?.response?.data?.detail || err?.response?.data?.message || err?.message || ''
        ).toLowerCase();
        if (errMsg.includes('completed') && apiPayload.appointment_id) {
          await api.updateAppointmentApi(Number(apiPayload.appointment_id), {
            appointment_status: 'completed',
          });
          res = await api.createLabOrderApi(apiPayload as any);
        } else {
          throw err;
        }
      }

      const serverId = extractRecordId(res);
      if (!serverId || isTempLabOrderId(serverId)) {
        throw new Error('Server did not return a valid lab order ID');
      }

      item.serverId = serverId;
      await putSyncQueueItem(item);
      await rememberOfflineIdMap('lab_orders', item.localId, serverId);
      await deleteOfflineLabOrder(item.localId);
      const created = res?.data || { ...apiPayload, id: Number(serverId) || serverId };
      await saveOfflineLabOrders([{ ...created, id: Number(serverId) || created.id }]);
      return;
    }

    if (item.action === 'update') {
      if (isTempLabOrderId(targetId)) {
        throw new Error('Lab test order is waiting for initial creation sync');
      }
      const apiPayload = buildApiPayload(true);
      const res: any = await api.updateLabOrderApi(targetId, apiPayload as any);
      const updated = res?.data || { ...apiPayload, id: Number(targetId) || targetId };
      await saveOfflineLabOrders([{ ...updated, id: Number(targetId) || updated.id }]);
      return;
    }

    if (item.action === 'delete') {
      if (!isTempLabOrderId(targetId)) {
        try {
          await api.deleteLabOrderApi(targetId);
        } catch (err: any) {
          const status = err?.response?.status ?? err?.status;
          if (status !== 404) {
            throw err;
          }
        }
      }
      await deleteOfflineLabOrder(item.localId);
      await deleteOfflineLabOrder(targetId);
      return;
    }
  }

  if (item.entity === 'expenses') {
    const cleanPayload: Record<string, unknown> = { ...payload };
    delete cleanPayload._localId;
    delete cleanPayload._offlineSyncStatus;
    delete cleanPayload._offlineSyncError;

    const apiPayload: Record<string, unknown> = {
      category_id: Number(cleanPayload.category_id),
      vendor_id: cleanPayload.vendor_id != null ? Number(cleanPayload.vendor_id) : null,
      amount: Number(cleanPayload.amount),
      description: String(cleanPayload.description || ''),
      expense_date: String(cleanPayload.expense_date || ''),
      status: String(cleanPayload.status || 'Pending'),
    };

    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempExpenseId(targetId)) {
        await deleteOfflineExpense(item.localId);
        return;
      }

      const res: any = await api.createExpenseApi(apiPayload as any);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to create expense on server');
      }
      const serverId = extractRecordId(res);
      if (!serverId || isTempExpenseId(serverId)) {
        throw new Error('Server did not return a valid expense ID');
      }

      item.serverId = serverId;
      await putSyncQueueItem(item);
      await rememberOfflineIdMap('expenses', item.localId, serverId);
      await deleteOfflineExpense(item.localId);
      const created = res?.data || { ...apiPayload, id: Number(serverId) || serverId };
      await saveOfflineExpenses([{ ...created, id: Number(serverId) || created.id }]);
      return;
    }

    if (item.action === 'update') {
      if (isTempExpenseId(targetId)) {
        throw new Error('Expense is waiting for initial creation sync');
      }
      const res: any = await api.updateExpenseApi(targetId, apiPayload as any);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to update expense on server');
      }
      const updated = res?.data || { ...apiPayload, id: Number(targetId) || targetId };
      await saveOfflineExpenses([{ ...updated, id: Number(targetId) || updated.id }]);
      return;
    }

    if (item.action === 'delete') {
      if (!isTempExpenseId(targetId)) {
        try {
          await api.deleteExpenseApi(targetId);
        } catch (err: any) {
          const status = err?.response?.status ?? err?.status;
          if (status !== 404) {
            throw err;
          }
        }
      }
      await deleteOfflineExpense(item.localId);
      await deleteOfflineExpense(targetId);
      return;
    }
  }
}

export async function drainOfflineSyncQueue(): Promise<void> {
  if (draining || !isBrowserOnline()) return;
  const token = readAnyApiAccessToken();
  if (!token || token.startsWith('demo')) return;
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return;

  draining = true;
  try {
    const items = await readScopeSyncQueue(scope);
    for (const item of items) {
      if (!isBrowserOnline()) break;
      if (item.payload?._slotConflict) continue;
      if (item.requiresReconciliation) continue;
      item.status = 'syncing';
      await putSyncQueueItem(item);
      try {
        await executeQueueItem(item);
        const mappedId = await resolveOfflineServerId(item.entity, item.localId);
        await deleteSyncQueueItem(item.id);
        notifySyncResult({
          entity: item.entity,
          action: item.action,
          localId: item.localId,
          serverId: mappedId !== item.localId ? mappedId : undefined,
          success: true,
        });
      } catch (err) {
        const conflict =
          isAppointmentSlotConflictError(err) || Boolean((err as { slotConflict?: boolean })?.slotConflict);
        const errObj = err && typeof err === 'object' ? (err as Record<string, any>) : null;
        const message = conflict
          ? 'This time slot is no longer available on the server. The local booking was not overwritten.'
          : err instanceof Error && err.message
            ? err.message
            : String(
              errObj?.message ||
              errObj?.detail ||
              errObj?.response?.data?.detail ||
              errObj?.response?.data?.message ||
              'Sync failed'
            );
        item.status = 'failed';
        item.error = message;
        if (conflict) {
          item.payload = { ...item.payload, _slotConflict: true };
        }
        if (errObj?.requiresReconciliation) {
          item.requiresReconciliation = true;
        }
        await putSyncQueueItem(item);
        notifySyncResult({
          entity: item.entity,
          action: item.action,
          localId: item.localId,
          success: false,
          error: message,
        });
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
