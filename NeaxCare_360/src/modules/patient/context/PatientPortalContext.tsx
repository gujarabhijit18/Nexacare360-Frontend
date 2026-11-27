import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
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
  listPatientsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  rescheduleAppointmentApi,
  updatePatientApi,
  updateUserPreferencesApi,
} from '@/api/api';
import { toast } from '@/hooks/useToast';
import { translations } from '../data/translations';
import {
  asRecord,
  cleanText,
  clearPatientHospitalStorage,
  decodeJwtPayload,
  EMPTY_PATIENT_PROFILE,
  extractListItems,
  fetchVerifiedPatientPortalBundle,
  mapRawPatientToLinkedPatient,
  normalizeRoleToken,
  parseStrictNumericId,
  PatientPortalSecurityError,
} from '../services/patientPortalApi';
import type { HospitalLoginHint } from '../services/patientPortalApi';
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

const PatientPortalContext = createContext<PatientPortalContextValue | null>(null);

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
      speciality: 'Multi Speciality',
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
  const [syncedAt, setSyncedAt] = useState<string | null>(null);

  const activeFetchSeqRef = useRef(0);

  const t = translations[language];

  const showToast = useCallback((message: string) => {
    toast.success(message);
  }, []);

  const clearAllPortalState = useCallback(() => {
    setIsLoggedIn(false);
    setAuthStep('phone');
    setLoggedInIdentifier('');
    setAuthAccount(null);
    setAuthError(null);
    setPortalError(null);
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
    clearAllPortalState();
    navigate('/patient/login', { replace: true });
  }, [clearAllPortalState, navigate]);

  const loadPortalBundle = useCallback(
    async (
      targetPatientId: string | null,
      targetIdentifier: string,
      options?: { silent?: boolean; hospitalHint?: HospitalLoginHint }
    ) => {
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
      if (!isPatientPortalRoute(currentPath)) return;
      if (!hasApiAccessToken()) return;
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
      if (options?.silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setPortalError(null);

      try {
        const storedHosp = readVerifiedSessionHospital();
        const hint: HospitalLoginHint | undefined = options?.hospitalHint ?? (
          storedHosp
            ? { hospitalId: storedHosp.id, hospitalName: storedHosp.name }
            : undefined
        );
        const bundle = await fetchVerifiedPatientPortalBundle(targetPatientId, targetIdentifier, hint);
        if (seq !== activeFetchSeqRef.current) return;

        setAuthAccount(bundle.authAccount);
        setHospitals(bundle.hospitals);
        setApiPatients(bundle.linkedPatients);
        setVerifiedPatient(bundle.patient);
        setVitals(bundle.vitals);
        setLatestVital(bundle.latestVital);
        setAppointments(bundle.appointments);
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
      } catch (err) {
        if (seq !== activeFetchSeqRef.current) return;
        if (err instanceof PatientPortalSecurityError) {
          setPortalError(err.message);
          const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
          if (isPatientPortalRoute(currentPath)) {
            if (err.kind === 'UNAUTHENTICATED') {
              clearApiTokens();
              sessionStorage.removeItem(SESSION_KEY);
              sessionStorage.removeItem(AUTH_STORAGE_KEY);
              clearAllPortalState();
              if (currentPath !== '/patient/login') {
                navigate('/patient/login', { replace: true });
              }
            } else if (err.kind === 'FORBIDDEN_ROLE') {
              sessionStorage.removeItem(SESSION_KEY);
              sessionStorage.removeItem(AUTH_STORAGE_KEY);
              clearAllPortalState();
              if (currentPath !== '/patient/login') {
                navigate('/patient/login', { replace: true });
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
    [clearAllPortalState, logout, navigate]
  );

  // Restore verified session from storage & reload live patient profile from API on mount
  useEffect(() => {
    if (!initialPortalSession.hasValidToken) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void loadPortalBundle(initialPortalSession.patientId, initialPortalSession.identifier);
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
        speciality: 'Multi Speciality',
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

      try {
        const bundle = await fetchVerifiedPatientPortalBundle(null, identifier, hospitalHint);
        resolvedHospital = bundle.hospitals[0] ?? null;
        setAuthAccount(bundle.authAccount);
        setHospitals(bundle.hospitals);
        setApiPatients(bundle.linkedPatients);
        setVerifiedPatient(bundle.patient);
        setAppointments(bundle.appointments);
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
          speciality: 'Multi Speciality',
          status: 'active',
        };
        resolvedHospital = fallbackHospital;
        setHospitals([fallbackHospital]);
        try {
          const patientsRes = await listPatientsApi({ search: identifier, page: 1, size: 50 });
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
      setLoggedInIdentifier(identifier);
      setIsLoggedIn(true);
      setSelectedHospitalId(resolvedHospital?.id ?? null);
      setSelectedPatientId(null);
      setActiveSession(null);

      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({
          identifier,
          hospitalId: resolvedHospital?.id ?? '',
          hospitalName: resolvedHospital?.name ?? '',
        })
      );

      setAuthStep('select-patient');
      navigate('/patient/select-patient', { replace: true });
    },
    [navigate]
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
      navigate('/patient/select-patient');
    },
    [navigate]
  );

  const selectPatient = useCallback(
    (patientId: string) => {
      const targetHospitalId = selectedHospitalId || hospitals[0]?.id || '';
      commitSession(targetHospitalId, patientId);
      navigate('/patient/dashboard');
    },
    [commitSession, hospitals, navigate, selectedHospitalId]
  );

  const switchHospital = useCallback(() => {
    navigate('/patient/select-patient', { replace: true });
  }, [navigate]);

  const switchPatient = useCallback(() => {
    setAuthStep('select-patient');
    navigate('/patient/select-patient');
    showToast('Select a patient profile');
  }, [navigate, showToast]);

  const continueAsGuest = useCallback(() => {
    toast.error('Please sign in with your verified patient account to access your health portal.');
    navigate('/patient/login', { replace: true });
  }, [navigate]);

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
      if (!numericPatientId || !numericDoctorId) {
        const msg = 'Valid patient and doctor identifiers are required to book an appointment.';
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

      const res = await createAppointmentApi(apiPayload);
      const resRec = asRecord(res);
      if (resRec && 'success' in resRec && resRec.success === false) {
        throw new Error(cleanText(resRec.message) || 'Failed to book appointment');
      }
      const createdRec = asRecord(resRec?.data) ?? resRec;
      const newNumericId = parseStrictNumericId(createdRec?.id);
      const newAppt: Appointment = {
        id: cleanText(createdRec?.appointment_number) || (newNumericId ? `APT-${newNumericId}` : `APT-${Date.now()}`),
        numericId: newNumericId,
        hospitalId: hospitalObj?.id || '',
        patientId: String(numericPatientId),
        doctorId: payload.doctorId,
        doctorName: doctor?.name ?? 'Doctor',
        doctorPhoto: doctor?.photo,
        department: dept?.name ?? doctor?.specialization ?? 'General',
        hospital: hospitalObj?.name ?? 'Registered Hospital',
        date: payload.date,
        time: payload.time,
        status: 'Upcoming',
        consultationType: resolvedConsultationType,
        symptoms: payload.symptoms,
        notes: payload.reason,
        fee: doctor?.fee,
      };

      showToast('Appointment booked successfully!');
      await refreshPortalData();
      return newAppt;
    },
    [departments, doctors, hospitals, patient.numericId, patient.patientId, refreshPortalData, selectedHospital, selectedPatientId, showToast]
  );

  const cancelAppointment = useCallback(
    async (id: string) => {
      const target = appointments.find((a) => a.id === id);
      const numericId = target?.numericId ?? parseStrictNumericId(id.replace(/^APT-?/i, ''));
      if (!numericId) {
        toast.error('Unable to cancel: invalid appointment ID.');
        return;
      }
      await cancelAppointmentApi({
        appointment_id: numericId,
        reason: 'Cancelled by patient via Patient Portal',
      });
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
        toast.error('Unable to reschedule: invalid appointment ID.');
        return;
      }
      await rescheduleAppointmentApi({
        appointment_id: numericId,
        appointment_date: date,
        appointment_time: time,
      });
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

  const value: PatientPortalContextValue = {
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
  };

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
