
import type { AxiosInstance } from "axios";

export type AvailabilityStatus = 'available' | 'unavailable' | 'on_leave';

export interface Doctor {
  id: number;
  doctor_code?: string;
  first_name: string;
  last_name: string;
  specialization: string;
  qualification?: string;
  experience?: number;
  phone: string;
  email: string;
  department: string;
  consultation_fee?: number;
  license_number?: string;
  availability_status: AvailabilityStatus;
  profile_image?: string | null;
  bio?: string;
  gender?: string;
  date_of_birth?: string;
  user_id?: number;
  created_at?: string;
  updated_at?: string;
  is_deleted?: boolean;
}

export interface PaginatedDoctors {
  items: Doctor[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface DoctorAppointment {
  id?: number;
  patient_name?: string;
  patient?: { name?: string; full_name?: string };
  appointment_date?: string;
  date?: string;
  time?: string;
  start_time?: string;
  status?: string;
}

export interface DoctorScheduleSlot {
  id?: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes?: number;
  is_active?: boolean;
}

export interface CreateDoctorPayload {
  first_name: string;
  last_name: string;
  specialization: string;
  qualification?: string;
  experience?: number;
  phone: string;
  email: string;
  password?: string;
  gender?: string;
  date_of_birth?: string;
  department: string;
  department_id?: number;
  consultation_fee?: number;
  license_number?: string;
  availability_status: AvailabilityStatus;
  profile_image?: string;
  bio?: string;
  user_id?: number;
}

export interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
  detail?: string | any;
  [key: string]: any;
}

export type PatientStatus = 'active' | 'inactive';

export interface PatientBedAllocation {
  bed_id?: number | null;
  bed_name?: string | null;
  bed_type?: string | null;
  room_id?: number | null;
  room_number?: number | null;
  room_name?: string | null;
  floor_id?: number | null;
  floor_number?: number | null;
  floor_name?: string | null;
  allocation_time?: string | null;
  admission_date?: string | null;
}

export interface PatientBedHistoryItem {
  floor_name?: string | null;
  room_name?: string | null;
  bed_name?: string | null;
  admitted_date?: string | null;
  discharged_date?: string | null;
}

export interface Patient {
  id: number;
  patient_code?: string;
  first_name: string;
  last_name: string;
  gender: string;
  dob: string;
  blood_group?: string | null;
  marital_status?: string | null;
  phone: string;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_number?: string | null;
  allergies?: string | null;
  medical_history?: string | null;
  chronic_disease?: string | null;
  diagnosis?: string | null;
  weight?: number | null;
  blood_pressure?: string | null;
  preferred_language?: string | null;
  insurance_provider?: string | null;
  insurance_number?: string | null;
  status: PatientStatus | string;
  bed_allocation?: PatientBedAllocation | string | null;
  condition_status?: string | null;
  patient_status?: string | null;
  assignment_status?: string | null;
  assignment_notes?: string | null;
  guardian_patient_id?: number | null;
  relationship_to_guardian?: string | null;
  bed_history?: PatientBedHistoryItem[];
  created_at?: string;
  updated_at?: string;
  is_deleted?: boolean;
  name?: string;
  full_name?: string;
  barcode_number?: string;
  patient_id?: number;
  mobile_number?: string;
  age?: number | null;
  hospital_id?: number | null;
  hospital_name?: string;
}

export interface PaginatedPatients {
  items: Patient[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface PatientHistoryItem {
  id?: number;
  visit_date?: string;
  date?: string;
  diagnosis?: string;
  prescription?: string;
  doctor?: string;
  doctor_name?: string;
  notes?: string;
}

export interface PatientAppointment {
  id?: number;
  appointment_number?: string;
  patient_id?: number;
  doctor_id?: number;
  department_id?: number | null;
  appointment_date?: string;
  appointment_time?: string;
  appointment_type?: string | null;
  appointment_status?: string;
  symptoms?: string | null;
  notes?: string | null;
  token_number?: number;
  consultation_type?: string | null;
  reminder_sent?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PatientDocument {
  id?: number;
  file_name?: string;
  name?: string;
  document_type?: string;
  url?: string;
  file_url?: string;
  created_at?: string;
  uploaded_at?: string;
}

export interface FamilyMember {
  id?: number;
  full_name: string;
  relationship_type: string;
  phone: string;
  email?: string;
}

export interface CreatePatientPayload {
  first_name: string;
  last_name: string;
  gender: string;
  dob: string;
  blood_group?: string;
  marital_status?: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  emergency_contact_name?: string;
  emergency_contact_number?: string;
  allergies?: string;
  medical_history?: string;
  chronic_disease?: string;
  diagnosis?: string;
  weight?: number | null;
  blood_pressure?: string | null;
  preferred_language?: string;
  insurance_provider?: string;
  insurance_number?: string;
  status: PatientStatus | string;
  patient_code?: string;
  condition_status?: string;
  guardian_patient_id?: number | null;
  relationship_to_guardian?: string;
}

export interface UpdatePatientPayload extends Partial<CreatePatientPayload> { }

export declare const getApiErrorMessage: (error: unknown) => string;

export interface PublicDoctor {
  id: number;
  hospital_id?: number;
  hospital_name?: string;
  name: string;
  specialty: string;
  department: string;
  department_id?: number;
  experience: number;
  availability_slots: string[];
}

export declare const listPublicDoctorsApi: (params?: {
  hospital_id?: number | string;
  department_id?: number;
  department?: string;
  specialty?: string;
  date?: string;
}) => Promise<ApiResponse<PublicDoctor[]>>;

export declare const clearApiCache: (urlPrefix?: string) => void;
export declare const clearApiTokens: () => void;
export declare const getApiAccessToken: () => string;
export declare const hasApiAccessToken: () => boolean;
export declare const setLoggingOutFlag: (val?: boolean) => void;
export declare const resetSessionExpiredFlag: () => void;
export declare const handleGlobalSessionExpiration: () => void;
export declare const installSessionExpiryInterceptor: (client: AxiosInstance) => void;
export declare const isJwtTokenExpired: (token: string | null | undefined) => boolean;

export declare const getBulkDoctorTemplateApi: () => Promise<Blob>;
export declare const uploadBulkDoctorsApi: (file: File) => Promise<any>;
export declare const exportDoctorsApi: (params?: {
  format?: string;
  department_id?: number | null;
  availability_status?: string | null;
}) => Promise<Blob>;

export declare const listDoctorsApi: (params?: {
  page?: number;
  size?: number;
  department_id?: number;
  hospital_id?: number | string;
}) => Promise<ApiResponse<PaginatedDoctors>>;

export declare const searchDoctorsApi: (params?: {
  q?: string;
  search?: string;
  page?: number;
  size?: number;
  _retried?: boolean;
}) => Promise<ApiResponse<PaginatedDoctors>>;

export declare const getAvailableDoctorsApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedDoctors>>;

export declare const getDoctorByIdApi: (
  id: number | string
) => Promise<ApiResponse<Doctor>>;

export declare const createDoctorApi: (
  payload: CreateDoctorPayload | FormData
) => Promise<ApiResponse<Doctor>>;

export declare const updateDoctorApi: (
  id: number | string,
  payload: Partial<CreateDoctorPayload> | FormData
) => Promise<ApiResponse<Doctor>>;

export declare const deleteDoctorApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const getDoctorAppointmentsApi: (
  id: number | string
) => Promise<ApiResponse<DoctorAppointment[]>>;

export declare const getDoctorScheduleApi: (
  id: number | string
) => Promise<ApiResponse<DoctorScheduleSlot[]>>;

export declare const addDoctorScheduleApi: (
  id: number | string,
  payload: {
    day_of_week: number;
    start_time: string;
    end_time: string;
    slot_duration_minutes: number;
  }
) => Promise<ApiResponse<DoctorScheduleSlot>>;

export declare const deleteDoctorScheduleApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export interface DeleteDoctorScheduleSlotResponse {
  message: string;
  success: boolean;
}

export declare const deleteDoctorScheduleSlotApi: (
  doctorId: number | string,
  slotId: number | string
) => Promise<ApiResponse<DeleteDoctorScheduleSlotResponse>>;

export declare const updateDoctorScheduleSlotApi: (
  doctorId: number | string,
  slotId: number | string,
  payload: {
    day_of_week: number;
    start_time: string;
    end_time: string;
    slot_duration_minutes: number;
    is_active?: boolean;
  }
) => Promise<ApiResponse<DoctorScheduleSlot>>;

export interface Department {
  department_id: number;
  department_name: string;
  name?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PaginatedDepartments {
  items: Department[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface CreateDepartmentPayload {
  department_name: string;
}

export declare const listDepartmentsApi: (params?: {
  page?: number;
  size?: number;
  hospital_id?: number | string;
}) => Promise<ApiResponse<PaginatedDepartments>>;

export declare const getDepartmentByIdApi: (
  id: number | string
) => Promise<ApiResponse<Department>>;

export declare const createDepartmentApi: (
  payload: CreateDepartmentPayload
) => Promise<ApiResponse<Department>>;

export declare const updateDepartmentApi: (
  id: number | string,
  payload: CreateDepartmentPayload
) => Promise<ApiResponse<Department>>;

export declare const deleteDepartmentApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const listPatientsApi: (params?: {
  page?: number;
  size?: number;
  sort_by?: string;
  sort_order?: string;
  search?: string;
  q?: string;
}) => Promise<ApiResponse<PaginatedPatients>>;

export declare const searchPatientsApi: (params?: {
  q?: string;
  search?: string;
  page?: number;
  size?: number;
  _retried?: boolean;
}) => Promise<ApiResponse<PaginatedPatients>>;

export declare const filterPatientsApi: (params?: {
  gender?: string;
  blood_group?: string;
  city?: string;
  state?: string;
  status?: string;
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedPatients>>;

export declare const extractPatientRecord: (res: unknown) => Patient | null;

export declare const mapBarcodeScanPatient: (res: unknown) => Patient | null;

export declare const getPatientByIdApi: (
  id: number | string
) => Promise<ApiResponse<Patient>>;

export declare const getPatientByBarcodeApi: (
  barcodeNumber: string,
  hospitalId?: number | string | null
) => Promise<ApiResponse<Patient>>;

export declare const createPatientApi: (
  payload: FormData | CreatePatientPayload
) => Promise<ApiResponse<Patient>>;

export declare const updatePatientApi: (
  id: number | string,
  payload: FormData | UpdatePatientPayload
) => Promise<ApiResponse<Patient>>;

export declare const deletePatientApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const getPatientHistoryApi: (
  id: number | string
) => Promise<ApiResponse<PatientHistoryItem[]>>;

export declare const getPatientAppointmentsApi: (
  id: number | string
) => Promise<ApiResponse<PatientAppointment[]>>;

export declare const listPatientClinicalRecordsApi: (
  id: number | string,
  params?: { page?: number; size?: number }
) => Promise<ApiResponse<PaginatedResult<unknown>>>;

export declare const listClinicalRecordsApi: (params?: {
  page?: number;
  size?: number;
  patient_id?: number | string;
  doctor_id?: number | string;
  appointment_id?: number | string;
}) => Promise<ApiResponse<PaginatedResult<unknown>>>;

export declare const listPatientDocumentsApi: (
  id: number | string,
  params?: { document_type?: string }
) => Promise<ApiResponse<PatientDocument[]>>;

export declare const viewPatientDocumentApi: (
  patientId: number | string,
  documentId: number | string,
  filePath?: string
) => Promise<Blob | ApiResponse<unknown>>;

export declare const getPatientDocumentViewUrl: (
  patientId: number | string,
  documentId: number | string
) => string;

export declare const deletePatientDocumentApi: (
  patientId: number | string,
  documentId: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export declare const downloadPatientDocumentApi: (
  patientId: number | string,
  documentId: number | string,
  filePath?: string
) => Promise<{ blob: Blob; filename?: string | null }>;

export declare const getPatientDocumentDownloadUrl: (
  patientId: number | string,
  documentId: number | string
) => string;

export declare const uploadPatientDocumentApi: (
  id: number | string,
  formData: FormData,
  onUploadProgress?: (progressEvent: { loaded: number; total?: number }) => void,
  fileField?: string
) => Promise<ApiResponse<PatientDocument>>;

export declare const exportPatientsApi: (params?: {
  format?: 'excel' | 'pdf';
  status?: string;
}) => Promise<any>;

export declare const uploadPatientsBulkApi: (
  formDataOrPayload: FormData | File
) => Promise<any>;

export declare const downloadPatientsBulkTemplateApi: () => Promise<any>;

export interface MedicalRecordData {
  id: number;
  patient_id: number;
  doctor_id?: number | null;
  appointment_id?: number | null;
  patient_name: string;
  report_title: string;
  report_type: string;
  diagnosis: string;
  symptoms?: string | null;
  notes: string;
  file_name: string;
  file_type: string;
  file_path: string;
  created_at: string;
  updated_at: string;
}

export declare const uploadMedicalRecordApi: (
  formData: FormData,
  onUploadProgress?: (progressEvent: { loaded: number; total?: number }) => void
) => Promise<ApiResponse<MedicalRecordData>>;

export declare const listMedicalRecordsApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<{
  items: MedicalRecordData[];
  total: number;
  page: number;
  size: number;
  pages: number;
}>>;

export declare const getMedicalRecordByIdApi: (
  id: number | string
) => Promise<ApiResponse<MedicalRecordData>>;

export declare const updateMedicalRecordApi: (
  id: number | string,
  formData: FormData
) => Promise<ApiResponse<MedicalRecordData>>;

export declare const deleteMedicalRecordApi: (
  id: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export declare const listFamilyMembersApi: (
  id: number | string
) => Promise<ApiResponse<FamilyMember[]>>;

export declare const addFamilyMemberApi: (
  id: number | string,
  payload: {
    full_name: string;
    relationship_type: string;
    phone: string;
    email?: string;
  }
) => Promise<ApiResponse<FamilyMember>>;

export declare const deleteFamilyMemberApi: (
  patientId: number | string,
  memberId: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export interface PharmacyMedicine {
  id: number | string;
  name?: string;
  medicine_name?: string;
  category?: string;
  batch_number?: string;
  batchNumber?: string;
  expiry_date?: string;
  expiryDate?: string;
  price?: number | string;
  unit_price?: number | string;
  quantity?: number | string;
  stock_quantity?: number | string;
  supplier?: string;
  supplier_name?: string;
  status?: string;
  image_url?: string;
  imageUrl?: string;
}

export interface PharmacySupplier {
  id: number | string;
  name?: string;
  supplier_name?: string;
  contact?: string;
  phone?: string;
  email?: string;
  address?: string;
  total_orders?: number | string;
  totalOrders?: number | string;
  status?: string;
}

export interface PaginatedPharmacyMedicines {
  items: PharmacyMedicine[];
  total?: number;
  page?: number;
  size?: number;
  pages?: number;
}

export interface PaginatedPharmacySuppliers {
  items: PharmacySupplier[];
  total?: number;
  page?: number;
  size?: number;
  pages?: number;
}

export declare const listPharmacyMedicinesApi: (params?: {
  page?: number;
  size?: number;
  search?: string;
  q?: string;
}) => Promise<ApiResponse<PaginatedPharmacyMedicines | PharmacyMedicine[]>>;

export declare const getPharmacyMedicineByIdApi: (
  id: number | string
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const createPharmacyMedicineApi: (
  payload: Partial<PharmacyMedicine>
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const updatePharmacyMedicineApi: (
  id: number | string,
  payload: Partial<PharmacyMedicine>
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const deletePharmacyMedicineApi: (
  id: number | string
) => Promise<ApiResponse<void>>;

export declare const listPharmacySuppliersApi: (params?: {
  page?: number;
  size?: number;
  search?: string;
  q?: string;
}) => Promise<ApiResponse<PaginatedPharmacySuppliers | PharmacySupplier[]>>;

export declare const getPharmacySupplierByIdApi: (
  id: number | string
) => Promise<ApiResponse<PharmacySupplier>>;

export declare const createPharmacySupplierApi: (
  payload: Partial<PharmacySupplier>
) => Promise<ApiResponse<PharmacySupplier>>;

export declare const updatePharmacySupplierApi: (
  id: number | string,
  payload: Partial<PharmacySupplier>
) => Promise<ApiResponse<PharmacySupplier>>;

export declare const deletePharmacySupplierApi: (
  id: number | string
) => Promise<ApiResponse<void>>;

export declare const getRolesApi: () => Promise<{
  success?: boolean;
  message?: string;
  data?: string[];
}>;

export declare const registerApi: (payload: Record<string, unknown>) => Promise<{
  success?: boolean;
  message?: string;
  id?: number | string;
  email?: string;
}>;

export declare const loginApi: (payload: Record<string, unknown>) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    access_token?: string;
    refresh_token?: string;
    setup_token?: string;
    pin_setup_token?: string;
    requires_pin_setup?: boolean;
    pin_set?: boolean;
    has_pin?: boolean;
    role?: string;
    user?: { role?: string; pin_set?: boolean };
  };
  setup_token?: string;
}>;

export interface LinkedPatient {
  patientId: string;
  patientName: string;
  hospitalProfiles: {
    hospitalId: string;
    hospitalName: string;
    isPrimary: boolean;
  }[];
}

export declare const getLinkedPatientsByPhoneApi: (phone: string) => Promise<ApiResponse<LinkedPatient[]>>;

export declare const getHospitalsByPhoneApi: (phone: string) => Promise<ApiResponse<Hospital[]>>;

export declare const sendOtpApi: (
  payload: { email?: string; phone?: string },
  config?: { signal?: AbortSignal }
) => Promise<{
  success?: boolean;
  message?: string;
}>;

export declare const verifyOtpApi: (payload: {
  email?: string;
  phone?: string;
  otp: string;
}) => Promise<{ success?: boolean; message?: string }>;

export declare const activateAccountApi: (payload: {
  email?: string;
  phone?: string;
  otp: string;
}) => Promise<{ success?: boolean; message?: string }>;

export declare const getMeApi: (token: string) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    id: number | string;
    email: string;
    full_name: string;
    role_name: string;
    profile_image?: string | null;
  };
}>;

export declare const forgotPasswordApi: (
  payload: Record<string, unknown>,
  config?: { signal?: AbortSignal }
) => Promise<unknown>;

export declare const resetPasswordApi: (
  payload: Record<string, unknown>
) => Promise<unknown>;

export declare const setPinApi: (payload: {
  pin: string;
  confirm_pin: string;
  setup_token: string;
}) => Promise<{ success?: boolean; message?: string; data?: Record<string, unknown> }>;

export declare const changePinApi: (
  payload: {
    current_pin: string;
    new_pin: string;
    confirm_pin: string;
  },
  token?: string
) => Promise<{ success?: boolean; message?: string; data?: Record<string, unknown> }>;

export declare const forgotPinApi: (
  payload: {
    email?: string;
    phone?: string;
    identifier?: string;
  },
  config?: { signal?: AbortSignal }
) => Promise<{ success?: boolean; message?: string; data?: Record<string, unknown> }>;

export declare const resetPinApi: (payload: {
  email?: string;
  phone?: string;
  identifier?: string;
  otp: string;
  new_pin: string;
  confirm_pin: string;
}) => Promise<{ success?: boolean; message?: string; data?: Record<string, unknown> }>;

export declare const changePasswordApi: (
  payload: Record<string, unknown>,
  token: string
) => Promise<unknown>;

export declare const refreshTokenApi: (
  payload: Record<string, unknown>
) => Promise<unknown>;

export declare const createAppointmentApi: (payload: {
  patient_id: number;
  doctor_id: number;
  appointment_date: string;
  appointment_time: string;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: any;
}>;

export declare const publicBookAppointmentApi: (payload: {
  patient_name: string;
  patient_phone: string;
  doctor_id: number;
  date: string;
  time_slot: string;
  symptoms?: string | null;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: any;
}>;

export declare const listAppointmentsApi: (params?: {
  patient_id?: number | string;
  doctor_id?: number | string;
  department_id?: number | string;
  status?: string | null;
  admission_status?: string | null;
  appointment_date?: string | null;
  date_filter?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  search?: string;
  booking_source?: string | null;
  page?: number;
  size?: number;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    items: any[];
    total: number;
    page: number;
    size: number;
    pages: number;
    total_appointments?: number;
    today_appointments?: number;
    total_scheduled?: number;
    completed?: number;
    cancelled?: number;
    pending?: number;
    confirmed?: number;
    in_progress?: number;
    checked_in?: number;
    checked_out?: number;
  };
}>;

export declare const getAppointmentByIdApi: (id: number | string) => Promise<{
  success?: boolean;
  message?: string;
  data?: any;
}>;

export declare const updateAppointmentApi: (
  id: number | string,
  payload: {
    appointment_date?: string;
    appointment_time?: string;
    notes?: string;
    appointment_status?: string;
    status?: string;
    doctor_id?: number | string;
    patient_id?: number | string;
    [key: string]: any;
  }
) => Promise<{
  success?: boolean;
  message?: string;
}>;

export declare const deleteAppointmentApi: (id: number | string) => Promise<{
  success?: boolean;
  message?: string;
}>;

export declare const confirmAppointmentApi: (payload: {
  appointment_id: number | string;
}) => Promise<{
  success?: boolean;
  message?: string;
}>;

export declare const cancelAppointmentApi: (payload: {
  appointment_id: number | string;
  reason: string;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    id: number;
    appointment_number: string;
    patient_id: number;
    doctor_id: number;
    department_id: number | null;
    appointment_date: string;
    appointment_time: string;
    appointment_type: string | null;
    appointment_status: string;
    symptoms: string | null;
    notes: string | null;
    token_number: number | null;
    consultation_type: string | null;
    reminder_sent: boolean;
    created_at: string;
    updated_at: string;
  };
}>;

export declare const getConfirmedVisitsApi: (params?: {
  page?: number;
  limit?: number;
  size?: number;
  search?: string;
  doctor_id?: number | string;
  department_id?: number | string;
  appointment_date?: string;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    items: any[];
    total: number;
    page: number;
    size: number;
    pages: number;
  };
}>;

export declare const rescheduleAppointmentApi: (payload: {
  appointment_id: number | string;
  appointment_date: string;
  appointment_time: string;
  notes?: string;
}) => Promise<{
  success?: boolean;
  message?: string;
}>;

export declare const checkInAppointmentApi: (
  id: number | string,
  payload?: any
) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    id: number;
    appointment_number?: string;
    check_in_time?: string;
    appointment_status?: string;
  };
}>;

export declare const checkOutAppointmentApi: (
  id: number | string,
  payload?: any
) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    id: number;
    appointment_number?: string;
    check_out_time?: string;
    appointment_status?: string;
  };
}>;

export declare const completeQueueTokenApi: (
  appointmentId: number | string
) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    appointment_id: number;
    queue_token?: string;
    queue_status?: string;
  };
}>;

export declare const callQueueTokenApi: (
  appointmentId: number | string
) => Promise<{
  success?: boolean;
  message?: string;
  data?: any;
}>;

export declare const skipQueueTokenApi: (
  appointmentId: number | string
) => Promise<{
  success?: boolean;
  message?: string;
  data?: any;
}>;

export declare const recommendAppointmentAdmissionApi: (
  appointmentId: number | string,
  payload: {
    diagnosis: string;
    admission_reason: string;
    expected_los: number;
    recommended_ward: string;
    notes?: string;
    disposition?: string;
  }
) => Promise<{
  success?: boolean;
  message?: string;
  data?: Record<string, unknown>;
}>;

export interface PendingAdmissionPatient {
  id?: number;
  patient_code?: string;
  first_name?: string;
  last_name?: string;
  gender?: string;
  age?: number;
  phone?: string;
}

export interface PendingAdmissionDoctor {
  id?: number;
  first_name?: string;
  last_name?: string;
  specialization?: string;
  department_name?: string;
}

export interface PendingAdmission {
  appointment_id: number;
  admission_number?: string | null;
  patient_id: number;
  appointment_number?: string | null;
  appointment_date?: string | null;
  appointment_status?: string | null;
  admission_status?: string | null;
  admission_recommended?: boolean;
  admission_reason?: string | null;
  expected_los?: number | null;
  recommended_ward?: string | null;
  diagnosis?: string | null;
  patient?: PendingAdmissionPatient | null;
  doctor?: PendingAdmissionDoctor | null;
  created_at?: string;
}

export declare const getPendingAdmissionsApi: () => Promise<{
  success?: boolean;
  message?: string;
  data?: PendingAdmission[];
}>;

export declare const getCurrentQueueApi: (params?: Record<string, any>) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    id?: number;
    appointment_number?: string;
    patient_id?: number;
    doctor_id?: number;
    department_id?: number;
    appointment_date?: string;
    appointment_time?: string;
    appointment_type?: string;
    appointment_status?: string;
    symptoms?: string;
    notes?: string;
    token_number?: number;
    consultation_type?: string;
    reminder_sent?: boolean;
    created_at?: string;
    updated_at?: string;
    check_in_time?: string | null;
    check_out_time?: string | null;
    queue_token?: string;
    queue_status?: string;
  };
}>;

export declare const getReceptionDashboardStatsApi: (params?: {
  date?: string;
  start_date?: string;
  end_date?: string;
  date_filter?: string;
  period?: string;
  preset?: string;
  appointment_date?: string;
  [key: string]: any;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    total_registered_patients?: number;
    today_scheduled_appointments?: number;
    total_appointments?: number;
    checked_in_patients?: number;
    waiting_patients?: number;
    pending_appointments?: number;
    completed_visits?: number;
    cancelled_appointments?: number;
    available_doctors?: number;
    walk_in_patients?: number;
    pending_billing?: number;
    rescheduled_appointments?: number;
    total_patient_footfall?: number;
    queue_waiting?: number;
    queue_current?: string;
    queue_completed?: number;
    queue_skipped?: number;
  };
}>;

export declare const getTodayAppointmentsApi: (params?: {
  patient_id?: number | string;
  doctor_id?: number | string;
  department_id?: number | string;
  status?: string | null;
  admission_status?: string | null;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: any;
}>;

export declare const downloadTodayAppointmentsApi: (params?: {
  format?: 'excel' | 'pdf' | string;
  patient_id?: number | string;
  doctor_id?: number | string;
  department_id?: number | string;
  status?: string | null;
  admission_status?: string | null;
}) => Promise<{
  blob: Blob;
  filename: string;
}>;

export declare const getUpcomingAppointmentsApi: (params?: {
  limit?: number;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: any[];
}>;

export declare const getCalendarAppointmentsApi: (params?: {
  start_date: string;
  end_date: string;
  doctor_id?: string;
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: any[];
}>;

export interface AppointmentQueueItem {
  id: number;
  appointment_number: string;
  patient_id: number;
  doctor_id: number;
  department_id: number | null;
  appointment_date: string;
  appointment_time: string;
  appointment_type: string | null;
  appointment_status: string;
  symptoms: string | null;
  notes: string | null;
  token_number: number | null;
  consultation_type: string | null;
  reminder_sent: boolean;
  created_at: string;
  updated_at: string;
  check_in_time?: string | null;
  check_out_time?: string | null;
  queue_token?: string | null;
  queue_status?: string | null;
}

export declare const getTodayQueueApi: (params?: Record<string, any>) => Promise<{
  success?: boolean;
  message?: string;
  data?: AppointmentQueueItem[];
}>;

export declare const getAppointmentQueueApi: typeof getTodayQueueApi;

export declare const generateQueueTokenApi: (id: number | string) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    appointment_id: number;
    queue_token: string;
    queue_status: string;
  };
}>;

export declare const generateAppointmentTokenApi: (id: number | string) => Promise<{
  success?: boolean;
  message?: string;
  data?: {
    appointment_id: number;
    queue_token: string;
    queue_status: string;
  };
}>;

export interface PharmacyMedicine {
  id: number;
  name: string;
  generic_name: string;
  barcode: string;
  category: string;
  unit: string;
  unit_price: number;
  stock_quantity: number;
  reorder_level: number;
  expiry_date: string;
  manufacturer: string;
  description: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
  is_deleted?: boolean;
}

export interface CreatePharmacyMedicinePayload {
  name: string;
  generic_name: string;
  barcode: string;
  batch_number?: string;
  category: string;
  unit: string;
  unit_price: number;
  stock_quantity: number;
  reorder_level: number;
  expiry_date: string;
  manufacturer: string;
  description: string;
}

export interface PaginatedPharmacyMedicines {
  items: PharmacyMedicine[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface PharmacySupplier {
  id: number;
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  gst_number: string;
  is_active?: boolean;
  created_at?: string;
}

export interface CreatePharmacySupplierPayload {
  name: string;
  contact_person: string;
  phone: string;
  email: string;
  address: string;
  gst_number: string;
}

export interface PaginatedPharmacySuppliers {
  items: PharmacySupplier[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface PharmacyPurchaseItem {
  medicine_id: number;
  quantity: number;
  unit_price: number;
  expiry_date: string;
}

export interface PharmacyPurchase {
  id: number;
  supplier_id: number;
  notes?: string;
  items: PharmacyPurchaseItem[];
  created_at?: string;
}

export interface CreatePharmacyPurchasePayload {
  supplier_id: number;
  notes?: string;
  items: PharmacyPurchaseItem[];
  status?: string;
}

export interface PaginatedPharmacyPurchases {
  items: PharmacyPurchase[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface PharmacyPrescriptionItem {
  medicine_id: number;
  dosage: string;
  frequency: string;
  duration_days: number;
  quantity: number;
  instructions?: string;
}

export interface PharmacyPrescription {
  id: number;
  patient_id: number;
  doctor_id: number;
  appointment_id: number;
  instructions?: string;
  items: PharmacyPrescriptionItem[];
  created_at?: string;
}

export interface CreatePharmacyPrescriptionPayload {
  patient_id: number;
  doctor_id: number;
  appointment_id: number;
  instructions?: string;
  items: PharmacyPrescriptionItem[];
}

export interface PaginatedPharmacyPrescriptions {
  items: PharmacyPrescription[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface PharmacyInvoiceItem {
  medicine_id: number;
  quantity?: number;
  unit_price?: number | null;
  batch_number?: string | null;
}

export interface PharmacyInvoice {
  id: number;
  invoice_number?: string;
  invoiceNumber?: string;
  patient_id: number;
  patient_name?: string;
  prescription_id?: number;
  subtotal?: number;
  subTotal?: number;
  total_amount?: number;
  totalAmount?: number;
  paid_amount?: number;
  paidAmount?: number;
  payment_status?: string;
  paymentStatus?: string;
  payment_method?: string;
  payment_mode?: string;
  paymentMethod?: string;
  discount_amount?: number;
  discountAmount?: number;
  discount?: number;
  discount_percentage?: number;
  discountPercent?: number;
  tax_percentage?: number;
  taxPercent?: number;
  tax_percent?: number;
  tax_amount?: number;
  taxAmount?: number;
  gst_amount?: number;
  gstAmount?: number;
  status?: string;
  items: PharmacyInvoiceItem[];
  created_at?: string;
}

export interface CreatePharmacyInvoicePayload {
  patient_id?: number | null;
  prescription_id?: number | null;
  payment_mode?: string | null;
  payment_status?: 'paid' | 'pending' | 'cancelled';
  discount_amount?: number;
  discount_percentage?: number;
  tax_percentage?: number;
  tax_amount?: number;
  items?: PharmacyInvoiceItem[];
}

export interface UpdatePharmacyInvoicePayload extends CreatePharmacyInvoicePayload {
  status?: string | null;
}

export interface PaginatedPharmacyInvoices {
  items: PharmacyInvoice[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export declare const createMedicineApi: (
  payload: CreatePharmacyMedicinePayload
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const listMedicinesApi: (params?: {
  page?: number;
  size?: number;
  sort_by?: string;
  sort_order?: string;
}) => Promise<ApiResponse<PaginatedPharmacyMedicines>>;

export declare const getMedicineByIdApi: (
  id: number | string
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const updateMedicineApi: (
  id: number | string,
  payload: Partial<CreatePharmacyMedicinePayload> & { is_active?: boolean }
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const deleteMedicineApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const listPharmacyMedicinesApi: (params?: {
  page?: number;
  size?: number;
  category?: string;
}) => Promise<ApiResponse<PaginatedPharmacyMedicines>>;

export declare const getPharmacyMedicineByIdApi: (
  id: number | string
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const createPharmacyMedicineApi: (
  payload: CreatePharmacyMedicinePayload
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const updatePharmacyMedicineApi: (
  id: number | string,
  payload: Partial<CreatePharmacyMedicinePayload> & { is_active?: boolean }
) => Promise<ApiResponse<PharmacyMedicine>>;

export declare const deletePharmacyMedicineApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const createSupplierApi: (
  payload: CreatePharmacySupplierPayload
) => Promise<ApiResponse<PharmacySupplier>>;

export declare const listSuppliersApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedPharmacySuppliers>>;

export declare const createPurchaseApi: (
  payload: CreatePharmacyPurchasePayload
) => Promise<ApiResponse<PharmacyPurchase>>;

export declare const listPurchasesApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedPharmacyPurchases>>;

export declare const receivePurchaseOrderApi: (
  id: number | string
) => Promise<ApiResponse<any>>;

export declare const getPurchaseByIdApi: (
  id: number | string
) => Promise<ApiResponse<PharmacyPurchase>>;

export declare const updatePurchaseApi: (
  id: number | string,
  payload: Partial<CreatePharmacyPurchasePayload>
) => Promise<ApiResponse<PharmacyPurchase>>;

export declare const deletePurchaseApi: (
  id: number | string
) => Promise<{ success: boolean; message: string }>;

export declare const createPrescriptionApi: (
  payload: CreatePharmacyPrescriptionPayload
) => Promise<ApiResponse<PharmacyPrescription>>;

export declare const listPrescriptionsApi: (params?: {
  page?: number;
  size?: number;
  status?: string;
  patient_id?: number | string;
  appointment_id?: number | string;
  doctor_id?: number | string;
  date?: string;
  start_date?: string;
  end_date?: string;
}) => Promise<ApiResponse<PaginatedPharmacyPrescriptions>>;

export declare const getPrescriptionApi: (
  id: number | string
) => Promise<ApiResponse<any>>;

export declare const getPrescriptionByIdApi: (
  id: number | string
) => Promise<ApiResponse<any>>;

export declare const deletePrescriptionApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const updatePrescriptionApi: (
  id: number | string,
  payload: Partial<CreatePharmacyPrescriptionPayload>
) => Promise<ApiResponse<PharmacyPrescription>>;

export interface PrescriptionDownloadResult {
  blob: Blob;
  filename: string | null;
}

export declare const downloadPrescriptionApi: (
  id: number | string,
  options?: { hospitalId?: number | string }
) => Promise<PrescriptionDownloadResult>;

export declare const sanitizePharmacyInvoicePayload: (
  payload: Record<string, any>,
  isUpdate?: boolean
) => CreatePharmacyInvoicePayload | UpdatePharmacyInvoicePayload;

export declare const createInvoiceApi: (
  payload: CreatePharmacyInvoicePayload
) => Promise<ApiResponse<PharmacyInvoice>>;

export declare const listInvoicesApi: (params?: {
  page?: number;
  size?: number;
  status?: string;
  patient_name?: string;
  date?: string;
}) => Promise<ApiResponse<PaginatedPharmacyInvoices>>;

export declare const getInvoiceByIdApi: (
  id: number | string
) => Promise<ApiResponse<PharmacyInvoice>>;

export declare const updateInvoiceApi: (
  id: number | string,
  payload: UpdatePharmacyInvoicePayload | Partial<PharmacyInvoice>
) => Promise<ApiResponse<PharmacyInvoice>>;

export declare const deleteInvoiceApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const updatePharmacyInvoiceApi: typeof updateInvoiceApi;
export declare const deletePharmacyInvoiceApi: typeof deleteInvoiceApi;

export declare const downloadPharmacyInvoiceApi: (
  id: number | string
) => Promise<Blob>;

export declare const getLowStockAlertsApi: (params?: any) => Promise<ApiResponse<any>>;
export declare const getReorderAlertsApi: (params?: any) => Promise<ApiResponse<any>>;
export declare const listReorderAlertsApi: (params?: any) => Promise<ApiResponse<any>>;

export declare const getExpiryAlertsApi: (params?: Record<string, any> | any) => Promise<ApiResponse<any>>;

export declare const getSalesReportsApi: (params?: {
  period?: string;
  [key: string]: any;
}) => Promise<ApiResponse<any>>;

export declare const getInventoryOverviewApi: (params?: any) => Promise<ApiResponse<any>>;
export declare const getInventoryDashboardStatsApi: (params?: any) => Promise<ApiResponse<any>>;

export interface BedApiPatient {
  id?: number;
  patient_id?: number;
  name?: string;
  patient_name?: string;
  full_name?: string;
  first_name?: string;
  last_name?: string;
  age?: number;
  dob?: string;
  disease?: string;
  chronic_disease?: string;
  medical_history?: string;
  notes?: string;
  admission_date?: string;
}

export interface BedApiBed {
  id: number;
  name: string;
  type: string;
  status: string;
  patient_id?: number;
  patient?: BedApiPatient;
  patient_name?: string;
  allocation_time?: string;
  admission_date?: string;
  notes?: string;
}

export interface BedApiRoom {
  id: number;
  number: number | string;
  name: string;
  type: string;
  capacity: number;
  description?: string;
  beds?: BedApiBed[];
}

export interface BedApiFloor {
  id: number;
  number: number;
  name: string;
  type: string;
  description?: string;
  rooms?: BedApiRoom[];
}

export interface BedActivityLogApi {
  id: number | string;
  type: string;
  message: string;
  timestamp: string;
  floor_id?: number;
  room_id?: number;
  bed_id?: number;
  patient_id?: number;
}

export interface BedAnalyticsSummary {
  total_floors: number;
  total_rooms: number;
  total_beds: number;
  occupied_beds: number;
  available_beds: number;
  reserved_beds?: number;
  maint_clean_beds?: number;
  utilization_percentage: number;
}

export interface BedIcuAnalytics {
  total_icu_beds: number;
  occupied_icu_beds: number;
  available_icu_beds: number;
  icu_utilization_percentage: number;
}

export declare const listFloorsApi: (params?: Record<string, unknown>) => Promise<ApiResponse<BedApiFloor[]>>;
export declare const getFloorApi: (floorId: number | string) => Promise<ApiResponse<BedApiFloor>>;
export declare const listBedsApi: (params?: Record<string, unknown>) => Promise<ApiResponse<BedApiBed[]>>;
export declare const getBedApi: (bedId: number | string) => Promise<ApiResponse<BedApiBed>>;
export declare const getCleaningQueueApi: (params?: Record<string, unknown>) => Promise<ApiResponse<BedApiBed[]>>;
export declare const markBedCleaningCompleteApi: (bedId: number | string, payload?: Record<string, unknown>) => Promise<ApiResponse<unknown>>;
export declare const createFloorApi: (payload: {
  number: number;
  name: string;
  type: string;
  description?: string;
}) => Promise<ApiResponse<BedApiFloor>>;
export declare const updateFloorApi: (
  floorId: number | string,
  payload: Partial<{ number: number; name: string; type: string; description: string }>
) => Promise<ApiResponse<BedApiFloor>>;
export declare const deleteFloorApi: (floorId: number | string) => Promise<ApiResponse<unknown>>;
export declare const createRoomApi: (
  floorId: number | string,
  payload: {
    number: number;
    name: string;
    type: string;
    capacity: number;
    description?: string;
  }
) => Promise<ApiResponse<BedApiRoom>>;
export declare const updateRoomApi: (
  roomId: number | string,
  payload: Partial<{ number: number; name: string; type: string; capacity: number; description: string }>
) => Promise<ApiResponse<BedApiRoom>>;
export declare const deleteRoomApi: (roomId: number | string) => Promise<ApiResponse<unknown>>;
export declare const createBedApi: (
  roomId: number | string,
  payload: { name: string; type: string; status: string }
) => Promise<ApiResponse<BedApiBed>>;
export declare const updateBedApi: (
  bedId: number | string,
  payload: Partial<{ name: string; type: string; status: string }>
) => Promise<ApiResponse<BedApiBed>>;
export declare const deleteBedApi: (bedId: number | string) => Promise<ApiResponse<unknown>>;
export declare const allocateBedApi: (
  bedId: number | string,
  payload: { patientId: number; admissionDate: string; notes?: string }
) => Promise<ApiResponse<unknown>>;
export declare const transferBedApi: (payload: {
  sourceBedId: number;
  targetBedId: number;
}) => Promise<ApiResponse<unknown>>;
export declare const releaseBedApi: (
  bedId: number | string,
  payload: { dischargeNotes?: string }
) => Promise<ApiResponse<unknown>>;
export declare const listBedActivityLogsApi: (params?: Record<string, unknown>) => Promise<
  ApiResponse<BedActivityLogApi[]>
>;
export declare const getBedAnalyticsSummaryApi: () => Promise<ApiResponse<BedAnalyticsSummary>>;
export declare const getBedIcuAnalyticsApi: () => Promise<ApiResponse<BedIcuAnalytics>>;
export declare const exportBedAllocationApi: (params?: {
  format?: 'json' | 'csv' | 'excel' | string;
  floor_id?: number | string;
  status?: string;
  room_id?: number | string;
  bed_type?: string;
  [key: string]: unknown;
}) => Promise<{
  blob: Blob;
  filename: string;
  contentType: string;
}>;

export interface RoomTariff {
  id: number;
  room_type: string;
  daily_charge?: number;
  daily_rate?: number;
  nursing_charge_per_day?: number;
  doctor_visit_charge?: number;
  description?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CreateRoomTariffPayload {
  room_type: string;
  daily_charge?: number;
  daily_rate?: number;
  nursing_charge_per_day?: number;
  doctor_visit_charge?: number;
  description?: string;
  is_active?: boolean;
}

export declare const listRoomTariffsApi: (
  params?: Record<string, unknown>
) => Promise<ApiResponse<RoomTariff[] | { items: RoomTariff[] }>>;
export declare const getRoomTariffByIdApi: (
  tariffId: number | string
) => Promise<ApiResponse<RoomTariff>>;
export declare const createRoomTariffApi: (
  payload: CreateRoomTariffPayload
) => Promise<ApiResponse<RoomTariff>>;
export declare const updateRoomTariffApi: (
  tariffId: number | string,
  payload: Partial<CreateRoomTariffPayload>
) => Promise<ApiResponse<RoomTariff>>;
export declare const deleteRoomTariffApi: (
  tariffId: number | string
) => Promise<ApiResponse<unknown>>;

export interface IcuDeviceApi {
  id: number;
  bed_id: number;
  bed_name?: string;
  device_serial: string;
  name: string;
  is_active: boolean;
  last_seen_at: string | null;
  created_at: string;
  api_key?: string;
}

export declare const registerIcuDeviceApi: (payload: {
  bed_id: number;
  device_serial: string;
  name: string;
}) => Promise<ApiResponse<IcuDeviceApi>>;

export declare const listIcuDevicesApi: (params?: {
  bed_id?: number | string;
}) => Promise<ApiResponse<IcuDeviceApi[]>>;

export declare const getIcuDeviceByBedApi: (
  bedId: number | string
) => Promise<ApiResponse<IcuDeviceApi | IcuDeviceApi[]>>;

export declare const updateIcuDeviceApi: (
  deviceId: number | string,
  payload: { device_serial: string; name: string }
) => Promise<ApiResponse<IcuDeviceApi>>;

export declare const deleteIcuDeviceApi: (
  deviceId: number | string
) => Promise<ApiResponse<unknown>>;

export declare const getLatestBedVitalsApi: (
  bedId: number | string
) => Promise<ApiResponse<any>>;

export interface IcuAlertApi {
  id: number;
  bed_id: number;
  bed_name: string;
  patient_id: number | null;
  patient_name: string | null;
  vital_reading_id: number;
  vital_type: string;
  severity: 'warning' | 'critical';
  status: 'active' | 'acknowledged' | 'resolved';
  message: string;
  value: number;
  threshold_min: number | null;
  threshold_max: number | null;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  created_at: string;
}

export declare const listIcuAlertsApi: (params?: Record<string, unknown>) => Promise<
  ApiResponse<IcuAlertApi[]>
>;

export declare const acknowledgeIcuAlertApi: (
  alertId: number | string
) => Promise<ApiResponse<IcuAlertApi>>;

// Billing & Payments API declarations
export declare const createBillApi: (payload: any) => Promise<ApiResponse<any>>;
export declare const listBillsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getBillByIdApi: (id: number | string, params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const updateBillApi: (id: number | string, payload: any) => Promise<ApiResponse<any>>;
export declare const deleteBillApi: (id: number | string) => Promise<ApiResponse<any>>;
export interface BillingPaymentCreatePayload {
  amount: number;
  payment_method: string;
  transaction_ref?: string | null;
}
export interface BillingRefundCreatePayload {
  amount: number;
  refund_reason: string;
}
export declare const collectPaymentApi: (
  id: number | string,
  payload: BillingPaymentCreatePayload | Record<string, any>
) => Promise<ApiResponse<any>>;
export declare const processRefundApi: (
  id: number | string,
  payload: BillingRefundCreatePayload | Record<string, any>
) => Promise<ApiResponse<any>>;
export declare const cancelBillApi: (id: number | string) => Promise<ApiResponse<any>>;
export declare const getInvoicePdfApi: (id: number | string, params?: Record<string, any>) => Promise<any>;
export declare const getDailyReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getMonthlyReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getYearlyReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getPendingPaymentsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getRevenueSummaryApi: () => Promise<ApiResponse<any>>;
export declare const downloadBillingBulkTemplateApi: () => Promise<{
  blob: Blob;
  filename: string;
}>;

export interface BulkUploadBillingData {
  total_rows?: number;
  total_bills?: number;
  created?: number;
  failed?: number;
  errors?: string[] | Array<{ row?: number; message?: string; error?: string;[key: string]: any }>;
  [key: string]: any;
}

export interface BulkUploadBillingResult {
  success?: boolean;
  message?: string;
  data?: BulkUploadBillingData;
  [key: string]: any;
}

export declare const uploadBillingBulkApi: (
  file: File
) => Promise<ApiResponse<BulkUploadBillingResult> | BulkUploadBillingResult>;

export declare const exportBillingsApi: (
  params?: Record<string, any>
) => Promise<{
  blob: Blob;
  filename: string;
}>;

// Token / Queue Management API declarations
export declare const listTokensApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const generateTokenApi: (payload: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const callNextPatientApi: () => Promise<ApiResponse<any>>;
export declare const updateTokenStatusApi: (
  id: number | string,
  payload: Record<string, any>
) => Promise<ApiResponse<any>>;

// Inventory, Warehouse, Vendor API declarations
export declare const getInventoryDashboardApi: () => Promise<ApiResponse<any>>;
export declare const getPharmacyDashboardApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getPharmacyDashboardSummaryApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const listInventoryItemsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getInventoryItemByIdApi: (id: number | string) => Promise<ApiResponse<any>>;
export declare const createInventoryItemApi: (payload: any) => Promise<ApiResponse<any>>;
export declare const updateInventoryItemApi: (id: number | string, payload: any) => Promise<ApiResponse<any>>;
export declare const deleteInventoryItemApi: (id: number | string) => Promise<ApiResponse<any>>;
export declare const downloadInventoryBulkTemplateApi: () => Promise<any>;
export declare const uploadInventoryItemsBulkApi: (formDataOrPayload: any) => Promise<ApiResponse<any>>;
export declare const exportInventoryItemsApi: (params?: Record<string, any>) => Promise<any>;

export declare const downloadMedicineBulkTemplateApi: () => Promise<any>;
export declare const uploadMedicinesBulkApi: (formDataOrPayload: any) => Promise<ApiResponse<any>>;
export declare const exportMedicinesApi: (params?: Record<string, any>) => Promise<any>;

export interface StockTransactionCreatePayload {
  item_id: number;
  warehouse_id?: number | null;
  batch_id?: number | null;
  transaction_type?: string | null;
  type?: string | null;
  quantity: number;
  unit_cost?: number;
  reference_type?: string | null;
  reference_id?: number | null;
  notes?: string | null;
  target_warehouse_id?: number | null;
  item_name?: string;
  warehouse_name?: string;
}

export interface StockTransactionUpdatePayload {
  item_id?: number | null;
  warehouse_id?: number | null;
  transaction_type?: string | null;
  type?: string | null;
  quantity?: number | null;
  unit_cost?: number | null;
  reference_type?: string | null;
  reference_id?: number | null;
  notes?: string | null;
}

export declare const listStockTransactionsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getStockTransactionByIdApi: (id: number | string) => Promise<ApiResponse<any>>;
export declare const createStockTransactionApi: (
  payload: StockTransactionCreatePayload | Record<string, any>
) => Promise<ApiResponse<any>>;
export declare const updateStockTransactionApi: (
  id: number | string,
  payload: StockTransactionUpdatePayload | Record<string, any>
) => Promise<ApiResponse<any>>;
export declare const deleteStockTransactionApi: (id: number | string) => Promise<ApiResponse<any>>;

export declare const listVendorsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const createVendorApi: (payload: any) => Promise<ApiResponse<any>>;
export declare const getVendorByIdApi: (id: number | string) => Promise<ApiResponse<any>>;
export declare const updateVendorApi: (id: number | string, payload: any) => Promise<ApiResponse<any>>;
export declare const deleteVendorApi: (id: number | string) => Promise<ApiResponse<any>>;
export declare const downloadSupplierBulkTemplateApi: () => Promise<any>;
export declare const uploadSuppliersBulkApi: (formDataOrPayload: any) => Promise<ApiResponse<any>>;
export declare const exportSuppliersApi: (params?: Record<string, any>) => Promise<any>;

export declare const listWarehousesApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getWarehouseByIdApi: (id: number | string) => Promise<ApiResponse<any>>;
export declare const createWarehouseApi: (payload: any) => Promise<ApiResponse<any>>;
export declare const updateWarehouseApi: (id: number | string, payload: any) => Promise<ApiResponse<any>>;
export declare const deleteWarehouseApi: (id: number | string) => Promise<ApiResponse<any>>;

export declare const getPharmacyDashboardSummaryApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getPharmacyDashboardApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getReorderAlertsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getLowStockAlertsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getStockSummaryApi: () => Promise<ApiResponse<any>>;
export declare const getConsumptionReportsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;

// Pharmacy Reports API declarations
export declare const getPharmacyInventoryReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getPharmacySalesReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const downloadPharmacySalesReportApi: (params?: Record<string, any>) => Promise<any>;
export declare const getPharmacyExpiryAlertsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getPharmacyExpiryReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const downloadPharmacyExpiryReportApi: (params?: Record<string, any>) => Promise<any>;
export declare const getPharmacyProfitLossReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const downloadPharmacyProfitLossReportApi: (params?: Record<string, any>) => Promise<any>;
export declare const downloadPharmacyInvoiceApi: (id: number | string) => Promise<any>;
export declare const dispensePrescriptionApi: (
  prescriptionId: number | string,
  payload?: Record<string, any>
) => Promise<ApiResponse<any>>;

export interface Department {
  department_id: number;
  department_name: string;
  name?: string;
  created_at?: string;
  updated_at?: string;
}

export declare const listDepartmentsApi: (params?: {
  page?: number;
  size?: number;
  hospital_id?: number | string;
}) => Promise<ApiResponse<{
  items: Department[];
  total: number;
  page: number;
  size: number;
  pages: number;
}>>;

export interface LabTest {
  id: number;
  test_code: string;
  test_name: string;
  category: string;
  department?: string;
  department_id?: number | null;
  doctor_id?: number | null;
  description: string;
  price: number;
  sample_type: string;
  turnaround_hours: number;
  normal_range: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export declare const listLabTestsApi: (params?: {
  page?: number;
  size?: number;
  sort_by?: string;
  sort_order?: string;
  q?: string;
  search?: string;
  category?: string;
}) => Promise<ApiResponse<{
  items: LabTest[];
  total: number;
  page: number;
  size: number;
  pages: number;
}>>;

export declare const getLabTestByIdApi: (
  id: number | string
) => Promise<ApiResponse<LabTest>>;

export declare const updateLabTestApi: (
  id: number | string,
  payload: Partial<LabTest>
) => Promise<ApiResponse<LabTest>>;

export declare const deleteLabTestApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const createLabTestApi: (
  payload: Omit<LabTest, 'id' | 'test_code' | 'created_at' | 'updated_at'> & {
    is_active?: boolean;
    department_id: number;
    doctor_id: number;
    test_code?: string;
  }
) => Promise<ApiResponse<LabTest>>;

export interface LabOrder {
  id: number;
  order_number: string;
  patient_id: number;
  patient_name?: string;
  doctor_id: number | null;
  doctor_name?: string | null;
  lab_test_id: number;
  department_id?: number | null;
  appointment_id: number | null;
  status: string;
  priority: string;
  notes: string;
  ordered_at: string;
  completed_at: string | null;
  lab_test?: LabTest;
  lab_tests?: LabTest[];
  tests?: LabTest[];
  lab_test_ids?: number[];
  created_at: string;
  created_by_name?: string;
  test_name?: string;
  test_code?: string;
  category?: string;
  sample_type?: string;
  department_name?: string;
}

export interface PatientGroupedLabTestOrder {
  test_order_id: number;
  id: number;
  order_number: string;
  lab_test_id: number;
  test_name?: string | null;
  test_code?: string | null;
  category?: string | null;
  sample_type?: string | null;
  department_id?: number | null;
  department_name?: string | null;
  doctor_id?: number | null;
  doctor_name?: string | null;
  doctor_code?: string | null;
  appointment_id?: number | null;
  status: string;
  priority: string;
  notes?: string | null;
  ordered_at: string;
  completed_at?: string | null;
  created_by?: number | null;
  created_by_name?: string | null;
  created_at: string;
  lab_test?: LabTest | null;
}

export interface PatientLabOrderGroup {
  patient_id: number;
  patient_name?: string | null;
  patient_code?: string | null;
  total_tests: number;
  pending_tests: number;
  in_progress_tests: number;
  completed_tests: number;
  approved_tests: number;
  latest_ordered_at?: string | null;
  tests: PatientGroupedLabTestOrder[];
}

export declare const listLabOrdersApi: (params?: {
  page?: number;
  size?: number;
  sort_by?: string;
  sort_order?: string;
  search?: string;
  q?: string;
  status?: string;
  patient_id?: number;
  doctor_id?: number;
  department_id?: number;
  priority?: string;
}) => Promise<ApiResponse<{
  items: PatientLabOrderGroup[];
  total: number;
  page: number;
  size: number;
  pages: number;
  status_counts: {
    pending: number;
    in_progress: number;
    completed: number;
    approved: number;
  };
}>>;

export declare const createLabOrderApi: (payload: {
  patient_id: number;
  lab_test_id?: number;
  lab_test_ids?: number[];
  priority: string;
  notes?: string;
  doctor_id?: number | null;
  appointment_id?: number | null;
  hospital_id?: number | null;
}) => Promise<ApiResponse<LabOrder>>;

export declare const getLabOrderByIdApi: (
  id: number | string
) => Promise<ApiResponse<LabOrder>>;

export declare const updateLabOrderApi: (
  id: number | string,
  payload: {
    patient_id?: number;
    lab_test_id?: number;
    priority?: string;
    notes?: string;
    doctor_id?: number | null;
    appointment_id?: number | null;
    status?: string;
  }
) => Promise<ApiResponse<LabOrder>>;

export declare const deleteLabOrderApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const downloadLabOrdersBulkTemplateApi: () => Promise<Blob>;

export declare const uploadLabOrdersBulkApi: (
  file: File
) => Promise<ApiResponse<unknown>>;

export declare const exportLabOrdersApi: (params?: {
  format?: 'excel' | 'pdf';
  q?: string;
  status?: string;
  patient_id?: number;
  doctor_id?: number;
}) => Promise<Blob>;

export interface LabSample {
  id: number;
  test_order_id: number;
  sample_code: string;
  sample_type: string;
  collected_at: string;
  collection_date?: string;
  collected_by: number;
  status: string;
  volume?: string;
  vial_condition?: string | null;
  notes: string;
  created_at: string;
}

export declare const collectSampleApi: (payload: {
  test_order_id: number;
  sample_type: string;
  collection_date?: string;
  status?: string;
  volume?: string;
  vial_condition?: string;
  notes?: string;
}) => Promise<ApiResponse<LabSample>>;

export declare const listLabSamplesApi: (params?: {
  page?: number;
  size?: number;
  test_order_id?: number;
  status?: string;
  sample_type?: string;
  q?: string;
  [key: string]: any;
}) => Promise<ApiResponse<{
  items: LabSample[];
  total: number;
  page: number;
  size: number;
  pages: number;
}>>;

export declare const getLabSampleByIdApi: (
  id: number | string
) => Promise<ApiResponse<LabSample>>;

export declare const updateLabSampleApi: (
  id: number | string,
  payload: Partial<LabSample>
) => Promise<ApiResponse<LabSample>>;

export declare const deleteLabSampleApi: (
  id: number | string
) => Promise<ApiResponse<any>>;

export interface LabResult {
  id: number;
  test_order_id: number;
  parameter_name: string;
  result_value: string;
  unit: string;
  normal_range: string;
  is_critical: boolean;
  status: string;
  entered_at: string;
  created_at: string;
}

export declare const enterLabResultApi: (payload: {
  sample_id: number;
  parameter_name: string;
  result_value: string;
  remark?: string;
  remarks?: string;
  unit?: string | null;
  normal_range?: string | null;
  is_critical?: boolean;
  document?: File | Blob | null;
} | FormData) => Promise<ApiResponse<LabResult>>;

export declare const listLabResultsApi: (params?: {
  page?: number;
  size?: number;
  test_order_id?: number;
}) => Promise<ApiResponse<{
  items: LabResult[];
  total: number;
  page: number;
  size: number;
  pages: number;
}>>;

export declare const getLabResultByIdApi: (
  id: number | string
) => Promise<ApiResponse<LabResult>>;

export declare const updateLabResultApi: (
  id: number | string,
  payload: Partial<LabResult> | FormData | Record<string, any>
) => Promise<ApiResponse<LabResult>>;

export interface LabReport {
  id: number;
  test_order_id: number;
  report_number: string;
  status: string;
  summary: string;
  remarks?: string | null;
  report_path?: string | null;
  technician_verified_by?: number | null;
  technician_verified_at?: string | null;
  technician_remarks?: string | null;
  doctor_verified_by?: number | null;
  doctor_verified_at?: string | null;
  doctor_remarks?: string | null;
  approved_by?: number | null;
  approved_at?: string | null;
  generated_at?: string;
  created_at?: string;
  patient_id?: number | null;
  patient_name?: string | null;
  test_name?: string | null;
  doctor_name?: string | null;
}

export declare const createLabReportApi: (payload: {
  test_order_id?: number;
  test_result_id: number;
  summary?: string;
  remarks?: string;
}) => Promise<ApiResponse<LabReport>>;

export declare const listLabReportsApi: (params?: {
  page?: number;
  size?: number;
  search?: string;
  status?: string;
  doctor_id?: number | string;
}) => Promise<ApiResponse<{
  items: LabReport[];
  total: number;
  page: number;
  size: number;
  pages: number;
}>>;

export declare const getLabReportByIdApi: (
  id: number | string
) => Promise<ApiResponse<LabReport>>;

export declare const deleteLabReportApi: (
  id: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export declare const approveLabReportApi: (
  id: number | string,
  payload: {
    approved: boolean;
    summary?: string;
    remarks?: string;
  }
) => Promise<ApiResponse<LabReport>>;

export declare const rejectLabReportApi: (
  id: number | string,
  payload: { remarks: string; }
) => Promise<ApiResponse<LabReport>>;

export declare const verifyLabReportTechnicianApi: (
  id: number | string,
  payload: { technician_remarks?: string; }
) => Promise<ApiResponse<LabReport>>;

export declare const verifyLabReportDoctorApi: (
  id: number | string,
  payload: { doctor_remarks?: string; approved?: boolean; }
) => Promise<ApiResponse<LabReport>>;

export interface LabReportShareHistoryItem {
  id?: number | string;
  share_id?: string | number;
  report_id?: number | string;
  report_number?: string;
  patient_id?: number | string;
  patient_code?: string;
  patient_name?: string;
  recipient_name?: string;
  recipient?: string;
  recipient_details?: string;
  email?: string;
  recipient_email?: string;
  to_email?: string;
  mobile_number?: string;
  phone?: string;
  subject?: string;
  message?: string;
  body?: string;
  method?: string;
  sharing_method?: string;
  share_method?: string;
  channel?: string;
  shared_at?: string;
  sent_at?: string;
  created_at?: string;
  shared_date?: string;
  shared_by?: string | number;
  shared_by_name?: string;
  shared_by_email?: string;
  sent_by?: string;
  sent_by_name?: string;
  delivery_status?: string;
  status?: string;
}

export declare const sendLabReportEmailApi: (
  id: number | string,
  payload: {
    email: string;
    subject: string;
    message: string;
  }
) => Promise<ApiResponse<Record<string, unknown>>>;

export declare const getLabReportShareHistoryApi: (
  id: number | string,
  params?: Record<string, unknown>
) => Promise<ApiResponse<LabReportShareHistoryItem[] | {
  items?: LabReportShareHistoryItem[];
  history?: LabReportShareHistoryItem[];
  share_history?: LabReportShareHistoryItem[];
  data?: LabReportShareHistoryItem[] | {
    items?: LabReportShareHistoryItem[];
    history?: LabReportShareHistoryItem[];
    share_history?: LabReportShareHistoryItem[];
  };
}>>;

export declare const downloadLabReportApi: (
  id: number | string
) => Promise<Blob>;

export interface LabReportDownloadResult {
  blob: Blob;
  filename: string | null;
}

export declare const downloadLabReportFileApi: (
  id: number | string
) => Promise<LabReportDownloadResult>;

export declare const listLabPendingTestsApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<{
  items: LabOrder[];
  total: number;
  page: number;
  size: number;
  pages: number;
}>>;

export declare const listLabCompletedTestsApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<{
  items: LabOrder[];
  total: number;
  page: number;
  size: number;
  pages: number;
}>>;

export interface LabCriticalAlert {
  id: number;
  alert_type: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export declare const listLabCriticalAlertsApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<{
  items: LabCriticalAlert[];
  total: number;
  page: number;
  size: number;
  pages: number;
} | LabCriticalAlert[]>>;

export interface LabDashboardRecentOrder {
  id: number;
  order_number: string;
  patient_id: number;
  patient_name: string;
  test_name: string;
  status: string;
  priority: string;
  ordered_at: string;
}

export interface LabDashboardCriticalAlert {
  result_id: number;
  test_order_id: number;
  order_number: string;
  patient_name: string;
  parameter_name: string;
  result_value: string;
  normal_range: string;
  entered_at: string;
}

export interface LabDashboardPendingApproval {
  report_id: number;
  report_number: string;
  test_order_id: number;
  order_number: string;
  test_name: string;
  patient_name: string;
  generated_at: string;
}

export interface LabDashboardData {
  total_test_orders?: number;
  total_tests: number;
  pending_tests: number;
  tests_in_progress: number;
  completed_tests: number;
  samples_collected: number;
  total_reports?: number;
  reports_pending_approval: number;
  approved_reports: number;
  technician_verified_reports?: number;
  doctor_approved_reports?: number;
  critical_reports: number;
  reports_delivered: number;
  recent_test_orders: LabDashboardRecentOrder[];
  critical_alerts: LabDashboardCriticalAlert[];
  pending_report_approvals: LabDashboardPendingApproval[];
}

export declare const getLabDashboardApi: (params?: { filter?: string; start_date?: string; end_date?: string }) => Promise<ApiResponse<LabDashboardData>>;
export declare const downloadLabDashboardPdfApi: (params?: { filter?: string; time_filter?: string; start_date?: string; end_date?: string }) => Promise<any>;
export declare const getLabAnalyticsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;

export interface VitalsPayload {
  temperature: number;
  blood_pressure: string;
  pulse_rate: number;
  oxygen_saturation: number;
  recorded_at: string;
  notes?: string;
}

export interface VitalsResponseData {
  id: number;
  nurse_id: number;
  patient_id: number;
  temperature: number;
  blood_pressure: string;
  pulse_rate: number;
  oxygen_saturation: number;
  recorded_at: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export declare const recordPatientVitalsApi: (
  nurseId: number | string,
  patientId: number | string,
  payload: VitalsPayload
) => Promise<ApiResponse<VitalsResponseData>>;

export declare const listPatientVitalsApi: (
  patientId: number | string,
  params?: {
    page?: number;
    size?: number;
    search?: string;
    status?: string;
    gender?: string;
    blood_group?: string;
    bloodGroup?: string;
    [key: string]: any;
  }
) => Promise<ApiResponse<any>>;

export declare const getPatientVitalApi: (
  vitalId: number | string
) => Promise<ApiResponse<any>>;

export declare const updatePatientVitalApi: (
  vitalId: number | string,
  payload: Record<string, any>
) => Promise<ApiResponse<any>>;

export declare const deletePatientVitalApi: (
  vitalId: number | string,
  patientId?: number | string | null
) => Promise<ApiResponse<any>>;

export declare const listNursesApi: (
  params?: Record<string, any>
) => Promise<ApiResponse<any>>;

export declare const getNurseByIdApi: (
  nurseId: number | string
) => Promise<ApiResponse<any>>;

export declare const assignPatientToNurseApi: (
  nurseId: number | string,
  payload: { patient_id: number; patient_status?: string; notes?: string }
) => Promise<ApiResponse<any>>;

export declare const listNursePatientsApi: (
  nurseId: number | string,
  params?: {
    page?: number;
    size?: number;
    status?: string;
    gender?: string;
    blood_group?: string;
    bloodGroup?: string;
    sort_by?: string;
    sort_order?: string;
  }
) => Promise<ApiResponse<PaginatedPatients>>;

export declare const listNursePatientStatusesApi: (
  nurseId: number | string,
  params?: Record<string, any>
) => Promise<ApiResponse<any>>;

export declare const listNursePatientLabTestsApi: (
  nurseId: number | string,
  patientId: number | string,
  params?: Record<string, any>
) => Promise<ApiResponse<any>>;

export declare const getNursePatientProfileApi: (
  nurseId: number | string,
  patientId: number | string
) => Promise<ApiResponse<Patient>>;

export interface ApiNurseTask {
  id: number;
  title: string;
  description: string;
  patient_id: number;
  due_date: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface PaginatedNurseTasks {
  items: ApiNurseTask[];
  total: number;
  page: number;
  size: number;
  pages: number;
  total_tasks?: number;
  pending_tasks?: number;
  completed_tasks?: number;
  delayed_tasks?: number;
}

export declare const listNurseTasksApi: (
  nurseId?: number | string,
  params?: Record<string, any>
) => Promise<ApiResponse<PaginatedNurseTasks & NurseTaskListWithCountsResponse>>;

export declare const listAllNurseTasksApi: (
  nurseId?: number | string,
  params?: Record<string, any>
) => Promise<ApiResponse<PaginatedNurseTasks & NurseTaskListWithCountsResponse>>;

export interface Nurse {
  id: number;
  nurse_code: string;
  user_id: number;
  license_number: string;
  department_id: number | null;
  shift: string | null;
  created_at: string;
  updated_at: string;
  email?: string;
}

export interface PaginatedNurses {
  items: Nurse[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export declare const listNursesApi: (params?: {
  page?: number;
  size?: number;
  department_id?: number;
  shift?: string;
}) => Promise<ApiResponse<PaginatedNurses>>;

export declare const searchNursesApi: (params?: {
  q: string;
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedNurses>>;

export interface CreateNursePayload {
  user_id: number;
  license_number: string;
  department_id?: number;
  shift?: string;
}

export declare const createNurseApi: (
  payload: CreateNursePayload
) => Promise<ApiResponse<Nurse>>;

export interface NurseShiftDetail {
  id?: number;
  nurse_id?: number;
  shift_name: string;
  shift_date?: string;
  start_time: string;
  end_time: string;
  status: string;
  notes?: string | null;
  ward?: string;
  department?: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
}

export interface NurseShiftDetailsResponse {
  shift_name: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  status: string;
  notes: string | null;
  [key: string]: any;
}

export interface NurseShiftResponse {
  id: number;
  nurse_id: number;
  shift_name: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  [key: string]: any;
}

export interface NurseShiftCreate {
  shift_name: string;
  shift_date?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  start_time: string;
  end_time: string;
  ward?: string | null;
  notes?: string | null;
  [key: string]: any;
}

export interface NurseAttendanceResponse {
  id: number;
  nurse_id: number;
  attendance_date: string;
  check_in_time: string | null;
  check_out_time: string | null;
  total_work_hours?: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  [key: string]: any;
}

export interface NurseAttendanceCreate {
  action: 'check_in' | 'check_out';
  notes?: string | null;
  attendance_date?: string;
  check_in_time?: string;
  check_out_time?: string;
  status?: string;
  [key: string]: any;
}

export interface PatientHandoverItemCreate {
  patient_id: number;
  incoming_nurse_id: number;
  patient_update: string;
  pending_tasks?: string[];
}

export interface PatientHandoverItemResponse {
  patient_id: number;
  incoming_nurse_id: number;
  patient_update: string;
  pending_tasks?: string[];
}

export interface NurseHandoverNoteResponse {
  handover_id: number;
  id?: number;
  nurse_id?: number;
  outgoing_nurse_id: number;
  outgoing_nurse_name?: string | null;
  incoming_nurse_id?: number | null;
  incoming_nurse_name?: string | null;
  patient_id?: number | null;
  patient_name?: string | null;
  pending_tasks?: string | null;
  staff_id?: number | null;
  staff_schedule_id?: number | null;
  staff_schedule?: StaffScheduleSlot | null;
  shift_id?: number | null;
  handover_date: string;
  summary: string;
  notes?: string | null;
  acceptance_status?: string;
  status?: string;
  patient_handovers?: PatientHandoverItemResponse[];
  created_at: string;
  updated_at: string;
  [key: string]: any;
}

export interface NurseHandoverNoteCreate {
  staff_schedule_id?: number | null;
  shift_id?: number | null;
  upcoming_nurse_id?: number | null;
  handover_date: string;
  summary: string;
  notes?: string | null;
  patient_handovers?: PatientHandoverItemCreate[];
  incoming_nurse_id?: number | null;
  another_nurse_id?: number | null;
  patient_id?: number | null;
  pending_tasks?: string | string[] | null;
  patient_updates?: string | null;
}

export interface NurseHandoverNoteUpdate {
  staff_schedule_id?: number | null;
  shift_id?: number | null;
  upcoming_nurse_id?: number | null;
  handover_date?: string | null;
  summary?: string | null;
  status?: string | null;
  notes?: string | null;
  patient_handovers?: PatientHandoverItemCreate[] | null;
  incoming_nurse_id?: number | null;
  another_nurse_id?: number | null;
  patient_id?: number | null;
  pending_tasks?: string | string[] | null;
}

export declare const getNurseShiftDetailsApi: (
  nurseId?: number | string,
  params?: Record<string, any>
) => Promise<ApiResponse<NurseShiftDetailsResponse | NurseShiftDetail>>;

export declare const listNurseShiftsApi: (
  nurseId?: number | string,
  params?: {
    page?: number;
    size?: number;
    start_date?: string;
    end_date?: string;
    shift_name?: string;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
  }
) => Promise<ApiResponse<{ items: NurseShiftResponse[]; total?: number; page?: number; size?: number } | NurseShiftResponse[]>>;

export declare const createNurseShiftApi: (
  nurseId: number | string,
  payload: NurseShiftCreate
) => Promise<ApiResponse<NurseShiftResponse | NurseShiftResponse[]>>;

export declare const updateNurseShiftApi: (
  nurseId: number | string,
  shiftId: number | string,
  payload: Partial<NurseShiftCreate>
) => Promise<ApiResponse<NurseShiftResponse>>;

export declare const listNurseAttendanceApi: (
  nurseId?: number | string,
  params?: {
    page?: number;
    size?: number;
    start_date?: string;
    end_date?: string;
    status?: string;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
  }
) => Promise<ApiResponse<{ items: NurseAttendanceResponse[]; total?: number; page?: number; size?: number } | NurseAttendanceResponse[]>>;

export declare const recordNurseAttendanceApi: (
  nurseId: number | string,
  payload: NurseAttendanceCreate
) => Promise<ApiResponse<NurseAttendanceResponse>>;

export declare const listNurseHandoverNotesApi: (
  nurseId?: number | string,
  params?: {
    page?: number;
    size?: number;
    start_date?: string;
    end_date?: string;
    status?: string;
    shift_id?: number;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
  }
) => Promise<ApiResponse<{ items: NurseHandoverNoteResponse[]; total?: number; page?: number; size?: number; pages?: number } | NurseHandoverNoteResponse[]>>;

export declare const getNurseHandoverNoteByIdApi: (
  nurseId: number | string,
  noteId: number | string
) => Promise<ApiResponse<NurseHandoverNoteResponse>>;

export declare const createNurseHandoverNoteApi: (
  nurseId: number | string,
  payload: NurseHandoverNoteCreate
) => Promise<ApiResponse<NurseHandoverNoteResponse>>;

export declare const updateNurseHandoverNoteApi: (
  nurseId: number | string,
  noteId: number | string,
  payload: NurseHandoverNoteUpdate
) => Promise<ApiResponse<NurseHandoverNoteResponse>>;

export interface NurseNotificationItem {
  id: number;
  nurse_id: number;
  title: string;
  message: string;
  notification_type?: string;
  priority?: string;
  status?: string;
  is_read?: boolean;
  created_at: string;
}

export declare const listNurseNotificationsApi: (
  nurseId?: number | string,
  params?: {
    page?: number;
    size?: number;
    status?: string;
    notification_type?: string;
    priority?: string;
    sort_by?: string;
    sort_order?: 'asc' | 'desc';
  }
) => Promise<ApiResponse<{ items: NurseNotificationItem[]; total?: number; page?: number; size?: number } | NurseNotificationItem[]>>;

export interface PatientUpdatePayload {
  patient_id: number;
  update_type: string;
  message: string;
  severity?: string;
}

export interface PatientUpdateEditPayload {
  patient_id?: number;
  update_type?: string;
  message?: string;
  severity?: string;
}

export declare const createPatientUpdateApi: (
  payload: PatientUpdatePayload
) => Promise<ApiResponse<any>>;

export declare const listPatientUpdatesApi: (params?: {
  patient_id?: number | string;
  severity?: string;
}) => Promise<ApiResponse<any>>;

export declare const getPatientUpdatesApi: (
  patientId: number | string
) => Promise<ApiResponse<any>>;

export declare const getPatientUpdateByIdApi: (
  updateId: number | string,
  patientId?: number | string
) => Promise<ApiResponse<any>>;

export declare const updatePatientUpdateApi: (
  updateId: number | string,
  payload: PatientUpdateEditPayload
) => Promise<ApiResponse<any> & { localFallback?: boolean }>;

export interface EmergencyAlertPayload {
  patient_id?: number;
  emergency_type: string;
  message: string;
  appointment_id?: number;
  doctor_id?: number;
  doctor_name?: string;
}

export interface EmergencyAlertUpdatePayload {
  appointment_id?: number | null;
  emergency_type?: string | null;
  message?: string | null;
}

export interface EmergencyAlertResponseItem {
  id: number;
  patient_id: number;
  nurse_id: number;
  appointment_id?: number | null;
  emergency_type: string;
  message: string;
  status?: string | null;
  alert_status?: string | null;
  is_acknowledged?: boolean;
  acknowledged?: boolean;
  acknowledged_at?: string | null;
  doctor_name?: string | null;
  created_at: string;
}

export declare const createEmergencyAlertApi: (
  payload: EmergencyAlertPayload
) => Promise<ApiResponse<EmergencyAlertResponseItem>>;

export declare const listNurseEmergencyAlertsApi: (params?: Record<string, any>) => Promise<ApiResponse<EmergencyAlertResponseItem[]>>;

export declare const getNurseEmergencyAlertByIdApi: (
  alertId: number | string
) => Promise<ApiResponse<EmergencyAlertResponseItem>>;

export declare const updateNurseEmergencyAlertApi: (
  alertId: number | string,
  payload: EmergencyAlertUpdatePayload
) => Promise<ApiResponse<EmergencyAlertResponseItem>>;

export declare const deleteNurseEmergencyAlertApi: (
  alertId: number | string
) => Promise<ApiResponse<{ message?: string }>>;

export declare const listNursePrescriptionsApi: (
  params?: { patient_id?: number | string; page?: number; size?: number }
) => Promise<ApiResponse<any>>;

export declare const createNursePrescriptionApi: (
  payload: Record<string, any>
) => Promise<ApiResponse<any>>;

export declare const deleteNursePrescriptionApi: (
  id: number | string
) => Promise<ApiResponse<any>>;

export declare const logNurseMedicationApi: (
  prescriptionId: number | string,
  payload: {
    status?: string;
    time_of_day_slot?: string;
    notes?: string;
    timestamp?: string;
  }
) => Promise<ApiResponse<any>>;

export declare const deleteNurseMedicationLogApi: (
  prescriptionId: number | string,
  logId: number | string
) => Promise<ApiResponse<any>>;

export declare const listNurseMedicationSchedulesApi: () => Promise<ApiResponse<any>>;


export interface Staff {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  staff_code: string;
  department_id: number;
  role_name: string;
  status: number;
  license_number?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  department?: Department | null;
  role?: any;
  shift?: string;
  shift_name?: string;
  shift_timing?: string;
  start_time?: string;
  end_time?: string;
  schedules?: StaffScheduleSlot[];
}

export interface StaffCreatePayload {
  full_name: string;
  email: string;
  phone: string;
  password?: string;
  staff_code: string;
  department_id: number;
  role_name: string;
  status: number;
  license_number?: string;
}

export interface StaffUpdatePayload {
  full_name?: string;
  phone?: string;
  email?: string;
  staff_code?: string;
  department_id?: number;
  role_name?: string;
  status?: number;
  license_number?: string;
}

export interface PaginatedStaff {
  items: Staff[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface StaffDashboardStats {
  total_staff: number;
  active_staff: number;
  inactive_staff: number;
}

export declare const listStaffApi: (params?: {
  page?: number;
  size?: number;
  q?: string;
  department_id?: number;
  status?: number;
}) => Promise<ApiResponse<PaginatedStaff>>;

export declare const getStaffDashboardStatsApi: () => Promise<ApiResponse<StaffDashboardStats>>;

export declare const getStaffByDepartmentApi: (
  department_id: number | string
) => Promise<ApiResponse<Staff[]>>;

export declare const getStaffByIdApi: (
  id: number | string
) => Promise<ApiResponse<Staff>>;

export declare const createStaffApi: (
  payload: StaffCreatePayload
) => Promise<ApiResponse<Staff>>;

export declare const updateStaffApi: (
  id: number | string,
  payload: StaffUpdatePayload
) => Promise<ApiResponse<Staff>>;

export declare const deleteStaffApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const updateStaffStatusApi: (
  id: number | string,
  payload: { status: number }
) => Promise<ApiResponse<Staff>>;

export interface StaffScheduleSlot {
  id: number;
  staff_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export declare const getStaffScheduleApi: (
  id: number | string
) => Promise<ApiResponse<StaffScheduleSlot[]>>;

export declare const addStaffScheduleApi: (
  id: number | string,
  payload: {
    day_of_week: number;
    start_time: string;
    end_time: string;
    slot_duration_minutes: number;
    is_active?: boolean;
  }
) => Promise<ApiResponse<StaffScheduleSlot>>;

export declare const deleteStaffScheduleApi: (
  id: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export declare const deleteStaffScheduleSlotApi: (
  staffId: number | string,
  slotId: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export declare const updateStaffScheduleSlotApi: (
  staffId: number | string,
  slotId: number | string,
  payload: {
    day_of_week: number;
    start_time: string;
    end_time: string;
    slot_duration_minutes: number;
    is_active?: boolean;
  }
) => Promise<ApiResponse<StaffScheduleSlot>>;

export interface TransactionHistoryEntry {
  id: number;
  event_type: string;
  reference_no: string;
  description: string;
  amount: number;
  status: string;
  source_module: string;
  source_id: number;
  event_date: string;
  created_at: string;
  updated_at: string;
}

export interface PaginatedTransactionHistories {
  items: TransactionHistoryEntry[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface TransactionHistorySummary {
  total_income: number;
  total_expense: number;
  net_cash_flow: number;
  total_refunds: number;
  total_receivables: number;
  event_counts?: Record<string, number>;
}

export declare const listTransactionHistoriesApi: (params?: {
  page?: number;
  size?: number;
  sort_by?: string;
  sort_order?: string;
}) => Promise<ApiResponse<PaginatedTransactionHistories>>;

export declare const getTransactionHistorySummaryApi: () => Promise<ApiResponse<TransactionHistorySummary>>;

export declare const getTransactionHistoryByIdApi: (
  id: number | string
) => Promise<ApiResponse<TransactionHistoryEntry>>;

export interface CreateTransactionHistoryPayload {
  event_type: string;
  reference_no?: string;
  description: string;
  amount: number;
  status?: string;
  source_module?: string;
  source_id?: number;
  event_date?: string;
}

export declare const createTransactionHistoryApi: (
  payload: CreateTransactionHistoryPayload
) => Promise<ApiResponse<TransactionHistoryEntry>>;

export declare const deleteTransactionApi: (
  id: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export declare const getApiErrorMessage: (error: any) => string;

export interface TransactionItem {
  id: number;
  billing_id?: number | null;
  amount: number;
  payment_method: string;
  transaction_ref?: string | null;
  payment_date?: string | null;
  status: string;
  is_refund?: boolean;
  refund_reason?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PaginatedTransactions {
  items: TransactionItem[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export declare const listTransactionsApi: (
  params?: Record<string, any>
) => Promise<ApiResponse<PaginatedTransactions>>;

export declare const getTransactionByIdApi: (
  id: number | string
) => Promise<ApiResponse<TransactionItem>>;

export declare const updateTransactionApi: (
  id: number | string,
  payload: {
    amount?: number;
    payment_method?: string;
    transaction_ref?: string;
    payment_date?: string;
    status?: string;
    is_refund?: boolean;
    refund_reason?: string;
  }
) => Promise<ApiResponse<TransactionItem>>;

export declare const createTransactionApi: (
  payload: {
    billing_id?: number | null;
    amount: number;
    payment_method: string;
    transaction_ref?: string;
    payment_date?: string;
    status?: string;
    is_refund?: boolean;
    refund_reason?: string;
  }
) => Promise<ApiResponse<TransactionItem>>;

export interface TransactionBulkDownloadResult {
  blob: Blob;
  filename: string;
}

export declare const downloadTransactionsBulkTemplateApi: () => Promise<TransactionBulkDownloadResult>;

export declare const uploadTransactionsBulkApi: (
  file: File
) => Promise<ApiResponse<unknown>>;

export declare const exportTransactionsApi: (
  params?: Record<string, unknown>
) => Promise<TransactionBulkDownloadResult>;

export interface AccountantDashboardChartEntry {
  month?: string;
  label?: string;
  name?: string;
  actual?: number | null;
  predicted?: number;
}

export interface AccountantDashboardChartField {
  chart_data?: AccountantDashboardChartEntry[];
}

export interface AccountantDashboardData {
  total_bills: number;
  paid_bills: number;
  pending_bills: number;
  overdue_bills: number;
  total_revenue: number;
  total_billed: number;
  pending_amount: number;
  today_collection: number;
  monthly_revenue: number;
  yearly_revenue: number;
  total_payments: number;
  total_refunds: number;
  insurance_claims: number;
  pending_claims: number;
  approved_claims: number;
  ai_revenue_forecast?: AccountantDashboardChartField | AccountantDashboardChartEntry[];
  expense_prediction?: AccountantDashboardChartField | AccountantDashboardChartEntry[];
  revenue_forecast?: AccountantDashboardChartEntry[];
}

export declare const getAccountantDashboardApi: () => Promise<ApiResponse<AccountantDashboardData>>;

export interface DoctorDashboardAppointment {
  id: number;
  appointment_number: string;
  patient_id: number;
  patient_name?: string;
  doctor_id: number;
  department_id: number;
  appointment_date: string;
  appointment_time: string;
  appointment_type: string;
  appointment_status: string;
  symptoms: string;
  notes: string;
  token_number: number;
  consultation_type: string;
  reminder_sent: boolean;
  created_at: string;
  updated_at: string;
}

export interface PrescriptionSummaryItem {
  id: number;
  patient_id: number;
  doctor_id: number;
  appointment_id: number;
  prescription_number: string;
  status: string;
  instructions: string;
  created_at: string;
}

export interface PrescriptionSummary {
  total_prescriptions: number;
  pending_prescriptions: number;
  dispensed_prescriptions: number;
  recent_prescriptions: PrescriptionSummaryItem[];
}

export interface PendingLabReportItem {
  id: number;
  patient_id: number;
  patient_name?: string;
  lab_test_id: number;
  lab_test_name?: string;
  lab_test?: {
    id?: number;
    test_name?: string;
    test_code?: string;
    category?: string;
  };
  appointment_id?: number;
  status: string;
  priority: string;
  created_at: string;
  updated_at?: string;
}

export interface PendingLabReportsSummary {
  count: number;
  recent: PendingLabReportItem[];
}

export interface DoctorDashboardData {
  today_patients: number;
  upcoming_appointments: DoctorDashboardAppointment[];
  completed_consultations: number;
  pending_lab_reports?: PendingLabReportsSummary;
  prescription_summary?: PrescriptionSummary;
}

export declare const getDoctorDashboardApi: () => Promise<ApiResponse<DoctorDashboardData>>;

export interface CreateExpensePayload {
  category_id: number;
  vendor_id: number | null;
  amount: number;
  description: string;
  expense_date: string;
  status: string;
}

export declare const createExpenseApi: (
  payload: CreateExpensePayload
) => Promise<ApiResponse<any>>;

export interface ExpensesSummaryData {
  total_amount: number;
  total_count: number;
  by_category: { category_id: number; name: string; total_amount: number; count: number }[];
  by_vendor: { vendor_id: number | null; name: string; total_amount: number; count: number }[];
  by_status: { status: string; total_amount: number; count: number }[];
  monthly_summary: { month: number; year: number; total_amount: number; count: number }[];
}

export declare const getExpensesSummaryApi: () => Promise<ApiResponse<ExpensesSummaryData>>;

export interface ExpenseCategoryBackend {
  id: number;
  name: string;
  description: string;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExpenseVendorBackend {
  id: number;
  name: string;
  vendor_type?: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  gst_number?: string;
  service_type?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PaginatedExpenseCategories {
  items: ExpenseCategoryBackend[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export declare const listExpenseCategoriesApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedExpenseCategories>>;

export interface PaginatedExpenseVendors {
  items: ExpenseVendorBackend[];
  total: number;
  page?: number;
  size?: number;
  pages?: number;
}

export declare const listExpenseVendorsApi: (params?: {
  page?: number;
  size?: number;
  vendor_type?: string;
}) => Promise<ApiResponse<PaginatedExpenseVendors | ExpenseVendorBackend[]>>;

export interface ExpenseBackend {
  id: number;
  category_id: number;
  vendor_id?: number | null;
  amount: number;
  description: string;
  expense_date: string;
  status: string;
  category?: ExpenseCategoryBackend;
  vendor?: ExpenseVendorBackend;
  created_at: string;
  updated_at: string;
}

export interface PaginatedExpenses {
  items: ExpenseBackend[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export declare const listExpensesApi: (params?: {
  page?: number;
  size?: number;
  sort_by?: string;
  sort_order?: string;
}) => Promise<ApiResponse<PaginatedExpenses>>;

export declare const downloadExpensesBulkTemplateApi: () => Promise<{
  blob: Blob;
  filename: string;
}>;

export interface BulkUploadExpensesResult {
  success?: boolean;
  message?: string;
  total_rows?: number;
  created?: number;
  failed?: number;
  errors?: string[] | Array<{ row?: number; message?: string; error?: string;[key: string]: any }>;
  [key: string]: any;
}

export declare const uploadExpensesBulkApi: (
  file: File
) => Promise<ApiResponse<BulkUploadExpensesResult> | BulkUploadExpensesResult>;

export declare const exportExpensesApi: (
  params?: Record<string, any>
) => Promise<{
  blob: Blob;
  filename: string;
}>;

export declare const getExpenseByIdApi: (
  id: number | string
) => Promise<ApiResponse<ExpenseBackend>>;

export declare const updateExpenseApi: (
  id: number | string,
  payload: Partial<CreateExpensePayload>
) => Promise<ApiResponse<ExpenseBackend>>;

export declare const deleteExpenseApi: (
  id: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export declare const getExpenseCategoryByIdApi: (
  id: number | string
) => Promise<ApiResponse<ExpenseCategoryBackend>>;

export declare const updateExpenseCategoryApi: (
  id: number | string,
  payload: Partial<CreateExpenseCategoryPayload>
) => Promise<ApiResponse<ExpenseCategoryBackend>>;

export declare const deleteExpenseCategoryApi: (
  id: number | string
) => Promise<ApiResponse<{ message: string; success: boolean }>>;

export interface VendorPaymentBackend {
  id: number;
  vendor_id: number;
  expense_id?: number | null;
  amount: number;
  payment_method: string;
  payment_date: string;
  created_at: string;
  updated_at: string;
}

export interface PaginatedVendorPayments {
  items: VendorPaymentBackend[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export declare const listVendorPaymentsApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedVendorPayments>>;

export interface CreateExpenseCategoryPayload {
  name: string;
  description: string;
  is_active?: boolean;
}

export declare const createExpenseCategoryApi: (
  payload: CreateExpenseCategoryPayload
) => Promise<ApiResponse<ExpenseCategoryBackend>>;

export interface CreateVendorPaymentPayload {
  vendor_id?: number;
  expense_id?: number;
  amount?: number;
  payment_method?: string;
  payment_date?: string;
  reference_number?: string;
  notes?: string;
  status?: string;
  [key: string]: any;
}

export declare const createVendorPaymentApi: (
  payload: CreateVendorPaymentPayload
) => Promise<ApiResponse<VendorPaymentBackend>>;

export declare const getVendorPaymentByIdApi: (
  id: number | string
) => Promise<ApiResponse<VendorPaymentBackend>>;

export declare const updateVendorPaymentApi: (
  id: number | string,
  payload: Partial<CreateVendorPaymentPayload>
) => Promise<ApiResponse<VendorPaymentBackend>>;

export declare const deleteVendorPaymentApi: (
  id: number | string
) => Promise<ApiResponse<{ message: string }>>;

export interface CreateExpenseVendorPayload {
  name: string;
  vendor_type: string;
  contact_person?: string;
  phone?: string;
  email?: string;
  address?: string;
  gst_number?: string;
  service_type?: string;
  is_active?: boolean;
}

export declare const createExpenseVendorApi: (
  payload: CreateExpenseVendorPayload
) => Promise<ApiResponse<ExpenseVendorBackend>>;

export declare const getVendorByIdApi: (
  id: number | string
) => Promise<ApiResponse<ExpenseVendorBackend>>;

export declare const updateVendorApi: (
  id: number | string,
  payload: Partial<CreateExpenseVendorPayload>
) => Promise<ApiResponse<ExpenseVendorBackend>>;

export declare const deleteVendorApi: (
  id: number | string
) => Promise<ApiResponse<{ message: string; success?: boolean }>>;

export declare const downloadVendorsBulkTemplateApi: () => Promise<TransactionBulkDownloadResult>;

export declare const uploadVendorsBulkApi: (
  file: File
) => Promise<ApiResponse<unknown>>;

export declare const exportVendorsApi: (
  params?: Record<string, unknown>
) => Promise<TransactionBulkDownloadResult>;

export declare const downloadMedicalRecordReportApi: (
  id: number | string
) => Promise<Blob>;

export interface MedicalRecordViewResult {
  blob: Blob | null;
  filename: string | null;
  url: string | null;
}

export declare const viewMedicalRecordReportApi: (
  recordId: number | string
) => Promise<MedicalRecordViewResult>;

export declare const downloadLabReportApi: (
  id: number | string
) => Promise<Blob>;

export interface LabReportDownloadResult {
  blob: Blob;
  filename: string | null;
}

export declare const downloadLabReportFileApi: (
  id: number | string
) => Promise<LabReportDownloadResult>;

export declare const listNursePrescriptionsApi: (params?: {
  patient_id?: number | string;
}) => Promise<ApiResponse<any[]>>;

export declare const createNursePrescriptionApi: (
  payload: any
) => Promise<ApiResponse<any[]>>;

export declare const deleteNursePrescriptionApi: (
  id: number | string
) => Promise<ApiResponse<any>>;

export declare const logNurseMedicationApi: (
  prescriptionId: number | string,
  payload: {
    status: string;
    time_of_day_slot?: string;
    notes?: string;
    timestamp?: string;
  }
) => Promise<ApiResponse<any>>;

export declare const deleteNurseMedicationLogApi: (
  prescriptionId: number | string,
  logId: number | string
) => Promise<ApiResponse<any>>;

export declare const listNurseMedicationSchedulesApi: () => Promise<ApiResponse<any[]>>;

export interface NurseMedicationLogDetail {
  id: number;
  prescription_id: number;
  nurse_id?: number | null;
  nurse_name?: string | null;
  status: string;
  time_of_day_slot?: string | null;
  notes?: string | null;
  timestamp: string;
  created_at: string;
  cancellation_reason?: string | null;
  cancelled_by?: number | null;
  cancelled_by_name?: string | null;
  cancelled_at?: string | null;
  medicine_name?: string | null;
  dosage?: string | null;
  frequency?: string | null;
  patient_id?: number | null;
  patient_name?: string | null;
  doctor_id?: number | null;
  doctor_name?: string | null;
  meal_timing?: string | null;
  special_instructions?: string | null;
}

export declare const listNurseMedicationLogsApi: (params?: {
  prescription_id?: number | string;
  patient_id?: number | string;
  nurse_id?: number | string;
  status?: string;
  search?: string;
}) => Promise<ApiResponse<NurseMedicationLogDetail[]>>;

export declare const getNurseMedicationLogByIdApi: (
  logId: number | string
) => Promise<ApiResponse<NurseMedicationLogDetail>>;

export declare const getPharmacyInventoryReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getPharmacySalesReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const downloadPharmacySalesReportApi: (params?: Record<string, any>) => Promise<any>;
export declare const getPharmacyExpiryReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const downloadPharmacyExpiryReportApi: (params?: Record<string, any>) => Promise<any>;
export declare const getPharmacyExpiryAlertsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getExpiryAlertsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getReorderAlertsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getLowStockAlertsApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getPharmacyProfitLossReportApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const downloadPharmacyProfitLossReportApi: (params?: Record<string, any>) => Promise<any>;
export declare const getPharmacyDashboardApi: (params?: Record<string, any>) => Promise<ApiResponse<any>>;
export declare const getMeApi: (token?: string) => Promise<ApiResponse<any>>;
export declare const getProfileApi: (token?: string) => Promise<ApiResponse<any>>;
export declare const updateProfileApi: (
  payload: {
    full_name?: string;
    phone?: string;
    gender?: string;
    date_of_birth?: string;
    profile_image?: string;
    [key: string]: any;
  },
  token?: string
) => Promise<ApiResponse<any>>;
export declare const getUserPreferencesApi: (userId?: string | number) => Promise<ApiResponse<any>>;
export declare const updateUserPreferencesApi: (userId?: string | number, payload?: Record<string, any>) => Promise<ApiResponse<any>>;

// Admin Dashboard
export interface AdminDashboardData {
  total_patients?: number;
  total_doctors?: number;
  total_appointments?: number;
  today_appointments?: number;
  revenue_summary?: number;
  department_statistics?: Array<{
    department?: string;
    department_name?: string;
    name?: string;
    count?: number;
    total?: number;
    appointments?: number;
    patients?: number;
    [key: string]: any;
  }>;
}

export declare const getAdminDashboardApi: () => Promise<ApiResponse<AdminDashboardData>>;

export interface PatientDashboardData {
  upcoming_appointments?: PatientAppointment[];
  appointment_history?: PatientAppointment[];
  [key: string]: unknown;
}

export declare const getPatientDashboardApi: () => Promise<ApiResponse<PatientDashboardData>>;

// Nurse Dashboard
export interface UpcomingMedicationResponse {
  patient_id: number;
  patient_name: string;
  medicine_name: string;
  scheduled_time: string;
}

export interface CriticalAlertResponse {
  patient_id: number;
  patient_name: string;
  alert_type: string;
  priority: string;
  created_at: string;
}

export interface RecentActivityResponse {
  id: number;
  action: string;
  resource: string;
  details?: string | null;
  created_at: string;
}

export interface NurseAssignedPatientStatusResponse {
  patient_id: number;
  patient_code: string;
  first_name: string;
  last_name: string;
  patient_status: string;
  assignment_status: string;
  notes?: string | null;
  updated_at: string;
}

export interface NurseShiftResponseItem {
  id: number;
  nurse_id: number;
  shift_name: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  status: string;
  ward?: string;
  notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface NurseDashboardData {
  assigned_patients?: number;
  today_patients?: number;
  pending_medications?: number;
  critical_patients?: number;
  doctor_instructions?: number;
  occupied_beds?: number;
  available_beds?: number;
  total_beds?: number;
  maintenance_beds?: number;
  under_maintenance_beds?: number;
  maint_clean_beds?: number;
  reserved_beds?: number;
  upcoming_medications?: UpcomingMedicationResponse[];
  critical_alerts?: CriticalAlertResponse[];
  recent_activities?: RecentActivityResponse[];
  assigned_patients_list?: NurseAssignedPatientStatusResponse[];
  shift_details?: NurseShiftResponseItem[];
  alerts?: CriticalAlertResponse[];
}

export type NurseDashboardResponse = NurseDashboardData;

export declare const getNurseDashboardApi: (params?: Record<string, any>) => Promise<ApiResponse<NurseDashboardData>>;

export interface NurseTaskResponse {
  id: number;
  title: string;
  description?: string | null;
  patient_id: number;
  due_date: string;
  priority: 'Low' | 'Medium' | 'High' | string;
  status: 'Pending' | 'Completed' | 'Delayed' | string;
  created_at: string;
  updated_at: string;
}

export interface NurseTaskListWithCountsResponse {
  items: NurseTaskResponse[];
  total: number;
  page: number;
  size: number;
  pages: number;
  total_tasks: number;
  pending_tasks: number;
  completed_tasks: number;
  delayed_tasks: number;
}

export interface NurseTaskCreatePayload {
  title: string;
  description?: string | null;
  patient_id: number;
  due_date: string;
  priority?: 'Low' | 'Medium' | 'High';
}

export interface NurseTaskStatusUpdatePayload {
  status: 'Pending' | 'Completed' | 'Delayed';
}

export declare const parseNurseId: (nurseId: any) => number;

export declare const fetchAllPaginatedApi: <T = any>(
  fetcher: (params: Record<string, any>) => Promise<any>,
  baseParams?: Record<string, any>,
  maxPages?: number
) => Promise<T[]>;

export declare const resolveAuthenticatedNurseIdApi: (
  currentUser: Record<string, any> | null | undefined,
  options?: { forceRefresh?: boolean }
) => Promise<number | null>;

export declare const getNurseTaskByIdApi: (
  nurseId: number | string,
  taskId: number | string
) => Promise<ApiResponse<NurseTaskResponse>>;

export declare const updateNurseTaskStatusApi: (
  nurseId: number | string,
  taskId: number | string,
  status: 'Pending' | 'Completed' | 'Delayed'
) => Promise<ApiResponse<NurseTaskResponse>>;

export declare const createNurseTaskApi: (
  nurseId: number | string,
  payload: NurseTaskCreatePayload | Record<string, any>
) => Promise<ApiResponse<NurseTaskResponse>>;

export declare const deleteNurseTaskApi: (
  nurseId: number | string,
  taskId: number | string
) => Promise<ApiResponse<{ message?: string }>>;

export declare const listNursesApi: (
  params?: Record<string, any>
) => Promise<ApiResponse<any>>;

export declare const createNurseApi: (
  payload: Record<string, any>
) => Promise<ApiResponse<any>>;

// ─── NOTIFICATIONS ──────────────────────────────────────────────
export interface ApiNotificationItem {
  id: number;
  user_id: number;
  title: string;
  message: string;
  notification_type: string;
  reference_type?: string | null;
  reference_id?: number | null;
  priority?: string;
  is_read: boolean;
  category?: string;
  created_at: string;
  updated_at: string;
}

export interface PaginatedNotifications {
  items: ApiNotificationItem[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface NotificationCategoryCounts {
  all?: number;
  critical?: number;
  medication?: number;
  doctors?: number;
  doctor?: number;
  vitals?: number;
  updates?: number;
  patient?: number;
  tasks?: number;
  system?: number;
  unread?: number;
  completed?: number;
  [key: string]: number | undefined;
}

export interface UnreadNotificationCountResponse {
  unread_count: number;
}

export declare const listNotificationsApi: (params?: {
  page?: number;
  limit?: number;
  size?: number;
  is_read?: boolean;
  notification_type?: string;
  category?: string;
}) => Promise<ApiResponse<PaginatedNotifications | ApiNotificationItem[]>>;

export declare const getNotificationCategoryCountsApi: () => Promise<ApiResponse<NotificationCategoryCounts>>;

export declare const getUnreadNotificationCountApi: () => Promise<ApiResponse<UnreadNotificationCountResponse>>;

export declare const markNotificationReadApi: (notificationId: number | string) => Promise<ApiResponse<ApiNotificationItem>>;

export declare const markAllNotificationsReadApi: () => Promise<ApiResponse<Record<string, any>>>;

export declare const resolveUploadFileUrl: (filePath: string | null | undefined) => string;

export interface PatientVitalUpdatePayload {
  temperature?: number;
  blood_pressure?: string;
  pulse_rate?: number;
  oxygen_saturation?: number;
  recorded_at?: string;
  notes?: string;
}

export declare const updatePatientVitalApi: (
  vitalId: number | string,
  payload: PatientVitalUpdatePayload
) => Promise<ApiResponse<any>>;

export declare const recordPatientVitalsApi: (
  nurseId: number | string,
  patientId: number | string,
  payload: PatientVitalUpdatePayload
) => Promise<ApiResponse<any>>;

export declare const listPatientVitalsApi: (
  patientId: number | string,
  params?: {
    page?: number;
    size?: number;
    search?: string;
    status?: string;
    gender?: string;
    blood_group?: string;
    bloodGroup?: string;
    [key: string]: any;
  }
) => Promise<ApiResponse<any>>;

export declare const downloadVendorsBulkTemplateApi: () => Promise<{ blob: Blob; filename: string }>;
export declare const uploadVendorsBulkApi: (file: File | Blob) => Promise<any>;
export declare const exportVendorsApi: (params?: Record<string, any>) => Promise<{ blob: Blob; filename: string }>;

export interface RegisteredHospitalRecord {
  id: number;
  name: string;
  email?: string;
  phone?: string | null;
  address?: string | null;
  website?: string | null;
  logo_path?: string | null;
  is_active?: boolean;
}

export interface SystemConfigRecord {
  facility_name?: string | null;
  network_node?: string | null;
  platform_version?: string | null;
  hipaa_enforced?: boolean | null;
}

export interface HospitalSettingsRecord {
  id?: number;
  hospital_id?: number;
  timezone?: string;
  currency?: string;
  gst_number?: string | null;
  working_hours?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
}

export declare const listHospitalsApi: () => Promise<ApiResponse<RegisteredHospitalRecord[]>>;
export declare const getHospitalByIdApi: (
  hospitalId: number | string
) => Promise<ApiResponse<RegisteredHospitalRecord>>;
export declare const getHospitalSettingsApi: (
  hospitalId: number | string
) => Promise<HospitalSettingsRecord | ApiResponse<HospitalSettingsRecord>>;
export declare const getSystemConfigApi: (
  hospitalId?: number | string | null
) => Promise<SystemConfigRecord | ApiResponse<SystemConfigRecord>>;

declare const api: import('axios').AxiosInstance;
export default api;
