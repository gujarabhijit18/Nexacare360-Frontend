import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, Activity, Phone, Mail, Clock,
  UserCheck, Users, Heart, ShieldAlert, Edit2, Trash2,
  MapPin, User, FileText, LayoutGrid,
  Loader2, RefreshCw, Upload, Download, UsersRound, Calendar, Eye, Printer,
  Bed, LogOut, Stethoscope, UserPlus, X, ScanBarcode, Barcode,
} from 'lucide-react';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { AppTheme } from '@/theme/AppTheme';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { GlassCard } from '@/components/cards/GlassCard';
import { StatCard } from '@/components/cards/StatCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from '@/components/ui/dialog';
import { Pagination } from '@/components/ui/Pagination';
import { getUpdateSuccessMessage, SuccessPopup } from '@/utils/updateSuccess';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  listPatientsApi,
  searchPatientsApi,
  filterPatientsApi,
  getPatientByIdApi,
  createPatientApi,
  updatePatientApi,
  deletePatientApi,
  getPatientHistoryApi,
  getPatientAppointmentsApi,
  listPatientDocumentsApi,
  viewPatientDocumentApi,
  deletePatientDocumentApi,
  downloadPatientDocumentApi,
  uploadPatientDocumentApi,
  listFamilyMembersApi,
  addFamilyMemberApi,
  deleteFamilyMemberApi,
  listDoctorsApi,
  listAppointmentsApi,
  getApiErrorMessage,
  clearApiCache,
  exportPatientsApi,
  uploadPatientsBulkApi,
  downloadPatientsBulkTemplateApi,
  extractPatientRecord,
  listNursePatientsApi,
  getNursePatientProfileApi,
  listNursesApi,
  getPendingAdmissionsApi,
  parseNurseId,
} from '@/api/api';
import { getActiveDischargesApi } from '@/api/discharge.api';
import type {
  Patient as PatientApi,
  PaginatedPatients,
  PatientHistoryItem,
  PatientAppointment,
  PatientDocument,
  FamilyMember,
  PatientStatus,
  PatientBedAllocation,
} from '@/api/api';
import { useApp } from '@/context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { OfflineCachedDataNotice } from '@/components/common/OfflineCachedDataNotice';
import {
  createTempPatientId,
  deleteOfflinePatient,
  enqueueOfflineMutation,
  getOfflineMetadata,
  readOfflinePatients,
  replaceOfflinePatients,
  saveOfflinePatients,
  serializeFormData,
} from '@/offline';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';
import { PatientDetailsView } from '@/components/patients/PatientDetailsView';
import { PatientBarcodeCardDialog } from '@/components/patients/PatientBarcodeCardDialog';
import { PatientBarcodeScanDialog } from '@/components/patients/PatientBarcodeScanDialog';
import { useSearchParams } from 'react-router-dom';
import {
  DEFAULT_HOSPITAL_NAME,
  encodePatientBarcodeValue,
  extractHardwarePatientBarcode,
  isTempOrUnsavedPatientId,
  lookupPatientByScannedValue,
  PatientBarcodeLookupError,
  resolveInternalPatientId,
} from '@/utils/patientBarcode';


const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'] as const;
const GENDERS = ['Male', 'Female', 'Other'] as const;

const GENDER_AVATARS: Record<string, { src: string; alt: string }> = {
  Male: { src: '/images/patient-male.svg', alt: 'Male' },
  Female: { src: '/images/patient-female.svg', alt: 'Female' },
  Other: { src: '/images/patient-other.svg', alt: 'Other' },
};

function PatientGenderAvatar({ gender, className }: { gender: string; className?: string }) {
  const normalized = gender.trim().toLowerCase();
  const key = normalized === 'male' ? 'Male' : normalized === 'female' ? 'Female' : normalized === 'other' ? 'Other' : '';
  const avatar = GENDER_AVATARS[key] ?? { src: '/images/patient-default.svg', alt: 'Patient' };
  return (
    <img
      key={avatar.src}
      src={avatar.src}
      alt={avatar.alt}
      className={className ?? 'h-11 w-11 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-800 object-cover shrink-0'}
    />
  );
}

function displayName(p: PatientApi) {
  const rawName =
    `${p.first_name || ''} ${p.last_name || ''}`.trim() ||
    p.full_name ||
    p.name ||
    '';
  if (!rawName) return '';
  return rawName
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function formatDoctorDisplayName(raw: string): string {
  const name = raw.trim();
  if (!name || /^doctor\s*#/i.test(name) || name === '—') return '';
  return /^dr\.?\s/i.test(name) ? name : `Dr. ${name}`;
}

function resolveAppointmentDoctorName(appt: any, doctors: any[]): string {
  const nested = appt?.doctor || appt?.doctor_details;
  const nestedName = nested
    ? `${nested.first_name || nested.firstName || ''} ${nested.last_name || nested.lastName || ''}`.trim()
    || nested.name
    || nested.full_name
    || nested.doctor_name
    : '';
  const direct = appt?.doctor_name || appt?.doctorName;
  const fromFields = formatDoctorDisplayName(String(nestedName || direct || ''));
  if (fromFields) return fromFields;

  const docId = appt?.doctor_id ?? appt?.doctorId ?? nested?.id;
  if (docId == null || !doctors?.length) return '—';
  const match = doctors.find((d) => d && String(d.id) === String(docId));
  if (!match) return '—';
  const lookedUp = `${match.first_name || ''} ${match.last_name || ''}`.trim() || match.name || match.full_name || '';
  return formatDoctorDisplayName(String(lookedUp)) || '—';
}

function ageFromDob(dob?: string): number {
  if (!dob) return 0;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return Math.max(0, age);
}

function displayAge(patient: Pick<PatientApi, 'dob' | 'age'> | null | undefined): string | number {
  if (!patient) return '—';
  if (patient.dob) {
    const fromDob = ageFromDob(patient.dob);
    if (fromDob > 0) return fromDob;
  }
  if (patient.age != null && Number.isFinite(Number(patient.age))) return Number(patient.age);
  return '—';
}

function formatDate(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDateTime(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function isBedAllocationObject(value: PatientApi['bed_allocation']): value is PatientBedAllocation {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function formatBedAllocationLabel(bed?: PatientApi['bed_allocation']): string {
  if (!bed) return '';
  if (typeof bed === 'string') return bed.trim();
  if (!isBedAllocationObject(bed)) return '';
  const parts = [
    bed.floor_name,
    bed.room_name || (bed.room_number != null && bed.room_number !== 0 ? `Room ${bed.room_number}` : ''),
    bed.bed_name,
  ].filter((part) => Boolean(part) && String(part).trim() && String(part) !== 'string');
  return parts.join(' · ');
}

function isMeaningfulBedValue(value: unknown): boolean {
  if (value == null || value === false) return false;
  if (typeof value === 'number') return value !== 0 && !Number.isNaN(value);
  const trimmed = String(value).trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !['—', '-', '--', 'none', 'null', 'undefined', 'n/a', 'na', 'string', '0'].includes(lower);
}

function patientTypeToken(patient: PatientApi): string {
  const pAny = patient as any;
  return [
    pAny.patient_type,
    pAny.type,
    pAny.visit_type,
    pAny.care_type,
    pAny.appointment_type,
    pAny.patient_category,
    pAny.admission_type,
  ]
    .map((value) => String(value || '').toUpperCase())
    .join(' ');
}

function hasActiveBedAllocation(patient: PatientApi): boolean {
  if (!patient) return false;
  const pAny = patient as any;
  const pType = String(pAny.patient_type || pAny.type || '').toUpperCase();
  const admStatus = String(pAny.admission_status || '').toLowerCase();
  if (pType === 'IPD' || admStatus === 'admitted' || admStatus === 'inpatient') return true;

  const bed = patient.bed_allocation;
  if (!bed) return false;
  if (typeof bed === 'string') {
    const trimmed = bed.trim();
    return trimmed.length > 0 && trimmed !== '—' && trimmed !== 'None' && trimmed !== 'null';
  }
  if (!isBedAllocationObject(bed)) return false;
  return Boolean(bed.bed_id || bed.bed_name || bed.room_name || bed.room_number);
}

function isIpdPatient(patient: PatientApi): boolean {
  if (!patient) return false;
  const pAny = patient as any;
  const typeToken = patientTypeToken(patient);
  if (typeToken.includes('IPD') || typeToken.includes('INPATIENT')) return true;

  const admStatus = String(pAny.admission_status || pAny.admit_status || '').toLowerCase();
  if (!admStatus.includes('discharge') && (admStatus.includes('admit') || admStatus.includes('inpatient') || admStatus === 'ipd')) {
    return true;
  }

  if (hasActiveBedAllocation(patient)) return true;

  const altBed = pAny.current_bed ?? pAny.bed;
  if (typeof altBed === 'string' && isMeaningfulBedValue(altBed)) return true;

  return (patient.bed_history || []).some((entry: any) => {
    const admitted = entry?.admitted_date || entry?.admission_date || entry?.admitted_at;
    const discharged = entry?.discharged_date || entry?.discharge_date || entry?.discharged_at;
    return Boolean(admitted) && !discharged;
  });
}

function isOpdPatient(patient: PatientApi): boolean {
  if (!patient) return false;
  const typeToken = patientTypeToken(patient);
  if (typeToken.includes('IPD') || typeToken.includes('INPATIENT')) return false;
  return typeToken.includes('OPD') || typeToken.includes('OUTPATIENT');
}

function isActiveIpdAppointment(appt: any): boolean {
  const t = String(appt?.appointment_type ?? appt?.type ?? appt?.consultation_type ?? '').toUpperCase().trim();
  if (!(t.includes('IPD') || t.includes('INPATIENT'))) return false;
  const status = String(appt?.appointment_status ?? appt?.status ?? '').toLowerCase();
  if (status.includes('cancel') || status.includes('no_show') || status.includes('no-show')) return false;
  const adm = String(appt?.admission_status ?? appt?.admit_status ?? '').toLowerCase();
  if (adm.includes('discharge')) return false;
  return true;
}

function collectIpdPatientIds(appointments: any[]): Set<number> {
  const ids = new Set<number>();
  for (const appt of appointments) {
    if (!isActiveIpdAppointment(appt)) continue;
    const pid = appointmentPatientId(appt);
    if (pid == null) continue;
    ids.add(pid);
  }
  return ids;
}

async function loadIpdCardPatientIds(): Promise<Set<number>> {
  const typedIpdAppointments = await fetchAllAppointmentsList({ appointment_type: 'IPD' });
  const fromTyped = collectIpdPatientIds(typedIpdAppointments);
  if (fromTyped.size > 0) return fromTyped;
  const allAppointments = await fetchAllAppointmentsList();
  return collectIpdPatientIds(allAppointments);
}

/**
 * IPD card/list: patient record is IPD, or they have an active IPD appointment.
 * OPD is the complementary set so card counts and filtered rows stay in sync.
 */
function matchesIpdCardPatient(
  patient: PatientApi,
  ipdAppointmentPatientIds?: Set<number> | null
): boolean {
  if (!patient) return false;
  if (isIpdPatient(patient)) return true;
  return Boolean(ipdAppointmentPatientIds && ipdAppointmentPatientIds.has(Number(patient.id)));
}

function matchesOpdCardPatient(
  patient: PatientApi,
  ipdAppointmentPatientIds?: Set<number> | null
): boolean {
  if (!patient) return false;
  return !matchesIpdCardPatient(patient, ipdAppointmentPatientIds);
}

function isSameCalendarDay(d: any, todayStr: string): boolean {
  if (d == null || d === '') return false;
  if (typeof d === 'number' && Number.isFinite(d)) {
    const ms = d > 1e12 ? d : d > 1e9 ? d * 1000 : NaN;
    if (!Number.isNaN(ms)) {
      const parsed = new Date(ms);
      if (!isNaN(parsed.getTime())) {
        const local = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
        return local === todayStr;
      }
    }
  }
  const raw = String(d).trim();
  if (!raw) return false;
  const isoPrefix = raw.slice(0, 10);
  if (isoPrefix === todayStr) return true;
  const dmy = raw.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (dmy) {
    const yyyy = dmy[3];
    const mm = dmy[2].padStart(2, '0');
    const dd = dmy[1].padStart(2, '0');
    if (`${yyyy}-${mm}-${dd}` === todayStr) return true;
  }
  try {
    const parsed = new Date(d);
    if (!isNaN(parsed.getTime())) {
      const iso = parsed.toISOString().split('T')[0];
      const local = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
      return iso === todayStr || local === todayStr;
    }
  } catch { }
  return false;
}

function dischargeDateCandidates(obj: any): any[] {
  if (!obj || typeof obj !== 'object') return [];
  return [
    obj.discharge_date,
    obj.discharged_date,
    obj.discharged_at,
    obj.discharge_datetime,
    obj.date_of_discharge,
  ];
}

function appointmentPatientId(appt: any): number | null {
  const id =
    appt?.patient_id ??
    appt?.patient?.id ??
    appt?.patient?.patient_id ??
    appt?.patientId ??
    appt?.pid;
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function wasDischargedToday(patient: PatientApi, todayStr: string): boolean {
  if (!patient) return false;
  const pAny = patient as any;
  if (dischargeDateCandidates(pAny).some((value) => isSameCalendarDay(value, todayStr))) {
    return true;
  }
  const histories = [
    ...(Array.isArray(patient.bed_history) ? patient.bed_history : []),
    ...(Array.isArray(pAny.bedHistory) ? pAny.bedHistory : []),
  ];
  return histories.some((entry: any) =>
    dischargeDateCandidates(entry).some((value) => isSameCalendarDay(value, todayStr))
  );
}

function unwrapDischargeRecords(res: any): any[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.data?.items)) return res.data.items;
  if (Array.isArray(res.items)) return res.items;
  return [];
}

async function collectBackendTodayDischargePatientIds(todayStr: string): Promise<Set<number>> {
  const ids = new Set<number>();
  const addPid = (raw: any) => {
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) ids.add(n);
  };

  try {
    const dischargedAppts = await fetchAllAppointmentsList({ admission_status: 'discharged' });
    for (const appt of dischargedAppts) {
      if (!dischargeDateCandidates(appt).some((value) => isSameCalendarDay(value, todayStr))) continue;
      addPid(appointmentPatientId(appt));
    }
  } catch { }

  try {
    const activeRes = await getActiveDischargesApi();
    for (const record of unwrapDischargeRecords(activeRes)) {
      if (!dischargeDateCandidates(record).some((value) => isSameCalendarDay(value, todayStr))) continue;
      addPid(record?.patient_id ?? record?.patient?.id ?? record?.patientId);
    }
  } catch { }

  return ids;
}

function isThisMonthPatient(patient: PatientApi): boolean {
  if (!patient) return false;
  const rawDate = patient.created_at || (patient as any).registered_at || (patient as any).created_date || (patient as any).date;
  if (!rawDate) return false;
  const d = new Date(rawDate);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

function isNewTodayPatient(patient: PatientApi, todayStr: string): boolean {
  if (!patient) return false;
  const rawDate = patient.created_at || (patient as any).registered_at || (patient as any).created_date || (patient as any).date;
  if (!rawDate) return false;
  const rawStr = String(rawDate).split('T')[0];
  if (rawStr === todayStr) return true;
  try {
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      const isoDate = d.toISOString().split('T')[0];
      const localDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return isoDate === todayStr || localDate === todayStr;
    }
  } catch { }
  return false;
}

async function fetchAllPatientsList(
  extraParams: Record<string, unknown> = {}
): Promise<{ items: PatientApi[]; total: number; res: any }> {
  try {
    const firstRes = await listPatientsApi({ page: 1, size: 100, ...extraParams });
    const paginated = unwrapPaginated(firstRes);
    let allItems = (paginated.items || []).filter((p) => !p.is_deleted);
    const totalPages = paginated.pages || (paginated.total ? Math.ceil(paginated.total / 100) : 1);
    if (totalPages > 1 && totalPages <= 30) {
      const promises = [];
      for (let p = 2; p <= totalPages; p++) {
        promises.push(
          listPatientsApi({ page: p, size: 100, ...extraParams })
            .then((r) => unwrapPaginated(r).items || [])
            .catch(() => [])
        );
      }
      const pagesResults = await Promise.all(promises);
      for (const pageItems of pagesResults) {
        allItems = allItems.concat(pageItems.filter((p) => !p.is_deleted));
      }
    }
    const seen = new Set<string | number>();
    allItems = allItems.filter((p) => {
      if (!p || p.id == null || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
    return { items: allItems, total: paginated.total || allItems.length, res: firstRes };
  } catch (err) {
    console.warn('fetchAllPatientsList size 100 failed, trying paginated size 20', err);
    try {
      const firstRes = await listPatientsApi({ page: 1, size: 20, ...extraParams });
      const paginated = unwrapPaginated(firstRes);
      let allItems = (paginated.items || []).filter((p) => !p.is_deleted);
      const totalPages = paginated.pages || (paginated.total ? Math.ceil(paginated.total / 20) : 1);
      if (totalPages > 1 && totalPages <= 50) {
        const promises = [];
        for (let p = 2; p <= totalPages; p++) {
          promises.push(
            listPatientsApi({ page: p, size: 20, ...extraParams })
              .then((r) => unwrapPaginated(r).items || [])
              .catch(() => [])
          );
        }
        const pagesResults = await Promise.all(promises);
        for (const pageItems of pagesResults) {
          allItems = allItems.concat(pageItems.filter((p) => !p.is_deleted));
        }
      }
      const seen = new Set<string | number>();
      allItems = allItems.filter((p) => {
        if (!p || p.id == null || seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });
      return { items: allItems, total: paginated.total || allItems.length, res: firstRes };
    } catch {
      return { items: [], total: 0, res: null };
    }
  }
}

function unwrapAppointmentItems(res: any): any[] {
  if (!res) return [];
  const data = res?.data?.items ? res.data : res?.items ? res : res?.data ?? res;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(res?.items)) return res.items;
  if (Array.isArray(data)) return data;
  return [];
}

async function fetchAllAppointmentsList(extraParams: Record<string, unknown> = {}): Promise<any[]> {
  try {
    const firstRes = await listAppointmentsApi({ page: 1, size: 1000, ...extraParams });
    let items = unwrapAppointmentItems(firstRes);
    const data: any = firstRes?.data ?? firstRes;
    const totalPages = Number(data?.pages) || 1;
    if (totalPages > 1 && totalPages <= 10) {
      const rest = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) =>
          listAppointmentsApi({ page: i + 2, size: 1000, ...extraParams })
            .then(unwrapAppointmentItems)
            .catch(() => [])
        )
      );
      for (const pageItems of rest) items = items.concat(pageItems);
    }
    return items;
  } catch {
    return [];
  }
}


function getPatientsCountSource(
  allPatientsForCount: PatientApi[],
  allPatients: PatientApi[],
  patients: PatientApi[],
): PatientApi[] {
  if (allPatientsForCount.length > 0) return allPatientsForCount;
  if (allPatients.length > 0) return allPatients;
  return patients;
}

function normalizePatientStatusValue(rawStatus: unknown): string {
  const normalized = String(rawStatus ?? '').trim().toLowerCase();
  if (normalized === 'active' || normalized === 'inactive') {
    return normalized;
  }
  return normalized || 'active';
}

function normalizePatientRecord(raw: any): PatientApi | null {
  const patient = extractPatientRecord(raw) ?? (raw && typeof raw === 'object' && (raw.id != null || raw.patient_id != null || raw.first_name || raw.patient_name || raw.barcode_number) ? raw : null);
  if (!patient) return null;
  const resolvedId = patient.id ?? patient.patient_id ?? raw?.id ?? raw?.patient_id;
  const display =
    String(patient.patient_name || patient.full_name || patient.name || '').trim();
  const nameParts = display.split(/\s+/).filter(Boolean);
  const firstName = patient.first_name || nameParts[0] || '';
  const lastName = patient.last_name || (nameParts.length > 1 ? nameParts.slice(1).join(' ') : '');
  const bedHistory = Array.isArray(patient.bed_history)
    ? patient.bed_history
    : Array.isArray(raw?.bed_history)
      ? raw.bed_history
      : [];
  return {
    ...patient,
    id: resolvedId,
    first_name: firstName,
    last_name: lastName,
    name: display || `${firstName} ${lastName}`.trim() || patient.name,
    full_name: display || `${firstName} ${lastName}`.trim() || patient.full_name,
    phone: patient.phone || patient.mobile_number || '',
    barcode_number: patient.barcode_number,
    age: patient.age,
    hospital_id: patient.hospital_id,
    hospital_name: patient.hospital_name,
    created_at: patient.created_at || patient.registration_date,
    status: normalizePatientStatusValue(patient.status ?? patient.assignment_status ?? 'active'),
    condition_status: patient.condition_status ?? patient.patient_status ?? undefined,
    patient_status: patient.patient_status ?? undefined,
    assignment_status: patient.assignment_status ?? undefined,
    assignment_notes: patient.assignment_notes ?? undefined,
    bed_history: bedHistory,
  };
}

function extractArrayPayload(res: any): any[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  const nested = [
    res.data,
    res.items,
    res.history,
    res.visits,
    res.records,
    res.data?.data,
    res.data?.items,
    res.data?.history,
    res.data?.visits,
    res.data?.records,
  ];
  for (const candidate of nested) {
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}

function normalizeHistoryItem(raw: any): PatientHistoryItem {
  if (!raw || typeof raw !== 'object') return {};
  const doctorObj = raw.doctor && typeof raw.doctor === 'object' ? raw.doctor : null;
  const doctorName =
    (typeof raw.doctor_name === 'string' && raw.doctor_name) ||
    (typeof raw.doctorName === 'string' && raw.doctorName) ||
    (typeof raw.doctor === 'string' && raw.doctor) ||
    (doctorObj && (`${doctorObj.first_name || ''} ${doctorObj.last_name || ''}`.trim() || doctorObj.name || doctorObj.full_name)) ||
    '';
  return {
    ...raw,
    id: raw.id,
    visit_date:
      raw.visit_date ??
      raw.visitDate ??
      raw.date ??
      raw.appointment_date ??
      raw.created_at,
    date: raw.date ?? raw.appointment_date,
    diagnosis: raw.diagnosis || raw.symptoms || raw.appointment_type || raw.chief_complaint || undefined,
    prescription: raw.prescription ?? raw.rx ?? raw.treatment,
    doctor: doctorName || undefined,
    doctor_name: doctorName || undefined,
    notes: raw.notes ?? raw.treatment_notes ?? raw.treatment ?? raw.symptoms,
  };
}

function unwrapPaginated(res: any): PaginatedPatients {
  if (!res) {
    return { items: [], total: 0, page: 1, size: 20, pages: 1 };
  }
  const data = res?.data?.items ? res.data : res?.items ? res : res?.data ?? res;
  let items: any[] = [];
  if (Array.isArray(data?.items)) {
    items = data.items;
  } else if (Array.isArray(res?.items)) {
    items = res.items;
  } else if (Array.isArray(data)) {
    items = data;
  } else if (Array.isArray(res)) {
    items = res;
  } else if (data && typeof data === 'object' && (data.id || data.patient_code || data.first_name)) {
    items = [data];
  }

  items = items
    .map((item) => normalizePatientRecord(item))
    .filter((item): item is PatientApi => Boolean(item));

  const total = data?.total ?? res?.total ?? items.length;
  const size = data?.size ?? res?.size ?? 20;
  const pages = data?.pages ?? res?.pages ?? (total > 0 ? Math.ceil(total / (size || 20)) : 1);

  return {
    items,
    total,
    page: data?.page ?? res?.page ?? 1,
    size,
    pages,
  };
}

function statusBadgeVariant(status: string): 'success' | 'secondary' | 'destructive' {
  const normalized = String(status || '').trim().toLowerCase();
  if (normalized === 'active') return 'success';
  if (normalized === 'inactive') return 'secondary';
  return 'secondary';
}

function format10DigitPhone(phone?: string): string {
  if (!phone) return '—';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits || '—';
}

function isValidCity(city: string | null | undefined): boolean {
  if (!city) return false;
  const trimmed = city.trim();
  if (!trimmed) return false;
  const invalidPlaceholders = ['—', '-', '--', 'n/a', 'na', 'null', 'undefined', 'none', 'unknown'];
  return !invalidPlaceholders.includes(trimmed.toLowerCase());
}

function formatAdmissionStatusLabel(raw?: unknown): string {
  const token = String(raw ?? '').trim();
  if (!token) return '';
  const lower = token.toLowerCase().replace(/[\s-]+/g, '_');
  if (lower === 'admitted' || lower === 'inpatient' || lower === 'ipd') return 'Admitted';
  if (lower === 'discharged') return 'Discharged';
  if (lower === 'pending' || lower === 'pending_admission' || lower === 'awaiting_bed') return 'Pending';
  if (lower === 'recommended') return 'Recommended';
  if (lower === 'planned') return 'Planned';
  if (lower === 'under_observation') return 'Under Observation';
  if (lower === 'not_admitted') return 'Not Admitted';
  if (lower === 'opd' || lower === 'outpatient') return 'OPD';
  return token
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function resolvePatientAdmissionStatus(
  p: PatientApi,
  admissionStatusMap?: Record<number, string>
): string {
  const pAny = p as any;
  const direct = formatAdmissionStatusLabel(pAny.admission_status || pAny.admit_status);
  if (direct) return direct;

  const numericId = Number(p.id);
  const mappedStatus =
    Number.isFinite(numericId) && admissionStatusMap ? admissionStatusMap[numericId] : '';

  const histories = [
    ...(Array.isArray(p.bed_history) ? p.bed_history : []),
    ...(Array.isArray(pAny.bedHistory) ? pAny.bedHistory : []),
  ];
  const hasOpenHistory = histories.some((entry: any) => {
    const admitted = entry?.admitted_date || entry?.admission_date || entry?.admitted_at;
    const discharged = entry?.discharged_date || entry?.discharge_date || entry?.discharged_at;
    return Boolean(admitted) && !discharged;
  });

  if (hasActiveBedAllocation(p) || hasOpenHistory) {
    return mappedStatus === 'Under Observation' ? 'Under Observation' : 'Admitted';
  }

  if (mappedStatus) return mappedStatus;

  if (
    histories.length > 0 &&
    histories.every((entry: any) =>
      Boolean(entry?.discharged_date || entry?.discharge_date || entry?.discharged_at)
    )
  ) {
    return 'Discharged';
  }

  if (isOpdPatient(p)) return 'OPD';

  return 'Not Admitted';
}

function getAdmissionStatusBadgeClass(status: string): string {
  const lower = String(status || '').trim().toLowerCase();
  if (lower === 'admitted') {
    return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25';
  }
  if (lower === 'pending' || lower === 'recommended') {
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25';
  }
  if (lower === 'planned' || lower === 'under observation') {
    return 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25';
  }
  if (lower === 'discharged') {
    return 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/25';
  }
  return 'bg-neutral-500/10 text-neutral-600 dark:text-neutral-300 border-neutral-500/20';
}

function admissionStatusRank(status: string): number {
  const lower = String(status || '').trim().toLowerCase();
  if (lower === 'admitted' || lower === 'under observation') return 3;
  if (lower === 'pending' || lower === 'planned' || lower === 'recommended') return 2;
  if (lower === 'discharged') return 1;
  return 0;
}

function mapPatientToTableRow(
  p: PatientApi,
  admissionStatusMap?: Record<number, string>
) {
  return {
    id: p.patient_code ?? String(p.id),
    numericId: p.id,
    name: displayName(p),
    age: ageFromDob(p.dob),
    gender: p.gender,
    phone: format10DigitPhone(p.phone),
    status: p.status,
    admissionStatus: resolvePatientAdmissionStatus(p, admissionStatusMap),
    room: p.city || '—',
    doctor: p.blood_group || '—',
    risk: '—',
    lastVisit: formatDate(p.created_at),
    bed: formatBedAllocationLabel(p.bed_allocation) || '—',
  };
}

function getPhoneError(number: string): string | undefined {
  if (!number.trim()) return 'Mobile number is required.';
  if (!/^\d{10}$/.test(number)) return 'Enter exactly 10 digits.';
  if (!/^[6-9]/.test(number)) return 'Number must start with 6, 7, 8, or 9.';
  return undefined;
}

function getEmergencyPhoneError(number: string): string | undefined {
  const trimmed = number.trim();
  if (!trimmed) return undefined;
  if (!/^\d{10}$/.test(trimmed)) return 'Enter exactly 10 digits.';
  if (!/^[6-9]/.test(trimmed)) return 'Number must start with 6, 7, 8, or 9.';
  return undefined;
}

function getEmailError(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 254) return 'Email cannot exceed 254 characters.';
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(trimmed)) return 'Enter a valid email address (e.g. name@example.com).';
  const parts = trimmed.split('@');
  if (parts.length === 2) {
    const [local, domain] = parts;
    if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
      return 'Enter a valid email address.';
    }
    if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
      return 'Enter a valid email domain.';
    }
    const domainParts = domain.split('.');
    const tld = domainParts[domainParts.length - 1];
    if (/^\d+$/.test(tld)) return 'Invalid top-level domain extension.';
  }
  return undefined;
}

function getFamilyNameError(name: string): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  if (trimmed.length > 100) return 'Full name cannot exceed 100 characters.';
  if (!/^[a-zA-Z\s.'-]+$/.test(trimmed)) return 'Name can only contain letters, spaces, dots, and hyphens.';
  const lettersOnly = trimmed.replace(/[\s.'-]/g, '');
  if (lettersOnly.length < 2) return 'Full name must contain at least 2 letters.';
  const uniqueChars = new Set(lettersOnly.toLowerCase());
  if (uniqueChars.size === 1 && lettersOnly.length > 3) return 'Please enter a valid full name.';
  return undefined;
}

function getPincodeError(pincode: string): string | undefined {
  const trimmed = pincode.trim();
  if (!trimmed) return undefined;
  if (!/^\d{6}$/.test(trimmed)) return 'Pincode must be 6 digits.';
  return undefined;
}

function getWeightError(value: string, options?: { allowIncomplete?: boolean }): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (options?.allowIncomplete && /^\d+\.$/.test(trimmed)) return undefined;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return 'Enter a valid weight in kg (e.g. 72.5).';
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return 'Enter a valid weight in kg (e.g. 72.5).';
  }
  if (parsed <= 0) {
    return 'Weight must be greater than 0.';
  }
  if (parsed < 0.5 || parsed > 500) {
    return 'Weight must be between 0.5 and 500 kg.';
  }
  return undefined;
}

function getBloodPressureError(value: string, options?: { allowIncomplete?: boolean }): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/[^0-9/]/.test(trimmed) || trimmed.split('/').length > 2) {
    return 'Enter blood pressure as systolic/diastolic (e.g. 120/80).';
  }
  if (options?.allowIncomplete) {
    if (!trimmed.includes('/')) {
      if (trimmed.length <= 3) return undefined;
      return 'Enter blood pressure as systolic/diastolic (e.g. 120/80).';
    }
    if (trimmed.endsWith('/')) return undefined;
  }
  if (!/^\d{2,3}\/\d{2,3}$/.test(trimmed)) {
    return 'Enter blood pressure as systolic/diastolic (e.g. 120/80).';
  }
  const [sysRaw, diaRaw] = trimmed.split('/');
  const systolic = Number(sysRaw);
  const diastolic = Number(diaRaw);
  if (!Number.isInteger(systolic) || !Number.isInteger(diastolic)) {
    return 'Enter blood pressure as systolic/diastolic (e.g. 120/80).';
  }
  if (systolic < 50 || systolic > 250) {
    return 'Systolic pressure must be between 50 and 250.';
  }
  if (diastolic < 30 || diastolic > 150) {
    return 'Diastolic pressure must be between 30 and 150.';
  }
  if (systolic <= diastolic) {
    return 'Systolic must be greater than diastolic.';
  }
  return undefined;
}

function getAddressError(addr: string): string | undefined {
  const trimmed = addr.trim();
  if (!trimmed) {
    return 'Address is required.';
  }
  if (trimmed.length < 10) {
    return 'Address must be at least 10 characters long.';
  }
  if (trimmed.length > 255) {
    return 'Address cannot exceed 255 characters.';
  }
  const allowedRegex = /^[A-Za-z0-9\s,./#-]+$/;
  if (!allowedRegex.test(trimmed)) {
    return 'Address contains invalid characters.';
  }
  const uniqueChars = new Set(trimmed.replace(/[\s,./#-]/g, ''));
  if (uniqueChars.size <= 1) {
    return 'Please enter a valid address.';
  }
  return undefined;
}

function hasActiveFilters(
  filters: {
    gender: string;
    blood_group: string;
    city: string;
    state: string;
    status: string;
    category?: string;
  },
  fromDate = '',
  toDate = ''
) {
  return (
    filters.gender !== 'All' ||
    filters.blood_group !== 'All' ||
    filters.city.trim() !== '' ||
    filters.state.trim() !== '' ||
    filters.status !== 'All' ||
    (Boolean(filters.category) && filters.category !== 'All') ||
    fromDate !== '' ||
    toDate !== ''
  );
}

function isPatientInDateRange(patient: PatientApi, fromDateStr: string, toDateStr: string): boolean {
  if (!fromDateStr && !toDateStr) return true;

  const rawDate = patient.created_at || (patient as any).registered_at || (patient as any).created_date || (patient as any).date;
  if (!rawDate) return true;

  let pDateStr = '';
  try {
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      pDateStr = d.toISOString().split('T')[0];
    } else {
      pDateStr = String(rawDate).split('T')[0];
    }
  } catch {
    pDateStr = String(rawDate).split('T')[0];
  }

  if (!pDateStr) return true;

  if (fromDateStr && pDateStr < fromDateStr) return false;
  if (toDateStr && pDateStr > toDateStr) return false;

  return true;
}

function applyPatientListView(options: {
  fullList: PatientApi[];
  isDoctor: boolean;
  currentUser: any;
  activeRole?: string;
  doctorsList: any[];
  apptsList: any[];
  filters: {
    gender: string;
    blood_group: string;
    city: string;
    state: string;
    status: string;
    category?: string;
  };
  appliedFromDate: string;
  appliedToDate: string;
  searchQuery: string;
  page: number;
  pageSize: number;
  todayStr: string;
  ipdPatientIds?: Set<number> | null;
  todayDischargePatientIds?: Set<number> | null;
}): { items: PatientApi[]; totalCount: number; safePage: number; totalPages: number } {
  let scoped = options.fullList;
  if (options.isDoctor) {
    scoped = scoped.filter((p) =>
      isPatientAccessibleByDoctor(
        p,
        options.currentUser,
        options.doctorsList,
        options.apptsList,
        options.activeRole
      )
    );
  }

  const hasCategoryFilter = Boolean(options.filters.category && options.filters.category !== 'All');
  if (hasCategoryFilter) {
    if (options.filters.category === 'this_month') {
      scoped = scoped.filter(isThisMonthPatient);
    } else if (options.filters.category === 'today_discharge') {
      scoped = scoped.filter(
        (p) => wasDischargedToday(p, options.todayStr) || options.todayDischargePatientIds?.has(Number(p.id)) === true
      );
    } else if (options.filters.category === 'ipd') {
      scoped = scoped.filter((p) => matchesIpdCardPatient(p, options.ipdPatientIds));
    } else if (options.filters.category === 'opd') {
      scoped = scoped.filter((p) => matchesOpdCardPatient(p, options.ipdPatientIds));
    } else if (options.filters.category === 'new_today') {
      scoped = scoped.filter((p) => isNewTodayPatient(p, options.todayStr));
    }
  }

  if (options.filters.status && options.filters.status !== 'All') {
    if (options.filters.status.toLowerCase() === 'active') {
      scoped = scoped.filter((p) => p.status?.toLowerCase() === 'active');
    } else if (options.filters.status.toLowerCase() === 'inactive') {
      scoped = scoped.filter((p) => p.status?.toLowerCase() !== 'active');
    } else {
      scoped = scoped.filter((p) => p.status?.toLowerCase() === options.filters.status.toLowerCase());
    }
  }

  if (options.appliedFromDate || options.appliedToDate) {
    scoped = scoped.filter((p) => isPatientInDateRange(p, options.appliedFromDate, options.appliedToDate));
  }

  const query = options.searchQuery.toLowerCase().trim();
  if (query) {
    scoped = scoped.filter(
      (p) =>
        `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase().includes(query) ||
        (p.phone || '').includes(query) ||
        (p.email || '').toLowerCase().includes(query) ||
        (p.patient_code || '').toLowerCase().includes(query)
    );
  }

  if (options.filters.gender !== 'All') {
    scoped = scoped.filter((p) => p.gender?.toLowerCase() === options.filters.gender.toLowerCase());
  }
  if (options.filters.blood_group !== 'All') {
    scoped = scoped.filter((p) => p.blood_group === options.filters.blood_group);
  }
  if (options.filters.city.trim()) {
    const cityQuery = options.filters.city.toLowerCase().trim();
    scoped = scoped.filter((p) => (p.city || '').toLowerCase().includes(cityQuery));
  }
  if (options.filters.state.trim()) {
    const stateQuery = options.filters.state.toLowerCase().trim();
    scoped = scoped.filter((p) => (p.state || '').toLowerCase().includes(stateQuery));
  }

  const totalCount = scoped.length;
  const totalPages = Math.ceil(totalCount / options.pageSize) || 1;
  const safePage = Math.min(Math.max(1, options.page), totalPages);
  const startIndex = (safePage - 1) * options.pageSize;
  return {
    items: scoped.slice(startIndex, startIndex + options.pageSize),
    totalCount,
    safePage,
    totalPages,
  };
}

function isDoctorRoleUser(user: any, activeRole?: string): boolean {
  return (
    String(activeRole || '').toLowerCase() === 'doctor' ||
    String(user?.role || '').toLowerCase() === 'doctor' ||
    String(user?.role_name || '').toLowerCase() === 'doctor'
  );
}

function isNurseRoleUser(user: any, activeRole?: string): boolean {
  return (
    String(activeRole || '').toLowerCase() === 'nurse' ||
    String(user?.role || '').toLowerCase() === 'nurse' ||
    String(user?.role_name || '').toLowerCase() === 'nurse'
  );
}

async function resolveLoggedInNurseId(currentUser: any): Promise<number | null> {
  const cached = localStorage.getItem('nexacare_current_nurse_db_id') || localStorage.getItem('nexacare_current_nurse_numeric_id');
  if (cached && Number(cached) > 0 && Number(cached) < 1000000) {
    return Number(cached);
  }

  try {
    const res: any = await listNursesApi();
    const raw = res?.data ?? res;
    const list: any[] = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [];
    if (list.length > 0) {
      const match = list.find((n: any) => {
        if (currentUser?.id && (String(n.user_id) === String(currentUser.id) || Number(n.user_id) === Number(currentUser.id))) return true;
        if (currentUser?.dbId && (String(n.user_id) === String(currentUser.dbId) || Number(n.user_id) === Number(currentUser.dbId))) return true;
        if (currentUser?.nurseId && (String(n.id) === String(currentUser.nurseId) || String(n.nurse_code) === String(currentUser.nurseId))) return true;
        if (currentUser?.name && n.name && n.name.trim().toLowerCase() === currentUser.name.trim().toLowerCase()) return true;
        if (currentUser?.email && n.email && n.email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()) return true;
        if (currentUser?.userCode && (String(n.nurse_code) === String(currentUser.userCode) || String(n.id) === String(currentUser.userCode))) return true;
        return false;
      }) || list[0];

      if (match?.id) {
        const id = Number(match.id);
        localStorage.setItem('nexacare_current_nurse_db_id', String(id));
        return id;
      }
    }
  } catch (err) {
    console.warn('Could not resolve nurse from listNursesApi:', err);
  }

  const directId = parseNurseId(
    (currentUser as any)?.nurse_id ||
    (currentUser as any)?.nurseId ||
    (currentUser as any)?.staff_id ||
    (currentUser as any)?.staffId ||
    (currentUser as any)?.userCode ||
    currentUser?.dbId ||
    currentUser?.id
  );
  if (directId && directId > 0 && directId < 1000000) {
    return directId;
  }
  return 2;
}

function collectNonEmptyIds(...values: unknown[]): string[] {
  return [
    ...new Set(
      values
        .filter((id) => id != null && String(id).trim() !== '' && String(id) !== 'undefined' && String(id) !== 'null')
        .map((id) => String(id))
    ),
  ];
}

function normalizeDoctorPersonName(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/^dr\.\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function namesLikelyMatch(left: string, right: string): boolean {
  if (!left || !right) return false;
  return left === right || left.includes(right) || right.includes(left);
}

function resolveLoggedInDoctorIds(currentUser: any, doctorList: any[]): string[] {
  if (!currentUser) return [];
  const fromUser = collectNonEmptyIds(
    currentUser.doctor_id,
    currentUser.doctorId,
    currentUser.dbId,
    currentUser.id,
    currentUser.user_id
  );
  const curEmail = String(currentUser.email || '').toLowerCase().trim();
  const curName = normalizeDoctorPersonName(currentUser.name || currentUser.full_name || '');

  const match = (doctorList || []).find((d: any) => {
    if (!d) return false;
    const doctorIds = collectNonEmptyIds(d.id, d.doctor_id, d.user_id, d.userId);
    if (fromUser.some((id) => doctorIds.includes(id))) return true;
    if (curEmail && String(d.email || '').toLowerCase().trim() === curEmail) return true;
    const doctorName = normalizeDoctorPersonName(
      `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.name || d.full_name || ''
    );
    return namesLikelyMatch(curName, doctorName);
  });

  if (match) {
    return collectNonEmptyIds(match.id, match.doctor_id, match.user_id, match.userId, ...fromUser);
  }
  return fromUser;
}

function resolveNumericLoggedInDoctorId(currentUser: any, doctorList: any[]): number | null {
  const n = resolveLoggedInDoctorIds(currentUser, doctorList)
    .map(Number)
    .find((id) => Number.isFinite(id) && id > 0);
  return n ?? null;
}

function collectPatientAllocatedDoctorIds(patient: PatientApi): string[] {
  const p = patient as any;
  const nested = p.doctor || p.assigned_doctor || p.primary_doctor || p.physician || p.doctor_info;
  return collectNonEmptyIds(
    p.doctor_id,
    p.doctorId,
    p.assigned_doctor_id,
    p.admitting_doctor_id,
    p.attending_doctor_id,
    p.primary_doctor_id,
    p.physician_id,
    nested?.id,
    nested?.doctor_id,
    nested?.user_id
  );
}

function patientAllocationMatchesByEmailOrName(
  patient: PatientApi,
  currentUser: any
): boolean {
  const p = patient as any;
  const nested = p.doctor || p.assigned_doctor || p.primary_doctor || p.physician || p.doctor_info;
  const curEmail = String(currentUser?.email || '').toLowerCase().trim();
  const nestedEmail = String(nested?.email || p.doctor_email || '').toLowerCase().trim();
  if (curEmail && nestedEmail && curEmail === nestedEmail) return true;

  const curName = normalizeDoctorPersonName(currentUser?.name || currentUser?.full_name || '');
  const allocatedName = normalizeDoctorPersonName(
    `${nested?.first_name || ''} ${nested?.last_name || ''}`.trim() ||
    nested?.name ||
    nested?.full_name ||
    p.doctor_name ||
    p.doctorName ||
    p.assigned_doctor_name ||
    (typeof p.doctor === 'string' ? p.doctor : '') ||
    (typeof p.primaryDoctor === 'string' ? p.primaryDoctor : '')
  );
  return namesLikelyMatch(curName, allocatedName);
}

function appointmentMatchesLoggedInDoctor(
  appt: any,
  loggedInDoctorIds: string[],
  currentUser: any
): boolean {
  const apptDoctorIds = collectNonEmptyIds(
    appt?.doctor_id,
    appt?.doctorId,
    appt?.doctor?.id,
    appt?.doctor?.doctor_id,
    appt?.doctor?.user_id
  );
  if (apptDoctorIds.length > 0) {
    return apptDoctorIds.some((id) => loggedInDoctorIds.includes(id));
  }

  const curEmail = String(currentUser?.email || '').toLowerCase().trim();
  const apptEmail = String(appt?.doctor?.email || appt?.doctor_email || '').toLowerCase().trim();
  if (curEmail && apptEmail && curEmail === apptEmail) return true;

  const curName = normalizeDoctorPersonName(currentUser?.name || currentUser?.full_name || '');
  const apptName = normalizeDoctorPersonName(
    appt?.doctor_name ||
    appt?.doctorName ||
    `${appt?.doctor?.first_name || ''} ${appt?.doctor?.last_name || ''}`.trim()
  );
  return namesLikelyMatch(curName, apptName);
}

function doctorAssignedPatientsStorageKey(doctorId: string | number): string {
  return `nexacare_doctor_assigned_patients_${doctorId}`;
}

function readDoctorAssignedPatientKeys(doctorId: string | number): Set<string> {
  try {
    const raw = localStorage.getItem(doctorAssignedPatientsStorageKey(doctorId));
    const arr = raw ? JSON.parse(raw) : [];
    return new Set((Array.isArray(arr) ? arr : []).map(String).filter(Boolean));
  } catch {
    return new Set();
  }
}

function rememberDoctorAssignedPatient(
  doctorIds: Array<string | number | null | undefined>,
  patient: { id?: unknown; patient_code?: string | null }
) {
  if (patient?.id == null) return;
  const uniqueIds = [...new Set(doctorIds.map((id) => String(id || '').trim()).filter(Boolean))];
  for (const doctorId of uniqueIds) {
    const keys = readDoctorAssignedPatientKeys(doctorId);
    keys.add(String(patient.id));
    if (patient.patient_code) keys.add(String(patient.patient_code));
    try {
      localStorage.setItem(doctorAssignedPatientsStorageKey(doctorId), JSON.stringify([...keys]));
    } catch {
      // Ignore storage quota / private mode failures.
    }
  }
}

function isRememberedDoctorAssignedPatient(
  patient: PatientApi,
  currentUser: any,
  doctorList: any[]
): boolean {
  const doctorIds = resolveLoggedInDoctorIds(currentUser, doctorList);
  const numericId = resolveNumericLoggedInDoctorId(currentUser, doctorList);
  const lookupIds = [...new Set([...doctorIds, numericId != null ? String(numericId) : ''].filter(Boolean))];
  return lookupIds.some((doctorId) => {
    const keys = readDoctorAssignedPatientKeys(doctorId);
    return (
      (patient?.id != null && keys.has(String(patient.id))) ||
      Boolean(patient?.patient_code && keys.has(String(patient.patient_code)))
    );
  });
}

function formatDoctorOptionLabel(d: any): string {
  const name =
    `${d?.first_name || ''} ${d?.last_name || ''}`.trim() ||
    d?.name ||
    d?.full_name ||
    `Doctor #${d?.id ?? ''}`;
  const spec = d?.specialization || d?.department || '';
  return spec ? `${name} — ${spec}` : name;
}

function isPatientAccessibleByDoctor(
  patient: PatientApi,
  currentUser: any,
  doctorList: any[],
  doctorAppointments: any[],
  activeRole?: string
): boolean {
  if (!isDoctorRoleUser(currentUser, activeRole)) {
    return true;
  }

  const loggedInDoctorIds = resolveLoggedInDoctorIds(currentUser, doctorList);
  const allocatedDoctorIds = collectPatientAllocatedDoctorIds(patient);

  // Prefer explicit doctor allocation IDs. Never show another doctor's allocated patients.
  if (allocatedDoctorIds.length > 0) {
    return allocatedDoctorIds.some((id) => loggedInDoctorIds.includes(id));
  }

  // Doctor ID missing on the patient record — fall back to email/name on allocation data.
  if (patientAllocationMatchesByEmailOrName(patient, currentUser)) {
    return true;
  }

  // Patient created/assigned from this doctor's login (API may not persist doctor_id).
  if (isRememberedDoctorAssignedPatient(patient, currentUser, doctorList)) {
    return true;
  }

  const patientId = String(patient.id);
  const patientCode = String(patient.patient_code || '');
  return (doctorAppointments || []).some((appt: any) => {
    const apptPatientId = String(appt.patient_id || appt.patientId || appt.patient?.id || '');
    const apptPatientCode = String(appt.patient?.patient_code || appt.patient_code || '');
    const matchesPatient =
      apptPatientId === patientId ||
      (patientCode && (apptPatientId === patientCode || apptPatientCode === patientCode));
    if (!matchesPatient) return false;
    return appointmentMatchesLoggedInDoctor(appt, loggedInDoctorIds, currentUser);
  });
}

export function PatientsPage() {
  const { activeRole, currentUser } = useApp();
  const { t } = useTranslation();
  const [patients, setPatients] = useState<PatientApi[]>([]);
  const [allPatients, setAllPatients] = useState<PatientApi[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineCacheNotice, setOfflineCacheNotice] = useState<{ lastSyncedAt: number | null } | null>(null);

  // Summary Card API State Metrics
  const [totalPatientsCount, setTotalPatientsCount] = useState<number | null>(null);
  const [apiActiveCount, setApiActiveCount] = useState<number | null>(null);
  const [apiInactiveCount, setApiInactiveCount] = useState<number | null>(null);
  const [apiCityCount, setApiCityCount] = useState<number | null>(null);
  const [apiThisMonthCount, setApiThisMonthCount] = useState<number | null>(null);
  const [apiIpdCount, setApiIpdCount] = useState<number | null>(null);
  const [apiOpdCount, setApiOpdCount] = useState<number | null>(null);
  const [apiTodayDischargeCount, setApiTodayDischargeCount] = useState<number | null>(null);
  const [apiNewTodayCount, setApiNewTodayCount] = useState<number | null>(null);
  const [allPatientsForCount, setAllPatientsForCount] = useState<PatientApi[]>([]);

  const totalPatientsCountRef = useRef<number | null>(null);
  totalPatientsCountRef.current = totalPatientsCount;

  const applyPatientApiCounts = useCallback((res: any, isUnfiltered: boolean = false) => {
    if (!res) return;
    const data = res?.data ?? res;
    if (typeof data.total === 'number') {
      if (isUnfiltered || totalPatientsCountRef.current === null) {
        totalPatientsCountRef.current = data.total;
        setTotalPatientsCount(data.total);
      }
    }
    if (typeof data.active_count === 'number') {
      setApiActiveCount(data.active_count);
    }
    if (typeof data.inactive_count === 'number') {
      setApiInactiveCount(data.inactive_count);
    }
    if (typeof data.cities_count === 'number') {
      setApiCityCount(data.cities_count);
    }
    if (typeof data.this_month === 'number') {
      setApiThisMonthCount(data.this_month);
    }
    if (typeof data.ipd === 'number') {
      setApiIpdCount(data.ipd);
    }
    if (typeof data.opd === 'number') {
      setApiOpdCount(data.opd);
    }
    if (typeof data.today_discharge === 'number') {
      setApiTodayDischargeCount(data.today_discharge);
    }
    if (typeof data.new_today === 'number') {
      setApiNewTodayCount(data.new_today);
    }
  }, []);

  // Date Range Filter States
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [appliedFromDate, setAppliedFromDate] = useState('');
  const [appliedToDate, setAppliedToDate] = useState('');
  const [dateError, setDateError] = useState<string | null>(null);

  // Doctor-specific filtering data states
  const [dbDoctors, setDbDoctors] = useState<any[]>([]);
  const [dbAppointments, setDbAppointments] = useState<any[]>([]);
  const dbDoctorsRef = useRef<any[]>([]);
  const dbAppointmentsRef = useRef<any[]>([]);
  const allPatientsForCountRef = useRef<PatientApi[]>([]);
  const opdLiveLoadedRef = useRef(false);
  const ipdAppointmentPatientIdsRef = useRef<Set<number>>(new Set());
  const [ipdAppointmentPatientIds, setIpdAppointmentPatientIds] = useState<Set<number>>(new Set());
  const resolvedNurseIdRef = useRef<{ userId: string | number | null; nurseId: number } | null>(null);
  const nurseCountsLoadedRef = useRef<number | null>(null);
  const [nurseAdmissionStatusMap, setNurseAdmissionStatusMap] = useState<Record<number, string>>({});
  const nurseAdmissionLoadedRef = useRef<boolean>(false);

  const loadNurseAdmissionStatuses = useCallback(async (forceRefresh = false) => {
    if (!forceRefresh && nurseAdmissionLoadedRef.current) return;
    nurseAdmissionLoadedRef.current = true;
    try {
      const [pendingRes, apptsRes] = await Promise.allSettled([
        getPendingAdmissionsApi(),
        listAppointmentsApi({ page: 1, size: 100 }),
      ]);

      const nextMap: Record<number, string> = {};
      const recordCandidate = (pidRaw: unknown, candidateRaw: unknown) => {
        const pid = Number(pidRaw);
        const label = formatAdmissionStatusLabel(candidateRaw);
        if (!Number.isFinite(pid) || pid <= 0 || !label) return;
        const existing = nextMap[pid];
        if (!existing || admissionStatusRank(label) > admissionStatusRank(existing)) {
          nextMap[pid] = label;
        }
      };

      if (pendingRes.status === 'fulfilled' && pendingRes.value) {
        const raw: any = (pendingRes.value as any)?.data ?? pendingRes.value;
        const items: any[] = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.items)
            ? raw.items
            : Array.isArray(raw?.data)
              ? raw.data
              : [];
        items.forEach((item) => {
          const pid = item?.patient_id ?? item?.patient?.id ?? item?.patientId;
          const candidate =
            item?.admission_status || (item?.admission_recommended ? 'Pending' : '');
          recordCandidate(pid, candidate);
        });
      }

      if (apptsRes.status === 'fulfilled' && apptsRes.value) {
        const raw: any = (apptsRes.value as any)?.data ?? apptsRes.value;
        const items: any[] = Array.isArray(raw?.items)
          ? raw.items
          : Array.isArray(raw?.data?.items)
            ? raw.data.items
            : Array.isArray(raw)
              ? raw
              : [];
        items.forEach((appt) => {
          const pid = appointmentPatientId(appt);
          const candidate =
            appt?.admission_status ||
            (appt?.allocated_bed_id ? 'Admitted' : '');
          recordCandidate(pid, candidate);
        });
      }

      setNurseAdmissionStatusMap(nextMap);
    } catch {
      // Keep patient-record fallback admission status if batch enrichment fails
    }
  }, []);

  useEffect(() => {
    if (isNurseRoleUser(currentUser, activeRole)) {
      void loadNurseAdmissionStatuses(false);
    }
  }, [currentUser, activeRole, loadNurseAdmissionStatuses]);
  const todayNow = new Date();
  const todayStr = `${todayNow.getFullYear()}-${String(todayNow.getMonth() + 1).padStart(2, '0')}-${String(todayNow.getDate()).padStart(2, '0')}`;
  const applyNursePatientCounts = useCallback((nursePatients: PatientApi[], totalOverride?: number) => {
    allPatientsForCountRef.current = nursePatients;
    setAllPatientsForCount(nursePatients);
    setAllPatients(nursePatients);
    setTotalPatientsCount(typeof totalOverride === 'number' ? totalOverride : nursePatients.length);
    setApiActiveCount(nursePatients.filter((p) => String(p.status || '').trim().toLowerCase() === 'active').length);
    setApiInactiveCount(nursePatients.filter((p) => String(p.status || '').trim().toLowerCase() !== 'active').length);
    setApiThisMonthCount(nursePatients.filter(isThisMonthPatient).length);
    setApiTodayDischargeCount(nursePatients.filter((p) => wasDischargedToday(p, todayStr)).length);
    setApiIpdCount(nursePatients.filter((p) => matchesIpdCardPatient(p, ipdAppointmentPatientIdsRef.current)).length);
    setApiOpdCount(nursePatients.filter((p) => matchesOpdCardPatient(p, ipdAppointmentPatientIdsRef.current)).length);
    setApiNewTodayCount(nursePatients.filter((p) => isNewTodayPatient(p, todayStr)).length);
  }, [todayStr]);
  const [doctorScopeReady, setDoctorScopeReady] = useState(
    () => !isDoctorRoleUser(currentUser, activeRole)
  );
  const [pagination, setPagination] = useState({
    page: 1,
    size: 20,
    total: 0,
    pages: 1,
  });
  const [sortBy] = useState('created_at');
  const [sortOrder] = useState<'asc' | 'desc'>('desc');

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFilters] = useState({
    gender: 'All',
    blood_group: 'All',
    city: '',
    state: '',
    status: 'All',
    category: 'All',
  });

  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [patientDetail, setPatientDetail] = useState<PatientApi | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [history, setHistory] = useState<PatientHistoryItem[]>([]);
  const [documents, setDocuments] = useState<PatientDocument[]>([]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [documentUploading, setDocumentUploading] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState<string | number | null>(null);
  const [viewingDocId, setViewingDocId] = useState<string | number | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | number | null>(null);
  const [patientAppointments, setPatientAppointments] = useState<PatientAppointment[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [showAppointmentsView, setShowAppointmentsView] = useState(false);
  const [showVisitHistoryPopup, setShowVisitHistoryPopup] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingPatientId, setEditingPatientId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; label: string } | null>(null);
  const [isDeletingPatient, setIsDeletingPatient] = useState(false);
  const { toast } = useToast();

  const [successPopupOpen, setSuccessPopupOpen] = useState(false);
  const [successPopupConfig, setSuccessPopupConfig] = useState<{
    title: string;
    type: 'create' | 'update' | 'delete';
    patientInfo: PatientApi | null;
  } | null>(null);
  const [patientPrintPending, setPatientPrintPending] = useState<(Omit<PatientApi, 'weight'> & {
    weight?: string;
    blood_pressure?: string;
  }) | null>(null);
  const [printingPatientPdf, setPrintingPatientPdf] = useState(false);
  const [barcodeCardPatient, setBarcodeCardPatient] = useState<PatientApi | null>(null);
  const [barcodeCardFromCreate, setBarcodeCardFromCreate] = useState(false);
  const [scanPatientOpen, setScanPatientOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const ignoreSheetCloseUntilRef = useRef(0);
  const openDrawerFromScanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const patientsForScanRef = useRef<PatientApi[]>([]);
  patientsForScanRef.current = [...patients, ...allPatients];

  const documentInputRef = useRef<HTMLInputElement>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [maritalStatus, setMaritalStatus] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [allergies, setAllergies] = useState('');
  const [medicalHistory, setMedicalHistory] = useState('');
  const [chronicDisease, setChronicDisease] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [weight, setWeight] = useState('');
  const [bloodPressure, setBloodPressure] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [patientStatus, setPatientStatus] = useState<PatientStatus | ''>('');
  const [assignedDoctorId, setAssignedDoctorId] = useState('');

  const [familyName, setFamilyName] = useState('');
  const [familyRelationship, setFamilyRelationship] = useState('Spouse');
  const [familyPhone, setFamilyPhone] = useState('');
  const [familyEmail, setFamilyEmail] = useState('');
  const [familySubmitting, setFamilySubmitting] = useState(false);
  const [deletingFamilyMemberId, setDeletingFamilyMemberId] = useState<number | null>(null);
  const [familyFormErrors, setFamilyFormErrors] = useState<Record<string, string | undefined>>({});

  const [exportingPatients, setExportingPatients] = useState(false);
  const [uploadingBulkPatients, setUploadingBulkPatients] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const bulkUploadInputRef = useRef<HTMLInputElement>(null);

  const [showExportPopup, setShowExportPopup] = useState(false);
  const [exportFormat, setExportFormat] = useState<'excel' | 'pdf'>('excel');
  const [exportStatus, setExportStatus] = useState('');

  const [consentFormFile, setConsentFormFile] = useState<File | null>(null);
  const consentFormInputRef = useRef<HTMLInputElement>(null);
  const editingPatientSnapshotRef = useRef<PatientApi | null>(null);

  const [formErrors, setFormErrors] = useState<Record<string, string | undefined>>({});

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  const saveBlobAsFile = (blob: Blob, downloadName: string) => {
    const url = window.URL.createObjectURL(blob);
    const element = document.createElement('a');
    element.href = url;
    element.download = downloadName || 'patient_document';
    document.body.appendChild(element);
    element.click();
    element.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleExportPatients = async (format: 'excel' | 'pdf' = 'excel', status?: string) => {
    setExportingPatients(true);
    setShowExportPopup(false);
    try {
      const params: Record<string, string> = { format };
      if (status && status !== 'All' && status !== '--') params.status = status;
      const blob = await exportPatientsApi(params);
      const ext = format === 'pdf' ? 'pdf' : 'xlsx';
      saveBlobAsFile(blob, `patients_export_${new Date().toISOString().split('T')[0]}.${ext}`);
      showToast(`Patients exported as ${format.toUpperCase()} successfully`, 'success');
    } catch (err) {
      showApiError(err);
    } finally {
      setExportingPatients(false);
    }
  };

  const handleBulkUploadPatients = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isNurseRoleUser(currentUser, activeRole)) return;
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBulkPatients(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await uploadPatientsBulkApi(formData);
      showToast(res?.message || 'Patients uploaded successfully', 'success');
      await fetchPatients();
    } catch (err) {
      showApiError(err);
    } finally {
      setUploadingBulkPatients(false);
      e.target.value = '';
    }
  };

  const handleDownloadBulkTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const blob = await downloadPatientsBulkTemplateApi();
      saveBlobAsFile(blob, 'patients_bulk_template.xlsx');
      showToast('Template downloaded successfully', 'success');
    } catch (err) {
      showApiError(err);
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleDownloadDocument = async (docId: string | number, fileName: string, filePath?: string) => {
    if (!selectedPatientId) return;
    const numericDocId = typeof docId === 'number' ? docId : Number(docId);
    if (!Number.isFinite(numericDocId) || numericDocId <= 0) {
      showToast('Document ID is missing. Unable to download.', 'error');
      return;
    }

    setDownloadingDocId(docId);
    try {
      const { blob, filename } = await downloadPatientDocumentApi(selectedPatientId, numericDocId, filePath);
      if (!(blob instanceof Blob) || blob.size === 0) {
        throw { message: 'Empty document received from server' };
      }

      if (blob.type?.toLowerCase().includes('json')) {
        const text = await blob.text();
        try {
          const parsed = JSON.parse(text);
          showApiError(parsed, 'Failed to download document');
          return;
        } catch {
          saveBlobAsFile(new Blob([text], { type: 'application/octet-stream' }), fileName || 'patient_document');
          showToast('Document downloaded successfully', 'success');
          return;
        }
      }

      saveBlobAsFile(blob, filename || fileName || 'patient_document');
      showToast('Document downloaded successfully', 'success');
    } catch (err) {
      console.error('Download document error:', err);
      try {
        const viewRes: any = await viewPatientDocumentApi(selectedPatientId, numericDocId, filePath);
        const viewBlob = viewRes instanceof Blob ? viewRes : viewRes?.blob || viewRes?.data;
        if (viewBlob instanceof Blob && viewBlob.size > 0 && !viewBlob.type?.toLowerCase().includes('json')) {
          saveBlobAsFile(viewBlob, fileName || 'patient_document');
          showToast('Document downloaded successfully', 'success');
          return;
        }
      } catch (viewErr) {
        console.error('Download fallback via view failed:', viewErr);
      }
      showToast(getApiErrorMessage(err) || 'Failed to download document', 'error');
    } finally {
      setDownloadingDocId(null);
    }
  };

  const handleViewDocument = async (docId: string | number, _fileName: string, filePath?: string) => {
    if (!selectedPatientId) return;
    setViewingDocId(docId);
    try {
      const res: any = await viewPatientDocumentApi(selectedPatientId, docId, filePath);
      const blob = res instanceof Blob ? res : res?.blob || res?.data;
      if (blob instanceof Blob) {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        showToast('Document viewer opened', 'success');
      } else if (typeof res === 'string' && (res.startsWith('http') || res.startsWith('data:'))) {
        window.open(res, '_blank');
        showToast('Document viewer opened', 'success');
      } else if (res?.url || res?.data?.url) {
        window.open(res?.url || res?.data?.url, '_blank');
        showToast('Document viewer opened', 'success');
      } else {
        showToast('Document content unavailable to view', 'error');
      }
    } catch (err) {
      console.error('View document error:', err);
      showToast(getApiErrorMessage(err) || 'Failed to view document', 'error');
    } finally {
      setViewingDocId(null);
    }
  };

  const handleDeleteDocument = async (docId: string | number) => {
    if (isNurseRoleUser(currentUser, activeRole)) return;
    if (!selectedPatientId) return;
    if (!window.confirm('Are you sure you want to delete this document?')) return;
    setDeletingDocId(docId);
    try {
      const res: any = await deletePatientDocumentApi(selectedPatientId, docId);
      if (res?.success || res?.data?.success || res?.status === 200 || res?.message?.toLowerCase().includes('success')) {
        showToast(res?.message || 'Document deleted successfully', 'success');
        setDocuments((prev) => prev.filter((d, idx) => String(d.id ?? idx) !== String(docId)));
      } else {
        setDocuments((prev) => prev.filter((d, idx) => String(d.id ?? idx) !== String(docId)));
        showToast('Document deleted successfully', 'success');
      }
    } catch (err) {
      const msg = getApiErrorMessage(err);
      showToast(msg || 'Failed to delete document', 'error');
    } finally {
      setDeletingDocId(null);
    }
  };


  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await listDoctorsApi({ page: 1, size: 1000 });
        const items = unwrapPaginated(res).items || [];
        if (cancelled) return;
        dbDoctorsRef.current = items;
        setDbDoctors(items);
        if (isDoctorRoleUser(currentUser, activeRole)) {
          const numericDoctorId = resolveNumericLoggedInDoctorId(currentUser, items);
          const apptItems = await fetchAllAppointmentsList(
            numericDoctorId ? { doctor_id: numericDoctorId } : {}
          );
          if (cancelled) return;
          dbAppointmentsRef.current = apptItems;
          setDbAppointments(apptItems);
        }
      } catch {
        // Keep existing lists; fetchPatients will retry doctor-scoped data if refs are empty.
      } finally {
        if (!cancelled) setDoctorScopeReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeRole, currentUser?.role, currentUser?.id]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
  }, [debouncedSearch, filters, appliedFromDate, appliedToDate]);

  useEffect(() => {
    if (filters.category !== 'opd' && filters.category !== 'ipd') {
      opdLiveLoadedRef.current = false;
    }
  }, [filters.category]);

  const tableData = useMemo(() => {
    const admissionMap = isNurseRoleUser(currentUser, activeRole) ? nurseAdmissionStatusMap : undefined;
    return patients.map((p, idx) => {
      const baseRow = mapPatientToTableRow(p, admissionMap);
      return {
        ...baseRow,
        srNo: (pagination.page - 1) * pagination.size + idx + 1
      };
    });
  }, [patients, pagination.page, pagination.size, currentUser, activeRole, nurseAdmissionStatusMap]);

  const uniqueCities = useMemo(() => {
    const listToUse = allPatients.length > 0 ? allPatients : patients;
    const set = new Set(
      listToUse
        .map((p) => p.city)
        .filter((c) => isValidCity(c))
        .map((c) => c!.trim())
    );
    return Array.from(set).sort();
  }, [allPatients, patients]);

  const fetchPatients = useCallback(async (isManualRefresh = false) => {
    setLoading(true);
    setError(null);

    const presentFromCache = async (): Promise<boolean> => {
      const cached = await readOfflinePatients();
      const meta = await getOfflineMetadata('patients');
      if (!cached.length) {
        setOfflineCacheNotice(null);
        setPatients([]);
        setAllPatients([]);
        setAllPatientsForCount([]);
        allPatientsForCountRef.current = [];
        setError('No cached patient records are available offline. Connect to the network to load patients.');
        return false;
      }

      const isDoctor = isDoctorRoleUser(currentUser, activeRole);
      const view = applyPatientListView({
        fullList: cached,
        isDoctor,
        currentUser,
        activeRole,
        doctorsList: dbDoctorsRef.current,
        apptsList: dbAppointmentsRef.current,
        filters,
        appliedFromDate,
        appliedToDate,
        searchQuery: debouncedSearch,
        page: pagination.page,
        pageSize: pagination.size,
        todayStr,
        ipdPatientIds: ipdAppointmentPatientIdsRef.current,
      });

      setOfflineCacheNotice({ lastSyncedAt: meta?.lastSyncedAt ?? null });
      setAllPatients(cached);
      setAllPatientsForCount(cached);
      allPatientsForCountRef.current = cached;
      setPatients(view.items);
      setPagination((p) => ({
        ...p,
        page: view.safePage,
        total: view.totalCount,
        pages: view.totalPages,
      }));
      return true;
    };

    if (isBrowserOffline()) {
      const ok = await presentFromCache();
      if (isManualRefresh) {
        showToast(
          ok
            ? 'Showing cached patients while offline.'
            : 'No cached patient records are available offline.',
          ok ? 'success' : 'error'
        );
      }
      setLoading(false);
      return;
    }

    try {
      if (isManualRefresh) {
        clearApiCache('/patients');
        clearApiCache('/doctors');
        clearApiCache('/appointments');
      }

      const isDoctor = isDoctorRoleUser(currentUser, activeRole);
      const isNurse = isNurseRoleUser(currentUser, activeRole);
      if (isDoctor && (isManualRefresh || dbDoctorsRef.current.length === 0 || dbAppointmentsRef.current.length === 0)) {
        try {
          const docRes = await listDoctorsApi({ page: 1, size: 1000 });
          const docItems = unwrapPaginated(docRes).items || [];
          dbDoctorsRef.current = docItems;
          setDbDoctors(docItems);
          const numericDoctorId = resolveNumericLoggedInDoctorId(currentUser, docItems);
          const apptItems = await fetchAllAppointmentsList(
            numericDoctorId ? { doctor_id: numericDoctorId } : {}
          );
          dbAppointmentsRef.current = apptItems;
          setDbAppointments(apptItems);
        } catch { }
      }

      // Do not server-filter GET /patients by doctor_id. Newly created patients have no
      // allocation yet, so that query hides them from the doctor list while Admin still sees them.
      const doctorQuery = {};

      let fullList = allPatientsForCountRef.current.length > 0 ? allPatientsForCountRef.current : allPatientsForCount;

      if (isNurse) {
        if (isManualRefresh) {
          clearApiCache('/nurses');
          nurseCountsLoadedRef.current = null;
          void loadNurseAdmissionStatuses(true);
        }
        const currentUid = currentUser?.id ?? null;
        let nurseId: number | null =
          !isManualRefresh &&
            resolvedNurseIdRef.current &&
            resolvedNurseIdRef.current.userId === currentUid
            ? resolvedNurseIdRef.current.nurseId
            : null;
        if (!nurseId) {
          nurseId = await resolveLoggedInNurseId(currentUser);
          if (nurseId) {
            resolvedNurseIdRef.current = { userId: currentUid, nurseId };
          }
        }

        if (!nurseId) {
          setPatients([]);
          setPagination((p) => ({ ...p, page: 1, total: 0, pages: 1 }));
          return;
        }

        const searchActive = Boolean(debouncedSearch.trim());
        const hasCategoryFilter = Boolean(filters.category && filters.category !== 'All');
        const hasLocalOnlyFilter = Boolean(
          searchActive ||
          hasCategoryFilter ||
          appliedFromDate ||
          appliedToDate ||
          filters.city.trim() ||
          filters.state.trim()
        );

        const serverStatus =
          filters.status && filters.status !== 'All' ? filters.status.trim().toLowerCase() : undefined;
        const serverGender =
          filters.gender && filters.gender !== 'All' ? filters.gender.trim() : undefined;
        const serverBloodGroup =
          filters.blood_group && filters.blood_group !== 'All' ? filters.blood_group.trim() : undefined;
        const hasServerFilter = Boolean(serverStatus || serverGender || serverBloodGroup);

        const nurseQueryParams = {
          page: hasLocalOnlyFilter ? 1 : pagination.page,
          size: hasLocalOnlyFilter ? 100 : pagination.size,
          ...(serverStatus ? { status: serverStatus } : {}),
          ...(serverGender ? { gender: serverGender } : {}),
          ...(serverBloodGroup ? { blood_group: serverBloodGroup } : {}),
          sort_by: sortBy || 'created_at',
          sort_order: sortOrder || 'desc',
        };

        const filteredRes = await listNursePatientsApi(nurseId, nurseQueryParams);
        const paginated = unwrapPaginated(filteredRes);
        const serverItems = (paginated.items || []).filter((p) => !p.is_deleted);

        // Keep top summary KPI cards synchronized with the unfiltered assigned patient dataset
        if (!hasServerFilter && !hasLocalOnlyFilter && serverItems.length >= (paginated.total ?? serverItems.length)) {
          applyNursePatientCounts(serverItems, paginated.total);
          nurseCountsLoadedRef.current = nurseId;
          if (serverItems.length > 0) {
            void replaceOfflinePatients(serverItems);
          }
        } else if (isManualRefresh || nurseCountsLoadedRef.current !== nurseId) {
          try {
            const unfilteredRes = await listNursePatientsApi(nurseId, {
              page: 1,
              size: 100,
              sort_by: 'created_at',
              sort_order: 'desc',
            });
            const unfilteredPaginated = unwrapPaginated(unfilteredRes);
            const allAssigned = (unfilteredPaginated.items || []).filter((p) => !p.is_deleted);
            applyNursePatientCounts(allAssigned, unfilteredPaginated.total);
            nurseCountsLoadedRef.current = nurseId;
            if (allAssigned.length > 0) {
              void replaceOfflinePatients(allAssigned);
            }
          } catch {
            // keep existing summary counts if unfiltered fetch fails
          }
        }

        if (!hasLocalOnlyFilter) {
          const effectiveTotal = typeof paginated.total === 'number' ? paginated.total : serverItems.length;
          const effectiveSize = paginated.size || pagination.size || 20;
          const effectivePages =
            typeof paginated.pages === 'number' && paginated.pages > 0
              ? paginated.pages
              : Math.max(1, Math.ceil(effectiveTotal / effectiveSize));
          setPatients(serverItems);
          setPagination((p) => ({
            ...p,
            page: paginated.page || pagination.page,
            size: effectiveSize,
            total: effectiveTotal,
            pages: effectivePages,
          }));
        } else {
          let todayDischargePatientIds: Set<number> | null = null;
          if (
            (filters.category === 'ipd' || filters.category === 'opd' || ipdAppointmentPatientIdsRef.current.size === 0)
          ) {
            const ids = await loadIpdCardPatientIds();
            ipdAppointmentPatientIdsRef.current = ids;
            setIpdAppointmentPatientIds(ids);
          }
          const ipdPatientIds = ipdAppointmentPatientIdsRef.current;
          if (filters.category === 'today_discharge') {
            todayDischargePatientIds = await collectBackendTodayDischargePatientIds(todayStr);
          }

          let scoped = serverItems;
          if (hasCategoryFilter) {
            if (filters.category === 'this_month') {
              scoped = scoped.filter(isThisMonthPatient);
            } else if (filters.category === 'today_discharge') {
              scoped = scoped.filter(
                (p) => wasDischargedToday(p, todayStr) || todayDischargePatientIds?.has(Number(p.id)) === true
              );
            } else if (filters.category === 'ipd') {
              scoped = scoped.filter((p) => matchesIpdCardPatient(p, ipdPatientIds));
            } else if (filters.category === 'opd') {
              scoped = scoped.filter((p) => matchesOpdCardPatient(p, ipdPatientIds));
            } else if (filters.category === 'new_today') {
              scoped = scoped.filter((p) => isNewTodayPatient(p, todayStr));
            }
          }

          if (appliedFromDate || appliedToDate) {
            scoped = scoped.filter((p) => isPatientInDateRange(p, appliedFromDate, appliedToDate));
          }

          if (searchActive) {
            const query = debouncedSearch.toLowerCase().trim();
            scoped = scoped.filter(
              (p) =>
                `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase().includes(query) ||
                (p.phone || '').includes(query) ||
                (p.email || '').toLowerCase().includes(query) ||
                (p.patient_code || '').toLowerCase().includes(query)
            );
          }

          if (filters.city.trim()) {
            const cityQuery = filters.city.toLowerCase().trim();
            scoped = scoped.filter((p) => (p.city || '').toLowerCase().includes(cityQuery));
          }
          if (filters.state.trim()) {
            const stateQuery = filters.state.toLowerCase().trim();
            scoped = scoped.filter((p) => (p.state || '').toLowerCase().includes(stateQuery));
          }

          const totalCount = scoped.length;
          const totalPages = Math.ceil(totalCount / pagination.size) || 1;
          const safePage = Math.min(Math.max(1, pagination.page), totalPages);
          const startIndex = (safePage - 1) * pagination.size;
          const sliced = scoped.slice(startIndex, startIndex + pagination.size);

          setPatients(sliced);
          setPagination((p) => ({
            ...p,
            page: safePage,
            total: totalCount,
            pages: totalPages,
          }));
        }

        setOfflineCacheNotice(null);
        if (selectedPatientId) {
          refreshDrawerData(selectedPatientId).catch(() => { });
        }
        if (isManualRefresh) {
          showToast(t('patientsPage.toasts.refreshSuccess'), 'success');
        }
        return;
      } else {
        // IPD/OPD cards share one live patient set so the filtered table matches the card counts.
        const refreshIpdOpdLive =
          (filters.category === 'opd' || filters.category === 'ipd') &&
          (isManualRefresh || !opdLiveLoadedRef.current);
        if (fullList.length === 0 || isManualRefresh || refreshIpdOpdLive) {
          try {
            if (isManualRefresh || refreshIpdOpdLive) {
              clearApiCache('/patients');
              clearApiCache('/appointments');
            }
            const { items: fullItems, res: fullRes } = await fetchAllPatientsList(doctorQuery);
            if (fullItems.length > 0) {
              fullList = fullItems;
              allPatientsForCountRef.current = fullItems;
              setAllPatientsForCount(fullItems);
              setAllPatients(fullItems);
              applyPatientApiCounts(fullRes, true);
            }
            if (filters.category === 'opd' || filters.category === 'ipd') {
              opdLiveLoadedRef.current = true;
            }
          } catch (fetchErr) {
            console.warn('Could not fetch full patient list, falling back to paginated list:', fetchErr);
          }
        }
      }

      const activeFiltersExist = hasActiveFilters(filters, appliedFromDate, appliedToDate);
      const searchActive = Boolean(debouncedSearch.trim());
      const hasCategoryFilter = Boolean(filters.category && filters.category !== 'All');

      let todayDischargePatientIds: Set<number> | null = null;
      if (isManualRefresh || ipdAppointmentPatientIdsRef.current.size === 0) {
        const ids = await loadIpdCardPatientIds();
        ipdAppointmentPatientIdsRef.current = ids;
        setIpdAppointmentPatientIds(ids);
      }
      const ipdPatientIds = ipdAppointmentPatientIdsRef.current;
      if (filters.category === 'today_discharge') {
        todayDischargePatientIds = await collectBackendTodayDischargePatientIds(todayStr);
      }

      let items: PatientApi[] = [];
      let totalCount = 0;

      // Doctor and Nurse roles need client-side scoping, and category card filters (IPD, OPD, etc.) need scoped dataset
      const shouldUseClientDataset = isDoctor || isNurse || hasCategoryFilter;

      if (shouldUseClientDataset && (fullList.length > 0 || isNurse)) {
        if (fullList.length === 0 && isNurse) {
          setPatients([]);
          setPagination((p) => ({
            ...p,
            page: 1,
            total: 0,
            pages: 1,
          }));
          return;
        }
        const doctorsList = dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors;
        const apptsList = dbAppointmentsRef.current.length ? dbAppointmentsRef.current : dbAppointments;
        let scoped = fullList;
        if (isDoctor) {
          scoped = scoped.filter((p) => isPatientAccessibleByDoctor(p, currentUser, doctorsList, apptsList, activeRole));
        }

        // 1. Category card filter (IPD, OPD, Today Discharge, This Month, New Today)
        if (hasCategoryFilter) {
          if (filters.category === 'this_month') {
            scoped = scoped.filter(isThisMonthPatient);
          } else if (filters.category === 'today_discharge') {
            scoped = scoped.filter(
              (p) => wasDischargedToday(p, todayStr) || todayDischargePatientIds?.has(Number(p.id)) === true
            );
          } else if (filters.category === 'ipd') {
            scoped = scoped.filter((p) => matchesIpdCardPatient(p, ipdPatientIds));
          } else if (filters.category === 'opd') {
            scoped = scoped.filter((p) => matchesOpdCardPatient(p, ipdPatientIds));
          } else if (filters.category === 'new_today') {
            scoped = scoped.filter((p) => isNewTodayPatient(p, todayStr));
          }
        }

        // 2. Status card filter (Active, Inactive, or dropdown)
        if (filters.status && filters.status !== 'All') {
          if (filters.status.toLowerCase() === 'active') {
            scoped = scoped.filter((p) => p.status?.toLowerCase() === 'active');
          } else if (filters.status.toLowerCase() === 'inactive') {
            scoped = scoped.filter((p) => p.status?.toLowerCase() !== 'active');
          } else {
            scoped = scoped.filter((p) => p.status?.toLowerCase() === filters.status.toLowerCase());
          }
        }

        // 3. Date range filter
        if (appliedFromDate || appliedToDate) {
          scoped = scoped.filter((p) => isPatientInDateRange(p, appliedFromDate, appliedToDate));
        }

        // 4. Search filter
        if (searchActive) {
          const query = debouncedSearch.toLowerCase().trim();
          scoped = scoped.filter(
            (p) =>
              `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase().includes(query) ||
              (p.phone || '').includes(query) ||
              (p.email || '').toLowerCase().includes(query) ||
              (p.patient_code || '').toLowerCase().includes(query)
          );
        }

        // 5. Dropdown filters: Gender, Blood Group, City, State
        if (filters.gender !== 'All') {
          scoped = scoped.filter((p) => p.gender?.toLowerCase() === filters.gender.toLowerCase());
        }
        if (filters.blood_group !== 'All') {
          scoped = scoped.filter((p) => p.blood_group === filters.blood_group);
        }
        if (filters.city.trim()) {
          const cityQuery = filters.city.toLowerCase().trim();
          scoped = scoped.filter((p) => (p.city || '').toLowerCase().includes(cityQuery));
        }
        if (filters.state.trim()) {
          const stateQuery = filters.state.toLowerCase().trim();
          scoped = scoped.filter((p) => (p.state || '').toLowerCase().includes(stateQuery));
        }

        totalCount = scoped.length;
        const totalPages = Math.ceil(totalCount / pagination.size) || 1;
        const safePage = Math.min(Math.max(1, pagination.page), totalPages);
        const startIndex = (safePage - 1) * pagination.size;
        items = scoped.slice(startIndex, startIndex + pagination.size);

        setPatients(items);
        setPagination((p) => ({
          ...p,
          page: safePage,
          total: totalCount,
          pages: totalPages,
        }));
      } else {
        const dateParams: Record<string, string> = {};
        if (appliedFromDate) dateParams.from_date = appliedFromDate;
        if (appliedToDate) dateParams.to_date = appliedToDate;

        let res;
        if (searchActive) {
          try {
            res = await searchPatientsApi({
              q: debouncedSearch.trim(),
              page: pagination.page,
              size: pagination.size,
              ...dateParams,
              ...doctorQuery,
            });
          } catch (searchErr) {
            console.warn('searchPatientsApi error, falling back to listPatientsApi:', searchErr);
            res = await listPatientsApi({
              page: pagination.page,
              size: pagination.size,
              sort_by: sortBy,
              sort_order: sortOrder,
              ...dateParams,
              ...doctorQuery,
            });
          }
        } else if (activeFiltersExist) {
          const filterParams: Record<string, any> = {
            page: pagination.page,
            size: pagination.size,
            ...dateParams,
            ...doctorQuery,
          };
          if (filters.gender !== 'All') filterParams.gender = filters.gender;
          if (filters.blood_group !== 'All') filterParams.blood_group = filters.blood_group;
          if (filters.city.trim()) filterParams.city = filters.city.trim();
          if (filters.state.trim()) filterParams.state = filters.state.trim();
          if (filters.status !== 'All') filterParams.status = filters.status;

          try {
            res = await filterPatientsApi(filterParams);
          } catch (err) {
            console.warn('filterPatientsApi error, falling back to listPatientsApi:', err);
            res = await listPatientsApi({
              page: pagination.page,
              size: pagination.size,
              sort_by: sortBy,
              sort_order: sortOrder,
              ...dateParams,
              ...doctorQuery,
            });
          }
        } else {
          res = await listPatientsApi({
            page: pagination.page,
            size: pagination.size,
            sort_by: sortBy,
            sort_order: sortOrder,
            ...dateParams,
            ...doctorQuery,
          });
        }

        applyPatientApiCounts(res, !searchActive && !activeFiltersExist);
        const paginated = unwrapPaginated(res);
        let fallbackItems = (paginated.items || []).filter((p) => !p.is_deleted);
        if (isDoctor) {
          const doctorsList = dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors;
          const apptsList = dbAppointmentsRef.current.length ? dbAppointmentsRef.current : dbAppointments;
          fallbackItems = fallbackItems.filter((p) =>
            isPatientAccessibleByDoctor(p, currentUser, doctorsList, apptsList, activeRole)
          );
        }

        // Apply category filter in fallback if needed
        if (filters.category && filters.category !== 'All') {
          if (filters.category === 'this_month') {
            fallbackItems = fallbackItems.filter(isThisMonthPatient);
          } else if (filters.category === 'today_discharge') {
            fallbackItems = fallbackItems.filter(
              (p) => wasDischargedToday(p, todayStr) || todayDischargePatientIds?.has(Number(p.id)) === true
            );
          } else if (filters.category === 'ipd') {
            fallbackItems = fallbackItems.filter((p) => matchesIpdCardPatient(p, ipdPatientIds));
          } else if (filters.category === 'opd') {
            fallbackItems = fallbackItems.filter((p) => matchesOpdCardPatient(p, ipdPatientIds));
          } else if (filters.category === 'new_today') {
            fallbackItems = fallbackItems.filter((p) => isNewTodayPatient(p, todayStr));
          }
          items = fallbackItems;
          setPatients(items);
          setPagination((p) => ({
            ...p,
            total: items.length,
            pages: Math.ceil(items.length / pagination.size) || 1,
          }));
        } else {
          items = fallbackItems;
          setPatients(items);
          setPagination((p) => ({
            ...p,
            page: paginated.page || p.page,
            size: paginated.size || p.size,
            total: typeof paginated.total === 'number' ? paginated.total : items.length,
            pages: typeof paginated.pages === 'number' ? paginated.pages : (Math.ceil((paginated.total || items.length) / (paginated.size || p.size)) || 1),
          }));
        }
      }

      setOfflineCacheNotice(null);

      const catalogToCache = fullList.length > 0 ? fullList : items;
      if (catalogToCache.length > 0) {
        if (fullList.length > 0) {
          void replaceOfflinePatients(fullList);
        } else {
          void saveOfflinePatients(items);
        }
      }

      if (selectedPatientId) {
        refreshDrawerData(selectedPatientId).catch(() => { });
      }

      if (isManualRefresh) {
        showToast(t('patientsPage.toasts.refreshSuccess'), 'success');
      }
    } catch (err) {
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        const ok = await presentFromCache();
        if (!ok) {
          const msg = getApiErrorMessage(err);
          setError('No cached patient records are available offline. Connect to the network to load patients.');
          setPatients([]);
          if (isManualRefresh) {
            showToast(msg || t('patientsPage.toasts.refreshFailed'), 'error');
          }
        } else if (isManualRefresh) {
          showToast('Showing cached patients while offline.', 'success');
        }
      } else {
        const msg = getApiErrorMessage(err);
        setError(msg);
        setPatients([]);
        setOfflineCacheNotice(null);
        if (isManualRefresh) {
          showToast(msg || t('patientsPage.toasts.refreshFailed'), 'error');
        } else if (msg.toLowerCase().includes('authenticated')) {
          showToast(t('patientsPage.toasts.loginRequired'), 'error');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.size,
    debouncedSearch,
    filters,
    appliedFromDate,
    appliedToDate,
    activeRole,
    currentUser?.role,
    currentUser?.id,
    currentUser?.email,
    sortBy,
    sortOrder,
    showToast,
    applyPatientApiCounts,
    applyNursePatientCounts,
    todayStr,
    doctorScopeReady,
  ]);

  useEffect(() => {
    fetchPatients(false);
  }, [fetchPatients]);

  useEffect(() => {
    const fetchAllForCount = async () => {
      if (isNurseRoleUser(currentUser, activeRole)) {
        return;
      }
      if (isDoctorRoleUser(currentUser, activeRole) && !doctorScopeReady) {
        return;
      }
      try {
        const { items, res } = await fetchAllPatientsList({});
        if (res) {
          applyPatientApiCounts(res, true);
        }
        if (items.length > 0) {
          allPatientsForCountRef.current = items;
          setAllPatientsForCount(items);
          setAllPatients(items);
        }
      } catch {
        // silently fail, fallback to paginated counts
      }
    };
    fetchAllForCount();
  }, [applyPatientApiCounts, currentUser?.id, currentUser?.role, activeRole, doctorScopeReady]);

  const handleApplyDateFilter = () => {
    if (fromDate && toDate && fromDate > toDate) {
      const msg = t('patientsPage.toasts.fromDateError');
      setDateError(msg);
      showToast(msg, 'error');
      return;
    }
    setDateError(null);
    setAppliedFromDate(fromDate);
    setAppliedToDate(toDate);
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const resetFilters = () => {
    setFromDate('');
    setToDate('');
    setAppliedFromDate('');
    setAppliedToDate('');
    setDateError(null);
    setFilters({
      gender: 'All',
      blood_group: 'All',
      city: '',
      state: '',
      status: 'All',
      category: 'All',
    });
    setSearchQuery('');
    setDebouncedSearch('');
    setPagination((p) => ({ ...p, page: 1 }));
  };

  const resetForm = () => {
    setFirstName('');
    setLastName('');
    setGender('');
    setDob('');
    setBloodGroup('');
    setMaritalStatus('');
    setPhone('');
    setEmail('');
    setAddress('');
    setCity('');
    setState('');
    setPincode('');
    setEmergencyName('');
    setEmergencyPhone('');
    setAllergies('');
    setMedicalHistory('');
    setChronicDisease('');
    setDiagnosis('');
    setWeight('');
    setBloodPressure('');
    setPreferredLanguage('');
    setPatientStatus('');
    setAssignedDoctorId('');
    setConsentFormFile(null);
    setFormErrors({});
    editingPatientSnapshotRef.current = null;
  };

  const appendOptionalField = (formData: FormData, key: string, value?: string | number | null) => {
    if (value === undefined || value === null) return;
    const asString = String(value).trim();
    if (!asString) return;
    formData.append(key, asString);
  };

  const fillPatientFormData = (formData: FormData, source: {
    first_name?: string | null;
    last_name?: string | null;
    gender?: string | null;
    dob?: string | null;
    status?: string | null;
    blood_group?: string | null;
    marital_status?: string | null;
    phone?: string | null;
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
    weight?: string | number | null;
    blood_pressure?: string | null;
    preferred_language?: string | null;
    insurance_provider?: string | null;
    insurance_number?: string | null;
    patient_code?: string | null;
    condition_status?: string | null;
    guardian_patient_id?: number | null;
    relationship_to_guardian?: string | null;
    doctor_id?: number | null;
  }, consentFile?: File | null) => {
    formData.append('first_name', (source.first_name || '').trim());
    formData.append('last_name', (source.last_name || '').trim());
    appendOptionalField(formData, 'gender', source.gender);
    appendOptionalField(formData, 'dob', source.dob?.split('T')[0] ?? source.dob);
    appendOptionalField(formData, 'status', source.status);
    formData.append('diagnosis', (source.diagnosis || '').trim());
    appendOptionalField(formData, 'blood_group', source.blood_group);
    appendOptionalField(formData, 'marital_status', source.marital_status);
    appendOptionalField(formData, 'phone', source.phone);
    appendOptionalField(formData, 'email', source.email);
    appendOptionalField(formData, 'address', source.address);
    appendOptionalField(formData, 'city', source.city);
    appendOptionalField(formData, 'state', source.state);
    appendOptionalField(formData, 'pincode', source.pincode);
    appendOptionalField(formData, 'emergency_contact_name', source.emergency_contact_name);
    appendOptionalField(formData, 'emergency_contact_number', source.emergency_contact_number);
    appendOptionalField(formData, 'allergies', source.allergies);
    appendOptionalField(formData, 'medical_history', source.medical_history);
    appendOptionalField(formData, 'chronic_disease', source.chronic_disease);
    if (source.weight !== undefined && source.weight !== null && String(source.weight).trim() !== '') {
      const parsedWeight = Number(source.weight);
      if (!Number.isNaN(parsedWeight)) {
        appendOptionalField(formData, 'weight', parsedWeight);
      }
    }
    appendOptionalField(formData, 'blood_pressure', source.blood_pressure);
    appendOptionalField(formData, 'preferred_language', source.preferred_language);
    appendOptionalField(formData, 'insurance_provider', source.insurance_provider);
    appendOptionalField(formData, 'insurance_number', source.insurance_number);
    appendOptionalField(formData, 'patient_code', source.patient_code);
    appendOptionalField(formData, 'condition_status', source.condition_status);
    if (source.guardian_patient_id) {
      appendOptionalField(formData, 'guardian_patient_id', source.guardian_patient_id);
    }
    appendOptionalField(formData, 'relationship_to_guardian', source.relationship_to_guardian);
    appendOptionalField(formData, 'doctor_id', source.doctor_id);
    if (consentFile) formData.append('consent_form', consentFile);
    return formData;
  };

  const buildPatientFields = (existing?: PatientApi | null) => {
    const doctorsList = dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors;
    const creatingDoctorId = isDoctorRoleUser(currentUser, activeRole)
      ? resolveNumericLoggedInDoctorId(currentUser, doctorsList)
      : assignedDoctorId
        ? Number(assignedDoctorId)
        : null;
    return fillPatientFormData(new FormData(), {
      first_name: firstName,
      last_name: lastName,
      gender,
      dob,
      status: patientStatus,
      blood_group: bloodGroup,
      marital_status: maritalStatus,
      phone,
      email,
      address,
      city,
      state,
      pincode,
      emergency_contact_name: emergencyName,
      emergency_contact_number: emergencyPhone,
      allergies,
      medical_history: medicalHistory,
      chronic_disease: chronicDisease,
      diagnosis,
      weight,
      blood_pressure: bloodPressure,
      preferred_language: preferredLanguage,
      patient_code: existing?.patient_code,
      condition_status: existing?.condition_status,
      guardian_patient_id: existing?.guardian_patient_id,
      relationship_to_guardian: existing?.relationship_to_guardian,
      doctor_id: creatingDoctorId,
    }, consentFormFile);
  };

  const openAddModal = () => {
    if (isNurseRoleUser(currentUser, activeRole)) return;
    setModalMode('add');
    setEditingPatientId(null);
    resetForm();
    setShowModal(true);
  };

  const populateFormFields = (patient: PatientApi) => {
    let fName = patient.first_name || '';
    let lName = patient.last_name || '';
    if (!fName && patient.name) {
      const parts = patient.name.split(' ');
      fName = parts[0] || '';
      lName = parts.slice(1).join(' ') || '';
    }
    setFirstName(fName);
    setLastName(lName);
    setGender(patient.gender || '');
    setDob(patient.dob?.split('T')[0] ?? patient.dob ?? '');
    const validBloodGroup =
      patient.blood_group && (BLOOD_GROUPS as readonly string[]).includes(patient.blood_group)
        ? patient.blood_group
        : '';
    setBloodGroup(validBloodGroup);
    setMaritalStatus(patient.marital_status ?? '');
    let cleanPhone = (patient.phone || '').replace(/\D/g, '');
    if (cleanPhone.length > 10) cleanPhone = cleanPhone.slice(-10);
    setPhone(cleanPhone);
    setEmail(patient.email ?? '');
    setAddress(patient.address ?? '');
    setCity(patient.city ?? '');
    setState(patient.state ?? '');
    setPincode(patient.pincode ?? '');
    setEmergencyName(
      patient.emergency_contact_name ||
      (patient as any).emergencyContactName ||
      (patient as any).emergency_contact ||
      ''
    );
    let cleanEmergencyPhone = (
      patient.emergency_contact_number ||
      (patient as any).emergencyContactNumber ||
      (patient as any).emergency_contact_phone ||
      (patient as any).emergencyContactPhone ||
      ''
    ).replace(/\D/g, '');
    if (cleanEmergencyPhone.length > 10) cleanEmergencyPhone = cleanEmergencyPhone.slice(-10);
    setEmergencyPhone(cleanEmergencyPhone);
    setAllergies(patient.allergies ?? '');
    setMedicalHistory(patient.medical_history ?? '');
    setChronicDisease(patient.chronic_disease ?? '');
    setDiagnosis(patient.diagnosis ?? '');
    setWeight(String((patient as any).weight ?? ''));
    setBloodPressure(String((patient as any).blood_pressure ?? (patient as any).bp ?? ''));
    setPreferredLanguage(patient.preferred_language ?? 'English');
    setPatientStatus((patient.status as PatientStatus) || '');
    setAssignedDoctorId(
      collectPatientAllocatedDoctorIds(patient)[0] ||
        String((patient as any).doctor_id || (patient as any).assigned_doctor_id || '')
    );
    editingPatientSnapshotRef.current = patient;
  };

  const openEditModal = async (patient: PatientApi) => {
    if (isNurseRoleUser(currentUser, activeRole)) return;
    setModalMode('edit');
    setEditingPatientId(patient.id);
    populateFormFields(patient);
    setConsentFormFile(null);
    setFormErrors({});
    setShowModal(true);

    try {
      const res = await getPatientByIdApi(patient.id);
      const detail = normalizePatientRecord(res?.data ?? res);
      if (detail) {
        populateFormFields(detail);
      }
    } catch {
      // Keep initial populated fields if fetch fails
    }
  };

  const validateForm = () => {
    const errors: Record<string, string | undefined> = {
      firstName: !firstName.trim() ? 'First name is required.' : undefined,
      lastName: !lastName.trim() ? 'Last name is required.' : undefined,
      phone: getPhoneError(phone),
      email: getEmailError(email),
      address: address.trim() ? getAddressError(address) : undefined,
      pincode: getPincodeError(pincode),
      emergencyPhone: getEmergencyPhoneError(emergencyPhone),
      diagnosis: !diagnosis.trim() ? 'Diagnosis is required.' : undefined,
      weight: getWeightError(weight),
      bloodPressure: getBloodPressureError(bloodPressure),
    };
    if (dob && new Date(dob) > new Date()) {
      errors.dob = 'Date of birth cannot be in the future.';
    }
    setFormErrors(errors);
    return !Object.values(errors).some(Boolean);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload = buildPatientFields(modalMode === 'edit' ? editingPatientSnapshotRef.current : null);
      const applyOfflinePatientWrite = async () => {
        const now = new Date().toISOString();
        if (modalMode === 'add') {
          const localId = createTempPatientId();
          const localPatient: PatientApi = {
            id: localId,
            first_name: firstName,
            last_name: lastName,
            gender,
            dob,
            phone,
            email,
            address,
            city,
            state,
            pincode,
            blood_group: bloodGroup,
            marital_status: maritalStatus,
            emergency_contact_name: emergencyName,
            emergency_contact_number: emergencyPhone,
            allergies,
            medical_history: medicalHistory,
            chronic_disease: chronicDisease,
            diagnosis,
            weight: weight ? Number(weight) : null,
            blood_pressure: bloodPressure,
            preferred_language: preferredLanguage,
            status: (patientStatus || 'active') as PatientApi['status'],
            created_at: now,
            updated_at: now,
          };
          const doctorsList = dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors;
          const assignmentIds = isDoctorRoleUser(currentUser, activeRole)
            ? resolveLoggedInDoctorIds(currentUser, doctorsList)
            : assignedDoctorId
              ? [assignedDoctorId]
              : [];
          rememberDoctorAssignedPatient(assignmentIds, localPatient);
          await saveOfflinePatients([localPatient]);
          await enqueueOfflineMutation({
            entity: 'patients',
            action: 'create',
            apiKind: 'create',
            localId,
            payload: serializeFormData(payload),
          });
        } else if (editingPatientId != null) {
          const existing =
            patients.find((p) => p.id === editingPatientId) ||
            allPatients.find((p) => p.id === editingPatientId) ||
            editingPatientSnapshotRef.current;
          const updated: PatientApi = {
            ...(existing as PatientApi),
            id: editingPatientId,
            first_name: firstName,
            last_name: lastName,
            gender,
            dob,
            phone,
            email,
            address,
            city,
            state,
            pincode,
            blood_group: bloodGroup,
            marital_status: maritalStatus,
            emergency_contact_name: emergencyName,
            emergency_contact_number: emergencyPhone,
            allergies,
            medical_history: medicalHistory,
            chronic_disease: chronicDisease,
            diagnosis,
            weight: weight ? Number(weight) : null,
            blood_pressure: bloodPressure,
            preferred_language: preferredLanguage,
            status: (patientStatus || existing?.status || 'active') as PatientApi['status'],
            updated_at: now,
          };
          await saveOfflinePatients([updated]);
          await enqueueOfflineMutation({
            entity: 'patients',
            action: 'update',
            apiKind: 'update',
            localId: editingPatientId,
            payload: serializeFormData(payload),
          });
        }
        showToast('Saved on this device. It will sync when you are back online.', 'success');
        setShowModal(false);
        resetForm();
        await fetchPatients(true);
      };

      if (isBrowserOffline()) {
        await applyOfflinePatientWrite();
        return;
      }

      if (modalMode === 'add') {
        const res = await createPatientApi(payload);
        const patient = normalizePatientRecord(res?.data ?? res);
        if (res?.success !== false && patient) {
          const doctorsList = dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors;
          const creatingDoctorId = isDoctorRoleUser(currentUser, activeRole)
            ? resolveNumericLoggedInDoctorId(currentUser, doctorsList)
            : assignedDoctorId
              ? Number(assignedDoctorId)
              : null;
          const registeredPatient: PatientApi = {
            ...patient,
            first_name: firstName,
            last_name: lastName,
            gender,
            dob,
            blood_group: bloodGroup,
            marital_status: maritalStatus,
            phone,
            email,
            address,
            city,
            state,
            pincode,
            emergency_contact_name: emergencyName,
            emergency_contact_number: emergencyPhone,
            allergies,
            medical_history: medicalHistory,
            chronic_disease: chronicDisease,
            diagnosis,
            preferred_language: preferredLanguage,
            status: patientStatus || patient.status,
            ...(creatingDoctorId
              ? { doctor_id: (patient as any).doctor_id ?? creatingDoctorId }
              : {}),
          } as PatientApi;
          const assignmentIds = isDoctorRoleUser(currentUser, activeRole)
            ? resolveLoggedInDoctorIds(currentUser, doctorsList)
            : assignedDoctorId
              ? [assignedDoctorId]
              : [];
          rememberDoctorAssignedPatient(
            [...assignmentIds, creatingDoctorId],
            registeredPatient
          );
          if (!isTempOrUnsavedPatientId(registeredPatient.id) && encodePatientBarcodeValue(registeredPatient)) {
            setBarcodeCardFromCreate(true);
            setBarcodeCardPatient(registeredPatient);
          } else {
            showToast(res?.message ?? 'Patient registered successfully. A Patient ID was not returned, so a barcode was not generated.', 'success');
          }
        } else {
          showToast(res?.message ?? 'Patient registered successfully', 'success');
        }
      } else if (editingPatientId != null) {
        const res = await updatePatientApi(editingPatientId, payload);
        const patient = normalizePatientRecord(res?.data ?? res);
        if (patient) {
          const reassignedDoctorId = assignedDoctorId || String((patient as any).doctor_id || '');
          if (reassignedDoctorId) {
            rememberDoctorAssignedPatient([reassignedDoctorId], patient);
          }
          setPatients((prev) => prev.map((p) => (p.id === patient.id ? { ...p, ...patient } : p)));
          setAllPatients((prev) => prev.map((p) => (p.id === patient.id ? { ...p, ...patient } : p)));
          if (selectedPatientId === patient.id) {
            setPatientDetail((prev) => (prev ? { ...prev, ...patient } : patient));
          }
        }
        if (res?.success !== false && patient) {
          setPatientPrintPending({
            ...patient,
            first_name: firstName,
            last_name: lastName,
            gender,
            dob,
            blood_group: bloodGroup,
            marital_status: maritalStatus,
            phone,
            email,
            address,
            city,
            state,
            pincode,
            emergency_contact_name: emergencyName,
            emergency_contact_number: emergencyPhone,
            allergies,
            medical_history: medicalHistory,
            chronic_disease: chronicDisease,
            diagnosis,
            preferred_language: preferredLanguage,
            status: patientStatus || patient.status,
            weight,
            blood_pressure: bloodPressure,
          });
        } else {
          showToast(res?.message ?? getUpdateSuccessMessage('Patient'), 'success');
        }
      }
      setShowModal(false);
      resetForm();
      clearApiCache('/patients');
      await fetchPatients(true);
      if (selectedPatientId === editingPatientId && editingPatientId != null) {
        openPatientDrawer(editingPatientId);
      }
    } catch (err) {
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        try {
          const payload = buildPatientFields(modalMode === 'edit' ? editingPatientSnapshotRef.current : null);
          const now = new Date().toISOString();
          if (modalMode === 'add') {
            const localId = createTempPatientId();
            await saveOfflinePatients([{
              id: localId,
              first_name: firstName,
              last_name: lastName,
              gender,
              dob,
              phone,
              email,
              address,
              city,
              state,
              pincode,
              status: (patientStatus || 'active') as PatientApi['status'],
              created_at: now,
            } as PatientApi]);
            await enqueueOfflineMutation({
              entity: 'patients',
              action: 'create',
              apiKind: 'create',
              localId,
              payload: serializeFormData(payload),
            });
          } else if (editingPatientId != null) {
            await enqueueOfflineMutation({
              entity: 'patients',
              action: 'update',
              apiKind: 'update',
              localId: editingPatientId,
              payload: serializeFormData(payload),
            });
          }
          showToast('Saved on this device. It will sync when you are back online.', 'success');
          setShowModal(false);
          resetForm();
          await fetchPatients(true);
          return;
        } catch {
          showApiError(err);
        }
      } else {
        showApiError(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintPatientRecord = async () => {
    if (!patientPrintPending) return;
    setPrintingPatientPdf(true);
    try {
      const { default: jsPDF } = await import('jspdf');
      const autoTable = (await import('jspdf-autotable')).default;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const patient = patientPrintPending;
      const fullName = `${patient.first_name || ''} ${patient.last_name || ''}`.trim();
      const value = (input: unknown) => {
        if (input == null || String(input).trim() === '') return 'Not provided';
        return String(input);
      };
      const rows = [
        ['Patient ID', value(patient.patient_code || patient.id)],
        ['Full name', value(fullName)],
        ['Date of birth', value(patient.dob ? formatDate(patient.dob) : '')],
        ['Gender', value(patient.gender)],
        ['Blood group', value(patient.blood_group)],
        ['Marital status', value(patient.marital_status)],
        ['Phone', value(patient.phone)],
        ['Email', value(patient.email)],
        ['Address', value([patient.address, patient.city, patient.state, patient.pincode].filter(Boolean).join(', '))],
        ['Emergency contact', value([patient.emergency_contact_name, patient.emergency_contact_number].filter(Boolean).join(' · '))],
        ['Patient status', value(patient.status)],
        ['Weight (kg)', value(patient.weight)],
        ['Blood pressure', value(patient.blood_pressure)],
        ['Allergies', value(patient.allergies)],
        ['Medical history', value(patient.medical_history)],
        ['Chronic disease', value(patient.chronic_disease)],
        ['Diagnosis', value(patient.diagnosis)],
        ['Preferred language', value(patient.preferred_language)],
        ['Registered', value(patient.created_at ? formatDateTime(patient.created_at) : '')],
      ];

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(8, 145, 178);
      doc.text('Patient Record', 18, 22);
      doc.setFontSize(11);
      doc.setTextColor(35, 45, 55);
      doc.text(fullName || 'Patient', 18, 31);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 110, 120);
      doc.text(`Generated ${formatDateTime(new Date().toISOString())}`, 18, 38);

      autoTable(doc, {
        startY: 45,
        head: [['Field', 'Patient details']],
        body: rows,
        theme: 'grid',
        margin: { left: 18, right: 18, top: 18, bottom: 20 },
        styles: { font: 'helvetica', fontSize: 9, cellPadding: 3, overflow: 'linebreak' },
        headStyles: { fillColor: [8, 145, 178], textColor: [255, 255, 255] },
        columnStyles: { 0: { cellWidth: 48, fontStyle: 'bold' }, 1: { cellWidth: 'auto' } },
        didDrawPage: () => {
          const pageWidth = doc.internal.pageSize.getWidth();
          const pageHeight = doc.internal.pageSize.getHeight();
          doc.setFontSize(8);
          doc.setTextColor(120, 130, 140);
          doc.text('Confidential patient information', 18, pageHeight - 9);
          doc.text(`Page ${doc.getNumberOfPages()}`, pageWidth - 18, pageHeight - 9, { align: 'right' });
        },
      });

      const safeName = fullName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'patient';
      doc.save(`${safeName}_record.pdf`);
      setPatientPrintPending(null);
    } catch (error) {
      showApiError(error);
    } finally {
      setPrintingPatientPdf(false);
    }
  };

  const requestDelete = (id: number) => {
    if (isNurseRoleUser(currentUser, activeRole)) return;
    const patient = patients.find((p) => p.id === id) || (selectedPatientId === id ? patientDetail : null);
    setDeleteConfirm({
      id,
      label: patient ? displayName(patient) : String(id),
    });
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    const targetPatient = patients.find((p) => p.id === deleteConfirm.id) || (selectedPatientId === deleteConfirm.id ? patientDetail : null);
    setIsDeletingPatient(true);
    const applyLocalDelete = async () => {
      await deleteOfflinePatient(deleteConfirm.id);
      await enqueueOfflineMutation({
        entity: 'patients',
        action: 'delete',
        apiKind: 'delete',
        localId: deleteConfirm.id,
      });
      setPatients((prev) => prev.filter((p) => p.id !== deleteConfirm.id));
      setAllPatients((prev) => prev.filter((p) => p.id !== deleteConfirm.id));
      setAllPatientsForCount((prev) => {
        const next = prev.filter((p) => p.id !== deleteConfirm.id);
        allPatientsForCountRef.current = next;
        return next;
      });
      if (selectedPatientId === deleteConfirm.id) {
        setSelectedPatientId(null);
        setPatientDetail(null);
      }
      if (targetPatient) {
        setSuccessPopupConfig({
          title: 'Patient Removed Successfully!',
          type: 'delete',
          patientInfo: targetPatient,
        });
        setSuccessPopupOpen(true);
      } else {
        showToast('Removed on this device. It will sync when you are back online.', 'success');
      }
    };
    try {
      if (isBrowserOffline()) {
        await applyLocalDelete();
        return;
      }
      const res = await deletePatientApi(deleteConfirm.id);
      setPatients((prev) => prev.filter((p) => p.id !== deleteConfirm.id));
      setAllPatients((prev) => prev.filter((p) => p.id !== deleteConfirm.id));
      setAllPatientsForCount((prev) => {
        const next = prev.filter((p) => p.id !== deleteConfirm.id);
        allPatientsForCountRef.current = next;
        return next;
      });
      if (selectedPatientId === deleteConfirm.id) {
        setSelectedPatientId(null);
        setPatientDetail(null);
      }
      if (targetPatient) {
        setSuccessPopupConfig({
          title: 'Patient Removed Successfully!',
          type: 'delete',
          patientInfo: targetPatient,
        });
        setSuccessPopupOpen(true);
      } else {
        showToast(res?.message ?? 'Patient removed', 'success');
      }
      await deleteOfflinePatient(deleteConfirm.id);
    } catch (err) {
      if (isNetworkFailureError(err) || isBrowserOffline()) {
        try {
          await applyLocalDelete();
          return;
        } catch {
          showApiError(err);
        }
      } else {
        showApiError(err);
      }
    } finally {
      setIsDeletingPatient(false);
      setDeleteConfirm(null);
    }
  };

  const handleToggleStatus = async (id: number, currentStatus: string) => {
    if (isNurseRoleUser(currentUser, activeRole)) return;
    const isCurrentlyActive = String(currentStatus || '').trim().toLowerCase() === 'active';
    const newStatus: PatientStatus = isCurrentlyActive ? 'inactive' : 'active';
    try {
      const patient = patients.find((p) => p.id === id);
      if (!patient) return;

      const formData = fillPatientFormData(new FormData(), { ...patient, status: newStatus });
      if (isBrowserOffline()) {
        await saveOfflinePatients([{ ...patient, status: newStatus }]);
        await enqueueOfflineMutation({
          entity: 'patients',
          action: 'update',
          apiKind: 'update',
          localId: id,
          payload: serializeFormData(formData),
        });
        setPatients((prev) => prev.map((p) => (p.id === id ? { ...p, status: newStatus } : p)));
        setAllPatients((prev) => prev.map((p) => (p.id === id ? { ...p, status: newStatus } : p)));
        showToast(t('patientsPage.toasts.statusUpdated', { status: newStatus }), 'success');
        return;
      }
      const res = await updatePatientApi(id, formData);
      const updated = normalizePatientRecord(res?.data ?? res);
      showToast(res?.message ?? t('patientsPage.toasts.statusUpdated', { status: newStatus }), 'success');

      setPatients((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...(updated || {}), status: updated?.status || newStatus } : p))
      );
      setAllPatients((prev) => {
        const next = prev.map((p) => (p.id === id ? { ...p, ...(updated || {}), status: updated?.status || newStatus } : p));
        setApiActiveCount(next.filter((p) => String(p.status || '').trim().toLowerCase() === 'active').length);
        setApiInactiveCount(next.filter((p) => String(p.status || '').trim().toLowerCase() !== 'active').length);
        return next;
      });
      setAllPatientsForCount((prev) => {
        const next = prev.map((p) => (p.id === id ? { ...p, ...(updated || {}), status: updated?.status || newStatus } : p));
        allPatientsForCountRef.current = next;
        return next;
      });

      if (selectedPatientId === id) {
        setPatientDetail((prev) => (prev ? { ...prev, ...(updated || {}), status: updated?.status || newStatus } : null));
      }
    } catch (err) {
      showApiError(err);
    }
  };

  const resolveVisitHistory = async (id: number, historyRes?: any) => {
    let items = extractArrayPayload(historyRes).map(normalizeHistoryItem);
    if (items.length === 0) {
      const apptRes = await getPatientAppointmentsApi(id).catch(() => null);
      const appointments = extractArrayPayload(apptRes);
      const doctors = dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors;
      items = appointments.map((appt) => {
        const mapped = normalizeHistoryItem({
          ...appt,
          visit_date: appt.appointment_date || appt.created_at,
          diagnosis: appt.diagnosis || appt.symptoms || appt.appointment_type || 'Visit',
          notes: appt.notes || appt.symptoms,
        });
        const resolvedDoctor = resolveAppointmentDoctorName(appt, doctors);
        return {
          ...mapped,
          doctor: resolvedDoctor !== '—' ? resolvedDoctor : mapped.doctor,
          doctor_name: resolvedDoctor !== '—' ? resolvedDoctor : mapped.doctor_name,
        };
      });
    }
    return items;
  };

  const resolveActiveNurseIdForProfile = async (): Promise<number | null> => {
    const currentUid = currentUser?.id ?? null;
    if (
      resolvedNurseIdRef.current &&
      resolvedNurseIdRef.current.userId === currentUid &&
      resolvedNurseIdRef.current.nurseId > 0
    ) {
      return resolvedNurseIdRef.current.nurseId;
    }
    const nurseId = await resolveLoggedInNurseId(currentUser);
    if (nurseId) {
      resolvedNurseIdRef.current = { userId: currentUid, nurseId };
    }
    return nurseId;
  };

  const fetchPatientProfileForDrawer = async (id: number) => {
    if (isNurseRoleUser(currentUser, activeRole)) {
      const nurseId = await resolveActiveNurseIdForProfile();
      if (nurseId) {
        return getNursePatientProfileApi(nurseId, id);
      }
    }
    return getPatientByIdApi(id);
  };

  const openPatientDrawer = async (id: number, initialPatient?: PatientApi | null) => {
    const seeded = initialPatient ? normalizePatientRecord(initialPatient) : null;
    setSelectedPatientId(id);
    setDrawerLoading(true);
    setPatientDetail(seeded);
    setHistory([]);
    setDocuments([]);
    setFamilyMembers([]);
    setShowAppointmentsView(false);
    setPatientAppointments([]);
    setFamilyFormErrors({});
    setFamilyName('');
    setFamilyPhone('');
    setFamilyEmail('');
    setFamilyRelationship('Spouse');
    try {
      const [detailRes, historyRes, docsRes, familyRes] = await Promise.all([
        fetchPatientProfileForDrawer(id).catch((err) => {
          console.error('Failed to load patient detail', err);
          return null;
        }),
        getPatientHistoryApi(id).catch((err) => {
          console.error('Failed to load patient history', err);
          return null;
        }),
        listPatientDocumentsApi(id).catch((err) => {
          console.error('Failed to load patient documents', err);
          return null;
        }),
        listFamilyMembersApi(id).catch((err) => {
          console.error('Failed to load family members', err);
          return null;
        }),
      ]);

      if (detailRes) {
        const detail = normalizePatientRecord(detailRes.data ?? detailRes);
        if (detail) {
          setPatientDetail({
            ...seeded,
            ...detail,
            barcode_number: detail.barcode_number || seeded?.barcode_number,
            hospital_name: detail.hospital_name || seeded?.hospital_name,
            hospital_id: detail.hospital_id ?? seeded?.hospital_id,
            age: detail.age ?? seeded?.age,
            phone: detail.phone || seeded?.phone || '',
          });
        }
      } else if (!seeded) {
        showToast('Unable to load this patient\'s details.', 'error');
      }
      setHistory(await resolveVisitHistory(id, historyRes));
      const docsData: any = docsRes?.data ?? docsRes;
      const docsList = Array.isArray(docsData)
        ? docsData
        : Array.isArray(docsData?.data)
          ? docsData.data
          : Array.isArray(docsData?.items)
            ? docsData.items
            : [];
      setDocuments(docsList);
      const family = familyRes?.data;
      setFamilyMembers(Array.isArray(family) ? family : []);
    } catch (err) {
      showApiError(err);
      if (!seeded) setSelectedPatientId(null);
    } finally {
      setDrawerLoading(false);
    }
  };

  const openPatientDrawerRef = useRef(openPatientDrawer);
  openPatientDrawerRef.current = openPatientDrawer;

  const handleScannedPatient = useCallback((patient: PatientApi) => {
    const internalId = resolveInternalPatientId(patient as PatientApi & Record<string, unknown>);
    if (internalId == null) {
      showToast('Patient found, but the record has no internal ID so details cannot be opened.', 'error');
      return;
    }
    setScanPatientOpen(false);
    if (openDrawerFromScanTimerRef.current != null) {
      window.clearTimeout(openDrawerFromScanTimerRef.current);
      openDrawerFromScanTimerRef.current = null;
    }
    ignoreSheetCloseUntilRef.current = Date.now() + 1500;
    void openPatientDrawerRef.current(internalId, patient);
  }, [showToast]);

  useEffect(() => {
    const extracted = extractHardwarePatientBarcode(searchQuery);
    if (!extracted) return;
    const timer = window.setTimeout(() => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (next.get('barcode')?.toUpperCase() === extracted) return prev;
        next.set('barcode', extracted);
        next.set('t', String(Date.now()));
        return next;
      }, { replace: true });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [searchQuery, setSearchParams]);

  useEffect(() => {
    const barcode = String(searchParams.get('barcode') || '').trim();
    if (!barcode) return;
    let cancelled = false;
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('barcode');
      next.delete('t');
      return next;
    }, { replace: true });
    setSearchQuery((current) => (extractHardwarePatientBarcode(current) ? '' : current));

    void (async () => {
      try {
        const patient = await lookupPatientByScannedValue(barcode, patientsForScanRef.current);
        if (cancelled) return;
        handleScannedPatient(patient);
      } catch (error) {
        if (cancelled) return;
        const message = error instanceof PatientBarcodeLookupError
          ? error.message
          : 'No patient was found for this barcode.';
        showToast(message, 'error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [handleScannedPatient, searchParams, setSearchParams, showToast]);

  const refreshDrawerData = async (id: number) => {
    const [detailRes, docsRes, familyRes, historyRes] = await Promise.all([
      fetchPatientProfileForDrawer(id).catch((err) => {
        console.error('Failed to refresh patient detail', err);
        return null;
      }),
      listPatientDocumentsApi(id).catch((err) => {
        console.error('Failed to refresh patient documents', err);
        return null;
      }),
      listFamilyMembersApi(id).catch((err) => {
        console.error('Failed to refresh family members', err);
        return null;
      }),
      getPatientHistoryApi(id).catch((err) => {
        console.error('Failed to refresh patient history', err);
        return null;
      }),
    ]);
    if (detailRes) {
      const detail = normalizePatientRecord(detailRes.data ?? detailRes);
      if (detail) setPatientDetail(detail);
    }
    const docsData: any = docsRes?.data ?? docsRes;
    const docsList = Array.isArray(docsData)
      ? docsData
      : Array.isArray(docsData?.data)
        ? docsData.data
        : Array.isArray(docsData?.items)
          ? docsData.items
          : [];
    setDocuments(docsList);
    const family = familyRes?.data;
    setFamilyMembers(Array.isArray(family) ? family : []);
    setHistory(await resolveVisitHistory(id, historyRes));
  };

  const openVisitHistoryPopup = async () => {
    if (selectedPatientId == null) return;
    setShowVisitHistoryPopup(true);
    setLoadingHistory(true);
    try {
      const historyRes = await getPatientHistoryApi(selectedPatientId).catch(() => null);
      setHistory(await resolveVisitHistory(selectedPatientId, historyRes));
    } catch (err) {
      console.error('Failed to load visit history', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isNurseRoleUser(currentUser, activeRole)) {
      e.target.value = '';
      return;
    }
    const file = e.target.files?.[0];
    if (!file || selectedPatientId == null) return;
    if (file.size > 10 * 1024 * 1024) {
      showToast(t('patientsPage.toasts.fileTooLarge', 'File must be under 10MB.'), 'error');
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    setDocumentUploading(true);
    setUploadProgress(0);
    try {
      await uploadPatientDocumentApi(selectedPatientId, formData, (ev) => {
        if (ev.total) setUploadProgress(Math.round((ev.loaded * 100) / ev.total));
      });
      showToast(t('patientsPage.toasts.documentUploaded'), 'success');
      await refreshDrawerData(selectedPatientId);
    } catch (err) {
      showApiError(err);
    } finally {
      setDocumentUploading(false);
      setUploadProgress(0);
      e.target.value = '';
    }
  };

  const handleAddFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isNurseRoleUser(currentUser, activeRole)) return;
    if (!selectedPatientId) return;

    const errors: Record<string, string | undefined> = {
      fullName: getFamilyNameError(familyName),
      phone: getPhoneError(familyPhone),
      email: getEmailError(familyEmail),
    };
    if (Object.values(errors).some(Boolean)) {
      setFamilyFormErrors(errors);
      return;
    }

    setFamilySubmitting(true);
    try {
      await addFamilyMemberApi(selectedPatientId, {
        full_name: familyName.trim(),
        relationship_type: familyRelationship,
        phone: familyPhone,
        email: familyEmail.trim() || undefined,
      });
      showToast(t('patientsPage.toasts.familyMemberAdded'), 'success');
      setFamilyName('');
      setFamilyPhone('');
      setFamilyEmail('');
      setFamilyFormErrors({});
      await refreshDrawerData(selectedPatientId);
    } catch (err) {
      showApiError(err);
    } finally {
      setFamilySubmitting(false);
    }
  };

  const handleDeleteFamilyMember = async (memberId: number) => {
    if (isNurseRoleUser(currentUser, activeRole)) return;
    if (!selectedPatientId) return;
    setDeletingFamilyMemberId(memberId);
    try {
      await deleteFamilyMemberApi(selectedPatientId, memberId);
      showToast(t('patientsPage.toasts.familyMemberDeleted'), 'success');
      await refreshDrawerData(selectedPatientId);
    } catch (err) {
      showApiError(err, 'Failed to delete family member.');
    } finally {
      setDeletingFamilyMemberId(null);
    }
  };

  const selectedPatientListRow = patients.find((p) => p.id === selectedPatientId) ?? null;
  const selectedPatient = patientDetail
    ? {
      ...(selectedPatientListRow || {}),
      ...patientDetail,
      preferred_language: patientDetail.preferred_language ?? selectedPatientListRow?.preferred_language,
      bed_allocation: patientDetail.bed_allocation ?? selectedPatientListRow?.bed_allocation,
      bed_history:
        Array.isArray(patientDetail.bed_history) && patientDetail.bed_history.length > 0
          ? patientDetail.bed_history
          : selectedPatientListRow?.bed_history,
    }
    : selectedPatientListRow;

  const isDoctorView = isDoctorRoleUser(currentUser, activeRole);
  const isNurseView = isNurseRoleUser(currentUser, activeRole);

  const selectedPatientAdmissionStatus = selectedPatient
    ? resolvePatientAdmissionStatus(
      selectedPatient,
      isNurseView ? nurseAdmissionStatusMap : undefined
    )
    : '';

  const countSourcePatients = useMemo(() => {
    const source = getPatientsCountSource(
      allPatientsForCountRef.current.length > 0 ? allPatientsForCountRef.current : allPatientsForCount,
      allPatients,
      patients
    );
    if (!isDoctorView) return source;
    const doctorsList = dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors;
    const apptsList = dbAppointmentsRef.current.length ? dbAppointmentsRef.current : dbAppointments;
    return source.filter((p) => isPatientAccessibleByDoctor(p, currentUser, doctorsList, apptsList, activeRole));
  }, [allPatientsForCount, allPatients, patients, isDoctorView, currentUser, activeRole, dbDoctors, dbAppointments]);

  const totalPatients = useMemo(() => {
    if (isNurseView || isDoctorView) {
      return countSourcePatients.length || 0;
    }
    if (typeof totalPatientsCount === 'number') {
      return totalPatientsCount;
    }
    return (countSourcePatients.length) || 0;
  }, [isNurseView, isDoctorView, totalPatientsCount, countSourcePatients]);

  const activeCount = useMemo(() => {
    if (!isNurseView && !isDoctorView && typeof apiActiveCount === 'number') {
      return apiActiveCount;
    }
    if (countSourcePatients.length > 0) {
      return countSourcePatients.filter((p) => p.status?.toLowerCase() === 'active').length;
    }
    return 0;
  }, [isNurseView, isDoctorView, apiActiveCount, countSourcePatients]);

  const inactiveCount = useMemo(() => {
    if (!isNurseView && !isDoctorView && typeof apiInactiveCount === 'number') {
      return apiInactiveCount;
    }
    if (countSourcePatients.length > 0) {
      return countSourcePatients.filter((p) => p.status?.toLowerCase() !== 'active').length;
    }
    return 0;
  }, [isNurseView, isDoctorView, apiInactiveCount, countSourcePatients]);

  const thisMonthCount = useMemo(() => {
    if (!isNurseView && !isDoctorView && typeof apiThisMonthCount === 'number') {
      return apiThisMonthCount;
    }
    if (countSourcePatients.length > 0) {
      return countSourcePatients.filter(isThisMonthPatient).length;
    }
    return 0;
  }, [isNurseView, isDoctorView, apiThisMonthCount, countSourcePatients]);

  const cityCount = useMemo(() => {
    if (!isNurseView && !isDoctorView && typeof apiCityCount === 'number') {
      return apiCityCount;
    }
    if (countSourcePatients.length > 0) {
      const set = new Set(
        countSourcePatients
          .map((p) => p.city)
          .filter((c) => isValidCity(c))
          .map((c) => c!.trim())
      );
      return set.size;
    }
    return 0;
  }, [isNurseView, isDoctorView, apiCityCount, countSourcePatients]);

  const todayDischargeCount = useMemo(() => {
    if (!isNurseView && !isDoctorView && typeof apiTodayDischargeCount === 'number') {
      return apiTodayDischargeCount;
    }
    if (countSourcePatients.length > 0) {
      return countSourcePatients.filter((p) => wasDischargedToday(p, todayStr)).length;
    }
    return 0;
  }, [isNurseView, isDoctorView, apiTodayDischargeCount, countSourcePatients, todayStr]);

  const ipdCount = useMemo(() => {
    if (countSourcePatients.length > 0) {
      return countSourcePatients.filter((p) => matchesIpdCardPatient(p, ipdAppointmentPatientIds)).length;
    }
    if (!isNurseView && !isDoctorView && typeof apiIpdCount === 'number') {
      return apiIpdCount;
    }
    return 0;
  }, [isNurseView, isDoctorView, apiIpdCount, countSourcePatients, ipdAppointmentPatientIds]);

  const opdCount = useMemo(() => {
    if (countSourcePatients.length > 0) {
      return countSourcePatients.filter((p) => matchesOpdCardPatient(p, ipdAppointmentPatientIds)).length;
    }
    if (!isNurseView && !isDoctorView && typeof apiOpdCount === 'number') {
      return apiOpdCount;
    }
    return 0;
  }, [isNurseView, isDoctorView, apiOpdCount, countSourcePatients, ipdAppointmentPatientIds]);

  const newTodayCount = useMemo(() => {
    if (!isNurseView && !isDoctorView && typeof apiNewTodayCount === 'number') {
      return apiNewTodayCount;
    }
    if (countSourcePatients.length > 0) {
      return countSourcePatients.filter((p) => isNewTodayPatient(p, todayStr)).length;
    }
    return 0;
  }, [isNurseView, isDoctorView, apiNewTodayCount, countSourcePatients, todayStr]);

  const prescriptionsFromHistory = history.filter((h) => h.prescription);

  return (
    <ResponsiveLayout className="w-full min-w-0 space-y-4 sm:space-y-5 lg:space-y-6 text-neutral-800 px-3 sm:px-4 lg:px-6" fullWidth padding="none" noOverflow>
      {selectedPatientId == null ? (
        <>
      <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:flex-wrap sm:justify-between sm:items-start md:items-center border-b border-white/15 pb-3 sm:pb-4 min-w-0">
        <div className="min-w-0 flex-1 [&>div]:!mb-0">
          <PageTitleBlock
            title={t('patientsPage.title')}
            subtitle={t('patientsPage.subtitle')}
            titleClassName="text-2xl md:text-3xl font-bold text-white"
            subtitleClassName="text-neutral-400 text-sm mt-1"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end shrink-0">
          <Button
            onClick={() => setScanPatientOpen(true)}
            variant="outline"
            className="h-9 border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300 font-semibold text-xs px-3 sm:px-4 rounded-xl whitespace-nowrap"
          >
            <ScanBarcode size={14} className="mr-1 shrink-0" /> {t('patientsPage.actions.scanPatient')}
          </Button>
          {!isNurseView && (
            <Button
              onClick={openAddModal}
              className="h-9 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs px-3 sm:px-4 shadow-sm rounded-xl whitespace-nowrap"
            >
              <Plus size={14} className="mr-1 shrink-0" /> {t('patientsPage.actions.addPatient')}
            </Button>
          )}
          <RefreshButton
            onRefresh={() => fetchPatients(true)}
            loading={loading}
          />
        </div>
      </div>

      <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 xl:!grid-cols-8 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        {/* 1. Total Patients */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.totalPatients')}
            value={totalPatients}
            icon={Users}
            color="blue"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${filters.status === 'All' && (!filters.category || filters.category === 'All') && !appliedFromDate && !appliedToDate ? 'ring-2 ring-blue-500/50 border-blue-500 dark:bg-blue-900/20 bg-blue-50/50' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({ ...f, status: 'All', category: 'All' }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({ ...f, status: 'All', category: 'All' }));
              }
            }}
          />
        </BentoCell>

        {/* 2. Active */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.active')}
            value={activeCount}
            icon={UserCheck}
            color="emerald"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${filters.status === 'active' && (!filters.category || filters.category === 'All') ? 'ring-2 ring-emerald-500/50 border-emerald-500 dark:bg-emerald-900/20 bg-emerald-50/50' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({
                ...f,
                status: f.status === 'active' && (!f.category || f.category === 'All') ? 'All' : 'active',
                category: 'All',
              }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({
                  ...f,
                  status: f.status === 'active' && (!f.category || f.category === 'All') ? 'All' : 'active',
                  category: 'All',
                }));
              }
            }}
          />
        </BentoCell>

        {/* 3. Inactive */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.inactive')}
            value={inactiveCount}
            icon={ShieldAlert}
            color="amber"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${filters.status === 'inactive' && (!filters.category || filters.category === 'All') ? 'ring-2 ring-amber-500/50 border-amber-500 dark:bg-amber-900/20 bg-amber-50/50' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({
                ...f,
                status: f.status === 'inactive' && (!f.category || f.category === 'All') ? 'All' : 'inactive',
                category: 'All',
              }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({
                  ...f,
                  status: f.status === 'inactive' && (!f.category || f.category === 'All') ? 'All' : 'inactive',
                  category: 'All',
                }));
              }
            }}
          />
        </BentoCell>

        {/* 4. This Month */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.thisMonth')}
            value={thisMonthCount}
            icon={Calendar}
            color="purple"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${filters.category === 'this_month' ? 'ring-2 ring-purple-500/50 border-purple-500 dark:bg-purple-900/20 bg-purple-50/50' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({
                ...f,
                status: 'All',
                category: f.category === 'this_month' ? 'All' : 'this_month',
              }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({
                  ...f,
                  status: 'All',
                  category: f.category === 'this_month' ? 'All' : 'this_month',
                }));
              }
            }}
          />
        </BentoCell>

        {/* 5. Today Discharge */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.todayDischarge')}
            value={todayDischargeCount}
            icon={LogOut}
            color="rose"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${filters.category === 'today_discharge' ? 'ring-2 ring-rose-500/50 border-rose-500 dark:bg-rose-900/20 bg-rose-50/50' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({
                ...f,
                status: 'All',
                category: f.category === 'today_discharge' ? 'All' : 'today_discharge',
              }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({
                  ...f,
                  status: 'All',
                  category: f.category === 'today_discharge' ? 'All' : 'today_discharge',
                }));
              }
            }}
          />
        </BentoCell>

        {/* 6. IPD */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.ipd')}
            value={ipdCount}
            icon={Bed}
            color="indigo"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${filters.category === 'ipd' ? 'ring-2 ring-indigo-500/50 border-indigo-500 dark:bg-indigo-900/20 bg-indigo-50/50' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({
                ...f,
                status: 'All',
                category: f.category === 'ipd' ? 'All' : 'ipd',
              }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({
                  ...f,
                  status: 'All',
                  category: f.category === 'ipd' ? 'All' : 'ipd',
                }));
              }
            }}
          />
        </BentoCell>

        {/* 7. OPD */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.opd')}
            value={opdCount}
            icon={Stethoscope}
            color="cyan"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${filters.category === 'opd' ? 'ring-2 ring-cyan-500/50 border-cyan-500 dark:bg-cyan-900/20 bg-cyan-50/50' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({
                ...f,
                status: 'All',
                category: f.category === 'opd' ? 'All' : 'opd',
              }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({
                  ...f,
                  status: 'All',
                  category: f.category === 'opd' ? 'All' : 'opd',
                }));
              }
            }}
          />
        </BentoCell>

        {/* 8. New Today */}
        <BentoCell>
          <StatCard
            title={t('patientsPage.summaryCards.newToday')}
            value={newTodayCount}
            icon={UserPlus}
            color="teal"
            className={`cursor-pointer transition-all duration-200 h-full hover:scale-[1.02] ${filters.category === 'new_today' ? 'ring-2 ring-teal-500/50 border-teal-500 dark:bg-teal-900/20 bg-teal-50/50' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => {
              setFromDate('');
              setToDate('');
              setAppliedFromDate('');
              setAppliedToDate('');
              setFilters((f) => ({
                ...f,
                status: 'All',
                category: f.category === 'new_today' ? 'All' : 'new_today',
              }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFromDate('');
                setToDate('');
                setAppliedFromDate('');
                setAppliedToDate('');
                setFilters((f) => ({
                  ...f,
                  status: 'All',
                  category: f.category === 'new_today' ? 'All' : 'new_today',
                }));
              }
            }}
          />
        </BentoCell>
      </BentoGrid>


      <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-2xl shadow-xs min-w-0 overflow-x-auto">
        <div className="flex flex-wrap items-center gap-2 p-3 sm:p-4 w-full min-w-0">
          <div className="relative shrink-0 w-[12rem] sm:w-[14rem] md:w-[16rem] lg:flex-1 lg:min-w-[10rem] lg:max-w-[18rem]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
            <Input
              className="w-full h-9 pl-10 bg-neutral-50 dark:bg-slate-800/80 border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-slate-400 text-xs"
              placeholder={t('patientsPage.search.placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="h-9 shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-2.5 sm:px-3 text-xs font-medium text-neutral-700 dark:text-neutral-200 min-w-[6.5rem]"
            value={filters.status}
            onChange={(e) => {
              setFilters((f) => ({ ...f, status: e.target.value }));
              setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
            }}
          >
            <option value="All">{t('patientsPage.filters.allStatus')}</option>
            <option value="active">{t('patientsPage.filters.active')}</option>
            <option value="inactive">{t('patientsPage.filters.inactive')}</option>
          </select>
          <select
            className="h-9 shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-2.5 sm:px-3 text-xs font-medium text-neutral-700 dark:text-neutral-200 min-w-[6.5rem]"
            value={filters.gender}
            onChange={(e) => {
              setFilters((f) => ({ ...f, gender: e.target.value }));
              setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
            }}
          >
            <option value="All">{t('patientsPage.filters.allGender')}</option>
            {GENDERS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            className="h-9 shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-2.5 sm:px-3 text-xs font-medium text-neutral-700 dark:text-neutral-200 min-w-[6.5rem]"
            value={filters.blood_group}
            onChange={(e) => {
              setFilters((f) => ({ ...f, blood_group: e.target.value }));
              setPagination((p) => (p.page === 1 ? p : { ...p, page: 1 }));
            }}
          >
            <option value="All">{t('patientsPage.filters.allBlood')}</option>
            {BLOOD_GROUPS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-700 dark:text-neutral-200 hover:text-neutral-900 dark:hover:text-white font-semibold text-xs px-3 py-2 shadow-2xs transition-all cursor-pointer active:scale-95 shrink-0 whitespace-nowrap"
            title={t('patientsPage.filters.resetTitle')}
          >
            <RefreshCw size={13} className="text-neutral-500 dark:text-neutral-400 shrink-0" />
            <span>{t('patientsPage.filters.reset')}</span>
          </button>

          {!isNurseView && (
            <input
              ref={bulkUploadInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={handleBulkUploadPatients}
            />
          )}

          <div className="flex flex-wrap items-center gap-2 ml-auto shrink-0">
            {!isNurseView && (
              <>
                <Button
                  variant="outline"
                  disabled={downloadingTemplate}
                  onClick={handleDownloadBulkTemplate}
                  className="h-9 border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap"
                >
                  {downloadingTemplate ? <Loader2 size={14} className="animate-spin mr-1 shrink-0" /> : <Download size={14} className="mr-1 shrink-0" />}
                  {t('patientsPage.actions.template')}
                </Button>
                <Button
                  variant="outline"
                  disabled={uploadingBulkPatients}
                  onClick={() => bulkUploadInputRef.current?.click()}
                  className="h-9 border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap"
                >
                  {uploadingBulkPatients ? <Loader2 size={14} className="animate-spin mr-1 shrink-0" /> : <Upload size={14} className="mr-1 shrink-0" />}
                  {t('patientsPage.actions.bulkUpload')}
                </Button>
              </>
            )}
            <Button
              variant="outline"
              disabled={exportingPatients}
              onClick={() => {
                setExportFormat('excel');
                setExportStatus(filters.status !== 'All' ? filters.status : '');
                setShowExportPopup(true);
              }}
              className="h-9 border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap"
            >
              {exportingPatients ? <Loader2 size={14} className="animate-spin mr-1 shrink-0" /> : <Download size={14} className="mr-1 shrink-0" />}
              {t('patientsPage.actions.export')}
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={showExportPopup} onOpenChange={setShowExportPopup}>
        <DialogContent className="w-[min(100%,28rem)] max-w-[calc(100vw-2rem)] sm:max-w-md p-0 dark:bg-slate-900 dark:border-white/10">
          <DialogHeader className="px-4 sm:px-6 pt-5 sm:pt-6 pb-0">
            <DialogTitle className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white break-words">{t('patientsPage.export.title')}</DialogTitle>
          </DialogHeader>
          <div className="px-4 sm:px-6 py-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1.5">{t('patientsPage.export.format')}</label>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as 'excel' | 'pdf')}
                className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2.5 text-sm text-neutral-700 dark:text-neutral-200 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500"
              >
                <option value="excel">excel</option>
                <option value="pdf">pdf</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1.5">{t('patientsPage.export.status')}</label>
              <select
                value={exportStatus}
                onChange={(e) => setExportStatus(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-white/10 px-3 py-2.5 text-sm text-neutral-700 dark:text-neutral-200 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-500"
              >
                <option value="">{t('patientsPage.export.all')}</option>
                <option value="active">active</option>
                <option value="inactive">inactive</option>
              </select>
            </div>
          </div>
          <div className="px-4 sm:px-6 pb-5 sm:pb-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <DialogClose asChild>
              <Button variant="outline" className="border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-300 text-xs font-semibold w-full sm:w-auto">
                {t('patientsPage.export.cancel')}
              </Button>
            </DialogClose>
            <Button
              disabled={exportingPatients}
              onClick={() => handleExportPatients(exportFormat, exportStatus)}
              className="bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold px-5 w-full sm:w-auto"
            >
              {exportingPatients ? <Loader2 size={14} className="animate-spin mr-1.5" /> : <Download size={14} className="mr-1.5" />}
              {t('patientsPage.export.export')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={patientPrintPending !== null}
        onOpenChange={(open) => { if (!open && !printingPatientPdf) setPatientPrintPending(null); }}
      >
        <DialogContent className="w-[min(100%,25rem)] max-w-[calc(100vw-2rem)] sm:max-w-sm dark:bg-slate-900 dark:border-white/10">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-neutral-900 dark:text-white">
              Patient saved successfully
            </DialogTitle>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              Would you like to print or download this patient record as a PDF?
            </p>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              disabled={printingPatientPdf}
              onClick={() => setPatientPrintPending(null)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              disabled={printingPatientPdf}
              onClick={handlePrintPatientRecord}
              className="bg-cyan-600 hover:bg-cyan-700 text-white w-full sm:w-auto"
            >
              {printingPatientPdf ? <Loader2 size={14} className="mr-1.5 animate-spin" /> : <Printer size={14} className="mr-1.5" />}
              {printingPatientPdf ? 'Preparing PDF…' : 'Print PDF'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

<<<<<<< HEAD
=======
      <PatientBarcodeCardDialog
        open={barcodeCardPatient !== null}
        patient={barcodeCardPatient}
        hospitalName={currentUser?.hospitalName || DEFAULT_HOSPITAL_NAME}
        title={barcodeCardFromCreate ? t('patientsPage.barcode.createdTitle') : t('patientsPage.barcode.cardTitle')}
        description={barcodeCardFromCreate ? t('patientsPage.barcode.createdDescription') : undefined}
        onOpenChange={(open) => {
          if (!open) {
            setBarcodeCardPatient(null);
            setBarcodeCardFromCreate(false);
          }
        }}
      />

      <PatientBarcodeScanDialog
        open={scanPatientOpen}
        localPatients={[...patients, ...allPatients]}
        onOpenChange={setScanPatientOpen}
        onPatientFound={(patient) => handleScannedPatient(patient)}
      />

>>>>>>> 206910e2 (Barcode isssue)
      {offlineCacheNotice && (
        <OfflineCachedDataNotice
          entityLabel="patients"
          lastSyncedAt={offlineCacheNotice.lastSyncedAt}
        />
      )}

      {error && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0">
          <p className="text-sm text-rose-700 dark:text-rose-300 break-words min-w-0">{error}</p>
          <Button size="sm" variant="outline" onClick={() => fetchPatients(true)} className="border-rose-200 dark:border-rose-800 shrink-0 w-full sm:w-auto">
            <RefreshCw size={14} className="mr-1" /> {t('patientsPage.actions.retry')}
          </Button>
        </div>
      )}

      <div className="min-w-0 w-full">
        {loading && (
          <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-2xl p-8 text-center animate-pulse text-neutral-400 dark:text-neutral-400 font-semibold text-sm">
            {t('patientsPage.loading')}
          </div>
        )}

        {!loading && (
          <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs min-w-0 w-full">
            <div className="min-w-0 w-full overflow-x-auto">
              <AISmartTable<(typeof tableData)[number]>
                title=""
                columns={[
                  { key: 'srNo', label: t('patientsPage.table.srNo') },
                  { key: 'id', label: t('patientsPage.table.id') },
                  { key: 'name', label: t('patientsPage.table.name'), render: (r) => <ExpandableText text={String(r.name)} maxLength={25} /> },
                  { key: 'age', label: t('patientsPage.table.age') },
                  { key: 'gender', label: t('patientsPage.table.gender') },
                  ...(!isNurseView ? [{ key: 'phone', label: t('patientsPage.table.phone') }] : []),
                  {
                    key: 'status',
                    label: t('patientsPage.table.status'),
                    render: (r) => {
                      const numericId = (r as { numericId: number }).numericId;
                      const currentStatus = String(r.status || '').trim();
                      const isActive = currentStatus.toLowerCase() === 'active';
                      return (
                        <button
                          type="button"
                          disabled={isNurseView}
                          onClick={() => handleToggleStatus(numericId, currentStatus)}
                          className={`w-12 h-6 rounded-full transition-all duration-300 focus:outline-none relative flex items-center p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.15)] ${isActive ? 'bg-emerald-500' : 'bg-rose-500'
                            } ${isNurseView ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:scale-105'}`}
                          title={!isNurseView ? t('patientsPage.table.toggleStatusTitle', 'Click to toggle status') : undefined}
                        >
                          <div
                            className={`w-4 h-4 bg-white rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-300 ease-in-out ${isActive ? 'transform translate-x-6' : 'transform translate-x-0'
                              }`}
                          />
                        </button>
                      );
                    },
                  },
                  ...(isNurseView
                    ? [
                      {
                        key: 'admissionStatus',
                        label: t('patientsPage.table.admissionStatus', 'Admission Status'),
                        render: (r: (typeof tableData)[number]) => {
                          const admStatus = String(r.admissionStatus || 'Not Admitted');
                          return (
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${getAdmissionStatusBadgeClass(admStatus)}`}
                            >
                              {admStatus}
                            </span>
                          );
                        },
                      },
                    ]
                    : [
                      {
                        key: 'room',
                        label: t('patientsPage.table.city'),
                        render: (r: (typeof tableData)[number]) => <ExpandableText text={String(r.room)} maxLength={20} />,
                      },
                    ]),
                  { key: 'bed', label: t('patientsPage.table.bed'), render: (r) => <ExpandableText text={String((r as { bed?: string }).bed || '—')} maxLength={24} /> },
                  { key: 'doctor', label: t('patientsPage.table.blood') },
                  ...(!isNurseView ? [{ key: 'lastVisit', label: t('patientsPage.table.registered') }] : []),
                  {
                    key: 'actions',
                    label: t('patientsPage.table.actions'),
                    render: (r) => {
                      const numericId = (r as { numericId: number }).numericId;
                      return (
                        <div className="flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
                          <ViewActionButton
                            onClick={() => openPatientDrawer(numericId)}
                            title="View Details"
                            size={14}
                          />
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              const p = patients.find((x) => x.id === numericId)
                                || allPatients.find((x) => x.id === numericId);
                              if (p) {
                                setBarcodeCardFromCreate(false);
                                setBarcodeCardPatient(p);
                              } else {
                                void openPatientDrawer(numericId);
                              }
                            }}
                            className="shrink-0 p-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/10 transition-all cursor-pointer"
                            title={t('patientsPage.table.viewBarcode')}
                          >
                            <Barcode size={13} />
                          </button>
                          {!isNurseView && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const p = patients.find((x) => x.id === numericId);
                                  if (p) openEditModal(p);
                                }}
                                className="shrink-0 p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 border border-amber-500/10 transition-all cursor-pointer"
                                title="Edit Record"
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDelete(numericId)}
                                className="shrink-0 p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 border border-rose-500/10 transition-all cursor-pointer"
                                title="Delete Record"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      );
                    },
                  },
                ]}
                data={tableData}
                onRowClick={(row) => openPatientDrawer(row.numericId)}
                hidePagination
              />
            </div>
            {patients.length === 0 && (
              error?.toLowerCase().includes('no cached patient') ? (
                <EmptyDataState
                  title="No cached patients"
                  description="Patient records have not been saved on this device yet. Connect to the network while signed in to store them for offline use. Demo data is not shown."
                />
              ) : (
                <p className="text-center py-12 text-neutral-400 italic">
                  {appliedFromDate || appliedToDate
                    ? t('patientsPage.search.noResultsDate')
                    : debouncedSearch.trim()
                      ? t('patientsPage.search.noResults')
                      : t('patientsPage.search.noPatients')}
                </p>
              )
            )}
          </div>
        )}
      </div>

      {!loading && pagination.total > 0 && (
        <div className="min-w-0 w-full overflow-x-auto">
          <Pagination
            page={pagination.page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            pageSize={pagination.size}
            alwaysShow={true}
            onPageChange={(nextPage) => setPagination((p) => ({ ...p, page: nextPage }))}
            onPageSizeChange={(size) => setPagination(p => ({ ...p, size, page: 1 }))}
          />
        </div>
      )}
        </>
      ) : (
        <PatientDetailsView
          patient={selectedPatient}
          loading={drawerLoading}
          isNurseView={isNurseView}
          history={history}
          documents={documents}
          familyMembers={familyMembers}
          dbDoctors={dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors}
          admissionStatus={selectedPatientAdmissionStatus}
          showAppointmentsView={showAppointmentsView}
          loadingAppointments={loadingAppointments}
          patientAppointments={patientAppointments}
          onToggleAppointmentsView={async () => {
            if (showAppointmentsView) {
              setShowAppointmentsView(false);
              return;
            }
            if (!selectedPatient) return;
            setLoadingAppointments(true);
            try {
              const res = await getPatientAppointmentsApi(selectedPatient.id);
              const items = res?.data ?? [];
              setPatientAppointments(items);
              if ((dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors).length === 0) {
                try {
                  const docRes = await listDoctorsApi({ page: 1, size: 200 });
                  const docItems = unwrapPaginated(docRes).items || [];
                  dbDoctorsRef.current = docItems;
                  setDbDoctors(docItems);
                } catch { }
              }
              setShowAppointmentsView(true);
            } catch {
              setPatientAppointments([]);
              setShowAppointmentsView(true);
            } finally {
              setLoadingAppointments(false);
            }
          }}
          onBack={() => {
            setSelectedPatientId(null);
            setPatientDetail(null);
            setShowAppointmentsView(false);
            setShowVisitHistoryPopup(false);
          }}
          onEdit={(p) => openEditModal(p)}
          onDelete={(id) => requestDelete(id)}
          onOpenBarcodeCard={(p) => {
            setBarcodeCardFromCreate(false);
            setBarcodeCardPatient(p);
          }}
          uploadingDoc={documentUploading}
          downloadingDocId={downloadingDocId}
          viewingDocId={viewingDocId}
          deletingDocId={deletingDocId}
          onUploadDocument={handleDocumentUpload}
          onViewDocument={handleViewDocument}
          onDownloadDocument={handleDownloadDocument}
          onDeleteDocument={handleDeleteDocument}
          familyName={familyName}
          familyRelationship={familyRelationship}
          familyPhone={familyPhone}
          familyEmail={familyEmail}
          familyFormErrors={familyFormErrors}
          familySubmitting={familySubmitting}
          deletingFamilyMemberId={deletingFamilyMemberId}
          onFamilyNameChange={(rawVal) => {
            const val = rawVal.replace(/[^a-zA-Z\s.'-]/g, '');
            setFamilyName(val);
            if (familyFormErrors.fullName) {
              setFamilyFormErrors((prev) => ({ ...prev, fullName: getFamilyNameError(val) }));
            }
          }}
          onFamilyNameBlur={() => setFamilyFormErrors((prev) => ({ ...prev, fullName: getFamilyNameError(familyName) }))}
          onFamilyRelationshipChange={(val) => setFamilyRelationship(val)}
          onFamilyPhoneChange={(rawVal) => {
            const d = rawVal.replace(/\D/g, '').slice(0, 10);
            if (!d.length || ['6', '7', '8', '9'].includes(d[0])) {
              setFamilyPhone(d);
              if (familyFormErrors.phone) {
                setFamilyFormErrors((prev) => ({ ...prev, phone: getPhoneError(d) }));
              }
            }
          }}
          onFamilyPhoneBlur={() => setFamilyFormErrors((prev) => ({ ...prev, phone: getPhoneError(familyPhone) }))}
          onFamilyEmailChange={(val) => {
            setFamilyEmail(val);
            if (familyFormErrors.email) {
              setFamilyFormErrors((prev) => ({ ...prev, email: getEmailError(val) }));
            }
          }}
          onFamilyEmailBlur={() => setFamilyFormErrors((prev) => ({ ...prev, email: getEmailError(familyEmail) }))}
          onAddFamilyMember={handleAddFamilyMember}
          onDeleteFamilyMember={handleDeleteFamilyMember}
        />
      )}

      <PatientBarcodeCardDialog
        open={barcodeCardPatient !== null}
        patient={barcodeCardPatient}
        hospitalName={currentUser?.hospitalName || DEFAULT_HOSPITAL_NAME}
        title={barcodeCardFromCreate ? t('patientsPage.barcode.createdTitle') : t('patientsPage.barcode.cardTitle')}
        description={barcodeCardFromCreate ? t('patientsPage.barcode.createdDescription') : undefined}
        onOpenChange={(open) => {
          if (!open) {
            setBarcodeCardPatient(null);
            setBarcodeCardFromCreate(false);
          }
        }}
      />

<<<<<<< HEAD
      <PatientBarcodeScanDialog
        open={scanPatientOpen}
        localPatients={[...patients, ...allPatients]}
        onOpenChange={setScanPatientOpen}
        onPatientFound={(patient) => handleScannedPatient(patient)}
      />
=======
            {drawerLoading && !selectedPatient && (
              <div className="flex justify-center py-12 gap-2 text-neutral-400">
                <Loader2 className="animate-spin" size={20} />
                <span className="text-sm">{t('patientsPage.drawer.loadingProfile')}</span>
              </div>
            )}

            {!drawerLoading && !selectedPatient && (
              <p className="text-sm text-rose-600 dark:text-rose-400 py-8 text-center">
                Patient details could not be displayed. Try scanning again or open the patient from the list.
              </p>
            )}

            {selectedPatient && !showAppointmentsView && (
              <DetailViewBody showClose={false}>
                {drawerLoading && (
                  <div className="flex items-center gap-2 text-cyan-700 dark:text-cyan-300 text-xs font-semibold">
                    <Loader2 className="animate-spin" size={14} />
                    {t('patientsPage.drawer.loadingProfile')}
                  </div>
                )}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 bg-neutral-50 dark:bg-[#0b0f19]/50 p-3 sm:p-4 rounded-2xl border border-neutral-100 dark:border-white/10 min-w-0">
                  <img
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(displayName(selectedPatient))}&background=e0f2fe&color=0369a1`}
                    alt=""
                    className="h-14 w-14 rounded-xl border border-neutral-200 dark:border-white/10 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white break-words">{displayName(selectedPatient)}</h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 break-words">
                      {selectedPatient.barcode_number || selectedPatient.patient_code || `#${selectedPatient.id}`} · Age{' '}
                      {displayAge(selectedPatient)} · {selectedPatient.gender}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant={statusBadgeVariant(selectedPatient.status)}>
                        {selectedPatient.status}
                      </Badge>
                      {selectedPatient.blood_group && selectedPatient.blood_group !== 'null' && (
                        <Badge variant="secondary">{selectedPatient.blood_group}</Badge>
                      )}
                      {selectedPatient.condition_status && (
                        <Badge variant="warning" className="text-amber-600 border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-900/50">
                          {selectedPatient.condition_status}
                        </Badge>
                      )}
                      {selectedPatientAdmissionStatus && (
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${getAdmissionStatusBadgeClass(selectedPatientAdmissionStatus)}`}
                        >
                          {selectedPatientAdmissionStatus}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {encodePatientBarcodeValue(selectedPatient) && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
                      {t('patientsPage.barcode.cardTitle')}
                    </p>
                    <PatientBarcodeCard
                      patient={selectedPatient}
                      hospitalName={currentUser?.hospitalName || DEFAULT_HOSPITAL_NAME}
                    />
                  </div>
                )}

                {/* Personal Info */}
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.personalInfo')}</p>
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <DetailViewField
                    label={t('patientsPage.drawer.fields.status')}
                    value={selectedPatient.status}
                    variant="badge"
                    badgeActive={String(selectedPatient.status || '').toLowerCase() === 'active'}
                  />
                  <DetailViewField label="Barcode" value={selectedPatient.barcode_number} variant="mono" />
                  <DetailViewField label="Patient ID" value={selectedPatient.patient_code || selectedPatient.id} variant="mono" />
                  <DetailViewField label="Hospital" value={selectedPatient.hospital_name || currentUser?.hospitalName} />
                  <DetailViewField label={t('patientsPage.drawer.fields.bloodGroup')} value={selectedPatient.blood_group && selectedPatient.blood_group !== 'null' ? selectedPatient.blood_group : null} />
                  <DetailViewField label={t('patientsPage.drawer.fields.maritalStatus')} value={selectedPatient.marital_status} />
                  <DetailViewField label={t('patientsPage.drawer.fields.preferredLanguage')} value={selectedPatient.preferred_language} />
                  <DetailViewField label={t('patientsPage.drawer.fields.dateOfBirth')} value={selectedPatient.dob} variant="mono" />
                  <DetailViewField label={t('patientsPage.drawer.fields.gender')} value={selectedPatient.gender} />
                  <DetailViewField label="Age" value={displayAge(selectedPatient)} />
                </DetailViewGrid>

                {/* Contact Info */}
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.contact')}</p>
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <DetailViewField label={t('patientsPage.drawer.fields.phone')} value={format10DigitPhone(selectedPatient.phone)} variant="mono" />
                  <DetailViewField label={t('patientsPage.drawer.fields.email')} value={selectedPatient.email} />
                  <DetailViewField
                    label={t('patientsPage.drawer.fields.address')}
                    value={<ExpandableText text={[selectedPatient.address, selectedPatient.city, selectedPatient.state, selectedPatient.pincode].filter(Boolean).join(', ')} maxLength={120} />}
                    fullWidth
                  />
                </DetailViewGrid>

                {/* Emergency Contact */}
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.emergencyContact')}</p>
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <DetailViewField
                    label={t('patientsPage.drawer.fields.emergencyName')}
                    value={
                      selectedPatient.emergency_contact_name ||
                      (selectedPatient as any).emergencyContactName ||
                      undefined
                    }
                  />
                  <DetailViewField
                    label={t('patientsPage.drawer.fields.emergencyPhone')}
                    value={format10DigitPhone(
                      selectedPatient.emergency_contact_number ||
                      (selectedPatient as any).emergencyContactNumber ||
                      undefined
                    )}
                    variant="mono"
                  />
                </DetailViewGrid>

                {/* Clinical Info */}
                <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.clinicalInfo')}</p>
                <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <DetailViewField label={t('patientsPage.drawer.fields.diagnosis')} value={selectedPatient.diagnosis} fullWidth />
                  <DetailViewField label={t('patientsPage.drawer.fields.allergies')} value={selectedPatient.allergies || t('patientsPage.drawer.fields.allergiesNone')} fullWidth />
                  <DetailViewField label={t('patientsPage.drawer.fields.medicalHistory')} value={selectedPatient.medical_history} fullWidth />
                  <DetailViewField label={t('patientsPage.drawer.fields.chronicDisease')} value={selectedPatient.chronic_disease} fullWidth />
                  <DetailViewField label={t('patientsPage.drawer.fields.conditionStatus')} value={selectedPatient.condition_status} />
                  <DetailViewField
                    label={t('patientsPage.drawer.fields.admissionStatus', 'Admission Status')}
                    value={
                      <span
                        className={`inline-flex mt-0.5 items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${getAdmissionStatusBadgeClass(selectedPatientAdmissionStatus)}`}
                      >
                        {selectedPatientAdmissionStatus || 'Not Admitted'}
                      </span>
                    }
                  />
                  {isNurseView && selectedPatient.assignment_status && (
                    <DetailViewField
                      label={t('patientsPage.drawer.fields.assignmentStatus', 'Assignment Status')}
                      value={selectedPatient.assignment_status}
                    />
                  )}
                  {isNurseView && selectedPatient.assignment_notes && (
                    <DetailViewField
                      label={t('patientsPage.drawer.fields.assignmentNotes', 'Assignment Notes')}
                      value={selectedPatient.assignment_notes}
                      fullWidth
                    />
                  )}
                </DetailViewGrid>

                {hasActiveBedAllocation(selectedPatient) && (
                  <>
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.bedAllocation')}</p>
                    {isBedAllocationObject(selectedPatient.bed_allocation) ? (
                      <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <DetailViewField label={t('patientsPage.drawer.fields.bed')} value={selectedPatient.bed_allocation.bed_name} />
                        <DetailViewField label={t('patientsPage.drawer.fields.bedType')} value={selectedPatient.bed_allocation.bed_type} />
                        <DetailViewField
                          label={t('patientsPage.drawer.fields.room')}
                          value={
                            selectedPatient.bed_allocation.room_name ||
                            (selectedPatient.bed_allocation.room_number
                              ? String(selectedPatient.bed_allocation.room_number)
                              : undefined)
                          }
                        />
                        <DetailViewField
                          label={t('patientsPage.drawer.fields.floor')}
                          value={
                            selectedPatient.bed_allocation.floor_name ||
                            (selectedPatient.bed_allocation.floor_number
                              ? String(selectedPatient.bed_allocation.floor_number)
                              : undefined)
                          }
                        />
                        <DetailViewField
                          label={t('patientsPage.drawer.fields.allocated')}
                          value={formatDateTime(selectedPatient.bed_allocation.allocation_time || undefined)}
                          variant="mono"
                        />
                        <DetailViewField
                          label={t('patientsPage.drawer.fields.admission')}
                          value={formatDateTime(selectedPatient.bed_allocation.admission_date || undefined)}
                          variant="mono"
                        />
                      </DetailViewGrid>
                    ) : (
                      <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <DetailViewField
                          label={t('patientsPage.drawer.fields.bedAllocation')}
                          value={formatBedAllocationLabel(selectedPatient.bed_allocation) || undefined}
                          fullWidth
                        />
                      </DetailViewGrid>
                    )}
                  </>
                )}

                {Array.isArray(selectedPatient.bed_history) && selectedPatient.bed_history.length > 0 && (
                  <>
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.bedHistory')}</p>
                    <div className="space-y-2">
                      {selectedPatient.bed_history.map((entry, index) => (
                        <div
                          key={`${entry.bed_name || 'bed'}-${entry.admitted_date || index}`}
                          className="bg-neutral-50 p-3 rounded-xl border border-neutral-100 text-xs"
                        >
                          <p className="font-semibold text-neutral-800 break-words">
                            {[entry.floor_name, entry.room_name, entry.bed_name].filter(Boolean).join(' · ') || 'Bed stay'}
                          </p>
                          <p className="text-neutral-500 mt-0.5">
                            {t('patientsPage.drawer.bedHistory.admitted')} {formatDate(entry.admitted_date || undefined)} · {t('patientsPage.drawer.bedHistory.discharged')} {formatDate(entry.discharged_date || undefined)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Insurance */}
                {!isNurseView && (
                  <>
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.insurance')}</p>
                    <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <DetailViewField
                        label={t('patientsPage.drawer.fields.provider')}
                        value={selectedPatient.insurance_provider}
                      />
                      <DetailViewField
                        label={t('patientsPage.drawer.fields.policyNumber')}
                        value={selectedPatient.insurance_number}
                        variant="mono"
                      />
                    </DetailViewGrid>
                  </>
                )}

                {/* Guardian Info */}
                {(selectedPatient.guardian_patient_id || selectedPatient.relationship_to_guardian) && (
                  <>
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.guardian')}</p>
                    <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <DetailViewField label={t('patientsPage.drawer.fields.guardianPatientId')} value={selectedPatient.guardian_patient_id ? String(selectedPatient.guardian_patient_id) : undefined} variant="mono" />
                      <DetailViewField label={t('patientsPage.drawer.fields.relationship')} value={selectedPatient.relationship_to_guardian} />
                    </DetailViewGrid>
                  </>
                )}

                {/* Timestamps */}
                {!isNurseView && (
                  <>
                    <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider pt-1">{t('patientsPage.drawer.sections.recordInfo')}</p>
                    <DetailViewGrid className="grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      <DetailViewField label={t('patientsPage.drawer.fields.registered')} value={formatDetailDate(selectedPatient.created_at)} variant="mono" />
                      <DetailViewField label={t('patientsPage.drawer.fields.lastUpdated')} value={formatDetailDate(selectedPatient.updated_at || selectedPatient.created_at)} variant="mono" />
                    </DetailViewGrid>
                  </>
                )}
              </DetailViewBody>
            )}

            {!drawerLoading && selectedPatient && !showAppointmentsView && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={openVisitHistoryPopup}
                      className="text-[10px] font-bold text-neutral-400 uppercase flex items-center gap-1 hover:text-indigo-600 transition-colors"
                    >
                      <Clock size={11} /> {t('patientsPage.visitHistory.title')}
                      {history.length > 0 && (
                        <span className="ml-1 px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-extrabold border border-indigo-100 normal-case">
                          {history.length}
                        </span>
                      )}
                    </button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={openVisitHistoryPopup}
                      className="h-7 border-indigo-200 text-indigo-700 hover:bg-indigo-50 text-[11px] font-bold px-2.5"
                    >
                      <Eye size={12} className="mr-1" />
                      {t('patientsPage.visitHistory.viewButton')}
                    </Button>
                  </div>
                  {history.length === 0 ? (
                    <p className="text-xs text-neutral-400 italic">{t('patientsPage.visitHistory.noHistory')}</p>
                  ) : (
                    <ul className="space-y-2 max-h-32 overflow-y-auto border-l border-neutral-200 pl-3">
                      {history.slice(0, 3).map((h, i) => (
                        <li key={h.id ?? i} className="text-xs">
                          <p className="text-neutral-400">
                            {formatDate(h.visit_date ?? h.date)}
                          </p>
                          <p className="font-semibold text-neutral-800">{h.diagnosis || 'Visit'}</p>
                          {h.doctor_name || h.doctor ? (
                            <p className="text-neutral-500">{t('patientsPage.visitHistory.doctor')} {h.doctor_name ?? h.doctor}</p>
                          ) : null}
                        </li>
                      ))}
                      {history.length > 3 && (
                        <li>
                          <button
                            type="button"
                            onClick={openVisitHistoryPopup}
                            className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
                          >
                            {t('patientsPage.visitHistory.viewAll', { count: history.length })}
                          </button>
                        </li>
                      )}
                    </ul>
                  )}
                </div>

                {prescriptionsFromHistory.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[10px] font-bold text-neutral-400 uppercase flex items-center gap-1">
                      <Activity size={11} /> {t('patientsPage.visitHistory.prescriptionsTitle')}
                    </h4>
                    <div className="space-y-1">
                      {prescriptionsFromHistory.map((h, i) => (
                        <div
                          key={i}
                          className="text-xs bg-neutral-50 p-2 rounded-lg border border-neutral-100"
                        >
                          {h.prescription}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3 pt-2 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 min-w-0">
                    <h4 className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider flex items-center gap-1.5 flex-wrap min-w-0">
                      <FileText size={13} className="text-indigo-600 shrink-0" />
                      <span className="break-words">{t('patientsPage.documents.title')}</span>
                      {documents.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-extrabold border border-indigo-100">
                          {documents.length}
                        </span>
                      )}
                    </h4>

                    {!isNurseView && (
                      <>
                        <input
                          ref={documentInputRef}
                          type="file"
                          accept=".pdf,image/*,.doc,.docx"
                          className="hidden"
                          onChange={handleDocumentUpload}
                        />
                        <button
                          type="button"
                          disabled={documentUploading}
                          onClick={() => documentInputRef.current?.click()}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-bold text-xs px-3.5 py-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50 w-full sm:w-auto shrink-0"
                        >
                          {documentUploading ? (
                            <>
                              <Loader2 size={13} className="animate-spin text-white shrink-0" />
                              <span className="break-words">Uploading... {uploadProgress}%</span>
                            </>
                          ) : (
                            <>
                              <Upload size={13} className="text-white" />
                              <span>{t('patientsPage.documents.uploadButton')}</span>
                            </>
                          )}
                        </button>
                      </>
                    )}
                  </div>

                  {documents.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50/50 text-center">
                      <FileText size={24} className="mx-auto text-neutral-300 mb-1" />
                      <p className="text-xs text-neutral-500 font-medium">{t('patientsPage.documents.noDocuments')}</p>
                      {!isNurseView && (
                        <p className="text-[10px] text-neutral-400 mt-0.5">{t('patientsPage.documents.noDocumentsHint')}</p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {documents.map((doc, i) => {
                        const anyDoc = doc as any;
                        const name = anyDoc.document_name ?? doc.file_name ?? doc.name ?? 'Patient Document';
                        const docType = anyDoc.document_type || 'General';
                        const filePath = anyDoc.file_path ?? anyDoc.filePath ?? doc.url ?? doc.file_url;

                        let url = '';
                        if (filePath) {
                          if (filePath.startsWith('http://') || filePath.startsWith('https://') || filePath.startsWith('blob:') || filePath.startsWith('data:')) {
                            url = filePath;
                          } else {
                            const envBase = import.meta.env.VITE_API_BASE_URL;
                            const envProxy = import.meta.env.VITE_API_PROXY_TARGET;
                            let backendRoot = 'https://api-testing.nexacare360.com/';
                            if (import.meta.env.DEV) {
                              backendRoot = envProxy ?? 'https://api-testing.nexacare360.com/';
                            } else if (envBase && envBase.startsWith('http')) {
                              backendRoot = envBase.replace(/\/v1\/?$/, '');
                            }
                            backendRoot = backendRoot.replace(/\/+$/, '');
                            const normalizedPath = filePath.replace(/^app\//, '');
                            const cleanPath = normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`;
                            url = `${backendRoot}${cleanPath}`;
                          }
                        }

                        const docId = anyDoc.id ?? anyDoc.document_id ?? doc.id;
                        const isDownloading = downloadingDocId === docId;
                        const isViewing = viewingDocId === docId;

                        return (
                          <div
                            key={docId ?? `doc-${i}`}
                            className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-white dark:bg-slate-800/80 border border-neutral-200/80 dark:border-white/10 rounded-2xl shadow-xs hover:shadow-sm hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-all gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-slate-700 text-neutral-700 dark:text-neutral-200 font-bold text-[9px] uppercase tracking-wider">
                                  {docType}
                                </span>
                                <p className="font-bold text-neutral-800 dark:text-white text-xs truncate" title={name}>{name}</p>
                              </div>
                              <p className="text-[10px] text-neutral-400 dark:text-neutral-400 flex items-center gap-1">
                                <Clock size={10} />
                                <span>{formatDate(doc.created_at ?? doc.uploaded_at)}</span>
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-stretch sm:self-center justify-end">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isViewing}
                                onClick={() => handleViewDocument(docId, name, filePath || url)}
                                className="h-7 px-2.5 text-[11px] font-semibold border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-400 bg-cyan-50/50 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 hover:border-cyan-300 transition-all cursor-pointer"
                                title={t('patientsPage.documents.view')}
                              >
                                {isViewing ? <Loader2 size={12} className="animate-spin mr-1 text-cyan-600 dark:text-cyan-400" /> : <Eye size={12} className="mr-1 text-cyan-600 dark:text-cyan-400" />}
                                {t('patientsPage.documents.view')}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isDownloading || docId == null}
                                onClick={() => handleDownloadDocument(docId, name, filePath || url)}
                                className="h-7 px-2.5 text-[11px] font-semibold border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 hover:border-indigo-300 transition-all cursor-pointer"
                                title={t('patientsPage.documents.download')}
                              >
                                {isDownloading ? <Loader2 size={12} className="animate-spin mr-1 text-indigo-600 dark:text-indigo-400" /> : <Download size={12} className="mr-1 text-indigo-600 dark:text-indigo-400" />}
                                {t('patientsPage.documents.download')}
                              </Button>
                              {!isNurseView && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={deletingDocId === docId}
                                  onClick={() => handleDeleteDocument(docId)}
                                  className="h-7 px-2 text-[11px] font-semibold border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-300 transition-all cursor-pointer"
                                  title={t('patientsPage.documents.delete')}
                                >
                                  {deletingDocId === docId ? (
                                    <Loader2 size={12} className="animate-spin mr-1 text-rose-600 dark:text-rose-400" />
                                  ) : (
                                    <Trash2 size={12} className="mr-1 text-rose-600 dark:text-rose-400" />
                                  )}
                                  {t('patientsPage.documents.delete')}
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold text-neutral-400 dark:text-neutral-400 uppercase flex items-center gap-1">
                    <UsersRound size={11} /> {t('patientsPage.familyMembers.title')}
                    {familyMembers.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-full bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 text-[9px] font-bold normal-case">
                        {familyMembers.length}
                      </span>
                    )}
                  </h4>
                  {familyMembers.length === 0 ? (
                    <p className="text-xs text-neutral-400 dark:text-neutral-400 italic">{t('patientsPage.familyMembers.noMembers')}</p>
                  ) : (
                    <div className="space-y-2">
                      {familyMembers.map((fm, i) => (
                        <div
                          key={fm.id ?? i}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-800/80 p-3 rounded-xl border border-neutral-100 dark:border-white/10 shadow-sm min-w-0"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <div className="h-9 w-9 rounded-full bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-100 dark:border-cyan-800 flex items-center justify-center text-[10px] font-bold text-cyan-700 dark:text-cyan-400 shrink-0">
                              {fm.full_name
                                .split(/\s+/)
                                .map((n) => n[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase() || 'FM'}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-bold text-neutral-800 dark:text-white text-xs">{fm.full_name}</p>
                                <span className="text-[9px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-neutral-100 dark:bg-slate-700 text-neutral-500 dark:text-neutral-300">
                                  {fm.relationship_type}
                                </span>
                              </div>
                              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 flex items-center gap-1 mt-1">
                                <Phone size={10} className="shrink-0" />
                                {fm.phone}
                              </p>
                              {fm.email && (
                                <p className="text-[10px] text-neutral-400 dark:text-neutral-400 flex items-center gap-1 mt-0.5">
                                  <Mail size={10} className="shrink-0" />
                                  {fm.email}
                                </p>
                              )}
                            </div>
                          </div>
                          {!isNurseView && fm.id != null && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={deletingFamilyMemberId === fm.id}
                              onClick={() => handleDeleteFamilyMember(fm.id!)}
                              className="h-7 px-2 text-[10px] border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-300 shrink-0 self-end sm:self-center"
                              title="Delete Family Member"
                            >
                              {deletingFamilyMemberId === fm.id ? (
                                <Loader2 size={12} className="animate-spin mr-1" />
                              ) : (
                                <Trash2 size={12} className="mr-1 text-rose-600 dark:text-rose-400" />
                              )}
                              Delete
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {!isNurseView && (
                    <form
                      noValidate
                      onSubmit={handleAddFamilyMember}
                      className="space-y-2 bg-neutral-50 dark:bg-slate-900/60 p-3 rounded-xl border border-neutral-100 dark:border-white/10"
                    >
                      <p className="text-[9px] font-bold text-neutral-400 dark:text-neutral-400 uppercase">{t('patientsPage.familyMembers.addTitle')}</p>
                      <div>
                        <Input
                          placeholder={t('patientsPage.familyMembers.fullNamePlaceholder')}
                          value={familyName}
                          onBlur={() => {
                            const err = getFamilyNameError(familyName);
                            setFamilyFormErrors((prev) => ({ ...prev, fullName: err }));
                          }}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[^a-zA-Z\s.'-]/g, '');
                            setFamilyName(val);
                            if (familyFormErrors.fullName) {
                              const err = getFamilyNameError(val);
                              setFamilyFormErrors((prev) => ({ ...prev, fullName: err }));
                            }
                          }}
                          className={`text-xs bg-white dark:bg-slate-800 dark:text-white dark:border-white/10 ${familyFormErrors.fullName ? 'border-rose-400 focus-visible:ring-rose-400' : ''}`}
                        />
                        {familyFormErrors.fullName && (
                          <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 font-medium">{familyFormErrors.fullName}</p>
                        )}
                      </div>
                      <select
                        className="w-full rounded-lg border border-neutral-200 dark:border-white/10 px-2 py-1.5 text-xs bg-white dark:bg-slate-800 dark:text-white"
                        value={familyRelationship}
                        onChange={(e) => setFamilyRelationship(e.target.value)}
                      >
                        {['Spouse', 'Parent', 'Child', 'Sibling', 'Other'].map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <div>
                        <Input
                          type="tel"
                          placeholder={t('patientsPage.familyMembers.phonePlaceholder')}
                          value={familyPhone}
                          onBlur={() => {
                            const err = getPhoneError(familyPhone);
                            setFamilyFormErrors((prev) => ({ ...prev, phone: err }));
                          }}
                          onChange={(e) => {
                            const d = e.target.value.replace(/\D/g, '').slice(0, 10);
                            if (!d.length || ['6', '7', '8', '9'].includes(d[0])) {
                              setFamilyPhone(d);
                              if (familyFormErrors.phone) {
                                const err = getPhoneError(d);
                                setFamilyFormErrors((prev) => ({ ...prev, phone: err }));
                              }
                            }
                          }}
                          className={`text-xs bg-white dark:bg-slate-800 dark:text-white dark:border-white/10 ${familyFormErrors.phone ? 'border-rose-400 focus-visible:ring-rose-400' : ''}`}
                        />
                        {familyFormErrors.phone && (
                          <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 font-medium">{familyFormErrors.phone}</p>
                        )}
                      </div>
                      <div>
                        <Input
                          type="email"
                          placeholder={t('patientsPage.familyMembers.emailPlaceholder')}
                          value={familyEmail}
                          onBlur={() => {
                            const err = getEmailError(familyEmail);
                            setFamilyFormErrors((prev) => ({ ...prev, email: err }));
                          }}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFamilyEmail(val);
                            if (familyFormErrors.email) {
                              const err = getEmailError(val);
                              setFamilyFormErrors((prev) => ({ ...prev, email: err }));
                            }
                          }}
                          className={`text-xs bg-white dark:bg-slate-800 dark:text-white dark:border-white/10 ${familyFormErrors.email ? 'border-rose-400 focus-visible:ring-rose-400' : ''}`}
                        />
                        {familyFormErrors.email && (
                          <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 font-medium">{familyFormErrors.email}</p>
                        )}
                      </div>
                      <Button
                        type="submit"
                        size="sm"
                        disabled={familySubmitting}
                        className="bg-neutral-800 dark:bg-slate-700 hover:dark:bg-slate-600 text-white text-xs w-full"
                      >
                        {familySubmitting ? t('patientsPage.familyMembers.adding') : t('patientsPage.familyMembers.addMember')}
                      </Button>
                    </form>
                  )}
                </div>
              </>
            )}
            {!drawerLoading && selectedPatient && showAppointmentsView && (
              <div className="space-y-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-neutral-800 dark:text-white flex items-start gap-2 break-words">
                    <Calendar size={14} className="text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                    <span>{t('patientsPage.appointmentsView.title')} — {displayName(selectedPatient)}</span>
                  </h3>
                </div>
                {loadingAppointments ? (
                  <div className="flex justify-center py-8 gap-2 text-neutral-400">
                    <Loader2 className="animate-spin" size={18} />
                    <span className="text-sm">{t('patientsPage.appointmentsView.loading')}</span>
                  </div>
                ) : patientAppointments.length === 0 ? (
                  <div className="text-center py-8 text-neutral-400 dark:text-neutral-400">
                    <Calendar size={32} className="mx-auto mb-2 opacity-40" />
                    <p className="text-sm font-medium">{t('patientsPage.appointmentsView.noAppointments')}</p>
                    <p className="text-xs mt-1">{t('patientsPage.appointmentsView.noAppointmentsHint')}</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[70vh] overflow-y-auto">
                    {patientAppointments.map((appt, idx) => {
                      const dateStr = appt.appointment_date || '';
                      const timeStr = appt.appointment_time || '';
                      const status = appt.appointment_status || 'Scheduled';
                      const docName = resolveAppointmentDoctorName(
                        appt,
                        dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors
                      );
                      const typeLabel = appt.appointment_type || 'Consultation';
                      const notes = appt.notes || '';
                      const statusColor =
                        status === 'Completed' || status === 'confirmed'
                          ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : status === 'Cancelled'
                            ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                            : 'bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
                      return (
                        <div
                          key={appt.id ?? idx}
                          className="bg-white dark:bg-slate-800/80 border border-neutral-200 dark:border-white/10 rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-neutral-800 dark:text-white">
                                  {dateStr ? formatDate(dateStr) : '—'}
                                </span>
                                <span className="text-[10px] font-mono text-neutral-500 dark:text-neutral-400">
                                  {timeStr || '—'}
                                </span>
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${statusColor}`}>
                                  {status}
                                </span>
                              </div>
                              <div className="mt-1.5 space-y-0.5">
                                <p className="text-xs text-neutral-600">
                                  <span className="font-semibold text-neutral-700">{t('patientsPage.appointmentsView.doctor')}</span> {docName}
                                </p>
                                <p className="text-xs text-neutral-600">
                                  <span className="font-semibold text-neutral-700">{t('patientsPage.appointmentsView.type')}</span> {typeLabel}
                                </p>
                                {notes && (
                                  <p className="text-xs text-neutral-500 line-clamp-2">{notes}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
>>>>>>> 206910e2 (Barcode isssue)

      {showVisitHistoryPopup && createPortal(
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 pointer-events-auto"
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="absolute inset-0 bg-neutral-900/60 backdrop-blur-sm"
            aria-label="Close visit history"
            onClick={() => setShowVisitHistoryPopup(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="visit-history-title"
            data-overlay-scrollable
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-2xl flex flex-col min-h-0 pointer-events-auto"
            style={{ maxHeight: 'min(90dvh, calc(100vh - 2rem))' }}
          >
            <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-4 border-b border-neutral-100 dark:border-white/10 shrink-0">
              <div className="min-w-0">
                <h3 id="visit-history-title" className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Clock size={16} className="text-indigo-600 shrink-0" />
                  <span className="break-words">
                    {t('patientsPage.visitHistory.popupTitle')}
                    {selectedPatient ? ` — ${displayName(selectedPatient)}` : ''}
                  </span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {history.length > 0
                    ? t('patientsPage.visitHistory.recordCount', { count: history.length })
                    : t('patientsPage.visitHistory.noHistoryHint')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVisitHistoryPopup(false)}
                className="shrink-0 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 hover:text-neutral-700"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <div
              data-overlay-scrollable
              className="min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 sm:px-5 py-4 space-y-2"
              style={{ maxHeight: 'calc(min(90dvh, 100vh - 2rem) - 6.5rem)' }}
            >
              {loadingHistory ? (
                <div className="flex justify-center py-10 gap-2 text-neutral-400">
                  <Loader2 className="animate-spin" size={18} />
                  <span className="text-sm">{t('patientsPage.visitHistory.loading')}</span>
                </div>
              ) : history.length === 0 ? (
                <div className="text-center py-10 text-neutral-400">
                  <Clock size={32} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-medium">{t('patientsPage.visitHistory.noHistory')}</p>
                  <p className="text-xs mt-1">{t('patientsPage.visitHistory.noHistoryHint')}</p>
                </div>
              ) : (
                history.map((h, i) => (
                  <div
                    key={h.id ?? i}
                    className="bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-white/10 rounded-xl p-3"
                  >
                    <p className="text-[11px] font-mono text-neutral-500">
                      {formatDate(h.visit_date ?? h.date)}
                    </p>
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white mt-0.5">
                      {h.diagnosis || 'Visit'}
                    </p>
                    {(h.doctor_name || h.doctor) && (
                      <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1">
                        {t('patientsPage.visitHistory.doctor')} {h.doctor_name ?? h.doctor}
                      </p>
                    )}
                    {h.prescription && (
                      <p className="text-xs text-neutral-600 mt-0.5">
                        {t('patientsPage.visitHistory.prescription')} {h.prescription}
                      </p>
                    )}
                    {h.notes && (
                      <p className="text-xs text-neutral-500 mt-1">
                        <ExpandableText text={h.notes} maxLength={160} />
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {showVisitHistoryPopup && createPortal(
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 pointer-events-auto"
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="absolute inset-0 bg-neutral-900/60 backdrop-blur-sm"
            aria-label="Close visit history"
            onClick={() => setShowVisitHistoryPopup(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="visit-history-title"
            data-overlay-scrollable
            className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-slate-900 shadow-2xl flex flex-col min-h-0 pointer-events-auto"
            style={{ maxHeight: 'min(90dvh, calc(100vh - 2rem))' }}
          >
            <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-4 border-b border-neutral-100 dark:border-white/10 shrink-0">
              <div className="min-w-0">
                <h3 id="visit-history-title" className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                  <Clock size={16} className="text-indigo-600 shrink-0" />
                  <span className="break-words">
                    {t('patientsPage.visitHistory.popupTitle')}
                    {selectedPatient ? ` — ${displayName(selectedPatient)}` : ''}
                  </span>
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {history.length > 0
                    ? t('patientsPage.visitHistory.recordCount', { count: history.length })
                    : t('patientsPage.visitHistory.noHistoryHint')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVisitHistoryPopup(false)}
                className="shrink-0 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-white/10 hover:text-neutral-700"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <div
              data-overlay-scrollable
              className="min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 sm:px-5 py-4 space-y-2"
              style={{ maxHeight: 'calc(min(90dvh, 100vh - 2rem) - 6.5rem)' }}
            >
              {loadingHistory ? (
                <div className="flex justify-center py-10 gap-2 text-neutral-400">
                  <Loader2 className="animate-spin" size={18} />
                  <span className="text-sm">{t('patientsPage.visitHistory.loading')}</span>
                </div>
              ) : history.length === 0 ? (
                <div className="text-center py-10 text-neutral-400">
                  <Clock size={32} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-medium">{t('patientsPage.visitHistory.noHistory')}</p>
                  <p className="text-xs mt-1">{t('patientsPage.visitHistory.noHistoryHint')}</p>
                </div>
              ) : (
                history.map((h, i) => (
                  <div
                    key={h.id ?? i}
                    className="bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-white/10 rounded-xl p-3"
                  >
                    <p className="text-[11px] font-mono text-neutral-500">
                      {formatDate(h.visit_date ?? h.date)}
                    </p>
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white mt-0.5">
                      {h.diagnosis || 'Visit'}
                    </p>
                    {(h.doctor_name || h.doctor) && (
                      <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1">
                        {t('patientsPage.visitHistory.doctor')} {h.doctor_name ?? h.doctor}
                      </p>
                    )}
                    {h.prescription && (
                      <p className="text-xs text-neutral-600 mt-0.5">
                        {t('patientsPage.visitHistory.prescription')} {h.prescription}
                      </p>
                    )}
                    {h.notes && (
                      <p className="text-xs text-neutral-500 mt-1">
                        <ExpandableText text={h.notes} maxLength={160} />
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      <Sheet open={showModal} onOpenChange={(open) => { if (!open) setShowModal(false); }}>
        <SheetContent className="w-full min-w-0">
          <SheetHeader className="flex-col items-stretch gap-3 sm:flex-row sm:items-center px-4 sm:px-6 py-3 sm:py-4">
            <SheetTitle className="min-w-0 text-base sm:text-lg break-words">
              <User className="text-cyan-600 inline mr-2 shrink-0" size={20} />
              {modalMode === 'add' ? t('patientsPage.form.registerTitle') : t('patientsPage.form.updateTitle')}
            </SheetTitle>
            <div className="flex items-center gap-2 self-end sm:self-center sm:ml-auto shrink-0">
              <PatientGenderAvatar gender={gender} />
              <SheetCloseButton className="shrink-0" />
            </div>
          </SheetHeader>

          <SheetBody className="px-4 sm:px-6 min-w-0">
            <form noValidate onSubmit={handleSubmit} className="space-y-4 text-xs min-w-0">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 min-w-0">
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.firstName')} <span className="text-rose-600 dark:text-rose-400">{t('patientsPage.form.required')}</span>
                  </label>
                  <Input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value.replace(/[^a-zA-Z]/g, ''))}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.firstName ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    required
                  />
                  {formErrors.firstName && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.firstName}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.lastName')} <span className="text-rose-600 dark:text-rose-400">{t('patientsPage.form.required')}</span>
                  </label>
                  <Input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value.replace(/[^a-zA-Z]/g, ''))}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.lastName ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    required
                  />
                  {formErrors.lastName && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.lastName}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.phone')} <span className="text-rose-600 dark:text-rose-400">{t('patientsPage.form.required')}</span>
                  </label>
                  <Input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '').slice(0, 10);
                      if (!d.length || ['6', '7', '8', '9'].includes(d[0])) setPhone(d);
                    }}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.phone ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    required
                  />
                  {formErrors.phone && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.phone}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.email')}</label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.email ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                  />
                  {formErrors.email && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.email}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.dateOfBirth')} <span className="text-neutral-400">{t('patientsPage.form.optional', '(Optional)')}</span>
                  </label>
                  <Input
                    type="date"
                    max={todayStr}
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.dob ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                  />
                  {formErrors.dob && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.dob}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.gender')} <span className="text-neutral-400">{t('patientsPage.form.optional', '(Optional)')}</span>
                  </label>
                  <div className="flex items-start gap-2.5">
                    <div className="min-w-0 flex-1">
                      <select
                        className={`w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border ${formErrors.gender ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'
                          } px-3 py-2 text-neutral-800 dark:text-white`}
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                      >
                        <option value="">{t('patientsPage.form.fields.selectGender')}</option>
                        {GENDERS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                      {formErrors.gender && (
                        <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.gender}</p>
                      )}
                    </div>
                    <PatientGenderAvatar gender={gender} />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.bloodGroup')} <span className="text-neutral-400">{t('patientsPage.form.optional', '(Optional)')}</span>
                  </label>
                  <select
                    className={`w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border ${formErrors.bloodGroup ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'
                      } px-3 py-2 text-neutral-800 dark:text-white`}
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                  >
                    <option value="">{t('patientsPage.form.fields.selectBloodGroup')}</option>
                    {BLOOD_GROUPS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  {formErrors.bloodGroup && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.bloodGroup}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.maritalStatus')}</label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-3 py-2 text-neutral-800 dark:text-white"
                    value={maritalStatus}
                    onChange={(e) => setMaritalStatus(e.target.value)}
                  >
                    <option value="">{t('patientsPage.form.fields.selectMaritalStatus')}</option>
                    <option value="Single">{t('patientsPage.form.fields.single')}</option>
                    <option value="Married">{t('patientsPage.form.fields.married')}</option>
                    <option value="Divorced">{t('patientsPage.form.fields.divorced')}</option>
                    <option value="Widowed">{t('patientsPage.form.fields.widowed')}</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.status')} <span className="text-neutral-400">{t('patientsPage.form.optional', '(Optional)')}</span>
                  </label>
                  <select
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-3 py-2 text-neutral-800 dark:text-white"
                    value={patientStatus}
                    onChange={(e) => setPatientStatus(e.target.value as PatientStatus)}
                  >
                    <option value="">{t('patientsPage.form.fields.selectStatus', 'Select Status')}</option>
                    <option value="active">{t('patientsPage.filters.active')}</option>
                    <option value="inactive">{t('patientsPage.filters.inactive')}</option>
                  </select>
                </div>
                {!isDoctorView && !isNurseView && (
                  <div className="md:col-span-2">
                    <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                      {t('patientsPage.form.fields.assignDoctor', 'Assign Doctor')}
                    </label>
                    <select
                      className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-3 py-2 text-neutral-800 dark:text-white"
                      value={assignedDoctorId}
                      onChange={(e) => setAssignedDoctorId(e.target.value)}
                    >
                      <option value="">{t('patientsPage.form.fields.selectDoctor', 'Select doctor')}</option>
                      {(dbDoctorsRef.current.length ? dbDoctorsRef.current : dbDoctors).map((d: any) => (
                        <option key={d.id} value={String(d.id)}>
                          {formatDoctorOptionLabel(d)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="md:col-span-2">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.address')} <span className="text-neutral-400">{t('patientsPage.form.optional', '(Optional)')}</span>
                  </label>
                  <Input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.address ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                  />
                  {formErrors.address && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.address}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.weight', 'Weight (kg)')} <span className="text-neutral-400">{t('patientsPage.form.optional', '(Optional)')}</span>
                  </label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder="72.5"
                    maxLength={7}
                    value={weight}
                    onChange={(e) => {
                      const next = e.target.value;
                      setWeight(next);
                      setFormErrors((prev) => ({ ...prev, weight: getWeightError(next, { allowIncomplete: true }) }));
                    }}
                    onBlur={() => setFormErrors((prev) => ({ ...prev, weight: getWeightError(weight) }))}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.weight ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    aria-invalid={Boolean(formErrors.weight)}
                  />
                  {formErrors.weight && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.weight}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.bloodPressure', 'Blood Pressure (BP)')} <span className="text-neutral-400">{t('patientsPage.form.optional', '(Optional)')}</span>
                  </label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    placeholder="120/80"
                    maxLength={7}
                    value={bloodPressure}
                    onChange={(e) => {
                      const next = e.target.value;
                      setBloodPressure(next);
                      setFormErrors((prev) => ({ ...prev, bloodPressure: getBloodPressureError(next, { allowIncomplete: true }) }));
                    }}
                    onBlur={() => setFormErrors((prev) => ({ ...prev, bloodPressure: getBloodPressureError(bloodPressure) }))}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.bloodPressure ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                    aria-invalid={Boolean(formErrors.bloodPressure)}
                  />
                  {formErrors.bloodPressure && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.bloodPressure}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.city')}</label>
                  <Input
                    list="city-suggestions"
                    value={city}
                    onChange={(e) => setCity(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
                    className="bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 border-neutral-200 dark:border-white/10"
                  />
                  <datalist id="city-suggestions">
                    {uniqueCities.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.state')}</label>
                  <Input
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 border-neutral-200 dark:border-white/10"
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.pincode')}</label>
                  <Input
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.pincode ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                  />
                  {formErrors.pincode && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.pincode}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.emergencyContactName')}</label>
                  <Input
                    value={emergencyName}
                    onChange={(e) => setEmergencyName(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
                    className="bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 border-neutral-200 dark:border-white/10"
                  />
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.emergencyContactPhone')}</label>
                  <Input
                    type="tel"
                    value={emergencyPhone}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '').slice(0, 10);
                      if (!d.length || ['6', '7', '8', '9'].includes(d[0])) setEmergencyPhone(d);
                    }}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.emergencyPhone ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                  />
                  {formErrors.emergencyPhone && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.emergencyPhone}</p>
                  )}
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.allergies')}</label>
                  <Input
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    className="bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 border-neutral-200 dark:border-white/10"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-neutral-500 block mb-1">{t('patientsPage.form.fields.medicalHistory')}</label>
                  <textarea
                    rows={2}
                    value={medicalHistory}
                    onChange={(e) => setMedicalHistory(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 dark:text-white border border-neutral-200 dark:border-white/10 p-2 text-sm"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.chronicDisease')}</label>
                  <Input
                    value={chronicDisease}
                    onChange={(e) => setChronicDisease(e.target.value)}
                    className="bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 border-neutral-200 dark:border-white/10"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                    {t('patientsPage.form.fields.diagnosis')} <span className="text-rose-600 dark:text-rose-400">{t('patientsPage.form.required')}</span>
                  </label>
                  <Input
                    placeholder={t('patientsPage.form.fields.diagnosisPlaceholder')}
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className={`bg-neutral-50 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400 ${formErrors.diagnosis ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                  />
                  {formErrors.diagnosis && (
                    <p className="text-rose-600 dark:text-rose-400 text-[10px] mt-0.5">{formErrors.diagnosis}</p>
                  )}
                </div>
                <div>
                  <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.preferredLanguage')}</label>
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-800 dark:text-white border border-neutral-200 dark:border-white/10 px-3 py-2 text-sm"
                  >
                    <option value="" disabled>Select Language</option>
                    <option value="English">English</option>
                    <option value="Marathi">Marathi</option>
                    <option value="Hindi">Hindi</option>
                  </select>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t('patientsPage.form.fields.consentForm')}</label>
                <input
                  ref={consentFormInputRef}
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  className="hidden"
                  onChange={(e) => setConsentFormFile(e.target.files?.[0] ?? null)}
                />
                <div
                  onClick={() => consentFormInputRef.current?.click()}
                  className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-neutral-300 dark:border-white/20 bg-neutral-50 dark:bg-slate-800/50 px-3 sm:px-4 py-3 cursor-pointer hover:border-cyan-400 dark:hover:border-cyan-400 hover:bg-cyan-50/30 dark:hover:bg-cyan-950/30 transition-all min-w-0"
                >
                  <Upload size={16} className="text-neutral-400 dark:text-neutral-400 shrink-0" />
                  <span className="text-xs text-neutral-600 dark:text-neutral-300 min-w-0 flex-1 break-all">
                    {consentFormFile ? (
                      <span className="font-semibold text-cyan-700 dark:text-cyan-400">{consentFormFile.name}</span>
                    ) : (
                      t('patientsPage.form.fields.consentFormUploadHint')
                    )}
                  </span>
                  {consentFormFile && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setConsentFormFile(null); if (consentFormInputRef.current) consentFormInputRef.current.value = ''; }}
                      className="text-rose-500 hover:text-rose-700 dark:text-rose-400 hover:dark:text-rose-300 text-xs font-semibold shrink-0"
                    >
                      {t('patientsPage.form.fields.removeConsentForm')}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 sm:justify-end pt-4 border-t border-neutral-100 dark:border-white/10">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowModal(false)}
                  disabled={submitting}
                  className="w-full sm:w-auto"
                >
                  {t('patientsPage.form.cancel')}
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold w-full sm:w-auto"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={14} className="mr-1 animate-spin" /> {t('patientsPage.form.saving')}
                    </>
                  ) : modalMode === 'add' ? (
                    t('patientsPage.form.registerPatient')
                  ) : (
                    t('patientsPage.form.saveChanges')
                  )}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title={t('patientsPage.deleteDialog.title')}
        description={t('patientsPage.deleteDialog.description')}
        itemLabel={deleteConfirm?.label}
        confirmLabel={t('patientsPage.deleteDialog.confirmLabel')}
        isDeleting={isDeletingPatient}
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      <SuccessPopup
        open={successPopupOpen}
        title={successPopupConfig?.title || 'Success'}
        type={successPopupConfig?.type}
        entityType="patient"
        patientInfo={successPopupConfig?.patientInfo as any}
        onClose={() => setSuccessPopupOpen(false)}
      />
    </ResponsiveLayout>
  );
}
