import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Patient } from '@/api/api';
import type { Appointment } from '@/data/appointments';
import type { ActiveDischarge } from '@/types/discharge';
import type { VerifiedOfflineSessionRecord } from './offlineAuthTypes';
import {
  getOfflineDataScope,
  isOfflineScopeAuthenticated,
  makeOfflineRecordKey,
  type OfflineDataScope,
} from './offlineScope';

export const OFFLINE_DB_NAME = 'nexacare_offline_db';
/** Must be >= any version already in the browser (v14 adds pharmacy_invoices store). */
export const OFFLINE_DB_VERSION = 14;

export type OfflineStoreName =
  | 'patients'
  | 'appointments'
  | 'doctors'
  | 'discharges'
  | 'doctor_schedules'
  | 'prescriptions'
  | 'medicines'
  | 'medical_records'
  | 'medical_record_files'
  | 'lab_orders'
  | 'lab_tests'
  | 'departments'
  | 'expenses'
  | 'expense_categories'
  | 'expense_vendors'
  | 'transactions'
  | 'transaction_histories'
  | 'bills'
  | 'pharmacy_invoices';
export type OfflineSyncEntity =
  | 'patients'
  | 'appointments'
  | 'discharges'
  | 'prescriptions'
  | 'medical_records'
  | 'lab_orders'
  | 'expenses'
  | 'expense_categories'
  | 'expense_vendors'
  | 'transactions'
  | 'transaction_histories'
  | 'bills'
  | 'pharmacy_invoices';
export type OfflineSyncAction = 'create' | 'update' | 'delete';
export type OfflineSyncStatus = 'pending' | 'syncing' | 'failed';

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
  requiresReconciliation?: boolean;
}

export interface OfflineIdMapRecord {
  key: string;
  entity: OfflineSyncEntity;
  localId: string;
  serverId: string;
}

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
}

export interface OfflineMedicalRecordFile {
  cacheKey: string;
  scopeKey: string;
  recordId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  blob: Blob;
  savedAt: number;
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
  prescriptions: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  medicines: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  medical_records: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  medical_record_files: {
    key: string;
    value: OfflineMedicalRecordFile;
    indexes: { 'by-scope': string };
  };
  lab_orders: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  lab_tests: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  expenses: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  expense_categories: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  expense_vendors: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  transactions: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  transaction_histories: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  bills: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  pharmacy_invoices: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  departments: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  discharges: {
    key: string;
    value: OfflineEntityRecord<ActiveDischarge>;
    indexes: { 'by-scope': string };
  };
  doctor_schedules: {
    key: string;
    value: OfflineEntityRecord<unknown[]>;
    indexes: { 'by-scope': string };
  };
  prescriptions: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  medicines: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  medical_records: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  medical_record_files: {
    key: string;
    value: OfflineMedicalRecordFile;
    indexes: { 'by-scope': string };
  };
  lab_orders: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  lab_tests: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  expenses: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  expense_categories: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  expense_vendors: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  transactions: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  transaction_histories: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  bills: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  pharmacy_invoices: {
    key: string;
    value: OfflineEntityRecord<Record<string, unknown>>;
    indexes: { 'by-scope': string };
  };
  departments: {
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

function ensureOfflineStores(
  db: IDBPDatabase<NexaCareOfflineDB>,
  transaction: { objectStore: (name: 'auth_sessions') => { indexNames: DOMStringList; createIndex: (name: 'by-phone', key: 'phone') => unknown } }
) {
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
  if (!db.objectStoreNames.contains('prescriptions')) {
    const prescriptions = db.createObjectStore('prescriptions', { keyPath: 'cacheKey' });
    prescriptions.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('medicines')) {
    const medicines = db.createObjectStore('medicines', { keyPath: 'cacheKey' });
    medicines.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('medical_records')) {
    const medicalRecords = db.createObjectStore('medical_records', { keyPath: 'cacheKey' });
    medicalRecords.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('medical_record_files')) {
    const medicalRecordFiles = db.createObjectStore('medical_record_files', { keyPath: 'cacheKey' });
    medicalRecordFiles.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('lab_orders')) {
    const labOrders = db.createObjectStore('lab_orders', { keyPath: 'cacheKey' });
    labOrders.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('lab_tests')) {
    const labTests = db.createObjectStore('lab_tests', { keyPath: 'cacheKey' });
    labTests.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('departments')) {
    const departments = db.createObjectStore('departments', { keyPath: 'cacheKey' });
    departments.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('expenses')) {
    const expenses = db.createObjectStore('expenses', { keyPath: 'cacheKey' });
    expenses.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('expense_categories')) {
    const expenseCategories = db.createObjectStore('expense_categories', { keyPath: 'cacheKey' });
    expenseCategories.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('expense_vendors')) {
    const expenseVendors = db.createObjectStore('expense_vendors', { keyPath: 'cacheKey' });
    expenseVendors.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('transactions')) {
    const transactions = db.createObjectStore('transactions', { keyPath: 'cacheKey' });
    transactions.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('transaction_histories')) {
    const histories = db.createObjectStore('transaction_histories', { keyPath: 'cacheKey' });
    histories.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('bills')) {
    const bills = db.createObjectStore('bills', { keyPath: 'cacheKey' });
    bills.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('pharmacy_invoices')) {
    const pharmacyInvoices = db.createObjectStore('pharmacy_invoices', { keyPath: 'cacheKey' });
    pharmacyInvoices.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('discharges')) {
    const discharges = db.createObjectStore('discharges', { keyPath: 'cacheKey' });
    discharges.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('doctor_schedules')) {
    const schedules = db.createObjectStore('doctor_schedules', { keyPath: 'cacheKey' });
    schedules.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('prescriptions')) {
    const prescriptions = db.createObjectStore('prescriptions', { keyPath: 'cacheKey' });
    prescriptions.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('medicines')) {
    const medicines = db.createObjectStore('medicines', { keyPath: 'cacheKey' });
    medicines.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('medical_records')) {
    const medicalRecords = db.createObjectStore('medical_records', { keyPath: 'cacheKey' });
    medicalRecords.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('medical_record_files')) {
    const medicalRecordFiles = db.createObjectStore('medical_record_files', { keyPath: 'cacheKey' });
    medicalRecordFiles.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('lab_orders')) {
    const labOrders = db.createObjectStore('lab_orders', { keyPath: 'cacheKey' });
    labOrders.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('lab_tests')) {
    const labTests = db.createObjectStore('lab_tests', { keyPath: 'cacheKey' });
    labTests.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('departments')) {
    const departments = db.createObjectStore('departments', { keyPath: 'cacheKey' });
    departments.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('expenses')) {
    const expenses = db.createObjectStore('expenses', { keyPath: 'cacheKey' });
    expenses.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('expense_categories')) {
    const expenseCategories = db.createObjectStore('expense_categories', { keyPath: 'cacheKey' });
    expenseCategories.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('expense_vendors')) {
    const expenseVendors = db.createObjectStore('expense_vendors', { keyPath: 'cacheKey' });
    expenseVendors.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('transactions')) {
    const transactions = db.createObjectStore('transactions', { keyPath: 'cacheKey' });
    transactions.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('transaction_histories')) {
    const histories = db.createObjectStore('transaction_histories', { keyPath: 'cacheKey' });
    histories.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('bills')) {
    const bills = db.createObjectStore('bills', { keyPath: 'cacheKey' });
    bills.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('pharmacy_invoices')) {
    const pharmacyInvoices = db.createObjectStore('pharmacy_invoices', { keyPath: 'cacheKey' });
    pharmacyInvoices.createIndex('by-scope', 'scopeKey');
  }
  if (!db.objectStoreNames.contains('metadata')) {
    db.createObjectStore('metadata', { keyPath: 'key' });
  }
  if (!db.objectStoreNames.contains('auth_sessions')) {
    const auth = db.createObjectStore('auth_sessions', { keyPath: 'email' });
    auth.createIndex('by-phone', 'phone');
  } else if (!transaction.objectStore('auth_sessions').indexNames.contains('by-phone')) {
    transaction.objectStore('auth_sessions').createIndex('by-phone', 'phone');
  }
  if (!db.objectStoreNames.contains('sync_queue')) {
    const queue = db.createObjectStore('sync_queue', { keyPath: 'id' });
    queue.createIndex('by-scope', 'scopeKey');
    queue.createIndex('by-status', 'status');
  }
  if (!db.objectStoreNames.contains('id_map')) {
    db.createObjectStore('id_map', { keyPath: 'key' });
  }
}

const REQUIRED_ENTITY_STORES: OfflineStoreName[] = [
  'patients',
  'appointments',
  'doctors',
  'prescriptions',
  'medicines',
  'medical_records',
  'medical_record_files',
  'lab_orders',
  'lab_tests',
  'departments',
  'expenses',
  'expense_categories',
  'expense_vendors',
  'transactions',
  'transaction_histories',
  'bills',
  'pharmacy_invoices',
  'discharges',
  'doctor_schedules',
];

export async function getOfflineDb(): Promise<IDBPDatabase<NexaCareOfflineDB> | null> {
  if (!isIndexedDbAvailable()) return null;
  if (!dbPromise) {
    const openWithSchemaUpgrade = (version?: number) =>
      openDB<NexaCareOfflineDB>(
        OFFLINE_DB_NAME,
        version,
        {
          upgrade(db, _oldVersion, _newVersion, transaction) {
            ensureOfflineStores(db, transaction);
          },
          blocking(_currentVersion, _blockedVersion, event) {
            try {
              (event.target as IDBDatabase | null)?.close();
            } catch {
              /* ignore */
            }
            dbPromise = null;
          },
        }
      );

    dbPromise = openWithSchemaUpgrade(OFFLINE_DB_VERSION)
      .catch((err: any) => {
        if (err?.name === 'VersionError') {
          // Browser already has a higher DB version (e.g. from prior auto-upgrade); open current version.
          return openDB<NexaCareOfflineDB>(OFFLINE_DB_NAME);
        }
        throw err;
      })
      .then(async (db) => {
        const missingStore = REQUIRED_ENTITY_STORES.some((s) => !db.objectStoreNames.contains(s));
        if (!missingStore) return db;
        const nextVersion = db.version + 1;
        db.close();
        return openWithSchemaUpgrade(nextVersion);
      })
      .catch((err) => {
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
  store: OfflineStoreName,
  scopeKey: string
): Promise<void> {
  const rows = await db.getAllFromIndex(store, 'by-scope', scopeKey);
  const tx = db.transaction(store, 'readwrite');
  for (const row of rows) {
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
    await deleteScopeRecords(db, 'patients', scope.key);
    if (!records.length) {
      await writeMetadata(db, 'patients', scope, 0);
      return 0;
    }
    return saveOfflinePatients(records);
  } catch (err) {
    console.warn('Failed to replace cached patients:', err);
    return 0;
  }
}

export async function saveOfflinePatients(records: Patient[]): Promise<number> {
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
      await tx.store.put({
        cacheKey: makeOfflineRecordKey(scope.key, recordId),
        scopeKey: scope.key,
        recordId,
        record,
        savedAt: now,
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
    await deleteScopeRecords(db, 'appointments', scope.key);
    if (!records.length) {
      await writeMetadata(db, 'appointments', scope, 0);
      return 0;
    }
    return saveOfflineAppointments(records);
  } catch (err) {
    console.warn('Failed to replace cached appointments:', err);
    return 0;
  }
}

export async function saveOfflineAppointments(records: Appointment[]): Promise<number> {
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
      const safeRecord: Appointment = { ...record, document: undefined };
      await tx.store.put({
        cacheKey: makeOfflineRecordKey(scope.key, recordId),
        scopeKey: scope.key,
        recordId,
        record: safeRecord,
        savedAt: now,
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

type GenericEntityStore =
  | 'doctors'
  | 'prescriptions'
  | 'medicines'
  | 'medical_records'
  | 'lab_orders'
  | 'lab_tests'
  | 'departments'
  | 'expenses'
  | 'expense_categories'
  | 'expense_vendors'
  | 'transactions'
  | 'transaction_histories'
  | 'bills'
  | 'pharmacy_invoices';

async function saveScopedEntityRecords(
  store: GenericEntityStore,
  records: Record<string, unknown>[],
  getId: (record: Record<string, unknown>) => string | number | undefined | null = (r) =>
    (r.id ?? r.medicine_id ?? r.doctor_id) as string | number | undefined | null
): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || !Array.isArray(records) || records.length === 0) {
    return 0;
  }
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    const tx = db.transaction(store, 'readwrite');
    let saved = 0;
    const now = Date.now();
    for (const record of records) {
      if (!record) continue;
      const rawId = getId(record);
      if (rawId == null || String(rawId).trim() === '') continue;
      const recordId = String(rawId);
      await tx.store.put({
        cacheKey: makeOfflineRecordKey(scope.key, recordId),
        scopeKey: scope.key,
        recordId,
        record,
        savedAt: now,
      });
      saved += 1;
    }
    await tx.done;
    const allForScope = await db.getAllFromIndex(store, 'by-scope', scope.key);
    await writeMetadata(db, store, scope, allForScope.length);
    return saved;
  } catch (err) {
    console.warn(`Failed to save ${store} to IndexedDB:`, err);
    return 0;
  }
}

async function replaceScopedEntityRecords(
  store: GenericEntityStore,
  records: Record<string, unknown>[],
  getId?: (record: Record<string, unknown>) => string | number | undefined | null
): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return 0;
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    await deleteScopeRecords(db, store, scope.key);
    if (!records.length) {
      await writeMetadata(db, store, scope, 0);
      return 0;
    }
    return saveScopedEntityRecords(store, records, getId);
  } catch (err) {
    console.warn(`Failed to replace cached ${store}:`, err);
    return 0;
  }
}

async function readScopedEntityRecords<T = Record<string, unknown>>(store: GenericEntityStore): Promise<T[]> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return [];
  try {
    const db = await getOfflineDb();
    if (!db) return [];
    const rows = await db.getAllFromIndex(store, 'by-scope', scope.key);
    return rows.map((row) => row.record as unknown as T).filter(Boolean);
  } catch (err) {
    console.warn(`Failed to read ${store} from IndexedDB:`, err);
    return [];
  }
}

export const saveOfflineDoctors = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('doctors', records, (r) => (r.id ?? r.doctor_id) as string | number | undefined);
export const replaceOfflineDoctors = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('doctors', records, (r) => (r.id ?? r.doctor_id) as string | number | undefined);
export const readOfflineDoctors = () => readScopedEntityRecords<Record<string, any>>('doctors');

export async function replaceOfflineDischarges(records: ActiveDischarge[]): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return 0;
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    await deleteScopeRecords(db, 'discharges', scope.key);
    if (!records.length) {
      await writeMetadata(db, 'discharges', scope, 0);
      return 0;
    }
    return saveOfflineDischarges(records);
  } catch (err) {
    console.warn('Failed to replace cached discharges:', err);
    return 0;
  }
}

export async function saveOfflineDischarges(records: ActiveDischarge[]): Promise<number> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || !Array.isArray(records) || records.length === 0) {
    return 0;
  }
  try {
    const db = await getOfflineDb();
    if (!db) return 0;
    const tx = db.transaction('discharges', 'readwrite');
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
      });
      saved += 1;
    }
    await tx.done;
    const allForScope = await db.getAllFromIndex('discharges', 'by-scope', scope.key);
    await writeMetadata(db, 'discharges', scope, allForScope.length);
    return saved;
  } catch (err) {
    console.warn('Failed to save discharges to IndexedDB:', err);
    return 0;
  }
}

export async function readOfflineDischarges(): Promise<ActiveDischarge[]> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return [];
  try {
    const db = await getOfflineDb();
    if (!db) return [];
    const rows = await db.getAllFromIndex('discharges', 'by-scope', scope.key);
    return rows.map((row) => row.record).filter(Boolean);
  } catch (err) {
    console.warn('Failed to read discharges from IndexedDB:', err);
    return [];
  }
}

export async function deleteOfflineDischarge(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('discharges', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached discharge:', err);
  }
}

export async function saveOfflineDoctorSchedule(doctorId: string | number, rows: unknown[]): Promise<boolean> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || doctorId == null || !Array.isArray(rows)) return false;
  try {
    const db = await getOfflineDb();
    if (!db) return false;
    const recordId = String(doctorId);
    await db.put('doctor_schedules', {
      cacheKey: makeOfflineRecordKey(scope.key, recordId),
      scopeKey: scope.key,
      recordId,
      record: rows,
      savedAt: Date.now(),
    });
    return true;
  } catch (err) {
    console.warn('Failed to save doctor schedule to IndexedDB:', err);
    return false;
  }
}

export async function readOfflineDoctorSchedule(doctorId: string | number): Promise<unknown[] | null> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || doctorId == null) return null;
  try {
    const db = await getOfflineDb();
    if (!db) return null;
    const row = await db.get('doctor_schedules', makeOfflineRecordKey(scope.key, String(doctorId)));
    return row?.record ?? null;
  } catch (err) {
    console.warn('Failed to read doctor schedule from IndexedDB:', err);
    return null;
  }
}

export const saveOfflineMedicines = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('medicines', records, (r) => (r.id ?? r.medicine_id) as string | number | undefined);
export const replaceOfflineMedicines = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('medicines', records, (r) => (r.id ?? r.medicine_id) as string | number | undefined);
export const readOfflineMedicines = () => readScopedEntityRecords<Record<string, any>>('medicines');

export const saveOfflinePrescriptions = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('prescriptions', records, (r) => (r.id ?? r._localId) as string | number | undefined);
export const replaceOfflinePrescriptions = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('prescriptions', records, (r) => (r.id ?? r._localId) as string | number | undefined);
export const readOfflinePrescriptions = () => readScopedEntityRecords<Record<string, any>>('prescriptions');

export async function deleteOfflinePrescription(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('prescriptions', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached prescription:', err);
  }
}

export const saveOfflineMedicalRecords = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('medical_records', records, (r) => (r.id ?? r._localId) as string | number | undefined);
export const replaceOfflineMedicalRecords = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('medical_records', records, (r) => (r.id ?? r._localId) as string | number | undefined);
export const readOfflineMedicalRecords = () =>
  readScopedEntityRecords<Record<string, any>>('medical_records');

export async function deleteOfflineMedicalRecord(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  const cleanId = String(recordId).replace(/^REC-/, '');
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('medical_records', makeOfflineRecordKey(scope.key, cleanId));
  } catch (err) {
    console.warn('Failed to delete cached medical record:', err);
  }
}

export async function saveOfflineMedicalRecordFile(
  recordId: string | number,
  file: { blob: Blob; fileName: string; fileType?: string; fileSize?: number }
): Promise<boolean> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope) || !file?.blob) return false;
  const cleanId = String(recordId).replace(/^REC-/, '');
  try {
    const db = await getOfflineDb();
    if (!db) return false;
    await db.put('medical_record_files', {
      cacheKey: makeOfflineRecordKey(scope.key, cleanId),
      scopeKey: scope.key,
      recordId: cleanId,
      fileName: file.fileName,
      fileType: file.fileType || file.blob.type || 'application/octet-stream',
      fileSize: file.fileSize ?? file.blob.size,
      blob: file.blob,
      savedAt: Date.now(),
    });
    return true;
  } catch (err) {
    console.warn('Failed to save medical record file to IndexedDB:', err);
    return false;
  }
}

export async function readOfflineMedicalRecordFile(
  recordId: string | number
): Promise<OfflineMedicalRecordFile | null> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return null;
  const cleanId = String(recordId).replace(/^REC-/, '');
  try {
    const db = await getOfflineDb();
    if (!db) return null;
    return (await db.get('medical_record_files', makeOfflineRecordKey(scope.key, cleanId))) ?? null;
  } catch (err) {
    console.warn('Failed to read medical record file from IndexedDB:', err);
    return null;
  }
}

export async function deleteOfflineMedicalRecordFile(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  const cleanId = String(recordId).replace(/^REC-/, '');
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('medical_record_files', makeOfflineRecordKey(scope.key, cleanId));
  } catch (err) {
    console.warn('Failed to delete cached medical record file:', err);
  }
}

export const saveOfflineLabOrders = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('lab_orders', records, (r) => (r.order_id ?? r._localId ?? r.id) as string | number | undefined);
export const replaceOfflineLabOrders = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('lab_orders', records, (r) => (r.order_id ?? r._localId ?? r.id) as string | number | undefined);
export const readOfflineLabOrders = () =>
  readScopedEntityRecords<Record<string, any>>('lab_orders');

export async function deleteOfflineLabOrder(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('lab_orders', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached lab order:', err);
  }
}

export const saveOfflineLabTests = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('lab_tests', records, (r) => r.id as string | number | undefined);
export const replaceOfflineLabTests = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('lab_tests', records, (r) => r.id as string | number | undefined);
export const readOfflineLabTests = () =>
  readScopedEntityRecords<Record<string, any>>('lab_tests');

export const saveOfflineDepartments = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('departments', records, (r) => (r.department_id ?? r.id) as string | number | undefined);
export const replaceOfflineDepartments = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('departments', records, (r) => (r.department_id ?? r.id) as string | number | undefined);
export const readOfflineDepartments = () =>
  readScopedEntityRecords<Record<string, any>>('departments');

export const saveOfflineExpenses = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('expenses', records, (r) => (r._localId ?? r.id) as string | number | undefined);
export const replaceOfflineExpenses = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('expenses', records, (r) => (r._localId ?? r.id) as string | number | undefined);
export const readOfflineExpenses = () =>
  readScopedEntityRecords<Record<string, any>>('expenses');

export async function deleteOfflineExpense(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('expenses', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached expense:', err);
  }
}

export const saveOfflineExpenseCategories = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('expense_categories', records, (r) => (r._localId ?? r.id) as string | number | undefined);
export const replaceOfflineExpenseCategories = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('expense_categories', records, (r) => (r._localId ?? r.id) as string | number | undefined);
export const readOfflineExpenseCategories = () =>
  readScopedEntityRecords<Record<string, any>>('expense_categories');

export async function deleteOfflineExpenseCategory(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return;
  const cleanId = String(recordId).replace(/^CAT-/, '');
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('expense_categories', makeOfflineRecordKey(scope.key, cleanId));
  } catch (err) {
    console.warn('Failed to delete cached expense category:', err);
  }
}

export const saveOfflineExpenseVendors = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('expense_vendors', records, (r) => (r._localId ?? r.dbId ?? r.id) as string | number | undefined);
export const replaceOfflineExpenseVendors = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('expense_vendors', records, (r) => (r._localId ?? r.dbId ?? r.id) as string | number | undefined);
export const readOfflineExpenseVendors = () =>
  readScopedEntityRecords<Record<string, any>>('expense_vendors');

export async function deleteOfflineExpenseVendor(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return;
  const cleanId = String(recordId).replace(/^VND-/, '');
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('expense_vendors', makeOfflineRecordKey(scope.key, cleanId));
  } catch (err) {
    console.warn('Failed to delete cached expense vendor:', err);
  }
}

export const saveOfflineTransactions = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('transactions', records, (r) => (r._localId ?? r.id) as string | number | undefined);
export const replaceOfflineTransactions = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('transactions', records, (r) => (r._localId ?? r.id) as string | number | undefined);
export const readOfflineTransactions = () =>
  readScopedEntityRecords<Record<string, any>>('transactions');

export const saveOfflineBills = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('bills', records, (r) => (r.id ?? r.bill_id ?? r.bill_number) as string | number | undefined);
export const replaceOfflineBills = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('bills', records, (r) => (r.id ?? r.bill_id ?? r.bill_number) as string | number | undefined);
export const readOfflineBills = () =>
  readScopedEntityRecords<Record<string, any>>('bills');

export async function deleteOfflineBill(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return;
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('bills', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached bill:', err);
  }
}

export const saveOfflinePharmacyInvoices = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('pharmacy_invoices', records, (r) => (r._localId ?? r.id ?? r.invoice_number) as string | number | undefined);
export const replaceOfflinePharmacyInvoices = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('pharmacy_invoices', records, (r) => (r._localId ?? r.id ?? r.invoice_number) as string | number | undefined);
export const readOfflinePharmacyInvoices = () =>
  readScopedEntityRecords<Record<string, any>>('pharmacy_invoices');

export async function deleteOfflinePharmacyInvoice(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return;
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('pharmacy_invoices', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached pharmacy invoice:', err);
  }
}

export async function deleteOfflineTransaction(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return;
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('transactions', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached transaction:', err);
  }
}

export const saveOfflineTransactionHistories = (records: Record<string, unknown>[]) =>
  saveScopedEntityRecords('transaction_histories', records, (r) => (r._localId ?? r.id) as string | number | undefined);
export const replaceOfflineTransactionHistories = (records: Record<string, unknown>[]) =>
  replaceScopedEntityRecords('transaction_histories', records, (r) => (r._localId ?? r.id) as string | number | undefined);
export const readOfflineTransactionHistories = () =>
  readScopedEntityRecords<Record<string, any>>('transaction_histories');

export async function deleteOfflineTransactionHistory(recordId: string | number): Promise<void> {
  const scope = getOfflineDataScope();
  if (!isOfflineScopeAuthenticated(scope)) return;
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await db.delete('transaction_histories', makeOfflineRecordKey(scope.key, recordId));
  } catch (err) {
    console.warn('Failed to delete cached transaction history:', err);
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

/** Wipes all offline stores. Do not call on normal logout — that must keep sealed auth sessions. */
export async function clearAllOfflineData(): Promise<void> {
  try {
    const db = await getOfflineDb();
    if (!db) return;
    await Promise.all([
      db.clear('patients'),
      db.clear('appointments'),
      db.clear('doctors'),
      db.clear('prescriptions'),
      db.clear('medicines'),
      db.clear('medical_records'),
      db.clear('medical_record_files'),
      db.clear('lab_orders'),
      db.clear('lab_tests'),
      db.clear('departments'),
      db.clear('expenses'),
      db.clear('expense_categories'),
      db.clear('expense_vendors'),
      db.clear('transactions'),
      db.clear('transaction_histories'),
      db.clear('bills'),
      db.clear('pharmacy_invoices'),
      db.clear('discharges'),
      db.clear('doctor_schedules'),
      db.clear('prescriptions'),
      db.clear('medicines'),
      db.clear('medical_records'),
      db.clear('medical_record_files'),
      db.clear('lab_orders'),
      db.clear('lab_tests'),
      db.clear('departments'),
      db.clear('expenses'),
      db.clear('expense_categories'),
      db.clear('expense_vendors'),
      db.clear('transactions'),
      db.clear('transaction_histories'),
      db.clear('bills'),
      db.clear('pharmacy_invoices'),
      db.clear('metadata'),
      db.clear('auth_sessions'),
      db.clear('sync_queue'),
      db.clear('id_map'),
    ]);
  } catch (err) {
    console.warn('Failed to clear offline IndexedDB:', err);
  }
}
