import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
export type AppointmentStatus = 'Upcoming' | 'Completed' | 'Cancelled' | 'Today';
export type ConsultationType = 'In-Person' | 'Video' | 'Follow-up';
export type LabReportStatus = 'Pending' | 'Completed';
export type NotificationCategory = 'Appointments' | 'Reports' | 'Medicines' | 'Billing' | 'General';
export type PortalLanguage = 'en' | 'hi' | 'mr';
export type AuthStep = 'phone' | 'otp' | 'select-patient';


export interface PatientProfile {
  patientId: string;
  fullName: string;
  firstName: string;
  lastName: string;
  uhid: string;
  gender: string;
  age: number;
  dateOfBirth: string;
  bloodGroup: string;
  relationship: string;
  maritalStatus?: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state?: string;
  country?: string;
  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactPhone?: string;
  allergies?: string;
  chronicDiseases?: string;
  currentMedications?: string;
  insuranceProvider?: string;
  insuranceNumber?: string;
  photoUrl?: string;
  hospitalId?: string;
}

export interface Appointment {
  id: string;
  hospitalId?: string;
  patientId?: string;
  doctorId: string;
  doctorName: string;
  doctorPhoto?: string;
  department: string;
  hospital: string;
  date: string;
  time: string;
  status: AppointmentStatus;
  consultationType: ConsultationType;
  symptoms: string;
  notes: string;
  fee?: number;
}

export interface MedicalRecord {
  id: string;
  hospitalId?: string;
  patientId?: string;
  visitDate: string;
  doctor: string;
  diagnosis: string;
  treatment: string;
  prescription: string;
  notes: string;
}

export interface LabReport {
  id: string;
  hospitalId?: string;
  patientId?: string;
  testName: string;
  doctor: string;
  collectionDate: string;
  reportDate: string | null;
  status: LabReportStatus;
  resultSummary: string;
}

export interface MedicineRow {
  medicine: string;
  dosage: string;
  morning: boolean;
  afternoon: boolean;
  night: boolean;
  duration: string;
}

export interface Prescription {
  id: string;
  hospitalId?: string;
  patientId?: string;
  doctor: string;
  department: string;
  date: string;
  medicines: MedicineRow[];
}

export interface NotificationItem {
  id: string;
  hospitalId?: string;
  patientId?: string;
  category: NotificationCategory;
  icon: string;
  title: string;
  description: string;
  date: string;
  read: boolean;
}

export interface Doctor {
  id: string;
  name: string;
  departmentId: string;
  hospitalId: string;
  photo: string;
  specialization: string;
  fee: number;
  availableSlots: string[];
}

export interface Department {
  id: string;
  name: string;
  hospitalId: string;
}

export interface Hospital {
  id: string;
  code: string;
  name: string;
  logo?: string;
  city: string;
  state: string;
  address: string;
  speciality?: string;
  status: 'active' | 'inactive';
  lastVisitDate?: string;
}

export interface DashboardStats {
  totalAppointments: number;
  activePrescriptions: number;
  pendingLabReports: number;
  medicalRecords: number;
  unreadNotifications: number;
}

export interface ActivityItem {
  id: string;
  type: 'appointment' | 'lab' | 'prescription' | 'record' | 'reminder';
  title: string;
  description: string;
  timestamp: string;
}

export interface PatientSettings {
  smsNotifications: boolean;
  emailNotifications: boolean;
  pushNotifications: boolean;
  timezone: string;
}

export interface BookAppointmentPayload {
  hospitalId: string;
  departmentId: string;
  doctorId: string;
  appointmentType: ConsultationType;
  date: string;
  time: string;
  symptoms: string;
  reason: string;
  documentName?: string;
}

export interface PatientLocation {
  address: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
}

export interface HospitalProfile {
  hospitalId: string;
  hospitalName: string;
  isPrimary: boolean;
  isActive: boolean;
  patientSince: string;
  specialization: string;
  address?: string;
  city?: string;
  state?: string;
  lastVisitDate?: string;
  photoUrl?: string;
}

export interface LinkedPatient {
  patientId: string;
  patientName: string;
  firstName: string;
  lastName: string;
  hospitalProfiles: HospitalProfile[];
  hospitalIds: string[]; // List of hospital IDs where this patient is registered
  uhid: string;
  gender: string;
  age: number;
  bloodGroup: string;
  relationship: string;
  phone: string;
  email?: string;
  dateOfBirth: string;
  isActive: boolean;
  lastVisit?: string;
  photoUrl?: string;
}

export interface PatientSession {
  hospital_id: string;
  hospital_name: string;
  patient_id: string;
  patient_name: string;
  patient_avatar?: string;
}
