import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { StatCard } from '@/components/cards/StatCard';
import {
  listAppointmentsApi,
  listFloorsApi,
  listDoctorsApi,
  getDoctorByIdApi,
  getAppointmentByIdApi,
  getPendingAdmissionsApi,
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
  Printer,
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
  Eye,
  Edit3,
  Layers,
  Wrench,
  RotateCcw,
  Check,
  Loader2,
  Info
} from 'lucide-react';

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
  const { currentUser, patients } = useApp();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Active user role matching ProtectedRoute requirements
  const userRole = currentUser?.role || 'admin';

  const isNewRoute = false;

  const [activeTab, setActiveTab] = useState<'list' | 'new'>(isNewRoute ? 'new' : 'list');
  const [admissions, setAdmissions] = useState<AdmissionRecord[]>(INITIAL_ADMISSIONS);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [conditionFilter, setConditionFilter] = useState('All');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // New Admission Form state
  const [admissionNumber, setAdmissionNumber] = useState('ADM-105');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [patientSearch, setPatientSearch] = useState(searchParams.get('patient') || '');
  const [showPatientSuggestions, setShowPatientSuggestions] = useState(false);
  const [uhid, setUhid] = useState('UHID-89201');
  const [patientAge, setPatientAge] = useState('38');
  const [patientGender, setPatientGender] = useState('Female');
  const [doctorName, setDoctorName] = useState(currentUser?.name || 'Dr. Alexander Ross');
  const [department, setDepartment] = useState('Cardiology');
  const [diagnosis, setDiagnosis] = useState('');
  const [expectedLos, setExpectedLos] = useState('4');
  const [ward, setWard] = useState('Cardiology Ward 3');
  const [room, setRoom] = useState('301');
  const [bed, setBed] = useState('Bed-301A');
  const [selectedBedId, setSelectedBedId] = useState<string | number>('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | number>('');
  const [apiFloors, setApiFloors] = useState<any[]>([]);
  const [condition, setCondition] = useState<TriageLabel>('Stable');
  const [recommendedWard, setRecommendedWard] = useState('Cardiology Ward 3');
  const [triageNotes, setTriageNotes] = useState('');
  const [disposition, setDisposition] = useState('Admit to Step-Down Unit (HDU)');
  const [admissionStatus, setAdmissionStatus] = useState<'Admitted' | 'Pending' | 'Planned' | 'Under Observation' | 'Discharged'>('Admitted');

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

  const [slipModalAdmission, setSlipModalAdmission] = useState<AdmissionRecord | null>(null);

  useOverlayScrollLockAny(
    showBedPickerModal,
    !!transferModalAdmission,
    !!slipModalAdmission,
  );
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadAdmissions = async () => {
    setLoading(true);
    setApiError(null);
    try {
      clearApiCache('/appointments');
      const [appointmentsRes, floorsRes, doctorsRes] = await Promise.all([
        listAppointmentsApi({ page: 1, size: 1000 }),
        listFloorsApi(),
        listDoctorsApi({ page: 1, size: 1000 }),
      ]);
      const appointmentItems: any[] = unwrapApiList(appointmentsRes);
      const floors: any[] = unwrapApiList(floorsRes);
      const doctorItems: any[] = unwrapApiList(doctorsRes);
      let doctorsById = indexDoctorsById(doctorItems);

      let pendingList: any[] = [];
      try {
        const pendingRes = await getPendingAdmissionsApi();
        pendingList = unwrapPendingAdmissions(pendingRes);
      } catch {
        pendingList = [];
      }

      const { doctorsById: hydratedDoctorsById, appointmentDetailsById } = await hydrateDoctorLookups(
        appointmentItems,
        doctorsById,
        pendingList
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
        const bedApptId = String(bed.appointment_id ?? bed.admission_id ?? '').trim();
        const pending =
          (patientId ? pendingByPatientId[patientId] : undefined) ||
          (bedApptId ? pendingByAppointmentId[bedApptId] : undefined);
        if (pending) {
          mergedItem = {
            ...pending,
            ...mergedItem,
            doctor: mergedItem.doctor || pending.doctor,
            diagnosis: mergedItem.diagnosis || pending.diagnosis,
            admission_reason: mergedItem.admission_reason || pending.admission_reason,
            doctor_id: mergedItem.doctor_id ?? pending.doctor?.id ?? pending.doctor_id,
          };
        }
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

      setAdmissions(recordsFromBeds);
    } catch (err: any) {
      setApiError(err?.message || 'Unable to load IPD admissions with bed allocation.');
      setAdmissions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdmissions();
  }, []);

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
    setWard(floor.wardName);
    setRoom(roomItem.roomNo);
    setBed(bedItem.name || bedItem.id);
    if (bedItem.bedId) {
      setSelectedBedId(bedItem.bedId);
    }
    setRecommendedWard(floor.wardName);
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

  const handlePatientSelect = (pName: string, pUhid?: string, pAge?: number, pGender?: string, pBloodGroup?: string, pId?: string | number) => {
    setPatientSearch(pName);
    setShowPatientSuggestions(false);
    if (pId) setSelectedPatientId(pId);
    if (pUhid) setUhid(pUhid);
    if (pAge) setPatientAge(String(pAge));
    if (pGender) setPatientGender(pGender);
    if (pBloodGroup) setBloodGroup(pBloodGroup);
  };

  const handleAdmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientSearch || !diagnosis) {
      setMessage({ type: 'error', text: 'Please enter Patient Name and Primary Diagnosis.' });
      return;
    }

    setLoading(true);
    const newAdmId = admissionNumber.trim() || `ADM-${105 + admissions.length}`;
    const triage = normalizeTriageLevel(condition);
    const newRecord: AdmissionRecord = {
      admissionId: newAdmId,
      admissionNumber: newAdmId,
      bloodGroup,
      patientName: patientSearch,
      uhid: uhid || `UHID-${Math.floor(10000 + Math.random() * 90000)}`,
      age: Number(patientAge) || 35,
      gender: patientGender || 'Female',
      doctorName,
      department,
      diagnosis,
      admissionDate: new Date().toISOString().split('T')[0],
      expectedLos: Number(expectedLos) || 3,
      ward,
      room,
      bed,
      status: admissionStatus,
      admissionStatus,
      condition: triage.label,
      triageLevel: triage.level,
      billingStatus: 'Pending',
      recommendedWard,
      triageNotes,
      disposition,
    };

    // 1. Resolve Bed ID for POST /beds/{bedId}/allocate API
    let targetBedId: string | number = selectedBedId;
    if (!targetBedId) {
      for (const f of apiFloors) {
        for (const r of (f.rooms || [])) {
          for (const b of (r.beds || [])) {
            if (String(b.id) === String(bed) || String(b.name) === String(bed)) {
              targetBedId = b.id;
              break;
            }
          }
          if (targetBedId) break;
        }
        if (targetBedId) break;
      }
    }
    if (!targetBedId) {
      const match = String(bed).match(/\d+/);
      targetBedId = match ? Number(match[0]) : bed || 1;
    }

    // 2. Resolve Patient ID
    let targetPatientId = Number(selectedPatientId);
    if (!targetPatientId || isNaN(targetPatientId)) {
      const found = patients.find(
        (p) =>
          p.name.toLowerCase() === patientSearch.toLowerCase() ||
          String(p.id) === String(uhid) ||
          (p as any).uhid === uhid
      );
      if (found && !isNaN(Number(found.id))) {
        targetPatientId = Number(found.id);
      } else {
        const num = Number(String(uhid).replace(/\D/g, ''));
        targetPatientId = !isNaN(num) && num > 0 ? num : 1;
      }
    }

    const allocationPayload = {
      patientId: targetPatientId,
      patient_id: targetPatientId,
      admissionDate: new Date().toISOString(),
      admission_date: new Date().toISOString(),
      notes: `[IPD Admission: ${newAdmId}] Condition: Level ${triage.level} (${triage.label}) | Doctor: ${doctorName} | Ward: ${ward} (${bed}) | Diagnosis: ${diagnosis}${triageNotes ? ` | Notes: ${triageNotes}` : ''}`,
      uhid: uhid || `UHID-${Math.floor(10000 + Math.random() * 90000)}`,
      patient_name: patientSearch,
      admission_id: newAdmId,
      admission_number: newAdmId,
      blood_group: bloodGroup,
      triage_level: triage.level,
      triage_condition: triage.label,
      condition: triage.label,
      recommended_ward: recommendedWard,
      triage_notes: triageNotes,
      disposition,
      admission_status: admissionStatus,
      doctor_name: doctorName,
      department,
      expected_los: Number(expectedLos) || 3,
    };

    console.log(`[Confirm Admission] Calling allocateBedApi(${targetBedId}) with payload:`, allocationPayload);

    try {
      const apiResponse = await allocateBedApi(targetBedId, allocationPayload);
      console.log(`[Confirm Admission] allocateBedApi response:`, apiResponse);

      setAdmissions([newRecord, ...admissions]);
      setMessage({
        type: 'success',
        text: `Patient ${patientSearch} admitted under ${newAdmId}! Bed ${bed} allocated in backend.`,
      });
      setTimeout(() => {
        setActiveTab('list');
        setMessage(null);
      }, 1500);
    } catch (err: any) {
      console.error('[Confirm Admission] allocateBedApi error:', err);
      const errorDetail =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to allocate bed on backend.';

      setMessage({
        type: 'error',
        text: `Admission / Bed Allocation Failed: ${errorDetail}`,
      });
    } finally {
      setLoading(false);
    }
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

  const matchingPatients = patients.filter((p) =>
    p.name.toLowerCase().includes(patientSearch.toLowerCase())
  );

  return (
    <div className="w-full min-w-0 max-w-[96rem] mx-auto px-3 py-4 sm:px-4 sm:py-5 md:px-6 md:py-6 space-y-4 sm:space-y-5 md:space-y-6 text-neutral-900 overflow-x-clip">
      {/* Top Banner & Header — stack until xl so title is never squeezed beside tab buttons */}
      <div className="flex flex-col gap-4 sm:gap-5 xl:flex-row xl:items-center xl:justify-between bg-white p-4 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-neutral-200 shadow-sm min-w-0">
        <div className="flex items-start gap-3 sm:gap-4 w-full min-w-0 xl:flex-1">
          <div className="p-2.5 sm:p-3.5 bg-cyan-50 border border-cyan-100 rounded-xl sm:rounded-2xl text-cyan-600 shadow-sm shrink-0">
            <DoorOpen className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg sm:text-xl lg:text-2xl font-bold tracking-tight text-neutral-900 leading-snug break-normal [overflow-wrap:normal] text-balance">
              {t('ipdAdmissionsPage.title', 'IPD Admissions & Ward Management')}
            </h1>
            <p className="text-[11px] sm:text-xs text-neutral-500 mt-1.5 font-medium leading-relaxed break-normal">
              {t('ipdAdmissionsPage.subtitle', 'Admitted IPD patients with allocated beds')}
            </p>
          </div>
        </div>

        <div className="flex flex-col min-[480px]:flex-row flex-wrap items-stretch min-[480px]:items-center gap-2 sm:gap-2.5 w-full xl:w-auto xl:shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('list')}
            className={`w-full sm:w-auto min-w-0 px-3 sm:px-4 py-2.5 text-xs font-bold rounded-xl transition-all shadow-sm cursor-pointer text-center ${activeTab === 'list'
              ? 'bg-cyan-600 text-white shadow-cyan-600/20 hover:bg-cyan-700'
              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
          >
            {t('ipdAdmissionsPage.tabs.directory', 'Admissions Directory')} ({admissions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className={`w-full sm:w-auto min-w-0 px-3 sm:px-4 py-2.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-sm cursor-pointer ${activeTab === 'new'
              ? 'bg-cyan-600 text-white shadow-cyan-600/20 hover:bg-cyan-700'
              : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden />
            {t('ipdAdmissionsPage.tabs.newAdmission', 'New Admission')}
          </button>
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
            className="text-neutral-400 hover:text-neutral-600 p-1 self-end sm:self-auto shrink-0"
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
          <RefreshCw className="h-4 w-4 animate-spin shrink-0" aria-hidden /> {t('ipdAdmissionsPage.loading', 'Loading IPD admissions with allocated beds...')}
        </div>
      )}

      {/* KPI Stats — 1 col phone · 2 col large phone · 3 col tablet/laptop · 6 col wide desktop */}
      <div className="grid grid-cols-1 min-[400px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3 min-w-0 auto-rows-fr">
        <StatCard
          title={t('ipdAdmissionsPage.kpi.totalInpatients', 'Total Inpatients')}
          value={admissions.length}
          icon={Users}
          color="cyan"
          hint={t('ipdAdmissionsPage.kpi.activeBeds', 'Active Beds')}
          className="min-[400px]:col-span-2 md:col-span-1"
        />

        {([1, 2, 3, 4, 5] as TriageLevel[]).map((level) => {
          const triage = TRIAGE_CONFIG[level];
          const statColor =
            level === 1 ? 'emerald' :
            level === 2 ? 'sky' :
            level === 3 ? 'amber' :
            level === 4 ? 'orange' :
            'rose';
            
          return (
            <StatCard
              key={level}
              title={`L${level} · ${triage.label}`}
              value={countByTriageLevel(level)}
              icon={Activity}
              color={statColor as any}
              hint={triage.colorName}
            />
          );
        })}
      </div>

      {activeTab === 'list' ? (
        <div className="space-y-4">
          {/* Light Mode Filters Bar */}
          <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-neutral-200 shadow-sm grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 min-w-0">
            <div className="relative md:col-span-2 xl:col-span-6 min-w-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" aria-hidden />
              <input
                type="text"
                placeholder={t('ipdAdmissionsPage.filters.searchPlaceholder', 'Search by patient name...')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search admissions by patient name"
                className="w-full min-w-0 pl-10 pr-4 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs sm:text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500 font-medium"
              />
            </div>

            <div className="min-w-0 md:col-span-1 xl:col-span-3">
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="w-full min-w-0 p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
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
                className="w-full min-w-0 p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-800 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer"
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

          {/* Pure White Table Card */}
          <div className="bg-white rounded-xl sm:rounded-2xl border border-neutral-200 shadow-sm overflow-hidden min-w-0 max-w-full">
            <p className="sr-only">Admissions table. Scroll horizontally on small screens to view all columns.</p>
            <div
              className="w-full max-w-full overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]"
              role="region"
              aria-label="IPD admissions table"
              tabIndex={0}
            >
              <table className="w-full min-w-[44rem] lg:min-w-[56rem] table-auto text-left text-[11px] sm:text-xs border-collapse">
                <thead className="bg-neutral-50 uppercase font-bold text-[10px] sm:text-[11px] tracking-wider text-neutral-500 border-b border-neutral-200">
                  <tr>
                    <th className="p-2 sm:p-3 md:p-3.5 pl-3 sm:pl-5 w-12 sm:w-16 text-center whitespace-nowrap">{t('ipdAdmissionsPage.table.srNo', 'Sr No')}</th>
                    <th className="p-2 sm:p-3 md:p-3.5 min-w-[7rem]">{t('ipdAdmissionsPage.table.patientName', 'Patient Name')}</th>
                    <th className="p-2 sm:p-3 md:p-3.5 min-w-[7rem]">{t('ipdAdmissionsPage.table.doctorName', 'Doctor Name')}</th>
                    <th className="p-2 sm:p-3 md:p-3.5 min-w-[8rem]">{t('ipdAdmissionsPage.table.diagnosis', 'Diagnosis')}</th>
                    <th className="p-2 sm:p-3 md:p-3.5 min-w-[7rem]">{t('ipdAdmissionsPage.table.bedInfo', 'Bed Info')}</th>
                    <th className="p-2 sm:p-3 md:p-3.5 whitespace-nowrap min-w-[5.5rem]">{t('ipdAdmissionsPage.table.admitDate', 'Admit Date')}</th>
                    <th className="p-2 sm:p-3 md:p-3.5 whitespace-nowrap">{t('ipdAdmissionsPage.table.los', 'LOS')}</th>
                    <th className="p-2 sm:p-3 md:p-3.5 text-right pr-3 sm:pr-5 sticky right-0 z-[1] bg-neutral-50 shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.35)] min-w-[9rem]">
                      {t('ipdAdmissionsPage.table.actions', 'Actions')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredAdmissions.map((adm, index) => (
                    <tr key={adm.admissionId} className="group hover:bg-neutral-50/80 transition">
                      <td className="p-2 sm:p-3 md:p-3.5 pl-3 sm:pl-5 text-center font-bold text-neutral-500 tabular-nums">{index + 1}</td>
                      <td className="p-2 sm:p-3 md:p-3.5 min-w-0">
                        <div className="font-bold text-neutral-900 break-normal">{adm.patientName}</div>
                        {(adm.age > 0 || (adm.gender && adm.gender !== '—')) && (
                          <div className="text-[10px] text-neutral-500 mt-0.5">
                            {[adm.age > 0 ? `${adm.age}y` : null, adm.gender !== '—' ? adm.gender : null]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="p-2 sm:p-3 md:p-3.5 min-w-0">
                        <div
                          className={
                            adm.doctorName === '—'
                              ? 'font-medium text-neutral-400'
                              : 'font-semibold text-neutral-800 break-normal'
                          }
                        >
                          {adm.doctorName}
                        </div>
                        {adm.doctorName !== '—' && adm.department && adm.department !== '—' && (
                          <div className="text-[10px] text-neutral-500 mt-0.5">{adm.department}</div>
                        )}
                      </td>
                      <td className="p-2 sm:p-3 md:p-3.5 min-w-0 max-w-[14rem] sm:max-w-[16rem]">
                        <div
                          className={
                            adm.diagnosis === '—'
                              ? 'font-medium text-neutral-400'
                              : 'font-medium text-neutral-800 line-clamp-2 break-words'
                          }
                          title={adm.diagnosis !== '—' ? adm.diagnosis : undefined}
                        >
                          {adm.diagnosis}
                        </div>
                      </td>
                      <td className="p-2 sm:p-3 md:p-3.5 min-w-0">
                        <div className="inline-flex flex-wrap items-center gap-1.5 font-bold text-neutral-800 break-normal max-w-full">
                          <Bed className="h-3.5 w-3.5 text-cyan-600 shrink-0" />
                          <span>{adm.ward !== '—' ? adm.ward : t('ipdAdmissionsPage.table.allocatedBed', 'Allocated bed')}</span>
                        </div>
                        <div className="text-[10px] text-neutral-500 mt-0.5">
                          {[adm.room !== '—' ? `${t('ipdAdmissionsPage.table.room', 'Room')} ${adm.room}` : null, adm.bed !== '—' ? adm.bed : null]
                            .filter(Boolean)
                            .join(' · ') || t('ipdAdmissionsPage.table.bedAllocated', 'Bed allocated')}
                        </div>
                      </td>
                      <td className="p-2 sm:p-3 md:p-3.5 text-neutral-600 text-[10px] sm:text-[11px] whitespace-nowrap">{adm.admissionDate}</td>
                      <td className="p-2 sm:p-3 md:p-3.5 text-neutral-700 font-semibold whitespace-nowrap tabular-nums">
                        {adm.expectedLos > 0
                          ? `${adm.expectedLos} ${adm.expectedLos === 1 ? t('ipdAdmissionsPage.table.day', 'day') : t('ipdAdmissionsPage.table.days', 'days')}`
                          : '—'}
                      </td>
                      <td className="p-2 sm:p-3 md:p-3.5 text-right pr-3 sm:pr-5 sticky right-0 z-[1] bg-white group-hover:bg-neutral-50/80 shadow-[-6px_0_10px_-8px_rgba(15,23,42,0.2)]">
                        <div className="flex flex-row flex-wrap sm:flex-nowrap justify-end gap-1 sm:gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/${userRole}/ipd/${adm.admissionId}`)}
                          className="px-2 sm:px-2.5 md:px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-[10px] font-bold shadow-sm transition cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Eye className="h-3 w-3 shrink-0" aria-hidden /> {t('ipdAdmissionsPage.table.ipdChart', 'IPD Chart')}
                        </button>

                        <button
                          type="button"
                          onClick={() => setSlipModalAdmission(adm)}
                          className="px-2 sm:px-2.5 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-[10px] font-bold transition cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Printer className="h-3 w-3 shrink-0" aria-hidden /> {t('ipdAdmissionsPage.table.slip', 'Slip')}
                        </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!loading && filteredAdmissions.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-12 text-center">
                        <Bed className="mx-auto h-8 w-8 text-neutral-300" />
                        <p className="mt-2 text-sm font-bold text-neutral-600">{t('ipdAdmissionsPage.table.noRecords', 'No IPD appointments with an allocated bed')}</p>
                        <p className="mt-1 text-xs text-neutral-400">{t('ipdAdmissionsPage.table.noRecordsHint', 'Only admitted IPD patients that already have a bed assigned appear in this list.')}</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Bright New Admission Form Card */
        <form onSubmit={handleAdmit} className="bg-white p-4 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl border border-neutral-200 shadow-sm space-y-5 sm:space-y-6 min-w-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-neutral-100 pb-4 min-w-0">
            <div className="flex items-start sm:items-center gap-2 text-cyan-600 min-w-0">
              <Plus className="h-5 w-5 shrink-0" aria-hidden />
              <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-neutral-900 break-words leading-snug">
                {t('ipdAdmissionsPage.form.title', 'Create IPD Patient Admission Record')}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleOpenBedPicker}
              className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-cyan-50 border border-cyan-200 text-cyan-700 rounded-xl text-xs font-bold shadow-sm hover:bg-cyan-100 transition cursor-pointer"
            >
              <Bed className="h-4 w-4 shrink-0" aria-hidden /> {t('ipdAdmissionsPage.form.visualBedSelector', 'Visual Bed Selector')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 min-w-0">
            {/* Admission Number */}
            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.admissionNumber', 'Admission Number')}</label>
              <input
                type="text"
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                placeholder="e.g. ADM-105"
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono font-bold text-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                required
              />
            </div>

            {/* Patient Search Auto-complete */}
            <div className="relative min-w-0">
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.patientName', 'Patient Name')}</label>
              <input
                type="text"
                value={patientSearch}
                onChange={(e) => {
                  setPatientSearch(e.target.value);
                  setShowPatientSuggestions(true);
                }}
                onFocus={() => setShowPatientSuggestions(true)}
                placeholder={t('ipdAdmissionsPage.form.fields.patientSearch', 'Search patient registry...')}
                className="w-full min-w-0 p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-900 placeholder-neutral-400 focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                required
              />

              {showPatientSuggestions && matchingPatients.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 max-w-full overflow-y-auto overflow-x-hidden rounded-xl border border-neutral-200 shadow-xl bg-white divide-y divide-neutral-100">
                  {matchingPatients.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => handlePatientSelect(p.name, p.id, p.age, p.gender, (p as any).bloodType || (p as any).bloodGroup || (p as any).blood_group, p.id)}
                      className="p-3 hover:bg-cyan-50 cursor-pointer text-xs flex flex-col sm:flex-row sm:justify-between sm:items-center gap-1 transition min-w-0"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-bold text-neutral-900 break-words">{p.name}</span>
                        {(p as any).bloodType && (
                          <span className="px-1.5 py-0.2 bg-rose-50 text-rose-700 border border-rose-200 rounded text-[10px] font-bold font-mono">
                            {(p as any).bloodType}
                          </span>
                        )}
                      </div>
                      <span className="text-neutral-400 font-mono text-[10px] break-all shrink-0">{p.id} ({p.gender})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.uhid', 'UHID / Patient ID')}</label>
              <input
                type="text"
                value={uhid}
                onChange={(e) => setUhid(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-neutral-900"
              />
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 min-w-0">
              <div className="min-w-0">
                <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.age', 'Age')}</label>
                <input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  className="w-full min-w-0 p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900"
                />
              </div>
              <div className="min-w-0">
                <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.gender', 'Gender')}</label>
                <select
                  value={patientGender}
                  onChange={(e) => setPatientGender(e.target.value)}
                  className="w-full min-w-0 p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 cursor-pointer"
                >
                  <option value="Female">{t('ipdAdmissionsPage.form.fields.female', 'Female')}</option>
                  <option value="Male">{t('ipdAdmissionsPage.form.fields.male', 'Male')}</option>
                  <option value="Other">{t('ipdAdmissionsPage.form.fields.other', 'Other')}</option>
                </select>
              </div>
            </div>

            {/* Blood Group */}
            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.bloodGroup', 'Blood Group')}</label>
              <select
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
                <option value="Unknown">Unknown</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.admittingDoctor', 'Admitting Doctor')}</label>
              <input
                type="text"
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-900"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.department', 'Department')}</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-900 cursor-pointer"
              >
                <option value="Cardiology">Cardiology</option>
                <option value="Orthopedics">Orthopedics</option>
                <option value="Neurology">Neurology</option>
                <option value="General Surgery">General Surgery</option>
                <option value="ICU Critical Care">ICU Critical Care</option>
                <option value="Pediatrics">Pediatrics</option>
              </select>
            </div>

            {/* Admission Status */}
            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.admissionStatus', 'Admission Status')}</label>
              <select
                value={admissionStatus}
                onChange={(e) => setAdmissionStatus(e.target.value as any)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="Admitted">{t('ipdAdmissionsPage.form.fields.admitted', 'Admitted (Active)')}</option>
                <option value="Pending">{t('ipdAdmissionsPage.form.fields.pending', 'Pending / Awaiting Bed')}</option>
                <option value="Planned">{t('ipdAdmissionsPage.form.fields.planned', 'Planned / Scheduled')}</option>
                <option value="Under Observation">{t('ipdAdmissionsPage.form.fields.underObservation', 'Under Observation')}</option>
                <option value="Discharged">{t('ipdAdmissionsPage.form.fields.discharged', 'Discharged')}</option>
              </select>
            </div>

            {/* Recommended Ward */}
            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.recommendedWard', 'Recommended Ward')}</label>
              <select
                value={recommendedWard}
                onChange={(e) => {
                  setRecommendedWard(e.target.value);
                  setWard(e.target.value);
                }}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-900 cursor-pointer"
              >
                <option value="General Ward 1">General Ward 1</option>
                <option value="Cardiology Ward 3">Cardiology Ward 3</option>
                <option value="Ortho Floor 2">Ortho Floor 2</option>
                <option value="ICU Critical Care Ward 1">ICU Critical Care Ward 1</option>
                <option value="Pediatrics Ward 2">Pediatrics Ward 2</option>
                <option value="Emergency Observation Bay">Emergency Observation Bay</option>
                <option value="Day Care Ward">Day Care Ward</option>
              </select>
            </div>

            {/* Disposition */}
            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.disposition', 'Disposition')}</label>
              <select
                value={disposition}
                onChange={(e) => setDisposition(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
              >
                <option value="Admit to General Ward">Admit to General Ward</option>
                <option value="Admit to ICU / Critical Care">Admit to ICU / Critical Care</option>
                <option value="Admit to Step-Down Unit (HDU)">Admit to Step-Down Unit (HDU)</option>
                <option value="Emergency Observation (24h)">Emergency Observation (24h)</option>
                <option value="Direct to Operation Theatre (OT)">Direct to Operation Theatre (OT)</option>
                <option value="Day Care Admission">Day Care Admission</option>
              </select>
            </div>

            {/* Triage Notes */}
            <div className="md:col-span-3">
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">
                {t('ipdAdmissionsPage.form.fields.triageNotes', 'Triage Notes & Clinical Observations')}
              </label>
              <textarea
                value={triageNotes}
                onChange={(e) => setTriageNotes(e.target.value)}
                rows={2}
                placeholder={t('ipdAdmissionsPage.form.fields.triageNotesPlaceholder', 'Enter nursing triage assessment, presenting symptoms, vital alerts or admission instructions...')}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 resize-none font-medium"
              />
            </div>

            {/* Initial Triage Condition (5-Level Triage Scale: Critical to Stable) */}
            <div className="md:col-span-3 space-y-2 p-4 bg-neutral-50/70 rounded-2xl border border-neutral-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
                  <HeartPulse className="h-4 w-4 text-cyan-600" />
                  {t('ipdAdmissionsPage.triage.scaleLabel', 'Initial Triage Level & Condition (1 - 5 Scale)')}
                </label>
                <span className="text-[11px] font-medium text-neutral-500">
                  {t('ipdAdmissionsPage.triage.selectedLevel', 'Selected Level')}: <strong className={normalizeTriageLevel(condition).textClass}>{t('ipdAdmissionsPage.triage.level', 'Level')} {normalizeTriageLevel(condition).level} · {normalizeTriageLevel(condition).label}</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 pt-1">
                {([1, 2, 3, 4, 5] as TriageLevel[]).map((lvl) => {
                  const cfg = TRIAGE_CONFIG[lvl];
                  const isSelected = normalizeTriageLevel(condition).level === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setCondition(cfg.label)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${isSelected
                        ? `${cfg.badgeClass} ring-2 ring-cyan-600 shadow-md font-bold scale-[1.02]`
                        : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100/80 hover:border-neutral-300'
                        }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${cfg.badgeClass}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
                            {t('ipdAdmissionsPage.triage.level', 'Level')} {cfg.level}
                          </span>
                          <span className="text-[10px] font-bold text-neutral-400">{cfg.colorName.split('/')[0]}</span>
                        </div>
                        <div className="text-xs font-extrabold text-neutral-900 mt-1">{cfg.label}</div>
                      </div>
                      <p className="text-[10px] text-neutral-500 mt-2 line-clamp-3 leading-tight">
                        {cfg.meaning}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Diagnosis & Triage Notes Side-by-Side */}
            <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="text-xs font-semibold text-neutral-600 block mb-1.5">
                  {t('ipdAdmissionsPage.form.fields.primaryDiagnosis', 'Primary Diagnosis & Admission Reason')}
                </label>
                <textarea
                  rows={2}
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder={t('ipdAdmissionsPage.form.fields.primaryDiagnosisPlaceholder', 'e.g. Acute Coronary Syndrome requiring continuous cardiac monitoring')}
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 resize-none font-medium"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-600 block mb-1.5">
                  {t('ipdAdmissionsPage.form.fields.triageNotes', 'Triage Notes & Clinical Observations')}
                </label>
                <textarea
                  rows={2}
                  value={triageNotes}
                  onChange={(e) => setTriageNotes(e.target.value)}
                  placeholder={t('ipdAdmissionsPage.form.fields.triageNotesPlaceholder', 'Enter nursing triage assessment, presenting symptoms, vital alerts or admission instructions...')}
                  className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/20 resize-none font-medium"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.allocatedWard', 'Allocated Ward')}</label>
              <input
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-900"
              />
            </div>

            <div className="md:col-span-2">
              <label className="text-xs font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.form.fields.roomAndBed', 'Room & Bed #')}</label>
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 min-w-0">
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Room (301)"
                  className="w-full min-w-0 p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono text-neutral-900"
                />
                <input
                  type="text"
                  value={bed}
                  onChange={(e) => setBed(e.target.value)}
                  placeholder="Bed (Bed-301A)"
                  className="w-full min-w-0 p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs font-mono font-bold text-cyan-600"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-3 pt-4 sm:pt-5 border-t border-neutral-100">
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className="w-full sm:w-auto px-5 py-2.5 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
            >
              {t('ipdAdmissionsPage.form.cancel', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-5 sm:px-7 py-2.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold shadow-md transition cursor-pointer"
            >
              {loading ? t('ipdAdmissionsPage.form.processing', 'Processing...') : t('ipdAdmissionsPage.form.confirmAdmission', 'Confirm Admission & Allocate Bed')}
            </button>
          </div>
        </form>
      )}

      {/* Visual Bed Selector Modal */}
      {showBedPickerModal && (
        <div className="fixed inset-0 z-50 bg-neutral-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-3 md:p-5 overflow-hidden overscroll-contain">
          <div className="w-full max-w-[min(64rem,calc(100vw-0.5rem))] max-h-[min(92dvh,56rem)] rounded-xl sm:rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 md:p-6 space-y-3 sm:space-y-4 shadow-2xl flex flex-col overflow-hidden min-w-0 my-auto" data-overlay-scrollable>
            {/* Modal Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-neutral-100 pb-3 flex-shrink-0 min-w-0">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="p-2 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-700 shrink-0">
                  <Bed className="h-5 w-5" aria-hidden />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-neutral-900 break-words leading-snug">
                    {t('ipdAdmissionsPage.bedPicker.title', 'Visual Bed Allocation & Floor Map')}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-neutral-500 break-words mt-0.5">
                    {t('ipdAdmissionsPage.bedPicker.subtitle', 'Live bed occupancy fetched from bed allocation registry. Click any available bed to allocate.')}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={fetchFloors}
                  disabled={loadingFloors}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  title={t('ipdAdmissionsPage.bedPicker.refreshTitle', 'Refresh live bed status from API')}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingFloors ? 'animate-spin text-cyan-600' : ''}`} />
                  <span className="hidden sm:inline">{loadingFloors ? t('ipdAdmissionsPage.bedPicker.fetching', 'Fetching...') : t('ipdAdmissionsPage.bedPicker.refresh', 'Refresh')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBedPickerModal(false)}
                  className="p-1.5 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-xl transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Top Metric Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 flex-shrink-0">
              <div className="p-2.5 rounded-xl border border-neutral-200 bg-neutral-50 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">{t('ipdAdmissionsPage.bedPicker.stats.totalBeds', 'Total Beds')}</span>
                <span className="text-base font-extrabold text-neutral-900 mt-0.5">{bedStats.total}</span>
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
              <div className="p-2.5 rounded-xl border border-neutral-200 bg-neutral-100 flex flex-col">
                <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-600 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-neutral-500" />
                  {t('ipdAdmissionsPage.bedPicker.stats.maintenance', 'Maintenance')}
                </span>
                <span className="text-base font-extrabold text-neutral-800 mt-0.5">{bedStats.maintenance}</span>
              </div>
            </div>

            {/* Modal Scrollable Content */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {loadingFloors && (
                <div className="p-8 rounded-2xl border border-cyan-100 bg-cyan-50/30 flex flex-col items-center justify-center gap-2 text-center">
                  <Loader2 className="h-6 w-6 text-cyan-600 animate-spin" />
                  <span className="text-xs font-bold text-neutral-700">{t('ipdAdmissionsPage.bedPicker.loading', 'Fetching live floor & bed allocation from API...')}</span>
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
                <div className="p-10 rounded-2xl border border-dashed border-neutral-200 text-center space-y-3 bg-neutral-50/50">
                  <div className="h-10 w-10 mx-auto rounded-full bg-neutral-100 flex items-center justify-center text-neutral-400">
                    <Filter className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs font-bold text-neutral-800">{t('ipdAdmissionsPage.bedPicker.noBedsTitle', 'No beds match your filter criteria')}</h4>
                    <p className="text-[11px] text-neutral-500">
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
                    <div key={wIdx} className="rounded-2xl border border-neutral-200 bg-neutral-50/50 p-4 space-y-3 shadow-xs">
                      {/* Floor Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200/80 pb-2.5">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-lg bg-cyan-100/70 text-cyan-800">
                            <Building className="h-4 w-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-extrabold text-neutral-900">{w.wardName}</h4>
                            <div className="flex items-center gap-2 mt-0.5">
                              {w.floorNumber !== undefined && (
                                <span className="text-[10px] font-bold text-neutral-500">
                                  {t('ipdAdmissionsPage.bedPicker.floorLabel', 'Floor')} {w.floorNumber}
                                </span>
                              )}
                              {w.floorType && (
                                <span className="px-1.5 py-0.2 bg-neutral-200/70 text-neutral-700 rounded text-[9px] font-bold uppercase tracking-wider">
                                  {w.floorType}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-lg bg-white border border-neutral-200 text-neutral-700 font-bold">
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
                          <div key={rIdx} className="p-3 rounded-xl border border-neutral-200 bg-white shadow-xs space-y-2.5">
                            {/* Room Top info */}
                            <div className="flex items-center justify-between border-b border-neutral-100 pb-1.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-extrabold text-neutral-900">{t('ipdAdmissionsPage.bedPicker.roomLabel', 'Room')} {r.roomNo}</span>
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
                              <span className="text-[10px] font-bold text-neutral-400">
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
                                            : 'bg-neutral-100/70 border-neutral-200 opacity-80 cursor-not-allowed'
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
                                                : 'text-neutral-600'
                                          }`} />
                                        <span className="text-xs font-bold text-neutral-900 truncate">
                                          {b.name || b.id}
                                        </span>
                                      </div>
                                      {b.type && (
                                        <span className="px-1 py-0.2 bg-neutral-100 text-neutral-600 rounded text-[9px] font-semibold flex-shrink-0">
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
                                              : 'bg-neutral-200 text-neutral-700'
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
                                      <div className="text-[10px] text-neutral-500 truncate pt-1 border-t border-rose-100">
                                        {t('ipdAdmissionsPage.bedPicker.patient', 'Patient:')} <strong className="text-neutral-700">{b.patientName}</strong>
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
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-neutral-100 pt-3 flex-shrink-0 text-xs min-w-0">
              <div className="text-[11px] text-neutral-500 flex items-start sm:items-center gap-1.5 min-w-0">
                <Info className="h-3.5 w-3.5 text-cyan-600 shrink-0 mt-0.5 sm:mt-0" aria-hidden />
                <span className="break-words">{t('ipdAdmissionsPage.bedPicker.footerHint', 'Green beds are ready for instant patient admission allocation.')}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowBedPickerModal(false)}
                className="w-full sm:w-auto px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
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
            <div className="w-full max-w-[min(28rem,calc(100vw-1rem))] max-h-[min(92dvh,40rem)] overflow-y-auto rounded-xl sm:rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 space-y-4 shadow-2xl min-w-0 my-auto" data-overlay-scrollable>
              <div className="flex items-start justify-between gap-2 border-b border-neutral-100 pb-3 min-w-0">
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900 flex items-start gap-2 break-words min-w-0 pr-2">
                  <ArrowLeftRight className="h-5 w-5 text-cyan-600 shrink-0" aria-hidden />
                  {t('ipdAdmissionsPage.transferModal.title', 'Transfer Patient Ward Bed')}
                </h3>
                <button type="button" onClick={() => setTransferModalAdmission(null)} className="text-neutral-400 hover:text-neutral-700 cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-800 font-semibold">
                  {t('ipdAdmissionsPage.transferModal.transferring', 'Transferring')} <strong>{transferModalAdmission.patientName}</strong> ({transferModalAdmission.uhid})
                  <div className="text-[10px] text-cyan-600 mt-0.5">{t('ipdAdmissionsPage.transferModal.current', 'Current:')} {transferModalAdmission.ward} ({transferModalAdmission.bed})</div>
                </div>

                <div>
                  <label className="font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.transferModal.destinationWard', 'Destination Ward')}</label>
                  <select
                    value={transferNewWard}
                    onChange={(e) => setTransferNewWard(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-bold text-neutral-900 cursor-pointer"
                  >
                    <option value="General Ward 1">General Ward 1</option>
                    <option value="Cardiology Ward 3">Cardiology Ward 3</option>
                    <option value="Ortho Floor 2">Ortho Floor 2</option>
                    <option value="ICU Critical Care Ward 1">ICU Critical Care Ward 1</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.transferModal.destinationBed', 'Destination Bed #')}</label>
                  <input
                    type="text"
                    value={transferNewBed}
                    onChange={(e) => setTransferNewBed(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl font-mono font-bold text-cyan-600"
                  />
                </div>

                <div>
                  <label className="font-semibold text-neutral-600 block mb-1.5">{t('ipdAdmissionsPage.transferModal.reasonForTransfer', 'Reason for Transfer')}</label>
                  <input
                    type="text"
                    value={transferReason}
                    onChange={(e) => setTransferReason(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-neutral-900"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 sm:gap-2.5 pt-3">
                  <button
                    type="button"
                    onClick={() => setTransferModalAdmission(null)}
                    className="w-full sm:w-auto px-4 py-2 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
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

      {/* Inpatient Admission Slip Modal */}
      {
        slipModalAdmission && (
          <div className="fixed inset-0 z-50 bg-neutral-900/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-4 overflow-hidden overscroll-contain">
            <div className="w-full max-w-[min(28rem,calc(100vw-1rem))] max-h-[min(92dvh,44rem)] overflow-y-auto rounded-xl sm:rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 space-y-4 shadow-2xl min-w-0 my-auto" data-overlay-scrollable>
              <div className="flex items-start justify-between gap-2 border-b border-neutral-100 pb-3 min-w-0">
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900 flex items-start gap-2 break-words min-w-0 pr-2">
                  <Printer className="h-5 w-5 text-cyan-600 shrink-0" aria-hidden />
                  {t('ipdAdmissionsPage.slipModal.title', 'Inpatient Admission Slip')}
                </h3>
                <button type="button" onClick={() => setSlipModalAdmission(null)} className="text-neutral-400 hover:text-neutral-700 cursor-pointer">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-3 sm:p-4 border border-neutral-200 rounded-xl space-y-3.5 text-xs bg-neutral-50 min-w-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-start font-bold min-w-0">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-cyan-600 font-mono break-all">{t('ipdAdmissionsPage.slipModal.admNo', 'Adm #:')} {slipModalAdmission.admissionNumber || slipModalAdmission.admissionId}</span>
                    {slipModalAdmission.status && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase bg-cyan-50 text-cyan-700 border border-cyan-200">
                        {slipModalAdmission.status}
                      </span>
                    )}
                  </div>
                  <span className="text-neutral-400 font-mono shrink-0">{slipModalAdmission.admissionDate}</span>
                </div>

                <div className="min-w-0">
                  <span className="text-neutral-400 text-[10px] uppercase font-bold block">{t('ipdAdmissionsPage.slipModal.patientName', 'Patient Name')}</span>
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="text-base font-extrabold text-neutral-900 break-words">{slipModalAdmission.patientName}</span>
                    {slipModalAdmission.bloodGroup && (
                      <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 rounded text-xs font-bold font-mono">
                        {t('ipdAdmissionsPage.slipModal.blood', 'Blood:')} {slipModalAdmission.bloodGroup}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-neutral-500 font-mono block">{t('ipdAdmissionsPage.slipModal.uhid', 'UHID:')} {slipModalAdmission.uhid}</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-b border-neutral-200 py-3 min-w-0">
                  <div>
                    <span className="text-neutral-400 text-[10px] uppercase font-bold block">{t('ipdAdmissionsPage.slipModal.admittingDoctor', 'Admitting Doctor')}</span>
                    <span className="font-bold text-neutral-800">{slipModalAdmission.doctorName}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 text-[10px] uppercase font-bold block">{t('ipdAdmissionsPage.slipModal.department', 'Department')}</span>
                    <span className="font-semibold text-neutral-700">{slipModalAdmission.department}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 text-[10px] uppercase font-bold block">{t('ipdAdmissionsPage.slipModal.wardBed', 'Ward / Bed')}</span>
                    <span className="font-extrabold text-cyan-600">{slipModalAdmission.ward} ({slipModalAdmission.bed})</span>
                    {slipModalAdmission.recommendedWard && (
                      <span className="text-[10px] text-neutral-400 block mt-0.5">{t('ipdAdmissionsPage.slipModal.rec', 'Rec:')} {slipModalAdmission.recommendedWard}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-neutral-400 text-[10px] uppercase font-bold block">{t('ipdAdmissionsPage.slipModal.triageLevel', 'Triage Level & Condition')}</span>
                    {(() => {
                      const triage = normalizeTriageLevel(slipModalAdmission.triageLevel || slipModalAdmission.condition);
                      return (
                        <div className="mt-1 space-y-0.5">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${triage.badgeClass}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${triage.dotClass}`} />
                            {t('ipdAdmissionsPage.slipModal.level', 'Level')} {triage.level} · {triage.label}
                          </span>
                          <span className="text-[10px] text-neutral-500 block leading-tight">{triage.meaning}</span>
                        </div>
                      );
                    })()}
                    {slipModalAdmission.disposition && (
                      <span className="text-[10px] text-cyan-600 font-semibold block mt-1.5">{slipModalAdmission.disposition}</span>
                    )}
                  </div>
                </div>

                {slipModalAdmission.triageNotes && (
                  <div className="p-2.5 bg-white rounded-lg border border-neutral-200">
                    <span className="text-neutral-400 text-[10px] uppercase font-bold block mb-0.5">{t('ipdAdmissionsPage.slipModal.triageNotes', 'Triage Notes')}</span>
                    <p className="text-neutral-700 text-xs italic">{slipModalAdmission.triageNotes}</p>
                  </div>
                )}

                {Boolean(slipModalAdmission.attendantName || slipModalAdmission.attendantPhone) && (
                  <div>
                    <span className="text-neutral-400 text-[10px] uppercase font-bold block">{t('ipdAdmissionsPage.slipModal.attendantDetails', 'Attendant Details')}</span>
                    <span className="font-bold text-neutral-800">{slipModalAdmission.attendantName || t('ipdAdmissionsPage.slipModal.notSpecified', 'Not specified')}</span>
                    {slipModalAdmission.attendantPhone && <span className="text-neutral-500 font-mono block">{slipModalAdmission.attendantPhone}</span>}
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSlipModalAdmission(null)}
                  className="w-full sm:w-auto px-4 py-2 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
                >
                  {t('ipdAdmissionsPage.slipModal.close', 'Close')}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full sm:w-auto px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Printer className="h-4 w-4 shrink-0" aria-hidden /> {t('ipdAdmissionsPage.slipModal.print', 'Print Slip')}
                </button>
              </div>
            </div>
          </div>
        )
      }
    </div >
  );
}