import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, demoUsers } from '../data/users';
import { ROLE_CREDENTIALS, ROLE_LABELS, type UserRole } from '../data/roles';
import { Patient, demoPatients } from '../data/patients';
import { Appointment, demoAppointments, mapApiAppointmentToFrontend } from '../data/appointments';
import { Transaction, recentTransactions, InsuranceClaim, demoInsuranceClaims } from '../data/revenue';
import { InventoryItem, demoInventory } from '../data/inventory';
import { SystemNotification, demoNotifications } from '../data/notifications';
import {
  NurseTask,
  MedicationSchedule,
  DoctorInstruction,
  ChatMessage,
  ShiftEntry,
  AttendanceRecord,
  HandoverNote,
  TaskStatus,
  TaskType,
  nurseTasks as initialNurseTasks,
  nurseMedicationSchedule as initialNurseMeds,
  doctorInstructions as initialDoctorInstructions,
  doctorChatMessages as initialDoctorChatMessages,
  nurseShiftSchedule as initialNurseShifts,
  nurseAttendance as initialNurseAttendance,
  handoverNotes as initialHandoverNotes
} from '../modules/nurse/data';
import { VitalsReading, vitalsTimeSeries as initialVitalsReadings } from '../data/vitals';
import { TestOrder, demoTestOrders as initialLabOrders } from '../data/labReports';
import { listAppointmentsApi, listPatientsApi, recordPatientVitalsApi, listNurseTasksApi, listNursesApi, searchNursesApi, hasApiAccessToken } from '../api/api';

export type PageId =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'billing'
  | 'inventory'
  | 'reports'
  | 'expenses'
  | 'insurance'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'ai-assistant'
  | 'doctor-management'
  | 'staff-management'
  | 'department-management'
  | 'bed-allocation'
  | 'pharmacy-dashboard'
  | 'pharmacy-medicines'
  | 'pharmacy-inventory'
  | 'pharmacy-prescriptions'
  | 'pharmacy-billing'
  | 'pharmacy-suppliers'
  | 'pharmacy-purchases'
  | 'pharmacy-reports'
  | 'nurse-vitals'
  | 'nurse-medications'
  | 'nurse-tasks'
  | 'nurse-lab'
  | 'nurse-communication'
  | 'nurse-shifts'
  | 'reception-token-queue'
  | 'reception-billing'
  | 'reception-check-in'
  | 'transaction-history'
  | 'prescription-management'
  | 'medical-records'
  | 'lab-reports'
  | 'lab-patient-test-management'
  | 'lab-test-orders'
  | 'lab-samples'
  | 'lab-processing'
  | 'lab-report-approval'
  | 'lab-result-sharing'
  | 'lab-analytics';

interface AppContextType {
  // Auth state
  currentUser: User | null;
  activeRole: User['role'];
  login: (email: string, password: string) => boolean;
  loginWithApiUser: (profile: {
    id: number | string;
    email: string;
    full_name: string;
    role_name: string;
    profile_image?: string | null;
  }) => boolean;
  logout: () => void;
  setSimulatedRole: (role: User['role']) => void;

  // Navigation
  currentPage: PageId;
  setCurrentPage: (page: PageId) => void;

  // Global Lists for interactivity
  patients: Patient[];
  appointments: Appointment[];
  transactions: Transaction[];
  insuranceClaims: InsuranceClaim[];
  inventory: InventoryItem[];
  notifications: SystemNotification[];

  // Nurse Station state
  nurseTasks: NurseTask[];
  nurseMeds: MedicationSchedule[];
  doctorInstructions: DoctorInstruction[];
  doctorChatMessages: ChatMessage[];
  nurseShifts: ShiftEntry[];
  nurseAttendance: AttendanceRecord[];
  handoverNotes: HandoverNote[];
  vitalsReadings: Record<string, VitalsReading[]>;
  labOrders: TestOrder[];

  // Interactivity Actions
  addPatient: (patient: Omit<Patient, 'id'>) => void;
  bookAppointment: (appointment: Omit<Appointment, 'id'>) => void;
  updateAppointmentStatus: (id: string, status: Appointment['status']) => void;
  rescheduleAppointment: (id: string, date: string, time: string) => void;
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'status'>) => void;
  dispenseMedicine: (id: string, quantity: number) => boolean;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  triggerEmergencyAlert: (message: string) => void;

  // Nurse Dashboard Actions
  updateNurseTaskStatus: (id: string, status: TaskStatus) => void;
  markMedicationGiven: (id: string) => void;
  acknowledgeDoctorInstruction: (id: string) => void;
  sendDoctorChatMessage: (message: string) => void;
  sendPatientStatusUpdate: (patientId: string, updateText: string) => void;
  markAttendance: () => void;
  addHandoverNote: (summary: string, criticalPatients: string) => void;
  addVitalsReading: (patientId: string, reading: VitalsReading) => Promise<boolean>;
  toggleLabSample: (id: string) => void;

  // Theme
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  refreshAppointments: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const SESSION_KEY = 'nexacare_session';
const THEME_KEY = 'nexacare_theme';

function loadSessionUser(): User | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { userId: string; user?: User };
    // If full user object was stored (API login), restore it directly
    if (parsed.user) return parsed.user;
    // Fallback: demo login – look up by userId
    return demoUsers.find((u) => u.id === parsed.userId) ?? null;
  } catch {
    return null;
  }
}

function loadTheme(): 'light' | 'dark' {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return 'light';
}

function applyThemeClass(theme: 'light' | 'dark') {
  const root = window.document.documentElement;
  if (theme === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');
}

function mapApiRoleToUserRole(roleName: string): UserRole {
  const normalized = roleName.trim().toLowerCase().replace(/[\s_-]+/g, '');
  const aliasMap: Record<string, UserRole> = {
    admin: 'admin',
    hospitaladmin: 'admin',
    doctor: 'doctor',
    nurse: 'nurse',
    reception: 'reception',
    receptionist: 'reception',
    accountant: 'accountant',
    pharmacy: 'pharmacy',
    pharmacist: 'pharmacy',
    lab: 'lab',
    laboratory: 'lab',
    labtechnician: 'lab',
  };

  if (aliasMap[normalized]) return aliasMap[normalized];

  const roleEntry = Object.entries(ROLE_LABELS).find(
    ([, label]) => label.toLowerCase().replace(/\s+/g, '') === normalized
  );
  return (roleEntry?.[0] ?? 'admin') as UserRole;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => loadSessionUser());
  const [activeRole, setActiveRole] = useState<User['role']>(
    () => loadSessionUser()?.role ?? 'admin'
  );

  const [currentPage, setCurrentPage] = useState<PageId>('dashboard');
  const [patients, setPatients] = useState<Patient[]>(demoPatients);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>(recentTransactions);
  const [insuranceClaims, setInsuranceClaims] = useState<InsuranceClaim[]>(demoInsuranceClaims);
  const [inventory, setInventory] = useState<InventoryItem[]>(demoInventory);
  const [notifications, setNotifications] = useState<SystemNotification[]>(demoNotifications);

  // Nurse Station states
  const [nurseTasks, setNurseTasks] = useState<NurseTask[]>(initialNurseTasks);
  const [currentNurseId, setCurrentNurseId] = useState<number | null>(null);
  const [nurseMeds, setNurseMeds] = useState<MedicationSchedule[]>(initialNurseMeds);
  const [doctorInstructions, setDoctorInstructions] = useState<DoctorInstruction[]>(initialDoctorInstructions);
  const [doctorChatMessages, setDoctorChatMessages] = useState<ChatMessage[]>(initialDoctorChatMessages);
  const [nurseShifts, setNurseShifts] = useState<ShiftEntry[]>(initialNurseShifts);
  const [nurseAttendance, setNurseAttendance] = useState<AttendanceRecord[]>(initialNurseAttendance);
  const [handoverNotes, setHandoverNotes] = useState<HandoverNote[]>(initialHandoverNotes);
  const [vitalsReadings, setVitalsReadings] = useState<Record<string, VitalsReading[]>>(initialVitalsReadings);
  const [labOrders, setLabOrders] = useState<TestOrder[]>(initialLabOrders);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const initial = loadTheme();
    applyThemeClass(initial);
    return initial;
  });

  const refreshAppointments = async () => {
    if (!hasApiAccessToken()) {
      setAppointments(demoAppointments);
      return;
    }
    const allowedRoles = ['admin', 'doctor', 'reception'];
    if (!currentUser || !allowedRoles.includes(currentUser.role)) {
      return;
    }
    if (window.location.pathname.startsWith('/patients')) {
      return;
    }
    try {
      const res = await listAppointmentsApi({ page: 1, size: 100 });
      if (res?.success && res?.data?.items) {
        const mapped = res.data.items.map((item: any) => mapApiAppointmentToFrontend(item));
        setAppointments(mapped);
      }
    } catch (error) {
      console.error('Failed to refresh appointments in context:', error);
    }
  };

  const refreshPatients = async () => {
    if (!hasApiAccessToken()) return;
    try {
      const res = await listPatientsApi({ page: 1, size: 500 });
      if (res?.success && res?.data?.items) {
        const mapped = res.data.items.map((item: any) => {
          const fName = item.first_name || '';
          const lName = item.last_name || '';
          const fullName = `${fName} ${lName}`.trim() || item.name || `Patient #${item.id}`;

          let birthYear = 1990;
          let age = 35;
          if (item.dob) {
            birthYear = new Date(item.dob).getFullYear();
            if (!isNaN(birthYear)) {
              age = new Date().getFullYear() - birthYear;
            }
          }

          return {
            id: String(item.id),
            dbId: item.id,
            name: fullName,
            age,
            gender: item.gender || 'Male',
            bloodType: item.blood_group || 'O+',
            phone: item.phone || '',
            email: item.email || '',
            address: item.address || '',
            lastVisit: String(item.created_at || new Date().toISOString()).split('T')[0],
            status: (item.status === 'active' ? 'Inpatient' : 'Outpatient') as 'Inpatient' | 'Outpatient' | 'ICU' | 'Discharged',
            room: item.room || 'Ward-101',
            primaryDoctor: 'Dr. Alexander Ross',
            vitals: {
              heartRate: 75,
              bloodPressure: '120/80',
              temperature: '98.6°F',
              oxygenLevel: 98
            },
            symptoms: [],
            allergies: [],
            medications: []
          };
        });
        setPatients(mapped);
        if (currentUser?.role === 'nurse') {
          refreshNurseTasks(mapped);
        }
      }
    } catch (error) {
      console.error('Failed to refresh patients in context:', error);
    }
  };

  const resolveNurseId = async (): Promise<number> => {
    if (currentNurseId) return currentNurseId;
    if (!currentUser || !hasApiAccessToken()) return 11;

    try {
      const userIdNum = Number(currentUser.id);
      if (!isNaN(userIdNum)) {
        const res = await listNursesApi({ size: 100 });
        if (res?.success && res?.data?.items) {
          const matchingNurse = res.data.items.find((n: any) => n.user_id === userIdNum);
          if (matchingNurse) {
            console.log(`Resolved Nurse ID ${matchingNurse.id} for User ID ${userIdNum}`);
            setCurrentNurseId(matchingNurse.id);
            return matchingNurse.id;
          }
        }
      }
    } catch (err) {
      console.warn("Failed to list nurses to resolve ID, trying search:", err);
    }

    try {
      if (currentUser.email) {
        const searchRes = await searchNursesApi({ q: currentUser.email });
        const items = searchRes?.data?.items || [];
        const matchingNurse = items.find((n: any) => String(n.email || '').toLowerCase() === currentUser.email.toLowerCase() || n.user_id === Number(currentUser.id));
        if (matchingNurse) {
          console.log(`Resolved Nurse ID ${matchingNurse.id} via search for email ${currentUser.email}`);
          setCurrentNurseId(matchingNurse.id);
          return matchingNurse.id;
        }
      }
    } catch (err) {
      console.warn("Failed to search nurse to resolve ID:", err);
    }

    const fallbackId = 11;
    return fallbackId;
  };

  const refreshNurseTasks = async (patientsList?: Patient[]) => {
    if (!hasApiAccessToken() || !currentUser) return;
    try {
      const nurseId = await resolveNurseId();
      let res;
      try {
        res = await listNurseTasksApi(nurseId);
      } catch (err) {
        if (nurseId !== 11) {
          console.warn(`Failed to fetch tasks for nurse ${nurseId}, falling back to nurse 11:`, err);
          res = await listNurseTasksApi(11);
        } else {
          throw err;
        }
      }
      if (res?.success && res?.data?.items) {
        const listToUse = patientsList || patients;
        const mapped = res.data.items.map((item: any) => {
          const patient = listToUse.find(p => p.dbId === item.patient_id || p.id === String(item.patient_id));
          const patientName = patient ? patient.name : `Patient #${item.patient_id}`;
          const room = patient ? patient.room : 'Ward-101';

          let status: TaskStatus = 'Pending';
          if (item.status === 'Completed' || item.status === 'completed') {
            status = 'Completed';
          } else if (item.status === 'Delayed' || item.status === 'delayed') {
            status = 'Delayed';
          }

          let type: TaskType = 'Vitals Check';
          const titleLower = String(item.title || '').toLowerCase();
          if (titleLower.includes('dressing')) {
            type = 'Dressing';
          } else if (titleLower.includes('injection')) {
            type = 'Injection';
          } else if (titleLower.includes('sample') || titleLower.includes('lab') || titleLower.includes('blood test')) {
            type = 'Lab Sample Collection';
          } else if (titleLower.includes('medication') || titleLower.includes('medicine') || titleLower.includes('pill') || titleLower.includes('dose')) {
            type = 'Medication';
          } else if (titleLower.includes('vital') || titleLower.includes('bp') || titleLower.includes('temp')) {
            type = 'Vitals Check';
          } else {
            type = (item.title || 'Vitals Check') as TaskType;
          }

          let scheduledTime = '08:00';
          if (item.created_at && item.created_at.includes('T')) {
            scheduledTime = item.created_at.split('T')[1].substring(0, 5);
          } else if (item.due_date && item.due_date.includes('T')) {
            scheduledTime = item.due_date.split('T')[1].substring(0, 5);
          } else if (item.due_date) {
            scheduledTime = item.due_date;
          }

          return {
            id: String(item.id),
            patientName,
            room,
            type,
            scheduledTime,
            status,
            notes: item.description || ''
          };
        });
        setNurseTasks(mapped);
      }
    } catch (error) {
      console.error('Failed to refresh nurse tasks in context:', error);
    }
  };

  useEffect(() => {
    setCurrentNurseId(null);
    const allowedRoles = ['admin', 'doctor', 'reception'];
    if (currentUser) {
      if (allowedRoles.includes(currentUser.role)) {
        refreshAppointments();
      }
      refreshPatients();
      if (currentUser.role === 'nurse') {
        refreshNurseTasks();
      }
    } else {
      setAppointments([]);
      setPatients(demoPatients);
      setNurseTasks(initialNurseTasks);
    }
  }, [currentUser]);

  // Sync simulated role if currentUser changes
  useEffect(() => {
    if (currentUser) {
      setActiveRole(currentUser.role);
    }
  }, [currentUser]);

  useEffect(() => {
    applyThemeClass(theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const persistSession = (user: User) => {
    // Store the full user object so API-authenticated users survive a page refresh
    localStorage.setItem(SESSION_KEY, JSON.stringify({ userId: user.id, user }));
  };

  const clearSession = () => {
    localStorage.removeItem(SESSION_KEY);
  };

  const clearApiTokens = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
  };

  const login = (email: string, password: string): boolean => {
    const lowerEmail = email.toLowerCase();
    const expectedPassword = ROLE_CREDENTIALS[lowerEmail];

    if (expectedPassword && (password === expectedPassword || password === '123456')) {
      let matchingUser = demoUsers.find(u => u.email.toLowerCase() === lowerEmail);
      if (!matchingUser) {
        const legacyRoleMap: Record<string, User['role']> = {
          'admin@nexacare.com': 'admin',
          'doctor@nexacare.com': 'doctor',
          'nurse@nexacare.com': 'nurse',
          'reception@nexacare.com': 'reception',
          'accountant@nexacare.com': 'accountant',
          'pharmacy@nexacare.com': 'pharmacy',
          'lab@nexacare.com': 'lab',
        };
        const role = legacyRoleMap[lowerEmail];
        if (role) matchingUser = demoUsers.find(u => u.role === role);
      }
      if (matchingUser) {
        clearApiTokens();
        setCurrentUser(matchingUser);
        setActiveRole(matchingUser.role);
        setCurrentPage('dashboard');
        persistSession(matchingUser);
        setTheme('light');
        localStorage.setItem(THEME_KEY, 'light');
        return true;
      }
    }
    return false;
  };

  const loginWithApiUser = (profile: {
    id: number | string;
    email: string;
    full_name: string;
    role_name: string;
    profile_image?: string | null;
  }): boolean => {
    const role = mapApiRoleToUserRole(profile.role_name);

    const apiUser: User = {
      id: String(profile.id),
      email: profile.email,
      name: profile.full_name,
      role,
      avatar:
        profile.profile_image ??
        demoUsers.find((u) => u.role === role)?.avatar ??
        demoUsers[0].avatar,
      status: 'active',
    };

    setCurrentUser(apiUser);
    setActiveRole(role);
    setCurrentPage('dashboard');
    persistSession(apiUser);
    setTheme('light');
    localStorage.setItem(THEME_KEY, 'light');
    return true;
  };

  const logout = () => {
    clearSession();
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    // Reset React state
    setCurrentUser(null);
    setCurrentPage('dashboard');
    // Hard redirect so the browser re-evaluates auth from a clean slate.
    // This prevents stale React-router state from keeping the user on a protected page.
    window.location.replace('/login');
  };

  const setSimulatedRole = (role: User['role']) => {
    setActiveRole(role);
    // Also change simulated user for avatar in navbar
    const matchingUser = demoUsers.find(u => u.role === role);
    if (matchingUser) {
      setCurrentUser(matchingUser);
    }
  };

  const addPatient = (newPatient: Omit<Patient, 'id'>) => {
    const id = `P-${1000 + patients.length + 1}`;
    const patient: Patient = {
      ...newPatient,
      id,
      vitals: newPatient.vitals || { heartRate: 75, bloodPressure: '120/80', temperature: '98.6°F', oxygenLevel: 98 }
    };
    setPatients(prev => [patient, ...prev]);

    // Push system notification
    const newNtf: SystemNotification = {
      id: `NTF-${Date.now()}`,
      title: 'New Patient Registered',
      message: `${patient.name} (${patient.gender}, age ${patient.age}) was successfully registered.`,
      time: 'Just now',
      type: 'info',
      category: 'clinical',
      read: false,
      roleScope: ['admin', 'reception']
    };
    setNotifications(prev => [newNtf, ...prev]);
  };

  const bookAppointment = (newAppt: Omit<Appointment, 'id'>) => {
    const id = `APT-${String(appointments.length + 1).padStart(3, '0')}`;
    const appt: Appointment = {
      ...newAppt,
      id
    };
    setAppointments(prev => [appt, ...prev]);

    const newTx: Transaction = {
      id: `TXN-${90800 + transactions.length + 1}`,
      patientName: appt.patientName,
      department: appt.type === 'Lab Test' ? 'Laboratory' : appt.type === 'Surgery' ? 'Surgery' : 'Consultation',
      amount: appt.type === 'Surgery' ? 4500 : appt.type === 'Lab Test' ? 180 : 120,
      status: 'Paid',
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'Credit Card'
    };
    setTransactions(prev => [newTx, ...prev]);

    // Push notification
    const newNtf: SystemNotification = {
      id: `NTF-${Date.now()}`,
      title: 'Appointment Scheduled',
      message: `Appointment ${appt.id} booked for ${appt.patientName} with ${appt.doctorName}.`,
      time: 'Just now',
      type: 'success',
      category: 'clinical',
      read: false,
      roleScope: ['admin', 'doctor', 'reception']
    };
    setNotifications(prev => [newNtf, ...prev]);
  };

  const updateAppointmentStatus = (id: string, status: Appointment['status']) => {
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, status } : a));
  };

  const rescheduleAppointment = (id: string, date: string, time: string) => {
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, date, time } : a));
  };

  const addInventoryItem = (newItem: Omit<InventoryItem, 'id' | 'status'>) => {
    const id = `INV-${100 + inventory.length + 1}`;
    let status: InventoryItem['status'] = 'In Stock';
    if (newItem.quantity === 0) status = 'Out of Stock';
    else if (newItem.quantity < newItem.minRequired) status = 'Low Stock';

    const item: InventoryItem = {
      ...newItem,
      id,
      status
    };
    setInventory(prev => [item, ...prev]);
  };

  const dispenseMedicine = (id: string, quantity: number): boolean => {
    let success = false;
    setInventory(prev => prev.map(item => {
      if (item.id === id) {
        if (item.quantity >= quantity) {
          success = true;
          const newQty = item.quantity - quantity;
          let status: InventoryItem['status'] = 'In Stock';
          if (newQty === 0) status = 'Out of Stock';
          else if (newQty < item.minRequired) status = 'Low Stock';

          // Record a transaction
          const newTx: Transaction = {
            id: `TXN-${90800 + transactions.length + 1}`,
            patientName: 'Outpatient Pharmacy Walk-in',
            department: 'Pharmacy',
            amount: Number((quantity * item.pricePerUnit).toFixed(2)),
            status: 'Paid',
            date: new Date().toISOString().split('T')[0],
            paymentMethod: 'Cash'
          };
          setTransactions(prevTx => [newTx, ...prevTx]);

          return { ...item, quantity: newQty, status };
        }
      }
      return item;
    }));
    return success;
  };

  const markNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const triggerEmergencyAlert = (message: string) => {
    const newNtf: SystemNotification = {
      id: `NTF-${Date.now()}`,
      title: '🚨 EMERGENCY BROADCAST 🚨',
      message,
      time: 'Just now',
      type: 'emergency',
      category: 'clinical',
      read: false
    };
    setNotifications(prev => [newNtf, ...prev]);
  };

  const updateNurseTaskStatus = (id: string, status: TaskStatus) => {
    setNurseTasks(prev => prev.map(t => t.id === id ? { ...t, status } : t));
  };

  const markMedicationGiven = (id: string) => {
    setNurseMeds(prev => prev.map(m => m.id === id ? { ...m, administered: true, missed: false } : m));

    // Auto-complete corresponding nurse task of type 'Medication'
    const med = nurseMeds.find(m => m.id === id);
    if (med) {
      setNurseTasks(prev => prev.map(t =>
        t.patientName === med.patientName && t.type === 'Medication' && t.status === 'Pending'
          ? { ...t, status: 'Completed' }
          : t
      ));
    }
  };

  const acknowledgeDoctorInstruction = (id: string) => {
    setDoctorInstructions(prev => prev.map(i => i.id === id ? { ...i, acknowledged: true } : i));
  };

  const sendDoctorChatMessage = (message: string) => {
    setDoctorChatMessages(prev => [...prev, {
      id: `CH-${Date.now()}`,
      from: currentUser?.name || 'Nurse',
      role: 'nurse',
      message,
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    }]);
  };

  const sendPatientStatusUpdate = (patientId: string, updateText: string) => {
    const patientObj = patients.find(p => p.id === patientId);
    setDoctorChatMessages(prev => [...prev, {
      id: `CH-${Date.now()}`,
      from: currentUser?.name || 'Nurse',
      role: 'nurse',
      message: `[Update — ${patientObj?.name || 'Patient'}] ${updateText}`,
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    }]);
  };

  const markAttendance = () => {
    const today = new Date().toISOString().split('T')[0];
    const timeNow = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    setNurseAttendance(prev => {
      const existingToday = prev.find(a => a.date === today);
      if (existingToday) {
        return prev.map(a => a.date === today ? { ...a, checkOut: timeNow } : a);
      } else {
        return [...prev, {
          id: `AT-${Date.now()}`,
          date: today,
          checkIn: timeNow,
          status: 'Present' as const
        }];
      }
    });
  };

  const addHandoverNote = (summary: string, criticalPatients: string) => {
    setHandoverNotes(prev => [{
      id: `HN-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      fromNurse: currentUser?.name || 'Nurse',
      toNurse: 'Next Shift Nurse',
      ward: 'ICU & General',
      summary,
      criticalPatients: criticalPatients.split(',').map(s => s.trim()).filter(Boolean),
    }, ...prev]);
  };

  const addVitalsReading = async (patientId: string, reading: VitalsReading): Promise<boolean> => {
    let success = true;
    if (hasApiAccessToken()) {
      try {
        const nurseId = await resolveNurseId();
        const patientObj = patients.find(p => p.id === patientId);
        const dbPatientId = patientObj?.dbId || Number(patientId.replace(/\D/g, '')) || 1;
        await recordPatientVitalsApi(nurseId, dbPatientId, {
          temperature: reading.temperature,
          blood_pressure: reading.bloodPressure,
          pulse_rate: reading.heartRate,
          oxygen_saturation: reading.oxygenLevel,
          recorded_at: new Date().toISOString(),
        });
      } catch (error) {
        console.error('Failed to save vitals on backend:', error);
        success = false;
        throw error;
      }
    }

    setVitalsReadings(prev => ({
      ...prev,
      [patientId]: [...(prev[patientId] || []), reading],
    }));

    setPatients(prev => prev.map(p => {
      if (p.id === patientId) {
        return {
          ...p,
          vitals: {
            heartRate: reading.heartRate,
            bloodPressure: reading.bloodPressure,
            temperature: `${reading.temperature}°F`,
            oxygenLevel: reading.oxygenLevel,
          }
        };
      }
      return p;
    }));

    return success;
  };

  const toggleLabSample = (id: string) => {
    let targetOrder: TestOrder | undefined;
    setLabOrders(prev => prev.map(o => {
      if (o.id === id) {
        targetOrder = { ...o, sampleCollected: !o.sampleCollected };
        return targetOrder;
      }
      return o;
    }));

    if (targetOrder) {
      const orderVal = targetOrder;
      setNurseTasks(prev => prev.map(t => {
        if (t.patientName === orderVal.patientName && t.type === 'Lab Sample Collection') {
          return {
            ...t,
            status: orderVal.sampleCollected ? 'Completed' : 'Pending'
          };
        }
        return t;
      }));
    }
  };


  return (
    <AppContext.Provider value={{
      currentUser,
      activeRole,
      login,
      loginWithApiUser,
      logout,
      setSimulatedRole,
      currentPage,
      setCurrentPage,
      patients,
      appointments,
      transactions,
      insuranceClaims,
      inventory,
      notifications,
      nurseTasks,
      nurseMeds,
      doctorInstructions,
      doctorChatMessages,
      nurseShifts,
      nurseAttendance,
      handoverNotes,
      vitalsReadings,
      labOrders,
      addPatient,
      bookAppointment,
      updateAppointmentStatus,
      rescheduleAppointment,
      addInventoryItem,
      dispenseMedicine,
      markNotificationRead,
      markAllNotificationsRead,
      triggerEmergencyAlert,
      updateNurseTaskStatus,
      markMedicationGiven,
      acknowledgeDoctorInstruction,
      sendDoctorChatMessage,
      sendPatientStatusUpdate,
      markAttendance,
      addHandoverNote,
      addVitalsReading,
      toggleLabSample,
      theme,
      toggleTheme,
      refreshAppointments
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

