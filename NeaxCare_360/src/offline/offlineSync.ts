import { isBrowserOnline, subscribeNetworkStatus } from '@/utils/networkConnectivity';
import { getOfflineDataScope, isOfflineScopeAuthenticated } from './offlineScope';
import {
  countPendingSyncItems,
  deleteOfflineAppointment,
  deleteOfflineBill,
  deleteOfflineDischarge,
  deleteOfflineExpense,
  deleteOfflineExpenseCategory,
  deleteOfflineExpenseVendor,
  deleteOfflineLabOrder,
  deleteOfflineMedicalRecord,
  deleteOfflineMedicalRecordFile,
  deleteOfflinePatient,
  deleteOfflinePharmacyInvoice,
  deleteOfflinePrescription,
  deleteOfflineTransaction,
  deleteOfflineTransactionHistory,
  deleteSyncQueueItem,
  putSyncQueueItem,
  readOfflineExpenses,
  readOfflineMedicalRecordFile,
  readScopeSyncQueue,
  rememberOfflineIdMap,
  resolveOfflineServerId,
  saveOfflineAppointments,
  saveOfflineBills,
  saveOfflineDischarges,
  saveOfflineExpenseCategories,
  saveOfflineExpenseVendors,
  saveOfflineExpenses,
  saveOfflineTransactions,
  saveOfflineTransactionHistories,
  saveOfflineLabOrders,
  saveOfflineMedicalRecordFile,
  saveOfflineMedicalRecords,
  saveOfflinePatients,
  saveOfflinePharmacyInvoices,
  saveOfflinePrescriptions,
  type OfflineSyncAction,
  type OfflineSyncEntity,
  type OfflineSyncQueueItem,
} from './offlineDb';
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

  if (item.entity === 'expense_categories') {
    const cleanPayload: Record<string, unknown> = { ...payload };
    delete cleanPayload._localId;
    delete cleanPayload._offlineSyncStatus;
    delete cleanPayload._offlineSyncError;

    const resolvedIsActive = cleanPayload.is_active !== false;
    const apiPayload: Record<string, unknown> = {
      name: String(cleanPayload.name || ''),
      description: String(cleanPayload.description || ''),
      is_active: resolvedIsActive,
    };

    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempExpenseCategoryId(targetId)) {
        await deleteOfflineExpenseCategory(item.localId);
        return;
      }

      const res: any = await api.createExpenseCategoryApi(apiPayload as any);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to create expense category on server');
      }
      const serverId = extractRecordId(res);
      if (!serverId || isTempExpenseCategoryId(serverId)) {
        throw new Error('Server did not return a valid expense category ID; reconciliation required before retry');
      }

      const numericServerId = Number(serverId) || serverId;
      item.serverId = serverId;
      await putSyncQueueItem(item);
      await rememberOfflineIdMap('expense_categories', item.localId, serverId);
      await deleteOfflineExpenseCategory(item.localId);
      const created = res?.data || { ...apiPayload, id: numericServerId };
      await saveOfflineExpenseCategories([{ ...created, id: numericServerId }]);

      const cachedExpenses = await readOfflineExpenses();
      const updatedExpenses = cachedExpenses.filter((exp) => {
        const topMatches = String(exp.category_id ?? '') === String(item.localId);
        const nestedMatches = String(exp.category?.id ?? '') === String(item.localId);
        return topMatches || nestedMatches;
      }).map((exp) => ({
        ...exp,
        category_id: numericServerId,
        ...(exp.category && typeof exp.category === 'object'
          ? { category: { ...exp.category, id: numericServerId, name: created.name || exp.category.name } }
          : {}),
      }));
      if (updatedExpenses.length > 0) {
        await saveOfflineExpenses(updatedExpenses);
      }

      const scopeQueue = await readScopeSyncQueue();
      const dependentExpenseQueue = scopeQueue.filter(
        (q) =>
          q.entity === 'expenses' &&
          q.status !== 'syncing' &&
          String(q.payload?.category_id ?? '') === String(item.localId)
      );
      for (const qItem of dependentExpenseQueue) {
        await putSyncQueueItem({
          ...qItem,
          payload: {
            ...qItem.payload,
            category_id: numericServerId,
            ...(created.name ? { category_name: created.name } : {}),
          },
        });
      }
      return;
    }

    if (item.action === 'update') {
      if (isTempExpenseCategoryId(targetId)) {
        throw new Error('Expense category is waiting for initial creation sync');
      }
      const res: any = await api.updateExpenseCategoryApi(targetId, apiPayload as any);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to update expense category on server');
      }
      const updated = res?.data || { ...apiPayload, id: Number(targetId) || targetId };
      await saveOfflineExpenseCategories([{ ...updated, id: Number(targetId) || updated.id }]);
      return;
    }

    if (item.action === 'delete') {
      if (!isTempExpenseCategoryId(targetId)) {
        try {
          await api.deleteExpenseCategoryApi(targetId);
        } catch (err: any) {
          const status = err?.response?.status ?? err?.status;
          if (status !== 404) {
            throw err;
          }
        }
      }
      await deleteOfflineExpenseCategory(item.localId);
      await deleteOfflineExpenseCategory(targetId);
      return;
    }
  }

  if (item.entity === 'expense_vendors') {
    const cleanPayload: Record<string, unknown> = { ...payload };
    delete cleanPayload._localId;
    delete cleanPayload._offlineSyncStatus;
    delete cleanPayload._offlineSyncError;

    const apiPayload: Record<string, unknown> = {
      name: String(cleanPayload.name || ''),
      vendor_type: String(cleanPayload.vendor_type || 'expenses'),
      contact_person: cleanPayload.contact_person != null ? String(cleanPayload.contact_person) : '',
      phone: cleanPayload.phone != null ? String(cleanPayload.phone) : '',
      email: cleanPayload.email != null ? String(cleanPayload.email) : '',
      address: cleanPayload.address != null ? String(cleanPayload.address) : '',
      gst_number: cleanPayload.gst_number != null ? String(cleanPayload.gst_number) : '',
      service_type: cleanPayload.service_type != null ? String(cleanPayload.service_type) : '',
      is_active: cleanPayload.is_active !== false,
    };

    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempVendorId(targetId)) {
        await deleteOfflineExpenseVendor(item.localId);
        return;
      }

      const res: any = await api.createExpenseVendorApi(apiPayload as any);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to create vendor on server');
      }
      const serverId = extractRecordId(res);
      if (!serverId || isTempVendorId(serverId)) {
        throw new Error('Server did not return a valid vendor ID; reconciliation required before retry');
      }

      const numericServerId = Number(serverId) || serverId;
      item.serverId = serverId;
      await putSyncQueueItem(item);
      await rememberOfflineIdMap('expense_vendors', item.localId, serverId);
      await deleteOfflineExpenseVendor(item.localId);
      const created = res?.data || { ...apiPayload, id: numericServerId };
      await saveOfflineExpenseVendors([{ ...created, id: numericServerId }]);

      const cachedExpenses = await readOfflineExpenses();
      const updatedExpenses = cachedExpenses.filter((exp) => {
        const topMatches = String(exp.vendor_id ?? '') === String(item.localId);
        const nestedMatches = String(exp.vendor?.id ?? '') === String(item.localId);
        return topMatches || nestedMatches;
      }).map((exp) => ({
        ...exp,
        vendor_id: numericServerId,
        ...(exp.vendor && typeof exp.vendor === 'object'
          ? { vendor: { ...exp.vendor, id: numericServerId, name: created.name || exp.vendor.name } }
          : {}),
      }));
      if (updatedExpenses.length > 0) {
        await saveOfflineExpenses(updatedExpenses);
      }

      const scopeQueue = await readScopeSyncQueue();
      const dependentExpenseQueue = scopeQueue.filter(
        (q) =>
          q.entity === 'expenses' &&
          q.status !== 'syncing' &&
          String(q.payload?.vendor_id ?? '') === String(item.localId)
      );
      for (const qItem of dependentExpenseQueue) {
        await putSyncQueueItem({
          ...qItem,
          payload: {
            ...qItem.payload,
            vendor_id: numericServerId,
            ...(created.name ? { vendor_name: created.name } : {}),
          },
        });
      }
      return;
    }

    if (item.action === 'update') {
      if (isTempVendorId(targetId)) {
        throw new Error('Vendor is waiting for initial creation sync');
      }
      const res: any = await api.updateVendorApi(targetId, apiPayload as any);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to update vendor on server');
      }
      const updated = res?.data || { ...apiPayload, id: Number(targetId) || targetId };
      await saveOfflineExpenseVendors([{ ...updated, id: Number(targetId) || updated.id }]);
      return;
    }

    if (item.action === 'delete') {
      if (!isTempVendorId(targetId)) {
        try {
          await api.deleteVendorApi(targetId);
        } catch (err: any) {
          const status = err?.response?.status ?? err?.status;
          if (status !== 404) {
            throw err;
          }
        }
      }
      await deleteOfflineExpenseVendor(item.localId);
      await deleteOfflineExpenseVendor(targetId);
      return;
    }
  }

  if (item.entity === 'transactions') {
    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempTransactionId(targetId)) {
        await deleteOfflineTransaction(item.localId);
        return;
      }

      const apiPayload: Record<string, unknown> = {
        billing_id: Number(payload.billing_id),
        amount: Number(payload.amount),
        payment_method: String(payload.payment_method || 'cash'),
        ...(payload.transaction_ref ? { transaction_ref: String(payload.transaction_ref) } : {}),
        ...(payload.payment_date ? { payment_date: String(payload.payment_date) } : {}),
        ...(payload.status ? { status: String(payload.status) } : {}),
        is_refund: Boolean(payload.is_refund),
        ...(payload.refund_reason ? { refund_reason: String(payload.refund_reason) } : {}),
      };

      let res: any;
      try {
        res = await api.createTransactionApi(apiPayload as any);
      } catch (err: any) {
        const status = err?.response?.status ?? err?.status;
        if (typeof status === 'number' && status >= 400 && status < 500) {
          throw err;
        }
        const uncertainErr = new Error(
          err?.message || 'Transaction create outcome is uncertain; manual reconciliation required before retry'
        ) as Error & { requiresReconciliation?: boolean };
        uncertainErr.requiresReconciliation = true;
        throw uncertainErr;
      }

      if (!res?.success) {
        throw new Error(res?.message || 'Failed to create transaction on server');
      }
      const serverId = extractRecordId(res);
      if (!serverId || isTempTransactionId(serverId)) {
        const uncertainErr = new Error(
          'Server did not return a valid transaction ID; manual reconciliation required before retry'
        ) as Error & { requiresReconciliation?: boolean };
        uncertainErr.requiresReconciliation = true;
        throw uncertainErr;
      }

      item.serverId = serverId;
      item.requiresReconciliation = false;
      await putSyncQueueItem(item);
      await rememberOfflineIdMap('transactions', item.localId, serverId);
      await deleteOfflineTransaction(item.localId);
      const created = res?.data || { ...apiPayload, id: Number(serverId) || serverId };
      await saveOfflineTransactions([{ ...created, id: Number(serverId) || created.id }]);
      return;
    }

    if (item.action === 'update') {
      if (isTempTransactionId(targetId)) {
        throw new Error('Transaction is waiting for initial creation sync');
      }
      const cleanPayload: Record<string, unknown> = {};
      if (payload.transaction_ref !== undefined) {
        cleanPayload.transaction_ref = String(payload.transaction_ref);
      }
      if (payload.payment_date !== undefined) {
        cleanPayload.payment_date = String(payload.payment_date);
      }
      if (payload.payment_method !== undefined) {
        cleanPayload.payment_method = String(payload.payment_method);
      }
      const res: any = await api.updateTransactionApi(targetId, cleanPayload as any);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to update transaction on server');
      }
      if (res?.data && res.data.id != null) {
        await saveOfflineTransactions([res.data as Record<string, unknown>]);
      }
      return;
    }

    if (item.action === 'delete') {
      if (!isTempTransactionId(targetId)) {
        throw new Error('Server-confirmed transaction deletion is not supported offline');
      }
      await deleteOfflineTransaction(item.localId);
      await deleteOfflineTransaction(targetId);
      return;
    }
  }

  if (item.entity === 'transaction_histories') {
    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempHistoryId(targetId)) {
        await deleteOfflineTransactionHistory(item.localId);
        return;
      }

      let resolvedTransactionId = payload.transaction_id;
      if (resolvedTransactionId != null && isTempTransactionId(String(resolvedTransactionId))) {
        const mappedTxnId = await resolveOfflineServerId('transactions', String(resolvedTransactionId));
        if (isTempTransactionId(mappedTxnId)) {
          throw new Error('Linked transaction is waiting for initial creation sync');
        }
        resolvedTransactionId = Number(mappedTxnId) || mappedTxnId;
      }

      const apiPayload: Record<string, unknown> = {
        event_type: String(payload.event_type || 'Payment Received'),
        ...(resolvedTransactionId !== undefined && resolvedTransactionId !== null && resolvedTransactionId !== ''
          ? { transaction_id: resolvedTransactionId }
          : {}),
        ...(payload.reference_no ? { reference_no: String(payload.reference_no) } : {}),
        description: String(payload.description || ''),
        amount: Number(payload.amount) || 0,
        status: String(payload.status || 'completed'),
        ...(payload.source_module ? { source_module: String(payload.source_module) } : {}),
        ...(payload.source_id !== undefined && payload.source_id !== null && payload.source_id !== ''
          ? { source_id: Number(payload.source_id) }
          : {}),
        event_date: String(payload.event_date || new Date().toISOString()),
      };

      let res: any;
      try {
        res = await api.createTransactionHistoryApi(apiPayload as any);
      } catch (err: any) {
        const status = err?.response?.status ?? err?.status;
        if (typeof status === 'number' && status >= 400 && status < 500) {
          throw err;
        }
        const uncertainErr = new Error(
          err?.message || 'Transaction history create outcome is uncertain; manual reconciliation required before retry'
        ) as Error & { requiresReconciliation?: boolean };
        uncertainErr.requiresReconciliation = true;
        throw uncertainErr;
      }

      if (!res?.success) {
        throw new Error(res?.message || 'Failed to create transaction history entry on server');
      }
      const serverId = extractRecordId(res);
      if (!serverId || isTempHistoryId(serverId)) {
        const uncertainErr = new Error(
          'Server did not return a valid history ID; manual reconciliation required before retry'
        ) as Error & { requiresReconciliation?: boolean };
        uncertainErr.requiresReconciliation = true;
        throw uncertainErr;
      }

      item.serverId = serverId;
      item.requiresReconciliation = false;
      await putSyncQueueItem(item);
      await rememberOfflineIdMap('transaction_histories', item.localId, serverId);
      await deleteOfflineTransactionHistory(item.localId);
      const created = res?.data || { ...apiPayload, id: Number(serverId) || serverId };
      await saveOfflineTransactionHistories([{ ...created, id: Number(serverId) || created.id }]);
      return;
    }
  }

  if (item.entity === 'bills') {
    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempBillId(targetId)) {
        await deleteOfflineBill(item.localId);
        return;
      }

      let res: any;
      try {
        try {
          res = await api.createBillApi(payload as any);
        } catch (firstErr: any) {
          const msg = String(firstErr?.response?.data?.detail || firstErr?.response?.data?.message || firstErr?.message || '');
          if ((/completed/i.test(msg) || /appointment/i.test(msg)) && payload.appointment_id) {
            const fallbackPayload: Record<string, unknown> = {
              ...payload,
              appointment_id: null,
              appointmentId: null,
            };
            res = await api.createBillApi(fallbackPayload as any);
          } else {
            throw firstErr;
          }
        }
      } catch (err: any) {
        const status = err?.response?.status ?? err?.status;
        if (typeof status === 'number' && status >= 400 && status < 500) {
          throw err;
        }
        const uncertainErr = new Error(
          err?.message || 'Bill create outcome is uncertain; manual reconciliation required before retry'
        ) as Error & { requiresReconciliation?: boolean };
        uncertainErr.requiresReconciliation = true;
        throw uncertainErr;
      }

      if (!res?.success) {
        throw new Error(res?.message || 'Failed to create bill on server');
      }
      const serverId = extractRecordId(res);
      if (!serverId || isTempBillId(serverId)) {
        const uncertainErr = new Error(
          'Server did not return a valid bill ID; manual reconciliation required before retry'
        ) as Error & { requiresReconciliation?: boolean };
        uncertainErr.requiresReconciliation = true;
        throw uncertainErr;
      }

      item.serverId = serverId;
      item.requiresReconciliation = false;
      await putSyncQueueItem(item);
      await rememberOfflineIdMap('bills', item.localId, serverId);
      await deleteOfflineBill(item.localId);
      const created = res?.data || { ...payload, id: Number(serverId) || serverId };
      await saveOfflineBills([{ ...created, id: Number(serverId) || created.id }]);
      return;
    }

    if (item.action === 'update') {
      if (isTempBillId(targetId)) {
        throw new Error('Bill is waiting for initial creation sync');
      }
      const res: any =
        item.apiKind === 'updatePharmacyInvoice'
          ? await api.updatePharmacyInvoiceApi(targetId, payload as any)
          : await api.updateBillApi(targetId, payload as any);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to update bill on server');
      }
      const updated = res?.data || { ...payload, id: Number(targetId) || targetId };
      await saveOfflineBills([{ ...updated, id: Number(targetId) || updated.id }]);
      return;
    }

    if (item.action === 'delete') {
      if (isTempBillId(targetId)) {
        await deleteOfflineBill(item.localId);
        await deleteOfflineBill(targetId);
        return;
      }
      const res: any =
        item.apiKind === 'deletePharmacyInvoice'
          ? await api.deletePharmacyInvoiceApi(targetId)
          : await api.deleteBillApi(targetId);
      if (!res?.success) {
        throw new Error(res?.message || 'Failed to delete bill on server');
      }
      await deleteOfflineBill(item.localId);
      await deleteOfflineBill(targetId);
      return;
    }
  }

  if (item.entity === 'pharmacy_invoices') {
    if (item.action === 'create') {
      if (targetId !== item.localId && !isTempPharmacyInvoiceId(targetId)) {
        await deleteOfflinePharmacyInvoice(item.localId);
        return;
      }

      let res: any;
      try {
        res = await api.createInvoiceApi(payload as any);
      } catch (err: any) {
        const status = err?.response?.status ?? err?.status;
        if (typeof status === 'number' && status >= 400 && status < 500) {
          throw err;
        }
        const uncertainErr = new Error(
          err?.message || 'Pharmacy invoice create outcome is uncertain; manual reconciliation required before retry'
        ) as Error & { requiresReconciliation?: boolean };
        uncertainErr.requiresReconciliation = true;
        throw uncertainErr;
      }

      if (res && typeof res === 'object' && 'success' in res && res.success === false) {
        throw new Error(res?.message || 'Failed to create pharmacy invoice on server');
      }
      const serverId = extractRecordId(res);
      if (!serverId || isTempPharmacyInvoiceId(serverId)) {
        const uncertainErr = new Error(
          'Server did not return a valid pharmacy invoice ID; manual reconciliation required before retry'
        ) as Error & { requiresReconciliation?: boolean };
        uncertainErr.requiresReconciliation = true;
        throw uncertainErr;
      }

      item.serverId = serverId;
      item.requiresReconciliation = false;
      await putSyncQueueItem(item);
      await rememberOfflineIdMap('pharmacy_invoices', item.localId, serverId);
      await deleteOfflinePharmacyInvoice(item.localId);
      const created = res?.data?.data ?? res?.data ?? res ?? { ...payload, id: Number(serverId) || serverId };
      await saveOfflinePharmacyInvoices([{ ...created, id: Number(serverId) || created.id }]);
      return;
    }

    if (item.action === 'update') {
      if (isTempPharmacyInvoiceId(targetId)) {
        throw new Error('Pharmacy invoice is waiting for initial creation sync');
      }
      const res: any = await api.updateInvoiceApi(targetId, payload as any);
      if (res && typeof res === 'object' && 'success' in res && res.success === false) {
        throw new Error(res?.message || 'Failed to update pharmacy invoice on server');
      }
      const updated = res?.data?.data ?? res?.data ?? res ?? { ...payload, id: Number(targetId) || targetId };
      await saveOfflinePharmacyInvoices([{ ...updated, id: Number(targetId) || updated.id }]);
      return;
    }

    if (item.action === 'delete') {
      if (isTempPharmacyInvoiceId(targetId)) {
        await deleteOfflinePharmacyInvoice(item.localId);
        await deleteOfflinePharmacyInvoice(targetId);
        return;
      }
      const res: any = await api.deleteInvoiceApi(targetId);
      if (res && typeof res === 'object' && 'success' in res && res.success === false) {
        throw new Error(res?.message || 'Failed to delete pharmacy invoice on server');
      }
      await deleteOfflinePharmacyInvoice(item.localId);
      await deleteOfflinePharmacyInvoice(targetId);
      return;
    }
  }
}

function readAnyApiAccessToken(): string | null {
  if (typeof localStorage === 'undefined') return null;
  return (
    localStorage.getItem('access_token') ||
    localStorage.getItem('token') ||
    localStorage.getItem('auth_token') ||
    localStorage.getItem('jwt')
  );
}

/**
 * Retries a failed sync queue item for an entity/localId when it is safe to retry
 * (never retries items flagged with `requiresReconciliation`).
 */
export async function retryFailedOfflineEntity(
  entity: OfflineSyncEntity,
  localId: string | number
): Promise<boolean> {
  if (!isBrowserOnline()) return false;
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return false;

  const targetLocalId = String(localId);
  const items = await readScopeSyncQueue(scope);
  const retryable = items.filter(
    (q) =>
      q.entity === entity &&
      String(q.localId) === targetLocalId &&
      q.status === 'failed' &&
      !q.requiresReconciliation
  );
  if (retryable.length === 0) return false;

  for (const item of retryable) {
    item.status = 'pending';
    item.error = undefined;
    await putSyncQueueItem(item);
  }
  await notifyPendingCount();
  await drainOfflineSyncQueue();
  return true;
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
