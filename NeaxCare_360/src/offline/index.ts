export {
  OFFLINE_DB_NAME,
  OFFLINE_DB_VERSION,
  getOfflineDb,
  getOfflineMetadata,
  saveOfflinePatients,
  replaceOfflinePatients,
  readOfflinePatients,
  deleteOfflinePatient,
  saveOfflineAppointments,
  replaceOfflineAppointments,
  readOfflineAppointments,
  deleteOfflineAppointment,
  saveOfflineDoctors,
  replaceOfflineDoctors,
  readOfflineDoctors,
  saveOfflineDischarges,
  replaceOfflineDischarges,
  readOfflineDischarges,
  deleteOfflineDischarge,
  saveOfflineDoctorSchedule,
  readOfflineDoctorSchedule,
  saveOfflineMedicines,
  replaceOfflineMedicines,
  readOfflineMedicines,
  saveOfflinePrescriptions,
  replaceOfflinePrescriptions,
  readOfflinePrescriptions,
  deleteOfflinePrescription,
  saveOfflineMedicalRecords,
  replaceOfflineMedicalRecords,
  readOfflineMedicalRecords,
  deleteOfflineMedicalRecord,
  saveOfflineMedicalRecordFile,
  readOfflineMedicalRecordFile,
  deleteOfflineMedicalRecordFile,
  saveOfflineLabOrders,
  replaceOfflineLabOrders,
  readOfflineLabOrders,
  deleteOfflineLabOrder,
  saveOfflineLabTests,
  replaceOfflineLabTests,
  readOfflineLabTests,
  saveOfflineDepartments,
  replaceOfflineDepartments,
  readOfflineDepartments,
  saveOfflineExpenses,
  replaceOfflineExpenses,
  readOfflineExpenses,
  deleteOfflineExpense,
  saveOfflineExpenseCategories,
  replaceOfflineExpenseCategories,
  readOfflineExpenseCategories,
  saveOfflineExpenseVendors,
  replaceOfflineExpenseVendors,
  readOfflineExpenseVendors,
  readScopeSyncQueue,
  clearOfflineStore,
  clearAllOfflineData,
} from './offlineDb';

export {
  isTempPrescriptionId,
  createTempPrescriptionId,
  isTempMedicalRecordId,
  createTempMedicalRecordId,
  isTempLabOrderId,
  createTempLabOrderId,
  isTempExpenseId,
  createTempExpenseId,
} from './offlineIds';

export {
  enqueueOfflineMutation,
  drainOfflineSyncQueue,
  initOfflineSync,
  subscribePendingSyncCount,
  subscribeOfflineSyncResult,
} from './offlineSync';
export type { OfflineSyncResultEvent } from './offlineSync';

export {
  getOfflineDataScope,
  isOfflineScopeAuthenticated,
  makeOfflineRecordKey,
} from './offlineScope';

export type { OfflineDataScope } from './offlineScope';
export type { OfflineMetadataRecord, OfflineEntityRecord, OfflineStoreName } from './offlineDb';

export {
  OFFLINE_PAGE_IDS,
  saveOfflinePageSnapshot,
  readOfflinePageSnapshot,
} from './offlinePageCache';
export type { OfflinePageSnapshot } from './offlinePageCache';

export {
  MAX_OFFLINE_SESSION_MS,
  AUTH_SOURCE_STORAGE_KEY,
  saveVerifiedOfflineSession,
  unlockVerifiedOfflineSession,
  applyUnlockedTokens,
  getVerifiedOfflineProfileForRestore,
  getVerifiedOfflineSessionRecord,
  hasUnexpiredVerifiedSession,
  isVerifiedSessionExpired,
  clearVerifiedOfflineSessions,
  markOfflineVerifiedMode,
  isOfflineVerifiedMode,
  setStoredAuthSource,
  getStoredAuthSource,
} from './offlineAuth';

export type {
  AuthSource,
  VerifiedAuthProfile,
  VerifiedOfflineSessionRecord,
  UnlockedOfflineSession,
} from './offlineAuthTypes';

export {
  createTempPatientId,
  createTempAppointmentId,
  createTempDischargeId,
  isTempPatientId,
  isTempAppointmentId,
  isTempDischargeId,
  serializeFormData,
} from './offlineIds';
