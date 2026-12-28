import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { normalizeAppLanguage } from '@/i18n';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import { AlertCircle, Ban, Calendar, CheckCircle2, ChevronDown, Clock, CreditCard, Download, FileDown, FileSpreadsheet, FileText, IndianRupee, Loader2, Lock, Pencil, PhoneCall, Plus, Receipt, RotateCcw, Search, Send, Trash2, Upload, User, Wallet, X, XCircle } from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { PageHeader } from '@/components/layout/PageHeader';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { DataTable, SearchFilterBar } from '@/modules/pharmacy/components';
import { StatCard } from '@/components/cards/StatCard';
import { StatusBadge } from '@/modules/pharmacy/components/StatusBadge';
import { useRoleNav } from '@/hooks/useRoleNav';
import { useApp } from '@/context/AppContext';
import { getApiErrorMessage, getInvoicePdfApi, listPatientsApi, listDoctorsApi, listAppointmentsApi, getTodayAppointmentsApi, fetchAllPaginatedApi, getDailyReportApi, getDoctorByIdApi, getAppointmentByIdApi, downloadBillingBulkTemplateApi, exportBillingsApi, uploadBillingBulkApi, clearApiCache } from '@/api/api';
import { mapApiAppointmentToFrontend, buildAppointmentNameLookups } from '@/data/appointments';
import { showApiError } from '@/utils/showApiError';
import * as XLSX from 'xlsx';
import { demoDoctors } from '@/data/doctors';
import type { BillSummaryDetail, ReceptionBill, ReceptionPaymentStatus } from '../types';
import { BillSummaryModal } from '../components';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { parseApiDate } from '@/components/ui/detail-view';
import {
  buildBillingDateParams,
  cancelReceptionBill,
  collectReceptionPayment,
  computeBillingStatsFromBills,
  deleteReceptionBill,
  fetchBillSummary,
  fetchDailyCollectionReport,
  fetchReceptionBills,
  generateBillSummary,
  getEffectiveReceptionBillStatus,
  isDeletedBillRecord,
  isPharmacyBill,
  isReceptionConsultationBill,
  matchesReceptionDateFilter,
  matchesReceptionStatusFilter,
  normalizePaymentStatus,
  processReceptionRefund,
  saveStoredLocalBill,
  sendBillToBillingDepartment,
  updateReceptionBill,
} from '../services/receptionBillingService';

import { getVisitStatusOverride } from '../data/mockVisits';
import { isAppointmentCompleted as isTokenAppointmentCompleted } from '../services/tokenService';
import { toast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


const PAYMENT_FILTERS = ['All', 'Pending', 'Paid', 'Partial', 'Cancelled', 'Overdue', 'Refunded'];
const DATE_FILTERS = ['All', 'Today', 'Yesterday', 'Last 1 Month', 'Last 3 Months', 'Quarterly', 'Yearly', 'Custom range'];

const COMPLETED_STATUS_TOKENS = new Set([
  'completed',
  'complete',
  'checked_out',
  'checked out',
  'checked-out',
  'done',
  'finished',
  'fulfilled',
  'served',
  'attended',
  'visited',
]);

const CANCELLED_STATUS_TOKENS = new Set([
  'cancelled',
  'canceled',
  'cancel',
  'no show',
  'noshow',
  'no_show',
  'absent',
]);

const isAppointmentCompleted = (appt: any): boolean => {
  if (!appt) return false;
  const override = appt.id ? getVisitStatusOverride(String(appt.id)) : null;
  const rawStatus = String(
    override ||
    (appt.appointment_status ??
      appt.status ??
      appt.visit_status ??
      appt.visitStatus ??
      appt.appointmentStatus ??
      appt.state ??
      '')
  ).trim().toLowerCase();

  if (CANCELLED_STATUS_TOKENS.has(rawStatus)) {
    return false;
  }

  if (COMPLETED_STATUS_TOKENS.has(rawStatus)) {
    return true;
  }

  // Match Token / Queue Management: queue_status='completed' or locally completed token
  const queueStatus = String(appt.queue_status ?? appt.queueStatus ?? appt.token_status ?? appt.tokenStatus ?? '').trim().toLowerCase();
  if (
    queueStatus === 'completed' ||
    queueStatus === 'complete' ||
    queueStatus === 'done' ||
    queueStatus === 'finished'
  ) {
    return true;
  }

  if (appt.id && isTokenAppointmentCompleted(String(appt.id))) {
    return true;
  }

  return false;
};

export function ReceptionBillingPage() {
  const { t, i18n } = useTranslation();
  const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
  const dateLocale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';

  const getDateFilterLabel = (filterVal: string) => {
    switch (filterVal) {
      case 'All': return t('receptionBilling.filters.allDates', 'All Dates');
      case 'Today': return t('receptionBilling.filters.today', 'Today');
      case 'Yesterday': return t('receptionBilling.filters.yesterday', 'Yesterday');
      case 'Last 1 Month': return t('receptionBilling.filters.last1Month', 'Last 1 Month');
      case 'Last 3 Months': return t('receptionBilling.filters.last3Months', 'Last 3 Months');
      case 'Quarterly': return t('receptionBilling.filters.quarterly', 'Quarterly');
      case 'Yearly': return t('receptionBilling.filters.yearly', 'Yearly');
      case 'Custom range': return t('receptionBilling.filters.customRange', 'Custom range');
      default: return filterVal;
    }
  };

  const getPaymentFilterLabel = (filterVal: string) => {
    switch (filterVal) {
      case 'All': return t('receptionBilling.filters.allStatus', 'All Status');
      case 'Pending': return t('billingPage.statuses.pending', 'Pending');
      case 'Paid': return t('billingPage.statuses.paid', 'Paid');
      case 'Partial': return t('billingPage.statuses.partiallyPaid', 'Partial');
      case 'Cancelled': return t('billingPage.statuses.cancelled', 'Cancelled');
      case 'Overdue': return t('billingPage.statuses.overdue', 'Overdue');
      case 'Refunded': return t('billingPage.statuses.refunded', 'Refunded');
      default: return filterVal;
    }
  };

  const { role } = useRoleNav();
  const location = useLocation();
  const { appointments: contextAppointments, patients, refreshAppointments } = useApp();
  const [apiAppointments, setApiAppointments] = useState<any[]>([]);
  const [loadingCompletedAppts, setLoadingCompletedAppts] = useState(false);
  const [bills, setBills] = useState<ReceptionBill[]>([]);
  const [billsLoaded, setBillsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [doctors, setDoctors] = useState<any[]>([]);

  const loadDoctors = useCallback(async () => {
    try {
      const res: any = await listDoctorsApi({ page: 1, size: 1000 });
      const rawObj = res?.data ?? res;
      let items = Array.isArray(rawObj)
        ? rawObj
        : (Array.isArray(rawObj?.items) ? rawObj.items : (Array.isArray(rawObj?.data) ? rawObj.data : []));

      const totalPages = Number(rawObj?.pages) || 1;
      if (totalPages > 1) {
        const more = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) => listDoctorsApi({ page: i + 2, size: 1000 }))
        );
        more.forEach((mRes: any) => {
          const mRaw = mRes?.data ?? mRes;
          const mItems = Array.isArray(mRaw)
            ? mRaw
            : (Array.isArray(mRaw?.items) ? mRaw.items : (Array.isArray(mRaw?.data) ? mRaw.data : []));
          items = [...items, ...mItems];
        });
      }

      const active = items.filter((d: any) => !d.is_deleted && !d.deleted);
      setDoctors(active);
      return active;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('All');
  const [apiPatients, setApiPatients] = useState<any[]>([]);
  const [deletedPatientIds, setDeletedPatientIds] = useState<Set<string>>(new Set());

  const loadPatients = useCallback(async () => {
    try {
      const res: any = await listPatientsApi({ page: 1, size: 100 });
      const rawObj = res?.data ?? res;
      let items = Array.isArray(rawObj)
        ? rawObj
        : (Array.isArray(rawObj?.items)
          ? rawObj.items
          : (Array.isArray(rawObj?.data) ? rawObj.data : []));

      const totalPages = Number(rawObj?.pages) || 1;
      if (totalPages > 1) {
        const more = await Promise.allSettled(
          Array.from({ length: Math.min(totalPages - 1, 20) }, (_, i) =>
            listPatientsApi({ page: i + 2, size: 100 })
          )
        );
        more.forEach((mRes) => {
          if (mRes.status !== 'fulfilled' || !mRes.value) return;
          const mRaw = (mRes.value as any)?.data ?? mRes.value;
          const mItems = Array.isArray(mRaw)
            ? mRaw
            : (Array.isArray(mRaw?.items)
              ? mRaw.items
              : (Array.isArray(mRaw?.data) ? mRaw.data : []));
          items = [...items, ...mItems];
        });
      }

      if (items.length > 0) {
        const activeList: any[] = [];
        const deletedIds = new Set<string>();

        items.forEach((p: any) => {
          const isDeleted = Boolean(p.is_deleted || p.deleted || String(p.status || '').toLowerCase() === 'deleted');
          const pid = String(p.id || p.dbId || p.patient_id || p.patientId || '').trim();
          const pCode = String(p.patient_code || p.patientCode || '').trim();
          const cleanDigits = pid.replace(/\D/g, '');

          if (isDeleted) {
            if (pid) deletedIds.add(pid.toLowerCase());
            if (cleanDigits) deletedIds.add(cleanDigits);
            if (pCode) deletedIds.add(pCode.toLowerCase());
          } else {
            activeList.push(p);
          }
        });

        setApiPatients(activeList);
        setDeletedPatientIds(deletedIds);
      }
    } catch (err) {
      console.warn("Failed to load patients for reception billing dropdown:", err);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const doctorsRef = useRef<any[]>([]);
  doctorsRef.current = doctors;
  const apiPatientsRef = useRef<any[]>([]);
  apiPatientsRef.current = apiPatients;
  const patientsRef = useRef<any[]>([]);
  patientsRef.current = patients;

  const loadFreshAppointments = useCallback(async () => {
    setLoadingCompletedAppts(true);
    try {
      clearApiCache('/appointments');
      const [completedRes, todayRes] = await Promise.allSettled([
        fetchAllPaginatedApi((params) => listAppointmentsApi(params), { status: 'completed' }, 25),
        getTodayAppointmentsApi(),
      ]);

      const rawItems: any[] = [];
      if (completedRes.status === 'fulfilled' && Array.isArray(completedRes.value)) {
        rawItems.push(...completedRes.value);
      }
      if (todayRes.status === 'fulfilled' && todayRes.value) {
        const rawToday = (todayRes.value as any)?.data ?? todayRes.value;
        const todayItems = Array.isArray(rawToday)
          ? rawToday
          : Array.isArray(rawToday?.items)
          ? rawToday.items
          : Array.isArray(rawToday?.data)
          ? rawToday.data
          : [];
        rawItems.push(...todayItems);
      }

      if (rawItems.length === 0) return;

      const lookupPatients = apiPatientsRef.current.length > 0 ? apiPatientsRef.current : patientsRef.current;
      const lookups = buildAppointmentNameLookups(lookupPatients, doctorsRef.current);

      const byId = new Map<string, any>();
      rawItems.forEach((raw: any) => {
        if (!raw || raw.is_deleted || raw.deleted) return;
        const mapped = mapApiAppointmentToFrontend(raw, lookups);
        const enriched = {
          ...mapped,
          patient_id: raw.patient_id ?? raw.patientId ?? mapped.patientId,
          patient_name: raw.patient_name ?? raw.patient_full_name ?? mapped.patientName,
          doctor_id: raw.doctor_id ?? raw.doctorId ?? mapped.doctorId,
          doctor_name: raw.doctor_name ?? mapped.doctorName,
          appointment_status: raw.appointment_status ?? raw.appointmentStatus ?? raw.status,
          queue_status: raw.queue_status ?? raw.queueStatus ?? raw.token_status ?? raw.tokenStatus,
          visit_status: raw.visit_status ?? raw.visitStatus,
          appointment_date: raw.appointment_date ?? raw.date ?? mapped.date,
          appointment_time: raw.appointment_time ?? raw.time ?? mapped.time,
          consultation_fee: raw.consultation_fee ?? raw.consultationFee ?? raw.fee ?? raw.doctor?.consultation_fee,
          is_deleted: Boolean(raw.is_deleted || raw.deleted),
        };
        const key = String(enriched.id || '').trim();
        if (!key) return;
        const prev = byId.get(key);
        if (!prev || (!isAppointmentCompleted(prev) && isAppointmentCompleted(enriched))) {
          byId.set(key, enriched);
        }
      });

      setApiAppointments(Array.from(byId.values()));
    } catch (err) {
      console.warn('Failed to fetch fresh completed appointments for billing:', err);
    } finally {
      setLoadingCompletedAppts(false);
    }
  }, []);

  useEffect(() => {
    void loadFreshAppointments();
  }, [loadFreshAppointments]);

  const appointments = useMemo(() => {
    const byId = new Map<string, any>();
    const addRecord = (rec: any, preferNew: boolean) => {
      if (!rec) return;
      const key = String(rec.id || '').trim();
      if (!key) return;
      const prev = byId.get(key);
      if (!prev) {
        byId.set(key, rec);
        return;
      }
      if (preferNew || (!isAppointmentCompleted(prev) && isAppointmentCompleted(rec))) {
        byId.set(key, { ...prev, ...rec });
      }
    };
    contextAppointments.forEach((a: any) => addRecord(a, false));
    apiAppointments.forEach((a: any) => addRecord(a, true));
    return Array.from(byId.values());
  }, [contextAppointments, apiAppointments]);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    const stateStatus = location.state?.status || location.state?.statusFilter || location.state?.paymentStatus;
    const searchParams = new URLSearchParams(location.search);
    const paramStatus = searchParams.get('status') || searchParams.get('statusFilter') || searchParams.get('payment_status');
    const targetStatus = stateStatus || paramStatus;

    if (targetStatus) {
      const normalized = normalizePaymentStatus(targetStatus);
      const matched = PAYMENT_FILTERS.find((f) => f.toLowerCase() === normalized.toLowerCase()) ||
        (String(targetStatus).toLowerCase() === 'all' ? 'All' : undefined);
      if (matched) {
        setStatusFilter(matched);
      }
    }

    const stateDate = location.state?.dateFilter || location.state?.date_filter || location.state?.date;
    const paramDate = searchParams.get('dateFilter') || searchParams.get('date_filter') || searchParams.get('date');
    const targetDate = stateDate || paramDate;

    if (targetDate) {
      const matchedDate = DATE_FILTERS.find((f) => f.toLowerCase() === targetDate.toLowerCase());
      if (matchedDate) {
        setDateFilter(matchedDate);
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
        setDateFilter('Custom range');
        setStartDate(targetDate);
        setEndDate(targetDate);
      }
    }

    const stateStart = location.state?.startDate || location.state?.start_date || location.state?.from;
    const paramStart = searchParams.get('startDate') || searchParams.get('start_date') || searchParams.get('from');
    const targetStart = stateStart || paramStart;

    const stateEnd = location.state?.endDate || location.state?.end_date || location.state?.to;
    const paramEnd = searchParams.get('endDate') || searchParams.get('end_date') || searchParams.get('to');
    const targetEnd = stateEnd || paramEnd;

    if (targetStart || targetEnd) {
      setDateFilter('Custom range');
      if (targetStart) setStartDate(targetStart);
      if (targetEnd) setEndDate(targetEnd);
    }
  }, [location.state, location.search]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryBill, setSummaryBill] = useState<BillSummaryDetail | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [uploadingBulk, setUploadingBulk] = useState(false);
  const [exportingBills, setExportingBills] = useState(false);
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);
  const bulkFileInputRef = useRef<HTMLInputElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const billingTableSectionRef = useRef<HTMLDivElement>(null);

  const handlePendingCardClick = useCallback(() => {
    setStatusFilter((prev) => (prev === 'Pending' ? 'All' : 'Pending'));
    billingTableSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setExportDropdownOpen(false);
      }
    };
    if (exportDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [exportDropdownOpen]);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [genPatientName, setGenPatientName] = useState('');
  const [genPatientId, setGenPatientId] = useState('');
  const [genAppointmentId, setGenAppointmentId] = useState('');
  const [genDoctorId, setGenDoctorId] = useState('');
  const [genFee, setGenFee] = useState('0');
  const [genTax, setGenTax] = useState('');
  const [genDiscountPercent, setGenDiscountPercent] = useState('0');
  const [genDiscount, setGenDiscount] = useState('0');
  const [genDueDate, setGenDueDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [genNotes, setGenNotes] = useState('');

  const resetGenerateForm = () => {
    setSelectedPatientId('');
    setGenPatientName('');
    setGenPatientId('');
    setGenAppointmentId('');
    setGenDoctorId('');
    setGenFee('0');
    setGenTax('');
    setGenDiscountPercent('0');
    setGenDiscount('0');
    setGenDueDate(new Date().toISOString().split('T')[0]);
    setGenNotes('');
  };

  const handleOpenGenerateModal = () => {
    resetGenerateForm();
    clearApiCache('/appointments');
    loadPatients();
    loadDoctors();
    void loadFreshAppointments();
    refreshAppointments?.();
    setGenerateOpen(true);
  };

  const handleCloseGenerateModal = () => {
    setGenerateOpen(false);
    resetGenerateForm();
  };

  interface ReceptionEditBillItem {
    description: string;
    quantity: number;
    unit_price: number | string;
    gst_rate: number;
    item_type: string;
  }

  const normalizeEditItemType = useCallback((raw?: string): string => {
    const val = String(raw || '').trim();
    const lower = val.toLowerCase();
    if (!lower || lower === 'consultation') return 'Consultation';
    if (lower === 'laboratory' || lower === 'lab' || lower === 'lab test' || lower === 'lab_test') return 'Laboratory';
    if (lower === 'pharmacy' || lower === 'medicine') return 'Pharmacy';
    if (lower === 'room rent' || lower === 'room_rent' || lower === 'ward' || lower === 'bed') return 'Room Rent';
    if (lower === 'surgery' || lower === 'procedure') return 'Surgery';
    return val;
  }, []);

  const buildEditItemsFromBill = useCallback((bill: ReceptionBill, fallbackGst: number): ReceptionEditBillItem[] => {
    const filtered = (bill.itemsList || []).filter((it) => {
      const t = String(it.itemType || '').toLowerCase();
      const d = String(it.description || '').toLowerCase();
      return t !== 'tax' && d !== 'tax' && t !== 'discount' && d !== 'discount';
    });
    if (filtered.length > 0) {
      return filtered.map((it) => ({
        description: it.description || 'Consultation Fee',
        quantity: Math.max(1, Number(it.quantity) || 1),
        unit_price: Number(it.unitPrice ?? 0),
        gst_rate: Number(it.gstRate ?? fallbackGst ?? 0),
        item_type: normalizeEditItemType(it.itemType),
      }));
    }
    return [
      {
        description: bill.doctorName ? `Consultation Fee - ${bill.doctorName}` : 'Consultation Fee',
        quantity: 1,
        unit_price: Number(bill.consultationFee ?? 0),
        gst_rate: Number(fallbackGst ?? 0),
        item_type: 'Consultation',
      },
    ];
  }, [normalizeEditItemType]);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<ReceptionBill | null>(null);
  const [loadingEditDetail, setLoadingEditDetail] = useState(false);
  const [editTax, setEditTax] = useState('0');
  const [editDiscountPercent, setEditDiscountPercent] = useState('0');
  const [editPaymentStatus, setEditPaymentStatus] = useState<ReceptionPaymentStatus>('Pending');
  const [editNotes, setEditNotes] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editItems, setEditItems] = useState<ReceptionEditBillItem[]>([]);
  const initialEditNotesRef = useRef<string>('');
  const editOpenSeqRef = useRef<number>(0);
  const editDirtyFieldsRef = useRef<Set<string>>(new Set());

  const minGenerateDueDate = useMemo(() => {
    if (genAppointmentId) {
      const appt: any = appointments.find((a) => String(a.id) === String(genAppointmentId));
      if (appt) {
        const rawDate = appt.createdAt || appt.created_at || appt.date || appt.appointmentDate || appt.appointment_date;
        if (rawDate) {
          const d = parseApiDate(rawDate);
          if (d && !isNaN(d.getTime())) {
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          }
          if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
            return rawDate.substring(0, 10);
          }
        }
      }
    }
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, [genAppointmentId, appointments]);

  const minEditDueDate = useMemo(() => {
    if (editingBill) {
      const rawDate = editingBill.createdAt || (editingBill as any).created_at;
      if (rawDate) {
        const d = parseApiDate(rawDate);
        if (d && !isNaN(d.getTime())) {
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
        if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
          return rawDate.substring(0, 10);
        }
      }
    }
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, [editingBill]);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Collect Payment, Process Refund, and Cancel Billing modal states
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [billForPayment, setBillForPayment] = useState<ReceptionBill | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState('Cash');
  const [collectTransactionRef, setCollectTransactionRef] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [billForRefund, setBillForRefund] = useState<ReceptionBill | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [billToCancel, setBillToCancel] = useState<ReceptionBill | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useOverlayScrollLockAny(generateOpen, deleteModalOpen, paymentModalOpen, refundModalOpen, cancelModalOpen);

  const getBillActionEligibility = (bill: ReceptionBill) => {
    const status = getEffectiveReceptionBillStatus(bill);
    const statusLower = String(status || '').toLowerCase();
    const total = Number(bill.totalAmount || 0);
    const paid = Number(bill.paidAmount || 0);
    const rawBalance = bill.balanceAmount;
    const balance =
      statusLower === 'paid' || statusLower === 'cancelled' || statusLower === 'canceled'
        ? 0
        : rawBalance !== undefined && rawBalance !== null
          ? Math.max(0, Number(rawBalance))
          : Math.max(0, total - paid);
    const isCancelled = statusLower === 'cancelled' || statusLower === 'canceled' || statusLower === 'void' || statusLower === 'voided';
    const existingRefund = Number(bill.refundAmount || 0);
    const isRefunded = statusLower === 'refunded' || (existingRefund > 0 && paid > 0 && existingRefund >= paid);
    const isPaid = statusLower === 'paid';
    return {
      total,
      paid,
      balance,
      status,
      isCancelled,
      isRefunded,
      isPaid,
      canCollect: balance > 0 && !isPaid && !isCancelled && !isRefunded,
      canRefund: paid > 0 && !isCancelled && !isRefunded,
      canCancel: !isPaid && !isCancelled && !isRefunded,
    };
  };

  const handleOpenCollectPayment = (bill: ReceptionBill) => {
    const { balance, canCollect } = getBillActionEligibility(bill);
    if (!canCollect) {
      toast.info('Payment collection is not available for this bill.');
      return;
    }
    setBillForPayment(bill);
    setCollectAmount(balance > 0 ? String(balance) : '');
    setCollectMethod(bill.paymentMode || 'Cash');
    setCollectTransactionRef('');
    setPaymentModalOpen(true);
  };

  const handleConfirmCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billForPayment) return;
    const { balance, canCollect } = getBillActionEligibility(billForPayment);
    if (!canCollect) {
      toast.error('Payment collection is not allowed for this bill.');
      return;
    }
    const amt = Number(collectAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error('Payment amount must be greater than 0.');
      return;
    }
    if (amt > balance + 0.01) {
      toast.error(`Amount cannot exceed the balance of Rs. ${balance.toLocaleString()}.`);
      return;
    }
    const method = collectMethod.trim();
    if (!method) {
      toast.error('Please select a payment method.');
      return;
    }

    setSubmittingPayment(true);
    setError(null);
    try {
      await collectReceptionPayment(billForPayment, {
        amount: amt,
        paymentMode: method,
        transactionReference: collectTransactionRef.trim() || undefined,
      });
      const label = billForPayment.billNumber || billForPayment.billId;
      showSuccess(`Payment of Rs. ${amt.toLocaleString()} collected for Bill #${label}`);
      toast.success(`Payment of Rs. ${amt.toLocaleString()} collected successfully.`);
      setPaymentModalOpen(false);
      setBillForPayment(null);
      await loadBills(false);
      loadDailyReport(dailyReportDate);
      if (summaryOpen && summaryBill) {
        const refreshed = await fetchBillSummary(summaryBill);
        if (refreshed) {
          refreshed.patientName = resolvePatientName(refreshed);
          setSummaryBill(refreshed);
        }
      }
    } catch (err: any) {
      showApiError(err, 'Failed to collect payment.');
      setError(getApiErrorMessage(err) || 'Failed to collect payment.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleOpenProcessRefund = (bill: ReceptionBill) => {
    const { paid, canRefund } = getBillActionEligibility(bill);
    if (!canRefund) {
      toast.info('Refund processing is not available for this bill.');
      return;
    }
    setBillForRefund(bill);
    setRefundAmount(paid > 0 ? String(paid) : '');
    setRefundReason('');
    setRefundModalOpen(true);
  };

  const handleConfirmProcessRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!billForRefund) return;
    const { paid, canRefund } = getBillActionEligibility(billForRefund);
    if (!canRefund) {
      toast.error('Refund processing is not allowed for this bill.');
      return;
    }
    const amt = Number(refundAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error('Refund amount must be greater than 0.');
      return;
    }
    if (amt > paid + 0.01) {
      toast.error(`Refund amount cannot exceed paid amount of Rs. ${paid.toLocaleString()}.`);
      return;
    }
    const reason = refundReason.trim();
    if (!reason) {
      toast.error('Refund reason is required.');
      return;
    }

    setSubmittingRefund(true);
    setError(null);
    try {
      await processReceptionRefund(billForRefund, {
        amount: amt,
        reason,
      });
      const label = billForRefund.billNumber || billForRefund.billId;
      showSuccess(`Refund of Rs. ${amt.toLocaleString()} processed for Bill #${label}`);
      toast.success(`Refund of Rs. ${amt.toLocaleString()} processed successfully.`);
      setRefundModalOpen(false);
      setBillForRefund(null);
      await loadBills(false);
      loadDailyReport(dailyReportDate);
      if (summaryOpen && summaryBill) {
        const refreshed = await fetchBillSummary(summaryBill);
        if (refreshed) {
          refreshed.patientName = resolvePatientName(refreshed);
          setSummaryBill(refreshed);
        }
      }
    } catch (err: any) {
      showApiError(err, 'Failed to process refund.');
      setError(getApiErrorMessage(err) || 'Failed to process refund.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleOpenCancelBill = (bill: ReceptionBill) => {
    const { canCancel } = getBillActionEligibility(bill);
    if (!canCancel) {
      toast.info('This bill cannot be cancelled.');
      return;
    }
    setBillToCancel(bill);
    setCancelModalOpen(true);
  };

  const handleConfirmCancelBill = async () => {
    if (!billToCancel) return;
    setCancelling(true);
    setError(null);
    try {
      await cancelReceptionBill(billToCancel);
      const label = billToCancel.billNumber || billToCancel.billId;
      showSuccess(`Bill #${label} cancelled successfully`);
      toast.success(`Bill #${label} cancelled successfully.`);
      setCancelModalOpen(false);
      setBillToCancel(null);
      await loadBills(false);
      loadDailyReport(dailyReportDate);
      if (summaryOpen && summaryBill) {
        const refreshed = await fetchBillSummary(summaryBill);
        if (refreshed) {
          refreshed.patientName = resolvePatientName(refreshed);
          setSummaryBill(refreshed);
        }
      }
    } catch (err: any) {
      showApiError(err, 'Failed to cancel bill.');
      setError(getApiErrorMessage(err) || 'Failed to cancel bill.');
    } finally {
      setCancelling(false);
    }
  };
  const [billToDelete, setBillToDelete] = useState<ReceptionBill | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleOpenDelete = (bill: ReceptionBill) => {
    setBillToDelete(bill);
    setDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!billToDelete) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteReceptionBill(billToDelete, billToDelete.id);

      const delId = billToDelete.id != null ? String(billToDelete.id) : '';
      const delBillId = String(billToDelete.billId || '').trim();
      const delBillNumber = String(billToDelete.billNumber || '').trim();

      // Immediately filter out the deleted bill from local UI state
      setBills((prev) => {
        const nextBills = prev.filter((b) => {
          const bId = b.id != null ? String(b.id) : '';
          const bBillId = String(b.billId || '').trim();
          const bBillNumber = String(b.billNumber || '').trim();
          if (delId && bId && bId === delId) return false;
          if (delBillId && bBillId && bBillId === delBillId) return false;
          if (delBillNumber && bBillNumber && bBillNumber === delBillNumber) return false;
          return true;
        });
        return nextBills;
      });

      showSuccess(`Bill #${billToDelete.billNumber || billToDelete.billId} deleted successfully`);
      toast.success(`Bill #${billToDelete.billNumber || billToDelete.billId} deleted successfully`);
      setDeleteModalOpen(false);
      if (summaryOpen) {
        setSummaryOpen(false);
        setSummaryBill(null);
      }
      setBillToDelete(null);
      await loadBills(false);
      loadDailyReport(dailyReportDate);
    } catch (err: any) {
      const msg = getApiErrorMessage(err) || 'Failed to delete bill.';
      setError(msg);
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  const cleanInitialNotes = (rawNotes?: string) => {
    if (!rawNotes) return '';
    const trimmed = String(rawNotes).trim();
    if (/^(appointment\s*(?:id)?\s*[:#-]?\s*\w+|reception bill summary)$/i.test(trimmed)) {
      return '';
    }
    return trimmed
      .replace(/\|\s*sent to billing department by reception/gi, '')
      .replace(/sent to billing department by reception/gi, '')
      .replace(/^[|;,\s-]+|[|;,\s-]+$/g, '')
      .trim();
  };

  const handleOpenEdit = async (bill: ReceptionBill) => {
    if (!isReceptionConsultationBill(bill)) {
      setBills((prev) => prev.filter((b) => b !== bill && b.billId !== bill.billId && b.id !== bill.id));
      toast.error('Only reception consultation bills can be edited in Reception Billing.');
      return;
    }

    const openSeq = ++editOpenSeqRef.current;
    editDirtyFieldsRef.current.clear();

    const fee = bill.consultationFee ?? 0;
    const disc = bill.discount ?? 0;
    const discPercent = bill.discountPercent ?? (fee > 0 ? (disc / fee) * 100 : 0);
    const initialTax = Number(bill.tax ?? 0);
    const cleanedBillNotes = cleanInitialNotes(bill.notes);

    setEditingBill(bill);
    setEditTax(String(initialTax));
    setEditDiscountPercent(String(Math.round(discPercent * 100) / 100));
    setEditPaymentStatus(getEffectiveReceptionBillStatus(bill));
    setEditNotes(cleanedBillNotes);
    initialEditNotesRef.current = cleanedBillNotes;
    setEditDueDate(bill.dueDate ? bill.dueDate.split('T')[0] : new Date().toISOString().split('T')[0]);
    setEditItems(buildEditItemsFromBill(bill, initialTax));
    setEditModalOpen(true);
    setLoadingEditDetail(true);

    try {
      const detail = await fetchBillSummary(bill);
      if (!detail || openSeq !== editOpenSeqRef.current) return;

      const mergedDetail: ReceptionBill = {
        ...bill,
        ...detail,
        patientName: bill.patientName || detail.patientName,
      };
      setEditingBill(mergedDetail);

      const detailFee = detail.consultationFee ?? bill.consultationFee ?? 0;
      const detailDisc = detail.discount ?? bill.discount ?? 0;
      const detailDiscPct = detail.discountPercent ?? (detailFee > 0 ? (detailDisc / detailFee) * 100 : 0);
      const detailTax = Number(detail.tax ?? bill.tax ?? 0);

      if (!editDirtyFieldsRef.current.has('tax')) {
        setEditTax(String(detailTax));
      }
      if (!editDirtyFieldsRef.current.has('discount')) {
        setEditDiscountPercent(String(Math.round(detailDiscPct * 100) / 100));
      }
      if (!editDirtyFieldsRef.current.has('status')) {
        setEditPaymentStatus(getEffectiveReceptionBillStatus(mergedDetail));
      }
      if (!editDirtyFieldsRef.current.has('dueDate') && detail.dueDate) {
        setEditDueDate(detail.dueDate.split('T')[0]);
      }
      if (!editDirtyFieldsRef.current.has('notes')) {
        const cleanedDetailNotes = cleanInitialNotes(detail.notes);
        setEditNotes(cleanedDetailNotes);
        initialEditNotesRef.current = cleanedDetailNotes;
      }
      if (!editDirtyFieldsRef.current.has('items')) {
        const resolvedTax = editDirtyFieldsRef.current.has('tax') ? (Number(editTax) || 0) : detailTax;
        setEditItems(buildEditItemsFromBill(mergedDetail, resolvedTax));
      }
    } catch {
      // Keep initial defaults
    } finally {
      if (openSeq === editOpenSeqRef.current) {
        setLoadingEditDetail(false);
      }
    }
  };

  const handleEditAddItem = () => {
    editDirtyFieldsRef.current.add('items');
    setEditItems((prev) => [
      ...prev,
      { description: '', quantity: 1, unit_price: 0, gst_rate: Number(editTax) || 0, item_type: 'Consultation' },
    ]);
  };

  const handleEditRemoveItem = (index: number) => {
    if (editItems.length <= 1) return;
    editDirtyFieldsRef.current.add('items');
    setEditItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleEditItemChange = (index: number, field: keyof ReceptionEditBillItem, value: any) => {
    editDirtyFieldsRef.current.add('items');
    setEditItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const editBillCalculations = useMemo(() => {
    if (!editingBill) return null;
    const subtotal = editItems.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
      0
    );
    const discountAmount = subtotal * ((Number(editDiscountPercent) || 0) / 100);
    const gstAmount = editItems.reduce(
      (sum, item) =>
        sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0) * ((Number(item.gst_rate) || 0) / 100),
      0
    );
    const grandTotal = Math.max(0, subtotal + gstAmount - discountAmount);
    const paidAmount = Number(editingBill.paidAmount ?? 0);
    const balanceAmount = Math.max(0, grandTotal - paidAmount);
    return {
      subtotal,
      discountAmount,
      gstAmount,
      grandTotal,
      paidAmount,
      balanceAmount,
    };
  }, [editingBill, editItems, editDiscountPercent]);

  const handleSaveEdit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editingBill) return;

    if (editItems.length === 0) {
      setError('At least one billing item is required.');
      return;
    }

    for (const item of editItems) {
      if (!String(item.description || '').trim()) {
        setError('Each billing item must have a description.');
        return;
      }
      if (!String(item.item_type || '').trim() || item.item_type === 'Other') {
        setError('Each billing item must specify a valid item type.');
        return;
      }
      const qty = Number(item.quantity);
      const price = Number(item.unit_price);
      const itemTax = Number(item.gst_rate);
      if (Number.isNaN(qty) || qty < 1) {
        setError('Item quantity must be at least 1.');
        return;
      }
      if (Number.isNaN(price) || price < 0) {
        setError('Item rate must be a non-negative number.');
        return;
      }
      if (Number.isNaN(itemTax) || itemTax < 0 || itemTax > 100) {
        setError('Item tax rate must be between 0 and 100.');
        return;
      }
    }

    const gstRate = Number(editTax) || 0;
    const discountPercent = Number(editDiscountPercent) || 0;

    if (Number.isNaN(gstRate) || gstRate < 0 || gstRate > 100) {
      setError('GST / Tax Rate must be between 0 and 100.');
      return;
    }
    if (Number.isNaN(discountPercent) || discountPercent < 0 || discountPercent > 100) {
      setError('Discount rate must be between 0 and 100.');
      return;
    }

    if (editDueDate && minEditDueDate && editDueDate < minEditDueDate) {
      toast.warning(`Due date cannot be earlier than bill creation date (${minEditDueDate}).`);
      setError(`Due date cannot be earlier than bill creation date (${minEditDueDate}).`);
      return;
    }

    const normalizedItems = editItems.map((it) => ({
      description: String(it.description).trim(),
      quantity: Math.max(1, Number(it.quantity) || 1),
      unit_price: Math.max(0, Number(it.unit_price) || 0),
      gst_rate: Math.max(0, Math.min(100, Number(it.gst_rate) || 0)),
      item_type: String(it.item_type).trim(),
    }));

    const computedSubtotal = Math.round(
      normalizedItems.reduce((sum, it) => sum + it.quantity * it.unit_price, 0) * 100
    ) / 100;
    const computedDiscountAmount = Math.round(computedSubtotal * (discountPercent / 100) * 100) / 100;

    setActionLoading(true);
    setError(null);

    try {
      const trimmedEditNotes = editNotes.trim();
      const notesChanged = trimmedEditNotes !== initialEditNotesRef.current;
      const success = await updateReceptionBill(editingBill, {
        consultationFee: computedSubtotal,
        gstRate,
        tax: gstRate,
        discountPercent,
        discount: computedDiscountAmount,
        paymentStatus: editPaymentStatus,
        notes: notesChanged ? trimmedEditNotes : undefined,
        dueDate: editDueDate,
        items: normalizedItems,
      });

      if (success) {
        showSuccess(`Bill #${editingBill.billNumber || editingBill.billId} updated successfully`);
        if (
          summaryBill &&
          (summaryBill.id === editingBill.id ||
            summaryBill.billId === editingBill.billId ||
            summaryBill.billNumber === editingBill.billNumber)
        ) {
          setSummaryBill(null);
        }
        setEditModalOpen(false);
        setEditingBill(null);
        await loadBills(false);
        loadDailyReport(dailyReportDate);
      } else {
        setError('Failed to update bill. Please try again.');
        await loadBills(false);
        loadDailyReport(dailyReportDate);
      }
    } catch (err: any) {
      const errMsg = getApiErrorMessage(err);
      const partialBill: ReceptionBill | undefined = err?.partialBill;
      await loadBills(false);
      loadDailyReport(dailyReportDate);
      if (partialBill) {
        saveStoredLocalBill(partialBill);
        setBills((prev) => prev.map(b => (b.id === partialBill.id || b.billId === partialBill.billId || b.billNumber === partialBill.billNumber) ? partialBill : b));
        setEditingBill(partialBill);
        setEditPaymentStatus(partialBill.paymentStatus);
        const stuckMsg = `Billing update stopped at backend state (Paid: Rs. ${(partialBill.paidAmount ?? 0).toLocaleString()}, Balance: Rs. ${(partialBill.balanceAmount ?? 0).toLocaleString()}, Status: ${partialBill.paymentStatus}): ${errMsg}`;
        setError(stuckMsg);
        toast.warning(stuckMsg);
      } else {
        setError(errMsg);
        toast.error(errMsg);
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleCallPatient = (bill: ReceptionBill) => {
    showSuccess(`Calling ${bill.patientName} regarding overdue bill #${bill.billNumber || bill.billId}...`);
  };

  const handleCancelOverdueBill = async (bill: ReceptionBill) => {
    if (!window.confirm(`Are you sure you want to cancel overdue bill #${bill.billNumber || bill.billId}?`)) {
      return;
    }
    setActionLoading(true);
    setError(null);
    try {
      const ok = await updateReceptionBill(bill, {
        paymentStatus: 'Cancelled',
        consultationFee: bill.consultationFee,
        tax: bill.tax,
        discount: bill.discount,
        discountPercent: bill.discountPercent,
      });
      if (ok) {
        showSuccess(`Overdue bill #${bill.billNumber || bill.billId} has been cancelled.`);
        await loadBills(false);
        loadDailyReport(dailyReportDate);
      } else {
        setError('Failed to cancel overdue bill. Please try again.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleTaxChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return;
    const taxNum = Number(clean);
    if (!isNaN(taxNum) && taxNum > 100) {
      setGenTax('100');
    } else {
      setGenTax(clean);
    }
  };

  const handleDiscountPercentChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return;
    let percent = Number(clean) || 0;
    if (percent > 100) {
      percent = 100;
      setGenDiscountPercent('100');
    } else {
      setGenDiscountPercent(clean);
    }
    const fee = Number(genFee) || 0;
    if (fee > 0 && percent >= 0) {
      const calculatedAmount = (fee * percent) / 100;
      setGenDiscount(calculatedAmount > 0 ? String(Math.round(calculatedAmount * 100) / 100) : '0');
    }
  };

  const handleDiscountChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return;
    let amount = Number(clean) || 0;
    const fee = Number(genFee) || 0;
    if (fee > 0 && amount > fee) {
      amount = fee;
      setGenDiscount(String(fee));
      setGenDiscountPercent('100');
      return;
    }
    setGenDiscount(clean);
    if (fee > 0 && amount >= 0) {
      const calculatedPercent = Math.min(100, (amount / fee) * 100);
      setGenDiscountPercent(calculatedPercent > 0 ? String(Math.round(calculatedPercent * 100) / 100) : '0');
    }
  };

  const isHardcodedDemoDoctor = (name: string): boolean => {
    if (!name) return false;
    const clean = name.toLowerCase().replace(/^(dr\.\s*)/i, '').trim();
    return (
      clean === 'swaroop yadav' ||
      clean === 'alexander ross' ||
      clean === 'sarah vance' ||
      clean === 'emily chen' ||
      clean === 'james wilson' ||
      clean === 'lisa park'
    );
  };

  const getAppointmentDoctorName = (appt: any, doctorsList: any[] = []): string => {
    if (!appt) return 'Doctor Not Assigned';

    const rawApptDocId = String(
      appt.doctorId ||
      appt.doctor_id ||
      appt.doctor?.id ||
      appt.doctor_info?.id ||
      ''
    ).trim();
    const cleanApptNum = rawApptDocId.replace(/\D/g, '');

    const effectiveDoctors = Array.isArray(doctorsList) && doctorsList.length > 0 ? doctorsList : doctors;

    // 1. First priority: match against real doctors list by ID or code
    if (rawApptDocId && effectiveDoctors.length > 0) {
      const matched = effectiveDoctors.find((d: any) => {
        const dId = String(d.id || d.doctorId || d.doctor_id || '').trim();
        const dUserId = String(d.user_id || d.userId || '').trim();
        const dCode = String(d.doctor_code || d.doctorCode || '').trim().toLowerCase();
        const cleanDId = dId.replace(/\D/g, '');
        const cleanDUserId = dUserId.replace(/\D/g, '');

        return Boolean(
          (dId && dId === rawApptDocId) ||
          (dUserId && dUserId === rawApptDocId) ||
          (dCode && dCode === rawApptDocId.toLowerCase()) ||
          (cleanApptNum && cleanDId && cleanApptNum === cleanDId) ||
          (cleanApptNum && cleanDUserId && cleanApptNum === cleanDUserId)
        );
      });

      if (matched) {
        const fullName = `${matched.first_name || ''} ${matched.last_name || ''}`.trim() ||
                          matched.name ||
                          matched.doctor_name ||
                          matched.full_name;
        if (fullName) {
          return fullName.toLowerCase().startsWith('dr.') ? fullName : `Dr. ${fullName}`;
        }
      }
    }

    // 2. Second priority: embedded doctor object on appointment
    if (appt.doctor && typeof appt.doctor === 'object') {
      const embeddedName = `${appt.doctor.first_name || ''} ${appt.doctor.last_name || ''}`.trim() ||
                           appt.doctor.name ||
                           appt.doctor.full_name;
      if (embeddedName && !isHardcodedDemoDoctor(embeddedName)) {
        return embeddedName.toLowerCase().startsWith('dr.') ? embeddedName : `Dr. ${embeddedName}`;
      }
    }

    // 3. Third priority: direct doctorName if not a placeholder or hardcoded demo name
    const directName = String(
      appt.doctorName ||
      appt.doctor_name ||
      appt.physician ||
      appt.physicianName ||
      ''
    ).trim();

    const isPlaceholder =
      !directName ||
      directName.toLowerCase() === 'unknown doctor' ||
      directName.toLowerCase() === 'doctor' ||
      directName.toLowerCase() === 'doctor #' ||
      directName.toLowerCase().startsWith('doctor #') ||
      /^(dr\.\s*)?doctor\s*#?\d+$/i.test(directName) ||
      /^(dr\.\s*)?#?\d+$/i.test(directName) ||
      /^(dr\.\s*)?undefined$/i.test(directName) ||
      /^(dr\.\s*)?null$/i.test(directName);

    if (!isPlaceholder) {
      if (!isHardcodedDemoDoctor(directName)) {
        return directName.toLowerCase().startsWith('dr.') ? directName : `Dr. ${directName}`;
      }
      // If it matches a demo name, check if a real doctor in doctors list actually has that name
      if (effectiveDoctors.length > 0) {
        const realDocMatch = effectiveDoctors.find((d: any) => {
          const dName = `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.name || '';
          return dName.toLowerCase().replace(/^(dr\.\s*)/i, '').trim() === directName.toLowerCase().replace(/^(dr\.\s*)/i, '').trim();
        });
        if (realDocMatch) {
          return directName.toLowerCase().startsWith('dr.') ? directName : `Dr. ${directName}`;
        }
      }
    }

    // 4. Fourth priority: match by specialty or department in real doctors list
    const apptSpecialty = String(appt.specialty || appt.department || appt.departmentId || '').toLowerCase();
    if (apptSpecialty && effectiveDoctors.length > 0) {
      const specialtyMatched = effectiveDoctors.find((d: any) => {
        const dSpec = String(d.specialization || d.specialty || d.department || '').toLowerCase();
        return dSpec && (dSpec.includes(apptSpecialty) || apptSpecialty.includes(dSpec));
      });
      if (specialtyMatched) {
        const sName = `${specialtyMatched.first_name || ''} ${specialtyMatched.last_name || ''}`.trim() ||
                      specialtyMatched.name ||
                      specialtyMatched.doctor_name;
        if (sName && !sName.toLowerCase().startsWith('doctor #')) {
          return sName.toLowerCase().startsWith('dr.') ? sName : `Dr. ${sName}`;
        }
      }
    }

    // 5. Final fallback: never show hardcoded fake doctor
    if (cleanApptNum) {
      return `Doctor #${cleanApptNum}`;
    }
    return 'Doctor Not Assigned';
  };

  const blockInvalidNumberKeys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['-', 'e', 'E', '+'].includes(e.key)) {
      e.preventDefault();
    }
  };

  const handleDoctorChange = async (docId: string) => {
    setGenDoctorId(docId);
    if (!docId) return;
    const cleanDocId = docId.replace(/\D/g, '');
    let doc = doctors.find((d: any) => {
      const dId = String(d.id || d.doctorId || d.doctor_id || '').trim();
      const cleanDId = dId.replace(/\D/g, '');
      return dId === docId || (cleanDocId && cleanDId && cleanDId === cleanDocId);
    });

    if (!doc && cleanDocId) {
      try {
        const res: any = await getDoctorByIdApi(cleanDocId);
        const docData = res?.data ?? res;
        if (docData && !docData.is_deleted && !docData.deleted) {
          doc = docData;
          setDoctors((prev) => {
            const exists = prev.some((d) => String(d.id) === String(docData.id));
            return exists ? prev : [...prev, docData];
          });
        }
      } catch (err) {
        console.warn('Failed to fetch doctor by ID from backend:', err);
      }
    }

    if (!doc) {
      doc = demoDoctors.find((d: any) => {
        const dId = String(d.id).trim();
        const cleanDId = dId.replace(/\D/g, '');
        return dId === docId || (cleanDocId && cleanDId && cleanDId === cleanDocId);
      });
    }

    if (doc) {
      const docFee = doc.consultation_fee ?? (doc as any).consultationFee ?? (doc as any).fee ?? (doc as any).consultation_charge ?? (doc as any).consultationCharge;
      if (docFee != null && !isNaN(Number(docFee)) && Number(docFee) > 0) {
        setGenFee(String(docFee));
        const percent = Number(genDiscountPercent) || 0;
        if (percent > 0) {
          const calculatedAmount = (Number(docFee) * percent) / 100;
          setGenDiscount(calculatedAmount > 0 ? String(Math.round(calculatedAmount * 100) / 100) : '0');
        }
      }
    }
  };

  const handleAppointmentChange = async (apptId: string) => {
    setGenAppointmentId(apptId);
    if (!apptId) {
      setGenFee('0');
      setGenDiscount('0');
      setGenDoctorId('');
      return;
    }

    const appt = patientAppointments.find((a) => String(a.id) === String(apptId)) || appointments.find((a) => String(a.id) === String(apptId));
    if (appt) {
      const apptPid = String(appt.patientId || (appt as any).patient_id || '').trim();
      if (!genPatientId && apptPid) {
        setGenPatientId(apptPid);
        setSelectedPatientId(apptPid);
      }
      if (!genPatientName) {
        const pName = appt.patientName || (appt as any).patient_name;
        if (pName) setGenPatientName(pName);
      }

      const rawDate = (appt as any).createdAt || (appt as any).created_at || (appt as any).date || (appt as any).appointmentDate || (appt as any).appointment_date;
      let apptDateStr = '';
      if (rawDate) {
        const d = parseApiDate(rawDate);
        if (d && !isNaN(d.getTime())) {
          apptDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        } else if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
          apptDateStr = rawDate.substring(0, 10);
        }
      }
      const todayStr = new Date().toISOString().split('T')[0];
      const validMinDate = apptDateStr || todayStr;
      if (genDueDate < validMinDate) {
        setGenDueDate(validMinDate);
      }

      // Ensure doctors list from backend is available
      let currentDoctors = doctors;
      if (!currentDoctors || currentDoctors.length === 0) {
        currentDoctors = await loadDoctors();
      }

      let fee: any =
        (appt as any).consultation_fee ??
        (appt as any).consultationFee ??
        (appt as any).fee ??
        (appt as any).doctor_fee ??
        (appt as any).doctorFee ??
        (appt as any).amount ??
        (appt as any).doctor?.consultation_fee ??
        (appt as any).doctor?.consultationFee ??
        (appt as any).doctor?.fee;

      const rawApptDocId = String(appt.doctorId || (appt as any).doctor_id || (appt as any).doctor?.id || '').trim();
      const apptDocId = rawApptDocId !== 'undefined' && rawApptDocId !== 'null' ? rawApptDocId : '';
      const cleanApptDocId = apptDocId.replace(/\D/g, '');

      const apptDoctorName = String(
        appt.doctorName ||
        (appt as any).doctor_name ||
        (appt as any).doctor?.name ||
        (appt as any).doctor?.full_name ||
        ''
      ).trim().toLowerCase().replace(/^(dr\.\s*)/i, '');

      // 1. Match doctor from backend doctors list by ID, user_id, code, or name
      let matchedDoc = currentDoctors.find((d: any) => {
        const dId = String(d.id || d.doctorId || d.doctor_id || '').trim();
        const dUserId = String(d.user_id || d.userId || '').trim();
        const dCode = String(d.doctor_code || d.doctorCode || '').trim().toLowerCase();
        const cleanDId = dId.replace(/\D/g, '');
        const cleanDUserId = dUserId.replace(/\D/g, '');

        const idMatches = Boolean(
          (dId && apptDocId && dId === apptDocId) ||
          (dUserId && apptDocId && dUserId === apptDocId) ||
          (dCode && apptDocId && dCode === apptDocId.toLowerCase()) ||
          (cleanApptDocId && cleanDId && cleanApptDocId === cleanDId) ||
          (cleanApptDocId && cleanDUserId && cleanApptDocId === cleanDUserId)
        );
        if (idMatches) return true;

        if (apptDoctorName) {
          const docFullName = `${d.first_name || ''} ${d.last_name || ''}`.trim().toLowerCase().replace(/^(dr\.\s*)/i, '');
          const docName = String(d.name || d.doctor_name || '').trim().toLowerCase().replace(/^(dr\.\s*)/i, '');
          if (docFullName && (docFullName === apptDoctorName || docFullName.includes(apptDoctorName) || apptDoctorName.includes(docFullName))) return true;
          if (docName && (docName === apptDoctorName || docName.includes(apptDoctorName) || apptDoctorName.includes(docName))) return true;
        }

        return false;
      });

      // 2. If not found in backend doctors list, but doc ID is known, fetch directly from backend API
      if (!matchedDoc && cleanApptDocId) {
        try {
          const docRes: any = await getDoctorByIdApi(cleanApptDocId);
          const docData = docRes?.data ?? docRes;
          if (docData && !docData.is_deleted && !docData.deleted) {
            matchedDoc = docData;
            setDoctors((prev) => {
              const exists = prev.some((d) => String(d.id) === String(docData.id));
              return exists ? prev : [...prev, docData];
            });
          }
        } catch (e) {
          console.warn('Failed to fetch doctor by ID from backend:', e);
        }
      }

      // 3. Fallback to demoDoctors if applicable
      if (!matchedDoc) {
        const demoDoc = demoDoctors.find((dd: any) => {
          const ddId = String(dd.id).trim().toLowerCase();
          const ddClean = ddId.replace(/\D/g, '');
          const ddName = String(dd.name).toLowerCase().replace(/^(dr\.\s*)/i, '').trim();
          return (
            (apptDocId && ddId === apptDocId.toLowerCase()) ||
            (cleanApptDocId && ddClean && cleanApptDocId === ddClean) ||
            (apptDoctorName && (ddName === apptDoctorName || ddName.includes(apptDoctorName) || apptDoctorName.includes(ddName)))
          );
        });
        if (demoDoc) {
          matchedDoc = demoDoc;
        }
      }

      // If matched, extract fee from the backend doctor
      if (matchedDoc) {
        setGenDoctorId(String(matchedDoc.id || matchedDoc.doctorId || matchedDoc.doctor_id));
        const docFee = matchedDoc.consultation_fee ?? (matchedDoc as any).consultationFee ?? (matchedDoc as any).fee ?? (matchedDoc as any).consultation_charge ?? (matchedDoc as any).consultationCharge;
        if (docFee != null && !isNaN(Number(docFee)) && Number(docFee) > 0) {
          fee = Number(docFee);
        }
      } else if (apptDocId) {
        setGenDoctorId(apptDocId);
      }

      // 4. If fee is still <= 0, query backend single appointment endpoint
      if (fee == null || isNaN(Number(fee)) || Number(fee) <= 0) {
        try {
          const cleanId = String(appt.id).replace(/\D/g, '') || String(appt.id);
          const res: any = await getAppointmentByIdApi(cleanId);
          const raw = res?.data ?? res;
          const apptDetail = (raw && typeof raw === 'object' && 'data' in raw && raw.data) ? raw.data : raw;
          if (apptDetail) {
            const apiFee = apptDetail.consultation_fee ?? apptDetail.consultationFee ?? apptDetail.fee ?? apptDetail.doctor_fee ?? apptDetail.doctorFee ?? apptDetail.amount ?? apptDetail.doctor?.consultation_fee ?? apptDetail.doctor?.consultationFee ?? apptDetail.doctor?.fee;
            if (apiFee != null && !isNaN(Number(apiFee)) && Number(apiFee) > 0) {
              fee = Number(apiFee);
            }
            const apiDocId = apptDetail.doctor_id ?? apptDetail.doctorId ?? apptDetail.doctor?.id;
            if (apiDocId && !matchedDoc) {
              const cleanDetailDocId = String(apiDocId).replace(/\D/g, '') || String(apiDocId);
              const foundInList = currentDoctors.find((d: any) => String(d.id) === String(apiDocId) || String(d.id).replace(/\D/g, '') === cleanDetailDocId);
              if (foundInList) {
                setGenDoctorId(String(foundInList.id));
                const fFee = foundInList.consultation_fee ?? foundInList.fee;
                if ((fee == null || Number(fee) <= 0) && fFee != null && Number(fFee) > 0) {
                  fee = Number(fFee);
                }
              } else {
                try {
                  const docRes: any = await getDoctorByIdApi(cleanDetailDocId);
                  const docData = docRes?.data ?? docRes;
                  if (docData) {
                    setGenDoctorId(String(docData.id));
                    const dFee = docData.consultation_fee ?? docData.fee;
                    if ((fee == null || Number(fee) <= 0) && dFee != null && Number(dFee) > 0) {
                      fee = Number(dFee);
                    }
                    setDoctors((prev) => {
                      const exists = prev.some((d) => String(d.id) === String(docData.id));
                      return exists ? prev : [...prev, docData];
                    });
                  }
                } catch (e) {
                  console.warn('Failed to fetch doctor detail from backend:', e);
                }
              }
            }
          }
        } catch (e) {
          console.warn('Failed to fetch single appointment detail from backend:', e);
        }
      }

      // 5. Final fallback fee: ensure positive number so billing doesn't error out
      const finalFee = (fee != null && !isNaN(Number(fee)) && Number(fee) > 0) ? Number(fee) : 500;
      setGenFee(String(finalFee));

      const percent = Number(genDiscountPercent) || 0;
      if (percent > 0) {
        const calculatedAmount = (finalFee * percent) / 100;
        setGenDiscount(calculatedAmount > 0 ? String(Math.round(calculatedAmount * 100) / 100) : '0');
      }
    }
  };

  const handlePatientChange = (patientId: string) => {
    setSelectedPatientId(patientId);
    if (!patientId) {
      setGenPatientName('');
      setGenPatientId('');
      setGenAppointmentId('');
      setGenDoctorId('');
      setGenFee('0');
      return;
    }

    const targetIdDigits = String(patientId).replace(/\D/g, '');
    const patient = patients.find((p) => String(p.id) === patientId || (targetIdDigits && String(p.id).replace(/\D/g, '') === targetIdDigits));
    const appt = appointments.find((a) => String(a.patientId) === patientId || (targetIdDigits && String(a.patientId).replace(/\D/g, '') === targetIdDigits));

    const name = patient?.name || appt?.patientName || `Patient #${patientId}`;
    setGenPatientName(name);
    setGenPatientId(patientId);
    setGenAppointmentId('');
    setGenDoctorId('');
    setGenFee('0');
    setGenDiscount('0');
  };

  const patientAppointments = useMemo(() => {
    if (!selectedPatientId) return [];
    const selStr = String(selectedPatientId).trim();
    const selNum = Number(selStr.replace(/\D/g, ''));

    return appointments.filter((a) => {
      const aStr = String(a.patientId || '').trim();
      const aNum = Number(aStr.replace(/\D/g, ''));
      const matchesPatient =
        (selStr && aStr && selStr === aStr) ||
        (!isNaN(selNum) && !isNaN(aNum) && selNum > 0 && selNum === aNum) ||
        (genPatientName && a.patientName && a.patientName.toLowerCase().trim() === genPatientName.toLowerCase().trim());

      return matchesPatient && isAppointmentCompleted(a);
    });
  }, [appointments, selectedPatientId, genPatientName]);

  const selectedApptDoctorName = useMemo(() => {
    // 1. If a doctor was selected in genDoctorId, use that doctor's name
    if (genDoctorId) {
      const doc = doctors.find((d: any) => {
        const dId = String(d.id || d.doctorId || d.doctor_id || '').trim();
        const cleanDocId = genDoctorId.replace(/\D/g, '');
        const cleanDId = dId.replace(/\D/g, '');
        return dId === genDoctorId || (cleanDocId && cleanDId && cleanDocId === cleanDId);
      });
      if (doc) {
        const dName = `${doc.first_name || ''} ${doc.last_name || ''}`.trim() || doc.name || doc.doctor_name;
        if (dName) {
          return dName.toLowerCase().startsWith('dr.') ? dName : `Dr. ${dName}`;
        }
      }
    }
    // 2. Otherwise resolve from appointment
    if (!genAppointmentId) return '';
    const appt = patientAppointments.find((a) => String(a.id) === String(genAppointmentId)) ||
                 appointments.find((a) => String(a.id) === String(genAppointmentId));
    if (!appt) return '';
    return getAppointmentDoctorName(appt, doctors);
  }, [genDoctorId, genAppointmentId, patientAppointments, appointments, doctors]);

  const allActivePatients = useMemo(() => {
    const map = new Map<string, any>();
    apiPatients.forEach((p: any) => {
      const isDel = Boolean(p.is_deleted || p.deleted || String(p.status || '').toLowerCase() === 'deleted');
      if (isDel) return;
      const pid = String(p.id || p.dbId || p.patient_id || p.patientId || '').trim();
      if (pid) map.set(pid, p);
    });

    patients.forEach((p: any) => {
      const isDel = Boolean(p.is_deleted || p.deleted || String(p.status || '').toLowerCase() === 'deleted');
      if (isDel) return;
      const pid = String(p.id || p.dbId || '').trim();
      if (pid && !map.has(pid)) map.set(pid, p);
    });

    return Array.from(map.values());
  }, [apiPatients, patients]);

  const activePatientRegistry = useMemo(() => {
    const idSet = new Set<string>();
    const digitSet = new Set<string>();
    const nameSet = new Set<string>();
    const codeSet = new Set<string>();

    allActivePatients.forEach((p: any) => {
      const pid = String(p.id || p.dbId || p.patient_id || p.patientId || '').trim();
      if (pid) {
        idSet.add(pid.toLowerCase());
        const digits = pid.replace(/\D/g, '');
        if (digits) digitSet.add(digits);
      }
      const code = String(p.patient_code || p.patientCode || '').trim();
      if (code) {
        codeSet.add(code.toLowerCase());
        const cDigits = code.replace(/\D/g, '');
        if (cDigits) digitSet.add(cDigits);
      }
      const fName = String(p.first_name || '').trim();
      const lName = String(p.last_name || '').trim();
      const name = String(p.name || `${fName} ${lName}`.trim()).trim().toLowerCase();
      if (name && name !== 'unknown patient') {
        nameSet.add(name);
      }
    });

    appointments.forEach((a: any) => {
      if (a.is_deleted || a.status === 'Cancelled') return;
      const aPid = String(a.patientId || a.patient_id || '').trim();
      const aPidDigits = aPid.replace(/\D/g, '');
      if (aPid && !deletedPatientIds.has(aPid.toLowerCase()) && !deletedPatientIds.has(aPidDigits)) {
        idSet.add(aPid.toLowerCase());
        if (aPidDigits) digitSet.add(aPidDigits);
      }
      const aName = String(a.patientName || a.patient_name || '').trim().toLowerCase();
      if (aName && aName !== 'unknown patient' && !aName.startsWith('patient #')) {
        nameSet.add(aName);
      }
    });

    return { idSet, digitSet, nameSet, codeSet };
  }, [allActivePatients, appointments, deletedPatientIds]);

  const isBillForExistingPatient = useCallback((b: ReceptionBill): boolean => {
    return !isDeletedBillRecord(b);
  }, []);

  const patientOptions = useMemo(() => {
    const map = new Map<string, { value: string; label: string; subLabel?: string; details?: string; badge?: string }>();

    // Collect identifiers for patients who have at least one Completed appointment
    const completedIdSet = new Set<string>();
    const completedDigitSet = new Set<string>();
    const completedNameSet = new Set<string>();

    const completedAppts = appointments.filter(
      (a: any) => !a?.is_deleted && isAppointmentCompleted(a)
    );

    completedAppts.forEach((a: any) => {
      const aPid = String(a.patientId || a.patient_id || '').trim();
      if (aPid) {
        completedIdSet.add(aPid.toLowerCase());
        const digits = aPid.replace(/\D/g, '');
        if (digits) completedDigitSet.add(digits);
      }
      const aName = String(a.patientName || a.patient_name || '').trim().toLowerCase();
      if (aName && aName !== 'unknown patient' && !aName.startsWith('patient #')) {
        completedNameSet.add(aName);
      }
    });

    const hasCompletedMatch = (pid: string, name: string, code: string) => {
      const pidLower = pid.toLowerCase();
      const pidDigits = pid.replace(/\D/g, '');
      const codeLower = code.toLowerCase();
      const codeDigits = code.replace(/\D/g, '');
      const nameLower = name.trim().toLowerCase();

      return (
        (pidLower && completedIdSet.has(pidLower)) ||
        (pidDigits && completedDigitSet.has(pidDigits)) ||
        (codeLower && completedIdSet.has(codeLower)) ||
        (codeDigits && completedDigitSet.has(codeDigits)) ||
        (nameLower && nameLower !== 'unknown patient' && completedNameSet.has(nameLower))
      );
    };

    // 1. Add active patients from registry who have at least one completed appointment
    allActivePatients.forEach((p: any) => {
      const pid = String(p.id || p.patient_id || p.patientId || p.dbId || '').trim();
      if (!pid) return;
      const name = p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || `Patient #${pid}`;
      const patientCode = p.patient_id || p.patient_code || p.patientCode || (String(pid).startsWith('P-') ? pid : `P-${pid}`);
      if (!hasCompletedMatch(pid, name, String(patientCode))) return;

      const phone = p.phone || p.contact_number || p.mobile || '';
      const badge = p.patient_type || p.status || p.admission_status || 'Outpatient';

      map.set(pid, {
        value: pid,
        label: name,
        subLabel: String(patientCode),
        details: phone ? `Phone: ${phone}` : undefined,
        badge: String(badge),
      });
    });

    // 2. Fallback: include any non-deleted patient present in completed appointments even if not in the active patients page
    completedAppts.forEach((a: any) => {
      const pid = String(a.patientId || a.patient_id || '').trim();
      if (!pid) return;
      const pidLower = pid.toLowerCase();
      const pidDigits = pid.replace(/\D/g, '');
      if (deletedPatientIds.has(pidLower) || (pidDigits && deletedPatientIds.has(pidDigits))) return;
      const alreadyMatched = Array.from(map.values()).some((opt) => {
        const optDigits = String(opt.value).replace(/\D/g, '');
        return opt.value.toLowerCase() === pidLower || (pidDigits && optDigits && optDigits === pidDigits);
      });
      if (alreadyMatched) return;

      const name = String(a.patientName || a.patient_name || '').trim() || `Patient #${pid}`;
      map.set(pid, {
        value: pid,
        label: name,
        subLabel: pid.startsWith('P-') ? pid : `P-${pid}`,
        badge: 'Completed',
      });
    });

    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [allActivePatients, appointments, deletedPatientIds]);

  const getTodayDateStr = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };

  const [dailyReportDate, setDailyReportDate] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  });
  const [dailyReport, setDailyReport] = useState<any>(null);
  const [dailyReportLoading, setDailyReportLoading] = useState<boolean>(false);

  const loadDailyReport = useCallback(async (targetDate?: string, currentFilter?: string, customStart?: string, customEnd?: string) => {
    setDailyReportLoading(true);
    try {
      const activeFilter = currentFilter !== undefined ? currentFilter : dateFilter;
      const activeStart = customStart !== undefined ? customStart : startDate;
      const activeEnd = customEnd !== undefined ? customEnd : endDate;
      const dateParams = buildBillingDateParams(activeFilter, activeStart, activeEnd);

      let reportParams: Record<string, any> = {};
      const norm = (activeFilter || '').toLowerCase().trim();

      if (norm === 'today') {
        const todayStr = getTodayDateStr();
        reportParams = { filter: 'today', filter_type: 'today', target_date: targetDate || todayStr, start_date: todayStr, end_date: todayStr };
      } else if (norm === 'yesterday') {
        const y = new Date();
        y.setDate(y.getDate() - 1);
        const yStr = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
        reportParams = { filter: 'yesterday', filter_type: 'yesterday', target_date: targetDate || yStr, start_date: yStr, end_date: yStr };
      } else if (norm === 'last 1 month' || norm === 'last 30 days' || norm === '30 days') {
        reportParams = { filter: 'last_30_days', filter_type: 'last_30_days', start_date: dateParams.start_date, end_date: dateParams.end_date };
      } else if (norm === 'last 3 months' || norm === '90 days') {
        reportParams = { filter: 'last_3_months', filter_type: 'last_3_months', start_date: dateParams.start_date, end_date: dateParams.end_date };
      } else if (norm === 'quarterly' || norm === 'quarter') {
        reportParams = { filter: 'quarterly', filter_type: 'quarterly', start_date: dateParams.start_date, end_date: dateParams.end_date };
      } else if (norm === 'yearly' || norm === 'year') {
        reportParams = { filter: 'yearly', filter_type: 'yearly', start_date: dateParams.start_date, end_date: dateParams.end_date };
      } else if (norm === 'custom' || norm === 'custom range' || activeStart || activeEnd) {
        reportParams = { filter: 'custom', filter_type: 'custom', start_date: dateParams.start_date || activeStart, end_date: dateParams.end_date || activeEnd };
      } else {
        const dateToFetch = targetDate || dailyReportDate || getTodayDateStr();
        reportParams = { target_date: dateToFetch };
      }

      clearApiCache('/billing');
      const res: any = await getDailyReportApi(reportParams);
      const rawData = res?.data ?? res;
      const inner = (rawData && typeof rawData === 'object' && 'data' in rawData && (rawData as any).data)
        ? (rawData as any).data
        : rawData;
      setDailyReport(inner || null);
    } catch (err) {
      console.warn('Failed to fetch daily collection report from billing API:', err);
    } finally {
      setDailyReportLoading(false);
    }
  }, [dateFilter, startDate, endDate, dailyReportDate]);

  useEffect(() => {
    loadDailyReport(dailyReportDate, dateFilter, startDate, endDate);
  }, [dailyReportDate, dateFilter, startDate, endDate, loadDailyReport]);

  // Synchronize daily report target date when page date filter changes
  useEffect(() => {
    if (dateFilter === 'Yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yStr = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
      setDailyReportDate(yStr);
    } else if (dateFilter === 'Today' || dateFilter === 'All') {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      setDailyReportDate(todayStr);
    } else if ((dateFilter === 'Custom' || dateFilter === 'Custom range') && startDate) {
      setDailyReportDate(startDate);
    }
  }, [dateFilter, startDate]);

  const loadBills = useCallback(
    async (showSpinner = true, overrideDateFilter?: string, overrideStartDate?: string, overrideEndDate?: string) => {
      if (showSpinner) setLoading(true);
      setError(null);
      try {
        const activeFilter = overrideDateFilter !== undefined ? overrideDateFilter : dateFilter;
        const activeStart = overrideStartDate !== undefined ? overrideStartDate : startDate;
        const activeEnd = overrideEndDate !== undefined ? overrideEndDate : endDate;

        const dateParams = buildBillingDateParams(activeFilter, activeStart, activeEnd);
        const queryParams: Record<string, any> = {
          page: 1,
          size: 100,
          sort_by: 'created_at',
          sort_order: 'desc',
          bill_type: 'consultation',
          ...dateParams,
        };

        clearApiCache('/billing');
        const data = await fetchReceptionBills(queryParams);
        setBills(data);
        setBillsLoaded(true);
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [dateFilter, startDate, endDate]
  );

  useEffect(() => {
    loadBills(true);
  }, [loadBills]);

  const effectiveStatsDate = useMemo(() => {
    const norm = String(dateFilter || 'All').toLowerCase().trim();
    if (norm === 'today' || norm === 'all') {
      return getTodayDateStr();
    }
    if (norm === 'yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      return `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
    }
    if ((norm === 'custom' || norm === 'custom range') && startDate) {
      return startDate;
    }
    return dailyReportDate;
  }, [dateFilter, startDate, dailyReportDate]);

  const stats = useMemo(() => {
    const validBills = bills
      .filter((b) => isReceptionConsultationBill(b))
      .filter(isBillForExistingPatient);
    return computeBillingStatsFromBills(validBills, effectiveStatsDate, {
      dateFilter,
      startDate,
      endDate,
    });
  }, [bills, isBillForExistingPatient, effectiveStatsDate, dateFilter, startDate, endDate]);

  const activeReportDate = effectiveStatsDate || dailyReport?.date || dailyReport?.target_date || dailyReportDate;

  const formattedReportDate = useMemo(() => {
    if (!activeReportDate) return '';
    try {
      const parts = activeReportDate.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        const obj = new Date(y, m, d);
        if (!isNaN(obj.getTime())) {
          return obj.toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' });
        }
      }
      const parsed = new Date(activeReportDate);
      if (!isNaN(parsed.getTime())) {
        return parsed.toLocaleDateString(dateLocale, { day: 'numeric', month: 'short', year: 'numeric' });
      }
    } catch {}
    return activeReportDate;
  }, [activeReportDate, dateLocale]);

  const isTodayReport = activeReportDate === getTodayDateStr();

  // Keep KPI summary cards synchronized with the UI reception bills list once loaded,
  // using reception-specific daily report fields only as initial pre-load fallback.
  const reportTodayTotalBill = useMemo(() => {
    if (billsLoaded) return stats.todayTotalBill ?? stats.todayRevenue;
    if (dailyReport?.reception_today_total_bill != null) return Number(dailyReport.reception_today_total_bill);
    if (dailyReport?.reception_total_bill != null) return Number(dailyReport.reception_total_bill);
    if (dailyReport?.reception_collection?.today_total_bill != null) return Number(dailyReport.reception_collection.today_total_bill);
    if (stats.todayTotalBill != null) return stats.todayTotalBill;
    return stats.todayRevenue;
  }, [billsLoaded, dailyReport, stats.todayTotalBill, stats.todayRevenue]);
  const reportRevenue = reportTodayTotalBill;

  const reportPaidBills = useMemo(() => {
    if (billsLoaded) return stats.paidBills;
    if (dailyReport?.reception_collection?.paid_count != null) return Number(dailyReport.reception_collection.paid_count);
    return stats.paidBills;
  }, [billsLoaded, dailyReport, stats.paidBills]);

  const reportTotalBills = useMemo(() => {
    if (billsLoaded) return stats.totalBills;
    if (dailyReport?.reception_today_bills_count != null) return Number(dailyReport.reception_today_bills_count);
    if (dailyReport?.reception_bills_count != null) return Number(dailyReport.reception_bills_count);
    if (dailyReport?.reception_collection?.today_bills_count != null) return Number(dailyReport.reception_collection.today_bills_count);
    if (dailyReport?.reception_collection?.bills_count != null) return Number(dailyReport.reception_collection.bills_count);
    return stats.totalBills;
  }, [billsLoaded, dailyReport, stats.totalBills]);

  const reportPendingPayments = useMemo(() => {
    if (billsLoaded) return stats.pendingPayments;
    if (dailyReport?.reception_collection?.pending_payments != null) return Number(dailyReport.reception_collection.pending_payments);
    return stats.pendingPayments;
  }, [billsLoaded, dailyReport, stats.pendingPayments]);

  const resolvePatientName = useCallback((b: Partial<ReceptionBill> & { patientName?: string; patientId?: string; appointmentId?: string }): string => {
    const bPatientId = String(b.patientId || '').trim();
    const bPatientDigits = bPatientId.replace(/\D/g, '');
    const bApptId = String(b.appointmentId || '').trim();
    const bApptDigits = bApptId.replace(/\D/g, '');

    const matchedPatient = allActivePatients.find((p: any) => {
      const pIdStr = String(p.id || p.dbId || '').trim();
      const pCodeStr = String(p.patient_code || p.patientCode || p.patient_id || '').trim();
      const pIdDigits = pIdStr.replace(/\D/g, '');
      const pCodeDigits = pCodeStr.replace(/\D/g, '');

      return (
        (bPatientId && (pIdStr === bPatientId || pCodeStr === bPatientId)) ||
        (bPatientDigits && (pIdDigits === bPatientDigits || pCodeDigits === bPatientDigits))
      );
    });

    if (matchedPatient) {
      const name = matchedPatient.name || `${matchedPatient.first_name || ''} ${matchedPatient.last_name || ''}`.trim();
      if (name && name !== 'Unknown Patient') return name;
    }

    if (bApptId) {
      const matchedAppt: any = (appointments as any[]).find((a: any) => {
        if (a.is_deleted || a.status === 'Cancelled') return false;
        const aIdStr = String(a.id || a.appointmentId || '').trim();
        const aIdDigits = aIdStr.replace(/\D/g, '');
        return (aIdStr && aIdStr === bApptId) || (aIdDigits && bApptDigits && aIdDigits === bApptDigits);
      });

      if (matchedAppt?.patientName && matchedAppt.patientName !== 'Unknown Patient') {
        return matchedAppt.patientName;
      }
    }

    if (b.patientName && b.patientName !== 'Unknown Patient' && !String(b.patientName).startsWith('Patient #')) {
      return b.patientName;
    }

    return bPatientId ? (String(bPatientId).startsWith('P-') ? `Patient ${bPatientId}` : `Patient #${bPatientId}`) : 'Unknown Patient';
  }, [allActivePatients, appointments]);

  const filtered = useMemo(() => {
    return bills
      .filter((b) => isReceptionConsultationBill(b))
      .filter(isBillForExistingPatient)
      .map((b) => {
        const resolvedName = resolvePatientName(b);
        return { ...b, patientName: resolvedName };
      })
      .filter((b) => {
        const matchesSearch =
          !search.trim() ||
          b.billId.toLowerCase().includes(search.toLowerCase()) ||
          (b.billNumber ?? '').toLowerCase().includes(search.toLowerCase()) ||
          b.patientName.toLowerCase().includes(search.toLowerCase()) ||
          (b.patientId ?? '').toLowerCase().includes(search.toLowerCase()) ||
          (b.appointmentId ?? '').toLowerCase().includes(search.toLowerCase()) ||
          (b.doctorName ?? '').toLowerCase().includes(search.toLowerCase()) ||
          (b.paymentMode ?? '').toLowerCase().includes(search.toLowerCase());

        const matchesStatus = matchesReceptionStatusFilter(b, statusFilter);

        const matchesDate = matchesReceptionDateFilter(
          b as unknown as Record<string, unknown>,
          dateFilter,
          startDate,
          endDate
        );

        if (!isReceptionConsultationBill(b)) return false;

        return matchesSearch && matchesStatus && matchesDate;
      })
      .sort((a, b) => {
        const da = a.createdAt ? new Date(a.createdAt).getTime() : (a.billDate ? new Date(a.billDate).getTime() : 0);
        const db = b.createdAt ? new Date(b.createdAt).getTime() : (b.billDate ? new Date(b.billDate).getTime() : 0);
        return db - da;
      });
  }, [bills, search, statusFilter, dateFilter, startDate, endDate, isBillForExistingPatient, resolvePatientName]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleViewSummary = async (billOrId: ReceptionBill | string | number) => {
    const billObj = typeof billOrId === 'object'
      ? billOrId
      : bills.find((b) => b.billId === String(billOrId) || String(b.id) === String(billOrId) || b.billNumber === String(billOrId));

    if (billObj && !isReceptionConsultationBill(billObj)) {
      setBills((prev) => prev.filter((b) => b !== billObj && b.billId !== billObj.billId && b.id !== billObj.id));
      toast.error('Only reception consultation bills can be viewed in Reception Billing.');
      return;
    }

    setSummaryOpen(true);
    setSummaryLoading(true);
    setSummaryBill(null);
    try {
      const targetParam = billObj || billOrId;
      const detail = await fetchBillSummary(targetParam);
      if (!detail || !isReceptionConsultationBill(detail)) {
        setSummaryOpen(false);
        setSummaryLoading(false);
        if (billObj) {
          setBills((prev) => prev.filter((b) => b !== billObj && b.billId !== billObj.billId && b.id !== billObj.id));
        }
        toast.error('Only reception consultation bills can be viewed in Reception Billing.');
        return;
      }
      if (detail && isBillForExistingPatient(detail)) {
        detail.patientName = resolvePatientName(detail);
        setSummaryBill(detail);
        // Sync bills table row with authoritative backend detail
        setBills((prev) =>
          prev.map((b) => {
            const matches =
              (detail.id != null && b.id != null && b.id === detail.id) ||
              (detail.billId && b.billId === detail.billId) ||
              (detail.billNumber && b.billNumber === detail.billNumber);
            if (matches) {
              return {
                ...b,
                paidAmount: detail.paidAmount,
                balanceAmount: detail.balanceAmount,
                paymentStatus: detail.paymentStatus,
                totalAmount: detail.totalAmount,
                consultationFee: detail.consultationFee,
              };
            }
            return b;
          })
        );
      } else {
        const local = billObj || bills.find((b) => b.billId === String(billOrId) || String((b as any).id) === String(billOrId));
        if (local && !isReceptionConsultationBill(local)) {
          setSummaryOpen(false);
          setSummaryLoading(false);
          setBills((prev) => prev.filter((b) => b !== local && b.billId !== local.billId && b.id !== local.id));
          toast.error('Only reception consultation bills can be viewed in Reception Billing.');
          return;
        }
        if (local && isBillForExistingPatient(local)) {
          const resolvedName = resolvePatientName(local);
          setSummaryBill({ ...local, patientName: resolvedName, additionalCharges: [] });
        } else {
          setSummaryOpen(false);
          toast.error('Billing record not found or patient record has been removed.');
        }
      }
    } catch (err: any) {
      const errMsg = getApiErrorMessage(err) || '';
      if (errMsg.toLowerCase().includes('not found')) {
        toast.error('Billing record not found or has been removed.');
      } else {
        setError(errMsg);
      }
      setSummaryOpen(false);
    } finally {
      setSummaryLoading(false);
    }
  };

  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  const handleDownloadInvoice = async (bill: ReceptionBill | BillSummaryDetail) => {
    if (!isReceptionConsultationBill(bill)) {
      toast.error('Only reception consultation invoices can be downloaded from Reception Billing.');
      return;
    }
    const downloadKey = bill.billNumber || bill.billId || String(bill.id || '');
    setDownloadingInvoiceId(downloadKey);
    try {
      let isRealPdfBlob = false;
      let pdfBlob: Blob | null = null;
      try {
        const targetId: string | number = bill.id != null ? bill.id : (bill.billId && /^\d+$/.test(bill.billId) ? Number(bill.billId) : (bill.billNumber || bill.billId || downloadKey));
        const res = await getInvoicePdfApi(targetId, { source: 'billing' });
        if (res && (res.data || res instanceof Blob)) {
          const rawData = res.data ?? res;
          if (rawData instanceof Blob && rawData.size > 10) {
            pdfBlob = rawData;
            isRealPdfBlob = true;
          }
        }
      } catch {
        // Fallback for local bills
      }

      if (isRealPdfBlob && pdfBlob) {
        const isPdf = pdfBlob.type.includes('pdf');
        const ext = isPdf ? 'pdf' : 'html';
        const url = window.URL.createObjectURL(pdfBlob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `Invoice_${downloadKey}.${ext}`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        showSuccess(`Invoice #${downloadKey} downloaded successfully.`);
        return;
      }

      const fee = bill.consultationFee || 0;
      const taxRate = bill.tax || 0;
      const gstAmt = (fee * taxRate) / 100;
      const disc = bill.discount || 0;
      const total = bill.totalAmount || Math.max(0, fee - disc + gstAmt);
      const paid = bill.paidAmount ?? (bill.paymentStatus === 'Paid' ? total : 0);
      const balance = bill.balanceAmount ?? Math.max(0, total - paid);
      const billDateStr = bill.createdAt ? new Date(bill.createdAt).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');

      const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice_${downloadKey}</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #1e293b; max-width: 800px; margin: 0 auto; background-color: #fff; }
    .invoice-card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #3b82f6; padding-bottom: 20px; margin-bottom: 24px; }
    .brand { font-size: 24px; font-weight: 800; color: #1e3a8a; letter-spacing: -0.5px; }
    .sub-brand { font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; margin-top: 2px; }
    .inv-title { font-size: 20px; font-weight: 700; color: #0f172a; text-align: right; }
    .inv-no { font-size: 13px; font-family: monospace; color: #3b82f6; font-weight: 600; text-align: right; margin-top: 4px; }
    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 28px; background: #f8fafc; padding: 16px; border-radius: 8px; border: 1px solid #f1f5f9; }
    .info-group { font-size: 13px; line-height: 1.6; }
    .info-label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 2px; }
    .info-val { font-weight: 600; color: #0f172a; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 28px; }
    .table th { background: #f1f5f9; text-align: left; padding: 10px 14px; font-size: 11px; text-transform: uppercase; color: #475569; font-weight: 700; border-bottom: 1px solid #cbd5e1; }
    .table td { padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-size: 13px; color: #334155; }
    .table tr.total-row td { font-weight: 700; font-size: 14px; color: #0f172a; background: #f8fafc; border-top: 2px solid #cbd5e1; border-bottom: 2px solid #cbd5e1; }
    .summary-box { display: flex; justify-content: flex-end; margin-bottom: 28px; }
    .summary-table { width: 280px; font-size: 13px; }
    .summary-table td { padding: 6px 10px; }
    .summary-table .final-total { font-weight: 800; font-size: 16px; color: #1e3a8a; border-top: 2px solid #cbd5e1; padding-top: 8px; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; text-transform: uppercase; }
    .badge-paid { background: #dcfce7; color: #166534; }
    .badge-pending { background: #fef9c3; color: #854d0e; }
    .badge-overdue { background: #fee2e2; color: #991b1b; }
    .footer { text-align: center; border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 12px; color: #94a3b8; }
    @media print {
      body { padding: 0; }
      .invoice-card { border: none; box-shadow: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="invoice-card">
    <div class="header">
      <div>
        <div class="brand">NexaCare 360</div>
        <div class="sub-brand">Healthcare Management System</div>
      </div>
      <div>
        <div class="inv-title">CONSULTATION INVOICE</div>
        <div class="inv-no">#${downloadKey}</div>
      </div>
    </div>

    <div class="info-grid">
      <div class="info-group">
        <div class="info-label">Patient Details</div>
        <div class="info-val">${bill.patientName}</div>
        <div>Patient ID: ${bill.patientId}</div>
      </div>
      <div class="info-group">
        <div class="info-label">Billing Details</div>
        <div>Date: ${billDateStr}</div>
        <div>Payment Mode: ${bill.paymentMode || 'Cash'}</div>
        <div style="margin-top: 4px;">
          <span class="badge ${bill.paymentStatus === 'Paid' ? 'badge-paid' : bill.paymentStatus === 'Overdue' ? 'badge-overdue' : 'badge-pending'}">${bill.paymentStatus}</span>
        </div>
      </div>
    </div>

    <table class="table">
      <thead>
        <tr>
          <th>Description</th>
          <th style="text-align: right;">Amount (Rs.)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Consultation Fee</td>
          <td style="text-align: right; font-family: monospace; font-weight: 600;">Rs. ${fee.toLocaleString()}</td>
        </tr>
        <tr>
          <td>Discount (${bill.discountPercent || 0}%)</td>
          <td style="text-align: right; font-family: monospace; font-weight: 600;">-Rs. ${disc.toLocaleString()}</td>
        </tr>
        <tr>
          <td>GST (${taxRate}%)</td>
          <td style="text-align: right; font-family: monospace; font-weight: 600;">+Rs. ${(Math.round(gstAmt * 100) / 100).toLocaleString()}</td>
        </tr>
        <tr class="total-row">
          <td>Total Payable</td>
          <td style="text-align: right; font-family: monospace; font-weight: 700;">Rs. ${total.toLocaleString()}</td>
        </tr>
      </tbody>
    </table>

    <div class="summary-box">
      <table class="summary-table">
        <tr>
          <td>Paid Amount:</td>
          <td style="text-align: right; font-family: monospace; font-weight: 600;">Rs. ${paid.toLocaleString()}</td>
        </tr>
        <tr>
          <td>Balance Due:</td>
          <td style="text-align: right; font-family: monospace; font-weight: 600;">Rs. ${balance.toLocaleString()}</td>
        </tr>
        <tr class="final-total">
          <td>Total Amount:</td>
          <td style="text-align: right; font-family: monospace;">Rs. ${total.toLocaleString()}</td>
        </tr>
      </table>
    </div>

    ${(() => {
          const n = cleanInitialNotes(bill.notes);
          return n ? `<div style="margin-bottom: 24px; padding: 12px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 12px; color: #334155;"><div style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 2px;">Notes</div><div>${n}</div></div>` : '';
        })()}

    <div class="footer">
      <p>Thank you for choosing NexaCare 360 Healthcare!</p>
      <p style="font-size: 10px; margin-top: 4px;">This is a computer generated invoice and does not require a physical signature.</p>
    </div>
  </div>
</body>
</html>`;

      // 1. Trigger PDF document download
      const htmlBlob = new Blob([htmlContent], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(htmlBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `Invoice_${downloadKey}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      // 2. Open print window for immediate print / save to PDF
      const printWin = window.open('', '_blank');
      if (printWin) {
        printWin.document.write(htmlContent);
        printWin.document.close();
        setTimeout(() => {
          try {
            printWin.print();
          } catch {
            // print dialog error fallback
          }
        }, 300);
      }

      showSuccess(`Invoice #${downloadKey} downloaded in PDF format.`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const handleGenerate = async () => {
    if (!selectedPatientId || !genPatientId.trim() || !genPatientName.trim()) {
      toast.warning('Patient selection is mandatory.');
      setError('Patient selection is mandatory. Please select a patient.');
      return;
    }

    if (!genAppointmentId || !genAppointmentId.trim()) {
      toast.warning('Appointment selection is mandatory. Please select a completed appointment.');
      setError('Appointment selection is mandatory. Please select a completed appointment.');
      return;
    }

    const selectedAppt = appointments.find((a) => String(a.id) === String(genAppointmentId));
    if (!selectedAppt || !isAppointmentCompleted(selectedAppt)) {
      toast.warning('Bills can only be generated for completed appointments.');
      setError('Bills can only be generated for completed appointments.');
      return;
    }

    if (!genFee.trim()) {
      setError('Consultation fee is required.');
      return;
    }

    // Check if a bill has already been generated for this specific appointment
    const targetApptId = genAppointmentId.trim();
    const targetApptDigits = targetApptId.replace(/\D/g, '');
    const hasBillForAppt = bills.some((b) => {
      if (!b.appointmentId) return false;
      const bApptId = String(b.appointmentId).trim();
      const bApptDigits = bApptId.replace(/\D/g, '');
      return (bApptId && bApptId === targetApptId) || (bApptDigits && targetApptDigits && bApptDigits === targetApptDigits);
    });

    if (hasBillForAppt) {
      toast.warning('A bill has already been generated for this appointment.');
      setError('A bill has already been generated for this appointment.');
      return;
    }
    const fee = Number(genFee);
    if (Number.isNaN(fee) || fee <= 0) {
      setError('Consultation fee must be a positive number.');
      return;
    }
    const gstRate = Number(genTax) || 0;
    const discountPercent = Number(genDiscountPercent) || 0;
    const discount = Number(genDiscount) || 0;
    if (Number.isNaN(gstRate) || gstRate < 0) {
      setError('GST Rate must be a non-negative number.');
      return;
    }
    if (Number.isNaN(discountPercent) || discountPercent < 0 || discountPercent > 100) {
      setError('Discount percent must be between 0 and 100.');
      return;
    }
    if (Number.isNaN(discount) || discount < 0) {
      setError('Discount must be a non-negative number.');
      return;
    }

    if (genDueDate && minGenerateDueDate && genDueDate < minGenerateDueDate) {
      toast.warning(`Due date cannot be earlier than appointment date (${minGenerateDueDate}).`);
      setError(`Due date cannot be earlier than appointment date (${minGenerateDueDate}).`);
      return;
    }

    setActionLoading(true);
    try {
      const created = await generateBillSummary({
        patientId: genPatientId.trim(),
        patientName: genPatientName.trim(),
        appointmentId: genAppointmentId.trim() || undefined,
        doctorId: genDoctorId || undefined,
        doctorName: selectedApptDoctorName || undefined,
        consultationFee: fee,
        tax: gstRate,
        discountPercent,
        discount,
        paidAmount: 0,
        dueDate: genDueDate || new Date().toISOString().split('T')[0],
        notes: genNotes.trim() || undefined,
      });
      if (created) {
        saveStoredLocalBill(created);
        setBills((prev) => [created, ...prev.filter(b => b.billId !== created.billId && b.billNumber !== created.billNumber)]);
        showSuccess(`Bill summary generated for ${created.patientName}`);
        handleCloseGenerateModal();
        setSearch('');
        if (dateFilter !== 'All' && dateFilter !== 'Today') {
          setDateFilter('Today');
        }
        if (statusFilter !== 'All' && statusFilter !== created.paymentStatus) {
          setStatusFilter('All');
        }
        await loadBills(false);
        loadDailyReport(dailyReportDate);
      }
    } catch (err: any) {
      const errMsg = getApiErrorMessage(err);
      const partialBill: ReceptionBill | undefined = err?.partialBill;
      if (partialBill) {
        saveStoredLocalBill(partialBill);
        setBills((prev) => [
          partialBill,
          ...prev.filter(b => b.billId !== partialBill.billId && b.billNumber !== partialBill.billNumber && b.id !== partialBill.id)
        ]);
        handleCloseGenerateModal();
        setSearch('');
        if (dateFilter !== 'All' && dateFilter !== 'Today') {
          setDateFilter('Today');
        }
        if (statusFilter !== 'All' && statusFilter !== partialBill.paymentStatus) {
          setStatusFilter('All');
        }
        await loadBills(false);
        loadDailyReport(dailyReportDate);
        const stuckMsg = `Bill created on server as ${partialBill.paymentStatus} (Paid: Rs. ${(partialBill.paidAmount ?? 0).toLocaleString()}, Balance: Rs. ${(partialBill.balanceAmount ?? 0).toLocaleString()}), but payment collection could not be completed: ${errMsg}`;
        setError(stuckMsg);
        toast.warning(stuckMsg);
      } else {
        await loadBills(false);
        setError(errMsg);
        toast.error(errMsg);
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendToBilling = async (billOrId: ReceptionBill | string | number) => {
    setActionLoading(true);
    setError(null);
    try {
      const billObj = typeof billOrId === 'object'
        ? billOrId
        : bills.find((b) => b.billId === String(billOrId) || String(b.id) === String(billOrId) || b.billNumber === String(billOrId));
      const targetParam = billObj || billOrId;
      const success = await sendBillToBillingDepartment(targetParam);
      if (success) {
        const billIdKey = typeof billOrId === 'object' ? billOrId.billId : String(billOrId);
        setBills((prev) =>
          prev.map((b) => (b.billId === billIdKey || String(b.id) === billIdKey || b.billNumber === billIdKey ? { ...b, sentToBilling: true } : b))
        );
        showSuccess('Bill sent to Billing Department');
        loadDailyReport(dailyReportDate);
      } else {
        setError('Failed to update bill status on the backend. Please verify database schema and try again.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadTemplate = async () => {
    if (downloadingTemplate) return;
    setDownloadingTemplate(true);
    try {
      let downloaded = false;
      try {
        const res = await downloadBillingBulkTemplateApi();
        if (res && res.blob) {
          const url = window.URL.createObjectURL(res.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = res.filename || 'reception_billing_bulk_template.xlsx';
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(url);
          downloaded = true;
        }
      } catch (apiErr) {
        console.warn('Backend billing template API unavailable, generating local XLSX template:', apiErr);
      }

      if (!downloaded) {
        const templateData = [
          [
            'patient_id',
            'patient_name',
            'appointment_id',
            'doctor_name',
            'consultation_fee',
            'tax_rate',
            'discount_amount',
            'paid_amount',
            'payment_mode',
            'payment_status',
            'due_date',
            'notes',
          ],
          [
            'P-1001',
            'Rajesh Kumar',
            'APPT-501',
            'Dr. Sarah Jenkins',
            500,
            0,
            0,
            500,
            'Cash',
            'Paid',
            new Date().toISOString().split('T')[0],
            'Routine general consultation',
          ],
          [
            'P-1002',
            'Sunita Verma',
            'APPT-502',
            'Dr. Rajesh Iyer',
            800,
            0,
            50,
            750,
            'UPI',
            'Paid',
            new Date().toISOString().split('T')[0],
            'Cardiology follow-up checkup',
          ],
          [
            'P-1003',
            'Amitabh Sen',
            'APPT-503',
            'Dr. Ananya Sharma',
            600,
            0,
            0,
            300,
            'Card',
            'Partial',
            new Date().toISOString().split('T')[0],
            'Orthopedic consultation - Partial payment',
          ],
        ];

        const ws = XLSX.utils.aoa_to_sheet(templateData);
        ws['!cols'] = [
          { wch: 14 },
          { wch: 20 },
          { wch: 16 },
          { wch: 22 },
          { wch: 18 },
          { wch: 12 },
          { wch: 16 },
          { wch: 14 },
          { wch: 16 },
          { wch: 16 },
          { wch: 14 },
          { wch: 36 },
        ];

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, ws, 'Billing_Bulk_Template');
        XLSX.writeFile(workbook, 'reception_billing_bulk_template.xlsx');
      }

      toast.success(t('receptionBilling.toasts.templateSuccess', 'Bulk billing template downloaded successfully!'));
    } catch (err: any) {
      console.error('Failed to download billing template:', err);
      showApiError(err, 'Failed to download billing template.');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleBulkFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingBulk(true);
    try {
      let handledViaBackend = false;
      try {
        const res: any = await uploadBillingBulkApi(file);
        if (res && res.success !== false) {
          handledViaBackend = true;
          const resObj = res?.data && typeof res.data === 'object' ? res.data : res;
          const created = resObj?.created ?? resObj?.createdCount ?? resObj?.total_bills;
          const failed = resObj?.failed ?? resObj?.failedCount ?? 0;
          const total = resObj?.total_rows ?? resObj?.totalRows;
          const msg = res?.message || (created !== undefined ? `Bulk upload complete: ${created} created, ${failed} failed out of ${total || created} rows.` : 'Billing bulk upload processed successfully.');
          toast.success(msg);
        }
      } catch (apiErr: any) {
        console.warn('Backend bulk upload API call failed, attempting local SheetJS parse & import:', apiErr);
      }

      if (!handledViaBackend) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          throw new Error('The uploaded file contains no sheets.');
        }
        const worksheet = workbook.Sheets[firstSheetName];
        const rawRows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        if (!rawRows || rawRows.length === 0) {
          throw new Error('No data rows found in the uploaded file.');
        }

        let successCount = 0;
        let failCount = 0;
        const errors: string[] = [];

        for (let idx = 0; idx < rawRows.length; idx++) {
          const row = rawRows[idx];
          const rowNum = idx + 2;

          const pName = String(row.patient_name || row['Patient Name'] || row.patient || row.name || '').trim();
          const pId = String(row.patient_id || row['Patient ID'] || row.patientId || '').trim();
          const fee = Number(row.consultation_fee || row['Consultation Fee'] || row.fee || row.amount || row.total_amount || 0);

          if (!pName && !pId) {
            failCount++;
            errors.push(`Row ${rowNum}: Missing patient name or ID`);
            continue;
          }

          try {
            const apptId = String(row.appointment_id || row['Appointment ID'] || row.appointmentId || '').trim() || undefined;
            const docName = String(row.doctor_name || row['Doctor Name'] || row.doctor || '').trim() || undefined;
            const tax = Number(row.tax_rate || row['Tax Rate'] || row.tax || 0);
            const discount = Number(row.discount_amount || row['Discount Amount'] || row.discount || 0);
            const paid = Number(row.paid_amount || row['Paid Amount'] || row.paid || 0);
            const mode = String(row.payment_mode || row['Payment Mode'] || row.payment_method || row['Payment Method'] || 'Cash').trim();
            const statusRaw = String(row.payment_status || row['Payment Status'] || row.status || '').trim();
            const dueDate = String(row.due_date || row['Due Date'] || '').trim() || new Date().toISOString().split('T')[0];
            const notes = String(row.notes || row['Notes'] || 'Imported via Bulk Upload').trim();

            const status: ReceptionPaymentStatus = normalizePaymentStatus(statusRaw || (paid >= fee ? 'Paid' : paid > 0 ? 'Partial' : 'Pending'));

            await generateBillSummary({
              patientId: pId || `P-${Date.now()}-${idx}`,
              patientName: pName || `Patient ${pId}`,
              appointmentId: apptId,
              doctorName: docName,
              consultationFee: fee,
              tax: tax,
              discount: discount,
              paidAmount: paid,
              paymentMode: mode,
              paymentStatus: status,
              dueDate: dueDate,
              notes: notes,
            });
            successCount++;
          } catch (rowErr: any) {
            failCount++;
            errors.push(`Row ${rowNum}: ${rowErr?.message || 'Failed to save bill'}`);
          }
        }

        if (successCount > 0) {
          toast.success(`Bulk upload complete: ${successCount} bill(s) imported successfully!${failCount > 0 ? ` (${failCount} failed)` : ''}`);
        } else {
          toast.error(`Bulk upload failed. Errors: ${errors.slice(0, 3).join('; ')}`);
        }
      }

      await Promise.all([loadBills(false), loadDailyReport(dailyReportDate)]);
    } catch (err: any) {
      console.error('Bulk upload failed:', err);
      showApiError(err, 'Failed to process bulk upload file.');
    } finally {
      setUploadingBulk(false);
    }
  };

  const handleExportBills = async (format: 'excel' | 'pdf') => {
    setExportDropdownOpen(false);
    if (exportingBills) return;
    setExportingBills(true);
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      // Strictly filter to only reception consultation bills (exclude lab, pharmacy, ipd, and deleted records)
      const rawList = filtered;
      const exportDataList = rawList.filter(
        (b) =>
          isReceptionConsultationBill(b) &&
          (b.source || '').toLowerCase() !== 'pharmacy' &&
          (b.source || '').toLowerCase() !== 'lab' &&
          (b.department || '').toLowerCase() !== 'pharmacy' &&
          (b.department || '').toLowerCase() !== 'lab' &&
          (b.createdBy || '').toLowerCase() !== 'pharmacy' &&
          (b.createdBy || '').toLowerCase() !== 'lab'
      );

      if (format === 'excel') {
        const rows = exportDataList.map((b, idx) => ({
          'Sr. No.': idx + 1,
          'Bill Number': b.billNumber || b.billId || '',
          'Patient Name': b.patientName || '',
          'Patient ID': b.patientId ? (String(b.patientId).startsWith('P-') ? b.patientId : `P-${b.patientId}`) : '—',
          'APPT ID': b.appointmentId ?? '—',
          'Doctor Name': b.doctorName ?? '—',
          'Bill Date': b.billDate || b.createdAt || '',
          'Due Date': b.dueDate || '—',
          'Consultation Fee (Rs)': b.consultationFee ?? 0,
          'Tax / GST (Rs)': b.tax ?? 0,
          'Discount (Rs)': b.discount ?? 0,
          'Total Amount (Rs)': b.totalAmount ?? 0,
          'Paid Amount (Rs)': b.paidAmount ?? 0,
          'Balance Amount (Rs)': b.balanceAmount ?? 0,
          'Payment Status': getEffectiveReceptionBillStatus(b),
          'Payment Mode': b.paymentMode || 'Cash',
          'Department': 'Reception',
          'Created By': 'Reception',
          'Notes': b.notes || '',
        }));

        const ws = XLSX.utils.json_to_sheet(rows);
        ws['!cols'] = [
          { wch: 8 },
          { wch: 16 },
          { wch: 22 },
          { wch: 14 },
          { wch: 14 },
          { wch: 20 },
          { wch: 16 },
          { wch: 14 },
          { wch: 20 },
          { wch: 14 },
          { wch: 14 },
          { wch: 18 },
          { wch: 16 },
          { wch: 18 },
          { wch: 16 },
          { wch: 14 },
          { wch: 16 },
          { wch: 16 },
          { wch: 30 },
        ];

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, ws, 'Reception_Bills');
        XLSX.writeFile(workbook, `reception_bills_export_${todayStr}.xlsx`);
      } else if (format === 'pdf') {
        const totalBilled = exportDataList.reduce((sum, b) => sum + (Number(b.totalAmount) || 0), 0);
        const totalPaid = exportDataList.reduce((sum, b) => {
          const paid = (b.paidAmount !== undefined && b.paidAmount !== null && b.paidAmount > 0)
            ? b.paidAmount
            : (b.paymentStatus === 'Paid' ? b.totalAmount : 0);
          return sum + Number(paid || 0);
        }, 0);
        const totalBalance = exportDataList.reduce((sum, b) => {
          const paid = (b.paidAmount !== undefined && b.paidAmount !== null && b.paidAmount > 0)
            ? b.paidAmount
            : (b.paymentStatus === 'Paid' ? b.totalAmount : 0);
          const bal = (b.paymentStatus === 'Paid' || b.paymentStatus === 'Cancelled')
            ? 0
            : (b.balanceAmount !== undefined && b.balanceAmount !== null ? Math.max(0, b.balanceAmount) : Math.max(0, b.totalAmount - paid));
          return sum + Number(bal || 0);
        }, 0);

        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>NexaCare 360 - Reception Billing Report (${todayStr})</title>
                <meta charset="utf-8" />
                <style>
                  @page {
                    size: landscape;
                    margin: 8mm;
                  }
                  * { box-sizing: border-box; }
                  body {
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                    margin: 0;
                    padding: 16px;
                    color: #0f172a;
                    background: #ffffff;
                    font-size: 11px;
                  }
                  .header {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    border-bottom: 2px solid #4f46e5;
                    padding-bottom: 12px;
                    margin-bottom: 14px;
                  }
                  .hospital-name {
                    font-size: 18px;
                    font-weight: 800;
                    color: #4338ca;
                    letter-spacing: -0.02em;
                  }
                  .report-title {
                    font-size: 13px;
                    font-weight: 600;
                    color: #334155;
                    margin-top: 2px;
                  }
                  .report-meta {
                    text-align: right;
                    font-size: 10px;
                    color: #64748b;
                    line-height: 1.4;
                  }
                  .summary-cards {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 10px;
                    margin-bottom: 14px;
                  }
                  .card {
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    padding: 8px 12px;
                  }
                  .card-label {
                    font-size: 9px;
                    font-weight: 700;
                    color: #64748b;
                    text-transform: uppercase;
                    letter-spacing: 0.04em;
                  }
                  .card-value {
                    font-size: 14px;
                    font-weight: 800;
                    color: #0f172a;
                    margin-top: 2px;
                    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                  }
                  .card-value.indigo { color: #4338ca; }
                  .card-value.emerald { color: #059669; }
                  .card-value.amber { color: #d97706; }
                  table {
                    width: 100%;
                    border-collapse: collapse;
                    font-size: 10px;
                  }
                  th {
                    background: #f1f5f9;
                    color: #334155;
                    font-weight: 700;
                    text-align: left;
                    padding: 6px 8px;
                    border: 1px solid #cbd5e1;
                    white-space: nowrap;
                  }
                  th.text-right, td.text-right {
                    text-align: right;
                  }
                  td {
                    padding: 6px 8px;
                    border: 1px solid #e2e8f0;
                    color: #334155;
                  }
                  tr:nth-child(even) td {
                    background: #fafafa;
                  }
                  .font-mono {
                    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                  }
                  .badge {
                    display: inline-block;
                    padding: 2px 6px;
                    border-radius: 9999px;
                    font-size: 8.5px;
                    font-weight: 700;
                    text-transform: capitalize;
                  }
                  .badge-paid { background: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
                  .badge-pending { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
                  .badge-partial { background: #e0e7ff; color: #4338ca; border: 1px solid #c7d2fe; }
                  .badge-cancelled { background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; }
                  .badge-overdue { background: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; }
                  .badge-refunded { background: #f3e8ff; color: #7e22ce; border: 1px solid #e9d5ff; }
                  .footer {
                    margin-top: 16px;
                    display: flex;
                    justify-content: space-between;
                    font-size: 9px;
                    color: #94a3b8;
                    border-top: 1px solid #e2e8f0;
                    padding-top: 8px;
                  }
                  @media print {
                    body { padding: 0; }
                    .no-print { display: none; }
                    tr { page-break-inside: avoid; }
                  }
                </style>
              </head>
              <body>
                <div class="header">
                  <div>
                    <div class="hospital-name">NexaCare 360 Healthcare OS</div>
                    <div class="report-title">Reception Basic Billing & Consultation Report</div>
                  </div>
                  <div class="report-meta">
                    <div><strong>Generated Date:</strong> ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                    <div><strong>Generated Time:</strong> ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                    <div><strong>Department:</strong> Reception Desk</div>
                  </div>
                </div>

                <div class="summary-cards">
                  <div class="card">
                    <div class="card-label">Total Reception Bills</div>
                    <div class="card-value indigo">${exportDataList.length}</div>
                  </div>
                  <div class="card">
                    <div class="card-label">Total Billed Amount</div>
                    <div class="card-value">Rs. ${totalBilled.toLocaleString('en-IN')}</div>
                  </div>
                  <div class="card">
                    <div class="card-label">Total Amount Paid</div>
                    <div class="card-value emerald">Rs. ${totalPaid.toLocaleString('en-IN')}</div>
                  </div>
                  <div class="card">
                    <div class="card-label">Total Balance Due</div>
                    <div class="card-value ${totalBalance > 0 ? 'amber' : ''}">Rs. ${totalBalance.toLocaleString('en-IN')}</div>
                  </div>
                </div>

                <table>
                  <thead>
                    <tr>
                      <th style="width: 30px;">#</th>
                      <th>Bill Number</th>
                      <th>Patient Name & ID</th>
                      <th>APPT ID</th>
                      <th>Doctor Name</th>
                      <th>Bill Date</th>
                      <th class="text-right">Consultation Fee</th>
                      <th class="text-right">Tax / GST</th>
                      <th class="text-right">Discount</th>
                      <th class="text-right">Total Amount</th>
                      <th class="text-right">Paid</th>
                      <th class="text-right">Balance</th>
                      <th>Status</th>
                      <th>Mode</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${exportDataList.map((b, idx) => {
                      const pid = b.patientId ? (String(b.patientId).startsWith('P-') ? b.patientId : `P-${b.patientId}`) : '—';
                      const paid = (b.paidAmount !== undefined && b.paidAmount !== null && b.paidAmount > 0)
                        ? b.paidAmount
                        : (b.paymentStatus === 'Paid' ? b.totalAmount : 0);
                      const bal = (b.paymentStatus === 'Paid' || b.paymentStatus === 'Cancelled')
                        ? 0
                        : (b.balanceAmount !== undefined && b.balanceAmount !== null ? Math.max(0, b.balanceAmount) : Math.max(0, b.totalAmount - paid));
                      const effectiveStatus = getEffectiveReceptionBillStatus(b);
                      const status = effectiveStatus.toLowerCase();
                      const badgeClass = status === 'paid' ? 'badge-paid' : status === 'partial' ? 'badge-partial' : status === 'cancelled' ? 'badge-cancelled' : status === 'overdue' ? 'badge-overdue' : status === 'refunded' ? 'badge-refunded' : 'badge-pending';
                      return `
                        <tr>
                          <td>${idx + 1}</td>
                          <td class="font-mono"><strong>${b.billNumber || b.billId || '—'}</strong></td>
                          <td><strong>${b.patientName || '—'}</strong> <span style="color:#64748b; font-size:9px;">(${pid})</span></td>
                          <td class="font-mono">${b.appointmentId ?? '—'}</td>
                          <td>${b.doctorName ?? '—'}</td>
                          <td>${b.billDate || (b.createdAt ? b.createdAt.substring(0, 10) : '—')}</td>
                          <td class="text-right font-mono">Rs. ${(b.consultationFee ?? 0).toLocaleString('en-IN')}</td>
                          <td class="text-right font-mono">Rs. ${(b.tax ?? 0).toLocaleString('en-IN')}</td>
                          <td class="text-right font-mono" style="color:#15803d;">${b.discount ? `-Rs. ${b.discount.toLocaleString('en-IN')}` : 'Rs. 0'}</td>
                          <td class="text-right font-mono"><strong>Rs. ${(b.totalAmount ?? 0).toLocaleString('en-IN')}</strong></td>
                          <td class="text-right font-mono" style="color:#15803d; font-weight:700;">Rs. ${paid.toLocaleString('en-IN')}</td>
                          <td class="text-right font-mono" style="color:${bal > 0 ? '#b45309' : '#64748b'}; font-weight:700;">Rs. ${bal.toLocaleString('en-IN')}</td>
                          <td><span class="badge ${badgeClass}">${effectiveStatus}</span></td>
                          <td>${b.paymentMode || 'Cash'}</td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>

                <div class="footer">
                  <div>Generated via NexaCare 360 Reception Desk</div>
                  <div>Confidential Medical & Billing Record</div>
                </div>

                <script>
                  window.onload = function() {
                    window.print();
                  };
                </script>
              </body>
            </html>
          `);
          printWindow.document.close();
        }
      } else {
        const headers = [
          'Sr. No.',
          'Bill Number',
          'Patient Name',
          'Patient ID',
          'APPT ID',
          'Doctor Name',
          'Bill Date',
          'Due Date',
          'Consultation Fee',
          'Tax / GST',
          'Discount',
          'Total Amount',
          'Paid Amount',
          'Balance Amount',
          'Payment Status',
          'Payment Mode',
          'Department',
          'Created By',
          'Notes',
        ].join(',');

        const csvRows = exportDataList.map((b, idx) => {
          return [
            idx + 1,
            `"${String(b.billNumber || b.billId || '').replace(/"/g, '""')}"`,
            `"${String(b.patientName || '').replace(/"/g, '""')}"`,
            `"${String(b.patientId ? (String(b.patientId).startsWith('P-') ? b.patientId : `P-${b.patientId}`) : '—').replace(/"/g, '""')}"`,
            `"${String(b.appointmentId ?? '—').replace(/"/g, '""')}"`,
            `"${String(b.doctorName ?? '—').replace(/"/g, '""')}"`,
            `"${String(b.billDate || b.createdAt || '').replace(/"/g, '""')}"`,
            `"${String(b.dueDate || '—').replace(/"/g, '""')}"`,
            b.consultationFee ?? 0,
            b.tax ?? 0,
            b.discount ?? 0,
            b.totalAmount ?? 0,
            b.paidAmount ?? 0,
            b.balanceAmount ?? 0,
            `"${String(getEffectiveReceptionBillStatus(b)).replace(/"/g, '""')}"`,
            `"${String(b.paymentMode || 'Cash').replace(/"/g, '""')}"`,
            `"Reception"`,
            `"Reception"`,
            `"${String(b.notes || '').replace(/"/g, '""')}"`,
          ].join(',');
        }).join('\n');

        const bom = "\uFEFF";
        const blob = new Blob([bom + headers + '\n' + csvRows], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `reception_bills_export_${todayStr}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      }

      toast.success(t('receptionBilling.toasts.exportSuccess', `Exported ${exportDataList.length} reception bills successfully!`));
    } catch (err: any) {
      console.error('Failed to export bills:', err);
      showApiError(err, 'Failed to export bills.');
    } finally {
      setExportingBills(false);
    }
  };

  if (role !== 'reception' && role !== 'pharmacy' && role !== 'admin') {
    return <Navigate to={`/${role}/dashboard`} replace />;
  }

  return (
    <AppThemeProvider>
      <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <PageTitleBlock
          title={t('receptionBilling.title', 'Basic Billing Information')}
          subtitle={t('receptionBilling.subtitle', 'View consultation charges and forward bill information to the Billing Department')}
          titleClassName="text-2xl md:text-3xl font-bold text-white"
          subtitleClassName="text-neutral-400 text-sm mt-1"
        />
        <div className="flex items-center gap-2 shrink-0">
          <RefreshButton
            onRefresh={async () => {
              await Promise.all([loadBills(), loadDailyReport(dailyReportDate)]);
            }}
            loading={loading || dailyReportLoading}
            showText
          />
        </div>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <CheckCircle2 size={14} />
          {successMsg}
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} />
            {error}
          </div>
          <button type="button" onClick={() => setError(null)} className="text-rose-200 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* Daily Collection Report Summary & Proper Date Controller */}
      <div className="overflow-hidden rounded-xl border border-neutral-100 dark:border-white/5 bg-white dark:bg-[#0b0f19]/70 p-4 shadow-sm border-l-[4px] border-l-indigo-600 hover:shadow-md transition-shadow min-w-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400 shrink-0">
            <Receipt size={18} strokeWidth={2.5} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Typography variant="title" as="h3" className="text-sm font-bold text-neutral-900 dark:text-white">
                {t('receptionBilling.dailyReport.title', 'Daily Collection Report')}
              </Typography>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold border border-emerald-200/80 dark:border-emerald-500/20">
                <Calendar size={12} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                {formattedReportDate}
                {isTodayReport ? ` (${t('receptionBilling.filters.today', 'Today')})` : ''}
              </span>
              {dailyReportLoading && (
                <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400 font-medium">
                  <Loader2 size={12} className="animate-spin text-indigo-500" />
                  {t('common.updating', 'Updating...')}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {t('receptionBilling.dailyReport.subtitle', 'Live collection metrics for')} {formattedReportDate}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title={isTodayReport ? t('receptionBilling.stats.todayBills', "Today's Total Bills") : `${t('receptionBilling.stats.totalBills', 'Total Bills')} (${formattedReportDate})`}
          value={`${reportTotalBills}`}
          hint={`${t('receptionBilling.stats.todayBillsHint', 'Bills recorded for')} ${formattedReportDate}`}
          icon={Receipt}
          color="indigo"
        />
        <StatCard
          title={isTodayReport ? t('receptionBilling.stats.todayPending', "Today's Pending Payments") : `${t('receptionBilling.stats.todayPending', 'Pending Payments')} (${formattedReportDate})`}
          value={`${reportPendingPayments}`}
          hint={`${t('receptionBilling.stats.todayPendingHint', 'Awaiting payment for')} ${formattedReportDate}`}
          icon={Clock}
          color="amber"
          showAlertDot={reportPendingPayments > 0}
          role="button"
          tabIndex={0}
          aria-pressed={statusFilter === 'Pending'}
          onClick={handlePendingCardClick}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handlePendingCardClick();
            }
          }}
          aria-label={t('receptionBilling.stats.filterPendingTooltip', 'Click to filter pending bills')}
          className={`cursor-pointer transition-all hover:scale-[1.01] hover:border-amber-300 dark:hover:border-amber-500/40 ${statusFilter === 'Pending' ? 'ring-2 ring-amber-400/70 dark:ring-amber-500/60' : ''}`}
        />
        <StatCard
          title={isTodayReport ? t('receptionBilling.stats.todayPaid', "Today's Paid Bills") : `${t('receptionBilling.stats.todayPaid', 'Paid Bills')} (${formattedReportDate})`}
          value={`${reportPaidBills}`}
          hint={`${t('receptionBilling.stats.todayPaidHint', 'Fully paid transactions for')} ${formattedReportDate}`}
          icon={CheckCircle2}
          color="teal"
        />
        <StatCard
          title={isTodayReport ? t('receptionBilling.stats.todayTotalBill', "Today's Total Bill") : `${t('receptionBilling.stats.totalBill', "Today's Total Bill")} (${formattedReportDate})`}
          value={`Rs. ${Math.max(0, Math.abs(reportTodayTotalBill || 0)).toLocaleString()}`}
          hint={`${t('receptionBilling.stats.todayTotalBillHint', 'Total billed for')} ${formattedReportDate}`}
          icon={IndianRupee}
          color="emerald"
        />
      </div>

      <div ref={billingTableSectionRef} className="bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-2xl shadow-xs min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 p-3 sm:p-4 w-full min-w-0">
          {/* Search Input */}
          <div className="relative shrink-0 w-[12rem] sm:w-[14rem] md:w-[16rem] lg:flex-1 lg:min-w-[10rem] lg:max-w-[18rem]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
            <input
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-neutral-50 dark:bg-slate-800/80 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-slate-400 text-xs font-medium focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all shadow-xs"
              placeholder={t('receptionBilling.filters.searchPlaceholder', 'Search bills, patients, appointments...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>



          {/* 2. Payment Status Filter */}
          <select
            className="h-9 shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-2.5 sm:px-3 text-xs font-medium text-neutral-700 dark:text-neutral-200 min-w-[6.5rem] cursor-pointer"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {PAYMENT_FILTERS.map((f) => (
              <option key={f} value={f}>
                {getPaymentFilterLabel(f)}
              </option>
            ))}
          </select>

          {/* 3. Date Filter */}
          <select
            className="h-9 shrink-0 rounded-xl bg-white dark:bg-slate-800 border border-neutral-200 dark:border-white/10 px-2.5 sm:px-3 text-xs font-medium text-neutral-700 dark:text-neutral-200 min-w-[6.5rem] cursor-pointer"
            value={dateFilter}
            onChange={(e) => {
              const val = e.target.value;
              setDateFilter(val);
              if (val === 'Custom' || val === 'Custom range') {
                const today = getTodayDateStr();
                if (!startDate) setStartDate(today);
                if (!endDate) setEndDate(today);
              } else {
                setStartDate('');
                setEndDate('');
              }
            }}
          >
            {DATE_FILTERS.map((d) => (
              <option key={d} value={d}>
                {getDateFilterLabel(d)}
              </option>
            ))}
          </select>

          {/* Custom Date Range Picker */}
          {(dateFilter === 'Custom' || dateFilter === 'Custom range') && (
            <div className="flex items-center gap-1.5 flex-wrap text-xs text-neutral-700 dark:text-neutral-300 bg-neutral-50 dark:bg-slate-800 px-2 py-1 rounded-xl border border-neutral-200 dark:border-white/10 h-9">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-neutral-300 dark:border-white/10 rounded-lg px-2 py-0.5 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-2xs"
              />
              <span className="text-[10px] text-neutral-400">→</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-neutral-300 dark:border-white/10 rounded-lg px-2 py-0.5 text-xs text-neutral-800 dark:text-neutral-100 focus:outline-none focus:border-indigo-500 cursor-pointer shadow-2xs"
              />
            </div>
          )}

          {/* Reset Filters Button */}


          {/* Action Buttons (Right Aligned) */}
          <div className="flex flex-wrap items-center gap-2 ml-auto shrink-0">
            {/* 1. Generate Bill Summary (Primary Action Button) */}
            <button
              type="button"
              onClick={handleOpenGenerateModal}
              className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 text-white shadow-sm px-3 sm:px-4 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <FileText size={14} className="shrink-0" strokeWidth={2.2} />
              <span>{t('receptionBilling.actions.generateBillSummary', 'Generate Bill Summary')}</span>
            </button>

            {/* 2. Export Bills Dropdown */}
            <div className="relative" ref={exportDropdownRef}>
              <button
                type="button"
                disabled={exportingBills}
                onClick={() => setExportDropdownOpen((prev) => !prev)}
                className="inline-flex h-9 items-center gap-1.5 px-3 rounded-xl border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs whitespace-nowrap"
                title={t('receptionBilling.actions.exportBills', 'Export Bills')}
              >
                {exportingBills ? (
                  <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                ) : (
                  <Download size={14} className="mr-1 shrink-0" />
                )}
                <span>{t('patientsPage.actions.export', 'Export')}</span>
                <ChevronDown size={13} className={`transition-transform duration-200 ml-0.5 ${exportDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {exportDropdownOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-1.5 shadow-xl z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                  <button
                    type="button"
                    onClick={() => handleExportBills('excel')}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors text-left cursor-pointer"
                  >
                    <FileSpreadsheet size={14} className="text-emerald-600 shrink-0" />
                    <span>Export to Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportBills('pdf')}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 transition-colors text-left cursor-pointer"
                  >
                    <FileText size={14} className="text-rose-600 shrink-0" />
                    <span>Export to PDF (.pdf)</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
          </div>
        ) : (
          <DataTable
            rows={filtered}
            pageSize={10}
            alwaysShowPagination={true}
            emptyText={t('receptionBilling.table.emptyText', 'No bills found. Generate a bill summary to get started.')}
            columns={[
              {
                key: 'srNo',
                header: t('receptionBilling.table.srNo', 'Sr. No.'),
                className: 'w-px whitespace-nowrap !px-3 text-center text-neutral-500 dark:text-neutral-400 font-bold',
                render: (_, __, rowIndex) => <span className="font-semibold text-neutral-700 dark:text-neutral-300">{rowIndex}</span>,
              },
              {
                key: 'id',
                header: t('receptionBilling.table.billNumber', 'Bill Number'),
                render: (row) => <span className="font-bold text-neutral-900 dark:text-neutral-100">{row.billNumber || row.billId}</span>,
              },
              { key: 'patient', header: t('receptionBilling.table.patientName', 'Patient Name'), render: (row) => <span className="text-neutral-800 dark:text-neutral-200">{row.patientName}</span> },
              { key: 'appt', header: t('receptionBilling.table.apptId', 'APPT ID'), render: (row) => <span className="text-neutral-700 dark:text-neutral-300">{row.appointmentId ?? '—'}</span> },
              {
                key: 'date',
                header: t('receptionBilling.table.billDate', 'Bill Date'),
                render: (row) => {
                  const rawDate = row.createdAt || (row as any).created_at || row.billDate || (row as any).bill_date || row.dueDate || (row as any).date;
                  if (!rawDate) return <span className="text-neutral-400 dark:text-neutral-500">—</span>;
                  try {
                    const d = parseApiDate(rawDate);
                    if (!d || isNaN(d.getTime())) return <span className="text-neutral-600 dark:text-neutral-300 font-medium">{rawDate}</span>;
                    return (
                      <span className="text-neutral-600 dark:text-neutral-300 font-medium text-xs">
                        {new Intl.DateTimeFormat(dateLocale, { day: '2-digit', month: 'short', year: 'numeric' }).format(d)}
                      </span>
                    );
                  } catch {
                    return <span className="text-neutral-600 dark:text-neutral-300 font-medium">{rawDate}</span>;
                  }
                },
              },
              {
                key: 'fee',
                header: t('receptionBilling.table.consultationFee', 'Consultation Fee'),
                render: (row) => <span className="font-mono text-neutral-800 dark:text-neutral-200">Rs. {row.consultationFee.toLocaleString()}</span>,
              },
              {
                key: 'total',
                header: t('receptionBilling.table.totalAmount', 'Total Amount'),
                render: (row) => <span className="font-mono text-neutral-800 dark:text-neutral-200">Rs. {row.totalAmount.toLocaleString()}</span>,
              },
              {
                key: 'paid',
                header: t('receptionBilling.table.paidAmount', 'Paid Amount'),
                render: (row) => {
                  const paid = (row.paidAmount !== undefined && row.paidAmount !== null)
                    ? row.paidAmount
                    : (row.paymentStatus === 'Paid' ? row.totalAmount : 0);
                  return <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">Rs. {paid.toLocaleString()}</span>;
                },
              },
              {
                key: 'balance',
                header: t('receptionBilling.table.balanceAmount', 'Balance Amount'),
                render: (row) => {
                  const paid = (row.paidAmount !== undefined && row.paidAmount !== null)
                    ? row.paidAmount
                    : (row.paymentStatus === 'Paid' ? row.totalAmount : 0);
                  const bal = (row.paymentStatus === 'Paid' || row.paymentStatus === 'Cancelled')
                    ? 0
                    : (row.balanceAmount !== undefined && row.balanceAmount !== null ? Math.max(0, row.balanceAmount) : Math.max(0, row.totalAmount - paid));
                  return (
                    <span className={`font-mono font-bold ${bal > 0 ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-neutral-500 dark:text-neutral-400'}`}>
                      Rs. {bal.toLocaleString()}
                    </span>
                  );
                },
              },
              {
                key: 'createdBy',
                header: t('receptionBilling.table.createdBy', 'Created By'),
                render: (row) => {
                  const isPharmacy = isPharmacyBill(row) || row.is_pharmacy;
                  const isReception = !isPharmacy && (
                    (row.createdBy ?? '').toLowerCase() === 'reception' ||
                    (row.source ?? '').toLowerCase() === 'reception' ||
                    (row.department ?? '').toLowerCase() === 'reception' ||
                    (row.billId ?? '').startsWith('B-') ||
                    (row.billNumber ?? '').startsWith('B-') ||
                    (row.notes ?? '').toLowerCase().includes('reception') ||
                    (row.notes ?? '').toLowerCase().includes('appointment') ||
                    row.consultationFee > 0
                  );
                  return (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isReception ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/20' : 'bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-slate-700'
                      }`}>
                      {isReception ? t('receptionBilling.table.reception', 'Reception') : (isPharmacy ? t('receptionBilling.table.pharmacy', 'Pharmacy') : (row.createdBy === 'Reception' ? t('receptionBilling.table.reception', 'Reception') : row.createdBy === 'Pharmacy' ? t('receptionBilling.table.pharmacy', 'Pharmacy') : t('receptionBilling.table.billing', 'Billing')))}
                    </span>
                  );
                },
              },
              {
                key: 'status',
                header: t('receptionBilling.table.status', 'Payment Status'),
                render: (row) => <StatusBadge status={getEffectiveReceptionBillStatus(row)} />,
              },
              {
                key: 'actions',
                header: t('receptionBilling.table.actions', 'Actions'),
                className: 'whitespace-nowrap min-w-[260px]',
                render: (row) => {
                  const isDownloading = downloadingInvoiceId === (row.billNumber || row.billId);
                  const { canCollect, canRefund, canCancel } = getBillActionEligibility(row);
                  return (
                    <div className="flex items-center gap-1.5 whitespace-nowrap min-w-[260px]">
                      <ViewActionButton
                        onClick={() => handleViewSummary(row)}
                        title={t('receptionBilling.actions.viewSummary', 'View Summary')}
                      />
                      <button
                        type="button"
                        onClick={() => handleOpenCollectPayment(row)}
                        disabled={!canCollect}
                        title={canCollect ? t('billingPage.actions.collectPayment', 'Collect Payment') : 'Payment not applicable for this bill'}
                        className="p-1.5 rounded-lg border border-teal-200 dark:border-teal-500/30 bg-teal-50/70 dark:bg-teal-500/10 hover:bg-teal-100 dark:hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <CreditCard size={13} className="text-teal-600 dark:text-teal-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenProcessRefund(row)}
                        disabled={!canRefund}
                        title={canRefund ? t('billingPage.actions.processRefund', 'Process Refund') : 'No refundable amount on this bill'}
                        className="p-1.5 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/70 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <RotateCcw size={13} className="text-amber-600 dark:text-amber-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenCancelBill(row)}
                        disabled={!canCancel}
                        title={canCancel ? t('receptionBilling.actions.cancelBill', 'Cancel Bill') : 'This bill cannot be cancelled'}
                        className="p-1.5 rounded-lg border border-orange-200 dark:border-orange-500/30 bg-orange-50/70 dark:bg-orange-500/10 hover:bg-orange-100 dark:hover:bg-orange-500/20 text-orange-700 dark:text-orange-300 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Ban size={13} className="text-orange-600 dark:text-orange-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(row)}
                        title={t('receptionBilling.actions.editBilling', 'Edit Billing')}
                        className="p-1.5 rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0"
                      >
                        <Pencil size={13} className="text-indigo-600 dark:text-indigo-400" />
                      </button>
                      <button
                        type="button"
                        disabled={isDownloading}
                        onClick={() => handleDownloadInvoice(row)}
                        title={t('receptionBilling.actions.downloadInvoice', 'Download Invoice')}
                        className="p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0 disabled:opacity-50"
                      >
                        {isDownloading ? (
                          <Loader2 size={13} className="animate-spin text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Download size={13} className="text-emerald-600 dark:text-emerald-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenDelete(row)}
                        title={t('receptionBilling.actions.deleteBill', 'Delete Bill')}
                        className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0"
                      >
                        <Trash2 size={13} className="text-rose-600 dark:text-rose-400" />
                      </button>
                    </div>
                  );
                },
              },
            ]}
          />
        )}
      </div>

      <BillSummaryModal
        open={summaryOpen}
        loading={summaryLoading}
        bill={summaryBill}
        onClose={() => {
          setSummaryOpen(false);
          setSummaryBill(null);
        }}
        onSendToBilling={async (billId) => {
          await handleSendToBilling(billId);
          setSummaryOpen(false);
          setSummaryBill(null);
        }}
        onDownloadInvoice={(billDetail) => handleDownloadInvoice(billDetail)}
        onCollectPayment={(billDetail) => handleOpenCollectPayment(billDetail)}
        onProcessRefund={(billDetail) => handleOpenProcessRefund(billDetail)}
        onCancelBill={(billDetail) => handleOpenCancelBill(billDetail)}
      />

      {generateOpen && (
        <>
          <div className="fixed inset-0 bg-black/40 z-40 transition-opacity" onClick={handleCloseGenerateModal} />
          <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[500px] h-full bg-white dark:bg-[#0b0f19] shadow-2xl border-l border-neutral-200 dark:border-white/10 p-5 sm:p-6 text-neutral-800 dark:text-neutral-200 flex flex-col overflow-hidden slide-in-right">
            <div className="flex items-center justify-between pb-3.5 border-b border-neutral-100 dark:border-white/10 shrink-0 mb-3.5">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">{t('receptionBilling.modals.generateTitle', 'Generate Bill Summary')}</h3>
              <button
                type="button"
                onClick={handleCloseGenerateModal}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors cursor-pointer p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/5"
              >
                <XCircle size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto pr-1 space-y-3.5 text-xs text-neutral-700 dark:text-neutral-300 custom-scrollbar">
              <div>
                <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">{t('receptionBilling.modals.patient', 'Patient *')}</label>
                <SearchableSelect
                  options={patientOptions}
                  value={selectedPatientId}
                  onChange={handlePatientChange}
                  placeholder={t('receptionBilling.modals.selectPatientPlaceholder', 'Select a patient...')}
                  searchPlaceholder={t('billingPage.modals.selectPatient', 'Search patient by name, ID or phone...')}
                  emptyText={
                    loadingCompletedAppts
                      ? t('common.loading', 'Loading completed appointments...')
                      : t('receptionBilling.modals.noCompletedPatients', 'No patients with completed appointments found')
                  }
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">
                  {t('receptionBilling.modals.appointment', 'Appointment *')} {selectedPatientId && <span className="text-indigo-600 dark:text-indigo-400 font-semibold">({patientAppointments.length} {t('receptionBilling.modals.completedAvailable', 'Completed Available')})</span>}
                </label>
                <select
                  value={genAppointmentId}
                  onChange={(e) => handleAppointmentChange(e.target.value)}
                  disabled={!selectedPatientId}
                  className="w-full bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer font-medium"
                >
                  {!selectedPatientId ? (
                    <option value="">{t('receptionBilling.modals.selectPatientFirst', 'Select a patient first')}</option>
                  ) : patientAppointments.length === 0 ? (
                    <option value="">{t('receptionBilling.modals.noCompletedAppointments', 'No completed appointments available for this patient')}</option>
                  ) : (
                    <>
                      <option value="">{t('receptionBilling.modals.selectAppointmentPlaceholder', '-- Select Completed Appointment * --')}</option>
                      {patientAppointments.map((a) => {
                        const docName = getAppointmentDoctorName(a, doctors);
                        const statusText = a.status ? ` [${String(a.status).replace(/_/g, ' ').toUpperCase()}]` : '';

                        return (
                          <option key={a.id} value={a.id}>
                            {a.date || 'Date'} at {a.time || 'Time'} ({a.type || 'Consultation'} - {docName}){statusText}
                          </option>
                        );
                      })}
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 flex items-center justify-between mb-1">
                  <span className="flex items-center gap-1">
                    <span>{t('receptionBilling.modals.doctor', 'Consulting Doctor *')}</span>
                    <Lock size={11} className="text-neutral-400" />
                  </span>
                </label>
                <div className="relative">
                  <select
                    disabled
                    value={genDoctorId}
                    tabIndex={-1}
                    className="w-full bg-neutral-100/80 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 shadow-2xs cursor-not-allowed select-none opacity-85"
                  >
                    <option value="">{t('receptionBilling.modals.selectDoctorPlaceholder', '-- Select Consulting Doctor --')}</option>
                    {genDoctorId && !doctors.some((d: any) => String(d.id) === String(genDoctorId)) && (
                      <option value={genDoctorId}>
                        {(() => {
                          const appt = patientAppointments.find((a) => String(a.id) === String(genAppointmentId));
                          return (appt ? getAppointmentDoctorName(appt, doctors) : '') || `Doctor #${genDoctorId}`;
                        })()}
                      </option>
                    )}
                    {doctors.map((d: any) => {
                      const dName = `${d.first_name || ''} ${d.last_name || ''}`.trim() || d.name || `Doctor #${d.id}`;
                      const formatted = dName.toLowerCase().startsWith('dr.') ? dName : `Dr. ${dName}`;
                      const spec = d.specialization || d.department || '';
                      const feeVal = d.consultation_fee ?? d.fee;
                      return (
                        <option key={d.id} value={String(d.id)}>
                          {formatted} {spec ? `(${spec})` : ''} {feeVal != null && Number(feeVal) > 0 ? `- ₹${feeVal}` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <p className="text-[10px] text-neutral-400 mt-1 font-medium flex items-center gap-1">
                  <Lock size={10} className="text-neutral-400 shrink-0" />
                  <span>{t('receptionBilling.modals.doctorLockedHint', 'Consulting doctor is locked from the appointment and cannot be edited.')}</span>
                </p>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 flex items-center justify-between mb-1">
                  <span className="flex items-center gap-1">
                    <span>{t('receptionBilling.modals.consultationFeeLabel', 'Consultation Fee (₹) *')}</span>
                    <Lock size={11} className="text-neutral-400" />
                  </span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    readOnly
                    disabled
                    placeholder="0"
                    value={genFee}
                    className="w-full bg-neutral-100/80 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-bold text-neutral-500 dark:text-neutral-400 shadow-2xs font-mono cursor-not-allowed select-none opacity-85"
                  />
                </div>
                <p className="text-[10px] text-neutral-400 mt-1 font-medium flex items-center gap-1">
                  <Lock size={10} className="text-neutral-400 shrink-0" />
                  <span>{t('receptionBilling.modals.feeLockedHint', 'Consultation fee is locked and cannot be edited.')}</span>
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">{t('receptionBilling.modals.gstRate', 'GST Rate (%)')}</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={genTax}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleTaxChange(e.target.value)}
                    className="w-full bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">{t('receptionBilling.modals.discountPercent', 'Discount (%)')}</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={genDiscountPercent}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleDiscountPercentChange(e.target.value)}
                    className="w-full bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">{t('receptionBilling.modals.discountRs', 'Discount (₹)')}</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={genDiscount}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleDiscountChange(e.target.value)}
                    className="w-full bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">{t('receptionBilling.modals.dueDate', 'Due Date *')}</label>
                <input
                  type="date"
                  min={minGenerateDueDate}
                  value={genDueDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (minGenerateDueDate && val && val < minGenerateDueDate) {
                      setGenDueDate(minGenerateDueDate);
                    } else {
                      setGenDueDate(val);
                    }
                  }}
                  className="w-full bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 shadow-2xs cursor-pointer"
                />
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-neutral-500 dark:text-neutral-400 block mb-1">{t('receptionBilling.modals.notes', 'Notes')}</label>
                <input
                  type="text"
                  placeholder={t('receptionBilling.modals.notesPlaceholder', 'Optional billing notes...')}
                  value={genNotes}
                  onChange={(e) => setGenNotes(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-600 focus:bg-white dark:focus:bg-slate-900 shadow-2xs"
                />
              </div>

              {/* Calculated Payable Amount Breakdown Table */}
              {(() => {
                const f = Number(genFee) || 0;
                const d = Number(genDiscount) || 0;
                const dp = Number(genDiscountPercent) || 0;
                const tVal = Number(genTax) || 0;
                const net = Math.max(0, f - d);
                const gstAmt = (f * tVal) / 100;
                const totalPayable = Math.max(0, Math.round((net + gstAmt) * 100) / 100);
                return (
                  <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/90 dark:bg-slate-900/60 overflow-hidden shadow-2xs">
                    <div className="bg-neutral-100/90 dark:bg-slate-800/80 px-3 py-1.5 border-b border-neutral-200 dark:border-white/10">
                      <span className="text-[10px] font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-wider">{t('receptionBilling.modals.billDetails', 'Bill Details')}</span>
                    </div>
                    <table className="w-full text-left text-xs border-collapse table-fixed">
                      <colgroup>
                        <col className="w-7/12" />
                        <col className="w-5/12" />
                      </colgroup>
                      <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 bg-white dark:bg-slate-900">
                        <tr>
                          <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200 truncate">{t('receptionBilling.table.consultationFee', 'Consultation Fee')}</td>
                          <td className="px-3 py-1.5 font-mono font-semibold text-right text-slate-900 dark:text-white whitespace-nowrap">Rs. {f.toLocaleString()}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200 truncate">
                            {t('billingPage.details.discount', 'Discount')} {dp > 0 ? `(${dp}%)` : ''}
                          </td>
                          <td className="px-3 py-1.5 font-mono font-semibold text-right text-slate-900 dark:text-white whitespace-nowrap">{d > 0 ? `-Rs. ${d.toLocaleString()}` : 'Rs. 0'}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200 truncate">
                            {t('billingPage.details.gst', 'GST')} {tVal > 0 ? `(${tVal}%)` : ''}
                          </td>
                          <td className="px-3 py-1.5 font-mono font-semibold text-right text-slate-900 dark:text-white whitespace-nowrap">{gstAmt > 0 ? `+Rs. ${(Math.round(gstAmt * 100) / 100).toLocaleString()}` : 'Rs. 0'}</td>
                        </tr>
                        <tr className="bg-slate-100/80 dark:bg-slate-800/80 font-bold border-t-2 border-slate-200 dark:border-white/20">
                          <td className="px-3 py-2 text-slate-900 dark:text-white uppercase text-[10px] tracking-wider truncate">{t('receptionBilling.modals.totalPayable', 'Total Payable')}</td>
                          <td className="px-3 py-2 font-mono text-right text-xs text-slate-900 dark:text-white font-bold whitespace-nowrap">Rs. {totalPayable.toLocaleString()}</td>
                        </tr>
                        <tr className="bg-slate-50 dark:bg-slate-950 font-semibold border-t border-slate-200 dark:border-white/10">
                          <td className="px-3 py-1.5 text-slate-800 dark:text-slate-200 text-[11px] truncate">{t('receptionBilling.modals.paymentDueDate', 'Payment Due Date')}</td>
                          <td className="px-3 py-1.5 font-mono font-semibold text-right text-indigo-700 dark:text-indigo-400 whitespace-nowrap">{genDueDate || t('receptionBilling.filters.today', 'Today')}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>

            <div className="flex gap-3 pt-3.5 border-t border-neutral-100 dark:border-white/10 mt-3.5 shrink-0">
              <button
                type="button"
                onClick={handleCloseGenerateModal}
                className="flex-1 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-700 dark:text-neutral-200 font-bold text-xs py-2.5 px-4 transition-all active:scale-95 cursor-pointer shadow-xs"
              >
                {t('receptionBilling.modals.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleGenerate}
                className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 hover:from-indigo-500 hover:to-indigo-700 text-white font-bold text-xs py-2.5 px-4 shadow-[0_4px_14px_0_rgba(99,102,241,0.39)] hover:shadow-[0_6px_20px_rgba(99,102,241,0.55)] border border-indigo-500/30 active:scale-95 transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading ? (
                  <span className="flex items-center justify-center gap-1.5">
                    <Loader2 size={13} className="animate-spin text-white" /> {t('receptionBilling.modals.generating', 'Generating...')}
                  </span>
                ) : (
                  t('receptionBilling.modals.generate', 'Generate')
                )}
              </button>
            </div>
          </div>
        </>
      )}

      <Sheet
        open={editModalOpen && Boolean(editingBill)}
        onOpenChange={(open) => {
          if (!open) {
            editOpenSeqRef.current++;
            setEditModalOpen(false);
            setEditingBill(null);
          }
        }}
      >
        <SheetContent className="sm:max-w-xl md:max-w-2xl bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl border-l border-white/40 shadow-2xl">
          <SheetHeader>
            <SheetTitle>{t('billingPage.modals.modifyInvoice', 'Modify Invoice')}</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {loadingEditDetail && editItems.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-neutral-400 dark:text-neutral-500">
                <Loader2 size={24} className="animate-spin text-indigo-600" />
                <span className="text-xs font-medium">{t('common.loading', 'Fetching invoice details...')}</span>
              </div>
            ) : (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                    {t('billingPage.modals.discount', 'Discount Rate (%)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={editDiscountPercent}
                    onChange={(e) => {
                      editDirtyFieldsRef.current.add('discount');
                      const rawVal = e.target.value;
                      if (rawVal === '') {
                        setEditDiscountPercent('');
                        return;
                      }
                      const clamped = Math.max(0, Math.min(100, Number(rawVal) || 0));
                      setEditDiscountPercent(String(clamped));
                    }}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                    {t('billingPage.modals.invoiceStatus', 'Invoice Status')}
                  </label>
                  <select
                    value={editPaymentStatus}
                    onChange={(e) => {
                      editDirtyFieldsRef.current.add('status');
                      setEditPaymentStatus(e.target.value as ReceptionPaymentStatus);
                    }}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Pending">{t('billingPage.statuses.pending', 'Pending')}</option>
                    <option value="Partial">{t('billingPage.statuses.partiallyPaid', 'Partially Paid')}</option>
                    <option value="Paid">{t('billingPage.statuses.paid', 'Paid')}</option>
                    <option value="Overdue">{t('billingPage.statuses.overdue', 'Overdue')}</option>
                    <option value="Cancelled">{t('billingPage.statuses.cancelled', 'Cancelled')}</option>
                    <option value="Refunded">{t('billingPage.statuses.refunded', 'Refunded')}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                    {t('billingPage.modals.dueDate', 'Due Date')}
                  </label>
                  <input
                    type="date"
                    min={minEditDueDate}
                    value={editDueDate}
                    onChange={(e) => {
                      editDirtyFieldsRef.current.add('dueDate');
                      const val = e.target.value;
                      const nextDate = minEditDueDate && val && val < minEditDueDate ? minEditDueDate : val;
                      setEditDueDate(nextDate);
                    }}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                    {t('billingPage.modals.gstRate', 'GST / Tax Rate (%)')}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={editTax}
                    onChange={(e) => {
                      editDirtyFieldsRef.current.add('tax');
                      const rate = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                      setEditTax(e.target.value === '' ? '' : String(rate));
                      setEditItems((prev) => prev.map((it) => ({ ...it, gst_rate: rate })));
                    }}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                    {t('billingPage.modals.notes', 'Notes / Remarks')}
                  </label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => {
                      editDirtyFieldsRef.current.add('notes');
                      setEditNotes(e.target.value);
                    }}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Edit Items Section */}
                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/50">
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                      {t('billingPage.modals.billingItems', 'Billing Items')}
                    </label>
                    <button
                      type="button"
                      onClick={handleEditAddItem}
                      className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      <Plus size={12} /> {t('billingPage.modals.addItem', 'Add Item')}
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[260px] overflow-y-auto overflow-x-auto pr-1 min-w-0">
                    {editItems.length > 0 && (
                      <div className="px-3 pb-1 hidden sm:grid grid-cols-[1.75rem_minmax(6.5rem,1fr)_6rem_4.75rem_5.5rem_4rem] gap-2 text-[9px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider items-end min-w-[34rem]">
                        <div className="w-7 shrink-0"></div>
                        <div className="min-w-0">{t('billingPage.modals.itemDescription', 'Description')}</div>
                        <div className="min-w-0 leading-tight">{t('billingPage.modals.itemType', 'Item Type')}</div>
                        <div className="min-w-0 leading-tight">{t('billingPage.modals.quantity', 'Quantity')}</div>
                        <div className="min-w-0 leading-tight">{t('billingPage.modals.unitPrice', 'Rate (₹)')}</div>
                        <div className="min-w-0 leading-tight">{t('billingPage.modals.tax', 'Tax (%)')}</div>
                      </div>
                    )}
                    {editItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 flex flex-wrap sm:grid sm:grid-cols-[1.75rem_minmax(6.5rem,1fr)_6rem_4.75rem_5.5rem_4rem] gap-2 items-center min-w-0 sm:min-w-[34rem]"
                      >
                        <div className="w-7 shrink-0 flex justify-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleEditRemoveItem(idx);
                            }}
                            disabled={editItems.length === 1}
                            className="p-1.5 rounded hover:bg-rose-50 text-rose-600 hover:text-rose-700 disabled:opacity-20 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>
                        <div className="flex-1 min-w-[100px] sm:min-w-0">
                          <input
                            type="text"
                            required
                            placeholder="Description..."
                            value={item.description}
                            onChange={(e) => handleEditItemChange(idx, 'description', e.target.value)}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none"
                          />
                        </div>
                        <div className="w-24 sm:w-auto shrink-0 min-w-0 flex flex-col gap-1">
                          <select
                            value={['Consultation', 'Laboratory', 'Pharmacy', 'Room Rent', 'Surgery'].includes(item.item_type) ? item.item_type : 'Other'}
                            onChange={(e) => {
                              const val = e.target.value;
                              handleEditItemChange(idx, 'item_type', val);
                            }}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none"
                          >
                            <option value="Consultation">{t('billingPage.billTypes.consultation', 'Consultation')}</option>
                            <option value="Laboratory">{t('billingPage.billTypes.laboratory', 'Laboratory')}</option>
                            <option value="Pharmacy">{t('billingPage.billTypes.pharmacy', 'Pharmacy')}</option>
                            <option value="Room Rent">{t('billingPage.billTypes.roomRent', 'Room Rent')}</option>
                            <option value="Surgery">{t('billingPage.billTypes.surgery', 'Surgery')}</option>
                            <option value="Other">{t('billingPage.billTypes.other', 'Other')}</option>
                          </select>
                          {!['Consultation', 'Laboratory', 'Pharmacy', 'Room Rent', 'Surgery'].includes(item.item_type) && (
                            <input
                              type="text"
                              required
                              placeholder="Specify type..."
                              value={item.item_type === 'Other' ? '' : item.item_type}
                              onChange={(e) => handleEditItemChange(idx, 'item_type', e.target.value || 'Other')}
                              className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none mt-1"
                            />
                          )}
                        </div>
                        <div className="w-14 sm:w-auto shrink-0 min-w-0">
                          <input
                            type="number"
                            required
                            min="1"
                            placeholder="Qty"
                            value={item.quantity}
                            onChange={(e) => handleEditItemChange(idx, 'quantity', Math.max(1, Number(e.target.value)))}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none font-mono"
                          />
                        </div>
                        <div className="w-20 sm:w-auto shrink-0 min-w-0">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            placeholder="Price"
                            value={item.unit_price}
                            onChange={(e) => handleEditItemChange(idx, 'unit_price', e.target.value)}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none font-mono"
                          />
                        </div>
                        <div className="w-16 sm:w-auto shrink-0 min-w-0">
                          <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            step="0.01"
                            placeholder="Tax %"
                            value={item.gst_rate}
                            onChange={(e) => handleEditItemChange(idx, 'gst_rate', Math.max(0, Math.min(100, Number(e.target.value))))}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none font-mono"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Financial Summary Preview */}
                {editBillCalculations && (
                  <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    <h4 className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider mb-2">
                      {t('billingPage.details.financialSummary', 'Financial Summary')}
                    </h4>
                    <div className="flex justify-between">
                      <span>{t('billingPage.details.subtotal', 'Subtotal')}</span>
                      <span className="text-neutral-900 dark:text-neutral-100 font-mono">₹{editBillCalculations.subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-rose-600">
                      <span>{t('billingPage.modals.discountAmount', 'Discount Amount')}</span>
                      <span className="font-mono">-₹{editBillCalculations.discountAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t('billingPage.modals.taxAmount', 'Tax Amount')}</span>
                      <span className="text-neutral-900 dark:text-neutral-100 font-mono">+₹{editBillCalculations.gstAmount.toFixed(2)}</span>
                    </div>
                    <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2 flex justify-between text-neutral-900 dark:text-neutral-100 font-bold text-sm">
                      <span>{t('billingPage.details.grandTotal', 'Grand Total')}</span>
                      <span className="font-mono text-indigo-600">₹{editBillCalculations.grandTotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-600 font-bold">
                      <span>{t('billingPage.details.paidAmount', 'Paid Amount')}</span>
                      <span className="font-mono">₹{editBillCalculations.paidAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-amber-600 font-bold">
                      <span>{t('billingPage.details.balanceAmount', 'Balance Amount')}</span>
                      <span className="font-mono">₹{editBillCalculations.balanceAmount.toFixed(2)}</span>
                    </div>
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      editOpenSeqRef.current++;
                      setEditModalOpen(false);
                      setEditingBill(null);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 font-bold text-xs transition-all cursor-pointer"
                  >
                    {t('billingPage.modals.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-55"
                  >
                    {actionLoading ? <Loader2 size={12} className="animate-spin m-auto" /> : t('billingPage.modals.saveModifications', 'Save Modifications')}
                  </button>
                </div>
              </form>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Collect Payment Modal (POST /api/v1/billing/{billing_id}/payment) */}
      {paymentModalOpen && billForPayment && (() => {
        const { total, paid, balance } = getBillActionEligibility(billForPayment);
        return (
          <>
            <div
              className="fixed inset-0 bg-black/40 z-40"
              onClick={() => {
                if (!submittingPayment) {
                  setPaymentModalOpen(false);
                  setBillForPayment(null);
                }
              }}
            />
            <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[460px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-2xl text-neutral-800 dark:text-neutral-200 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-white/10 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-500/10 border border-teal-100 dark:border-teal-500/20 text-teal-600 dark:text-teal-400">
                    <CreditCard size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                      {t('billingPage.modals.collectPaymentTitle', 'Collect Payment')}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                      #{billForPayment.billNumber || billForPayment.billId} • {billForPayment.patientName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={submittingPayment}
                  onClick={() => {
                    setPaymentModalOpen(false);
                    setBillForPayment(null);
                  }}
                  className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <XCircle size={18} />
                </button>
              </div>

              <div className="p-3 bg-neutral-50 dark:bg-slate-900 border border-neutral-200/80 dark:border-white/10 rounded-xl grid grid-cols-3 gap-2 text-center text-xs mb-4">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-neutral-500 dark:text-neutral-400">Total</span>
                  <span className="font-mono font-bold text-neutral-900 dark:text-white">Rs. {total.toLocaleString()}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Paid</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Rs. {paid.toLocaleString()}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">Balance</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">Rs. {balance.toLocaleString()}</span>
                </div>
              </div>

              <form onSubmit={handleConfirmCollectPayment} className="space-y-3.5 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                    Amount (Rs.) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={balance}
                    required
                    value={collectAmount}
                    onChange={(e) => setCollectAmount(e.target.value)}
                    placeholder="Enter amount to collect"
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs font-mono font-semibold text-neutral-900 dark:text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                    Payment Method *
                  </label>
                  <select
                    required
                    value={collectMethod}
                    onChange={(e) => setCollectMethod(e.target.value)}
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Insurance">Insurance</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                    Transaction Reference (Optional)
                  </label>
                  <input
                    type="text"
                    value={collectTransactionRef}
                    onChange={(e) => setCollectTransactionRef(e.target.value)}
                    placeholder="e.g. UPI Ref / Card Auth / Receipt #"
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div className="flex gap-2.5 pt-3 border-t border-neutral-100 dark:border-white/10">
                  <button
                    type="button"
                    disabled={submittingPayment}
                    onClick={() => {
                      setPaymentModalOpen(false);
                      setBillForPayment(null);
                    }}
                    className="flex-1 rounded-xl border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-800 dark:text-neutral-100 font-bold text-xs py-2.5 px-4 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {t('receptionBilling.modals.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingPayment}
                    style={{ color: '#ffffff' }}
                    className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-[#ffffff] font-bold text-xs py-2.5 px-4 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {submittingPayment ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>Collecting...</span>
                      </>
                    ) : (
                      <>
                        <CreditCard size={13} />
                        <span>{t('billingPage.actions.collectPayment', 'Collect Payment')}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </>
        );
      })()}

      {/* Process Refund Modal (POST /api/v1/billing/{billing_id}/refund) */}
      {refundModalOpen && billForRefund && (() => {
        const { total, paid } = getBillActionEligibility(billForRefund);
        return (
          <>
            <div
              className="fixed inset-0 bg-black/40 z-40"
              onClick={() => {
                if (!submittingRefund) {
                  setRefundModalOpen(false);
                  setBillForRefund(null);
                }
              }}
            />
            <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[460px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-2xl text-neutral-800 dark:text-neutral-200 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-white/10 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 text-amber-600 dark:text-amber-400">
                    <RotateCcw size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                      {t('billingPage.modals.processRefundTitle', 'Process Refund')}
                    </h3>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                      #{billForRefund.billNumber || billForRefund.billId} • {billForRefund.patientName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={submittingRefund}
                  onClick={() => {
                    setRefundModalOpen(false);
                    setBillForRefund(null);
                  }}
                  className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <XCircle size={18} />
                </button>
              </div>

              <div className="p-3 bg-neutral-50 dark:bg-slate-900 border border-neutral-200/80 dark:border-white/10 rounded-xl grid grid-cols-2 gap-2 text-center text-xs mb-4">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-neutral-500 dark:text-neutral-400">Total Bill</span>
                  <span className="font-mono font-bold text-neutral-900 dark:text-white">Rs. {total.toLocaleString()}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Refundable Paid</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Rs. {paid.toLocaleString()}</span>
                </div>
              </div>

              <form onSubmit={handleConfirmProcessRefund} className="space-y-3.5 text-xs">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                    Refund Amount (Rs.) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={paid}
                    required
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    placeholder="Enter amount to refund"
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs font-mono font-semibold text-neutral-900 dark:text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block mb-1">
                    Refund Reason *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Enter reason for refund..."
                    className="w-full rounded-xl bg-neutral-50 dark:bg-slate-900 border border-neutral-200 dark:border-white/10 px-3 py-2 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>

                <div className="flex gap-2.5 pt-3 border-t border-neutral-100 dark:border-white/10">
                  <button
                    type="button"
                    disabled={submittingRefund}
                    onClick={() => {
                      setRefundModalOpen(false);
                      setBillForRefund(null);
                    }}
                    className="flex-1 rounded-xl border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-800 dark:text-neutral-100 font-bold text-xs py-2.5 px-4 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    {t('receptionBilling.modals.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingRefund}
                    style={{ color: '#ffffff' }}
                    className="flex-1 rounded-xl bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-[#ffffff] font-bold text-xs py-2.5 px-4 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {submittingRefund ? (
                      <>
                        <Loader2 size={13} className="animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw size={13} />
                        <span>{t('billingPage.modals.confirmRefund', 'Process Refund')}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </>
        );
      })()}

      {/* Cancel Bill Confirmation Modal (POST /api/v1/billing/{billing_id}/cancel) */}
      {cancelModalOpen && billToCancel && (
        <>
          <div
            className="fixed inset-0 bg-black/40 z-40"
            onClick={() => {
              if (!cancelling) {
                setCancelModalOpen(false);
                setBillToCancel(null);
              }
            }}
          />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[440px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-2xl text-neutral-800 dark:text-neutral-200 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-white/10 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-500/10 border border-orange-100 dark:border-orange-500/20 text-orange-600 dark:text-orange-400">
                  <Ban size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">
                    {t('receptionBilling.actions.cancelBill', 'Cancel Bill')}
                  </h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">
                    #{billToCancel.billNumber || billToCancel.billId} • {billToCancel.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={cancelling}
                onClick={() => {
                  setCancelModalOpen(false);
                  setBillToCancel(null);
                }}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <XCircle size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-300 py-1">
              <p>
                Are you sure you want to cancel bill{' '}
                <span className="font-bold text-neutral-900 dark:text-white">#{billToCancel.billNumber || billToCancel.billId}</span>{' '}
                for {billToCancel.patientName}?
              </p>
              <div className="p-3 bg-neutral-50 dark:bg-slate-900 border border-neutral-200/80 dark:border-white/10 rounded-xl space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500 dark:text-neutral-400">{t('receptionBilling.table.totalAmount', 'Total Amount')}:</span>
                  <span className="font-mono font-bold text-neutral-800 dark:text-neutral-200">Rs. {Number(billToCancel.totalAmount || 0).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500 dark:text-neutral-400">{t('receptionBilling.table.status', 'Payment Status')}:</span>
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">{getEffectiveReceptionBillStatus(billToCancel)}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2.5 pt-3 border-t border-neutral-100 dark:border-white/10 mt-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={() => {
                  setCancelModalOpen(false);
                  setBillToCancel(null);
                }}
                className="flex-1 rounded-xl border border-neutral-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-800 dark:text-neutral-100 font-bold text-xs py-2.5 px-4 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              >
                Keep Bill
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancelBill}
                style={{ color: '#ffffff' }}
                className="flex-1 rounded-xl bg-orange-600 hover:bg-orange-700 active:bg-orange-800 text-[#ffffff] font-bold text-xs py-2.5 px-4 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {cancelling ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Cancelling...</span>
                  </>
                ) : (
                  <>
                    <Ban size={13} />
                    <span>Yes, Cancel Bill</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}

      {deleteModalOpen && billToDelete && (
        <>
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40"
            onClick={() => {
              if (!deleting) {
                setDeleteModalOpen(false);
                setBillToDelete(null);
              }
            }}
          />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[440px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 shadow-2xl text-neutral-800 dark:text-neutral-200 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-white/10 shrink-0 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/20 text-rose-600 dark:text-rose-400">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-white uppercase tracking-wider">{t('receptionBilling.modals.deleteTitle', 'Delete Bill')}</h3>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium">{t('receptionBilling.modals.deletePermanently', 'Permanently remove billing record')}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleteModalOpen(false);
                  setBillToDelete(null);
                }}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
              >
                <XCircle size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-neutral-600 dark:text-neutral-300 py-1">
              <p>
                {t('receptionBilling.modals.deleteConfirm', 'Are you sure you want to delete this bill?')} <span className="font-bold text-neutral-900 dark:text-white">#{billToDelete.billNumber || billToDelete.billId}</span> ({billToDelete.patientName})
              </p>
              <div className="p-3 bg-neutral-50 dark:bg-slate-900 border border-neutral-200/80 dark:border-white/10 rounded-xl space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-neutral-500 dark:text-neutral-400">{t('receptionBilling.table.totalAmount', 'Total Amount')}:</span>
                  <span className="font-mono font-bold text-neutral-800 dark:text-neutral-200">Rs. {billToDelete.totalAmount?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500 dark:text-neutral-400">{t('receptionBilling.table.status', 'Payment Status')}:</span>
                  <span className="font-semibold text-neutral-700 dark:text-neutral-300">{billToDelete.paymentStatus}</span>
                </div>
              </div>
              <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                {t('receptionBilling.modals.permanentDeleteHint', 'This action will delete the billing entry from the database.')}
              </p>
            </div>

            <div className="flex gap-2.5 pt-3 border-t border-neutral-100 dark:border-white/10 mt-3 shrink-0">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleteModalOpen(false);
                  setBillToDelete(null);
                }}
                className="flex-1 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-700 dark:text-neutral-200 font-bold text-xs py-2.5 px-4 transition-all active:scale-95 cursor-pointer shadow-xs disabled:opacity-50"
              >
                {t('receptionBilling.modals.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="flex-1 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-bold text-xs py-2.5 px-4 shadow-sm active:scale-95 transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {deleting ? (
                  <>
                    <Loader2 size={13} className="animate-spin text-white" />
                    <span>{t('receptionBilling.modals.deleting', 'Deleting...')}</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={13} />
                    <span>{t('receptionBilling.modals.yesDelete', 'Yes, Delete')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </>
      )}
    </ResponsiveLayout>
    </AppThemeProvider>
  );
}
