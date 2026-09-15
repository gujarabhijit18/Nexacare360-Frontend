import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/hooks/useToast';
import type {
  PatientProfile,
  Appointment,
  MedicalRecord,
  LabReport,
  Prescription,
  NotificationItem,
  PatientSettings,
  PortalLanguage,
  AuthStep,
  BookAppointmentPayload,
  DashboardStats,
  LinkedPatient,
  Hospital,
  PatientSession,
} from '../types';
import {
  patientProfile as defaultPatientProfile,
  initialAppointments,
  initialRecords,
  initialLabReports,
  initialPrescriptions,
  initialNotifications,
  doctors,
  departments,
  hospitals as mockHospitals,
  ALL_LINKED_PATIENTS,
  MOCK_VALID_PHONE,
  MOCK_VALID_OTP,
  translations,
} from '../data';
import { computeDashboardStats } from '../data/dashboardData';

const SESSION_KEY = 'nexacare_patient_portal_session';

interface PatientPortalContextValue {
  isLoggedIn: boolean;
  isGuest: boolean;
  isLoading: boolean;
  authStep: AuthStep;
  loggedInPhone: string;
  patient: PatientProfile;
  appointments: Appointment[];
  records: MedicalRecord[];
  labReports: LabReport[];
  prescriptions: Prescription[];
  notifications: NotificationItem[];
  settings: PatientSettings;
  language: PortalLanguage;
  t: (typeof translations)['en'];
  doctors: typeof doctors;
  departments: typeof departments;
  hospitals: Hospital[];
  dashboardStats: DashboardStats;
  unreadCount: number;
  otpHint: string | null;
  authError: string | null;

  selectedHospitalId: string | null;
  selectedPatientId: string | null;
  selectedHospital: Hospital | null;
  activeSession: PatientSession | null;

  availableHospitalsForPhone: Hospital[];
  hospitalsLinkedToPhone: Hospital[];
  availablePatientsForHospital: LinkedPatient[];

  setAuthStep: (step: AuthStep) => void;
  setLanguage: (lang: PortalLanguage) => void;
  sendOtp: (phone: string) => boolean;
  verifyOtp: (phone: string, otp: string) => boolean;
  selectHospital: (hospitalId: string) => void;
  selectPatient: (patientId: string) => void;
  switchHospital: () => void;
  switchPatient: () => void;
  continueAsGuest: () => void;
  logout: () => void;
  bookAppointment: (payload: BookAppointmentPayload) => Appointment;
  cancelAppointment: (id: string) => void;
  rescheduleAppointment: (id: string, date: string, time: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  updateProfile: (data: Partial<PatientProfile>) => void;
  updateSettings: (data: Partial<PatientSettings>) => void;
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

export function PatientPortalProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isGuest, setIsGuest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authStep, setAuthStep] = useState<AuthStep>('phone');
  const [loggedInPhone, setLoggedInPhone] = useState<string>(MOCK_VALID_PHONE);

  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<PatientSession | null>(null);

  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [records, setRecords] = useState<MedicalRecord[]>(initialRecords);
  const [labReports, setLabReports] = useState<LabReport[]>(initialLabReports);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>(initialPrescriptions);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [settings, setSettings] = useState<PatientSettings>(defaultSettings);
  const [language, setLanguage] = useState<PortalLanguage>('en');
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const t = translations[language];

  // Restore session from sessionStorage on mount
  useEffect(() => {
    try {
      const authStored = sessionStorage.getItem('nexacare_patient_auth');
      if (authStored) {
        const parsed = JSON.parse(authStored);
        if (parsed.phone) {
          setLoggedInPhone(parsed.phone);
          setIsLoggedIn(true);
        }
        if (parsed.hospitalId) {
          setSelectedHospitalId(parsed.hospitalId);
        }
      }

      const stored = sessionStorage.getItem(SESSION_KEY);
      if (stored) {
        const sessionData: PatientSession = JSON.parse(stored);
        if (sessionData.hospital_id && sessionData.patient_id) {
          setSelectedHospitalId(sessionData.hospital_id);
          setSelectedPatientId(sessionData.patient_id);
          setActiveSession(sessionData);
          setIsLoggedIn(true);
        }
      }
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem('nexacare_patient_auth');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const showToast = useCallback((message: string) => {
    toast.success(message);
  }, []);

  // Compute available hospitals for logged-in phone number
  const availableHospitalsForPhone = useMemo(() => {
    const cleanedPhone = loggedInPhone.replace(/\D/g, '').slice(-10);
    const linkedPatients = ALL_LINKED_PATIENTS.filter((p) => p.phone === cleanedPhone);
    const hospitalIds = Array.from(new Set(linkedPatients.flatMap((p) => p.hospitalIds)));
    const matchedHospitals = mockHospitals.filter((h) => hospitalIds.includes(h.id));
    return matchedHospitals.length > 0 ? matchedHospitals : mockHospitals;
  }, [loggedInPhone]);

  // Compute available patients for selected hospital and logged-in phone
  const availablePatientsForHospital = useMemo(() => {
    if (!selectedHospitalId) return [];
    const cleanedPhone = loggedInPhone.replace(/\D/g, '').slice(-10);
    return ALL_LINKED_PATIENTS.filter(
      (p) => p.phone === cleanedPhone && p.hospitalIds.includes(selectedHospitalId)
    );
  }, [loggedInPhone, selectedHospitalId]);

  // Dynamic current patient profile
  const patient: PatientProfile = useMemo(() => {
    if (selectedPatientId) {
      const found = ALL_LINKED_PATIENTS.find((p) => p.patientId === selectedPatientId);
      if (found) {
        return {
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
          address: 'FC Road, Shivajinagar',
          city: 'Pune',
          photoUrl: found.photoUrl,
          hospitalId: selectedHospitalId || 'HOSP-001',
        };
      }
    }
    return defaultPatientProfile;
  }, [selectedPatientId, selectedHospitalId]);

  const selectedHospital = useMemo(() => {
    return mockHospitals.find((h) => h.id === selectedHospitalId) || null;
  }, [selectedHospitalId]);

  // Isolated filtered datasets for active hospital and patient
  const filteredAppointments = useMemo(() => {
    if (!selectedHospitalId || !selectedPatientId) return appointments;
    return appointments.filter(
      (a) =>
        (!a.hospitalId || a.hospitalId === selectedHospitalId) &&
        (!a.patientId || a.patientId === selectedPatientId)
    );
  }, [appointments, selectedHospitalId, selectedPatientId]);

  const filteredRecords = useMemo(() => {
    if (!selectedHospitalId || !selectedPatientId) return records;
    return records.filter(
      (r) =>
        (!r.hospitalId || r.hospitalId === selectedHospitalId) &&
        (!r.patientId || r.patientId === selectedPatientId)
    );
  }, [records, selectedHospitalId, selectedPatientId]);

  const filteredLabReports = useMemo(() => {
    if (!selectedHospitalId || !selectedPatientId) return labReports;
    return labReports.filter(
      (l) =>
        (!l.hospitalId || l.hospitalId === selectedHospitalId) &&
        (!l.patientId || l.patientId === selectedPatientId)
    );
  }, [labReports, selectedHospitalId, selectedPatientId]);

  const filteredPrescriptions = useMemo(() => {
    if (!selectedHospitalId || !selectedPatientId) return prescriptions;
    return prescriptions.filter(
      (p) =>
        (!p.hospitalId || p.hospitalId === selectedHospitalId) &&
        (!p.patientId || p.patientId === selectedPatientId)
    );
  }, [prescriptions, selectedHospitalId, selectedPatientId]);

  const filteredNotifications = useMemo(() => {
    if (!selectedHospitalId || !selectedPatientId) return notifications;
    return notifications.filter(
      (n) =>
        (!n.hospitalId || n.hospitalId === selectedHospitalId) &&
        (!n.patientId || n.patientId === selectedPatientId)
    );
  }, [notifications, selectedHospitalId, selectedPatientId]);

  const sendOtp = useCallback((phone: string): boolean => {
    const cleaned = phone.replace(/\D/g, '').slice(-10);
    if (cleaned.length !== 10) {
      setAuthError('Please enter a valid 10-digit mobile number.');
      return false;
    }
    setLoggedInPhone(cleaned);
    setAuthError(null);
    setAuthStep('otp');
    setOtpHint(`Demo OTP: ${MOCK_VALID_OTP}`);
    showToast(`OTP sent to +91 ${cleaned}. Demo OTP: ${MOCK_VALID_OTP}`);
    return true;
  }, [showToast]);

  const commitSession = useCallback(
    (hId: string, pId: string) => {
      const hospitalObj = mockHospitals.find((h) => h.id === hId);
      const patientObj = ALL_LINKED_PATIENTS.find((p) => p.patientId === pId);

      const sessionObj: PatientSession = {
        hospital_id: hId,
        hospital_name: hospitalObj?.name || 'NexaCare Hospital',
        patient_id: pId,
        patient_name: patientObj?.patientName || 'Rahul Sharma',
        patient_avatar: patientObj?.photoUrl,
      };

      setSelectedHospitalId(hId);
      setSelectedPatientId(pId);
      setActiveSession(sessionObj);
      setIsLoggedIn(true);
      setIsGuest(false);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
      showToast(`Active Session: ${hospitalObj?.name} • ${patientObj?.patientName}`);
    },
    [showToast]
  );

  const verifyOtp = useCallback(
    (phone: string, otp: string): boolean => {
      const cleaned = phone.replace(/\D/g, '').slice(-10);
      if (otp !== MOCK_VALID_OTP) {
        setAuthError(`Invalid OTP. Use demo code ${MOCK_VALID_OTP}`);
        return false;
      }
      setAuthError(null);
      setLoggedInPhone(cleaned);
      setIsLoggedIn(true);

      sessionStorage.setItem('nexacare_patient_auth', JSON.stringify({ phone: cleaned }));

      // Reset selection steps for a fresh session
      setSelectedHospitalId(null);
      setSelectedPatientId(null);
      setActiveSession(null);

      // Hospital selection page removed - auto-select first hospital for this phone
      const linkedForPhone = ALL_LINKED_PATIENTS.filter((p) => p.phone === cleaned);
      const hospitalIds = Array.from(new Set(linkedForPhone.flatMap((p) => p.hospitalIds)));
      const hospitalsForPhone = hospitalIds.length > 0 ? mockHospitals.filter((h) => hospitalIds.includes(h.id)) : mockHospitals;
      const autoHospitalId = hospitalsForPhone[0]?.id || mockHospitals[0]?.id;
      if (autoHospitalId) {
        setSelectedHospitalId(autoHospitalId);
        try {
          const authStored = sessionStorage.getItem('nexacare_patient_auth');
          if (authStored) {
            const parsed = JSON.parse(authStored);
            parsed.hospitalId = autoHospitalId;
            sessionStorage.setItem('nexacare_patient_auth', JSON.stringify(parsed));
          }
        } catch {}
        const patientsForHospital = ALL_LINKED_PATIENTS.filter((p) => p.phone === cleaned && p.hospitalIds.includes(autoHospitalId));
        if (patientsForHospital.length === 1) {
          commitSession(autoHospitalId, patientsForHospital[0].patientId);
          setAuthStep('select-patient');
          navigate('/patient/dashboard', { replace: true });
          return true;
        }
        setAuthStep('select-patient');
        navigate('/patient/select-patient', { replace: true });
        return true;
      }
      setAuthStep('select-patient');
      navigate('/patient/select-patient');
      return true;
    },
    [navigate, commitSession]
  );

  const selectHospital = useCallback(
    (hospitalId: string) => {
      setSelectedHospitalId(hospitalId);
      setSelectedPatientId(null);

      const authStored = sessionStorage.getItem('nexacare_patient_auth');
      if (authStored) {
        try {
          const parsed = JSON.parse(authStored);
          parsed.hospitalId = hospitalId;
          sessionStorage.setItem('nexacare_patient_auth', JSON.stringify(parsed));
        } catch (e) {}
      }

      // STEP 2: Always route to Patient Selection Screen after choosing a hospital
      setAuthStep('select-patient');
      navigate('/patient/select-patient');
    },
    [navigate]
  );

  const selectPatient = useCallback(
    (patientId: string) => {
      if (!selectedHospitalId) return;
      commitSession(selectedHospitalId, patientId);
      navigate('/patient/dashboard');
    },
    [commitSession, selectedHospitalId, navigate]
  );

  const switchHospital = useCallback(() => {
    // Hospital selection page removed - keep current hospital or auto-select first
    showToast('Hospital selection is now automatic');
    navigate('/patient/select-patient', { replace: true });
  }, [navigate, showToast]);

  const switchPatient = useCallback(() => {
    if (!selectedHospitalId) {
      switchHospital();
      return;
    }
    setAuthStep('select-patient');
    navigate('/patient/select-patient');
    showToast('Select a patient profile');
  }, [selectedHospitalId, switchHospital, navigate, showToast]);

  const continueAsGuest = useCallback(() => {
    setIsGuest(true);
    setIsLoggedIn(false);
    navigate('/patient/dashboard');
  }, [navigate]);

  const clearHospitalPatientCache = useCallback(() => {
    setSelectedHospitalId(null);
    setSelectedPatientId(null);
    setActiveSession(null);
    sessionStorage.removeItem(SESSION_KEY);
    
    const authStored = sessionStorage.getItem('nexacare_patient_auth');
    if (authStored) {
      try {
        const parsed = JSON.parse(authStored);
        delete parsed.hospitalId;
        sessionStorage.setItem('nexacare_patient_auth', JSON.stringify(parsed));
      } catch (e) {}
    }

    showToast('Cache cleared. Please re-select hospital and patient.');
  }, [showToast]);

  const logout = useCallback(() => {
    setIsLoggedIn(false);
    setIsGuest(false);
    setAuthStep('phone');
    setOtpHint(null);
    setAuthError(null);
    setSelectedHospitalId(null);
    setSelectedPatientId(null);
    setActiveSession(null);
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem('nexacare_patient_auth');
    navigate('/patient/login');
  }, [navigate]);

  const bookAppointment = useCallback(
    (payload: BookAppointmentPayload): Appointment => {
      const doctor = doctors.find((d) => d.id === payload.doctorId);
      const dept = departments.find((d) => d.id === payload.departmentId);
      const hospitalObj = mockHospitals.find((h) => h.id === payload.hospitalId);
      const newAppt: Appointment = {
        id: `APT-2026-${String(appointments.length + 1).padStart(3, '0')}`,
        hospitalId: payload.hospitalId || selectedHospitalId || 'HOSP-001',
        patientId: selectedPatientId || 'PAT-NC-001',
        doctorId: payload.doctorId,
        doctorName: doctor?.name ?? 'Unknown Doctor',
        doctorPhoto: doctor?.photo,
        department: dept?.name ?? 'General',
        hospital: hospitalObj?.name ?? 'NexaCare Hospital',
        date: payload.date,
        time: payload.time,
        status: 'Upcoming',
        consultationType: payload.appointmentType,
        symptoms: payload.symptoms,
        notes: payload.reason + (payload.documentName ? ` | Doc: ${payload.documentName}` : ''),
        fee: doctor?.fee,
      };
      setAppointments((prev) => [newAppt, ...prev]);
      showToast('Appointment booked successfully!');
      return newAppt;
    },
    [appointments.length, selectedHospitalId, selectedPatientId, showToast]
  );

  const cancelAppointment = useCallback(
    (id: string) => {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: 'Cancelled' as const } : a))
      );
      showToast('Appointment cancelled');
    },
    [showToast]
  );

  const rescheduleAppointment = useCallback(
    (id: string, date: string, time: string) => {
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, date, time, status: 'Upcoming' as const } : a))
      );
      showToast('Appointment rescheduled');
    },
    [showToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All notifications marked as read');
  }, [showToast]);

  const deleteNotification = useCallback(
    (id: string) => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      showToast('Notification deleted');
    },
    [showToast]
  );

  const updateProfile = useCallback(
    (data: Partial<PatientProfile>) => {
      showToast('Profile updated successfully');
    },
    [showToast]
  );

  const updateSettings = useCallback(
    (data: Partial<PatientSettings>) => {
      setSettings((prev) => ({ ...prev, ...data }));
      showToast('Settings saved');
    },
    [showToast]
  );

  const dashboardStats = useMemo(() => {
    const base = computeDashboardStats();
    return {
      ...base,
      totalAppointments: filteredAppointments.length,
      activePrescriptions: filteredPrescriptions.length,
      pendingLabReports: filteredLabReports.filter((l) => l.status === 'Pending').length,
      medicalRecords: filteredRecords.length,
      unreadNotifications: filteredNotifications.filter((n) => !n.read).length,
    };
  }, [
    filteredAppointments.length,
    filteredPrescriptions.length,
    filteredLabReports,
    filteredRecords.length,
    filteredNotifications,
  ]);

  const unreadCount = filteredNotifications.filter((n) => !n.read).length;

  const value: PatientPortalContextValue = {
    isLoggedIn,
    isGuest,
    isLoading,
    authStep,
    loggedInPhone,
    patient,
    appointments: filteredAppointments,
    records: filteredRecords,
    labReports: filteredLabReports,
    prescriptions: filteredPrescriptions,
    notifications: filteredNotifications,
    settings,
    language,
    t,
    doctors,
    departments,
    hospitals: mockHospitals,
    dashboardStats,
    unreadCount,
    otpHint,
    authError,
    selectedHospitalId,
    selectedPatientId,
    selectedHospital,
    activeSession,
    availableHospitalsForPhone,
    hospitalsLinkedToPhone: availableHospitalsForPhone,
    availablePatientsForHospital,
    setAuthStep,
    setLanguage,
    sendOtp,
    verifyOtp,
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

export function usePatientPortal() {
  const ctx = useContext(PatientPortalContext);
  if (!ctx) throw new Error('usePatientPortal must be used within PatientPortalProvider');
  return ctx;
}
