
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
  user_id?: number;
  created_at?: string;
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
}

export interface CreateDoctorPayload {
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
  profile_image?: string;
  bio?: string;
  user_id?: number;
}

export interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

export type PatientStatus = 'active' | 'inactive';

export interface Patient {
  id: number;
  patient_code?: string;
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
  insurance_provider?: string;
  insurance_number?: string;
  status: PatientStatus | string;
  created_at?: string;
  is_deleted?: boolean;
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
  insurance_provider?: string;
  insurance_number?: string;
  status: PatientStatus | string;
}

export declare const getApiErrorMessage: (error: unknown) => string;

export declare const hasApiAccessToken: () => boolean;

export declare const listDoctorsApi: (params?: {
  page?: number;
  size?: number;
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
  payload: CreateDoctorPayload
) => Promise<ApiResponse<Doctor>>;

export declare const updateDoctorApi: (
  id: number | string,
  payload: Partial<CreateDoctorPayload>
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

export declare const listPatientsApi: (params?: {
  page?: number;
  size?: number;
  sort_by?: string;
  sort_order?: string;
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

export declare const getPatientByIdApi: (
  id: number | string
) => Promise<ApiResponse<Patient>>;

export declare const createPatientApi: (
  payload: CreatePatientPayload
) => Promise<ApiResponse<Patient>>;

export declare const updatePatientApi: (
  id: number | string,
  payload: Partial<CreatePatientPayload>
) => Promise<ApiResponse<Patient>>;

export declare const deletePatientApi: (
  id: number | string
) => Promise<ApiResponse<unknown>>;

export declare const getPatientHistoryApi: (
  id: number | string
) => Promise<ApiResponse<PatientHistoryItem[]>>;

export declare const listPatientDocumentsApi: (
  id: number | string,
  params?: { document_type?: string }
) => Promise<ApiResponse<PatientDocument[]>>;

export declare const uploadPatientDocumentApi: (
  id: number | string,
  formData: FormData,
  onUploadProgress?: (progressEvent: { loaded: number; total?: number }) => void,
  fileField?: string
) => Promise<ApiResponse<PatientDocument>>;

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
    role?: string;
    user?: { role?: string };
  };
}>;

export declare const sendOtpApi: (payload: { email: string }) => Promise<{
  success?: boolean;
  message?: string;
}>;

export declare const verifyOtpApi: (payload: {
  email: string;
  otp: string;
}) => Promise<{ success?: boolean; message?: string }>;

export declare const activateAccountApi: (payload: {
  email: string;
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
  payload: Record<string, unknown>
) => Promise<unknown>;

export declare const resetPasswordApi: (
  payload: Record<string, unknown>
) => Promise<unknown>;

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

export declare const listAppointmentsApi: (params?: {
  patient_id?: number | string;
  doctor_id?: number | string;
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

export declare const getTodayAppointmentsApi: () => Promise<{
  success?: boolean;
  message?: string;
  data?: any[];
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
}) => Promise<{
  success?: boolean;
  message?: string;
  data?: any[];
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
  quantity: number;
  unit_price: number;
}

export interface PharmacyInvoice {
  id: number;
  patient_id: number;
  prescription_id?: number;
  discount_amount?: number;
  items: PharmacyInvoiceItem[];
  created_at?: string;
}

export interface CreatePharmacyInvoicePayload {
  patient_id: number;
  prescription_id?: number;
  discount_amount?: number;
  items: PharmacyInvoiceItem[];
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

export declare const createPrescriptionApi: (
  payload: CreatePharmacyPrescriptionPayload
) => Promise<ApiResponse<PharmacyPrescription>>;

export declare const listPrescriptionsApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedPharmacyPrescriptions>>;

export declare const createInvoiceApi: (
  payload: CreatePharmacyInvoicePayload
) => Promise<ApiResponse<PharmacyInvoice>>;

export declare const listInvoicesApi: (params?: {
  page?: number;
  size?: number;
}) => Promise<ApiResponse<PaginatedPharmacyInvoices>>;

export declare const getLowStockAlertsApi: () => Promise<ApiResponse<PharmacyMedicine[]>>;

export declare const getExpiryAlertsApi: (params?: {
  days?: number | string;
}) => Promise<ApiResponse<PharmacyMedicine[]>>;

export declare const getSalesReportsApi: (params?: {
  period?: string;
}) => Promise<ApiResponse<any>>;

declare const api: unknown;
export default api;
