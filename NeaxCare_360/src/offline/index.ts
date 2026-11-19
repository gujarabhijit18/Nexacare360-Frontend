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
  clearOfflineStore,
  clearAllOfflineData,
  countPendingSyncItems,
} from './offlineDb';

export {
  getOfflineDataScope,
  isOfflineScopeAuthenticated,
  makeOfflineRecordKey,
} from './offlineScope';

export type { OfflineDataScope } from './offlineScope';
export type {
  OfflineMetadataRecord,
  OfflineEntityRecord,
  OfflineStoreName,
  OfflineSyncQueueItem,
} from './offlineDb';

export {
  MAX_OFFLINE_SESSION_MS,
  AUTH_SOURCE_STORAGE_KEY,
  saveVerifiedOfflineSession,
  unlockVerifiedOfflineSession,
  unlockVerifiedOfflineSessionByIdentifier,
  applyUnlockedTokens,
  getVerifiedOfflineProfileForRestore,
  getVerifiedOfflineSessionRecord,
  findVerifiedOfflineSession,
  listSavedOfflineLoginHints,
  rememberOfflineLoginIdentity,
  getRememberedOfflineEmail,
  getRememberedOfflinePhone,
  hasUnexpiredVerifiedSession,
  isVerifiedSessionExpired,
  clearVerifiedOfflineSessions,
  markOfflineVerifiedMode,
  isOfflineVerifiedMode,
  setStoredAuthSource,
  getStoredAuthSource,
  normalizePhone,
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
  isTempPatientId,
  isTempAppointmentId,
  createTempPatientId,
  createTempAppointmentId,
  serializeFormData,
} from './offlineIds';
