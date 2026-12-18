export type AppointmentStatus = 'Upcoming' | 'Completed' | 'Cancelled' | 'Today';
export type AppointmentCategory = 'OPD' | 'IPD' | 'Emergency' | 'Follow-up';
export type ConsultationType = 'In-Person' | 'Video' | 'Follow-up';
export type LabReportStatus = 'Pending' | 'Completed';
export type NotificationCategory = 'Appointments' | 'Reports' | 'Medicines' | 'Billing' | 'General';
export type PortalLanguage = 'en' | 'hi' | 'mr';
export type AuthStep = 'phone' | 'otp' | 'select-patient';

export interface PatientProfile {
  numericId?: number | null;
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
  pincode?: string;
  emergencyContactName?: string;
  emergencyContactRelationship?: string;
  emergencyContactPhone?: string;
  allergies?: string;
  chronicDiseases?: string;
  currentMedications?: string;
  diagnosis?: string;
  medicalHistory?: string;
  bloodPressure?: string;
  weight?: string;
  insuranceProvider?: string;
  insuranceNumber?: string;
  status?: string;
  conditionStatus?: string;
  bedLabel?: string;
  photoUrl?: string;
  hospitalId?: string;
}

export interface Appointment {
  id: string;
  numericId?: number | null;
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
  tokenNumber?: string;
  symptoms: string;
  notes: string;
  fee?: number;
  sortTimestamp?: number;
}

export interface MedicalRecord {
  id: string;
  numericId?: number | null;
  hospitalId?: string;
  patientId?: string;
  visitDate: string;
  doctor: string;
  diagnosis: string;
  treatment: string;
  prescription: string;
  notes: string;
  reportTitle?: string;
  reportType?: string;
  symptoms?: string;
  fileName?: string;
  filePath?: string;
}

export interface LabReport {
  id: string;
  numericId?: number | null;
  orderNumericId?: number | null;
  hospitalId?: string;
  patientId?: string;
  testName: string;
  doctor: string;
  collectionDate: string;
  reportDate: string | null;
  status: LabReportStatus;
  resultSummary: string;
  priority?: string;
  reportPath?: string;
  isReport?: boolean;
}

export interface MedicineRow {
  medicine: string;
  dosage: string;
  morning: boolean;
  afternoon: boolean;
  night: boolean;
  duration: string;
  frequency?: string;
  instructions?: string;
}

export interface Prescription {
  id: string;
  numericId?: number | null;
  hospitalId?: string;
  patientId?: string;
  doctor: string;
  department: string;
  date: string;
  status?: string;
  instructions?: string;
  medicines: MedicineRow[];
}

export interface NotificationItem {
  id: string;
  numericId?: number | null;
  hospitalId?: string;
  patientId?: string;
  category: NotificationCategory;
  icon: string;
  title: string;
  description: string;
  date: string;
  read: boolean;
  priority?: string;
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
  availabilityStatus?: string;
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
  appointmentCategory?: AppointmentCategory;
  consultationType?: ConsultationType;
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
  hospitalIds: string[];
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

export interface PatientVitalItem {
  id: string;
  bloodPressure: string;
  pulseRate: string;
  temperature: string;
  oxygenSaturation: string;
  recordedAt: string;
  notes: string;
}

export interface PatientPortalBill {
  id: string;
  numericId: number | null;
  date: string;
  department: string;
  doctor: string;
  description: string;
  amount: number;
  paid: number;
  status: 'Paid' | 'Pending' | 'Partially Paid';
  mode: string;
}

export interface PatientPortalDocument {
  id: string;
  numericId: number | null;
  name: string;
  category: string;
  date: string;
  size: string;
  uploadedBy: string;
  filePath: string;
  fileUrl: string;
}

export interface PatientDischargeItem {
  id: string;
  numericId: number | null;
  admissionDate: string;
  dischargeDate: string | null;
  doctor: string;
  department: string;
  diagnosis: string;
  treatment: string;
  stayDays: number;
  status: 'Discharged' | 'Under Treatment';
  followUp: string;
}

export interface AuthAccountSummary {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
}
