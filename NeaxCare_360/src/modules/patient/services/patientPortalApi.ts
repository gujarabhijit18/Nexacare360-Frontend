import api, {
  downloadLabReportApi,
  downloadLabReportFileApi,
  downloadMedicalRecordReportApi,
  downloadPatientDocumentApi,
  downloadPrescriptionApi,
  extractPatientRecord,
  getApiAccessToken,
  getApiErrorMessage,
  getHospitalByIdApi,
  getHospitalSettingsApi,
  getMeApi,
  getPatientAppointmentsApi,
  getPatientByIdApi,
  getPatientDashboardApi,
  getPatientHistoryApi,
  getSystemConfigApi,
  getUnreadNotificationCountApi,
  isJwtTokenExpired,
  listAppointmentsApi,
  listBillsApi,
  listClinicalRecordsApi,
  listDepartmentsApi,
  listDoctorsApi,
  listFamilyMembersApi,
  listHospitalsApi,
  listLabOrdersApi,
  listLabReportsApi,
  listMedicalRecordsApi,
  listNotificationsApi,
  listPatientClinicalRecordsApi,
  listPatientDocumentsApi,
  listPatientsApi,
  listPatientVitalsApi,
  listPrescriptionsApi,
  listPublicDoctorsApi,
  resolveUploadFileUrl,
  searchPatientsApi,
  viewPatientDocumentApi,
} from '@/api/api';
import { downloadGatePassApi, getActiveDischargesApi, getFinalBillsApi } from '@/api/discharge.api';
import type {
  Appointment,
  AppointmentStatus,
  AuthAccountSummary,
  ConsultationType,
  Department,
  Doctor,
  Hospital,
  LabReport,
  LinkedPatient,
  MedicineRow,
  MedicalRecord,
  NotificationCategory,
  NotificationItem,
  PatientDischargeItem,
  PatientPortalBill,
  PatientPortalDocument,
  PatientProfile,
  PatientVitalItem,
  Prescription,
} from '../types';

export type ApiRecord = Record<string, unknown>;

export type SecurityErrorKind = 'UNAUTHENTICATED' | 'FORBIDDEN_ROLE' | 'OWNERSHIP_MISMATCH';

export class PatientPortalSecurityError extends Error {
  kind: SecurityErrorKind;

  constructor(kind: SecurityErrorKind, message: string) {
    super(message);
    this.name = 'PatientPortalSecurityError';
    this.kind = kind;
  }
}

export type PatientPortalBundle = {
  authAccount: AuthAccountSummary;
  hospitals: Hospital[];
  linkedPatients: LinkedPatient[];
  patient: PatientProfile | null;
  latestVital: PatientVitalItem | null;
  vitals: PatientVitalItem[];
  appointments: Appointment[];
  records: MedicalRecord[];
  labReports: LabReport[];
  prescriptions: Prescription[];
  notifications: NotificationItem[];
  unreadCount: number;
  bills: PatientPortalBill[];
  documents: PatientPortalDocument[];
  discharges: PatientDischargeItem[];
  familyCount: number;
  doctors: Doctor[];
  departments: Department[];
  syncedAt: string;
};

export const EMPTY_PATIENT_PROFILE: PatientProfile = {
  numericId: null,
  patientId: '',
  fullName: '',
  firstName: '',
  lastName: '',
  uhid: '',
  gender: '',
  age: 0,
  dateOfBirth: '',
  bloodGroup: '',
  relationship: 'Self',
  maritalStatus: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  country: 'India',
  pincode: '',
  emergencyContactName: '',
  emergencyContactRelationship: '',
  emergencyContactPhone: '',
  allergies: '',
  chronicDiseases: '',
  currentMedications: '',
  diagnosis: '',
  medicalHistory: '',
  bloodPressure: '',
  weight: '',
  insuranceProvider: '',
  insuranceNumber: '',
  status: '',
  conditionStatus: '',
  bedLabel: '',
  photoUrl: '',
  hospitalId: '',
};

const PLACEHOLDER_TOKENS = new Set(['', '-', '--', 'null', 'undefined', 'string', 'n/a', 'na', 'none']);

export function asRecord(val: unknown): ApiRecord | null {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as ApiRecord) : null;
}

export function cleanText(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  return PLACEHOLDER_TOKENS.has(str.toLowerCase()) ? '' : str;
}

export function normalizeRoleToken(role: unknown): string {
  return cleanText(role).toLowerCase().replace(/[\s_-]+/g, '');
}

export function normalizePhoneDigits(value: unknown): string {
  const digits = cleanText(value).replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function parseStrictNumericId(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  const str = cleanText(value);
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

export function decodeJwtPayload(token: string): ApiRecord | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const decoded = decodeURIComponent(
      window
        .atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return asRecord(JSON.parse(decoded));
  } catch {
    return null;
  }
}

export function sanitizeImageUrl(raw: unknown): string {
  const str = cleanText(raw);
  if (!str) return '';
  const resolved = resolveUploadFileUrl(str);
  if (!resolved) return '';
  return /^(https?:\/\/|blob:|\/|data:image\/(?:png|jpeg|jpg|webp|gif);base64,)/i.test(resolved)
    ? resolved
    : '';
}

export function extractListItems(res: unknown): ApiRecord[] {
  if (!res) return [];
  if (Array.isArray(res)) return res.map(asRecord).filter((r): r is ApiRecord => Boolean(r));
  const obj = asRecord(res);
  if (!obj) return [];

  const nestedData = asRecord(obj.data);
  const candidates: unknown[] = [
    obj.items,
    obj.data,
    nestedData?.items,
    nestedData?.data,
    nestedData?.records,
    nestedData?.prescriptions,
    nestedData?.appointments,
    obj.records,
    obj.prescriptions,
    obj.appointments,
  ];

  for (const cand of candidates) {
    if (Array.isArray(cand)) {
      return cand.map(asRecord).filter((r): r is ApiRecord => Boolean(r));
    }
  }
  return [];
}

export function calcAgeFromDob(dob?: string | null): number {
  const cleanDob = cleanText(dob);
  if (!cleanDob) return 0;
  const birth = new Date(cleanDob);
  if (Number.isNaN(birth.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : 0;
}

export function getInitials(name?: string | null): string {
  const parts = cleanText(name).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export function formatDisplayDate(value?: string | null): string {
  const clean = cleanText(value);
  if (!clean) return '—';
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return clean;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDisplayDateTime(value?: string | null): string {
  const clean = cleanText(value);
  if (!clean) return '—';
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return clean;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatCurrencyINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openBlobPreview(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadLabReportAsset(report: LabReport): Promise<void> {
  if (report.numericId && report.isReport) {
    try {
      const { blob, filename } = await downloadLabReportFileApi(report.numericId);
      triggerBlobDownload(blob, filename || `${report.id}.pdf`);
      return;
    } catch {
      const blob = await downloadLabReportApi(report.numericId);
      triggerBlobDownload(blob, `${report.id}.pdf`);
      return;
    }
  }
  const safePath =
    sanitizeImageUrl(report.reportPath) ||
    (report.reportPath ? resolveUploadFileUrl(report.reportPath) : '');
  if (safePath) {
    window.open(safePath, '_blank', 'noopener,noreferrer');
    return;
  }
  throw new Error('No downloadable report PDF is available yet for this lab order.');
}

export async function downloadPrescriptionAsset(prescription: Prescription): Promise<void> {
  if (!prescription.numericId) {
    throw new Error('No downloadable prescription PDF ID is available.');
  }
  const { blob, filename } = await downloadPrescriptionApi(prescription.numericId, {
    hospitalId: prescription.hospitalId || undefined,
  });
  triggerBlobDownload(blob, filename || `${prescription.id}.pdf`);
}

export async function downloadMedicalRecordAsset(record: MedicalRecord): Promise<void> {
  if (record.numericId) {
    const blob = await downloadMedicalRecordReportApi(record.numericId);
    triggerBlobDownload(blob, record.fileName || `${record.id}.pdf`);
    return;
  }
  const safePath =
    sanitizeImageUrl(record.filePath) ||
    (record.filePath ? resolveUploadFileUrl(record.filePath) : '');
  if (safePath) {
    window.open(safePath, '_blank', 'noopener,noreferrer');
    return;
  }
  throw new Error('No attached PDF file for this visit record. Use View to inspect details.');
}

export async function viewPatientDocumentAsset(
  patientNumericId: number | null | undefined,
  doc: PatientPortalDocument
): Promise<void> {
  if (patientNumericId && doc.numericId) {
    const res = await viewPatientDocumentApi(patientNumericId, doc.numericId, doc.filePath || undefined);
    if (res instanceof Blob) {
      openBlobPreview(res);
      return;
    }
  }
  if (doc.fileUrl) {
    window.open(doc.fileUrl, '_blank', 'noopener,noreferrer');
    return;
  }
  throw new Error('Document preview is unavailable.');
}

export async function downloadPatientDocumentAsset(
  patientNumericId: number | null | undefined,
  doc: PatientPortalDocument
): Promise<void> {
  if (patientNumericId && doc.numericId) {
    const { blob, filename } = await downloadPatientDocumentApi(
      patientNumericId,
      doc.numericId,
      doc.filePath || undefined
    );
    triggerBlobDownload(blob, filename || doc.name || `${doc.id}.pdf`);
    return;
  }
  if (doc.fileUrl) {
    window.open(doc.fileUrl, '_blank', 'noopener,noreferrer');
    return;
  }
  throw new Error('Document download is unavailable.');
}

export async function downloadDischargeGatePassAsset(item: PatientDischargeItem): Promise<void> {
  if (!item.numericId) {
    throw new Error('No discharge gate pass ID is available for this record.');
  }
  const blob = await downloadGatePassApi(item.numericId);
  triggerBlobDownload(blob, `${item.id}-discharge-gate-pass.pdf`);
}

export function extractAssetErrorMessage(err: unknown, fallback: string): string {
  const rec = asRecord(err);
  if (rec && typeof rec.message === 'string' && rec.message.trim()) {
    return rec.message.trim();
  }
  return getApiErrorMessage(err) || fallback;
}

export function isAuthStatusError(err: unknown): boolean {
  const rec = asRecord(err);
  if (!rec) return false;
  const resp = asRecord(rec.response);
  return Number(rec.status ?? resp?.status) === 401;
}

export function belongsToVerifiedPatient(
  item: ApiRecord,
  verifiedPatientId: number,
  patientCode: string,
  allowUnscopedEndpoint = false,
  verifiedHospitalId = ''
): boolean {
  if (!recordMatchesHospital(item, verifiedHospitalId)) {
    return false;
  }
  const nestedPatient = asRecord(item.patient);
  const rawPatientId =
    item.patient_id ?? item.patientId ?? nestedPatient?.id ?? nestedPatient?.patient_id;
  if (rawPatientId !== undefined && rawPatientId !== null && cleanText(rawPatientId) !== '') {
    const numId = parseStrictNumericId(rawPatientId);
    if (numId !== null) return numId === verifiedPatientId;
    return cleanText(rawPatientId) === String(verifiedPatientId);
  }
  const rawCode = cleanText(item.patient_code ?? item.uhid ?? nestedPatient?.patient_code);
  if (rawCode && patientCode) {
    return rawCode.toLowerCase() === patientCode.toLowerCase();
  }
  return allowUnscopedEndpoint;
}

function normalizeHospitalIdToken(rawId: unknown): string {
  const clean = cleanText(rawId);
  if (!clean || clean.toUpperCase() === 'HOSPITAL') return '';
  return clean;
}

export function recordMatchesHospital(item: ApiRecord, targetHospitalId: string): boolean {
  const expected = normalizeHospitalIdToken(targetHospitalId);
  if (!expected) return true;
  const actual = normalizeHospitalIdToken(extractHospitalIdFromRecord(item));
  if (!actual) return true;
  return actual === expected;
}

export function formatDoctorDisplay(rawName: unknown): string {
  const name = cleanText(rawName);
  if (!name || /^doctor\s*#/i.test(name)) return '';
  return /^dr\.?\s/i.test(name) ? name : `Dr. ${name}`;
}

export function normalizeAppointmentStatus(rawStatus: unknown, fallback: AppointmentStatus = 'Upcoming'): AppointmentStatus {
  const norm = cleanText(rawStatus).toLowerCase().replace(/[\s-]+/g, '_');
  if (['completed', 'complete', 'checked_out', 'done'].includes(norm)) return 'Completed';
  if (['cancelled', 'canceled', 'rejected'].includes(norm)) return 'Cancelled';
  if (['today', 'checked_in', 'in_consultation'].includes(norm)) return 'Today';
  if (['upcoming', 'scheduled', 'confirmed', 'booked', 'pending'].includes(norm)) return 'Upcoming';
  return fallback;
}

export function normalizePatientStatusBadge(rawStatus: unknown): string {
  const norm = cleanText(rawStatus).toLowerCase().replace(/[\s-]+/g, '_');
  if (norm === 'inactive') return 'Inactive';
  if (norm === 'active' || !norm) return 'Active';
  return cleanText(rawStatus);
}

export interface HospitalLoginHint {
  hospitalId?: string;
  hospitalName?: string;
}

export function applyPatientHospitalHeader(hospitalId?: string | number | null): string {
  const numId = parseStrictNumericId(hospitalId);
  try {
    delete api.defaults.headers.common['X-Hospital-Id'];
    if (numId) {
      const idStr = String(numId);
      localStorage.setItem('hospital_id', idStr);
      return idStr;
    }
  } catch {
    // ignore storage/header errors
  }
  return '';
}

export function clearPatientHospitalStorage(): void {
  try {
    localStorage.removeItem('hospital_id');
    localStorage.removeItem('hospitalId');
    localStorage.removeItem('hospital_name');
    localStorage.removeItem('hospitalName');
    delete api.defaults.headers.common['X-Hospital-Id'];
  } catch {
    // ignore storage errors
  }
}

export function syncPatientHospitalStorage(hospital: Hospital | null | undefined): void {
  if (!hospital) return;
  try {
    applyPatientHospitalHeader(hospital.id);
    if (
      hospital.name &&
      hospital.name !== 'Registered Hospital' &&
      !/^Hospital #\d+$/i.test(hospital.name)
    ) {
      localStorage.setItem('hospital_name', hospital.name);
    }
  } catch {
    // ignore storage errors
  }
}

function extractHospitalIdFromRecord(rec: ApiRecord | null | undefined): string {
  if (!rec) return '';
  const nested =
    asRecord(rec.hospital) ??
    asRecord(rec.organization) ??
    asRecord(rec.clinic) ??
    asRecord(rec.branch);
  const candidate =
    rec.hospital_id ??
    rec.hospitalId ??
    rec.registered_hospital_id ??
    rec.tenant_id ??
    nested?.id ??
    nested?.hospital_id;
  return cleanText(candidate);
}

function extractHospitalNameFromRecord(rec: ApiRecord | null | undefined): string {
  if (!rec) return '';
  const nested =
    asRecord(rec.hospital) ??
    asRecord(rec.organization) ??
    asRecord(rec.clinic) ??
    asRecord(rec.branch);
  return (
    cleanText(nested?.name ?? nested?.hospital_name ?? nested?.facility_name) ||
    cleanText(
      rec.hospital_name ??
        rec.hospitalName ??
        rec.organization_name ??
        rec.facility_name ??
        rec.clinic_name
    )
  );
}

function normalizeRegisteredHospitalRecord(
  rawHospital: ApiRecord | null,
  hospitalSettings: ApiRecord | null,
  systemConfig: ApiRecord | null,
  fallbackId: string,
  fallbackInlineName: string
): Hospital {
  const id =
    cleanText(rawHospital?.id ?? hospitalSettings?.hospital_id) ||
    fallbackId ||
    '';

  const hospitalTableName = cleanText(
    rawHospital?.name ?? rawHospital?.hospital_name ?? rawHospital?.hospitalName
  );
  const settingsName = cleanText(
    hospitalSettings?.hospital_name ?? hospitalSettings?.facility_name ?? hospitalSettings?.name
  );
  const systemFacilityName = cleanText(systemConfig?.facility_name);

  const name =
    hospitalTableName ||
    fallbackInlineName ||
    settingsName ||
    systemFacilityName ||
    (id ? `Hospital #${id}` : 'Registered Hospital');

  const rawAddress = cleanText(rawHospital?.address);
  const addressParts = rawAddress ? rawAddress.split(',').map((s) => s.trim()).filter(Boolean) : [];
  const city = cleanText(rawHospital?.city) || (addressParts.length >= 2 ? addressParts[addressParts.length - 2] : '');
  const state = cleanText(rawHospital?.state) || (addressParts.length >= 1 ? addressParts[addressParts.length - 1] : '');

  return {
    id: id || 'HOSPITAL',
    code: id ? `HOSP-${id}` : 'HOSPITAL',
    name,
    logo: sanitizeImageUrl(rawHospital?.logo_path ?? rawHospital?.logo_url ?? rawHospital?.logo) || undefined,
    city,
    state,
    address: rawAddress,
    speciality: cleanText(rawHospital?.speciality) || 'Multi Speciality',
    status: rawHospital?.is_active === false ? 'inactive' : 'active',
  };
}

function unwrapHospitalEntity(
  res: unknown,
  targetHospitalId: string
): ApiRecord | null {
  if (!res) return null;
  const list = extractListItems(res);
  if (list.length > 0) {
    if (targetHospitalId) {
      const matched = list.find(
        (item) => cleanText(item.id ?? item.hospital_id) === targetHospitalId
      );
      if (matched) return matched;
    }
    if (list.length === 1) return list[0];
  }
  const top = asRecord(res);
  const nested = asRecord(top?.data) ?? top;
  if (nested && (nested.name || nested.hospital_name || nested.facility_name || nested.hospital_id || nested.id)) {
    return nested;
  }
  return null;
}

function findHospitalIdInClinicalLists(lists: unknown[]): string {
  for (const res of lists) {
    for (const item of extractListItems(res)) {
      const hid = extractHospitalIdFromRecord(item);
      if (hid) return hid;
    }
  }
  return '';
}

function findHospitalNameInClinicalLists(lists: unknown[]): string {
  for (const res of lists) {
    for (const item of extractListItems(res)) {
      const hname = extractHospitalNameFromRecord(item);
      if (hname) return hname;
    }
  }
  return '';
}

function resolveDoctorInfo(
  item: ApiRecord,
  doctorsMap: Map<string, Doctor>
): { name: string; department: string; photo: string } {
  const nestedDoc = asRecord(item.doctor);
  const nestedName = nestedDoc
    ? cleanText(`${cleanText(nestedDoc.first_name)} ${cleanText(nestedDoc.last_name)}`) ||
      cleanText(nestedDoc.full_name) ||
      cleanText(nestedDoc.name)
    : cleanText(item.doctor);

  const directName = cleanText(item.doctor_name) || cleanText(item.doctorName) || nestedName;
  const docId = cleanText(item.doctor_id ?? item.doctorId ?? nestedDoc?.id);
  const mappedDoc = docId ? doctorsMap.get(docId) : undefined;

  const resolvedName =
    formatDoctorDisplay(directName) ||
    (mappedDoc ? formatDoctorDisplay(mappedDoc.name) : '') ||
    (docId ? `Doctor #${docId}` : 'Attending Physician');

  const resolvedDept =
    cleanText(item.department_name) ||
    cleanText(item.department) ||
    cleanText(nestedDoc?.department) ||
    cleanText(nestedDoc?.specialization) ||
    mappedDoc?.specialization ||
    'General Medicine';

  return {
    name: resolvedName,
    department: resolvedDept,
    photo: mappedDoc?.photo || '',
  };
}

function mapRawPatientToProfile(raw: ApiRecord, hospitalId: string): PatientProfile {
  const numericId = parseStrictNumericId(raw.id ?? raw.patient_id);
  const firstName = cleanText(raw.first_name ?? raw.firstName);
  const lastName = cleanText(raw.last_name ?? raw.lastName);
  const fullName =
    cleanText(`${firstName} ${lastName}`) ||
    cleanText(raw.full_name) ||
    cleanText(raw.name) ||
    'Patient';

  const dob = cleanText(raw.dob ?? raw.date_of_birth);
  const computedAge = calcAgeFromDob(dob);
  const rawAge = typeof raw.age === 'number' && raw.age > 0 ? raw.age : 0;

  let bedLabel = '';
  const bedObj = asRecord(raw.bed_allocation);
  if (typeof raw.bed_allocation === 'string') {
    bedLabel = cleanText(raw.bed_allocation);
  } else if (bedObj) {
    bedLabel = [
      cleanText(bedObj.floor_name),
      cleanText(bedObj.room_name) || (bedObj.room_number ? `Room ${bedObj.room_number}` : ''),
      cleanText(bedObj.bed_name),
    ]
      .filter(Boolean)
      .join(' · ');
  }

  const weightNum = Number(raw.weight);
  const weightText = Number.isFinite(weightNum) && weightNum > 0 ? `${weightNum} kg` : '';
  const splitParts = fullName.split(/\s+/);

  return {
    numericId,
    patientId: numericId ? String(numericId) : cleanText(raw.patient_code ?? raw.uhid),
    fullName,
    firstName: firstName || splitParts[0] || '',
    lastName: lastName || splitParts.slice(1).join(' '),
    uhid: cleanText(raw.patient_code ?? raw.uhid) || (numericId ? `PAT-${numericId}` : '—'),
    gender: cleanText(raw.gender) || '—',
    age: computedAge || rawAge,
    dateOfBirth: dob,
    bloodGroup: cleanText(raw.blood_group ?? raw.bloodGroup) || '—',
    relationship: cleanText(raw.relationship_to_guardian ?? raw.relationship) || 'Self',
    maritalStatus: cleanText(raw.marital_status) || '—',
    phone: cleanText(raw.phone),
    email: cleanText(raw.email),
    address: cleanText(raw.address),
    city: cleanText(raw.city),
    state: cleanText(raw.state),
    country: cleanText(raw.country) || 'India',
    pincode: cleanText(raw.pincode),
    emergencyContactName: cleanText(raw.emergency_contact_name),
    emergencyContactRelationship: cleanText(raw.emergency_contact_relationship) || 'Emergency Contact',
    emergencyContactPhone: cleanText(raw.emergency_contact_number ?? raw.emergency_contact_phone),
    allergies: cleanText(raw.allergies),
    chronicDiseases: cleanText(raw.chronic_disease ?? raw.chronic_diseases),
    currentMedications: '',
    diagnosis: cleanText(raw.diagnosis),
    medicalHistory: cleanText(raw.medical_history),
    bloodPressure: cleanText(raw.blood_pressure),
    weight: weightText,
    insuranceProvider: cleanText(raw.insurance_provider),
    insuranceNumber: cleanText(raw.insurance_number),
    status: cleanText(raw.status) || 'active',
    conditionStatus: cleanText(raw.condition_status),
    bedLabel,
    photoUrl: sanitizeImageUrl(raw.photo_url ?? raw.profile_image),
    hospitalId,
  };
}

export function mapRawPatientToLinkedPatient(raw: ApiRecord, hospital: Hospital): LinkedPatient {
  const profile = mapRawPatientToProfile(raw, hospital.id);
  return {
    patientId: profile.patientId,
    patientName: profile.fullName,
    firstName: profile.firstName,
    lastName: profile.lastName,
    uhid: profile.uhid,
    gender: profile.gender,
    age: profile.age,
    bloodGroup: profile.bloodGroup,
    relationship: profile.relationship,
    phone: profile.phone,
    email: profile.email,
    dateOfBirth: profile.dateOfBirth,
    isActive: normalizeRoleToken(profile.status) !== 'inactive',
    photoUrl: profile.photoUrl || undefined,
    hospitalIds: [hospital.id],
    hospitalProfiles: [
      {
        hospitalId: hospital.id,
        hospitalName: hospital.name,
        isPrimary: true,
        isActive: normalizeRoleToken(profile.status) !== 'inactive',
        patientSince: cleanText(raw.created_at) || '',
        specialization: hospital.speciality || 'Multi Speciality',
        address: profile.address,
        city: profile.city,
        state: profile.state,
      },
    ],
  };
}

function buildDoctorsAndDepartments(
  doctorsRes: unknown,
  departmentsRes: unknown,
  hospitalId: string,
  options?: { fromPublicFallback?: boolean }
): { doctors: Doctor[]; doctorsMap: Map<string, Doctor>; departments: Department[] } {
  const expectedHospitalId = normalizeHospitalIdToken(hospitalId);
  const rawDeptItems = extractListItems(departmentsRes);
  const deptList: Department[] = [];
  const validDeptIds = new Set<string>();
  const scopedDeptsHadExplicitHospital = rawDeptItems.some((d) =>
    Boolean(normalizeHospitalIdToken(extractHospitalIdFromRecord(d)))
  );

  for (const d of rawDeptItems) {
    if (d.is_deleted === true || d.is_active === false) continue;
    const rawDeptHospital = normalizeHospitalIdToken(extractHospitalIdFromRecord(d));
    if (expectedHospitalId && rawDeptHospital && rawDeptHospital !== expectedHospitalId) {
      continue;
    }
    const id = cleanText(d.department_id ?? d.id);
    const name = cleanText(d.department_name ?? d.name);
    if (!id || !name) continue;
    validDeptIds.add(id);
    deptList.push({
      id,
      name,
      hospitalId: rawDeptHospital || expectedHospitalId || 'HOSPITAL',
    });
  }

  const deptByName = new Map<string, Department>();
  for (const dept of deptList) {
    deptByName.set(dept.name.toLowerCase(), dept);
  }

  const doctors: Doctor[] = [];
  const doctorsMap = new Map<string, Doctor>();
  const seenDocIds = new Set<string>();

  for (const raw of extractListItems(doctorsRes)) {
    if (raw.is_deleted === true || raw.is_active === false) continue;
    const rawDocHospital = normalizeHospitalIdToken(extractHospitalIdFromRecord(raw));
    const nestedDeptHospital = normalizeHospitalIdToken(
      extractHospitalIdFromRecord(asRecord(raw.department) ?? asRecord(raw.department_obj))
    );
    const itemHospital = rawDocHospital || nestedDeptHospital;

    if (expectedHospitalId && itemHospital && itemHospital !== expectedHospitalId) {
      continue;
    }

    const id = cleanText(raw.id ?? raw.doctor_id);
    if (!id || seenDocIds.has(id)) continue;

    let deptId = cleanText(raw.department_id);
    const deptName = cleanText(raw.department ?? raw.department_name ?? raw.specialty) || 'General Medicine';

    if (
      options?.fromPublicFallback &&
      expectedHospitalId &&
      !itemHospital &&
      scopedDeptsHadExplicitHospital &&
      deptId &&
      !validDeptIds.has(deptId)
    ) {
      continue;
    }

    if (!deptId) {
      const matched = deptByName.get(deptName.toLowerCase());
      if (matched) {
        deptId = matched.id;
      } else {
        deptId = deptName;
        const synth = { id: deptId, name: deptName, hospitalId: itemHospital || expectedHospitalId || 'HOSPITAL' };
        deptByName.set(deptName.toLowerCase(), synth);
        deptList.push(synth);
      }
    }

    const rawName =
      cleanText(`${cleanText(raw.first_name)} ${cleanText(raw.last_name)}`) ||
      cleanText(raw.name ?? raw.full_name);
    const name = formatDoctorDisplay(rawName) || `Doctor #${id}`;
    const slots = Array.isArray(raw.availability_slots)
      ? raw.availability_slots.map((s) => cleanText(s)).filter(Boolean)
      : [];

    const doc: Doctor = {
      id,
      name,
      departmentId: deptId,
      hospitalId: itemHospital || expectedHospitalId || 'HOSPITAL',
      photo: sanitizeImageUrl(raw.profile_image),
      specialization: cleanText(raw.specialization ?? raw.specialty ?? deptName) || 'Specialist',
      fee: Number(raw.consultation_fee ?? raw.fee ?? 0) || 0,
      availableSlots: slots,
      availabilityStatus: cleanText(raw.availability_status).toLowerCase() || undefined,
    };
    seenDocIds.add(id);
    doctors.push(doc);
    doctorsMap.set(id, doc);
  }

  return { doctors, doctorsMap, departments: deptList };
}

async function fetchPaginatedList(
  fetcher: (params: { page: number; size: number }) => Promise<unknown>,
  maxPages = 10
): Promise<ApiRecord[]> {
  const firstRes = await fetcher({ page: 1, size: 20 });
  const collected: ApiRecord[] = [...extractListItems(firstRes)];
  const firstRec = asRecord(firstRes);
  const firstData = asRecord(firstRec?.data);
  const totalPages = Math.min(
    Math.max(1, Number(firstData?.pages ?? firstRec?.pages ?? 1) || 1),
    maxPages
  );
  if (totalPages > 1) {
    const rest = await Promise.allSettled(
      Array.from({ length: totalPages - 1 }, (_, i) => fetcher({ page: i + 2, size: 20 }))
    );
    for (const r of rest) {
      if (r.status === 'fulfilled') {
        collected.push(...extractListItems(r.value));
      }
    }
  }
  return collected;
}

export async function fetchHospitalDirectory(hospitalId: string): Promise<{
  doctors: Doctor[];
  doctorsMap: Map<string, Doctor>;
  departments: Department[];
}> {
  const expectedHospitalId = normalizeHospitalIdToken(hospitalId);
  if (expectedHospitalId) {
    applyPatientHospitalHeader(expectedHospitalId);
  }

  const [departmentsRes, doctorsResult] = await Promise.all([
    fetchPaginatedList((p) => listDepartmentsApi(p)).catch(() => [] as ApiRecord[]),
    (async (): Promise<{ items: ApiRecord[]; fromPublicFallback: boolean }> => {
      const pubRes = await listPublicDoctorsApi(
        expectedHospitalId ? { hospital_id: Number(expectedHospitalId) || expectedHospitalId } : {}
      ).catch(() => null);
      const pubItems = extractListItems(pubRes);
      if (pubItems.length > 0) {
        return { items: pubItems, fromPublicFallback: true };
      }
      try {
        const items = await fetchPaginatedList((p) => listDoctorsApi(p));
        return { items, fromPublicFallback: false };
      } catch {
        return { items: pubItems, fromPublicFallback: true };
      }
    })(),
  ]);

  return buildDoctorsAndDepartments(
    doctorsResult.items,
    departmentsRes,
    expectedHospitalId,
    { fromPublicFallback: doctorsResult.fromPublicFallback }
  );
}

function mapPatientVitals(res: unknown, patientId: number, patientCode: string): PatientVitalItem[] {
  return extractListItems(res)
    .filter((v) => belongsToVerifiedPatient(v, patientId, patientCode, true))
    .map((v, idx) => {
      const rawTemp = Number(v.temperature);
      let tempText = '—';
      if (Number.isFinite(rawTemp) && rawTemp > 0) {
        const tempF = rawTemp > 50 ? rawTemp : Number(((rawTemp * 9) / 5 + 32).toFixed(1));
        tempText = `${tempF}°F`;
      }
      const pulse = Number(v.pulse_rate ?? v.heart_rate);
      const spo2 = Number(v.oxygen_saturation);
      return {
        id: cleanText(v.id) || `vital-${idx}`,
        bloodPressure: cleanText(v.blood_pressure) || '—',
        pulseRate: Number.isFinite(pulse) && pulse > 0 ? `${pulse} bpm` : '—',
        temperature: tempText,
        oxygenSaturation: Number.isFinite(spo2) && spo2 > 0 ? `${spo2}%` : '—',
        recordedAt: cleanText(v.recorded_at ?? v.created_at),
        notes: cleanText(v.notes),
      };
    })
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
}

function mapAppointments(
  rawList: ApiRecord[],
  patientId: number,
  patientCode: string,
  allowUnscoped: boolean,
  doctorsMap: Map<string, Doctor>,
  hospital: Hospital
): Appointment[] {
  return rawList
    .filter((a) => belongsToVerifiedPatient(a, patientId, patientCode, allowUnscoped))
    .map((a, idx) => {
      const { name: doctorName, department, photo } = resolveDoctorInfo(a, doctorsMap);
      const rawDate = cleanText(a.appointment_date ?? a.date ?? a.created_at);
      const dateOnly = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate;
      const rawTime = cleanText(a.appointment_time ?? a.start_time ?? a.time);
      const timeLabel = rawTime ? rawTime.slice(0, 5) : '—';
      const rawType = cleanText(a.consultation_type ?? a.appointment_type);
      const consultationType: ConsultationType =
        rawType === 'Video' || rawType === 'Follow-up' ? rawType : 'In-Person';
      const sortTimestamp = new Date(`${dateOnly}T${rawTime || '00:00'}`).getTime() || 0;
      const numericId = parseStrictNumericId(a.id);

      return {
        id: cleanText(a.appointment_number) || (numericId ? `APT-${numericId}` : `APT-${idx + 1}`),
        numericId,
        hospitalId: cleanText(a.hospital_id ?? a.hospitalId) || hospital.id,
        patientId: String(patientId),
        doctorId: cleanText(a.doctor_id ?? a.doctorId),
        doctorName,
        doctorPhoto: photo || undefined,
        department,
        hospital: cleanText(a.hospital_name ?? a.hospitalName) || hospital.name,
        date: dateOnly,
        time: timeLabel,
        status: normalizeAppointmentStatus(a.appointment_status ?? a.status, 'Upcoming'),
        consultationType,
        tokenNumber: cleanText(a.token_number) || undefined,
        symptoms: cleanText(a.symptoms),
        notes: cleanText(a.notes),
        fee: Number.isFinite(Number(a.consultation_fee ?? a.fee))
          ? Number(a.consultation_fee ?? a.fee)
          : undefined,
        sortTimestamp,
      };
    })
    .sort((a, b) => (b.sortTimestamp ?? 0) - (a.sortTimestamp ?? 0));
}

function parseFrequencySlots(freq: string): { morning: boolean; afternoon: boolean; night: boolean } {
  const norm = freq.toLowerCase();
  if (/1-1-1|tid|thrice|3\s*times/.test(norm)) return { morning: true, afternoon: true, night: true };
  if (/1-0-1|bid|twice|2\s*times/.test(norm)) return { morning: true, afternoon: false, night: true };
  if (/0-0-1|hs|night|bedtime/.test(norm)) return { morning: false, afternoon: false, night: true };
  if (/1-0-0|od|once|morning/.test(norm)) return { morning: true, afternoon: false, night: false };
  return {
    morning: norm.includes('morning'),
    afternoon: norm.includes('afternoon'),
    night: norm.includes('night'),
  };
}

function mapPrescriptions(
  res: unknown,
  patientId: number,
  patientCode: string,
  doctorsMap: Map<string, Doctor>,
  hospitalId: string
): Prescription[] {
  return extractListItems(res)
    .filter((p) => belongsToVerifiedPatient(p, patientId, patientCode, false))
    .map((p, idx) => {
      const { name: doctorName, department } = resolveDoctorInfo(p, doctorsMap);
      const rawItems = Array.isArray(p.items) ? p.items : [];
      const medicines: MedicineRow[] = rawItems
        .map(asRecord)
        .filter((item): item is ApiRecord => Boolean(item))
        .map((item) => {
          const frequency = cleanText(item.frequency);
          const slots = parseFrequencySlots(frequency);
          return {
            medicine:
              cleanText(item.medicine_name ?? item.name) ||
              (item.medicine_id ? `Medicine #${item.medicine_id}` : 'Medication'),
            dosage: cleanText(item.dosage) || 'As directed',
            morning: slots.morning,
            afternoon: slots.afternoon,
            night: slots.night,
            duration: item.duration_days ? `${item.duration_days} days` : cleanText(item.duration) || '—',
            frequency,
            instructions: cleanText(item.instructions),
          };
        });

      const numericId = parseStrictNumericId(p.id);
      return {
        id: cleanText(p.prescription_number) || (numericId ? `RX-${numericId}` : `RX-${idx + 1}`),
        numericId,
        hospitalId,
        patientId: String(patientId),
        doctor: doctorName,
        department,
        date: cleanText(p.created_at ?? p.date),
        status: cleanText(p.status ?? p.prescription_status) || 'Active',
        instructions: cleanText(p.instructions),
        medicines,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function mapLabReports(
  ordersRes: unknown,
  reportsRes: unknown,
  patientId: number,
  patientCode: string,
  doctorsMap: Map<string, Doctor>,
  hospitalId: string
): LabReport[] {
  const rawOrders = extractListItems(ordersRes).filter((o) =>
    belongsToVerifiedPatient(o, patientId, patientCode, false)
  );
  const ordersById = new Map<number, ApiRecord>();
  for (const order of rawOrders) {
    const oid = parseStrictNumericId(order.id);
    if (oid) ordersById.set(oid, order);
  }

  const rawReports = extractListItems(reportsRes).filter((rep) => {
    if (belongsToVerifiedPatient(rep, patientId, patientCode, false)) return true;
    const nestedOrder = asRecord(rep.test_order);
    const orderId = parseStrictNumericId(rep.test_order_id ?? nestedOrder?.id);
    return Boolean(orderId && ordersById.has(orderId));
  });

  const reportedOrderIds = new Set<number>();
  const list: LabReport[] = [];

  for (const [idx, rep] of rawReports.entries()) {
    const nestedOrder = asRecord(rep.test_order);
    const orderId = parseStrictNumericId(rep.test_order_id ?? nestedOrder?.id);
    if (orderId) reportedOrderIds.add(orderId);
    const linkedOrder = (orderId ? ordersById.get(orderId) : undefined) ?? nestedOrder;
    const linkedLabTest = asRecord(linkedOrder?.lab_test);
    const { name: doctorName } = resolveDoctorInfo({ ...linkedOrder, ...rep }, doctorsMap);
    const rawStatus = cleanText(rep.status).toLowerCase().replace(/[\s-]+/g, '_');
    const isCompleted =
      !rawStatus || ['completed', 'approved', 'delivered', 'verified'].includes(rawStatus);
    const numericId = parseStrictNumericId(rep.id);

    list.push({
      id: cleanText(rep.report_number) || (numericId ? `RPT-${numericId}` : `RPT-${idx + 1}`),
      numericId,
      orderNumericId: orderId,
      hospitalId,
      patientId: String(patientId),
      testName:
        cleanText(rep.test_name ?? rep.lab_test_name) ||
        cleanText(linkedLabTest?.test_name ?? linkedOrder?.test_name) ||
        cleanText(rep.summary) ||
        `Lab Report #${numericId || idx + 1}`,
      doctor: doctorName,
      collectionDate: cleanText(linkedOrder?.ordered_at ?? rep.created_at ?? rep.generated_at),
      reportDate: isCompleted ? cleanText(rep.generated_at ?? rep.created_at) || null : null,
      status: isCompleted ? 'Completed' : 'Pending',
      resultSummary: cleanText(rep.summary ?? rep.remarks) || (isCompleted ? 'Report ready' : 'Processing'),
      priority: cleanText(linkedOrder?.priority ?? rep.priority) || 'Normal',
      reportPath: cleanText(rep.report_path),
      isReport: true,
    });
  }

  for (const [idx, order] of rawOrders.entries()) {
    const oid = parseStrictNumericId(order.id);
    if (oid && reportedOrderIds.has(oid)) continue;
    const nestedTest = asRecord(order.lab_test);
    const { name: doctorName } = resolveDoctorInfo(order, doctorsMap);
    const rawStatus = cleanText(order.status).toLowerCase().replace(/[\s-]+/g, '_');
    const isCompleted = ['completed', 'approved', 'delivered'].includes(rawStatus);

    list.push({
      id: cleanText(order.order_number) || (oid ? `ORD-${oid}` : `ORD-${idx + 1}`),
      numericId: null,
      orderNumericId: oid,
      hospitalId,
      patientId: String(patientId),
      testName:
        cleanText(nestedTest?.test_name ?? order.test_name ?? order.lab_test_name) ||
        `Lab Order #${oid || idx + 1}`,
      doctor: doctorName,
      collectionDate: cleanText(order.ordered_at ?? order.created_at),
      reportDate: isCompleted ? cleanText(order.completed_at) || null : null,
      status: isCompleted ? 'Completed' : 'Pending',
      resultSummary: cleanText(order.notes) || (isCompleted ? 'Completed' : 'Awaiting result'),
      priority: cleanText(order.priority) || 'Normal',
      isReport: false,
    });
  }

  return list.sort((a, b) => (b.reportDate || b.collectionDate).localeCompare(a.reportDate || a.collectionDate));
}

function mapMedicalRecords(
  recordsRes: unknown,
  historyRes: unknown,
  patientId: number,
  patientCode: string,
  doctorsMap: Map<string, Doctor>,
  hospitalId: string
): MedicalRecord[] {
  const rawRecords = extractListItems(recordsRes).filter((r) =>
    belongsToVerifiedPatient(r, patientId, patientCode, false)
  );
  const rawHistory = extractListItems(historyRes).filter((h) =>
    belongsToVerifiedPatient(h, patientId, patientCode, true)
  );

  return [
    ...rawRecords.map((r, idx) => {
      const { name: doctorName } = resolveDoctorInfo(r, doctorsMap);
      const numericId = parseStrictNumericId(r.id);
      return {
        id: numericId ? `REC-${numericId}` : `REC-${idx + 1}`,
        numericId,
        hospitalId,
        patientId: String(patientId),
        visitDate: cleanText(r.created_at ?? r.visit_date),
        doctor: doctorName,
        diagnosis: cleanText(r.diagnosis) || cleanText(r.report_title) || 'Consultation Record',
        treatment: cleanText(r.notes) || cleanText(r.report_title) || '—',
        prescription: cleanText(r.prescription) || '—',
        notes: cleanText(r.notes),
        reportTitle: cleanText(r.report_title),
        reportType: cleanText(r.report_type) || 'Medical Record',
        symptoms: cleanText(r.symptoms),
        fileName: cleanText(r.file_name),
        filePath: cleanText(r.file_path),
      };
    }),
    ...rawHistory.map((h, idx) => {
      const { name: doctorName } = resolveDoctorInfo(h, doctorsMap);
      const numericId = parseStrictNumericId(h.id);
      return {
        id: numericId ? `VIS-${numericId}` : `VIS-${idx + 1}`,
        numericId: null,
        hospitalId,
        patientId: String(patientId),
        visitDate: cleanText(h.visit_date ?? h.date ?? h.created_at),
        doctor: doctorName,
        diagnosis: cleanText(h.diagnosis) || 'Clinical Visit',
        treatment: cleanText(h.notes) || '—',
        prescription: cleanText(h.prescription) || '—',
        notes: cleanText(h.notes),
        reportTitle: cleanText(h.diagnosis) || 'Visit Summary',
        reportType: 'Visit History',
      };
    }),
  ].sort((a, b) => b.visitDate.localeCompare(a.visitDate));
}

function mapBills(
  billsRes: unknown,
  patientId: number,
  patientCode: string,
  doctorsMap: Map<string, Doctor>
): PatientPortalBill[] {
  return extractListItems(billsRes)
    .filter((b) => belongsToVerifiedPatient(b, patientId, patientCode, false))
    .map((b, idx) => {
      const numericId = parseStrictNumericId(b.id ?? b.billing_id ?? b.bill_id);
      const { name: doctorName, department } = resolveDoctorInfo(b, doctorsMap);
      const amount = Number(b.total_amount ?? b.totalAmount ?? b.amount ?? 0) || 0;
      const paid = Number(b.paid_amount ?? b.paidAmount ?? 0) || 0;
      const rawStatus = cleanText(b.payment_status ?? b.status).toLowerCase();
      let status: PatientPortalBill['status'] = 'Pending';
      if (rawStatus === 'paid' || (amount > 0 && paid >= amount)) status = 'Paid';
      else if (rawStatus.includes('partial') || (paid > 0 && paid < amount)) status = 'Partially Paid';

      return {
        id: cleanText(b.bill_number ?? b.invoice_number) || (numericId ? `BILL-${numericId}` : `BILL-${idx + 1}`),
        numericId,
        date: cleanText(b.bill_date ?? b.created_at ?? b.date),
        department,
        doctor: doctorName,
        description: cleanText(b.notes ?? b.description ?? b.service_name) || 'Hospital Billing',
        amount,
        paid,
        status,
        mode: cleanText(b.payment_method ?? b.payment_mode) || '—',
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function mapDocuments(docsRes: unknown): PatientPortalDocument[] {
  return extractListItems(docsRes)
    .map((d, idx) => {
      const numericId = parseStrictNumericId(d.id ?? d.document_id);
      const filePath = cleanText(d.file_path ?? d.path ?? d.url ?? d.file_url);
      const rawSize = Number(d.file_size ?? d.size_bytes ?? 0);
      const size =
        cleanText(d.size) ||
        (Number.isFinite(rawSize) && rawSize > 0
          ? rawSize > 1024 * 1024
            ? `${(rawSize / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(rawSize / 1024))} KB`
          : '—');

      return {
        id: numericId ? `DOC-${numericId}` : `DOC-${idx + 1}`,
        numericId,
        name: cleanText(d.file_name ?? d.name ?? d.title) || `Document #${numericId || idx + 1}`,
        category: cleanText(d.document_type ?? d.category) || 'Medical Document',
        date: cleanText(d.uploaded_at ?? d.created_at),
        size,
        uploadedBy: cleanText(d.uploaded_by_name ?? d.uploaded_by) || 'Hospital Staff',
        filePath,
        fileUrl: sanitizeImageUrl(filePath) || (filePath ? resolveUploadFileUrl(filePath) : ''),
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function mapDischarges(
  activeRes: unknown,
  finalBillsRes: unknown,
  patientId: number,
  patientCode: string,
  doctorsMap: Map<string, Doctor>
): PatientDischargeItem[] {
  const combined = [...extractListItems(activeRes), ...extractListItems(finalBillsRes)].filter((d) =>
    belongsToVerifiedPatient(d, patientId, patientCode, false)
  );
  const seen = new Set<string>();
  const items: PatientDischargeItem[] = [];

  for (const [idx, d] of combined.entries()) {
    const numericId = parseStrictNumericId(d.discharge_id ?? d.id);
    const key = numericId ? String(numericId) : `idx-${idx}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const { name: doctorName, department } = resolveDoctorInfo(d, doctorsMap);
    const admissionDate = cleanText(d.admission_date ?? d.admitted_at ?? d.created_at);
    const dischargeDate = cleanText(d.discharge_date ?? d.discharged_at ?? d.approved_at) || null;
    const rawStatus = cleanText(d.discharge_status ?? d.status).toLowerCase();
    const isDischarged = Boolean(dischargeDate) || rawStatus.includes('discharg') || rawStatus === 'approved' || rawStatus === 'completed';

    let stayDays = Number(d.stay_days ?? d.length_of_stay ?? 0);
    if (!stayDays && admissionDate && dischargeDate) {
      const diffMs = new Date(dischargeDate).getTime() - new Date(admissionDate).getTime();
      if (Number.isFinite(diffMs) && diffMs >= 0) {
        stayDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
      }
    }

    items.push({
      id: numericId ? `DIS-${numericId}` : `DIS-${idx + 1}`,
      numericId,
      admissionDate,
      dischargeDate,
      doctor: doctorName,
      department,
      diagnosis: cleanText(d.diagnosis ?? d.final_diagnosis ?? d.reason) || 'Inpatient Care',
      treatment: cleanText(d.treatment_summary ?? d.notes ?? d.summary) || '—',
      stayDays: stayDays || 1,
      status: isDischarged ? 'Discharged' : 'Under Treatment',
      followUp: cleanText(d.follow_up_instructions ?? d.follow_up ?? d.remarks) || 'As advised by physician',
    });
  }

  return items.sort((a, b) => b.admissionDate.localeCompare(a.admissionDate));
}

function mapNotificationCategory(rawType: unknown): { category: NotificationCategory; icon: string } {
  const norm = cleanText(rawType).toLowerCase();
  if (norm.includes('appoint')) return { category: 'Appointments', icon: 'calendar' };
  if (norm.includes('lab') || norm.includes('report')) return { category: 'Reports', icon: 'flask' };
  if (norm.includes('med') || norm.includes('pharm') || norm.includes('presc')) return { category: 'Medicines', icon: 'pill' };
  if (norm.includes('bill') || norm.includes('pay')) return { category: 'Billing', icon: 'receipt' };
  return { category: 'General', icon: 'bell' };
}

function mapNotifications(res: unknown, patientId?: number | null): NotificationItem[] {
  return extractListItems(res).map((raw, idx) => {
    const numericId = parseStrictNumericId(raw.id);
    const { category, icon } = mapNotificationCategory(raw.category ?? raw.notification_type);
    return {
      id: numericId ? String(numericId) : `notif-${idx}`,
      numericId,
      patientId: patientId ? String(patientId) : undefined,
      category,
      icon,
      title: cleanText(raw.title) || 'Health Alert',
      description: cleanText(raw.message ?? raw.description),
      date: cleanText(raw.created_at ?? raw.date),
      read: Boolean(raw.is_read ?? raw.read),
      priority: cleanText(raw.priority) || 'normal',
    };
  });
}

function extractDashboardAppointments(res: unknown): ApiRecord[] {
  const top = asRecord(res);
  const data = asRecord(top?.data) ?? top;
  if (!data) return [];
  const upcoming = Array.isArray(data.upcoming_appointments) ? data.upcoming_appointments : [];
  const history = Array.isArray(data.appointment_history) ? data.appointment_history : [];
  const merged = [...upcoming, ...history]
    .map(asRecord)
    .filter((r): r is ApiRecord => Boolean(r));
  if (merged.length > 0) return merged;
  return extractListItems(res);
}

function mergeAppointmentRecords(...lists: ApiRecord[][]): ApiRecord[] {
  const seen = new Set<string>();
  const merged: ApiRecord[] = [];
  for (const list of lists) {
    for (const item of list) {
      const numId = parseStrictNumericId(item.id ?? item.appointment_id);
      const apptNum = cleanText(item.appointment_number);
      const key = numId
        ? `id:${numId}`
        : apptNum
          ? `num:${apptNum}`
          : `dt:${cleanText(item.appointment_date ?? item.date)}:${cleanText(item.appointment_time ?? item.time)}:${cleanText(item.doctor_id)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

function mergeClinicalRecordItems(...lists: unknown[]): ApiRecord[] {
  const seen = new Set<string>();
  const merged: ApiRecord[] = [];
  for (const listRes of lists) {
    for (const item of extractListItems(listRes)) {
      const numId = parseStrictNumericId(item.id ?? item.record_id);
      const key = numId
        ? `id:${numId}`
        : `${cleanText(item.report_title ?? item.diagnosis)}:${cleanText(item.created_at ?? item.visit_date)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

function buildFallbackPatientRecordFromAuthAndDashboard(
  patientId: number | null,
  me: ApiRecord,
  dashboardAppts: ApiRecord[],
  authEmail: string,
  authPhone: string,
  hospitalId: string
): ApiRecord | null {
  const matchingAppt =
    (patientId
      ? dashboardAppts.find(
          (a) => parseStrictNumericId(a.patient_id ?? a.patientId) === patientId
        )
      : undefined) ?? dashboardAppts[0];

  const resolvedId =
    patientId ?? parseStrictNumericId(matchingAppt?.patient_id ?? matchingAppt?.patientId);

  const apptName = cleanText(matchingAppt?.patient_name);
  const meName =
    cleanText(me.full_name ?? me.name) ||
    cleanText(`${cleanText(me.first_name)} ${cleanText(me.last_name)}`);
  const fullName = apptName || meName;
  if (!resolvedId && !fullName && !authEmail && !authPhone) {
    return null;
  }

  const parts = (fullName || 'Patient').split(/\s+/).filter(Boolean);
  const firstName = cleanText(me.first_name) || parts[0] || 'Patient';
  const lastName = cleanText(me.last_name) || parts.slice(1).join(' ');
  const apptAge = typeof matchingAppt?.age === 'number' && matchingAppt.age > 0 ? matchingAppt.age : undefined;
  const resolvedHospitalId =
    extractHospitalIdFromRecord(matchingAppt) || extractHospitalIdFromRecord(me) || hospitalId;

  return {
    ...(resolvedId ? { id: resolvedId, patient_id: resolvedId } : {}),
    patient_code:
      cleanText(me.patient_code ?? me.uhid) ||
      (resolvedId ? `PAT-${resolvedId}` : cleanText(me.user_code) || 'PATIENT'),
    first_name: firstName,
    last_name: lastName,
    full_name: fullName || 'Patient',
    gender: cleanText(me.gender),
    dob: cleanText(me.date_of_birth ?? me.dob),
    ...(apptAge !== undefined ? { age: apptAge } : {}),
    phone: normalizePhoneDigits(matchingAppt?.patient_mobile_number) || authPhone,
    email: authEmail || cleanText(me.email),
    address: cleanText(me.address),
    profile_image: cleanText(me.profile_image),
    status: me.is_active === false ? 'inactive' : 'active',
    ...(resolvedHospitalId ? { hospital_id: resolvedHospitalId } : {}),
    _syntheticFromAuth: true,
  };
}

async function resolveVerifiedPatients(
  me: ApiRecord,
  jwtPayload: ApiRecord | null,
  selectedPatientId: string | null,
  loggedInIdentifier: string,
  dashboardAppointments: ApiRecord[],
  fallbackHospitalId: string
): Promise<{
  ownedRecords: ApiRecord[];
  verifiedRaw: ApiRecord | null;
  authEmail: string;
  authPhone: string;
  authUserId: string;
}> {
  const meNestedPatient = asRecord(me.patient);
  const authUserId = cleanText(me.id ?? me.user_id ?? jwtPayload?.sub ?? jwtPayload?.user_id);
  const authEmail = cleanText(
    me.email ?? jwtPayload?.email ?? (loggedInIdentifier.includes('@') ? loggedInIdentifier : '')
  ).toLowerCase();
  const authPhone = normalizePhoneDigits(
    me.phone ??
      me.phone_number ??
      me.mobile ??
      jwtPayload?.phone ??
      (!loggedInIdentifier.includes('@') ? loggedInIdentifier : '')
  );
  const mePatientId = parseStrictNumericId(
    me.patient_id ?? me.patientId ?? meNestedPatient?.id ?? jwtPayload?.patient_id
  );
  const requestedPatientId = parseStrictNumericId(selectedPatientId);
  const apptPatientIds = Array.from(
    new Set(
      dashboardAppointments
        .map((a) => parseStrictNumericId(a.patient_id ?? a.patientId))
        .filter((id): id is number => id !== null)
    )
  );
  const searchQuery = authPhone || authEmail || cleanText(loggedInIdentifier);

  const searchPatientDirectory = async (query: string) => {
    try {
      return await searchPatientsApi({ q: query, page: 1, size: 20 });
    } catch (err) {
      const rec = asRecord(err);
      const status = Number(rec?.status ?? asRecord(rec?.response)?.status);
      // Do not fall back to GET /patients on 403 (patient role is not permitted on staff /patients).
      if (status === 401 || status === 403) {
        return null;
      }
      if (status === 404 || status === 422) {
        return listPatientsApi({ page: 1, size: 20 }).catch(() => null);
      }
      return null;
    }
  };

  const secondaryPatientId =
    mePatientId && mePatientId !== requestedPatientId
      ? mePatientId
      : apptPatientIds.find((id) => id !== requestedPatientId) ?? null;

  const [reqRes, mePatRes, searchRes] = await Promise.allSettled([
    requestedPatientId ? getPatientByIdApi(requestedPatientId) : Promise.resolve(null),
    secondaryPatientId ? getPatientByIdApi(secondaryPatientId) : Promise.resolve(null),
    searchQuery ? searchPatientDirectory(searchQuery) : Promise.resolve(null),
  ]);

  if (reqRes.status === 'rejected' && isAuthStatusError(reqRes.reason)) {
    throw new PatientPortalSecurityError(
      'UNAUTHENTICATED',
      'Your authorization token is no longer valid. Please sign in again.'
    );
  }

  const candidateRecords: ApiRecord[] = [];
  const collectCandidate = (raw: unknown) => {
    const rec = asRecord(extractPatientRecord(raw) ?? raw);
    if (rec && (parseStrictNumericId(rec.id ?? rec.patient_id) || cleanText(rec.patient_code))) {
      candidateRecords.push(rec);
    }
  };

  if (meNestedPatient) collectCandidate(meNestedPatient);
  if (reqRes.status === 'fulfilled' && reqRes.value) collectCandidate(reqRes.value);
  if (mePatRes.status === 'fulfilled' && mePatRes.value) collectCandidate(mePatRes.value);
  if (searchRes.status === 'fulfilled' && searchRes.value) {
    extractListItems(searchRes.value).forEach(collectCandidate);
  }

  const uniqueById = new Map<number, ApiRecord>();
  for (const cand of candidateRecords) {
    const pid = parseStrictNumericId(cand.id ?? cand.patient_id);
    if (pid && !uniqueById.has(pid)) uniqueById.set(pid, cand);
  }

  const dashboardPatientIdSet = new Set<number>(apptPatientIds);
  const hasOwnershipSignals = Boolean(
    authEmail || authPhone || mePatientId || authUserId || dashboardPatientIdSet.size > 0
  );
  const isDirectlyOwned = (raw: ApiRecord): boolean => {
    const pid = parseStrictNumericId(raw.id ?? raw.patient_id);
    if (mePatientId && pid === mePatientId) return true;
    if (pid && dashboardPatientIdSet.has(pid)) return true;
    const rawUserId = cleanText(raw.user_id ?? raw.userId);
    if (authUserId && rawUserId && rawUserId === authUserId) return true;
    if (authEmail && cleanText(raw.email).toLowerCase() === authEmail) return true;
    if (authPhone && normalizePhoneDigits(raw.phone) === authPhone) return true;
    if (authPhone && normalizePhoneDigits(raw.emergency_contact_number) === authPhone) return true;
    return false;
  };

  const ownedPrimaryIds = new Set<number>();
  for (const [pid, raw] of uniqueById.entries()) {
    if (isDirectlyOwned(raw)) ownedPrimaryIds.add(pid);
  }

  const isOwnedOrLinkedFamily = (raw: ApiRecord): boolean => {
    if (!hasOwnershipSignals) return true;
    if (isDirectlyOwned(raw)) return true;
    const guardianId = parseStrictNumericId(raw.guardian_patient_id);
    return Boolean(guardianId && ownedPrimaryIds.has(guardianId));
  };

  const ownedRecords: ApiRecord[] = [];
  for (const raw of uniqueById.values()) {
    if (isOwnedOrLinkedFamily(raw)) ownedRecords.push(raw);
  }

  // When /patients and /patients/{id} return 403 for the patient role, build verified
  // profiles from /auth/me + /dashboard/patient appointments so clinical data still loads.
  if (ownedRecords.length === 0) {
    const fallbackIds = Array.from(
      new Set<number>([
        ...(requestedPatientId ? [requestedPatientId] : []),
        ...(mePatientId ? [mePatientId] : []),
        ...apptPatientIds,
      ])
    );
    for (const pid of fallbackIds) {
      const synth = buildFallbackPatientRecordFromAuthAndDashboard(
        pid,
        me,
        dashboardAppointments,
        authEmail,
        authPhone,
        fallbackHospitalId
      );
      if (synth) ownedRecords.push(synth);
    }
    if (ownedRecords.length === 0) {
      const meOnlySynth = buildFallbackPatientRecordFromAuthAndDashboard(
        null,
        me,
        dashboardAppointments,
        authEmail,
        authPhone,
        fallbackHospitalId
      );
      if (meOnlySynth) ownedRecords.push(meOnlySynth);
    }
  }

  let verifiedRaw: ApiRecord | null;
  if (requestedPatientId && uniqueById.has(requestedPatientId)) {
    const reqRecord = uniqueById.get(requestedPatientId) ?? null;
    if (reqRecord && !isOwnedOrLinkedFamily(reqRecord)) {
      throw new PatientPortalSecurityError(
        'OWNERSHIP_MISMATCH',
        'Security alert: The selected patient profile does not match your authenticated account.'
      );
    }
    verifiedRaw = reqRecord;
  } else if (requestedPatientId) {
    verifiedRaw =
      ownedRecords.find(
        (r) => parseStrictNumericId(r.id ?? r.patient_id) === requestedPatientId
      ) ?? ownedRecords[0] ?? null;
  } else if (mePatientId && uniqueById.has(mePatientId)) {
    verifiedRaw = uniqueById.get(mePatientId) ?? null;
  } else {
    verifiedRaw = ownedRecords[0] ?? null;
  }

  return {
    ownedRecords,
    verifiedRaw,
    authEmail,
    authPhone,
    authUserId,
  };
}

/**
 * Authenticates the current user via `/auth/me`, enforces `patient` role ownership,
 * resolves the exact hospital where the patient is registered,
 * and loads all clinical portal sections strictly from backend APIs.
 */
export async function fetchVerifiedPatientPortalBundle(
  selectedPatientId: string | null,
  loggedInIdentifier: string,
  hospitalHint?: HospitalLoginHint
): Promise<PatientPortalBundle> {
  const token = getApiAccessToken();
  if (!token || isJwtTokenExpired(token)) {
    throw new PatientPortalSecurityError(
      'UNAUTHENTICATED',
      'Your secure session is missing or has expired. Please sign in again.'
    );
  }

  const jwtPayload = decodeJwtPayload(token);
  const jwtRole = normalizeRoleToken(jwtPayload?.role_name ?? jwtPayload?.role ?? jwtPayload?.user_type);
  if (jwtRole && jwtRole !== 'patient') {
    throw new PatientPortalSecurityError(
      'FORBIDDEN_ROLE',
      'Access denied. Only authenticated patient accounts may view the Patient Portal.'
    );
  }

  const preResolvedHospitalId =
    cleanText(hospitalHint?.hospitalId) ||
    extractHospitalIdFromRecord(jwtPayload) ||
    (typeof localStorage !== 'undefined'
      ? cleanText(localStorage.getItem('hospital_id') || localStorage.getItem('hospitalId'))
      : '');
  if (preResolvedHospitalId) {
    applyPatientHospitalHeader(preResolvedHospitalId);
  }

  let meRes: unknown;
  try {
    meRes = await getMeApi(token);
  } catch (err) {
    if (isAuthStatusError(err)) {
      throw new PatientPortalSecurityError(
        'UNAUTHENTICATED',
        'Session verification failed. Please sign in again.'
      );
    }
    throw err;
  }

  const meResRec = asRecord(meRes);
  const me = asRecord(meResRec?.data) ?? meResRec;
  if (!me) {
    throw new PatientPortalSecurityError(
      'UNAUTHENTICATED',
      'Unable to verify your account identity from the server.'
    );
  }

  const resolvedRole = normalizeRoleToken(me.role_name ?? me.role ?? me.user_type ?? jwtRole);
  if (resolvedRole && resolvedRole !== 'patient') {
    throw new PatientPortalSecurityError(
      'FORBIDDEN_ROLE',
      'Access denied. Staff or organization accounts cannot access the Patient Portal.'
    );
  }

  const dashboardRes = await getPatientDashboardApi().catch(() => null);
  const dashboardAppointments = extractDashboardAppointments(dashboardRes);

  const initialHintHospitalId =
    extractHospitalIdFromRecord(me) ||
    preResolvedHospitalId ||
    findHospitalIdInClinicalLists([dashboardAppointments]);

  const { ownedRecords, verifiedRaw, authEmail, authPhone, authUserId } =
    await resolveVerifiedPatients(
      me,
      jwtPayload,
      selectedPatientId,
      loggedInIdentifier,
      dashboardAppointments,
      initialHintHospitalId
    );

  const initialHospitalId =
    extractHospitalIdFromRecord(verifiedRaw) ||
    initialHintHospitalId;
  if (initialHospitalId) {
    applyPatientHospitalHeader(initialHospitalId);
  }

  const inlineHospitalName =
    extractHospitalNameFromRecord(verifiedRaw) ||
    extractHospitalNameFromRecord(me) ||
    extractHospitalNameFromRecord(jwtPayload) ||
    cleanText(hospitalHint?.hospitalName);

  const numInitialHospId = Number(initialHospitalId) || undefined;
  const doctorsPromise = listPublicDoctorsApi({ hospital_id: numInitialHospId })
    .then(async (pubRes) => {
      if (extractListItems(pubRes).length > 0) return pubRes;
      return listDoctorsApi({ page: 1, size: 20, hospital_id: numInitialHospId }).catch(() => pubRes);
    })
    .catch(() => listDoctorsApi({ page: 1, size: 20, hospital_id: numInitialHospId }).catch(() => null));
  const departmentsPromise = listDepartmentsApi({ page: 1, size: 20, hospital_id: numInitialHospId }).catch(() => null);
  const notificationsPromise = listNotificationsApi({ page: 1, limit: 30 }).catch(() => null);
  const unreadCountPromise = getUnreadNotificationCountApi().catch(() => null);
  const hospitalLookupPromise = initialHospitalId
    ? getHospitalByIdApi(initialHospitalId).catch(() => listHospitalsApi().catch(() => null))
    : listHospitalsApi().catch(() => null);
  const hospitalSettingsPromise = Promise.resolve(null);
  const systemConfigPromise = Promise.resolve(null);

  const finishHospitalResolution = async (
    directHospRes: unknown,
    directSettingsRes: unknown,
    directSysRes: unknown,
    extraLists: unknown[]
  ): Promise<Hospital> => {
    let resolvedId = initialHospitalId || findHospitalIdInClinicalLists(extraLists);
    let rawHospital = unwrapHospitalEntity(directHospRes, resolvedId);
    let hospitalSettings = unwrapHospitalEntity(directSettingsRes, resolvedId);
    let systemConfig = unwrapHospitalEntity(directSysRes, resolvedId);

    if (resolvedId && !rawHospital) {
      const lateHospRes = !initialHospitalId
        ? await getHospitalByIdApi(resolvedId).catch(() => null)
        : null;
      rawHospital = unwrapHospitalEntity(lateHospRes, resolvedId);
      if (!rawHospital) {
        const [lateSettingsRes, lateSysRes] = await Promise.all([
          hospitalSettings ? Promise.resolve(null) : getHospitalSettingsApi(resolvedId).catch(() => null),
          systemConfig ? Promise.resolve(null) : getSystemConfigApi(resolvedId).catch(() => null),
        ]);
        hospitalSettings = hospitalSettings ?? unwrapHospitalEntity(lateSettingsRes, resolvedId);
        systemConfig = unwrapHospitalEntity(lateSysRes, resolvedId) ?? systemConfig;
      }
    }

    if (!resolvedId && rawHospital) {
      resolvedId = cleanText(rawHospital.id ?? rawHospital.hospital_id);
    }
    if (!resolvedId && hospitalSettings) {
      resolvedId = cleanText(hospitalSettings.hospital_id);
    }

    const listInlineName = inlineHospitalName || findHospitalNameInClinicalLists(extraLists);

    const hospital = normalizeRegisteredHospitalRecord(
      rawHospital,
      hospitalSettings,
      systemConfig,
      resolvedId,
      listInlineName
    );
    syncPatientHospitalStorage(hospital);
    return hospital;
  };

  const tentativePid = parseStrictNumericId(verifiedRaw?.id ?? verifiedRaw?.patient_id);
  const tentativeCode = cleanText(verifiedRaw?.patient_code ?? verifiedRaw?.uhid);

  if (!tentativePid) {
    const [doctorsRes, departmentsRes, notifRes, unreadRes, hospRes, settingsRes, sysRes] =
      await Promise.all([
        doctorsPromise,
        departmentsPromise,
        notificationsPromise,
        unreadCountPromise,
        hospitalLookupPromise,
        hospitalSettingsPromise,
        systemConfigPromise,
      ]);

    const hospital = await finishHospitalResolution(hospRes, settingsRes, sysRes, [
      departmentsRes,
      notifRes,
      dashboardAppointments,
      doctorsRes,
    ]);
    const linkedPatients = ownedRecords
      .filter((r) => Boolean(parseStrictNumericId(r.id ?? r.patient_id)))
      .map((r) => mapRawPatientToLinkedPatient(r, hospital));
    const selectedProfile = verifiedRaw ? mapRawPatientToProfile(verifiedRaw, hospital.id) : null;
    const authAccount: AuthAccountSummary = {
      userId: authUserId,
      fullName:
        cleanText(me.full_name ?? me.name) ||
        cleanText(`${cleanText(me.first_name)} ${cleanText(me.last_name)}`) ||
        selectedProfile?.fullName ||
        'Patient',
      email: authEmail || selectedProfile?.email || '',
      phone: authPhone || selectedProfile?.phone || '',
      role: resolvedRole || 'patient',
    };

    const { doctors, doctorsMap, departments } = buildDoctorsAndDepartments(doctorsRes, departmentsRes, hospital.id);
    const notifications = mapNotifications(notifRes, null);
    const unreadRec = asRecord(unreadRes);
    const unreadData = asRecord(unreadRec?.data);
    const apiUnread = Number(unreadData?.unread_count ?? unreadRec?.unread_count);

    return {
      authAccount,
      hospitals: [hospital],
      linkedPatients,
      patient: selectedProfile,
      latestVital: null,
      vitals: [],
      appointments: dashboardAppointments.length
        ? mapAppointments(dashboardAppointments, 0, '', true, doctorsMap, hospital)
        : [],
      records: [],
      labReports: [],
      prescriptions: [],
      notifications,
      unreadCount: Number.isFinite(apiUnread) ? apiUnread : notifications.filter((n) => !n.read).length,
      bills: [],
      documents: [],
      discharges: [],
      familyCount: 0,
      doctors,
      departments,
      syncedAt: new Date().toISOString(),
    };
  }

  const pid = tentativePid;
  const pCode = tentativeCode;

  const [
    doctorsRes,
    departmentsRes,
    vitalsRes,
    patientApptsRes,
    prescriptionsRes,
    labOrdersRes,
    labReportsRes,
    patientClinicalRecordsRes,
    clinicalRecordsRes,
    medicalRecordsRes,
    patientHistoryRes,
    documentsRes,
    billsRes,
    familyRes,
    activeDischargesRes,
    finalBillsRes,
    notifRes,
    unreadRes,
    hospRes,
    settingsRes,
    sysRes,
  ] = await Promise.allSettled([
    doctorsPromise,
    departmentsPromise,
    listPatientVitalsApi(pid, { page: 1, size: 20 }),
    getPatientAppointmentsApi(pid),
    listPrescriptionsApi({ patient_id: pid, page: 1, size: 20 }),
    listLabOrdersApi({ patient_id: pid, page: 1, size: 20 }),
    listLabReportsApi({ page: 1, size: 20 }),
    listPatientClinicalRecordsApi(pid, { page: 1, size: 20 }),
    listClinicalRecordsApi({ patient_id: pid, page: 1, size: 20 }),
    listMedicalRecordsApi({ page: 1, size: 20 }),
    getPatientHistoryApi(pid),
    listPatientDocumentsApi(pid),
    listBillsApi({ patient_id: pid, page: 1, size: 20 }),
    listFamilyMembersApi(pid),
    getActiveDischargesApi(),
    getFinalBillsApi({ skip: 0, limit: 50, patient_id: pid }),
    notificationsPromise,
    unreadCountPromise,
    hospitalLookupPromise,
    hospitalSettingsPromise,
    systemConfigPromise,
  ]);

  const patientScopedAppts =
    patientApptsRes.status === 'fulfilled' ? extractListItems(patientApptsRes.value) : [];
  let rawAppointments = mergeAppointmentRecords(dashboardAppointments, patientScopedAppts);
  let apptsFromListFallback = false;
  if (rawAppointments.length === 0) {
    try {
      const fallbackAppts = await listAppointmentsApi({ patient_id: pid, page: 1, size: 20 });
      rawAppointments = extractListItems(fallbackAppts);
      apptsFromListFallback = true;
    } catch {
      rawAppointments = [];
    }
  }

  const hospital = await finishHospitalResolution(
    hospRes.status === 'fulfilled' ? hospRes.value : null,
    settingsRes.status === 'fulfilled' ? settingsRes.value : null,
    sysRes.status === 'fulfilled' ? sysRes.value : null,
    [
      departmentsRes.status === 'fulfilled' ? departmentsRes.value : null,
      notifRes.status === 'fulfilled' ? notifRes.value : null,
      rawAppointments,
      doctorsRes.status === 'fulfilled' ? doctorsRes.value : null,
      billsRes.status === 'fulfilled' ? billsRes.value : null,
      prescriptionsRes.status === 'fulfilled' ? prescriptionsRes.value : null,
    ]
  );

  const linkedPatients = ownedRecords
    .filter((r) => Boolean(parseStrictNumericId(r.id ?? r.patient_id)))
    .map((r) => mapRawPatientToLinkedPatient(r, hospital));
  const selectedProfile = verifiedRaw ? mapRawPatientToProfile(verifiedRaw, hospital.id) : null;
  const authAccount: AuthAccountSummary = {
    userId: authUserId,
    fullName:
      cleanText(me.full_name ?? me.name) ||
      cleanText(`${cleanText(me.first_name)} ${cleanText(me.last_name)}`) ||
      selectedProfile?.fullName ||
      'Patient',
    email: authEmail || selectedProfile?.email || '',
    phone: authPhone || selectedProfile?.phone || '',
    role: resolvedRole || 'patient',
  };

  const { doctors, doctorsMap, departments } = buildDoctorsAndDepartments(
    doctorsRes.status === 'fulfilled' ? doctorsRes.value : null,
    departmentsRes.status === 'fulfilled' ? departmentsRes.value : null,
    hospital.id
  );

  const vitals = vitalsRes.status === 'fulfilled' ? mapPatientVitals(vitalsRes.value, pid, pCode) : [];
  const notifications =
    notifRes.status === 'fulfilled' ? mapNotifications(notifRes.value, pid) : [];
  const unreadRec = unreadRes.status === 'fulfilled' ? asRecord(unreadRes.value) : null;
  const unreadData = asRecord(unreadRec?.data);
  const apiUnread = Number(unreadData?.unread_count ?? unreadRec?.unread_count);

  const prescriptions =
    prescriptionsRes.status === 'fulfilled'
      ? mapPrescriptions(prescriptionsRes.value, pid, pCode, doctorsMap, hospital.id)
      : [];

  const currentMeds = prescriptions
    .slice(0, 2)
    .flatMap((rx) => rx.medicines.map((m) => m.medicine))
    .filter(Boolean)
    .slice(0, 4)
    .join(', ');

  const mergedMedicalRecords = mergeClinicalRecordItems(
    patientClinicalRecordsRes.status === 'fulfilled' ? patientClinicalRecordsRes.value : null,
    clinicalRecordsRes.status === 'fulfilled' ? clinicalRecordsRes.value : null,
    medicalRecordsRes.status === 'fulfilled' ? medicalRecordsRes.value : null
  );

  return {
    authAccount,
    hospitals: [hospital],
    linkedPatients,
    patient: selectedProfile
      ? {
          ...selectedProfile,
          currentMedications: currentMeds,
        }
      : null,
    latestVital: vitals[0] ?? null,
    vitals,
    appointments: mapAppointments(
      rawAppointments,
      pid,
      pCode,
      !apptsFromListFallback,
      doctorsMap,
      hospital
    ),
    records: mapMedicalRecords(
      mergedMedicalRecords,
      patientHistoryRes.status === 'fulfilled' ? patientHistoryRes.value : null,
      pid,
      pCode,
      doctorsMap,
      hospital.id
    ),
    labReports: mapLabReports(
      labOrdersRes.status === 'fulfilled' ? labOrdersRes.value : null,
      labReportsRes.status === 'fulfilled' ? labReportsRes.value : null,
      pid,
      pCode,
      doctorsMap,
      hospital.id
    ),
    prescriptions,
    notifications,
    unreadCount: Number.isFinite(apiUnread) ? apiUnread : notifications.filter((n) => !n.read).length,
    bills: billsRes.status === 'fulfilled' ? mapBills(billsRes.value, pid, pCode, doctorsMap) : [],
    documents: documentsRes.status === 'fulfilled' ? mapDocuments(documentsRes.value) : [],
    discharges: mapDischarges(
      activeDischargesRes.status === 'fulfilled' ? activeDischargesRes.value : null,
      finalBillsRes.status === 'fulfilled' ? finalBillsRes.value : null,
      pid,
      pCode,
      doctorsMap
    ),
    familyCount: familyRes.status === 'fulfilled' ? extractListItems(familyRes.value).length : 0,
    doctors,
    departments,
    syncedAt: new Date().toISOString(),
  };
}
