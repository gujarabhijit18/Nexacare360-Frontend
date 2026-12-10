import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Search, X, Edit2, Trash2, Pill, ClipboardList, Send, Loader2, Download, Check, ChevronDown } from 'lucide-react';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ViewActionButton } from '@/components/ui/view-action-button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { GlassCard } from '@/components/cards/GlassCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AISmartTable } from '@/components/ai/AISmartTable';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import {
  DetailViewBody,
  DetailViewField,
  DetailViewGrid,
} from '@/components/ui/detail-view';
import { Pagination } from '@/components/ui/Pagination';
import { Badge } from '@/components/ui/badge';
import { ExpandableText } from '@/components/ui/expandable-text';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useApp } from '@/context/AppContext';
import { demoPatients } from '@/data/patients';
import { demoDoctors } from '@/data/doctors';
import {
  createPrescriptionApi,
  listPrescriptionsApi,
  listPatientsApi,
  getPatientByIdApi,
  listDoctorsApi,
  listAppointmentsApi,
  listMedicinesApi,
  getPrescriptionByIdApi,
  deletePrescriptionApi,
  updatePrescriptionApi,
  updateAppointmentApi,
  downloadPrescriptionApi,
  clearApiCache,
} from '../api/api';
import { mapApiAppointmentToFrontend } from '@/data/appointments';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import {
  isBrowserOffline,
  isNetworkFailureError,
  subscribeNetworkStatus,
} from '@/utils/networkConnectivity';
import {
  createTempPrescriptionId,
  isTempPrescriptionId,
  saveOfflinePatients,
  readOfflinePatients,
  saveOfflineAppointments,
  readOfflineAppointments,
  saveOfflineDoctors,
  readOfflineDoctors,
  saveOfflineMedicines,
  readOfflineMedicines,
  saveOfflinePrescriptions,
  replaceOfflinePrescriptions,
  readOfflinePrescriptions,
  deleteOfflinePrescription,
  readScopeSyncQueue,
  enqueueOfflineMutation,
  drainOfflineSyncQueue,
  subscribeOfflineSyncResult,
} from '@/offline';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';


interface PrescriptionItemSummary {
  name: string;
  dosage: string;
  duration: string;
  frequency?: string;
}

interface Prescription {
  id: string;
  rawId?: number | string;
  patientName: string;
  doctorName?: string;
  medicine: string;
  dosage: string;
  duration: string;
  notes: string;
  date: string;
  status: string;
  itemsList?: PrescriptionItemSummary[];
}

const formatPrescriptionStatus = (rawStatus?: string | null): string => {
  if (!rawStatus) return 'Pending';
  const clean = String(rawStatus).trim();
  if (!clean) return 'Pending';

  const lower = clean.toLowerCase();
  if (lower === 'pending_sync' || lower === 'pending sync') return 'Pending Sync';
  if (lower === 'sync_failed' || lower === 'sync failed') return 'Sync Failed';
  if (lower === 'sent to pharmacy' || lower === 'sent_to_pharmacy') return 'Sent to Pharmacy';
  if (lower === 'completed') return 'Completed';
  if (lower === 'pending') return 'Pending';
  if (lower === 'dispensed') return 'Dispensed';
  if (lower === 'approved') return 'Approved';
  if (lower === 'active') return 'Active';
  if (lower === 'cancelled' || lower === 'canceled') return 'Cancelled';
  if (lower === 'prescribed') return 'Prescribed';
  if (lower === 'draft') return 'Draft';
  if (lower === 'sent') return 'Sent to Pharmacy';

  return clean
    .replace(/[_\s]+/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

const getPrescriptionStatusBadgeVariant = (statusStr: string): 'success' | 'warning' | 'destructive' | 'default' => {
  const s = (statusStr || '').toLowerCase();
  if (s.includes('sync failed') || s.includes('fail')) {
    return 'destructive';
  }
  if (s.includes('pending sync')) {
    return 'warning';
  }
  if (s.includes('complete') || s.includes('dispensed') || s.includes('sent') || s.includes('approved') || s === 'active') {
    return 'success';
  }
  if (s.includes('cancel') || s.includes('reject') || s.includes('expired') || s.includes('void')) {
    return 'destructive';
  }
  if (s.includes('pending') || s.includes('draft') || s.includes('progress')) {
    return 'warning';
  }
  return 'default';
};

const isPrescriptionCompleted = (status?: string) =>
  formatPrescriptionStatus(status).toLowerCase() === 'completed';

interface AddedMedicine {
  medicine_id: number;
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration_days: number;
  quantity: number;
  batch_number?: string;
  instructions: string;
  meal_timing?: string;
  time_of_day?: string;
}

interface EditMedicineItem {
  id?: number | string;
  medicine_id: number | string;
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration_days: number | string;
  quantity: number | string;
  batch_number?: string;
  instructions: string;
  meal_timing?: string;
  time_of_day?: string;
}

const FREQUENCY_OPTIONS = [
  '1-0-0',
  '0-1-0',
  '0-0-1',
  '1-1-0',
  '1-0-1',
  '0-1-1',
  '1-1-1',
  '1-1-1-1',
] as const;

const isValidFrequencyFormat = (val: string) =>
  /^\d+-\d+-\d+(-\d+)?$/.test(val.trim());

const TIME_OF_DAY_OPTIONS = ['Morning', 'Afternoon', 'Evening', 'Night'] as const;

const parseTimeOfDayList = (raw?: string): string[] => {
  if (!raw) return [];
  const tokens = raw
    .split(/[,&]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const canonical: string[] = [];
  for (const opt of TIME_OF_DAY_OPTIONS) {
    if (tokens.some((t) => t.toLowerCase() === opt.toLowerCase())) {
      canonical.push(opt);
    }
  }
  for (const t of tokens) {
    if (!canonical.some((c) => c.toLowerCase() === t.toLowerCase())) {
      canonical.push(t);
    }
  }
  return canonical;
};

function TimeOfDayMultiSelect({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (val: string) => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = useMemo(() => parseTimeOfDayList(value), [value]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const toggleOption = (opt: string) => {
    const exists = selected.some((s) => s.toLowerCase() === opt.toLowerCase());
    const nextRaw = exists
      ? selected.filter((s) => s.toLowerCase() !== opt.toLowerCase())
      : [...selected, opt];
    const ordered = [
      ...TIME_OF_DAY_OPTIONS.filter((o) => nextRaw.some((r) => r.toLowerCase() === o.toLowerCase())),
      ...nextRaw.filter((r) => !TIME_OF_DAY_OPTIONS.some((o) => o.toLowerCase() === r.toLowerCase())),
    ];
    onChange(ordered.join(', '));
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full ${compact ? 'h-9 bg-white' : 'h-10 bg-neutral-50'} dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 text-xs flex items-center justify-between gap-2 text-left focus:outline-none focus:ring-2 focus:ring-cyan-500/20 cursor-pointer`}
      >
        <span className={`truncate ${selected.length > 0 ? 'text-neutral-800 dark:text-white font-medium' : 'text-neutral-400 dark:text-neutral-500'}`}>
          {selected.length > 0 ? selected.join(', ') : 'Select Time of Day'}
        </span>
        <ChevronDown size={14} className={`shrink-0 text-neutral-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-50 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-lg p-1.5 space-y-0.5">
          {TIME_OF_DAY_OPTIONS.map((opt) => {
            const isChecked = selected.some((s) => s.toLowerCase() === opt.toLowerCase());
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggleOption(opt)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  isChecked
                    ? 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 font-semibold'
                    : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/5'
                }`}
              >
                <span>{opt}</span>
                <span
                  className={`h-4 w-4 rounded border flex items-center justify-center ${
                    isChecked
                      ? 'bg-cyan-600 border-cyan-600 text-white'
                      : 'border-neutral-300 dark:border-white/20'
                  }`}
                >
                  {isChecked && <Check size={11} strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface MedicineAvailabilityInfo {
  statusLabel: 'Expired' | 'Out of Stock' | 'Low Stock' | null;
  severity: 'danger' | 'warning' | null;
  details?: string;
}

function parseMedicineExpiryDate(rawExpiry: string): Date | null {
  const trimmed = rawExpiry.trim();
  if (!trimmed) return null;
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (ymdMatch) {
    return new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getMedicineAvailabilityInfo(m: any): MedicineAvailabilityInfo {
  if (!m) return { statusLabel: null, severity: null };

  const rawStock = m.stock_quantity ?? m.quantity ?? m.current_stock ?? m.stock ?? m.available_quantity;
  const stockQty =
    rawStock !== undefined && rawStock !== null && rawStock !== '' && Number.isFinite(Number(rawStock))
      ? Number(rawStock)
      : null;

  const rawReorder = m.reorder_level ?? m.reorderLevel ?? m.min_stock ?? m.min_stock_level;
  const reorderLevel =
    rawReorder !== undefined && rawReorder !== null && rawReorder !== '' && Number.isFinite(Number(rawReorder))
      ? Number(rawReorder)
      : null;

  const rawExpiry = m.expiry_date ?? m.expiryDate ?? '';
  const expiryDateStr = rawExpiry ? String(rawExpiry).trim() : '';
  const parsedExpiry = expiryDateStr ? parseMedicineExpiryDate(expiryDateStr) : null;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const isDateExpired = parsedExpiry !== null && parsedExpiry.getTime() <= todayStart.getTime();

  const rawStatus = String(m.status ?? m.stock_status ?? '')
    .toLowerCase()
    .replace(/[_-]/g, ' ')
    .trim();

  const isExpired = m.is_expired === true || m.expired === true || rawStatus === 'expired' || isDateExpired;
  const isOutOfStock =
    m.is_out_of_stock === true ||
    m.out_of_stock === true ||
    rawStatus === 'out of stock' ||
    (stockQty !== null && stockQty <= 0);
  const isLowStock =
    m.is_low_stock === true ||
    m.low_stock === true ||
    m.needs_reorder === true ||
    rawStatus === 'low stock' ||
    (stockQty !== null && stockQty > 0 && reorderLevel !== null && stockQty <= reorderLevel);

  const statusLabel: MedicineAvailabilityInfo['statusLabel'] = isExpired
    ? 'Expired'
    : isOutOfStock
      ? 'Out of Stock'
      : isLowStock
        ? 'Low Stock'
        : null;

  const severity: MedicineAvailabilityInfo['severity'] =
    statusLabel === 'Expired' || statusLabel === 'Out of Stock'
      ? 'danger'
      : statusLabel === 'Low Stock'
        ? 'warning'
        : null;

  const detailParts: string[] = [];
  if (stockQty !== null) {
    detailParts.push(`Stock: ${stockQty}${m.unit ? ` ${m.unit}` : ''}`);
  }
  if (expiryDateStr) {
    detailParts.push(`Exp: ${expiryDateStr}`);
  }

  const details = statusLabel
    ? detailParts.length > 0
      ? `${statusLabel} • ${detailParts.join(' • ')}`
      : statusLabel
    : detailParts.length > 0
      ? detailParts.join(' • ')
      : undefined;

  return { statusLabel, severity, details };
}

const FREQUENCY_OPTIONS = [
  'Once a day',
  'Twice a day',
  'Thrice a day',
  'Four times a day',
  'Every 6 hours',
  'Every 8 hours',
  'Every 12 hours',
  'As needed',
  'Before meals',
  'After meals',
] as const;

const isValidFrequencyFormat = (val: string) =>
  /^\d+-\d+-\d+(-\d+)?$/.test(val.trim());

interface MedicineAvailabilityInfo {
  statusLabel: 'Expired' | 'Out of Stock' | 'Low Stock' | null;
  severity: 'danger' | 'warning' | null;
  details?: string;
}

function parseMedicineExpiryDate(rawExpiry: string): Date | null {
  const trimmed = rawExpiry.trim();
  if (!trimmed) return null;
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (ymdMatch) {
    return new Date(Number(ymdMatch[1]), Number(ymdMatch[2]) - 1, Number(ymdMatch[3]));
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getMedicineAvailabilityInfo(m: any): MedicineAvailabilityInfo {
  if (!m) return { statusLabel: null, severity: null };

  const rawStock = m.stock_quantity ?? m.quantity ?? m.current_stock ?? m.stock ?? m.available_quantity;
  const stockQty =
    rawStock !== undefined && rawStock !== null && rawStock !== '' && Number.isFinite(Number(rawStock))
      ? Number(rawStock)
      : null;

  const rawReorder = m.reorder_level ?? m.reorderLevel ?? m.min_stock ?? m.min_stock_level;
  const reorderLevel =
    rawReorder !== undefined && rawReorder !== null && rawReorder !== '' && Number.isFinite(Number(rawReorder))
      ? Number(rawReorder)
      : null;

  const rawExpiry = m.expiry_date ?? m.expiryDate ?? '';
  const expiryDateStr = rawExpiry ? String(rawExpiry).trim() : '';
  const parsedExpiry = expiryDateStr ? parseMedicineExpiryDate(expiryDateStr) : null;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const isDateExpired = parsedExpiry !== null && parsedExpiry.getTime() <= todayStart.getTime();

  const rawStatus = String(m.status ?? m.stock_status ?? '')
    .toLowerCase()
    .replace(/[_-]/g, ' ')
    .trim();

  const isExpired = m.is_expired === true || m.expired === true || rawStatus === 'expired' || isDateExpired;
  const isOutOfStock =
    m.is_out_of_stock === true ||
    m.out_of_stock === true ||
    rawStatus === 'out of stock' ||
    (stockQty !== null && stockQty <= 0);
  const isLowStock =
    m.is_low_stock === true ||
    m.low_stock === true ||
    m.needs_reorder === true ||
    rawStatus === 'low stock' ||
    (stockQty !== null && stockQty > 0 && reorderLevel !== null && stockQty <= reorderLevel);

  const statusLabel: MedicineAvailabilityInfo['statusLabel'] = isExpired
    ? 'Expired'
    : isOutOfStock
      ? 'Out of Stock'
      : isLowStock
        ? 'Low Stock'
        : null;

  const severity: MedicineAvailabilityInfo['severity'] =
    statusLabel === 'Expired' || statusLabel === 'Out of Stock'
      ? 'danger'
      : statusLabel === 'Low Stock'
        ? 'warning'
        : null;

  const detailParts: string[] = [];
  if (stockQty !== null) {
    detailParts.push(`Stock: ${stockQty}${m.unit ? ` ${m.unit}` : ''}`);
  }
  if (expiryDateStr) {
    detailParts.push(`Exp: ${expiryDateStr}`);
  }

  const details = statusLabel
    ? detailParts.length > 0
      ? `${statusLabel} • ${detailParts.join(' • ')}`
      : statusLabel
    : detailParts.length > 0
      ? detailParts.join(' • ')
      : undefined;

  return { statusLabel, severity, details };
}

const extractMedicineItems = (res: any): any[] => {
  const d = res?.data ?? res;
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.items)) return d.items;
  if (Array.isArray(d?.data?.items)) return d.data.items;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(d?.medicines)) return d.medicines;
  return [];
};

async function fetchAllMedicines(): Promise<any[]> {
  try {
    const firstRes: any = await listMedicinesApi({ page: 1, size: 50, sort_by: 'name', sort_order: 'asc' });
    const rawData = firstRes?.data ?? firstRes;
    const firstPageItems = extractMedicineItems(firstRes);

    const totalPages = Number(
      rawData?.pages ??
      rawData?.total_pages ??
      rawData?.totalPages ??
      firstRes?.pages ??
      firstRes?.total_pages ??
      1
    );
    const totalCount = Number(
      rawData?.total ??
      rawData?.total_items ??
      rawData?.total_count ??
      firstRes?.total ??
      firstPageItems.length
    );

    if (totalPages <= 1 && totalCount <= firstPageItems.length) {
      return firstPageItems;
    }

    const pagesToFetch = totalPages > 1
      ? totalPages
      : (firstPageItems.length > 0 && totalCount > firstPageItems.length
        ? Math.ceil(totalCount / firstPageItems.length)
        : 1);

    if (pagesToFetch <= 1) {
      return firstPageItems;
    }

    const pagePromises: Promise<any[]>[] = [];
    for (let p = 2; p <= Math.min(pagesToFetch, 30); p++) {
      pagePromises.push(
        listMedicinesApi({ page: p, size: 50, sort_by: 'name', sort_order: 'asc' })
          .then((res: any) => extractMedicineItems(res))
          .catch((err: any) => {
            console.warn(`Failed to fetch medicines page ${p}:`, err);
            return [];
          })
      );
    }

    const restPages = await Promise.all(pagePromises);
    const allItems = [...firstPageItems];
    const seenIds = new Set(firstPageItems.map((m: any) => String(m.id ?? m.medicine_id ?? m.name ?? '')));

    for (const chunk of restPages) {
      if (Array.isArray(chunk)) {
        for (const item of chunk) {
          const key = String(item.id ?? item.medicine_id ?? item.name ?? '');
          if (!key || !seenIds.has(key)) {
            if (key) seenIds.add(key);
            allItems.push(item);
          }
        }
      }
    }

    return allItems;
  } catch (err) {
    console.error('Failed in fetchAllMedicines:', err);
    return [];
  }
}

export function PrescriptionManagementPage() {
  const { t } = useTranslation();
  const { theme, currentUser } = useApp();
  const [rawPrescriptions, setRawPrescriptions] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  // API option states
  const [patientsList, setPatientsList] = useState<any[]>([]);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [appointmentsList, setAppointmentsList] = useState<any[]>([]);
  const [medicinesList, setMedicinesList] = useState<any[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [loading, setLoading] = useState(false);
  const rawPrescriptionsRef = useRef<any[]>([]);
  useEffect(() => {
    rawPrescriptionsRef.current = rawPrescriptions;
  }, [rawPrescriptions]);
  const [submitting, setSubmitting] = useState(false);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // New form fields for API payload
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedAppointmentId, setSelectedAppointmentId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selectedMedicineId, setSelectedMedicineId] = useState('');
  const [frequency, setFrequency] = useState('');
  const [customFrequencyMode, setCustomFrequencyMode] = useState(false);
  const [editCustomFreqRows, setEditCustomFreqRows] = useState<Record<number, boolean>>({});
  const [durationDays, setDurationDays] = useState('');
  const [quantity, setQuantity] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [mealTiming, setMealTiming] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('');
  const [itemInstructions, setItemInstructions] = useState('');
  const [addedMedicines, setAddedMedicines] = useState<AddedMedicine[]>([]);
  const [showMedicineForm, setShowMedicineForm] = useState(true);
  const [editMedicines, setEditMedicines] = useState<EditMedicineItem[]>([]);

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState<any | null>(null);

  useOverlayScrollLock(showViewModal && !!selectedPrescription);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Form states (Legacy fallbacks for edit mode)
  const [patientName, setPatientName] = useState('');
  const [medicine, setMedicine] = useState('');
  const [dosage, setDosage] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string | undefined>>({});

  const normalizeDocName = useCallback((name?: string) => {
    return (name || '')
      .toLowerCase()
      .replace(/^dr\.\s*/i, '')
      .replace(/\s+/g, ' ')
      .replace(/([a-z])\1+/g, '$1')
      .trim();
  }, []);

  const loggedInDoctorId = useMemo(() => {
    if (!currentUser || currentUser.role !== 'doctor') return null;
    const curEmail = (currentUser.email || '').toLowerCase().trim();
    const curNameClean = (currentUser.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    const curNameNorm = normalizeDocName(currentUser.name);

    const match = doctorsList.find((d: any) => {
      const dEmail = (d.email || '').toLowerCase().trim();
      if (curEmail && dEmail && curEmail === dEmail) return true;

      const dUserId = String(d.user_id || d.userId || '');
      if (currentUser.id && dUserId && dUserId === String(currentUser.id)) return true;
      if (currentUser.dbId && dUserId && dUserId === String(currentUser.dbId)) return true;

      const dFullName = `${d.first_name || ''} ${d.last_name || ''}`.toLowerCase().replace(/^dr\.\s*/i, '').trim();
      if (curNameClean && dFullName && (dFullName === curNameClean || dFullName.includes(curNameClean) || curNameClean.includes(dFullName))) return true;

      const dFullNameNorm = normalizeDocName(`${d.first_name || ''} ${d.last_name || ''}`);
      if (curNameNorm && dFullNameNorm && (dFullNameNorm === curNameNorm || dFullNameNorm.includes(curNameNorm) || curNameNorm.includes(dFullNameNorm))) return true;

      const dNameClean = (d.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
      if (curNameClean && dNameClean && (dNameClean === curNameClean || dNameClean.includes(curNameClean) || curNameClean.includes(dNameClean))) return true;

      const dNameNorm = normalizeDocName(d.name);
      if (curNameNorm && dNameNorm && (dNameNorm === curNameNorm || dNameNorm.includes(curNameNorm) || curNameNorm.includes(dNameNorm))) return true;

      if (currentUser.id && String(d.id) === String(currentUser.id)) return true;
      if (currentUser.dbId && String(d.id) === String(currentUser.dbId)) return true;
      if ((currentUser as any).doctor_id && String(d.id) === String((currentUser as any).doctor_id)) return true;

      return false;
    });

    if (match) return String(match.id);
    return (currentUser as any).doctor_id ? String((currentUser as any).doctor_id) : currentUser.id ? String(currentUser.id) : null;
  }, [currentUser, doctorsList, normalizeDocName]);

  const isAppointmentForDoctor = useCallback((a: any) => {
    if (!currentUser || currentUser.role !== 'doctor') return true;

    const docId = String(a.doctor_id || a.doctorId || a.doctor?.id || a.doctor_info?.id || '');
    if (loggedInDoctorId && docId && docId === String(loggedInDoctorId)) return true;
    if (currentUser.id && docId === String(currentUser.id)) return true;
    if (currentUser.dbId && docId === String(currentUser.dbId)) return true;
    if ((currentUser as any).doctor_id && docId === String((currentUser as any).doctor_id)) return true;

    const docUserId = String(a.doctor?.user_id || a.doctor_info?.user_id || a.doctor_user_id || '');
    if (currentUser.id && docUserId && docUserId === String(currentUser.id)) return true;
    if (currentUser.dbId && docUserId && docUserId === String(currentUser.dbId)) return true;

    const curEmail = (currentUser.email || '').toLowerCase().trim();
    if (curEmail && (a.doctor?.email || a.doctor_email) && String(a.doctor?.email || a.doctor_email).toLowerCase().trim() === curEmail) return true;

    const curNameClean = (currentUser.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    const curNameNorm = normalizeDocName(currentUser.name);

    const apptDocName = String(a.doctor_name || a.doctorName || a.doctor?.name || a.doctor_info?.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    if (curNameClean && apptDocName && (apptDocName.includes(curNameClean) || curNameClean.includes(apptDocName))) return true;

    const apptDocNameNorm = normalizeDocName(apptDocName);
    if (curNameNorm && apptDocNameNorm && (apptDocNameNorm === curNameNorm || apptDocNameNorm.includes(curNameNorm) || curNameNorm.includes(apptDocNameNorm))) return true;

    return false;
  }, [currentUser, loggedInDoctorId, normalizeDocName]);

  const isPrescriptionForDoctor = useCallback((p: any, resolvedDocName?: string) => {
    if (!currentUser || currentUser.role !== 'doctor') return true;

    // 1. Direct doctor ID match
    const docId = String(p.doctor_id ?? p.doctorId ?? p.doctor?.id ?? p.prescribed_by ?? '').trim();
    if (loggedInDoctorId && docId && docId === String(loggedInDoctorId)) return true;
    if (currentUser.id && docId === String(currentUser.id)) return true;
    if (currentUser.dbId && docId === String(currentUser.dbId)) return true;
    if ((currentUser as any).doctor_id && docId === String((currentUser as any).doctor_id)) return true;

    // 2. Doctor user ID match
    const docUserId = String(p.doctor?.user_id || p.doctor_user_id || '');
    if (currentUser.id && docUserId && docUserId === String(currentUser.id)) return true;
    if (currentUser.dbId && docUserId && docUserId === String(currentUser.dbId)) return true;

    // 3. Email match
    const curEmail = (currentUser.email || '').toLowerCase().trim();
    if (curEmail && p.doctor?.email && String(p.doctor.email).toLowerCase().trim() === curEmail) return true;

    // 4. Doctor Name match (exact & phonetic/normalized)
    const curNameClean = (currentUser.name || '').toLowerCase().replace(/^dr\.\s*/i, '').trim();
    const curNameNorm = normalizeDocName(currentUser.name);

    const rawDocName = String(
      p.doctor_name ||
      p.doctorName ||
      p.doctor_full_name ||
      p.prescribed_by_name ||
      p.prescribed_by_doctor ||
      p.doctor?.name ||
      p.doctor?.full_name ||
      (p.doctor?.first_name ? `Dr. ${p.doctor.first_name} ${p.doctor.last_name || ''}`.trim() : '') ||
      resolvedDocName ||
      ''
    ).toLowerCase().replace(/^dr\.\s*/i, '').trim();

    if (curNameClean && rawDocName && !rawDocName.startsWith('doctor #')) {
      if (rawDocName === curNameClean || rawDocName.includes(curNameClean) || curNameClean.includes(rawDocName)) {
        return true;
      }
      const rawDocNameNorm = normalizeDocName(rawDocName);
      if (curNameNorm && rawDocNameNorm && (rawDocNameNorm === curNameNorm || rawDocNameNorm.includes(curNameNorm) || curNameNorm.includes(rawDocNameNorm))) {
        return true;
      }
    }

    // 5. Linked Appointment match
    const apptId = String(p.appointment_id ?? p.appointmentId ?? '').trim();
    if (apptId) {
      const linkedAppt = appointmentsList.find((a: any) => String(a.id) === apptId || String(a.appointment_id) === apptId);
      if (linkedAppt && isAppointmentForDoctor(linkedAppt)) {
        return true;
      }
    }

    // 6. Patient appointments with this doctor match
    const patId = String(p.patient_id ?? p.patientId ?? p.patient?.id ?? '').trim();
    if (patId && appointmentsList.length > 0) {
      const hasApptWithDoctor = appointmentsList.some((a: any) => {
        const aPatId = String(a.patient_id || a.patientId || a.patient?.id || '').trim();
        return aPatId === patId && isAppointmentForDoctor(a);
      });
      if (hasApptWithDoctor) return true;
    }

    return false;
  }, [currentUser, loggedInDoctorId, normalizeDocName, appointmentsList, isAppointmentForDoctor]);

  const isAppointmentToday = useCallback((a: any): boolean => {
    if (!a) return false;
    const rawDate = a.appointment_date || a.date || a.created_at || '';
    if (!rawDate) return false;

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    if (typeof rawDate === 'string') {
      const trimmed = rawDate.trim();
      const datePart = trimmed.split('T')[0].split(' ')[0];
      if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
        return datePart === todayStr;
      }
    }

    try {
      const d = new Date(rawDate);
      if (!isNaN(d.getTime())) {
        const dY = d.getFullYear();
        const dM = String(d.getMonth() + 1).padStart(2, '0');
        const dD = String(d.getDate()).padStart(2, '0');
        return `${dY}-${dM}-${dD}` === todayStr;
      }
    } catch (e) {
      // fallback
    }

    return false;
  }, []);

  // Dynamic patient list filtering for doctor role:
  // Show ONLY patients who have a Completed queue or appointment status dynamically from backend.
  const filteredPatientsList = useMemo(() => {
    const completedPatientIds = new Set<string>();
    const completedPatientNames = new Set<string>();
    const dynamicPatientsFromAppts: any[] = [];

    appointmentsList.forEach((a: any) => {
      if (currentUser?.role === 'doctor' && !isAppointmentForDoctor(a)) return;

      const frontendAppt = mapApiAppointmentToFrontend(a);
      const st = String(frontendAppt.status || a.appointment_status || a.status || a.visit_status || a.visitStatus || '').trim().toLowerCase();
      const qSt = String(a.queue_status || a.queueStatus || a.token_status || a.tokenStatus || '').trim().toLowerCase();
      const notes = String(a.notes || a.case_notes || a.caseNotes || '').trim().toLowerCase();

      // STRICTLY INCLUDE COMPLETED QUEUE/APPOINTMENT STATUS ONLY: Exclude cancelled, pending, scheduled, etc.
      const isCompleted =
        qSt === 'completed' ||
        qSt === 'done' ||
        qSt.includes('completed') ||
        st === 'completed' ||
        st === 'done' ||
        st === 'attended' ||
        st === 'visited' ||
        st === 'fulfilled' ||
        st === 'served' ||
        st.includes('completed') ||
        notes.includes('visit_status:completed') ||
        notes.includes('completed');

      if (!isCompleted) return;

      const patId = String(a.patient_id || a.patientId || a.patient?.id || '');
      if (patId) {
        completedPatientIds.add(patId);
      }

      const patName = String(
        a.patient_name ||
        a.patientName ||
        (a.patient ? `${a.patient.first_name || ''} ${a.patient.last_name || ''}`.trim() || a.patient.name : '') ||
        ''
      ).toLowerCase().replace(/^patient\s*#/i, '').trim();

      if (patName && !patId) {
        completedPatientNames.add(patName);
      }

      if (patId && !dynamicPatientsFromAppts.some((p: any) => String(p.id) === patId)) {
        const rawPatName =
          a.patient_name ||
          a.patientName ||
          (a.patient ? `${a.patient.first_name || ''} ${a.patient.last_name || ''}`.trim() || a.patient.name : '') ||
          `Patient #${patId}`;
        const parts = rawPatName.split(' ');
        dynamicPatientsFromAppts.push({
          id: patId,
          first_name: parts[0] || rawPatName,
          last_name: parts.slice(1).join(' ') || '',
          name: rawPatName,
        });
      }
    });

    const matchedFromMain = patientsList.filter((p: any) => {
      const pId = String(p.id);

      // Preserve selected patient when editing an existing prescription
      if (modalMode === 'edit' && selectedPatientId && String(selectedPatientId) === pId) {
        return true;
      }

      if (completedPatientIds.has(pId)) {
        return true;
      }

      const pFullName = `${p.first_name || ''} ${p.last_name || ''}`.toLowerCase().trim();
      const pName = (p.name || '').toLowerCase().trim();

      if (pFullName && completedPatientNames.has(pFullName)) {
        return true;
      }
      if (pName && completedPatientNames.has(pName)) {
        return true;
      }

      for (const name of completedPatientNames) {
        if (pFullName && (pFullName.includes(name) || name.includes(pFullName))) return true;
        if (pName && (pName.includes(name) || name.includes(pName))) return true;
      }

      return false;
    });

    const existingIds = new Set(matchedFromMain.map((p: any) => String(p.id)));
    const extraPatients = dynamicPatientsFromAppts.filter((p: any) => !existingIds.has(String(p.id)));

    return [...matchedFromMain, ...extraPatients];
  }, [currentUser, isAppointmentForDoctor, isAppointmentToday, patientsList, appointmentsList, selectedPatientId, modalMode]);

  const patientSelectOptions = useMemo(() => {
    return filteredPatientsList.map((p: any) => {
      const name = `${p.first_name || ''} ${p.last_name || ''}`.trim() || p.name || `Patient #${p.id}`;
      return {
        value: String(p.id),
        label: name,
      };
    });
  }, [filteredPatientsList]);

  // Auto-select logged-in doctor if role is doctor
  useEffect(() => {
    if (currentUser?.role === 'doctor' && loggedInDoctorId) {
      setSelectedDoctorId(loggedInDoctorId);
    }
  }, [currentUser, loggedInDoctorId]);

  const [appointmentsListForPatient, setAppointmentsListForPatient] = useState<any[]>([]);

  useEffect(() => {
    setSelectedAppointmentId('');
    if (!selectedPatientId) {
      setAppointmentsListForPatient([]);
      return;
    }

    const fetchPatientAppointments = async () => {
      if (isBrowserOffline()) {
        const cached = await readOfflineAppointments();
        setAppointmentsListForPatient(cached);
        return;
      }
      try {
        const params: any = { patient_id: Number(selectedPatientId), page: 1, size: 100 };
        if (currentUser?.role === 'doctor' && loggedInDoctorId) {
          params.doctor_id = Number(loggedInDoctorId);
        }
        const res = await listAppointmentsApi(params);
        if (res?.success && res?.data) {
          const data = res.data as any;
          const items = Array.isArray(data) ? data : (data.items || data.data || []);
          setAppointmentsListForPatient(items);
          void saveOfflineAppointments(items);
        }
      } catch (err) {
        if (isNetworkFailureError(err)) {
          const cached = await readOfflineAppointments();
          setAppointmentsListForPatient(cached);
        } else {
          console.error('Failed to fetch patient appointments:', err);
        }
      }
    };

    fetchPatientAppointments();
  }, [selectedPatientId, currentUser, loggedInDoctorId]);

  const filteredAppointments = useMemo(() => {
    if (!selectedPatientId) return [];
    const listToFilter = appointmentsListForPatient.length > 0 ? appointmentsListForPatient : appointmentsList;

    return listToFilter.filter((a: any) => {
      const patId = String(a.patient_id || a.patientId || a.patient?.id || '');
      const selectedId = String(selectedPatientId);

      const patName = String(
        a.patient_name ||
        a.patientName ||
        (a.patient ? `${a.patient.first_name || ''} ${a.patient.last_name || ''}`.trim() || a.patient.name : '') ||
        ''
      ).toLowerCase();

      const selectedPatObj = patientsList.find((p: any) => String(p.id) === selectedId);
      const selectedPatName = selectedPatObj
        ? `${selectedPatObj.first_name || ''} ${selectedPatObj.last_name || ''}`.trim().toLowerCase() || (selectedPatObj.name || '').toLowerCase()
        : '';

      const isPatientMatch = patId
        ? patId === selectedId
        : Boolean(selectedPatName && patName && (patName.includes(selectedPatName) || selectedPatName.includes(patName)));

      if (!isPatientMatch) return false;

      if (currentUser?.role === 'doctor' && loggedInDoctorId) {
        if (!isAppointmentForDoctor(a)) return false;
      }

      const frontendAppt = mapApiAppointmentToFrontend(a);
      const st = String(frontendAppt.status || a.appointment_status || a.status || a.visit_status || a.visitStatus || '').trim().toLowerCase();
      const qSt = String(a.queue_status || a.queueStatus || a.token_status || a.tokenStatus || '').trim().toLowerCase();
      const notes = String(a.notes || a.case_notes || a.caseNotes || '').trim().toLowerCase();

      // STRICTLY INCLUDE COMPLETED APPOINTMENTS / QUEUE STATUS ONLY
      const isCompleted =
        qSt === 'completed' ||
        qSt === 'done' ||
        qSt.includes('completed') ||
        st === 'completed' ||
        st === 'done' ||
        st === 'attended' ||
        st === 'visited' ||
        st === 'fulfilled' ||
        st === 'served' ||
        st.includes('completed') ||
        notes.includes('visit_status:completed') ||
        notes.includes('completed');

      return isCompleted;
    });
  }, [selectedPatientId, appointmentsList, appointmentsListForPatient, currentUser, loggedInDoctorId, isAppointmentForDoctor, patientsList]);

  // Dialog state
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; label: string } | null>(null);
  const { toast } = useToast();

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  // Lookup maps for name display in the list
  const patientsMap = useMemo(() => {
    const map: Record<string, string> = {};
    patientsList.forEach((p: any) => {
      const pName = p.name || p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || (p.user ? p.user.name || `${p.user.first_name || ''} ${p.user.last_name || ''}`.trim() : '') || `Patient #${p.id}`;
      if (p.id != null) map[String(p.id)] = pName;
      if (p.patient_id != null) map[String(p.patient_id)] = pName;
      if (p.user_id != null) map[String(p.user_id)] = pName;
      if (p.patient_code) map[String(p.patient_code)] = pName;
      const numId = Number(String(p.id ?? '').replace(/\D/g, ''));
      if (!isNaN(numId)) map[String(numId)] = pName;
    });
    return map;
  }, [patientsList]);

  const doctorsMap = useMemo(() => {
    const map: Record<string, string> = {};
    doctorsList.forEach((d: any) => {
      let dName = d.name || d.full_name || `${d.first_name || ''} ${d.last_name || ''}`.trim() || (d.user ? d.user.name || `${d.user.first_name || ''} ${d.user.last_name || ''}`.trim() : '') || `Doctor #${d.id}`;
      if (dName && !dName.startsWith('Dr.') && !dName.startsWith('Doctor #')) dName = `Dr. ${dName}`;
      if (d.id != null) map[String(d.id)] = dName;
      if (d.doctor_id != null) map[String(d.doctor_id)] = dName;
      if (d.user_id != null) map[String(d.user_id)] = dName;
      const numId = Number(String(d.id ?? '').replace(/\D/g, ''));
      if (!isNaN(numId)) map[String(numId)] = dName;
    });
    return map;
  }, [doctorsList]);

  const medicinesMap = useMemo(() => {
    const map: Record<string, string> = {};
    medicinesList.forEach((m: any) => {
      map[String(m.id)] = m.name || m.medicine_name || `Medicine #${m.id}`;
    });
    return map;
  }, [medicinesList]);

  const availableMedicines = useMemo(() => {
    return medicinesList.filter(
      (m: any) => !addedMedicines.some((med) => String(med.medicine_id) === String(m.id))
    );
  }, [medicinesList, addedMedicines]);

  const medicineSelectOptions = useMemo(() => {
    return availableMedicines.map((m: any) => {
      const medName = m.name || m.medicine_name || `Medicine #${m.id}`;
      const extraInfo = m.generic_name && m.generic_name !== medName ? m.generic_name : undefined;
      const availability = getMedicineAvailabilityInfo(m);
      return {
        value: String(m.id),
        label: extraInfo ? `${medName} (${extraInfo})` : medName,
        subLabel: extraInfo,
        badge: availability.statusLabel ?? undefined,
        details: availability.details,
      };
    });
  }, [availableMedicines]);

  const selectedMedicineAvailability = useMemo(() => {
    if (!selectedMedicineId) return null;
    const med = medicinesList.find((m: any) => String(m.id) === String(selectedMedicineId));
    if (!med) return null;
    const info = getMedicineAvailabilityInfo(med);
    return info.statusLabel ? info : null;
  }, [selectedMedicineId, medicinesList]);

  const fetchedMissingPatientIdsRef = useRef<Set<string>>(new Set());

  const fetchAllPatients = useCallback(async () => {
    const extractItems = (res: any) => {
      const data = res?.data ?? res;
      const items = Array.isArray(data) ? data : (data?.items || data?.data || data?.patients || []);
      return { data, items: Array.isArray(items) ? items : [] };
    };

    let pageSize = 100;
    let firstRes: any;
    try {
      firstRes = await listPatientsApi({ page: 1, size: pageSize });
    } catch {
      pageSize = 20;
      firstRes = await listPatientsApi({ page: 1, size: pageSize });
    }

    const { data, items: firstItems } = extractItems(firstRes);
    const serverSize = Number(data?.size ?? firstRes?.size ?? pageSize) || pageSize;
    const totalCount = Number(data?.total ?? firstRes?.total ?? firstItems.length);
    const totalPages = Math.min(
      25,
      Math.max(
        Number(data?.pages ?? data?.total_pages ?? firstRes?.pages ?? 1),
        serverSize > 0 ? Math.ceil(totalCount / serverSize) : 1
      )
    );

    if (totalPages <= 1) return firstItems;

    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map((p) =>
        listPatientsApi({ page: p, size: serverSize })
          .then((r) => extractItems(r).items)
          .catch(() => [])
      )
    );

    const seen = new Set<string>();
    const combined: any[] = [];
    for (const item of [firstItems, ...restPages].flat()) {
      const key = String(item?.id ?? item?.patient_id ?? '');
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      combined.push(item);
    }
    return combined;
  }, []);

  const fetchAllAppointments = useCallback(async () => {
    const extractItems = (res: any) => {
      const data = res?.data ?? res;
      const items = Array.isArray(data) ? data : (data?.items || data?.data || data?.appointments || []);
      return { data, items: Array.isArray(items) ? items : [] };
    };

    let pageSize = 100;
    let firstRes: any;
    try {
      firstRes = await listAppointmentsApi({ page: 1, size: pageSize });
    } catch {
      pageSize = 20;
      firstRes = await listAppointmentsApi({ page: 1, size: pageSize });
    }

    const { data, items: firstItems } = extractItems(firstRes);
    const serverSize = Number(data?.size ?? firstRes?.size ?? pageSize) || pageSize;
    const totalCount = Number(data?.total ?? firstRes?.total ?? firstItems.length);
    const totalPages = Math.min(
      50,
      Math.max(
        Number(data?.pages ?? data?.total_pages ?? firstRes?.pages ?? 1),
        serverSize > 0 ? Math.ceil(totalCount / serverSize) : 1
      )
    );

    if (totalPages <= 1) return firstItems;

    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map((p) =>
        listAppointmentsApi({ page: p, size: serverSize })
          .then((r) => extractItems(r).items)
          .catch(() => [])
      )
    );

    const seen = new Set<string>();
    const combined: any[] = [];
    for (const item of [firstItems, ...restPages].flat()) {
      const key = String(item?.id ?? item?.appointment_id ?? '');
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      combined.push(item);
    }
    return combined;
  }, []);
  // Load selector options on mount / when loggedInDoctorId changes
  const loadSelectorOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      if (isBrowserOffline()) {
        const [cachedPatients, cachedDoctors, cachedAppts, cachedMeds] = await Promise.all([
          readOfflinePatients(),
          readOfflineDoctors(),
          readOfflineAppointments(),
          readOfflineMedicines(),
        ]);
        setPatientsList(cachedPatients);
        setDoctorsList(cachedDoctors);
        setAppointmentsList(cachedAppts);
        setMedicinesList(cachedMeds);
        return;
      }

      const [patientsRes, doctorsRes, appointmentsRes, medicinesRes] = await Promise.allSettled([
        fetchAllPatients(),
        listDoctorsApi({ page: 1, size: 100 }),
        fetchAllAppointments(),
        fetchAllMedicines()
      ]);

      if (patientsRes.status === 'fulfilled') {
        const items = Array.isArray(patientsRes.value) ? patientsRes.value : [];
        setPatientsList(items);
        if (items.length > 0) void saveOfflinePatients(items);
      } else {
        setPatientsList(await readOfflinePatients());
      }

      if (doctorsRes.status === 'fulfilled') {
        const raw: any = doctorsRes.value;
        const data = raw?.data ?? raw;
        const items = Array.isArray(data) ? data : (data?.items || data?.data || data?.doctors || []);
        setDoctorsList(items);
        if (items.length > 0) void saveOfflineDoctors(items);
      } else {
        setDoctorsList(await readOfflineDoctors());
      }

      let apptItems: any[] = [];
      if (appointmentsRes.status === 'fulfilled') {
        apptItems = Array.isArray(appointmentsRes.value) ? appointmentsRes.value : [];
      }

      if (apptItems.length > 0) {
        setAppointmentsList(apptItems);
        void saveOfflineAppointments(apptItems);
      } else if (appointmentsRes.status === 'rejected') {
        setAppointmentsList(await readOfflineAppointments());
      } else {
        setAppointmentsList(apptItems);
      }
      if (apptItems.length > 0) {
        setAppointmentsList(apptItems);
        void saveOfflineAppointments(apptItems);
      } else if (appointmentsRes.status === 'rejected') {
        setAppointmentsList(await readOfflineAppointments());
      } else {
        setAppointmentsList(apptItems);
      }

      if (medicinesRes.status === 'fulfilled') {
        const payload: any = medicinesRes.value;
        const items = Array.isArray(payload) ? payload : extractMedicineItems(payload);
        setMedicinesList(items);
        if (items.length > 0) void saveOfflineMedicines(items);
      } else {
        setMedicinesList(await readOfflineMedicines());
      }
    } catch (err) {
      console.error('Error loading API options:', err);
    } finally {
      setLoadingOptions(false);
    }
  }, [fetchAllPatients, fetchAllAppointments]);

  useEffect(() => {
    loadSelectorOptions();
  }, [loadSelectorOptions]);

  const mergeWithOfflineQueue = useCallback(async (serverItems: any[]) => {
    const queue = (await readScopeSyncQueue()).filter((q) => q.entity === 'prescriptions');
    const cachedAll = await readOfflinePrescriptions();

    const deletedIds = new Set(
      queue.filter((q) => q.action === 'delete').map((q) => String(q.localId))
    );
    const updateByTargetId = new Map(
      queue.filter((q) => q.action === 'update').map((q) => [String(q.localId), q])
    );
    const pendingCreates = queue.filter((q) => q.action === 'create');

    const merged = serverItems
      .filter((item) => !deletedIds.has(String(item.id)))
      .map((item) => {
        const pendingUpdate = updateByTargetId.get(String(item.id));
        if (!pendingUpdate) return item;
        const p = pendingUpdate.payload || {};
        return {
          ...item,
          ...(p.instructions !== undefined ? { instructions: p.instructions } : {}),
          ...(Array.isArray(p.items) ? { items: p.items } : {}),
          _offlineSyncStatus: pendingUpdate.status === 'failed' ? 'failed' : 'pending',
          _offlineSyncError: pendingUpdate.error,
        };
      });

    const existingIds = new Set(merged.map((item) => String(item.id)));
    const localPendingRecords: any[] = [];
    for (const q of pendingCreates) {
      if (existingIds.has(String(q.localId))) continue;
      const cached = cachedAll.find(
        (c) => String(c.id) === String(q.localId) || String(c._localId) === String(q.localId)
      );
      if (cached) {
        localPendingRecords.push({
          ...cached,
          _offlineSyncStatus: q.status === 'failed' ? 'failed' : 'pending',
          _offlineSyncError: q.error,
        });
      }
    }

    return [...localPendingRecords, ...merged];
  }, []);

  const fetchPrescriptions = useCallback(async () => {
    const hasInitialData = rawPrescriptionsRef.current.length > 0;
    if (!hasInitialData) {
      setLoading(true);
    }
    try {
      if (isBrowserOffline()) {
        const cached = await readOfflinePrescriptions();
        const merged = await mergeWithOfflineQueue(cached);
        setRawPrescriptions(merged);
        return;
      }

      const params: any = {
        page: 1,
        size: 200,
      };
      if (filterStatus && filterStatus !== 'all') {
        params.status = filterStatus;
      }
      if (currentUser?.role === 'doctor' && loggedInDoctorId) {
        params.doctor_id = Number(loggedInDoctorId);
      }
      const res: any = await listPrescriptionsApi(params);
      const raw: any = res?.data ?? res;
      let items = Array.isArray(raw) ? raw : (raw?.items || raw?.data || raw?.prescriptions || []);

      // If backend uses server-side pagination with multiple pages, fetch remaining pages up to 10
      const totalPages = Number(raw?.pages ?? raw?.total_pages ?? res?.pages ?? 1);
      if (totalPages > 1 && totalPages <= 10) {
        const pagePromises = [];
        for (let p = 2; p <= totalPages; p++) {
          pagePromises.push(
            listPrescriptionsApi({ ...params, page: p, size: 200 })
              .then((r: any) => {
                const d = r?.data ?? r;
                return Array.isArray(d) ? d : (d?.items || d?.data || d?.prescriptions || []);
              })
              .catch(() => [])
          );
        }
        const rest = await Promise.all(pagePromises);
        rest.forEach((chunk) => {
          if (Array.isArray(chunk)) items = items.concat(chunk);
        });
      }

      // If doctor role returned 0 items with doctor_id filter, fallback to hospital list and filter client-side
      if (currentUser?.role === 'doctor' && items.length === 0 && params.doctor_id) {
        try {
          const fallbackParams = { ...params };
          delete fallbackParams.doctor_id;
          const fallbackRes: any = await listPrescriptionsApi(fallbackParams);
          const fallbackRaw = fallbackRes?.data ?? fallbackRes;
          const fallbackItems = Array.isArray(fallbackRaw) ? fallbackRaw : (fallbackRaw?.items || fallbackRaw?.data || fallbackRaw?.prescriptions || []);
          if (fallbackItems.length > 0) {
            items = fallbackItems;
          }
        } catch {
          // ignore fallback error
        }
      }

      const merged = await mergeWithOfflineQueue(items);
      // Persist server items + any pending local records into IndexedDB (only replace full cache when unfiltered)
      if (!filterStatus || filterStatus === 'all') {
        await replaceOfflinePrescriptions(merged);
      } else {
        await saveOfflinePrescriptions(merged);
      }
      setRawPrescriptions(merged);
    } catch (err) {
      if (isNetworkFailureError(err)) {
        const cached = await readOfflinePrescriptions();
        const merged = await mergeWithOfflineQueue(cached);
        setRawPrescriptions(merged);
      } else {
        console.error('Failed to load prescriptions:', err);
      }
    } finally {
      setLoading(false);
    }
  }, [filterStatus, currentUser, loggedInDoctorId, mergeWithOfflineQueue]);

  // Hydrate immediately from IndexedDB cache on mount for instant first paint
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      readOfflinePrescriptions(),
      readOfflinePatients(),
      readOfflineDoctors(),
      readOfflineAppointments(),
      readOfflineMedicines(),
    ])
      .then(async ([cachedPresc, cachedPatients, cachedDoctors, cachedAppts, cachedMeds]) => {
        if (cancelled) return;
        if (cachedPatients.length > 0) setPatientsList((prev) => (prev.length === 0 ? cachedPatients : prev));
        if (cachedDoctors.length > 0) setDoctorsList((prev) => (prev.length === 0 ? cachedDoctors : prev));
        if (cachedAppts.length > 0) setAppointmentsList((prev) => (prev.length === 0 ? cachedAppts : prev));
        if (cachedMeds.length > 0) setMedicinesList((prev) => (prev.length === 0 ? cachedMeds : prev));
        if (cachedPresc.length > 0 && rawPrescriptionsRef.current.length === 0) {
          const merged = await mergeWithOfflineQueue(cachedPresc);
          if (!cancelled && rawPrescriptionsRef.current.length === 0) {
            setRawPrescriptions(merged);
            setLoading(false);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mergeWithOfflineQueue]);

  useEffect(() => {
    fetchPrescriptions();
  }, [fetchPrescriptions]);

  // Resolve any prescription patient IDs missing from the paginated patients list
  useEffect(() => {
    if (isBrowserOffline() || rawPrescriptions.length === 0) return;

    const missingIds: string[] = [];
    for (const p of rawPrescriptions) {
      const rawId = String(p.patient_id ?? p.patientId ?? p.patient?.id ?? '').trim();
      const cleanId = rawId.replace(/^PAT-?/i, '').trim();
      const numId = cleanId ? Number(cleanId.replace(/\D/g, '')) : NaN;
      if (!cleanId || isNaN(numId) || numId <= 0) continue;

      const key = String(numId);
      if (patientsMap[rawId] || patientsMap[cleanId] || patientsMap[key]) continue;
      if (fetchedMissingPatientIdsRef.current.has(key)) continue;

      fetchedMissingPatientIdsRef.current.add(key);
      missingIds.push(key);
    }

    if (missingIds.length === 0) return;

    let cancelled = false;
    Promise.allSettled(
      missingIds.map((id) => getPatientByIdApi(Number(id)))
    ).then((results) => {
      if (cancelled) return;
      const resolvedPatients: any[] = [];
      for (const r of results) {
        if (r.status === 'fulfilled') {
          const pat = (r.value as any)?.data ?? r.value;
          if (pat && typeof pat === 'object' && pat.id != null) {
            resolvedPatients.push(pat);
          }
        }
      }
      if (resolvedPatients.length > 0) {
        setPatientsList((prev) => {
          const existing = new Set(prev.map((item: any) => String(item?.id)));
          const added = resolvedPatients.filter((p) => !existing.has(String(p.id)));
          return added.length > 0 ? [...prev, ...added] : prev;
        });
        void saveOfflinePatients(resolvedPatients);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [rawPrescriptions, patientsMap]);

  // Auto-refresh on network reconnect and prescription sync events
  useEffect(() => {
    let wasOffline = isBrowserOffline();
    const unsubNet = subscribeNetworkStatus((status) => {
      if (status === 'offline') {
        wasOffline = true;
      } else if (status === 'online' && wasOffline) {
        wasOffline = false;
        void loadSelectorOptions();
        void fetchPrescriptions();
      }
    });

    const unsubSync = subscribeOfflineSyncResult((event) => {
      if (event.entity !== 'prescriptions') return;
      if (event.success) {
        const verb =
          event.action === 'create' ? 'created' : event.action === 'update' ? 'updated' : 'deleted';
        toast.success(`Offline prescription ${verb} and synced.`);
      } else {
        toast.error(`Prescription sync failed: ${event.error || 'Will retry when online'}`);
      }
      void fetchPrescriptions();
    });

    return () => {
      unsubNet();
      unsubSync();
    };
  }, [loadSelectorOptions, fetchPrescriptions, toast]);

  const prescriptions: Prescription[] = useMemo(() => {
    const listToMap = rawPrescriptions.filter((p: any) => {
      if (currentUser?.role === 'doctor') {
        const docIdStr = String(p.doctor_id ?? p.doctorId ?? p.doctor?.id ?? p.prescribed_by ?? '').trim();
        const docNum = docIdStr ? Number(docIdStr.replace(/\D/g, '')) : NaN;
        const cleanDocId = docIdStr.replace(/^DOC-?/i, '').trim();

        const docNameInMap = (docIdStr ? doctorsMap[docIdStr] : '') ||
          (cleanDocId ? doctorsMap[cleanDocId] : '') ||
          (!isNaN(docNum) ? doctorsMap[String(docNum)] : '');

        return isPrescriptionForDoctor(p, docNameInMap);
      }
      return true;
    });

    return listToMap.map((p: any) => {
      const firstItem = Array.isArray(p.items) && p.items.length > 0 ? p.items[0] : {};
      const medicineNames = Array.isArray(p.items) && p.items.length > 0
        ? p.items.map((item: any) => medicinesMap[String(item.medicine_id)] || item.medicine_name || `Medicine #${item.medicine_id || ''}`).join(', ')
        : (p.medicines ? (Array.isArray(p.medicines) ? p.medicines.join(', ') : String(p.medicines)) : (p.medicine || '—'));
      const dosages = p.items?.map((item: any) => item.dosage).filter(Boolean).join(', ') || firstItem.dosage || '—';
      const durations = p.items?.map((item: any) => item.duration_days ? `${item.duration_days} Days` : '').filter(Boolean).join(', ') || (firstItem.duration_days ? `${firstItem.duration_days} Days` : '—');
      const rawStatus =
        p._offlineSyncStatus === 'failed'
          ? 'Sync Failed'
          : p._offlineSyncStatus === 'pending'
            ? 'Pending Sync'
            : (p.status ?? p.prescription_status ?? p.state);

      const itemsList: PrescriptionItemSummary[] = p.items && p.items.length > 0
        ? p.items.map((item: any) => ({
          name: medicinesMap[String(item.medicine_id)] || item.medicine_name || `Medicine #${item.medicine_id || ''}`,
          dosage: item.dosage || '—',
          duration: item.duration_days ? `${item.duration_days} Days` : '—',
          frequency: item.frequency || '',
        }))
        : medicineNames.split(',').map((name: string, idx: number) => ({
          name: name.trim(),
          dosage: (dosages.split(',')[idx] || dosages).trim() || '—',
          duration: (durations.split(',')[idx] || durations).trim() || '—',
          frequency: '',
        }));

      const patIdStr = String(p.patient_id ?? p.patientId ?? p.patient?.id ?? '').trim();
      const patNum = patIdStr ? Number(patIdStr.replace(/\D/g, '')) : NaN;
      const cleanPatId = patIdStr.replace(/^PAT-?/i, '').trim();

      const docIdStr = String(p.doctor_id ?? p.doctorId ?? p.doctor?.id ?? p.prescribed_by ?? '').trim();
      const docNum = docIdStr ? Number(docIdStr.replace(/\D/g, '')) : NaN;
      const cleanDocId = docIdStr.replace(/^DOC-?/i, '').trim();

      // Appointment lookup
      const apptIdStr = String(p.appointment_id ?? p.appointmentId ?? '').trim();
      const linkedAppt = appointmentsList.find((a: any) =>
        (apptIdStr && (String(a.id) === apptIdStr || String(a.appointment_id) === apptIdStr)) ||
        (!isNaN(patNum) && (String(a.patient_id) === String(patNum) || String(a.patient?.id) === String(patNum)))
      );

      let resolvedPatName =
        p.patient_name ||
        p.patientName ||
        p.patient_full_name ||
        p.patient?.name ||
        p.patient?.full_name ||
        (p.patient?.first_name ? `${p.patient.first_name} ${p.patient.last_name || ''}`.trim() : '') ||
        (p.patient_info?.name || (p.patient_info?.first_name ? `${p.patient_info.first_name} ${p.patient_info.last_name || ''}`.trim() : '')) ||
        (p.appointment?.patient_name || p.appointment?.patient?.name) ||
        (linkedAppt ? (linkedAppt.patient_name || linkedAppt.patientName || linkedAppt.patient?.name || `${linkedAppt.patient?.first_name || ''} ${linkedAppt.patient?.last_name || ''}`.trim()) : '') ||
        (patIdStr ? patientsMap[patIdStr] : '') ||
        (cleanPatId ? patientsMap[cleanPatId] : '') ||
        (!isNaN(patNum) ? patientsMap[String(patNum)] : '');

      if (!resolvedPatName) {
        resolvedPatName = patIdStr ? (patIdStr.startsWith('PAT-') ? patIdStr : `PAT-${patIdStr}`) : 'Patient';
      }

      let resolvedDocName =
        p.doctor_name ||
        p.doctorName ||
        p.doctor_full_name ||
        p.prescribed_by_name ||
        p.prescribed_by_doctor ||
        p.doctor?.name ||
        p.doctor?.full_name ||
        (p.doctor?.first_name ? `Dr. ${p.doctor.first_name} ${p.doctor.last_name || ''}`.trim() : '') ||
        (p.doctor_info?.name || (p.doctor_info?.first_name ? `Dr. ${p.doctor_info.first_name} ${p.doctor_info.last_name || ''}`.trim() : '')) ||
        (p.appointment?.doctor_name || p.appointment?.doctor?.name) ||
        (linkedAppt ? (linkedAppt.doctor_name || linkedAppt.doctorName || linkedAppt.doctor?.name || `${linkedAppt.doctor?.first_name || ''} ${linkedAppt.doctor?.last_name || ''}`.trim()) : '') ||
        (docIdStr ? doctorsMap[docIdStr] : '') ||
        (cleanDocId ? doctorsMap[cleanDocId] : '') ||
        (!isNaN(docNum) ? doctorsMap[String(docNum)] : '');

      if (!resolvedDocName) {
        resolvedDocName = docIdStr ? (docIdStr.startsWith('DOC-') ? `Dr. ${docIdStr}` : `Dr. Doctor #${docIdStr}`) : 'Dr. Attending Physician';
      }
      if (resolvedDocName && !resolvedDocName.startsWith('Dr.') && !resolvedDocName.startsWith('Doctor #')) {
        resolvedDocName = `Dr. ${resolvedDocName}`;
      }

      return {
        id: p.prescription_number || `PRSC-${p.id}`,
        rawId: p.id,
        patientName: resolvedPatName,
        doctorName: resolvedDocName,
        medicine: medicineNames,
        dosage: dosages,
        duration: durations,
        notes: p.instructions || '—',
        date: p.created_at ? p.created_at.split('T')[0] : new Date().toISOString().split('T')[0],
        status: formatPrescriptionStatus(rawStatus),
        itemsList,
      };
    });
  }, [rawPrescriptions, patientsMap, doctorsMap, medicinesMap, appointmentsList, currentUser, isPrescriptionForDoctor]);

  const isStatusPending = (st?: string) => {
    const s = (st || '').toLowerCase().trim();
    return (
      s === 'pending' ||
      s === 'draft' ||
      s === 'in progress' ||
      s === 'in_progress' ||
      s === 'prescribed' ||
      s === 'active' ||
      s.includes('pending') ||
      s.includes('draft') ||
      s.includes('progress')
    );
  };

  const isStatusCompleted = (st?: string) => {
    const s = (st || '').toLowerCase().trim();
    return (
      s === 'completed' ||
      s === 'dispensed' ||
      s === 'sent to pharmacy' ||
      s === 'sent_to_pharmacy' ||
      s === 'sent' ||
      s === 'approved' ||
      s === 'done' ||
      s.includes('complete') ||
      s.includes('dispensed') ||
      s.includes('sent')
    );
  };

  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter(p => {
      // 1. Search Query filter
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchesQuery = (
          p.patientName.toLowerCase().includes(q) ||
          p.medicine.toLowerCase().includes(q) ||
          (p.itemsList && p.itemsList.some((item: any) => item.name.toLowerCase().includes(q)))
        );
        if (!matchesQuery) return false;
      }

      // 2. Status Filter
      if (filterStatus && filterStatus !== 'all') {
        const pStatus = (p.status || '').toLowerCase().trim();
        const fStatus = filterStatus.toLowerCase().trim();
        if (fStatus === 'pending') {
          if (!isStatusPending(pStatus)) return false;
        } else if (fStatus === 'completed') {
          if (!isStatusCompleted(pStatus)) return false;
        } else {
          if (pStatus !== fStatus && !pStatus.includes(fStatus)) {
            return false;
          }
        }
      }

      return true;
    });
  }, [prescriptions, searchQuery, filterStatus]);

  const totalFiltered = filteredPrescriptions.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedPrescriptions = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredPrescriptions.slice(start, start + pageSize);
  }, [filteredPrescriptions, safeCurrentPage, pageSize]);

  const resetForm = () => {
    setPatientName('');
    setMedicine('');
    setDosage('');
    setDuration('');
    setNotes('');

    setSelectedPatientId('');
    setSelectedDoctorId('');
    setSelectedAppointmentId('');
    setStartDate(new Date().toISOString().split('T')[0]);
    setSelectedMedicineId('');
    setFrequency('');
    setCustomFrequencyMode(false);
    setEditCustomFreqRows({});
    setDurationDays('');
    setQuantity('');
    setBatchNumber('');
    setMealTiming('');
    setTimeOfDay('');
    setItemInstructions('');
    setAddedMedicines([]);
    setEditMedicines([]);
    setFormErrors({});
    setShowMedicineForm(true);
  };

  const openAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    resetForm();

    if (currentUser?.role === 'doctor' && loggedInDoctorId) {
      setSelectedDoctorId(loggedInDoctorId);
    } else if (doctorsList.length > 0) {
      setSelectedDoctorId(String(doctorsList[0].id));
    }
    setSelectedPatientId('');
    setSelectedAppointmentId('');
    setSelectedMedicineId('');
    if (!isBrowserOffline()) {
      clearApiCache('/pharmacy/medicines');
      fetchAllMedicines()
        .then((items: any[]) => {
          if (items.length > 0) {
            setMedicinesList(items);
            void saveOfflineMedicines(items);
          }
        })
        .catch(() => { });
    }

    setShowModal(true);
  };

  const openEditModal = (p: Prescription) => {
    if (isPrescriptionCompleted(p.status)) return;
    setModalMode('edit');
    setEditingId(p.id);
    setPatientName(p.patientName);
    setMedicine(p.medicine);
    setDosage(p.dosage);
    setDuration(p.duration);
    setNotes(p.notes === '—' ? '' : p.notes);
    setFormErrors({});

    const rawItem = rawPrescriptions.find(item => item.prescription_number === p.id || `PRSC-${item.id}` === p.id);
    const resolvedStartDate =
      (rawItem?.start_date ? String(rawItem.start_date).split('T')[0] : '') ||
      (rawItem?.created_at ? String(rawItem.created_at).split('T')[0] : '') ||
      new Date().toISOString().split('T')[0];
    setStartDate(resolvedStartDate);

    if (rawItem && Array.isArray(rawItem.items) && rawItem.items.length > 0) {
      const itemsList: EditMedicineItem[] = rawItem.items.map((it: any) => {
        const medId = it.medicine_id ?? it.medicineId ?? '';
        const medName = medicinesMap[String(medId)] || it.medicine_name || it.name || (medId ? `Medicine #${medId}` : '');
        return {
          id: it.id,
          medicine_id: medId ? String(medId) : '',
          medicine_name: medName,
          dosage: it.dosage || '',
          frequency: it.frequency || '1-0-1',
          duration_days: it.duration_days ?? it.durationDays ?? 5,
          quantity: it.quantity ?? 10,
          batch_number: it.batch_number || it.batchNumber || '',
          instructions: it.instructions || '',
          meal_timing: it.meal_timing || it.mealTiming || '',
          time_of_day: it.time_of_day || it.timeOfDay || '',
        };
      });
      setEditMedicines(itemsList);
    } else {
      const medNames = (p.medicine || '').split(',').map(s => s.trim()).filter(Boolean);
      const dosages = (p.dosage || '').split(',').map(s => s.trim()).filter(Boolean);
      const durations = (p.duration || '').split(',').map(s => s.trim()).filter(Boolean);

      const maxLen = Math.max(medNames.length, 1);
      const fallbackList: EditMedicineItem[] = Array.from({ length: maxLen }).map((_, idx) => {
        const name = medNames[idx] || (idx === 0 ? p.medicine : '');
        const matched = medicinesList.find(m => (m.name || '').toLowerCase() === name.toLowerCase());
        const durStr = durations[idx] || (idx === 0 ? p.duration : '5');
        const durNum = parseInt(durStr.replace(/\D/g, ''), 10) || 5;

        return {
          medicine_id: matched ? String(matched.id) : '',
          medicine_name: name,
          dosage: dosages[idx] || (idx === 0 ? p.dosage : ''),
          frequency: '1-0-1',
          duration_days: durNum,
          quantity: 10,
          batch_number: matched?.batch_number || matched?.batchNumber || '',
          instructions: '',
          meal_timing: '',
          time_of_day: '',
        };
      });
      setEditMedicines(fallbackList);
    }

    setShowModal(true);
  };

  const handleAddEditMedicine = () => {
    setEditMedicines(prev => [
      ...prev,
      {
        medicine_id: '',
        medicine_name: '',
        dosage: '',
        frequency: '',
        duration_days: '',
        quantity: '',
        batch_number: '',
        instructions: '',
        meal_timing: '',
        time_of_day: '',
      },
    ]);
  };

  const handleRemoveEditMedicine = (index: number) => {
    if (editMedicines.length === 1) {
      showToast('Prescription must have at least one medicine.', 'error');
      return;
    }
    setEditMedicines(prev => prev.filter((_, i) => i !== index));
  };

  const handleEditMedicineChange = (index: number, field: keyof EditMedicineItem, value: any) => {
    setEditMedicines(prev =>
      prev.map((item, i) => {
        if (i === index) {
          if (field === 'medicine_id') {
            const found = medicinesList.find(m => String(m.id) === String(value));
            const defaultBatch = found?.batch_number || found?.batchNumber;
            return {
              ...item,
              medicine_id: value,
              medicine_name: found?.name || found?.medicine_name || item.medicine_name,
              ...(defaultBatch ? { batch_number: String(defaultBatch) } : {}),
            };
          }
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  const openViewModal = async (row: Prescription) => {
    const rawItem = rawPrescriptions.find(p => p.prescription_number === row.id || `PRSC-${p.id}` === row.id);
    setSelectedPrescription(rawItem ? { ...row, ...rawItem } : row);
    setShowViewModal(true);

    if (!rawItem || isBrowserOffline() || isTempPrescriptionId(rawItem.id)) {
      return;
    }

    setLoadingDetail(true);
    try {
      const res = await getPrescriptionByIdApi(rawItem.id);
      if (res?.success && res?.data) {
        setSelectedPrescription({
          ...row,
          ...res.data,
        });
      }
    } catch (err) {
      if (!isNetworkFailureError(err)) {
        console.error('Failed to load prescription details:', err);
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  const validateForm = () => {
    const errors: Record<string, string | undefined> = {};

    if (modalMode === 'add') {
      if (!selectedPatientId) errors.selectedPatientId = 'Patient is required.';
      if (!selectedDoctorId) errors.selectedDoctorId = 'Doctor is required.';
      if (!selectedAppointmentId) errors.selectedAppointmentId = 'Appointment is required.';
      if (!startDate) errors.startDate = 'Start date is required.';

      // If there are no added medicines, current inputs must be valid.
      if (addedMedicines.length === 0) {
        if (!selectedMedicineId) errors.selectedMedicineId = 'Medicine is required.';
        if (!dosage.trim()) errors.dosage = 'Dosage is required.';
        if (!frequency.trim()) {
          errors.frequency = 'Frequency is required.';
        } else if (!isValidFrequencyFormat(frequency)) {
          errors.frequency = 'Use X-X-X or X-X-X-X format (e.g., 1-0-1, 1-1-1-1).';
        }
        if (!durationDays || isNaN(parseInt(durationDays, 10)) || parseInt(durationDays, 10) <= 0) {
          errors.durationDays = 'Duration must be a positive number.';
        }
        if (!quantity || isNaN(parseInt(quantity, 10)) || parseInt(quantity, 10) <= 0) {
          errors.quantity = 'Quantity must be a positive number.';
        }
      }
    } else {
      if (!patientName.trim()) {
        errors.patientName = 'Patient name is required.';
      }
      if (!startDate) {
        errors.startDate = 'Start date is required.';
      }
      if (editMedicines.length === 0) {
        errors.editMedicines = 'At least one medicine is required.';
      } else {
        editMedicines.forEach((med, idx) => {
          if (!String(med.medicine_name || '').trim() && !med.medicine_id) {
            errors[`med_${idx}_name`] = `Medicine #${idx + 1} name is required.`;
          }
          if (!String(med.dosage || '').trim()) {
            errors[`med_${idx}_dosage`] = `Medicine #${idx + 1} dosage is required.`;
          }
          if (String(med.frequency || '').trim() && !isValidFrequencyFormat(String(med.frequency))) {
            errors[`med_${idx}_frequency`] = `Medicine #${idx + 1} frequency must be X-X-X or X-X-X-X.`;
          }
          if (!med.duration_days || isNaN(parseInt(String(med.duration_days), 10)) || parseInt(String(med.duration_days), 10) <= 0) {
            errors[`med_${idx}_duration`] = `Medicine #${idx + 1} duration must be a positive number.`;
          }
        });
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAddMedicine = () => {
    const errors: Record<string, string | undefined> = {};
    if (!selectedMedicineId) {
      errors.selectedMedicineId = 'Medicine is required.';
    } else {
      const isAlreadyAdded = addedMedicines.some(
        (med) => String(med.medicine_id) === String(selectedMedicineId)
      );
      if (isAlreadyAdded) {
        errors.selectedMedicineId = 'This medicine has already been added to the prescription.';
      }
    }
    if (!dosage.trim()) errors.dosage = 'Dosage is required.';
    if (!frequency.trim()) {
      errors.frequency = 'Frequency is required.';
    } else if (!isValidFrequencyFormat(frequency)) {
      errors.frequency = 'Use X-X-X or X-X-X-X format (e.g., 1-0-1, 1-1-1-1).';
    }
    if (!durationDays || isNaN(parseInt(durationDays, 10)) || parseInt(durationDays, 10) <= 0) {
      errors.durationDays = 'Duration must be a positive number.';
    }
    if (!quantity || isNaN(parseInt(quantity, 10)) || parseInt(quantity, 10) <= 0) {
      errors.quantity = 'Quantity must be a positive number.';
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(prev => ({ ...prev, ...errors }));
      return;
    }

    const selectedMed = medicinesList.find((m: any) => String(m.id) === String(selectedMedicineId));
    const newMed: AddedMedicine = {
      medicine_id: parseInt(selectedMedicineId, 10),
      medicine_name: selectedMed?.name || selectedMed?.medicine_name || `Medicine #${selectedMedicineId}`,
      dosage: dosage.trim(),
      frequency: frequency.trim(),
      duration_days: parseInt(durationDays, 10),
      quantity: parseInt(quantity, 10),
      batch_number: batchNumber.trim(),
      instructions: itemInstructions.trim(),
      meal_timing: mealTiming.trim(),
      time_of_day: timeOfDay.trim(),
    };

    const updatedAdded = [...addedMedicines, newMed];
    setAddedMedicines(updatedAdded);
    setShowMedicineForm(false);

    // Clear medicine-specific fields
    setSelectedMedicineId('');
    setDosage('');
    setFrequency('');
    setCustomFrequencyMode(false);
    setEditCustomFreqRows({});
    setDurationDays('');
    setQuantity('');
    setBatchNumber('');
    setMealTiming('');
    setTimeOfDay('');
    setItemInstructions('');

    // Clear errors for medicine fields
    setFormErrors(prev => {
      const updated = { ...prev };
      delete updated.selectedMedicineId;
      delete updated.dosage;
      delete updated.frequency;
      delete updated.durationDays;
      delete updated.quantity;
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!validateForm()) return;

    if (modalMode === 'add') {
      let finalMedicines = [...addedMedicines];
      if (finalMedicines.length === 0) {
        const selectedMed = medicinesList.find((m: any) => String(m.id) === String(selectedMedicineId));
        finalMedicines.push({
          medicine_id: parseInt(selectedMedicineId, 10),
          medicine_name: selectedMed?.name || selectedMed?.medicine_name || `Medicine #${selectedMedicineId}`,
          dosage: dosage.trim(),
          frequency: frequency.trim(),
          duration_days: parseInt(durationDays, 10),
          quantity: parseInt(quantity, 10),
          batch_number: batchNumber.trim(),
          instructions: itemInstructions.trim(),
          meal_timing: mealTiming.trim(),
          time_of_day: timeOfDay.trim(),
        });
      }

      setSubmitting(true);
      const rawHospitalId =
        (currentUser as any)?.hospital_id ??
        localStorage.getItem('hospital_id') ??
        localStorage.getItem('hospitalId');
      const parsedHospitalId = rawHospitalId ? parseInt(String(rawHospitalId), 10) : NaN;
      const hospitalId = Number.isInteger(parsedHospitalId) && parsedHospitalId > 0 ? parsedHospitalId : undefined;

      const matchedAppt = filteredAppointments.find((a: any) => String(a.id) === String(selectedAppointmentId));
      const apptPatientId = Number(matchedAppt?.patient_id || matchedAppt?.patientId || matchedAppt?.patient?.id || 0);
      const resolvedPatientId = apptPatientId > 0 ? apptPatientId : parseInt(selectedPatientId, 10);

      const payload: any = {
        patient_id: resolvedPatientId,
        doctor_id: parseInt(selectedDoctorId, 10),
        appointment_id: parseInt(selectedAppointmentId, 10),
        start_date: startDate,
        instructions: notes.trim(),
        ...(hospitalId ? { hospital_id: hospitalId } : {}),
        items: finalMedicines.map(med => ({
          medicine_id: med.medicine_id,
          dosage: med.dosage,
          frequency: med.frequency,
          duration_days: med.duration_days,
          quantity: med.quantity,
          batch_number: med.batch_number || '',
          instructions: med.instructions,
          meal_timing: med.meal_timing || '',
          time_of_day: med.time_of_day || '',
        })),
      };

      const saveCreatedOffline = async () => {
        const tempId = createTempPrescriptionId();
        const localRxNumber = `LOCAL-${tempId.slice(-6).toUpperCase()}`;
        const offlineRecord: any = {
          id: tempId,
          _localId: tempId,
          prescription_number: localRxNumber,
          patient_id: payload.patient_id,
          doctor_id: payload.doctor_id,
          appointment_id: payload.appointment_id,
          start_date: payload.start_date,
          ...(hospitalId ? { hospital_id: hospitalId } : {}),
          instructions: payload.instructions,
          status: 'Pending Sync',
          _offlineSyncStatus: 'pending',
          created_at: new Date().toISOString(),
          items: finalMedicines.map((med) => ({
            medicine_id: med.medicine_id,
            medicine_name: med.medicine_name,
            dosage: med.dosage,
            frequency: med.frequency,
            duration_days: med.duration_days,
            quantity: med.quantity,
            batch_number: med.batch_number || '',
            instructions: med.instructions,
            meal_timing: med.meal_timing || '',
            time_of_day: med.time_of_day || '',
          })),
        };
        await saveOfflinePrescriptions([offlineRecord]);
        await enqueueOfflineMutation({
          entity: 'prescriptions',
          action: 'create',
          apiKind: 'createPrescription',
          localId: tempId,
          payload,
        });
        setRawPrescriptions(prev => [offlineRecord, ...prev]);
        showToast('Prescription saved offline (Pending Sync)', 'success');
        setShowModal(false);
        resetForm();
      };

      try {
        if (isBrowserOffline()) {
          await saveCreatedOffline();
          return;
        }

        const res = await createPrescriptionApi(payload);
        if (res?.success && res?.data) {
          const apiPresc = res.data as any;
          setRawPrescriptions(prev => [apiPresc, ...prev]);
          void saveOfflinePrescriptions([apiPresc]);
          fetchPrescriptions();
          showToast(res.message || 'Prescription created successfully', 'success');
          setShowModal(false);
          resetForm();
        } else {
          showToast(res?.message || 'Failed to create prescription', 'error');
        }
      } catch (err: any) {
        if (isNetworkFailureError(err)) {
          await saveCreatedOffline();
          return;
        }
        const errMsg = err?.response?.data?.detail || err?.response?.data?.message || err?.message || '';
        if (/confirmed or completed/i.test(errMsg) && selectedAppointmentId) {
          try {
            await updateAppointmentApi(parseInt(selectedAppointmentId, 10), { appointment_status: 'completed' });
            const retryRes = await createPrescriptionApi(payload);
            if (retryRes?.success && retryRes?.data) {
              const apiPresc = retryRes.data as any;
              setRawPrescriptions(prev => [apiPresc, ...prev]);
              void saveOfflinePrescriptions([apiPresc]);
              fetchPrescriptions();
              showToast(retryRes.message || 'Prescription created successfully', 'success');
              setShowModal(false);
              resetForm();
              return;
            }
          } catch (retryErr: any) {
            if (isNetworkFailureError(retryErr)) {
              await saveCreatedOffline();
              return;
            }
            showApiError(retryErr);
            return;
          }
        }
        showApiError(err);
      } finally {
        setSubmitting(false);
      }
    } else if (editingId) {
      setSubmitting(true);
      try {
        const rawItem = rawPrescriptions.find(p => p.prescription_number === editingId || `PRSC-${p.id}` === editingId);
        if (rawItem) {
          const dbId = rawItem.id;

          const rawHospitalId =
            rawItem.hospital_id ??
            (currentUser as any)?.hospital_id ??
            localStorage.getItem('hospital_id') ??
            localStorage.getItem('hospitalId');
          const parsedHospitalId = rawHospitalId ? parseInt(String(rawHospitalId), 10) : NaN;
          const hospitalId = Number.isInteger(parsedHospitalId) && parsedHospitalId > 0 ? parsedHospitalId : undefined;

          const payload: any = {
            patient_id: rawItem.patient_id,
            doctor_id: rawItem.doctor_id,
            appointment_id: rawItem.appointment_id,
            start_date: startDate,
            instructions: notes.trim(),
            ...(hospitalId ? { hospital_id: hospitalId } : {}),
            items: editMedicines.map(med => {
              let medId = Number(med.medicine_id);
              if (!medId) {
                const found = medicinesList.find(m =>
                  (m.name || '').toLowerCase() === (med.medicine_name || '').trim().toLowerCase() ||
                  (m.medicine_name || '').toLowerCase() === (med.medicine_name || '').trim().toLowerCase()
                );
                if (found) medId = Number(found.id);
              }
              return {
                medicine_id: medId || 0,
                dosage: (med.dosage || '').trim(),
                frequency: (med.frequency || '1-0-1').trim(),
                duration_days: parseInt(String(med.duration_days), 10) || 5,
                quantity: parseInt(String(med.quantity), 10) || 10,
                batch_number: (med.batch_number || '').trim(),
                instructions: (med.instructions || '').trim(),
                meal_timing: (med.meal_timing || '').trim(),
                time_of_day: (med.time_of_day || '').trim(),
              };
            })
          };

          const saveUpdatedOffline = async () => {
            const targetLocalId = String(rawItem._localId || rawItem.id);
            const updatedRecord: any = {
              ...rawItem,
              ...payload,
              items: payload.items.map((it: any, idx: number) => ({
                ...it,
                medicine_name: editMedicines[idx]?.medicine_name || medicinesMap[String(it.medicine_id)] || `Medicine #${it.medicine_id}`,
              })),
              _offlineSyncStatus: 'pending',
            };
            await saveOfflinePrescriptions([updatedRecord]);
            await enqueueOfflineMutation({
              entity: 'prescriptions',
              action: 'update',
              apiKind: 'updatePrescription',
              localId: targetLocalId,
              payload,
            });
            setRawPrescriptions(prev =>
              prev.map(p => String(p.id) === String(rawItem.id) ? updatedRecord : p)
            );
            showToast('Prescription updated offline (Pending Sync)', 'success');
            setShowModal(false);
            resetForm();
          };

          if (isBrowserOffline() || isTempPrescriptionId(rawItem.id)) {
            await saveUpdatedOffline();
            return;
          }

          try {
            const res = await updatePrescriptionApi(dbId, payload);
            if (res?.success && res?.data) {
              setRawPrescriptions(prev =>
                prev.map(p => p.id === dbId ? res.data : p)
              );
              void saveOfflinePrescriptions([res.data as unknown as Record<string, unknown>]);
              fetchPrescriptions();
              showToast(res.message || 'Prescription updated successfully', 'success');
              setShowModal(false);
              resetForm();
            } else {
              showToast(res?.message || 'Failed to update prescription', 'error');
            }
          } catch (updateErr: any) {
            if (isNetworkFailureError(updateErr)) {
              await saveUpdatedOffline();
              return;
            }
            throw updateErr;
          }
        } else {
          showToast('Original prescription record not found', 'error');
        }
      } catch (err: any) {
        showApiError(err);
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleSendToPharmacy = (id: string) => {
    setRawPrescriptions(prev =>
      prev.map(p => {
        const matchedId = p.prescription_number || `PRSC-${p.id}`;
        return matchedId === id ? { ...p, status: 'sent' } : p;
      })
    );
    showToast('Prescription sent to pharmacy successfully', 'success');
  };

  const executeConfirmedDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const rawItem = rawPrescriptions.find(p => p.prescription_number === deleteConfirm.id || `PRSC-${p.id}` === deleteConfirm.id);
      if (rawItem) {
        const deleteOffline = async () => {
          const targetLocalId = String(rawItem._localId || rawItem.id);
          await deleteOfflinePrescription(rawItem.id);
          await enqueueOfflineMutation({
            entity: 'prescriptions',
            action: 'delete',
            apiKind: 'deletePrescription',
            localId: targetLocalId,
          });
          setRawPrescriptions(prev =>
            prev.filter(p => String(p.id) !== String(rawItem.id))
          );
          showToast('Prescription deleted offline', 'success');
        };

        if (isBrowserOffline() || isTempPrescriptionId(rawItem.id)) {
          await deleteOffline();
          return;
        }

        try {
          const res = await deletePrescriptionApi(rawItem.id);
          if (res?.success) {
            await deleteOfflinePrescription(rawItem.id);
            setRawPrescriptions(prev =>
              prev.filter(p => p.id !== rawItem.id)
            );
            showToast(res.message || 'Prescription deleted successfully', 'success');
          } else {
            showToast(res?.message || 'Failed to delete prescription', 'error');
          }
        } catch (delErr) {
          if (isNetworkFailureError(delErr)) {
            await deleteOffline();
            return;
          }
          throw delErr;
        }
      } else {
        // Fallback for mock/local data
        setRawPrescriptions(prev =>
          prev.filter(p => {
            const matchedId = p.prescription_number || `PRSC-${p.id}`;
            return matchedId !== deleteConfirm.id;
          })
        );
        showToast('Prescription deleted successfully', 'success');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setDeleteConfirm(null);
    }
  };

  const handleDownloadPrescription = async (row: Prescription) => {
    if (isBrowserOffline() || isTempPrescriptionId(row.rawId ?? row.id)) {
      showToast('Prescription PDF download requires an internet connection.', 'error');
      return;
    }
    setDownloadingId(row.id);
    try {
      let targetId: number | string = row.rawId || row.id;
      if (!row.rawId) {
        const rawItem = rawPrescriptions.find(
          (p: any) =>
            p.prescription_number === row.id ||
            `PRSC-${p.id}` === row.id ||
            String(p.id) === String(row.id)
        );
        if (rawItem?.id) {
          targetId = rawItem.id;
        } else {
          const num = String(row.id).replace(/\D/g, '');
          targetId = num ? Number(num) : row.id;
        }
      }

      const { blob, filename } = await downloadPrescriptionApi(targetId);

      if (blob.type?.includes('application/json')) {
        const text = await blob.text();
        try {
          const parsed = JSON.parse(text);
          showApiError(parsed, 'Failed to download prescription.');
          return;
        } catch {
          // Proceed with blob if not JSON
        }
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `prescription_${row.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      showToast('Prescription downloaded successfully', 'success');
    } catch (err) {
      console.error('Failed to download prescription:', err);
      showApiError(err, 'Failed to download prescription');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <ResponsiveLayout className="space-y-6 text-neutral-800 dark:text-white" fullWidth padding="none" noOverflow>
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-neutral-200 dark:border-white/10 pb-4">
        <div>
          <PageHeader title={t('prescriptionManagement.pageTitle')} />
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-0.5">
            {t('prescriptionManagement.pageSubtitle')}
          </p>
        </div>
        <RefreshButton
          onRefresh={async () => {
            if (!isBrowserOffline()) {
              await drainOfflineSyncQueue();
            }
            await loadSelectorOptions();
            await fetchPrescriptions();
          }}
          loading={loading}
        />
      </div>

      {/* Toolbar & Filters */}
      <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 p-4 rounded-2xl shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Bar */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400 dark:text-neutral-500" />
            <Input
              className="pl-10 bg-neutral-50 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 text-xs h-10"
              placeholder={t('prescriptionManagement.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>

          {/* Status Filter */}
          <div className="w-40 min-w-[130px]">
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs text-neutral-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
            >
              <option value="all">{t('prescriptionManagement.allStatuses')}</option>
              <option value="Pending">{t('prescriptionManagement.status.pending')}</option>
              <option value="Completed">{t('prescriptionManagement.status.completed')}</option>
            </select>
          </div>

          {/* Clear Filters Button */}
          {(filterStatus !== 'all' || searchQuery) && (
            <Button
              variant="outline"
              onClick={() => {
                setFilterStatus('all');
                setSearchQuery('');
                setCurrentPage(1);
              }}
              className="h-10 text-xs px-3 border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10"
              title="Reset Filters"
            >
              <X className="h-3.5 w-3.5 mr-1" /> {t('common.reset')}
            </Button>
          )}

          {/* Create Prescription Button */}
          <Button
            onClick={openAddModal}
            className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs py-2 px-4 shadow-sm ml-auto h-10"
          >
            <Plus size={14} className="mr-1" /> {t('prescriptionManagement.addPrescription')}
          </Button>
        </div>
      </div>

      {/* List/Table */}
      <div className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-xs relative min-h-[200px]">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 dark:bg-[#0b0f19]/70 backdrop-blur-xs z-10">
            <Loader2 className="animate-spin text-cyan-600" size={32} />
          </div>
        )}
        <AISmartTable
          title=""
          columns={[
            { key: 'id', label: 'ID' },
            {
              key: 'patientName',
              label: t('prescriptionManagement.table.patientName'),
              render: (row: Prescription) => (
                <div className="font-semibold text-neutral-900 dark:text-white">
                  <ExpandableText text={row.patientName} maxLength={28} />
                </div>
              ),
            },
            {
              key: 'doctorName',
              label: t('prescriptionManagement.table.doctorName'),
              render: (row: Prescription) => (
                <div className="text-neutral-700 dark:text-neutral-300 text-xs font-medium">
                  {row.doctorName || '—'}
                </div>
              ),
            },
            {
              key: 'medicine',
              label: t('prescriptionManagement.table.medicines'),
              render: (row: Prescription) => {
                const items = row.itemsList && row.itemsList.length > 0
                  ? row.itemsList
                  : row.medicine.split(',').map(m => ({ name: m.trim(), dosage: '', duration: '' }));

                if (items.length <= 1) {
                  return <ExpandableText text={items[0]?.name || row.medicine} maxLength={28} />;
                }

                return (
                  <div className="space-y-1.5 py-1">
                    {items.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-xs text-neutral-800 dark:text-neutral-200 font-medium">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 shrink-0" />
                        <span>{item.name}</span>
                      </div>
                    ))}
                  </div>
                );
              },
            },
            {
              key: 'dosage',
              label: t('prescriptionManagement.fields.dosage'),
              render: (row: Prescription) => {
                const items = row.itemsList && row.itemsList.length > 0
                  ? row.itemsList
                  : row.dosage.split(',').map(d => ({ dosage: d.trim() }));

                if (items.length <= 1) {
                  return <span className="text-neutral-600 text-xs font-mono">{items[0]?.dosage || row.dosage}</span>;
                }

                return (
                  <div className="space-y-1.5 py-1">
                    {items.map((item, idx) => (
                      <div key={idx} className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                        {item.dosage || '—'}
                      </div>
                    ))}
                  </div>
                );
              },
            },
            {
              key: 'duration',
              label: t('prescriptionManagement.fields.duration'),
              render: (row: Prescription) => {
                const items = row.itemsList && row.itemsList.length > 0
                  ? row.itemsList
                  : row.duration.split(',').map(dur => ({ duration: dur.trim() }));

                if (items.length <= 1) {
                  return <span className="text-neutral-600 text-xs font-mono">{items[0]?.duration || row.duration}</span>;
                }

                return (
                  <div className="space-y-1.5 py-1">
                    {items.map((item, idx) => (
                      <div key={idx} className="text-xs text-neutral-600 dark:text-neutral-400 font-mono">
                        {item.duration || '—'}
                      </div>
                    ))}
                  </div>
                );
              },
            },
            {
              key: 'notes',
              label: t('common.notes'),
              render: (row: Prescription) => (
                <span className="truncate max-w-[150px] block text-neutral-600 dark:text-neutral-300" title={row.notes}>
                  {row.notes || '—'}
                </span>
              )
            },
            {
              key: 'status',
              label: t('prescriptionManagement.table.status'),
              render: (row: Prescription) => {
                return (
                  <Badge variant={getPrescriptionStatusBadgeVariant(row.status)}>
                    {row.status}
                  </Badge>
                );
              }
            },
            { key: 'date', label: t('common.date') },
            {
              key: 'actions',
              label: t('prescriptionManagement.table.actions'),
              render: (row: Prescription) => {
                return (
                  <div className="flex items-center gap-2">
                    <ViewActionButton
                      onClick={() => openViewModal(row)}
                      title={t('prescriptionManagement.actions.viewDetails')}
                      size={14}
                    />
                    <button
                      type="button"
                      onClick={() => handleDownloadPrescription(row)}
                      disabled={downloadingId === row.id}
                      className="p-1 text-neutral-500 hover:text-emerald-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                      title={t('prescriptionManagement.actions.download', 'Download Prescription')}
                    >
                      {downloadingId === row.id ? (
                        <Loader2 size={14} className="animate-spin text-emerald-600" />
                      ) : (
                        <Download size={14} />
                      )}
                    </button>
                    {!isPrescriptionCompleted(row.status) && (
                      <button
                        onClick={() => openEditModal(row)}
                        className="p-1 text-neutral-500 hover:text-cyan-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors"
                        title={t('prescriptionManagement.actions.edit')}
                      >
                        <Edit2 size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => setDeleteConfirm({ id: row.id, label: `Rx for ${row.patientName}` })}
                      className="p-1 text-neutral-500 hover:text-rose-600 hover:bg-neutral-100 dark:hover:bg-white/5 rounded-md transition-colors"
                      title={t('prescriptionManagement.actions.delete')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              }
            }
          ]}
          data={paginatedPrescriptions}
        />
        {!loading && filteredPrescriptions.length === 0 && (
          <div className="p-8 text-center text-neutral-500 dark:text-neutral-400">
            <ClipboardList className="mx-auto mb-2 text-neutral-300 dark:text-neutral-600" size={32} />
            <p className="text-sm font-semibold">{t('prescriptionManagement.noPrescriptionsFound')}</p>
            <p className="text-xs mt-1">{t('prescriptionManagement.noPrescriptionsDescription')}</p>
          </div>
        )}
        {totalFiltered > 0 && (
          <Pagination
            page={safeCurrentPage}
            totalPages={totalPages}
            totalItems={totalFiltered}
            pageSize={pageSize}
            onPageChange={(page) => setCurrentPage(page)}
          />
        )}
      </div>

      {/* Sheet: Add/Edit Prescription */}
      <Sheet open={showModal} onOpenChange={(open) => { if (!open) setShowModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Pill className="text-cyan-600 inline mr-2" size={18} />
              {modalMode === 'add' ? t('prescriptionManagement.addPrescriptionTitle') : t('prescriptionManagement.editPrescriptionTitle')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {modalMode === 'add' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                        Patient <span className="text-rose-600">*</span>
                      </label>
                      <SearchableSelect
                        options={patientSelectOptions}
                        value={selectedPatientId}
                        onChange={(val) => setSelectedPatientId(val)}
                        placeholder="Select Patient"
                        searchPlaceholder="Search patient by name..."
                        className="w-full text-xs"
                      />
                      {formErrors.selectedPatientId && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.selectedPatientId}</p>
                      )}
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                        Doctor <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={(() => {
                          const doc = doctorsList.find(d => String(d.id) === String(selectedDoctorId));
                          if (doc) {
                            return `Dr. ${doc.first_name || ''} ${doc.last_name || ''}`.trim() || doc.name;
                          }
                          return currentUser?.name ? `Dr. ${currentUser.name}` : '';
                        })()}
                        className="w-full h-10 rounded-xl bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 px-3 text-xs text-neutral-600 dark:text-neutral-400 cursor-not-allowed font-medium"
                        disabled
                        readOnly
                      />
                      {formErrors.selectedDoctorId && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.selectedDoctorId}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                        Appointment <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={selectedAppointmentId}
                        onChange={(e) => setSelectedAppointmentId(e.target.value)}
                        className="w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white"
                        required
                      >
                        <option value="">Select Appointment</option>
                        {filteredAppointments.map((a: any) => (
                          <option key={a.id} value={a.id}>
                            Date: {a.appointment_date || a.date || 'N/A'}{a.appointment_time || a.time ? ` - Timing: ${a.appointment_time || a.time}` : ''}
                          </option>
                        ))}
                      </select>
                      {formErrors.selectedAppointmentId && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.selectedAppointmentId}</p>
                      )}
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                        Start Date <span className="text-rose-600">*</span>
                      </label>
                      <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          if (formErrors.startDate) {
                            setFormErrors((prev) => ({ ...prev, startDate: '' }));
                          }
                        }}
                        className={`bg-neutral-50 dark:bg-[#0b0f19] text-neutral-800 dark:text-white ${formErrors.startDate ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                        required
                      />
                      {formErrors.startDate && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.startDate}</p>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-neutral-100 dark:border-white/5 pt-3 mt-3">
                    <h4 className="font-bold text-neutral-700 dark:text-neutral-200 mb-2 flex items-center gap-1">
                      <Pill size={12} className="text-cyan-600" /> Medicine Details
                    </h4>
                  </div>

                  {addedMedicines.length > 0 && (
                    <div className="bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 p-3 rounded-xl mb-3 space-y-2">
                      <span className="font-semibold text-neutral-700 dark:text-neutral-300 block">Added Medicines ({addedMedicines.length})</span>
                      <div className="space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
                        {addedMedicines.map((med, index) => (
                          <div key={index} className="flex justify-between items-center bg-white dark:bg-[#0b0f19] p-2.5 rounded-lg border border-neutral-150 dark:border-white/10 shadow-2xs">
                            <div>
                              <p className="font-bold text-neutral-800 dark:text-white">{med.medicine_name}</p>
                              <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                Dosage: <span className="font-medium text-neutral-700 dark:text-neutral-300">{med.dosage}</span> |
                                Freq: <span className="font-medium text-neutral-700 dark:text-neutral-300">{med.frequency}</span> |
                                Qty: <span className="font-medium text-neutral-700 dark:text-neutral-300">{med.quantity}</span> |
                                Days: <span className="font-medium text-neutral-700 dark:text-neutral-300">{med.duration_days}</span>
                                {med.batch_number && (
                                  <> | Batch: <span className="font-medium text-neutral-700 dark:text-neutral-300">{med.batch_number}</span></>
                                )}
                                {med.meal_timing && (
                                  <> | Meal: <span className="font-medium text-neutral-700 dark:text-neutral-300">{med.meal_timing}</span></>
                                )}
                                {med.time_of_day && (
                                  <> | Time: <span className="font-medium text-neutral-700 dark:text-neutral-300">{med.time_of_day}</span></>
                                )}
                              </p>
                              {med.instructions && (
                                <p className="text-[10px] text-neutral-400 dark:text-neutral-500 italic mt-0.5">
                                  Inst: {med.instructions}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setAddedMedicines(prev => prev.filter((_, i) => i !== index))}
                              className="p-1 hover:bg-rose-50 text-rose-500 rounded-md transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {showMedicineForm ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                            Medicine {addedMedicines.length === 0 && <span className="text-rose-600">*</span>}
                          </label>
                          <SearchableSelect
                            options={medicineSelectOptions}
                            value={selectedMedicineId}
                            onChange={(val) => {
                              setSelectedMedicineId(val);
                              const matchedMed = medicinesList.find((m: any) => String(m.id) === String(val));
                              const defaultBatch = matchedMed?.batch_number || matchedMed?.batchNumber || '';
                              if (defaultBatch) {
                                setBatchNumber(String(defaultBatch));
                              }
                              if (formErrors.selectedMedicineId) {
                                setFormErrors((prev) => ({ ...prev, selectedMedicineId: '' }));
                              }
                            }}
                            placeholder="Select Medicine"
                            searchPlaceholder="Search medicine by name or generic name..."
                            className="w-full text-xs"
                          />
                          {selectedMedicineAvailability && (
                            <p
                              className={`text-[11px] font-medium mt-1 ${
                                selectedMedicineAvailability.severity === 'danger'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {selectedMedicineAvailability.details}
                            </p>
                          )}
                          {formErrors.selectedMedicineId && (
                            <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.selectedMedicineId}</p>
                          )}
                        </div>

                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                            Dosage {addedMedicines.length === 0 && <span className="text-rose-600">*</span>}
                          </label>
                          <Input
                            value={dosage}
                            onChange={(e) => setDosage(e.target.value)}
                            className={`bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 ${formErrors.dosage ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                            placeholder="e.g. 500 mg"
                          />
                          {formErrors.dosage && (
                            <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.dosage}</p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                            Frequency {addedMedicines.length === 0 && <span className="text-rose-600">*</span>}
                          </label>
                          <select
                            value={
                              customFrequencyMode
                                ? '__custom__'
                                : FREQUENCY_OPTIONS.includes(frequency as any)
                                  ? frequency
                                  : frequency
                                    ? '__custom__'
                                    : ''
                            }
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__custom__') {
                                setCustomFrequencyMode(true);
                                if (FREQUENCY_OPTIONS.includes(frequency as any)) {
                                  setFrequency('');
                                }
                              } else {
                                setCustomFrequencyMode(false);
                                setFrequency(val);
                              }
                              if (formErrors.frequency) {
                                setFormErrors((prev) => ({ ...prev, frequency: '' }));
                              }
                            }}
                            className={`w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white ${formErrors.frequency ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                          >
                            <option value="">Select Frequency</option>
                            {FREQUENCY_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                            <option value="__custom__">Custom (X-X-X)</option>
                          </select>
                          {(customFrequencyMode || (Boolean(frequency) && !FREQUENCY_OPTIONS.includes(frequency as any))) && (
                            <Input
                              value={frequency}
                              onChange={(e) => {
                                setFrequency(e.target.value.replace(/[^0-9-]/g, ''));
                                if (formErrors.frequency) {
                                  setFormErrors((prev) => ({ ...prev, frequency: '' }));
                                }
                              }}
                              className={`mt-2 bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 ${formErrors.frequency ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                              placeholder="e.g. 2-0-2 or 1-1-1-1"
                            />
                          )}
                          {formErrors.frequency && (
                            <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.frequency}</p>
                          )}
                        </div>

                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                            Duration (Days) {addedMedicines.length === 0 && <span className="text-rose-600">*</span>}
                          </label>
                          <Input
                            type="number"
                            min="1"
                            value={durationDays}
                            onKeyDown={(e) => {
                              if (e.key === '-' || e.key === '+' || e.key === '.' || e.key === 'e') {
                                e.preventDefault();
                              }
                            }}
                            onChange={(e) => setDurationDays(e.target.value.replace(/\D/g, ''))}
                            className={`bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 ${formErrors.durationDays ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                            placeholder="e.g. 5"
                          />
                          {formErrors.durationDays && (
                            <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.durationDays}</p>
                          )}
                        </div>

                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                            Quantity {addedMedicines.length === 0 && <span className="text-rose-600">*</span>}
                          </label>
                          <Input
                            type="number"
                            min="1"
                            value={quantity}
                            onKeyDown={(e) => {
                              if (e.key === '-' || e.key === '+' || e.key === '.' || e.key === 'e') {
                                e.preventDefault();
                              }
                            }}
                            onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ''))}
                            className={`bg-neutral-50 dark:bg-white/5 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 ${formErrors.quantity ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                            placeholder="e.g. 10"
                          />
                          {formErrors.quantity && (
                            <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.quantity}</p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                            Batch Number
                          </label>
                          <Input
                            value={batchNumber}
                            onChange={(e) => setBatchNumber(e.target.value)}
                            className="bg-neutral-50 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
                            placeholder="e.g. BATCH-001"
                          />
                        </div>

                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                            Meal Timing
                          </label>
                          <select
                            value={mealTiming}
                            onChange={(e) => setMealTiming(e.target.value)}
                            className="w-full h-10 rounded-xl bg-neutral-50 dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white"
                          >
                            <option value="">Select Meal Timing</option>
                            <option value="Before Meal">Before Meal</option>
                            <option value="After Meal">After Meal</option>
                            <option value="With Meal">With Meal</option>
                            <option value="Empty Stomach">Empty Stomach</option>
                            <option value="Anytime">Anytime</option>
                          </select>
                        </div>

                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                            Time of Day
                          </label>
                          <TimeOfDayMultiSelect value={timeOfDay} onChange={setTimeOfDay} />
                        </div>
                      </div>

                      <div>
                        <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                          Medicine Instructions
                        </label>
                        <Input
                          value={itemInstructions}
                          onChange={(e) => setItemInstructions(e.target.value)}
                          className="bg-neutral-50 border-neutral-200"
                          placeholder="e.g. Take after breakfast and dinner"
                        />
                      </div>
                      <div className="flex justify-end pt-1">
                        <Button
                          type="button"
                          onClick={handleAddMedicine}
                          variant="outline"
                          className="border-cyan-600 text-cyan-600 hover:bg-cyan-50 text-xs py-1.5 px-3 h-8 flex items-center gap-1 font-semibold"
                        >
                          <Plus size={14} className="mr-1" /> Add Medicine
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-center pt-2">
                      <Button
                        type="button"
                        onClick={() => setShowMedicineForm(true)}
                        variant="outline"
                        className="border-cyan-600 text-cyan-600 hover:bg-cyan-50 text-xs py-1.5 px-3 h-8 flex items-center gap-1 font-semibold"
                      >
                        <Plus size={14} className="mr-1" /> Add Medicine
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                        Patient Name <span className="text-rose-600">*</span>
                      </label>
                      <Input
                        value={patientName}
                        className="bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-300 font-semibold cursor-not-allowed"
                        placeholder="e.g. John Doe"
                        disabled
                        readOnly
                      />
                    </div>

                    <div>
                      <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                        Start Date <span className="text-rose-600">*</span>
                      </label>
                      <Input
                        type="date"
                        value={startDate}
                        onChange={(e) => {
                          setStartDate(e.target.value);
                          if (formErrors.startDate) {
                            setFormErrors((prev) => ({ ...prev, startDate: '' }));
                          }
                        }}
                        className={`bg-white dark:bg-[#0b0f19] text-neutral-800 dark:text-white ${formErrors.startDate ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                        required
                      />
                      {formErrors.startDate && (
                        <p className="text-rose-600 text-[10px] mt-0.5">{formErrors.startDate}</p>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-neutral-100 pt-3 mt-3">
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 text-xs">
                        <Pill size={14} className="text-cyan-600" />
                        Prescribed Medicines ({editMedicines.length})
                      </h4>
                      <Button
                        type="button"
                        onClick={handleAddEditMedicine}
                        variant="outline"
                        className="border-cyan-600 text-cyan-600 hover:bg-cyan-50 text-[11px] py-1 px-2.5 h-7 flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        <Plus size={12} className="mr-0.5" /> Add Medicine
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {editMedicines.map((med, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 space-y-3 relative hover:border-neutral-300 dark:hover:border-white/20 transition-colors"
                      >
                        <div className="flex justify-between items-center pb-2 border-b border-neutral-200/70 dark:border-white/10">
                          <span className="font-bold text-xs text-neutral-800 dark:text-white flex items-center gap-1.5">
                            <span className="h-5 w-5 rounded-full bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 text-[10px] font-bold flex items-center justify-center">
                              {idx + 1}
                            </span>
                            Medicine #{idx + 1}
                          </span>
                          {editMedicines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveEditMedicine(idx)}
                              className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                              title="Remove Medicine"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                              Medicine Name <span className="text-rose-600">*</span>
                            </label>
                            <select
                              value={med.medicine_id ? String(med.medicine_id) : (medicinesList.find(m => (m.name || '').toLowerCase() === (med.medicine_name || '').toLowerCase())?.id ? String(medicinesList.find(m => (m.name || '').toLowerCase() === (med.medicine_name || '').toLowerCase())?.id) : '')}
                              onChange={(e) => {
                                const selectedId = e.target.value;
                                const found = medicinesList.find(m => String(m.id) === selectedId);
                                handleEditMedicineChange(idx, 'medicine_id', selectedId);
                                handleEditMedicineChange(idx, 'medicine_name', found?.name || found?.medicine_name || med.medicine_name);
                              }}
                              className={`w-full h-9 rounded-xl bg-white dark:bg-[#0b0f19] border ${formErrors[`med_${idx}_name`] ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'} px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white font-medium`}
                            >
                              <option value="">Select Medicine</option>
                              {medicinesList.map((m: any) => {
                                const medName = m.name || m.medicine_name || `Medicine #${m.id}`;
                                const extraInfo = m.generic_name && m.generic_name !== medName ? ` (${m.generic_name})` : '';
                                return (
                                  <option key={m.id} value={m.id}>
                                    {medName}{extraInfo}
                                  </option>
                                );
                              })}
                            </select>
                            {formErrors[`med_${idx}_name`] && (
                              <p className="text-rose-600 text-[10px] mt-0.5">{formErrors[`med_${idx}_name`]}</p>
                            )}
                          </div>

                          <div>
                            <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                              Dosage <span className="text-rose-600">*</span>
                            </label>
                            <Input
                              value={med.dosage}
                              onChange={(e) => handleEditMedicineChange(idx, 'dosage', e.target.value)}
                              className={`bg-white dark:bg-[#0b0f19] text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-9 text-xs ${formErrors[`med_${idx}_dosage`] ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                              placeholder="e.g. 500 mg / 1 tablet"
                              required
                            />
                            {formErrors[`med_${idx}_dosage`] && (
                              <p className="text-rose-600 text-[10px] mt-0.5">{formErrors[`med_${idx}_dosage`]}</p>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                              Frequency
                            </label>
                            {(() => {
                              const currentFreq = med.frequency || '';
                              const matchedOption = FREQUENCY_OPTIONS.find(
                                (opt) => opt.toLowerCase() === currentFreq.trim().toLowerCase()
                              );
                              const isCustomActive = Boolean(editCustomFreqRows[idx]) || (Boolean(currentFreq.trim()) && !matchedOption);
                              const selectValue = isCustomActive ? '__custom__' : (matchedOption ?? '');
                              return (
                                <>
                                  <select
                                    value={selectValue}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === '__custom__') {
                                        setEditCustomFreqRows((prev) => ({ ...prev, [idx]: true }));
                                        if (matchedOption) {
                                          handleEditMedicineChange(idx, 'frequency', '');
                                        }
                                      } else {
                                        setEditCustomFreqRows((prev) => ({ ...prev, [idx]: false }));
                                        handleEditMedicineChange(idx, 'frequency', val);
                                      }
                                    }}
                                    className={`w-full h-9 rounded-xl bg-white dark:bg-[#0b0f19] border px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white ${formErrors[`med_${idx}_frequency`] ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                                  >
                                    <option value="">Select Frequency</option>
                                    {FREQUENCY_OPTIONS.map((opt) => (
                                      <option key={opt} value={opt}>{opt}</option>
                                    ))}
                                    <option value="__custom__">Custom (X-X-X)</option>
                                  </select>
                                  {isCustomActive && (
                                    <Input
                                      value={currentFreq}
                                      onChange={(e) =>
                                        handleEditMedicineChange(idx, 'frequency', e.target.value.replace(/[^0-9-]/g, ''))
                                      }
                                      className={`mt-1.5 bg-white dark:bg-[#0b0f19] text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-8 text-xs ${formErrors[`med_${idx}_frequency`] ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                                      placeholder="e.g. 2-0-2 or 1-1-1-1"
                                    />
                                  )}
                                  {formErrors[`med_${idx}_frequency`] && (
                                    <p className="text-rose-600 text-[10px] mt-0.5">{formErrors[`med_${idx}_frequency`]}</p>
                                  )}
                                </>
                              );
                            })()}
                          </div>

                          <div>
                            <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                              Duration (Days) <span className="text-rose-600">*</span>
                            </label>
                            <Input
                              type="number"
                              min="1"
                              value={med.duration_days}
                              onKeyDown={(e) => {
                                if (e.key === '-' || e.key === '+' || e.key === '.' || e.key === 'e') {
                                  e.preventDefault();
                                }
                              }}
                              onChange={(e) => handleEditMedicineChange(idx, 'duration_days', e.target.value.replace(/\D/g, ''))}
                              className={`bg-white dark:bg-[#0b0f19] text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-9 text-xs ${formErrors[`med_${idx}_duration`] ? 'border-rose-400' : 'border-neutral-200 dark:border-white/10'}`}
                              placeholder="e.g. 5"
                              required
                            />
                            {formErrors[`med_${idx}_duration`] && (
                              <p className="text-rose-600 text-[10px] mt-0.5">{formErrors[`med_${idx}_duration`]}</p>
                            )}
                          </div>

                          <div>
                            <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                              Quantity
                            </label>
                            <Input
                              type="number"
                              min="1"
                              value={med.quantity}
                              onKeyDown={(e) => {
                                if (e.key === '-' || e.key === '+' || e.key === '.' || e.key === 'e') {
                                  e.preventDefault();
                                }
                              }}
                              onChange={(e) => handleEditMedicineChange(idx, 'quantity', e.target.value.replace(/\D/g, ''))}
                              className="bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-9 text-xs"
                              placeholder="e.g. 10"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                              Batch Number
                            </label>
                            <Input
                              value={med.batch_number || ''}
                              onChange={(e) => handleEditMedicineChange(idx, 'batch_number', e.target.value)}
                              className="bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-9 text-xs"
                              placeholder="e.g. BATCH-001"
                            />
                          </div>

                          <div>
                            <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                              Meal Timing
                            </label>
                            {(() => {
                              const mealOptions = ['Before Meal', 'After Meal', 'With Meal', 'Empty Stomach', 'Anytime'];
                              const curMeal = (med.meal_timing || '').trim();
                              const hasCustomMeal = Boolean(curMeal) && !mealOptions.some(opt => opt.toLowerCase() === curMeal.toLowerCase());
                              return (
                                <select
                                  value={med.meal_timing || ''}
                                  onChange={(e) => handleEditMedicineChange(idx, 'meal_timing', e.target.value)}
                                  className="w-full h-9 rounded-xl bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 px-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white"
                                >
                                  <option value="">Select Meal Timing</option>
                                  {hasCustomMeal && <option value={med.meal_timing}>{med.meal_timing}</option>}
                                  {mealOptions.map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              );
                            })()}
                          </div>

                          <div>
                            <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                              Time of Day
                            </label>
                            <TimeOfDayMultiSelect
                              value={med.time_of_day || ''}
                              onChange={(val) => handleEditMedicineChange(idx, 'time_of_day', val)}
                              compact
                            />
                          </div>
                        </div>

                        <div>
                          <label className="font-semibold text-neutral-500 dark:text-neutral-400 text-[11px] block mb-1">
                            Frequency / Instructions
                          </label>
                          <Input
                            value={med.instructions}
                            onChange={(e) => handleEditMedicineChange(idx, 'instructions', e.target.value)}
                            className="bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 h-9 text-xs"
                            placeholder="e.g. Take after breakfast and dinner"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div>
                <label className="font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">
                  General Instructions / Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full min-h-[80px] rounded-xl bg-neutral-50 dark:bg-white/5 border border-neutral-200 dark:border-white/10 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500"
                  placeholder="e.g. Take medicines after food and drink plenty of water"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                  className="border-neutral-200 text-neutral-700 hover:bg-neutral-50 dark:border-white/10 dark:text-neutral-300 dark:hover:bg-white/5"
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-cyan-600 hover:bg-cyan-700 text-white font-semibold"
                  disabled={submitting}
                >
                  {submitting ? 'Creating...' : modalMode === 'add' ? 'Create' : 'Save Changes'}
                </Button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* View Details Modal */}
      <AnimatePresence>
        {showViewModal && selectedPrescription && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-neutral-900/40 backdrop-blur-xs"
          >
            <GlassCard className="w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 shadow-2xl">
              <div className="flex justify-between items-center mb-6 border-b border-neutral-100 dark:border-white/5 pb-3">
                <h3 className="font-bold text-lg text-neutral-900 flex items-center gap-2 dark:text-white">
                  <ClipboardList className="text-cyan-600 dark:text-cyan-400" />
                  Prescription Details
                  {loadingDetail && <Loader2 size={14} className="animate-spin text-cyan-600 ml-2" />}
                </h3>
                <button onClick={() => setShowViewModal(false)} className="p-1.5 hover:bg-neutral-100 rounded-lg dark:hover:bg-white/5 cursor-pointer">
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 text-xs text-neutral-700 dark:text-neutral-300">
                <DetailViewBody onClose={() => setShowViewModal(false)}>
                  <DetailViewGrid>
                    <DetailViewField
                      label="Patient Name"
                      value={patientsMap[String(selectedPrescription.patient_id || selectedPrescription.patientId)] || selectedPrescription.patientName || 'Patient'}
                      fullWidth
                    />
                    <DetailViewField
                      label="Prescription Number"
                      value={selectedPrescription.prescription_number || selectedPrescription.id}
                      variant="highlight"
                    />
                    <DetailViewField
                      label="Status"
                      value={formatPrescriptionStatus(selectedPrescription.status ?? selectedPrescription.prescription_status)}
                    />
                    <DetailViewField
                      label="Date"
                      value={
                        (selectedPrescription.start_date ? String(selectedPrescription.start_date).split('T')[0] : '') ||
                        selectedPrescription.date ||
                        (selectedPrescription.created_at ? selectedPrescription.created_at.split('T')[0] : '')
                      }
                      variant="mono"
                    />
                    <DetailViewField
                      label="Prescription Status"
                      value={selectedPrescription.prescription_status ? formatPrescriptionStatus(selectedPrescription.prescription_status) : '—'}
                    />
                    <DetailViewField
                      label="Doctor Name"
                      value={doctorsMap[String(selectedPrescription.doctor_id || selectedPrescription.doctorId || selectedPrescription.prescribed_by)] || selectedPrescription.doctorName || 'Dr. Attending Physician'}
                      fullWidth
                    />
                  </DetailViewGrid>

                  {selectedPrescription.instructions && (
                    <div className="space-y-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">Instructions / Notes</span>
                      <p className="text-xs text-neutral-800 dark:text-neutral-200 bg-neutral-50 dark:bg-white/5 p-2.5 rounded-lg border border-neutral-100 dark:border-white/5 leading-relaxed whitespace-pre-line">
                        {selectedPrescription.instructions}
                      </p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">Medicines / Items</span>
                    <div className="border border-neutral-150 dark:border-white/10 rounded-xl overflow-x-auto">
                      <table className="w-full min-w-[960px] table-auto text-left border-collapse text-[11px]">
                        <thead>
                          <tr className="bg-neutral-50 dark:bg-white/5 border-b border-neutral-150 dark:border-white/10 text-neutral-500 dark:text-neutral-400 font-bold uppercase text-[9px] tracking-wider">
                            <th className="p-3">Medicine Name</th>
                            <th className="p-3">Batch No.</th>
                            <th className="p-3">Dosage</th>
                            <th className="p-3">Frequency</th>
                            <th className="p-3">Duration</th>
                            <th className="p-3 text-right">Qty</th>
                            <th className="p-3 text-right">Dispensed Qty</th>
                            <th className="p-3">Meal Timing</th>
                            <th className="p-3">Time of Day</th>
                            <th className="p-3">Instructions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-150 dark:divide-white/10">
                          {selectedPrescription.items && selectedPrescription.items.length > 0 ? (
                            selectedPrescription.items.map((item: any, idx: number) => (
                              <tr key={idx} className="hover:bg-neutral-50/50 dark:hover:bg-white/[0.03]">
                                <td className="p-3 font-semibold text-neutral-900 dark:text-white">
                                  {medicinesMap[String(item.medicine_id)] || item.medicine_name || `Medicine #${item.medicine_id}`}
                                </td>
                                <td className="p-3 font-mono text-neutral-700 dark:text-neutral-300">{item.batch_number || '—'}</td>
                                <td className="p-3 text-neutral-700 dark:text-neutral-300">{item.dosage}</td>
                                <td className="p-3 text-neutral-700 dark:text-neutral-300">{item.frequency}</td>
                                <td className="p-3 text-neutral-700 dark:text-neutral-300">{item.duration_days} Days</td>
                                <td className="p-3 text-right font-semibold text-neutral-900 dark:text-white">{item.quantity}</td>
                                <td className="p-3 text-right font-semibold text-neutral-700 dark:text-neutral-300">{item.dispensed_quantity ?? '—'}</td>
                                <td className="p-3 text-neutral-700 dark:text-neutral-300">{item.meal_timing || '—'}</td>
                                <td className="p-3 text-neutral-700 dark:text-neutral-300">{item.time_of_day || '—'}</td>
                                <td className="p-3 text-neutral-700 dark:text-neutral-300">{item.instructions || '—'}</td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={10} className="p-3 text-center text-neutral-400">No prescription items found.</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </DetailViewBody>
              </div>
            </GlassCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deleteConfirm !== null}
        title="Delete Prescription"
        description="Are you sure you want to delete this prescription? This action cannot be undone."
        itemLabel={deleteConfirm?.label}
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={executeConfirmedDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

    </ResponsiveLayout>
  );
}
