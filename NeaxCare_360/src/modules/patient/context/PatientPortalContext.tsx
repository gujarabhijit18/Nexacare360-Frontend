import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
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
} from '../types';
import {
  patientProfile,
  initialAppointments,
  initialRecords,
  initialLabReports,
  initialPrescriptions,
  initialNotifications,
  doctors,
  departments,
  hospitals,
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
  hospitals: typeof hospitals;
  dashboardStats: DashboardStats;
  unreadCount: number;
  otpHint: string | null;
  authError: string | null;

  setAuthStep: (step: AuthStep) => void;
  setLanguage: (lang: PortalLanguage) => void;
  sendOtp: (phone: string) => boolean;
  login: (phone: string, otp: string) => boolean;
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
  toastMessage: string | null;
  clearToast: () => void;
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
  const [patient, setPatient] = useState<PatientProfile>(patientProfile);
  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [records] = useState<MedicalRecord[]>(initialRecords);
  const [labReports] = useState<LabReport[]>(initialLabReports);
  const [prescriptions] = useState<Prescription[]>(initialPrescriptions);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [settings, setSettings] = useState<PatientSettings>(defaultSettings);
  const [language, setLanguage] = useState<PortalLanguage>('en');
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const t = translations[language];

  useEffect(() => {
    const session = localStorage.getItem(SESSION_KEY);
    if (session === 'logged-in') {
      setIsLoggedIn(true);
    } else if (session === 'guest') {
      setIsGuest(true);
    }
    const timer = setTimeout(() => setIsLoading(false), 400);
    return () => clearTimeout(timer);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const clearToast = useCallback(() => setToastMessage(null), []);

  const sendOtp = useCallback((phone: string): boolean => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length !== 10) {
      setAuthError('Please enter a valid 10-digit mobile number.');
      return false;
    }
    setAuthError(null);
    setAuthStep('otp');
    setOtpHint(`Demo OTP: ${MOCK_VALID_OTP}`);
    showToast(`OTP sent to +91 ${cleaned}. Demo OTP: ${MOCK_VALID_OTP}`);
    return true;
  }, [showToast]);

  const login = useCallback((phone: string, otp: string): boolean => {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned !== MOCK_VALID_PHONE || otp !== MOCK_VALID_OTP) {
      setAuthError('Invalid phone number or OTP. Use 9876543210 / 123456');
      return false;
    }
    setAuthError(null);
    setIsLoggedIn(true);
    setIsGuest(false);
    localStorage.setItem(SESSION_KEY, 'logged-in');
    navigate('/patient/dashboard');
    return true;
  }, [navigate]);

  const continueAsGuest = useCallback(() => {
    setIsGuest(true);
    setIsLoggedIn(false);
    localStorage.setItem(SESSION_KEY, 'guest');
    navigate('/patient/dashboard');
  }, [navigate]);

  const logout = useCallback(() => {
    setIsLoggedIn(false);
    setIsGuest(false);
    setAuthStep('phone');
    setOtpHint(null);
    setAuthError(null);
    localStorage.removeItem(SESSION_KEY);
    navigate('/patient/login');
  }, [navigate]);

  const bookAppointment = useCallback((payload: BookAppointmentPayload): Appointment => {
    const doctor = doctors.find((d) => d.id === payload.doctorId);
    const dept = departments.find((d) => d.id === payload.departmentId);
    const hospital = hospitals.find((h) => h.id === payload.hospitalId);
    const newAppt: Appointment = {
      id: `APT-2026-${String(appointments.length + 1).padStart(3, '0')}`,
      doctorId: payload.doctorId,
      doctorName: doctor?.name ?? 'Unknown Doctor',
      doctorPhoto: doctor?.photo,
      department: dept?.name ?? 'General',
      hospital: hospital?.name ?? 'NexaCare Hospital',
      date: payload.date,
      time: payload.time,
      status: 'Upcoming',
      consultationType: payload.appointmentType,
      symptoms: payload.symptoms,
      notes: payload.reason + (payload.documentName ? ` | Doc: ${payload.documentName}` : ''),
      fee: doctor?.fee,
    };
    setAppointments((prev) => [newAppt, ...prev]);
    return newAppt;
  }, [appointments.length]);

  const cancelAppointment = useCallback((id: string) => {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: 'Cancelled' as const } : a))
    );
    showToast('Appointment cancelled successfully');
  }, [showToast]);

  const rescheduleAppointment = useCallback((id: string, date: string, time: string) => {
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, date, time, status: 'Upcoming' as const } : a
      )
    );
    showToast('Appointment rescheduled successfully');
  }, [showToast]);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    showToast('All notifications marked as read');
  }, [showToast]);

  const deleteNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    showToast('Notification deleted');
  }, [showToast]);

  const updateProfile = useCallback((data: Partial<PatientProfile>) => {
    setPatient((prev) => ({ ...prev, ...data }));
    showToast('Profile updated successfully');
  }, [showToast]);

  const updateSettings = useCallback((data: Partial<PatientSettings>) => {
    setSettings((prev) => ({ ...prev, ...data }));
    showToast('Settings saved');
  }, [showToast]);

  const dashboardStats = useMemo(() => {
    const base = computeDashboardStats();
    return {
      ...base,
      totalAppointments: appointments.length,
      unreadNotifications: notifications.filter((n) => !n.read).length,
    };
  }, [appointments.length, notifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const value: PatientPortalContextValue = {
    isLoggedIn,
    isGuest,
    isLoading,
    authStep,
    patient,
    appointments,
    records,
    labReports,
    prescriptions,
    notifications,
    settings,
    language,
    t,
    doctors,
    departments,
    hospitals,
    dashboardStats,
    unreadCount,
    otpHint,
    authError,
    setAuthStep,
    setLanguage,
    sendOtp,
    login,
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
    toastMessage,
    clearToast,
  };

  return (
    <PatientPortalContext.Provider value={value}>
      {children}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-[100] px-4 py-3 rounded-xl bg-slate-900 text-white text-sm shadow-lg max-w-sm border border-slate-700">
          {toastMessage}
        </div>
      )}
    </PatientPortalContext.Provider>
  );
}

export function usePatientPortal() {
  const ctx = useContext(PatientPortalContext);
  if (!ctx) throw new Error('usePatientPortal must be used within PatientPortalProvider');
  return ctx;
}
