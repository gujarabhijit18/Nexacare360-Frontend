import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Droplets,
  FileText,
  FlaskConical,
  FolderOpen,
  HeartPulse,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Pill,
  Receipt,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Thermometer,
  User,
  Users,
  Wind,
} from 'lucide-react';
import {
  clearApiCache,
  clearApiTokens,
  extractPatientRecord,
  getApiAccessToken,
  getApiErrorMessage,
  getMeApi,
  getPatientAppointmentsApi,
  getPatientByIdApi,
  getPatientHistoryApi,
  getUnreadNotificationCountApi,
  hasApiAccessToken,
  isJwtTokenExpired,
  listAppointmentsApi,
  listBillsApi,
  listDoctorsApi,
  listFamilyMembersApi,
  listLabOrdersApi,
  listLabReportsApi,
  listMedicalRecordsApi,
  listNotificationsApi,
  listPatientDocumentsApi,
  listPatientsApi,
  listPatientVitalsApi,
  listPrescriptionsApi,
  listPublicDoctorsApi,
  markNotificationReadApi,
  resolveUploadFileUrl,
} from '@/api/api';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Button } from '@/components/ui/button';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
  EmptyDataState,
  InlineRefreshing,
  QueryErrorState,
  useApiQuery,
} from '@/shared/performance';
import { PatientPageHeader, SkeletonCard, StatusBadge } from '../components';
import { usePatientPortal } from '../context/PatientPortalContext';
import { normalizePatientStatusBadge } from '../services/patientPortalApi';
import { patientCard, patientCardHover, patientSectionHeader } from '../styles';

type ApiRecord = Record<string, unknown>;

type DoctorLookup = {
  id: string;
  name: string;
  department: string;
  specialization: string;
};

type VerifiedPatientProfile = {
  id: number | null;
  patientCode: string;
  fullName: string;
  initials: string;
  gender: string;
  dob: string;
  age: number | null;
  bloodGroup: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelationship: string;
  allergies: string;
  chronicDiseases: string;
  diagnosis: string;
  medicalHistory: string;
  bloodPressure: string;
  weight: string;
  insuranceProvider: string;
  insuranceNumber: string;
  status: string;
  conditionStatus: string;
  bedLabel: string;
  photoUrl: string;
};

type DashboardVital = {
  id: string;
  bloodPressure: string;
  pulseRate: string;
  temperature: string;
  oxygenSaturation: string;
  recordedAt: string;
  notes: string;
};

type DashboardAppointment = {
  id: string;
  appointmentNumber: string;
  doctorName: string;
  department: string;
  date: string;
  time: string;
  status: string;
  consultationType: string;
  tokenNumber: string;
  symptoms: string;
  notes: string;
  sortTimestamp: number;
};

type DashboardPrescription = {
  id: string;
  code: string;
  doctorName: string;
  department: string;
  date: string;
  status: string;
  instructions: string;
  medicines: Array<{
    name: string;
    dosage: string;
    frequency: string;
    duration: string;
  }>;
};

type DashboardLabItem = {
  id: string;
  code: string;
  testName: string;
  doctorName: string;
  date: string;
  status: string;
  priority: string;
  summary: string;
  isCompleted: boolean;
};

type DashboardMedicalRecord = {
  id: string;
  code: string;
  title: string;
  diagnosis: string;
  doctorName: string;
  visitDate: string;
  notes: string;
  symptoms: string;
  reportType: string;
};

type DashboardNotification = {
  id: string;
  numericId: number | null;
  category: string;
  priority: string;
  title: string;
  description: string;
  date: string;
  read: boolean;
};

type DashboardBillingSummary = {
  totalBilled: number;
  totalPaid: number;
  outstandingDue: number;
  totalBills: number;
  pendingCount: number;
};

type DashboardDocumentSummary = {
  totalDocuments: number;
  latestName: string;
  latestType: string;
  latestDate: string;
};

type AuthAccountSummary = {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
};

type PatientDashboardPayload = {
  patient: VerifiedPatientProfile | null;
  authAccount: AuthAccountSummary;
  latestVital: DashboardVital | null;
  appointments: DashboardAppointment[];
  prescriptions: DashboardPrescription[];
  labItems: DashboardLabItem[];
  records: DashboardMedicalRecord[];
  notifications: DashboardNotification[];
  unreadCount: number;
  familyCount: number;
  billing: DashboardBillingSummary;
  documents: DashboardDocumentSummary;
  syncedAt: string;
};

type SecurityErrorKind = 'UNAUTHENTICATED' | 'FORBIDDEN_ROLE' | 'OWNERSHIP_MISMATCH';

class DashboardSecurityError extends Error {
  kind: SecurityErrorKind;

  constructor(kind: SecurityErrorKind, message: string) {
    super(message);
    this.name = 'DashboardSecurityError';
    this.kind = kind;
  }
}

const PLACEHOLDER_TOKENS = new Set(['', '-', '--', 'null', 'undefined', 'string', 'n/a', 'na', 'none']);

function asRecord(val: unknown): ApiRecord | null {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as ApiRecord) : null;
}

function cleanText(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value).trim();
  return PLACEHOLDER_TOKENS.has(str.toLowerCase()) ? '' : str;
}

function normalizeRoleToken(role: unknown): string {
  return cleanText(role).toLowerCase().replace(/[\s_-]+/g, '');
}

function normalizePhoneDigits(value: unknown): string {
  const digits = cleanText(value).replace(/\D/g, '');
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function parseStrictNumericId(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  const str = cleanText(value);
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function decodeJwtPayload(token: string): ApiRecord | null {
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

function sanitizeImageUrl(raw: unknown): string {
  const str = cleanText(raw);
  if (!str) return '';
  const resolved = resolveUploadFileUrl(str);
  if (!resolved) return '';
  return /^(https?:\/\/|blob:|\/|data:image\/(?:png|jpeg|jpg|webp|gif);base64,)/i.test(resolved)
    ? resolved
    : '';
}

function extractListItems(res: unknown): ApiRecord[] {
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

function calcAgeFromDob(dob?: string | null): number | null {
  const cleanDob = cleanText(dob);
  if (!cleanDob) return null;
  const birth = new Date(cleanDob);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const monthDiff = now.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

function formatDisplayDate(value?: string | null): string {
  const clean = cleanText(value);
  if (!clean) return '—';
  const parsed = new Date(clean);
  if (Number.isNaN(parsed.getTime())) return clean;
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDisplayDateTime(value?: string | null): string {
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

function formatCurrencyINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

function getInitials(name: string): string {
  const parts = cleanText(name).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

function formatDoctorDisplay(rawName: unknown): string {
  const name = cleanText(rawName);
  if (!name || /^doctor\s*#/i.test(name)) return '';
  return /^dr\.?\s/i.test(name) ? name : `Dr. ${name}`;
}

function resolveDoctorInfo(
  item: ApiRecord,
  doctorsMap: Map<string, DoctorLookup>
): { name: string; department: string } {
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
    mappedDoc?.department ||
    mappedDoc?.specialization ||
    'General Medicine';

  return { name: resolvedName, department: resolvedDept };
}

function normalizeStatusLabel(rawStatus: unknown, fallback = 'Pending'): string {
  const norm = cleanText(rawStatus).toLowerCase().replace(/[\s-]+/g, '_');
  if (!norm) return fallback;
  if (['completed', 'complete', 'approved', 'delivered', 'verified', 'dispensed', 'paid', 'active'].includes(norm)) {
    return 'Completed';
  }
  if (['cancelled', 'canceled', 'rejected', 'inactive'].includes(norm)) return 'Cancelled';
  if (['today', 'checked_in', 'in_consultation'].includes(norm)) return 'Today';
  if (['upcoming', 'scheduled', 'confirmed', 'booked'].includes(norm)) return 'Upcoming';
  if (['pending', 'ordered', 'in_progress', 'inprogress', 'processing', 'sample_collected', 'pending_approval'].includes(norm)) {
    return 'Pending';
  }
  return cleanText(rawStatus) || fallback;
}

function belongsToVerifiedPatient(
  item: ApiRecord,
  verifiedPatientId: number,
  patientCode: string,
  allowUnscopedEndpoint = false
): boolean {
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

function normalizePatientProfile(raw: ApiRecord | null): VerifiedPatientProfile | null {
  if (!raw) return null;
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
  const rawAge = typeof raw.age === 'number' && raw.age > 0 ? raw.age : null;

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

  return {
    id: numericId,
    patientCode: cleanText(raw.patient_code ?? raw.uhid) || (numericId ? `PAT-${numericId}` : '—'),
    fullName,
    initials: getInitials(fullName),
    gender: cleanText(raw.gender) || '—',
    dob,
    age: computedAge ?? rawAge,
    bloodGroup: cleanText(raw.blood_group ?? raw.bloodGroup) || '—',
    phone: cleanText(raw.phone),
    email: cleanText(raw.email),
    address: cleanText(raw.address),
    city: cleanText(raw.city),
    state: cleanText(raw.state),
    emergencyContactName: cleanText(raw.emergency_contact_name),
    emergencyContactPhone: cleanText(raw.emergency_contact_number ?? raw.emergency_contact_phone),
    emergencyContactRelationship: cleanText(raw.emergency_contact_relationship) || 'Emergency Contact',
    allergies: cleanText(raw.allergies),
    chronicDiseases: cleanText(raw.chronic_disease ?? raw.chronic_diseases),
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
  };
}

function isAuthStatusError(err: unknown): boolean {
  const rec = asRecord(err);
  if (!rec) return false;
  const resp = asRecord(rec.response);
  return Number(rec.status ?? resp?.status) === 401;
}

function normalizeNotification(raw: ApiRecord, idx: number): DashboardNotification {
  return {
    id: cleanText(raw.id) || `notif-${idx}`,
    numericId: parseStrictNumericId(raw.id),
    category: cleanText(raw.category ?? raw.notification_type) || 'General',
    priority: cleanText(raw.priority) || 'normal',
    title: cleanText(raw.title) || 'Health Alert',
    description: cleanText(raw.message ?? raw.description),
    date: cleanText(raw.created_at ?? raw.date),
    read: Boolean(raw.is_read ?? raw.read),
  };
}

function buildDoctorsMap(res: unknown): Map<string, DoctorLookup> {
  const map = new Map<string, DoctorLookup>();
  for (const d of extractListItems(res)) {
    const id = cleanText(d.id);
    if (!id) continue;
    const name =
      cleanText(`${cleanText(d.first_name)} ${cleanText(d.last_name)}`) ||
      cleanText(d.name ?? d.full_name);
    map.set(id, {
      id,
      name,
      department: cleanText(d.department ?? d.specialty),
      specialization: cleanText(d.specialization ?? d.specialty),
    });
  }
  return map;
}

function mapPatientVitals(res: unknown, patientId: number, patientCode: string): DashboardVital[] {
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

function mapPatientAppointments(
  rawList: ApiRecord[],
  patientId: number,
  patientCode: string,
  allowUnscoped: boolean,
  doctorsMap: Map<string, DoctorLookup>
): DashboardAppointment[] {
  return rawList
    .filter((a) => belongsToVerifiedPatient(a, patientId, patientCode, allowUnscoped))
    .map((a, idx) => {
      const { name: doctorName, department } = resolveDoctorInfo(a, doctorsMap);
      const rawDate = cleanText(a.appointment_date ?? a.date ?? a.created_at);
      const dateOnly = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate;
      const rawTime = cleanText(a.appointment_time ?? a.start_time ?? a.time);
      const timeLabel = rawTime ? rawTime.slice(0, 5) : '—';
      const sortTimestamp = new Date(`${dateOnly}T${rawTime || '00:00'}`).getTime() || 0;
      return {
        id: cleanText(a.id) || `apt-${idx}`,
        appointmentNumber: cleanText(a.appointment_number) || `APT-${cleanText(a.id) || idx + 1}`,
        doctorName,
        department,
        date: dateOnly,
        time: timeLabel,
        status: normalizeStatusLabel(a.appointment_status ?? a.status, 'Upcoming'),
        consultationType: cleanText(a.consultation_type ?? a.appointment_type) || 'In-Person',
        tokenNumber: cleanText(a.token_number),
        symptoms: cleanText(a.symptoms),
        notes: cleanText(a.notes),
        sortTimestamp,
      };
    })
    .sort((a, b) => b.sortTimestamp - a.sortTimestamp);
}

function mapPatientPrescriptions(
  res: unknown,
  patientId: number,
  patientCode: string,
  doctorsMap: Map<string, DoctorLookup>
): DashboardPrescription[] {
  return extractListItems(res)
    .filter((p) => belongsToVerifiedPatient(p, patientId, patientCode, false))
    .map((p, idx) => {
      const { name: doctorName, department } = resolveDoctorInfo(p, doctorsMap);
      const rawItems = Array.isArray(p.items) ? p.items : [];
      const medicines = rawItems
        .map(asRecord)
        .filter((item): item is ApiRecord => Boolean(item))
        .map((item) => ({
          name:
            cleanText(item.medicine_name ?? item.name) ||
            (item.medicine_id ? `Medicine #${item.medicine_id}` : 'Medication'),
          dosage: cleanText(item.dosage) || 'As directed',
          frequency: cleanText(item.frequency),
          duration: item.duration_days ? `${item.duration_days} days` : cleanText(item.duration),
        }));
      return {
        id: cleanText(p.id) || `rx-${idx}`,
        code: cleanText(p.prescription_number) || `RX-${cleanText(p.id) || idx + 1}`,
        doctorName,
        department,
        date: cleanText(p.created_at ?? p.date),
        status: normalizeStatusLabel(p.status ?? p.prescription_status, 'Completed'),
        instructions: cleanText(p.instructions),
        medicines,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function mapPatientLabs(
  ordersRes: unknown,
  reportsRes: unknown,
  patientId: number,
  patientCode: string,
  doctorsMap: Map<string, DoctorLookup>
): DashboardLabItem[] {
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
  const labItems: DashboardLabItem[] = [];

  for (const [idx, rep] of rawReports.entries()) {
    const nestedOrder = asRecord(rep.test_order);
    const orderId = parseStrictNumericId(rep.test_order_id ?? nestedOrder?.id);
    if (orderId) reportedOrderIds.add(orderId);
    const linkedOrder = (orderId ? ordersById.get(orderId) : undefined) ?? nestedOrder;
    const linkedLabTest = asRecord(linkedOrder?.lab_test);
    const { name: doctorName } = resolveDoctorInfo({ ...linkedOrder, ...rep }, doctorsMap);
    const status = normalizeStatusLabel(rep.status, 'Completed');
    const isCompleted = status === 'Completed';
    labItems.push({
      id: `rpt-${cleanText(rep.id) || idx}`,
      code: cleanText(rep.report_number) || `RPT-${cleanText(rep.id) || idx + 1}`,
      testName:
        cleanText(rep.test_name ?? rep.lab_test_name) ||
        cleanText(linkedLabTest?.test_name ?? linkedOrder?.test_name) ||
        cleanText(rep.summary) ||
        `Lab Report #${cleanText(rep.id) || idx + 1}`,
      doctorName,
      date: cleanText(rep.generated_at ?? rep.created_at ?? linkedOrder?.ordered_at),
      status,
      priority: cleanText(linkedOrder?.priority ?? rep.priority) || 'Normal',
      summary: cleanText(rep.summary ?? rep.remarks) || (isCompleted ? 'Report ready' : 'Processing'),
      isCompleted,
    });
  }

  for (const [idx, order] of rawOrders.entries()) {
    const oid = parseStrictNumericId(order.id);
    if (oid && reportedOrderIds.has(oid)) continue;
    const nestedTest = asRecord(order.lab_test);
    const { name: doctorName } = resolveDoctorInfo(order, doctorsMap);
    const status = normalizeStatusLabel(order.status, 'Pending');
    const isCompleted = status === 'Completed';
    labItems.push({
      id: `ord-${cleanText(order.id) || idx}`,
      code: cleanText(order.order_number) || `ORD-${cleanText(order.id) || idx + 1}`,
      testName:
        cleanText(nestedTest?.test_name ?? order.test_name ?? order.lab_test_name) ||
        `Lab Order #${cleanText(order.id) || idx + 1}`,
      doctorName,
      date: cleanText(order.completed_at ?? order.ordered_at ?? order.created_at),
      status,
      priority: cleanText(order.priority) || 'Normal',
      summary: cleanText(order.notes) || (isCompleted ? 'Completed' : 'Awaiting result'),
      isCompleted,
    });
  }

  return labItems.sort((a, b) => b.date.localeCompare(a.date));
}

function mapPatientRecords(
  recordsRes: unknown,
  historyRes: unknown,
  patientId: number,
  patientCode: string,
  doctorsMap: Map<string, DoctorLookup>
): DashboardMedicalRecord[] {
  const rawRecords = extractListItems(recordsRes).filter((r) =>
    belongsToVerifiedPatient(r, patientId, patientCode, false)
  );
  const rawHistory = extractListItems(historyRes).filter((h) =>
    belongsToVerifiedPatient(h, patientId, patientCode, true)
  );

  return [
    ...rawRecords.map((r, idx) => {
      const { name: doctorName } = resolveDoctorInfo(r, doctorsMap);
      return {
        id: `rec-${cleanText(r.id) || idx}`,
        code: `REC-${cleanText(r.id) || idx + 1}`,
        title: cleanText(r.report_title) || cleanText(r.diagnosis) || 'Clinical Record',
        diagnosis: cleanText(r.diagnosis) || cleanText(r.report_title) || 'Consultation Record',
        doctorName,
        visitDate: cleanText(r.created_at ?? r.visit_date),
        notes: cleanText(r.notes),
        symptoms: cleanText(r.symptoms),
        reportType: cleanText(r.report_type) || 'Medical Record',
      };
    }),
    ...rawHistory.map((h, idx) => {
      const { name: doctorName } = resolveDoctorInfo(h, doctorsMap);
      return {
        id: `hist-${cleanText(h.id) || idx}`,
        code: `VIS-${cleanText(h.id) || idx + 1}`,
        title: cleanText(h.diagnosis) || 'Visit Summary',
        diagnosis: cleanText(h.diagnosis) || 'Clinical Visit',
        doctorName,
        visitDate: cleanText(h.visit_date ?? h.date ?? h.created_at),
        notes: cleanText(h.notes ?? h.prescription),
        symptoms: '',
        reportType: 'Visit History',
      };
    }),
  ].sort((a, b) => b.visitDate.localeCompare(a.visitDate));
}

function mapBillingSummary(
  billsRes: unknown,
  patientId: number,
  patientCode: string
): DashboardBillingSummary {
  const rawBills = extractListItems(billsRes).filter((b) =>
    belongsToVerifiedPatient(b, patientId, patientCode, false)
  );
  let totalBilled = 0;
  let totalPaid = 0;
  let pendingCount = 0;

  for (const bill of rawBills) {
    const amt = Number(bill.total_amount ?? bill.totalAmount ?? bill.amount ?? 0);
    const paid = Number(bill.paid_amount ?? bill.paidAmount ?? 0);
    if (Number.isFinite(amt)) totalBilled += amt;
    if (Number.isFinite(paid)) totalPaid += paid;
    const statusNorm = cleanText(bill.payment_status ?? bill.status).toLowerCase();
    if (statusNorm !== 'paid' && amt > paid) {
      pendingCount += 1;
    }
  }

  return {
    totalBilled,
    totalPaid,
    outstandingDue: Math.max(0, totalBilled - totalPaid),
    totalBills: rawBills.length,
    pendingCount,
  };
}

async function resolveVerifiedPatientForUser(
  me: ApiRecord,
  jwtPayload: ApiRecord | null,
  selectedPatientId: string | null,
  loggedInIdentifier: string
): Promise<{
  patient: VerifiedPatientProfile | null;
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
  const searchQuery = authPhone || authEmail || cleanText(loggedInIdentifier);

  const [reqRes, mePatRes, searchRes] = await Promise.allSettled([
    requestedPatientId ? getPatientByIdApi(requestedPatientId) : Promise.resolve(null),
    mePatientId && mePatientId !== requestedPatientId
      ? getPatientByIdApi(mePatientId)
      : Promise.resolve(null),
    searchQuery ? listPatientsApi({ search: searchQuery, page: 1, size: 50 }) : Promise.resolve(null),
  ]);

  if (reqRes.status === 'rejected' && isAuthStatusError(reqRes.reason)) {
    throw new DashboardSecurityError(
      'UNAUTHENTICATED',
      'Your authorization token is no longer valid. Please sign in again.'
    );
  }

  const candidateRecords: ApiRecord[] = [];
  const collectCandidate = (raw: unknown) => {
    const rec = asRecord(extractPatientRecord(raw) ?? raw);
    if (rec) candidateRecords.push(rec);
  };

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

  const hasOwnershipSignals = Boolean(authEmail || authPhone || mePatientId || authUserId);
  const isDirectlyOwned = (raw: ApiRecord): boolean => {
    const pid = parseStrictNumericId(raw.id ?? raw.patient_id);
    if (mePatientId && pid === mePatientId) return true;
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

  let verifiedRaw: ApiRecord | null = null;
  if (requestedPatientId && uniqueById.has(requestedPatientId)) {
    const reqRecord = uniqueById.get(requestedPatientId) ?? null;
    if (reqRecord && !isOwnedOrLinkedFamily(reqRecord)) {
      throw new DashboardSecurityError(
        'OWNERSHIP_MISMATCH',
        'Security alert: The selected patient profile does not match your authenticated account.'
      );
    }
    verifiedRaw = reqRecord;
  } else if (mePatientId && uniqueById.has(mePatientId)) {
    verifiedRaw = uniqueById.get(mePatientId) ?? null;
  } else {
    for (const raw of uniqueById.values()) {
      if (isOwnedOrLinkedFamily(raw)) {
        verifiedRaw = raw;
        break;
      }
    }
  }

  return {
    patient: normalizePatientProfile(verifiedRaw),
    authEmail,
    authPhone,
    authUserId,
  };
}

/**
 * Verifies the active JWT + `/auth/me` patient identity and loads all dashboard sections from APIs.
 */
async function fetchAuthenticatedPatientDashboard(
  selectedPatientId: string | null,
  loggedInIdentifier: string
): Promise<PatientDashboardPayload> {
  const token = getApiAccessToken();
  if (!token || isJwtTokenExpired(token)) {
    throw new DashboardSecurityError(
      'UNAUTHENTICATED',
      'Your secure session is missing or has expired. Please sign in again.'
    );
  }

  const jwtPayload = decodeJwtPayload(token);
  const jwtRole = normalizeRoleToken(
    jwtPayload?.role_name ?? jwtPayload?.role ?? jwtPayload?.user_type
  );
  if (jwtRole && jwtRole !== 'patient') {
    throw new DashboardSecurityError(
      'FORBIDDEN_ROLE',
      'Access denied. Only authenticated patient accounts may view the Patient Dashboard.'
    );
  }

  let meRes: unknown;
  try {
    meRes = await getMeApi(token);
  } catch (err) {
    if (isAuthStatusError(err)) {
      throw new DashboardSecurityError(
        'UNAUTHENTICATED',
        'Session verification failed. Please sign in again.'
      );
    }
    throw err;
  }

  const meResRec = asRecord(meRes);
  const me = asRecord(meResRec?.data) ?? meResRec;
  if (!me) {
    throw new DashboardSecurityError(
      'UNAUTHENTICATED',
      'Unable to verify your account identity from the server.'
    );
  }

  const resolvedRole = normalizeRoleToken(me.role_name ?? me.role ?? me.user_type ?? jwtRole);
  if (resolvedRole && resolvedRole !== 'patient') {
    throw new DashboardSecurityError(
      'FORBIDDEN_ROLE',
      'Access denied. Staff or organization accounts cannot access the Patient Portal.'
    );
  }

  const { patient: verifiedPatient, authEmail, authPhone, authUserId } =
    await resolveVerifiedPatientForUser(me, jwtPayload, selectedPatientId, loggedInIdentifier);

  const notificationsPromise = listNotificationsApi({ page: 1, limit: 20 }).catch(() => null);
  const unreadCountPromise = getUnreadNotificationCountApi().catch(() => null);

  if (!verifiedPatient?.id) {
    const [notifRes, unreadRes] = await Promise.all([notificationsPromise, unreadCountPromise]);
    const notifItems = extractListItems(notifRes).map(normalizeNotification);
    const unreadRec = asRecord(unreadRes);
    const unreadData = asRecord(unreadRec?.data);
    const apiUnread = Number(unreadData?.unread_count ?? unreadRec?.unread_count);
    return {
      patient: verifiedPatient,
      authAccount: {
        userId: authUserId,
        fullName:
          cleanText(me.full_name ?? me.name) ||
          cleanText(`${cleanText(me.first_name)} ${cleanText(me.last_name)}`) ||
          'Patient',
        email: authEmail,
        phone: authPhone,
        role: resolvedRole || 'patient',
      },
      latestVital: null,
      appointments: [],
      prescriptions: [],
      labItems: [],
      records: [],
      notifications: notifItems,
      unreadCount: Number.isFinite(apiUnread)
        ? apiUnread
        : notifItems.filter((n) => !n.read).length,
      familyCount: 0,
      billing: { totalBilled: 0, totalPaid: 0, outstandingDue: 0, totalBills: 0, pendingCount: 0 },
      documents: { totalDocuments: 0, latestName: '', latestType: '', latestDate: '' },
      syncedAt: new Date().toISOString(),
    };
  }

  const pid = verifiedPatient.id;
  const pCode = verifiedPatient.patientCode;
  const doctorsPromise = listDoctorsApi({ page: 1, size: 200 }).catch(() =>
    listPublicDoctorsApi().catch(() => null)
  );

  const [
    doctorsRes,
    vitalsRes,
    patientApptsRes,
    prescriptionsRes,
    labOrdersRes,
    labReportsRes,
    medicalRecordsRes,
    patientHistoryRes,
    documentsRes,
    billsRes,
    familyRes,
    notifRes,
    unreadRes,
  ] = await Promise.allSettled([
    doctorsPromise,
    listPatientVitalsApi(pid, { page: 1, size: 10 }),
    getPatientAppointmentsApi(pid),
    listPrescriptionsApi({ patient_id: pid, page: 1, size: 50 }),
    listLabOrdersApi({ patient_id: pid, page: 1, size: 100 }),
    listLabReportsApi({ page: 1, size: 100 }),
    listMedicalRecordsApi({ page: 1, size: 100 }),
    getPatientHistoryApi(pid),
    listPatientDocumentsApi(pid),
    listBillsApi({ patient_id: pid, page: 1, size: 50 }),
    listFamilyMembersApi(pid),
    notificationsPromise,
    unreadCountPromise,
  ]);

  const doctorsMap =
    doctorsRes.status === 'fulfilled' ? buildDoctorsMap(doctorsRes.value) : new Map<string, DoctorLookup>();

  let rawAppointments =
    patientApptsRes.status === 'fulfilled' ? extractListItems(patientApptsRes.value) : [];
  let apptsFromFallback = false;
  if (rawAppointments.length === 0) {
    try {
      const fallbackAppts = await listAppointmentsApi({ patient_id: pid, page: 1, size: 50 });
      rawAppointments = extractListItems(fallbackAppts);
      apptsFromFallback = true;
    } catch {
      rawAppointments = [];
    }
  }

  const rawDocs = documentsRes.status === 'fulfilled' ? extractListItems(documentsRes.value) : [];
  const latestDoc = rawDocs[0];
  const notifications =
    notifRes.status === 'fulfilled'
      ? extractListItems(notifRes.value).map(normalizeNotification)
      : [];
  const unreadRec = unreadRes.status === 'fulfilled' ? asRecord(unreadRes.value) : null;
  const unreadData = asRecord(unreadRec?.data);
  const apiUnread = Number(unreadData?.unread_count ?? unreadRec?.unread_count);

  return {
    patient: verifiedPatient,
    authAccount: {
      userId: authUserId,
      fullName: cleanText(me.full_name ?? me.name) || verifiedPatient.fullName,
      email: authEmail || verifiedPatient.email,
      phone: authPhone || verifiedPatient.phone,
      role: resolvedRole || 'patient',
    },
    latestVital:
      (vitalsRes.status === 'fulfilled' ? mapPatientVitals(vitalsRes.value, pid, pCode)[0] : undefined) ??
      null,
    appointments: mapPatientAppointments(
      rawAppointments,
      pid,
      pCode,
      !apptsFromFallback,
      doctorsMap
    ),
    prescriptions:
      prescriptionsRes.status === 'fulfilled'
        ? mapPatientPrescriptions(prescriptionsRes.value, pid, pCode, doctorsMap)
        : [],
    labItems: mapPatientLabs(
      labOrdersRes.status === 'fulfilled' ? labOrdersRes.value : null,
      labReportsRes.status === 'fulfilled' ? labReportsRes.value : null,
      pid,
      pCode,
      doctorsMap
    ),
    records: mapPatientRecords(
      medicalRecordsRes.status === 'fulfilled' ? medicalRecordsRes.value : null,
      patientHistoryRes.status === 'fulfilled' ? patientHistoryRes.value : null,
      pid,
      pCode,
      doctorsMap
    ),
    notifications,
    unreadCount: Number.isFinite(apiUnread)
      ? apiUnread
      : notifications.filter((n) => !n.read).length,
    familyCount: familyRes.status === 'fulfilled' ? extractListItems(familyRes.value).length : 0,
    billing:
      billsRes.status === 'fulfilled'
        ? mapBillingSummary(billsRes.value, pid, pCode)
        : { totalBilled: 0, totalPaid: 0, outstandingDue: 0, totalBills: 0, pendingCount: 0 },
    documents: {
      totalDocuments: rawDocs.length,
      latestName: cleanText(latestDoc?.file_name ?? latestDoc?.name),
      latestType: cleanText(latestDoc?.document_type),
      latestDate: cleanText(latestDoc?.uploaded_at ?? latestDoc?.created_at),
    },
    syncedAt: new Date().toISOString(),
  };
}

function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-56 rounded-lg bg-neutral-200 animate-pulse" />
          <div className="h-4 w-72 rounded bg-neutral-200/80 animate-pulse" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-28 rounded-xl bg-neutral-200 animate-pulse" />
          <div className="h-10 w-32 rounded-xl bg-neutral-200 animate-pulse" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`${patientCard} p-5 lg:col-span-4 h-64 animate-pulse bg-white`} />
        <div className={`${patientCard} p-5 lg:col-span-8 h-64 animate-pulse bg-white`} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className={`${patientCard} p-5 h-60 animate-pulse bg-white`} />
        <div className={`${patientCard} p-5 h-60 animate-pulse bg-white`} />
      </div>
    </div>
  );
}

function SecurityBlockedCard({
  icon: Icon,
  iconClass,
  title,
  message,
  children,
}: {
  icon: typeof Lock;
  iconClass: string;
  title: string;
  message: string;
  children: React.ReactNode;
}) {
  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <div className={`${patientCard} p-8 text-center max-w-lg mx-auto my-8`}>
        <div className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${iconClass}`}>
          <Icon size={24} />
        </div>
        <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
        <p className="mt-2 text-sm text-neutral-600">{message}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{children}</div>
      </div>
    </ResponsiveLayout>
  );
}

function PatientIdentityCard({
  patient,
  familyCount,
  onOpenProfile,
}: {
  patient: VerifiedPatientProfile;
  familyCount: number;
  onOpenProfile: () => void;
}) {
  const locationText = [patient.address, patient.city, patient.state].filter(Boolean).join(', ');

  return (
    <section className={`${patientCard} p-5 sm:p-6 lg:col-span-4 flex flex-col justify-between bg-white shadow-xs border-slate-200/90`}>
      <div>
        <div className="flex items-start gap-4">
          {patient.photoUrl ? (
            <img
              src={patient.photoUrl}
              alt={patient.fullName}
              className="h-16 w-16 rounded-2xl object-cover border-2 border-white shadow-md shrink-0"
            />
          ) : (
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white flex items-center justify-center font-extrabold text-xl shrink-0 shadow-md shadow-indigo-600/20">
              {patient.initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge status={normalizePatientStatusBadge(patient.status)} />
              {patient.conditionStatus && (
                <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-900">
                  {patient.conditionStatus}
                </span>
              )}
            </div>
            <h2 className="mt-1 text-lg font-black text-slate-900 tracking-tight truncate">{patient.fullName}</h2>
            <p className="text-xs font-mono font-medium text-slate-600">
              UHID: <span className="text-slate-900 font-extrabold">{patient.patientCode}</span>
              {patient.id ? ` · #${patient.id}` : ''}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Age / Gender</p>
            <p className="font-bold text-slate-900 mt-1">
              {patient.age !== null ? `${patient.age} yrs` : '—'} · {patient.gender}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-800 flex items-center gap-1">
              <Droplets size={11} /> Blood Group
            </p>
            <p className="font-black text-rose-900 mt-1 text-base">{patient.bloodGroup || '—'}</p>
          </div>
        </div>

        <div className="mt-4 space-y-2 text-xs text-slate-700">
          {patient.phone && (
            <div className="flex items-center gap-2 min-w-0">
              <Phone size={13} className="text-indigo-500 shrink-0" />
              <span className="truncate font-semibold text-slate-900">{patient.phone}</span>
            </div>
          )}
          {patient.email && (
            <div className="flex items-center gap-2 min-w-0">
              <Mail size={13} className="text-indigo-500 shrink-0" />
              <span className="truncate text-slate-700 font-medium">{patient.email}</span>
            </div>
          )}
          {locationText && (
            <div className="flex items-start gap-2 min-w-0">
              <MapPin size={13} className="text-indigo-500 shrink-0 mt-0.5" />
              <span className="break-words [overflow-wrap:anywhere] text-slate-700 font-medium">{locationText}</span>
            </div>
          )}
          {patient.bedLabel && (
            <div className="mt-2 rounded-xl border border-indigo-200 bg-indigo-50/90 px-3 py-2 text-[11px] font-bold text-indigo-900">
              Admitted Ward/Bed: {patient.bedLabel}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 text-slate-600 min-w-0">
          <Users size={13} className="text-indigo-600 shrink-0" />
          <span className="truncate font-medium">
            {familyCount
              ? `${familyCount} linked family member${familyCount === 1 ? '' : 's'}`
              : 'Primary patient profile'}
          </span>
        </span>
        <button
          type="button"
          onClick={onOpenProfile}
          className="font-bold text-indigo-600 hover:text-indigo-800 shrink-0 cursor-pointer text-xs"
        >
          View Full Profile →
        </button>
      </div>
    </section>
  );
}

function VitalsAndSnapshotCard({
  patient,
  latestVital,
}: {
  patient: VerifiedPatientProfile;
  latestVital: DashboardVital | null;
}) {
  const bpDisplay =
    latestVital?.bloodPressure && latestVital.bloodPressure !== '—'
      ? latestVital.bloodPressure
      : patient.bloodPressure || '—';

  const vitalsTiles = [
    { label: 'Blood Pressure', value: bpDisplay, icon: HeartPulse, color: 'text-rose-600 bg-rose-50 border-rose-200/90' },
    { label: 'Pulse Rate', value: latestVital?.pulseRate || '—', icon: Activity, color: 'text-indigo-600 bg-indigo-50 border-indigo-200/90' },
    { label: 'Temperature', value: latestVital?.temperature || '—', icon: Thermometer, color: 'text-amber-600 bg-amber-50 border-amber-200/90' },
    {
      label: 'SpO₂ / Weight',
      value:
        latestVital?.oxygenSaturation && latestVital.oxygenSaturation !== '—'
          ? latestVital.oxygenSaturation
          : patient.weight || '—',
      icon: Wind,
      color: 'text-cyan-600 bg-cyan-50 border-cyan-200/90',
    },
  ];

  return (
    <section className={`${patientCard} p-5 sm:p-6 lg:col-span-8 flex flex-col justify-between space-y-5 bg-white shadow-xs border-slate-200/90`}>
      <div>
        <div className={patientSectionHeader + ' mb-3'}>
          <div className="flex items-center gap-2">
            <HeartPulse size={16} className="text-indigo-600" />
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">Latest Vitals & Clinical Snapshot</h3>
          </div>
          <span className="text-[11px] font-semibold text-slate-600">
            {latestVital?.recordedAt ? `Recorded ${formatDisplayDateTime(latestVital.recordedAt)}` : 'From verified EHR chart'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {vitalsTiles.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="rounded-2xl border border-slate-200 bg-white p-3.5 min-w-0 shadow-xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 truncate">{label}</span>
                <span className={`flex h-6 w-6 items-center justify-center rounded-lg border shrink-0 ${color}`}>
                  <Icon size={12} />
                </span>
              </div>
              <p className="mt-2 text-sm sm:text-base font-black text-slate-950 truncate">{value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1">
            <AlertTriangle size={11} className="text-amber-700" /> Allergies
          </p>
          <p className="text-xs sm:text-sm font-bold text-amber-950 mt-1.5 break-words [overflow-wrap:anywhere]">
            {patient.allergies || 'No known allergies on record'}
          </p>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1">
            <Activity size={11} className="text-indigo-700" /> Chronic Conditions
          </p>
          <p className="text-xs sm:text-sm font-bold text-indigo-950 mt-1.5 break-words [overflow-wrap:anywhere]">
            {patient.chronicDiseases || 'None recorded'}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-900 flex items-center gap-1">
            <Stethoscope size={11} className="text-emerald-700" /> Primary Diagnosis / History
          </p>
          <p className="text-xs sm:text-sm font-bold text-emerald-950 mt-1.5 break-words [overflow-wrap:anywhere]">
            {patient.diagnosis || patient.medicalHistory || 'Routine healthcare checkup'}
          </p>
        </div>
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-900 flex items-center gap-1">
            <Shield size={11} className="text-cyan-700" /> Insurance & Emergency
          </p>
          <p className="text-xs sm:text-sm font-bold text-cyan-950 mt-1.5 truncate">
            {patient.insuranceProvider || 'No insurance on file'}
          </p>
          <p className="text-[11px] font-mono font-medium text-cyan-950 mt-0.5 truncate">
            {patient.insuranceNumber
              ? `Policy: ${patient.insuranceNumber}`
              : patient.emergencyContactName || patient.emergencyContactPhone
                ? `Emergency: ${patient.emergencyContactName || 'Contact'} ${patient.emergencyContactPhone ? `· ${patient.emergencyContactPhone}` : ''}`
                : 'Emergency contact not set'}
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * PatientDashboardPage renders the authenticated patient's live clinical overview
 * exclusively from verified backend APIs with strict session and ownership enforcement.
 */
export function PatientDashboardPage() {
  const navigate = useNavigate();
  const {
    isLoggedIn,
    isGuest,
    isLoading: contextLoading,
    selectedPatientId,
    selectedHospital,
    loggedInIdentifier,
    logout,
  } = usePatientPortal();

  const [markingNotifId, setMarkingNotifId] = useState<number | null>(null);

  const hasValidToken = hasApiAccessToken();
  const accessToken = hasValidToken ? getApiAccessToken() : '';
  const jwtPayload = useMemo(
    () => (accessToken ? decodeJwtPayload(accessToken) : null),
    [accessToken]
  );
  const jwtRole = normalizeRoleToken(
    jwtPayload?.role_name ?? jwtPayload?.role ?? jwtPayload?.user_type
  );
  const isTokenRoleBlocked = Boolean(jwtRole && jwtRole !== 'patient');
  const isAuthValid = Boolean(
    !contextLoading && isLoggedIn && !isGuest && hasValidToken && !isTokenRoleBlocked
  );

  useEffect(() => {
    if (contextLoading) return;
    if (!isLoggedIn || isGuest || !hasValidToken) {
      clearApiTokens();
      navigate('/patient/login', { replace: true });
    }
  }, [contextLoading, isLoggedIn, isGuest, hasValidToken, navigate]);

  const { data, isLoading, isFetching, error, refetch } = useApiQuery<PatientDashboardPayload>({
    queryKey: ['patient-dashboard', selectedPatientId ?? 'auto', loggedInIdentifier || 'auth'],
    queryFn: () => fetchAuthenticatedPatientDashboard(selectedPatientId, loggedInIdentifier),
    enabled: isAuthValid,
    cachePolicy: 'dynamic',
    retry: 1,
  });

  const handleManualRefresh = useCallback(async () => {
    clearApiCache();
    await refetch();
  }, [refetch]);

  const handleMarkNotificationRead = useCallback(
    async (numericId: number) => {
      try {
        setMarkingNotifId(numericId);
        await markNotificationReadApi(numericId);
        clearApiCache('/notifications');
        await refetch();
      } catch (err) {
        console.error('Failed to mark notification read:', err);
      } finally {
        setMarkingNotifId(null);
      }
    },
    [refetch]
  );

  const handleSecureSignOut = useCallback(() => {
    clearApiTokens();
    clearApiCache();
    logout();
  }, [logout]);

  if (contextLoading) return <DashboardLoadingSkeleton />;

  if (!isLoggedIn || isGuest || !hasValidToken) {
    return (
      <SecurityBlockedCard
        icon={Lock}
        iconClass="bg-indigo-50 text-indigo-600"
        title="Authentication Required"
        message="Please sign in with your verified patient credentials to view your live health dashboard."
      >
        <Button
          className="bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={() => navigate('/patient/login', { replace: true })}
        >
          Go to Patient Login
        </Button>
      </SecurityBlockedCard>
    );
  }

  if (isTokenRoleBlocked) {
    return (
      <SecurityBlockedCard
        icon={ShieldAlert}
        iconClass="bg-rose-50 text-rose-600"
        title="Access Restricted"
        message="This portal is restricted to verified patient accounts. Please sign out and sign in with your patient credentials."
      >
        <Button variant="destructive" onClick={handleSecureSignOut}>
          <LogOut size={15} /> Sign Out Securely
        </Button>
      </SecurityBlockedCard>
    );
  }

  if (isLoading) return <DashboardLoadingSkeleton />;

  if (error) {
    if (error instanceof DashboardSecurityError) {
      const errorTitle =
        error.kind === 'OWNERSHIP_MISMATCH'
          ? 'Patient Verification Failed'
          : error.kind === 'FORBIDDEN_ROLE'
            ? 'Access Denied'
            : 'Session Expired';
      return (
        <SecurityBlockedCard
          icon={ShieldAlert}
          iconClass="bg-rose-50 text-rose-600"
          title={errorTitle}
          message={error.message}
        >
          {error.kind === 'OWNERSHIP_MISMATCH' && (
            <Button variant="outline" onClick={() => navigate('/patient/select-patient', { replace: true })}>
              Select Your Profile
            </Button>
          )}
          <Button className="bg-indigo-600 hover:bg-indigo-700 text-white" onClick={handleSecureSignOut}>
            <LogOut size={15} /> Sign In Again
          </Button>
        </SecurityBlockedCard>
      );
    }

    return (
      <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
        <PatientPageHeader
          title="Health Dashboard"
          subtitle="Live authenticated patient overview"
          action={<RefreshButton onRefresh={handleManualRefresh} isRefreshing={isFetching} />}
        />
        <QueryErrorState
          error={new Error(getApiErrorMessage(error))}
          message="Unable to load your health dashboard"
          onRetry={handleManualRefresh}
        />
      </ResponsiveLayout>
    );
  }

  const patient = data?.patient ?? null;
  const authAccount = data?.authAccount;
  const latestVital = data?.latestVital ?? null;
  const appointments = data?.appointments ?? [];
  const prescriptions = data?.prescriptions ?? [];
  const labItems = data?.labItems ?? [];
  const records = data?.records ?? [];
  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;
  const billing = data?.billing ?? {
    totalBilled: 0,
    totalPaid: 0,
    outstandingDue: 0,
    totalBills: 0,
    pendingCount: 0,
  };
  const documents = data?.documents ?? {
    totalDocuments: 0,
    latestName: '',
    latestType: '',
    latestDate: '',
  };

  if (!patient) {
    return (
      <ResponsiveLayout className="space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
        <PatientPageHeader
          title="Health Dashboard"
          subtitle={`Signed in as ${authAccount?.fullName || 'Patient'}`}
          action={
            <>
              <RefreshButton onRefresh={handleManualRefresh} isRefreshing={isFetching} />
              <Button variant="outline" className="border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold" onClick={handleSecureSignOut}>
                <LogOut size={14} /> Sign Out
              </Button>
            </>
          }
        />
        <EmptyDataState
          title="No Patient Chart Linked Yet"
          description={`Your account (${authAccount?.email || authAccount?.phone || 'verified user'}) is authenticated, but no hospital patient profile was returned by the server yet.`}
          actionLabel="Refresh Data"
          onAction={handleManualRefresh}
        />
      </ResponsiveLayout>
    );
  }

  const upcomingAppointments = appointments
    .filter((a) => a.status === 'Upcoming' || a.status === 'Today')
    .sort((a, b) => (a.sortTimestamp || Number.MAX_SAFE_INTEGER) - (b.sortTimestamp || Number.MAX_SAFE_INTEGER));
  const nextAppointment = upcomingAppointments[0] ?? appointments[0] ?? null;
  const latestPrescriptions = prescriptions.slice(0, 3);
  const pendingLabs = labItems.filter((l) => !l.isCompleted && l.status !== 'Cancelled').slice(0, 3);
  const completedLabs = labItems.filter((l) => l.isCompleted).slice(0, 3);
  const recentRecords = records.slice(0, 3);
  const unreadNotifications = notifications.filter((n) => !n.read).slice(0, 4);
  const displayNotifications = unreadNotifications.length > 0 ? unreadNotifications : notifications.slice(0, 3);

  const healthStats = [
    {
      title: 'Appointments',
      value: upcomingAppointments.length,
      hint: `${appointments.length} total scheduled`,
      icon: Calendar,
      accent: 'bg-blue-50 text-blue-600 border-blue-100',
      to: '/patient/appointments',
    },
    {
      title: 'Prescriptions',
      value: prescriptions.length,
      hint: prescriptions[0]?.date ? `Latest: ${formatDisplayDate(prescriptions[0].date)}` : 'Medication records',
      icon: Pill,
      accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      to: '/patient/prescriptions',
    },
    {
      title: 'Lab Orders & Reports',
      value: labItems.length,
      hint: `${pendingLabs.length} pending · ${labItems.filter((l) => l.isCompleted).length} ready`,
      icon: FlaskConical,
      accent: 'bg-amber-50 text-amber-600 border-amber-100',
      to: '/patient/lab-reports',
    },
    {
      title: 'Medical Records',
      value: records.length,
      hint: `${documents.totalDocuments} uploaded document${documents.totalDocuments === 1 ? '' : 's'}`,
      icon: FileText,
      accent: 'bg-violet-50 text-violet-600 border-violet-100',
      to: '/patient/records',
    },
  ];

  return (
    <ResponsiveLayout className="relative space-y-6 text-slate-900" fullWidth padding="none" noOverflow>
      <InlineRefreshing isRefreshing={isFetching && !isLoading} />

      <PatientPageHeader
        title="Health Dashboard"
        subtitle={`Live verified records for ${patient.fullName} · UHID ${patient.patientCode}`}
        action={
          <>
            <RefreshButton onRefresh={handleManualRefresh} isRefreshing={isFetching} />
            <Button
              variant="outline"
              className="border-slate-300 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 font-semibold text-xs rounded-xl shadow-xs"
              onClick={() => navigate('/patient/profile')}
            >
              <User size={14} /> Profile
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm shadow-indigo-600/20"
              onClick={() => navigate('/patient/appointments')}
            >
              <CalendarPlus size={14} /> Appointments
            </Button>
          </>
        }
      />

      {/* Verified Session Security Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 sm:px-5 py-3 text-xs shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-3 py-1 font-bold text-emerald-900">
            <ShieldCheck size={13} className="shrink-0 text-emerald-700" />
            Verified Patient Session
          </span>
          {selectedHospital?.name && (
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 truncate">
              <Building2 size={13} className="text-indigo-600 shrink-0" />
              {selectedHospital.name}
            </span>
          )}
          {(authAccount?.email || authAccount?.phone) && (
            <span className="text-slate-700 font-medium truncate">
              Account: <strong className="text-slate-900 font-bold">{authAccount.email || `+91 ${authAccount.phone}`}</strong>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
          <Clock size={12} className="text-slate-500" />
          <span>Synced {data?.syncedAt ? formatDisplayDateTime(data.syncedAt) : 'just now'}</span>
        </div>
      </div>

      {/* Patient Identity + Live Vitals & Clinical Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <PatientIdentityCard
          patient={patient}
          familyCount={data?.familyCount ?? 0}
          onOpenProfile={() => navigate('/patient/profile')}
        />
        <VitalsAndSnapshotCard patient={patient} latestVital={latestVital} />
      </div>

      {/* KPI Module Summary Row */}
      <div className="grid grid-cols-1 min-[480px]:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {healthStats.map(({ title, value, hint, icon: Icon, accent, to }) => (
          <button
            key={title}
            type="button"
            onClick={() => navigate(to)}
            className={`p-5 text-left ${patientCardHover} cursor-pointer group bg-white border-slate-200/90`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500 truncate">{title}</p>
                <h3 className="mt-1.5 text-2xl font-black text-slate-900 tracking-tight">{value}</h3>
                <p className="text-[11px] mt-1 text-slate-600 font-medium truncate">{hint}</p>
              </div>
              <div className={`h-11 w-11 rounded-2xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 shadow-xs ${accent}`}>
                <Icon size={19} />
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Next Appointment Spotlight + Billing & Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className={`${patientCard} p-5 sm:p-6 lg:col-span-7 border-slate-200/80`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <Calendar size={16} className="text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                {upcomingAppointments.length > 0 ? 'Next Scheduled Appointment' : 'Latest Appointment'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/appointments')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              Manage all <ChevronRight size={13} />
            </button>
          </div>

          {!nextAppointment ? (
            <div className="rounded-2xl border border-dashed border-slate-200/90 bg-slate-50/60 p-6 sm:p-8 text-center">
              <p className="text-sm font-bold text-slate-800">No appointments scheduled</p>
              <p className="text-xs text-slate-500 mt-1">
                You currently have no upcoming clinical appointments on record.
              </p>
              <Button
                size="sm"
                className="mt-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-md shadow-indigo-600/20"
                onClick={() => navigate('/patient/appointments')}
              >
                <CalendarPlus size={14} className="mr-1.5" /> Schedule Visit
              </Button>
            </div>
          ) : (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={nextAppointment.status} />
                    <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      #{nextAppointment.appointmentNumber}
                    </span>
                    {nextAppointment.tokenNumber && (
                      <span className="rounded-md bg-white border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-700 shadow-xs">
                        Token #{nextAppointment.tokenNumber}
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2 text-base font-extrabold text-slate-900">{nextAppointment.doctorName}</h4>
                  <p className="text-xs font-semibold text-indigo-600">
                    {nextAppointment.department} · {nextAppointment.consultationType}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-bold text-slate-900">{formatDisplayDate(nextAppointment.date)}</p>
                  <p className="text-xs text-slate-500 mt-0.5 font-medium">{nextAppointment.time}</p>
                </div>
              </div>
              {(nextAppointment.symptoms || nextAppointment.notes) && (
                <p className="mt-3 text-xs text-slate-600 border-t border-indigo-100/70 pt-2.5 line-clamp-2 font-normal">
                  {nextAppointment.symptoms || nextAppointment.notes}
                </p>
              )}
            </div>
          )}
        </section>

        <section className={`${patientCard} p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between space-y-4 border-slate-200/80`}>
          <div>
            <div className={patientSectionHeader + ' mb-4'}>
              <div className="flex items-center gap-2">
                <Receipt size={16} className="text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">Billing & Records</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/patient/billing')}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
              >
                Invoices <ChevronRight size={13} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 shadow-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Billed</p>
                <p className="mt-1 text-base font-black text-slate-900">{formatCurrencyINR(billing.totalBilled)}</p>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                  {billing.totalBills} invoice{billing.totalBills === 1 ? '' : 's'}
                </p>
              </div>
              <div
                className={`rounded-2xl border p-3.5 shadow-xs ${
                  billing.outstandingDue > 0 ? 'border-amber-200/90 bg-amber-50/70' : 'border-emerald-200/90 bg-emerald-50/70'
                }`}
              >
                <p className={`text-[10px] font-bold uppercase tracking-wider ${billing.outstandingDue > 0 ? 'text-amber-800' : 'text-emerald-800'}`}>
                  Balance Due
                </p>
                <p className="mt-1 text-base font-black text-slate-900">{formatCurrencyINR(billing.outstandingDue)}</p>
                <p className="text-[11px] text-slate-600 font-medium mt-0.5">Paid: {formatCurrencyINR(billing.totalPaid)}</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/patient/documents')}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 hover:bg-indigo-50/50 hover:border-indigo-300 p-3.5 text-left transition-all cursor-pointer shadow-xs group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 shrink-0 group-hover:scale-105 transition-transform">
                <FolderOpen size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  Uploaded Documents ({documents.totalDocuments})
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {documents.latestName ? `Latest: ${documents.latestName}` : 'View & download medical records'}
                </p>
              </div>
            </div>
            <ChevronRight size={16} className="text-slate-400 group-hover:text-indigo-600 transition-colors shrink-0" />
          </button>
        </section>
      </div>

      {/* 4 Clinical Feed Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className={`${patientCard} p-5 sm:p-6 border-slate-200/80 shadow-xs`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <Pill size={16} className="text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Active & Recent Prescriptions</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/prescriptions')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {latestPrescriptions.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No prescriptions recorded for your profile yet.</p>
          ) : (
            <ul className="space-y-3">
              {latestPrescriptions.map((rx) => (
                <li key={rx.id} className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{rx.doctorName}</p>
                        <StatusBadge status={rx.status} />
                      </div>
                      <p className="text-xs text-indigo-600 font-medium mt-0.5">{rx.department}</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {formatDisplayDate(rx.date)} · {rx.medicines.length} medicine{rx.medicines.length === 1 ? '' : 's'}
                      </p>
                      {rx.medicines.length > 0 ? (
                        <p className="text-xs text-slate-700 font-medium mt-1.5 truncate">
                          {rx.medicines
                            .map((m) => `${m.name}${m.dosage && m.dosage !== 'As directed' ? ` (${m.dosage})` : ''}`)
                            .join(', ')}
                        </p>
                      ) : rx.instructions ? (
                        <p className="text-xs text-slate-600 mt-1.5 truncate">{rx.instructions}</p>
                      ) : null}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 bg-white px-2 py-0.5 rounded-md border border-slate-100">{rx.code}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${patientCard} p-5 sm:p-6 border-slate-200/80 shadow-xs`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <FlaskConical size={16} className="text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Diagnostics & Lab Reports</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/lab-reports')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {pendingLabs.length === 0 && completedLabs.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No lab orders or reports available yet.</p>
          ) : (
            <div className="space-y-4">
              {pendingLabs.length > 0 && (
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-2">In Progress / Pending</p>
                  <ul className="space-y-2">
                    {pendingLabs.map((lab) => (
                      <li key={lab.id} className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/50 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{lab.testName}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {formatDisplayDate(lab.date)} · {lab.doctorName}
                          </p>
                        </div>
                        <StatusBadge status={lab.status} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-2">Completed Reports</p>
                {completedLabs.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No completed reports yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {completedLabs.map((lab) => (
                      <li key={lab.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{lab.testName}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {formatDisplayDate(lab.date)} · {lab.summary}
                          </p>
                        </div>
                        <StatusBadge status={lab.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>

        <section className={`${patientCard} p-5 sm:p-6 border-slate-200/80 shadow-xs`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <FileText size={16} className="text-violet-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Recent Medical Records</h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/records')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {recentRecords.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No medical records recorded yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentRecords.map((rec) => (
                <li key={rec.id} className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{rec.diagnosis}</p>
                      <p className="text-xs text-indigo-600 font-medium mt-0.5">{rec.doctorName}</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {formatDisplayDate(rec.visitDate)} · {rec.reportType}
                      </p>
                      {(rec.notes || rec.symptoms) && (
                        <p className="text-xs text-slate-600 mt-1.5 line-clamp-2">{rec.notes || rec.symptoms}</p>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 bg-white px-2 py-0.5 rounded-md border border-slate-100">{rec.code}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`${patientCard} p-5 sm:p-6 border-slate-200/80 shadow-xs`}>
          <div className={patientSectionHeader + ' mb-4'}>
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-rose-600" />
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">Alerts & Notifications</h3>
              {unreadCount > 0 && (
                <span className="h-5 min-w-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/patient/notifications')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
            >
              View all <ChevronRight size={13} />
            </button>
          </div>
          {displayNotifications.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">You&apos;re all caught up with your clinical alerts.</p>
          ) : (
            <ul className="space-y-3">
              {displayNotifications.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    n.read ? 'border-slate-200/70 bg-slate-50/70' : 'border-rose-200/80 bg-rose-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${n.read ? 'text-slate-500' : 'text-rose-600'}`}>
                          {n.category}
                        </span>
                        {n.date && <span className="text-[10px] text-slate-400">· {formatDisplayDate(n.date)}</span>}
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">{n.title}</p>
                      {n.description && <p className="text-xs text-slate-600 mt-1 line-clamp-2">{n.description}</p>}
                    </div>
                    {!n.read && n.numericId !== null && (
                      <button
                        type="button"
                        disabled={markingNotifId === n.numericId}
                        onClick={() => handleMarkNotificationRead(n.numericId!)}
                        title="Mark as read"
                        aria-label={`Mark notification ${n.title} as read`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                      >
                        <Check size={13} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Module Shortcuts */}
      <section className={`${patientCard} p-5`}>
        <h3 className="text-sm font-bold text-neutral-900 mb-3">Explore Your Health Hub</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Appointments', icon: Calendar, to: '/patient/appointments', color: 'bg-blue-50 text-blue-700 border-blue-100' },
            { label: 'Prescriptions', icon: Pill, to: '/patient/prescriptions', color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
            { label: 'Lab Reports', icon: FlaskConical, to: '/patient/lab-reports', color: 'bg-amber-50 text-amber-700 border-amber-100' },
            { label: 'Medical Records', icon: FileText, to: '/patient/records', color: 'bg-violet-50 text-violet-700 border-violet-100' },
            { label: 'Discharge Info', icon: ClipboardCheck, to: '/patient/discharge-summary', color: 'bg-cyan-50 text-cyan-700 border-cyan-100' },
            { label: 'Settings', icon: Settings, to: '/patient/settings', color: 'bg-neutral-50 text-neutral-700 border-neutral-200' },
          ].map(({ label, icon: Icon, to, color }) => (
            <button
              key={label}
              type="button"
              onClick={() => navigate(to)}
              className={`flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all hover:shadow-sm cursor-pointer ${color}`}
            >
              <Icon size={20} />
              <span className="text-xs font-semibold text-center">{label}</span>
            </button>
          ))}
        </div>
      </section>
    </ResponsiveLayout>
  );
}
