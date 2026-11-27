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
  readOfflineDoctors,
  saveOfflineDischarges,
  replaceOfflineDischarges,
  readOfflineDischarges,
  deleteOfflineDischarge,
  saveOfflineDoctorSchedule,
  readOfflineDoctorSchedule,
  clearOfflineStore,
  clearAllOfflineData,
} from './offlineDb';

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
  enqueueOfflineMutation,
  drainOfflineSyncQueue,
  initOfflineSync,
  subscribePendingSyncCount,
} from './offlineSync';

export {
  createTempPatientId,
  createTempAppointmentId,
  createTempDischargeId,
  isTempPatientId,
  isTempAppointmentId,
  isTempDischargeId,
  serializeFormData,
} from './offlineIds';
