import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import i18n, { normalizeAppLanguage } from '@/i18n';
import {
  LogOut,
  Pill,
  Receipt,
  CreditCard,
  UserCheck,
  BadgeCheck,
  RefreshCw,
  Search,
  Plus,
  Eye,
  Loader2,
  ChevronDown,
  Info,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  ChevronRight,
  Check,
  AlertTriangle,
  Printer,
  Download,
  CheckCheck,
  Filter,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
  SheetDescription,
  SheetFooter,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { AppTheme } from '@/theme/AppTheme';
import { Pagination } from '@/components/ui/Pagination';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { StatCard } from '@/components/cards/StatCard';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  getActiveDischargesApi,
  getFinalBillsApi,
  getDischargeByIdApi,
  getClearanceStatusApi,
  clearPharmacyApi,
  getFinalBillApi,
  generateFinalBillApi,
  clearBillingApi,
  clearPaymentApi,
  approveDischargeiApi,
  getGatePassApi,
  downloadGatePassApi,
  initiateDischargeApi,
} from '@/api/discharge.api';
import {
  listPatientsApi,
  listFloorsApi,
  listDoctorsApi,
  getPatientAppointmentsApi,
  getPatientByIdApi,
  getAppointmentByIdApi,
  getBedApi,
  releaseBedApi,
  getDoctorByIdApi,
  getApiErrorMessage,
} from '@/api/api';
import { ExpandableText } from '@/components/ui/expandable-text';
import {
  ActiveDischarge,
  ClearanceStatus,
  FinalBill,
  FinalBillListItem,
  FinalBillListResponse,
  GatePass,
  GenerateFinalBillPayload,
  InitiateDischargePayload,
  ProcedureCharge,
} from '@/types/discharge';
import { DialogDescription } from '@radix-ui/react-dialog';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';
import { OfflineCachedDataNotice } from '@/components/common/OfflineCachedDataNotice';
import {
  OFFLINE_PAGE_IDS,
  createTempDischargeId,
  enqueueOfflineMutation,
  isTempDischargeId,
  readOfflineDischarges,
  readOfflinePageSnapshot,
  replaceOfflineDischarges,
  saveOfflineDischarges,
  saveOfflinePageSnapshot,
} from '@/offline';
import { isBrowserOffline, isNetworkFailureError } from '@/utils/networkConnectivity';

type DischargeUiSnapshot = {
  activeDischarges: ActiveDischarge[];
  finalBills: FinalBillListItem[];
  initiatePatients: any[];
  bedFloors: any[];
  doctorMap: Record<string, string>;
  displayEnrichment: {
    patients: Record<string, string>;
    bedsByDischargeId: Record<string, string>;
  };
  finalBillPatientCatalog: Record<string, string>;
  finalBillsDetail?: Record<string, FinalBill>;
};

function persistDischargeUi(partial: Partial<DischargeUiSnapshot>): void {
  const existing = readOfflinePageSnapshot<DischargeUiSnapshot>(OFFLINE_PAGE_IDS.dischargeClearances);
  const next: DischargeUiSnapshot = {
    activeDischarges: partial.activeDischarges ?? existing?.data.activeDischarges ?? [],
    finalBills: partial.finalBills ?? existing?.data.finalBills ?? [],
    initiatePatients: partial.initiatePatients ?? existing?.data.initiatePatients ?? [],
    bedFloors: partial.bedFloors ?? existing?.data.bedFloors ?? [],
    doctorMap: partial.doctorMap ?? existing?.data.doctorMap ?? {},
    displayEnrichment: partial.displayEnrichment ?? existing?.data.displayEnrichment ?? { patients: {}, bedsByDischargeId: {} },
    finalBillPatientCatalog: partial.finalBillPatientCatalog ?? existing?.data.finalBillPatientCatalog ?? {},
    finalBillsDetail: partial.finalBillsDetail ?? existing?.data.finalBillsDetail ?? {},
  };
  saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.dischargeClearances, next);
  if (next.activeDischarges.length || partial.activeDischarges) {
    void replaceOfflineDischarges(next.activeDischarges);
  }
}


const getCurrentLocale = (): string => {
  const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
  return lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
};

// Utility functions
const formatDateTime = (isoString: string | null | undefined, locale?: string): string => {
  if (!isoString) return '-';
  try {
    const loc = locale || getCurrentLocale();
    const date = new Date(isoString);
    return new Intl.DateTimeFormat(loc, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return isoString;
  }
};

const formatCurrency = (amount: number | undefined | null, locale?: string): string => {
  if (amount === null || amount === undefined) return '₹0.00';
  const loc = locale || getCurrentLocale();
  return new Intl.NumberFormat(loc, {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

const formatDate = (isoString: string | null | undefined, locale?: string): string => {
  if (!isoString) return '-';
  try {
    const loc = locale || getCurrentLocale();
    const date = new Date(isoString);
    return new Intl.DateTimeFormat(loc, {
      dateStyle: 'medium',
    }).format(date);
  } catch {
    return isoString;
  }
};

const cleanDisplayValue = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  const s = String(value).trim();
  if (!s || s.toLowerCase() === 'null' || s.toLowerCase() === 'undefined') return '';
  return s;
};

const formatPersonName = (person: Record<string, unknown> | null | undefined): string => {
  if (!person) return '';
  const direct = cleanDisplayValue(person.name) || cleanDisplayValue(person.full_name);
  if (direct) return direct;
  const combined = `${person.first_name || ''} ${person.last_name || ''}`.trim();
  if (combined) return combined;
  return cleanDisplayValue(person.patient_code);
};

const formatConditionLabel = (
  value: string | null | undefined,
  t?: TFunction
): string => {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const key = raw.toLowerCase();
  if (t) {
    const translated = t(`dischargeClearancesPage.conditions.${key}`);
    if (translated && translated !== `dischargeClearancesPage.conditions.${key}`) {
      return translated;
    }
  }
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
};

const joinDisplayParts = (...parts: unknown[]): string =>
  parts.map(cleanDisplayValue).filter(Boolean).join(' · ');

const isValidNumericId = (value: unknown): boolean => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
};

type ResolvedBedInfo = {
  bedId: number;
  floor: string;
  room: string;
  bed: string;
  detail: string;
};

const unwrapApiRecord = (payload: unknown): Record<string, unknown> | null => {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const inner = root.data;
  if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
    if ('success' in root || 'status' in root || Object.keys(root).length <= 4) {
      return inner as Record<string, unknown>;
    }
  }
  return root;
};

const parseBedPayload = (raw: unknown): Record<string, unknown> | string | null => {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed || trimmed === '—') return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>;
  return null;
};

const bedPayloadSourcesFromRecord = (record: Record<string, unknown>): unknown[] => {
  const patient = record.patient as Record<string, unknown> | undefined;
  return [
    record.bed_allocation,
    record.bedAllocation,
    record.current_bed,
    record.allocated_bed,
    record.bed_details,
    record.bed && typeof record.bed === 'object' ? record.bed : null,
    typeof record.bed === 'string' ? record.bed : null,
    patient?.bed_allocation,
    patient?.bedAllocation,
    patient?.current_bed,
    patient?.allocated_bed,
  ];
};

const buildBedInfoFromParts = (
  bedObj: Record<string, unknown>,
  record: Record<string, unknown>,
  bedId: number,
): ResolvedBedInfo => {
  const floorName = cleanDisplayValue(
    bedObj.floor_name ?? bedObj.floor ?? record.floor_name ?? record.ward_name ?? record.recommended_ward,
  );
  const roomPart =
    cleanDisplayValue(bedObj.room_name ?? bedObj.room) ||
    (isValidNumericId(bedObj.room_number) ? `Room ${bedObj.room_number}` : '') ||
    cleanDisplayValue(record.room_name) ||
    (isValidNumericId(record.room_number) ? `Room ${record.room_number}` : cleanDisplayValue(record.room));
  const bedPart =
    cleanDisplayValue(bedObj.bed_name ?? bedObj.name ?? bedObj.bed_number ?? bedObj.number) ||
    cleanDisplayValue(record.bed_name ?? record.bed_number) ||
    (isValidNumericId(bedId) ? `Bed ${bedId}` : '');
  const detail = joinDisplayParts(floorName, roomPart, bedPart, bedObj.type ?? bedObj.bed_type ?? record.bed_type);
  return {
    bedId: isValidNumericId(bedId) ? bedId : 0,
    floor: floorName,
    room: roomPart,
    bed: bedPart,
    detail: detail || (isValidNumericId(bedId) ? `Bed ID ${bedId}` : ''),
  };
};

const extractBedInfoFromRecord = (
  record: Record<string, unknown> | null | undefined,
): ResolvedBedInfo | null => {
  if (!record) return null;

  const directIdKeys = ['bed_id', 'allocated_bed_id', 'recommended_bed_id', 'current_bed_id'] as const;
  for (const key of directIdKeys) {
    if (isValidNumericId(record[key])) {
      return buildBedInfoFromParts(record, record, Number(record[key]));
    }
  }

  for (const source of bedPayloadSourcesFromRecord(record)) {
    const parsed = parseBedPayload(source);
    if (!parsed) continue;
    if (typeof parsed === 'string') continue;
    const nestedId = parsed.bed_id ?? parsed.id ?? parsed.bedId;
    if (isValidNumericId(nestedId)) {
      return buildBedInfoFromParts(parsed, record, Number(nestedId));
    }
    const hasLabels = Boolean(
      parsed.bed_name || parsed.name || parsed.room_name || parsed.floor_name || parsed.room_number,
    );
    if (hasLabels) {
      const info = buildBedInfoFromParts(parsed, record, 0);
      if (info.detail) return info;
    }
  }

  const nestedBed = record.bed;
  if (nestedBed && typeof nestedBed === 'object' && !Array.isArray(nestedBed)) {
    const bed = nestedBed as Record<string, unknown>;
    const nestedId = bed.bed_id ?? bed.id;
    if (isValidNumericId(nestedId)) {
      return buildBedInfoFromParts(bed, record, Number(nestedId));
    }
  }

  const flatDetail = joinDisplayParts(
    record.floor_name ?? record.ward_name,
    record.room_name ?? (isValidNumericId(record.room_number) ? `Room ${record.room_number}` : record.room),
    record.bed_name,
    record.bed_number,
    record.bed_type,
  );
  if (flatDetail) {
    return { bedId: 0, floor: '', room: '', bed: '', detail: flatDetail };
  }

  return null;
};

const extractBedLineFromRecord = (record: Record<string, unknown> | null | undefined): string => {
  const info = extractBedInfoFromRecord(record);
  return info?.detail ?? '';
};

const extractBedIdFromRecord = (record: Record<string, unknown> | null | undefined): number => {
  const info = extractBedInfoFromRecord(record);
  if (info?.bedId && isValidNumericId(info.bedId)) return info.bedId;
  return 0;
};

const unwrapAppointmentList = (payload: unknown): Record<string, unknown>[] => {
  const root = unwrapApiRecord(payload) ?? (payload as Record<string, unknown> | null);
  if (!root) return [];
  if (Array.isArray(root)) return root as Record<string, unknown>[];
  if (Array.isArray(root.items)) return root.items as Record<string, unknown>[];
  if (Array.isArray(root.data)) return root.data as Record<string, unknown>[];
  return [];
};

const findBedContextOnFloors = (
  floors: unknown[],
  predicate: (bed: Record<string, unknown>) => boolean,
): { floor: Record<string, unknown>; room: Record<string, unknown>; bed: Record<string, unknown> } | null => {
  for (const floor of floors as Record<string, unknown>[]) {
    for (const room of ((floor.rooms as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
      for (const bed of ((room.beds as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
        if (predicate(bed)) return { floor, room, bed };
      }
    }
  }
  return null;
};

const isBedActivelyOccupied = (bed: Record<string, unknown>): boolean => {
  const status = String(bed.status ?? '').toLowerCase();
  return status === 'occupied' || status === 'reserved';
};

const bedPatientId = (bed: Record<string, unknown>): string => {
  const pid = bed.patient_id ?? (bed.patient as Record<string, unknown> | undefined)?.id;
  return pid ? String(pid) : '';
};

/** Drop stale patient linkage when API marks bed Available (empty) but still sends patient_id. */
const normalizeFloorsForDischarge = (floors: unknown[]): unknown[] =>
  (floors as Record<string, unknown>[]).map((floor) => ({
    ...floor,
    rooms: ((floor.rooms as Record<string, unknown>[]) || []).map((room) => ({
      ...room,
      beds: ((room.beds as Record<string, unknown>[]) || []).map((bed) => {
        if (isBedActivelyOccupied(bed)) return bed;
        if (bed.patient_id || bed.patient || bed.patient_name) {
          return { ...bed, patient_id: null, patient_name: null, patient: null };
        }
        return bed;
      }),
    })),
  }));

const findOccupiedBedIdsForPatient = (floors: unknown[], patientId: number): number[] => {
  const ids: number[] = [];
  const pidStr = String(patientId);
  for (const floor of floors as Record<string, unknown>[]) {
    for (const room of ((floor.rooms as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
      for (const bed of ((room.beds as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
        if (!isBedActivelyOccupied(bed)) continue;
        if (bedPatientId(bed) !== pidStr) continue;
        if (isValidNumericId(bed.id)) ids.push(Number(bed.id));
      }
    }
  }
  return ids;
};

const resolveBedLineFromBedId = (
  floors: unknown[],
  bedId: number,
  bedDetailById: Map<string, { title: string; subtitle: string }>,
): string => {
  if (!isValidNumericId(bedId)) return '';
  const mapped = bedDetailById.get(String(bedId));
  if (mapped) {
    const line = joinDisplayParts(mapped.title, mapped.subtitle);
    if (line) return line;
  }
  const ctx = findBedContextOnFloors(floors, (b) => String(b.id) === String(bedId));
  if (ctx) {
    const line = buildBedLineFromContext(ctx, bedId);
    if (line) return line;
    return formatBedDetailFromContext(ctx, bedId).detail;
  }
  return '';
};

const fetchBedDisplayLine = async (
  bedId: number,
  floors: unknown[],
  bedDetailById: Map<string, { title: string; subtitle: string }>,
  cache: Record<string, string>,
): Promise<string> => {
  if (!isValidNumericId(bedId)) return '';
  const key = String(bedId);
  if (cache[key]) return cache[key];
  const local = resolveBedLineFromBedId(floors, bedId, bedDetailById);
  if (local) {
    cache[key] = local;
    return local;
  }
  try {
    const res: unknown = await getBedApi(bedId);
    const bed = unwrapApiRecord(res) ?? (res as Record<string, unknown>);
    const line =
      extractBedLineFromRecord({ ...bed, bed_id: bedId }) ||
      joinDisplayParts(bed.name, bed.bed_number, bed.type ?? bed.bed_type) ||
      `Bed ID ${bedId}`;
    cache[key] = line;
    return line;
  } catch {
    return '';
  }
};

const applyBedLineForDischargeRow = (
  bedsByDischargeId: Record<string, string>,
  dischargeId: number,
  info: ResolvedBedInfo | null,
  floors: unknown[],
  bedDetailById: Map<string, { title: string; subtitle: string }>,
): void => {
  const key = String(dischargeId);
  if (bedsByDischargeId[key]) return;
  if (info?.detail) {
    bedsByDischargeId[key] = info.detail;
    return;
  }
  if (info?.bedId && isValidNumericId(info.bedId)) {
    const line = resolveBedLineFromBedId(floors, info.bedId, bedDetailById);
    if (line) bedsByDischargeId[key] = line;
  }
};

const applyInitiateBedDetailFromContext = (
  ctx: { floor?: Record<string, unknown>; room?: Record<string, unknown>; bed?: Record<string, unknown> },
  bedId: number,
): { floor: string; room: string; bed: string; detail: string } => {
  const floorLabel = ctx.floor
    ? `Floor ${ctx.floor.number ?? ''} - ${ctx.floor.name || ''}`.trim()
    : '';
  const roomLabel = ctx.room ? `Room ${ctx.room.number ?? ''} - ${ctx.room.name || ''}`.trim() : '';
  const bed = ctx.bed;
  const bedLabel = bed ? `${bed.name || `Bed #${bed.id ?? bedId}`} (${bed.type || bed.bed_type || 'General'})` : '';
  return {
    floor: floorLabel,
    room: roomLabel,
    bed: bedLabel,
    detail: [floorLabel, roomLabel, bedLabel].filter(Boolean).join(' • '),
  };
};

const formatBedDetailFromContext = (
  ctx: { floor?: Record<string, unknown>; room?: Record<string, unknown>; bed?: Record<string, unknown> },
  bedId: number,
): { bedId: number; floor: string; room: string; bed: string; detail: string } => {
  const floorLabel = ctx.floor
    ? joinDisplayParts(
        isValidNumericId(ctx.floor.number) ? `Floor ${ctx.floor.number}` : '',
        cleanDisplayValue(ctx.floor.name),
      )
    : '';
  const roomLabel = ctx.room
    ? joinDisplayParts(
        isValidNumericId(ctx.room.number) ? `Room ${ctx.room.number}` : '',
        cleanDisplayValue(ctx.room.name),
      )
    : '';
  const bed = ctx.bed;
  const bedLabel =
    cleanDisplayValue(bed?.name) ||
    cleanDisplayValue(bed?.bed_number) ||
    (isValidNumericId(bed?.id) ? `Bed ${bed?.id}` : isValidNumericId(bedId) ? `Bed ${bedId}` : '');
  const detail = joinDisplayParts(floorLabel, roomLabel, bedLabel, bed?.type ?? bed?.bed_type);
  return {
    bedId,
    floor: floorLabel,
    room: roomLabel,
    bed: bedLabel,
    detail: detail || (isValidNumericId(bedId) ? `Bed ID ${bedId}` : ''),
  };
};

const buildBedLineFromContext = (
  ctx: { floor?: Record<string, unknown>; room?: Record<string, unknown>; bed?: Record<string, unknown> },
  bedIdFallback?: number,
): string => {
  if (!ctx.bed) return '';
  const floorLabel = ctx.floor
    ? joinDisplayParts(
        isValidNumericId(ctx.floor.number) ? `Floor ${ctx.floor.number}` : '',
        ctx.floor.name,
      )
    : '';
  const roomLabel = ctx.room
    ? joinDisplayParts(
        isValidNumericId(ctx.room.number) ? `Room ${ctx.room.number}` : '',
        ctx.room.name,
      )
    : '';
  const bed = ctx.bed;
  const bedIdNum = Number(bed.id);
  const bedLabel =
    cleanDisplayValue(bed.name) ||
    cleanDisplayValue(bed.bed_number) ||
    cleanDisplayValue(bed.number) ||
    (isValidNumericId(bedIdNum) ? `Bed ${bedIdNum}` : isValidNumericId(bedIdFallback) ? `Bed ${bedIdFallback}` : '');
  return joinDisplayParts(floorLabel, roomLabel, bedLabel, bed.type ?? bed.bed_type);
};

const DISCHARGE_TABLE_CELL = 'px-3 py-3 align-top whitespace-nowrap';
const DISCHARGE_TABLE_CELL_WRAP = 'px-3 py-3 align-middle';
const DISCHARGE_TABLE_HEAD =
  'px-3 py-3 text-[10px] font-bold text-neutral-500 dark:text-neutral-500 uppercase tracking-wider align-middle';
const ACTIVE_DISCHARGE_DATA_COL_WIDTH = '13.714%';
const DISCHARGE_TEXT_CELL = 'text-xs font-semibold text-neutral-900 dark:text-neutral-100';

const ACTIVE_DISCHARGE_STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'pharmacy_pending', label: 'Pharmacy' },
  { value: 'billing_pending', label: 'Billing' },
  { value: 'payment_pending', label: 'Payment' },
  { value: 'doctor_pending', label: 'Doctor' },
] as const;

const getConditionBadgeClass = (condition: string | null | undefined): string => {
  const conditionLower = String(condition || '').toLowerCase();
  if (conditionLower === 'critical') return 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200';
  if (conditionLower === 'stable') return 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50';
  if (conditionLower === 'recovered') return 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border-blue-200';
  return 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900/50';
};

const countActiveDischargeClearances = (d: ActiveDischarge): number =>
  [d.pharmacy_cleared, d.billing_cleared, d.payment_cleared, d.doctor_approved].filter(Boolean).length;

const formatStayDuration = (admission: string, discharge: string): string => {
  try {
    const start = new Date(admission).getTime();
    const end = new Date(discharge).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end)) return '';
    const days = Math.max(1, Math.ceil(Math.abs(end - start) / (1000 * 60 * 60 * 24)));
    return days === 1 ? '1 day stay' : `${days} days stay`;
  } catch {
    return '';
  }
};

const BED_PART_LABELS = ['Floor', 'Room', 'Bed'] as const;

const parseBedDisplayParts = (bedLine: string): string[] => {
  const trimmed = bedLine.trim();
  if (!trimmed || trimmed === '—') return [];
  return trimmed
    .split(' · ')
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, BED_PART_LABELS.length);
};

const ActiveDischargeBedCell: React.FC<{ bedLine: string }> = ({ bedLine }) => {
  const { t } = useTranslation();
  const parts = parseBedDisplayParts(bedLine);
  if (parts.length === 0) {
    return <span className="text-xs text-neutral-400 dark:text-neutral-500">—</span>;
  }
  const getPartLabel = (index: number) => {
    switch (index) {
      case 0:
        return t('dischargeClearancesPage.table.floor', 'Floor');
      case 1:
        return t('dischargeClearancesPage.table.room', 'Room');
      case 2:
        return t('dischargeClearancesPage.table.bed', 'Bed');
      default:
        return t('dischargeClearancesPage.table.info', 'Info');
    }
  };
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 min-w-0">
      {parts.map((part, index) => (
        <React.Fragment key={`${part}-${index}`}>
          <span className="text-neutral-400 dark:text-neutral-500 font-semibold text-[11px] leading-snug whitespace-nowrap">
            {getPartLabel(index)}
          </span>
          <span className="text-neutral-800 dark:text-neutral-200 font-medium text-[11px] leading-snug break-words min-w-0">
            {part}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
};

const ActiveDischargeStayCell: React.FC<{ admissionDate: string; dischargeDate: string }> = ({
  admissionDate,
  dischargeDate,
}) => {
  const { t } = useTranslation();
  let stayLabel = '';
  try {
    const start = new Date(admissionDate).getTime();
    const end = new Date(dischargeDate).getTime();
    if (Number.isFinite(start) && Number.isFinite(end)) {
      const days = Math.max(1, Math.ceil(Math.abs(end - start) / (1000 * 60 * 60 * 24)));
      stayLabel =
        days === 1
          ? t('dischargeClearancesPage.table.oneDayStay', '1 day stay')
          : t('dischargeClearancesPage.table.daysStay', '{{count}} days stay', { count: days });
    }
  } catch {
    stayLabel = '';
  }

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 min-w-0">
      <span className="text-neutral-400 dark:text-neutral-500 font-semibold text-[11px] leading-snug whitespace-nowrap">
        {t('dischargeClearancesPage.table.in', 'In')}
      </span>
      <span className="text-neutral-800 dark:text-neutral-200 font-medium text-[11px] leading-snug whitespace-nowrap">
        {formatDate(admissionDate)}
      </span>
      <span className="text-neutral-400 dark:text-neutral-500 font-semibold text-[11px] leading-snug whitespace-nowrap">
        {t('dischargeClearancesPage.table.out', 'Out')}
      </span>
      <span className="text-neutral-800 dark:text-neutral-200 font-medium text-[11px] leading-snug whitespace-nowrap">
        {formatDate(dischargeDate)}
      </span>
      {stayLabel && (
        <p className="col-span-2 text-[10px] font-semibold text-neutral-500 dark:text-neutral-500 bg-neutral-100 dark:bg-neutral-800 rounded-md px-2 py-0.5 w-fit mt-0.5">
          {stayLabel}
        </p>
      )}
    </div>
  );
};

const ActiveDischargeClearanceStrip: React.FC<{ discharge: ActiveDischarge; compact?: boolean }> = ({
  discharge,
  compact = false,
}) => {
  const { t } = useTranslation();
  const steps = [
    { done: discharge.pharmacy_cleared, label: t('dischargeClearancesPage.table.pharmacy', 'Pharmacy'), Icon: Pill },
    { done: discharge.billing_cleared, label: t('dischargeClearancesPage.table.billing', 'Billing'), Icon: Receipt },
    { done: discharge.payment_cleared, label: t('dischargeClearancesPage.table.payment', 'Payment'), Icon: CreditCard },
    { done: discharge.doctor_approved, label: t('dischargeClearancesPage.table.doctor', 'Doctor'), Icon: UserCheck },
  ];
  const cleared = countActiveDischargeClearances(discharge);
  const progress = (cleared / 4) * 100;
  const clearedText = t('dischargeClearancesPage.clearanceWorkflow.cleared', 'Cleared');
  const pendingText = t('dischargeClearancesPage.clearanceWorkflow.pending', 'Pending');

  if (compact) {
    return (
      <div className="w-full min-w-0 flex flex-col items-stretch gap-1.5">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-[9px] font-bold uppercase tracking-wide text-neutral-400 dark:text-neutral-500 min-w-0 truncate">
            {t('dischargeClearancesPage.clearanceWorkflow.clearances', 'Clearances')}
          </span>
          <span
            className={`text-[10px] font-bold tabular-nums shrink-0 ${cleared === 4 ? 'text-emerald-600' : 'text-neutral-600 dark:text-neutral-400'}`}
          >
            {cleared}/4
          </span>
        </div>
        <div className="h-1 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${cleared === 4 ? 'bg-emerald-500' : 'bg-blue-500'}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex justify-between gap-0.5">
          {steps.map((step) => (
            <span
              key={step.label}
              title={`${step.label}: ${step.done ? clearedText : pendingText}`}
              className={`flex-1 flex items-center justify-center py-1 rounded-md border ${
                step.done
                  ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50'
                  : 'bg-neutral-50 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500 border-neutral-200 dark:border-neutral-800'
              }`}
            >
              <step.Icon className="w-3 h-3" />
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-[148px] max-w-[220px] mx-auto">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[10px] font-bold uppercase tracking-wide text-neutral-500 dark:text-neutral-500">
          {t('dischargeClearancesPage.table.progress', 'Progress')}
        </span>
        <span
          className={`text-[10px] font-bold tabular-nums ${cleared === 4 ? 'text-emerald-600' : 'text-neutral-600 dark:text-neutral-400'}`}
        >
          {cleared}/4
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden mb-2">
        <div
          className={`h-full rounded-full transition-all duration-300 ${cleared === 4 ? 'bg-emerald-500' : 'bg-blue-500'}`}
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="grid grid-cols-4 gap-1">
        {steps.map((step) => (
          <span
            key={step.label}
            title={`${step.label}: ${step.done ? clearedText : pendingText}`}
            className={`inline-flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg border text-[9px] font-semibold leading-tight ${
              step.done
                ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50'
                : 'bg-neutral-50 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-500 border-neutral-200 dark:border-neutral-800'
            }`}
          >
            <step.Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden 2xl:block truncate max-w-full px-0.5">{step.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
};

const FinalBillAmountCell: React.FC<{
  amount: number;
  tone?: 'default' | 'net' | 'balance';
}> = ({ amount, tone = 'default' }) => {
  const className =
    tone === 'net'
      ? 'text-xs font-semibold text-neutral-900 dark:text-neutral-100 tabular-nums'
      : tone === 'balance'
        ? `text-xs font-semibold tabular-nums ${amount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`
        : 'text-xs font-medium text-neutral-700 dark:text-neutral-300 tabular-nums';
  return <span className={className}>{formatCurrency(amount)}</span>;
};

const FinalBillMobileAmountGrid: React.FC<{
  gross: number;
  discount: number;
  net: number;
  advance: number;
  balance: number;
  refund: number;
}> = ({ gross, discount, net, advance, balance, refund }) => {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
      {[
        { label: t('dischargeClearancesPage.finalBill.gross', 'Gross'), value: gross },
        { label: t('dischargeClearancesPage.finalBill.discount', 'Discount'), value: discount },
        { label: t('dischargeClearancesPage.finalBill.net', 'Net'), value: net, highlight: true },
        { label: t('dischargeClearancesPage.finalBill.advance', 'Advance'), value: advance },
        { label: t('dischargeClearancesPage.finalBill.balance', 'Balance'), value: balance, balance: true },
        { label: t('dischargeClearancesPage.finalBill.refund', 'Refund'), value: refund },
      ].map((item) => (
        <div
          key={item.label}
          className="rounded-lg bg-neutral-50 dark:bg-neutral-800 border border-neutral-100 dark:border-neutral-800 px-2.5 py-2 min-w-0"
        >
          <p className="text-[9px] font-bold uppercase tracking-wide text-neutral-400 dark:text-neutral-500">{item.label}</p>
          <p
            className={`mt-0.5 tabular-nums truncate ${
              item.balance
                ? balance > 0
                  ? 'font-semibold text-amber-700 dark:text-amber-400'
                  : 'font-semibold text-emerald-700 dark:text-emerald-400'
                : item.highlight
                  ? 'font-semibold text-neutral-900 dark:text-neutral-100'
                  : 'font-medium text-neutral-800 dark:text-neutral-200'
            }`}
          >
            {formatCurrency(item.value)}
          </p>
        </div>
      ))}
    </div>
  );
};

const formatDoctorDisplayName = (raw: string): string => {
  const name = cleanDisplayValue(raw);
  if (!name) return '—';
  if (/^dr\.?\s/i.test(name)) return name;
  return `Dr. ${name}`;
};

const parseFinalBillsList = (data: unknown): FinalBillListItem[] => {
  if (Array.isArray(data)) return data as FinalBillListItem[];
  if (data && typeof data === 'object' && Array.isArray((data as FinalBillListResponse).items)) {
    return (data as FinalBillListResponse).items;
  }
  return [];
};

const looksLikeDischargeRecord = (item: unknown): boolean => {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return isValidNumericId(rec.id) && ('discharge_number' in rec || 'patient_id' in rec || 'appointment_id' in rec);
};

const parseActiveDischargesList = (payload: unknown, depth = 0): ActiveDischarge[] => {
  if (Array.isArray(payload)) {
    if (payload.length === 0 || looksLikeDischargeRecord(payload[0])) {
      return payload as ActiveDischarge[];
    }
    return [];
  }
  if (!payload || typeof payload !== 'object' || depth > 4) return [];

  const nested = payload as Record<string, unknown>;
  const preferredKeys = ['discharges', 'items', 'results', 'records', 'data'];
  for (const key of preferredKeys) {
    const candidate = nested[key];
    if (Array.isArray(candidate)) {
      if (candidate.length === 0 || looksLikeDischargeRecord(candidate[0])) {
        return candidate as ActiveDischarge[];
      }
      continue;
    }
    if (candidate && typeof candidate === 'object') {
      const inner = parseActiveDischargesList(candidate, depth + 1);
      if (inner.length > 0) return inner;
    }
  }

  for (const value of Object.values(nested)) {
    if (Array.isArray(value) && (value.length === 0 || looksLikeDischargeRecord(value[0]))) {
      return value as ActiveDischarge[];
    }
  }
  for (const value of Object.values(nested)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const inner = parseActiveDischargesList(value, depth + 1);
      if (inner.length > 0) return inner;
    }
  }
  return [];
};

const buildFinalBillsParams = (query: { patient_id: string; status: string }) => {
  const params: { skip: number; limit: number; patient_id?: number; status?: string } = {
    skip: 0,
    limit: 50,
  };
  const patientIdNum = Number(query.patient_id.trim());
  if (query.patient_id.trim() && Number.isFinite(patientIdNum) && patientIdNum > 0) {
    params.patient_id = patientIdNum;
  }
  if (query.status !== 'all') {
    params.status = query.status;
  }
  return params;
};

const mergeFinalBillPatientCatalog = (
  bills: FinalBillListItem[],
  prev: Record<string, string>,
): Record<string, string> => {
  const next = { ...prev };
  for (const bill of bills) {
    if (!isValidNumericId(bill.patient_id)) continue;
    const key = String(bill.patient_id);
    const name = cleanDisplayValue(bill.patient_name);
    if (name) next[key] = name;
  }
  return next;
};

const unwrapClearanceStatusFromApi = (payload: unknown): ClearanceStatus | null => {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const data = (root.data ?? root) as Record<string, unknown>;
  if (typeof data.pharmacy_cleared === 'boolean' || typeof data.billing_cleared === 'boolean') {
    return data as unknown as ClearanceStatus;
  }
  return null;
};

const unwrapActiveDischargeFromApi = (payload: unknown): ActiveDischarge | null => {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  if (root.data && typeof root.data === 'object') {
    const nested = root.data as ActiveDischarge;
    if (isValidNumericId(nested.id)) return nested;
  }
  const direct = payload as ActiveDischarge;
  if (isValidNumericId(direct.id)) return direct;
  return null;
};

const toApiNumber = (value: unknown, fallback = 0): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const normalizeFinalBillFromApi = (payload: unknown): FinalBill | null => {
  if (payload == null || typeof payload !== 'object') return null;
  const root = payload as Record<string, unknown>;
  const raw =
    root.data != null && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root;

  const billNumber = cleanDisplayValue(raw.bill_number);
  if (!billNumber && !isValidNumericId(raw.id)) return null;

  const itemsRaw = Array.isArray(raw.items) ? raw.items : [];
  const items = itemsRaw.map((item) => {
    const row = item as Record<string, unknown>;
    const description =
      cleanDisplayValue(row.item_name) ||
      cleanDisplayValue(row.description) ||
      cleanDisplayValue(row.item_type) ||
      'Item';
    const amount = toApiNumber(row.total_price ?? row.amount);
    return {
      description,
      amount,
      item_type: cleanDisplayValue(row.item_type) || undefined,
      quantity: isValidNumericId(row.quantity) ? toApiNumber(row.quantity) : undefined,
      unit_price: row.unit_price != null ? toApiNumber(row.unit_price) : undefined,
    };
  });

  const taxAmount = toApiNumber(raw.tax_amount ?? raw.tax);
  const discountAmount = toApiNumber(raw.discount_amount ?? raw.discount);
  const status = String(raw.status || '');
  const paymentStatus = cleanDisplayValue(raw.payment_status) || status;

  return {
    id: toApiNumber(raw.id),
    bill_number: billNumber || `BILL-${raw.id}`,
    discharge_id: toApiNumber(raw.discharge_id),
    patient_id: isValidNumericId(raw.patient_id) ? toApiNumber(raw.patient_id) : undefined,
    appointment_id: isValidNumericId(raw.appointment_id) ? toApiNumber(raw.appointment_id) : undefined,
    doctor_id: isValidNumericId(raw.doctor_id) ? toApiNumber(raw.doctor_id) : undefined,
    bed_id: isValidNumericId(raw.bed_id) ? toApiNumber(raw.bed_id) : null,
    gross_total: toApiNumber(raw.gross_total),
    discount_amount: discountAmount,
    discount: discountAmount,
    discount_reason: cleanDisplayValue(raw.discount_reason) || undefined,
    tax_rate: toApiNumber(raw.tax_rate),
    tax_amount: taxAmount,
    tax: taxAmount,
    net_total: toApiNumber(raw.net_total),
    advance_adjusted: toApiNumber(raw.advance_adjusted),
    balance_amount: toApiNumber(raw.balance_amount ?? raw.balance),
    refund_amount: toApiNumber(raw.refund_amount),
    status,
    payment_mode: cleanDisplayValue(raw.payment_mode) || undefined,
    payment_status: paymentStatus,
    notes: cleanDisplayValue(raw.notes) || null,
    settled_at: cleanDisplayValue(raw.settled_at) || null,
    settled_by: isValidNumericId(raw.settled_by) ? toApiNumber(raw.settled_by) : null,
    created_at: String(raw.created_at || ''),
    updated_at: cleanDisplayValue(raw.updated_at) || undefined,
    bed_charges: toApiNumber(raw.bed_charges),
    doctor_charges: toApiNumber(raw.doctor_charges),
    lab_charges: toApiNumber(raw.lab_charges),
    radiology_charges: toApiNumber(raw.radiology_charges),
    pharmacy_charges: toApiNumber(raw.pharmacy_charges),
    procedure_charges: toApiNumber(raw.procedure_charges),
    prior_opd_charges: toApiNumber(raw.prior_opd_charges),
    items,
  };
};

type GenerateBillFormState = {
  bed_id: number;
  discount_amount: number;
  additional_doctor_visits: number;
  gst_rate: number;
  include_prior_opd_balance: boolean;
  notes: string;
  procedure_charges: ProcedureCharge[];
};

const buildGenerateFinalBillPayload = (form: GenerateBillFormState): GenerateFinalBillPayload => {
  const procedureCharges = form.procedure_charges
    .filter((charge) => cleanDisplayValue(charge.description) && Number(charge.amount) > 0)
    .map((charge) => ({
      description: charge.description.trim(),
      amount: Number(charge.amount),
    }));

  return {
    bed_id: Number(form.bed_id),
    discount_amount: Math.max(0, Number(form.discount_amount) || 0),
    additional_doctor_visits: Math.max(0, Math.floor(Number(form.additional_doctor_visits) || 0)),
    gst_rate: Math.min(28, Math.max(0, Number(form.gst_rate) || 0)),
    procedure_charges: procedureCharges,
    include_prior_opd_balance: Boolean(form.include_prior_opd_balance),
    notes: cleanDisplayValue(form.notes) || '',
  };
};

const mapDischargeToClearanceStatus = (discharge: ActiveDischarge): ClearanceStatus => ({
  pharmacy_cleared: Boolean(discharge.pharmacy_cleared),
  pharmacy_cleared_at: discharge.pharmacy_cleared_at,
  billing_cleared: Boolean(discharge.billing_cleared),
  billing_cleared_at: discharge.billing_cleared_at,
  billing_id: discharge.billing_id,
  final_bill_id: discharge.final_bill_id,
  payment_cleared: Boolean(discharge.payment_cleared),
  payment_cleared_at: discharge.payment_cleared_at,
  doctor_approved: Boolean(discharge.doctor_approved),
  doctor_approved_at: discharge.doctor_approved_at,
  ready_for_discharge:
    Boolean(discharge.doctor_approved) ||
    Boolean(discharge.gate_pass_number) ||
    String(discharge.discharge_status || '').toLowerCase().includes('discharge'),
  discharge_status: discharge.discharge_status,
});

const hasFinalBillToFetch = (
  clearance: ClearanceStatus | null | undefined,
  discharge: ActiveDischarge | null | undefined,
): boolean =>
  Boolean(
    isValidNumericId(clearance?.final_bill_id) ||
    isValidNumericId(clearance?.billing_id) ||
    clearance?.billing_cleared ||
    isValidNumericId(discharge?.final_bill_id) ||
    isValidNumericId(discharge?.billing_id) ||
    discharge?.billing_cleared,
  );

const hasGatePassToFetch = (
  clearance: ClearanceStatus | null | undefined,
  discharge: ActiveDischarge | null | undefined,
): boolean =>
  Boolean(
    clearance?.doctor_approved ||
    discharge?.doctor_approved ||
    Boolean(discharge && cleanDisplayValue(discharge.gate_pass_number)),
  );

type DischargeNextAction =
  | 'clear_pharmacy'
  | 'generate_final_bill'
  | 'clear_billing'
  | 'clear_payment'
  | 'approve_discharge'
  | 'download_gate_pass'
  | 'complete';

type WorkflowStepId = 'pharmacy' | 'billing' | 'payment' | 'doctor' | 'gate';

type BillingSubStep = 'generate_bill' | 'clear_billing' | 'done';

const resolveDischargeNextAction = (
  clearance: ClearanceStatus,
  finalBill: FinalBill | null,
): DischargeNextAction => {
  if (!clearance.pharmacy_cleared) return 'clear_pharmacy';
  if (!clearance.billing_cleared) {
    return finalBill ? 'clear_billing' : 'generate_final_bill';
  }
  if (!clearance.payment_cleared) return 'clear_payment';
  if (!clearance.doctor_approved) return 'approve_discharge';
  return 'download_gate_pass';
};

const resolveBillingSubStep = (
  clearance: ClearanceStatus,
  finalBill: FinalBill | null,
): BillingSubStep => {
  if (clearance.billing_cleared) return 'done';
  if (!finalBill) return 'generate_bill';
  return 'clear_billing';
};

const nextActionLabel = (action: DischargeNextAction): string => {
  switch (action) {
    case 'clear_pharmacy':
      return 'Clear Pharmacy';
    case 'generate_final_bill':
      return 'Generate Final Bill';
    case 'clear_billing':
      return 'Clear Billing';
    case 'clear_payment':
      return 'Clear Payment';
    case 'approve_discharge':
      return 'Approve Discharge';
    case 'download_gate_pass':
      return 'Download Gate Pass';
    case 'complete':
      return 'Done';
  }
};

const nextActionToStepId = (action: DischargeNextAction): WorkflowStepId | null => {
  switch (action) {
    case 'clear_pharmacy':
      return 'pharmacy';
    case 'generate_final_bill':
    case 'clear_billing':
      return 'billing';
    case 'clear_payment':
      return 'payment';
    case 'approve_discharge':
      return 'doctor';
    case 'download_gate_pass':
    case 'complete':
      return 'gate';
    default:
      return null;
  }
};

const nextActionStatusHint = (
  action: DischargeNextAction,
  t?: TFunction
): string => {
  if (t) {
    const key = `dischargeClearancesPage.workflow.hints.${action}`;
    const translated = t(key);
    if (translated && translated !== key) return translated;
  }
  switch (action) {
    case 'clear_pharmacy':
      return 'Next: Clear pharmacy (verify returned/unbilled medications).';
    case 'generate_final_bill':
      return 'Next: Generate final bill (required before billing clearance).';
    case 'clear_billing':
      return 'Next: Verify final bill and clear billing.';
    case 'clear_payment':
      return 'Next: Record payment and clear payment.';
    case 'approve_discharge':
      return 'Next: Doctor final approval to generate gate pass.';
    case 'download_gate_pass':
      return 'Ready for discharge! Download the gate pass below.';
    case 'complete':
      return 'Discharge process complete.';
  }
};

const formatBillStatusLabel = (
  status: string | null | undefined,
  t?: TFunction
): string => {
  const raw = cleanDisplayValue(status);
  if (!raw) return '—';
  const key = raw.toLowerCase();
  if (t) {
    const map: Record<string, string> = {
      pending: 'dischargeClearancesPage.finalBills.statusPending',
      paid: 'dischargeClearancesPage.finalBills.statusPaid',
      partial: 'dischargeClearancesPage.finalBills.statusPartial',
      cancelled: 'dischargeClearancesPage.finalBills.statusCancelled',
      completed: 'dischargeClearancesPage.statusBadge.cleared',
      cleared: 'dischargeClearancesPage.statusBadge.cleared',
    };
    if (map[key]) {
      const translated = t(map[key]);
      if (translated && translated !== map[key]) return translated;
    }
  }
  return raw
    .replace(/_/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

const FinalBillDetailView = ({
  bill,
  patientLabel,
}: {
  bill: FinalBill;
  patientLabel?: string;
}) => {
  const { t } = useTranslation();
  const discount = bill.discount_amount ?? bill.discount ?? 0;
  const chargeLines: { label: string; amount: number }[] = [
    { label: t('dischargeClearancesPage.finalBill.charges.bed', 'Bed charges'), amount: bill.bed_charges ?? 0 },
    { label: t('dischargeClearancesPage.finalBill.charges.doctor', 'Doctor charges'), amount: bill.doctor_charges ?? 0 },
    { label: t('dischargeClearancesPage.finalBill.charges.lab', 'Lab charges'), amount: bill.lab_charges ?? 0 },
    { label: t('dischargeClearancesPage.finalBill.charges.radiology', 'Radiology charges'), amount: bill.radiology_charges ?? 0 },
    { label: t('dischargeClearancesPage.finalBill.charges.pharmacy', 'Pharmacy charges'), amount: bill.pharmacy_charges ?? 0 },
    { label: t('dischargeClearancesPage.finalBill.charges.procedure', 'Procedure charges'), amount: bill.procedure_charges ?? 0 },
    { label: t('dischargeClearancesPage.finalBill.charges.priorOpd', 'Prior OPD charges'), amount: bill.prior_opd_charges ?? 0 },
  ];

  return (
    <div className="space-y-4 text-sm">
      <div className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <p className="text-neutral-500 dark:text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.billNumber', 'Bill number')}</p>
          <p className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">{bill.bill_number}</p>
        </div>
        <div>
          <p className="text-neutral-500 dark:text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.status', 'Status')}</p>
          <span
            className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${finalBillStatusClass(bill.status)}`}
          >
            {formatBillStatusLabel(bill.status, t)}
          </span>
        </div>
        {patientLabel && (
          <div className="col-span-2">
            <p className="text-neutral-500 dark:text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.patient', 'Patient')}</p>
            <p className="font-medium text-neutral-900 dark:text-neutral-100">{patientLabel}</p>
          </div>
        )}
        <div>
          <p className="text-neutral-500 dark:text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.created', 'Created')}</p>
          <p className="text-neutral-900 dark:text-neutral-100">{formatDateTime(bill.created_at)}</p>
        </div>
        {bill.payment_status && (
          <div>
            <p className="text-neutral-500 dark:text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.paymentStatus', 'Payment status')}</p>
            <p className="text-neutral-900 dark:text-neutral-100">{formatBillStatusLabel(bill.payment_status, t)}</p>
          </div>
        )}
        {bill.payment_mode && (
          <div>
            <p className="text-neutral-500 dark:text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.paymentMode', 'Payment mode')}</p>
            <p className="text-neutral-900 dark:text-neutral-100">{formatBillStatusLabel(bill.payment_mode, t)}</p>
          </div>
        )}
        {bill.settled_at && (
          <div>
            <p className="text-neutral-500 dark:text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.settledAt', 'Settled at')}</p>
            <p className="text-neutral-900 dark:text-neutral-100">{formatDateTime(bill.settled_at)}</p>
          </div>
        )}
      </div>

      {bill.notes && (
        <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800 px-3 py-2">
          <p className="text-neutral-500 dark:text-neutral-500 text-xs">{t('dischargeClearancesPage.finalBill.notes', 'Notes')}</p>
          <p className="text-neutral-800 dark:text-neutral-200 text-sm mt-0.5 whitespace-pre-wrap">{bill.notes}</p>
        </div>
      )}

      {(bill.items?.length ?? 0) > 0 ? (
        <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden">
          <div className="bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wide">
            {t('dischargeClearancesPage.finalBill.lineItems', 'Bill line items')}
          </div>
          <ul className="divide-y divide-neutral-100">
            {bill.items?.map((item, i) => {
              const itemAmount = (item as any).total_price ?? item.amount ?? 0;
              if (itemAmount <= 0) return null;
              return (
                <li key={`item-${i}`} className="px-3 py-2.5 flex justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-neutral-800 dark:text-neutral-200 font-medium text-sm leading-snug">
                      {(item as any).item_name || item.description || t('dischargeClearancesPage.finalBill.item', 'Item')}
                    </p>
                    {(item.quantity != null || item.unit_price != null) && (
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-500 mt-0.5 tabular-nums">
                        {item.quantity != null ? `Qty ${item.quantity}` : ''}
                        {item.quantity != null && item.unit_price != null ? ' × ' : ''}
                        {item.unit_price != null ? formatCurrency(item.unit_price) : ''}
                      </p>
                    )}
                  </div>
                  <span className="font-semibold tabular-nums text-neutral-900 dark:text-neutral-100 shrink-0">
                    {formatCurrency(itemAmount)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        chargeLines.some((line) => line.amount !== 0) && (
          <div className="border border-neutral-200 dark:border-neutral-800 rounded-lg overflow-hidden">
            <div className="bg-neutral-50 dark:bg-neutral-800 px-3 py-2 text-xs font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wide">
              {t('dischargeClearancesPage.finalBill.chargeBreakdown', 'Charge breakdown')}
            </div>
            <ul className="divide-y divide-neutral-100">
              {chargeLines
                .filter((line) => line.amount !== 0)
                .map((line) => (
                  <li key={line.label} className="flex justify-between px-3 py-2">
                    <span className="text-neutral-600 dark:text-neutral-400">{line.label}</span>
                    <span className="font-medium tabular-nums text-neutral-900 dark:text-neutral-100">
                      {formatCurrency(line.amount)}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        )
      )}

      <div className="bg-neutral-50 dark:bg-neutral-800 rounded-lg p-3 space-y-2 border border-neutral-100 dark:border-neutral-800">
        <div className="flex justify-between">
          <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.finalBill.grossTotal', 'Gross total')}</span>
          <span className="font-medium tabular-nums">{formatCurrency(bill.gross_total)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.finalBill.discount', 'Discount')}</span>
          <span className="font-medium tabular-nums">{formatCurrency(discount)}</span>
        </div>
        {bill.discount_reason && (
          <p className="text-xs text-neutral-500 dark:text-neutral-500">{t('dischargeClearancesPage.finalBill.reason', 'Reason:')} {bill.discount_reason}</p>
        )}
        {(bill.tax_amount != null || bill.tax != null) && (
          <div className="flex justify-between">
            <span className="text-neutral-600 dark:text-neutral-400">
              {t('dischargeClearancesPage.finalBill.tax', 'Tax')}{bill.tax_rate != null ? ` (${bill.tax_rate}%)` : ''}
            </span>
            <span className="font-medium tabular-nums">
              {formatCurrency(bill.tax_amount ?? bill.tax ?? 0)}
            </span>
          </div>
        )}
        <div className="flex justify-between border-t border-neutral-200 dark:border-neutral-800 pt-2">
          <span className="font-semibold text-neutral-900 dark:text-neutral-100">{t('dischargeClearancesPage.finalBill.netTotal', 'Net total')}</span>
          <span className="font-bold tabular-nums text-neutral-900 dark:text-neutral-100">
            {formatCurrency(bill.net_total)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.finalBill.advanceAdjusted', 'Advance adjusted')}</span>
          <span className="font-medium tabular-nums">{formatCurrency(bill.advance_adjusted)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.finalBill.balance', 'Balance')}</span>
          <span
            className={`font-bold tabular-nums ${bill.balance_amount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}
          >
            {formatCurrency(bill.balance_amount)}
          </span>
        </div>
        {(bill.refund_amount ?? 0) > 0 && (
          <div className="flex justify-between">
            <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.finalBill.refund', 'Refund')}</span>
            <span className="font-medium tabular-nums">{formatCurrency(bill.refund_amount)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

const finalBillStatusClass = (status: string | null | undefined): string => {
  const key = String(status || '').toLowerCase();
  if (key.includes('paid') || key.includes('complete') || key.includes('settled')) {
    return 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50';
  }
  if (key.includes('pending') || key.includes('due') || key.includes('partial')) {
    return 'bg-amber-50 dark:bg-amber-900/30 text-amber-800 border-amber-200 dark:border-amber-900/50';
  }
  if (key.includes('cancel') || key.includes('fail') || key.includes('void')) {
    return 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200';
  }
  return 'bg-neutral-50 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-800';
};

// Status badge component
const StatusBadge = ({
  status,
  value,
}: {
  status: boolean | string;
  value?: string;
}) => {
  const { t } = useTranslation();
  const isCompleted = status === true || status === 'completed' || status === 'cleared';
  const isPending = status === false || status === 'pending';
  const isFailed = status === 'failed' || status === 'blocked';

  return (
    <span
      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${
        isCompleted
          ? 'bg-green-100 text-green-800'
          : isPending
            ? 'bg-amber-100 text-amber-800'
            : isFailed
              ? 'bg-red-100 text-red-800'
              : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200'
      }`}
    >
      {isCompleted && <CheckCircle className="w-4 h-4" />}
      {isPending && <Clock className="w-4 h-4" />}
      {isFailed && <XCircle className="w-4 h-4" />}
      {value || (isCompleted ? t('dischargeClearancesPage.statusBadge.cleared', 'Cleared') : isPending ? t('dischargeClearancesPage.statusBadge.pending', 'Pending') : t('dischargeClearancesPage.statusBadge.notStarted', 'Not Started'))}
    </span>
  );
};



// Clearance workflow stepper with progress bar
const ClearanceWorkflow = ({
  clearance,
  nextAction,
  currentStepId,
  billingSubStep,
  footerAction,
}: {
  clearance: ClearanceStatus;
  nextAction: DischargeNextAction | null;
  currentStepId?: WorkflowStepId;
  billingSubStep?: BillingSubStep;
  footerAction?: React.ReactNode;
}) => {
  const { t } = useTranslation();
  const billingDescription =
    billingSubStep === 'generate_bill'
      ? t('dischargeClearancesPage.workflow.billingDescGenerate', 'Generate final bill, then verify billing')
      : t('dischargeClearancesPage.workflow.billingDescVerify', 'Verify billing details');

  const steps: Array<{
    id: WorkflowStepId;
    title: string;
    icon: typeof Pill;
    cleared: boolean;
    timestamp: string | null;
    description: string;
  }> = [
    {
      id: 'pharmacy',
      title: t('dischargeClearancesPage.workflow.pharmacyClearance', 'Pharmacy Clearance'),
      icon: Pill,
      cleared: clearance.pharmacy_cleared,
      timestamp: clearance.pharmacy_cleared_at,
      description: t('dischargeClearancesPage.workflow.pharmacyDesc', 'Verify returned/unbilled medications'),
    },
    {
      id: 'billing',
      title: t('dischargeClearancesPage.workflow.billingClearance', 'Billing Clearance'),
      icon: Receipt,
      cleared: clearance.billing_cleared,
      timestamp: clearance.billing_cleared_at,
      description: billingDescription,
    },
    {
      id: 'payment',
      title: t('dischargeClearancesPage.workflow.paymentClearance', 'Payment Clearance'),
      icon: CreditCard,
      cleared: clearance.payment_cleared,
      timestamp: clearance.payment_cleared_at,
      description: t('dischargeClearancesPage.workflow.paymentDesc', 'Record payment details'),
    },
    {
      id: 'doctor',
      title: t('dischargeClearancesPage.workflow.doctorApproval', 'Doctor Approval'),
      icon: UserCheck,
      cleared: clearance.doctor_approved,
      timestamp: clearance.doctor_approved_at,
      description: t('dischargeClearancesPage.workflow.doctorDesc', 'Doctor final sign-off'),
    },
    {
      id: 'gate',
      title: t('dischargeClearancesPage.workflow.gatePassReady', 'Gate Pass Ready'),
      icon: BadgeCheck,
      cleared: clearance.doctor_approved,
      timestamp: clearance.doctor_approved_at,
      description: t('dischargeClearancesPage.workflow.gatePassDesc', 'Download gate pass after doctor approval'),
    },
  ];

  const completedSteps = steps.filter((s) => s.cleared).length;
  const progressPercent = (completedSteps / steps.length) * 100;
  const flowReady =
    nextAction === 'download_gate_pass' || nextAction === 'complete';

  return (
    <div className="bg-white dark:bg-neutral-900 rounded-lg border border-neutral-200 dark:border-neutral-800 p-6">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">{t('dischargeClearancesPage.workflow.dischargeProgress', 'Discharge Progress')}</h3>
          <span className="text-sm font-medium text-neutral-600 dark:text-neutral-400">
            {completedSteps}/{steps.length} {t('dischargeClearancesPage.workflow.completed', 'completed')}
          </span>
        </div>
        <div className="w-full h-2 bg-neutral-200 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-blue-600"
            initial={{ width: 0 }}
            animate={{ width: `${progressPercent}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>

      <div className="space-y-4">
        {steps.map((step, idx) => {
          const StepIcon = step.icon;
          const isCurrent = currentStepId === step.id && !step.cleared;
          return (
            <div key={step.id}>
              <div
                className={`flex items-start gap-4 p-3 rounded-lg transition-colors ${
                  isCurrent
                    ? 'bg-blue-50 dark:bg-blue-900/30 ring-1 ring-blue-100 dark:ring-blue-900'
                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-800'
                }`}
              >
                <div
                  className={`flex items-center justify-center w-10 h-10 rounded-full flex-shrink-0 transition-all ${
                    step.cleared
                      ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500'
                  }`}
                >
                  {step.cleared ? (
                    <CheckCircle className="w-6 h-6" />
                  ) : (
                    <StepIcon className="w-6 h-6" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className={`font-medium ${
                      step.cleared ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">{step.description}</p>
                  {step.cleared && step.timestamp && (
                    <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                      ✓ {t('dischargeClearancesPage.workflow.completedLabel', 'Completed')} {formatDateTime(step.timestamp)}
                    </p>
                  )}
                </div>
              </div>
              {idx < steps.length - 1 && step.cleared && (
                <div className="ml-5 h-4 border-l-2 border-green-300 my-1" />
              )}
              {idx < steps.length - 1 && !step.cleared && (
                <div className="ml-5 h-4 border-l-2 border-neutral-200 dark:border-neutral-800 my-1" />
              )}
            </div>
          );
        })}
      </div>

      <div
        className={`mt-6 p-4 rounded-lg border ${
          flowReady ? 'bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-900/50' : 'bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-900/50'
        }`}
      >
        <div className="flex items-start gap-2">
          {flowReady ? (
            <CheckCheck className="w-5 h-5 text-green-700 dark:text-green-400 flex-shrink-0 mt-0.5" />
          ) : (
            <Info className="w-5 h-5 text-blue-700 dark:text-blue-400 flex-shrink-0 mt-0.5" />
          )}
          <div className={`text-sm ${flowReady ? 'text-green-800 dark:text-green-400' : 'text-blue-800 dark:text-blue-400'}`}>
            <p className="font-medium mb-1">{t('dischargeClearancesPage.workflow.statusLabel', 'Status:')}</p>
            <p>
              {nextAction
                ? flowReady
                  ? `✓ ${nextActionStatusHint(nextAction, t)}`
                  : `⚠ ${nextActionStatusHint(nextAction, t)}`
                : `⚠ ${t('dischargeClearancesPage.workflow.statusFallback', 'Complete all clearances before final approval.')}`}
            </p>
          </div>
        </div>
      </div>
      {footerAction ? <div className="mt-4 pt-2 border-t border-neutral-100 dark:border-neutral-800">{footerAction}</div> : null}
    </div>
  );
};

const DischargeWorkflowFooter = ({
  nextAction,
  pendingAction,
  gatePass,
  onClearPharmacy,
  onGenerateBill,
  onClearBilling,
  onClearPayment,
  onApproveDischarge,
  onDownloadGatePass,
  onPrintGatePass,
}: {
  nextAction: DischargeNextAction;
  pendingAction: string;
  gatePass: GatePass | null;
  onClearPharmacy: () => void;
  onGenerateBill: () => void;
  onClearBilling: () => void;
  onClearPayment: () => void;
  onApproveDischarge: () => void;
  onDownloadGatePass: () => void;
  onPrintGatePass: () => void;
}) => {
  const { t } = useTranslation();
  const label = t(`dischargeClearancesPage.nextAction.${nextAction}`, nextActionLabel(nextAction));

  if (nextAction === 'complete') {
    return null;
  }

  if (nextAction === 'download_gate_pass') {
    return (
      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={onDownloadGatePass}
          disabled={pendingAction === 'gate-download'}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium disabled:opacity-50"
        >
          {pendingAction === 'gate-download' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          {label}
        </button>

      </div>
    );
  }

  const pendingKey =
    nextAction === 'clear_pharmacy'
      ? 'pharmacy'
      : nextAction === 'generate_final_bill'
        ? 'bill'
        : nextAction === 'clear_billing'
          ? 'billing'
          : nextAction === 'clear_payment'
            ? 'payment'
            : 'approve';

  const onClick =
    nextAction === 'clear_pharmacy'
      ? onClearPharmacy
      : nextAction === 'generate_final_bill'
        ? onGenerateBill
        : nextAction === 'clear_billing'
          ? onClearBilling
          : nextAction === 'clear_payment'
            ? onClearPayment
            : onApproveDischarge;

  const solidClass =
    nextAction === 'clear_pharmacy'
      ? 'bg-blue-600 text-white hover:bg-blue-700'
      : nextAction === 'generate_final_bill'
        ? 'bg-orange-600 text-white hover:bg-orange-700'
        : nextAction === 'clear_billing'
          ? 'bg-purple-600 text-white hover:bg-purple-700'
          : nextAction === 'clear_payment'
            ? 'bg-red-600 text-white hover:bg-red-700'
            : 'bg-green-600 text-white hover:bg-green-700';

  if (nextAction === 'clear_pharmacy') {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={pendingAction === pendingKey}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-blue-600 font-semibold hover:text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-neutral-800 rounded-lg transition-colors disabled:opacity-50"
      >
        {pendingAction === pendingKey && <Loader2 className="w-4 h-4 animate-spin" />}
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pendingAction === pendingKey}
      className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg transition-colors font-medium disabled:opacity-50 ${solidClass}`}
    >
      {pendingAction === pendingKey && <Loader2 className="w-4 h-4 animate-spin" />}
      {label}
    </button>
  );
};

// Main Page
const DischargeClearancesPage: React.FC = () => {
  const toast = useToast();
  const { t } = useTranslation();

  // State
  const [activeDischarges, setActiveDischarges] = useState<ActiveDischarge[]>([]);
  const [finalBills, setFinalBills] = useState<FinalBillListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<'active' | 'bills'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Pagination State
  const [activePage, setActivePage] = useState(1);
  const [activePageSize, setActivePageSize] = useState(20);
  const [finalBillsPage, setFinalBillsPage] = useState(1);
  const [finalBillsPageSize, setFinalBillsPageSize] = useState(20);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [finalBillQuery, setFinalBillQuery] = useState({ patient_id: '', status: 'all' });
  const [finalBillPatientCatalog, setFinalBillPatientCatalog] = useState<Record<string, string>>({});
  const [selectedDischargeId, setSelectedDischargeId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setActivePage(1);
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    setFinalBillsPage(1);
  }, [searchQuery, finalBillQuery]);


  // Drawer state
  const [discharge, setDischarge] = useState<ActiveDischarge | null>(null);
  const [clearance, setClearance] = useState<ClearanceStatus | null>(null);
  const [finalBill, setFinalBill] = useState<FinalBill | null>(null);
  const [gatePass, setGatePass] = useState<GatePass | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);

  // Dialog states
  const [initiateDischargeDlgOpen, setInitiateDischargeDlgOpen] = useState(false);
  const [clearPharmacyDlgOpen, setClearPharmacyDlgOpen] = useState(false);
  const [generateBillDlgOpen, setGenerateBillDlgOpen] = useState(false);
  const [generateBillBedLoading, setGenerateBillBedLoading] = useState(false);
  const [generateBillBedDetail, setGenerateBillBedDetail] = useState<{
    bedId: number;
    floor: string;
    room: string;
    bed: string;
    detail: string;
  } | null>(null);
  const [clearBillingDlgOpen, setClearBillingDlgOpen] = useState(false);
  const [clearPaymentDlgOpen, setClearPaymentDlgOpen] = useState(false);
  const [approveDlgOpen, setApproveDlgOpen] = useState(false);
  const [apiDetailsDlgOpen, setApiDetailsDlgOpen] = useState(false);
  const [viewBillDlgOpen, setViewBillDlgOpen] = useState(false);
  const [viewedFinalBill, setViewedFinalBill] = useState<FinalBill | null>(null);
  const [viewBillPatientLabel, setViewBillPatientLabel] = useState('');
  const [viewBillLoading, setViewBillLoading] = useState(false);
  const [viewBillLoadingDischargeId, setViewBillLoadingDischargeId] = useState<number | null>(null);
  const [viewDischargeLoadingId, setViewDischargeLoadingId] = useState<number | null>(null);

  // Form states
  const [initiateForm, setInitiateForm] = useState<InitiateDischargePayload>({
    patient_id: 0,
    appointment_id: 0,
    bed_id: 0,
    diagnosis_at_discharge: '',
    treatment_summary: '',
    condition_on_discharge: 'Stable',
    post_medications: '',
    home_care_instructions: '',
    follow_up_date: '',
    discharge_notes: '',
  });
  const [initiateFormErrors, setInitiateFormErrors] = useState<Record<string, string>>({});
  const [initiatePatients, setInitiatePatients] = useState<any[]>([]);
  const [bedFloors, setBedFloors] = useState<any[]>([]);
  const [doctorMap, setDoctorMap] = useState<Record<string, string>>({});
  const [selectedAppointmentDisplay, setSelectedAppointmentDisplay] = useState('');
  const [selectedBedDetail, setSelectedBedDetail] = useState<{ floor: string; room: string; bed: string; detail: string } | null>(null);

  const [pharmacyNotes, setPharmacyNotes] = useState('');
  const [billingNotes, setBillingNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'upi' | 'bank_transfer' | 'other'>('cash');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const [billForm, setBillForm] = useState({
    bed_id: 0,
    discount_amount: 0,
    additional_doctor_visits: 0,
    gst_rate: 0,
    include_prior_opd_balance: false,
    notes: '',
    procedure_charges: [] as ProcedureCharge[],
  });

  const [pendingAction, setPendingAction] = useState<string>('');
  const [displayEnrichment, setDisplayEnrichment] = useState<{
    patients: Record<string, string>;
    bedsByDischargeId: Record<string, string>;
  }>({ patients: {}, bedsByDischargeId: {} });
  const [offlineCacheNotice, setOfflineCacheNotice] = useState<{ lastSyncedAt: number | null } | null>(null);

  const restoreDischargeUi = useCallback(async (): Promise<boolean> => {
    const snapshot = readOfflinePageSnapshot<DischargeUiSnapshot>(OFFLINE_PAGE_IDS.dischargeClearances);
    const cached = await readOfflineDischarges();
    const list = cached.length ? cached : snapshot?.data.activeDischarges ?? [];
    if (snapshot?.data) {
      setFinalBills(snapshot.data.finalBills || []);
      setInitiatePatients(snapshot.data.initiatePatients || []);
      setBedFloors(snapshot.data.bedFloors || []);
      setDoctorMap(snapshot.data.doctorMap || {});
      setDisplayEnrichment(snapshot.data.displayEnrichment || { patients: {}, bedsByDischargeId: {} });
      setFinalBillPatientCatalog(snapshot.data.finalBillPatientCatalog || {});
    }
    setActiveDischarges(list);
    if (list.length || snapshot?.data) {
      setOfflineCacheNotice({ lastSyncedAt: snapshot?.savedAt ?? null });
      return true;
    }
    setOfflineCacheNotice(null);
    return false;
  }, []);

  // Fetch active discharges
  const fetchActiveDischarges = useCallback(async () => {
    if (isBrowserOffline()) {
      const ok = await restoreDischargeUi();
      if (!ok) showApiError(new Error('No cached discharge records are available offline.'), 'Failed to load active discharges');
      return;
    }
    try {
      const response = await getActiveDischargesApi();
      // API may return `{ data: Discharge[] }` or `{ data: { counts }, discharges: Discharge[] }`.
      const list = parseActiveDischargesList(response);
      setActiveDischarges(list);
      persistDischargeUi({ activeDischarges: list });
      setOfflineCacheNotice(null);
    } catch (error) {
      if (isNetworkFailureError(error) || isBrowserOffline()) {
        const ok = await restoreDischargeUi();
        if (!ok) showApiError(error, 'Failed to load active discharges');
        return;
      }
      showApiError(error, 'Failed to load active discharges');
    }
  }, [restoreDischargeUi]);

  // Fetch final bills
  const fetchFinalBills = useCallback(async () => {
    if (isBrowserOffline()) {
      await restoreDischargeUi();
      return;
    }
    try {
      const response = await getFinalBillsApi(buildFinalBillsParams(finalBillQuery));
      const items = parseFinalBillsList(response.data);
      setFinalBills(items);
      setFinalBillPatientCatalog((prev) => {
        const next = mergeFinalBillPatientCatalog(items, prev);
        persistDischargeUi({ finalBills: items, finalBillPatientCatalog: next });
        return next;
      });
      setOfflineCacheNotice(null);
    } catch (error) {
      if (isNetworkFailureError(error) || isBrowserOffline()) {
        await restoreDischargeUi();
        return;
      }
      showApiError(error, 'Failed to load final bills');
    }
  }, [finalBillQuery, restoreDischargeUi]);

  const handleViewFinalBillFromList = async (bill: FinalBillListItem) => {
    if (!isValidNumericId(bill.discharge_id) && !isTempDischargeId(bill.discharge_id)) {
      toast.toast.error(t('dischargeClearancesPage.toasts.billNotLinked', 'This bill is not linked to a valid discharge'));
      return;
    }
    const patientLabel =
      cleanDisplayValue(bill.patient_name) ||
      (isValidNumericId(bill.patient_id) ? `Patient #${bill.patient_id}` : '—');
    setViewBillPatientLabel(patientLabel);
    setViewedFinalBill(null);
    setViewBillDlgOpen(true);
    setViewBillLoading(true);
    setViewBillLoadingDischargeId(bill.discharge_id);
    try {
      if (isBrowserOffline()) {
        const snapshot = readOfflinePageSnapshot<DischargeUiSnapshot>(OFFLINE_PAGE_IDS.dischargeClearances);
        const cached = snapshot?.data.finalBillsDetail?.[String(bill.discharge_id)];
        if (cached) {
          setViewedFinalBill(cached);
        } else {
          setViewedFinalBill({
            id: bill.id,
            discharge_id: bill.discharge_id,
            bill_number: bill.bill_number,
            patient_id: bill.patient_id,
            gross_total: bill.gross_total,
            discount: bill.discount_amount ?? bill.discount ?? 0,
            tax: 0,
            net_total: bill.net_total,
            advance_adjusted: bill.advance_adjusted,
            balance_amount: bill.balance_amount ?? bill.balance ?? 0,
            refund_amount: bill.refund_amount ?? 0,
            payment_status: bill.payment_status || bill.status,
            status: bill.status,
            created_at: bill.created_at,
          });
        }
      } else {
        const response = await getFinalBillApi(bill.discharge_id);
        setViewedFinalBill(response.data);
      }
    } catch (error) {
      showApiError(error, 'Failed to load final bill');
      setViewBillDlgOpen(false);
    } finally {
      setViewBillLoading(false);
      setViewBillLoadingDischargeId(null);
    }
  };

  const refreshWorkflowFromApis = useCallback(
    async (dischargeId: number, mutationResponse?: unknown) => {
      if (isBrowserOffline() || isTempDischargeId(dischargeId)) {
        const local =
          unwrapActiveDischargeFromApi(mutationResponse) ||
          activeDischarges.find((row) => Number(row.id) === Number(dischargeId)) ||
          (await readOfflineDischarges()).find((row) => Number(row.id) === Number(dischargeId)) ||
          null;
        if (local) {
          setDischarge(local);
          setClearance(mapDischargeToClearanceStatus(local));
        }
        return;
      }
      let dischargeRecord = mutationResponse ? unwrapActiveDischargeFromApi(mutationResponse) : null;
      if (!dischargeRecord) {
        try {
          const dischargeRes = await getDischargeByIdApi(dischargeId);
          dischargeRecord = dischargeRes.data;
        } catch {
          dischargeRecord = null;
        }
      }
      if (dischargeRecord) setDischarge(dischargeRecord);

      let clearanceData: ClearanceStatus | null = null;
      try {
        const clearanceRes = await getClearanceStatusApi(dischargeId);
        clearanceData = unwrapClearanceStatusFromApi(clearanceRes);
      } catch {
        clearanceData = null;
      }
      if (!clearanceData && dischargeRecord) {
        clearanceData = mapDischargeToClearanceStatus(dischargeRecord);
      }
      if (clearanceData) setClearance(clearanceData);

      if (hasFinalBillToFetch(clearanceData, dischargeRecord)) {
        try {
          const billRes = await getFinalBillApi(dischargeId);
          setFinalBill(normalizeFinalBillFromApi(billRes?.data) ?? normalizeFinalBillFromApi(billRes));
        } catch {
          setFinalBill(null);
        }
      }

      if (hasGatePassToFetch(clearanceData, dischargeRecord)) {
        try {
          const gateRes = await getGatePassApi(dischargeId);
          setGatePass(gateRes.data);
        } catch {
          setGatePass(null);
        }
      } else {
        setGatePass(null);
      }

      await fetchActiveDischarges();
    },
    [fetchActiveDischarges, activeDischarges],
  );

  // Fetch patients + beds + doctors for initiate/detail enrichment
  const fetchInitiateMeta = useCallback(async () => {
    if (isBrowserOffline()) {
      await restoreDischargeUi();
      return;
    }
    try {
      const [pRes, fRes, dRes]: any[] = await Promise.all([
        listPatientsApi({ page: 1, size: 500 }).catch(() => null),
        listFloorsApi().catch(() => null),
        listDoctorsApi({ page: 1, size: 100 }).catch(() => null),
      ]);
      let patientsItems: any[] = [];
      let floorsList: any[] = [];
      let nextDoctorMap: Record<string, string> = {};
      if (pRes) {
        const data = pRes?.data ?? pRes;
        const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : Array.isArray(data?.data) ? data.data : [];
        patientsItems = items.filter((p: any) => !p.is_deleted);
        setInitiatePatients(patientsItems);
      }
      if (fRes) {
        const floorsData: any = fRes?.data ?? fRes;
        floorsList = Array.isArray(floorsData) ? floorsData : Array.isArray(floorsData?.items) ? floorsData.items : Array.isArray(floorsData?.data) ? floorsData.data : [];
        setBedFloors(normalizeFloorsForDischarge(floorsList));
      }
      if (dRes) {
        const dData = dRes?.data ?? dRes;
        const dItems: any[] = Array.isArray(dData) ? dData : Array.isArray(dData?.items) ? dData.items : Array.isArray(dData?.data) ? dData.data : [];
        for (const doc of dItems) {
          const did = String(doc.id ?? doc.doctor_id ?? '');
          if (!did) continue;
          const name = formatPersonName(doc as any) || cleanDisplayValue((doc as any).name) || cleanDisplayValue((doc as any).doctor_name) || (did ? `Dr ${did}` : '');
          if (name) nextDoctorMap[did] = name.startsWith('Dr') ? name : `Dr. ${name}`;
        }
        if (Object.keys(nextDoctorMap).length) setDoctorMap((prev) => ({ ...prev, ...nextDoctorMap }));
      }
      persistDischargeUi({
        ...(patientsItems.length ? { initiatePatients: patientsItems } : {}),
        ...(floorsList.length ? { bedFloors: normalizeFloorsForDischarge(floorsList) } : {}),
        ...(Object.keys(nextDoctorMap).length ? { doctorMap: nextDoctorMap } : {}),
      });
    } catch {}
  }, [restoreDischargeUi]);

  useEffect(() => {
    if (initiateDischargeDlgOpen && initiatePatients.length === 0) fetchInitiateMeta();
  }, [initiateDischargeDlgOpen, initiatePatients.length, fetchInitiateMeta]);

  const patientNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of initiatePatients as Record<string, unknown>[]) {
      const name = formatPersonName(p);
      if (name) map.set(String(p.id), name);
    }
    for (const floor of bedFloors as Record<string, unknown>[]) {
      for (const room of ((floor.rooms as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
        for (const bed of ((room.beds as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
          const pid = bed.patient_id ?? (bed.patient as Record<string, unknown> | undefined)?.id;
          if (pid && bed.patient_name) map.set(String(pid), String(bed.patient_name));
          if (pid && bed.patient) {
            const name = formatPersonName(bed.patient as Record<string, unknown>);
            if (name) map.set(String(pid), name);
          }
        }
      }
    }
    return map;
  }, [initiatePatients, bedFloors]);

  const finalBillPatientOptions = useMemo(() => {
    return Object.entries(finalBillPatientCatalog)
      .map(([id, catalogName]) => {
        const name =
          cleanDisplayValue(catalogName) ||
          patientNameById.get(id) ||
          displayEnrichment.patients[id] ||
          '';
        return { id, name };
      })
      .filter((entry) => entry.name)
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }, [finalBillPatientCatalog, patientNameById, displayEnrichment.patients]);

  const bedDetailById = useMemo(() => {
    const map = new Map<string, { title: string; subtitle: string }>();
    for (const floor of bedFloors as Record<string, unknown>[]) {
      const floorLabel = `Floor ${floor.number ?? ''}${floor.name ? ` · ${floor.name}` : ''}`.replace(/^Floor\s·/, 'Floor').trim();
      for (const room of ((floor.rooms as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
        const roomLabel = `Room ${room.number ?? ''}${room.name ? ` · ${room.name}` : ''}`.trim();
        for (const bed of ((room.beds as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
          const bedIdNum = Number(bed.id);
          const bedName =
            cleanDisplayValue(bed.name) ||
            cleanDisplayValue(bed.bed_number) ||
            cleanDisplayValue(bed.number) ||
            (isValidNumericId(bedIdNum) ? `Bed ${bedIdNum}` : '');
          const bedType = cleanDisplayValue(bed.type ?? bed.bed_type) || 'General';
          map.set(String(bed.id), {
            title: bedName || (isValidNumericId(bedIdNum) ? `Bed ${bedIdNum}` : 'Bed'),
            subtitle: joinDisplayParts(floorLabel, roomLabel, bedType),
          });
        }
      }
    }
    return map;
  }, [bedFloors]);

  const admittedPatients = useMemo(() => {
    if (bedFloors.length === 0) return [];
    const activePidSet = new Set((activeDischarges as any[]).map((d: any) => String(d.patient_id)));
    const activeAptSet = new Set((activeDischarges as any[]).map((d: any) => String(d.appointment_id)));
    const initMap = new Map<string, any>();
    for (const p of initiatePatients as any[]) initMap.set(String(p.id), p);
    const seen = new Set<string>();
    const result: any[] = [];
    for (const floor of bedFloors as any[]) {
      for (const room of (floor.rooms || []) as any[]) {
        for (const bed of (room.beds || []) as any[]) {
          if (!isBedActivelyOccupied(bed as Record<string, unknown>)) continue;
          const pid = bed.patient_id ?? bed.patient?.id ?? bed.patient?.patient_id;
          if (!pid) continue;
          const pidStr = String(pid);
          if (seen.has(pidStr)) continue;
          if (activePidSet.has(pidStr)) continue;
          // also skip if any active discharge for that bed's patient appointment is already initiated - will be filtered by pid already
          seen.add(pidStr);
          const full = initMap.get(pidStr);
          if (full) {
            // extra check: if patient's IPD appointment already has active discharge, skip (handled by pid set)
            result.push(full);
          } else if (bed.patient) {
            const rawName = String(bed.patient.name || bed.patient.full_name || `${bed.patient.first_name || ''} ${bed.patient.last_name || ''}`.trim() || `Patient #${pidStr}`);
            const parts = rawName.trim().split(/\s+/);
            result.push({
              id: Number(pid),
              first_name: parts[0] || rawName,
              last_name: parts.slice(1).join(' ') || '',
              patient_code: bed.patient.patient_code || (bed as any).patient_code || `PAT-${pidStr}`,
              phone: bed.patient.phone || '',
              ...bed.patient,
            });
          } else {
            result.push({ id: Number(pid), first_name: `Patient`, last_name: `#${pidStr}`, patient_code: `PAT-${pidStr}`, phone: '' });
          }
        }
      }
    }
    // also ensure we don't show patients whose admission_status is already 'Discharged' - filter by active discharge appointment ids via patient appointments check is done on selection
    void activeAptSet;
    return result;
  }, [initiatePatients, bedFloors, activeDischarges]);

  const formatInitiatePatientOptionLabel = useCallback((p: any) => {
    const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.patient_code || `Patient #${p.id}`;
    const code = p.patient_code ? ` (${p.patient_code})` : '';
    const phone = p.phone ? ` · ${p.phone}` : '';
    return `${name}${code}${phone}`;
  }, []);

  const findBedWithContextForPatient = useCallback((patientId: number) => {
    for (const floor of bedFloors as any[]) {
      for (const room of (floor.rooms || []) as any[]) {
        for (const bed of (room.beds || []) as any[]) {
          if (!isBedActivelyOccupied(bed as Record<string, unknown>)) continue;
          const pid = bed.patient_id ?? bed.patient?.id ?? bed.patient?.patient_id;
          if (String(pid) === String(patientId)) return { floor, room, bed };
        }
      }
    }
    return null;
  }, [bedFloors]);

  const findBedForPatient = useCallback((patientId: number) => {
    const ctx = findBedWithContextForPatient(patientId);
    return ctx?.bed || null;
  }, [findBedWithContextForPatient]);

  const findBedContextByBedId = useCallback((bedId: number) => {
    for (const floor of bedFloors as Record<string, unknown>[]) {
      for (const room of ((floor.rooms as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
        for (const bed of ((room.beds as Record<string, unknown>[]) || []) as Record<string, unknown>[]) {
          if (String(bed.id) === String(bedId)) return { floor, room, bed };
        }
      }
    }
    return null;
  }, [bedFloors]);

  const resolveBedForGenerateBill = useCallback(
    async (record: ActiveDischarge | null, floorsSnapshot: unknown[]) => {
      if (!record) return null;

      const row = record as ActiveDischarge & Record<string, unknown>;
      let resolved = extractBedInfoFromRecord(row);
      let bedId = resolved?.bedId && isValidNumericId(resolved.bedId) ? resolved.bedId : 0;

      const applyInfo = (info: ResolvedBedInfo | null) => {
        if (!info) return;
        if (info.bedId && isValidNumericId(info.bedId)) {
          bedId = info.bedId;
          resolved = info;
        } else if (!resolved?.detail && info.detail) {
          resolved = info;
        }
      };

      if (!bedId && isValidNumericId(record.appointment_id)) {
        try {
          const res: unknown = await getAppointmentByIdApi(record.appointment_id);
          const appointment = unwrapApiRecord(res) ?? (res as Record<string, unknown>);
          applyInfo(extractBedInfoFromRecord(appointment));
        } catch {
          /* ignore */
        }
      }

      if (!bedId && isValidNumericId(record.patient_id)) {
        try {
          const pRes: unknown = await getPatientByIdApi(record.patient_id);
          const patient = unwrapApiRecord(pRes) ?? (pRes as Record<string, unknown>);
          applyInfo(extractBedInfoFromRecord(patient));
        } catch {
          /* ignore */
        }
      }

      const pickAppointmentWithBed = (items: Record<string, unknown>[]) => {
        const byId = items.find(
          (a) => String(a.id ?? a.appointment_id) === String(record.appointment_id),
        );
        if (byId) {
          const info = extractBedInfoFromRecord(byId);
          if (info?.bedId) return info;
        }
        for (const a of items) {
          const type = String(a.appointment_type ?? a.type ?? '').toUpperCase();
          if (type !== 'IPD') continue;
          const info = extractBedInfoFromRecord(a);
          if (info?.bedId) return info;
        }
        return byId ? extractBedInfoFromRecord(byId) : null;
      };

      if (!bedId && isValidNumericId(record.patient_id)) {
        try {
          const apRes: unknown = await getPatientAppointmentsApi(record.patient_id);
          applyInfo(pickAppointmentWithBed(unwrapAppointmentList(apRes)));
        } catch {
          /* ignore */
        }
      }

      if (!bedId && isValidNumericId(record.patient_id)) {
        try {
          const { listAppointmentsApi } = await import('@/api/api');
          const listRes = await listAppointmentsApi({
            patient_id: record.patient_id,
            page: 1,
            size: 50,
          } as Record<string, unknown>);
          applyInfo(pickAppointmentWithBed(unwrapAppointmentList(listRes)));
        } catch {
          /* ignore */
        }
      }

      if (!bedId && isValidNumericId(record.appointment_id) && floorsSnapshot.length > 0) {
        const ctxByAppt = findBedContextOnFloors(floorsSnapshot, (bed) =>
          String(bed.appointment_id ?? bed.admission_appointment_id ?? '') === String(record.appointment_id),
        );
        if (ctxByAppt && isValidNumericId(ctxByAppt.bed.id)) {
          bedId = Number(ctxByAppt.bed.id);
          return formatBedDetailFromContext(
            ctxByAppt as Parameters<typeof formatBedDetailFromContext>[0],
            bedId,
          );
        }
      }

      if (!bedId && isValidNumericId(record.patient_id) && floorsSnapshot.length > 0) {
        const ctxByPatient = findBedContextOnFloors(floorsSnapshot, (bed) => {
          const pid = bed.patient_id ?? (bed.patient as Record<string, unknown> | undefined)?.id;
          return String(pid) === String(record.patient_id);
        });
        if (ctxByPatient && isValidNumericId(ctxByPatient.bed.id)) {
          bedId = Number(ctxByPatient.bed.id);
          return formatBedDetailFromContext(
            ctxByPatient as Parameters<typeof formatBedDetailFromContext>[0],
            bedId,
          );
        }
      }

      if (!bedId && isValidNumericId(record.patient_id)) {
        const ctx = findBedWithContextForPatient(Number(record.patient_id));
        const bed = ctx?.bed as Record<string, unknown> | undefined;
        if (bed && isValidNumericId(bed.id)) {
          bedId = Number(bed.id);
          return formatBedDetailFromContext(
            ctx as Parameters<typeof formatBedDetailFromContext>[0],
            bedId,
          );
        }
      }

      if (bedId) {
        const ctxByBed =
          (floorsSnapshot.length > 0
            ? findBedContextOnFloors(floorsSnapshot, (b) => String(b.id) === String(bedId))
            : null) ?? findBedContextByBedId(bedId);
        if (ctxByBed) {
          return formatBedDetailFromContext(
            ctxByBed as Parameters<typeof formatBedDetailFromContext>[0],
            bedId,
          );
        }
        if (resolved?.detail) {
          return {
            bedId,
            floor: resolved.floor,
            room: resolved.room,
            bed: resolved.bed || `Bed ${bedId}`,
            detail: resolved.detail,
          };
        }
        const enrichedLine = displayEnrichment.bedsByDischargeId[String(record.id)];
        try {
          const res: unknown = await getBedApi(bedId);
          const bed = unwrapApiRecord(res) ?? (res as Record<string, unknown>);
          const line =
            extractBedLineFromRecord({ bed, bed_id: bedId }) ||
            enrichedLine ||
            cleanDisplayValue(bed.name) ||
            `Bed ID ${bedId}`;
          return {
            bedId,
            floor: '',
            room: '',
            bed: cleanDisplayValue(bed.name) || `Bed ${bedId}`,
            detail: line,
          };
        } catch {
          return {
            bedId,
            floor: '',
            room: '',
            bed: `Bed ${bedId}`,
            detail: enrichedLine || `Bed ID ${bedId}`,
          };
        }
      }

      const enrichedLine = displayEnrichment.bedsByDischargeId[String(record.id)];
      if (enrichedLine) {
        const rowBedId = extractBedIdFromRecord(row);
        return {
          bedId: rowBedId,
          floor: '',
          room: '',
          bed: enrichedLine,
          detail: enrichedLine,
        };
      }

      return null;
    },
    [findBedWithContextForPatient, findBedContextByBedId, displayEnrichment.bedsByDischargeId],
  );

  const resolveDischargePatientName = useCallback(
    (d: ActiveDischarge & Record<string, unknown>) => {
      const nested = formatPersonName(d.patient as Record<string, unknown> | undefined);
      if (nested) return nested;
      const rowName = cleanDisplayValue(d.patient_name);
      if (rowName) return rowName;
      const fromFinalBills = finalBillPatientCatalog[String(d.patient_id)];
      if (fromFinalBills) return fromFinalBills;
      const mapped = patientNameById.get(String(d.patient_id));
      if (mapped) return mapped;
      const fetched = displayEnrichment.patients[String(d.patient_id)];
      if (fetched) return fetched;
      return '—';
    },
    [patientNameById, displayEnrichment.patients, finalBillPatientCatalog],
  );

  const resolveDischargeDoctorName = useCallback(
    (d: ActiveDischarge & Record<string, unknown>) => {
      const mapped = doctorMap[String(d.doctor_id)];
      if (mapped) return mapped;
      const nested = formatPersonName(d.doctor as Record<string, unknown> | undefined);
      if (nested) return formatDoctorDisplayName(nested);
      const rowName = cleanDisplayValue(d.doctor_name as string | undefined);
      if (rowName) return formatDoctorDisplayName(rowName);
      return '—';
    },
    [doctorMap],
  );

  const enrichDischargeRecordForDrawer = useCallback(
    async (d: ActiveDischarge, hints?: { patientName?: string }) => {
      const row = d as ActiveDischarge & Record<string, unknown>;
      const patientUpdates: Record<string, string> = {};
      const bedUpdates: Record<string, string> = {};

      let patientName =
        formatPersonName(row.patient as Record<string, unknown> | undefined) ||
        cleanDisplayValue(row.patient_name) ||
        cleanDisplayValue(hints?.patientName) ||
        finalBillPatientCatalog[String(d.patient_id)] ||
        patientNameById.get(String(d.patient_id)) ||
        '';

      if (!patientName && isValidNumericId(d.patient_id)) {
        try {
          const res: unknown = await getPatientByIdApi(d.patient_id);
          const patient = ((res as { data?: unknown })?.data ?? res) as Record<string, unknown>;
          patientName = formatPersonName(patient);
        } catch {
          /* ignore */
        }
      }
      if (patientName) patientUpdates[String(d.patient_id)] = patientName;

      const doctorFromRow =
        formatPersonName(row.doctor as Record<string, unknown> | undefined) ||
        cleanDisplayValue(row.doctor_name as string | undefined);
      if (doctorFromRow) {
        setDoctorMap((prev) => ({
          ...prev,
          [String(d.doctor_id)]: formatDoctorDisplayName(doctorFromRow),
        }));
      } else if (isValidNumericId(d.doctor_id) && !doctorMap[String(d.doctor_id)]) {
        try {
          const res: unknown = await getDoctorByIdApi(d.doctor_id);
          const doc = ((res as { data?: unknown })?.data ?? res) as Record<string, unknown>;
          const docName = formatPersonName(doc) || cleanDisplayValue(doc.name as string);
          if (docName) {
            setDoctorMap((prev) => ({
              ...prev,
              [String(d.doctor_id)]: formatDoctorDisplayName(docName),
            }));
          }
        } catch {
          /* ignore */
        }
      }

      let bedInfo = extractBedInfoFromRecord(row);
      if ((!bedInfo?.detail || !bedInfo.bedId) && isValidNumericId(d.appointment_id)) {
        try {
          const res: unknown = await getAppointmentByIdApi(d.appointment_id);
          const appointment = unwrapApiRecord(res) ?? (res as Record<string, unknown>);
          const fromAppt = extractBedInfoFromRecord(appointment);
          if (fromAppt) bedInfo = fromAppt;
        } catch {
          /* ignore */
        }
      }
      if ((!bedInfo?.detail || !bedInfo.bedId) && isValidNumericId(d.patient_id)) {
        try {
          const res: unknown = await getPatientByIdApi(d.patient_id);
          const patient = unwrapApiRecord(res) ?? (res as Record<string, unknown>);
          const fromPatient = extractBedInfoFromRecord(patient);
          if (fromPatient) bedInfo = fromPatient;
        } catch {
          /* ignore */
        }
      }

      const bedLine = bedInfo?.detail ?? '';
      if (bedLine) bedUpdates[String(d.id)] = bedLine;
      if (bedInfo?.bedId && isValidNumericId(bedInfo.bedId) && !isValidNumericId(row.bed_id)) {
        (row as ActiveDischarge & Record<string, unknown>).bed_id = bedInfo.bedId;
      }

      if (Object.keys(patientUpdates).length > 0 || Object.keys(bedUpdates).length > 0) {
        setDisplayEnrichment((prev) => ({
          patients: { ...prev.patients, ...patientUpdates },
          bedsByDischargeId: { ...prev.bedsByDischargeId, ...bedUpdates },
        }));
      }
    },
    [doctorMap, finalBillPatientCatalog, patientNameById],
  );

  const openGenerateBillDialog = useCallback(async () => {
    setGenerateBillDlgOpen(true);
    setGenerateBillBedLoading(true);
    setGenerateBillBedDetail(null);

    let floorsSnapshot = bedFloors;
    if (!floorsSnapshot.length) {
      await fetchInitiateMeta();
      try {
        const fRes: unknown = await listFloorsApi();
        const floorsData = unwrapApiRecord(fRes) ?? (fRes as Record<string, unknown>);
        const floorsList: unknown[] = Array.isArray(floorsData)
          ? floorsData
          : Array.isArray((floorsData as { items?: unknown[] }).items)
            ? (floorsData as { items: unknown[] }).items
            : Array.isArray((floorsData as { data?: unknown[] }).data)
              ? (floorsData as { data: unknown[] }).data
              : [];
        if (floorsList.length) {
          floorsSnapshot = floorsList;
          setBedFloors(floorsList);
        }
      } catch {
        /* use cached floors if any */
      }
    }

    let record = discharge;
    if (selectedDischargeId && isValidNumericId(selectedDischargeId)) {
      try {
        const res = await getDischargeByIdApi(selectedDischargeId);
        if (res.data) record = res.data;
      } catch {
        /* use drawer discharge */
      }
    }

    if (record) {
      const fromList = activeDischarges.find((d) => String(d.id) === String(record!.id));
      if (fromList) {
        record = {
          ...fromList,
          ...record,
          bed_id: record.bed_id ?? fromList.bed_id,
          appointment_id: record.appointment_id ?? fromList.appointment_id,
          patient_id: record.patient_id ?? fromList.patient_id,
        } as ActiveDischarge;
      }
      setDischarge(record);
      await enrichDischargeRecordForDrawer(record);
    }

    const bedInfo = await resolveBedForGenerateBill(record, floorsSnapshot);
    setGenerateBillBedDetail(bedInfo);

    setBillForm({
      bed_id: bedInfo?.bedId && isValidNumericId(bedInfo.bedId) ? bedInfo.bedId : 0,
      discount_amount: 0,
      additional_doctor_visits: 0,
      gst_rate: 0,
      include_prior_opd_balance: false,
      notes: '',
      procedure_charges: [],
    });
    setGenerateBillBedLoading(false);
  }, [
    discharge,
    selectedDischargeId,
    resolveBedForGenerateBill,
    bedFloors,
    fetchInitiateMeta,
    activeDischarges,
    enrichDischargeRecordForDrawer,
  ]);

  const loadDischargeDetail = useCallback(
    async (dischargeId: number, hints?: { patientName?: string }) => {
      if (!isValidNumericId(dischargeId) && !isTempDischargeId(dischargeId)) {
        toast.toast.error(t('dischargeClearancesPage.toasts.invalidDischarge', 'Invalid discharge record'));
        return;
      }
      setSelectedDischargeId(dischargeId);
      setDrawerLoading(true);
      try {
        if (Object.keys(doctorMap).length === 0) {
          await fetchInitiateMeta();
        }

        if (isBrowserOffline() || isTempDischargeId(dischargeId)) {
          const local =
            activeDischarges.find((row) => Number(row.id) === Number(dischargeId)) ||
            (await readOfflineDischarges()).find((row) => Number(row.id) === Number(dischargeId)) ||
            null;
          if (!local) {
            throw new Error('No cached discharge details are available offline.');
          }
          const clearanceData = mapDischargeToClearanceStatus(local);
          setDischarge(local);
          setClearance(clearanceData);
          const snapshot = readOfflinePageSnapshot<DischargeUiSnapshot>(OFFLINE_PAGE_IDS.dischargeClearances);
          setFinalBill(snapshot?.data.finalBillsDetail?.[String(dischargeId)] ?? null);
          setGatePass(null);
          await enrichDischargeRecordForDrawer(local, hints);
          setDrawerOpen(true);
          return;
        }

        const [dischargeRes, clearanceRes] = await Promise.all([
          getDischargeByIdApi(dischargeId),
          getClearanceStatusApi(dischargeId),
        ]);

        setDischarge(dischargeRes.data);
        let clearanceData = unwrapClearanceStatusFromApi(clearanceRes);
        if (!clearanceData && dischargeRes.data) {
          clearanceData = mapDischargeToClearanceStatus(dischargeRes.data);
        }
        if (!clearanceData) {
          throw new Error('Invalid clearance status response');
        }
        setClearance(clearanceData);

        if (hasFinalBillToFetch(clearanceData, dischargeRes.data)) {
          try {
            const billRes = await getFinalBillApi(dischargeId);
            setFinalBill(normalizeFinalBillFromApi(billRes?.data) ?? normalizeFinalBillFromApi(billRes));
          } catch {
            setFinalBill(null);
          }
        } else {
          setFinalBill(null);
        }

        if (hasGatePassToFetch(clearanceData, dischargeRes.data)) {
          try {
            const gateRes = await getGatePassApi(dischargeId);
            setGatePass(gateRes.data);
          } catch {
            setGatePass(null);
          }
        } else {
          setGatePass(null);
        }

        await enrichDischargeRecordForDrawer(dischargeRes.data, hints);

        setDrawerOpen(true);
      } catch (error) {
        showApiError(error, 'Failed to load discharge details');
      } finally {
        setDrawerLoading(false);
      }
    },
    [toast, doctorMap, fetchInitiateMeta, enrichDischargeRecordForDrawer, activeDischarges],
  );

  const handleViewDischargeFromBill = useCallback(
    async (bill: FinalBillListItem) => {
      if (!isValidNumericId(bill.discharge_id) && !isTempDischargeId(bill.discharge_id)) {
        toast.toast.error(t('dischargeClearancesPage.toasts.billNotLinked', 'This bill is not linked to a valid discharge'));
        return;
      }
      setViewDischargeLoadingId(bill.discharge_id);
      try {
        await loadDischargeDetail(bill.discharge_id, {
          patientName: cleanDisplayValue(bill.patient_name),
        });
      } finally {
        setViewDischargeLoadingId(null);
      }
    },
    [loadDischargeDetail, toast],
  );

  const resolveDischargeBedLine = useCallback(
    (d: ActiveDischarge & Record<string, unknown>) => {
      const enriched = displayEnrichment.bedsByDischargeId[String(d.id)];
      if (enriched) return enriched;

      const rowInfo = extractBedInfoFromRecord(d);
      if (rowInfo?.detail) return rowInfo.detail;

      const bedId =
        (rowInfo?.bedId && isValidNumericId(rowInfo.bedId) ? rowInfo.bedId : 0) ||
        (isValidNumericId(d.bed_id) ? Number(d.bed_id) : 0);
      if (bedId) {
        const fromFloors = resolveBedLineFromBedId(bedFloors, bedId, bedDetailById);
        if (fromFloors) return fromFloors;
      }

      const ctxByPatient = findBedWithContextForPatient(Number(d.patient_id));
      if (ctxByPatient) {
        const line = buildBedLineFromContext(
          ctxByPatient as Parameters<typeof buildBedLineFromContext>[0],
          bedId || undefined,
        );
        if (line) return line;
      }

      return '—';
    },
    [displayEnrichment.bedsByDischargeId, bedDetailById, bedFloors, findBedWithContextForPatient],
  );

  useEffect(() => {
    let cancelled = false;

    const enrichDischargeDisplay = async () => {
      if (activeDischarges.length === 0) {
        setDisplayEnrichment({ patients: {}, bedsByDischargeId: {} });
        return;
      }

      const patients: Record<string, string> = {};
      const bedsByDischargeId: Record<string, string> = {};
      const bedLineCache: Record<string, string> = {};

      for (const d of activeDischarges) {
        const row = d as ActiveDischarge & Record<string, unknown>;
        const inlineName = cleanDisplayValue(row.patient_name) || formatPersonName(row.patient as Record<string, unknown>);
        if (inlineName) patients[String(d.patient_id)] = inlineName;

        applyBedLineForDischargeRow(bedsByDischargeId, d.id, extractBedInfoFromRecord(row), bedFloors, bedDetailById);
      }

      for (const d of activeDischarges) {
        if (bedsByDischargeId[String(d.id)]) continue;
        if (isValidNumericId(d.bed_id)) {
          const line = await fetchBedDisplayLine(Number(d.bed_id), bedFloors, bedDetailById, bedLineCache);
          if (line) bedsByDischargeId[String(d.id)] = line;
        }
      }

      const patientIdsToFetch = [...new Set(activeDischarges.map((d) => d.patient_id))].filter((pid) => {
        const key = String(pid);
        return !patients[key] && !patientNameById.has(key);
      });

      await Promise.all(
        patientIdsToFetch.slice(0, 40).map(async (pid) => {
          try {
            const res: any = await getPatientByIdApi(pid);
            const patient = (res?.data ?? res) as Record<string, unknown>;
            const name = formatPersonName(patient);
            if (name) patients[String(pid)] = name;
          } catch {
            /* ignore per-row lookup failures */
          }
        }),
      );

      const dischargesNeedingBed = activeDischarges.filter(
        (d) => !bedsByDischargeId[String(d.id)] && isValidNumericId(d.appointment_id),
      );

      await Promise.all(
        dischargesNeedingBed.slice(0, 40).map(async (d) => {
          try {
            const res: unknown = await getAppointmentByIdApi(d.appointment_id);
            const appointment = unwrapApiRecord(res) ?? (res as Record<string, unknown>);
            const info = extractBedInfoFromRecord(appointment);
            if (info?.detail) {
              bedsByDischargeId[String(d.id)] = info.detail;
              return;
            }
            if (info?.bedId && isValidNumericId(info.bedId)) {
              const line = await fetchBedDisplayLine(info.bedId, bedFloors, bedDetailById, bedLineCache);
              if (line) bedsByDischargeId[String(d.id)] = line;
            }
          } catch {
            /* ignore per-row lookup failures */
          }
        }),
      );

      const dischargesStillNeedingBed = activeDischarges.filter(
        (d) => !bedsByDischargeId[String(d.id)] && isValidNumericId(d.patient_id),
      );
      const patientIdsForBed = [...new Set(dischargesStillNeedingBed.map((d) => d.patient_id))];
      const patientBedLines: Record<string, string> = {};
      await Promise.all(
        patientIdsForBed.slice(0, 40).map(async (pid) => {
          try {
            const res: unknown = await getPatientByIdApi(pid);
            const patient = unwrapApiRecord(res) ?? (res as Record<string, unknown>);
            const info = extractBedInfoFromRecord(patient);
            if (info?.detail) patientBedLines[String(pid)] = info.detail;
            else if (info?.bedId && isValidNumericId(info.bedId)) {
              const line = await fetchBedDisplayLine(info.bedId, bedFloors, bedDetailById, bedLineCache);
              if (line) patientBedLines[String(pid)] = line;
            }
          } catch {
            /* ignore */
          }
        }),
      );
      for (const d of dischargesStillNeedingBed) {
        const line = patientBedLines[String(d.patient_id)];
        if (line) bedsByDischargeId[String(d.id)] = line;
      }

      const dischargesNeedingDetail = activeDischarges.filter((d) => !bedsByDischargeId[String(d.id)]);
      await Promise.all(
        dischargesNeedingDetail.slice(0, 20).map(async (d) => {
          try {
            const res = await getDischargeByIdApi(d.id);
            const detail = res.data as ActiveDischarge & Record<string, unknown>;
            applyBedLineForDischargeRow(
              bedsByDischargeId,
              d.id,
              extractBedInfoFromRecord(detail),
              bedFloors,
              bedDetailById,
            );
            if (!bedsByDischargeId[String(d.id)] && isValidNumericId(detail.bed_id)) {
              const line = await fetchBedDisplayLine(Number(detail.bed_id), bedFloors, bedDetailById, bedLineCache);
              if (line) bedsByDischargeId[String(d.id)] = line;
            }
          } catch {
            /* ignore */
          }
        }),
      );

      if (!cancelled) {
        setDisplayEnrichment((prev) => ({
          patients: { ...prev.patients, ...patients },
          bedsByDischargeId: { ...prev.bedsByDischargeId, ...bedsByDischargeId },
        }));
      }
    };

    enrichDischargeDisplay();
    return () => {
      cancelled = true;
    };
  }, [activeDischarges, patientNameById, bedDetailById, bedFloors]);

  const handleInitiatePatientSelect = useCallback(async (patient: any) => {
    const pid = Number(patient.id);
    let ctx = findBedWithContextForPatient(pid);
    let bed = ctx?.bed;
    let bedId = bed?.id ? Number(bed.id) : 0;
    if (!bedId) {
      const occupiedIds = findOccupiedBedIdsForPatient(bedFloors, pid);
      if (occupiedIds.length > 0) {
        bedId = occupiedIds[0];
        const ctxById = findBedContextOnFloors(bedFloors, (b) => String(b.id) === String(bedId));
        if (ctxById) {
          ctx = ctxById;
          bed = ctxById.bed;
        }
      }
    }
    if (ctx) {
      setSelectedBedDetail(applyInitiateBedDetailFromContext(ctx, bedId));
    } else {
      setSelectedBedDetail(null);
    }
    let appointmentId: number | null = null;
    let appointmentDisplay = '';
    try {
      const apRes: any = await getPatientAppointmentsApi(pid).catch(async () => {
        const { listAppointmentsApi } = await import('@/api/api');
        return listAppointmentsApi({ patient_id: pid, page: 1, size: 20 } as any).catch(() => null);
      });
      const apData = apRes?.data ?? apRes;
      const allApItems: any[] = Array.isArray(apData) ? apData : Array.isArray(apData?.items) ? apData.items : Array.isArray(apData?.data) ? apData.data : [];
      const activeAptSetForSelect = new Set((activeDischarges as any[]).map((d: any) => String(d.appointment_id)));
      // Only IPD appointments that started admission (exclude OPD etc, exclude cancelled/discharged, exclude already initiated)
      const ipdItems = allApItems.filter((a: any) => {
        const type = String(a.appointment_type ?? a.type ?? a.appointmentType ?? '').trim().toUpperCase();
        if (type !== 'IPD') return false;
        const apStatus = String(a.appointment_status ?? a.status ?? '').toLowerCase();
        const admStatus = String(a.admission_status ?? '').toLowerCase();
        if (apStatus === 'cancelled' || apStatus === 'canceled') return false;
        if (admStatus.includes('discharge')) return false;
        const aid = String(a.id ?? a.appointment_id ?? '');
        if (activeAptSetForSelect.has(aid)) return false;
        return true;
      });
      let pool = ipdItems.length > 0 ? ipdItems : allApItems.filter((a: any) => {
        const t = String(a.appointment_type ?? a.type ?? '').toUpperCase();
        if (t !== 'IPD') return false;
        const aid = String(a.id ?? a.appointment_id ?? '');
        return !activeAptSetForSelect.has(aid);
      });
      // if still no IPD available and patient has active discharge, inform
      if (pool.length === 0 && allApItems.some((a: any) => activeAptSetForSelect.has(String(a.id ?? a.appointment_id)))) {
        toast.toast.error(t('dischargeClearancesPage.toasts.dischargeAlreadyInitiated', 'Discharge already initiated for this patient’s appointment - cannot initiate again.'));
        setSelectedAppointmentDisplay('');
        setInitiateForm((prev) => ({ ...prev, patient_id: pid, appointment_id: 0, bed_id: bedId ? bedId : prev.bed_id }));
        return;
      }
      const sorted = pool.length > 0 ? pool.sort((a: any, b: any) => String(b.admission_date || b.created_at || b.appointment_date || b.appointment_time || b.date || '').localeCompare(String(a.admission_date || a.created_at || a.appointment_date || a.appointment_time || a.date || ''))) : [];
      const best = sorted[0] as any;
      if (best) {
        appointmentId = Number(best.id ?? best.appointment_id ?? best.appointmentId);
        appointmentDisplay = String(best.appointment_number ?? best.appointment_no ?? best.number ?? best.code ?? best.appointment_code ?? (appointmentId ? `APT-${appointmentId}` : ''));
        if (!appointmentDisplay || appointmentDisplay === `APT-${appointmentId}`) {
          const num = String(best.appointment_number || best.number || best.id || '').trim();
          if (num && !num.startsWith('APT')) appointmentDisplay = num.startsWith('apt') || num.includes('-') ? num : `APT-${num}`;
        }
        if (!bedId) {
          const fromAppt = extractBedInfoFromRecord(best as Record<string, unknown>);
          if (fromAppt?.bedId && isValidNumericId(fromAppt.bedId)) {
            bedId = fromAppt.bedId;
            const ctxById = findBedContextOnFloors(bedFloors, (b) => String(b.id) === String(bedId));
            if (ctxById) {
              setSelectedBedDetail(applyInitiateBedDetailFromContext(ctxById, bedId));
            } else if (fromAppt.detail) {
              setSelectedBedDetail({
                floor: fromAppt.floor,
                room: fromAppt.room,
                bed: fromAppt.bed,
                detail: fromAppt.detail,
              });
            }
          }
        }
        if (!bedId && appointmentId) {
          const ctxByAppt = findBedContextOnFloors(
            bedFloors,
            (b) => String(b.appointment_id ?? b.admission_appointment_id ?? '') === String(appointmentId),
          );
          if (ctxByAppt && isValidNumericId(ctxByAppt.bed.id)) {
            bedId = Number(ctxByAppt.bed.id);
            setSelectedBedDetail(applyInitiateBedDetailFromContext(ctxByAppt, bedId));
          }
        }
      } else {
        toast.toast.error(t('dischargeClearancesPage.toasts.noIpdAppointment', 'No IPD appointment found for this admitted patient. Please ensure patient has an IPD admission.'));
      }
    } catch {}
    if (appointmentDisplay) setSelectedAppointmentDisplay(appointmentDisplay);
    else if (appointmentId) setSelectedAppointmentDisplay(`APT-${appointmentId}`);
    else setSelectedAppointmentDisplay('');
    setInitiateForm((prev) => ({
      ...prev,
      patient_id: pid,
      appointment_id: appointmentId && !isNaN(appointmentId) ? appointmentId : prev.appointment_id,
      bed_id: bedId ? bedId : prev.bed_id,
    }));
    setInitiateFormErrors((prev) => {
      const n = { ...prev };
      delete n.patient_id;
      if (bedId) delete n.bed_id;
      if (appointmentId) delete n.appointment_id;
      return n;
    });
  }, [findBedWithContextForPatient, activeDischarges, bedFloors]);

  // Initial load
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchActiveDischarges(), fetchFinalBills(), fetchInitiateMeta()]);
      setLoading(false);
    };
    loadData();
  }, [fetchActiveDischarges, fetchFinalBills, fetchInitiateMeta]);

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchActiveDischarges(), fetchFinalBills(), fetchInitiateMeta()]);
    setRefreshing(false);
    toast.toast.success(t('dischargeClearancesPage.toasts.dataRefreshed', 'Data refreshed successfully'));
  };

  const clearPatientFromBedFloorsLocal = (patientId: number, bedIds?: Set<number>) => {
    setBedFloors((prev) =>
      normalizeFloorsForDischarge(
        (prev as Record<string, unknown>[]).map((floor) => ({
          ...floor,
          rooms: ((floor.rooms as Record<string, unknown>[]) || []).map((room) => ({
            ...room,
            beds: ((room.beds as Record<string, unknown>[]) || []).map((bed) => {
              const matchPatient = bedPatientId(bed) === String(patientId);
              const matchBedId = bedIds && isValidNumericId(bed.id) && bedIds.has(Number(bed.id));
              if (matchPatient || matchBedId) {
                return {
                  ...bed,
                  status: 'Available',
                  patient: null,
                  patient_id: null,
                  patient_name: null,
                  appointment_id: null,
                };
              }
              return bed;
            }),
          })),
        })),
      ),
    );
  };

  const resolveInitiateBedId = async (
    patientId: number,
    appointmentId: number,
    currentBedId: number,
    floors: unknown[],
  ): Promise<number> => {
    if (isValidNumericId(currentBedId)) return currentBedId;
    const occupied = findOccupiedBedIdsForPatient(floors, patientId);
    if (occupied.length > 0) return occupied[0];
    if (isValidNumericId(appointmentId)) {
      const ctx = findBedContextOnFloors(
        floors,
        (b) => String(b.appointment_id ?? b.admission_appointment_id ?? '') === String(appointmentId),
      );
      if (ctx && isValidNumericId(ctx.bed.id)) return Number(ctx.bed.id);
      try {
        const res: unknown = await getAppointmentByIdApi(appointmentId);
        const appointment = unwrapApiRecord(res) ?? (res as Record<string, unknown>);
        const fromAppt = extractBedIdFromRecord(appointment);
        if (fromAppt) return fromAppt;
      } catch {
        /* ignore */
      }
    }
    return 0;
  };

  const applyLocalDischargePatch = (id: number, patch: Partial<ActiveDischarge>): ActiveDischarge | null => {
    const source =
      activeDischarges.find((row) => Number(row.id) === Number(id)) ||
      (discharge && Number(discharge.id) === Number(id) ? discharge : null);
    if (!source) return null;
    const merged: ActiveDischarge = { ...source, ...patch, updated_at: new Date().toISOString() };
    setActiveDischarges((prev) => {
      const next = prev.some((row) => Number(row.id) === Number(id))
        ? prev.map((row) => (Number(row.id) === Number(id) ? merged : row))
        : [merged, ...prev];
      persistDischargeUi({ activeDischarges: next });
      return next;
    });
    setDischarge((prev) => (!prev || Number(prev.id) === Number(id) ? merged : prev));
    setClearance(mapDischargeToClearanceStatus(merged));
    void saveOfflineDischarges([merged]);
    return merged;
  };

  // Initiate discharge
  const handleInitiateDischarge = async () => {
    const errors: Record<string, string> = {};
    if (!initiateForm.patient_id || initiateForm.patient_id <= 0) errors.patient_id = 'Patient ID is required';
    if (!initiateForm.appointment_id || initiateForm.appointment_id <= 0) errors.appointment_id = 'Appointment ID is required';
    const resolvedBedId = await resolveInitiateBedId(
      initiateForm.patient_id,
      initiateForm.appointment_id,
      initiateForm.bed_id,
      bedFloors,
    );
    if (!resolvedBedId) errors.bed_id = 'Bed ID is required';
    if (!initiateForm.diagnosis_at_discharge.trim()) errors.diagnosis_at_discharge = 'Diagnosis at discharge is required';
    if (!initiateForm.treatment_summary.trim()) errors.treatment_summary = 'Treatment summary is required';
    if (!initiateForm.condition_on_discharge) errors.condition_on_discharge = 'Condition on discharge is required';
    if (!initiateForm.follow_up_date) errors.follow_up_date = 'Follow-up date is required';
    if (Object.keys(errors).length > 0) {
      setInitiateFormErrors(errors);
      toast.toast.error(t('dischargeClearancesPage.toasts.fillMandatoryFields', 'Please fill all mandatory fields'));
      return;
    }
    setInitiateFormErrors({});
    setPendingAction('initiate');
    const payload: InitiateDischargePayload = { ...initiateForm, bed_id: resolvedBedId };
    try {
      const initiatedBedLine =
        selectedBedDetail?.detail ||
        resolveBedLineFromBedId(bedFloors, resolvedBedId, bedDetailById) ||
        (isValidNumericId(resolvedBedId) ? `Bed ID ${resolvedBedId}` : '');
      if (isBrowserOffline()) {
        const now = new Date().toISOString();
        const localId = createTempDischargeId();
        const patient = initiatePatients.find((p: any) => Number(p.id) === Number(payload.patient_id));
        const local: ActiveDischarge = {
          id: localId,
          discharge_number: `OFF-${Math.abs(localId)}`,
          appointment_id: payload.appointment_id,
          patient_id: payload.patient_id,
          doctor_id: Number(patient?.doctor_id ?? patient?.assigned_doctor_id ?? 0) || 0,
          bed_id: payload.bed_id,
          admission_date: now,
          discharge_date: now,
          diagnosis_at_admission: '',
          diagnosis_at_discharge: payload.diagnosis_at_discharge,
          treatment_summary: payload.treatment_summary,
          condition_on_discharge: payload.condition_on_discharge,
          post_medications: payload.post_medications,
          home_care_instructions: payload.home_care_instructions,
          follow_up_date: payload.follow_up_date,
          pharmacy_cleared: false,
          pharmacy_cleared_at: null,
          pharmacy_notes: null,
          billing_cleared: false,
          billing_cleared_at: null,
          billing_id: null,
          final_bill_id: null,
          billing_notes: null,
          payment_cleared: false,
          payment_cleared_at: null,
          payment_notes: null,
          doctor_approved: false,
          doctor_approved_at: null,
          discharge_status: 'initiated',
          gate_pass_number: null,
          discharge_notes: payload.discharge_notes,
          created_at: now,
          updated_at: now,
        };
        const patientName = patient ? formatPersonName(patient) : '';
        setActiveDischarges((prev) => {
          const next = [local, ...prev];
          persistDischargeUi({
            activeDischarges: next,
            displayEnrichment: {
              patients: {
                ...displayEnrichment.patients,
                ...(patientName ? { [String(payload.patient_id)]: patientName } : {}),
              },
              bedsByDischargeId: {
                ...displayEnrichment.bedsByDischargeId,
                ...(initiatedBedLine ? { [String(localId)]: initiatedBedLine } : {}),
              },
            },
          });
          return next;
        });
        if (patientName || initiatedBedLine) {
          setDisplayEnrichment((prev) => ({
            patients: {
              ...prev.patients,
              ...(patientName ? { [String(payload.patient_id)]: patientName } : {}),
            },
            bedsByDischargeId: {
              ...prev.bedsByDischargeId,
              ...(initiatedBedLine ? { [String(localId)]: initiatedBedLine } : {}),
            },
          }));
        }
        await saveOfflineDischarges([local]);
        await enqueueOfflineMutation({
          entity: 'discharges',
          action: 'create',
          apiKind: 'initiate',
          localId,
          payload: payload as unknown as Record<string, unknown>,
        });
        toast.toast.success('Saved on this device. It will sync when you are back online.');
        setInitiateDischargeDlgOpen(false);
        setInitiateForm({
          patient_id: 0,
          appointment_id: 0,
          bed_id: 0,
          diagnosis_at_discharge: '',
          treatment_summary: '',
          condition_on_discharge: 'Stable',
          post_medications: '',
          home_care_instructions: '',
          follow_up_date: '',
          discharge_notes: '',
        });
        setSelectedAppointmentDisplay('');
        setSelectedBedDetail(null);
        if (initiateForm.patient_id) clearPatientFromBedFloorsLocal(initiateForm.patient_id);
        setSelectedDischargeId(localId);
        await loadDischargeDetail(localId);
        return;
      }
      const response = await initiateDischargeApi(payload);
      toast.toast.success(t('dischargeClearancesPage.toasts.dischargeInitiated', 'Discharge initiated successfully'));
      if (response.data?.id && initiatedBedLine) {
        setDisplayEnrichment((prev) => ({
          ...prev,
          bedsByDischargeId: {
            ...prev.bedsByDischargeId,
            [String(response.data.id)]: initiatedBedLine,
          },
        }));
      }
      const notesToRelease = initiateForm.discharge_notes?.trim() || initiateForm.treatment_summary?.trim() || 'Patient discharged - bed released on initiate';
      const bedIdsToRelease = new Set<number>();
      if (isValidNumericId(resolvedBedId)) bedIdsToRelease.add(resolvedBedId);
      findOccupiedBedIdsForPatient(bedFloors, initiateForm.patient_id).forEach((id) => bedIdsToRelease.add(id));
      const responseBedId = Number((response.data as { bed_id?: number })?.bed_id);
      if (isValidNumericId(responseBedId)) bedIdsToRelease.add(responseBedId);
      setInitiateDischargeDlgOpen(false);
      setInitiateForm({
        patient_id: 0,
        appointment_id: 0,
        bed_id: 0,
        diagnosis_at_discharge: '',
        treatment_summary: '',
        condition_on_discharge: 'Stable',
        post_medications: '',
        home_care_instructions: '',
        follow_up_date: '',
        discharge_notes: '',
      });
      setInitiateFormErrors({});
      setSelectedAppointmentDisplay('');
      setSelectedBedDetail(null);
      for (const bedIdToRelease of bedIdsToRelease) {
        try {
          await releaseBedApi(bedIdToRelease, { dischargeNotes: notesToRelease });
        } catch (releaseErr) {
          console.warn('Bed auto-release after initiate failed:', bedIdToRelease, releaseErr);
        }
      }
      if (bedIdsToRelease.size > 0 || initiateForm.patient_id) {
        clearPatientFromBedFloorsLocal(initiateForm.patient_id, bedIdsToRelease);
      }
      await fetchInitiateMeta();
      await fetchActiveDischarges();
      if (response.data?.id) {
        setSelectedDischargeId(response.data.id);
        await loadDischargeDetail(response.data.id);
      }
    } catch (error) {
      showApiError(error, 'Failed to initiate discharge');
    } finally {
      setPendingAction('');
    }
  };

  // Clear pharmacy
  const handleClearPharmacy = async () => {
    if (!selectedDischargeId) return;
    setPendingAction('pharmacy');
    try {
      if (isBrowserOffline() || isTempDischargeId(selectedDischargeId)) {
        const now = new Date().toISOString();
        applyLocalDischargePatch(selectedDischargeId, {
          pharmacy_cleared: true,
          pharmacy_cleared_at: now,
          pharmacy_notes: pharmacyNotes,
          discharge_status: 'pharmacy_cleared',
        });
        await enqueueOfflineMutation({
          entity: 'discharges',
          action: 'update',
          apiKind: 'clearPharmacy',
          localId: selectedDischargeId,
          payload: { notes: pharmacyNotes },
        });
        toast.toast.success('Saved on this device. It will sync when you are back online.');
        setClearPharmacyDlgOpen(false);
        setPharmacyNotes('');
        return;
      }
      const response = await clearPharmacyApi(selectedDischargeId, { notes: pharmacyNotes });
      toast.toast.success(t('dischargeClearancesPage.toasts.pharmacyCleared', 'Pharmacy clearance completed'));
      setClearPharmacyDlgOpen(false);
      setPharmacyNotes('');
      await refreshWorkflowFromApis(selectedDischargeId, response);
    } catch (error) {
      showApiError(error, 'Failed to clear pharmacy');
    } finally {
      setPendingAction('');
    }
  };

  // Generate final bill
  const handleGenerateBill = async () => {
    if (!selectedDischargeId) return;
    if (!isValidNumericId(billForm.bed_id)) {
      toast.toast.error(
        t(
          'dischargeClearancesPage.toasts.bedIdRequired',
          'Bed ID is required (same as API bed_id, e.g. 11 for room tariff calculation).',
        ),
      );
      return;
    }
    setPendingAction('bill');
    try {
      const payload = buildGenerateFinalBillPayload(billForm);
      if (isBrowserOffline() || isTempDischargeId(selectedDischargeId)) {
        const now = new Date().toISOString();
        const generatedBill: FinalBill = {
          id: Date.now(),
          discharge_id: selectedDischargeId,
          bill_number: `OFF-BILL-${Math.abs(selectedDischargeId)}`,
          patient_id: discharge?.patient_id,
          appointment_id: discharge?.appointment_id,
          doctor_id: discharge?.doctor_id,
          bed_id: payload.bed_id,
          gross_total: payload.procedure_charges.reduce((sum, row) => sum + Number(row.amount || 0), 0),
          discount: payload.discount_amount,
          tax: 0,
          net_total: Math.max(0, payload.procedure_charges.reduce((sum, row) => sum + Number(row.amount || 0), 0) - payload.discount_amount),
          advance_adjusted: 0,
          balance_amount: 0,
          refund_amount: 0,
          payment_status: 'pending',
          status: 'generated',
          notes: payload.notes,
          created_at: now,
          items: payload.procedure_charges.map((row) => ({ description: row.description, amount: row.amount })),
        };
        applyLocalDischargePatch(selectedDischargeId, {
          billing_id: generatedBill.id,
          final_bill_id: generatedBill.id,
          discharge_status: 'bill_generated',
        });
        const listItem: FinalBillListItem = {
          id: generatedBill.id,
          bill_number: generatedBill.bill_number,
          discharge_id: selectedDischargeId,
          patient_id: discharge?.patient_id || 0,
          patient_name: discharge
            ? resolveDischargePatientName(discharge as ActiveDischarge & Record<string, unknown>)
            : undefined,
          gross_total: generatedBill.gross_total,
          discount_amount: generatedBill.discount,
          net_total: generatedBill.net_total,
          advance_adjusted: 0,
          balance_amount: generatedBill.balance_amount,
          refund_amount: 0,
          status: generatedBill.status,
          payment_status: generatedBill.payment_status,
          created_at: now,
        };
        setFinalBills((prev) => {
          const next = [listItem, ...prev.filter((row) => Number(row.discharge_id) !== Number(selectedDischargeId))];
          persistDischargeUi({
            finalBills: next,
            finalBillsDetail: {
              ...(readOfflinePageSnapshot<DischargeUiSnapshot>(OFFLINE_PAGE_IDS.dischargeClearances)?.data.finalBillsDetail || {}),
              [String(selectedDischargeId)]: generatedBill,
            },
          });
          return next;
        });
        await enqueueOfflineMutation({
          entity: 'discharges',
          action: 'update',
          apiKind: 'generateBill',
          localId: selectedDischargeId,
          payload: payload as unknown as Record<string, unknown>,
        });
        setFinalBill(generatedBill);
        setViewedFinalBill(generatedBill);
        setViewBillDlgOpen(true);
        toast.toast.success('Saved on this device. It will sync when you are back online.');
        setGenerateBillDlgOpen(false);
        setSelectedTab('bills');
        return;
      }
      const response = await generateFinalBillApi(selectedDischargeId, payload);
      const generatedBill =
        normalizeFinalBillFromApi(response.data) ?? normalizeFinalBillFromApi(response);
      if (!generatedBill) {
        throw new Error('Bill generated but response could not be read');
      }
      setFinalBill(generatedBill);
      const patientLabel =
        discharge
          ? resolveDischargePatientName(discharge as ActiveDischarge & Record<string, unknown>)
          : isValidNumericId(generatedBill.patient_id)
            ? `Patient #${generatedBill.patient_id}`
            : '—';
      setViewBillPatientLabel(patientLabel);
      setViewedFinalBill(generatedBill);
      setViewBillDlgOpen(true);
      toast.toast.success(
        response.message ||
          t('dischargeClearancesPage.toasts.billGenerated', 'Final bill generated successfully'),
      );
      setGenerateBillDlgOpen(false);
      setBillForm({
        bed_id: 0,
        discount_amount: 0,
        additional_doctor_visits: 0,
        gst_rate: 0,
        include_prior_opd_balance: false,
        notes: '',
        procedure_charges: [],
      });
      await refreshWorkflowFromApis(selectedDischargeId);
      await fetchFinalBills();
      if (selectedTab !== 'bills') {
        setSelectedTab('bills');
      }
    } catch (error) {
      showApiError(error, 'Failed to generate final bill');
    } finally {
      setPendingAction('');
    }
  };

  // Clear billing
  const handleClearBilling = async () => {
    if (!selectedDischargeId) return;
    setPendingAction('billing');
    try {
      if (isBrowserOffline() || isTempDischargeId(selectedDischargeId)) {
        const now = new Date().toISOString();
        applyLocalDischargePatch(selectedDischargeId, {
          billing_cleared: true,
          billing_cleared_at: now,
          billing_notes: billingNotes,
          discharge_status: 'billing_cleared',
        });
        await enqueueOfflineMutation({
          entity: 'discharges',
          action: 'update',
          apiKind: 'clearBilling',
          localId: selectedDischargeId,
          payload: { notes: billingNotes },
        });
        toast.toast.success('Saved on this device. It will sync when you are back online.');
        setClearBillingDlgOpen(false);
        setBillingNotes('');
        return;
      }
      const response = await clearBillingApi(selectedDischargeId, { notes: billingNotes });
      toast.toast.success(t('dischargeClearancesPage.toasts.billingCleared', 'Billing clearance completed'));
      setClearBillingDlgOpen(false);
      setBillingNotes('');
      await refreshWorkflowFromApis(selectedDischargeId, response);
    } catch (error) {
      showApiError(error, 'Failed to clear billing');
    } finally {
      setPendingAction('');
    }
  };

  // Clear payment
  const handleClearPayment = async () => {
    if (!selectedDischargeId) return;
    if (paymentMethod !== 'cash' && !transactionRef) {
      toast.toast.error(t('dischargeClearancesPage.toasts.transactionRefRequired', 'Transaction reference is required for non-cash payments'));
      return;
    }
    setPendingAction('payment');
    try {
      if (isBrowserOffline() || isTempDischargeId(selectedDischargeId)) {
        const now = new Date().toISOString();
        applyLocalDischargePatch(selectedDischargeId, {
          payment_cleared: true,
          payment_cleared_at: now,
          payment_notes: paymentNotes,
          discharge_status: 'payment_cleared',
        });
        await enqueueOfflineMutation({
          entity: 'discharges',
          action: 'update',
          apiKind: 'clearPayment',
          localId: selectedDischargeId,
          payload: {
            payment_method: paymentMethod,
            transaction_ref: transactionRef,
            notes: paymentNotes,
          },
        });
        toast.toast.success('Saved on this device. It will sync when you are back online.');
        setClearPaymentDlgOpen(false);
        setPaymentMethod('cash');
        setTransactionRef('');
        setPaymentNotes('');
        return;
      }
      const response = await clearPaymentApi(selectedDischargeId, {
        payment_method: paymentMethod,
        transaction_ref: transactionRef,
        notes: paymentNotes,
      });
      toast.toast.success(t('dischargeClearancesPage.toasts.paymentCleared', 'Payment clearance completed'));
      setClearPaymentDlgOpen(false);
      setPaymentMethod('cash');
      setTransactionRef('');
      setPaymentNotes('');
      await refreshWorkflowFromApis(selectedDischargeId, response);
    } catch (error) {
      showApiError(error, 'Failed to clear payment');
    } finally {
      setPendingAction('');
    }
  };

  // Approve discharge
  const handleApproveDischarge = async () => {
    if (!selectedDischargeId) return;
    if (!clearance?.pharmacy_cleared || !clearance?.billing_cleared || !clearance?.payment_cleared) {
      toast.toast.error(t('dischargeClearancesPage.toasts.allClearancesRequired', 'All clearances must be completed before approval'));
      return;
    }
    setPendingAction('approve');
    try {
      if (isBrowserOffline() || isTempDischargeId(selectedDischargeId)) {
        const now = new Date().toISOString();
        applyLocalDischargePatch(selectedDischargeId, {
          doctor_approved: true,
          doctor_approved_at: now,
          discharge_status: 'approved',
        });
        await enqueueOfflineMutation({
          entity: 'discharges',
          action: 'update',
          apiKind: 'approve',
          localId: selectedDischargeId,
        });
        toast.toast.success('Saved on this device. It will sync when you are back online.');
        setApproveDlgOpen(false);
        return;
      }
      const response = await approveDischargeiApi(selectedDischargeId);
      toast.toast.success(t('dischargeClearancesPage.toasts.dischargeApproved', 'Discharge approved successfully'));
      setApproveDlgOpen(false);
      await refreshWorkflowFromApis(selectedDischargeId, response);
    } catch (error) {
      showApiError(error, 'Failed to approve discharge');
    } finally {
      setPendingAction('');
    }
  };

  // Print gate pass
  const handlePrintGatePass = () => {
    if (!gatePass) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = `
      <html>
        <head>
          <title>Gate Pass - ${gatePass.gate_pass_number}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; }
            .container { max-width: 600px; margin: 0 auto; border: 3px solid #1e40af; padding: 30px; }
            .header { text-align: center; border-bottom: 2px solid #1e40af; padding-bottom: 20px; margin-bottom: 30px; }
            .title { font-size: 24px; font-weight: bold; color: #1e40af; }
            .subtitle { font-size: 14px; color: #666; margin-top: 5px; }
            .field { display: flex; margin: 12px 0; }
            .label { font-weight: bold; width: 150px; color: #333; }
            .value { flex: 1; color: #555; }
            .section { margin-top: 20px; }
            .footer { text-align: center; margin-top: 30px; border-top: 2px solid #1e40af; padding-top: 20px; font-size: 12px; color: #666; }
            @media print { body { margin: 0; padding: 10px; } }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="title">${t('dischargeClearancesPage.gatePassPrint.title', '🏥 GATE PASS')}</div>
              <div class="subtitle">${t('dischargeClearancesPage.gatePassPrint.subtitle', 'Hospital Discharge Authorization')}</div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.gatePassNum', 'Gate Pass #:')}</span>
                <span class="value">${gatePass.gate_pass_number}</span>
              </div>
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.dischargeNum', 'Discharge #:')}</span>
                <span class="value">${gatePass.discharge_number}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.patient', 'Patient:')}</span>
                <span class="value">${gatePass.patient_name}</span>
              </div>
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.patientCode', 'Patient Code:')}</span>
                <span class="value">${gatePass.patient_code}</span>
              </div>
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.doctor', 'Doctor:')}</span>
                <span class="value">${gatePass.doctor_name}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.ward', 'Ward:')}</span>
                <span class="value">${gatePass.ward_name}</span>
              </div>
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.bed', 'Bed:')}</span>
                <span class="value">${gatePass.bed_number}</span>
              </div>
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.admission', 'Admission:')}</span>
                <span class="value">${formatDate(gatePass.admission_date)}</span>
              </div>
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.discharge', 'Discharge:')}</span>
                <span class="value">${formatDate(gatePass.discharge_date)}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.paymentStatus', 'Payment Status:')}</span>
                <span class="value">${gatePass.payment_status}</span>
              </div>
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.authorizedBy', 'Authorized By:')}</span>
                <span class="value">${gatePass.authorized_by}</span>
              </div>
              <div class="field">
                <span class="label">${t('dischargeClearancesPage.gatePassPrint.issuedAt', 'Issued At:')}</span>
                <span class="value">${formatDateTime(gatePass.issued_at)}</span>
              </div>
            </div>
            <div class="footer">
              <p>${t('dischargeClearancesPage.gatePassPrint.footerNotice', 'This gate pass authorizes the patient to proceed to the hospital exit.')}</p>
              <p>${t('dischargeClearancesPage.gatePassPrint.datePrinted', 'Date Printed:')} ${new Date().toLocaleString()}</p>
            </div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 250);
  };

  const handleDownloadGatePass = async () => {
    if (!selectedDischargeId) return;
    setPendingAction('gate-download');
    try {
      const blob = await downloadGatePassApi(selectedDischargeId);
      const passNo =
        cleanDisplayValue(discharge?.gate_pass_number) ||
        cleanDisplayValue(gatePass?.gate_pass_number) ||
        String(selectedDischargeId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `gate-pass-${passNo}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.toast.success(t('dischargeClearancesPage.toasts.gatePassDownloaded', 'Gate pass downloaded'));
    } catch (error) {
      if (gatePass) {
        handlePrintGatePass();
        toast.toast.info(t('dischargeClearancesPage.toasts.gatePassDownloadUnavailable', 'PDF download unavailable — opened print view instead'));
      } else {
        showApiError(error, 'Failed to download gate pass');
      }
    } finally {
      setPendingAction('');
    }
  };

  const dischargeNextAction = useMemo(() => {
    if (!clearance) return null;
    return resolveDischargeNextAction(clearance, finalBill);
  }, [clearance, finalBill]);

  const workflowStepId = useMemo(
    () => (dischargeNextAction ? nextActionToStepId(dischargeNextAction) ?? undefined : undefined),
    [dischargeNextAction],
  );

  const billingSubStep = useMemo(() => {
    if (!clearance) return undefined;
    return resolveBillingSubStep(clearance, finalBill);
  }, [clearance, finalBill]);

  const showGatePassCard = Boolean(
    clearance?.doctor_approved && (gatePass || cleanDisplayValue(discharge?.gate_pass_number)),
  );

  // Calculate statistics
  const stats = useMemo(() => {
    const list = Array.isArray(activeDischarges) ? activeDischarges : [];
    return {
      active: list.length,
      pharmacyPending: list.filter((d) => !d.pharmacy_cleared).length,
      billingPending: list.filter((d) => !d.billing_cleared).length,
      paymentPending: list.filter((d) => !d.payment_cleared).length,
      doctorPending: list.filter((d) => !d.doctor_approved).length,
    };
  }, [activeDischarges]);

  // Filter active discharges
  const filteredDischarges = useMemo(() => {
    let result = Array.isArray(activeDischarges) ? activeDischarges : [];

    if (searchQuery) {
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        result = result.filter((d) => {
          const row = d as ActiveDischarge & Record<string, unknown>;
          const patientName = resolveDischargePatientName(row).toLowerCase();
          const bedLine = resolveDischargeBedLine(row).toLowerCase();
          const doctorName = resolveDischargeDoctorName(row).toLowerCase();
          return (
            String(d.discharge_number || '').toLowerCase().includes(q) ||
            patientName.includes(q) ||
            bedLine.includes(q) ||
            doctorName.includes(q) ||
            String(d.patient_id || '').includes(q) ||
            String(d.appointment_id || '').includes(q) ||
            String(d.doctor_id || '').includes(q) ||
            String(d.bed_id || '').includes(q) ||
            String(d.gate_pass_number || '').toLowerCase().includes(q)
          );
        });
      }
    }

    if (statusFilter !== 'all') {
      if (statusFilter === 'pharmacy_pending') {
        result = result.filter((d) => !d.pharmacy_cleared);
      } else if (statusFilter === 'billing_pending') {
        result = result.filter((d) => !d.billing_cleared);
      } else if (statusFilter === 'payment_pending') {
        result = result.filter((d) => !d.payment_cleared);
      } else if (statusFilter === 'doctor_pending') {
        result = result.filter((d) => !d.doctor_approved);
      } else if (statusFilter === 'ready') {
        result = result.filter(
          (d) =>
            d.pharmacy_cleared &&
            d.billing_cleared &&
            d.payment_cleared &&
            d.doctor_approved
        );
      }
    }

    return result;
  }, [
    activeDischarges,
    searchQuery,
    statusFilter,
    resolveDischargePatientName,
    resolveDischargeBedLine,
    resolveDischargeDoctorName,
  ]);

  const filteredFinalBills = useMemo(() => {
    let result = finalBills;

    if (searchQuery) {
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        result = result.filter((b) => {
          const patientLabel = (cleanDisplayValue(b.patient_name) || '').toLowerCase();
          return (
            String(b.bill_number || '').toLowerCase().includes(q) ||
            patientLabel.includes(q) ||
            String(b.patient_id || '').includes(q)
          );
        });
      }
    }

    return result;
  }, [finalBills, searchQuery]);

  const paginatedDischarges = useMemo(() => {
    const startIndex = (activePage - 1) * activePageSize;
    return filteredDischarges.slice(startIndex, startIndex + activePageSize);
  }, [filteredDischarges, activePage, activePageSize]);

  const paginatedFinalBills = useMemo(() => {
    const startIndex = (finalBillsPage - 1) * finalBillsPageSize;
    return filteredFinalBills.slice(startIndex, startIndex + finalBillsPageSize);
  }, [filteredFinalBills, finalBillsPage, finalBillsPageSize]);

  const openDischargeFromRow = useCallback(
    (dischargeId: number) => {
      setSelectedDischargeId(dischargeId);
      loadDischargeDetail(dischargeId);
    },
    [loadDischargeDetail],
  );

  return (
    <ResponsiveLayout className="w-full min-w-0 space-y-4 sm:space-y-5 lg:space-y-6 text-neutral-800 dark:text-neutral-200 px-3 sm:px-4 lg:px-6" fullWidth padding="none" noOverflow>
      {offlineCacheNotice && (
        <OfflineCachedDataNotice lastSyncedAt={offlineCacheNotice.lastSyncedAt} entityLabel="discharge records" />
      )}
      <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:flex-wrap sm:justify-between sm:items-start md:items-center border-b border-white/15 pb-3 sm:pb-4 min-w-0">
        <div className="min-w-0 flex-1 [&>div]:!mb-0">
          <PageHeader
            title={t('dischargeClearancesPage.page.title', 'Discharge & Clearances')}
            subtitle={t('dischargeClearancesPage.page.subtitle', 'Manage inpatient discharge, clearances, billing and final gate approval.')}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end shrink-0">
          <RefreshButton
            onRefresh={handleRefresh}
            loading={refreshing}
          />
          <div className="relative min-w-0 w-full sm:w-auto">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
            <input
              type="text"
              placeholder={t('dischargeClearancesPage.page.searchPlaceholder', 'Search by patient name...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-auto min-w-0 pl-9 pr-4 py-2 border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-900 shadow-xs"
            />
          </div>
          <button
            onClick={() => {
              setInitiateFormErrors({});
              setInitiateDischargeDlgOpen(true);
            }}
            className="flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-xl hover:bg-blue-700 transition-colors font-medium shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t('dischargeClearancesPage.page.initiateDischarge', 'Initiate Discharge')}</span>
          </button>
        </div>
      </div>

      <div className="w-full space-y-6">
        {/* Statistics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 mb-6 sm:mb-8">
            <StatCard
              title={t('dischargeClearancesPage.stats.activeDischarges', 'Active Discharges')}
              value={stats.active}
              icon={LogOut}
              color="blue"
              onClick={() => { setSelectedTab('active'); setStatusFilter('all'); }}
              className="cursor-pointer hover:-translate-y-0.5 transition-all"
            />
            <StatCard
              title={t('dischargeClearancesPage.stats.pharmacyPending', 'Pharmacy Pending')}
              value={stats.pharmacyPending}
              icon={Pill}
              color="amber"
              onClick={() => { setSelectedTab('active'); setStatusFilter('pharmacy_pending'); }}
              className="cursor-pointer hover:-translate-y-0.5 transition-all"
            />
            <StatCard
              title={t('dischargeClearancesPage.stats.billingPending', 'Billing Pending')}
              value={stats.billingPending}
              icon={Receipt}
              color="amber"
              onClick={() => { setSelectedTab('active'); setStatusFilter('billing_pending'); }}
              className="cursor-pointer hover:-translate-y-0.5 transition-all"
            />
            <StatCard
              title={t('dischargeClearancesPage.stats.paymentPending', 'Payment Pending')}
              value={stats.paymentPending}
              icon={CreditCard}
              color="rose"
              onClick={() => { setSelectedTab('active'); setStatusFilter('payment_pending'); }}
              className="cursor-pointer hover:-translate-y-0.5 transition-all"
            />
            <StatCard
              title={t('dischargeClearancesPage.stats.doctorPending', 'Doctor Approval Pending')}
              value={stats.doctorPending}
              icon={UserCheck}
              color="emerald"
              onClick={() => { setSelectedTab('active'); setStatusFilter('doctor_pending'); }}
              className="cursor-pointer hover:-translate-y-0.5 transition-all col-span-2 sm:col-span-1"
            />
          </div>

        {/* Tab buttons */}
        <div className="flex gap-2 mb-6 border-b border-neutral-200 dark:border-neutral-800">
          {(['active', 'bills'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setSelectedTab(tab)}
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors ${
                selectedTab === tab
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:text-neutral-100'
              }`}
            >
              {tab === 'active' ? t('dischargeClearancesPage.tabs.activeDischarges', 'Active Discharges') : t('dischargeClearancesPage.tabs.finalBills', 'Final Bills')}
            </button>
          ))}
        </div>

        {/* Active Discharges Tab */}
        {selectedTab === 'active' && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                <Filter className="w-4 h-4 text-neutral-400 dark:text-neutral-500 shrink-0" />
                <span className="font-medium text-neutral-800 dark:text-neutral-200">
                  {filteredDischarges.length}{' '}
                  <span className="font-normal text-neutral-500 dark:text-neutral-500">
                    {t('dischargeClearancesPage.table.resultsOf', 'of')} {activeDischarges.length}{' '}
                    {t('dischargeClearancesPage.table.resultsLabel', 'discharges')}
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ACTIVE_DISCHARGE_STATUS_FILTERS.map((filter) => {
                  const active = statusFilter === filter.value;
                  const label =
                    filter.value === 'all'
                      ? t('dischargeClearancesPage.filters.all', 'All')
                      : filter.value === 'pharmacy_pending'
                        ? t('dischargeClearancesPage.filters.pharmacy', 'Pharmacy')
                        : filter.value === 'billing_pending'
                          ? t('dischargeClearancesPage.filters.billing', 'Billing')
                          : filter.value === 'payment_pending'
                            ? t('dischargeClearancesPage.filters.payment', 'Payment')
                            : filter.value === 'doctor_pending'
                              ? t('dischargeClearancesPage.filters.doctor', 'Doctor')
                              : (filter as { label: string }).label;
                  return (
                    <button
                      key={filter.value}
                      type="button"
                      onClick={() => setStatusFilter(filter.value)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                        active
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-blue-200 hover:text-blue-700 dark:text-blue-400'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {loading ? (
              <div className="text-center py-16 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
                <p className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.loading.discharges', 'Loading discharges...')}</p>
              </div>
            ) : filteredDischarges.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-12 text-center shadow-sm">
                <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mx-auto mb-4">
                  <LogOut className="w-7 h-7 text-neutral-400 dark:text-neutral-500" />
                </div>
                <p className="text-neutral-800 dark:text-neutral-200 font-semibold">{t('dischargeClearancesPage.empty.noDischarges', 'No Active Discharges')}</p>
                <p className="text-neutral-500 dark:text-neutral-500 text-sm mt-1 max-w-md mx-auto">
                  {t('dischargeClearancesPage.empty.noDischargesDesc', 'Patients currently undergoing discharge processing will appear here.')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setInitiateFormErrors({});
                    setInitiateDischargeDlgOpen(true);
                  }}
                  className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-semibold text-sm shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  {t('dischargeClearancesPage.page.initiateDischarge', 'Initiate Discharge')}
                </button>
              </div>
            ) : (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800/90 overflow-hidden shadow-sm">
                <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 bg-gradient-to-r from-slate-50 dark:from-neutral-900 via-white dark:via-neutral-900 to-white dark:to-neutral-900 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                      {t('dischargeClearancesPage.table.queueTitle', 'Active discharge queue')}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-500 mt-0.5">
                      {t('dischargeClearancesPage.table.queueSubtitle', 'Open a row to complete pharmacy, billing, payment, and doctor clearance.')}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-neutral-400 dark:text-neutral-500 hidden sm:inline">
                    {t('dischargeClearancesPage.table.scrollHint', 'Scroll horizontally on smaller screens')}
                  </span>
                </div>

                <div className="lg:hidden p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 bg-neutral-50 dark:bg-neutral-800/50">
                  {paginatedDischarges.map((d, idx) => {
                    const row = d as ActiveDischarge & Record<string, unknown>;
                    const patientName = resolveDischargePatientName(row);
                    const bedLine = resolveDischargeBedLine(row);
                    const conditionLabel = formatConditionLabel(d.condition_on_discharge, t);

                    return (
                      <motion.article
                        key={d.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.2) }}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-sm flex flex-col justify-between"
                      >
                        <div>
                          <div className="mb-3 min-w-0">
                            <p className="text-[10px] font-mono font-bold text-neutral-500 dark:text-neutral-500">{d.discharge_number}</p>
                            <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mt-1 break-words">{patientName}</p>
                          </div>

                          <div className="mb-3 rounded-lg bg-neutral-50 dark:bg-neutral-800 border border-neutral-100 dark:border-neutral-800 px-2.5 py-2">
                            <ActiveDischargeBedCell bedLine={bedLine} />
                          </div>

                          <div className="mb-3 rounded-lg bg-neutral-50 dark:bg-neutral-800 border border-neutral-100 dark:border-neutral-800 px-2.5 py-2">
                            <ActiveDischargeStayCell admissionDate={d.admission_date} dischargeDate={d.discharge_date} />
                          </div>

                          <div className="flex flex-wrap items-center gap-2 mb-3">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getConditionBadgeClass(d.condition_on_discharge)}`}
                            >
                              {conditionLabel}
                            </span>
                            {d.gate_pass_number && (
                              <span className="inline-flex items-center gap-1 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/50 px-2 py-0.5 rounded-full text-[10px] font-bold">
                                <BadgeCheck className="w-3 h-3" />
                                {d.gate_pass_number}
                              </span>
                            )}
                          </div>

                          <ActiveDischargeClearanceStrip discharge={d} />
                        </div>

                        <button
                          type="button"
                          onClick={() => openDischargeFromRow(d.id)}
                          className="mt-4 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                          {t('dischargeClearancesPage.table.viewDetails', 'View clearance details')}
                        </button>
                      </motion.article>
                    );
                  })}
                </div>

                <div className="hidden lg:block overflow-x-auto min-w-0 table-scroll-safe">
                  <table className="w-full text-left border-collapse min-w-[1180px]">
                    <thead className="bg-neutral-50 dark:bg-neutral-800/90 border-b border-neutral-200 dark:border-neutral-800 sticky top-0 z-10 backdrop-blur-sm">
                      <tr>
                        <th className="w-16 min-w-[64px] px-3 py-3.5 text-center text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.table.srNo', 'Sr.No')}
                        </th>
                        <th className="min-w-[160px] px-3.5 py-3.5 text-left text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.table.discharge', 'Discharge')}
                        </th>
                        <th className="min-w-[160px] px-3.5 py-3.5 text-left text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.table.patientName', 'Patient Name')}
                        </th>
                        <th className="min-w-[150px] px-3.5 py-3.5 text-left text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.table.bed', 'Bed')}
                        </th>
                        <th className="min-w-[210px] px-3.5 py-3.5 text-left text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.table.admission', 'Admission')}
                        </th>
                        <th className="min-w-[170px] px-3.5 py-3.5 text-left text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.table.condition', 'Condition')}
                        </th>
                        <th className="min-w-[200px] px-3.5 py-3.5 text-left text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.table.clearances', 'Clearances')}
                        </th>
                        <th className="min-w-[110px] px-3.5 py-3.5 text-center text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.table.actions', 'Actions')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {paginatedDischarges.map((d, idx) => {
                        const row = d as ActiveDischarge & Record<string, unknown>;
                        const patientName = resolveDischargePatientName(row);
                        const bedLine = resolveDischargeBedLine(row);
                        const conditionLabel = formatConditionLabel(d.condition_on_discharge, t);

                        return (
                          <tr
                            key={d.id}
                            className="hover:bg-blue-50/70 dark:hover:bg-neutral-800/70 transition-colors group even:bg-neutral-50/50 dark:even:bg-neutral-800/30"
                          >
                            <td className="w-16 min-w-[64px] px-3 py-3.5 text-center text-xs font-bold text-neutral-400 dark:text-neutral-500 tabular-nums whitespace-nowrap">
                              {(activePage - 1) * activePageSize + idx + 1}
                            </td>
                            <td className="px-3.5 py-3.5 align-middle whitespace-nowrap">
                              <p
                                className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100 leading-snug whitespace-nowrap"
                                title={d.discharge_number}
                              >
                                {d.discharge_number}
                              </p>
                            </td>
                            <td className="px-3.5 py-3.5 align-middle min-w-[160px]">
                              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 leading-snug">
                                {patientName}
                              </p>
                            </td>
                            <td className="px-3.5 py-3.5 align-middle min-w-[150px]">
                              <ActiveDischargeBedCell bedLine={bedLine} />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle min-w-[210px]">
                              <ActiveDischargeStayCell
                                admissionDate={d.admission_date}
                                dischargeDate={d.discharge_date}
                              />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle min-w-[170px]">
                              <div className="space-y-1.5 min-w-0">
                                <span
                                  className={`inline-flex w-fit max-w-full px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${getConditionBadgeClass(d.condition_on_discharge)} whitespace-normal break-words`}
                                >
                                  {conditionLabel}
                                </span>
                                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-snug">
                                  <span className="text-neutral-400 dark:text-neutral-500 block text-[9px] font-bold uppercase tracking-wide">
                                    {t('dischargeClearancesPage.table.followUp', 'Follow up')}
                                  </span>
                                  <span className="font-medium text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
                                    {d.follow_up_date
                                      ? formatDate(d.follow_up_date)
                                      : t('dischargeClearancesPage.table.notScheduled', 'Not scheduled')}
                                  </span>
                                </p>
                              </div>
                            </td>
                            <td className="px-3.5 py-3.5 align-middle min-w-[180px]">
                              <ActiveDischargeClearanceStrip discharge={d} compact />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => openDischargeFromRow(d.id)}
                                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-xs font-semibold shadow-xs"
                              >
                                <Eye className="w-3.5 h-3.5 shrink-0" />
                                <span>{t('dischargeClearancesPage.table.view', 'View')}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {filteredDischarges.length > activePageSize && (
                  <Pagination
                    page={activePage}
                    totalPages={Math.ceil(filteredDischarges.length / activePageSize)}
                    totalItems={filteredDischarges.length}
                    pageSize={activePageSize}
                    onPageChange={setActivePage}
                    onPageSizeChange={setActivePageSize}
                    pageSizeOptions={[10, 20, 50]}
                    alwaysShow={false}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {/* Final Bills Tab */}
        {selectedTab === 'bills' && (
          <div className="space-y-4">
            <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800/90 p-4 shadow-sm">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                  <Receipt className="w-4 h-4 text-neutral-400 dark:text-neutral-500 shrink-0" />
                  <span className="font-medium text-neutral-800 dark:text-neutral-200">
                    {filteredFinalBills.length}{' '}
                    <span className="font-normal text-neutral-500 dark:text-neutral-500">
                      {t('dischargeClearancesPage.finalBills.resultsLabel', 'final bill(s)')}
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap items-end gap-2.5 sm:gap-3 w-full lg:w-auto">
                  <div className="flex-1 min-w-[180px] sm:min-w-[220px]">
                    <label className="block text-[10px] font-bold text-neutral-500 dark:text-neutral-500 uppercase tracking-wide mb-1">
                      {t('dischargeClearancesPage.finalBills.patientLabel', 'Patient')}
                    </label>
                    <select
                      value={finalBillQuery.patient_id}
                      onChange={(e) => setFinalBillQuery((prev) => ({ ...prev, patient_id: e.target.value }))}
                      className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-neutral-50 dark:bg-neutral-800/50"
                    >
                      <option value="">{t('dischargeClearancesPage.finalBills.allPatients', 'All Patients')}</option>
                      {finalBillPatientOptions.map((patient) => (
                        <option key={patient.id} value={patient.id}>
                          {patient.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="w-full sm:w-44">
                    <label className="block text-[10px] font-bold text-neutral-500 dark:text-neutral-500 uppercase tracking-wide mb-1">
                      {t('dischargeClearancesPage.finalBills.statusLabel', 'Status')}
                    </label>
                    <select
                      value={finalBillQuery.status}
                      onChange={(e) => setFinalBillQuery((prev) => ({ ...prev, status: e.target.value }))}
                      className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-neutral-50 dark:bg-neutral-800/50"
                    >
                      <option value="all">{t('dischargeClearancesPage.finalBills.allStatus', 'All Status')}</option>
                      <option value="pending">{t('dischargeClearancesPage.finalBills.statusPending', 'Pending')}</option>
                      <option value="paid">{t('dischargeClearancesPage.finalBills.statusPaid', 'Paid')}</option>
                      <option value="partial">{t('dischargeClearancesPage.finalBills.statusPartial', 'Partial')}</option>
                      <option value="cancelled">{t('dischargeClearancesPage.finalBills.statusCancelled', 'Cancelled')}</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => fetchFinalBills()}
                      className="flex-1 sm:flex-initial px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors text-sm font-semibold shadow-sm"
                    >
                      {t('dischargeClearancesPage.finalBills.applyFilters', 'Apply Filters')}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const cleared = { patient_id: '', status: 'all' };
                        setFinalBillQuery(cleared);
                        try {
                          const response = await getFinalBillsApi(buildFinalBillsParams(cleared));
                          const items = parseFinalBillsList(response.data);
                          setFinalBills(items);
                          setFinalBillPatientCatalog((prev) => mergeFinalBillPatientCatalog(items, prev));
                        } catch (error) {
                          showApiError(error, 'Failed to load final bills');
                        }
                      }}
                      className="flex-1 sm:flex-initial px-4 py-2 border border-neutral-200 dark:border-neutral-800 rounded-xl text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors font-medium"
                    >
                      {t('dischargeClearancesPage.finalBills.clear', 'Clear')}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-16 bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
                <p className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.loading.finalBills', 'Loading final bills...')}</p>
              </div>
            ) : filteredFinalBills.length === 0 ? (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800 p-12 text-center shadow-sm">
                <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mx-auto mb-4">
                  <Receipt className="w-7 h-7 text-neutral-400 dark:text-neutral-500" />
                </div>
                <p className="text-neutral-800 dark:text-neutral-200 font-semibold">{t('dischargeClearancesPage.empty.noFinalBills', 'No Final Bills Found')}</p>
                <p className="text-neutral-500 dark:text-neutral-500 text-sm mt-1 max-w-md mx-auto">
                  {t('dischargeClearancesPage.empty.noFinalBillsDesc', 'Try adjusting filters or generate a final bill from an active discharge.')}
                </p>
              </div>
            ) : (
              <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-800/90 overflow-hidden shadow-sm">
                <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-100 dark:border-neutral-800 bg-gradient-to-r from-slate-50 dark:from-neutral-900 via-white dark:via-neutral-900 to-white dark:to-neutral-900">
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                    {t('dischargeClearancesPage.finalBills.queueTitle', 'Final bills')}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-500 mt-0.5">
                    {t('dischargeClearancesPage.finalBills.queueSubtitle', 'Review amounts, status, and open bill or linked discharge.')}
                  </p>
                </div>

                <div className="lg:hidden p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 bg-neutral-50 dark:bg-neutral-800/50">
                  {paginatedFinalBills.map((bill, idx) => {
                    const patientLabel =
                      cleanDisplayValue(bill.patient_name) ||
                      (isValidNumericId(bill.patient_id) ? `Patient #${bill.patient_id}` : '—');
                    const statusLabel = formatBillStatusLabel(bill.status, t);
                    const balance = bill.balance_amount ?? bill.balance ?? 0;
                    const discount = bill.discount_amount ?? bill.discount ?? 0;

                    return (
                      <motion.article
                        key={`${bill.id}-${bill.bill_number}-${idx}-mobile`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(idx * 0.03, 0.2) }}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4 shadow-sm flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="min-w-0">
                              <p className="font-mono text-xs font-bold text-neutral-800 dark:text-neutral-200 break-all">
                                {bill.bill_number || '—'}
                              </p>
                              <p className="text-[11px] text-neutral-500 dark:text-neutral-500 mt-1">{formatDate(bill.created_at)}</p>
                              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 mt-1.5 break-words">{patientLabel}</p>
                            </div>
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${finalBillStatusClass(bill.status)}`}
                            >
                              {statusLabel}
                            </span>
                          </div>

                          <FinalBillMobileAmountGrid
                            gross={bill.gross_total}
                            discount={discount}
                            net={bill.net_total}
                            advance={bill.advance_adjusted}
                            balance={balance}
                            refund={bill.refund_amount ?? 0}
                          />
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleViewFinalBillFromList(bill)}
                            disabled={viewBillLoadingDischargeId === bill.discharge_id}
                            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                          >
                            {viewBillLoadingDischargeId === bill.discharge_id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Receipt className="w-3.5 h-3.5" />
                            )}
                            <span className="truncate">{t('dischargeClearancesPage.finalBillsTable.viewBill', 'View Bill')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleViewDischargeFromBill(bill)}
                            disabled={viewDischargeLoadingId === bill.discharge_id}
                            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 text-xs font-semibold hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-50"
                          >
                            {viewDischargeLoadingId === bill.discharge_id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <LogOut className="w-3.5 h-3.5" />
                            )}
                            <span className="truncate">{t('dischargeClearancesPage.finalBillsTable.viewDischarge', 'Discharge')}</span>
                          </button>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>

                <div className="hidden lg:block overflow-x-auto min-w-0 table-scroll-safe">
                  <table className="w-full text-left border-collapse min-w-[1260px]">
                    <thead className="bg-neutral-50 dark:bg-neutral-800/90 border-b border-neutral-200 dark:border-neutral-800 sticky top-0 z-10 backdrop-blur-sm">
                      <tr>
                        <th className="w-16 min-w-[64px] px-3 py-3.5 text-center text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.srNo', 'Sr.No')}
                        </th>
                        <th className="min-w-[185px] px-3.5 py-3.5 text-left text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.bill', 'Bill')}
                        </th>
                        <th className="min-w-[150px] px-3.5 py-3.5 text-left text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.patient', 'Patient')}
                        </th>
                        <th className="min-w-[105px] px-3.5 py-3.5 text-right text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.gross', 'Gross')}
                        </th>
                        <th className="min-w-[100px] px-3.5 py-3.5 text-right text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.discount', 'Discount')}
                        </th>
                        <th className="min-w-[105px] px-3.5 py-3.5 text-right text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.net', 'Net')}
                        </th>
                        <th className="min-w-[105px] px-3.5 py-3.5 text-right text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.advance', 'Advance')}
                        </th>
                        <th className="min-w-[105px] px-3.5 py-3.5 text-right text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.balance', 'Balance')}
                        </th>
                        <th className="min-w-[100px] px-3.5 py-3.5 text-right text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.refund', 'Refund')}
                        </th>
                        <th className="min-w-[110px] px-3.5 py-3.5 text-center text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.status', 'Status')}
                        </th>
                        <th className="min-w-[190px] px-3.5 py-3.5 text-center text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wider whitespace-nowrap">
                          {t('dischargeClearancesPage.finalBillsTable.action', 'Action')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {paginatedFinalBills.map((bill, idx) => {
                        const patientLabel =
                          cleanDisplayValue(bill.patient_name) ||
                          (isValidNumericId(bill.patient_id) ? `Patient #${bill.patient_id}` : '—');
                        const statusLabel = formatBillStatusLabel(bill.status, t);
                        const balance = bill.balance_amount ?? bill.balance ?? 0;
                        const discount = bill.discount_amount ?? bill.discount ?? 0;

                        return (
                          <tr
                            key={`${bill.id}-${bill.bill_number}-${idx}`}
                            className="hover:bg-blue-50/70 dark:hover:bg-neutral-800/70 transition-colors even:bg-neutral-50/50 dark:even:bg-neutral-800/30"
                          >
                            <td className="w-16 min-w-[64px] px-3 py-3.5 text-center text-xs font-bold text-neutral-400 dark:text-neutral-500 tabular-nums whitespace-nowrap">
                              {(finalBillsPage - 1) * finalBillsPageSize + idx + 1}
                            </td>
                            <td className="px-3.5 py-3.5 align-middle whitespace-nowrap">
                              <p
                                className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100 leading-snug whitespace-nowrap"
                                title={bill.bill_number}
                              >
                                {bill.bill_number || '—'}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1 text-[11px] leading-snug whitespace-nowrap text-neutral-500 dark:text-neutral-400">
                                <span className="font-semibold">
                                  {t('dischargeClearancesPage.finalBillsTable.on', 'On')}
                                </span>
                                <span className="font-medium text-neutral-700 dark:text-neutral-300">{formatDate(bill.created_at)}</span>
                              </div>
                            </td>
                            <td className="px-3.5 py-3.5 align-middle min-w-[150px]">
                              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 leading-snug">
                                {patientLabel}
                              </p>
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                              <FinalBillAmountCell amount={bill.gross_total} />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                              <FinalBillAmountCell amount={discount} />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                              <FinalBillAmountCell amount={bill.net_total} tone="net" />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                              <FinalBillAmountCell amount={bill.advance_adjusted} />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                              <FinalBillAmountCell amount={balance} tone="balance" />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-right whitespace-nowrap">
                              <FinalBillAmountCell amount={bill.refund_amount ?? 0} />
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${finalBillStatusClass(bill.status)} whitespace-nowrap`}
                              >
                                {statusLabel}
                              </span>
                            </td>
                            <td className="px-3.5 py-3.5 align-middle text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleViewFinalBillFromList(bill)}
                                  disabled={viewBillLoadingDischargeId === bill.discharge_id}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-semibold shadow-xs disabled:opacity-50 transition-colors"
                                >
                                  {viewBillLoadingDischargeId === bill.discharge_id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                  ) : (
                                    <Receipt className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span>{t('dischargeClearancesPage.finalBillsTable.viewBill', 'View Bill')}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleViewDischargeFromBill(bill)}
                                  disabled={viewDischargeLoadingId === bill.discharge_id}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-semibold disabled:opacity-50 transition-colors"
                                >
                                  {viewDischargeLoadingId === bill.discharge_id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                  ) : (
                                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span>{t('dischargeClearancesPage.finalBillsTable.viewDischarge', 'Discharge')}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {filteredFinalBills.length > finalBillsPageSize && (
                  <Pagination
                    page={finalBillsPage}
                    totalPages={Math.ceil(filteredFinalBills.length / finalBillsPageSize)}
                    totalItems={filteredFinalBills.length}
                    pageSize={finalBillsPageSize}
                    onPageChange={setFinalBillsPage}
                    onPageSizeChange={setFinalBillsPageSize}
                    pageSizeOptions={[10, 20, 50]}
                    alwaysShow={false}
                  />
                )}
              </div>
            )}
          </div>
        )}


      </div>

      {/* Right Drawer - Discharge Detail */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto">
          {drawerLoading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : discharge && clearance ? (
            <>
              <SheetHeader className="bg-neutral-50 dark:bg-neutral-800/70 border-b border-neutral-200 dark:border-neutral-800">
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-lg font-black text-neutral-900 dark:text-neutral-100 truncate">{discharge.discharge_number}</SheetTitle>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-800 dark:text-neutral-200 truncate max-w-[260px]">{resolveDischargePatientName(discharge as any)}</span>
                    <StatusBadge status={discharge.discharge_status} />
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 truncate">{resolveDischargeBedLine(discharge as any)} • {formatConditionLabel(discharge.condition_on_discharge, t)} {discharge.follow_up_date ? `• FU: ${formatDate(discharge.follow_up_date)}` : ''}</p>
                </div>
                <SheetCloseButton />
              </SheetHeader>

              <div className="space-y-6 py-6">
                {/* Patient Information */}
                <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 p-4">
                  <h3 className="font-bold text-neutral-900 dark:text-neutral-100 mb-3 flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center"><CheckCheck className="w-4 h-4" /></span>
                    {t('dischargeClearancesPage.drawer.patientAdmissionTitle', 'Patient & Admission')}
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 dark:text-neutral-400 shrink-0">{t('dischargeClearancesPage.drawer.patientLabel', 'Patient:')}</span>
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100 text-right truncate max-w-[65%]">{resolveDischargePatientName(discharge as any) || '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 dark:text-neutral-400 shrink-0">{t('dischargeClearancesPage.drawer.appointmentLabel', 'Appointment:')}</span>
                      <span className="font-mono font-semibold text-blue-700 dark:text-blue-400 text-right">{`APT-${discharge.appointment_id}`}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 dark:text-neutral-400 shrink-0">{t('dischargeClearancesPage.drawer.doctorLabel', 'Doctor:')}</span>
                      <span className="font-medium text-neutral-900 dark:text-neutral-100 text-right truncate max-w-[65%]">{resolveDischargeDoctorName(discharge as any)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 dark:text-neutral-400 shrink-0">{t('dischargeClearancesPage.drawer.bedLabel', 'Bed:')}</span>
                      <span className="font-medium text-neutral-900 dark:text-neutral-100 text-right truncate max-w-[65%] text-xs">{resolveDischargeBedLine(discharge as any) || '—'}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 dark:text-neutral-400 shrink-0">{t('dischargeClearancesPage.drawer.admissionLabel', 'Admission:')}</span>
                      <span className="font-medium text-neutral-900 dark:text-neutral-100">{formatDate(discharge.admission_date)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 dark:text-neutral-400 shrink-0">{t('dischargeClearancesPage.drawer.dischargeLabel', 'Discharge:')}</span>
                      <span className="font-medium text-neutral-900 dark:text-neutral-100">{formatDate(discharge.discharge_date)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-500 dark:text-neutral-400 shrink-0">{t('dischargeClearancesPage.drawer.followUpLabel', 'Follow-up:')}</span>
                      <span className="font-medium text-neutral-900 dark:text-neutral-100">{discharge.follow_up_date ? formatDate(discharge.follow_up_date) : '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Clinical Information */}
                <div className="bg-neutral-50 dark:bg-neutral-800 rounded-lg p-4">
                  <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 mb-3">
                    {t('dischargeClearancesPage.drawer.clinicalInfoTitle', 'Clinical Information')}
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div>
                      <p className="text-neutral-600 dark:text-neutral-400 mb-1">{t('dischargeClearancesPage.drawer.diagnosisAdmission', 'Diagnosis at Admission')}</p>
                      <p className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900 p-2 rounded">
                        {discharge.diagnosis_at_admission}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 dark:text-neutral-400 mb-1">{t('dischargeClearancesPage.drawer.diagnosisDischarge', 'Diagnosis at Discharge')}</p>
                      <p className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900 p-2 rounded">
                        {discharge.diagnosis_at_discharge}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 dark:text-neutral-400 mb-1">{t('dischargeClearancesPage.drawer.treatmentSummary', 'Treatment Summary')}</p>
                      <p className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900 p-2 rounded">
                        {discharge.treatment_summary}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 dark:text-neutral-400 mb-1">{t('dischargeClearancesPage.drawer.conditionDischarge', 'Condition on Discharge')}</p>
                      <p className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900 p-2 rounded">
                        {discharge.condition_on_discharge}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 dark:text-neutral-400 mb-1">{t('dischargeClearancesPage.drawer.postMedications', 'Post Medications')}</p>
                      <p className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900 p-2 rounded">
                        {discharge.post_medications}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-600 dark:text-neutral-400 mb-1">{t('dischargeClearancesPage.drawer.homeCareInstructions', 'Home Care Instructions')}</p>
                      <p className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900 p-2 rounded">
                        {discharge.home_care_instructions}
                      </p>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.followUpDateLabel', 'Follow-up Date:')}</span>
                      <span className="font-medium text-neutral-900 dark:text-neutral-100">
                        {formatDate(discharge.follow_up_date)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Discharge Overview from GET /discharge/{id} */}
                <div className="bg-neutral-50 dark:bg-neutral-800 rounded-lg p-4 border border-neutral-100 dark:border-neutral-800">
                  <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 mb-3 flex items-center gap-2">
                    <BadgeCheck className="w-4 h-4 text-blue-600" /> {t('dischargeClearancesPage.drawer.dischargeOverviewTitle', 'Discharge Overview')}
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.dischargeNoLabel', 'Discharge No:')}</span>
                      <span className="font-mono font-medium text-neutral-900 dark:text-neutral-100 truncate">{discharge.discharge_number}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.statusLabel', 'Status:')}</span>
                      <StatusBadge status={discharge.discharge_status} />
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.gatePassLabel', 'Gate Pass:')}</span>
                      <span className="font-mono font-medium text-neutral-900 dark:text-neutral-100">{discharge.gate_pass_number || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.createdLabel', 'Created:')}</span>
                      <span className="font-medium text-neutral-900 dark:text-neutral-100">{formatDateTime(discharge.created_at)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.updatedLabel', 'Updated:')}</span>
                      <span className="font-medium text-neutral-900 dark:text-neutral-100">{formatDateTime(discharge.updated_at)}</span>
                    </div>
                    <div>
                      <p className="text-neutral-600 dark:text-neutral-400 mb-1">{t('dischargeClearancesPage.drawer.dischargeNotesTitle', 'Discharge Notes')}</p>
                      <p className="text-neutral-900 dark:text-neutral-100 bg-white dark:bg-neutral-900 p-2 rounded border border-neutral-100 dark:border-neutral-800 min-h-[36px]">{discharge.discharge_notes || '—'}</p>
                    </div>
                    {(discharge.pharmacy_notes || discharge.billing_notes || discharge.payment_notes) && (
                      <div className="pt-2 space-y-1">
                        {discharge.pharmacy_notes && <div className="text-xs"><span className="font-semibold text-neutral-700 dark:text-neutral-300">Pharmacy:</span> <span className="text-neutral-600 dark:text-neutral-400">{discharge.pharmacy_notes}</span></div>}
                        {discharge.billing_notes && <div className="text-xs"><span className="font-semibold text-neutral-700 dark:text-neutral-300">Billing:</span> <span className="text-neutral-600 dark:text-neutral-400">{discharge.billing_notes}</span></div>}
                        {discharge.payment_notes && <div className="text-xs"><span className="font-semibold text-neutral-700 dark:text-neutral-300">Payment:</span> <span className="text-neutral-600 dark:text-neutral-400">{discharge.payment_notes}</span></div>}
                      </div>
                    )}
                  </div>
                </div>

                {/* Clearance Workflow */}
                <ClearanceWorkflow
                  clearance={clearance}
                  nextAction={dischargeNextAction}
                  currentStepId={workflowStepId}
                  billingSubStep={billingSubStep}
                  footerAction={
                    dischargeNextAction ? (
                      <DischargeWorkflowFooter
                        nextAction={dischargeNextAction}
                        pendingAction={pendingAction}
                        gatePass={gatePass}
                        onClearPharmacy={() => setClearPharmacyDlgOpen(true)}
                        onGenerateBill={openGenerateBillDialog}
                        onClearBilling={() => setClearBillingDlgOpen(true)}
                        onClearPayment={() => setClearPaymentDlgOpen(true)}
                        onApproveDischarge={() => setApproveDlgOpen(true)}
                        onDownloadGatePass={handleDownloadGatePass}
                        onPrintGatePass={handlePrintGatePass}
                      />
                    ) : null
                  }
                />

                {/* Final Bill */}
                {finalBill && (
                  <div className="bg-neutral-50 dark:bg-neutral-800 rounded-lg p-4">
                    <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 mb-3">
                      {t('dischargeClearancesPage.drawer.finalBillTitle', 'Final Bill')}
                    </h3>
                    {dischargeNextAction === 'generate_final_bill' && (
                      <p className="text-xs text-amber-800 bg-amber-50 dark:bg-amber-900/30 border border-amber-100 rounded px-2 py-1.5 mb-3">
                        {t('dischargeClearancesPage.drawer.requiredBeforeBilling', 'Required before billing clearance.')}
                      </p>
                    )}
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.billNumberLabel', 'Bill Number:')}</span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {finalBill.bill_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.grossTotalLabel', 'Gross Total:')}</span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {formatCurrency(finalBill.gross_total)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.discountLabel', 'Discount:')}</span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {formatCurrency(
                            finalBill.discount_amount ?? finalBill.discount
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.netTotalLabel', 'Net Total:')}</span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {formatCurrency(finalBill.net_total)}
                        </span>
                      </div>
                      <div className="border-t border-neutral-300 pt-2">
                        <div className="flex justify-between">
                          <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.balanceAmountLabel', 'Balance Amount:')}</span>
                          <span className="font-bold text-neutral-900 dark:text-neutral-100">
                            {formatCurrency(finalBill.balance_amount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Gate Pass */}
                {showGatePassCard && gatePass && (
                  <div className="border-2 border-green-500 rounded-lg p-4 bg-green-50">
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">{t('dischargeClearancesPage.drawer.gatePassTitle', 'Gate Pass')}</h3>
                    </div>
                    <div className="space-y-2 text-sm bg-white dark:bg-neutral-900 p-3 rounded">
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.gatePassNoLabel', 'Gate Pass #:')}</span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {gatePass.gate_pass_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.patientCardLabel', 'Patient:')}</span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {gatePass.patient_name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.wardLabel', 'Ward:')}</span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {gatePass.ward_name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.bedCardLabel', 'Bed:')}</span>
                        <span className="font-medium text-neutral-900 dark:text-neutral-100">
                          {gatePass.bed_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.drawer.paymentStatusLabel', 'Payment Status:')}</span>
                        <span className="font-medium text-green-600">
                          {gatePass.payment_status}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Initiate Discharge - Right Drawer like other pages */}
      <Sheet open={initiateDischargeDlgOpen} onOpenChange={(open) => {
        setInitiateDischargeDlgOpen(open);
        if (!open) setInitiateFormErrors({});
        else fetchInitiateMeta();
      }}>
        <SheetContent className="w-full sm:max-w-lg lg:max-w-xl flex flex-col p-0">
          <SheetHeader>
            <div>
              <SheetTitle>{t('dischargeClearancesPage.dialogs.initiateTitle', 'Initiate Discharge')}</SheetTitle>
              <SheetDescription>{t('dischargeClearancesPage.dialogs.initiateDesc', 'Create a new discharge record for a patient')}</SheetDescription>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.patientName', 'Patient Name')} <span className="text-red-500">*</span>
              </label>
              <select
                value={initiateForm.patient_id > 0 ? String(initiateForm.patient_id) : ''}
                onChange={(e) => {
                  const nextId = e.target.value;
                  if (!nextId) {
                    setSelectedAppointmentDisplay('');
                    setSelectedBedDetail(null);
                    setInitiateForm((p) => ({ ...p, patient_id: 0, appointment_id: 0, bed_id: 0 }));
                    if (initiateFormErrors.patient_id) {
                      setInitiateFormErrors((p) => {
                        const n = { ...p };
                        delete n.patient_id;
                        return n;
                      });
                    }
                    return;
                  }
                  const patient = admittedPatients.find((p: any) => String(p.id) === nextId);
                  if (patient) void handleInitiatePatientSelect(patient);
                }}
                onFocus={() => {
                  if (initiatePatients.length === 0) fetchInitiateMeta();
                }}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white dark:bg-neutral-900 cursor-pointer ${initiateFormErrors.patient_id ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
              >
                <option value="">
                  {admittedPatients.length === 0
                    ? (initiatePatients.length === 0
                      ? t('dischargeClearancesPage.loading.patients', 'Loading patients...')
                      : t('dischargeClearancesPage.dialogs.noAdmittedPatients', 'No admitted patients found'))
                    : t('dischargeClearancesPage.dialogs.selectPatient', 'Select patient')}
                </option>
                {admittedPatients.map((p: any) => (
                  <option key={p.id} value={String(p.id)}>
                    {formatInitiatePatientOptionLabel(p)}
                  </option>
                ))}
              </select>
              {admittedPatients.length === 0 && initiatePatients.length > 0 && bedFloors.length > 0 && (
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5">
                  {t('dischargeClearancesPage.dialogs.admittedHint1', 'Only patients currently admitted (occupying a bed) are listed.')}
                  {' '}
                  {t('dischargeClearancesPage.dialogs.admittedHint2', 'Assign patient to bed first.')}
                </p>
              )}
              {initiateFormErrors.patient_id && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.patient_id}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  {t('dischargeClearancesPage.dialogs.appointment', 'Appointment')} <span className="text-red-500">*</span> <span className="text-[11px] text-neutral-400 dark:text-neutral-400 font-normal">{t('dischargeClearancesPage.dialogs.autoFilled', '(auto-filled)')}</span>
                </label>
                <div className={`w-full px-3 py-2 border rounded-lg text-sm min-h-[38px] flex items-center ${initiateFormErrors.appointment_id ? 'border-red-500 bg-red-50 dark:bg-red-900/30/30' : selectedAppointmentDisplay ? 'border-blue-200 bg-blue-50 dark:bg-blue-900/30/40 text-blue-900 dark:text-blue-100' : 'border-neutral-300 bg-neutral-50 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-400'}`}>
                  <span className={`truncate font-mono font-semibold ${selectedAppointmentDisplay ? 'text-blue-900 dark:text-blue-100' : ''}`}>{selectedAppointmentDisplay || t('dischargeClearancesPage.dialogs.selectPatientFirst', '— Select patient first')}</span>
                </div>
                {initiateFormErrors.appointment_id && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.appointment_id}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  {t('dischargeClearancesPage.dialogs.bedDetails', 'Bed Details')} <span className="text-red-500">*</span> <span className="text-[11px] text-neutral-400 dark:text-neutral-400 font-normal">{t('dischargeClearancesPage.dialogs.autoFilled', '(auto-filled)')}</span>
                </label>
                <div className={`w-full px-3 py-2 border rounded-lg text-sm min-h-[38px] flex flex-col justify-center ${initiateFormErrors.bed_id ? 'border-red-500 bg-red-50 dark:bg-red-900/30/30' : selectedBedDetail ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-900/30/40' : 'border-neutral-300 bg-neutral-50 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-400'}`}>
                  {selectedBedDetail ? (
                    <div className="space-y-0.5">
                      <div className="font-bold text-emerald-900 truncate text-xs">{selectedBedDetail.floor}</div>
                      <div className="font-medium text-neutral-800 dark:text-neutral-200 truncate text-xs">{selectedBedDetail.room}</div>
                      <div className="font-mono font-semibold text-blue-700 dark:text-blue-400 truncate text-xs">{selectedBedDetail.bed} • ID: {initiateForm.bed_id}</div>
                    </div>
                  ) : (
                    <span className="text-sm text-neutral-400 dark:text-neutral-400">{t('dischargeClearancesPage.dialogs.selectPatientAutoFill', '— Select patient to auto-fill')}</span>
                  )}
                </div>
                {initiateFormErrors.bed_id && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.bed_id}</p>}
                {!selectedBedDetail && initiateForm.bed_id > 0 && <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">Bed ID: {initiateForm.bed_id}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.diagnosisAtDischarge', 'Diagnosis at Discharge')} <span className="text-red-500">*</span>
              </label>
              <textarea
                value={initiateForm.diagnosis_at_discharge}
                onChange={(e) => {
                  setInitiateForm({ ...initiateForm, diagnosis_at_discharge: e.target.value });
                  if (initiateFormErrors.diagnosis_at_discharge) setInitiateFormErrors((p) => { const n = { ...p }; delete n.diagnosis_at_discharge; return n; });
                }}
                rows={2}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.diagnosis_at_discharge ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                placeholder={t('dischargeClearancesPage.dialogs.enterDiagnosis', 'Enter diagnosis at discharge')}
              />
              {initiateFormErrors.diagnosis_at_discharge && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.diagnosis_at_discharge}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.treatmentSummary', 'Treatment Summary')} <span className="text-red-500">*</span>
              </label>
              <textarea
                value={initiateForm.treatment_summary}
                onChange={(e) => {
                  setInitiateForm({ ...initiateForm, treatment_summary: e.target.value });
                  if (initiateFormErrors.treatment_summary) setInitiateFormErrors((p) => { const n = { ...p }; delete n.treatment_summary; return n; });
                }}
                rows={2}
                className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.treatment_summary ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                placeholder={t('dischargeClearancesPage.dialogs.briefSummary', 'Brief treatment summary')}
              />
              {initiateFormErrors.treatment_summary && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.treatment_summary}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  {t('dischargeClearancesPage.dialogs.conditionOnDischarge', 'Condition on Discharge')} <span className="text-red-500">*</span>
                </label>
                <select
                  value={initiateForm.condition_on_discharge}
                  onChange={(e) => {
                    setInitiateForm({ ...initiateForm, condition_on_discharge: e.target.value as any });
                    if (initiateFormErrors.condition_on_discharge) setInitiateFormErrors((p) => { const n = { ...p }; delete n.condition_on_discharge; return n; });
                  }}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.condition_on_discharge ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                >
                  <option value="Stable">{t('dischargeClearancesPage.conditions.stable', 'Stable')}</option>
                  <option value="Improved">{t('dischargeClearancesPage.conditions.improved', 'Improved')}</option>
                  <option value="Recovered">{t('dischargeClearancesPage.conditions.recovered', 'Recovered')}</option>
                  <option value="Critical">{t('dischargeClearancesPage.conditions.critical', 'Critical')}</option>
                  <option value="Referred">{t('dischargeClearancesPage.conditions.referred', 'Referred')}</option>
                </select>
                {initiateFormErrors.condition_on_discharge && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.condition_on_discharge}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  {t('dischargeClearancesPage.dialogs.followUpDate', 'Follow-up Date')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={initiateForm.follow_up_date}
                  onChange={(e) => {
                    setInitiateForm({ ...initiateForm, follow_up_date: e.target.value });
                    if (initiateFormErrors.follow_up_date) setInitiateFormErrors((p) => { const n = { ...p }; delete n.follow_up_date; return n; });
                  }}
                  className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm ${initiateFormErrors.follow_up_date ? 'border-red-500 focus:ring-red-500' : 'border-neutral-300'}`}
                />
                {initiateFormErrors.follow_up_date && <p className="text-xs text-red-600 mt-1">{initiateFormErrors.follow_up_date}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.postMedications', 'Post Medications')}
              </label>
              <textarea
                value={initiateForm.post_medications}
                onChange={(e) => setInitiateForm({ ...initiateForm, post_medications: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                placeholder={t('dischargeClearancesPage.dialogs.listPostMedications', 'List post-discharge medications')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.homeCareInstructions', 'Home Care Instructions')}
              </label>
              <textarea
                value={initiateForm.home_care_instructions}
                onChange={(e) => setInitiateForm({ ...initiateForm, home_care_instructions: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                placeholder={t('dischargeClearancesPage.dialogs.instructionsHomeCare', 'Instructions for home care')}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.dischargeNotes', 'Discharge Notes')}
              </label>
              <textarea
                value={initiateForm.discharge_notes}
                onChange={(e) => setInitiateForm({ ...initiateForm, discharge_notes: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                placeholder={t('dischargeClearancesPage.dialogs.additionalNotes', 'Additional discharge notes')}
              />
            </div>
          </SheetBody>
          <SheetFooter>
            <button
              onClick={() => {
                setInitiateDischargeDlgOpen(false);
                setInitiateFormErrors({});
              }}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors font-medium text-sm w-full sm:w-auto"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleInitiateDischarge}
              disabled={pendingAction === 'initiate'}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 flex items-center justify-center gap-2 text-sm w-full sm:w-auto"
            >
              {pendingAction === 'initiate' && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('dischargeClearancesPage.dialogs.initiateSubmit', 'Initiate Discharge')}
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Clear Pharmacy Dialog */}
      <Dialog open={clearPharmacyDlgOpen} onOpenChange={setClearPharmacyDlgOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.confirmPharmacyClearance', 'Confirm Pharmacy Clearance')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.pharmacyVerifyDesc', 'Pharmacist verifies returned/unbilled medications')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.notesLabel', 'Notes')}
              </label>
              <textarea
                value={pharmacyNotes}
                onChange={(e) => setPharmacyNotes(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('dischargeClearancesPage.dialogs.addClearanceNotes', 'Add clearance notes...')}
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearPharmacyDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleClearPharmacy}
              disabled={pendingAction === 'pharmacy'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'pharmacy' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.clearPharmacy', 'Clear Pharmacy')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Generate Final Bill Dialog */}
      <Dialog
        open={generateBillDlgOpen}
        onOpenChange={(open) => {
          setGenerateBillDlgOpen(open);
          if (!open) {
            setGenerateBillBedDetail(null);
            setGenerateBillBedLoading(false);
          }
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.generateFinalBillTitle', 'Generate Final Bill')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.generateFinalBillDesc', 'Create and process the final patient bill')}
            </DialogDescription>
          </DialogHeader>

          {discharge && (
            <div className="rounded-lg border border-blue-100 dark:border-blue-900/50 bg-blue-50 dark:bg-blue-900/30 px-3 py-2 text-xs text-blue-900 dark:text-blue-100">
              <p>
                <span className="font-semibold">{t('dischargeClearancesPage.dialogs.patient', 'Patient')}:</span>{' '}
                {resolveDischargePatientName(discharge as ActiveDischarge & Record<string, unknown>)}
              </p>
              <p className="mt-1">
                <span className="font-semibold">{t('dischargeClearancesPage.dialogs.dischargeRef', 'Discharge')}:</span>{' '}
                {discharge.discharge_number}
                <span className="text-blue-700 dark:text-blue-400/80"> · {t('dischargeClearancesPage.dialogs.idLabel', 'ID')} {discharge.id}</span>
              </p>
            </div>
          )}

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.admissionBed', 'Admission bed')}{' '}
                <span className="text-red-500">*</span>
              </label>
              {generateBillBedLoading ? (
                <div className="flex items-center gap-2 px-3 py-3 border border-neutral-200 dark:border-neutral-800 rounded-lg bg-neutral-50 dark:bg-neutral-800 text-sm text-neutral-600 dark:text-neutral-400">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  {t('dischargeClearancesPage.dialogs.loadingBed', 'Fetching bed from discharge & appointment…')}
                </div>
              ) : generateBillBedDetail && isValidNumericId(generateBillBedDetail.bedId) ? (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-900/30 px-3 py-2.5 space-y-1.5">
                  <p className="text-xs font-mono font-bold text-emerald-800 dark:text-emerald-400">
                    {t('dischargeClearancesPage.dialogs.bedId', 'Bed ID')}: {generateBillBedDetail.bedId}
                  </p>
                  {generateBillBedDetail.floor && (
                    <p className="text-[11px] text-neutral-700 dark:text-neutral-300">
                      <span className="font-semibold text-neutral-500 dark:text-neutral-500">{t('dischargeClearancesPage.table.bed', 'Bed')} · {t('dischargeClearancesPage.table.floor', 'Floor')}:</span>{' '}
                      {generateBillBedDetail.floor}
                    </p>
                  )}
                  {generateBillBedDetail.room && (
                    <p className="text-[11px] text-neutral-700 dark:text-neutral-300">
                      <span className="font-semibold text-neutral-500 dark:text-neutral-500">{t('dischargeClearancesPage.table.room', 'Room')}:</span> {generateBillBedDetail.room}
                    </p>
                  )}
                  {generateBillBedDetail.bed && (
                    <p className="text-[11px] text-neutral-800 dark:text-neutral-200 font-medium">{generateBillBedDetail.bed}</p>
                  )}
                  {generateBillBedDetail.detail && (
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-500 leading-snug">{generateBillBedDetail.detail}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
                    {t(
                      'dischargeClearancesPage.dialogs.bedNotFound',
                      'Could not auto-detect bed. Enter Bed ID from admission (Swagger bed_id).',
                    )}
                  </p>
                  <input
                    type="number"
                    min={1}
                    value={billForm.bed_id || ''}
                    onChange={(e) =>
                      setBillForm({
                        ...billForm,
                        bed_id: Number(e.target.value.replace(/\s/g, '')) || 0,
                      })
                    }
                    placeholder={t('dischargeClearancesPage.dialogs.bedIdPlaceholder', 'e.g. 11')}
                    className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.discountAmount', 'Discount Amount')}
              </label>
              <input
                type="number"
                value={billForm.discount_amount}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    discount_amount: Number(e.target.value),
                  })
                }
                min={0}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.additionalDoctorVisits', 'Additional Doctor Visits')}
              </label>
              <input
                type="number"
                value={billForm.additional_doctor_visits}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    additional_doctor_visits: Number(e.target.value),
                  })
                }
                min={0}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.gstRate', 'GST Rate (%)')}
              </label>
              <input
                type="number"
                value={billForm.gst_rate}
                min={0}
                max={28}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    gst_rate: Math.min(28, Math.max(0, Number(e.target.value) || 0)),
                  })
                }
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-[11px] text-neutral-500 dark:text-neutral-500 mt-1">
                {t('dischargeClearancesPage.dialogs.gstRateHint', 'Allowed range: 0–28% (sent as gst_rate to API)')}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="priorOpd"
                checked={billForm.include_prior_opd_balance}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    include_prior_opd_balance: e.target.checked,
                  })
                }
                className="w-4 h-4 rounded border-neutral-300"
              />
              <label htmlFor="priorOpd" className="text-sm text-neutral-700 dark:text-neutral-300">
                {t('dischargeClearancesPage.dialogs.includePriorOpd', 'Include Prior OPD Balance')}
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                {t('dischargeClearancesPage.dialogs.procedureCharges', 'Procedure Charges')}
              </label>
              <div className="space-y-2">
                {billForm.procedure_charges.map((charge, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      type="text"
                      value={charge.description}
                      onChange={(e) => {
                        const updated = [...billForm.procedure_charges];
                        updated[idx].description = e.target.value;
                        setBillForm({
                          ...billForm,
                          procedure_charges: updated,
                        });
                      }}
                      placeholder={t('dischargeClearancesPage.dialogs.chargeDescription', 'Description')}
                      className="flex-1 px-2 py-1 border border-neutral-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="number"
                      value={charge.amount}
                      onChange={(e) => {
                        const updated = [...billForm.procedure_charges];
                        updated[idx].amount = Number(e.target.value);
                        setBillForm({
                          ...billForm,
                          procedure_charges: updated,
                        });
                      }}
                      placeholder={t('dischargeClearancesPage.dialogs.chargeAmount', 'Amount')}
                      className="w-20 px-2 py-1 border border-neutral-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      onClick={() => {
                        const updated = billForm.procedure_charges.filter(
                          (_, i) => i !== idx
                        );
                        setBillForm({
                          ...billForm,
                          procedure_charges: updated,
                        });
                      }}
                      className="px-2 py-1 text-red-600 hover:bg-red-50 dark:hover:bg-neutral-800 rounded text-sm"
                    >
                      {t('dischargeClearancesPage.dialogs.removeCharge', 'Remove')}
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={() =>
                  setBillForm({
                    ...billForm,
                    procedure_charges: [
                      ...billForm.procedure_charges,
                      { id: undefined, description: '', amount: 0 },
                    ],
                  })
                }
                className="mt-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 font-medium"
              >
                {t('dischargeClearancesPage.dialogs.addProcedureCharge', '+ Add Procedure Charge')}
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.notesLabel', 'Notes')}
              </label>
              <textarea
                value={billForm.notes}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    notes: e.target.value,
                  })
                }
                rows={2}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setGenerateBillDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleGenerateBill}
              disabled={pendingAction === 'bill'}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'bill' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.generateBillSubmit', 'Generate Bill')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Clear Billing Dialog */}
      <Dialog
        open={clearBillingDlgOpen}
        onOpenChange={setClearBillingDlgOpen}
      >
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.confirmBillingClearance', 'Confirm Billing Clearance')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.billingVerifyDesc', 'Verify billing details and confirm clearance')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.billingNotes', 'Billing Notes')}
              </label>
              <textarea
                value={billingNotes}
                onChange={(e) => setBillingNotes(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('dischargeClearancesPage.dialogs.addClearanceNotes', 'Add clearance notes...')}
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearBillingDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleClearBilling}
              disabled={pendingAction === 'billing'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'billing' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.clearBilling', 'Clear Billing')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Clear Payment Dialog */}
      <Dialog
        open={clearPaymentDlgOpen}
        onOpenChange={setClearPaymentDlgOpen}
      >
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.confirmPaymentClearance', 'Confirm Payment Clearance')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.paymentVerifyDesc', 'Record payment details and confirm clearance')}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.paymentMethod', 'Payment Method')}
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as any)
                }
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="cash">{t('dischargeClearancesPage.paymentMethods.cash', 'Cash')}</option>
                <option value="card">{t('dischargeClearancesPage.paymentMethods.card', 'Card')}</option>
                <option value="upi">{t('dischargeClearancesPage.paymentMethods.upi', 'UPI')}</option>
                <option value="bank_transfer">{t('dischargeClearancesPage.paymentMethods.bankTransfer', 'Bank Transfer')}</option>
                <option value="other">{t('dischargeClearancesPage.paymentMethods.other', 'Other')}</option>
              </select>
            </div>

            {paymentMethod !== 'cash' && (
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  {t('dischargeClearancesPage.dialogs.transactionRef', 'Transaction Reference *')}
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder={t('dischargeClearancesPage.dialogs.enterTransactionId', 'Enter transaction ID/reference')}
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dischargeClearancesPage.dialogs.notesLabel', 'Notes')}
              </label>
              <textarea
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('dischargeClearancesPage.dialogs.addPaymentNotes', 'Add payment notes...')}
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearPaymentDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleClearPayment}
              disabled={pendingAction === 'payment'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'payment' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.clearPayment', 'Clear Payment')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approve Discharge Dialog */}
      <Dialog open={approveDlgOpen} onOpenChange={setApproveDlgOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.approveDischargeTitle', 'Approve Final Discharge')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.approveDischargeDesc', 'All required clearances are complete. Approving this discharge will mark the patient as discharged and generate the gate pass.')}
            </DialogDescription>
          </DialogHeader>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-yellow-800">
                {t('dischargeClearancesPage.dialogs.approveDischargeWarn', 'Once approved, this discharge will be finalized according to the hospital workflow.')}
              </p>
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setApproveDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors font-medium"
            >
              {t('dischargeClearancesPage.dialogs.cancel', 'Cancel')}
            </button>
            <button
              onClick={handleApproveDischarge}
              disabled={pendingAction === 'approve'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'approve' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t('dischargeClearancesPage.dialogs.approveDischarge', 'Approve Discharge')}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* View Final Bill Dialog */}
      <Dialog
        open={viewBillDlgOpen}
        onOpenChange={(open) => {
          setViewBillDlgOpen(open);
          if (!open) {
            setViewedFinalBill(null);
            setViewBillPatientLabel('');
          }
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('dischargeClearancesPage.dialogs.finalBillDetailsTitle', 'Final Bill Details')}</DialogTitle>
            <DialogDescription>
              {t('dischargeClearancesPage.dialogs.finalBillDetailsDesc', 'IPD final bill with charge breakdown for this discharge.')}
            </DialogDescription>
          </DialogHeader>
          {viewBillLoading ? (
            <div className="py-12 flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <p className="text-sm text-neutral-600 dark:text-neutral-400">{t('dischargeClearancesPage.loading.bill', 'Loading bill…')}</p>
            </div>
          ) : viewedFinalBill ? (
            <FinalBillDetailView bill={viewedFinalBill} patientLabel={viewBillPatientLabel} />
          ) : (
            <p className="text-sm text-neutral-500 dark:text-neutral-400 py-4">{t('dischargeClearancesPage.dialogs.noBillData', 'No bill data available.')}</p>
          )}
          <div className="flex justify-end mt-4 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              onClick={() => setViewBillDlgOpen(false)}
              className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors font-medium text-sm"
            >
              {t('dischargeClearancesPage.dialogs.close', 'Close')}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </ResponsiveLayout>
  );
};

export { DischargeClearancesPage };
export default DischargeClearancesPage;
