import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createHmrSafeContext } from '@/lib/createHmrSafeContext';
import { useNavigate } from 'react-router-dom';
import {
  cancelAppointmentApi,
  clearApiCache,
  clearApiTokens,
  createAppointmentApi,
  getApiAccessToken,
  getApiErrorMessage,
  hasApiAccessToken,
  isJwtTokenExpired,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  publicBookAppointmentApi,
  rescheduleAppointmentApi,
  searchPatientsApi,
  updatePatientApi,
  updateUserPreferencesApi,
} from '@/api/api';
import { toast } from '@/hooks/useToast';
import { translations } from '../data/translations';
import {
  applyPatientHospitalHeader,
  asRecord,
  cleanText,
  clearPatientHospitalStorage,
  decodeJwtPayload,
  EMPTY_PATIENT_PROFILE,
  extractListItems,
  fetchVerifiedPatientPortalBundle,
  mapRawPatientToLinkedPatient,
  normalizePhoneDigits,
  normalizeRoleToken,
  parseStrictNumericId,
  PatientPortalSecurityError,
} from '../services/patientPortalApi';
import type { HospitalLoginHint, SecurityErrorKind } from '../services/patientPortalApi';
import type {
  Appointment,
  AppointmentCategory,
  AuthAccountSummary,
  AuthStep,
  BookAppointmentPayload,
  DashboardStats,
  Department,
  Doctor,
  Hospital,
  LabReport,
  LinkedPatient,
  MedicalRecord,
  NotificationItem,
  PatientDischargeItem,
  PatientPortalBill,
  PatientPortalDocument,
  PatientProfile,
  PatientSession,
  PatientSettings,
  PatientVitalItem,
  PortalLanguage,
  Prescription,
} from '../types';

const APPOINTMENT_CATEGORY_MAP: Record<string, AppointmentCategory> = {
  opd: 'OPD',
  ipd: 'IPD',
  emergency: 'Emergency',
  'follow-up': 'Follow-up',
  followup: 'Follow-up',
  'follow up': 'Follow-up',
};

const SESSION_KEY = 'nexacare_patient_portal_session';
const AUTH_STORAGE_KEY = 'nexacare_patient_auth';
const SETTINGS_STORAGE_KEY = 'nexacare_patient_settings';
const BOOKED_APPTS_STORAGE_KEY = 'nexacare_patient_booked_appts';

function readCachedBookedAppointments(userScopeKey: string): Appointment[] {
  if (!userScopeKey) return [];
  try {
    const raw = sessionStorage.getItem(BOOKED_APPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    const list = parsed?.[userScopeKey];
    return Array.isArray(list) ? (list as Appointment[]) : [];
  } catch {
    return [];
  }
}

function saveCachedBookedAppointment(userScopeKey: string, appt: Appointment): void {
  if (!userScopeKey) return;
  try {
    const raw = sessionStorage.getItem(BOOKED_APPTS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const existing: Appointment[] = Array.isArray(parsed[userScopeKey]) ? parsed[userScopeKey] : [];
    const filtered = existing.filter(
      (a) => a.id !== appt.id && !(appt.numericId && a.numericId === appt.numericId)
    );
    parsed[userScopeKey] = [appt, ...filtered].slice(0, 25);
    sessionStorage.setItem(BOOKED_APPTS_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage errors
  }
}

function mergePortalAppointments(remote: Appointment[], cached: Appointment[]): Appointment[] {
  if (cached.length === 0) return remote;
  const seenIds = new Set<string>();
  const seenNumIds = new Set<number>();
  for (const a of remote) {
    if (a.id) seenIds.add(a.id);
    if (a.numericId) seenNumIds.add(a.numericId);
  }
  const extras = cached.filter(
    (a) => !seenIds.has(a.id) && !(a.numericId && seenNumIds.has(a.numericId))
  );
  if (extras.length === 0) return remote;
  return [...extras, ...remote].sort((a, b) => (b.sortTimestamp ?? 0) - (a.sortTimestamp ?? 0));
}

interface PatientPortalContextValue {
  isLoggedIn: boolean;
  isGuest: boolean;
  isLoading: boolean;
  isRefreshing: boolean;
  authStep: AuthStep;
  loggedInIdentifier: string;
  authAccount: AuthAccountSummary | null;
  patient: PatientProfile;
  appointments: Appointment[];
  records: MedicalRecord[];
  labReports: LabReport[];
  prescriptions: Prescription[];
  notifications: NotificationItem[];
  vitals: PatientVitalItem[];
  latestVital: PatientVitalItem | null;
  bills: PatientPortalBill[];
  documents: PatientPortalDocument[];
  discharges: PatientDischargeItem[];
  familyCount: number;
  settings: PatientSettings;
  language: PortalLanguage;
  t: (typeof translations)['en'];
  doctors: Doctor[];
  departments: Department[];
  hospitals: Hospital[];
  dashboardStats: DashboardStats;
  unreadCount: number;
  otpHint: string | null;
  authError: string | null;
  portalError: string | null;
  portalErrorKind: SecurityErrorKind | null;
  syncedAt: string | null;

  selectedHospitalId: string | null;
  selectedPatientId: string | null;
  selectedHospital: Hospital | null;
  activeSession: PatientSession | null;

  availableHospitalsForPhone: Hospital[];
  hospitalsLinkedToPhone: Hospital[];
  availablePatientsForHospital: LinkedPatient[];

  setAuthStep: (step: AuthStep) => void;
  setLanguage: (lang: PortalLanguage) => void;
  commitLoginSession: (token: string, identifier: string, hospitalHint?: HospitalLoginHint) => Promise<void>;
  refreshPortalData: () => Promise<void>;
  selectHospital: (hospitalId: string) => void;
  selectPatient: (patientId: string) => void;
  switchHospital: () => void;
  switchPatient: () => void;
  continueAsGuest: () => void;
  logout: () => void;
  bookAppointment: (payload: BookAppointmentPayload) => Promise<Appointment>;
  cancelAppointment: (id: string) => Promise<void>;
  rescheduleAppointment: (id: string, date: string, time: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => void;
  updateProfile: (data: Partial<PatientProfile>) => Promise<boolean>;
  updateSettings: (data: Partial<PatientSettings>) => Promise<void>;
  showToast: (message: string) => void;
  clearHospitalPatientCache: () => void;
}

const PatientPortalContext = createHmrSafeContext<PatientPortalContextValue | null>(
  'PatientPortalContext',
  null
);

const defaultSettings: PatientSettings = {
  smsNotifications: true,
  emailNotifications: true,
  pushNotifications: false,
  timezone: 'Asia/Kolkata',
};

function readInitialSettings(): PatientSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...defaultSettings, ...parsed };
    }
  } catch {
    // ignore malformed stored settings
  }
  return defaultSettings;
}

function readVerifiedSessionHospital(): Hospital | null {
  try {
    const authRaw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!authRaw) return null;
    const parsed = JSON.parse(authRaw);
    const id = cleanText(parsed.hospitalId);
    const name = cleanText(parsed.hospitalName);
    if (!id && !name) return null;
    return {
      id: id || 'HOSPITAL',
      code: id ? `HOSP-${id}` : 'HOSPITAL',
      name: name || (id ? `Hospital #${id}` : 'Registered Hospital'),
      city: '',
      state: '',
      address: '',
      speciality: '',
      status: 'active',
    };
  } catch {
    return null;
  }
}

function isPatientPortalRoute(pathname: string): boolean {
  return /^\/patient(\/|$)/.test(pathname);
}

function hasNonPatientJwtRole(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  const role = normalizeRoleToken(payload.role_name ?? payload.role ?? payload.user_type);
  return Boolean(role && role !== 'patient');
}

function readInitialPortalSession(): {
  hasValidToken: boolean;
  identifier: string;
  hospitalId: string | null;
  patientId: string | null;
} {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  if (!isPatientPortalRoute(pathname)) {
    return { hasValidToken: false, identifier: '', hospitalId: null, patientId: null };
  }

  const token = getApiAccessToken();
  if (!token || isJwtTokenExpired(token)) {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    return { hasValidToken: false, identifier: '', hospitalId: null, patientId: null };
  }

  if (hasNonPatientJwtRole(token)) {
    return { hasValidToken: false, identifier: '', hospitalId: null, patientId: null };
  }

  let identifier = '';
  let hospitalId: string | null = null;
  let patientId: string | null = null;

  try {
    const authStored = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (authStored) {
      const parsed = JSON.parse(authStored);
      identifier = cleanText(parsed.identifier || parsed.phone);
      if (parsed.hospitalId) hospitalId = cleanText(parsed.hospitalId);
    }

    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) {
      const sessionData: PatientSession = JSON.parse(stored);
      if (sessionData.patient_id && parseStrictNumericId(sessionData.patient_id)) {
        patientId = String(sessionData.patient_id);
      }
      if (sessionData.hospital_id) {
        hospitalId = sessionData.hospital_id;
      }
    }
  } catch {
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  return { hasValidToken: true, identifier, hospitalId, patientId };
}

export function PatientPortalProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  useEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);
  const initialPortalSession = useMemo(() => readInitialPortalSession(), []);
  const [isLoggedIn, setIsLoggedIn] = useState(initialPortalSession.hasValidToken);
  const [isLoading, setIsLoading] = useState(initialPortalSession.hasValidToken);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [authStep, setAuthStep] = useState<AuthStep>('phone');
  const [loggedInIdentifier, setLoggedInIdentifier] = useState(initialPortalSession.identifier);
  const [authAccount, setAuthAccount] = useState<AuthAccountSummary | null>(null);

  const [apiPatients, setApiPatients] = useState<LinkedPatient[]>([]);
  const [verifiedPatient, setVerifiedPatient] = useState<PatientProfile | null>(null);
  const [hospitals, setHospitals] = useState<Hospital[]>(() => {
    const storedHosp = readVerifiedSessionHospital();
    return storedHosp ? [storedHosp] : [];
  });
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(initialPortalSession.hospitalId);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(initialPortalSession.patientId);
  const [activeSession, setActiveSession] = useState<PatientSession | null>(null);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [labReports, setLabReports] = useState<LabReport[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCountState, setUnreadCountState] = useState(0);
  const [vitals, setVitals] = useState<PatientVitalItem[]>([]);
  const [latestVital, setLatestVital] = useState<PatientVitalItem | null>(null);
  const [bills, setBills] = useState<PatientPortalBill[]>([]);
  const [documents, setDocuments] = useState<PatientPortalDocument[]>([]);
  const [discharges, setDischarges] = useState<PatientDischargeItem[]>([]);
  const [familyCount, setFamilyCount] = useState(0);

  const [settings, setSettings] = useState<PatientSettings>(readInitialSettings);
  const [language, setLanguage] = useState<PortalLanguage>('en');
  const [authError, setAuthError] = useState<string | null>(null);
  const [portalError, setPortalError] = useState<string | null>(null);
  const [portalErrorKind, setPortalErrorKind] = useState<SecurityErrorKind | null>(null);
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  const activeFetchSeqRef = useRef(0);
  const hasBootstrappedRef = useRef(false);
  const hasLoadedBundleRef = useRef(false);

  const t = translations[language];

  const showToast = useCallback((message: string) => {
    toast.success(message);
  }, []);

  const clearAllPortalState = useCallback(() => {
    hasLoadedBundleRef.current = false;
    setIsLoggedIn(false);
    setAuthStep('phone');
    setLoggedInIdentifier('');
    setAuthAccount(null);
    setAuthError(null);
    setPortalError(null);
    setPortalErrorKind(null);
    setSelectedHospitalId(null);
    setSelectedPatientId(null);
    setActiveSession(null);
    setApiPatients([]);
    setVerifiedPatient(null);
    setAppointments([]);
    setRecords([]);
    setLabReports([]);
    setPrescriptions([]);
    setNotifications([]);
    setUnreadCountState(0);
    setVitals([]);
    setLatestVital(null);
    setBills([]);
    setDocuments([]);
    setDischarges([]);
    setFamilyCount(0);
    setDoctors([]);
    setDepartments([]);
    setSyncedAt(null);
  }, []);

  const logout = useCallback(() => {
    activeFetchSeqRef.current += 1;
    clearApiTokens();
    clearApiCache();
    clearPatientHospitalStorage();
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(BOOKED_APPTS_STORAGE_KEY);
    clearAllPortalState();
    navigateRef.current('/patient/login', { replace: true });
  }, [clearAllPortalState]);

  const loadPortalBundle = useCallback(
    async (
      targetPatientId: string | null,
      targetIdentifier: string,
      options?: { silent?: boolean; hospitalHint?: HospitalLoginHint }
    ) => {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
      if (!isPatientPortalRoute(currentPath)) {
        setIsLoading(false);
        return;
      }
      if (!hasApiAccessToken()) {
        setIsLoading(false);
        return;
      }
      const token = getApiAccessToken();
      if (!token || isJwtTokenExpired(token)) {
        logout();
        return;
      }
      if (hasNonPatientJwtRole(token)) {
        sessionStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(AUTH_STORAGE_KEY);
        clearAllPortalState();
        setIsLoading(false);
        return;
      }

      const seq = ++activeFetchSeqRef.current;
      const useSilentRefresh = Boolean(options?.silent || hasLoadedBundleRef.current);
      if (useSilentRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setPortalError(null);
      setPortalErrorKind(null);

      try {
        const storedHosp = readVerifiedSessionHospital();
        const hint: HospitalLoginHint | undefined = options?.hospitalHint ?? (
          storedHosp
            ? { hospitalId: storedHosp.id, hospitalName: storedHosp.name }
            : undefined
        );
        if (hint?.hospitalId) {
          applyPatientHospitalHeader(hint.hospitalId);
        }
        const bundle = await fetchVerifiedPatientPortalBundle(targetPatientId, targetIdentifier, hint);
        if (seq !== activeFetchSeqRef.current) return;

        setAuthAccount(bundle.authAccount);
        setHospitals(bundle.hospitals);
        setApiPatients(bundle.linkedPatients);
        setVerifiedPatient(bundle.patient);
        setVitals(bundle.vitals);
        setLatestVital(bundle.latestVital);
        const scopeKey = bundle.authAccount.userId || bundle.authAccount.email || bundle.authAccount.phone || targetIdentifier;
        setAppointments(mergePortalAppointments(bundle.appointments, readCachedBookedAppointments(scopeKey)));
        setRecords(bundle.records);
        setLabReports(bundle.labReports);
        setPrescriptions(bundle.prescriptions);
        setNotifications(bundle.notifications);
        setUnreadCountState(bundle.unreadCount);
        setBills(bundle.bills);
        setDocuments(bundle.documents);
        setDischarges(bundle.discharges);
        setFamilyCount(bundle.familyCount);
        setDoctors(bundle.doctors);
        setDepartments(bundle.departments);
        setSyncedAt(bundle.syncedAt);

        const activeHosp = bundle.hospitals[0] ?? null;
        if (activeHosp) {
          setSelectedHospitalId(activeHosp.id);
          try {
            const authRaw = sessionStorage.getItem(AUTH_STORAGE_KEY);
            const authObj = authRaw ? JSON.parse(authRaw) : {};
            authObj.hospitalId = activeHosp.id;
            authObj.hospitalName = activeHosp.name;
            sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authObj));
          } catch {
            // ignore storage errors
          }
        }

        if (bundle.patient?.patientId) {
          const resolvedId = bundle.patient.patientId;
          const sessionObj: PatientSession = {
            hospital_id: activeHosp?.id || '',
            hospital_name: activeHosp?.name || 'Registered Hospital',
            patient_id: resolvedId,
            patient_name: bundle.patient.fullName,
            patient_avatar: bundle.patient.photoUrl || undefined,
          };
          setSelectedPatientId(resolvedId);
          setActiveSession(sessionObj);
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
        }
        hasLoadedBundleRef.current = true;
      } catch (err) {
        if (seq !== activeFetchSeqRef.current) return;
        if (err instanceof PatientPortalSecurityError) {
          setPortalError(err.message);
          setPortalErrorKind(err.kind);
          const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
          if (isPatientPortalRoute(currentPath)) {
            if (err.kind === 'UNAUTHENTICATED') {
              clearApiTokens();
              sessionStorage.removeItem(SESSION_KEY);
              sessionStorage.removeItem(AUTH_STORAGE_KEY);
              clearAllPortalState();
              if (currentPath !== '/patient/login') {
                navigateRef.current('/patient/login', { replace: true });
              }
            } else if (err.kind === 'FORBIDDEN_ROLE') {
              sessionStorage.removeItem(SESSION_KEY);
              sessionStorage.removeItem(AUTH_STORAGE_KEY);
              clearAllPortalState();
              if (currentPath !== '/patient/login') {
                navigateRef.current('/patient/login', { replace: true });
              }
            }
          }
        } else {
          setPortalError(getApiErrorMessage(err));
        }
      } finally {
        if (seq === activeFetchSeqRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [clearAllPortalState, logout]
  );

  // Restore verified session from storage & reload live patient profile from API on mount
  useEffect(() => {
    if (!initialPortalSession.hasValidToken || hasBootstrappedRef.current) return;
    hasBootstrappedRef.current = true;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void loadPortalBundle(initialPortalSession.patientId, initialPortalSession.identifier);
      } else {
        hasBootstrappedRef.current = false;
      }
    });
    return () => {
      cancelled = true;
    };
  }, [initialPortalSession.hasValidToken, initialPortalSession.identifier, initialPortalSession.patientId, loadPortalBundle]);

  const refreshPortalData = useCallback(async () => {
    clearApiCache();
    await loadPortalBundle(selectedPatientId, loggedInIdentifier, { silent: true });
  }, [loadPortalBundle, loggedInIdentifier, selectedPatientId]);

  const availableHospitalsForPhone = useMemo(() => hospitals, [hospitals]);
  const availablePatientsForHospital = useMemo(() => apiPatients, [apiPatients]);

  const patient: PatientProfile = useMemo(() => {
    if (verifiedPatient) return verifiedPatient;
    if (selectedPatientId) {
      const found = apiPatients.find((p) => p.patientId === selectedPatientId);
      if (found) {
        return {
          ...EMPTY_PATIENT_PROFILE,
          numericId: parseStrictNumericId(found.patientId),
          patientId: found.patientId,
          fullName: found.patientName,
          firstName: found.firstName,
          lastName: found.lastName,
          uhid: found.uhid,
          gender: found.gender,
          age: found.age,
          dateOfBirth: found.dateOfBirth,
          bloodGroup: found.bloodGroup,
          relationship: found.relationship,
          phone: found.phone,
          email: found.email || '',
          photoUrl: found.photoUrl,
          hospitalId: selectedHospitalId || hospitals[0]?.id || '',
        };
      }
    }
    if (authAccount) {
      const parts = authAccount.fullName.split(/\s+/);
      return {
        ...EMPTY_PATIENT_PROFILE,
        fullName: authAccount.fullName,
        firstName: parts[0] || '',
        lastName: parts.slice(1).join(' '),
        email: authAccount.email,
        phone: authAccount.phone,
      };
    }
    return EMPTY_PATIENT_PROFILE;
  }, [verifiedPatient, selectedPatientId, apiPatients, selectedHospitalId, hospitals, authAccount]);

  const selectedHospital = useMemo(
    () => hospitals.find((h) => h.id === selectedHospitalId) || hospitals[0] || null,
    [hospitals, selectedHospitalId]
  );

  const commitSession = useCallback(
    (hId: string, pId: string) => {
      const hospitalObj = hospitals.find((h) => h.id === hId) ?? hospitals[0] ?? {
        id: hId || 'HOSPITAL',
        code: hId || 'HOSPITAL',
        name: hId ? `Hospital #${hId}` : 'Registered Hospital',
        city: '',
        state: '',
        address: '',
        speciality: '',
        status: 'active' as const,
      };
      const patientObj = apiPatients.find((p) => p.patientId === pId);
      const patientName = patientObj?.patientName || verifiedPatient?.fullName || 'Patient';

      const sessionObj: PatientSession = {
        hospital_id: hospitalObj.id,
        hospital_name: hospitalObj.name,
        patient_id: pId,
        patient_name: patientName,
        patient_avatar: patientObj?.photoUrl || verifiedPatient?.photoUrl,
      };

      setSelectedHospitalId(hospitalObj.id);
      setSelectedPatientId(pId);
      setActiveSession(sessionObj);
      setIsLoggedIn(true);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
      showToast(`Active Session: ${hospitalObj.name} • ${patientName}`);

      void loadPortalBundle(pId, loggedInIdentifier, { silent: true });
    },
    [apiPatients, hospitals, loadPortalBundle, loggedInIdentifier, showToast, verifiedPatient]
  );

  const commitLoginSession = useCallback(
    async (token: string, identifier: string, hospitalHint?: HospitalLoginHint): Promise<void> => {
      if (token) {
        localStorage.setItem('access_token', token);
      }

      clearApiCache();
      clearPatientHospitalStorage();
      if (hospitalHint?.hospitalId) {
        localStorage.setItem('hospital_id', String(hospitalHint.hospitalId));
      }

      let resolvedHospital: Hospital | null;
      let autoResolvedPatientId: string | null = null;
      let autoResolvedPatientName = 'Patient';
      let autoResolvedPatientPhoto: string | undefined;

      try {
        const bundle = await fetchVerifiedPatientPortalBundle(null, identifier, hospitalHint);
        resolvedHospital = bundle.hospitals[0] ?? null;
        setAuthAccount(bundle.authAccount);
        setHospitals(bundle.hospitals);
        setApiPatients(bundle.linkedPatients);
        setVerifiedPatient(bundle.patient);
        const scopeKey = bundle.authAccount.userId || bundle.authAccount.email || bundle.authAccount.phone || identifier;
        setAppointments(mergePortalAppointments(bundle.appointments, readCachedBookedAppointments(scopeKey)));
        setRecords(bundle.records);
        setLabReports(bundle.labReports);
        setPrescriptions(bundle.prescriptions);
        setNotifications(bundle.notifications);
        setUnreadCountState(bundle.unreadCount);
        setVitals(bundle.vitals);
        setLatestVital(bundle.latestVital);
        setBills(bundle.bills);
        setDocuments(bundle.documents);
        setDischarges(bundle.discharges);
        setFamilyCount(bundle.familyCount);
        setDoctors(bundle.doctors);
        setDepartments(bundle.departments);
        setSyncedAt(bundle.syncedAt);

        if (bundle.linkedPatients.length <= 1 && bundle.patient?.patientId) {
          autoResolvedPatientId = bundle.patient.patientId;
          autoResolvedPatientName = bundle.patient.fullName;
          autoResolvedPatientPhoto = bundle.patient.photoUrl || undefined;
        }
      } catch (err) {
        console.error('Failed to initialize verified patient session:', err);
        const fallbackHospital: Hospital = {
          id: hospitalHint?.hospitalId || 'HOSPITAL',
          code: hospitalHint?.hospitalId ? `HOSP-${hospitalHint.hospitalId}` : 'HOSPITAL',
          name:
            hospitalHint?.hospitalName ||
            (hospitalHint?.hospitalId ? `Hospital #${hospitalHint.hospitalId}` : 'Registered Hospital'),
          city: '',
          state: '',
          address: '',
          speciality: '',
          status: 'active',
        };
        resolvedHospital = fallbackHospital;
        setHospitals([fallbackHospital]);
        try {
          const patientsRes = await searchPatientsApi({ q: identifier, page: 1, size: 20 });
          const fallbackPatients = extractListItems(patientsRes).map((r) =>
            mapRawPatientToLinkedPatient(r, fallbackHospital)
          );
          setApiPatients(fallbackPatients);
        } catch (listErr) {
          console.error('Fallback patient lookup failed:', listErr);
        }
      }

      setAuthError(null);
      setPortalError(null);
      setPortalErrorKind(null);
      setLoggedInIdentifier(identifier);
      setIsLoggedIn(true);
      setIsLoading(false);
      hasLoadedBundleRef.current = true;
      setSelectedHospitalId(resolvedHospital?.id ?? null);
      setSelectedPatientId(autoResolvedPatientId);

      sessionStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({
          identifier,
          hospitalId: resolvedHospital?.id ?? '',
          hospitalName: resolvedHospital?.name ?? '',
        })
      );

      if (autoResolvedPatientId) {
        const sessionObj: PatientSession = {
          hospital_id: resolvedHospital?.id || '',
          hospital_name: resolvedHospital?.name || 'Registered Hospital',
          patient_id: autoResolvedPatientId,
          patient_name: autoResolvedPatientName,
          patient_avatar: autoResolvedPatientPhoto,
        };
        setActiveSession(sessionObj);
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
        setAuthStep('select-patient');
        navigateRef.current('/patient/dashboard', { replace: true });
      } else {
        setActiveSession(null);
        sessionStorage.removeItem(SESSION_KEY);
        setAuthStep('select-patient');
        navigateRef.current('/patient/select-patient', { replace: true });
      }
    },
    []
  );

  const selectHospital = useCallback(
    (hospitalId: string) => {
      setSelectedHospitalId(hospitalId);
      setSelectedPatientId(null);

      const authStored = sessionStorage.getItem(AUTH_STORAGE_KEY);
      if (authStored) {
        try {
          const parsed = JSON.parse(authStored);
          parsed.hospitalId = hospitalId;
          sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(parsed));
        } catch {
          // ignore
        }
      }

      setAuthStep('select-patient');
      navigateRef.current('/patient/select-patient');
    },
    []
  );

  const selectPatient = useCallback(
    (patientId: string) => {
      const targetHospitalId = selectedHospitalId || hospitals[0]?.id || '';
      commitSession(targetHospitalId, patientId);
      navigateRef.current('/patient/dashboard');
    },
    [commitSession, hospitals, selectedHospitalId]
  );

  const switchHospital = useCallback(() => {
    navigateRef.current('/patient/select-patient', { replace: true });
  }, []);

  const switchPatient = useCallback(() => {
    setAuthStep('select-patient');
    navigateRef.current('/patient/select-patient');
    showToast('Select a patient profile');
  }, [showToast]);

  const continueAsGuest = useCallback(() => {
    toast.error('Please sign in with your verified patient account to access your health portal.');
    navigateRef.current('/patient/login', { replace: true });
  }, []);

  const clearHospitalPatientCache = useCallback(() => {
    setSelectedHospitalId(null);
    setSelectedPatientId(null);
    setActiveSession(null);
    sessionStorage.removeItem(SESSION_KEY);
    clearApiCache();

    const authStored = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (authStored) {
      try {
        const parsed = JSON.parse(authStored);
        delete parsed.hospitalId;
        sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(parsed));
      } catch {
        // ignore
      }
    }
    showToast('Session cache cleared.');
  }, [showToast]);

  const bookAppointment = useCallback(
    async (payload: BookAppointmentPayload): Promise<Appointment> => {
      const numericPatientId = parseStrictNumericId(patient.numericId ?? patient.patientId ?? selectedPatientId);
      const numericDoctorId = parseStrictNumericId(payload.doctorId);
      if (!numericDoctorId) {
        const msg = 'Valid doctor identifier is required to book an appointment.';
        toast.error(msg);
        throw new Error(msg);
      }

      const doctor = doctors.find((d) => d.id === payload.doctorId);
      const dept = departments.find((d) => d.id === payload.departmentId);
      const hospitalObj = hospitals.find((h) => h.id === payload.hospitalId) ?? selectedHospital;

      const deptNum = parseStrictNumericId(payload.departmentId);
      const resolvedConsultationType = payload.consultationType ?? payload.appointmentType ?? 'In-Person';
      const rawCategoryKey = cleanText(payload.appointmentCategory).toLowerCase();
      const resolvedAppointmentType: AppointmentCategory =
        APPOINTMENT_CATEGORY_MAP[rawCategoryKey] ??
        (resolvedConsultationType === 'Follow-up' ? 'Follow-up' : 'OPD');
      const notesText = [payload.reason, payload.documentName ? `Doc: ${payload.documentName}` : '']
        .filter(Boolean)
        .join(' | ');

      const patientName = cleanText(patient.fullName || authAccount?.fullName) || 'Patient';
      const patientPhone = normalizePhoneDigits(
        patient.phone || authAccount?.phone || (!loggedInIdentifier.includes('@') ? loggedInIdentifier : '')
      );

      let res: unknown;
      let shouldFallbackToPublic = !numericPatientId;

      if (numericPatientId) {
        const apiPayload: {
          patient_id: number;
          doctor_id: number;
          appointment_date: string;
          appointment_time: string;
          consultation_type: string;
          appointment_type: AppointmentCategory;
          symptoms: string;
          notes?: string;
          department_id?: number;
        } = {
          patient_id: numericPatientId,
          doctor_id: numericDoctorId,
          appointment_date: payload.date,
          appointment_time: payload.time,
          consultation_type: resolvedConsultationType,
          appointment_type: resolvedAppointmentType,
          symptoms: payload.symptoms,
          ...(notesText ? { notes: notesText } : {}),
          ...(deptNum ? { department_id: deptNum } : {}),
        };

        try {
          res = await createAppointmentApi(apiPayload);
        } catch (err) {
          const rec = asRecord(err);
          const status = Number(rec?.status ?? asRecord(rec?.response)?.status);
          const errMsg = cleanText(rec?.detail ?? rec?.message ?? getApiErrorMessage(err)).toLowerCase();
          if (status === 403 || errMsg.includes('hospital tenant') || errMsg.includes('not assigned')) {
            shouldFallbackToPublic = true;
          } else {
            throw err;
          }
        }
      }

      if (shouldFallbackToPublic) {
        if (!patientPhone) {
          const msg = 'A valid mobile number on your patient profile is required to complete booking.';
          throw new Error(msg);
        }
        res = await publicBookAppointmentApi({
          patient_name: patientName,
          patient_phone: patientPhone,
          doctor_id: numericDoctorId,
          date: payload.date,
          time_slot: payload.time,
          symptoms: [payload.symptoms, notesText].filter(Boolean).join(' | '),
        });
      }

      const resRec = asRecord(res);
      if (resRec && 'success' in resRec && resRec.success === false) {
        throw new Error(cleanText(resRec.message) || 'Failed to book appointment');
      }
      const createdRec = asRecord(resRec?.data) ?? resRec;
      const newNumericId = parseStrictNumericId(createdRec?.id);
      const createdPatientId = parseStrictNumericId(createdRec?.patient_id) ?? numericPatientId;
      const sortTimestamp = new Date(`${payload.date}T${payload.time || '00:00'}`).getTime() || 0;
      const newAppt: Appointment = {
        id: cleanText(createdRec?.appointment_number) || (newNumericId ? `APT-${newNumericId}` : `APT-${Date.now()}`),
        numericId: newNumericId,
        hospitalId: cleanText(createdRec?.hospital_id) || hospitalObj?.id || '',
        patientId: createdPatientId ? String(createdPatientId) : '',
        doctorId: payload.doctorId,
        doctorName: doctor?.name ?? 'Doctor',
        doctorPhoto: doctor?.photo,
        department: dept?.name ?? doctor?.specialization ?? 'General',
        hospital: hospitalObj?.name ?? 'Registered Hospital',
        date: payload.date,
        time: payload.time.slice(0, 5),
        status: 'Upcoming',
        consultationType: resolvedConsultationType,
        tokenNumber: cleanText(createdRec?.token_number) || undefined,
        symptoms: payload.symptoms,
        notes: payload.reason,
        fee: doctor?.fee,
        sortTimestamp,
      };

      const scopeKey = authAccount?.userId || authAccount?.email || authAccount?.phone || loggedInIdentifier;
      saveCachedBookedAppointment(scopeKey, newAppt);
      setAppointments((prev) => mergePortalAppointments(prev, [newAppt]));
      showToast('Appointment booked successfully!');
      await refreshPortalData();
      return newAppt;
    },
    [
      authAccount?.email,
      authAccount?.fullName,
      authAccount?.phone,
      authAccount?.userId,
      departments,
      doctors,
      hospitals,
      loggedInIdentifier,
      patient.fullName,
      patient.numericId,
      patient.patientId,
      patient.phone,
      refreshPortalData,
      selectedHospital,
      selectedPatientId,
      showToast,
    ]
  );

  const cancelAppointment = useCallback(
    async (id: string) => {
      const target = appointments.find((a) => a.id === id);
      const numericId = target?.numericId ?? parseStrictNumericId(id.replace(/^APT-?/i, ''));
      if (!numericId) {
        const msg = 'Unable to cancel: invalid appointment ID.';
        toast.error(msg);
        throw new Error(msg);
      }
      const res = await cancelAppointmentApi({
        appointment_id: numericId,
        reason: 'Cancelled by patient via Patient Portal',
      });
      const resRec = asRecord(res);
      if (resRec && 'success' in resRec && resRec.success === false) {
        throw new Error(cleanText(resRec.message) || 'Failed to cancel appointment');
      }
      showToast('Appointment cancelled');
      await refreshPortalData();
    },
    [appointments, refreshPortalData, showToast]
  );

  const rescheduleAppointment = useCallback(
    async (id: string, date: string, time: string) => {
      const target = appointments.find((a) => a.id === id);
      const numericId = target?.numericId ?? parseStrictNumericId(id.replace(/^APT-?/i, ''));
      if (!numericId) {
        const msg = 'Unable to reschedule: invalid appointment ID.';
        toast.error(msg);
        throw new Error(msg);
      }
      const res = await rescheduleAppointmentApi({
        appointment_id: numericId,
        appointment_date: date,
        appointment_time: time,
      });
      const resRec = asRecord(res);
      if (resRec && 'success' in resRec && resRec.success === false) {
        throw new Error(cleanText(resRec.message) || 'Failed to reschedule appointment');
      }
      showToast('Appointment rescheduled');
      await refreshPortalData();
    },
    [appointments, refreshPortalData, showToast]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      const target = notifications.find((n) => n.id === id);
      const numericId = target?.numericId ?? parseStrictNumericId(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      if (numericId) {
        try {
          await markNotificationReadApi(numericId);
          clearApiCache('/notifications');
          setUnreadCountState((prev) => Math.max(0, prev - 1));
        } catch (err) {
          console.error('Failed to mark notification read:', err);
        }
      }
    },
    [notifications]
  );

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCountState(0);
    try {
      await markAllNotificationsReadApi();
      clearApiCache('/notifications');
    } catch (err) {
      console.error('Failed to mark all notifications read:', err);
    }
    showToast('All notifications marked as read');
  }, [showToast]);

  const deleteNotification = useCallback(
    (id: string) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      showToast('Notification dismissed');
    },
    [showToast]
  );

  const updateProfile = useCallback(
    async (data: Partial<PatientProfile>): Promise<boolean> => {
      const numericId = parseStrictNumericId(patient.numericId ?? patient.patientId ?? selectedPatientId);
      if (!numericId) {
        toast.error('No verified patient profile selected to update.');
        return false;
      }

      const fullName = cleanText(data.fullName ?? patient.fullName);
      const nameParts = fullName.split(/\s+/).filter(Boolean);
      const firstName = cleanText(data.firstName) || nameParts[0] || patient.firstName;
      const lastName = cleanText(data.lastName) || nameParts.slice(1).join(' ') || patient.lastName;

      const payload: Record<string, unknown> = {
        first_name: firstName,
        last_name: lastName,
        gender: data.gender ?? patient.gender,
        dob: data.dateOfBirth ?? patient.dateOfBirth,
        blood_group: data.bloodGroup ?? patient.bloodGroup,
        marital_status: data.maritalStatus ?? patient.maritalStatus,
        phone: data.phone ?? patient.phone,
        email: data.email ?? patient.email,
        address: data.address ?? patient.address,
        city: data.city ?? patient.city,
        state: data.state ?? patient.state,
        emergency_contact_name: data.emergencyContactName ?? patient.emergencyContactName,
        emergency_contact_number: data.emergencyContactPhone ?? patient.emergencyContactPhone,
        status: patient.status || 'active',
      };

      try {
        await updatePatientApi(numericId, payload);
        showToast('Profile updated successfully');
        await refreshPortalData();
        return true;
      } catch (err) {
        toast.error(getApiErrorMessage(err) || 'Failed to update patient profile.');
        return false;
      }
    },
    [patient, refreshPortalData, selectedPatientId, showToast]
  );

  const updateSettings = useCallback(
    async (data: Partial<PatientSettings>) => {
      const next = { ...settings, ...data };
      setSettings(next);
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      if (authAccount?.userId) {
        try {
          await updateUserPreferencesApi(authAccount.userId, next);
        } catch {
          // preferences saved locally if endpoint restricts
        }
      }
      showToast('Settings saved');
    },
    [authAccount, settings, showToast]
  );

  const unreadCount = useMemo(() => {
    const localUnread = notifications.filter((n) => !n.read).length;
    return Math.max(unreadCountState, localUnread);
  }, [notifications, unreadCountState]);

  const dashboardStats: DashboardStats = useMemo(
    () => ({
      totalAppointments: appointments.length,
      activePrescriptions: prescriptions.length,
      pendingLabReports: labReports.filter((l) => l.status === 'Pending').length,
      medicalRecords: records.length,
      unreadNotifications: unreadCount,
    }),
    [appointments.length, labReports, prescriptions.length, records.length, unreadCount]
  );

  const value = useMemo<PatientPortalContextValue>(
    () => ({
      isLoggedIn,
      isGuest: false,
      isLoading,
      isRefreshing,
      authStep,
      loggedInIdentifier,
      authAccount,
      patient,
      appointments,
      records,
      labReports,
      prescriptions,
      notifications,
      vitals,
      latestVital,
      bills,
      documents,
      discharges,
      familyCount,
      settings,
      language,
      t,
      doctors,
      departments,
      hospitals,
      dashboardStats,
      unreadCount,
      otpHint: null,
      authError,
      portalError,
      portalErrorKind,
      syncedAt,
      selectedHospitalId,
      selectedPatientId,
      selectedHospital,
      activeSession,
      availableHospitalsForPhone,
      hospitalsLinkedToPhone: availableHospitalsForPhone,
      availablePatientsForHospital,
      setAuthStep,
      setLanguage,
      commitLoginSession,
      refreshPortalData,
      selectHospital,
      selectPatient,
      switchHospital,
      switchPatient,
      continueAsGuest,
      logout,
      bookAppointment,
      cancelAppointment,
      rescheduleAppointment,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      updateProfile,
      updateSettings,
      showToast,
      clearHospitalPatientCache,
    }),
    [
      activeSession,
      appointments,
      authAccount,
      authError,
      authStep,
      availableHospitalsForPhone,
      availablePatientsForHospital,
      bills,
      bookAppointment,
      cancelAppointment,
      clearHospitalPatientCache,
      commitLoginSession,
      continueAsGuest,
      dashboardStats,
      deleteNotification,
      departments,
      discharges,
      doctors,
      documents,
      familyCount,
      hospitals,
      isLoading,
      isLoggedIn,
      isRefreshing,
      labReports,
      language,
      latestVital,
      loggedInIdentifier,
      logout,
      markAllNotificationsRead,
      markNotificationRead,
      notifications,
      patient,
      portalError,
      portalErrorKind,
      prescriptions,
      records,
      refreshPortalData,
      rescheduleAppointment,
      selectHospital,
      selectPatient,
      selectedHospital,
      selectedHospitalId,
      selectedPatientId,
      settings,
      showToast,
      switchHospital,
      switchPatient,
      syncedAt,
      t,
      unreadCount,
      updateProfile,
      updateSettings,
      vitals,
    ]
  );

  return (
    <PatientPortalContext.Provider value={value}>
      {children}
    </PatientPortalContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePatientPortal() {
  const ctx = useContext(PatientPortalContext);
  if (!ctx) throw new Error('usePatientPortal must be used within PatientPortalProvider');
  return ctx;
}
