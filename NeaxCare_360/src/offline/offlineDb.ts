import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Patient } from '@/api/api';
import type { Appointment } from '@/data/appointments';
import type { VerifiedOfflineSessionRecord } from './offlineAuthTypes';
import {
  getOfflineDataScope,
  isOfflineScopeAuthenticated,
  makeOfflineRecordKey,
  type OfflineDataScope,
} from './offlineScope';

export const OFFLINE_DB_NAME = 'nexacare_offline_db';
export const OFFLINE_DB_VERSION = 3;

export type OfflineStoreName = 'patients' | 'appointments' | 'doctors';
export type OfflineSyncEntity = 'patients' | 'appointments';
export type OfflineSyncAction = 'create' | 'update' | 'delete';
export type OfflineSyncStatus = 'pending' | 'syncing' | 'failed';
export type OfflineRecordSyncStatus = 'synced' | 'pending' | 'failed';

export type OfflineAppointmentApiKind =
  | 'create'
  | 'update'
  | 'delete'
  | 'confirm'
  | 'checkIn'
  | 'checkOut'
  | 'reschedule';

export interface OfflineMetadataRecord {
  key: string;
  store: OfflineStoreName;
  scopeKey: string;
  lastSyncedAt: number;
  recordCount: number;
}

export interface OfflineEntityRecord<T> {
  cacheKey: string;
  scopeKey: string;
  recordId: string;
  record: T;
  savedAt: number;
  syncStatus?: OfflineRecordSyncStatus;
  pendingAction?: OfflineSyncAction;
}

export interface OfflineSyncQueueItem {
  id: string;
  scopeKey: string;
  entity: OfflineSyncEntity;
  action: OfflineSyncAction;
  apiKind: string;
  localId: string;
  serverId: string | null;
  payload: Record<string, unknown>;
  createdAt: number;
  status: OfflineSyncStatus;
  error?: string;
}

export interface OfflineIdMapRecord {
  key: string;
  entity: OfflineSyncEntity;
  localId: string;
  serverId: string;
}

interface NexaCareOfflineDB extends DBSchema {
  patients: {
    key: string;
    value: OfflineEntityRecord<Patient>;
    indexes: { 'by-scope': string };
  };
  appointments: {
    key: string;
    value: OfflineEntityRecord<Appointment>;
    indexes: { 'by-scope': string };
  };
  doctors: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  metadata: {
    key: string;
    value: OfflineMetadataRecord;
  };
  auth_sessions: {
    key: string;
    value: VerifiedOfflineSessionRecord;
    indexes: { 'by-phone': string };
  };
  sync_queue: {
    key: string;
    value: OfflineSyncQueueItem;
    indexes: { 'by-scope': string; 'by-status': string };
  };
  id_map: {
    key: string;
    value: OfflineIdMapRecord;
  };
}

let dbPromise: Promise<IDBPDatabase<NexaCareOfflineDB>> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

export async function getOfflineDb(): Promise<IDBPDatabase<NexaCareOfflineDB> | null> {
  if (!isIndexedDbAvailable()) return null;
  if (!dbPromise) {
    dbPromise = openDB<NexaCareOfflineDB>(OFFLINE_DB_NAME, OFFLINE_DB_VERSION, {
      upgrade(db, _oldVersion, _newVersion, transaction) {
        if (!db.objectStoreNames.contains('patients')) {
          const patients = db.createObjectStore('patients', { keyPath: 'cacheKey' });
          patients.createIndex('by-scope', 'scopeKey');
        }
        if (!db.objectStoreNames.contains('appointments')) {
          const appointments = db.createObjectStore('appointments', { keyPath: 'cacheKey' });
          appointments.createIndex('by-scope', 'scopeKey');
        }
        if (!db.objectStoreNames.contains('doctors')) {
          const doctors = db.createObjectStore('doctors', { keyPath: 'cacheKey' });
          doctors.createIndex('by-scope', 'scopeKey');
        }
        if (!db.objectStoreNames.contains('metadata')) {
          db.createObjectStore('metadata', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('auth_sessions')) {
          const auth = db.createObjectStore('auth_sessions', { keyPath: 'email' });
          auth.createIndex('by-phone', 'phone');
        } else {
          const auth = transaction.objectStore('auth_sessions');
          if (!auth.indexNames.contains('by-phone')) {
            auth.createIndex('by-phone', 'phone');
          }
        }
        if (!db.objectStoreNames.contains('sync_queue')) {
          const queue = db.createObjectStore('sync_queue', { keyPath: 'id' });
          queue.createIndex('by-scope', 'scopeKey');
          queue.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('id_map')) {
          db.createObjectStore('id_map', { keyPath: 'key' });
        }
      },
    }).catch((err) => {
      console.warn('Failed to open offline IndexedDB:', err);
      dbPromise = null;
      throw err;
    });
  }
  try {
    return await dbPromise;
  } catch {
    return null;
  }
}

function metadataKey(store: OfflineStoreName, scopeKey: string): string {
  return `${store}:${scopeKey}`;
}

async function writeMetadata(
  db: IDBPDatabase<NexaCareOfflineDB>,
  store: OfflineStoreName,
  scope: OfflineDataScope,
  recordCount: number
): Promise<void> {
  const record: OfflineMetadataRecord = {
    key: metadataKey(store, scope.key),
    store,
    scopeKey: scope.key,
    lastSyncedAt: Date.now(),
    recordCount,
  };
  await db.put('metadata', record);
}

export async function getOfflineMetadata(
  store: OfflineStoreName,
  scope: OfflineDataScope = getOfflineDataScope()
): Promise<OfflineMetadataRecord | null> {
  try {
    const db = await getOfflineDb();
    if (!db) return null;
    return (await db.get('metadata', metadataKey(store, scope.key))) ?? null;
  } catch (err) {
    console.warn('Failed to read offline metadata:', err);
    return null;
  }
}

async function deleteScopeRecords(
  db: IDBPDatabase<NexaCareOfflineDB>,
  store: 'patients' | 'appointments' | 'doctors',
  scopeKey: string,
  keepPending = false
): Promise<void> {
  const rows = await db.getAllFromIndex(store, 'by-scope', scopeKey);
  const tx = db.transaction(store, 'readwrite');
  for (const row of rows) {
    if (keepPending && row.syncStatus === 'pending') continue;
    await tx.store.delete(row.cacheKey);
  }
  await tx.done;
}

export async function replaceOfflinePatients(records: Patient[]): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return 0;
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    await deleteScopeRecords(db, 'patients', scope.key, true);
    if (!records.length) {
      const remaining = await db.getAllFromIndex('patients', 'by-scope', scope.key);
      await writeMetadata(db, 'patients', scope, remaining.length);
      return remaining.length;
    }
    return saveOfflinePatients(records);
  } catch (err) {
    console.warn('Failed to replace cached patients:', err);
    return 0;
  }
}

export async function saveOfflinePatients(
  records: Patient[],
  options?: { pending?: boolean; pendingAction?: OfflineSyncAction }
): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || !Array.isArray(records) || records.length === 0) {
    return 0;
  }
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    const tx = db.transaction('patients', 'readwrite');
    let saved = 0;
    const now = Date.now();
    for (const record of records) {
      if (!record || record.id == null) continue;
      const recordId = String(record.id);
      const existing = await tx.store.get(makeOfflineRecordKey(scope.key, recordId));
      if (existing?.syncStatus === 'pending' && !options?.pending) continue;
      await tx.store.put({
        cacheKey: makeOfflineRecordKey(scope.key, recordId),
        scopeKey: scope.key,
        recordId,
        record,
        savedAt: now,
        syncStatus: options?.pending ? 'pending' : 'synced',
        pendingAction: options?.pendingAction,
      });
      saved += 1;
    }
    await tx.done;
    const allForScope = await db.getAllFromIndex('patients', 'by-scope', scope.key);
    await writeMetadata(db, 'patients', scope, allForScope.length);
    return saved;
  } catch (err) {
    console.warn('Failed to save patients to IndexedDB:', err);
    return 0;
  }
}

export async function readOfflinePatients(): Promise<Patient[]> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return [];
  try {
    const db = await getOfflineDb();
    if (!db) return [];
    const rows = await db.getAllFromIndex('patients', 'by-scope', scope.key);
    return rows.map((row) => row.record).filter(Boolean);
  } catch (err) {
    console.warn('Failed to read patients from IndexedDB:', err);
    return [];
  }
}

export async function deleteOfflinePatient(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('patients', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached patient:', err);
  }
}

export async function replaceOfflineAppointments(records: Appointment[]): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return 0;
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    await deleteScopeRecords(db, 'appointments', scope.key, true);
    if (!records.length) {
      const remaining = await db.getAllFromIndex('appointments', 'by-scope', scope.key);
      await writeMetadata(db, 'appointments', scope, remaining.length);
      return remaining.length;
    }
    return saveOfflineAppointments(records);
  } catch (err) {
    console.warn('Failed to replace cached appointments:', err);
    return 0;
  }
}

export async function saveOfflineAppointments(
  records: Appointment[],
  options?: { pending?: boolean; pendingAction?: OfflineSyncAction }
): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || !Array.isArray(records) || records.length === 0) {
    return 0;
  }
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    const tx = db.transaction('appointments', 'readwrite');
    let saved = 0;
    const now = Date.now();
    for (const record of records) {
      if (!record || record.id == null) continue;
      const recordId = String(record.id);
      const existing = await tx.store.get(makeOfflineRecordKey(scope.key, recordId));
      if (existing?.syncStatus === 'pending' && !options?.pending) continue;
      const safeRecord: Appointment = { ...record, document: undefined };
      await tx.store.put({
        cacheKey: makeOfflineRecordKey(scope.key, recordId),
        scopeKey: scope.key,
        recordId,
        record: safeRecord,
        savedAt: now,
        syncStatus: options?.pending ? 'pending' : 'synced',
        pendingAction: options?.pendingAction,
      });
      saved += 1;
    }
    await tx.done;
    const allForScope = await db.getAllFromIndex('appointments', 'by-scope', scope.key);
    await writeMetadata(db, 'appointments', scope, allForScope.length);
    return saved;
  } catch (err) {
    console.warn('Failed to save appointments to IndexedDB:', err);
    return 0;
  }
}

export async function readOfflineAppointments(): Promise<Appointment[]> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return [];
  try {
    const db = await getOfflineDb();
    if (!db) return [];
    const rows = await db.getAllFromIndex('appointments', 'by-scope', scope.key);
    return rows.map((row) => row.record).filter(Boolean);
  } catch (err) {
    console.warn('Failed to read appointments from IndexedDB:', err);
    return [];
  }
}

export async function deleteOfflineAppointment(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('appointments', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached appointment:', err);
  }
}

export async function saveOfflineDoctors(records: Array<Record<string, unknown>>): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || !Array.isArray(records) || records.length === 0) {
    return 0;
  }
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    await deleteScopeRecords(db, 'doctors', scope.key, false);
    const tx = db.transaction('doctors', 'readwrite');
    let saved = 0;
    const now = Date.now();
    for (const record of records) {
      if (!record || record.id == null) continue;
      const recordId = String(record.id);
      await tx.store.put({
        cacheKey: makeOfflineRecordKey(scope.key, recordId),
        scopeKey: scope.key,
        recordId,
        record,
        savedAt: now,
        syncStatus: 'synced',
      });
      saved += 1;
    }
    await tx.done;
    await writeMetadata(db, 'doctors', scope, saved);
    return saved;
  } catch (err) {
    console.warn('Failed to save doctors to IndexedDB:', err);
    return 0;
  }
}

export async function readOfflineDoctors(): Promise<Array<Record<string, unknown>>> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return [];
  try {
    const db = await getOfflineDb();
    if (!db) return [];
    const rows = await db.getAllFromIndex('doctors', 'by-scope', scope.key);
    return rows.map((row) => row.record).filter(Boolean);
  } catch (err) {
    console.warn('Failed to read doctors from IndexedDB:', err);
    return [];
  }
}

function idMapKey(entity: OfflineSyncEntity, localId: string, scopeKey: string): string {
  return `${scopeKey}::${entity}::${localId}`;
}

export async function rememberOfflineIdMap(
  entity: OfflineSyncEntity,
  localId: string,
  serverId: string
): Promise<void> {
  const scope = getOfflineDataScope();
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.put('id_map', {
      key: idMapKey(entity, String(localId), scope.key),
      entity,
      localId: String(localId),
      serverId: String(serverId),
    });
  } catch (err) {
    console.warn('Failed to save offline id map:', err);
  }
}

export async function resolveOfflineServerId(
  entity: OfflineSyncEntity,
  localId: string | number
): Promise<string> {
  const id = String(localId);
  const scope = getOfflineDataScope();
  try {
    const db = await getOfflineDb();
    if (!db) return id;
    const mapped = await db.get('id_map', idMapKey(entity, id, scope.key));
    return mapped?.serverId || id;
  } catch {
    return id;
  }
}

export async function putSyncQueueItem(item: OfflineSyncQueueItem): Promise<void> {
  const db = await getOfflineDb();
  if (!db) return;
  await db.put('sync_queue', item);
}

export async function getSyncQueueItem(id: string): Promise<OfflineSyncQueueItem | null> {
  const db = await getOfflineDb();
  if (!db) return null;
  return (await db.get('sync_queue', id)) ?? null;
}

export async function deleteSyncQueueItem(id: string): Promise<void> {
  const db = await getOfflineDb();
  if (!db) return;
  await db.delete('sync_queue', id);
}

export async function readScopeSyncQueue(
  scope: OfflineDataScope = getOfflineDataScope()
): Promise<OfflineSyncQueueItem[]> {
  try {
    const db = await getOfflineDb();
    if (!db) return [];
    const rows = await db.getAllFromIndex('sync_queue', 'by-scope', scope.key);
    return rows.sort((a, b) => a.createdAt - b.createdAt);
  } catch (err) {
    console.warn('Failed to read sync queue:', err);
    return [];
  }
}

export async function countPendingSyncItems(
  scope: OfflineDataScope = getOfflineDataScope()
): Promise<number> {
  const rows = await readScopeSyncQueue(scope);
  return rows.filter((row) => row.status === 'pending' || row.status === 'failed').length;
}

export async function clearOfflineStore(store: OfflineStoreName): Promise<void> {
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.clear(store);
  } catch (err) {
    console.warn(`Failed to clear offline store ${store}:`, err);
  }
}

/** Removes cached clinical data, metadata, and sealed auth sessions. Used on logout / confirmed 401. */
export async function clearAllOfflineData(): Promise<void> {
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await Promise.all([
      db.clear('patients'),
      db.clear('appointments'),
      db.clear('doctors'),
      db.clear('metadata'),
      db.clear('auth_sessions'),
      db.clear('sync_queue'),
      db.clear('id_map'),
    ]);
  } catch (err) {
    console.warn('Failed to clear offline IndexedDB:', err);
  }
}
