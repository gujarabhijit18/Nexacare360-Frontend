import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bed, Layers, Home, Search, Filter, Download, Plus, Edit2, Trash2,
  ChevronDown, ChevronRight, CheckCircle2, AlertTriangle, Wrench,
  Info, UserPlus, UserMinus, Move, X, Hospital,
  TrendingUp, Activity, BadgeCheck, Clock, Loader2, IndianRupee
} from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend
} from 'recharts';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';
import {
  getPendingAdmissionsApi,
  listPatientsApi,
  getApiErrorMessage,
  clearApiCache,
  listFloorsApi,
  createFloorApi,
  updateFloorApi,
  deleteFloorApi,
  createRoomApi,
  updateRoomApi,
  deleteRoomApi,
  createBedApi,
  updateBedApi,
  deleteBedApi,
  allocateBedApi,
  transferBedApi,
  releaseBedApi,
  listBedActivityLogsApi,
  getBedAnalyticsSummaryApi,
  getBedIcuAnalyticsApi,
  exportBedAllocationApi,
  listRoomTariffsApi,
  getApiAccessToken,
  getFloorApi,
  getBedApi,
  getPatientByIdApi,
} from '@/api/api';
import type {
  BedApiFloor,
  BedApiRoom,
  BedApiBed,
  BedActivityLogApi,
  BedAnalyticsSummary,
  BedIcuAnalytics,
  Patient as ApiPatient,
  PendingAdmission,
} from '@/api/api';
import { AppTheme } from '@/theme/AppTheme';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { useApp } from '@/context/AppContext';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { BentoGrid, BentoCell } from '@/components/cards/BentoGrid';
import { StatCard } from '@/components/cards/StatCard';
import { AddDeviceModal } from '@/components/bed-allocation/AddDeviceModal';
import { BedDeviceInfo } from '@/components/bed-allocation/BedDeviceInfo';
import { ExpandableText } from '@/components/ui/expandable-text';
import { useIcuDeviceMap } from '@/hooks/useIcuDevices';
import type { BedDeviceContext, IcuDevice } from '@/types/icuDevice';
import { Typography, PageTitleBlock } from '@/components/ui/typography';

// --- DATA TYPES & INTERFACES ---
export interface PatientInfo {
  id: string;
  name: string;
  age: number;
  disease: string;
  admissionDate?: string;
  notes?: string;
}

export type BedStatus = 'Available' | 'Occupied' | 'Reserved' | 'Cleaning' | 'Maintenance';
export type BedType = 'General' | 'ICU' | 'Ventilator' | 'Deluxe' | 'Emergency' | 'Private' | 'Semi-Private';
export type RoomType = 'General' | 'General Ward' | 'ICU' | 'Emergency' | 'Deluxe' | 'Private' | 'Semi-Private' | 'Special' | string;

export interface Bed {
  id: string;
  name: string;
  type: BedType;
  status: BedStatus;
  patient?: PatientInfo;
  allocationTime?: string;
  admissionDate?: string;
}

export interface Room {
  id: string;
  number: string;
  name: string;
  type: RoomType;
  capacity: number;
  description?: string;
  beds: Bed[];
}

export interface Floor {
  id: string;
  number: number;
  name: string;
  type: string;
  description?: string;
  rooms: Room[];
}

interface FloorRoomDraft {
  number: string;
  name: string;
  description: string;
  bedCount: number;
  type: string;
}

interface AwaitingAdmission {
  id: string;
  appointmentNumber: string;
  patientId: string;
  patientName: string;
  appointmentType: string;
  doctorName: string;
  diagnosis?: string | null;
  admissionNumber?: string | null;
  admissionReason?: string | null;
  recommendedWard?: string | null;
  expectedLos?: number | null;
  triageLevel?: number | null;
  admissionStatus?: string | null;
  appointmentDate?: string;
  appointmentTime?: string;
}

/** Exclude terminal cases only — `/appointments/pending-admissions` already scopes the queue. */
function normalizeStatusLabel(value?: string | null): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ');
}

/** Rows that still need a bed per API contract (Admit Recommended, Admitted, etc.). */
function isAwaitingBedAssignment(item: PendingAdmission): boolean {
  const apStatus = normalizeStatusLabel(item.appointment_status);
  const admStatus = normalizeStatusLabel(item.admission_status);

  if (apStatus === 'cancelled' || apStatus === 'canceled') return false;
  if (apStatus === 'checked out') return false;
  if (admStatus.includes('discharge')) return false;

  if (admStatus === 'admit recommended' || admStatus.includes('recommend')) return true;
  if (admStatus === 'admitted' || admStatus.includes('under treatment')) return true;
  if (admStatus.includes('pending admission') || admStatus === 'pending') return true;

  if (item.admission_recommended && !admStatus.includes('discharge')) return true;

  return false;
}

function parsePendingAdmissionsResponse(res: unknown): PendingAdmission[] {
  const payload = checkResponse(res as { success?: boolean });
  const fromData = unwrapList<PendingAdmission>(payload);
  if (fromData.length > 0) return fromData;
  if (Array.isArray(payload)) return payload as PendingAdmission[];
  const nested = payload as { data?: PendingAdmission[] };
  if (Array.isArray(nested?.data)) return nested.data;
  return [];
}

function mapPendingAdmissionToAwaitingAdmission(item: PendingAdmission): AwaitingAdmission {
  const patient = item.patient;
  const doctor = item.doctor;
  const patientName = patient
    ? `${patient.first_name || ''} ${patient.last_name || ''}`.trim()
    : `Patient #${item.patient_id}`;
  const doctorName = doctor
    ? `Dr. ${doctor.first_name || ''} ${doctor.last_name || ''}`.trim()
    : 'Assigned doctor';

  return {
    id: String(item.appointment_id),
    appointmentNumber: String(item.appointment_number || `#${item.appointment_id}`),
    patientId: String(item.patient_id ?? patient?.id ?? ''),
    patientName: patientName || `Patient #${item.patient_id}`,
    appointmentType: 'IPD',
    doctorName: doctorName || 'Assigned doctor',
    diagnosis: item.diagnosis ?? null,
    admissionNumber: item.admission_number ?? null,
    admissionReason: item.admission_reason ?? null,
    recommendedWard: item.recommended_ward ?? null,
    expectedLos: item.expected_los ?? null,
    triageLevel: null,
    admissionStatus: item.admission_status ?? (item.admission_recommended ? 'Recommended' : null),
    appointmentDate: item.appointment_date ?? undefined,
    appointmentTime: undefined,
  };
}

type FloorFormErrors = {
  floorName?: string;
  floorNum?: string;
  description?: string;
  rooms?: Partial<Record<number, { number?: string; name?: string; bedCount?: string; type?: string }>>;
};

const FLOOR_DESCRIPTION_MAX = 250;

/** Collapse whitespace and trim for floor description validation/storage. */
function normalizeFloorDescription(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Optional field: empty is valid; otherwise enforce length and allowed characters. */
function validateFloorDescription(value: string): string {
  if (!value) return '';

  const text = normalizeFloorDescription(value);

  if (!text.length) {
    return 'Description cannot contain only spaces.';
  }

  if (text.length < 10) {
    return 'Description must be at least 10 characters.';
  }

  if (text.length > FLOOR_DESCRIPTION_MAX) {
    return 'Description cannot exceed 250 characters.';
  }

  if (!/^[A-Za-z0-9\s.,\-()/&:]+$/.test(text)) {
    return 'Only letters, numbers, spaces and . , - / ( ) & : are allowed.';
  }

  return '';
}

/** Backend `FloorType` enum (POST /floors). */
const API_FLOOR_TYPES = [
  'General',
  'ICU',
  'Emergency',
  'Deluxe',
  'Clinical Floor',
  'Patient Ward Floor',
  'Surgical Floor',
  'Diagnostic Floor',
  'Administrative Floor',
  'Service Floor',
  'Parking Floor',
  'Utility Floor',
] as const;

/** Backend `RoomType` enum (POST rooms). */
const API_ROOM_TYPES = [
  'General',
  'ICU',
  'Emergency',
  'Deluxe',
  'Private',
  'Semi-Private',
] as const;

function normalizeRoomTypeForApi(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'General';
  if ((API_ROOM_TYPES as readonly string[]).includes(trimmed)) return trimmed;

  const lower = trimmed.toLowerCase();
  const aliases: Record<string, string> = {
    'general ward': 'General',
    general: 'General',
    icu: 'ICU',
    'intensive care': 'ICU',
    emergency: 'Emergency',
    deluxe: 'Deluxe',
    private: 'Private',
    'semi-private': 'Semi-Private',
    'semi private': 'Semi-Private',
    special: 'General',
  };
  if (aliases[lower]) return aliases[lower];

  for (const valid of API_ROOM_TYPES) {
    if (lower.includes(valid.toLowerCase())) return valid;
  }
  return 'General';
}

function normalizeFloorTypeForApi(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'General';
  if ((API_FLOOR_TYPES as readonly string[]).includes(trimmed)) return trimmed;

  const lower = trimmed.toLowerCase();
  const aliases: Record<string, string> = {
    'general ward': 'Patient Ward Floor',
    general: 'General',
    ward: 'Patient Ward Floor',
    'patient ward': 'Patient Ward Floor',
    'patient ward floor': 'Patient Ward Floor',
    icu: 'ICU',
    emergency: 'Emergency',
    deluxe: 'Deluxe',
    clinical: 'Clinical Floor',
    'clinical floor': 'Clinical Floor',
    surgical: 'Surgical Floor',
    'surgical floor': 'Surgical Floor',
    diagnostic: 'Diagnostic Floor',
    'diagnostic floor': 'Diagnostic Floor',
    administrative: 'Administrative Floor',
    'administrative floor': 'Administrative Floor',
    admin: 'Administrative Floor',
    service: 'Service Floor',
    'service floor': 'Service Floor',
    parking: 'Parking Floor',
    'parking floor': 'Parking Floor',
    utility: 'Utility Floor',
    'utility floor': 'Utility Floor',
  };
  if (aliases[lower]) return aliases[lower];

  const roomMapped = normalizeRoomTypeForApi(trimmed);
  const roomToFloor: Record<string, string> = {
    General: 'General',
    ICU: 'ICU',
    Emergency: 'Emergency',
    Deluxe: 'Deluxe',
    Private: 'Patient Ward Floor',
    'Semi-Private': 'Patient Ward Floor',
  };
  if (roomToFloor[roomMapped]) return roomToFloor[roomMapped];

  for (const valid of API_FLOOR_TYPES) {
    if (lower === valid.toLowerCase()) return valid;
  }
  return 'General';
}

function getApiRoomTypeOptions(tariffRoomTypes: string[]): string[] {
  const mapped = tariffRoomTypes.map((t) => normalizeRoomTypeForApi(t));
  const unique = [...new Set(mapped.filter(Boolean))];
  return unique.length > 0 ? unique : [...API_ROOM_TYPES];
}

const EMPTY_ROOM_DRAFT = (defaultRoomType = 'General'): FloorRoomDraft => ({
  number: '',
  name: '',
  description: '',
  bedCount: 2,
  type: normalizeRoomTypeForApi(defaultRoomType),
});

const floorTypeToRoomType = (floorType: string): RoomType => {
  if (floorType === 'ICU') return 'ICU';
  if (floorType === 'Emergency') return 'Emergency';
  if (floorType === 'Deluxe') return 'Deluxe';
  return 'General';
};

const roomTypeToBedType = (roomType: string): BedType => {
  const t = roomType.toLowerCase();
  if (t.includes('icu')) return 'ICU';
  if (t.includes('ventilator')) return 'Ventilator';
  if (t.includes('deluxe')) return 'Deluxe';
  if (t.includes('emergency')) return 'Emergency';
  if (t.includes('semi-private') || t.includes('semi private')) return 'Semi-Private';
  if (t.includes('private')) return 'Private';
  return 'General';
};

const generateBedsForRoom = (roomNumber: string, bedCount: number, roomType: RoomType): Bed[] =>
  Array.from({ length: bedCount }).map((_, idx) => ({
    id: `bed-${roomNumber}-${String.fromCharCode(65 + idx)}1`,
    name: `Bed ${String.fromCharCode(65 + idx)}${idx + 1}`,
    type: roomTypeToBedType(roomType),
    status: 'Available' as BedStatus
  }));

export interface ActivityLog {
  id: string;
  type: 'allocation' | 'release' | 'transfer' | 'crud';
  message: string;
  timestamp: string;
  floorId?: number | string;
  roomId?: number | string;
  bedId?: number | string;
  patientId?: number | string;
  floorName?: string;
  roomName?: string;
  bedName?: string;
  patientName?: string;
}

function unwrapList<T>(res: unknown): T[] {
  const r = res as { data?: T[] | { items?: T[]; total?: number } };
  if (Array.isArray(r?.data)) return r.data;
  const nested = r?.data as { items?: T[]; total?: number } | undefined;
  if (Array.isArray(nested?.items)) return nested.items;
  if (Array.isArray(res)) return res as T[];
  // Handle paginated response at top level: { items: [], total: N }
  const topLevel = res as { items?: T[] };
  if (Array.isArray(topLevel?.items)) return topLevel.items;
  return [];
}

function unwrapObject<T>(res: unknown): T | null {
  const r = res as { data?: T };
  return r?.data ?? (res as T) ?? null;
}

function checkResponse<T>(res: T): T {
  const r = res as any;
  if (r && r.success === false) {
    throw r;
  }
  return res;
}

function calcAgeFromDob(dob?: string): number {
  if (!dob) return 0;
  const born = new Date(dob);
  if (Number.isNaN(born.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const m = today.getMonth() - born.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < born.getDate())) age--;
  return Math.max(age, 0);
}

function formatLogType(type: string): ActivityLog['type'] {
  const t = type.toLowerCase();
  if (t.includes('alloc')) return 'allocation';
  if (t.includes('release')) return 'release';
  if (t.includes('transfer')) return 'transfer';
  return 'crud';
}

function normalizeBedStatus(status?: string): BedStatus {
  const valid: BedStatus[] = ['Available', 'Occupied', 'Reserved', 'Cleaning', 'Maintenance'];
  return valid.includes(status as BedStatus) ? (status as BedStatus) : 'Available';
}

function normalizeBedType(type?: string): BedType {
  const valid: BedType[] = ['General', 'ICU', 'Ventilator', 'Deluxe', 'Emergency', 'Private', 'Semi-Private'];
  return valid.includes(type as BedType) ? (type as BedType) : 'General';
}

function normalizeRoomType(type?: string): RoomType {
  const valid: RoomType[] = ['General', 'General Ward', 'ICU', 'Emergency', 'Deluxe', 'Private', 'Semi-Private', 'Special'];
  if (type && valid.includes(type as RoomType)) return type as RoomType;
  if (type) return type as RoomType;
  return 'General';
}

function mapApiPatientToInfo(p: ApiPatient): PatientInfo {
  // Clean up medical_history which may contain bed allocation log entries like "[Bed Admission]: ..."
  const rawHistory = p.medical_history ?? '';
  const cleanHistory = rawHistory.startsWith('[Bed ')
    ? 'General admission'
    : rawHistory.split('\n')[0].substring(0, 80) || 'General admission';

  return {
    id: String(p.id),
    name: `${p.first_name} ${p.last_name}`.trim(),
    age: calcAgeFromDob(p.dob),
    disease: p.chronic_disease || cleanHistory,
  };
}

function mapApiBedToBed(apiBed: BedApiBed): Bed {
  // patient_id may exist even when patient object is null (e.g. after allocate response)
  const patientId = apiBed.patient_id ?? apiBed.patient?.id ?? apiBed.patient?.patient_id;
  const patientName =
    apiBed.patient_name ??
    apiBed.patient?.name ??
    apiBed.patient?.patient_name ??
    apiBed.patient?.full_name ??
    (apiBed.patient?.first_name
      ? `${apiBed.patient.first_name} ${apiBed.patient.last_name ?? ''}`.trim()
      : undefined);
  const bed: Bed = {
    id: String(apiBed.id),
    name: apiBed.name,
    type: normalizeBedType(apiBed.type),
    status: normalizeBedStatus(apiBed.status),
    allocationTime: apiBed.allocation_time,
    admissionDate: apiBed.admission_date,
  };
  // Only attach patient info when the bed is actually occupied & we have some identifier
  if (normalizeBedStatus(apiBed.status) === 'Occupied' && (patientId || patientName)) {
    bed.patient = {
      id: String(patientId ?? ''),
      name: patientName ?? `Patient #${patientId}`,
      age: apiBed.patient?.age ?? calcAgeFromDob(apiBed.patient?.dob),
      disease:
        apiBed.patient?.disease ??
        apiBed.patient?.chronic_disease ??
        (apiBed.patient?.medical_history
          ? apiBed.patient.medical_history.substring(0, 60)
          : '—'),
      notes: apiBed.notes ?? apiBed.patient?.notes,
      admissionDate: apiBed.admission_date,
    };
  }
  return bed;
}

function mapApiRoomToRoom(apiRoom: BedApiRoom): Room {
  return {
    id: String(apiRoom.id),
    number: String(apiRoom.number),
    name: apiRoom.name,
    type: normalizeRoomType(apiRoom.type),
    capacity: apiRoom.capacity,
    description: apiRoom.description,
    beds: (apiRoom.beds ?? []).map(mapApiBedToBed),
  };
}

function mapApiFloorToFloor(apiFloor: BedApiFloor): Floor {
  return {
    id: String(apiFloor.id),
    number: apiFloor.number,
    name: apiFloor.name,
    type: apiFloor.type,
    description: apiFloor.description,
    rooms: (apiFloor.rooms ?? []).map(mapApiRoomToRoom),
  };
}

function mapApiLogToLog(log: BedActivityLogApi | any): ActivityLog {
  return {
    id: String(log.id),
    type: formatLogType(log.type),
    message: log.message,
    timestamp: log.timestamp,
    floorId: log.floor_id,
    roomId: log.room_id,
    bedId: log.bed_id,
    patientId: log.patient_id,
    floorName: log.floor_name ?? log.floor?.name,
    roomName: log.room_name ?? log.room?.name ?? log.room?.number,
    bedName: log.bed_name ?? log.bed?.name,
    patientName:
      log.patient_name ??
      log.patient?.name ??
      (log.patient?.first_name
        ? `${log.patient.first_name} ${log.patient.last_name || ''}`.trim()
        : undefined),
  };
}

interface ActivityLogNameCache {
  floors: Map<string, string>;
  rooms: Map<string, string>;
  beds: Map<string, string>;
  patients: Map<string, string>;
}

function isRawIdValue(value: string | undefined, entityId: string): boolean {
  if (!value?.trim() || !entityId) return false;
  const v = value.trim();
  return v === entityId || v === `#${entityId}` || v === `Floor #${entityId}` || v === `Room #${entityId}` || v === `Bed #${entityId}` || v === `Patient #${entityId}`;
}

function pickDisplayName(
  preferred: string | undefined,
  entityId: string,
  fromCache: string | undefined,
  fromMessage?: string,
): string | undefined {
  const candidates = [preferred, fromCache, fromMessage].filter(Boolean) as string[];
  for (const candidate of candidates) {
    const trimmed = candidate.trim();
    if (!trimmed || isRawIdValue(trimmed, entityId)) continue;
    if (/^\d+$/.test(trimmed) && trimmed === entityId) continue;
    return trimmed;
  }
  return undefined;
}

function buildActivityLogNameCache(floorList: Floor[]): ActivityLogNameCache {
  const cache: ActivityLogNameCache = {
    floors: new Map(),
    rooms: new Map(),
    beds: new Map(),
    patients: new Map(),
  };

  floorList.forEach((floor) => {
    cache.floors.set(String(floor.id), formatFloorLabel(floor));
    floor.rooms.forEach((room) => {
      cache.rooms.set(String(room.id), formatRoomLabel(room));
      room.beds.forEach((bed) => {
        if (bed.name?.trim()) cache.beds.set(String(bed.id), bed.name.trim());
        const pid = bed.patient?.id;
        const pname = bed.patient?.name?.trim();
        if (pid && pname) cache.patients.set(String(pid), pname);
      });
    });
  });

  return cache;
}

function findFloorInTree(floorList: Floor[], floorId: string): Floor | undefined {
  return floorList.find((f) => String(f.id) === floorId);
}

function findRoomInTree(floorList: Floor[], roomId: string): { floor?: Floor; room?: Room } {
  for (const floor of floorList) {
    const room = floor.rooms.find((r) => String(r.id) === roomId);
    if (room) return { floor, room };
  }
  return {};
}

function findBedInTree(floorList: Floor[], bedId: string): { floor?: Floor; room?: Room; bed?: Bed } {
  for (const floor of floorList) {
    for (const room of floor.rooms) {
      const bed = room.beds.find((b) => String(b.id) === bedId);
      if (bed) return { floor, room, bed };
    }
  }
  return {};
}

function parseNamesFromLogMessage(message: string): {
  patient?: string;
  bed?: string;
  room?: string;
} {
  const out: { patient?: string; bed?: string; room?: string } = {};
  const admitted = message.match(/Patient\s+(.+?)\s+admitted/i);
  if (admitted?.[1]) out.patient = admitted[1].trim();

  const roomParen = message.match(/\(Room:\s*([^)]+)\)/i);
  if (roomParen?.[1]) out.room = roomParen[1].trim();

  const toBed = message.match(/to Bed\s+(.+?)\s*\(/i);
  if (toBed?.[1]) out.bed = toBed[1].trim();

  const created = message.match(/Created bed\s+(.+?)\s+in room\s+(.+?)\./i);
  if (created?.[1]) out.bed = created[1].trim();
  if (created?.[2]) out.room = created[2].trim();

  const updated = message.match(/Updated bed\s+(.+?)\s+details/i);
  if (updated?.[1]) out.bed = updated[1].trim();

  return out;
}

async function fetchAllPatientNameMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const pageSize = 500;
  for (let page = 1; page <= 40; page += 1) {
    const res = await listPatientsApi({ page, size: pageSize });
    const items = unwrapList<ApiPatient>(res).filter((p) => !p.is_deleted);
    items.forEach((p) => {
      const name = `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim();
      if (name) map.set(String(p.id), name);
    });
    if (items.length < pageSize) break;
  }
  return map;
}

async function hydrateMissingActivityLogNames(
  cache: ActivityLogNameCache,
  rawLogs: ActivityLog[],
): Promise<void> {
  const missingFloorIds = new Set<string>();
  const missingBedIds = new Set<string>();
  const missingPatientIds = new Set<string>();
  rawLogs.forEach((log) => {
    const floorId = log.floorId != null && log.floorId !== '' ? String(log.floorId) : '';
    const bedId = log.bedId != null && log.bedId !== '' ? String(log.bedId) : '';
    const patientId = log.patientId != null && log.patientId !== '' ? String(log.patientId) : '';

    if (floorId && !cache.floors.has(floorId) && !log.floorName?.trim()) missingFloorIds.add(floorId);
    if (bedId && !cache.beds.has(bedId) && !log.bedName?.trim()) missingBedIds.add(bedId);
    if (patientId && !cache.patients.has(patientId) && !log.patientName?.trim()) missingPatientIds.add(patientId);
  });

  await Promise.all(
    [...missingFloorIds].map(async (floorId) => {
      try {
        const res = await getFloorApi(floorId);
        const apiFloor = unwrapObject<BedApiFloor>(res);
        if (!apiFloor) return;
        const floor = mapApiFloorToFloor(apiFloor);
        cache.floors.set(floorId, formatFloorLabel(floor));
        floor.rooms.forEach((room) => {
          cache.rooms.set(String(room.id), formatRoomLabel(room));
          room.beds.forEach((bed) => {
            if (bed.name?.trim()) cache.beds.set(String(bed.id), bed.name.trim());
          });
        });
      } catch {
        /* ignore */
      }
    }),
  );

  await Promise.all(
    [...missingBedIds].map(async (bedId) => {
      if (cache.beds.has(bedId)) return;
      try {
        const res = await getBedApi(bedId);
        const apiBed = unwrapObject<BedApiBed>(res);
        if (apiBed?.name?.trim()) cache.beds.set(bedId, apiBed.name.trim());
        const pid = apiBed?.patient_id ?? apiBed?.patient?.id;
        const pname =
          apiBed?.patient_name ??
          apiBed?.patient?.name ??
          (apiBed?.patient?.first_name
            ? `${apiBed.patient.first_name} ${apiBed.patient.last_name || ''}`.trim()
            : '');
        if (pid && pname) cache.patients.set(String(pid), pname);
      } catch {
        /* ignore */
      }
    }),
  );

  await Promise.all(
    [...missingPatientIds].map(async (patientId) => {
      if (cache.patients.has(patientId)) return;
      try {
        const res = await getPatientByIdApi(patientId);
        const p = unwrapObject<ApiPatient>(res);
        const name = p ? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() : '';
        if (name) cache.patients.set(patientId, name);
      } catch {
        /* ignore */
      }
    }),
  );

}

function enrichActivityLogLabels(
  log: ActivityLog,
  floorList: Floor[],
  cache: ActivityLogNameCache,
): ActivityLog {
  const floorId = log.floorId != null && log.floorId !== '' ? String(log.floorId) : '';
  const roomId = log.roomId != null && log.roomId !== '' ? String(log.roomId) : '';
  const bedId = log.bedId != null && log.bedId !== '' ? String(log.bedId) : '';
  const patientId = log.patientId != null && log.patientId !== '' ? String(log.patientId) : '';

  const msgNames = parseNamesFromLogMessage(log.message);
  const floorFromTree = floorId ? findFloorInTree(floorList, floorId) : undefined;
  const roomFromTree = roomId ? findRoomInTree(floorList, roomId) : {};
  const bedFromTree = bedId ? findBedInTree(floorList, bedId) : {};

  const floorName = pickDisplayName(
    log.floorName,
    floorId,
    cache.floors.get(floorId) ||
    (floorFromTree ? formatFloorLabel(floorFromTree) : undefined) ||
    (roomFromTree.floor ? formatFloorLabel(roomFromTree.floor) : undefined) ||
    (bedFromTree.floor ? formatFloorLabel(bedFromTree.floor) : undefined),
  );

  const roomName = pickDisplayName(
    log.roomName,
    roomId,
    cache.rooms.get(roomId) ||
    (roomFromTree.room ? formatRoomLabel(roomFromTree.room) : undefined) ||
    (bedFromTree.room ? formatRoomLabel(bedFromTree.room) : undefined),
    msgNames.room,
  );

  const bedName = pickDisplayName(
    log.bedName,
    bedId,
    cache.beds.get(bedId) || bedFromTree.bed?.name,
    msgNames.bed,
  );

  const patientName = patientId
    ? pickDisplayName(
      log.patientName,
      patientId,
      cache.patients.get(patientId) || bedFromTree.bed?.patient?.name,
      msgNames.patient,
    )
    : pickDisplayName(log.patientName, '', undefined, msgNames.patient);

  return {
    ...log,
    floorName,
    roomName,
    bedName,
    patientName,
  };
}

function resolveBedPlacement(
  floorList: Floor[],
  floorId?: string,
  roomId?: string,
  bedId?: string,
): { floor?: Floor; room?: Room; bed?: Bed } {
  if (!floorId || !roomId || !bedId) return {};
  const floor = floorList.find((f) => String(f.id) === String(floorId));
  const room = floor?.rooms.find((r) => String(r.id) === String(roomId));
  const bed = room?.beds.find((b) => String(b.id) === String(bedId));
  return { floor, room, bed };
}

function formatFloorLabel(floor: Floor): string {
  const typeSuffix = floor.type && floor.type !== 'General' ? ` · ${floor.type}` : '';
  return `Floor ${floor.number} — ${floor.name}${typeSuffix}`;
}

function formatRoomLabel(room: Room): string {
  const numberLabel = room.number ? `Room ${room.number}` : 'Room';
  const name = (room.name || '').trim();
  if (!name || name === room.number || name === `Room ${room.number}`) {
    return numberLabel;
  }
  return `${numberLabel} — ${name}`;
}

function placementMatchesRecommendedWard(
  floor: Floor,
  room?: Room,
  recommendedWard?: string | null,
): boolean {
  const ward = (recommendedWard || '').trim().toLowerCase();
  if (!ward) return false;

  const floorHaystack = [floor.name, floor.type, String(floor.number)].join(' ').toLowerCase();
  if (floorHaystack.includes(ward) || ward.includes(floor.name.toLowerCase())) return true;

  if (room) {
    const roomHaystack = [room.name, room.type, String(room.number)].join(' ').toLowerCase();
    if (roomHaystack.includes(ward) || ward.includes(room.name.toLowerCase())) return true;
  }

  return false;
}

function getAllocatedPatientIds(floorList: Floor[]): Set<string> {
  const ids = new Set<string>();
  floorList.forEach((f) =>
    f.rooms.forEach((r) =>
      r.beds.forEach((b) => {
        const status = String(b.status || '').toLowerCase();
        if (status !== 'occupied' && status !== 'reserved') return;
        if (b.patient?.id) ids.add(String(b.patient.id));
      })
    )
  );
  return ids;
}


export function BedAllocationPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeRole } = useApp();
  const [floors, setFloors] = useState<Floor[]>([]);
  const [apiFilteredFloors, setApiFilteredFloors] = useState<Floor[] | null>(null);
  const [floorFilterRefreshVersion, setFloorFilterRefreshVersion] = useState(0);
  const floorFilterRequestRef = useRef(0);
  const [patients, setPatients] = useState<PatientInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [awaitingAdmissions, setAwaitingAdmissions] = useState<AwaitingAdmission[]>([]);
  const [pendingQueueStats, setPendingQueueStats] = useState({
    apiTotal: 0,
    discharged: 0,
    alreadyBeds: 0,
    awaiting: 0,
  });
  const [availableRoomTypes, setAvailableRoomTypes] = useState<string[]>([]);
  const apiRoomTypeOptions = useMemo(
    () => getApiRoomTypeOptions(availableRoomTypes),
    [availableRoomTypes],
  );
  const [pendingPatientId, setPendingPatientId] = useState(() =>
    sessionStorage.getItem('nexacare_pending_bed_patient') || ''
  );

  // --- FILTERS & SEARCH STATE ---
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingAdmissionSearch, setPendingAdmissionSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [roomTypeFilter, setRoomTypeFilter] = useState<string>('All');
  const [activeTab, setActiveTab] = useState<'infrastructure' | 'analytics'>('infrastructure');

  const filteredAwaitingAdmissions = useMemo(() => {
    if (!pendingAdmissionSearch.trim()) return awaitingAdmissions;
    const q = pendingAdmissionSearch.toLowerCase().trim();
    return awaitingAdmissions.filter((item) =>
      (item.patientName && item.patientName.toLowerCase().includes(q)) ||
      (item.patientId && item.patientId.toLowerCase().includes(q)) ||
      (item.appointmentNumber && item.appointmentNumber.toLowerCase().includes(q)) ||
      (item.admissionNumber && item.admissionNumber.toLowerCase().includes(q)) ||
      (item.doctorName && item.doctorName.toLowerCase().includes(q)) ||
      (item.diagnosis && item.diagnosis.toLowerCase().includes(q)) ||
      (item.admissionReason && item.admissionReason.toLowerCase().includes(q)) ||
      (item.recommendedWard && item.recommendedWard.toLowerCase().includes(q))
    );
  }, [awaitingAdmissions, pendingAdmissionSearch]);

  // Collapse state for floors
  const [expandedFloors, setExpandedFloors] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    floors.forEach(f => {
      initial[f.id] = true;
    });
    return initial;
  });

  // --- TOAST NOTIFICATIONS ---
  const { toast } = useToast();

  const addToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (type === 'error') toast.error(message);
    else if (type === 'info') toast.info(message);
    else toast.success(message);
  }, [toast]);

  const toggleFloor = (id: string) => {
    setExpandedFloors(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAllFloors = () => {
    const next: Record<string, boolean> = {};
    floors.forEach(f => {
      next[f.id] = true;
    });
    setExpandedFloors(next);
  };

  const collapseAllFloors = () => {
    const next: Record<string, boolean> = {};
    floors.forEach(f => {
      next[f.id] = false;
    });
    setExpandedFloors(next);
  };

  const refreshFloors = useCallback(async (): Promise<Floor[]> => {
    const res = await listFloorsApi();
    const items = unwrapList<BedApiFloor>(res).map(mapApiFloorToFloor);
    setFloors(items);
    setExpandedFloors((prev) => {
      const next = { ...prev };
      items.forEach((f) => {
        if (next[f.id] === undefined) next[f.id] = true;
      });
      return next;
    });
    return items;
  }, []);

  useEffect(() => {
    const requestId = ++floorFilterRequestRef.current;
    if (statusFilter === 'All' && roomTypeFilter === 'All') {
      setApiFilteredFloors(null);
      return;
    }

    setApiFilteredFloors(null);
    const params: Record<string, string> = {};
    if (statusFilter !== 'All') params.status = statusFilter;
    if (roomTypeFilter !== 'All') params.room_type = roomTypeFilter;

    void listFloorsApi(params)
      .then((res) => {
        if (floorFilterRequestRef.current !== requestId) return;
        setApiFilteredFloors(unwrapList<BedApiFloor>(res).map(mapApiFloorToFloor));
      })
      .catch((error) => {
        if (floorFilterRequestRef.current !== requestId) return;
        setApiFilteredFloors(null);
        showApiError(error, 'Unable to apply bed allocation filters.');
      });

    return () => {
      if (floorFilterRequestRef.current === requestId) {
        floorFilterRequestRef.current += 1;
      }
    };
  }, [statusFilter, roomTypeFilter, floorFilterRefreshVersion]);

  const {
    data: logs = [],
    isLoading: isLogsLoading,
    isFetching: isLogsFetching,
    error: logsError,
    refetch: refetchLogs
  } = useApiQuery({
    queryKey: ['bed-activity-logs', floors.length],
    queryFn: async () => {
      const res = await listBedActivityLogsApi();
      const rawLogs = unwrapList<BedActivityLogApi>(res).map(mapApiLogToLog);

      const cache = buildActivityLogNameCache(floors);
      try {
        const patientMap = await fetchAllPatientNameMap();
        patientMap.forEach((name, id) => cache.patients.set(id, name));
      } catch {
        /* floor tree + per-id fetch still apply */
      }

      await hydrateMissingActivityLogNames(cache, rawLogs);

      return rawLogs.map((log) => enrichActivityLogLabels(log, floors, cache));
    },
    enabled: activeTab === 'analytics' && floors.length > 0,
  });

  const {
    data: analyticsSummary = null,
    isLoading: isAnalyticsLoading,
    refetch: refetchSummary,
    error: analyticsError
  } = useApiQuery({
    queryKey: ['bed-analytics-summary'],
    queryFn: async () => {
      const res = await getBedAnalyticsSummaryApi();
      return unwrapObject<BedAnalyticsSummary>(res);
    },
  });

  const {
    data: icuAnalytics = null,
    isLoading: isIcuAnalyticsLoading,
    refetch: refetchIcu,
    error: icuAnalyticsError
  } = useApiQuery({
    queryKey: ['bed-analytics-icu'],
    queryFn: async () => {
      const res = await getBedIcuAnalyticsApi();
      return unwrapObject<BedIcuAnalytics>(res);
    },
  });

  const refreshAnalytics = useCallback(async () => {
    await Promise.all([
      refetchSummary(),
      refetchIcu(),
    ]);
  }, [refetchSummary, refetchIcu]);

  const refreshPatients = useCallback(async (floorList: Floor[]) => {
    const res = await listPatientsApi({ page: 1, size: 200 });
    const items = unwrapList<ApiPatient>(res).filter((p) => !p.is_deleted);
    const allocated = getAllocatedPatientIds(floorList);
    setPatients(
      items
        .filter((p) => !allocated.has(String(p.id)))
        .map(mapApiPatientToInfo)
    );
  }, []);

  const refreshAdmissionQueue = useCallback(async (floorList: Floor[]) => {
    clearApiCache('/appointments');
    const res = await getPendingAdmissionsApi();
    const rawItems = parsePendingAdmissionsResponse(res);
    const allocatedPatientIds = getAllocatedPatientIds(floorList);

    let discharged = 0;
    let alreadyBeds = 0;
    const pendingAdmissions = rawItems
      .filter((item) => {
        const patientId = String(item.patient_id ?? item.patient?.id ?? '');
        if (!patientId) return false;
        if (!isAwaitingBedAssignment(item)) {
          if (normalizeStatusLabel(item.admission_status).includes('discharge')) discharged += 1;
          return false;
        }
        if (allocatedPatientIds.has(patientId)) {
          alreadyBeds += 1;
          return false;
        }
        return true;
      })
      .map(mapPendingAdmissionToAwaitingAdmission)
      .sort((a, b) => {
        const pri = (s?: string | null) => {
          const n = normalizeStatusLabel(s);
          if (n.includes('recommend')) return 0;
          if (n === 'admitted') return 1;
          return 2;
        };
        const p = pri(a.admissionStatus) - pri(b.admissionStatus);
        if (p !== 0) return p;
        return String(b.appointmentDate || '').localeCompare(String(a.appointmentDate || ''));
      });

    setPendingQueueStats({
      apiTotal: rawItems.length,
      discharged,
      alreadyBeds,
      awaiting: pendingAdmissions.length,
    });
    setAwaitingAdmissions(pendingAdmissions);
  }, []);

  const refreshInfrastructureData = useCallback(async (showPageLoading = true) => {
    if (showPageLoading) setLoading(true);
    try {
      const floorList = await refreshFloors();
      setFloorFilterRefreshVersion((version) => version + 1);
      await Promise.all([
        refreshAnalytics(),
        refreshPatients(floorList),
        refreshAdmissionQueue(floorList),
      ]);
    } catch (err) {
      showApiError(err);
    } finally {
      if (showPageLoading) setLoading(false);
    }
  }, [refreshFloors, refreshAnalytics, refreshPatients, refreshAdmissionQueue]);

  const floorsRef = useRef(floors);
  floorsRef.current = floors;

  const refreshActivityLogsData = useCallback(async () => {
    if (floors.length === 0) {
      await refreshFloors();
    }
    await refetchLogs();
  }, [floors.length, refreshFloors, refetchLogs]);

  const refreshForActiveTab = useCallback(async () => {
    if (activeTab === 'analytics') {
      await refreshActivityLogsData();
    } else {
      await refreshInfrastructureData(true);
    }
  }, [activeTab, refreshActivityLogsData, refreshInfrastructureData]);

  const refreshAfterMutation = useCallback(async () => {
    try {
      const floorList = await refreshFloors();
      setFloorFilterRefreshVersion((version) => version + 1);
      await Promise.all([
        refreshAnalytics(),
        refreshPatients(floorList),
        refreshAdmissionQueue(floorList),
      ]);
      if (activeTab === 'analytics') {
        await refetchLogs();
      }
    } catch (err) {
      showApiError(err);
    }
  }, [activeTab, refreshFloors, refetchLogs, refreshAnalytics, refreshPatients, refreshAdmissionQueue]);

  useEffect(() => {
    if (activeTab === 'infrastructure') {
      void refreshInfrastructureData(true);
    } else {
      void refreshActivityLogsData();
    }
    // Only refetch when the user switches tabs (not when helper callbacks are recreated).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    let cancelled = false;
    const fetchRoomTariffTypes = async () => {
      try {
        const res: any = await listRoomTariffsApi({ active_only: true });
        const data: any = res?.data ?? res;
        const list: any[] = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : [];
        const types = [
          ...new Set(
            list
              .filter((t: any) => t?.is_active !== false)
              .map((t: any) => String(t?.room_type ?? '').trim())
              .filter((rt) => rt && rt.toLowerCase() !== 'string')
          ),
        ] as string[];
        if (!cancelled) {
          setAvailableRoomTypes(types);
        }
      } catch {
        // keep default fallback types
      }
    };
    fetchRoomTariffTypes();
    return () => { cancelled = true; };
  }, []);

  // --- KPI CALCULATIONS ---
  const kpis = useMemo(() => {
    let totalRooms = 0;
    let totalBeds = 0;
    let occupied = 0;
    let available = 0;
    let reserved = 0;
    let cleaning = 0;
    let maintenance = 0;

    floors.forEach((f) => {
      totalRooms += f.rooms.length;
      f.rooms.forEach((r) => {
        totalBeds += r.beds.length;
        r.beds.forEach((b) => {
          switch (b.status) {
            case 'Occupied': occupied++; break;
            case 'Available': available++; break;
            case 'Reserved': reserved++; break;
            case 'Cleaning': cleaning++; break;
            case 'Maintenance': maintenance++; break;
          }
        });
      });
    });

    return {
      totalFloors: analyticsSummary?.total_floors ?? floors.length,
      totalRooms: analyticsSummary?.total_rooms ?? totalRooms,
      totalBeds: analyticsSummary?.total_beds ?? totalBeds,
      occupied: analyticsSummary?.occupied_beds ?? occupied,
      available: analyticsSummary?.available_beds ?? available,
      reserved: analyticsSummary?.reserved_beds ?? reserved,
      cleaning,
      maintenance,
      maintClean: analyticsSummary?.maint_clean_beds ?? (cleaning + maintenance),
      utilizationPercentage: analyticsSummary?.utilization_percentage ?? (totalBeds > 0 ? Number(((occupied / totalBeds) * 100).toFixed(2)) : 0),
    };
  }, [floors, analyticsSummary]);

  // --- MODALS CONTROL STATE ---
  const [floorModal, setFloorModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId?: string } | null>(null);
  const [roomModal, setRoomModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId: string; roomId?: string } | null>(null);
  const [bedModal, setBedModal] = useState<{ open: boolean; mode: 'add' | 'edit'; floorId: string; roomId: string; bedId?: string } | null>(null);
  const [allocationModalOpen, setAllocationModalOpen] = useState(false);
  const [allocationFloorId, setAllocationFloorId] = useState('');
  const [allocationRoomId, setAllocationRoomId] = useState('');
  const [allocationBedId, setAllocationBedId] = useState('');
  const [transferModal, setTransferModal] = useState<{ open: boolean; sourceFloorId: string; sourceRoomId: string; sourceBedId: string } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'floor' | 'room' | 'bed'; floorId: string; roomId?: string; bedId?: string; title: string } | null>(null);
  const [releaseConfirm, setReleaseConfirm] = useState<{ floorId: string; roomId: string; bedId: string; patientName: string } | null>(null);
  const [deviceModal, setDeviceModal] = useState<{
    bedContext: BedDeviceContext;
    existingDevice?: IcuDevice | null;
  } | null>(null);

  const clearBedAllocationHandoff = useCallback(() => {
    sessionStorage.removeItem('nexacare_pending_bed_patient');
    sessionStorage.removeItem('nexacare_pending_bed_appointment');
    sessionStorage.removeItem('nexacare_return_appointment');
  }, []);

  const closeAllocationModal = useCallback(() => {
    setAllocationModalOpen(false);
    setAllocationFloorId('');
    setAllocationRoomId('');
    setAllocationBedId('');
    setSelectedPatientId('');
    setAllocationNotes('');
    clearBedAllocationHandoff();
  }, [clearBedAllocationHandoff]);

  // Open allocation modal for doctor-recommended patient without auto-selecting a bed.
  useEffect(() => {
    if (!pendingPatientId || loading || allocationModalOpen) return;
    const admission = awaitingAdmissions.find((item) => item.patientId === pendingPatientId);

    setSelectedPatientId(pendingPatientId);
    setAllocationNotes(admission?.admissionReason || '');
    setAllocationFloorId('');
    setAllocationRoomId('');
    setAllocationBedId('');
    setAllocationModalOpen(true);
    sessionStorage.removeItem('nexacare_pending_bed_patient');
    setPendingPatientId('');
  }, [pendingPatientId, loading, allocationModalOpen, awaitingAdmissions]);

  const { devicesByBedMap } = useIcuDeviceMap();

  // --- MODAL FIELDS STATE ---
  // Floor Fields
  const [floorName, setFloorName] = useState('');
  const [floorNum, setFloorNum] = useState(1);
  const [floorType, setFloorType] = useState('General');
  const [floorDesc, setFloorDesc] = useState('');
  const [floorRoomCount, setFloorRoomCount] = useState(0);
  const [floorRoomsDraft, setFloorRoomsDraft] = useState<FloorRoomDraft[]>([]);
  const [floorFormErrors, setFloorFormErrors] = useState<FloorFormErrors>({});

  // Room Fields
  const [roomName, setRoomName] = useState('');
  const [roomNum, setRoomNum] = useState('');
  const [roomType, setRoomType] = useState<string>('General');
  const [roomCapacity, setRoomCapacity] = useState(2);
  const [roomDesc, setRoomDesc] = useState('');
  const [roomFormErrors, setRoomFormErrors] = useState<{ roomNum?: string; roomName?: string }>({});

  // Bed Fields
  const [bedName, setBedName] = useState('');
  const [bedType, setBedType] = useState<BedType>('General');
  const [bedStatus, setBedStatus] = useState<BedStatus>('Available');
  const [bedHasAssignedPatient, setBedHasAssignedPatient] = useState(false);

  // Allocation Fields
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [admissionDate, setAdmissionDate] = useState(new Date().toISOString().split('T')[0]);
  const [allocationNotes, setAllocationNotes] = useState('');

  const selectedAdmissionReferral = useMemo(
    () => awaitingAdmissions.find((item) => item.patientId === selectedPatientId),
    [awaitingAdmissions, selectedPatientId],
  );

  const allocationPlacement = useMemo(
    () => resolveBedPlacement(floors, allocationFloorId, allocationRoomId, allocationBedId),
    [floors, allocationFloorId, allocationRoomId, allocationBedId],
  );

  const suggestedWard = selectedAdmissionReferral?.recommendedWard;

  const allocationFloorOptions = useMemo(
    () =>
      [...floors].sort((a, b) => {
        const aSuggested = placementMatchesRecommendedWard(a, undefined, suggestedWard);
        const bSuggested = placementMatchesRecommendedWard(b, undefined, suggestedWard);
        if (aSuggested !== bSuggested) return aSuggested ? -1 : 1;
        return a.number - b.number;
      }),
    [floors, suggestedWard],
  );

  const allocationRoomOptions = useMemo(() => {
    const floor = floors.find((f) => f.id === allocationFloorId);
    if (!floor) return [];
    return [...floor.rooms].sort((a, b) => {
      const aSuggested = placementMatchesRecommendedWard(floor, a, suggestedWard);
      const bSuggested = placementMatchesRecommendedWard(floor, b, suggestedWard);
      if (aSuggested !== bSuggested) return aSuggested ? -1 : 1;
      return String(a.number).localeCompare(String(b.number));
    });
  }, [floors, allocationFloorId, suggestedWard]);

  const allocationBedOptions = useMemo(() => {
    const floor = floors.find((f) => f.id === allocationFloorId);
    const room = floor?.rooms.find((r) => r.id === allocationRoomId);
    if (!room) return [];
    return room.beds.filter((bed) => bed.status === 'Available');
  }, [floors, allocationFloorId, allocationRoomId]);

  const doctorSuggestedPatients = useMemo((): PatientInfo[] => {
    const patientById = new Map(patients.map((p) => [p.id, p]));
    const seen = new Set<string>();

    return awaitingAdmissions.reduce<PatientInfo[]>((acc, item) => {
      if (!item.patientId || seen.has(item.patientId)) return acc;
      seen.add(item.patientId);

      const existing = patientById.get(item.patientId);
      acc.push(
        existing ?? {
          id: item.patientId,
          name: item.patientName,
          age: 0,
          disease: item.diagnosis || item.admissionReason || 'Doctor suggested IPD',
        },
      );
      return acc;
    }, []);
  }, [patients, awaitingAdmissions]);

  // Transfer Fields
  const [targetFloorId, setTargetFloorId] = useState('');
  const [targetRoomId, setTargetRoomId] = useState('');
  const [targetBedId, setTargetBedId] = useState('');

  // --- CRUD ACTION HANDLERS ---

  const handleFloorRoomCountChange = (count: number) => {
    const safeCount = Math.max(0, count);
    setFloorRoomCount(safeCount);
    const defaultRoomType = normalizeRoomTypeForApi(availableRoomTypes[0] || 'General');
    setFloorRoomsDraft(prev => {
      if (safeCount <= prev.length) return prev.slice(0, safeCount);
      return [
        ...prev,
        ...Array.from({ length: safeCount - prev.length }, () => EMPTY_ROOM_DRAFT(defaultRoomType)),
      ];
    });
  };

  const updateFloorRoomDraft = (index: number, field: keyof FloorRoomDraft, value: string | number) => {
    setFloorRoomsDraft(prev => prev.map((room, i) => i === index ? { ...room, [field]: value } : room));
  };

  // Floor Submit
  const handleFloorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors: FloorFormErrors = {};
    if (!floorName.trim()) errors.floorName = 'Floor name is required.';

    const excludeFloorId = floorModal?.mode === 'edit' ? floorModal.floorId : undefined;
    const duplicateByNumber = floors.some(
      (f) => Number(f.number) === Number(floorNum) && String(f.id) !== String(excludeFloorId ?? '')
    );
    if (duplicateByNumber) {
      errors.floorNum = 'Floor number already exists.';
    }

    const duplicateByName = floors.some(
      (f) =>
        f.name.trim().toLowerCase() === floorName.trim().toLowerCase() &&
        String(f.id) !== String(excludeFloorId ?? '')
    );
    if (duplicateByName) {
      errors.floorName = 'Floor name already exists.';
    }

    const descriptionError = validateFloorDescription(floorDesc);
    if (descriptionError) {
      errors.description = descriptionError;
    }

    if (floorModal?.mode === 'add') {
      const roomErrors: NonNullable<FloorFormErrors['rooms']> = {};
      for (let i = 0; i < floorRoomsDraft.length; i++) {
        const draft = floorRoomsDraft[i];
        const re: { number?: string; name?: string; bedCount?: string; type?: string } = {};
        if (!draft.number.trim()) re.number = 'Room number is required.';
        if (!draft.name.trim()) re.name = 'Room name is required.';
        if (!draft.type?.trim()) re.type = 'Room type is required.';
        if (draft.bedCount < 1) re.bedCount = 'At least 1 bed is required.';
        if (Object.keys(re).length > 0) roomErrors[i] = re;
      }
      if (Object.keys(roomErrors).length > 0) errors.rooms = roomErrors;
    }

    const hasErrors =
      Boolean(errors.floorName || errors.floorNum || errors.description) ||
      Boolean(errors.rooms && Object.keys(errors.rooms).length > 0);
    if (hasErrors) {
      setFloorFormErrors(errors);
      addToast(
        errors.floorNum
          ? 'Floor number already exists. Use a different floor number.'
          : errors.floorName === 'Floor name already exists.'
            ? 'Floor name already exists. Use a different floor name.'
            : 'Please fix the highlighted fields before saving.',
        'error'
      );
      return;
    }
    setFloorFormErrors({});

    const normalizedDescription = normalizeFloorDescription(floorDesc);
    const payload = {
      number: Number(floorNum),
      name: floorName.trim(),
      type: normalizeFloorTypeForApi(floorType),
      description: normalizedDescription || undefined,
    };
    console.log('[BedAllocation - FloorSubmit] Request payload:', payload);

    setSubmitting(true);
    let createdFloorId: string | null = null;
    try {
      if (floorModal?.mode === 'add') {
        const floorRes = checkResponse(await createFloorApi(payload));
        console.log('[BedAllocation - CreateFloor] API response:', floorRes);
        const createdFloor = unwrapObject<BedApiFloor>(floorRes);
        const floorId = createdFloor?.id;
        if (!floorId) throw new Error('Floor created but ID missing');
        createdFloorId = String(floorId);

        let totalBeds = 0;
        for (const draft of floorRoomsDraft) {
          const draftRoomType = normalizeRoomTypeForApi(
            draft.type?.trim() || availableRoomTypes[0] || 'General',
          );
          const roomPayload = {
            number: Number(draft.number.trim()) || Date.now(),
            name: draft.name.trim(),
            type: draftRoomType,
            capacity: draft.bedCount,
            description: draft.description.trim() || undefined,
          };
          console.log('[BedAllocation - CreateRoomInFloor] Request payload:', roomPayload);
          const roomRes = checkResponse(await createRoomApi(floorId, roomPayload));
          console.log('[BedAllocation - CreateRoomInFloor] API response:', roomRes);
          const createdRoom = unwrapObject<BedApiRoom>(roomRes);
          const roomId = createdRoom?.id;
          if (!roomId) throw new Error(`Room "${draft.name}" created but ID missing`);

          const existingBeds = createdRoom?.beds?.length ?? 0;
          totalBeds += existingBeds;
          for (let b = existingBeds; b < draft.bedCount; b++) {
            await checkResponse(
              await createBedApi(roomId, {
                name: `Bed ${String.fromCharCode(65 + b)}${b + 1}`,
                type: roomTypeToBedType(draftRoomType),
                status: 'Available',
              })
            );
            totalBeds++;
          }
        }

        if (floorRoomsDraft.length > 0) {
          addToast(`Floor ${floorNum} added with ${floorRoomsDraft.length} room(s) and ${totalBeds} bed(s)`);
        } else {
          addToast(`Floor "${floorName}" successfully added`);
        }
      } else if (floorModal?.mode === 'edit' && floorModal.floorId) {
        console.log('[BedAllocation - UpdateFloor] Request payload:', payload);
        const res = checkResponse(await updateFloorApi(floorModal.floorId, payload));
        console.log('[BedAllocation - UpdateFloor] API response:', res);
        addToast(res?.message ?? `Floor "${floorName}" details updated`);
      }
      setFloorModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - FloorSubmit] Error response:', err);
      if (createdFloorId) {
        await deleteFloorApi(createdFloorId).catch(() => { });
      }
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  // Open Floor Modal
  const openFloorModal = (mode: 'add' | 'edit', floorId?: string) => {
    setFloorFormErrors({});
    if (mode === 'add') {
      setFloorName('');
      const nextNum = floors.length > 0 ? Math.max(...floors.map((f) => f.number)) + 1 : 1;
      setFloorNum(nextNum);
      setFloorType('General');
      setFloorDesc('');
      setFloorRoomCount(0);
      setFloorRoomsDraft([]);
      setFloorModal({ open: true, mode });
    } else if (mode === 'edit' && floorId) {
      const f = floors.find(x => x.id === floorId);
      if (f) {
        setFloorName(f.name);
        setFloorNum(f.number);
        setFloorType(normalizeFloorTypeForApi(f.type));
        setFloorDesc(f.description || '');
        setFloorModal({ open: true, mode, floorId });
      }
    }
  };

  // Room Submit
  const handleRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: { roomNum?: string; roomName?: string } = {};
    if (!roomNum.trim()) errs.roomNum = 'Room number is required';
    if (!roomName.trim()) errs.roomName = 'Room name is required';
    if (Object.keys(errs).length > 0) {
      setRoomFormErrors(errs);
      addToast('Please fill all required fields', 'error');
      return;
    }
    setRoomFormErrors({});

    setSubmitting(true);
    try {
      const apiRoomType = normalizeRoomTypeForApi(roomType);
      if (roomModal?.mode === 'add') {
        const payload = {
          number: Number(roomNum.trim()) || Date.now(),
          name: roomName.trim(),
          type: apiRoomType,
          capacity: Number(roomCapacity),
          description: roomDesc.trim() || undefined,
        };
        console.log('[BedAllocation - CreateRoom] Request payload:', payload);
        const roomRes = checkResponse(await createRoomApi(roomModal.floorId, payload));
        console.log('[BedAllocation - CreateRoom] API response:', roomRes);
        const createdRoom = unwrapObject<BedApiRoom>(roomRes);
        const roomId = createdRoom?.id;
        const capacity = Math.max(1, Number(roomCapacity) || 1);
        const autoBedType = roomTypeToBedType(apiRoomType);
        let bedsCreated = 0;
        if (roomId) {
          const existingBeds = createdRoom?.beds?.length ?? 0;
          for (let b = existingBeds; b < capacity; b++) {
            await checkResponse(
              await createBedApi(roomId, {
                name: `Bed ${String.fromCharCode(65 + b)}${b + 1}`,
                type: autoBedType,
                status: 'Available',
              })
            );
            bedsCreated++;
          }
        }
        addToast(
          bedsCreated > 0
            ? `Room ${roomNum} added with ${bedsCreated} bed(s) (${autoBedType})`
            : `Room ${roomNum} added under Floor`
        );
      } else if (roomModal?.mode === 'edit' && roomModal.roomId) {
        const payload = {
          name: roomName.trim(),
          capacity: Number(roomCapacity),
          number: Number(roomNum.trim()) || undefined,
          type: apiRoomType,
          description: roomDesc.trim() || undefined,
        };
        console.log('[BedAllocation - UpdateRoom] Request payload:', payload);
        const res = checkResponse(await updateRoomApi(roomModal.roomId, payload));
        console.log('[BedAllocation - UpdateRoom] API response:', res);
        addToast(res?.message ?? `Room ${roomNum} details updated`);
      }
      setRoomModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - RoomSubmit] Error response:', err);
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  // Open Room Modal
  const openRoomModal = (mode: 'add' | 'edit', floorId: string, roomId?: string) => {
    setRoomFormErrors({});
    if (mode === 'add') {
      setRoomName('');
      setRoomNum('');
      setRoomType(normalizeRoomTypeForApi(availableRoomTypes[0] || 'General'));
      setRoomCapacity(2);
      setRoomDesc('');
      setRoomModal({ open: true, mode, floorId });
    } else if (mode === 'edit' && roomId) {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      if (r) {
        setRoomName(r.name);
        setRoomNum(r.number);
        setRoomType(normalizeRoomTypeForApi(r.type));
        setRoomCapacity(r.capacity);
        setRoomDesc(r.description || '');
        setRoomModal({ open: true, mode, floorId, roomId });
      }
    }
  };

  // Bed Submit
  const handleBedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bedName.trim()) return addToast('Bed label is required', 'error');

    const autoBedType = (() => {
      if (bedModal?.mode === 'add') {
        const room = floors.find((f) => f.id === bedModal.floorId)?.rooms.find((r) => r.id === bedModal.roomId);
        return roomTypeToBedType(room?.type || 'General');
      }
      return bedType;
    })();

    const payload = {
      name: bedName.trim(),
      type: autoBedType,
      status: bedStatus,
    };
    setSubmitting(true);
    try {
      if (bedModal?.mode === 'add') {
        console.log('[BedAllocation - CreateBed] Request payload:', payload);
        const res = checkResponse(await createBedApi(bedModal.roomId, payload));
        console.log('[BedAllocation - CreateBed] API response:', res);
        addToast(res?.message ?? `Bed "${bedName}" successfully added`);
      } else if (bedModal?.mode === 'edit' && bedModal.bedId) {
        console.log('[BedAllocation - UpdateBed] Request payload:', payload);
        const res = checkResponse(await updateBedApi(bedModal.bedId, payload));
        console.log('[BedAllocation - UpdateBed] API response:', res);
        addToast(res?.message ?? `Bed "${bedName}" details updated`);
      }
      setBedModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - BedSubmit] Error response:', err);
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  // Open Bed Modal
  const openBedModal = (mode: 'add' | 'edit', floorId: string, roomId: string, bedId?: string) => {
    if (mode === 'add') {
      setBedName('');
      const room = floors.find((f) => f.id === floorId)?.rooms.find((r) => r.id === roomId);
      setBedType(roomTypeToBedType(room?.type || 'General'));
      setBedStatus('Available');
      setBedHasAssignedPatient(false);
      setBedModal({ open: true, mode, floorId, roomId });
    } else if (mode === 'edit' && bedId) {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      const b = r?.beds.find(x => x.id === bedId);
      if (b) {
        setBedName(b.name);
        setBedType(b.type);
        setBedStatus(b.status);
        setBedHasAssignedPatient(!!b.patient);
        setBedModal({ open: true, mode, floorId, roomId, bedId });
      }
    }
  };

  // Delete Action Confirm Trigger
  const triggerDeleteConfirm = (type: 'floor' | 'room' | 'bed', floorId: string, roomId?: string, bedId?: string) => {
    let title = '';
    if (type === 'floor') {
      const f = floors.find(x => x.id === floorId);
      title = `floor "${f?.name}" and all its rooms`;
    } else if (type === 'room') {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      title = `room "${r?.number} - ${r?.name}" and its beds`;
    } else if (type === 'bed') {
      const f = floors.find(x => x.id === floorId);
      const r = f?.rooms.find(x => x.id === roomId);
      const b = r?.beds.find(x => x.id === bedId);
      title = `bed "${b?.name}"`;
    }
    setDeleteConfirm({ type, floorId, roomId, bedId, title });
  };

  // Delete Execution
  const executeDelete = async () => {
    if (!deleteConfirm) return;

    const { type, floorId, roomId, bedId } = deleteConfirm;
    console.log('[BedAllocation - Delete] Request:', { type, floorId, roomId, bedId });

    let hasOccupied = false;
    if (type === 'floor') {
      const f = floors.find((x) => x.id === floorId);
      hasOccupied = f?.rooms.some((r) => r.beds.some((b) => b.status === 'Occupied')) ?? false;
    } else if (type === 'room') {
      const f = floors.find((x) => x.id === floorId);
      const r = f?.rooms.find((x) => x.id === roomId);
      hasOccupied = r?.beds.some((b) => b.status === 'Occupied') ?? false;
    } else if (type === 'bed') {
      const f = floors.find((x) => x.id === floorId);
      const r = f?.rooms.find((x) => x.id === roomId);
      const b = r?.beds.find((x) => x.id === bedId);
      hasOccupied = b?.status === 'Occupied';
    }

    if (hasOccupied) {
      addToast('Cannot delete element with occupied beds! Release patient first.', 'error');
      setDeleteConfirm(null);
      return;
    }

    setSubmitting(true);
    try {
      if (type === 'floor') {
        const res = checkResponse(await deleteFloorApi(floorId));
        console.log('[BedAllocation - DeleteFloor] API response:', res);
        addToast(res?.message ?? 'Floor successfully removed');
      } else if (type === 'room' && roomId) {
        const res = checkResponse(await deleteRoomApi(roomId));
        console.log('[BedAllocation - DeleteRoom] API response:', res);
        addToast(res?.message ?? 'Room successfully removed');
      } else if (type === 'bed' && bedId) {
        const res = checkResponse(await deleteBedApi(bedId));
        console.log('[BedAllocation - DeleteBed] API response:', res);
        addToast(res?.message ?? 'Bed successfully removed');
      }
      setDeleteConfirm(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - Delete] Error response:', err);
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  // --- BED ALLOCATION LOGIC ---

  // Allocate Bed
  const openAllocationModal = async (prefill?: { floorId: string; roomId: string; bedId: string }) => {
    const handoffPatientId = pendingPatientId || sessionStorage.getItem('nexacare_pending_bed_patient') || '';
    const admission = awaitingAdmissions.find((item) => item.patientId === handoffPatientId);
    setSelectedPatientId(handoffPatientId);
    if (admission?.id) {
      sessionStorage.setItem('nexacare_pending_bed_appointment', admission.id);
    }
    sessionStorage.removeItem('nexacare_pending_bed_patient');
    setPendingPatientId('');
    setAdmissionDate(new Date().toISOString().split('T')[0]);
    setAllocationNotes(admission?.admissionReason || '');
    setAllocationFloorId(prefill?.floorId || '');
    setAllocationRoomId(prefill?.roomId || '');
    setAllocationBedId(prefill?.bedId || '');
    setAllocationModalOpen(true);
    try {
      await refreshPatients(floors);
    } catch {
      // waiting list falls back to last loaded patients
    }
  };

  const openDeviceModal = (
    floor: Floor,
    room: Room,
    bed: Bed,
    existingDevice?: IcuDevice | null
  ) => {
    setDeviceModal({
      bedContext: {
        bedId: bed.id,
        bedName: bed.name,
        roomName: `${room.number} - ${room.name}`,
        floorName: `Floor ${floor.number} ${floor.name}`,
      },
      existingDevice,
    });
  };

  const handleAllocationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId) return addToast('Please select a patient', 'error');
    if (!allocationFloorId || !allocationRoomId || !allocationBedId) {
      return addToast('Please manually select floor, room, and bed', 'error');
    }

    const patient = doctorSuggestedPatients.find((p) => p.id === selectedPatientId);
    if (!patient) return addToast('Please select a doctor-recommended patient', 'error');

    const allocatedIds = getAllocatedPatientIds(floors);
    if (allocatedIds.has(selectedPatientId)) {
      return addToast(`${patient.name} is already assigned to a bed! Transfer them instead.`, 'error');
    }

    if (!allocationPlacement.bed || allocationPlacement.bed.status !== 'Available') {
      return addToast('Selected bed is not available. Please choose another bed.', 'error');
    }

    setSubmitting(true);
    try {
      const admissionIso = admissionDate
        ? new Date(`${admissionDate}T00:00:00`).toISOString()
        : new Date().toISOString();
      const admission = awaitingAdmissions.find((item) => item.patientId === selectedPatientId);
      const payload = {
        patientId: Number(selectedPatientId),
        appointmentId: admission?.id ? Number(admission.id) : undefined,
        admissionDate: admissionIso,
        notes: allocationNotes.trim() || undefined,
      };
      console.log('[BedAllocation - AllocateBed] Request payload:', payload);
      const res = checkResponse(await allocateBedApi(allocationBedId, payload));
      console.log('[BedAllocation - AllocateBed] API response:', res);
      const bedLabel = allocationPlacement.bed?.name || 'selected bed';
      const roomLabel = allocationPlacement.room ? formatRoomLabel(allocationPlacement.room) : '';
      const floorLabel = allocationPlacement.floor ? formatFloorLabel(allocationPlacement.floor) : '';
      const locationLabel = [floorLabel, roomLabel, bedLabel].filter(Boolean).join(' · ');
      addToast(
        res?.message ??
        `Successfully allocated ${patient.name} to ${locationLabel || bedLabel}`
      );
      clearBedAllocationHandoff();
      closeAllocationModal();
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - AllocateBed] Error response:', err);
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  // Release Bed Confirm
  const triggerReleaseConfirm = (floorId: string, roomId: string, bedId: string, patientName: string) => {
    setReleaseConfirm({ floorId, roomId, bedId, patientName });
  };

  const executeRelease = async () => {
    if (!releaseConfirm) return;
    const { bedId } = releaseConfirm;

    const payload = {
      dischargeNotes: 'Patient released from bed',
    };
    console.log('[BedAllocation - ReleaseBed] Request payload:', payload);
    setSubmitting(true);
    try {
      const res = checkResponse(await releaseBedApi(bedId, payload));
      console.log('[BedAllocation - ReleaseBed] API response:', res);
      addToast(res?.message ?? 'Successfully released patient from bed');
      setReleaseConfirm(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - ReleaseBed] Error response:', err);
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  // Transfer Bed
  const openTransferModal = (sourceFloorId: string, sourceRoomId: string, sourceBedId: string) => {
    setTargetFloorId('');
    setTargetRoomId('');
    setTargetBedId('');
    setTransferModal({ open: true, sourceFloorId, sourceRoomId, sourceBedId });
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetFloorId || !targetRoomId || !targetBedId) {
      return addToast('Please select the complete destination location', 'error');
    }
    if (!transferModal) return;

    const { sourceBedId } = transferModal;

    const payload = {
      sourceBedId: Number(sourceBedId),
      targetBedId: Number(targetBedId),
    };
    console.log('[BedAllocation - TransferBed] Request payload:', payload);
    setSubmitting(true);
    try {
      const res = checkResponse(await transferBedApi(payload));
      console.log('[BedAllocation - TransferBed] API response:', res);
      addToast(res?.message ?? 'Successfully transferred patient');
      setTransferModal(null);
      await refreshAfterMutation();
    } catch (err) {
      console.error('[BedAllocation - TransferBed] Error response:', err);
      showApiError(err);
    } finally {
      setSubmitting(false);
    }
  };

  // --- FILTERS & HIERARCHY TREE LOGIC ---
  const filteredFloors = useMemo(() => {
    return (apiFilteredFloors ?? floors).map(f => {
      const floorMatchesQuery = searchQuery.trim()
        ? f.name.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        f.type.toLowerCase().includes(searchQuery.toLowerCase().trim())
        : false;

      const matchedRooms = f.rooms.map(r => {
        const matchedBeds = r.beds.filter(b => {
          // Status filter
          if (statusFilter !== 'All' && b.status !== statusFilter) return false;

          // Search query match (patient name, patient id, bed ID)
          if (searchQuery.trim() && !floorMatchesQuery) {
            const query = searchQuery.toLowerCase().trim();
            const matchesPatient = b.patient?.name.toLowerCase().includes(query) || b.patient?.id.toLowerCase().includes(query);
            const matchesBed = b.name.toLowerCase().includes(query) || b.id.toLowerCase().includes(query);
            if (!matchesPatient && !matchesBed) return false;
          }
          return true;
        });

        // Room Type filter
        if (roomTypeFilter !== 'All' && normalizeRoomTypeForApi(r.type) !== roomTypeFilter) return null;

        // Search query match on room metadata
        if (searchQuery.trim() && !floorMatchesQuery && matchedBeds.length === 0) {
          const query = searchQuery.toLowerCase().trim();
          const matchesRoom = r.number.toLowerCase().includes(query) || r.name.toLowerCase().includes(query) || r.type.toLowerCase().includes(query);
          if (!matchesRoom) return null;
        }

        return { ...r, beds: matchedBeds };
      }).filter((r): r is Room => r !== null);

      return { ...f, rooms: matchedRooms };
    }).filter(f => {
      // Only show floor if it matches search or has visible rooms
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const floorMatches = f.name.toLowerCase().includes(query) || f.type.toLowerCase().includes(query);
        return floorMatches || f.rooms.length > 0;
      }
      return f.rooms.length > 0 || roomTypeFilter === 'All';
    });
  }, [floors, apiFilteredFloors, searchQuery, statusFilter, roomTypeFilter]);

  // --- ANALYTICS CHARTS GENERATORS ---
  const occupancyPieData = [
    { name: 'Occupied', value: kpis.occupied, color: '#f43f5e' },
    { name: 'Available', value: kpis.available, color: '#10b981' },
    { name: 'Reserved', value: kpis.reserved, color: '#f59e0b' },
    { name: 'Cleaning', value: kpis.cleaning, color: '#3b82f6' },
    { name: 'Maintenance', value: kpis.maintenance, color: '#64748b' }
  ].filter(d => d.value > 0);

  const floorwiseOccupancyData = floors.map(f => {
    let total = 0;
    let occ = 0;
    f.rooms.forEach(r => {
      r.beds.forEach(b => {
        total++;
        if (b.status === 'Occupied') occ++;
      });
    });
    return {
      name: f.name,
      Beds: total,
      Occupied: occ,
      Rate: total > 0 ? Math.round((occ / total) * 100) : 0
    };
  });

  const icuBedsStats = useMemo(() => {
    if (icuAnalytics) {
      return [
        { name: 'ICU Beds Occupied', value: icuAnalytics.occupied_icu_beds, color: '#f43f5e' },
        { name: 'ICU Beds Available', value: icuAnalytics.available_icu_beds, color: '#10b981' },
      ];
    }
    let total = 0;
    let occ = 0;
    floors.forEach((f) => {
      f.rooms.forEach((r) => {
        r.beds.forEach((b) => {
          if (b.type === 'ICU') {
            total++;
            if (b.status === 'Occupied') occ++;
          }
        });
      });
    });
    return [
      { name: 'ICU Beds Occupied', value: occ, color: '#f43f5e' },
      { name: 'ICU Beds Available', value: total - occ, color: '#10b981' },
    ];
  }, [floors, icuAnalytics]);

  // --- EXPORT MODAL & FILTERED API HANDLER ---
  const [exportModalOpen, setExportModalOpen] = useState(false);

  useOverlayScrollLockAny(!!releaseConfirm, !!deleteConfirm, exportModalOpen);
  const [exportFormat, setExportFormat] = useState<'csv' | 'excel' | 'json'>('csv');
  const [exportFloorId, setExportFloorId] = useState<string>('');
  const [exportRoomId, setExportRoomId] = useState<string>('');
  const [exportStatus, setExportStatus] = useState<string>('');
  const [exportBedType, setExportBedType] = useState<string>('');
  const [isExporting, setIsExporting] = useState(false);

  const runLocalExport = () => {
    let filteredFloors = floors;
    if (exportFloorId) {
      filteredFloors = filteredFloors.filter((f) => String(f.id) === String(exportFloorId));
    }

    const rows: Array<{
      floor: string;
      roomNumber: string;
      roomType: string;
      bedId: string;
      bedType: string;
      status: string;
      patientId: string;
      patientName: string;
      disease: string;
      admissionDate: string;
    }> = [];

    filteredFloors.forEach((f) => {
      let filteredRooms = f.rooms;
      if (exportRoomId) {
        filteredRooms = filteredRooms.filter((r) => String(r.id) === String(exportRoomId));
      }
      filteredRooms.forEach((r) => {
        let filteredBeds = r.beds;
        if (exportStatus && exportStatus !== 'All') {
          filteredBeds = filteredBeds.filter((b) => b.status.toLowerCase() === exportStatus.toLowerCase());
        }
        if (exportBedType && exportBedType !== 'All') {
          filteredBeds = filteredBeds.filter((b) => b.type.toLowerCase() === exportBedType.toLowerCase());
        }
        filteredBeds.forEach((b) => {
          const p = b.patient;
          rows.push({
            floor: f.name,
            roomNumber: r.number,
            roomType: r.type,
            bedId: b.id,
            bedType: b.type,
            status: b.status,
            patientId: p?.id || '',
            patientName: p?.name || '',
            disease: p?.disease || '',
            admissionDate: p?.admissionDate || '',
          });
        });
      });
    });

    const filename = `NexaCare_Beds_Report_${new Date().toISOString().split('T')[0]}`;

    if (exportFormat === 'json') {
      const jsonStr = JSON.stringify(rows, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${filename}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } else {
      let csvContent = 'Floor,Room Number,Room Type,Bed ID,Bed Type,Status,Patient ID,Patient Name,Disease,Admission Date\n';
      rows.forEach((row) => {
        const csvRow = [
          row.floor,
          row.roomNumber,
          row.roomType,
          row.bedId,
          row.bedType,
          row.status,
          row.patientId,
          row.patientName,
          row.disease,
          row.admissionDate,
        ]
          .map((val) => `"${val}"`)
          .join(',');
        csvContent += csvRow + '\n';
      });

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${filename}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  const handleExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsExporting(true);

    try {
      const apiParams: Record<string, any> = {
        format: exportFormat,
      };
      if (exportFloorId) apiParams.floor_id = Number(exportFloorId) || exportFloorId;
      if (exportStatus && exportStatus !== 'All') apiParams.status = exportStatus;
      if (exportRoomId) apiParams.room_id = Number(exportRoomId) || exportRoomId;
      if (exportBedType && exportBedType !== 'All') apiParams.bed_type = exportBedType;

      const result = await exportBedAllocationApi(apiParams);
      const blob = result && 'blob' in result ? result.blob : result;
      let downloaded = false;

      if (blob instanceof Blob) {
        const isJson = blob.type.includes('application/json');
        if (isJson && exportFormat !== 'json') {
          // If server returned a JSON schema array wrapped in a blob
          try {
            const text = await blob.text();
            const parsed = JSON.parse(text);
            const rowsData = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed) ? parsed : null;
            if (rowsData && rowsData.length > 0) {
              let csvContent = 'Floor,Room Number,Room Type,Bed ID,Bed Name,Bed Type,Status,Patient ID,Patient Code,Patient Name,Disease,Admission Date\n';
              rowsData.forEach((row: any) => {
                const csvRow = [
                  row.floor ?? '',
                  row.room_number ?? '',
                  row.room_type ?? '',
                  row.bed_id ?? '',
                  row.bed_name ?? '',
                  row.bed_type ?? '',
                  row.status ?? '',
                  row.patient_id ?? '',
                  row.patient_code ?? '',
                  row.patient_name ?? '',
                  row.disease ?? '',
                  row.admission_date ?? '',
                ].map((val) => `"${String(val).replace(/"/g, '""')}"`).join(',');
                csvContent += csvRow + '\n';
              });

              const csvBlob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(csvBlob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `NexaCare_Bed_Allocation_Export_${new Date().toISOString().split('T')[0]}.${exportFormat === 'excel' ? 'xlsx' : 'csv'}`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
              downloaded = true;
            }
          } catch {
            // fallback to standard blob download below
          }
        }

        if (!downloaded) {
          let fileExt = exportFormat === 'excel' ? 'xlsx' : exportFormat === 'json' ? 'json' : 'csv';
          if (blob.type.includes('json')) {
            fileExt = 'json';
          } else if (blob.type.includes('excel') || blob.type.includes('spreadsheet') || blob.type.includes('officedocument')) {
            fileExt = 'xlsx';
          } else if (blob.type.includes('csv')) {
            fileExt = 'csv';
          }

          const filename = (result && 'filename' in result && result.filename) || `NexaCare_Bed_Allocation_Export_${new Date().toISOString().split('T')[0]}.${fileExt}`;
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }

        addToast(`Bed allocation data exported successfully as ${exportFormat.toUpperCase()}!`, 'success');
        setExportModalOpen(false);
      } else {
        runLocalExport();
        addToast(`Bed allocation data exported successfully as ${exportFormat.toUpperCase()}!`, 'success');
        setExportModalOpen(false);
      }
    } catch (err) {
      console.warn('[BedAllocation] API export failed, falling back to local dataset export:', err);
      runLocalExport();
      addToast(`Bed allocation data exported successfully as ${exportFormat.toUpperCase()}!`, 'success');
      setExportModalOpen(false);
    } finally {
      setIsExporting(false);
      // Automatically refetch live bed allocation data so the view stays freshly updated
      try {
        await refreshForActiveTab();
      } catch (refreshErr) {
        console.warn('[BedAllocation] Post-export refresh notice:', refreshErr);
      }
    }
  };

  return (
    <ResponsiveLayout className="w-full min-w-0 max-w-[1600px] 2xl:max-w-[1800px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 sm:space-y-8 text-neutral-800 dark:text-neutral-200 pb-12 sm:pb-16" fullWidth padding="none">
      {/* --- HEADER SECTION --- */}
      <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:flex-wrap sm:justify-between sm:items-start md:items-center border-b border-white/15 pb-3 sm:pb-4 min-w-0">
        <div className="min-w-0 flex-1 [&>div]:!mb-0">
          <PageHeader
            title={t("bedAllocationPage.page.title")}
            subtitle={t("bedAllocationPage.page.subtitle")}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end shrink-0">
          <RefreshButton
            onRefresh={refreshForActiveTab}
            loading={activeTab === 'analytics' ? isLogsLoading : loading}
          />
          <button
            onClick={() => navigate(`/${activeRole}/room-charges-setup`)}
            className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-bold shadow-sm transition-all cursor-pointer shrink-0"
          >
            <IndianRupee className="h-4 w-4 text-neutral-400 dark:text-neutral-400 shrink-0" />
            {t('bedAllocationPage.actions.roomChargesSetup')}
          </button>
          <button
            onClick={() => openFloorModal('add')}
            className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white text-xs font-bold shadow-sm transition-all cursor-pointer shrink-0"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {t('bedAllocationPage.actions.addFloor')}
          </button>
          <button
            onClick={() => setExportModalOpen(true)}
            className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-bold shadow-sm transition-all cursor-pointer shrink-0"
          >
            <Download className="h-4 w-4 text-neutral-400 dark:text-neutral-400" />
            {t('bedAllocationPage.actions.exportData')}
          </button>
        </div>
      </div>

      {loading && (
        <div className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-4 sm:p-5 text-center text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 font-bold flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 shadow-inner animate-pulse min-w-0">
          <Loader2 className="h-5 w-5 text-[#5B2D6E] dark:text-purple-400 animate-spin shrink-0" />
          <span className="break-words">{t("bedAllocationPage.page.loading")}</span>
        </div>
      )}

      {/* --- KPI STAT CARDS --- */}
      <BentoGrid className="!grid !grid-cols-2 md:!grid-cols-4 xl:!grid-cols-8 !gap-2 sm:!gap-2.5 lg:!gap-3 min-w-0">
        {/* Floors */}
        <BentoCell>
          <StatCard
            title={t("bedAllocationPage.kpis.totalFloors")}
            value={kpis.totalFloors}
            icon={Layers}
            color="purple"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>

        {/* Rooms */}
        <BentoCell>
          <StatCard
            title={t("bedAllocationPage.kpis.totalRooms")}
            value={kpis.totalRooms}
            icon={Home}
            color="blue"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>

        {/* Beds */}
        <BentoCell>
          <StatCard
            title={t("bedAllocationPage.kpis.totalBeds")}
            value={kpis.totalBeds}
            icon={Bed}
            color="indigo"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>

        {/* Occupied */}
        <BentoCell>
          <StatCard
            title={t("bedAllocationPage.kpis.occupied")}
            value={kpis.occupied}
            icon={Activity}
            color="rose"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>

        {/* Available */}
        <BentoCell>
          <StatCard
            title={t("bedAllocationPage.kpis.available")}
            value={kpis.available}
            icon={CheckCircle2}
            color="emerald"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>

        {/* Reserved */}
        <BentoCell>
          <StatCard
            title={t("bedAllocationPage.kpis.reserved")}
            value={kpis.reserved}
            icon={Clock}
            color="amber"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>

        {/* Maintenance / Cleaning */}
        <BentoCell>
          <StatCard
            title={t("bedAllocationPage.kpis.maintClean")}
            value={kpis.maintClean}
            icon={Wrench}
            color="neutral"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>

        {/* Utilization Percentage */}
        <BentoCell>
          <StatCard
            title={t("bedAllocationPage.kpis.utilization")}
            value={`${kpis.utilizationPercentage}%`}
            icon={TrendingUp}
            color="teal"
            className="cursor-pointer transition-all duration-200 h-full hover:scale-[1.02]"
            role="button"
            tabIndex={0}
          />
        </BentoCell>
      </BentoGrid>

      {awaitingAdmissions.length > 0 && (
        <section className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 rounded-2xl p-4 sm:p-5 shadow-sm min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-amber-950 dark:text-amber-100 flex items-center gap-2 break-words">
                  <BadgeCheck className="h-4.5 w-4.5 shrink-0 text-amber-700 dark:text-amber-400" />
                  {t("bedAllocationPage.pending.title")}
                </h2>
                <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-black text-white shrink-0 tabular-nums shadow-xs">
                  {pendingAdmissionSearch.trim()
                    ? `${filteredAwaitingAdmissions.length} of ${awaitingAdmissions.length}`
                    : awaitingAdmissions.length}
                </span>
              </div>
            </div>

            <div className="relative w-full sm:w-72 shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-600 dark:text-amber-400 pointer-events-none" />
              <input
                type="text"
                placeholder={t("bedAllocationPage.pending.searchPlaceholder")}
                value={pendingAdmissionSearch}
                onChange={(e) => setPendingAdmissionSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-2 text-xs bg-white dark:bg-neutral-900 border border-amber-300/80 dark:border-amber-900/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/40 text-amber-950 dark:text-amber-100 placeholder-amber-700/50 dark:placeholder-amber-400/40 shadow-xs"
              />
              {pendingAdmissionSearch && (
                <button
                  type="button"
                  onClick={() => setPendingAdmissionSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-amber-500 hover:text-amber-700 dark:hover:text-amber-300 p-0.5 cursor-pointer"
                  title={t("bedAllocationPage.actions.clearSearch")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {filteredAwaitingAdmissions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-amber-200 dark:border-amber-900/40 bg-white dark:bg-neutral-900/80 px-4 py-8 text-center">
              <Search className="h-7 w-7 text-amber-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-amber-950 dark:text-amber-100">{t("bedAllocationPage.pending.noMatchTitle")}</p>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                No pending admissions match "{pendingAdmissionSearch}". Try searching with a different patient name.
              </p>
              <button
                type="button"
                onClick={() => setPendingAdmissionSearch('')}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all cursor-pointer shadow-sm"
              >
                <X className="h-3.5 w-3.5" />
                Clear Search Filter
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/40 bg-white dark:bg-neutral-900 shadow-sm overflow-hidden min-w-0">
              {filteredAwaitingAdmissions.length > 5 && (
                <p className="px-4 py-2 text-[11px] font-semibold text-amber-900 dark:text-amber-200 border-b border-amber-100 dark:border-amber-900/30 bg-amber-50/90 dark:bg-amber-950/30">
                  Showing {filteredAwaitingAdmissions.length} pending admissions — scroll to view all
                </p>
              )}
              <div className="overflow-x-auto overflow-y-auto max-h-[min(28rem,65vh)] overscroll-contain scroll-smooth [scrollbar-width:thin] [scrollbar-color:#d97706_#fffbeb] dark:[scrollbar-color:#b45309_#1c1917]">
                <table className="w-full min-w-[1060px] text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-amber-100/95 dark:bg-neutral-800">
                    <tr className="border-b-2 border-amber-200 dark:border-neutral-700/80">
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider text-center w-14">
                        {t("bedAllocationPage.pending.table.srNo")}
                      </th>
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider min-w-[10rem]">
                        {t("bedAllocationPage.pending.table.patient")}
                      </th>
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider min-w-[10.5rem]">
                        {t("bedAllocationPage.pending.table.appointment")}
                      </th>
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider min-w-[8.5rem]">
                        {t("bedAllocationPage.pending.table.suggestedBy")}
                      </th>
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider min-w-[12rem]">
                        {t("bedAllocationPage.pending.table.diagnosis")}
                      </th>
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider min-w-[8.5rem]">
                        {t("bedAllocationPage.pending.table.ward")}
                      </th>
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider w-20 text-center">
                        {t("bedAllocationPage.pending.table.los")}
                      </th>
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider min-w-[9rem]">
                        {t("bedAllocationPage.pending.table.status")}
                      </th>
                      <th className="py-3 px-3.5 text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider w-32 text-center">
                        {t("bedAllocationPage.pending.table.action")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-amber-100/70 dark:divide-neutral-800">
                    {filteredAwaitingAdmissions.map((item, index) => (
                      <tr
                        key={item.id}
                        className={`align-middle text-xs transition-colors hover:bg-amber-50/80 dark:hover:bg-neutral-800/80 ${
                          index % 2 === 1 ? 'bg-amber-50/25 dark:bg-neutral-850/60' : 'bg-white dark:bg-neutral-900'
                        }`}
                      >
                        <td className="py-3.5 px-3.5 text-center font-extrabold text-amber-800 dark:text-amber-400 tabular-nums">
                          {index + 1}
                        </td>
                        <td className="py-3.5 px-3.5">
                          <div className="font-bold text-xs text-neutral-900 dark:text-white leading-snug break-words">
                            {item.patientName}
                          </div>
                          {item.patientId && (
                            <div className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 mt-0.5">
                              ID: <span className="font-mono text-neutral-600 dark:text-neutral-300">{item.patientId}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3.5">
                          <div className="font-bold text-xs text-neutral-900 dark:text-white leading-tight">
                            {item.appointmentNumber}
                          </div>
                          {item.admissionNumber && (
                            <div className="text-[10px] font-bold text-amber-800 dark:text-amber-400 mt-0.5">
                              Adm: <span className="font-mono">{item.admissionNumber}</span>
                            </div>
                          )}
                          {item.appointmentDate && (
                            <div className="text-[10px] font-medium text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1">
                              <Clock className="h-3 w-3 text-neutral-400 shrink-0" />
                              <span>{item.appointmentDate}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3.5">
                          <div className="font-semibold text-xs text-neutral-800 dark:text-neutral-200 break-words leading-snug">
                            {item.doctorName}
                          </div>
                          {item.appointmentType && (
                            <div className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-0.5 capitalize">
                              {item.appointmentType}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3.5">
                          <div className="font-bold text-xs text-neutral-900 dark:text-white leading-snug break-words">
                            {item.diagnosis || '—'}
                          </div>
                          {item.admissionReason && (
                            <div className="text-[10px] text-neutral-600 dark:text-neutral-400 mt-0.5 line-clamp-2 leading-relaxed break-words">
                              {item.admissionReason}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3.5">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700/60 text-[11px] font-medium text-neutral-700 dark:text-neutral-300 break-words leading-tight">
                            {item.recommendedWard || 'Any suitable ward'}
                          </span>
                        </td>
                        <td className="py-3.5 px-3.5 text-center">
                          {item.expectedLos != null ? (
                            <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 font-bold text-xs tabular-nums">
                              {item.expectedLos}d
                            </span>
                          ) : (
                            <span className="text-neutral-400 text-xs">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 text-[10px] font-bold text-amber-900 dark:text-amber-200 whitespace-nowrap shadow-2xs">
                            <Hospital className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                            {item.admissionStatus
                              ? (item.admissionStatus.toLowerCase() === 'admit recommended' ? t('bedAllocationPage.actions.admitRecommended') : item.admissionStatus)
                              : item.appointmentType || t('bedAllocationPage.actions.admitRecommended')}
                          </span>
                        </td>
                        <td className="py-3.5 px-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              sessionStorage.setItem('nexacare_pending_bed_patient', item.patientId);
                              sessionStorage.setItem('nexacare_pending_bed_appointment', item.id);
                              setPendingPatientId(item.patientId);
                            }}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white px-3.5 py-1.5 text-xs font-bold transition-all shadow-sm hover:shadow cursor-pointer whitespace-nowrap"
                          >
                            <Bed className="h-3.5 w-3.5 shrink-0" />
                            {t('bedAllocationPage.actions.allocate')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* --- DASHBOARD TAB NAVIGATION --- */}
      <div className="inline-flex w-full sm:w-auto bg-[#F1F5F9] dark:bg-neutral-800 p-1  rounded-2xl border border-neutral-200 dark:border-neutral-800/70 shadow-sm gap-1 min-w-0">
        <button
          onClick={() => setActiveTab('infrastructure')}
          className={`flex flex-1 sm:flex-none items-center justify-center gap-2 px-5 sm:px-7 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold tracking-wide transition-all duration-200 cursor-pointer whitespace-nowrap ${activeTab === 'infrastructure'
            ? 'bg-white dark:bg-neutral-900 text-[#5B2D6E] dark:text-purple-400 shadow-sm border border-neutral-200 dark:border-neutral-800/60'
            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:text-neutral-300'
            }`}
        >
          <Layers className={`h-4 w-4 shrink-0 ${activeTab === 'infrastructure' ? 'text-[#5B2D6E] dark:text-purple-400' : 'text-neutral-400 dark:text-neutral-400'}`} />
          {t('bedAllocationPage.structure.hospitalInfraTree')}
        </button>
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex flex-1 sm:flex-none items-center justify-center gap-2 px-5 sm:px-7 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold tracking-wide transition-all duration-200 cursor-pointer whitespace-nowrap ${activeTab === 'analytics'
            ? 'bg-white dark:bg-neutral-900 text-[#5B2D6E] dark:text-purple-400 shadow-sm border border-neutral-200 dark:border-neutral-800/60'
            : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:text-neutral-300'
            }`}
        >
          <TrendingUp className={`h-4 w-4 shrink-0 ${activeTab === 'analytics' ? 'text-[#5B2D6E] dark:text-purple-400' : 'text-neutral-400 dark:text-neutral-400'}`} />
          {t('bedAllocationPage.structure.activityLogs')}
        </button>
      </div>

      {/* --- ANALYTICS VIEW --- */}
      {activeTab === 'analytics' && (
        <div className="w-full min-w-0">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-3xl p-4 sm:p-6 shadow-sm flex flex-col relative overflow-hidden min-w-0">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-neutral-800 dark:text-neutral-200 leading-tight break-words">{t("bedAllocationPage.tabs.activityLogs", "Activity Log")}</h3>
              <p className="text-neutral-400 dark:text-neutral-400 text-xs mt-1.5 font-medium break-words">{t('bedAllocationPage.activity.subtitle', t('bedAllocationPage.forms.auditTimeline', 'Audit timeline and bed history'))}</p>
            </div>
            <div className="mt-4 sm:mt-6 flex-1 overflow-x-auto min-w-0 -mx-1 px-1">
              <InlineRefreshing isRefreshing={isLogsFetching && !isLogsLoading} />

              {isLogsLoading ? (
                <TableLoadingSkeleton rows={5} columns={7} />
              ) : logsError ? (
                <QueryErrorState
                  error={logsError}
                  onRetry={() => refetchLogs()}
                  message="Failed to load activity logs"
                />
              ) : logs.length === 0 ? (
                <EmptyDataState
                  title="No Activity Logs"
                  description="No activity logs found for the current period."
                  icon={<Activity className="h-8 w-8 text-muted-foreground" />}
                />
              ) : (
                <table className="w-full text-left border-collapse min-w-[640px] sm:min-w-[800px]">
                  <thead>
                    <tr className="border-b border-neutral-200 dark:border-neutral-800">
                      <th className="py-3 px-4 text-[11px] font-extrabold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider w-40">{t("bedAllocationPage.activity.table.type", "Type")}</th>
                      <th className="py-3 px-4 text-[11px] font-extrabold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">{t("bedAllocationPage.activity.table.message", "Message")}</th>
                      <th className="py-3 px-4 text-[11px] font-extrabold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">{t('bedAllocationPage.activity.table.floor', t('bedAllocationPage.forms.floor', 'Floor'))}</th>
                      <th className="py-3 px-4 text-[11px] font-extrabold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">{t('bedAllocationPage.activity.table.room', t('bedAllocationPage.forms.room', 'Room'))}</th>
                      <th className="py-3 px-4 text-[11px] font-extrabold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">{t('bedAllocationPage.activity.table.bed', t('bedAllocationPage.forms.bed', 'Bed'))}</th>
                      <th className="py-3 px-4 text-[11px] font-extrabold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">{t('common.patient', 'Patient')}</th>
                      <th className="py-3 px-4 text-[11px] font-extrabold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider w-48">{t("bedAllocationPage.activity.table.timestamp", "Timestamp")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/80 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase tracking-wider ${log.type === 'allocation' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                            log.type === 'release' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                              log.type === 'transfer' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                'bg-neutral-50 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800'
                            }`}>
                            {log.type === 'allocation' ? <UserPlus className="h-3 w-3" /> :
                              log.type === 'release' ? <UserMinus className="h-3 w-3" /> :
                                log.type === 'transfer' ? <Move className="h-3 w-3" /> :
                                  <Info className="h-3 w-3" />}
                            {log.type}
                          </div>
                        </td>
                        <td className="py-3 px-4 min-w-[10rem]">
                          <p className="text-[13px] font-bold text-neutral-700 dark:text-neutral-300 leading-relaxed break-words">{log.message}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[12px] font-bold text-neutral-700 dark:text-neutral-300 break-words">{log.floorName ?? '-'}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[12px] font-bold text-neutral-700 dark:text-neutral-300 break-words">{log.roomName ?? '-'}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[12px] font-bold text-neutral-700 dark:text-neutral-300 break-words">{log.bedName ?? '-'}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[12px] font-bold text-neutral-700 dark:text-neutral-300 break-words">{log.patientName ?? '-'}</span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-bold flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-400" />
                            {log.timestamp}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- INFRASTRUCTURE VIEW --- */}
      {activeTab === 'infrastructure' && (
        <div id="bed-inventory" className="w-full min-w-0 space-y-4 sm:space-y-6">

          {/* Search/Filter Bar */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="relative flex-1 w-full min-w-0">
              <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-neutral-400 dark:text-neutral-400" />
              <input
                type="text"
                placeholder={t("bedAllocationPage.filters.searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-[#5B2D6E] dark:border-purple-400 focus:bg-white dark:bg-neutral-900 transition-all shadow-inner placeholder:text-neutral-400 dark:text-neutral-400 font-medium"
              />
            </div>

            <div className="flex flex-wrap items-stretch sm:items-center gap-2 sm:gap-3 w-full xl:w-auto min-w-0">
              {/* Status Filter */}
              <div className="flex-1 min-w-0 sm:flex-none flex items-center gap-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 focus-within:border-[#5B2D6E] dark:border-purple-400 focus-within:bg-white dark:bg-neutral-900 transition-all shadow-inner sm:min-w-[130px]">
                <Filter className="h-4 w-4 text-neutral-400 dark:text-neutral-400 shrink-0" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full border-none bg-transparent py-0.5 text-xs font-bold text-neutral-600 dark:text-neutral-400 focus:outline-none cursor-pointer"
                >
                  <option value="All">{t("bedAllocationPage.filters.allStatus")}</option>
                  <option value="Available">{t("bedAllocationPage.kpis.available")}</option>
                  <option value="Occupied">{t("bedAllocationPage.kpis.occupied")}</option>
                  <option value="Reserved">{t("bedAllocationPage.kpis.reserved")}</option>
                  <option value="Cleaning">{t("bedAllocationPage.filters.statusCleaning")}</option>
                  <option value="Maintenance">{t("bedAllocationPage.filters.statusMaintenance")}</option>
                </select>
              </div>

              {/* Room Type Filter */}
              <div className="flex-1 min-w-0 sm:flex-none flex items-center gap-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 focus-within:border-[#5B2D6E] dark:border-purple-400 focus-within:bg-white dark:bg-neutral-900 transition-all shadow-inner sm:min-w-[130px]">
                <Filter className="h-4 w-4 text-neutral-400 dark:text-neutral-400 shrink-0" />
                <select
                  value={roomTypeFilter}
                  onChange={(e) => setRoomTypeFilter(e.target.value)}
                  className="w-full border-none bg-transparent py-0.5 text-xs font-bold text-neutral-600 dark:text-neutral-400 focus:outline-none cursor-pointer"
                >
                  <option value="All">{t("bedAllocationPage.filters.allRoomTypes")}</option>
                  {API_ROOM_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              {/* Clear filters */}
              {(searchQuery || statusFilter !== 'All' || roomTypeFilter !== 'All') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('All');
                    setRoomTypeFilter('All');
                  }}
                  className="px-4 py-2 border border-rose-200 text-rose-500 hover:bg-rose-50 transition-all font-bold text-xs rounded-xl cursor-pointer shrink-0"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* Tree Hierarchy Structure - Floors list */}
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 px-1 min-w-0">
            <span className="text-xs font-black text-neutral-400 dark:text-neutral-400 uppercase tracking-widest break-words">
              {t('bedAllocationPage.structure.floorDirectory')}
            </span>
            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              <button
                onClick={expandAllFloors}
                className="flex flex-1 sm:flex-none items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-300 shadow-sm cursor-pointer hover:shadow min-w-0"
              >
                {t('bedAllocationPage.structure.expandAll')}
              </button>
              <button
                onClick={collapseAllFloors}
                className="flex flex-1 sm:flex-none items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-300 shadow-sm cursor-pointer hover:shadow min-w-0"
              >
                {t('bedAllocationPage.structure.collapseAll')}
              </button>
            </div>
          </div>            {filteredFloors.length === 0 ? (
            <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-12 text-center shadow-sm space-y-3">
              <div className="h-16 w-16 rounded-full bg-neutral-50 dark:bg-neutral-800 flex items-center justify-center text-neutral-400 dark:text-neutral-400 mx-auto border border-neutral-100 dark:border-neutral-800">
                <Bed className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-neutral-800 dark:text-neutral-200">{t("bedAllocationPage.directory.noMatchTitle")}</h3>
              <p className="text-neutral-400 dark:text-neutral-400 text-sm max-w-sm mx-auto font-medium">
                {t("bedAllocationPage.directory.noMatchDesc")}
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('All');
                  setRoomTypeFilter('All');
                }}
                className="px-4 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredFloors.map(floor => {
                const isExpanded = !!expandedFloors[floor.id];

                // Compute floor occupied and available count
                let fBeds = 0;
                let fOccupied = 0;
                floor.rooms.forEach(r => {
                  r.beds.forEach(b => {
                    fBeds++;
                    if (b.status === 'Occupied') fOccupied++;
                  });
                });
                const fRate = fBeds > 0 ? Math.round((fOccupied / fBeds) * 100) : 0;

                return (
                  <div key={floor.id} className="bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-3xl shadow-sm overflow-hidden transition-all duration-300 hover:shadow-md">
                    {/* Floor Header card */}
                    <div className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-neutral-100 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800/40 min-w-0">
                      <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 min-w-0">
                        <button
                          onClick={() => toggleFloor(floor.id)}
                          className="p-2 rounded-xl hover:bg-neutral-200 text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:text-neutral-200 transition-colors shrink-0"
                        >
                          {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <span className="text-[10px] font-black uppercase px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg shrink-0">
                              {t("bedAllocationPage.floor.floorNumber", { number: floor.number })}
                            </span>
                            <h3 className="text-base sm:text-lg font-black text-neutral-800 dark:text-neutral-200 break-all sm:break-words">{floor.name}</h3>
                          </div>
                          <p className="text-xs text-neutral-400 dark:text-neutral-400 font-bold mt-1 break-words"><ExpandableText text={floor.description || t("bedAllocationPage.floor.noDescription")} maxLength={50} /></p>
                        </div>
                      </div>

                      {/* Floor statistics & Quick actions */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 flex-wrap w-full xl:w-auto min-w-0">
                        {/* occupancy progress bar */}
                        <div className="flex items-center gap-2 sm:gap-3 text-xs font-bold text-neutral-500 dark:text-neutral-400 w-full sm:w-auto min-w-0">
                          <span className="shrink-0">{t("bedAllocationPage.floor.occupancy")} </span>
                          <div className="flex-1 sm:flex-none sm:w-28 min-w-[4rem] bg-neutral-200 h-3 rounded-full overflow-hidden shadow-inner">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${fRate > 80 ? 'bg-rose-500' : fRate > 50 ? 'bg-amber-500' : 'bg-emerald-500'
                                }`}
                              style={{ width: `${fRate}%` }}
                            />
                          </div>
                          <span className="text-neutral-800 dark:text-neutral-200 font-black">{fRate}%</span>
                        </div>

                        <div className="h-4 w-px bg-neutral-200 hidden sm:block" />

                        {/* Counters */}
                        <div className="text-xs font-bold text-neutral-500 dark:text-neutral-400 shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>{t("bedAllocationPage.floor.rooms")} <strong className="text-neutral-800 dark:text-neutral-200">{floor.rooms.length}</strong></span>
                          <span>{t("bedAllocationPage.floor.beds")} <strong className="text-neutral-800 dark:text-neutral-200">{fBeds}</strong></span>
                        </div>

                        <div className="h-px sm:h-4 w-full sm:w-px bg-neutral-200 shrink-0" />

                        {/* Controls */}
                        <div className="flex items-center gap-2 bg-neutral-100/60 p-1 rounded-xl self-start sm:self-center shrink-0">
                          <button
                            onClick={() => openRoomModal('add', floor.id)}
                            className="p-2 rounded-lg hover:bg-white dark:bg-neutral-900 hover:text-[#5B2D6E] dark:text-purple-400 text-[#5B2D6E] dark:text-purple-400 hover:shadow-xs transition-all"
                            title={t("bedAllocationPage.actions.addRoom")}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openFloorModal('edit', floor.id)}
                            className="p-2 rounded-lg hover:bg-white dark:bg-neutral-900 hover:text-neutral-800 dark:text-neutral-200 text-neutral-600 dark:text-neutral-400 hover:shadow-xs transition-all"
                            title={t("bedAllocationPage.actions.editFloor")}
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => triggerDeleteConfirm('floor', floor.id)}
                            className="p-2 rounded-lg hover:bg-rose-50 hover:text-rose-650 text-rose-500 transition-all"
                            title={t("bedAllocationPage.actions.deleteFloor")}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Floor Content: Rooms list */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: 'auto' }}
                          exit={{ height: 0 }}
                          className="overflow-hidden border-t border-neutral-100 dark:border-neutral-800"
                        >
                          {floor.rooms.length === 0 ? (
                            <div className="p-6 text-center text-neutral-400 dark:text-neutral-400 text-sm font-semibold">
                              No rooms exist on this floor. Click "+" to register rooms.
                            </div>
                          ) : (
                            <div className="p-3 sm:p-5 space-y-4 sm:space-y-6 min-w-0">
                              {floor.rooms.map(room => {
                                // Compute room occupancy rate
                                const rTotal = room.beds.length;
                                const rOccupied = room.beds.filter(b => b.status === 'Occupied').length;
                                const rRate = rTotal > 0 ? Math.round((rOccupied / rTotal) * 100) : 0; return (
                                  <div key={room.id} className="border border-neutral-100 dark:border-neutral-800 rounded-2xl p-3 sm:p-5 space-y-4 hover:border-neutral-200 dark:border-neutral-800 transition-all duration-300 bg-neutral-50 dark:bg-neutral-800/10 min-w-0 overflow-hidden">

                                    {/* Room header details */}
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 min-w-0">
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap min-w-0">
                                          <span className="text-sm sm:text-base font-black text-neutral-800 dark:text-neutral-200 break-words">{room.number} - {room.name}</span>
                                          <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-lg border ${room.type === 'ICU' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                                            room.type === 'Deluxe' ? 'bg-purple-50 dark:bg-purple-900/30 text-purple-650 border-purple-100' :
                                              'bg-neutral-50 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800'
                                            }`}>
                                            {room.type} Room
                                          </span>
                                        </div>
                                        <p className="text-xs text-neutral-400 dark:text-neutral-400 font-bold mt-1"><ExpandableText text={room.description || 'No description provided'} maxLength={50} /></p>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-2 sm:gap-3.5 w-full lg:w-auto shrink-0">
                                        {/* occupancy bar */}
                                        <div className="flex-1 sm:flex-none sm:w-20 min-w-[3rem] bg-neutral-100 h-2.5 rounded-full overflow-hidden shadow-inner">
                                          <div className="h-full bg-indigo-500 rounded-full transition-all duration-500" style={{ width: `${rRate}%` }} />
                                        </div>

                                        <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                                          {t('bedAllocationPage.structure.bedsLabel')} <strong className="text-neutral-800 dark:text-neutral-200">{rOccupied}/{rTotal}</strong>
                                        </span>

                                        <div className="hidden sm:block h-3 w-px bg-neutral-200 shrink-0" />

                                        {/* Room CRUD quick buttons */}
                                        <div className="flex items-center gap-1.5 bg-neutral-100/60 p-0.5 rounded-lg shrink-0">
                                          <button
                                            onClick={() => openBedModal('add', floor.id, room.id)}
                                            className="p-1.5 rounded-md hover:bg-white dark:bg-neutral-900 hover:text-[#5B2D6E] dark:text-purple-400 text-[#5B2D6E] dark:text-purple-400 transition-all"
                                            title={t("bedAllocationPage.actions.addBed")}
                                          >
                                            <Plus className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            onClick={() => openRoomModal('edit', floor.id, room.id)}
                                            className="p-1.5 rounded-md hover:bg-white dark:bg-neutral-900 hover:text-neutral-800 dark:text-neutral-200 text-neutral-655 transition-all"
                                            title={t("bedAllocationPage.actions.editRoom")}
                                          >
                                            <Edit2 className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            onClick={() => triggerDeleteConfirm('room', floor.id, room.id)}
                                            className="p-1.5 rounded-md hover:bg-rose-50 hover:text-rose-650 text-rose-500 transition-all"
                                            title={t("bedAllocationPage.actions.deleteRoom")}
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Beds list grid inside Room */}
                                    {room.beds.length === 0 ? (
                                      <div className="text-center p-4 text-neutral-400 dark:text-neutral-400 text-xs font-bold bg-neutral-50 dark:bg-neutral-800/50 rounded-xl border border-dashed border-neutral-200 dark:border-neutral-800">
                                        No beds added to this room.
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 sm:gap-4 min-w-0">
                                        {room.beds.map(bed => {
                                          const hasPat = !!bed.patient;
                                          const connectedDevices = devicesByBedMap.get(bed.id) ?? [];

                                          // Bed status colors
                                          let statusColor = 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 hover:border-neutral-300';
                                          let dotColor = 'bg-neutral-400';
                                          let badgeCls = 'bg-neutral-50 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800';

                                          if (bed.status === 'Available') {
                                            statusColor = 'border-emerald-200 bg-emerald-50/5 hover:border-emerald-300 hover:shadow-sm';
                                            dotColor = 'bg-emerald-500';
                                            badgeCls = 'bg-emerald-50 text-emerald-600 border-emerald-100';
                                          } else if (bed.status === 'Occupied') {
                                            statusColor = 'border-rose-200 bg-rose-50/5 hover:border-rose-300 hover:shadow-sm';
                                            dotColor = 'bg-rose-500';
                                            badgeCls = 'bg-rose-50 text-rose-600 border-rose-100';
                                          } else if (bed.status === 'Reserved') {
                                            statusColor = 'border-amber-200 dark:border-amber-900/40 bg-amber-50/5 hover:border-amber-300 dark:border-amber-900/50 hover:shadow-sm';
                                            dotColor = 'bg-amber-500';
                                            badgeCls = 'bg-amber-50 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-amber-900/30';
                                          } else if (bed.status === 'Cleaning') {
                                            statusColor = 'border-blue-200 bg-blue-50/5 hover:border-blue-300 hover:shadow-sm';
                                            dotColor = 'bg-blue-500';
                                            badgeCls = 'bg-blue-50 text-blue-600 border-blue-100';
                                          } else if (bed.status === 'Maintenance') {
                                            statusColor = 'border-neutral-300 bg-neutral-50 dark:bg-neutral-800/80 hover:border-neutral-400';
                                            dotColor = 'bg-neutral-500';
                                            badgeCls = 'bg-neutral-100 text-neutral-655 border-neutral-200 dark:border-neutral-800';
                                          }

                                          return (
                                            <div key={bed.id} className={`border rounded-2xl p-3 sm:p-5 flex flex-col justify-between space-y-3 sm:space-y-4 transition-all duration-300 min-w-0 min-h-0 sm:min-h-[200px] overflow-hidden ${statusColor}`}>

                                              {/* Bed Identity Details */}
                                              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between min-w-0">
                                                <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 flex-wrap">
                                                  <Bed className="h-5 w-5 text-neutral-500 dark:text-neutral-400 shrink-0" />
                                                  <span className="text-sm sm:text-base font-black text-neutral-800 dark:text-neutral-200 break-words min-w-0" title={bed.name}>{bed.name}</span>
                                                  <span className="text-xs text-neutral-500 dark:text-neutral-400 font-bold font-mono shrink-0">({bed.type})</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0 self-start sm:self-center">
                                                  {/* Status Badge */}
                                                  <span className={`text-[10px] sm:text-xs font-black uppercase px-2 sm:px-2.5 py-1 rounded-lg border flex items-center gap-1 sm:gap-1.5 shrink-0 max-w-full ${badgeCls}`}>
                                                    <span className={`h-2 w-2 rounded-full ${dotColor} animate-pulse`} />
                                                    {bed.status}
                                                  </span>
                                                </div>
                                              </div>

                                              {/* Bed Patient Assignment details if Occupied */}
                                              {hasPat ? (
                                                <div className="bg-neutral-50 dark:bg-neutral-800/80 border border-neutral-100 dark:border-neutral-800 rounded-xl p-3.5 space-y-2.5 min-w-0 overflow-hidden">
                                                  <div className="flex items-center justify-between text-sm font-bold text-neutral-700 dark:text-neutral-300 gap-2 min-w-0">
                                                    <span className="truncate min-w-0" title={bed.patient?.name}>{bed.patient?.name}</span>
                                                    <span className="text-xs font-bold font-mono bg-neutral-200/60 px-2 py-0.5 rounded-lg text-neutral-500 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-800 shrink-0">
                                                      {bed.patient?.id}
                                                    </span>
                                                  </div>
                                                  <div className="text-xs text-neutral-600 dark:text-neutral-400 font-semibold leading-relaxed space-y-1 break-words">
                                                    <div className="break-words">Age: {bed.patient?.age} yrs | Disease: {bed.patient?.disease}</div>
                                                    <div className="text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 mt-1 flex-wrap">
                                                      <Clock className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-400 shrink-0" />
                                                      <span className="break-words">Admitted: {bed.admissionDate} ({bed.allocationTime})</span>
                                                    </div>
                                                  </div>
                                                </div>
                                              ) : (
                                                <div className="text-center py-5 text-sm font-bold text-neutral-400 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-800/20 border border-dashed border-neutral-100 dark:border-neutral-800 rounded-xl">
                                                  {bed.status === 'Available' ? 'Bed is vacant' : `Status: ${bed.status}`}
                                                </div>
                                              )}

                                              {connectedDevices.length > 0 && (
                                                <div className="space-y-2">
                                                  {connectedDevices.map((device) => (
                                                    <BedDeviceInfo
                                                      key={device.id}
                                                      device={device}
                                                      onEdit={(selectedDevice) =>
                                                        openDeviceModal(floor, room, bed, selectedDevice)
                                                      }
                                                    />
                                                  ))}
                                                </div>
                                              )}

                                              {/* Bed Quick Actions Button Grid */}
                                              <div className="flex flex-col gap-2.5 border-t border-neutral-100 dark:border-neutral-800 pt-3 text-sm min-w-0">

                                                {/* Row 1: Bed Controls + single primary action (fits all widths) */}
                                                <div className="flex items-center justify-between gap-2 min-w-0">
                                                  {/* Bed Controls Add Device / Edit / Delete */}
                                                  <div className="flex items-center gap-1 bg-neutral-50 dark:bg-neutral-800 p-1 rounded-lg shrink-0">
                                                    <button
                                                      onClick={() => openDeviceModal(floor, room, bed)}
                                                      className="p-1.5 rounded hover:bg-white dark:bg-neutral-900 text-[#5B2D6E] dark:text-purple-400 hover:text-[#4a2459] transition-all"
                                                      title={connectedDevices.length > 0 ? 'Add More Devices' : 'Add Device'}
                                                    >
                                                      <Plus className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                      onClick={() => openBedModal('edit', floor.id, room.id, bed.id)}
                                                      className="p-1.5 rounded hover:bg-white dark:bg-neutral-900 text-neutral-400 dark:text-neutral-400 hover:text-neutral-700 dark:text-neutral-300 transition-all"
                                                      title={t("bedAllocationPage.actions.editBed")}
                                                    >
                                                      <Edit2 className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                      onClick={() => triggerDeleteConfirm('bed', floor.id, room.id, bed.id)}
                                                      className="p-1.5 rounded hover:bg-white dark:bg-neutral-900 text-neutral-400 dark:text-neutral-400 hover:text-rose-600 transition-all"
                                                      title={t("bedAllocationPage.actions.deleteBed")}
                                                    >
                                                      <Trash2 className="h-4 w-4" />
                                                    </button>
                                                  </div>

                                                  {/* Single-button states stay on the same row — never hidden */}
                                                  {(bed.status === 'Available' || bed.status === 'Reserved') ? (
                                                    <button
                                                      onClick={() => openAllocationModal({ floorId: floor.id, roomId: room.id, bedId: bed.id })}
                                                      className={`shrink-0 whitespace-nowrap px-3.5 py-2 text-white rounded-xl font-bold text-xs transition-all cursor-pointer shadow-sm text-center ${bed.status === 'Reserved'
                                                        ? 'bg-amber-500 hover:bg-amber-600 hover:shadow'
                                                        : 'bg-emerald-500 hover:bg-emerald-600 hover:shadow'
                                                        }`}
                                                    >
                                                      {t('bedAllocationPage.actions.allocate')}
                                                    </button>
                                                  ) : bed.status === 'Occupied' ? null : (
                                                    // If Cleaning or Maintenance, allow to mark Available
                                                    <button
                                                      onClick={async () => {
                                                        try {
                                                          await updateBedApi(bed.id, {
                                                            name: bed.name,
                                                            status: 'Available',
                                                          });
                                                          addToast(`Bed "${bed.name}" marked vacant and available`);
                                                          await refreshAfterMutation();
                                                        } catch (err) {
                                                          showApiError(err);
                                                        }
                                                      }}
                                                      className="shrink-0 whitespace-nowrap px-3.5 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:text-neutral-300 rounded-xl font-bold text-xs transition-all text-center"
                                                    >
                                                      Make Vacant
                                                    </button>
                                                  )}
                                                </div>

                                                {/* Occupied: Transfer + Release always fully visible below, 2-col grid that never clips */}
                                                {bed.status === 'Occupied' && (
                                                  <div className="grid grid-cols-2 gap-1.5 w-full min-w-0">
                                                    <button
                                                      onClick={() => openTransferModal(floor.id, room.id, bed.id)}
                                                      className="min-w-0 w-full px-2 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 shadow-sm hover:shadow whitespace-nowrap"
                                                      title={t("bedAllocationPage.actions.transferPatient")}
                                                      aria-label="Bed Transfer"
                                                    >
                                                      <Move className="h-3.5 w-3.5 shrink-0" />
                                                      <span className="truncate">Bed Transfer</span>
                                                    </button>
                                                    <button
                                                      onClick={() => triggerReleaseConfirm(floor.id, room.id, bed.id, bed.patient?.name || '')}
                                                      className="min-w-0 w-full px-2 py-2 bg-rose-500 hover:bg-rose-650 text-white rounded-xl font-bold text-xs transition-all shadow-sm hover:shadow text-center whitespace-nowrap"
                                                    >
                                                      Release
                                                    </button>
                                                  </div>
                                                )}

                                              </div>

                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}

                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                  </div>
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* --- ALL CRUD AND ALLOCATION MODALS --- */}

      <AddDeviceModal
        open={!!deviceModal}
        onOpenChange={(open) => !open && setDeviceModal(null)}
        bedContext={deviceModal?.bedContext ?? null}
        existingDevice={deviceModal?.existingDevice}
        onSuccess={(message) => addToast(message)}
        onError={(message) => addToast(message, 'error')}
        onRefresh={refreshAfterMutation}
      />

      {/* 1. Floor Add/Edit Sheet */}
      <Sheet open={!!floorModal} onOpenChange={(open) => { if (!open) setFloorModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Layers className="text-[#5B2D6E] dark:text-purple-400 inline mr-2" size={18} />
              {floorModal?.mode === 'add' ? t('bedAllocationPage.addFloorModal.addFloorTitle') : t('bedAllocationPage.addFloorModal.editFloorTitle')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleFloorSubmit} className="space-y-4 text-xs" noValidate>
              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">
                  {t('bedAllocationPage.addFloorModal.floorName')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={t("bedAllocationPage.addFloorModal.floorNamePlaceholder")}
                  value={floorName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFloorName(val.startsWith(' ') ? val.trimStart() : val);
                    if (floorFormErrors.floorName) {
                      setFloorFormErrors((prev) => {
                        const next = { ...prev };
                        delete next.floorName;
                        return next;
                      });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                      e.preventDefault();
                    }
                  }}
                  className={`w-full bg-neutral-50 dark:bg-neutral-800 border rounded-xl px-3 py-2 text-sm focus:outline-none ${floorFormErrors.floorName ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-neutral-800 focus:border-[#5B2D6E] dark:border-purple-400'}`}
                />
                {floorFormErrors.floorName && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.floorName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">
                    {t('bedAllocationPage.addFloorModal.floorNumber')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    value={floorNum}
                    onChange={(e) => {
                      setFloorNum(Number(e.target.value.replace(/\s/g, '')));
                      if (floorFormErrors.floorNum) {
                        setFloorFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.floorNum;
                          return next;
                        });
                      }
                    }}
                    onKeyDown={(e) => { if (e.key === ' ' || e.code === 'Space') e.preventDefault(); }}
                    className={`w-full bg-neutral-50 dark:bg-neutral-800 border rounded-xl px-3 py-2 text-sm focus:outline-none ${floorFormErrors.floorNum ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-neutral-800'}`}
                  />
                  {floorFormErrors.floorNum && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.floorNum}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">
                    {t('bedAllocationPage.addFloorModal.floorType')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={normalizeFloorTypeForApi(floorType)}
                    onChange={(e) => setFloorType(e.target.value)}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none cursor-pointer"
                  >
                    {API_FLOOR_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t('bedAllocationPage.addFloorModal.floorDesc')}</label>
                <textarea
                  placeholder={t("bedAllocationPage.addFloorModal.floorDescPlaceholder")}
                  value={floorDesc}
                  maxLength={FLOOR_DESCRIPTION_MAX}
                  onChange={(e) => {
                    const val = e.target.value;
                    const next = val.startsWith(' ') ? val.trimStart() : val;
                    setFloorDesc(next);
                    const err = validateFloorDescription(next);
                    setFloorFormErrors((prev) => {
                      if (!err && !prev.description) return prev;
                      const { description: _removed, ...rest } = prev;
                      return err ? { ...rest, description: err } : rest;
                    });
                  }}
                  onBlur={() => {
                    const normalized = normalizeFloorDescription(floorDesc);
                    if (normalized !== floorDesc) {
                      setFloorDesc(normalized);
                    }
                    const err = validateFloorDescription(normalized);
                    setFloorFormErrors((prev) => {
                      const { description: _removed, ...rest } = prev;
                      return err ? { ...rest, description: err } : rest;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                      e.preventDefault();
                    }
                  }}
                  className={`w-full bg-neutral-50 dark:bg-neutral-800 border rounded-xl px-3 py-2 text-sm focus:outline-none h-20 resize-none ${floorFormErrors.description
                    ? 'border-red-500 focus:border-red-500'
                    : 'border-neutral-200 dark:border-neutral-800 focus:border-[#5B2D6E] dark:border-purple-400'
                    }`}
                />
                <div className="mt-1 flex items-start justify-between gap-2">
                  <p className="text-[10px] text-neutral-400 dark:text-neutral-400 font-semibold">
                    {t('bedAllocationPage.addFloorModal.floorDescHelper')}
                  </p>
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-400 font-mono shrink-0 tabular-nums">
                    {floorDesc.length} / {FLOOR_DESCRIPTION_MAX}
                  </span>
                </div>
                {floorFormErrors.description && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.description}</p>
                )}
              </div>

              {floorModal?.mode === 'add' && (
                <>
                  <div>
                    <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t('bedAllocationPage.addFloorModal.numRooms')}</label>
                    <input
                      type="number"
                      min={0}
                      value={floorRoomCount}
                      onChange={(e) => handleFloorRoomCountChange(Number(e.target.value.replace(/\s/g, '')))}
                      onKeyDown={(e) => { if (e.key === ' ' || e.code === 'Space') e.preventDefault(); }}
                      className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                    />
                    <span className="text-[10px] text-neutral-400 dark:text-neutral-400 font-semibold block mt-1">{t('bedAllocationPage.addFloorModal.numRoomsHelper')}</span>
                  </div>

                  {floorRoomsDraft.length > 0 && (
                    <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                      {floorRoomsDraft.map((draft, idx) => (
                        <div key={idx} className="border border-neutral-200 dark:border-neutral-800 rounded-xl p-3 space-y-3 bg-neutral-50 dark:bg-neutral-800/50">
                          <p className="text-xs font-black text-neutral-700 dark:text-neutral-300">{t('bedAllocationPage.addFloorModal.roomLabel', { num: idx + 1 })}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">
                                {t('bedAllocationPage.addFloorModal.roomNumber')} <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                placeholder={t("bedAllocationPage.addFloorModal.roomNumberPlaceholder")}
                                value={draft.number}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateFloorRoomDraft(idx, 'number', val.startsWith(' ') ? val.trimStart() : val);
                                  if (floorFormErrors.rooms?.[idx]?.number) {
                                    setFloorFormErrors((prev) => {
                                      const next = { ...prev, rooms: { ...prev.rooms } };
                                      if (next.rooms?.[idx]) {
                                        const roomErr = { ...next.rooms[idx] };
                                        delete roomErr.number;
                                        if (Object.keys(roomErr).length === 0) delete next.rooms![idx];
                                        else next.rooms![idx] = roomErr;
                                      }
                                      return next;
                                    });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                                    e.preventDefault();
                                  }
                                }}
                                className={`w-full bg-white dark:bg-neutral-900 border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none ${floorFormErrors.rooms?.[idx]?.number ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-neutral-800 focus:border-[#5B2D6E] dark:border-purple-400'}`}
                              />
                              {floorFormErrors.rooms?.[idx]?.number && (
                                <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.rooms[idx]?.number}</p>
                              )}
                            </div>
                            <div>
                              <label className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">
                                {t('bedAllocationPage.addFloorModal.roomName')} <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                placeholder={t("bedAllocationPage.addFloorModal.roomNamePlaceholder")}
                                value={draft.name}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateFloorRoomDraft(idx, 'name', val.startsWith(' ') ? val.trimStart() : val);
                                  if (floorFormErrors.rooms?.[idx]?.name) {
                                    setFloorFormErrors((prev) => {
                                      const next = { ...prev, rooms: { ...prev.rooms } };
                                      if (next.rooms?.[idx]) {
                                        const roomErr = { ...next.rooms[idx] };
                                        delete roomErr.name;
                                        if (Object.keys(roomErr).length === 0) delete next.rooms![idx];
                                        else next.rooms![idx] = roomErr;
                                      }
                                      return next;
                                    });
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                                    e.preventDefault();
                                  }
                                }}
                                className={`w-full bg-white dark:bg-neutral-900 border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none ${floorFormErrors.rooms?.[idx]?.name ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-neutral-800 focus:border-[#5B2D6E] dark:border-purple-400'}`}
                              />
                              {floorFormErrors.rooms?.[idx]?.name && (
                                <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.rooms[idx]?.name}</p>
                              )}
                            </div>
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">
                              {t('bedAllocationPage.addFloorModal.roomType')} <span className="text-red-500">*</span>
                            </label>
                            <select
                              value={normalizeRoomTypeForApi(draft.type)}
                              onChange={(e) => {
                                updateFloorRoomDraft(idx, 'type', e.target.value);
                                if (floorFormErrors.rooms?.[idx]?.type) {
                                  setFloorFormErrors((prev) => {
                                    const next = { ...prev, rooms: { ...prev.rooms } };
                                    if (next.rooms?.[idx]) {
                                      const roomErr = { ...next.rooms[idx] };
                                      delete roomErr.type;
                                      if (Object.keys(roomErr).length === 0) delete next.rooms![idx];
                                      else next.rooms![idx] = roomErr;
                                    }
                                    return next;
                                  });
                                }
                              }}
                              className={`w-full bg-white dark:bg-neutral-900 border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none cursor-pointer ${floorFormErrors.rooms?.[idx]?.type ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-neutral-800 focus:border-[#5B2D6E] dark:border-purple-400'}`}
                            >
                              {API_ROOM_TYPES.map((t) => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                            {floorFormErrors.rooms?.[idx]?.type && (
                              <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.rooms[idx]?.type}</p>
                            )}
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t('bedAllocationPage.addFloorModal.floorDesc')}</label>
                            <textarea
                              placeholder={t("bedAllocationPage.addFloorModal.roomDescPlaceholder")}
                              value={draft.description}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateFloorRoomDraft(idx, 'description', val.startsWith(' ') ? val.trimStart() : val);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === ' ' && (e.currentTarget.value.length === 0 || e.currentTarget.selectionStart === 0)) {
                                  e.preventDefault();
                                }
                              }}
                              className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-sm focus:outline-none h-14 resize-none"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">
                              {t('bedAllocationPage.addFloorModal.numBeds')} <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={draft.bedCount}
                              onChange={(e) => {
                                updateFloorRoomDraft(idx, 'bedCount', Number(e.target.value.replace(/\s/g, '')));
                                if (floorFormErrors.rooms?.[idx]?.bedCount) {
                                  setFloorFormErrors((prev) => {
                                    const next = { ...prev, rooms: { ...prev.rooms } };
                                    if (next.rooms?.[idx]) {
                                      const roomErr = { ...next.rooms[idx] };
                                      delete roomErr.bedCount;
                                      if (Object.keys(roomErr).length === 0) delete next.rooms![idx];
                                      else next.rooms![idx] = roomErr;
                                    }
                                    return next;
                                  });
                                }
                              }}
                              onKeyDown={(e) => { if (e.key === ' ' || e.code === 'Space') e.preventDefault(); }}
                              className={`w-full bg-white dark:bg-neutral-900 border rounded-lg px-2.5 py-1.5 text-sm focus:outline-none ${floorFormErrors.rooms?.[idx]?.bedCount ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-neutral-800'}`}
                            />
                            {floorFormErrors.rooms?.[idx]?.bedCount && (
                              <p className="text-[10px] text-red-600 font-medium mt-0.5">{floorFormErrors.rooms[idx]?.bedCount}</p>
                            )}
                            <span className="text-[10px] text-neutral-400 dark:text-neutral-400 font-semibold block mt-1">
                              {t('bedAllocationPage.addFloorModal.bedsHelper', { type: roomTypeToBedType(normalizeRoomTypeForApi(draft.type || 'General')) })}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  {t('bedAllocationPage.addFloorModal.saveFloor')}
                </button>
                <button
                  type="button"
                  onClick={() => setFloorModal(null)}
                  disabled={submitting}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t("bedAllocationPage.modal.cancel")}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 2. Room Add/Edit Sheet */}
      <Sheet open={!!roomModal} onOpenChange={(open) => { if (!open) setRoomModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Home className="text-[#5B2D6E] dark:text-purple-400 inline mr-2" size={18} />
              {roomModal?.mode === 'add' ? 'Create New Ward Room' : 'Edit Room Settings'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleRoomSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t('bedAllocationPage.addFloorModal.roomNumber')} <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    placeholder="e.g. 101, ICU-2"
                    value={roomNum}
                    onChange={(e) => {
                      setRoomNum(e.target.value);
                      if (roomFormErrors.roomNum) setRoomFormErrors((prev) => { const n = { ...prev }; delete n.roomNum; return n; });
                    }}
                    className={`w-full bg-neutral-50 dark:bg-neutral-800 border rounded-xl px-3 py-2 text-sm focus:outline-none ${roomFormErrors.roomNum ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-neutral-800'}`}
                  />
                  {roomFormErrors.roomNum && <p className="text-[11px] text-red-600 font-medium mt-1">{roomFormErrors.roomNum}</p>}
                </div>
                <div>
                  <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Room Type</label>
                  <select
                    value={normalizeRoomTypeForApi(roomType)}
                    onChange={(e) => setRoomType(e.target.value)}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none cursor-pointer"
                  >
                    {API_ROOM_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Room Name/Label <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  placeholder="e.g. Isolation Ward A, Suite Room"
                  value={roomName}
                  onChange={(e) => {
                    setRoomName(e.target.value);
                    if (roomFormErrors.roomName) setRoomFormErrors((prev) => { const n = { ...prev }; delete n.roomName; return n; });
                  }}
                  className={`w-full bg-neutral-50 dark:bg-neutral-800 border rounded-xl px-3 py-2 text-sm focus:outline-none ${roomFormErrors.roomName ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-neutral-800'}`}
                />
                {roomFormErrors.roomName && <p className="text-[11px] text-red-600 font-medium mt-1">{roomFormErrors.roomName}</p>}
              </div>

              {roomModal?.mode === 'add' && (
                <div>
                  <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Capacity (Auto Bed Count)</label>
                  <input
                    type="number"
                    min={1}
                    value={roomCapacity}
                    onChange={(e) => setRoomCapacity(Number(e.target.value))}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  />
                  <span className="text-[10px] text-neutral-400 dark:text-neutral-400 font-semibold block mt-1">
                    Beds auto-generated with type: {roomTypeToBedType(roomType)} (from selected room type)
                  </span>
                </div>
              )}

              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t('bedAllocationPage.addFloorModal.floorDesc')}</label>
                <textarea
                  placeholder="Enter details about facilities (AC, attached bath, etc.)"
                  value={roomDesc}
                  onChange={(e) => setRoomDesc(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none h-20 resize-none"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  Save Room
                </button>
                <button
                  type="button"
                  onClick={() => setRoomModal(null)}
                  disabled={submitting}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t("bedAllocationPage.modal.cancel")}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 3. Bed Add/Edit Sheet */}
      <Sheet open={!!bedModal} onOpenChange={(open) => { if (!open) setBedModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Bed className="text-[#5B2D6E] dark:text-purple-400 inline mr-2" size={18} />
              {bedModal?.mode === 'add' ? 'Register New Bed' : 'Edit Bed Details'}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleBedSubmit} className="space-y-4 text-xs">
              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Bed Label/Number</label>
                <input
                  type="text"
                  placeholder="e.g. Bed A1, Bed B2, ICU Bed 3"
                  value={bedName}
                  onChange={(e) => setBedName(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {bedModal?.mode === 'add' ? (
                  <div>
                    <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Bed Type <span className="normal-case text-[10px] text-emerald-600 font-bold">(Auto from Room)</span></label>
                    <div className="w-full bg-neutral-100 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm font-bold text-neutral-700 dark:text-neutral-300 flex items-center justify-between">
                      <span>{(() => {
                        const room = floors.find((f) => f.id === bedModal.floorId)?.rooms.find((r) => r.id === bedModal.roomId);
                        return roomTypeToBedType(room?.type || 'General');
                      })()}</span>
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-black">Auto</span>
                    </div>
                    <p className="text-[10px] text-neutral-400 dark:text-neutral-400 font-medium mt-1">Matches room type: {floors.find((f) => f.id === bedModal.floorId)?.rooms.find((r) => r.id === bedModal.roomId)?.type || 'General'}</p>
                  </div>
                ) : (
                  <div>
                    <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Bed Type</label>
                    <select
                      value={bedType}
                      onChange={(e) => setBedType(e.target.value as BedType)}
                      className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                    >
                      <option value="General">General</option>
                      <option value="ICU">ICU</option>
                      <option value="Ventilator">Ventilator</option>
                      <option value="Deluxe">Deluxe</option>
                      <option value="Emergency">Emergency</option>
                      <option value="Private">Private</option>
                      <option value="Semi-Private">Semi-Private</option>
                    </select>
                  </div>
                )}
                <div>
                  <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Initial Status</label>
                  <select
                    value={bedStatus}
                    onChange={(e) => setBedStatus(e.target.value as BedStatus)}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                    disabled={bedHasAssignedPatient}
                  >
                    <option value="Available">{t("bedAllocationPage.kpis.available")}</option>
                    <option value="Occupied">{t("bedAllocationPage.kpis.occupied")}</option>
                    <option value="Reserved">{t("bedAllocationPage.kpis.reserved")}</option>
                    <option value="Cleaning">{t("bedAllocationPage.filters.statusCleaning")}</option>
                    <option value="Maintenance">{t("bedAllocationPage.filters.statusMaintenance")}</option>
                  </select>
                  {bedHasAssignedPatient && (
                    <p className="mt-1 text-[11px] font-medium text-neutral-400 dark:text-neutral-400">
                      Status cannot be changed while a patient is assigned to this bed.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:flex-1 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  Save Bed
                </button>
                <button
                  type="button"
                  onClick={() => setBedModal(null)}
                  disabled={submitting}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t("bedAllocationPage.modal.cancel")}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 4. Bed Allocation Sheet */}
      <Sheet open={allocationModalOpen} onOpenChange={(open) => { if (!open) closeAllocationModal(); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <UserPlus className="text-emerald-600 inline mr-2" size={18} />
              {t('bedAllocationPage.actions.allocatePatientToBed')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleAllocationSubmit} className="space-y-4 text-xs">
              {selectedAdmissionReferral && (
                <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-900/30 rounded-xl space-y-1 text-xs text-amber-950 dark:text-amber-100">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">{t('bedAllocationPage.modal.doctorReferral')}</p>
                  <p className="break-words">
                    <span className="font-bold">{t("bedAllocationPage.modal.doctor")}:</span> {selectedAdmissionReferral.doctorName}
                  </p>
                  {selectedAdmissionReferral.diagnosis && (
                    <p className="break-words">
                      <span className="font-bold">{t("bedAllocationPage.modal.diagnosis")}:</span> {selectedAdmissionReferral.diagnosis}
                    </p>
                  )}
                  {selectedAdmissionReferral.recommendedWard && (
                    <p className="break-words">
                      <span className="font-bold">{t("bedAllocationPage.modal.suggestedWard")}:</span> {selectedAdmissionReferral.recommendedWard}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t('bedAllocationPage.modal.selectPatientTitle')}</label>
                  <select
                    value={selectedPatientId}
                    onChange={(e) => {
                      const nextPatientId = e.target.value;
                      setSelectedPatientId(nextPatientId);
                      const admission = awaitingAdmissions.find((item) => item.patientId === nextPatientId);
                      setAllocationNotes(admission?.admissionReason || '');
                    }}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  >
                    <option value="">
                      {doctorSuggestedPatients.length > 0 ? t('bedAllocationPage.modal.choosePatient') : t('bedAllocationPage.modal.noPatients')}
                    </option>
                    {doctorSuggestedPatients.map((p) => {
                      const referral = awaitingAdmissions.find((item) => item.patientId === p.id);
                      const wardLabel = referral?.recommendedWard ? ` · ${referral.recommendedWard}` : '';
                      return (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.disease}){wardLabel}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t('bedAllocationPage.modal.targetLocationTitle')}</label>
                  {suggestedWard && (
                    <p className="text-[10px] text-emerald-700 font-medium mb-2 break-words">
                      {t("bedAllocationPage.modal.matchingWardDesc", { ward: suggestedWard })}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t("bedAllocationPage.modal.floorLabel")}</label>
                  <select
                    value={allocationFloorId}
                    onChange={(e) => {
                      setAllocationFloorId(e.target.value);
                      setAllocationRoomId('');
                      setAllocationBedId('');
                    }}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                  >
                    <option value="">{t("bedAllocationPage.modal.selectFloor")}</option>
                    {allocationFloorOptions.map((floor) => {
                      const suggested = placementMatchesRecommendedWard(floor, undefined, suggestedWard);
                      return (
                        <option key={floor.id} value={floor.id}>
                          {formatFloorLabel(floor)}{suggested ? t('bedAllocationPage.modal.suggestedTag') : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t("bedAllocationPage.modal.roomLabel")}</label>
                  <select
                    value={allocationRoomId}
                    onChange={(e) => {
                      setAllocationRoomId(e.target.value);
                      setAllocationBedId('');
                    }}
                    disabled={!allocationFloorId}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none disabled:opacity-50"
                  >
                    <option value="">{t("bedAllocationPage.modal.selectRoom")}</option>
                    {allocationRoomOptions.map((room) => {
                      const floor = floors.find((f) => f.id === allocationFloorId);
                      const suggested = floor ? placementMatchesRecommendedWard(floor, room, suggestedWard) : false;
                      return (
                        <option key={room.id} value={room.id}>
                          {formatRoomLabel(room)} · {room.type}{suggested ? t('bedAllocationPage.modal.suggestedTag') : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">{t("bedAllocationPage.modal.bedLabel")}</label>
                  <select
                    value={allocationBedId}
                    onChange={(e) => setAllocationBedId(e.target.value)}
                    disabled={!allocationRoomId}
                    className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none disabled:opacity-50"
                  >
                    <option value="">{t("bedAllocationPage.modal.selectBed")}</option>
                    {allocationBedOptions.map((bed) => (
                      <option key={bed.id} value={bed.id}>
                        {bed.name} · {bed.type}
                      </option>
                    ))}
                  </select>
                </div>

                {allocationPlacement.bed && (
                  <div className="p-3 bg-neutral-50 dark:bg-neutral-800 border border-neutral-100 dark:border-neutral-800 rounded-xl text-xs text-neutral-600 dark:text-neutral-400 space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 dark:text-neutral-400">{t("bedAllocationPage.modal.selectedPlacement")}</p>
                    {allocationPlacement.floor && <p className="break-words"><span className="font-bold text-neutral-700 dark:text-neutral-300">{t("bedAllocationPage.modal.floorKey")}</span> {formatFloorLabel(allocationPlacement.floor)}</p>}
                    {allocationPlacement.room && <p className="break-words"><span className="font-bold text-neutral-700 dark:text-neutral-300">{t("bedAllocationPage.modal.roomKey")}</span> {formatRoomLabel(allocationPlacement.room)} · {allocationPlacement.room.type}</p>}
                    <p className="break-words">
                      <span className="font-bold text-neutral-700 dark:text-neutral-300">{t("bedAllocationPage.modal.bedKey")}</span> {allocationPlacement.bed.name} · {allocationPlacement.bed.type}
                      <span className="ml-1 inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {allocationPlacement.bed.status}
                      </span>
                    </p>
                  </div>
                )}
              </div>


              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t("bedAllocationPage.modal.admissionDate")}</label>
                <input
                  type="date"
                  value={admissionDate}
                  onChange={(e) => setAdmissionDate(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">{t("bedAllocationPage.modal.admissionNotes")}</label>
                <textarea
                  placeholder={t("bedAllocationPage.modal.notesPlaceholder")}
                  value={allocationNotes}
                  onChange={(e) => setAllocationNotes(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none h-20 resize-none"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  {t("bedAllocationPage.modal.confirmAllocation")}
                </button>
                <button
                  type="button"
                  onClick={closeAllocationModal}
                  disabled={submitting}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t("bedAllocationPage.modal.cancel")}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 5. Patient Transfer Sheet */}
      <Sheet open={!!transferModal} onOpenChange={(open) => { if (!open) setTransferModal(null); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Move className="text-indigo-600 inline mr-2" size={18} />
              Transfer Patient to Another Bed
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleTransferSubmit} className="space-y-4 text-xs">
              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Current Placement</label>
                <div className="p-3 bg-rose-50/50 border border-rose-100 text-xs font-bold text-rose-700 rounded-xl">
                  Transferring patient from: {transferModal?.sourceBedId}
                </div>
              </div>

              {/* Destination Floor selection */}
              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Destination Floor</label>
                <select
                  value={targetFloorId}
                  onChange={(e) => {
                    setTargetFloorId(e.target.value);
                    setTargetRoomId('');
                    setTargetBedId('');
                  }}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none"
                >
                  <option value="">-- Select Target Floor --</option>
                  {floors.map(f => (
                    <option key={f.id} value={f.id}>{f.name} (L{f.number})</option>
                  ))}
                </select>
              </div>

              {/* Destination Room selection */}
              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Destination Room</label>
                <select
                  value={targetRoomId}
                  onChange={(e) => {
                    setTargetRoomId(e.target.value);
                    setTargetBedId('');
                  }}
                  disabled={!targetFloorId}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none disabled:opacity-50"
                >
                  <option value="">-- Select Target Room --</option>
                  {floors.find(f => f.id === targetFloorId)?.rooms.map(r => (
                    <option key={r.id} value={r.id}>Room {r.number} - {r.type}</option>
                  ))}
                </select>
              </div>

              {/* Destination Bed selection */}
              <div>
                <label className="text-xs uppercase font-bold text-neutral-400 dark:text-neutral-400 block mb-1">Destination Bed (Available Only)</label>
                <select
                  value={targetBedId}
                  onChange={(e) => setTargetBedId(e.target.value)}
                  disabled={!targetRoomId}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none disabled:opacity-50"
                >
                  <option value="">{t("bedAllocationPage.modal.selectBed")}</option>
                  {floors
                    .find(f => f.id === targetFloorId)
                    ?.rooms.find(r => r.id === targetRoomId)
                    ?.beds.filter(b => b.status === 'Available')
                    .map(b => (
                      <option key={b.id} value={b.id}>{b.name} ({b.type})</option>
                    ))}
                </select>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-750 text-white font-bold text-sm cursor-pointer shadow-md flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="animate-spin h-4 w-4" />}
                  Confirm Transfer
                </button>
                <button
                  type="button"
                  onClick={() => setTransferModal(null)}
                  disabled={submitting}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-500 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 font-semibold text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {t("bedAllocationPage.modal.cancel")}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* 6. Release Confirmation Modal */}
      {releaseConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 backdrop-blur-sm p-3 sm:p-4 overflow-hidden overscroll-contain">
          <div className="w-full max-w-sm bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 shadow-2xl space-y-4 text-center my-auto max-h-[calc(100dvh-1.5rem)] overflow-y-auto" data-overlay-scrollable>
            <div className="mx-auto h-12 w-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-neutral-900 dark:text-neutral-100">Release Patient</h3>
              <p className="text-neutral-500 dark:text-neutral-400 text-xs font-semibold px-1 sm:px-2 break-words">
                Are you sure you want to release <strong>{releaseConfirm.patientName}</strong> from bed{' '}
                <strong>
                  {(() => {
                    for (const f of floors) {
                      for (const r of f.rooms) {
                        const b = r.beds.find(b => b.id === releaseConfirm.bedId);
                        if (b) return b.name;
                      }
                    }
                    return `#${releaseConfirm.bedId}`;
                  })()}
                </strong>?
              </p>
              <span className="text-[10px] text-amber-500 font-bold block pt-1 bg-amber-50 rounded-lg p-1.5 mt-2 border border-amber-200 dark:border-amber-900/40">
                Patient will be returned to the waiting registry for outpatient checkup or recovery!
              </span>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button
                onClick={executeRelease}
                disabled={submitting}
                className="w-full sm:flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting && <Loader2 className="animate-spin h-3.5 w-3.5" />}
                Confirm Release
              </button>
              <button
                onClick={() => setReleaseConfirm(null)}
                disabled={submitting}
                className="w-full sm:flex-1 py-2.5 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 font-semibold text-xs rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Generic Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 backdrop-blur-sm p-3 sm:p-4 overflow-hidden overscroll-contain">
          <div className="w-full max-w-sm bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 p-4 sm:p-6 shadow-2xl space-y-4 text-center my-auto max-h-[calc(100dvh-1.5rem)] overflow-y-auto" data-overlay-scrollable>
            <div className="mx-auto h-12 w-12 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-neutral-900 dark:text-neutral-100 uppercase">Confirm Deletion</h3>
              <p className="text-neutral-500 dark:text-neutral-400 text-xs font-semibold px-1 sm:px-2 break-words">
                Are you absolutely sure you want to delete {deleteConfirm.title}? This action is irreversible.
              </p>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button
                onClick={executeDelete}
                disabled={submitting}
                className="w-full sm:flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting && <Loader2 className="animate-spin h-3.5 w-3.5" />}
                Delete Now
              </button>
              <button
                onClick={() => setDeleteConfirm(null)}
                disabled={submitting}
                className="w-full sm:flex-1 py-2.5 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 font-semibold text-xs rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Export Filter Modal */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 backdrop-blur-sm p-3 sm:p-4 overflow-hidden overscroll-contain">
          <div className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6 shadow-2xl space-y-4 my-auto max-h-[calc(100dvh-1.5rem)] overflow-y-auto" data-overlay-scrollable>
            <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-50 dark:bg-purple-900/30 text-[#5B2D6E] dark:text-purple-400 rounded-xl">
                  <Download className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-neutral-900 dark:text-neutral-100">Export Bed Allocation Data</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">Select filters and format to export data</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExportModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 dark:text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:text-neutral-400 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleExportSubmit} className="space-y-4 text-xs">
              {/* Export Format */}
              <div>
                <label className="text-xs uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1.5">Export Format</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['csv', 'excel', 'json'] as const).map((fmt) => (
                    <button
                      type="button"
                      key={fmt}
                      onClick={() => setExportFormat(fmt)}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${exportFormat === fmt
                        ? 'border-[#5B2D6E] dark:border-purple-400 bg-purple-50 dark:bg-purple-900/30 text-[#5B2D6E] dark:text-purple-400 shadow-sm'
                        : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                        }`}
                    >
                      {fmt.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filter by Floor */}
              <div>
                <label className="text-xs uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">{t("bedAllocationPage.modal.floorLabel")}</label>
                <select
                  value={exportFloorId}
                  onChange={(e) => {
                    setExportFloorId(e.target.value);
                    setExportRoomId('');
                  }}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5B2D6E]/20"
                >
                  <option value="">All Floors</option>
                  {floors.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} (Floor {f.number})
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter by Room */}
              <div>
                <label className="text-xs uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">{t("bedAllocationPage.modal.roomLabel")}</label>
                <select
                  value={exportRoomId}
                  onChange={(e) => setExportRoomId(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5B2D6E]/20"
                >
                  <option value="">All Rooms</option>
                  {floors
                    .filter((f) => !exportFloorId || String(f.id) === String(exportFloorId))
                    .flatMap((f) => f.rooms)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        Room {r.number} ({r.name || r.type})
                      </option>
                    ))}
                </select>
              </div>

              {/* Filter by Status */}
              <div>
                <label className="text-xs uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">Bed Status</label>
                <select
                  value={exportStatus}
                  onChange={(e) => setExportStatus(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5B2D6E]/20"
                >
                  <option value="">All Statuses</option>
                  <option value="Available">{t("bedAllocationPage.kpis.available")}</option>
                  <option value="Occupied">{t("bedAllocationPage.kpis.occupied")}</option>
                  <option value="Cleaning">{t("bedAllocationPage.filters.statusCleaning")}</option>
                  <option value="Maintenance">{t("bedAllocationPage.filters.statusMaintenance")}</option>
                  <option value="Reserved">{t("bedAllocationPage.kpis.reserved")}</option>
                </select>
              </div>

              {/* Filter by Bed Type */}
              <div>
                <label className="text-xs uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">Bed Type</label>
                <select
                  value={exportBedType}
                  onChange={(e) => setExportBedType(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#5B2D6E]/20"
                >
                  <option value="">All Bed Types</option>
                  <option value="General">General</option>
                  <option value="ICU">ICU</option>
                  <option value="Ventilator">Ventilator</option>
                  <option value="Deluxe">Deluxe</option>
                </select>
              </div>

              {/* Actions */}
              <div className="flex flex-col-reverse sm:flex-row gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setExportModalOpen(false)}
                  disabled={isExporting}
                  className="w-full sm:w-1/2 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isExporting}
                  className="w-full sm:w-1/2 py-2.5 rounded-xl bg-[#5B2D6E] hover:bg-[#4a2459] text-white font-bold text-xs shadow-md cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Exporting...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      Export Data
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </ResponsiveLayout>
  );
}

export default BedAllocationPage;
