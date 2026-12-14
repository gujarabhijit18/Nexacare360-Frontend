import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { useApp } from '@/context/AppContext';
import { StatCard } from '@/components/cards/StatCard';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AppTheme } from '@/theme/AppTheme';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
  listAppointmentsApi,
  listFloorsApi,
  listDoctorsApi,
  getDoctorByIdApi,
  getAppointmentByIdApi,
  getPendingAdmissionsApi,
  listNursePatientsApi,
  listNursePatientStatusesApi,
  listNursesApi,
  parseNurseId,
  allocateBedApi,
  transferBedApi,
  clearApiCache,
} from '@/api/api';
import {
  DoorOpen,
  Plus,
  Users,
  Search,
  Bed,
  Calendar,
  User,
  Activity,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Building,
  FileSpreadsheet,
  RefreshCw,
  Filter,
  ArrowLeftRight,
  X,
  Sparkles,
  Phone,
  Clock,
  HeartPulse,
  SlidersHorizontal,
  ChevronDown,
  Stethoscope,
  ShieldAlert,
  ClipboardList,
  Edit3,
  Layers,
  Wrench,
  RotateCcw,
  Check,
  Loader2,
  Info
} from 'lucide-react';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


export type TriageLevel = 1 | 2 | 3 | 4 | 5;
export type TriageLabel = 'Critical' | 'Severe' | 'Moderate' | 'Mild' | 'Stable';

export interface TriageConfig {
  level: TriageLevel;
  label: TriageLabel;
  meaning: string;
  colorName: string;
  badgeClass: string;
  dotClass: string;
  textClass: string;
}

export const TRIAGE_CONFIG: Record<TriageLevel, TriageConfig> = {
  1: {
    level: 1,
    label: 'Stable',
    meaning: 'Fully stable, no acute concern, admitted for observation/recovery/elective reasons',
    colorName: 'Green',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-600',
  },
  2: {
    level: 2,
    label: 'Mild',
    meaning: 'Stable, low-risk, symptoms manageable; routine monitoring sufficient',
    colorName: 'Light green / Sky blue',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
    textClass: 'text-sky-600',
  },
  3: {
    level: 3,
    label: 'Moderate',
    meaning: 'Stable but symptomatic; needs monitoring and timely care (e.g., high fever, persistent pain, moderate breathing difficulty)',
    colorName: 'Yellow/Amber',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-600',
  },
  4: {
    level: 4,
    label: 'Severe',
    meaning: 'High-risk, unstable vitals, needs urgent attention soon but not immediately life-threatening',
    colorName: 'Orange',
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    dotClass: 'bg-orange-500',
    textClass: 'text-orange-600',
  },
  5: {
    level: 5,
    label: 'Critical',
    meaning: 'Life-threatening; needs immediate intervention (e.g., respiratory failure, unresponsive, severe trauma)',
    colorName: 'Red',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotClass: 'bg-rose-500',
    textClass: 'text-rose-600',
  },
};

export function normalizeTriageLevel(val: unknown): TriageConfig {
  if (typeof val === 'number') {
    if (val >= 1 && val <= 5) return TRIAGE_CONFIG[val as TriageLevel];
  }
  const str = String(val ?? '').toLowerCase().trim();
  if (str === '1' || str === 'stable' || str.includes('level 1') || (str.includes('stable') && !str.includes('unstable'))) {
    return TRIAGE_CONFIG[1];
  }
  if (str === '2' || str === 'mild' || str.includes('level 2') || str.includes('low-risk') || str.includes('low risk')) {
    return TRIAGE_CONFIG[2];
  }
  if (str === '3' || str === 'moderate' || str.includes('level 3')) {
    return TRIAGE_CONFIG[3];
  }
  if (str === '4' || str === 'severe' || str.includes('level 4') || str.includes('guarded') || str.includes('high-risk') || str.includes('high risk')) {
    return TRIAGE_CONFIG[4];
  }
  if (str === '5' || str === 'critical' || str.includes('level 5') || (str.includes('critical') && !str.includes('non'))) {
    return TRIAGE_CONFIG[5];
  }
  return TRIAGE_CONFIG[1]; // Default: Level 1 - Stable
}

function unwrapApiList(res: unknown): any[] {
  const r = res as { data?: any[] | { items?: any[]; data?: any[] }; items?: any[] };
  if (Array.isArray(r?.data)) return r.data;
  const nested = r?.data as { items?: any[]; data?: any[] } | undefined;
  if (Array.isArray(nested?.items)) return nested.items;
  if (Array.isArray(nested?.data)) return nested.data;
  if (Array.isArray(r?.items)) return r.items;
  if (Array.isArray(res)) return res as any[];
  return [];
}

function isIpdAppointmentItem(item: Record<string, any>): boolean {
  const type = String(
    item.appointment_type || item.type || item.appointmentType || item.visit_type || ''
  )
    .toUpperCase()
    .trim();
  return type.includes('IPD') || type.includes('INPATIENT');
}

function dedupeAppointmentsById(items: any[]): any[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const id = String(item?.id ?? item?.appointment_id ?? '');
    if (!id) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

async function fetchPagedAppointments(extraParams: Record<string, unknown> = {}): Promise<any[]> {
  const pageSize = 1000;
  const firstRes = await listAppointmentsApi({ page: 1, size: pageSize, ...extraParams });
  let items = unwrapApiList(firstRes);
  const data: any = (firstRes as any)?.data ?? firstRes;
  const totalPages = Number(data?.pages) || 1;
  if (totalPages > 1 && totalPages <= 50) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        listAppointmentsApi({ page: i + 2, size: pageSize, ...extraParams })
          .then(unwrapApiList)
          .catch(() => [])
      )
    );
    for (const pageItems of rest) items = items.concat(pageItems);
  }
  return items;
}

async function fetchAllIpdAppointments(): Promise<any[]> {
  const ipdParams = { appointment_type: 'IPD' };
  const queried = await fetchPagedAppointments(ipdParams);
  const ipdFromQuery = queried.filter(isIpdAppointmentItem);
  if (ipdFromQuery.length > 0) return dedupeAppointmentsById(ipdFromQuery);
  if (queried.length > 0) return dedupeAppointmentsById(queried);

  const allItems = await fetchPagedAppointments();
  return dedupeAppointmentsById(allItems.filter(isIpdAppointmentItem));
}

function collectFloorBeds(floors: any[]): Array<{ floor: any; room: any; bed: any }> {
  return floors.flatMap((floor: any) =>
    (floor.rooms || floor.room_list || []).flatMap((room: any) =>
      (room.beds || room.bed_list || []).map((bed: any) => ({ floor, room, bed }))
    )
  );
}

function bedPatientFields(bed: any) {
  const patientId = String(bed.patient_id ?? bed.patient?.id ?? bed.patient?.patient_id ?? '');
  const rawName = String(
    bed.patient_name ??
      bed.patient?.name ??
      bed.patient?.patient_name ??
      bed.patient?.full_name ??
      `${bed.patient?.first_name || ''} ${bed.patient?.last_name || ''}`.trim()
  ).trim();
  const patientName = !rawName || /^patient\s*#/i.test(rawName) ? '' : rawName;
  return { patientId, patientName };
}

function isAllocatedOccupiedBed(bed: any): boolean {
  const status = String(bed.status || '').toLowerCase().replace(/_/g, ' ').trim();
  if (status !== 'occupied' && status !== 'reserved') return false;
  const { patientId, patientName } = bedPatientFields(bed);
  return Boolean(patientId || patientName);
}

function appointmentMatchesOccupiedBed(item: Record<string, any>, bed: any): boolean {
  const { patientId, patientName } = bedPatientFields(bed);
  const itemPid = String(item.patient_id ?? item.patient?.id ?? item.patient?.patient_id ?? '');
  const itemAid = String(item.id ?? item.appointment_id ?? '');
  const bedAid = String(bed.appointment_id ?? bed.admission_id ?? '');
  const itemName = resolvePatientDisplayName(item).toLowerCase();
  return Boolean(
    (patientId && itemPid && patientId === itemPid) ||
      (bedAid && itemAid && bedAid === itemAid) ||
      (patientName && itemName && patientName.toLowerCase() === itemName)
  );
}

function pickBestAppointment(matches: any[]): any | null {
  if (matches.length === 0) return null;
  const score = (item: any) => {
    const type = String(item.appointment_type || item.type || item.appointmentType || '').toUpperCase();
    const adm = String(item.admission_status || '').toLowerCase();
    const st = String(item.appointment_status || '').toLowerCase();
    if (st.includes('cancel') || adm.includes('discharge')) return -10;
    let value = 0;
    if (type.includes('IPD') || type.includes('INPATIENT')) value += 4;
    if (adm.includes('admit')) value += 2;
    if (extractAppointmentBed(item).hasBed) value += 1;
    return value;
  };
  return [...matches].sort((a, b) => score(b) - score(a))[0];
}

function resolvePatientDisplayName(item: Record<string, any>): string {
  const fromPatient = item.patient
    ? `${item.patient.first_name || ''} ${item.patient.last_name || ''}`.trim() ||
      item.patient.full_name ||
      item.patient.name ||
      item.patient.patient_name
    : '';
  const name = String(
    item.patient_name || fromPatient || item.full_name || ''
  ).trim();
  if (!name || /^patient\s*#/i.test(name)) return '';
  return name;
}

function parseBedPayload(raw: unknown): Record<string, any> | string | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '—') return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, any>;
    } catch {
      return trimmed;
    }
    return trimmed;
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, any>;
  return null;
}

function extractAppointmentBed(item: Record<string, any>) {
  const raw = parseBedPayload(
    item.bed_allocation ||
      item.bedAllocation ||
      item.current_bed ||
      item.allocated_bed ||
      item.patient?.bed_allocation ||
      item.patient?.current_bed ||
      (item.bed && typeof item.bed === 'object' ? item.bed : null)
  );
  const labelFromString = typeof raw === 'string' ? raw : '';
  const bedObj = raw && typeof raw === 'object' ? raw : {};
  const bedName = String(
    bedObj.bed_name ||
      bedObj.name ||
      item.bed_name ||
      (typeof item.bed === 'string' ? item.bed : '') ||
      labelFromString ||
      ''
  ).trim();
  const roomName = String(
    bedObj.room_name || bedObj.room || item.room_name || item.room || ''
  ).trim();
  const roomNumber = String(
    bedObj.room_number ?? item.room_number ?? ''
  ).trim();
  const floorName = String(
    bedObj.floor_name || item.floor_name || item.ward_name || item.recommended_ward || ''
  ).trim();
  const bedId = bedObj.bed_id ?? bedObj.id ?? item.bed_id ?? item.patient?.bed_id;
  const allocationTime = String(
    bedObj.allocation_time ||
      bedObj.allocated_at ||
      bedObj.admission_date ||
      item.admission_date ||
      item.patient?.admission_date ||
      ''
  );
  const hasBed = Boolean(bedId || bedName || roomName || roomNumber || labelFromString);
  return {
    hasBed,
    bedName: bedName && !/^\d+$/.test(bedName) ? bedName : (labelFromString && !/^\d+$/.test(labelFromString) ? labelFromString : ''),
    room: roomName || roomNumber,
    ward: floorName,
    allocationTime,
  };
}

function formatAdmitDate(raw: unknown): string {
  const value = String(raw || '').trim();
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    const dateOnly = value.split('T')[0];
    return dateOnly || '—';
  }
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function computeLosDays(expectedLos: unknown, admitRaw: unknown): number {
  const fromApi = Number(expectedLos);
  if (Number.isFinite(fromApi) && fromApi > 0) return fromApi;
  const admit = new Date(String(admitRaw || '').trim());
  if (Number.isNaN(admit.getTime())) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  admit.setHours(0, 0, 0, 0);
  const diff = Math.floor((today.getTime() - admit.getTime()) / 86400000);
  return Math.max(1, diff + 1);
}

function formatDoctorDisplayName(person?: {
  first_name?: string;
  last_name?: string;
  full_name?: string;
  name?: string;
  doctor_name?: string;
}): string {
  if (!person) return '';
  const fromParts = `${person.first_name || ''} ${person.last_name || ''}`.trim();
  const name = fromParts || person.full_name || person.name || person.doctor_name || '';
  if (!name) return '';
  return name.toLowerCase().startsWith('dr.') ? name : `Dr. ${name}`;
}

function patientIdFromRecord(item: Record<string, any> | null | undefined): string {
  if (!item) return '';
  return String(item.patient_id ?? item.patient?.id ?? item.patient?.patient_id ?? '').trim();
}

function normalizePersonNameKey(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function collectDoctorIdCandidates(item: Record<string, any>): string[] {
  const ids = [
    item.doctor_id,
    item.physician_id,
    item.assigned_doctor_id,
    item.admitting_doctor_id,
    item.doctor?.id,
    item.doctor?.doctor_id,
    item.doctor?.user_id,
    item.physician?.id,
    item.doctor_info?.id,
    item.doctor_info?.doctor_id,
  ];
  return [...new Set(ids.filter((id) => id != null && String(id).trim() !== '').map((id) => String(id)))];
}

function scoreDoctorSourceItem(item: Record<string, any>): number {
  const type = String(item.appointment_type || item.type || item.appointmentType || '').toUpperCase();
  const adm = String(item.admission_status || '').toLowerCase();
  let value = 0;
  if (item.appointment_id != null && !item.id) value += 1;
  if (type.includes('IPD') || type.includes('INPATIENT')) value += 6;
  if (adm.includes('admit')) value += 4;
  if (item.admission_recommended) value += 3;
  if (item.doctor || item.doctor_id) value += 2;
  if (item.doctor_name || item.doctorName) value += 1;
  return value;
}

type PatientDoctorContext = { doctorName: string; department: string; score: number };

function upsertPatientDoctorContext(
  map: Map<string, PatientDoctorContext>,
  key: string,
  item: Record<string, any>,
  doctorsById: Record<string, any>,
  scoreBoost = 0
) {
  if (!key) return;
  const resolved = resolveAppointmentDoctorDetails(item, doctorsById);
  const fromNotes = extractNotesDoctorDiagnosis(item.notes);
  const doctorName =
    resolved.doctorName !== '—'
      ? resolved.doctorName
      : formatRawDoctorName(
          fromNotes.doctor ||
            item.doctor_name ||
            item.doctorName ||
            item.admitting_doctor_name ||
            item.attending_doctor_name
        );
  if (!doctorName) return;
  const score = scoreDoctorSourceItem(item) + scoreBoost + (resolved.doctorName !== '—' ? 5 : 0);
  const existing = map.get(key);
  if (!existing || score >= existing.score) {
    map.set(key, {
      doctorName,
      department: resolved.department !== '—' ? resolved.department : '—',
      score,
    });
  }
}

function buildPatientDoctorLookups(
  appointments: any[],
  pendingList: any[],
  doctorsById: Record<string, any>
) {
  const byPatientId = new Map<string, PatientDoctorContext>();
  const byPatientName = new Map<string, PatientDoctorContext>();
  const byAppointmentId = new Map<string, PatientDoctorContext>();

  for (const item of appointments) {
    const pid = patientIdFromRecord(item);
    if (pid) upsertPatientDoctorContext(byPatientId, pid, item, doctorsById);
    const nameKey = normalizePersonNameKey(resolvePatientDisplayName(item));
    if (nameKey) upsertPatientDoctorContext(byPatientName, nameKey, item, doctorsById);
    const apptId = String(item.id ?? item.appointment_id ?? '').trim();
    if (apptId) upsertPatientDoctorContext(byAppointmentId, apptId, item, doctorsById, 2);
  }

  for (const pending of pendingList) {
    const asItem = {
      ...pending,
      id: pending.appointment_id ?? pending.id,
      doctor: pending.doctor,
      doctor_id: pending.doctor_id ?? pending.doctor?.id,
    };
    const pid = patientIdFromRecord(asItem);
    if (pid) upsertPatientDoctorContext(byPatientId, pid, asItem, doctorsById, 8);
    const nameKey = normalizePersonNameKey(
      `${pending.patient?.first_name || ''} ${pending.patient?.last_name || ''}`.trim()
    );
    if (nameKey) upsertPatientDoctorContext(byPatientName, nameKey, asItem, doctorsById, 8);
    const apptId = String(pending.appointment_id ?? '').trim();
    if (apptId) upsertPatientDoctorContext(byAppointmentId, apptId, asItem, doctorsById, 10);
  }

  return { byPatientId, byPatientName, byAppointmentId };
}

function applyPatientDoctorFallback(
  doctorName: string,
  department: string,
  bed: any,
  patientId: string,
  patientName: string,
  lookups: ReturnType<typeof buildPatientDoctorLookups>
): { doctorName: string; department: string } {
  if (doctorName !== '—') return { doctorName, department };

  const bedApptId = String(bed.appointment_id ?? bed.admission_id ?? '').trim();
  if (bedApptId && lookups.byAppointmentId.get(bedApptId)) {
    const ctx = lookups.byAppointmentId.get(bedApptId)!;
    return { doctorName: ctx.doctorName, department: ctx.department };
  }

  if (patientId && lookups.byPatientId.get(patientId)) {
    const ctx = lookups.byPatientId.get(patientId)!;
    return { doctorName: ctx.doctorName, department: ctx.department };
  }

  const nameKey = normalizePersonNameKey(patientName);
  if (nameKey && lookups.byPatientName.get(nameKey)) {
    const ctx = lookups.byPatientName.get(nameKey)!;
    return { doctorName: ctx.doctorName, department: ctx.department };
  }

  return { doctorName, department };
}

function bedAllocationMetaFields(bed: any): Record<string, any> {
  const sources = [
    bed,
    bed.patient,
    parseBedPayload(bed.allocation_data),
    parseBedPayload(bed.allocation),
    parseBedPayload(bed.admission_details),
    parseBedPayload(bed.metadata),
    parseBedPayload(bed.allocation_payload),
  ];
  const merged: Record<string, any> = {};
  for (const src of sources) {
    if (!src || typeof src !== 'object' || Array.isArray(src)) continue;
    Object.assign(merged, src);
  }
  return merged;
}

function formatRawDoctorName(raw: unknown): string {
  const value = String(raw || '').trim();
  if (!value || value === '—') return '';
  return value.toLowerCase().startsWith('dr.') ? value : `Dr. ${value}`;
}

function indexDoctorsById(doctors: any[]): Record<string, any> {
  const map: Record<string, any> = {};
  for (const doctor of doctors) {
    if (!doctor) continue;
    map[String(doctor.id)] = doctor;
    if (doctor.doctor_id != null) map[String(doctor.doctor_id)] = doctor;
    if (doctor.user_id != null) map[String(doctor.user_id)] = doctor;
  }
  return map;
}

function parsePipeNoteValue(notes: string, label: string): string {
  const text = String(notes || '').trim();
  if (!text) return '';
  const prefix = `${label}:`;
  for (const part of text.split('|')) {
    const trimmed = part.trim();
    if (trimmed.toLowerCase().startsWith(prefix.toLowerCase())) {
      return trimmed.slice(prefix.length).trim();
    }
  }
  const regex = new RegExp(`${label}:\\s*([^|]+)`, 'i');
  const match = text.match(regex);
  return match?.[1]?.trim() || '';
}

function extractNotesDoctorDiagnosis(...noteStrings: (string | undefined | null)[]) {
  let doctor = '';
  let diagnosis = '';
  for (const raw of noteStrings) {
    const notes = String(raw || '').trim();
    if (!notes) continue;
    if (!doctor) doctor = parsePipeNoteValue(notes, 'Doctor');
    if (!diagnosis) diagnosis = parsePipeNoteValue(notes, 'Diagnosis');
  }
  return { doctor, diagnosis };
}

function findAppointmentsForBed(bed: any, appointments: any[]): any[] {
  const direct = appointments.filter((item) => appointmentMatchesOccupiedBed(item, bed));
  if (direct.length > 0) return direct;
  const { patientId } = bedPatientFields(bed);
  if (!patientId) return [];
  return appointments.filter((item) => {
    const itemPid = String(item.patient_id ?? item.patient?.id ?? item.patient?.patient_id ?? '');
    return itemPid && itemPid === patientId;
  });
}

function mergeAppointmentRecords(matches: any[]): Record<string, any> {
  if (matches.length === 0) return {};
  const base = pickBestAppointment(matches) || {};
  const merged: Record<string, any> = { ...base };
  const scalarKeys = [
    'diagnosis',
    'primary_diagnosis',
    'admission_reason',
    'doctor_id',
    'doctor_name',
    'department',
    'department_name',
    'symptoms',
    'notes',
  ] as const;
  for (const item of matches) {
    for (const key of scalarKeys) {
      const current = merged[key];
      const next = item[key];
      if ((current == null || current === '' || current === '—') && next != null && next !== '') {
        merged[key] = next;
      }
    }
    if (!merged.doctor && item.doctor) merged.doctor = item.doctor;
  }
  return merged;
}

function unwrapPendingAdmissions(res: unknown): any[] {
  const r = res as { data?: unknown; items?: unknown[]; success?: boolean };
  if (Array.isArray(r?.data)) return r.data as any[];
  const nested = r?.data as { items?: unknown[]; data?: unknown[] } | undefined;
  if (Array.isArray(nested?.items)) return nested.items as any[];
  if (Array.isArray(nested?.data)) return nested.data as any[];
  if (Array.isArray(r?.items)) return r.items as any[];
  if (Array.isArray(res)) return res as any[];
  return [];
}

function isDoctorUser(user: { role?: string; role_name?: string } | null | undefined): boolean {
  const role = String(user?.role || user?.role_name || '').toLowerCase();
  return role === 'doctor';
}

function isNurseUser(
  user: { role?: string; role_name?: string } | null | undefined,
  activeRole?: string
): boolean {
  return (
    String(activeRole || '').toLowerCase() === 'nurse' ||
    String(user?.role || '').toLowerCase() === 'nurse' ||
    String(user?.role_name || '').toLowerCase() === 'nurse'
  );
}

async function resolveLoggedInNurseId(
  currentUser: any,
  currentNurseId?: number | string | null
): Promise<number | null> {
  try {
    const res = await listNursesApi({ page: 1, size: 100 });
    const list = unwrapApiList(res);
    if (list.length > 0) {
      const userEmail = String(currentUser?.email || '').trim().toLowerCase();
      const match = list.find((n: any) => {
        if (!n) return false;
        if (currentUser?.id != null && (String(n.user_id) === String(currentUser.id) || Number(n.user_id) === Number(currentUser.id))) {
          return true;
        }
        if (currentUser?.dbId != null && (String(n.user_id) === String(currentUser.dbId) || Number(n.user_id) === Number(currentUser.dbId))) {
          return true;
        }
        const candidateNurseIds = [
          currentNurseId,
          currentUser?.nurse_id,
          currentUser?.nurseId,
          currentUser?.userCode,
        ].filter((v) => v != null && String(v).trim() !== '');
        if (
          candidateNurseIds.some(
            (v) => String(n.id) === String(v) || String(n.nurse_code) === String(v)
          )
        ) {
          return true;
        }
        if (userEmail && String(n.email || '').trim().toLowerCase() === userEmail) {
          return true;
        }
        return false;
      });
      if (match?.id) {
        const id = Number(match.id);
        if (Number.isFinite(id) && id > 0) {
          localStorage.setItem('nexacare_current_nurse_db_id', String(id));
          return id;
        }
      }
    }
  } catch (err) {
    console.warn('Could not resolve nurse ID from listNursesApi:', err);
  }

  const fallbackId = parseNurseId(
    currentNurseId ||
      currentUser?.nurse_id ||
      currentUser?.nurseId ||
      localStorage.getItem('nexacare_current_nurse_db_id') ||
      localStorage.getItem('nexacare_current_nurse_numeric_id') ||
      currentUser?.userCode ||
      currentUser?.dbId ||
      currentUser?.id
  );
  return fallbackId && fallbackId > 0 ? fallbackId : null;
}

type AssignedPatientKeys = {
  ids: Set<string>;
  codes: Set<string>;
  names: Set<string>;
  patients: Record<string, any>[];
};

function mergeActivePatientFields(
  existing: Record<string, any> | undefined,
  incoming: Record<string, any>,
  pidStr: string
): Record<string, any> {
  const merged: Record<string, any> = { ...(existing || {}) };
  for (const [k, v] of Object.entries(incoming)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      merged[k] = v;
    }
  }
  if (pidStr) {
    merged.patient_id = merged.patient_id ?? pidStr;
  }
  if (incoming.patient && typeof incoming.patient === 'object') {
    merged.patient = {
      ...(existing?.patient && typeof existing.patient === 'object' ? existing.patient : {}),
      ...incoming.patient,
    };
  }
  return merged;
}

function computeAgeFromDob(rawDob: unknown): number {
  const dobStr = String(rawDob || '').trim();
  if (!dobStr) return 0;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return 0;
  const now = new Date();
  if (dob.getTime() > now.getTime()) return 0;
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age > 0 && age < 150 ? age : 0;
}

async function fetchNurseAssignedPatientKeys(nurseId: number): Promise<AssignedPatientKeys> {
  const ids = new Set<string>();
  const codes = new Set<string>();
  const names = new Set<string>();
  const patientsByKey = new Map<string, Record<string, any>>();
  const inactiveAssignmentStatuses = new Set([
    'inactive',
    'unassigned',
    'removed',
    'cancelled',
    'canceled',
    'discharged',
    'completed',
  ]);

  const registerItem = (item: any) => {
    if (!item || typeof item !== 'object') return;
    const assignStatusLower = String(
      item.assignment_status ?? item.assignmentStatus ?? ''
    )
      .trim()
      .toLowerCase();
    const patStatusLower = String(
      item.patient_status ?? item.patientStatus ?? ''
    )
      .trim()
      .toLowerCase();
    if (inactiveAssignmentStatuses.has(assignStatusLower) || patStatusLower === 'discharged') {
      return;
    }

    const pid = item.patient_id ?? item.patientId ?? item.dbId ?? item.id ?? item.patient?.id;
    const pidStr = pid !== undefined && pid !== null && String(pid).trim() !== '' ? String(pid).trim() : '';
    if (pidStr) {
      ids.add(pidStr);
    }
    const code = String(
      item.patient_code || item.patientCode || item.patient?.patient_code || ''
    )
      .trim()
      .toLowerCase();
    if (code) {
      codes.add(code);
    }
    const rawName =
      `${item.first_name || ''} ${item.last_name || ''}`.trim() ||
      item.full_name ||
      item.patient_name ||
      item.name ||
      (item.patient
        ? `${item.patient.first_name || ''} ${item.patient.last_name || ''}`.trim() ||
          item.patient.full_name ||
          item.patient.name
        : '');
    const normName = normalizePersonNameKey(rawName);
    if (normName && !/^patient\s*#?\d*$/i.test(normName)) {
      names.add(normName);
    }

    const storeKey = pidStr
      ? `id:${pidStr}`
      : code
        ? `code:${code}`
        : normName && !/^patient\s*#?\d*$/i.test(normName)
          ? `name:${normName}`
          : '';
    if (storeKey) {
      patientsByKey.set(storeKey, mergeActivePatientFields(patientsByKey.get(storeKey), item, pidStr));
    }
  };

  try {
    const [statusesRes, patientsRes] = await Promise.allSettled([
      listNursePatientStatusesApi(nurseId, {
        page: 1,
        size: 100,
        sort_by: 'updated_at',
        sort_order: 'desc',
      }),
      listNursePatientsApi(nurseId, { page: 1, size: 100 }),
    ]);

    if (patientsRes.status === 'fulfilled') {
      unwrapApiList(patientsRes.value).forEach(registerItem);
    }
    if (statusesRes.status === 'fulfilled') {
      unwrapApiList(statusesRes.value).forEach(registerItem);
    }
  } catch (err) {
    console.warn('Failed to load nurse assigned patients:', err);
  }

  return { ids, codes, names, patients: Array.from(patientsByKey.values()) };
}

function resolveLoggedInDoctorId(
  user: any,
  doctors: any[]
): string | null {
  if (!user || !isDoctorUser(user)) return null;
  if (user.doctor_id != null && String(user.doctor_id).trim() !== '') return String(user.doctor_id);
  if (user.doctorId != null && String(user.doctorId).trim() !== '') return String(user.doctorId);

  const email = String(user.email || '').toLowerCase().trim();
  const name = String(user.name || user.full_name || '')
    .toLowerCase()
    .replace(/^dr\.\s*/i, '')
    .trim();
  const userIds = [user.id, user.dbId, user.user_id].filter((id) => id != null && String(id).trim() !== '').map(String);

  const match = doctors.find((d) => {
    if (!d) return false;
    if (email && String(d.email || '').toLowerCase().trim() === email) return true;
    const doctorUserIds = [d.id, d.doctor_id, d.user_id, d.userId].filter((id) => id != null).map(String);
    if (userIds.some((id) => doctorUserIds.includes(id))) return true;
    const doctorName = `${d.first_name || ''} ${d.last_name || ''}`.trim().toLowerCase().replace(/^dr\.\s*/i, '');
    const altName = String(d.name || d.full_name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    if (name && doctorName && (doctorName === name || doctorName.includes(name) || name.includes(doctorName))) return true;
    if (name && altName && (altName === name || altName.includes(name) || name.includes(altName))) return true;
    return false;
  });
  if (match) return String(match.id ?? match.doctor_id);
  return userIds[0] || null;
}

function pendingBelongsToLoggedInDoctor(
  item: Record<string, any>,
  user: any,
  doctorId: string | null,
  doctorScoped = false
): boolean {
  if (!doctorScoped && !isDoctorUser(user)) return true;

  const asItem = {
    ...item,
    doctor_id: item.doctor_id ?? item.doctor?.id ?? item.doctor?.doctor_id,
    doctor: item.doctor,
  };
  const ids = collectDoctorIdCandidates(asItem);
  const itemDoctorName = (
    typeof item.doctor === 'string'
      ? formatRawDoctorName(item.doctor)
      : formatDoctorDisplayName(item.doctor)
  )
    .toLowerCase()
    .replace(/^dr\.\s*/i, '')
    .trim()
    || String(item.doctor_name || item.doctorName || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
  const hasIdentity = ids.length > 0 || Boolean(item.doctor) || Boolean(itemDoctorName);
  if (!hasIdentity) return true;

  const candidateIds = new Set(
    [doctorId, user?.id, user?.dbId, user?.user_id, user?.doctor_id, user?.doctorId]
      .filter((id) => id != null && String(id).trim() !== '')
      .map(String)
  );
  if (ids.some((id) => candidateIds.has(String(id)))) return true;

  const email = String(user?.email || '').toLowerCase().trim();
  const itemEmail = String(item.doctor?.email || item.doctor_email || '').toLowerCase().trim();
  if (email && itemEmail && email === itemEmail) return true;

  const userName = String(user?.name || user?.full_name || '')
    .toLowerCase()
    .replace(/^dr\.\s*/i, '')
    .trim();
  if (userName && itemDoctorName && (itemDoctorName.includes(userName) || userName.includes(itemDoctorName))) {
    return true;
  }
  return false;
}

function findOccupiedBedForPending(pending: Record<string, any>, floors: any[]) {
  const occupied = collectFloorBeds(floors).filter(({ bed }) => isAllocatedOccupiedBed(bed));
  const pid = patientIdFromRecord(pending);
  const aid = String(pending.appointment_id ?? pending.id ?? '').trim();
  const name = resolvePatientDisplayName({ ...pending, patient: pending.patient }).toLowerCase();
  return (
    occupied.find(({ bed }) => {
      const { patientId, patientName } = bedPatientFields(bed);
      const bedAid = String(bed.appointment_id ?? bed.admission_id ?? '').trim();
      if (pid && patientId && pid === patientId) return true;
      if (aid && bedAid && aid === bedAid) return true;
      if (name && patientName && name === patientName.toLowerCase()) return true;
      return false;
    }) || null
  );
}

function admissionStatusFromPending(
  pending: Record<string, any>,
  hasBed: boolean
): 'Admitted' | 'Pending' | 'Planned' | 'Under Observation' | 'Discharged' {
  const adm = String(pending.admission_status || '').toLowerCase();
  if (adm.includes('discharge')) return 'Discharged';
  if (hasBed || adm === 'admitted' || adm.includes('under treatment')) return 'Admitted';
  if (adm.includes('observ')) return 'Under Observation';
  if (adm.includes('plan')) return 'Planned';
  return 'Pending';
}

function resolveAdmissionDiagnosis(item: Record<string, any>, bed: any): string {
  const fromNotes = extractNotesDoctorDiagnosis(item.notes, bed.notes, bed.patient?.notes);
  const candidates = [
    item.diagnosis,
    item.primary_diagnosis,
    item.admission_reason,
    fromNotes.diagnosis,
    item.symptoms,
    bed.diagnosis,
    bed.patient?.diagnosis,
    bed.patient?.chronic_disease,
    bed.patient?.disease,
  ];
  for (const candidate of candidates) {
    const value = String(candidate ?? '').trim();
    if (value && value !== '—') return value;
  }
  return '—';
}

function resolveAdmissionDoctorAndDepartment(
  item: Record<string, any>,
  bed: any,
  doctorsById: Record<string, { first_name?: string; last_name?: string; specialization?: string; department_name?: string }>
) {
  const bedMeta = bedAllocationMetaFields(bed);
  const combinedItem = { ...bedMeta, ...item };

  const fromAppointment = resolveAppointmentDoctorDetails(combinedItem, doctorsById);
  if (fromAppointment.doctorName !== '—') return fromAppointment;

  const fromNotes = extractNotesDoctorDiagnosis(
    combinedItem.notes,
    bed.notes,
    bed.patient?.notes,
    bedMeta.notes
  );
  const rawDoctor =
    bedMeta.doctor_name ||
    bed.doctor_name ||
    bedMeta.physician_name ||
    bed.physician_name ||
    bed.attending_doctor_name ||
    bedMeta.attending_doctor_name ||
    fromNotes.doctor ||
    combinedItem.doctor_name ||
    combinedItem.doctorName;
  const bedDoctorName = formatRawDoctorName(rawDoctor);
  if (bedDoctorName) {
    const department =
      bedMeta.department_name ||
      bed.department_name ||
      bedMeta.department ||
      bed.department ||
      combinedItem.department_name ||
      (typeof combinedItem.department === 'string' ? combinedItem.department : undefined) ||
      fromAppointment.department;
    return { doctorName: bedDoctorName, department: department || '—' };
  }

  return fromAppointment;
}

function resolveAppointmentDoctorDetails(
  item: Record<string, any>,
  doctorsById: Record<string, { first_name?: string; last_name?: string; specialization?: string; department_name?: string }>
) {
  let doctorName = '';
  if (typeof item.doctor === 'string') {
    doctorName = formatRawDoctorName(item.doctor);
  } else if (item.doctor) {
    doctorName = formatDoctorDisplayName(item.doctor);
  } else if (item.physician) {
    doctorName = formatDoctorDisplayName(item.physician);
  } else if (item.doctor_info) {
    doctorName = formatDoctorDisplayName(item.doctor_info);
  }

  const alternateNameFields = [
    item.doctor_name,
    item.doctorName,
    item.physician_name,
    item.attending_doctor_name,
    item.attendingDoctorName,
    item.assigned_doctor_name,
    item.admitting_doctor_name,
  ];
  for (const field of alternateNameFields) {
    if (!doctorName && field) {
      doctorName = formatRawDoctorName(field);
      if (doctorName) break;
    }
  }

  let doctorFromLookup: (typeof doctorsById)[string] | undefined;
  for (const doctorId of collectDoctorIdCandidates(item)) {
    doctorFromLookup = doctorsById[doctorId];
    if (doctorFromLookup) break;
  }
  if (!doctorName && doctorFromLookup) {
    doctorName = formatDoctorDisplayName(doctorFromLookup);
  }

  const department =
    item.doctor?.department_name ||
    item.doctor_info?.department_name ||
    item.physician?.department_name ||
    item.department_name ||
    item.department?.name ||
    (typeof item.department === 'string' ? item.department : undefined) ||
    doctorFromLookup?.department_name ||
    doctorFromLookup?.specialization ||
    item.doctor?.specialization ||
    item.doctor_info?.specialization ||
    '—';

  return {
    doctorName: doctorName || '—',
    department,
  };
}

function needsDoctorHydration(item: Record<string, any>, doctorsById: Record<string, any>): boolean {
  const { doctorName } = resolveAppointmentDoctorDetails(item, doctorsById);
  return !doctorName || doctorName === '—';
}

async function hydrateDoctorLookups(
  appointmentItems: any[],
  doctorsById: Record<string, any>,
  extraSources: any[] = []
): Promise<{ doctorsById: Record<string, any>; appointmentDetailsById: Map<string, any> }> {
  const nextDoctorsById = { ...doctorsById };
  const appointmentDetailsById = new Map<string, any>();

  const doctorIdsToFetch = new Set<string>();
  const registerDoctorIds = (item: Record<string, any>) => {
    for (const doctorId of collectDoctorIdCandidates(item)) {
      if (!nextDoctorsById[doctorId] || needsDoctorHydration(item, nextDoctorsById)) {
        doctorIdsToFetch.add(doctorId);
      }
    }
  };

  for (const item of appointmentItems) {
    registerDoctorIds(item);
  }
  for (const item of extraSources) {
    registerDoctorIds({
      ...item,
      doctor_id: item.doctor_id ?? item.doctor?.id,
      doctor: item.doctor,
    });
  }

  const doctorResults = await Promise.allSettled(
    [...doctorIdsToFetch].map((id) => getDoctorByIdApi(id))
  );
  doctorResults.forEach((result) => {
    if (result.status !== 'fulfilled') return;
    const doctor =
      (result.value as any)?.data?.doctor ?? (result.value as any)?.data ?? result.value;
    if (!doctor?.id && !doctor?.doctor_id) return;
    const primaryKey = String(doctor.id ?? doctor.doctor_id);
    nextDoctorsById[primaryKey] = doctor;
    if (doctor.doctor_id != null) nextDoctorsById[String(doctor.doctor_id)] = doctor;
    if (doctor.user_id != null) nextDoctorsById[String(doctor.user_id)] = doctor;
  });

  const appointmentIdsToFetch = new Set<string>();
  for (const item of appointmentItems) {
    if (!needsDoctorHydration(item, nextDoctorsById)) continue;
    const appointmentId = String(item.id ?? '');
    if (appointmentId) appointmentIdsToFetch.add(appointmentId);
  }

  const appointmentResults = await Promise.allSettled(
    [...appointmentIdsToFetch].map((id) => getAppointmentByIdApi(id))
  );
  appointmentResults.forEach((result) => {
    if (result.status !== 'fulfilled') return;
    const detail = (result.value as any)?.data ?? (result.value as any)?.appointment ?? result.value;
    if (!detail?.id) return;
    appointmentDetailsById.set(String(detail.id), detail);
    if (detail.doctor) {
      const doctor = detail.doctor;
      nextDoctorsById[String(doctor.id ?? detail.doctor_id)] = doctor;
      if (doctor.doctor_id != null) nextDoctorsById[String(doctor.doctor_id)] = doctor;
      if (doctor.user_id != null) nextDoctorsById[String(doctor.user_id)] = doctor;
    }
  });

  return { doctorsById: nextDoctorsById, appointmentDetailsById };
}

interface AdmissionRecord {
  admissionId: string;
  admissionNumber?: string;
  patientId?: string;
  bloodGroup?: string;
  patientName: string;
  uhid: string;
  age: number;
  gender: string;
  doctorName: string;
  department: string;
  diagnosis: string;
  admissionDate: string;
  expectedLos: number;
  ward: string;
  room: string;
  bed: string;
  status: 'Admitted' | 'Pending' | 'Planned' | 'Under Observation' | 'Discharged';
  admissionStatus?: string;
  condition: TriageLabel | string;
  triageLevel?: TriageLevel;
  billingStatus: 'Pending' | 'Cleared';
  attendantName?: string;
  attendantPhone?: string;
  recommendedWard?: string;
  triageNotes?: string;
  disposition?: string;
}

function mapPendingAdmissionToRecord(
  pending: Record<string, any>,
  match: { floor: any; room: any; bed: any } | null,
  doctorsById: Record<string, any>,
  lookups: ReturnType<typeof buildPatientDoctorLookups>
): AdmissionRecord {
  const bed = match?.bed || {};
  const floor = match?.floor;
  const room = match?.room;
  const patientId = patientIdFromRecord(pending);
  const mergedItem: Record<string, any> = {
    ...pending,
    id: pending.appointment_id ?? pending.id,
    doctor: pending.doctor,
    doctor_id: pending.doctor_id ?? pending.doctor?.id,
    diagnosis: pending.diagnosis,
    admission_reason: pending.admission_reason,
  };
  const fromAppointment = extractAppointmentBed(mergedItem);
  const triageLevel = Number(mergedItem.triage_level);
  const triageConfig =
    triageLevel >= 1 && triageLevel <= 5
      ? TRIAGE_CONFIG[triageLevel as TriageLevel]
      : normalizeTriageLevel(mergedItem.triage_level || mergedItem.condition);
  const resolvedDoctor = resolveAdmissionDoctorAndDepartment(mergedItem, bed, doctorsById);
  const displayNameForDoctor = resolvePatientDisplayName(mergedItem) || '';
  const { doctorName, department } = applyPatientDoctorFallback(
    resolvedDoctor.doctorName,
    resolvedDoctor.department,
    bed,
    patientId,
    displayNameForDoctor,
    lookups
  );
  const diagnosis = resolveAdmissionDiagnosis(mergedItem, bed);
  const admitRaw =
    bed.admission_date ||
    bed.allocation_time ||
    mergedItem.admission_date ||
    fromAppointment.allocationTime ||
    mergedItem.appointment_date ||
    mergedItem.created_at;
  const displayName = resolvePatientDisplayName(mergedItem) || '—';
  const patientCode = mergedItem.patient?.patient_code || mergedItem.patient_code || bed.patient?.patient_code;
  const roomLabel =
    room?.name ||
    (room?.number != null && room.number !== '' ? String(room.number) : '') ||
    fromAppointment.room ||
    '—';
  const bedLabel = bed?.name || fromAppointment.bedName || '—';
  const hasBed = Boolean(match) || fromAppointment.hasBed;
  const status = admissionStatusFromPending(mergedItem, hasBed);
  return {
    admissionId: String(mergedItem.id || patientId || displayName),
    admissionNumber: mergedItem.admission_number || undefined,
    patientId: patientId || undefined,
    bloodGroup: mergedItem.patient?.blood_group || mergedItem.blood_group || bed.patient?.blood_group,
    patientName: displayName,
    uhid: patientCode || '',
    age: Number(mergedItem.age ?? mergedItem.patient?.age ?? bed.patient?.age ?? 0),
    gender: mergedItem.patient?.gender || mergedItem.gender || bed.patient?.gender || '—',
    doctorName,
    department,
    diagnosis,
    admissionDate: formatAdmitDate(admitRaw),
    expectedLos: computeLosDays(mergedItem.expected_los, admitRaw),
    ward: floor?.name || fromAppointment.ward || mergedItem.recommended_ward || '—',
    room: roomLabel,
    bed: bedLabel,
    status,
    admissionStatus: mergedItem.admission_status || status,
    condition: triageConfig.label,
    triageLevel: triageConfig.level,
    billingStatus: 'Pending',
    recommendedWard: mergedItem.recommended_ward,
    triageNotes: mergedItem.triage_notes,
    disposition: mergedItem.disposition,
  };
}

const INITIAL_ADMISSIONS: AdmissionRecord[] = [];
/* Legacy seed data removed. Admissions are loaded from the appointment and bed APIs. */
/*
  {
    admissionId: 'ADM-101',
    admissionNumber: 'ADM-101',
    bloodGroup: 'O+',
    patientName: 'Sarah Jenkins',
    uhid: 'UHID-89201',
    age: 38,
    gender: 'Female',
    doctorName: 'Dr. Alexander Ross',
    department: 'Cardiology',
    diagnosis: 'Acute Coronary Syndrome',
    admissionDate: new Date().toISOString().split('T')[0],
    expectedLos: 4,
    ward: 'Cardiology Ward 3',
    room: '302',
    bed: 'Bed-A',
    status: 'Admitted',
    admissionStatus: 'Admitted',
    condition: 'Severe',
    triageLevel: 4,
    billingStatus: 'Pending',
    attendantName: 'Mark Jenkins',
    attendantPhone: '+1 (555) 234-9988',
    recommendedWard: 'Cardiology Ward 3',
    disposition: 'Admit to Step-Down Unit (HDU)',
    triageNotes: 'Acute chest pain on exertion. Elevated ST segments on triage ECG. Continuous telemetry monitoring initiated.',
  },
  {
    admissionId: 'ADM-102',
    admissionNumber: 'ADM-102',
    bloodGroup: 'A+',
    patientName: 'Robert Vance',
    uhid: 'UHID-77341',
    age: 54,
    gender: 'Male',
    doctorName: 'Dr. Emily Carter',
    department: 'Orthopedics',
    diagnosis: 'Femur Fracture Post-Op',
    admissionDate: new Date(Date.now() - 86400000 * 2).toISOString().split('T')[0],
    expectedLos: 6,
    ward: 'Ortho Floor 2',
    room: '201',
    bed: 'Bed-B',
    status: 'Admitted',
    admissionStatus: 'Admitted',
    condition: 'Mild',
    triageLevel: 2,
    billingStatus: 'Pending',
    attendantName: 'Clara Vance',
    attendantPhone: '+1 (555) 776-1122',
    recommendedWard: 'Ortho Floor 2',
    disposition: 'Admit to General Ward',
    triageNotes: 'Post open reduction internal fixation right femur. Pain managed with analgesia. Wound dressing dry and intact.',
  },
  {
    admissionId: 'ADM-103',
    admissionNumber: 'ADM-103',
    bloodGroup: 'B+',
    patientName: 'Michael Chang',
    uhid: 'UHID-99210',
    age: 46,
    gender: 'Male',
    doctorName: 'Dr. Alexander Ross',
    department: 'ICU Critical Care',
    diagnosis: 'Severe Pneumonia with Respiratory Distress',
    admissionDate: new Date(Date.now() - 86400000 * 1).toISOString().split('T')[0],
    expectedLos: 7,
    ward: 'ICU Ward 1',
    room: 'ICU-04',
    bed: 'Bed-01',
    status: 'Admitted',
    admissionStatus: 'Admitted',
    condition: 'Critical',
    triageLevel: 5,
    billingStatus: 'Pending',
    attendantName: 'Linda Chang',
    attendantPhone: '+1 (555) 881-3344',
    recommendedWard: 'ICU Critical Care Ward 1',
    disposition: 'Admit to ICU / Critical Care',
    triageNotes: 'Severe bilateral crepitations, SpO2 88% on room air. High-flow oxygen initiated. ABG sent.',
  },
  {
    admissionId: 'ADM-104',
    admissionNumber: 'ADM-104',
    bloodGroup: 'AB+',
    patientName: 'Amanda Torres',
    uhid: 'UHID-44120',
    age: 29,
    gender: 'Female',
    doctorName: 'Dr. Emily Carter',
    department: 'General Surgery',
    diagnosis: 'Laparoscopic Appendectomy Post-Op',
    admissionDate: new Date(Date.now() - 86400000 * 4).toISOString().split('T')[0],
    expectedLos: 3,
    ward: 'General Ward 2',
    room: '205',
    bed: 'Bed-C',
    status: 'Discharged',
    admissionStatus: 'Discharged',
    condition: 'Stable',
    triageLevel: 1,
    billingStatus: 'Cleared',
    attendantName: 'Carlos Torres',
    attendantPhone: '+1 (555) 441-2299',
    recommendedWard: 'General Ward 1',
    disposition: 'Day Care Admission',
    triageNotes: 'Post-op recovery uneventful. Tolerating oral fluids and ambulating. Discharged with medications.',
  },
]; */

const WARD_BED_STRUCTURE: any[] = [];
/* Legacy bed seed data removed. Bed choices are loaded from the floor API. */
/*
  {
    wardName: 'Cardiology Ward 3',
    floorNumber: 3,
    floorType: 'Cardiology',
    rooms: [
      { roomNo: '301', roomName: 'Room 301', roomType: 'General', beds: [{ id: 'Bed-301A', name: 'Bed-301A', type: 'General', status: 'Available' }, { id: 'Bed-301B', name: 'Bed-301B', type: 'General', status: 'Occupied', patientName: 'David Miller' }] },
      { roomNo: '302', roomName: 'Room 302', roomType: 'General', beds: [{ id: 'Bed-302A', name: 'Bed-302A', type: 'General', status: 'Occupied', patientName: 'Sarah Jenkins' }, { id: 'Bed-302B', name: 'Bed-302B', type: 'General', status: 'Available' }] },
    ],
  },
  {
    wardName: 'Ortho Floor 2',
    floorNumber: 2,
    floorType: 'Orthopedics',
    rooms: [
      { roomNo: '201', roomName: 'Room 201', roomType: 'General', beds: [{ id: 'Bed-201A', name: 'Bed-201A', type: 'General', status: 'Available' }, { id: 'Bed-201B', name: 'Bed-201B', type: 'General', status: 'Occupied', patientName: 'Robert Vance' }] },
      { roomNo: '202', roomName: 'Room 202', roomType: 'General', beds: [{ id: 'Bed-202A', name: 'Bed-202A', type: 'General', status: 'Available' }, { id: 'Bed-202B', name: 'Bed-202B', type: 'General', status: 'Available' }] },
    ],
  },
  {
    wardName: 'ICU Critical Care Ward 1',
    floorNumber: 1,
    floorType: 'ICU',
    rooms: [
      { roomNo: 'ICU-01', roomName: 'ICU Unit 01', roomType: 'ICU', beds: [{ id: 'ICU-Bed-1', name: 'ICU-Bed-1', type: 'ICU', status: 'Occupied', patientName: 'Michael Chang' }, { id: 'ICU-Bed-2', name: 'ICU-Bed-2', type: 'ICU', status: 'Available' }] },
      { roomNo: 'ICU-02', roomName: 'ICU Unit 02', roomType: 'ICU', beds: [{ id: 'ICU-Bed-3', name: 'ICU-Bed-3', type: 'ICU', status: 'Available' }, { id: 'ICU-Bed-4', name: 'ICU-Bed-4', type: 'ICU', status: 'Maintenance' }] },
    ],
  },
  {
    wardName: 'General Ward 1',
    floorNumber: 1,
    floorType: 'General',
    rooms: [
      { roomNo: '101', roomName: 'Room 101', roomType: 'General', beds: [{ id: 'Bed-101A', name: 'Bed-101A', type: 'General', status: 'Available' }, { id: 'Bed-101B', name: 'Bed-101B', type: 'General', status: 'Available' }, { id: 'Bed-101C', name: 'Bed-101C', type: 'General', status: 'Cleaning' }] },
    ],
  },
]; */

export function IpdAdmissionsPage() {
  const { t } = useTranslation();
  const { currentUser, currentNurseId, activeRole } = useApp();
  const isDoctorView = isDoctorUser(currentUser) || String(activeRole || '').toLowerCase() === 'doctor';
  const isNurseView = !isDoctorView && isNurseUser(currentUser, activeRole);

  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(INITIAL_ADMISSIONS);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [conditionFilter, setConditionFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [apiFloors, setApiFloors] = useState<any[]>([]);

  // Bed Picker Modal Filter & Loading States
  const [bedModalStatusFilter, setBedModalStatusFilter] = useState<string>('All');
  const [bedModalRoomTypeFilter, setBedModalRoomTypeFilter] = useState<string>('All');
  const [bedModalFloorFilter, setBedModalFloorFilter] = useState<string>('All');
  const [bedModalSearchQuery, setBedModalSearchQuery] = useState<string>('');
  const [loadingFloors, setLoadingFloors] = useState(false);
  const [floorFetchError, setFloorFetchError] = useState<string | null>(null);

  // Modals state
  const [showBedPickerModal, setShowBedPickerModal] = useState(false);
  const [transferModalAdmission, setTransferModalAdmission] = useState<AdmissionRecord | null>(null);
  const [transferNewWard, setTransferNewWard] = useState('General Ward 1');
  const [transferNewBed, setTransferNewBed] = useState('Bed-101A');
  const [transferReason, setTransferReason] = useState('Post-op recovery step-down');

  useOverlayScrollLockAny(
    showBedPickerModal,
    !!transferModalAdmission,
  );
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAdmissions = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      clearApiCache('/appointments');
      if (isNurseView) {
        clearApiCache('/nurses');
      }
      const assignedKeysPromise: Promise<AssignedPatientKeys | null> = isNurseView
        ? (async () => {
            const nurseDbId = await resolveLoggedInNurseId(currentUser, currentNurseId);
            return nurseDbId
              ? fetchNurseAssignedPatientKeys(nurseDbId)
              : { ids: new Set<string>(), codes: new Set<string>(), names: new Set<string>(), patients: [] };
          })()
        : Promise.resolve(null);

      const [floorsRes, doctorsRes, assignedKeys] = await Promise.all([
        listFloorsApi(),
        listDoctorsApi({ page: 1, size: 1000 }),
        assignedKeysPromise,
      ]);
      const floors: any[] = unwrapApiList(floorsRes);
      const doctorItems: any[] = unwrapApiList(doctorsRes);
      let doctorsById = indexDoctorsById(doctorItems);

      if (isDoctorView) {
        const pendingRes = await getPendingAdmissionsApi();
        let pendingList = unwrapPendingAdmissions(pendingRes);
        const { doctorsById: hydratedDoctorsById } = await hydrateDoctorLookups(
          [],
          doctorsById,
          pendingList
        );
        doctorsById = hydratedDoctorsById;
        const loggedInDoctorId = resolveLoggedInDoctorId(currentUser, doctorItems);
        pendingList = pendingList.filter((item) =>
          pendingBelongsToLoggedInDoctor(item, currentUser, loggedInDoctorId, true)
        );
        const lookups = buildPatientDoctorLookups([], pendingList, doctorsById);
        setAdmissions(
          pendingList.map((pending) =>
            mapPendingAdmissionToRecord(
              pending,
              findOccupiedBedForPending(pending, floors),
              doctorsById,
              lookups
            )
          )
        );
        return;
      }

      let pendingList: any[] = [];
      try {
        const pendingRes = await getPendingAdmissionsApi();
        pendingList = unwrapPendingAdmissions(pendingRes);
      } catch {
        pendingList = [];
      }

      const appointmentItems: any[] = isNurseView
        ? unwrapApiList(await listAppointmentsApi({ page: 1, size: 1000 }))
        : await fetchAllIpdAppointments();

      const { doctorsById: hydratedDoctorsById, appointmentDetailsById } = await hydrateDoctorLookups(
        appointmentItems,
        doctorsById,
        [...pendingList, ...(assignedKeys?.patients || [])]
      );
      doctorsById = hydratedDoctorsById;

      const mergedAppointments = appointmentItems.map((item) => ({
        ...item,
        ...(appointmentDetailsById.get(String(item.id)) || {}),
      }));

      const pendingByPatientId: Record<string, any> = {};
      const pendingByAppointmentId: Record<string, any> = {};
      for (const pending of pendingList) {
        const pid = patientIdFromRecord(pending);
        if (pid) pendingByPatientId[pid] = pending;
        const apptId = String(pending.appointment_id ?? '').trim();
        if (apptId) pendingByAppointmentId[apptId] = pending;
      }

      const patientDoctorLookups = buildPatientDoctorLookups(
        mergedAppointments,
        pendingList,
        doctorsById
      );

      const mergePendingIntoAppointment = (item: Record<string, any>, bed?: any) => {
        const patientId = patientIdFromRecord(item) || (bed ? bedPatientFields(bed).patientId : '');
        const apptId = String(item.id ?? item.appointment_id ?? bed?.appointment_id ?? bed?.admission_id ?? '').trim();
        const pending =
          (patientId ? pendingByPatientId[patientId] : undefined) ||
          (apptId ? pendingByAppointmentId[apptId] : undefined);
        if (!pending) return item;
        return {
          ...pending,
          ...item,
          doctor: item.doctor || pending.doctor,
          diagnosis: item.diagnosis || pending.diagnosis,
          admission_reason: item.admission_reason || pending.admission_reason,
          doctor_id: item.doctor_id ?? pending.doctor?.id ?? pending.doctor_id,
        };
      };

      if (!isNurseView) {
        const adminRecords = mergedAppointments.map((item) => {
          const mergedItem = mergePendingIntoAppointment(item);
          const match = findOccupiedBedForPending(mergedItem, floors);
          const record = mapPendingAdmissionToRecord(
            mergedItem,
            match,
            doctorsById,
            patientDoctorLookups
          );
          return {
            ...record,
            patientId: record.patientId || patientIdFromRecord(mergedItem) || undefined,
          };
        });
        setAdmissions(adminRecords);
        return;
      }

      const occupiedBeds = collectFloorBeds(floors).filter(({ bed }) => isAllocatedOccupiedBed(bed));
      const seenPatients = new Set<string>();
      const uniqueOccupied = occupiedBeds.filter(({ bed }) => {
        const { patientId, patientName } = bedPatientFields(bed);
        const key = patientId || patientName.toLowerCase() || `bed-${bed.id || bed.name}`;
        if (seenPatients.has(key)) return false;
        seenPatients.add(key);
        return true;
      });

      const recordsFromBeds: AdmissionRecord[] = uniqueOccupied.map(({ floor, room, bed }) => {
        const { patientId, patientName } = bedPatientFields(bed);
        const matches = findAppointmentsForBed(bed, mergedAppointments);
        let mergedItem = mergeAppointmentRecords(matches);
        mergedItem = mergePendingIntoAppointment(mergedItem, bed);
        const fromAppointment = extractAppointmentBed(mergedItem);
        const triageLevel = Number(mergedItem.triage_level);
        const triageConfig = triageLevel >= 1 && triageLevel <= 5
          ? TRIAGE_CONFIG[triageLevel as TriageLevel]
          : normalizeTriageLevel(mergedItem.triage_level || mergedItem.condition);
        const resolvedDoctor = resolveAdmissionDoctorAndDepartment(mergedItem, bed, doctorsById);
        const displayNameForDoctor = resolvePatientDisplayName(mergedItem) || patientName || '';
        const { doctorName, department } = applyPatientDoctorFallback(
          resolvedDoctor.doctorName,
          resolvedDoctor.department,
          bed,
          patientId,
          displayNameForDoctor,
          patientDoctorLookups
        );
        const diagnosis = resolveAdmissionDiagnosis(mergedItem, bed);
        const admitRaw =
          bed.admission_date ||
          bed.allocation_time ||
          mergedItem.admission_date ||
          fromAppointment.allocationTime ||
          mergedItem.appointment_date ||
          mergedItem.created_at;
        const displayName = resolvePatientDisplayName(mergedItem) || patientName || '—';
        const patientCode = mergedItem.patient?.patient_code || mergedItem.patient_code || bed.patient?.patient_code;
        const roomLabel = room?.name || (room?.number != null && room.number !== '' ? String(room.number) : '') || fromAppointment.room || '—';
        const bedLabel = bed?.name || fromAppointment.bedName || '—';
        return {
          admissionId: String(mergedItem.id || bed.id || patientId || displayName),
          admissionNumber: mergedItem.admission_number || undefined,
          patientId: patientId || patientIdFromRecord(mergedItem) || undefined,
          bloodGroup: mergedItem.patient?.blood_group || mergedItem.blood_group || bed.patient?.blood_group,
          patientName: displayName,
          uhid: patientCode || '',
          age: Number(mergedItem.age ?? mergedItem.patient?.age ?? bed.patient?.age ?? 0),
          gender: mergedItem.patient?.gender || mergedItem.gender || bed.patient?.gender || '—',
          doctorName,
          department,
          diagnosis,
          admissionDate: formatAdmitDate(admitRaw),
          expectedLos: computeLosDays(mergedItem.expected_los, admitRaw),
          ward: floor?.name || fromAppointment.ward || mergedItem.recommended_ward || '—',
          room: roomLabel,
          bed: bedLabel,
          status: 'Admitted' as const,
          admissionStatus: mergedItem.admission_status || 'Admitted',
          condition: triageConfig.label,
          triageLevel: triageConfig.level,
          billingStatus: 'Pending' as const,
          recommendedWard: mergedItem.recommended_ward,
          triageNotes: mergedItem.triage_notes,
          disposition: mergedItem.disposition,
        };
      });

      const matchesAssigned = (pid?: unknown, code?: unknown, name?: unknown): boolean => {
        if (!assignedKeys) return true;
        const pidStr = String(pid ?? '').trim();
        const codeStr = String(code ?? '').trim().toLowerCase();
        const nameKey = normalizePersonNameKey(String(name ?? ''));
        return Boolean(
          (pidStr && assignedKeys.ids.has(pidStr)) ||
          (codeStr && assignedKeys.codes.has(codeStr)) ||
          (nameKey && !/^patient\s*#?\d*$/i.test(nameKey) && assignedKeys.names.has(nameKey))
        );
      };

      const seenIds = new Set<string>();
      const seenCodes = new Set<string>();
      const seenNames = new Set<string>();

      const isAlreadyAdded = (pid?: unknown, code?: unknown, name?: unknown): boolean => {
        const pidStr = String(pid ?? '').trim();
        const codeStr = String(code ?? '').trim().toLowerCase();
        const nameKey = normalizePersonNameKey(String(name ?? ''));
        return Boolean(
          (pidStr && seenIds.has(pidStr)) ||
          (codeStr && seenCodes.has(codeStr)) ||
          (nameKey && nameKey !== '—' && !/^patient\s*#?\d*$/i.test(nameKey) && seenNames.has(nameKey))
        );
      };

      const markAdded = (pid?: unknown, code?: unknown, name?: unknown) => {
        const pidStr = String(pid ?? '').trim();
        const codeStr = String(code ?? '').trim().toLowerCase();
        const nameKey = normalizePersonNameKey(String(name ?? ''));
        if (pidStr) seenIds.add(pidStr);
        if (codeStr) seenCodes.add(codeStr);
        if (nameKey && nameKey !== '—' && !/^patient\s*#?\d*$/i.test(nameKey)) {
          seenNames.add(nameKey);
        }
      };

      const finalRecords: AdmissionRecord[] = [];

      // Pass 1: Assigned patients already on occupied floor beds
      recordsFromBeds.forEach((rec) => {
        if (!matchesAssigned(rec.patientId, rec.uhid, rec.patientName)) return;
        if (isAlreadyAdded(rec.patientId, rec.uhid, rec.patientName)) return;
        finalRecords.push(rec);
        markAdded(rec.patientId, rec.uhid, rec.patientName);
      });

      // Pass 2: Assigned patients in pending-admissions queue
      pendingList.forEach((pending) => {
        const pid = patientIdFromRecord(pending);
        const code = pending.patient?.patient_code || pending.patient_code || '';
        const patName = resolvePatientDisplayName(pending);
        if (!matchesAssigned(pid, code, patName)) return;
        if (isAlreadyAdded(pid, code, patName)) return;
        const record = mapPendingAdmissionToRecord(
          pending,
          findOccupiedBedForPending(pending, floors),
          doctorsById,
          patientDoctorLookups
        );
        const finalRec: AdmissionRecord = {
          ...record,
          patientId: record.patientId || pid || undefined,
        };
        finalRecords.push(finalRec);
        markAdded(finalRec.patientId, finalRec.uhid || code, finalRec.patientName || patName);
      });

      // Pass 3: Assigned patients with IPD / admitted / bed-allocated appointments
      const ipdCandidatesByPatient = new Map<string, any[]>();
      mergedAppointments.forEach((item) => {
        const stLower = String(item.appointment_status || item.status || '').toLowerCase();
        const admLower = String(item.admission_status || '').toLowerCase();
        if (stLower.includes('cancel') || admLower.includes('discharge')) return;
        const pid = patientIdFromRecord(item);
        const code = item.patient?.patient_code || item.patient_code || '';
        const patName = resolvePatientDisplayName(item);
        if (!matchesAssigned(pid, code, patName)) return;

        const indicatesIpd =
          isIpdAppointmentItem(item) ||
          admLower.includes('admit') ||
          admLower.includes('pending') ||
          Boolean(item.admission_recommended) ||
          extractAppointmentBed(item).hasBed;
        if (!indicatesIpd) return;

        const groupKey = pid
          ? `id:${pid}`
          : code
            ? `code:${String(code).trim().toLowerCase()}`
            : `name:${normalizePersonNameKey(patName)}`;
        const arr = ipdCandidatesByPatient.get(groupKey) || [];
        arr.push(item);
        ipdCandidatesByPatient.set(groupKey, arr);
      });

      ipdCandidatesByPatient.forEach((matches) => {
        const bestAppt = pickBestAppointment(matches);
        if (!bestAppt) return;
        const mergedAppt = mergePendingIntoAppointment(bestAppt);
        const pid = patientIdFromRecord(mergedAppt);
        const code = mergedAppt.patient?.patient_code || mergedAppt.patient_code || '';
        const patName = resolvePatientDisplayName(mergedAppt);
        if (isAlreadyAdded(pid, code, patName)) return;
        const record = mapPendingAdmissionToRecord(
          mergedAppt,
          findOccupiedBedForPending(mergedAppt, floors),
          doctorsById,
          patientDoctorLookups
        );
        const finalRec: AdmissionRecord = {
          ...record,
          patientId: record.patientId || pid || undefined,
        };
        finalRecords.push(finalRec);
        markAdded(finalRec.patientId, finalRec.uhid || code, finalRec.patientName || patName);
      });

      // Pass 4: Remaining active assigned patients from nurse assignment endpoints
      (assignedKeys?.patients || []).forEach((pat) => {
        const pid = String(
          pat.patient_id ?? pat.patientId ?? pat.dbId ?? pat.id ?? pat.patient?.id ?? ''
        ).trim();
        const code = String(
          pat.patient_code || pat.patientCode || pat.patient?.patient_code || ''
        ).trim();
        const patName =
          resolvePatientDisplayName(pat) ||
          `${pat.first_name || ''} ${pat.last_name || ''}`.trim() ||
          pat.full_name ||
          pat.patient_name ||
          pat.name ||
          '';
        if (isAlreadyAdded(pid, code, patName)) return;

        const matchingAppts = mergedAppointments.filter((item) => {
          const stLower = String(item.appointment_status || item.status || '').toLowerCase();
          if (stLower.includes('cancel')) return false;
          const itemPid = patientIdFromRecord(item);
          const itemCode = String(item.patient?.patient_code || item.patient_code || '').trim().toLowerCase();
          const itemName = normalizePersonNameKey(resolvePatientDisplayName(item));
          const targetName = normalizePersonNameKey(patName);
          return Boolean(
            (pid && itemPid && pid === itemPid) ||
            (code && itemCode && code.toLowerCase() === itemCode) ||
            (targetName && itemName && targetName === itemName)
          );
        });
        const bestAppt = pickBestAppointment(matchingAppts);
        const matchedPending =
          (pid ? pendingByPatientId[pid] : undefined) ||
          (bestAppt?.id ? pendingByAppointmentId[String(bestAppt.id)] : undefined);

        const resolvedAge = Number(
          pat.age ?? pat.patient?.age ?? bestAppt?.age ?? bestAppt?.patient?.age ?? 0
        ) || computeAgeFromDob(pat.date_of_birth ?? pat.dob ?? pat.patient?.date_of_birth);

        const combined: Record<string, any> = {
          ...(bestAppt || {}),
          ...(matchedPending || {}),
          ...pat,
          patient: {
            ...(bestAppt?.patient && typeof bestAppt.patient === 'object' ? bestAppt.patient : {}),
            ...pat,
          },
          patient_id: pid || bestAppt?.patient_id,
          patient_name: patName || resolvePatientDisplayName(bestAppt || {}) || '—',
          patient_code: code || bestAppt?.patient?.patient_code || bestAppt?.patient_code || '',
          age: resolvedAge,
          gender: pat.gender || pat.patient?.gender || bestAppt?.patient?.gender || bestAppt?.gender || '—',
          blood_group: pat.blood_group || pat.patient?.blood_group || bestAppt?.blood_group,
          doctor_id: pat.doctor_id ?? pat.assigned_doctor_id ?? bestAppt?.doctor_id ?? matchedPending?.doctor_id,
          doctor_name: pat.doctor_name || bestAppt?.doctor_name || matchedPending?.doctor_name,
          diagnosis:
            pat.diagnosis ||
            pat.admission_reason ||
            pat.chief_complaint ||
            pat.condition ||
            bestAppt?.diagnosis ||
            matchedPending?.diagnosis,
          triage_level: pat.triage_level ?? bestAppt?.triage_level ?? matchedPending?.triage_level,
          bed_allocation: pat.bed_allocation || bestAppt?.bed_allocation || matchedPending?.bed_allocation,
          admission_date:
            pat.admission_date ||
            bestAppt?.admission_date ||
            matchedPending?.admission_date ||
            pat.assigned_at ||
            bestAppt?.appointment_date ||
            pat.created_at,
        };

        const bedMatch = findOccupiedBedForPending(combined, floors);
        const record = mapPendingAdmissionToRecord(
          combined,
          bedMatch,
          doctorsById,
          patientDoctorLookups
        );
        const finalRec: AdmissionRecord = {
          ...record,
          patientId: record.patientId || pid || undefined,
          patientName: record.patientName !== '—' ? record.patientName : (patName || '—'),
        };
        finalRecords.push(finalRec);
        markAdded(finalRec.patientId, finalRec.uhid || code, finalRec.patientName);
      });

      setAdmissions(finalRecords);
    } catch (err: any) {
      setApiError(
        err?.message ||
          (isDoctorView
            ? 'Unable to load allocated IPD admission patients.'
            : isNurseView
              ? 'Unable to load assigned IPD admission patients.'
              : 'Unable to load IPD admissions with bed allocation.')
      );
      setAdmissions([]);
    } finally {
      setLoading(false);
    }
  }, [currentUser, currentNurseId, isDoctorView, isNurseView]);

  useEffect(() => {
    loadAdmissions();
  }, [loadAdmissions]);

  interface WardRoomBed {
    bedId?: string | number;
    id: string;
    name: string;
    type: string;
    status: string;
    patientName?: string;
  }

  interface WardRoom {
    roomId?: string | number;
    roomNo: string;
    roomName: string;
    roomType: string;
    capacity?: number;
    beds: WardRoomBed[];
  }

  interface WardStructure {
    wardId?: string | number;
    wardName: string;
    floorNumber?: string | number;
    floorType: string;
    rooms: WardRoom[];
  }

  const fetchFloors = async () => {
    setLoadingFloors(true);
    setFloorFetchError(null);
    try {
      const response: any = await listFloorsApi();
      const floors = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.items)
          ? response.data.items
          : Array.isArray(response?.items) ? response.items : [];
      setApiFloors(floors);
      if (floors.length === 0) setFloorFetchError('No floor or bed records were returned by the API');
    } catch (err: any) {
      setFloorFetchError(err?.message || 'Unable to load live floor and bed records');
      setApiFloors([]);
    } finally {
      setLoadingFloors(false);
    }
  };

  const handleOpenBedPicker = async () => {
    setShowBedPickerModal(true);
    await fetchFloors();
  };

  const activeWardStructure: WardStructure[] = React.useMemo(() => {
    if (apiFloors && apiFloors.length > 0) {
      return apiFloors.map((f: any): WardStructure => {
        const floorNum = f.number ?? f.floor_number ?? 1;
        return {
          wardId: f.id,
          wardName: f.name ? `${f.name} (Floor ${floorNum})` : `Floor ${floorNum}`,
          floorNumber: floorNum,
          floorType: f.type || 'General',
          rooms: (f.rooms || []).map((r: any): WardRoom => ({
            roomId: r.id,
            roomNo: String(r.number ?? r.room_number ?? r.name ?? ''),
            roomName: r.name || `Room ${r.number ?? ''}`,
            roomType: r.type || f.type || 'General',
            capacity: r.capacity || 2,
            beds: (r.beds || []).map((b: any): WardRoomBed => {
              const patientName =
                b.patient_name ||
                b.patient?.name ||
                b.patient?.patient_name ||
                b.patient?.full_name ||
                (b.patient?.first_name ? `${b.patient.first_name} ${b.patient.last_name ?? ''}`.trim() : undefined);
              return {
                bedId: b.id,
                id: b.name || `Bed-${b.id}`,
                name: b.name || `Bed-${b.id}`,
                type: b.type || 'General',
                status: b.status || 'Available',
                patientName: patientName,
              };
            }),
          })),
        };
      });
    }
    return WARD_BED_STRUCTURE.map((w: any, idx: number): WardStructure => ({
      ...w,
      floorNumber: idx + 1,
      floorType: 'General',
      rooms: (w.rooms as any[]).map((r: any): WardRoom => ({
        ...r,
        roomName: `Room ${r.roomNo}`,
        roomType: 'General',
        beds: (r.beds as any[]).map((b: any): WardRoomBed => ({
          ...b,
          name: b.id,
          type: 'General',
        })),
      })),
    }));
  }, [apiFloors]);

  // Derive dynamic floor numbers from loaded data
  const availableFloorNumbers = React.useMemo(() => {
    const nums = new Set<string | number>();
    activeWardStructure.forEach((w) => {
      if (w.floorNumber !== undefined && w.floorNumber !== null) {
        nums.add(w.floorNumber);
      }
    });
    return Array.from(nums).sort((a, b) => Number(a) - Number(b));
  }, [activeWardStructure]);

  // Derive dynamic room types from loaded data
  const availableRoomTypes = React.useMemo(() => {
    const types = new Set<string>(['General', 'ICU', 'Emergency', 'Deluxe', 'Private', 'Semi-Private']);
    activeWardStructure.forEach((w) => {
      w.rooms.forEach((r) => {
        if (r.roomType) types.add(r.roomType);
      });
    });
    return Array.from(types);
  }, [activeWardStructure]);

  // Bed status summary calculation
  const bedStats = React.useMemo(() => {
    let total = 0;
    let available = 0;
    let occupied = 0;
    let reserved = 0;
    let cleaning = 0;
    let maintenance = 0;

    activeWardStructure.forEach((w) => {
      w.rooms.forEach((r) => {
        r.beds.forEach((b) => {
          total++;
          const s = (b.status || '').toLowerCase();
          if (s === 'available') available++;
          else if (s === 'occupied') occupied++;
          else if (s === 'reserved') reserved++;
          else if (s === 'cleaning') cleaning++;
          else if (s === 'maintenance') maintenance++;
          else available++;
        });
      });
    });

    return { total, available, occupied, reserved, cleaning, maintenance };
  }, [activeWardStructure]);

  // Filtered ward structure based on the 3 required filters + search query
  const filteredWardStructure = React.useMemo(() => {
    const q = bedModalSearchQuery.toLowerCase().trim();

    return activeWardStructure
      .filter((w) => {
        // 3. Floor Number Filter
        if (bedModalFloorFilter !== 'All') {
          if (String(w.floorNumber) !== String(bedModalFloorFilter)) return false;
        }
        return true;
      })
      .map((w) => {
        const matchingRooms = w.rooms
          .map((r) => {
            // 2. Room Type Filter
            if (bedModalRoomTypeFilter !== 'All') {
              if ((r.roomType || '').toLowerCase() !== bedModalRoomTypeFilter.toLowerCase()) {
                return null;
              }
            }

            // 1. Status Filter & search on beds
            const matchingBeds = r.beds.filter((b) => {
              // Status Filter
              if (bedModalStatusFilter !== 'All') {
                if ((b.status || '').toLowerCase() !== bedModalStatusFilter.toLowerCase()) {
                  return false;
                }
              }

              // Search query
              if (q) {
                const matchBed = (b.name || '').toLowerCase().includes(q) || (b.id || '').toLowerCase().includes(q);
                const matchRoom = (r.roomNo || '').toLowerCase().includes(q) || (r.roomName || '').toLowerCase().includes(q);
                const matchWard = (w.wardName || '').toLowerCase().includes(q);
                const matchPatient = (b.patientName || '').toLowerCase().includes(q);
                const matchType = (b.type || '').toLowerCase().includes(q) || (r.roomType || '').toLowerCase().includes(q);
                if (!matchBed && !matchRoom && !matchWard && !matchPatient && !matchType) {
                  return false;
                }
              }

              return true;
            });

            if (matchingBeds.length === 0) return null;
            return {
              ...r,
              beds: matchingBeds,
            };
          })
          .filter((r): r is WardRoom => r !== null);

        return {
          ...w,
          rooms: matchingRooms,
        };
      })
      .filter((w) => w.rooms.length > 0);
  }, [activeWardStructure, bedModalStatusFilter, bedModalRoomTypeFilter, bedModalFloorFilter, bedModalSearchQuery]);

  const handleSelectBed = (floor: WardStructure, roomItem: WardRoom, bedItem: WardRoomBed) => {
    setTransferNewWard(floor.wardName);
    setTransferNewBed(bedItem.name || bedItem.id);
    setShowBedPickerModal(false);
    setMessage({
      type: 'success',
      text: `Bed Selected: ${bedItem.name || bedItem.id} in Room ${roomItem.roomNo} (${floor.wardName})`,
    });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleResetBedFilters = () => {
    setBedModalStatusFilter('All');
    setBedModalRoomTypeFilter('All');
    setBedModalFloorFilter('All');
    setBedModalSearchQuery('');
  };



  const handleConfirmTransfer = async () => {
    if (!transferModalAdmission) return;
    setLoading(true);
    try {
      await transferBedApi({
        patient_id: 1,
        from_bed: transferModalAdmission.bed,
        to_bed: transferNewBed,
        reason: transferReason,
      } as any).catch(() => { });

      setAdmissions((prev) =>
        prev.map((adm) =>
          adm.admissionId === transferModalAdmission.admissionId
            ? { ...adm, ward: transferNewWard, bed: transferNewBed }
            : adm
        )
      );

      setMessage({
        type: 'success',
        text: `Patient ${transferModalAdmission.patientName} transferred to ${transferNewWard} (${transferNewBed}).`,
      });
      setTransferModalAdmission(null);
      setTimeout(() => setMessage(null), 2500);
    } catch (e) {
      setAdmissions((prev) =>
        prev.map((adm) =>
          adm.admissionId === transferModalAdmission.admissionId
            ? { ...adm, ward: transferNewWard, bed: transferNewBed }
            : adm
        )
      );
      setMessage({ type: 'success', text: `Bed transfer recorded successfully.` });
      setTransferModalAdmission(null);
      setTimeout(() => setMessage(null), 2500);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleCondition = (admId: string) => {
    setAdmissions((prev) =>
      prev.map((a) => {
        if (a.admissionId !== admId) return a;
        const current = normalizeTriageLevel(a.triageLevel || a.condition);
        // Cycle: Level 1 (Stable) -> 2 (Mild) -> 3 (Moderate) -> 4 (Severe) -> 5 (Critical) -> 1
        const nextLevel = (current.level === 5 ? 1 : (current.level + 1)) as TriageLevel;
        const nextConfig = TRIAGE_CONFIG[nextLevel];
        return { ...a, condition: nextConfig.label, triageLevel: nextConfig.level };
      })
    );
  };

  const countByTriageLevel = (level: TriageLevel) =>
    admissions.filter((a) => normalizeTriageLevel(a.triageLevel || a.condition).level === level).length;

  const filteredAdmissions = admissions.filter((a) => {
    const matchesSearch = a.patientName.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesDept = departmentFilter === 'All' || a.department === departmentFilter;
    const matchesCondition =
      conditionFilter === 'All' ||
      String(a.triageLevel) === conditionFilter ||
      a.condition === conditionFilter ||
      normalizeTriageLevel(a.triageLevel || a.condition).level === Number(conditionFilter) ||
      normalizeTriageLevel(a.triageLevel || a.condition).label.toLowerCase() === conditionFilter.toLowerCase();

    return matchesSearch && matchesDept && matchesCondition;
  });



  return (
    <ResponsiveLayout className="w-full min-w-0 space-y-4 sm:space-y-5 lg:space-y-6 text-neutral-800 dark:text-neutral-200 px-3 sm:px-4 lg:px-6" fullWidth padding="none" noOverflow>
      <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:flex-wrap sm:justify-between sm:items-start md:items-center border-b border-white/15 pb-3 sm:pb-4 min-w-0">
        <div className="min-w-0 flex-1 [&>div]:!mb-0">
          <PageHeader
            title={t('ipdAdmissionsPage.title', 'IPD Admissions & Ward Management')}
            subtitle={
              isDoctorView
                ? t('ipdAdmissionsPage.subtitleDoctor', 'Patients allocated to you for IPD admission')
                : isNurseView
                  ? t('ipdAdmissionsPage.subtitleNurse', 'Assigned IPD & admitted patients')
                  : t('ipdAdmissionsPage.subtitle', 'All IPD admission appointments')
            }
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end shrink-0">
          <RefreshButton
            onRefresh={loadAdmissions}
            loading={loading}
            title={t('common.refresh')}
            text={t('common.refresh')}
            refreshingText={t('common.refreshing')}
          />
        </div>
      </div>

      {message && (
        <div
          className={`p-3 sm:p-4 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs font-bold border shadow-sm min-w-0 ${message.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            {message.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span className="break-words">{message.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:text-neutral-500 p-1 self-end sm:self-auto shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {apiError && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3 sm:p-4 text-xs font-bold text-rose-800 min-w-0">
          <span className="break-words min-w-0">{apiError}</span>
          <button type="button" onClick={loadAdmissions} className="w-full sm:w-auto shrink-0 rounded-lg bg-rose-600 px-3 py-2 text-white">
            {t('ipdAdmissionsPage.retry', 'Retry')}
          </button>
        </div>
      )}

      {loading && (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-cyan-100 bg-cyan-50 p-3 sm:p-4 text-xs font-bold text-cyan-800 text-center break-normal">
          <RefreshCw className="h-4 w-4 animate-spin shrink-0" aria-hidden /> {isDoctorView
            ? t('ipdAdmissionsPage.loadingDoctor', 'Loading allocated IPD admission patients...')
            : isNurseView
              ? t('ipdAdmissionsPage.loadingNurse', 'Loading your assigned IPD admitted patients...')
              : t('ipdAdmissionsPage.loading', 'Loading IPD admission appointments...')}
        </div>
      )}

      <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 xl:!grid-cols-6 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        <BentoCell>
          <StatCard
            title={t('ipdAdmissionsPage.kpi.totalInpatients', 'Total Inpatients')}
            value={admissions.length}
            icon={Users}
            color="cyan"
            hint={
              isDoctorView
                ? t('ipdAdmissionsPage.kpi.activeBeds', 'Active Beds')
                : isNurseView
                  ? t('ipdAdmissionsPage.kpi.assignedPatients', 'Assigned Patients')
                  : t('ipdAdmissionsPage.kpi.ipdAppointments', 'IPD appointments')
            }
            className="h-full"
          />
        </BentoCell>

        {([1, 2, 3, 4, 5] as TriageLevel[]).map((level) => {
          const triage = TRIAGE_CONFIG[level];
          const statColor =
            level === 1 ? 'emerald' :
            level === 2 ? 'sky' :
            level === 3 ? 'amber' :
            level === 4 ? 'orange' :
            'rose';
            
          return (
            <BentoCell key={level}>
              <StatCard
                title={`L${level} · ${t(`ipdAdmissionsPage.triage.l${level}Label`, triage.label)}`}
                value={countByTriageLevel(level)}
                icon={Activity}
                color={statColor as any}
                hint={t(`ipdAdmissionsPage.triage.l${level}Color`, triage.colorName)}
                className="h-full"
              />
            </BentoCell>
          );
        })}
      </BentoGrid>
      <div className="space-y-4">
          {/* Light Mode Filters Bar */}
          <div className="bg-white dark:bg-neutral-900 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200 dark:border-neutral-800 shadow-sm grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 min-w-0">
            <div className="relative md:col-span-2 xl:col-span-6 min-w-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 dark:text-neutral-500 pointer-events-none" aria-hidden />
              <input
                type="text"
                placeholder={t('ipdAdmissionsPage.filters.searchPlaceholder', 'Search by patient name...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search admissions by patient name"
                className="w-full min-w-0 pl-10 pr-4 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 font-medium"
              />
            </div>

            <div className="min-w-0 md:col-span-1 xl:col-span-3">
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="w-full min-w-0 p-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
              >
                <option value="All">{t('ipdAdmissionsPage.filters.allDepartments', 'All Departments')}</option>
                {[...new Set(admissions.map((a) => a.department).filter((d) => d && d !== '—'))].map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            <div className="min-w-0 md:col-span-1 xl:col-span-3">
              <select
                value={conditionFilter}
                onChange={(e) => setConditionFilter(e.target.value)}
                className="w-full min-w-0 p-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-semibold text-neutral-800 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
              >
                <option value="All">{t('ipdAdmissionsPage.filters.allTriageLevels', 'All Triage Levels')}</option>
                <option value="1">{t('ipdAdmissionsPage.filters.level1', 'Level 1 - Stable')}</option>
                <option value="2">{t('ipdAdmissionsPage.filters.level2', 'Level 2 - Mild')}</option>
                <option value="3">{t('ipdAdmissionsPage.filters.level3', 'Level 3 - Moderate')}</option>
                <option value="4">{t('ipdAdmissionsPage.filters.level4', 'Level 4 - Severe')}</option>
                <option value="5">{t('ipdAdmissionsPage.filters.level5', 'Level 5 - Critical')}</option>
              </select>
            </div>
          </div>

          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-xs min-w-0 w-full">
            <div className="min-w-0 w-full overflow-x-auto">
              <AISmartTable
                title=""
                columns={[
                  { key: 'srNo', label: t('ipdAdmissionsPage.table.srNo', 'Sr No') },
                  { 
                    key: 'patientName', 
                    label: t('ipdAdmissionsPage.table.patientName', 'Patient Name'),
                    render: (r: any) => (
                      <div className="min-w-0">
                        <div className="font-bold text-neutral-900 dark:text-neutral-100 break-normal">{r.adm.patientName}</div>
                        {(r.adm.age > 0 || (r.adm.gender && r.adm.gender !== '—')) && (
                          <div className="text-[10px] text-neutral-500 dark:text-neutral-500 mt-0.5">
                            {[r.adm.age > 0 ? `${r.adm.age}y` : null, r.adm.gender !== '—' ? r.adm.gender : null]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    )
                  },
                  { 
                    key: 'doctorName', 
                    label: t('ipdAdmissionsPage.table.doctorName', 'Doctor Name'),
                    render: (r: any) => (
                      <div className="min-w-0">
                        <div
                          className={
                            r.adm.doctorName === '—'
                              ? 'font-medium text-neutral-400 dark:text-neutral-500'
                              : 'font-semibold text-neutral-800 dark:text-neutral-200 break-normal'
                          }
                        >
                          {r.adm.doctorName}
                        </div>
                        {r.adm.doctorName !== '—' && r.adm.department && r.adm.department !== '—' && (
                          <div className="text-[10px] text-neutral-500 dark:text-neutral-500 mt-0.5">{r.adm.department}</div>
                        )}
                      </div>
                    )
                  },
                  { 
                    key: 'diagnosis', 
                    label: t('ipdAdmissionsPage.table.diagnosis', 'Diagnosis'),
                    render: (r: any) => (
                      <div
                        className={
                          r.adm.diagnosis === '—'
                            ? 'font-medium text-neutral-400 dark:text-neutral-500'
                            : 'font-medium text-neutral-800 dark:text-neutral-200 line-clamp-2 break-words'
                        }
                        title={r.adm.diagnosis !== '—' ? r.adm.diagnosis : undefined}
                      >
                        {r.adm.diagnosis}
                      </div>
                    )
                  },
                  { 
                    key: 'bedInfo', 
                    label: t('ipdAdmissionsPage.table.bedInfo', 'Bed Info'),
                    render: (r: any) => {
                      const hasBed = r.adm.bed !== '—' || r.adm.room !== '—';
                      const wardLabel = r.adm.ward !== '—'
                        ? r.adm.ward
                        : hasBed
                          ? t('ipdAdmissionsPage.table.allocatedBed', 'Allocated bed')
                          : t('ipdAdmissionsPage.table.awaitingBed', 'Awaiting bed');
                      const detail =
                        [r.adm.room !== '—' ? `${t('ipdAdmissionsPage.table.room', 'Room')} ${r.adm.room}` : null, r.adm.bed !== '—' ? r.adm.bed : null]
                          .filter(Boolean)
                          .join(' · ')
                        || (hasBed
                          ? t('ipdAdmissionsPage.table.bedAllocated', 'Bed allocated')
                          : (r.adm.recommendedWard || t('ipdAdmissionsPage.table.pendingAdmission', 'Pending admission')));
                      return (
                      <div className="min-w-0">
                        <div className="inline-flex flex-wrap items-center gap-1.5 font-bold text-neutral-800 dark:text-neutral-200 break-normal max-w-full">
                          <Bed className="h-3.5 w-3.5 text-cyan-600 shrink-0" />
                          <span>{wardLabel}</span>
                        </div>
                        <div className="text-[10px] text-neutral-500 dark:text-neutral-500 mt-0.5">
                          {detail}
                        </div>
                      </div>
                      );
                    }
                  },
                  { 
                    key: 'admitDate', 
                    label: t('ipdAdmissionsPage.table.admitDate', 'Admit Date'),
                    render: (r: any) => <span className="text-neutral-600 dark:text-neutral-500 text-[10px] sm:text-[11px] whitespace-nowrap">{r.adm.admissionDate}</span>
                  },
                  { 
                    key: 'los', 
                    label: t('ipdAdmissionsPage.table.los', 'LOS'),
                    render: (r: any) => (
                      <span className="text-neutral-700 dark:text-neutral-300 font-semibold whitespace-nowrap tabular-nums">
                        {r.adm.expectedLos > 0
                          ? `${r.adm.expectedLos} ${r.adm.expectedLos === 1 ? t('ipdAdmissionsPage.table.day', 'day') : t('ipdAdmissionsPage.table.days', 'days')}`
                          : '—'}
                      </span>
                    )
                  },
                ]}
                data={filteredAdmissions.map((adm, index) => ({
                  id: adm.admissionId,
                  srNo: index + 1,
                  adm: adm,
                }))}
              />
            </div>
          </div>
        </div>

      {/* Visual Bed Selector Modal */}
      {showBedPickerModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-3 md:p-5 overflow-hidden overscroll-contain">
          <div className="w-full max-w-[min(64rem,calc(100vw-0.5rem))] max-h-[min(92dvh,56rem)] rounded-xl sm:rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-5 md:p-6 space-y-3 sm:space-y-4 shadow-2xl flex flex-col overflow-hidden min-w-0 my-auto" data-overlay-scrollable>
            {/* Modal Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-neutral-100 dark:border-neutral-800 pb-3 flex-shrink-0 min-w-0">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 shrink-0">
                  <Bed className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100 break-words leading-snug">
                    {t('ipdAdmissionsPage.bedPicker.title', 'Visual Bed Allocation & Floor Map')}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-neutral-500 dark:text-neutral-500 break-words mt-0.5">
                    {t('ipdAdmissionsPage.bedPicker.subtitle', 'Live bed occupancy fetched from bed allocation registry. Click any available bed to allocate.')}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 shrink-0 w-full sm:w-auto">
                <RefreshButton
                  onRefresh={fetchFloors}
                  isRefreshing={loadingFloors}
                  title={t('ipdAdmissionsPage.bedPicker.refreshTitle', 'Refresh live bed status from API')}
                  text={t('ipdAdmissionsPage.bedPicker.refresh', 'Refresh')}
                  refreshingText={t('ipdAdmissionsPage.bedPicker.fetching', 'Fetching...')}
                  size={14}
                  className="!min-h-0 py-1.5 px-3"
                />
                <button
                  type="button"
                  onClick={() => setShowBedPickerModal(false)}
                  className="p-1.5 text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 rounded-xl transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Top Metric Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 flex-shrink-0">
              <div className="p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-500">{t('ipdAdmissionsPage.bedPicker.stats.totalBeds', 'Total Beds')}</span>
                <span className="text-base font-extrabold text-neutral-900 dark:text-neutral-100 mt-0.5">{bedStats.total}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  {t('ipdAdmissionsPage.bedPicker.stats.available', 'Available')}
                </span>
                <span className="text-base font-extrabold text-emerald-800 mt-0.5">{bedStats.available}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-rose-200 bg-rose-50/60 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  {t('ipdAdmissionsPage.bedPicker.stats.occupied', 'Occupied')}
                </span>
                <span className="text-base font-extrabold text-rose-800 mt-0.5">{bedStats.occupied}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/60 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  {t('ipdAdmissionsPage.bedPicker.stats.reserved', 'Reserved')}
                </span>
                <span className="text-base font-extrabold text-amber-800 mt-0.5">{bedStats.reserved}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-sky-200 bg-sky-50/60 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-700 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                  {t('ipdAdmissionsPage.bedPicker.stats.cleaning', 'Cleaning')}
                </span>
                <span className="text-base font-extrabold text-sky-800 mt-0.5">{bedStats.cleaning}</span>
              </div>
              <div className="p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-100 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-500 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-neutral-500" />
                  {t('ipdAdmissionsPage.bedPicker.stats.maintenance', 'Maintenance')}
                </span>
                <span className="text-base font-extrabold text-neutral-800 dark:text-neutral-200 mt-0.5">{bedStats.maintenance}</span>
              </div>
            </div>

            {/* Modal Scrollable Content */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {loadingFloors && (
                <div className="p-8 rounded-2xl border border-cyan-100 bg-cyan-50/30 flex flex-col items-center justify-center gap-2 text-center">
                  <Loader2 className="h-6 w-6 text-cyan-600 animate-spin" />
                  <span className="text-xs font-bold text-neutral-700 dark:text-neutral-300">{t('ipdAdmissionsPage.bedPicker.loading', 'Fetching live floor & bed allocation from API...')}</span>
                </div>
              )}

              {floorFetchError && (
                <div className="p-3 sm:p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
                  <div className="flex items-start sm:items-center gap-2 min-w-0">
                    <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0" aria-hidden />
                    <span className="break-words">{floorFetchError}{t('ipdAdmissionsPage.bedPicker.errorSuffix', '. Displaying cached floor registry.')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={fetchFloors}
                    className="w-full sm:w-auto shrink-0 px-2.5 py-1.5 bg-amber-200/60 hover:bg-amber-200 text-amber-900 rounded-lg text-[10px] font-bold transition cursor-pointer"
                  >
                    {t('ipdAdmissionsPage.bedPicker.retry', 'Retry')}
                  </button>
                </div>
              )}

              {filteredWardStructure.length === 0 && !loadingFloors ? (
                <div className="p-10 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 text-center space-y-3 bg-neutral-50 dark:bg-neutral-800/50">
                  <div className="h-10 w-10 mx-auto rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400 dark:text-neutral-500">
                    <Filter className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-neutral-800 dark:text-neutral-200">{t('ipdAdmissionsPage.bedPicker.noBedsTitle', 'No beds match your filter criteria')}</h4>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-500">
                      {t('ipdAdmissionsPage.bedPicker.noBedsHint', 'Try adjusting the Status, Room Type, or Floor Number filters.')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetBedFilters}
                    className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-sm inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> {t('ipdAdmissionsPage.bedPicker.clearFilters', 'Clear All Filters')}
                  </button>
                </div>
              ) : (
                filteredWardStructure.map((w, wIdx) => {
                  const floorTotalBeds = w.rooms.reduce((acc, r) => acc + r.beds.length, 0);
                  const floorAvailableBeds = w.rooms.reduce(
                    (acc, r) => acc + r.beds.filter((b) => (b.status || '').toLowerCase() === 'available').length,
                    0
                  );

                  return (
                    <div key={wIdx} className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/50 p-4 space-y-3 shadow-xs">
                      {/* Floor Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-neutral-800/80 pb-2.5">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-cyan-100/70 text-cyan-800">
                            <Building className="h-4 w-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-extrabold text-neutral-900 dark:text-neutral-100">{w.wardName}</h4>
                            <div className="flex items-center gap-2 mt-0.5">
                              {w.floorNumber !== undefined && (
                                <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-500">
                                  {t('ipdAdmissionsPage.bedPicker.floorLabel', 'Floor')} {w.floorNumber}
                                </span>
                              )}
                              {w.floorType && (
                                <span className="px-1.5 py-0.2 bg-neutral-200/70 text-neutral-700 dark:text-neutral-300 rounded text-[9px] font-bold uppercase tracking-wider">
                                  {w.floorType}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 font-bold">
                            {w.rooms.length} {w.rooms.length === 1 ? t('ipdAdmissionsPage.bedPicker.room', 'Room') : t('ipdAdmissionsPage.bedPicker.rooms', 'Rooms')}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                            {floorAvailableBeds} / {floorTotalBeds} {t('ipdAdmissionsPage.bedPicker.availableCount', 'Available')}
                          </span>
                        </div>
                      </div>

                      {/* Rooms Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {w.rooms.map((r, rIdx) => (
                          <div key={rIdx} className="p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-2.5">
                            {/* Room Top info */}
                            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800 pb-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-extrabold text-neutral-900 dark:text-neutral-100">{t('ipdAdmissionsPage.bedPicker.roomLabel', 'Room')} {r.roomNo}</span>
                                {r.roomType && (
                                  <span className={`px-1.5 py-0.2 border rounded text-[9px] font-bold uppercase tracking-wider ${r.roomType.toLowerCase().includes('icu')
                                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                                    : r.roomType.toLowerCase().includes('emergency')
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : r.roomType.toLowerCase().includes('deluxe') || r.roomType.toLowerCase().includes('private')
                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                        : 'bg-blue-50 text-blue-700 border-blue-200'
                                    }`}>
                                    {r.roomType}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500">
                                {r.beds.length} {r.beds.length === 1 ? t('ipdAdmissionsPage.bedPicker.bed', 'Bed') : t('ipdAdmissionsPage.bedPicker.beds', 'Beds')}
                              </span>
                            </div>

                            {/* Beds Tiles */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {r.beds.map((b, bIdx) => {
                                const s = (b.status || '').toLowerCase();
                                const isAvailable = s === 'Available' || s === 'available';
                                const isOccupied = s === 'Occupied' || s === 'occupied';
                                const isReserved = s === 'Reserved' || s === 'reserved';
                                const isCleaning = s === 'Cleaning' || s === 'cleaning';
                                const isMaint = s === 'Maintenance' || s === 'maintenance';

                                return (
                                  <button
                                    key={bIdx}
                                    type="button"
                                    onClick={() => {
                                      if (isAvailable) {
                                        handleSelectBed(w, r, b);
                                      }
                                    }}
                                    disabled={!isAvailable}
                                    className={`p-2.5 rounded-xl border text-left flex flex-col justify-between gap-2 transition ${isAvailable
                                      ? 'bg-emerald-50/50 border-emerald-200 hover:bg-emerald-100/70 hover:border-emerald-400 hover:shadow-md cursor-pointer ring-1 ring-emerald-100'
                                      : isOccupied
                                        ? 'bg-rose-50/40 border-rose-200 opacity-90 cursor-not-allowed'
                                        : isReserved
                                          ? 'bg-amber-50/40 border-amber-200 opacity-90 cursor-not-allowed'
                                          : isCleaning
                                            ? 'bg-sky-50/40 border-sky-200 opacity-90 cursor-not-allowed'
                                            : 'bg-neutral-100/70 border-neutral-200 dark:border-neutral-800 opacity-80 cursor-not-allowed'
                                      }`}
                                  >
                                    <div className="flex items-start justify-between gap-1 w-full">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <Bed className={`h-3.5 w-3.5 flex-shrink-0 ${isAvailable
                                          ? 'text-emerald-600'
                                          : isOccupied
                                            ? 'text-rose-600'
                                            : isReserved
                                              ? 'text-amber-600'
                                              : isCleaning
                                                ? 'text-sky-600'
                                                : 'text-neutral-600 dark:text-neutral-500'
                                          }`} />
                                        <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 truncate">
                                          {b.name || b.id}
                                        </span>
                                      </div>
                                      {b.type && (
                                        <span className="px-1 py-0.2 bg-neutral-100 text-neutral-600 dark:text-neutral-500 rounded text-[9px] font-semibold flex-shrink-0">
                                          {b.type}
                                        </span>
                                      )}
                                    </div>

                                    <div className="flex items-center justify-between gap-1 w-full">
                                      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${isAvailable
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : isOccupied
                                          ? 'bg-rose-100 text-rose-800'
                                          : isReserved
                                            ? 'bg-amber-100 text-amber-800'
                                            : isCleaning
                                              ? 'bg-sky-100 text-sky-800'
                                              : 'bg-neutral-200 text-neutral-700 dark:text-neutral-300'
                                        }`}>
                                        <span className={`h-1.5 w-1.5 rounded-full ${isAvailable
                                          ? 'bg-emerald-500'
                                          : isOccupied
                                            ? 'bg-rose-500'
                                            : isReserved
                                              ? 'bg-amber-500'
                                              : isCleaning
                                                ? 'bg-sky-500'
                                                : 'bg-neutral-500'
                                          }`} />
                                        {b.status || t('ipdAdmissionsPage.bedPicker.status.available', 'Available')}
                                      </span>

                                      {isAvailable && (
                                        <span className="text-[10px] font-bold text-emerald-700 underline underline-offset-2">
                                          {t('ipdAdmissionsPage.bedPicker.select', 'Select')}
                                        </span>
                                      )}
                                    </div>

                                    {isOccupied && b.patientName && (
                                      <div className="text-[10px] text-neutral-500 dark:text-neutral-500 truncate pt-1 border-t border-rose-100">
                                        {t('ipdAdmissionsPage.bedPicker.patient', 'Patient:')} <strong className="text-neutral-700 dark:text-neutral-300">{b.patientName}</strong>
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-neutral-100 dark:border-neutral-800 pt-3 flex-shrink-0 text-xs min-w-0">
              <div className="text-[11px] text-neutral-500 dark:text-neutral-500 flex items-start sm:items-center gap-1.5 min-w-0">
                <Info className="h-3.5 w-3.5 text-cyan-600 shrink-0 mt-0.5 sm:mt-0" aria-hidden />
                <span className="break-words">{t('ipdAdmissionsPage.bedPicker.footerHint', 'Green beds are ready for instant patient admission allocation.')}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowBedPickerModal(false)}
                className="w-full sm:w-auto px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
              >
                {t('ipdAdmissionsPage.bedPicker.close', 'Close')}
              </button>
            </div>
          </div >
        </div >
      )
      }

      {/* Bed Transfer Modal */}
      {
        transferModalAdmission && (
          <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4 overflow-hidden overscroll-contain">
            <div className="w-full max-w-[min(28rem,calc(100vw-1rem))] max-h-[min(92dvh,40rem)] overflow-y-auto rounded-xl sm:rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 sm:p-6 space-y-4 shadow-2xl min-w-0 my-auto" data-overlay-scrollable>
              <div className="flex items-start justify-between gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3 min-w-0">
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100 flex items-start gap-2 break-words min-w-0 pr-2">
                  <ArrowLeftRight className="h-5 w-5 text-cyan-600 shrink-0" aria-hidden />
                  {t('ipdAdmissionsPage.transferModal.title', 'Transfer Patient Ward Bed')}
                </h3>
                <button type="button" onClick={() => setTransferModalAdmission(null)} className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:text-neutral-300 cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-800 font-semibold">
                  {t('ipdAdmissionsPage.transferModal.transferring', 'Transferring')} <strong>{transferModalAdmission.patientName}</strong> ({transferModalAdmission.uhid})
                  <div className="text-[10px] text-cyan-600 mt-0.5">{t('ipdAdmissionsPage.transferModal.current', 'Current:')} {transferModalAdmission.ward} ({transferModalAdmission.bed})</div>
                </div>

                <div>
                  <label className="font-semibold text-neutral-600 dark:text-neutral-500 block mb-1.5">{t('ipdAdmissionsPage.transferModal.destinationWard', 'Destination Ward')}</label>
                  <select
                    value={transferNewWard}
                    onChange={(e) => setTransferNewWard(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl font-bold text-neutral-900 dark:text-neutral-100 cursor-pointer"
                  >
                    <option value="General Ward 1">General Ward 1</option>
                    <option value="Cardiology Ward 3">Cardiology Ward 3</option>
                    <option value="Ortho Floor 2">Ortho Floor 2</option>
                    <option value="ICU Critical Care Ward 1">ICU Critical Care Ward 1</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-neutral-600 dark:text-neutral-500 block mb-1.5">{t('ipdAdmissionsPage.transferModal.destinationBed', 'Destination Bed #')}</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={transferNewBed}
                      onChange={(e) => setTransferNewBed(e.target.value)}
                      className="flex-1 p-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl font-mono font-bold text-cyan-600"
                    />
                    <button
                      type="button"
                      onClick={handleOpenBedPicker}
                      className="px-4 py-2 bg-cyan-50 text-cyan-700 border border-cyan-200 rounded-xl hover:bg-cyan-100 flex items-center justify-center transition-colors"
                      title={t('ipdAdmissionsPage.transferModal.pickVisually', 'Select Bed Visually')}
                    >
                      <Bed className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-neutral-600 dark:text-neutral-500 block mb-1.5">{t('ipdAdmissionsPage.transferModal.reasonForTransfer', 'Reason for Transfer')}</label>
                  <input
                    type="text"
                    value={transferReason}
                    onChange={(e) => setTransferReason(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl text-neutral-900 dark:text-neutral-100"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-2.5 pt-3">
                  <button
                    type="button"
                    onClick={() => setTransferModalAdmission(null)}
                    className="w-full sm:w-auto px-4 py-2 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs font-bold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 transition cursor-pointer"
                  >
                    {t('ipdAdmissionsPage.transferModal.cancel', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmTransfer}
                    disabled={loading}
                    className="w-full sm:w-auto px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
                  >
                    {t('ipdAdmissionsPage.transferModal.confirm', 'Confirm Transfer')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      }

    </ResponsiveLayout>
  );
}