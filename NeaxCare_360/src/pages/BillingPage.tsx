import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Coins,
  FileText,
  CreditCard,
  Wallet,
  Check,
  X,
  Plus,
  Search,
  Edit2,
  Trash2,
  Download,
  Loader2,
  Calendar,
  AlertCircle,
  AlertTriangle,
  TrendingUp,
  Filter,
  Percent,
  Clock,
  ArrowRight,
  TrendingDown,
  Info,
  ChevronLeft,
  ChevronRight,
  Receipt,
  RotateCcw,
  ChevronDown,
  Layers,
  Upload,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { normalizeAppLanguage } from '@/i18n';
import { StatCard, StatColor } from '@/components/cards/StatCard';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetBody,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { ExpandableText } from '@/components/ui/expandable-text';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { PageHeader } from '@/components/layout/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
  createBillApi,
  listBillsApi,
  getBillByIdApi,
  updateBillApi,
  deleteBillApi,
  collectPaymentApi,
  processRefundApi,
  getInvoicePdfApi,
  getDailyReportApi,
  getMonthlyReportApi,
  getYearlyReportApi,
  getPendingPaymentsApi,
  getRevenueSummaryApi,
  downloadBillingBulkTemplateApi,
  uploadBillingBulkApi,
  exportBillingsApi,
  listPatientsApi,
  getPatientByIdApi,
  getApiErrorMessage,
  listAppointmentsApi,
  hasApiAccessToken,
} from '@/api/api';
import {
  isBrowserOffline,
  isNetworkFailureError,
  subscribeNetworkStatus,
} from '@/utils/networkConnectivity';
import {
  saveOfflineBills,
  replaceOfflineBills,
  readOfflineBills,
  deleteOfflineBill,
  readOfflinePatients,
  readOfflineAppointments,
  readScopeSyncQueue,
  enqueueOfflineMutation,
  drainOfflineSyncQueue,
  retryFailedOfflineEntity,
  subscribeOfflineSyncResult,
  isOfflineScopeAuthenticated,
  isOfflineVerifiedMode,
  createTempBillId,
  isTempBillId,
  OFFLINE_PAGE_IDS,
  saveOfflinePageSnapshot,
  readOfflinePageSnapshot,
} from '@/offline';
import { useToast } from '@/hooks/useToast';
import {
  BillPreviewDialog,
  type BillPreviewSource,
  buildBillPrintModel,
  downloadBillPdf,
  enrichBillPreviewSource,
  extractCreatedBill,
  loadHospitalPrintProfile,
  mergeSavedBill,
  readStoredPaperSize,
} from '@/modules/billing/print';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';

// Interfaces
interface BillItem {
  id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  item_type: string;
  medicine_id?: number;
  gstRate?: number;
  tax_rate?: number;
  taxRate?: number;
  unitPrice?: number;
  rate?: number;
  price?: number;
  itemType?: string;
  type?: string;
  name?: string;
  item_name?: string;
  itemName?: string;
  qty?: number;
}

interface Bill {
  id: string | number;
  _localId?: string;
  _offlineSyncStatus?: 'pending' | 'failed';
  _offlineSyncError?: string;
  _requiresReconciliation?: boolean;
  bill_number?: string;
  billNumber?: string;
  bill_id?: string;
  billId?: string;
  invoice_number?: string;
  invoiceNumber?: string;
  patient_id: string | number;
  patientId?: string | number;
  patient_name?: string;
  patientName?: string;
  patient_full_name?: string;
  patient?: any;
  total_amount?: number;
  totalAmount?: number;
  paid_amount?: number;
  paidAmount?: number;
  balance_amount?: number;
  balanceAmount?: number;
  status?: string;
  payment_status?: string;
  paymentStatus?: string;
  billing_status?: string;
  billingStatus?: string;
  due_date?: string;
  dueDate?: string;
  due_date_time?: string;
  notes?: string;
  remarks?: string;
  invoice_remarks?: string;
  invoiceRemarks?: string;
  prescription_notes?: string;
  prescriptionNotes?: string;
  pharmacy_notes?: string;
  instructions?: string;
  comments?: string;
  description?: string;
  gst_rate?: number;
  gstRate?: number;
  tax_rate?: number;
  taxRate?: number;
  gst_percent?: number;
  gstPercent?: number;
  discount_rate?: number;
  discountRate?: number;
  discount_percent?: number;
  discount_percent_rate?: number;
  discount_amount?: number;
  discountAmount?: number;
  discount?: number;
  insurance?: string;
  created_at?: string;
  createdAt?: string;
  date?: string;
  appointment_id?: number | string | null;
  appointmentId?: number | string | null;
  prescription_id?: number | string | null;
  prescriptionId?: number | string | null;
  prescription_no?: string | number | null;
  prescriptionNumber?: string | number | null;
  doctor_name?: string | null;
  doctorName?: string | null;
  prescribed_by?: string | null;
  prescribedBy?: string | null;
  doctor?: string | null;
  record_type?: string;
  recordType?: string;
  bill_type?: string;
  billType?: string;
  type?: string;
  category?: string;
  invoice_type?: string;
  invoiceType?: string;
  source_type?: string;
  sourceType?: string;
  sent_to_billing?: boolean;
  sentToBilling?: boolean;
  is_refunded?: boolean;
  isRefunded?: boolean;
  refund_status?: string;
  refundStatus?: string;
  refund_amount?: number;
  refundAmount?: number;
  items?: BillItem[];
  bill_items?: BillItem[];
  invoice_items?: BillItem[];
  line_items?: BillItem[];
  details?: BillItem[];
}

const formatLedgerRemarksDisplay = (raw: unknown): string =>
  String(raw ?? '').replace(/#(?=[A-Za-z0-9])/g, '');

const formatStatusLabel = (statusStr: string | undefined): string => {
  if (!statusStr) return 'Pending';
  const s = statusStr.trim().toLowerCase();
  if (s === 'partial' || s === 'partially paid' || s === 'partiallypaid') return 'Partially Paid';
  return statusStr;
};

const normalizeStatusForDropdown = (statusStr: string | undefined | null, bill?: any): string => {
  const effective = bill ? getEffectiveBillStatus(bill) : '';
  const target = (effective || statusStr || 'Pending').trim();
  const lower = target.toLowerCase().replace(/[\_\s]+/g, '');

  if (lower === 'paid') return 'Paid';
  if (lower === 'partiallypaid' || lower === 'partial') return 'Partially Paid';
  if (lower === 'refunded') return 'Refunded';
  if (lower === 'cancelled' || lower === 'canceled') return 'Cancelled';
  if (lower === 'overdue') return 'Overdue';
  if (lower === 'pending') return 'Pending';

  return target.charAt(0).toUpperCase() + target.slice(1);
};

const getEffectiveBillStatus = (bill: any): string => {
  if (!bill) return 'Pending';

  const rawStatus = String(
    bill.payment_status ??
    bill.paymentStatus ??
    bill.status ??
    bill.billing_status ??
    bill.billingStatus ??
    ''
  ).trim();

  const rawLower = rawStatus.toLowerCase().replace(/\s+/g, '');

  if (rawLower === 'refunded') return 'Refunded';
  if (rawLower === 'cancelled') return 'Cancelled';

  const total = Number(bill.total_amount ?? bill.totalAmount ?? 0);
  const paid = Number(bill.paid_amount ?? bill.paidAmount ?? 0);
  const balance = Number(bill.balance_amount ?? bill.balanceAmount ?? (total > 0 ? total - paid : 0));

  if (total > 0 && paid >= total) {
    return 'Paid';
  }

  if (rawLower === 'paid') {
    return 'Paid';
  }

  if (paid > 0 && balance > 0) {
    return 'Partially Paid';
  }

  if (rawLower === 'partiallypaid' || rawLower === 'partial') {
    return 'Partially Paid';
  }

  const dueDateStr = bill.due_date ?? bill.dueDate;
  if (dueDateStr && (balance > 0 || (total === 0 && paid === 0))) {
    const dueDate = new Date(dueDateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!isNaN(dueDate.getTime()) && dueDate < today) {
      return 'Overdue';
    }
  }

  if (rawLower === 'overdue') return 'Overdue';

  return formatStatusLabel(rawStatus) || 'Pending';
};

const getBillDisplayNumber = (bill: any): string => {
  if (!bill) return '';
  return String(
    bill.bill_number ??
    bill.billNumber ??
    bill.invoice_number ??
    bill.invoiceNumber ??
    bill.bill_id ??
    bill.billId ??
    bill.id ??
    ''
  );
};

const findBillBySelectionKey = (list: any[] | undefined, key: string | number | null | undefined) => {
  if (!list || key == null || String(key).trim() === '') return undefined;
  const k = String(key);
  const byNumber = list.find((b) => {
    const num = String(b?.bill_number ?? b?.billNumber ?? '').trim();
    return num !== '' && num === k;
  });
  if (byNumber) return byNumber;
  const byId = list.find((b) => String(b?.id ?? b?.billing_id ?? '') === k);
  if (byId) return byId;
  return list.find((b) => getBillDisplayNumber(b) === k);
};

const isUsableBillPayload = (data: any): boolean => {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (data.success === false) return false;
  return (
    data.id != null ||
    data.billing_id != null ||
    data.bill_number != null ||
    data.billNumber != null ||
    data.patient_id != null ||
    data.patientId != null ||
    Array.isArray(data.items) ||
    Array.isArray(data.bill_items)
  );
};

const billNumbersConflict = (localBill: any, fetched: any): boolean => {
  const localNum = String(localBill?.bill_number ?? localBill?.billNumber ?? '').trim().toLowerCase();
  const fetchedNum = String(fetched?.bill_number ?? fetched?.billNumber ?? '').trim().toLowerCase();
  if (localNum && fetchedNum) return localNum !== fetchedNum;

  const localDisplay = getBillDisplayNumber(localBill).trim().toLowerCase();
  const fetchedDisplay = getBillDisplayNumber(fetched).trim().toLowerCase();
  if (!localDisplay || !fetchedDisplay) return false;
  if (localDisplay === fetchedDisplay) return false;

  const localId = String(localBill?.id ?? localBill?.billing_id ?? '').trim().toLowerCase();
  if (localId && localDisplay === localId) return false;

  return true;
};

const isPlaceholderPatientName = (name: unknown): boolean => {
  if (name == null) return true;
  const value = String(name).trim();
  if (!value) return true;
  return value === 'Unknown Patient' || value.startsWith('Patient #') || /^Patient P-/i.test(value);
};

const getBillSnapshotPatientName = (billObj: any): string | undefined => {
  if (!billObj || typeof billObj !== 'object') return undefined;
  const nested = billObj.patient && typeof billObj.patient === 'object' ? billObj.patient : null;
  const details = billObj.patient_details && typeof billObj.patient_details === 'object' ? billObj.patient_details : null;
  const info = billObj.patient_info && typeof billObj.patient_info === 'object' ? billObj.patient_info : null;

  const nestedName = nested
    ? (
      nested.name ||
      nested.patient_name ||
      nested.full_name ||
      ((nested.first_name || nested.firstName)
        ? `${nested.first_name || nested.firstName || ''} ${nested.last_name || nested.lastName || ''}`.trim()
        : undefined)
    )
    : undefined;

  const detailsName = details
    ? (
      details.full_name ||
      details.name ||
      ((details.first_name || details.firstName)
        ? `${details.first_name || details.firstName || ''} ${details.last_name || details.lastName || ''}`.trim()
        : undefined)
    )
    : undefined;

  const infoName = info
    ? (info.full_name || info.name)
    : undefined;

  const candidates = [
    billObj.patient_name,
    billObj.patientName,
    billObj.patient_full_name,
    billObj.patientFullName,
    detailsName,
    infoName,
    nestedName,
  ];

  for (const candidate of candidates) {
    if (!isPlaceholderPatientName(candidate)) return String(candidate).trim();
  }
  return undefined;
};

const isPharmacyBillRecord = (bill: any): boolean => {
  if (!bill) return false;

  const billNum = String(
    bill.bill_number ??
    bill.billNumber ??
    bill.bill_id ??
    bill.billId ??
    bill.invoice_number ??
    bill.invoiceNumber ??
    bill.id ??
    ''
  ).trim();

  // 1. Check ID prefix (e.g. REC-..., PHR-..., RX-...)
  if (/^(REC|PHR|RX)-/i.test(billNum)) {
    return true;
  }

  // 2. Check record/bill type properties
  const rawType = String(
    bill.record_type ??
    bill.recordType ??
    bill.bill_type ??
    bill.billType ??
    bill.type ??
    bill.category ??
    bill.invoice_type ??
    bill.invoiceType ??
    bill.source_type ??
    bill.sourceType ??
    ''
  ).toLowerCase().trim();

  if (rawType.includes('pharmacy') || rawType.includes('prescription') || rawType === 'rec') {
    return true;
  }

  // 3. Check items in the bill
  const items = bill.items ?? bill.bill_items ?? bill.invoice_items ?? bill.line_items ?? bill.details ?? [];
  if (Array.isArray(items) && items.length > 0) {
    const hasPharmacyItem = items.some((item: any) => {
      const itType = String(
        item.item_type ??
        item.itemType ??
        item.type ??
        item.category ??
        ''
      ).toLowerCase().trim();

      return (
        itType === 'pharmacy_item' ||
        itType === 'pharmacy' ||
        itType === 'medicine' ||
        itType === 'drug' ||
        Boolean(item.medicine_id ?? item.medicineId ?? item.prescription_id ?? item.prescriptionId)
      );
    });

    const hasServiceItem = items.some((item: any) => {
      const itType = String(
        item.item_type ??
        item.itemType ??
        item.type ??
        item.category ??
        ''
      ).toLowerCase().trim();

      return (
        itType === 'service' ||
        itType === 'consultation' ||
        itType === 'laboratory' ||
        itType === 'room_rent' ||
        itType === 'surgery'
      );
    });

    if (hasPharmacyItem && !hasServiceItem) {
      return true;
    }
  }

  return false;
};

const normalizeItemTypeDisplay = (raw: string): string => {
  const lower = raw.toLowerCase().trim();
  if (!lower) return '';
  if (lower === 'pharmacy_item' || lower === 'pharmacy' || lower === 'medicine' || lower === 'drug') {
    return 'Pharmacy';
  }
  if (lower === 'laboratory' || lower === 'lab') return 'Laboratory';
  if (lower === 'room_rent' || lower === 'room rent' || lower === 'room') return 'Room Rent';
  if (lower === 'surgery') return 'Surgery';
  if (lower === 'consultation') return 'Consultation';
  if (lower === 'other') return 'Other';
  if (lower === 'service') return 'Consultation / Service';
  return raw.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

const getItemTypeBadgeClass = (label: string): string => {
  if (label === 'Pharmacy') return 'bg-purple-100 text-purple-700 border-purple-200';
  if (label === 'Laboratory') return 'bg-teal-100 text-teal-700 border-teal-200';
  if (label === 'Room Rent') return 'bg-amber-100 text-amber-700 border-amber-200';
  if (label === 'Surgery') return 'bg-rose-100 text-rose-700 border-rose-200';
  return 'bg-blue-100 text-blue-700 border-blue-200';
};

const getBillItemTypeLabels = (bill: any): string[] => {
  if (!bill) return ['Consultation'];

  // 1. Primary source of truth: Collect unique actual items[].item_type from backend response
  const items = bill.items ?? bill.bill_items ?? bill.invoice_items ?? bill.line_items ?? bill.details ?? [];
  if (Array.isArray(items) && items.length > 0) {
    const uniqueTypes: string[] = [];
    for (const it of items) {
      const rawItemType = String(it?.item_type ?? it?.itemType ?? it?.type ?? it?.category ?? '').trim();
      const normalized = rawItemType
        ? normalizeItemTypeDisplay(rawItemType)
        : (it?.medicine_id ?? it?.medicineId ?? it?.prescription_id ?? it?.prescriptionId)
          ? 'Pharmacy'
          : '';
      if (normalized && !uniqueTypes.includes(normalized)) {
        uniqueTypes.push(normalized);
      }
    }
    if (uniqueTypes.length > 0) {
      return uniqueTypes;
    }
  }

  // 2. Secondary source: Check record_type / bill_type response fields
  const rawType = String(
    bill.record_type ??
    bill.recordType ??
    bill.bill_type ??
    bill.billType ??
    bill.type ??
    bill.category ??
    bill.invoice_type ??
    bill.invoiceType ??
    bill.source_type ??
    bill.sourceType ??
    ''
  ).toLowerCase().trim();

  if (rawType === 'pharmacy_item' || rawType.includes('pharmacy') || rawType.includes('prescription') || rawType === 'rec') {
    return ['Pharmacy'];
  }
  if (rawType) {
    return [normalizeItemTypeDisplay(rawType)];
  }

  // 3. Fallback: Bill number prefix (e.g. REC-, PHR-, RX- -> Pharmacy, BIL-, INV- -> Consultation / Service)
  const billNum = String(
    bill.bill_number ??
    bill.billNumber ??
    bill.bill_id ??
    bill.billId ??
    bill.invoice_number ??
    bill.invoiceNumber ??
    bill.id ??
    ''
  ).trim();

  if (/^(REC|PHR|RX)-/i.test(billNum)) {
    return ['Pharmacy'];
  }

  return ['Consultation / Service'];
};

const getBillItemTypeLabel = (bill: any): string => getBillItemTypeLabels(bill)[0] || 'Consultation';

const isAppointmentBilled = (appt: any, billsList: any[] = []): boolean => {
  if (!appt) return false;

  const rawBillingStatus = String(
    appt.is_billed ??
    appt.billed ??
    appt.billing_status ??
    appt.billingStatus ??
    appt.payment_status ??
    appt.paymentStatus ??
    ''
  ).trim().toLowerCase();

  if (rawBillingStatus === 'true' || rawBillingStatus === 'billed' || rawBillingStatus === 'paid') {
    return true;
  }

  const apptId = String(appt.id ?? appt.appointment_id ?? appt.appointmentId ?? '');
  if (!apptId) return false;

  return billsList.some((b) => {
    const bApptId = String(b.appointment_id ?? b.appointmentId ?? b.appointment?.id ?? '');
    if (bApptId && bApptId === apptId) {
      const status = getEffectiveBillStatus(b);
      return status === 'Paid' || status === 'Partially Paid' || status === 'Pending';
    }
    return false;
  });
};

const isAppointmentCompleted = (appt: any): boolean => {
  if (!appt) return false;
  const rawStatus = String(
    appt.appointment_status ??
    appt.status ??
    appt.visit_status ??
    appt.visitStatus ??
    appt.appointmentStatus ??
    appt.state ??
    ''
  ).trim().toLowerCase();
  return (
    rawStatus === 'completed' ||
    rawStatus === 'done' ||
    rawStatus === 'finished' ||
    rawStatus === 'fulfilled' ||
    rawStatus === 'served' ||
    rawStatus === 'attended' ||
    rawStatus === 'visited'
  );
};

const MONTHS_LIST = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

const YEARS_LIST = [2024, 2025, 2026, 2027, 2028, 2029, 2030];

export const BillingPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = normalizeAppLanguage(i18n.resolvedLanguage || i18n.language);
  const dateLocale = lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';

  const monthsList = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(2026, i, 1);
      return {
        value: i + 1,
        label: new Intl.DateTimeFormat(dateLocale, { month: 'long' }).format(d),
      };
    });
  }, [dateLocale]);

  const getTranslatedStatus = useCallback((statusStr: string | undefined) => {
    const raw = (statusStr || 'Pending').trim().toLowerCase().replace(/[\_\s]+/g, '');
    if (raw === 'paid') return t('billingPage.statuses.paid');
    if (raw === 'partiallypaid' || raw === 'partial') return t('billingPage.statuses.partiallyPaid');
    if (raw === 'overdue') return t('billingPage.statuses.overdue');
    if (raw === 'refunded') return t('billingPage.statuses.refunded');
    if (raw === 'cancelled' || raw === 'canceled') return t('billingPage.statuses.cancelled');
    return t('billingPage.statuses.pending');
  }, [t]);

  const getTranslatedBillType = useCallback((typeStr: string | undefined) => {
    const raw = (typeStr || '').trim().toLowerCase();
    if (raw === 'pharmacy') return t('billingPage.billTypes.pharmacy', 'Pharmacy');
    if (raw === 'consultation' || raw === 'consultation / service') return t('billingPage.details.consultationService', 'Consultation / Service');
    if (raw === 'laboratory' || raw === 'lab') return t('billingPage.billTypes.laboratory', 'Laboratory');
    if (raw === 'room rent' || raw === 'room_rent' || raw === 'room') return t('billingPage.billTypes.roomRent', 'Room Rent');
    if (raw === 'surgery') return t('billingPage.billTypes.surgery', 'Surgery');
    if (raw === 'other') return t('billingPage.billTypes.other', 'Other');
    return typeStr || '';
  }, [t]);

  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'ledger' | 'reports'>('dashboard');

  // Ledger Bulk Actions State & Ref
  const [downloadingBillingTemplate, setDownloadingBillingTemplate] = useState<boolean>(false);
  const [uploadingBillingBulk, setUploadingBillingBulk] = useState<boolean>(false);
  const [exportingBillings, setExportingBillings] = useState<boolean>(false);
  const billingBulkUploadInputRef = useRef<HTMLInputElement>(null);

  // Time Filter for Dashboard UI (Daily, Monthly, Yearly)
  const [dashboardTimeFilter, setDashboardTimeFilter] = useState<'daily' | 'monthly' | 'yearly'>('daily');

  // Core States
  const [bills, setBills] = useState<Bill[]>([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [errorBills, setErrorBills] = useState<string | null>(null);

  // Pagination & Filtering States for Ledger
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [billTypeFilter, setBillTypeFilter] = useState<string>('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dateFilterType, setDateFilterType] = useState<'created_at' | 'due_date'>('created_at');
  const [dateRangeError, setDateRangeError] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalBills, setTotalBills] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Revenue Summary State
  const [revenueSummary, setRevenueSummary] = useState<any>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);

  // Patients Lookup List
  const [patientsList, setPatientsList] = useState<any[]>([]);
  const [allPatientsList, setAllPatientsList] = useState<any[]>([]);
  const failedPatientIdsRef = React.useRef<Set<string>>(new Set());
  const [loadingPatients, setLoadingPatients] = useState(false);

  const accountantPatientOptions = useMemo(() => {
    return patientsList.map((p) => {
      const firstName = p.first_name || p.firstName || '';
      const lastName = p.last_name || p.lastName || '';
      const combined = [firstName, lastName].filter(Boolean).join(' ').trim();
      const pName =
        combined ||
        p.name ||
        p.patient_name ||
        p.patientName ||
        p.full_name ||
        (p.id ? `Patient #${p.id}` : (p.patient_code ? `Patient ${p.patient_code}` : 'Unknown Patient'));
      const code = p.patient_code ?? p.patientCode ?? p.patient_id ?? p.patientId ?? String(p.id ?? '');
      const phone = p.phone || p.phone_number || p.phoneNumber || p.mobile || p.patient_phone || p.patientPhone || '';
      const val = String(p.id ?? p.patient_id ?? p.patientId ?? code);
      return {
        value: val,
        label: pName,
        subLabel: String(code).startsWith('PAT-') || String(code).startsWith('P-') ? String(code) : (code ? `ID: ${code}` : undefined),
        details: phone ? `Phone: ${phone}` : undefined,
      };
    });
  }, [patientsList]);

  // Reports States
  const [reportsTab, setReportsTab] = useState<'daily' | 'monthly' | 'yearly' | 'pending' | 'revenue_summary'>('daily');
  const [dailyDate, setDailyDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dailyFilter, setDailyFilter] = useState<'today' | 'yesterday' | 'last_30_days' | 'last_3_months' | 'quarterly' | 'yearly' | 'custom'>('today');
  const [dailyStartDate, setDailyStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dailyEndDate, setDailyEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [monthlyMonth, setMonthlyMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [monthlyYear, setMonthlyYear] = useState<number>(() => new Date().getFullYear());
  const [yearlyYear, setYearlyYear] = useState<number>(() => new Date().getFullYear());
  const [dailyReport, setDailyReport] = useState<any>(null);
  const [monthlyReport, setMonthlyReport] = useState<any>(null);
  const [yearlyReport, setYearlyReport] = useState<any>(null);
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  const [pendingPage, setPendingPage] = useState<number>(1);
  const [pendingPageSize, setPendingPageSize] = useState<number>(10);
  const [pendingTotalPages, setPendingTotalPages] = useState<number>(1);
  const [pendingTotalItems, setPendingTotalItems] = useState<number>(0);
  const [loadingReports, setLoadingReports] = useState(false);

  // Dynamically compute available years from bills, pending payments, report periods, and dynamic current range
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    const currentYear = new Date().getFullYear();

    // Sensible dynamic window around current year
    for (let y = currentYear - 5; y <= currentYear + 3; y++) {
      yearsSet.add(y);
    }

    // Extract any years from loaded bills
    bills.forEach((b: any) => {
      const dateStr = b.created_at || b.invoice_date || b.created || b.date;
      if (dateStr) {
        const y = new Date(dateStr).getFullYear();
        if (!isNaN(y) && y >= 2000 && y <= 2100) {
          yearsSet.add(y);
        }
      }
    });

    // Extract from pending payments if available
    if (Array.isArray(pendingPayments)) {
      pendingPayments.forEach((p: any) => {
        const dateStr = p.created_at || p.invoice_date || p.due_date || p.date;
        if (dateStr) {
          const y = new Date(dateStr).getFullYear();
          if (!isNaN(y) && y >= 2000 && y <= 2100) {
            yearsSet.add(y);
          }
        }
      });
    }

    // Include yearlyReport period if returned
    if (yearlyReport?.period) {
      const py = parseInt(String(yearlyReport.period), 10);
      if (!isNaN(py) && py >= 2000 && py <= 2100) {
        yearsSet.add(py);
      }
    }

    return Array.from(yearsSet).sort((a, b) => a - b);
  }, [bills, pendingPayments, yearlyReport?.period]);

  // Selection Detail States
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [selectedBillDetail, setSelectedBillDetail] = useState<Bill | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Modals Toggle
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Invoice PDF Action Indicator
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  const [submittingDelete, setSubmittingDelete] = useState(false);

  const { toast } = useToast();

  const triggerToast = useCallback((message: string, type: 'success' | 'error') => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  }, [toast]);

  const [newBillPatientId, setNewBillPatientId] = useState('');
  const [newBillDueDate, setNewBillDueDate] = useState('');
  const [newBillDueDateError, setNewBillDueDateError] = useState<string | null>(null);
  const [newBillRateError, setNewBillRateError] = useState<string | null>(null);
  const [newBillNotes, setNewBillNotes] = useState('');
  const [newBillGstRate, setNewBillGstRate] = useState(0);
  const [newBillDiscount, setNewBillDiscount] = useState(0);
  const [newBillDiscountType, setNewBillDiscountType] = useState<'percentage' | 'amount'>('percentage');
  const [newBillItems, setNewBillItems] = useState<BillItem[]>([
    { description: '', quantity: 1, unit_price: 0, gst_rate: 0, item_type: 'Consultation' },
  ]);
  const [submittingBill, setSubmittingBill] = useState(false);
  const [billPreview, setBillPreview] = useState<BillPreviewSource | null>(null);
  const [newBillAppointmentId, setNewBillAppointmentId] = useState<string>('');
  const [appointmentsList, setAppointmentsList] = useState<any[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [loadingApptItems, setLoadingApptItems] = useState(false);
  const [apptBilledWarning, setApptBilledWarning] = useState<string | null>(null);

  // EDIT BILL FORM STATES
  const [editDiscount, setEditDiscount] = useState(0);
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState('Pending');
  const [editDueDate, setEditDueDate] = useState('');
  const [editGstRate, setEditGstRate] = useState(0);
  const [editItems, setEditItems] = useState<BillItem[]>([]);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // COLLECT PAYMENT FORM STATES
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState<'Cash' | 'Card' | 'UPI' | 'Bank Transfer'>('Cash');
  const [collectReference, setCollectReference] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  // REFUND FORM STATES
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const todayDateString = useMemo(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().split('T')[0];
  }, []);

  // Helper Formatter
  const formatCurrency = (amount: number | string | undefined) => {
    if (amount === undefined || amount === null) return '₹0.00';
    const parsed = typeof amount === 'number' ? amount : parseFloat(String(amount));
    const num = isNaN(parsed) ? 0 : Math.max(0, Math.abs(parsed));
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(num);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    try {
      return new Intl.DateTimeFormat(dateLocale, {
        dateStyle: 'medium',
      }).format(new Date(dateString));
    } catch {
      return dateString;
    }
  };

  // Fetch Patients List for Create dropdown dynamically aggregating registered patients, completed appointments, and past bills
  const isOfflineOrNetworkFailure = (err?: unknown): boolean =>
    isBrowserOffline() || isNetworkFailureError(err);

  const shouldUseOfflineBilling = (): boolean =>
    isOfflineScopeAuthenticated() &&
    (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken());

  const fetchPatients = async () => {
    setLoadingPatients(true);
    try {
      let patientsData: any[] = [];
      let apptsData: any[] = [];
      let billsData: any[] = [];

      if (shouldUseOfflineBilling()) {
        const [cachedPatients, cachedAppts, cachedBills] = await Promise.all([
          readOfflinePatients(),
          readOfflineAppointments(),
          readOfflineBills(),
        ]);
        patientsData = cachedPatients.filter((p: any) => !p.is_deleted && !p.deleted && String(p.status || '').toLowerCase() !== 'deleted');
        apptsData = cachedAppts;
        billsData = cachedBills;
      } else {
        const [patientsRes, apptsRes, billsRes] = await Promise.all([
          listPatientsApi({ page: 1, size: 1000 }).catch(() => null),
          listAppointmentsApi({ page: 1, size: 1000 }).catch(() => null),
          listBillsApi({ page: 1, size: 1000 }).catch(() => null),
        ]);

        const rawPatients = patientsRes?.data?.items ?? (patientsRes as any)?.items ?? (Array.isArray(patientsRes?.data) ? patientsRes.data : (Array.isArray(patientsRes) ? patientsRes : []));
        patientsData = Array.isArray(rawPatients)
          ? rawPatients.filter((p: any) => !p.is_deleted && !p.deleted && String(p.status || '').toLowerCase() !== 'deleted')
          : [];
        apptsData = apptsRes?.data?.items ?? (apptsRes as any)?.items ?? (Array.isArray(apptsRes?.data) ? apptsRes.data : (Array.isArray(apptsRes) ? apptsRes : []));
        billsData = billsRes?.data?.items ?? (billsRes as any)?.items ?? (Array.isArray(billsRes?.data) ? billsRes.data : (Array.isArray(billsRes) ? billsRes : []));

        if (patientsData.length === 0 && apptsData.length === 0 && billsData.length === 0 && isBrowserOffline() && isOfflineScopeAuthenticated()) {
          const [cachedPatients, cachedAppts, cachedBills] = await Promise.all([
            readOfflinePatients(),
            readOfflineAppointments(),
            readOfflineBills(),
          ]);
          patientsData = cachedPatients;
          apptsData = cachedAppts;
          billsData = cachedBills;
        }
      }

      const combinedBills = [...(Array.isArray(billsData) ? billsData : []), ...(Array.isArray(bills) ? bills : [])];

      const patientMap = new Map<string, any>();

      const addOrMerge = (raw: any) => {
        if (!raw || typeof raw !== 'object') return;
        const patObj = (raw.patient && typeof raw.patient === 'object') ? raw.patient : raw;

        const isDeleted = Boolean(
          patObj.is_deleted || patObj.deleted || String(patObj.status || '').toLowerCase() === 'deleted' ||
          raw.is_deleted || raw.deleted || String(raw.status || '').toLowerCase() === 'deleted'
        );
        if (isDeleted) return;

        const id = patObj.id ?? patObj.patient_id ?? patObj.patientId ?? raw.patient_id ?? raw.patientId ?? patObj.userId ?? patObj.user_id;
        const code = patObj.patient_code ?? patObj.patientCode ?? raw.patient_code ?? raw.patientCode ?? patObj.code;

        if (!id && !code) return;

        const firstName = patObj.first_name || patObj.firstName || '';
        const lastName = patObj.last_name || patObj.lastName || '';
        const combinedName = [firstName, lastName].filter(Boolean).join(' ').trim();
        const directName = patObj.name || patObj.patient_name || patObj.patientName || patObj.full_name || raw.patient_name || raw.patientName || '';
        const name = combinedName || directName || '';
        const phone = patObj.phone || patObj.phone_number || patObj.phoneNumber || patObj.mobile || raw.patient_phone || raw.patientPhone || raw.phone || raw.mobile || '';

        const idKey = id !== undefined && id !== null && String(id).trim() !== '' ? String(id).trim().toLowerCase() : '';
        const codeKey = code ? String(code).trim().toLowerCase() : '';

        // Find existing match by ID or Code
        let matchedKey = '';
        if (idKey && patientMap.has(idKey)) {
          matchedKey = idKey;
        } else if (codeKey && patientMap.has(codeKey)) {
          matchedKey = codeKey;
        } else {
          for (const [k, item] of patientMap.entries()) {
            const itemId = String(item.id ?? '').toLowerCase();
            const itemCode = String(item.patient_code ?? '').toLowerCase();
            if ((idKey && itemId === idKey) || (codeKey && itemCode === codeKey)) {
              matchedKey = k;
              break;
            }
          }
        }

        const candidate = {
          ...patObj,
          id: id ?? code,
          patient_id: id,
          patientId: id,
          patient_code: code || (id ? String(id) : ''),
          patientCode: code || (id ? String(id) : ''),
          first_name: firstName,
          last_name: lastName,
          name: name,
          phone: phone,
          is_deleted: false,
        };

        if (matchedKey) {
          const existing = patientMap.get(matchedKey);
          const hasBetterName = candidate.name && candidate.name !== 'Unknown Patient' && !candidate.name.startsWith('Patient #');
          const merged = {
            ...existing,
            ...candidate,
            name: hasBetterName ? candidate.name : (existing.name || candidate.name),
            first_name: candidate.first_name || existing.first_name,
            last_name: candidate.last_name || existing.last_name,
            phone: candidate.phone || existing.phone,
            patient_code: candidate.patient_code || existing.patient_code,
            id: existing.id ?? candidate.id,
          };
          patientMap.set(matchedKey, merged);
        } else {
          const newKey = idKey || codeKey;
          patientMap.set(newKey, candidate);
        }
      };

      // 1. Add all direct registered patients from listPatientsApi
      patientsData.forEach(addOrMerge);

      // 2. Add patients from completed and past appointments
      if (Array.isArray(apptsData)) {
        apptsData.forEach((app: any) => {
          if (app.patient && typeof app.patient === 'object') {
            addOrMerge(app.patient);
          }
          addOrMerge(app);
        });
      }

      // 3. Add patients from past bills (invoices ledger)
      if (Array.isArray(combinedBills)) {
        combinedBills.forEach((bill: any) => {
          if (bill.patient && typeof bill.patient === 'object') {
            addOrMerge(bill.patient);
          }
          addOrMerge(bill);
        });
      }

      // 4. Add existing allPatientsList
      if (Array.isArray(allPatientsList)) {
        allPatientsList.forEach(addOrMerge);
      }

      const mergedList = Array.from(patientMap.values());

      setAllPatientsList(mergedList);
      setPatientsList(mergedList);

      // 5. Asynchronously fetch details for any patient who only had an ID and no name
      const missingDetailsIds = mergedList
        .filter((p) => (!p.name || p.name === 'Unknown Patient' || p.name.startsWith('Patient #')) && p.id && !failedPatientIdsRef.current.has(String(p.id)))
        .map((p) => String(p.id))
        .slice(0, 15);

      if (missingDetailsIds.length > 0) {
        Promise.allSettled(missingDetailsIds.map((id) => getPatientByIdApi(id))).then((results) => {
          let updated = false;
          results.forEach((res, i) => {
            if (res.status === 'fulfilled' && res.value?.data) {
              addOrMerge(res.value.data);
              updated = true;
            } else {
              failedPatientIdsRef.current.add(missingDetailsIds[i]);
            }
          });
          if (updated) {
            const updatedList = Array.from(patientMap.values());
            setAllPatientsList(updatedList);
            setPatientsList(updatedList);
          }
        }).catch(() => {});
      }
    } catch (err) {
      console.error('Error fetching patients list:', err);
    } finally {
      setLoadingPatients(false);
    }
  };

  // Fetch Revenue Summary
  const fetchRevenueSummary = useCallback(async () => {
    const loadCachedSummary = () => {
      if (!isOfflineScopeAuthenticated()) return;
      const snap = readOfflinePageSnapshot<{ revenueSummary?: any }>(OFFLINE_PAGE_IDS.billingDashboard);
      if (snap?.data?.revenueSummary) {
        setRevenueSummary(snap.data.revenueSummary);
      }
    };

    if (shouldUseOfflineBilling()) {
      loadCachedSummary();
      return;
    }

    setLoadingSummary(true);
    try {
      const res = await getRevenueSummaryApi();
      const summaryData = res?.data ?? res;
      setRevenueSummary(summaryData);
      if (summaryData) {
        const existingSnap = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingDashboard)?.data || {};
        saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.billingDashboard, { ...existingSnap, revenueSummary: summaryData });
      }
    } catch (err) {
      if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
        loadCachedSummary();
      } else {
        console.error('Error fetching revenue summary:', err);
      }
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const mergeBillsWithQueue = useCallback(async (serverBills: any[]) => {
    if (!isOfflineScopeAuthenticated()) return serverBills;
    const queue = await readScopeSyncQueue();
    const billQueue = queue.filter((q) => q.entity === 'bills');

    const deletedIds = new Set(
      billQueue.filter((q) => q.action === 'delete').map((q) => String(q.localId))
    );

    const statusById = new Map<string, { status: 'pending' | 'failed'; error?: string; requiresReconciliation?: boolean }>();
    const updatesById = new Map<string, Record<string, unknown>>();

    billQueue.forEach((q) => {
      const idKey = String(q.localId);
      if (q.action === 'create' || q.action === 'update') {
        statusById.set(idKey, {
          status: q.status === 'failed' ? 'failed' : 'pending',
          error: q.error,
          requiresReconciliation: q.requiresReconciliation,
        });
      }
      if (q.action === 'update' && q.payload) {
        updatesById.set(idKey, q.payload);
      }
    });

    const merged = serverBills
      .filter((b) => !deletedIds.has(String(b._localId ?? b.id)))
      .map((b) => {
        const key = String(b._localId ?? b.id);
        const upd = updatesById.get(key);
        const syncMeta = statusById.get(key);
        return {
          ...b,
          ...(upd || {}),
          ...(syncMeta
            ? {
                _offlineSyncStatus: syncMeta.status,
                _offlineSyncError: syncMeta.error,
                _requiresReconciliation: syncMeta.requiresReconciliation,
              }
            : {}),
        };
      });

    const existingIds = new Set(merged.map((b) => String(b._localId ?? b.id)));
    const localPending = billQueue
      .filter((q) => q.action === 'create' && !existingIds.has(String(q.localId)) && !deletedIds.has(String(q.localId)))
      .map((q) => {
        const p = q.payload || {};
        return {
          ...p,
          id: q.localId,
          _localId: q.localId,
          bill_number: (p.bill_number as string) || q.localId,
          created_at: (p.created_at as string) || new Date(q.createdAt).toISOString(),
          _offlineSyncStatus: (q.status === 'failed' ? 'failed' : 'pending') as 'pending' | 'failed',
          _offlineSyncError: q.error,
          _requiresReconciliation: q.requiresReconciliation,
        };
      });

    return [...localPending, ...merged];
  }, []);

  const filterAndPaginateCachedBills = useCallback((allBills: any[]) => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = allBills.filter((b) => {
      if (q) {
        const billNum = String(b.bill_number ?? b.billNumber ?? b.bill_id ?? b.billId ?? b.id ?? '').toLowerCase();
        const patName = String(b.patient_name ?? b.patientName ?? b.patient?.name ?? '').toLowerCase();
        if (!billNum.includes(q) && !patName.includes(q)) return false;
      }
      if (statusFilter !== 'All') {
        const st = String(b.status ?? b.payment_status ?? b.paymentStatus ?? 'Pending').toLowerCase();
        if (st !== statusFilter.toLowerCase()) return false;
      }
      if (billTypeFilter !== 'All') {
        const filterLower = billTypeFilter.toLowerCase();
        const itemLabels = getBillItemTypeLabels(b).map((l) => l.toLowerCase());
        const rawBillType = String(b.bill_type ?? b.billType ?? '').toLowerCase();
        if (!itemLabels.includes(filterLower) && rawBillType !== filterLower) return false;
      }
      if (startDate || endDate) {
        const rawDate = String(
          dateFilterType === 'due_date'
            ? (b.due_date ?? b.dueDate ?? '')
            : (b.created_at ?? b.createdAt ?? '')
        ).slice(0, 10);
        if (startDate && (!rawDate || rawDate < startDate)) return false;
        if (endDate && (!rawDate || rawDate > endDate)) return false;
      }
      return true;
    });

    filtered.sort((a, b) => {
      const dir = sortOrder === 'asc' ? 1 : -1;
      if (sortBy === 'total_amount') {
        return ((Number(a.total_amount ?? a.totalAmount ?? 0)) - (Number(b.total_amount ?? b.totalAmount ?? 0))) * dir;
      }
      const dateA = new Date(a[sortBy] ?? a.created_at ?? a.createdAt ?? 0).getTime();
      const dateB = new Date(b[sortBy] ?? b.created_at ?? b.createdAt ?? 0).getTime();
      return (dateA - dateB) * dir;
    });

    const totalCount = filtered.length;
    const pages = Math.max(1, Math.ceil(totalCount / pageSize));
    const safePage = Math.min(Math.max(1, page), pages);
    const start = (safePage - 1) * pageSize;
    return {
      items: filtered.slice(start, start + pageSize),
      totalCount,
      pages,
    };
  }, [searchQuery, statusFilter, billTypeFilter, startDate, endDate, dateFilterType, sortBy, sortOrder, page, pageSize]);

  // Fetch Bills List
  const fetchBills = useCallback(async () => {
    if (startDate && endDate && startDate > endDate) {
      const validationMsg = 'From Date cannot be greater than To Date.';
      setDateRangeError(validationMsg);
      setErrorBills(validationMsg);
      return;
    }

    const loadOfflineBills = async () => {
      if (!isOfflineScopeAuthenticated()) {
        setBills([]);
        setTotalBills(0);
        setTotalPages(1);
        return;
      }
      const cached = await readOfflineBills();
      const merged = await mergeBillsWithQueue(cached);
      const { items, totalCount, pages } = filterAndPaginateCachedBills(merged);
      setBills(items);
      setTotalBills(totalCount);
      setTotalPages(pages);
      setErrorBills(null);
    };

    setDateRangeError(null);
    setLoadingBills(true);
    setErrorBills(null);
    try {
      if (shouldUseOfflineBilling()) {
        await loadOfflineBills();
        return;
      }

      const params: any = {
        page,
        size: pageSize,
        sort_by: sortBy,
        sort_order: sortOrder,
      };
      if (statusFilter !== 'All') {
        params.status = statusFilter;
      }
      if (billTypeFilter !== 'All') {
        params.bill_type = billTypeFilter;
      }
      if (startDate) {
        params.start_date = startDate;
      }
      if (endDate) {
        params.end_date = endDate;
      }
      if (startDate || endDate) {
        params.date_type = dateFilterType;
        params.date_field = dateFilterType;
        params.filter_by = dateFilterType;
        params.date_filter_type = dateFilterType;
        params.dateType = dateFilterType;
        params.dateField = dateFilterType;
        const shortType = dateFilterType === 'created_at' ? 'created' : 'due';
        params.date_filter = shortType;
        params.dateFilter = shortType;
      }

      const res = await listBillsApi(params);
      const data = res?.data ?? res;
      if (data && Array.isArray(data.items)) {
        const isUnfilteredFirstPage =
          !searchQuery.trim() &&
          statusFilter === 'All' &&
          billTypeFilter === 'All' &&
          !startDate &&
          !endDate &&
          page === 1 &&
          (data.total ?? data.items.length) <= data.items.length;

        if (isUnfilteredFirstPage && data.items.length > 0) {
          await replaceOfflineBills(data.items).catch(() => undefined);
        } else if (data.items.length > 0) {
          await saveOfflineBills(data.items).catch(() => undefined);
        }

        const merged = await mergeBillsWithQueue(data.items);
        setBills(merged);
        setTotalBills(data.total ?? merged.length);
        setTotalPages(data.pages ?? Math.ceil((data.total ?? merged.length) / pageSize));
      } else if (Array.isArray(data)) {
        if (data.length > 0) {
          await saveOfflineBills(data).catch(() => undefined);
        }
        const merged = await mergeBillsWithQueue(data);
        setBills(merged);
        setTotalBills(merged.length);
        setTotalPages(Math.ceil(merged.length / pageSize));
      } else if (isBrowserOffline() && isOfflineScopeAuthenticated()) {
        await loadOfflineBills();
      } else {
        setBills([]);
        setTotalBills(0);
        setTotalPages(1);
      }
    } catch (err) {
      if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
        await loadOfflineBills();
      } else {
        setErrorBills(getApiErrorMessage(err));
      }
    } finally {
      setLoadingBills(false);
    }
  }, [page, pageSize, searchQuery, statusFilter, billTypeFilter, startDate, endDate, dateFilterType, sortBy, sortOrder, mergeBillsWithQueue, filterAndPaginateCachedBills]);

  // Fetch Selected Bill Detail
  const fetchBillDetail = useCallback(async (billId: string) => {
    const localBill =
      findBillBySelectionKey(bills, billId) ||
      findBillBySelectionKey(pendingPayments, billId);

    const internalId = localBill ? (localBill.id ?? localBill.billing_id ?? billId) : billId;

    if (localBill) {
      setSelectedBillDetail(localBill);
    }

    if (shouldUseOfflineBilling() || isTempBillId(internalId) || isTempBillId(billId)) {
      return;
    }

    setLoadingDetail(true);
    try {
      let res: any;
      if (String(billId).startsWith('PHR-') || String(billId).startsWith('REC-')) {
        const { getInvoiceByIdApi } = await import('@/api/api');
        try {
          res = await getInvoiceByIdApi(internalId);
        } catch (e) {
          res = await getBillByIdApi(internalId);
        }
      } else {
        try {
          res = await getBillByIdApi(internalId);
        } catch (e) {
          const { getInvoiceByIdApi } = await import('@/api/api');
          res = await getInvoiceByIdApi(internalId).catch(() => null);
        }
      }

      const fetchedData = res?.data?.data ?? res?.data ?? res;
      const usableFetch = isUsableBillPayload(fetchedData);
      const fetchIsDifferentBill = Boolean(localBill && usableFetch && billNumbersConflict(localBill, fetchedData));

      if (usableFetch && !fetchIsDifferentBill) {
        const unifiedDueDate = fetchedData.due_date ?? fetchedData.dueDate ?? fetchedData.due_date_time;
        const unifiedStatus = fetchedData.status ?? fetchedData.payment_status ?? fetchedData.paymentStatus ?? fetchedData.billing_status;
        const localName = getBillSnapshotPatientName(localBill);
        const fetchedName = getBillSnapshotPatientName(fetchedData);
        const displayName = localName || fetchedName;

        setSelectedBillDetail({
          ...localBill,
          ...fetchedData,
          ...(unifiedDueDate ? { due_date: unifiedDueDate, dueDate: unifiedDueDate } : {}),
          ...(unifiedStatus ? { status: unifiedStatus, payment_status: unifiedStatus, paymentStatus: unifiedStatus } : {}),
          ...(displayName
            ? {
                patient_name: displayName,
                patientName: displayName,
              }
            : {}),
          ...(localBill
            ? {
                patient_id: localBill.patient_id ?? localBill.patientId ?? fetchedData.patient_id ?? fetchedData.patientId,
                patientId: localBill.patientId ?? localBill.patient_id ?? fetchedData.patientId ?? fetchedData.patient_id,
              }
            : {}),
        });
      } else if (localBill) {
        setSelectedBillDetail(localBill);
      }
    } catch (err) {
      if (isOfflineOrNetworkFailure(err) && localBill) {
        setSelectedBillDetail(localBill);
      } else {
        showApiError(err, 'Error loading bill details.');
        setSelectedBillId(null);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, [bills, pendingPayments]);

  // Fetch Reports Data based on active filter or tab
  const fetchReports = useCallback(async () => {
    const loadCachedReports = () => {
      if (!isOfflineScopeAuthenticated()) return;
      const dashSnap = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingDashboard)?.data;
      const repSnap = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingReports)?.data;
      if (dashSnap) {
        if (dashSnap.dailyReport) setDailyReport(dashSnap.dailyReport);
        if (dashSnap.monthlyReport) setMonthlyReport(dashSnap.monthlyReport);
        if (dashSnap.yearlyReport) setYearlyReport(dashSnap.yearlyReport);
      }
      if (repSnap) {
        if (repSnap.dailyReport) setDailyReport(repSnap.dailyReport);
        if (repSnap.monthlyReport) setMonthlyReport(repSnap.monthlyReport);
        if (repSnap.yearlyReport) setYearlyReport(repSnap.yearlyReport);
        if (Array.isArray(repSnap.pendingPayments)) {
          setPendingPayments(repSnap.pendingPayments);
          setPendingTotalItems(repSnap.pendingTotalItems ?? repSnap.pendingPayments.length);
          setPendingPageSize(repSnap.pendingPageSize ?? 10);
          setPendingTotalPages(repSnap.pendingTotalPages ?? 1);
        }
      }
    };

    if (shouldUseOfflineBilling()) {
      loadCachedReports();
      return;
    }

    setLoadingReports(true);
    try {
      if (activeTab === 'dashboard') {
        if (dashboardTimeFilter === 'daily') {
          try {
            const dailyRes = await getDailyReportApi({ target_date: dailyDate });
            const data = dailyRes?.data ?? dailyRes;
            const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
            setDailyReport(inner);
            const existing = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingDashboard)?.data || {};
            saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.billingDashboard, { ...existing, dailyReport: inner });
          } catch (e) {
            if (isOfflineOrNetworkFailure(e)) loadCachedReports();
            else console.warn('Daily report fetch error:', e);
          }
        } else if (dashboardTimeFilter === 'monthly') {
          try {
            const monthlyRes = await getMonthlyReportApi({ month: monthlyMonth, year: monthlyYear });
            const data = monthlyRes?.data ?? monthlyRes;
            const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
            setMonthlyReport(inner);
            const existing = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingDashboard)?.data || {};
            saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.billingDashboard, { ...existing, monthlyReport: inner });
          } catch (e) {
            if (isOfflineOrNetworkFailure(e)) loadCachedReports();
            else console.warn('Monthly report fetch error (falling back to summary):', e);
          }
        } else if (dashboardTimeFilter === 'yearly') {
          try {
            const yearlyRes = await getYearlyReportApi({ year: yearlyYear });
            const data = yearlyRes?.data ?? yearlyRes;
            const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
            setYearlyReport(inner);
            const existing = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingDashboard)?.data || {};
            saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.billingDashboard, { ...existing, yearlyReport: inner });
          } catch (e) {
            if (isOfflineOrNetworkFailure(e)) loadCachedReports();
            else console.warn('Yearly report fetch error (falling back to summary):', e);
          }
        }
      } else {
        // Financial Reports Tab
        if (reportsTab === 'daily') {
          try {
            const dailyParams: any = {
              filter: dailyFilter,
              filter_type: dailyFilter,
            };
            if (dailyFilter === 'custom') {
              dailyParams.start_date = dailyStartDate;
              dailyParams.end_date = dailyEndDate;
              dailyParams.target_date = dailyStartDate;
            }
            const dailyRes = await getDailyReportApi(dailyParams);
            const data = dailyRes?.data ?? dailyRes;
            const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
            setDailyReport(inner);
            const existing = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingReports)?.data || {};
            saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.billingReports, { ...existing, dailyReport: inner });
          } catch (e) {
            if (isOfflineOrNetworkFailure(e)) loadCachedReports();
            else console.warn('Daily report fetch error:', e);
          }
        }

        if (reportsTab === 'monthly') {
          try {
            const res = await getMonthlyReportApi({ month: monthlyMonth, year: monthlyYear });
            const monthlyData = res?.data ?? res;
            setMonthlyReport(monthlyData);
            const existing = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingReports)?.data || {};
            saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.billingReports, { ...existing, monthlyReport: monthlyData });
          } catch (e) {
            if (isOfflineOrNetworkFailure(e)) loadCachedReports();
            else console.warn('Monthly report fetch error:', e);
          }
        } else if (reportsTab === 'yearly') {
          try {
            const res = await getYearlyReportApi({ year: yearlyYear });
            const data = res?.data ?? res;
            const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
            setYearlyReport(inner);
            const existing = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingReports)?.data || {};
            saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.billingReports, { ...existing, yearlyReport: inner });
          } catch (e) {
            if (isOfflineOrNetworkFailure(e)) loadCachedReports();
            else console.warn('Yearly report fetch error:', e);
          }
        } else if (reportsTab === 'pending') {
          try {
            const res = await getPendingPaymentsApi({ page: pendingPage, size: pendingPageSize, page_size: pendingPageSize });
            const data = res?.data ?? res;
            const items = Array.isArray(data?.items)
              ? data.items
              : Array.isArray(data?.bills)
                ? data.bills
                : Array.isArray(data?.data)
                  ? data.data
                  : Array.isArray(data)
                    ? data
                    : [];
            setPendingPayments(items);

            const total = data?.total ?? data?.total_items ?? data?.totalItems ?? data?.count ?? items.length;
            const size = data?.size ?? data?.page_size ?? data?.pageSize ?? data?.limit ?? pendingPageSize;
            const pages = data?.total_pages ?? data?.totalPages ?? data?.pages ?? (size > 0 ? Math.ceil(total / size) : 1);

            setPendingTotalItems(total);
            setPendingPageSize(size);
            setPendingTotalPages(pages || 1);
            const existing = readOfflinePageSnapshot<Record<string, any>>(OFFLINE_PAGE_IDS.billingReports)?.data || {};
            saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.billingReports, {
              ...existing,
              pendingPayments: items,
              pendingTotalItems: total,
              pendingPageSize: size,
              pendingTotalPages: pages || 1,
            });
          } catch (e) {
            if (isOfflineOrNetworkFailure(e)) loadCachedReports();
            else console.warn('Pending payments fetch error:', e);
          }
        }
      }
    } catch (err) {
      if (isOfflineOrNetworkFailure(err)) loadCachedReports();
      else console.error('Error fetching reports:', err);
    } finally {
      setLoadingReports(false);
    }
  }, [activeTab, dashboardTimeFilter, reportsTab, dailyFilter, dailyStartDate, dailyEndDate, dailyDate, monthlyMonth, monthlyYear, yearlyYear, pendingPage, pendingPageSize]);

  // Initial and reactive loads
  useEffect(() => {
    fetchPatients();
  }, []);

  // Fetch details for any missing patient IDs present in bills or pending payments
  useEffect(() => {
    const rawIds = [
      ...bills.map((b) => b.patient_id ?? b.patientId),
      ...(Array.isArray(pendingPayments) ? pendingPayments.map((p) => p.patient_id ?? p.patientId) : []),
    ];

    const missingPatientIds = [
      ...new Set(
        rawIds
          .filter(
            (id) =>
              id !== undefined &&
              id !== null &&
              String(id).trim() !== '' &&
              String(id) !== 'undefined' &&
              String(id) !== 'null' &&
              !allPatientsList.some((p) => String(p.id) === String(id) || String(p.patient_code) === String(id)) &&
              !failedPatientIdsRef.current.has(String(id))
          )
          .map((id) => String(id))
      ),
    ];

    if (missingPatientIds.length === 0) return;

    let isMounted = true;
    (async () => {
      const results = await Promise.allSettled(missingPatientIds.map((id) => getPatientByIdApi(id)));
      if (!isMounted) return;

      results.forEach((res, i) => {
        if (res.status === 'rejected' || (res.status === 'fulfilled' && !res.value?.data)) {
          failedPatientIdsRef.current.add(missingPatientIds[i]);
        }
      });

      const newPatients = results
        .filter((res): res is PromiseFulfilledResult<any> => res.status === 'fulfilled')
        .map((res) => res.value?.data)
        .filter(Boolean);

      if (newPatients.length > 0) {
        setAllPatientsList((prev) => {
          const existing = new Set(prev.map((p) => String(p.id)));
          return [...prev, ...newPatients.filter((p) => !existing.has(String(p.id)))];
        });
        setPatientsList((prev) => {
          const existing = new Set(prev.map((p) => String(p.id)));
          return [...prev, ...newPatients.filter((p) => !existing.has(String(p.id)))];
        });
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [bills, pendingPayments, allPatientsList]);

  useEffect(() => {
    fetchRevenueSummary();
  }, [fetchRevenueSummary]);

  useEffect(() => {
    fetchBills();
  }, [fetchBills]);

  useEffect(() => {
    if (selectedBillId) {
      fetchBillDetail(selectedBillId);
    } else {
      setSelectedBillDetail(null);
    }
  }, [selectedBillId, fetchBillDetail]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  useEffect(() => {
    let wasOffline = isBrowserOffline();
    const unsubNet = subscribeNetworkStatus((status) => {
      if (status === 'offline') {
        wasOffline = true;
      } else if (status === 'online' && wasOffline) {
        wasOffline = false;
        void fetchRevenueSummary();
        void fetchBills();
        void fetchReports();
        void fetchPatients();
      }
    });
    const unsubSync = subscribeOfflineSyncResult((event) => {
      if (event.entity === 'bills') {
        if (!event.success && event.error) {
          triggerToast(event.error, 'error');
        }
        void fetchBills();
        void fetchRevenueSummary();
        void fetchReports();
      }
    });
    return () => {
      unsubNet();
      unsubSync();
    };
  }, [fetchBills, fetchRevenueSummary, fetchReports]);

  // Sync edit modal fields when bill detail is loaded
  const syncEditFormFromDetail = useCallback((bill: Bill | null) => {
    if (!bill) return;

    const discount = bill.discount_percent ?? bill.discount_rate ?? bill.discountRate ?? bill.discount_percent_rate ?? bill.discount ?? 0;
    setEditDiscount(Number(discount) || 0);

    const remarks = bill.notes ?? bill.remarks ?? bill.invoice_remarks ?? bill.invoiceRemarks ?? bill.comments ?? bill.description ?? '';
    setEditNotes(String(remarks));

    const statusVal = normalizeStatusForDropdown(bill.status ?? bill.payment_status ?? bill.paymentStatus ?? bill.billing_status ?? bill.billingStatus, bill);
    setEditStatus(statusVal);

    const rawDueDate = bill.due_date ?? bill.dueDate ?? bill.due_date_time ?? '';
    const formattedDueDate = rawDueDate.includes('T') ? rawDueDate.split('T')[0] : String(rawDueDate);
    setEditDueDate(formattedDueDate);

    const items = bill.items ?? bill.bill_items ?? bill.invoice_items ?? bill.line_items ?? bill.details ?? [];
    const gst = bill.gst_rate ?? bill.gstRate ?? bill.tax_rate ?? bill.taxRate ?? bill.gst_percent ?? bill.gstPercent ?? (items.length > 0 ? (items[0].gst_rate ?? items[0].gstRate ?? items[0].tax_rate ?? 18) : 18);
    setEditGstRate(Number(gst) || 0);

    setEditItems(
      items.length > 0
        ? items.map((item: any) => ({
          description: item.description || item.name || item.item_name || item.itemName || '',
          quantity: Number(item.quantity ?? item.qty ?? 1),
          unit_price: Number(item.unit_price ?? item.unitPrice ?? item.rate ?? item.price ?? item.unit_rate ?? 0),
          gst_rate: Number(item.gst_rate ?? item.gstRate ?? item.tax_rate ?? item.taxRate ?? item.tax_percent ?? gst),
          item_type: item.item_type || item.itemType || item.type || item.category || 'Consultation',
          medicine_id: item.medicine_id ?? item.medicineId,
        }))
        : [{ description: '', quantity: 1, unit_price: 0, gst_rate: Number(gst) || 0, item_type: 'Consultation' }]
    );
  }, []);

  useEffect(() => {
    if (selectedBillDetail) {
      syncEditFormFromDetail(selectedBillDetail);
    }
  }, [selectedBillDetail, showEditModal, syncEditFormFromDetail]);

  // Pre-fill collect payment when modal opens
  useEffect(() => {
    if (showPaymentModal && selectedBillDetail) {
      const balance = selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount ?? 0;
      setCollectAmount(String(balance));
      setCollectReference('');
      setCollectMethod('Cash');
    }
  }, [showPaymentModal, selectedBillDetail]);

  // Pre-fill refund when modal opens
  useEffect(() => {
    if (showRefundModal && selectedBillDetail) {
      const paid = selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0;
      setRefundAmount(String(paid));
      setRefundReason('');
    }
  }, [showRefundModal, selectedBillDetail]);

  useEffect(() => {
    if (showCreateModal) {
      fetchPatients();
    }
  }, [showCreateModal]);

  useEffect(() => {
    if (!newBillPatientId) {
      setAppointmentsList([]);
      setNewBillAppointmentId('');
      return;
    }

    const fetchPatientAppointments = async () => {
      setLoadingAppointments(true);
      try {
        const selectedPatientObj = patientsList.find(
          (p) => String(p.id) === String(newBillPatientId) || String(p.patient_code) === String(newBillPatientId)
        );

        const params: any = { page: 1, size: 1000 };
        const numId = Number(newBillPatientId);
        if (!isNaN(numId)) {
          params.patient_id = numId;
        }

        let res = await listAppointmentsApi(params);
        let data = res?.data?.items ?? (res as any)?.items ?? (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []));

        if ((!data || data.length === 0) && params.patient_id) {
          const fallbackRes = await listAppointmentsApi({ page: 1, size: 1000 });
          data = fallbackRes?.data?.items ?? (fallbackRes as any)?.items ?? (Array.isArray(fallbackRes?.data) ? fallbackRes.data : (Array.isArray(fallbackRes) ? fallbackRes : []));
        }

        const completedAppts = data.filter((app: any) => {
          if (!isAppointmentCompleted(app)) return false;

          const appPatientId = String(app.patient_id ?? app.patientId ?? app.patient?.id ?? '').toLowerCase().trim();
          const appPatientCode = String(app.patient_code ?? app.patientCode ?? app.patient?.patient_code ?? app.patient?.patientCode ?? '').toLowerCase().trim();
          const selId = String(selectedPatientObj?.id ?? newBillPatientId).toLowerCase().trim();
          const selCode = String(selectedPatientObj?.patient_code ?? selectedPatientObj?.patientCode ?? '').toLowerCase().trim();

          const appDigits = appPatientId.replace(/\D/g, '') || appPatientCode.replace(/\D/g, '');
          const selDigits = selId.replace(/\D/g, '') || selCode.replace(/\D/g, '');

          if (appPatientId || appPatientCode) {
            return (
              (appPatientId && (appPatientId === selId || appPatientId === selCode)) ||
              (appPatientCode && (appPatientCode === selId || appPatientCode === selCode)) ||
              (appDigits && selDigits && appDigits === selDigits)
            );
          }
          return true;
        });

        setAppointmentsList(completedAppts);
      } catch (err) {
        console.error('Error fetching patient appointments:', err);
        setAppointmentsList([]);
      } finally {
        setLoadingAppointments(false);
      }
    };

    fetchPatientAppointments();
  }, [newBillPatientId, patientsList]);

  // Helper to normalize any backend item structure into a valid BillItem
  const mapBackendItemToBillItem = (it: any): BillItem => {
    if (!it || typeof it !== 'object') {
      return { description: 'Service Item', quantity: 1, unit_price: 0, gst_rate: 0, item_type: 'Consultation' };
    }

    const rawType = String(it.item_type ?? it.itemType ?? it.type ?? it.category ?? 'Consultation').trim();
    let normalizedType = 'Consultation';
    const lower = rawType.toLowerCase();

    if (lower.includes('consult') || lower.includes('doctor') || lower.includes('visit')) {
      normalizedType = 'Consultation';
    } else if (lower.includes('lab') || lower.includes('test') || lower.includes('pathology')) {
      normalizedType = 'Laboratory';
    } else if (lower.includes('pharm') || lower.includes('med') || lower.includes('drug')) {
      normalizedType = 'Pharmacy';
    } else if (lower.includes('room') || lower.includes('bed') || lower.includes('ward') || lower.includes('rent')) {
      normalizedType = 'Room Rent';
    } else if (lower.includes('surg') || lower.includes('op') || lower.includes('procedure')) {
      normalizedType = 'Surgery';
    } else if (['Consultation', 'Laboratory', 'Pharmacy', 'Room Rent', 'Surgery'].includes(rawType)) {
      normalizedType = rawType;
    } else {
      normalizedType = rawType || 'Other';
    }

    const desc = String(
      it.description ??
      it.item_name ??
      it.itemName ??
      it.name ??
      it.service_name ??
      it.serviceName ??
      it.title ??
      'Billing Item'
    ).trim();

    const qty = Math.max(1, Number(it.quantity ?? it.qty ?? it.count ?? 1));
    const rate = Math.max(0, Number(it.unit_price ?? it.unitPrice ?? it.rate ?? it.price ?? it.amount ?? it.fee ?? it.cost ?? 0));
    const tax = Math.max(0, Number(it.gst_rate ?? it.gstRate ?? it.tax_rate ?? it.taxRate ?? it.tax ?? 0));

    return {
      id: it.id ? String(it.id) : undefined,
      description: desc,
      quantity: isNaN(qty) ? 1 : qty,
      unit_price: isNaN(rate) ? 0 : rate,
      gst_rate: isNaN(tax) ? 0 : tax,
      item_type: normalizedType,
      medicine_id: it.medicine_id ?? it.medicineId,
    };
  };

  // Automatically fetch and populate billing items from backend when Patient + Appointment are selected
  useEffect(() => {
    if (!newBillPatientId || !newBillAppointmentId) {
      return;
    }

    let isMounted = true;

    const fetchAndPopulateBillingItems = async () => {
      setLoadingApptItems(true);
      try {
        const numericApptId = !isNaN(Number(newBillAppointmentId)) ? Number(newBillAppointmentId) : newBillAppointmentId;
        const numericPatientId = !isNaN(Number(newBillPatientId)) ? Number(newBillPatientId) : newBillPatientId;

        // 1. Find appointment object from local appointmentsList
        const localAppt = appointmentsList.find(
          (app) => String(app.id) === String(newBillAppointmentId) || String(app.appointment_id) === String(newBillAppointmentId)
        );

        // 2. Fetch full single appointment details from backend API GET /appointments/:id
        let apptDetail: any = null;
        try {
          const { getAppointmentByIdApi } = await import('@/api/api');
          const res = await getAppointmentByIdApi(numericApptId);
          const raw = res?.data ?? res;
          apptDetail = (raw && typeof raw === 'object' && 'data' in raw && raw.data) ? raw.data : raw;
        } catch (err) {
          console.warn('Could not fetch single appointment detail:', err);
        }

        const apptObj = { ...localAppt, ...apptDetail };

        const isAlreadyBilled = isAppointmentBilled(apptObj, bills);
        if (isAlreadyBilled) {
          if (isMounted) {
            setNewBillItems([]);
            setApptBilledWarning('This appointment has already been billed or has an active invoice.');
            setLoadingApptItems(false);
          }
          return;
        } else if (isMounted) {
          setApptBilledWarning(null);
        }

        let fetchedItems: BillItem[] = [];

        // 3. Extract billing items from the appointment object itself
        {
          const rawItems = apptObj?.billing_items ?? apptObj?.billingItems ?? apptObj?.bill_items ?? apptObj?.billItems ?? apptObj?.items ?? apptObj?.billables ?? apptObj?.services;
          if (Array.isArray(rawItems) && rawItems.length > 0) {
            fetchedItems = rawItems.map(mapBackendItemToBillItem);
          }
        }

        // 4. Fetch any prescribed medicines for this appointment
        let rxMeds: BillItem[] = [];
        try {
          const apiModule = await import('@/api/api');
          const api = apiModule.default || (apiModule as any).api;
          if (api) {
            const res = await api.get('/pharmacy/prescriptions', { params: { appointment_id: numericApptId } }).catch(() => null);
            const raw = res?.data?.items ?? res?.data ?? res;
            if (Array.isArray(raw) && raw.length > 0) {
              raw.forEach((rx: any) => {
                const meds = rx.medicines ?? rx.items ?? (rx.medicine_name ? [rx] : []);
                if (Array.isArray(meds)) {
                  meds.forEach((m: any) => {
                    const medName = m.medicine_name ?? m.name ?? m.medicineName ?? 'Prescribed Medicine';
                    const qty = Math.max(1, Number(m.quantity ?? m.qty ?? 1));
                    const price = Math.max(0, Number(m.unit_price ?? m.price ?? m.rate ?? 0));
                    rxMeds.push({
                      description: `Medicine: ${medName}`,
                      quantity: qty,
                      unit_price: price,
                      gst_rate: Math.max(0, Number(m.gst_rate ?? m.gstRate ?? 0)),
                      item_type: 'Pharmacy',
                      medicine_id: m.medicine_id ?? m.id,
                    });
                  });
                }
              });
            }
          }
        } catch (e) {
          // Ignore prescription fetch error
        }

        // 5. Check for Doctor Consultation Fee if no Consultation item exists in fetchedItems
        const hasConsultationItem = fetchedItems.some((i) => i.item_type === 'Consultation');
        if (!hasConsultationItem) {
          let consultationFee = Number(
            apptObj?.consultation_fee ??
            apptObj?.consultationFee ??
            apptObj?.fee ??
            apptObj?.doctor_fee ??
            apptObj?.doctorFee ??
            apptObj?.amount ??
            apptObj?.doctor?.consultation_fee ??
            apptObj?.doctor?.consultationFee ??
            apptObj?.doctor?.fee ??
            0
          );

          let doctorName = apptObj?.doctor_name ?? apptObj?.doctorName ?? (apptObj?.doctor ? [apptObj.doctor.first_name, apptObj.doctor.last_name].filter(Boolean).join(' ') || apptObj.doctor.name : '');

          const docId = apptObj?.doctor_id ?? apptObj?.doctorId ?? apptObj?.doctor?.id;
          if (!consultationFee && docId) {
            try {
              const { getDoctorByIdApi } = await import('@/api/api');
              const docRes: any = await getDoctorByIdApi(docId);
              const docData = docRes?.data ?? docRes;
              if (docData) {
                consultationFee = Number(docData.consultation_fee ?? docData.consultationFee ?? docData.fee ?? 0);
                if (!doctorName) {
                  doctorName = [docData.first_name, docData.last_name].filter(Boolean).join(' ') || docData.name || '';
                }
              }
            } catch (e) {
              // Ignore doctor fetch error
            }
          }

          const desc = doctorName
            ? `Consultation Fee - Dr. ${doctorName.replace(/^Dr\.\s*/i, '')}`
            : apptObj?.appointment_type
              ? `${apptObj.appointment_type} Consultation`
              : 'Doctor Consultation';

          if (consultationFee > 0 || fetchedItems.length === 0) {
            fetchedItems.unshift({
              description: desc,
              quantity: 1,
              unit_price: consultationFee,
              gst_rate: Number(apptObj?.gst_rate ?? apptObj?.gstRate ?? 0),
              item_type: 'Consultation',
            });
          }
        }

        const isItemBilled = (it: any): boolean => {
          if (!it || typeof it !== 'object') return false;
          const st = String(it.is_billed ?? it.billed ?? it.is_paid ?? it.paid ?? it.status ?? it.payment_status ?? '').toLowerCase();
          return st === 'true' || st === 'billed' || st === 'paid';
        };

        const unbilledFetchedItems = fetchedItems.filter(it => !isItemBilled(it));
        const unbilledRxMeds = rxMeds.filter(med => !isItemBilled(med));

        const combined = [...unbilledFetchedItems, ...unbilledRxMeds];

        if (isMounted) {
          if (combined.length > 0) {
            setNewBillItems(combined);
            setApptBilledWarning(null);
          } else {
            setNewBillItems([]);
            setApptBilledWarning('All billable items for this appointment have already been billed or paid.');
          }
        }
      } catch (err) {
        console.error('Error fetching appointment billing items:', err);
      } finally {
        if (isMounted) {
          setLoadingApptItems(false);
        }
      }
    };

    fetchAndPopulateBillingItems();

    return () => {
      isMounted = false;
    };
  }, [newBillAppointmentId, newBillPatientId, appointmentsList, bills]);

  // Calculations for creating bill
  const newBillCalculations = useMemo(() => {
    const subtotal = newBillItems.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unit_price)), 0);
    const discountAmount = newBillDiscountType === 'percentage'
      ? subtotal * (Number(newBillDiscount) / 100)
      : Number(newBillDiscount);

    const computedGstAmount = newBillItems.reduce((sum, item) => {
      const itemSub = Number(item.quantity) * Number(item.unit_price);
      return sum + (itemSub * (Number(item.gst_rate) / 100));
    }, 0);

    const grandTotal = Math.max(0, subtotal + computedGstAmount - discountAmount);
    return { subtotal, discountAmount, gstAmount: computedGstAmount, grandTotal };
  }, [newBillItems, newBillDiscount, newBillDiscountType, newBillGstRate]);

  // Calculations for edit bill
  const editBillCalculations = useMemo(() => {
    if (!selectedBillDetail) return null;
    const items = editItems;
    const estSubtotal = items.reduce((sum: any, item: any) => sum + (Number(item.quantity) * Number(item.unit_price)), 0);
    const total = Number(selectedBillDetail.total_amount ?? selectedBillDetail.totalAmount ?? 0);

    const baseSubtotal = estSubtotal > 0 ? estSubtotal : total / (1 + Number(editGstRate) / 100);
    const discountAmount = baseSubtotal * (Number(editDiscount) / 100);

    let computedGstAmount = 0;
    if (estSubtotal > 0) {
      computedGstAmount = items.reduce((sum: any, item: any) => {
        const itemSub = Number(item.quantity) * Number(item.unit_price);
        return sum + (itemSub * (Number(editGstRate) / 100)); // Apply the editable global GST rate
      }, 0);
    } else {
      computedGstAmount = total - (total / (1 + Number(editGstRate) / 100));
    }

    const grandTotal = Math.max(0, baseSubtotal + computedGstAmount - discountAmount);
    const paidAmount = Number(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0);
    const balanceAmount = Math.max(0, grandTotal - paidAmount);

    return { subtotal: baseSubtotal, discountAmount, gstAmount: computedGstAmount, grandTotal, paidAmount, balanceAmount };
  }, [selectedBillDetail, editDiscount, editGstRate, editItems]);

  // Handle adding new items in billing form
  const handleAddItem = () => {
    setNewBillItems((prev) => [
      ...prev,
      { description: '', quantity: 1, unit_price: 0, gst_rate: newBillGstRate, item_type: 'Consultation' },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (newBillItems.length === 1) return;
    setNewBillItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleEditAddItem = () => {
    setEditItems((prev) => [
      ...prev,
      { description: '', quantity: 1, unit_price: 0, gst_rate: editGstRate, item_type: 'Consultation' },
    ]);
  };

  const handleEditRemoveItem = (index: number) => {
    if (editItems.length === 1) return;
    setEditItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleEditItemChange = (index: number, field: keyof BillItem, value: any) => {
    setEditItems((prev) =>
      prev.map((item, i) => {
        if (i === index) {
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  const handleItemChange = (index: number, field: keyof BillItem, value: any) => {
    if (field === 'unit_price') {
      const numVal = Number(value);
      if (numVal > 0 && !isNaN(numVal)) {
        setNewBillRateError(null);
      }
    }
    setNewBillItems((prev) =>
      prev.map((item, i) => {
        if (i === index) {
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  // Create Bill Submit
  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingBill) return;
    if (!newBillPatientId) {
      triggerToast('Patient selection is mandatory.', 'error');
      return;
    }
    if (newBillAppointmentId) {
      const selectedApptObj = appointmentsList.find((app) => String(app.id) === String(newBillAppointmentId));
      if (!selectedApptObj || !isAppointmentCompleted(selectedApptObj)) {
        triggerToast('Bills can only be generated for completed appointments.', 'error');
        return;
      }
    }
    const effectiveDueDate = newBillDueDate || todayDateString;
    if (newBillItems.some((item) => !item.description.trim() || Number(item.quantity) <= 0)) {
      triggerToast('Please verify all items have descriptions and valid quantity', 'error');
      return;
    }
    if (newBillItems.some((item) => !item.unit_price || Number(item.unit_price) <= 0 || isNaN(Number(item.unit_price)))) {
      const rateErrMsg = 'Please enter a valid rate greater than ₹0.';
      setNewBillRateError(rateErrMsg);
      triggerToast(rateErrMsg, 'error');
      return;
    }

    // Validation for billing items description and notes/remarks
    const descRegex = /^[a-zA-Z0-9\s.,()/\-]+$/;
    if (newBillItems.some((item) => !descRegex.test(item.description.trim()))) {
      triggerToast('Billing item descriptions can only contain letters, numbers, spaces, and basic punctuation (.,-/())', 'error');
      return;
    }

    if (newBillNotes.trim()) {
      const notesRegex = /^[a-zA-Z0-9\s.,\-()_?:;!/'"&]*$/;
      if (!notesRegex.test(newBillNotes)) {
        triggerToast('Notes/Remarks can only contain letters, numbers, spaces, and basic punctuation (.,-_():;!?/&\')', 'error');
        return;
      }
    }

    setNewBillDueDateError(null);
    setNewBillRateError(null);
    setSubmittingBill(true);

    const resetAndRefresh = () => {
      setNewBillPatientId('');
      setNewBillDueDate('');
      setNewBillDueDateError(null);
      setNewBillRateError(null);
      setNewBillNotes('');
      setNewBillGstRate(0);
      setNewBillDiscount(0);
      setNewBillAppointmentId('');
      setAppointmentsList([]);
      setNewBillItems([{ description: '', quantity: 1, unit_price: 0, gst_rate: 0, item_type: 'Consultation' }]);
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    };

    try {
      const selectedPatientObj = patientsList.find(
        (p) => String(p.id) === String(newBillPatientId) || String(p.patient_code) === String(newBillPatientId)
      );

      const selectedApptObj = appointmentsList.find(
        (app) => String(app.id) === String(newBillAppointmentId) || String(app.appointment_id) === String(newBillAppointmentId)
      );

      const numericPatientId =
        selectedApptObj?.patient_id ??
        selectedApptObj?.patientId ??
        selectedApptObj?.patient?.id ??
        (typeof selectedPatientObj?.id === 'number' ? selectedPatientObj.id : (selectedPatientObj?.id && !isNaN(Number(selectedPatientObj.id)) ? Number(selectedPatientObj.id) : null)) ??
        (selectedPatientObj?.patient_id && !isNaN(Number(selectedPatientObj.patient_id)) ? Number(selectedPatientObj.patient_id) : null);

      const patientCode =
        selectedPatientObj?.patient_code ??
        selectedPatientObj?.patientCode ??
        selectedApptObj?.patient_code ??
        selectedApptObj?.patientCode ??
        newBillPatientId;

      const finalPatientId = numericPatientId ?? newBillPatientId;

      const actualApptId = selectedApptObj
        ? (selectedApptObj.id ?? selectedApptObj.appointment_id ?? selectedApptObj.appointmentId ?? newBillAppointmentId)
        : (newBillAppointmentId ? newBillAppointmentId : null);

      const finalApptId = (actualApptId !== null && actualApptId !== undefined && !isNaN(Number(actualApptId)))
        ? Number(actualApptId)
        : actualApptId;


      const subtotal = newBillItems.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unit_price)), 0);
      const discountPercent = newBillDiscountType === 'percentage'
        ? Number(newBillDiscount)
        : subtotal > 0 ? (Number(newBillDiscount) / subtotal) * 100 : 0;
      const discountAmount = newBillDiscountType === 'amount'
        ? Number(newBillDiscount)
        : subtotal * (Number(newBillDiscount) / 100);

      const payload: any = {
        patient_id: finalPatientId,
        patientId: finalPatientId,
        patient_code: patientCode,
        patientCode: patientCode,
        appointment_id: finalApptId ? Number(finalApptId) : null,
        appointmentId: finalApptId ? Number(finalApptId) : null,
        due_date: effectiveDueDate,
        dueDate: effectiveDueDate,
        created_at: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        notes: newBillNotes,
        gst_rate: Number(newBillGstRate),
        gstRate: Number(newBillGstRate),
        discount_rate: discountPercent,
        discountRate: discountPercent,
        discount: discountPercent,
        discount_percent: discountPercent,
        discountPercent: discountPercent,
        discount_amount: discountAmount,
        discountAmount: discountAmount,
        insurance: '',
        items: newBillItems.map((item) => ({
          description: item.description,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          unitPrice: Number(item.unit_price),
          gst_rate: Number(item.gst_rate),
          gstRate: Number(item.gst_rate),
          item_type: item.item_type,
          itemType: item.item_type,
        })),
      };

      const queueOfflineBillCreate = async () => {
        if (!isOfflineScopeAuthenticated()) {
          triggerToast('Offline session not authenticated. Please log in online first.', 'error');
          return;
        }
        const localId = createTempBillId();
        const gstAmt = newBillItems.reduce(
          (sum, item) => sum + Number(item.quantity) * Number(item.unit_price) * (Number(item.gst_rate ?? newBillGstRate ?? 0) / 100),
          0
        );
        const totalAmt = Math.max(0, subtotal - discountAmount + gstAmt);
        const optimisticBill = {
          ...payload,
          id: localId,
          _localId: localId,
          bill_number: localId,
          patient_name: selectedPatientObj?.name || selectedPatientObj?.full_name || selectedPatientObj?.patient_name || [selectedPatientObj?.first_name, selectedPatientObj?.last_name].filter(Boolean).join(' ') || '',
          total_amount: totalAmt,
          paid_amount: 0,
          balance_amount: totalAmt,
          status: 'Pending',
          payment_status: 'Pending',
        };
        await saveOfflineBills([optimisticBill]);
        await enqueueOfflineMutation({
          entity: 'bills',
          action: 'create',
          apiKind: 'createBill',
          localId,
          payload,
        });
        triggerToast('Bill saved offline — will sync automatically when online', 'success');
        setShowCreateModal(false);
        resetAndRefresh();
        setBillPreview({
          bill: optimisticBill,
          patient: selectedPatientObj,
          appointment: selectedApptObj,
        });
      };

      const openCreatedBillPreview = async (apiResponse: unknown, usedPayload: any) => {
        let saved = extractCreatedBill(apiResponse);
        const rawSavedId = saved?.id ?? saved?.billing_id ?? saved?.bill_id ?? saved?.billId;
        const savedId =
          typeof rawSavedId === 'string' || typeof rawSavedId === 'number'
            ? rawSavedId
            : null;
        if (savedId !== null && String(savedId).trim() !== '' && !isTempBillId(savedId)) {
          try {
            const detail = await getBillByIdApi(savedId);
            const fetched = extractCreatedBill(detail);
            if (fetched && typeof fetched === 'object') {
              saved = { ...(saved || {}), ...fetched };
            }
          } catch {
            /* The create response and form payload are enough to preview. */
          }
        }
        const gstAmt = newBillItems.reduce(
          (sum, item) => sum + Number(item.quantity) * Number(item.unit_price) * (Number(item.gst_rate ?? 0) / 100),
          0,
        );
        const merged = mergeSavedBill(usedPayload, saved, {
          patient: selectedPatientObj,
          appointment: selectedApptObj,
          totals: {
            subtotal,
            discountAmount,
            taxAmount: gstAmt,
            payableAmount: Math.max(0, subtotal - discountAmount + gstAmt),
          },
        });
        triggerToast('Bill generated successfully!', 'success');
        setShowCreateModal(false);
        resetAndRefresh();
        setBillPreview({
          bill: merged,
          patient: selectedPatientObj,
          appointment: selectedApptObj,
        });
      };

      if (shouldUseOfflineBilling()) {
        await queueOfflineBillCreate();
        return;
      }

      try {
        const created = await createBillApi(payload);
        await openCreatedBillPreview(created, payload);
      } catch (firstErr: any) {
        if (isOfflineOrNetworkFailure(firstErr) && isOfflineScopeAuthenticated()) {
          await queueOfflineBillCreate();
          return;
        }
        const errMsg = getApiErrorMessage(firstErr);

        if ((/completed/i.test(errMsg) || /appointment/i.test(errMsg)) && finalApptId) {
          console.warn('Appointment constraint error during bill generation, retrying without appointment_id:', errMsg);
          const fallbackPayload = { ...payload };
          delete fallbackPayload.appointment_id;
          delete fallbackPayload.appointmentId;
          fallbackPayload.appointment_id = null;
          fallbackPayload.appointmentId = null;

          const created = await createBillApi(fallbackPayload);
          await openCreatedBillPreview(created, fallbackPayload);
        } else {
          throw firstErr;
        }
      }
    } catch (err) {
      showApiError(err, 'Failed to create bill.');
    } finally {
      setSubmittingBill(false);
    }
  };

  // Edit Bill Submit
  const handleEditBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBillId || !selectedBillDetail) return;

    if (editNotes.trim()) {
      const notesRegex = /^[a-zA-Z0-9\s.,\-()_?:;!/'"&]*$/;
      if (!notesRegex.test(editNotes)) {
        triggerToast('Notes/Remarks can only contain letters, numbers, spaces, and basic punctuation (.,-_():;!?/&\')', 'error');
        return;
      }
    }

    setSubmittingEdit(true);
    try {
      const items = editItems;
      const subtotal = items.reduce((sum: any, item: any) => sum + (Number(item.quantity) * Number(item.unit_price)), 0);
      const discountPercent = Number(editDiscount);
      const discountAmount = subtotal * (discountPercent / 100);

      const payload = {
        discount_rate: discountPercent,
        discountRate: discountPercent,
        discount: discountPercent,
        discount_percent: discountPercent,
        discountPercent: discountPercent,
        discount_amount: discountAmount,
        discountAmount: discountAmount,
        notes: editNotes,
        remarks: editNotes,
        invoice_remarks: editNotes,
        invoiceRemarks: editNotes,
        status: editStatus,
        payment_status: editStatus,
        paymentStatus: editStatus,
        billing_status: editStatus,
        billingStatus: editStatus,
        due_date: editDueDate,
        dueDate: editDueDate,
        due_date_time: editDueDate,
        gst_rate: editGstRate,
        gstRate: editGstRate,
        ...(editStatus === 'Paid'
          ? {
            paid_amount: Math.max(0, subtotal - discountAmount + (subtotal - discountAmount) * (Number(editGstRate) / 100)),
            paidAmount: Math.max(0, subtotal - discountAmount + (subtotal - discountAmount) * (Number(editGstRate) / 100)),
            balance_amount: 0,
            balanceAmount: 0,
          }
          : {}),
        items: items.map((item) => ({
          description: item.description,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          gst_rate: Number(editGstRate ?? item.gst_rate ?? 0),
          item_type: item.item_type
        })),
      };

      const internalId = selectedBillDetail!.id;
      const isPharmacyBill = String(selectedBillId).startsWith('PHR-');

      const applyLocalEditState = () => {
        setBills((prev) =>
          prev.map((b) => {
            const bNum = String(b.bill_number ?? b.billNumber ?? b.bill_id ?? b.billId ?? b.id ?? '');
            const target = String(selectedBillId);
            const targetId = String(internalId);
            if (bNum === target || bNum === targetId || String(b.id) === targetId) {
              return {
                ...b,
                status: editStatus,
                payment_status: editStatus,
                paymentStatus: editStatus,
                billing_status: editStatus,
                billingStatus: editStatus,
                due_date: editDueDate,
                dueDate: editDueDate,
                notes: editNotes,
                discount_percent: discountPercent,
                gst_rate: Number(editGstRate),
              };
            }
            return b;
          })
        );

        setSelectedBillDetail((prev) =>
          prev
            ? {
              ...prev,
              status: editStatus,
              payment_status: editStatus,
              paymentStatus: editStatus,
              billing_status: editStatus,
              billingStatus: editStatus,
              due_date: editDueDate,
              dueDate: editDueDate,
              notes: editNotes,
              discount_percent: discountPercent,
              gst_rate: Number(editGstRate),
            }
            : prev
        );
      };

      const queueOfflineBillEdit = async () => {
        if (!isOfflineScopeAuthenticated()) {
          triggerToast('Offline session not authenticated. Please log in online first.', 'error');
          return;
        }
        const pharmacyStatus = String(editStatus).toLowerCase() === 'paid' ? 'paid' : String(editStatus).toLowerCase() === 'cancelled' ? 'cancelled' : 'pending';
        const queuedPayload = isPharmacyBill
          ? {
              ...payload,
              status: pharmacyStatus,
              payment_status: pharmacyStatus,
              items: items.map((item: any) => ({
                medicine_id: item.medicine_id || 0,
                quantity: Number(item.quantity),
                unit_price: Number(item.unit_price),
              })),
            }
          : payload;

        const updatedLocal = {
          ...selectedBillDetail,
          ...queuedPayload,
          id: internalId,
        };
        await saveOfflineBills([updatedLocal as Record<string, unknown>]);
        await enqueueOfflineMutation({
          entity: 'bills',
          action: 'update',
          apiKind: isPharmacyBill ? 'updatePharmacyInvoice' : 'updateBill',
          localId: String(internalId),
          payload: queuedPayload as Record<string, unknown>,
        });
        applyLocalEditState();
        triggerToast('Bill update saved offline — will sync when online', 'success');
        setShowEditModal(false);
        void fetchBills();
      };

      if (shouldUseOfflineBilling() || isTempBillId(internalId)) {
        await queueOfflineBillEdit();
        return;
      }

      try {
        if (isPharmacyBill) {
          const { updatePharmacyInvoiceApi } = await import('@/api/api');
          const pharmacyStatus = String(editStatus).toLowerCase() === 'paid' ? 'paid' : String(editStatus).toLowerCase() === 'cancelled' ? 'cancelled' : 'pending';
          const pharmacyPayload = {
            ...payload,
            status: pharmacyStatus,
            payment_status: pharmacyStatus,
            items: items.map((item: any) => ({
              medicine_id: item.medicine_id || 0,
              quantity: Number(item.quantity),
              unit_price: Number(item.unit_price)
            }))
          };
          await updatePharmacyInvoiceApi(internalId, pharmacyPayload);
        } else {
          await updateBillApi(internalId, payload);
        }
      } catch (editErr) {
        if (isOfflineOrNetworkFailure(editErr) && isOfflineScopeAuthenticated()) {
          await queueOfflineBillEdit();
          return;
        }
        throw editErr;
      }

      // Optimistically update local bills list & selectedBillDetail
      applyLocalEditState();

      triggerToast('Invoice updated successfully!', 'success');
      setShowEditModal(false);

      // Refresh current detail & tables from server
      await Promise.allSettled([
        fetchBillDetail(selectedBillId),
        fetchBills(),
        fetchRevenueSummary(),
        fetchReports(),
      ]);
    } catch (err) {
      showApiError(err, 'Failed to update bill.');
    } finally {
      setSubmittingEdit(false);
    }
  };

  // Collect Payment Submit
  const handleCollectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBillDetail || !selectedBillId) return;
    if (shouldUseOfflineBilling()) {
      triggerToast('Collecting payment requires an internet connection.', 'error');
      return;
    }
    const balance = selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount ?? 0;
    const statusRaw = String(selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus ?? selectedBillDetail.billing_status ?? selectedBillDetail.billingStatus ?? '').trim().toLowerCase();
    const isRefunded = statusRaw === 'refunded' || statusRaw === 'fully refunded' || Boolean(selectedBillDetail.is_refunded ?? selectedBillDetail.isRefunded);

    if (balance <= 0 || isRefunded || statusRaw === 'paid' || statusRaw === 'fully paid' || statusRaw === 'void' || statusRaw === 'voided' || statusRaw === 'cancelled') {
      triggerToast('Payment collection is not allowed for this invoice.', 'error');
      return;
    }

    const amt = Number(collectAmount);

    if (isNaN(amt) || amt <= 0) {
      triggerToast('Amount must be greater than 0', 'error');
      return;
    }
    if (amt > balance) {
      triggerToast(`Amount cannot exceed the balance of ${formatCurrency(balance)}`, 'error');
      return;
    }

    setSubmittingPayment(true);
    try {
      const payload = {
        amount: amt,
        payment_method: collectMethod,
        paymentMethod: collectMethod,
        transaction_reference: collectReference,
        transactionReference: collectReference,
      };

      const internalId = selectedBillDetail.id;

      if (String(selectedBillId).startsWith('PHR-')) {
        // Fallback to update invoice since there is no explicit payment endpoint for pharmacy in api.js
        const { updatePharmacyInvoiceApi } = await import('@/api/api');
        await updatePharmacyInvoiceApi(internalId, {
          paid_amount: (Number(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0)) + amt,
          payment_status: amt >= balance ? 'Paid' : 'Partially Paid',
          status: amt >= balance ? 'Paid' : 'Partially Paid'
        });
      } else {
        await collectPaymentApi(internalId, payload);
      }

      triggerToast('Payment collected successfully!', 'success');
      setShowPaymentModal(false);

      // Refresh data
      fetchBillDetail(selectedBillId);
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      showApiError(err, 'Failed to collect payment.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  // Process Refund Submit
  const handleProcessRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBillDetail || !selectedBillId) return;
    if (shouldUseOfflineBilling()) {
      triggerToast('Processing a refund requires an internet connection.', 'error');
      return;
    }
    const paid = selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0;
    const statusRaw = String(selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus ?? selectedBillDetail.billing_status ?? selectedBillDetail.billingStatus ?? '').trim().toLowerCase();
    const isRefunded = statusRaw === 'refunded' || statusRaw === 'fully refunded' || Boolean(selectedBillDetail.is_refunded ?? selectedBillDetail.isRefunded);
    const refundAmtOnBill = Number(selectedBillDetail.refund_amount ?? selectedBillDetail.refundAmount ?? 0);

    if (paid <= 0 || isRefunded || statusRaw === 'void' || statusRaw === 'voided' || statusRaw === 'cancelled' || (refundAmtOnBill > 0 && refundAmtOnBill >= paid)) {
      triggerToast('Refund processing is not allowed for this invoice.', 'error');
      return;
    }

    const amt = Number(refundAmount);

    if (isNaN(amt) || amt <= 0) {
      triggerToast('Refund amount must be greater than 0', 'error');
      return;
    }
    if (amt > paid) {
      triggerToast(`Refund amount cannot exceed the paid amount of ${formatCurrency(paid)}`, 'error');
      return;
    }

    setSubmittingRefund(true);
    try {
      const payload = {
        refund_amount: amt,
        refundAmount: amt,
        amount: amt,
        refund_reason: refundReason,
        refundReason: refundReason,
        reason: refundReason,
      };

      const internalId = selectedBillDetail.id;

      if (String(selectedBillId).startsWith('PHR-')) {
        const { updatePharmacyInvoiceApi } = await import('@/api/api');
        await updatePharmacyInvoiceApi(internalId, {
          paid_amount: (Number(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0)) - amt,
          payment_status: ((Number(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0)) - amt) <= 0 ? 'Refunded' : 'Partially Paid',
          status: ((Number(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0)) - amt) <= 0 ? 'Refunded' : 'Partially Paid'
        });
      } else {
        await processRefundApi(internalId, payload);
      }

      triggerToast('Refund processed successfully!', 'success');
      setShowRefundModal(false);

      // Refresh data
      fetchBillDetail(selectedBillId);
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      showApiError(err, 'Failed to process refund.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  // Delete Bill Submit
  const handleDeleteBill = async () => {
    if (!selectedBillId || !selectedBillDetail) return;

    const internalId = selectedBillDetail.id;
    const isPharmacyBill = String(selectedBillId).startsWith('PHR-');

    const queueOfflineBillDelete = async () => {
      if (!isOfflineScopeAuthenticated()) {
        triggerToast('Offline session not authenticated. Please log in online first.', 'error');
        return;
      }
      await deleteOfflineBill(internalId);
      await enqueueOfflineMutation({
        entity: 'bills',
        action: 'delete',
        apiKind: isPharmacyBill ? 'deletePharmacyInvoice' : 'deleteBill',
        localId: String(internalId),
      });
      setBills((prev) => prev.filter((b) => String(b._localId ?? b.id) !== String(internalId)));
      triggerToast('Bill deleted offline — will sync when online', 'success');
      setShowDeleteConfirm(false);
      setSelectedBillId(null);
      void fetchBills();
    };

    setSubmittingDelete(true);
    try {
      if (shouldUseOfflineBilling() || isTempBillId(internalId)) {
        await queueOfflineBillDelete();
        return;
      }

      if (isPharmacyBill) {
        const { deletePharmacyInvoiceApi } = await import('@/api/api');
        await deletePharmacyInvoiceApi(internalId);
      } else {
        await deleteBillApi(internalId);
      }

      await deleteOfflineBill(internalId).catch(() => undefined);
      triggerToast('Bill deleted successfully', 'success');
      setShowDeleteConfirm(false);
      setSelectedBillId(null);

      // Refresh lists
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
        await queueOfflineBillDelete();
      } else {
        showApiError(err, 'Failed to delete bill.');
      }
    } finally {
      setSubmittingDelete(false);
    }
  };

  const findPatientForBill = (bill: any) => {
    if (!bill) return undefined;
    const keys = [bill.patient_id, bill.patientId, bill.patient_code, bill.patientCode]
      .map((value) => String(value ?? '').trim())
      .filter(Boolean);
    if (keys.length === 0) return bill.patient;
    const match = (patient: any) => {
      const ids = [patient?.id, patient?.patient_id, patient?.patient_code, patient?.patientCode]
        .map((value) => String(value ?? '').trim())
        .filter(Boolean);
      return ids.some((id) => keys.includes(id));
    };
    return allPatientsList.find(match) || patientsList.find(match) || bill.patient;
  };

  const resolveBillRecord = async (billId: string) => {
    const localBill =
      findBillBySelectionKey(bills, billId) ||
      findBillBySelectionKey(pendingPayments, billId) ||
      (selectedBillDetail && String(selectedBillId) === String(billId) ? selectedBillDetail : null);
    let bill = localBill;
    const internalId = localBill ? (localBill.dbId ?? localBill.id ?? localBill.billing_id ?? billId) : billId;

    if (!shouldUseOfflineBilling() && !isTempBillId(internalId) && !isTempBillId(billId)) {
      try {
        let res: any = null;
        if (String(billId).startsWith('PHR-') || String(billId).startsWith('REC-')) {
          const { getInvoiceByIdApi } = await import('@/api/api');
          res = await getInvoiceByIdApi(internalId).catch(() => getBillByIdApi(internalId).catch(() => null));
        } else {
          res = await getBillByIdApi(internalId);
        }
        const fetched = res?.data?.data ?? res?.data ?? res;
        const usable = isUsableBillPayload(fetched);
        const different = Boolean(localBill && usable && billNumbersConflict(localBill, fetched));
        if (usable && !different) {
          bill = { ...localBill, ...fetched };
        }
      } catch {
        /* Fall back to the bill record already loaded on this page. */
      }
    }

    return { bill, internalId };
  };

  // Download Invoice PDF using selected paper size layout
  const handleDownloadInvoice = async (billId: string) => {
    if (shouldUseOfflineBilling() || isTempBillId(billId)) {
      triggerToast('Downloading invoice PDF requires an internet connection.', 'error');
      return;
    }
    setDownloadingInvoiceId(billId);
    try {
      const { bill, internalId } = await resolveBillRecord(billId);
      if (bill) {
        const paper = readStoredPaperSize();
        const baseSource: BillPreviewSource = {
          bill,
          patient: findPatientForBill(bill),
          appointment: bill.appointment,
          doctor: bill.doctor,
        };
        const [hospital, enriched] = await Promise.all([
          loadHospitalPrintProfile().catch(() => null),
          enrichBillPreviewSource(baseSource).catch(() => baseSource),
        ]);
        const model = buildBillPrintModel({
          bill: enriched.bill,
          patient: enriched.patient,
          appointment: enriched.appointment,
          doctor: enriched.doctor,
          hospital,
        });
        if (model.items.length > 0) {
          await downloadBillPdf({ model, paper });
          triggerToast(`Invoice #${model.invoiceNumber} (${paper.label}) downloaded successfully`, 'success');
          return;
        }
      }

      const fallbackId = internalId ?? billId;
      let rawBlob: any;
      if (String(billId).startsWith('PHR-')) {
        const { downloadPharmacyInvoiceApi } = await import('@/api/api');
        const res: any = await downloadPharmacyInvoiceApi(fallbackId);
        rawBlob = res?.data ?? res;
      } else {
        const res: any = await getInvoicePdfApi(fallbackId);
        rawBlob = res?.data ?? res;
      }

      const finalBlob = rawBlob instanceof Blob
        ? rawBlob
        : new Blob([typeof rawBlob === 'string' ? rawBlob : JSON.stringify(rawBlob)], { type: 'text/html' });

      const isPdf = finalBlob.type.includes('pdf');
      const fileExt = isPdf ? 'pdf' : 'html';

      const url = window.URL.createObjectURL(finalBlob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Invoice_${billId}.${fileExt}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      triggerToast(`Invoice #${billId} downloaded successfully`, 'success');
    } catch (err) {
      triggerToast('Invoice PDF unavailable or failed to download', 'error');
      console.error(err);
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const openSavedBillPreview = async (billId: string) => {
    const { bill } = await resolveBillRecord(billId);

    if (!bill) {
      triggerToast('This invoice could not be opened for preview.', 'error');
      return;
    }

    setBillPreview({
      bill,
      patient: findPatientForBill(bill),
      appointment: bill.appointment,
    });
  };

  const handleDownloadBillingBulkTemplate = useCallback(async () => {
    if (shouldUseOfflineBilling()) {
      triggerToast('Downloading bulk template requires an internet connection.', 'error');
      return;
    }
    if (downloadingBillingTemplate) return;
    setDownloadingBillingTemplate(true);
    try {
      const { blob, filename } = await downloadBillingBulkTemplateApi();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename || 'billing_bulk_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      triggerToast('Template downloaded successfully', 'success');
    } catch (err) {
      console.error('Failed to download billing bulk template:', err);
      showApiError(err, 'Failed to download template.');
    } finally {
      setDownloadingBillingTemplate(false);
    }
  }, [downloadingBillingTemplate, triggerToast]);

  const handleBillingBulkFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (shouldUseOfflineBilling()) {
      triggerToast('Bulk upload requires an internet connection.', 'error');
      return;
    }

    setUploadingBillingBulk(true);
    try {
      const res = await uploadBillingBulkApi(file);

      if (res && typeof res === 'object' && 'success' in res && (res as any).success === false) {
        showApiError(res, 'Bulk upload failed.');
        return;
      }

      const resObj: any = res;
      const dataObj = resObj?.data && typeof resObj.data === 'object' ? resObj.data : resObj;

      const totalRows = dataObj?.total_rows ?? dataObj?.totalRows;
      const totalBills = dataObj?.total_bills ?? dataObj?.totalBills;
      const createdCount = dataObj?.created ?? dataObj?.createdCount;
      const failedCount = dataObj?.failed ?? dataObj?.failedCount;
      const errorsList = dataObj?.errors;

      let message = resObj?.message || dataObj?.message;
      if (!message) {
        if (createdCount !== undefined || totalBills !== undefined || totalRows !== undefined) {
          const countStr = createdCount ?? totalBills ?? 0;
          message = `Bulk upload complete: ${countStr} billing record(s) created, ${failedCount ?? 0} failed out of ${totalRows ?? 0} total rows.`;
        } else {
          message = 'Billings bulk upload processed successfully.';
        }
      }

      if (failedCount && Number(failedCount) > 0) {
        let errorDetails = '';
        if (Array.isArray(errorsList) && errorsList.length > 0) {
          errorDetails = errorsList.map((errObj: any) => {
            if (typeof errObj === 'string') return errObj;
            if (errObj && typeof errObj === 'object') {
              const rowStr = errObj.row !== undefined ? `Row ${errObj.row}: ` : '';
              const msgStr = errObj.message || errObj.error || errObj.msg || JSON.stringify(errObj);
              return `${rowStr}${msgStr}`;
            }
            return String(errObj);
          }).join(' | ');
        }
        triggerToast(`${message}${errorDetails ? ` (${errorDetails})` : ''}`, 'error');
      } else {
        triggerToast(message, 'success');
      }

      await fetchBills();
      fetchRevenueSummary().catch(err => console.error("Failed to refresh summary after bulk upload:", err));
    } catch (err) {
      console.error('Billing bulk upload failed:', err);
      showApiError(err, 'Failed to upload billing file.');
    } finally {
      setUploadingBillingBulk(false);
    }
  }, [fetchBills, fetchRevenueSummary, triggerToast]);

  const handleExportBillings = useCallback(async (format: 'excel' | 'pdf' = 'excel') => {
    if (shouldUseOfflineBilling()) {
      triggerToast('Exporting billings requires an internet connection.', 'error');
      return;
    }
    if (exportingBillings) return;
    setExportingBillings(true);
    try {
      const { blob, filename } = await exportBillingsApi({ format });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const downloadName = filename && (format === 'pdf' ? filename.endsWith('.pdf') : filename.endsWith('.xlsx'))
        ? filename
        : (format === 'pdf' ? 'billing_export.pdf' : 'billing_export.xlsx');
      link.setAttribute('download', downloadName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      triggerToast(`Billings exported successfully as ${format.toUpperCase()}`, 'success');
    } catch (err) {
      console.error('Failed to export billings:', err);
      showApiError(err, 'Failed to export billings.');
    } finally {
      setExportingBillings(false);
    }
  }, [exportingBillings, triggerToast]);

  // Get Patient details from list
  const getPatientDisplay = (patientIdInput: string | number | undefined, billObj?: any) => {
    const snapshotName = getBillSnapshotPatientName(billObj);
    if (snapshotName) return snapshotName;

    if (billObj) {
      const match =
        findBillBySelectionKey(bills, billObj.bill_number ?? billObj.billNumber) ||
        findBillBySelectionKey(bills, billObj.id ?? billObj.bill_id ?? billObj.billId);
      const matchName = getBillSnapshotPatientName(match);
      if (matchName) return matchName;
    }

    const appointmentName =
      (billObj?.appointment as any)?.patient_name ??
      (billObj?.appointment as any)?.patientName ??
      (billObj?.appointment as any)?.patient?.full_name ??
      (billObj?.appointment as any)?.patient?.name;
    if (!isPlaceholderPatientName(appointmentName)) {
      return String(appointmentName).trim();
    }

    const effectiveId = patientIdInput ?? billObj?.patient_id ?? billObj?.patientId;
    if (!effectiveId) return '—';

    const pStr = String(effectiveId).trim();
    const pDigits = pStr.replace(/\D/g, '');

    const findPatient = (p: any) => {
      const pIdStr = String(p.id ?? p.patient_id ?? p.userId ?? p.user_id ?? '').trim();
      const pCodeStr = String(p.patient_code ?? p.patientCode ?? '').trim();
      const pIdDigits = pIdStr.replace(/\D/g, '');
      const pCodeDigits = pCodeStr.replace(/\D/g, '');

      return (
        (pIdStr && pIdStr === pStr) ||
        (pCodeStr && pCodeStr === pStr) ||
        (pIdDigits && pDigits && pIdDigits === pDigits) ||
        (pCodeDigits && pDigits && pCodeDigits === pDigits)
      );
    };

    const pat = allPatientsList.find(findPatient) || patientsList.find(findPatient);

    if (pat) {
      const first = pat.first_name || pat.firstName || '';
      const last = pat.last_name || pat.lastName || '';
      const full = `${first} ${last}`.trim() || pat.name || pat.patient_name || pat.full_name;
      if (full && full !== 'Unknown Patient') return full;
    }

    return pStr.startsWith('P-') || pStr.startsWith('PAT-') ? `Patient ${pStr}` : `Patient #${pStr}`;
  };

  const visibleBills = useMemo(() => {
    let filtered = bills;

    if (statusFilter !== 'All') {
      filtered = filtered.filter(bill => {
        const effectiveStatus = getEffectiveBillStatus(bill);
        const normStatus = effectiveStatus.toLowerCase();
        const normFilter = formatStatusLabel(statusFilter).toLowerCase();
        return normStatus === normFilter;
      });
    }

    if (startDate || endDate) {
      filtered = filtered.filter(bill => {
        const dateValue = dateFilterType === 'due_date'
          ? (bill.due_date ?? bill.dueDate)
          : (bill.created_at ?? bill.createdAt);

        if (!dateValue) return false;

        const billDate = dateValue.split('T')[0];
        if (startDate && billDate < startDate) return false;
        if (endDate && billDate > endDate) return false;

        return true;
      });
    }

    const query = searchQuery.trim().toLowerCase();
    if (!query) return filtered;

    return filtered.filter((bill) => {
      const billIdStr = String(bill.id ?? '');
      const billNum = String(
        bill.bill_number ?? bill.billNumber ?? bill.bill_id ?? bill.billId ?? billIdStr
      ).toLowerCase();
      const patientId = String(bill.patient_id ?? bill.patientId ?? '').toLowerCase();
      const patientNameFromBill = String(bill.patient_name ?? bill.patientName ?? '').toLowerCase();
      const patientDisplay = getPatientDisplay(bill.patient_id ?? bill.patientId, bill).toLowerCase();

      return (
        billNum.includes(query) ||
        patientId.includes(query) ||
        patientNameFromBill.includes(query) ||
        patientDisplay.includes(query)
      );
    });
  }, [bills, searchQuery, patientsList, statusFilter, startDate, endDate, dateFilterType]);

  const getStatusBadgeStyle = (statusStr: string | undefined) => {
    const s = (statusStr || 'Pending').toLowerCase().replace(/\s+/g, '');
    if (s === 'paid') return 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400';
    if (s === 'partiallypaid' || s === 'partial') return 'bg-blue-500/10 border-blue-500/20 text-blue-400';
    if (s === 'overdue') return 'bg-rose-500/10 border-rose-500/20 text-rose-400';
    if (s === 'refunded') return 'bg-purple-500/10 border-purple-500/20 text-purple-400';
    if (s === 'cancelled') return 'bg-neutral-500/10 border-neutral-500/20 text-neutral-400 dark:text-neutral-500';
    return 'bg-amber-500/10 border-amber-500/20 text-amber-400';
  };

  // Chart data from monthly/yearly reports
  const trendData = useMemo(() => {
    const base = [
      { month: 'Jan', revenue: 4000, collection: 3200 },
      { month: 'Feb', revenue: 5000, collection: 4500 },
      { month: 'Mar', revenue: 6000, collection: 5200 },
      { month: 'Apr', revenue: 5500, collection: 4800 },
      { month: 'May', revenue: 7000, collection: 6100 },
      { month: 'Jun', revenue: 8500, collection: 7900 },
    ];
    if (revenueSummary) {
      const totalRev = revenueSummary.total_revenue ?? revenueSummary.totalRevenue ?? 0;
      const totalPaid = revenueSummary.total_paid ?? revenueSummary.totalPaid ?? 0;
      // Adjust last elements based on actual stats
      base[5].revenue = totalRev > 0 ? totalRev : 8500;
      base[5].collection = totalPaid > 0 ? totalPaid : 7900;
    }
    return base;
  }, [revenueSummary]);

  return (
    <ResponsiveLayout className="space-y-6 text-left relative min-h-screen pb-12 text-neutral-800 dark:text-neutral-200 bg-[#F8FAFC]" fullWidth padding="none" noOverflow>

        {/* Title & Top Navigation */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-neutral-200/50 dark:border-neutral-800/50 pb-6 px-4 sm:px-6 md:px-8 pt-6 bg-white/50 dark:bg-neutral-900/50 backdrop-blur-sm">
          <PageHeader
            title={t('billingPage.title')}
            subtitle={t('billingPage.subtitle')}
          />
          <div className="flex flex-wrap gap-3 w-full md:w-auto items-center">
            <RefreshButton
              onRefresh={async () => {
                if (!isBrowserOffline() && hasApiAccessToken()) {
                  await drainOfflineSyncQueue();
                }
                await Promise.all([
                  fetchRevenueSummary(),
                  fetchBills(),
                  fetchReports(),
                ]);
                triggerToast(shouldUseOfflineBilling() ? 'Refreshed from offline cache' : 'Data refreshed from APIs', 'success');
              }}
              loading={loadingBills || loadingSummary || loadingReports}
            />
            {activeTab === 'ledger' && (
              <>
                <input
                  ref={billingBulkUploadInputRef}
                  type="file"
                  accept=".xlsx"
                  className="hidden"
                  onChange={handleBillingBulkFileSelected}
                />
                <Button
                  variant="outline"
                  disabled={downloadingBillingTemplate}
                  onClick={handleDownloadBillingBulkTemplate}
                  className="h-9 border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap"
                >
                  {downloadingBillingTemplate ? (
                    <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                  ) : (
                    <Download size={14} className="mr-1 shrink-0" />
                  )}
                  {t('billingPage.actions.template', 'Template')}
                </Button>
                <Button
                  variant="outline"
                  disabled={uploadingBillingBulk}
                  onClick={() => billingBulkUploadInputRef.current?.click()}
                  className="h-9 border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap"
                >
                  {uploadingBillingBulk ? (
                    <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                  ) : (
                    <Upload size={14} className="mr-1 shrink-0" />
                  )}
                  {t('billingPage.actions.bulkUpload', 'Bulk Upload')}
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      disabled={exportingBillings}
                      className="h-9 border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center gap-1.5"
                    >
                      {exportingBillings ? (
                        <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                      ) : (
                        <Download size={14} className="mr-1 shrink-0" />
                      )}
                      <span>{t('billingPage.actions.export', 'Export')}</span>
                      <ChevronDown size={13} className="text-neutral-400 ml-0.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg p-1 z-50">
                    <DropdownMenuItem
                      onClick={() => handleExportBillings('excel')}
                      disabled={exportingBillings}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                    >
                      <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Excel (.xlsx)</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => handleExportBillings('pdf')}
                      disabled={exportingBillings}
                      className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                    >
                      <FileText size={15} className="text-rose-600 dark:text-rose-400" />
                      <span>PDF (.pdf)</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex-1 md:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white shadow-[0_2px_10px_-3px_rgba(79,70,229,0.3)] cursor-pointer"
            >
              <Plus size={15} />
              {t('billingPage.generateBill')}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-4 sm:px-6 md:px-8">
          <div className="flex flex-nowrap overflow-x-auto border border-neutral-200/60 dark:border-neutral-800/60 p-1.5 rounded-xl bg-white dark:bg-neutral-900 w-full md:w-fit gap-2 hide-scrollbar shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)]">
            {(['dashboard', 'ledger', 'reports'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 md:flex-initial whitespace-nowrap px-8 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize relative ${activeTab === tab
                  ? 'text-indigo-600'
                  : 'text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-neutral-800 dark:bg-neutral-800'
                  }`}
              >
                {activeTab === tab && (
                  <motion.div
                    layoutId="activeTabPillBilling"
                    className="absolute inset-0 bg-indigo-50/80 rounded-lg"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <span className="relative z-10">
                  {tab === 'ledger'
                    ? t('billingPage.tabs.ledger')
                    : tab === 'reports'
                      ? t('billingPage.tabs.reports')
                      : t('billingPage.tabs.dashboard')}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Main Content Area */}
        <AnimatePresence mode="wait">

          {/* DASHBOARD TAB */}
          {activeTab === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Filter Controls Bar (Daily, Monthly, Yearly) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/60 dark:bg-neutral-900/60 backdrop-blur-sm p-4 sm:p-5 rounded-2xl border border-neutral-200/60 dark:border-neutral-800/60 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)]">
                <div className="flex items-center gap-4">
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                    <Calendar size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 uppercase tracking-wider">{t('billingPage.dashboard.reportPeriod')}</h4>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5">
                      {t('billingPage.dashboard.reportPeriodDesc')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                  {dashboardTimeFilter === 'daily' && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">{t('billingPage.dashboard.date')}</span>
                      <input
                        type="date"
                        value={dailyDate}
                        onChange={(e) => setDailyDate(e.target.value)}
                        className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-medium"
                      />
                    </div>
                  )}
                  {dashboardTimeFilter === 'monthly' && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">{t('billingPage.dashboard.monthAndYear')}</span>
                      <select
                        value={monthlyMonth}
                        onChange={(e) => setMonthlyMonth(Number(e.target.value))}
                        className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                      >
                        {monthsList.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={monthlyYear}
                        onChange={(e) => setMonthlyYear(Number(e.target.value))}
                        className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                      >
                        {availableYears.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {dashboardTimeFilter === 'yearly' && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">{t('billingPage.dashboard.year', 'Year')}</span>
                      <select
                        value={yearlyYear}
                        onChange={(e) => setYearlyYear(Number(e.target.value))}
                        className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                      >
                        {availableYears.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/80 dark:border-neutral-800/80">
                    {(['daily', 'monthly', 'yearly'] as const).map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setDashboardTimeFilter(filter)}
                        className={`px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${dashboardTimeFilter === filter
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 dark:text-neutral-100 hover:bg-neutral-200/50'
                          }`}
                      >
                        {filter === 'daily'
                          ? t('billingPage.periods.daily')
                          : filter === 'monthly'
                            ? t('billingPage.periods.monthly')
                            : t('billingPage.periods.yearly')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Dashboard Stat Cards */}
              {loadingSummary || loadingReports ? (
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-5">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-28 rounded-2xl border bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-800 animate-pulse" />
                  ))}
                </div>
              ) : dashboardTimeFilter === 'daily' ? (
                /* Daily Tab: Clean summary section matching Daily Collection presentation pattern */
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Column: Summary Metric Cards */}
                  <div className="lg:col-span-7 xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5 content-start">
                    {/* Total Collected Card */}
                    <StatCard
                      title={t('billingPage.stats.totalCollected')}
                      value={formatCurrency(dailyReport?.total_collected ?? dailyReport?.totalCollected ?? 0)}
                      hint={t('billingPage.stats.dailyCollectionTotal')}
                      icon={CreditCard}
                      color="emerald"
                    />

                    {/* Payment Count Card */}
                    <StatCard
                      title={t('billingPage.stats.paymentCount')}
                      value={dailyReport?.payment_count ?? dailyReport?.paymentCount ?? 0}
                      hint={t('billingPage.stats.recordedTransactions')}
                      icon={Receipt}
                      color="indigo"
                    />
                  </div>

                  {/* Right Column: Payment Method Breakdown Summary Card */}
                  <div className="lg:col-span-5 xl:col-span-4 p-5 rounded-2xl border bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm border-neutral-200/60 dark:border-neutral-800/60 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] hover:shadow-md transition-all duration-300 space-y-4">
                    <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-800/50 pb-3">
                      <div>
                        <h4 className="font-bold text-sm uppercase tracking-wider text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                          <Wallet size={16} className="text-indigo-600" />
                          {t('billingPage.stats.paymentMethodBreakdown')}
                        </h4>
                      </div>
                    </div>

                    <div className="space-y-3 pt-1">
                      {(() => {
                        const methodsObj = dailyReport?.by_method ?? dailyReport?.byMethod ?? dailyReport?.payment_methods ?? dailyReport?.paymentMethods ?? {};

                        // Filter out pharmacy entries dynamically from backend response
                        const entries = Object.entries(methodsObj).filter(
                          ([key]) => !key.toLowerCase().includes('pharm')
                        );

                        const totalCollected = Number(dailyReport?.total_collected ?? dailyReport?.totalCollected ?? 0);

                        if (entries.length === 0) {
                          return (
                            <div className="py-6 text-center text-neutral-400 dark:text-neutral-500 text-xs italic">
                              {t('billingPage.stats.noBreakdown')}
                            </div>
                          );
                        }

                        return entries.map(([methodKey, val]) => {
                          const amt = Number(val || 0);
                          const isRefund = methodKey.toLowerCase().includes('refund');
                          const displayAmt = isRefund ? Math.abs(amt) : amt;
                          const pct = totalCollected > 0 ? Math.min(100, Math.round((displayAmt / totalCollected) * 100)) : 0;

                          const formattedName = methodKey
                            .replace(/_/g, ' ')
                            .replace(/([a-z])([A-Z])/g, '$1 $2')
                            .replace(/\b\w/g, (char) => char.toUpperCase());

                          return (
                            <div key={methodKey} className="space-y-1.5">
                              <div className="flex justify-between items-center text-xs font-medium">
                                <span className="text-neutral-700 dark:text-neutral-300 font-bold">{formattedName}</span>
                                <span className="text-neutral-900 dark:text-neutral-100 font-mono">
                                  {isRefund && amt < 0 ? '-' : ''}{formatCurrency(displayAmt)} ({pct}%)
                                </span>
                              </div>
                              <div className="h-2 w-full bg-neutral-100 dark:bg-neutral-800/80 rounded-full overflow-hidden">
                                <div
                                  style={{ width: `${pct}%` }}
                                  className={`h-full ${isRefund
                                    ? 'bg-rose-500'
                                    : 'bg-gradient-to-r from-indigo-500 to-purple-500'
                                    } transition-all duration-500`}
                                />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
                  {/* Total Revenue / Billed */}
                  <StatCard
                    title={`${dashboardTimeFilter === 'monthly' ? t('billingPage.periods.monthly') : t('billingPage.periods.yearly')} ${t('billingPage.stats.revenue')}`}
                    value={
                      dashboardTimeFilter === 'monthly'
                        ? formatCurrency(monthlyReport?.total_billed ?? monthlyReport?.totalBilled ?? 0)
                        : formatCurrency(yearlyReport?.total_billed ?? yearlyReport?.totalBilled ?? 0)
                    }
                    hint={t('billingPage.stats.activeLedger')}
                    icon={Coins}
                    color="indigo"
                  />

                  {/* Total Paid / Collected */}
                  <StatCard
                    title={t('billingPage.stats.totalPaid')}
                    value={
                      dashboardTimeFilter === 'monthly'
                        ? formatCurrency(monthlyReport?.total_collected ?? monthlyReport?.totalCollected ?? revenueSummary?.total_paid)
                        : formatCurrency(yearlyReport?.total_collected ?? yearlyReport?.totalCollected ?? revenueSummary?.total_paid)
                    }
                    hint={t('billingPage.stats.clearedFunds')}
                    icon={CreditCard}
                    color="emerald"
                  />

                  {/* Total Pending */}
                  <StatCard
                    title={t('billingPage.stats.totalPending')}
                    value={
                      dashboardTimeFilter === 'monthly'
                        ? formatCurrency(monthlyReport?.total_pending ?? monthlyReport?.totalPending ?? monthlyReport?.pending_amount ?? monthlyReport?.pendingAmount ?? revenueSummary?.total_pending)
                        : formatCurrency(yearlyReport?.total_pending ?? yearlyReport?.totalPending ?? yearlyReport?.pending_amount ?? yearlyReport?.pendingAmount ?? revenueSummary?.total_pending)
                    }
                    hint={t('billingPage.stats.inArrears')}
                    icon={Wallet}
                    color="amber"
                  />

                  {/* Bill Count */}
                  <StatCard
                    title={t('billingPage.stats.billCount')}
                    value={
                      dashboardTimeFilter === 'monthly'
                        ? (monthlyReport?.bill_count ?? monthlyReport?.billCount ?? monthlyReport?.total_invoices ?? monthlyReport?.totalInvoices ?? revenueSummary?.pending_bills ?? 0)
                        : (yearlyReport?.bill_count ?? yearlyReport?.billCount ?? yearlyReport?.total_invoices ?? yearlyReport?.totalInvoices ?? revenueSummary?.pending_bills ?? 0)
                    }
                    hint={t('billingPage.stats.receiptsCountDesc')}
                    icon={FileText}
                    color="purple"
                  />

                  {/* Payment Count */}
                  <StatCard
                    title={t('billingPage.stats.paymentCount')}
                    value={
                      dashboardTimeFilter === 'monthly'
                        ? (monthlyReport?.payment_count ?? monthlyReport?.paymentCount ?? 0)
                        : (yearlyReport?.payment_count ?? yearlyReport?.paymentCount ?? 0)
                    }
                    hint={t('billingPage.stats.recordedPayments')}
                    icon={Receipt}
                    color="cyan"
                  />

                  {/* Overdue / Refunds */}
                  <StatCard
                    title={t('billingPage.stats.refundsOverdue')}
                    value={
                      dashboardTimeFilter === 'monthly'
                        ? formatCurrency(monthlyReport?.total_refunded ?? monthlyReport?.totalRefunded ?? monthlyReport?.refunded_amount ?? monthlyReport?.refundedAmount ?? 0)
                        : formatCurrency(yearlyReport?.total_refunded ?? yearlyReport?.totalRefunded ?? yearlyReport?.refunded_amount ?? yearlyReport?.refundedAmount ?? 0)
                    }
                    hint={t('billingPage.stats.processed')}
                    icon={AlertCircle}
                    color="rose"
                  />
                </div>
              )}

              {/* Dashboard Recents */}
              <div className="w-full">

                {/* Recent Bills & Collections */}
                <div className="p-6 rounded-2xl border bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm border-neutral-200/60 dark:border-neutral-800/60 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] flex flex-col">
                  <div className="mb-4 flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-sm uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{t('billingPage.recentInvoices')}</h4>
                      <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5">{t('billingPage.recentInvoicesDesc')}</p>
                    </div>
                    <button
                      onClick={() => setActiveTab('ledger')}
                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
                    >
                      {t('common.viewAll', 'View All')} <ArrowRight size={10} />
                    </button>
                  </div>

                  <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[260px] pr-1">
                    {loadingBills ? (
                      Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-14 rounded-xl bg-neutral-50/50 dark:bg-neutral-800/50 border border-neutral-100 dark:border-neutral-800/50 animate-pulse" />
                      ))
                    ) : bills.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center py-12 text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 text-xs italic">
                        {t('billingPage.noInvoicesOnRecord')}
                      </div>
                    ) : (
                      bills.slice(0, 5).map((bill) => {
                        const billNum = bill.bill_number ?? bill.billNumber ?? bill.bill_id ?? bill.billId ?? String(bill.id);
                        const status = bill.status ?? bill.payment_status ?? bill.paymentStatus ?? 'Pending';
                        const totalAmt = bill.total_amount ?? bill.totalAmount ?? 0;
                        return (
                          <div
                            key={`${bill.id ?? billNum}-${billNum}`}
                            onClick={() => {
                              setSelectedBillId(billNum);
                            }}
                            className="p-3.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200/60 dark:border-neutral-800/60 hover:border-indigo-200 hover:shadow-sm hover:shadow-indigo-500/5 transition-all flex items-center justify-between cursor-pointer group"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-indigo-600">{billNum}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border ${getStatusBadgeStyle(status)}`}>
                                  {getTranslatedStatus(status)}
                                </span>
                              </div>
                              <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-medium truncate max-w-[140px]">
                                {getPatientDisplay(bill.patient_id ?? bill.patientId, bill)}
                              </p>
                            </div>
                            <div className="text-right space-y-1">
                              <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 block">{formatCurrency(totalAmt)}</span>
                              <span className="text-[8px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 block font-mono">{formatDate(bill.created_at ?? bill.createdAt)}</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

              </div>

            </motion.div>
          )}

          {/* LEDGER TAB */}
          {activeTab === 'ledger' && (
            <motion.div
              key="ledger"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {/* Filters Bar */}
              <div className="p-4 sm:p-5 pr-6 md:pr-10 rounded-2xl border bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm border-neutral-200/60 dark:border-neutral-800/60 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] flex flex-wrap gap-4 items-start md:items-center">

                {/* Search */}
                <div className="relative flex-1 min-w-[240px]">
                  <Search size={14} className="absolute left-3.5 top-3 text-neutral-400 dark:text-neutral-500" />
                  <input
                    type="text"
                    placeholder={t('billingPage.ledger.searchPlaceholder')}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl pl-9 pr-9 py-2.5 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:text-neutral-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-medium"
                  />
                  {searchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setPage(1);
                      }}
                      className="absolute right-2.5 top-2.5 p-1 rounded-md text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:text-neutral-400 dark:text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700 dark:bg-neutral-800/80 transition-all cursor-pointer"
                      aria-label="Clear search"
                      title="Clear search"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">{t('billingPage.ledger.status')}</span>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="All">{t('billingPage.ledger.allStatus')}</option>
                    <option value="Pending">{t('billingPage.statuses.pending')}</option>
                    <option value="Partially Paid">{t('billingPage.statuses.partiallyPaid')}</option>
                    <option value="Paid">{t('billingPage.statuses.paid')}</option>
                    <option value="Overdue">{t('billingPage.statuses.overdue')}</option>
                    <option value="Cancelled">{t('billingPage.statuses.cancelled')}</option>
                    <option value="Refunded">{t('billingPage.statuses.refunded')}</option>
                  </select>
                </div>

                {/* Bill Type Filter */}
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">{t('billingPage.ledger.billType')}</span>
                  <select
                    value={billTypeFilter}
                    onChange={(e) => {
                      setBillTypeFilter(e.target.value);
                      setPage(1);
                    }}
                    className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="All">{t('billingPage.billTypes.all')}</option>
                    <option value="pharmacy">{t('billingPage.billTypes.pharmacy')}</option>
                    <option value="consultation">{t('billingPage.billTypes.consultation')}</option>
                  </select>
                </div>

                {/* Date Filters */}
                <div className="flex flex-col gap-1.5 min-w-0 w-full lg:w-auto md:mr-6">
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">{t('billingPage.ledger.filterBy')}</span>
                    <select
                      value={dateFilterType}
                      onChange={(e) => {
                        setDateFilterType(e.target.value as 'created_at' | 'due_date');
                        setPage(1);
                      }}
                      className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-semibold"
                    >
                      <option value="created_at">{t('billingPage.ledger.createdDate')}</option>
                      <option value="due_date">{t('billingPage.ledger.dueDate')}</option>
                    </select>
                    <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest ml-2">{t('billingPage.ledger.dateRange')}</span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <input
                      type={startDate ? "date" : "text"}
                      onFocus={(e) => { e.target.type = "date"; }}
                      onBlur={(e) => { if (!startDate) e.target.type = "text"; }}
                      placeholder="dd/mm/yyyy"
                      value={startDate}
                      onChange={(e) => {
                        setDateRangeError(null);
                        setStartDate(e.target.value);
                        setPage(1);
                      }}
                      className="flex-1 min-w-[120px] w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                    <span className="text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 text-xs">{t('common.to', 'to')}</span>
                    <input
                      type={endDate ? "date" : "text"}
                      onFocus={(e) => { e.target.type = "date"; }}
                      onBlur={(e) => { if (!endDate) e.target.type = "text"; }}
                      placeholder="dd/mm/yyyy"
                      value={endDate}
                      onChange={(e) => {
                        setDateRangeError(null);
                        setEndDate(e.target.value);
                        setPage(1);
                      }}
                      className="flex-1 min-w-[120px] w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                  {dateRangeError && (
                    <p className="w-full text-[11px] font-semibold text-rose-600">{dateRangeError}</p>
                  )}
                </div>

                {/* Clear button */}
                {(searchQuery || statusFilter !== 'All' || billTypeFilter !== 'All' || startDate || endDate || dateFilterType !== 'created_at') && (
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('All');
                      setBillTypeFilter('All');
                      setStartDate('');
                      setEndDate('');
                      setDateFilterType('created_at');
                      setDateRangeError(null);
                      setPage(1);
                    }}
                    className="text-xs text-rose-600 hover:text-rose-700 font-bold transition-all ml-auto flex items-center gap-1 cursor-pointer"
                  >
                    <X size={12} /> {t('billingPage.ledger.clearFilters')}
                  </button>
                )}
              </div>

              {/* Invoices List Table */}
              <div className="p-1 sm:p-5 rounded-2xl border bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm border-neutral-200/60 dark:border-neutral-800/60 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)]">

                {loadingBills ? (
                  <div className="space-y-3 py-6">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div key={i} className="h-12 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 animate-pulse" />
                    ))}
                  </div>
                ) : errorBills ? (
                  <div className="py-12 flex flex-col items-center justify-center space-y-3 text-rose-600">
                    <AlertCircle size={32} />
                    <p className="text-xs font-semibold">{errorBills}</p>
                    <button
                      onClick={fetchBills}
                      className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 border border-rose-500/20 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      Retry Fetching
                    </button>
                  </div>
                ) : visibleBills.length === 0 ? (
                  <div className="py-20 flex flex-col items-center justify-center space-y-3 text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    <Wallet size={40} className="stroke-1" />
                    <p className="text-xs italic">{t('billingPage.table.empty')}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="overflow-x-auto min-w-0">
                      <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-700 dark:text-neutral-300">
                        <thead>
                          <tr className="border-b border-neutral-100 dark:border-neutral-800/50/80 text-[10px] uppercase text-neutral-400 dark:text-neutral-500 font-bold bg-neutral-50/50 dark:bg-neutral-800/50 rounded-t-xl">
                            <th className="py-3.5 px-3">{t('billingPage.table.srNo')}</th>
                            <th className="py-3.5 px-3">{t('billingPage.table.invoiceNo')}</th>
                            <th className="py-3.5 px-3">{t('billingPage.table.patient')}</th>
                            <th className="py-3.5 px-3">{t('billingPage.table.type')}</th>
                            <th className="py-3.5 px-3">{t('billingPage.table.totalAmount')}</th>
                            <th className="py-3.5 px-3">{t('billingPage.table.status')}</th>
                            <th className="py-3.5 px-3">{t('billingPage.table.dueDate')}</th>
                            <th className="py-3.5 px-3">{t('billingPage.table.date')}</th>
                            <th className="py-3.5 px-3 text-right">{t('billingPage.table.actions')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {visibleBills.map((bill, index) => {
                            const srNo = (page - 1) * pageSize + index + 1;
                            const billIdStr = String(bill.id);
                            const billNum = bill.bill_number ?? bill.billNumber ?? bill.bill_id ?? bill.billId ?? billIdStr;
                            const patId = bill.patient_id ?? bill.patientId;
                            const itemTypeLabels = getBillItemTypeLabels(bill);
                            const total = bill.total_amount ?? bill.totalAmount ?? 0;
                            const paid = bill.paid_amount ?? bill.paidAmount ?? 0;
                            const balance = bill.balance_amount ?? bill.balanceAmount ?? 0;
                            const status = getEffectiveBillStatus(bill);
                            const dueDate = bill.due_date ?? bill.dueDate;
                            const createdAt = bill.created_at ?? bill.createdAt;

                            const balanceNum = Number(balance || 0);

                            const openBillView = () => setSelectedBillId(billNum);

                            return (
                              <tr
                                key={`${bill.id ?? billNum}-${billNum}`}
                                onClick={openBillView}
                                className="hover:bg-indigo-50/30 transition-all duration-200 group border-b border-neutral-100 dark:border-neutral-800/50/50 last:border-0 cursor-pointer"
                              >
                                <td className="py-4 px-3 font-mono font-semibold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                                  {srNo}
                                </td>
                                <td className="py-4 px-3 font-mono font-bold text-indigo-600 group-hover:underline">
                                  {billNum}
                                </td>
                                <td className="py-4 px-3">
                                  <div className="font-bold text-neutral-900 dark:text-neutral-100">{getPatientDisplay(patId, bill)}</div>
                                </td>
                                <td className="py-4 px-3">
                                  <div className="flex flex-wrap items-center gap-1">
                                    {itemTypeLabels.map((typeLabel) => (
                                      <span
                                        key={typeLabel}
                                        className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${getItemTypeBadgeClass(typeLabel)}`}
                                      >
                                        {typeLabel === 'Consultation'
                                          ? t('billingPage.billTypes.consultation', 'Consultation')
                                          : getTranslatedBillType(typeLabel)}
                                      </span>
                                    ))}
                                  </div>
                                </td>
                                <td className="py-4 px-3 font-mono text-xs">
                                  <div className="space-y-0.5">
                                    <div className="text-neutral-900 dark:text-neutral-100 font-bold">
                                      <span className="text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-medium font-sans">{t('billingPage.table.totalLabel')}</span>
                                      {formatCurrency(total)}
                                    </div>
                                    <div className="text-emerald-600 font-semibold">
                                      <span className="text-emerald-600/80 font-medium font-sans">{t('billingPage.table.paidLabel')}</span>
                                      {formatCurrency(paid)}
                                    </div>
                                    <div className={`font-semibold ${balanceNum > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                                      <span className="text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-medium font-sans">{t('billingPage.table.balanceLabel')}</span>
                                      {formatCurrency(balance)}
                                    </div>
                                  </div>
                                </td>
                                <td className="py-4 px-3">
                                  <div className="flex flex-col gap-1 items-start">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border ${getStatusBadgeStyle(status)}`}>
                                      {getTranslatedStatus(status)}
                                    </span>
                                    {bill._requiresReconciliation ? (
                                      <span
                                        title={bill._offlineSyncError || 'Uncertain server response; manual reconciliation required'}
                                        className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                      >
                                        Needs Reconciliation
                                      </span>
                                    ) : (
                                      <>
                                        {bill._offlineSyncStatus === 'pending' && (
                                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-amber-50 text-amber-700 border-amber-200">
                                            Pending Sync
                                          </span>
                                        )}
                                        {bill._offlineSyncStatus === 'failed' && (
                                          <div className="flex items-center gap-1 flex-wrap">
                                            <span
                                              title={bill._offlineSyncError || 'Synchronization failed'}
                                              className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                            >
                                              Sync Failed
                                            </span>
                                            {!shouldUseOfflineBilling() && (
                                              <button
                                                type="button"
                                                onClick={async (e) => {
                                                  e.stopPropagation();
                                                  const retried = await retryFailedOfflineEntity('bills', bill.id);
                                                  if (!retried) {
                                                    triggerToast('Unable to retry sync right now.', 'error');
                                                  }
                                                }}
                                                title={bill._offlineSyncError || 'Retry synchronization'}
                                                className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 cursor-pointer"
                                              >
                                                Retry
                                              </button>
                                            )}
                                          </div>
                                        )}
                                      </>
                                    )}
                                    {Boolean(
                                      bill.sent_to_billing ??
                                      bill.sentToBilling ??
                                      String(bill.notes || '').includes('Sent to Billing Department by Reception')
                                    ) && (
                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-50 text-sky-600 border border-sky-100 text-[8px] font-bold uppercase tracking-wider">
                                          {t('billingPage.fromReception')}
                                        </span>
                                      )}
                                  </div>
                                </td>
                                <td className="py-4 px-3 font-mono text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{formatDate(dueDate)}</td>
                                <td className="py-4 px-3 font-mono text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{formatDate(createdAt)}</td>
                                <td className="py-4 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                                  <div className="flex justify-end gap-1.5">
                                    <ViewActionButton
                                      onClick={openBillView}
                                      title={t('billingPage.actions.viewDetails')}
                                      size={13}
                                    />
                                    <button
                                      onClick={() => {
                                        setSelectedBillId(billNum);
                                        setShowEditModal(true);
                                      }}
                                      className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 border border-amber-500/10 transition-all cursor-pointer"
                                      title={t('billingPage.actions.editBill')}
                                    >
                                      <Edit2 size={13} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openSavedBillPreview(billNum)}
                                      className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 border border-indigo-500/10 transition-all cursor-pointer"
                                      title="Preview and print bill"
                                    >
                                      <Printer size={13} />
                                    </button>
                                    <button
                                      onClick={() => handleDownloadInvoice(billNum)}
                                      disabled={downloadingInvoiceId === billNum}
                                      className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 border border-emerald-500/10 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                      title={t('billingPage.actions.downloadPdf')}
                                    >
                                      {downloadingInvoiceId === billNum ? (
                                        <Loader2 size={13} className="animate-spin" />
                                      ) : (
                                        <Download size={13} />
                                      )}
                                    </button>
                                    <button
                                      onClick={() => {
                                        setSelectedBillId(billNum);
                                        setShowDeleteConfirm(true);
                                      }}
                                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 border border-rose-500/10 transition-all cursor-pointer"
                                      title={t('billingPage.actions.deleteBill')}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    <Pagination
                      page={page}
                      totalPages={totalPages}
                      totalItems={totalBills}
                      pageSize={pageSize}
                      onPageChange={setPage}
                      className="border-neutral-100 dark:border-neutral-800/50"
                    />
                  </div>
                )}

              </div>
            </motion.div>
          )}

          {/* REPORTS TAB */}
          {activeTab === 'reports' && (
            <motion.div
              key="reports"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Sub Tabs */}
              <div className="flex border-b border-neutral-200/60 dark:border-neutral-800/60 pb-1 gap-6 overflow-x-auto hide-scrollbar">
                {[
                  { id: 'daily', label: t('billingPage.reports.dailyCollection') },
                  { id: 'monthly', label: t('billingPage.reports.monthlyRevenue') },
                  { id: 'yearly', label: t('billingPage.reports.yearlyAnalysis') },
                  { id: 'pending', label: t('billingPage.reports.pendingPayments') },
                  { id: 'revenue_summary', label: t('billingPage.reports.revenueSummary') },
                ].map((subTab) => (
                  <button
                    key={subTab.id}
                    onClick={() => {
                      const targetTab = subTab.id as any;
                      setReportsTab(targetTab);
                      if (targetTab === 'revenue_summary') {
                        fetchRevenueSummary();
                      }
                    }}
                    className={`py-2.5 text-xs font-bold transition-all relative cursor-pointer whitespace-nowrap ${reportsTab === subTab.id ? 'text-indigo-600' : 'text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 dark:text-neutral-100'
                      }`}
                  >
                    {subTab.label}
                    {reportsTab === subTab.id && (
                      <motion.div
                        layoutId="subTabLineBilling"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 rounded-t-full"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                      />
                    )}
                  </button>
                ))}
              </div>

              {/* Sub Tab Content */}
              <div className="p-6 rounded-2xl border bg-white/80 dark:bg-neutral-900/80 backdrop-blur-sm border-neutral-200/60 dark:border-neutral-800/60 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] min-h-[300px] flex flex-col justify-start">

                {loadingReports ? (
                  <div className="flex-1 flex flex-col items-center justify-center space-y-3 py-16">
                    <Loader2 className="animate-spin text-indigo-500" size={32} />
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">Generating live report from API...</p>
                  </div>
                ) : (
                  <>
                    {/* DAILY COLLECTION */}
                    {reportsTab === 'daily' && (
                      <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <h4 className="font-bold text-sm uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{t('billingPage.reports.dailySummaryTitle')}</h4>
                            <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5">{t('billingPage.reports.dailySummaryDesc')}</p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-widest">{t('billingPage.filterLabel', 'Filter:')}</span>
                            <select
                              value={dailyFilter}
                              onChange={(e) => setDailyFilter(e.target.value as any)}
                              className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                            >
                              <option value="today">{t('billingPage.filterRanges.today', 'Today')}</option>
                              <option value="yesterday">{t('billingPage.filterRanges.yesterday', 'Yesterday')}</option>
                              <option value="last_30_days">{t('billingPage.filterRanges.last_30_days', 'Last 30 Days')}</option>
                              <option value="last_3_months">{t('billingPage.filterRanges.last_3_months', 'Last 3 Months')}</option>
                              <option value="quarterly">{t('billingPage.filterRanges.quarterly', 'Quarterly')}</option>
                              <option value="yearly">{t('billingPage.filterRanges.yearly', 'Yearly')}</option>
                              <option value="custom">{t('billingPage.filterRanges.custom', 'Custom Range')}</option>
                            </select>

                            {dailyFilter === 'custom' && (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="date"
                                  value={dailyStartDate}
                                  onChange={(e) => {
                                    setDailyStartDate(e.target.value);
                                    if (dailyEndDate < e.target.value) {
                                      setDailyEndDate(e.target.value);
                                    }
                                  }}
                                  className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                                />
                                <span className="text-xs text-neutral-400">—</span>
                                <input
                                  type="date"
                                  value={dailyEndDate}
                                  min={dailyStartDate}
                                  onChange={(e) => setDailyEndDate(e.target.value)}
                                  className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                          {/* Summary Metrics */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <StatCard
                              title={t('billingPage.stats.totalCollected')}
                              value={formatCurrency(dailyReport?.total_collected ?? dailyReport?.totalCollected ?? 0)}
                              icon={Coins}
                              color="emerald"
                            />
                            <StatCard
                              title={t('billingPage.stats.paymentCount')}
                              value={dailyReport?.payment_count ?? dailyReport?.paymentCount ?? 0}
                              icon={Receipt}
                              color="indigo"
                            />
                            <div className="col-span-1 sm:col-span-2">
                              <StatCard
                                title={t('billingPage.stats.refundsIssued')}
                                value={formatCurrency(Math.abs(dailyReport?.by_method?.refund ?? dailyReport?.byMethod?.refund ?? dailyReport?.refund ?? 0))}
                                icon={RotateCcw}
                                color="rose"
                              />
                            </div>
                          </div>

                          {/* Breakdown */}
                          <div className="p-5 rounded-xl bg-white dark:bg-neutral-900 shadow-sm border border-neutral-200/60 dark:border-neutral-800/60 space-y-3">
                            <h5 className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">{t('billingPage.reports.methodShare')}</h5>
                            <div className="space-y-2">
                              {(() => {
                                const methods = dailyReport?.by_method ?? dailyReport?.byMethod ?? dailyReport?.payment_methods ?? dailyReport?.paymentMethods ?? {};
                                const merged = {
                                  Cash: methods.Cash ?? methods.cash ?? 0,
                                  Card: methods.Card ?? methods.card ?? 0,
                                  UPI: methods.UPI ?? methods.upi ?? 0,
                                  'Bank Transfer': methods['Bank Transfer'] ?? methods.bankTransfer ?? methods.bank_transfer ?? 0,
                                  Refund: methods.refund ?? methods.Refund ?? 0
                                };
                                return Object.entries(merged);
                              })().map(([method, val]: [string, any]) => {
                                const amt = Number(val || 0);
                                const isRefund = method === 'Refund';
                                const displayAmt = isRefund ? Math.abs(amt) : amt;
                                const total = Number(dailyReport?.total_collected ?? dailyReport?.totalCollected ?? 1);
                                const pct = total > 0 ? Math.min(100, Math.round((displayAmt / total) * 100)) : 0;
                                return (
                                  <div key={method} className="space-y-1">
                                    <div className="flex justify-between text-[11px] font-medium">
                                      <span className="text-neutral-600 dark:text-neutral-400 dark:text-neutral-500 font-bold">{method}</span>
                                      <span className="text-neutral-900 dark:text-neutral-100 font-mono">
                                        {isRefund && amt < 0 ? '-' : ''}{formatCurrency(displayAmt)} ({pct}%)
                                      </span>
                                    </div>
                                    <div className="h-1.5 w-full bg-neutral-100 dark:bg-neutral-800/80 rounded-full overflow-hidden">
                                      <div
                                        style={{ width: `${pct}%` }}
                                        className={`h-full bg-gradient-to-r ${isRefund ? 'from-rose-500 to-rose-400' : 'from-indigo-500 to-purple-500'} transition-all duration-500`}
                                      />
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* MONTHLY REVENUE */}
                    {reportsTab === 'monthly' && (
                      <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <h4 className="font-bold text-sm uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{t('billingPage.reports.monthlyTitle')}</h4>
                            <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5">{t('billingPage.reports.monthlyDesc')}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">{t('billingPage.dashboard.monthAndYear')}</span>
                            <select
                              value={monthlyMonth}
                              onChange={(e) => setMonthlyMonth(Number(e.target.value))}
                              className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                            >
                              {monthsList.map((m) => (
                                <option key={m.value} value={m.value}>
                                  {m.label}
                                </option>
                              ))}
                            </select>
                            <select
                              value={monthlyYear}
                              onChange={(e) => setMonthlyYear(Number(e.target.value))}
                              className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                            >
                              {availableYears.map((y) => (
                                <option key={y} value={y}>
                                  {y}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                          <StatCard
                            title={t('billingPage.stats.totalBilled')}
                            value={formatCurrency(monthlyReport?.total_billed ?? monthlyReport?.totalBilled ?? 0)}
                            icon={FileText}
                            color="blue"
                          />
                          <StatCard
                            title={t('billingPage.stats.totalCollected')}
                            value={formatCurrency(monthlyReport?.total_collected ?? monthlyReport?.totalCollected ?? 0)}
                            icon={Coins}
                            color="emerald"
                          />
                          <StatCard
                            title={t('billingPage.stats.totalPending')}
                            value={formatCurrency(monthlyReport?.pending_amount ?? monthlyReport?.pendingAmount ?? monthlyReport?.total_pending ?? monthlyReport?.totalPending ?? 0)}
                            icon={Clock}
                            color="amber"
                          />
                          <StatCard
                            title={t('billingPage.stats.refundsIssued')}
                            value={formatCurrency(monthlyReport?.refunded_amount ?? monthlyReport?.refundedAmount ?? monthlyReport?.total_refunded ?? monthlyReport?.totalRefunded ?? 0)}
                            icon={RotateCcw}
                            color="rose"
                          />
                          <StatCard
                            title={t('billingPage.stats.totalInvoices')}
                            value={monthlyReport?.bill_count ?? monthlyReport?.billCount ?? 0}
                            icon={FileText}
                            color="indigo"
                          />
                          <StatCard
                            title={t('billingPage.stats.paymentCount')}
                            value={monthlyReport?.payment_count ?? monthlyReport?.paymentCount ?? 0}
                            icon={Receipt}
                            color="purple"
                          />
                        </div>

                        {/* Collection Performance Meter */}
                        <div className="p-5 rounded-xl bg-white dark:bg-neutral-900 shadow-sm border border-neutral-200/60 dark:border-neutral-800/60 space-y-2.5">
                          {(() => {
                            const billed = Number(monthlyReport?.total_billed ?? monthlyReport?.totalBilled ?? 0);
                            const collected = Number(monthlyReport?.total_collected ?? monthlyReport?.totalCollected ?? 0);
                            const rate = billed > 0 ? Math.min(100, Math.round((collected / billed) * 100)) : 0;
                            return (
                              <>
                                <div className="flex justify-between items-center text-xs font-bold">
                                  <span className="text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 uppercase tracking-widest text-[9px]">{t('billingPage.reports.efficiencyRate')}</span>
                                  <span className="text-indigo-600 font-mono text-sm">{rate}%</span>
                                </div>
                                <div className="h-2 w-full bg-neutral-100 dark:bg-neutral-800/80 rounded-full overflow-hidden">
                                  <div
                                    style={{ width: `${rate}%` }}
                                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                                  />
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    )}

                    {/* YEARLY REVENUE */}
                    {reportsTab === 'yearly' && (
                      <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <h4 className="font-bold text-sm uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{t('billingPage.reports.yearlyTitle')}</h4>
                            <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5">{t('billingPage.reports.yearlyDesc')}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 uppercase tracking-widest">{t('billingPage.dashboard.year', 'Year')}</span>
                            <select
                              value={yearlyYear}
                              onChange={(e) => setYearlyYear(Number(e.target.value))}
                              className="bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                            >
                              {availableYears.map((y) => (
                                <option key={y} value={y}>
                                  {y}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                          <StatCard
                            title={t('billingPage.stats.totalBilled')}
                            value={formatCurrency(yearlyReport?.total_billed ?? yearlyReport?.totalBilled ?? 0)}
                            icon={FileText}
                            color="blue"
                          />
                          <StatCard
                            title={t('billingPage.stats.totalCollected')}
                            value={formatCurrency(yearlyReport?.total_collected ?? yearlyReport?.totalCollected ?? 0)}
                            icon={Coins}
                            color="emerald"
                          />
                          <StatCard
                            title={t('billingPage.stats.totalPending')}
                            value={formatCurrency(yearlyReport?.pending_amount ?? yearlyReport?.pendingAmount ?? yearlyReport?.total_pending ?? yearlyReport?.totalPending ?? 0)}
                            icon={Clock}
                            color="amber"
                          />
                          <StatCard
                            title={t('billingPage.stats.refundsIssued')}
                            value={formatCurrency(yearlyReport?.refunded_amount ?? yearlyReport?.refundedAmount ?? yearlyReport?.total_refunded ?? yearlyReport?.totalRefunded ?? 0)}
                            icon={RotateCcw}
                            color="rose"
                          />
                          <StatCard
                            title={t('billingPage.stats.totalInvoices')}
                            value={yearlyReport?.bill_count ?? yearlyReport?.billCount ?? 0}
                            icon={FileText}
                            color="indigo"
                          />
                          <StatCard
                            title={t('billingPage.stats.paymentCount')}
                            value={yearlyReport?.payment_count ?? yearlyReport?.paymentCount ?? 0}
                            icon={Receipt}
                            color="purple"
                          />
                        </div>

                        {/* Collection Performance Meter */}
                        <div className="p-5 rounded-xl bg-white dark:bg-neutral-900 shadow-sm border border-neutral-200/60 dark:border-neutral-800/60 space-y-2.5">
                          {(() => {
                            const billed = Number(yearlyReport?.total_billed ?? yearlyReport?.totalBilled ?? 0);
                            const collected = Number(yearlyReport?.total_collected ?? yearlyReport?.totalCollected ?? 0);
                            const rate = billed > 0 ? Math.min(100, Math.round((collected / billed) * 100)) : 0;
                            return (
                              <>
                                <div className="flex justify-between items-center text-xs font-bold">
                                  <span className="text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 uppercase tracking-widest text-[9px]">{t('billingPage.reports.efficiencyRate')}</span>
                                  <span className="text-indigo-600 font-mono text-sm">{rate}%</span>
                                </div>
                                <div className="h-2 w-full bg-neutral-100 dark:bg-neutral-800/80 rounded-full overflow-hidden">
                                  <div
                                    style={{ width: `${rate}%` }}
                                    className="h-full bg-gradient-to-r from-emerald-500 to-indigo-400 transition-all duration-500"
                                  />
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      </div>
                    )}

                    {/* PENDING PAYMENTS TABLE */}
                    {reportsTab === 'pending' && (
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-bold text-sm uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{t('billingPage.reports.pendingLedgerTitle')}</h4>
                          <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5">{t('billingPage.reports.pendingLedgerDesc')}</p>
                        </div>

                        {(!Array.isArray(pendingPayments) || pendingPayments.length === 0) ? (
                          <div className="py-12 flex flex-col items-center justify-center text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 text-xs italic">
                            {t('billingPage.reports.noPendingCollections')}
                          </div>
                        ) : (
                          <div className="p-5 rounded-2xl border bg-white dark:bg-neutral-800 border-neutral-200 dark:border-white/10 shadow-sm space-y-4">
                            <div className="overflow-x-auto min-w-0">
                              <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-700 dark:text-neutral-300">
                                <thead>
                                  <tr className="border-b border-neutral-100 dark:border-neutral-800/50/80 text-[10px] uppercase text-neutral-400 dark:text-neutral-500 font-bold bg-neutral-50/50 dark:bg-neutral-800/50">
                                    <th className="py-3 px-3 rounded-tl-lg whitespace-nowrap">{t('billingPage.table.srNo')}</th>
                                    <th className="py-3 px-3">{t('billingPage.table.invoiceNo')}</th>
                                    <th className="py-3 px-3">{t('billingPage.table.patient')}</th>
                                    <th className="py-3 px-3">{t('billingPage.table.dueDate')}</th>
                                    <th className="py-3 px-3">{t('billingPage.details.balanceAmount')}</th>
                                    <th className="py-3 px-3">{t('billingPage.table.status')}</th>
                                    <th className="py-3 px-3 text-right rounded-tr-lg">{t('billingPage.table.actions')}</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-100">
                                  {Array.isArray(pendingPayments) && pendingPayments.map((item, idx) => {
                                    const srNo = (pendingPage - 1) * pendingPageSize + idx + 1;
                                    const billNum = item.bill_number ?? item.billNumber ?? item.bill_id ?? item.billId ?? '—';
                                    const balance = item.balance_amount ?? item.balanceAmount ?? 0;
                                    const status = getEffectiveBillStatus(item);

                                    return (
                                      <tr key={idx} className="hover:bg-indigo-50/30 transition-all duration-200 border-b border-neutral-100 dark:border-neutral-800/50/50 last:border-0">
                                        <td className="py-3 px-3 font-mono font-semibold text-neutral-500 dark:text-neutral-400">{srNo}</td>
                                        <td className="py-3 px-3 font-mono font-bold text-indigo-600">{billNum}</td>
                                        <td className="py-3 px-3 font-semibold text-neutral-900 dark:text-neutral-100">{getPatientDisplay(item.patient_id ?? item.patientId, item)}</td>
                                        <td className="py-3 px-3 font-mono text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{formatDate(item.due_date ?? item.dueDate)}</td>
                                        <td className="py-3 px-3 font-mono text-amber-600 font-semibold">{formatCurrency(balance)}</td>
                                        <td className="py-3 px-3">
                                          <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border ${getStatusBadgeStyle(status)}`}>
                                            {getTranslatedStatus(status)}
                                          </span>
                                        </td>
                                        <td className="py-3 px-3 text-right">
                                          <button
                                            onClick={async () => {
                                              setLoadingDetail(true);
                                              try {
                                                const res = await getBillByIdApi(item.id ?? item.billing_id ?? item.bill_id ?? item.billNumber);
                                                setSelectedBillDetail(res?.data ?? res);
                                                setSelectedBillId(String(res?.data?.id ?? (res as any)?.id ?? item.id));
                                                setShowPaymentModal(true);
                                              } catch (e) {
                                                triggerToast('Failed to fetch details for payment collection', 'error');
                                              } finally {
                                                setLoadingDetail(false);
                                              }
                                            }}
                                            className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-600 border border-emerald-200 transition-all text-[10px] font-bold cursor-pointer"
                                          >
                                            {t('billingPage.actions.collectPayment')}
                                          </button>
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            <Pagination
                              page={pendingPage}
                              totalPages={pendingTotalPages}
                              totalItems={pendingTotalItems}
                              pageSize={pendingPageSize}
                              onPageChange={(newPage) => setPendingPage(newPage)}
                              onPageSizeChange={(newSize) => {
                                setPendingPageSize(newSize);
                                setPendingPage(1);
                              }}
                              alwaysShow={true}
                              className="border-neutral-100 dark:border-neutral-800/50 rounded-xl"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* REVENUE SUMMARY */}
                    {reportsTab === 'revenue_summary' && (
                      <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <h4 className="font-bold text-sm uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{t('billingPage.reports.revenueSummary')}</h4>
                            <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5">{t('billingPage.reports.revenueSummaryDesc')}</p>
                          </div>
                        </div>

                        {loadingSummary ? (
                          <div className="flex flex-col items-center justify-center space-y-3 py-16">
                            <Loader2 className="animate-spin text-indigo-600" size={32} />
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-medium">Fetching live revenue summary data...</p>
                          </div>
                        ) : !revenueSummary || Object.keys(revenueSummary).length === 0 ? (
                          <div className="py-16 flex flex-col items-center justify-center text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 text-xs italic">
                            No revenue summary data available on record.
                          </div>
                        ) : (
                          <div className="space-y-6">
                            {/* Top Level Metrics */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                              {Object.entries(revenueSummary)
                                .filter(([key, val]) => typeof val !== 'object' && key !== 'success' && key !== 'message')
                                .map(([key, val]) => {
                                  const formattedLabel = key
                                    .replace(/_/g, ' ')
                                    .replace(/([A-Z])/g, ' $1')
                                    .replace(/\b\w/g, (char) => char.toUpperCase())
                                    .trim();

                                  const lowerKey = key.toLowerCase();
                                  const isCurr =
                                    typeof val === 'number' &&
                                    !lowerKey.includes('count') &&
                                    (lowerKey.includes('revenue') ||
                                      lowerKey.includes('amount') ||
                                      lowerKey.includes('billed') ||
                                      lowerKey.includes('collected') ||
                                      lowerKey.includes('collection') ||
                                      lowerKey.includes('refund') ||
                                      lowerKey.includes('paid') ||
                                      lowerKey.includes('pending') ||
                                      lowerKey.includes('total'));

                                  const displayVal =
                                    typeof val === 'number'
                                      ? isCurr
                                        ? formatCurrency(val)
                                        : val.toLocaleString('en-IN')
                                      : String(val ?? '—');

                                  const isAmber = lowerKey.includes('pending') || lowerKey.includes('overdue');
                                  const isRose = lowerKey.includes('refund') || lowerKey.includes('due');
                                  const isEmerald = lowerKey.includes('collect') || lowerKey.includes('paid') || lowerKey.includes('revenue');

                                  const cardColor: StatColor = isRose
                                    ? 'rose'
                                    : isAmber
                                      ? 'amber'
                                      : isEmerald
                                        ? 'emerald'
                                        : 'indigo';

                                  const CardIcon = isRose
                                    ? RotateCcw
                                    : isAmber
                                      ? Clock
                                      : isEmerald
                                        ? CreditCard
                                        : FileText;

                                  return (
                                    <StatCard
                                      key={key}
                                      title={formattedLabel}
                                      value={displayVal}
                                      icon={CardIcon}
                                      color={cardColor}
                                    />
                                  );
                                })}
                            </div>

                            {/* Nested Data (Objects/Arrays) if present */}
                            {Object.entries(revenueSummary)
                              .filter(([key, val]) => typeof val === 'object' && val !== null && key !== 'success' && key !== 'message')
                              .map(([key, val]: [string, any]) => {
                                const formattedLabel = key
                                  .replace(/_/g, ' ')
                                  .replace(/([A-Z])/g, ' $1')
                                  .replace(/\b\w/g, (char) => char.toUpperCase())
                                  .trim();

                                if (Array.isArray(val)) {
                                  if (val.length === 0) return null;
                                  return (
                                    <div key={key} className="p-5 rounded-xl bg-white dark:bg-neutral-900 shadow-sm border border-neutral-200/60 dark:border-neutral-800/60 space-y-3">
                                      <h5 className="font-bold text-xs uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{formattedLabel}</h5>
                                      <div className="overflow-x-auto min-w-0">
                                        <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-700 dark:text-neutral-300">
                                          <thead>
                                            <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[10px] uppercase text-neutral-400 dark:text-neutral-500 font-bold">
                                              {Object.keys(val[0]).map((col) => (
                                                <th key={col} className="py-2 px-3">
                                                  {col.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                                                </th>
                                              ))}
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-neutral-100">
                                            {val.map((item, idx) => (
                                              <tr key={idx} className="hover:bg-white dark:bg-neutral-900 transition-colors">
                                                {Object.entries(item).map(([k, v]: [string, any]) => (
                                                  <td key={k} className="py-2.5 px-3 font-mono">
                                                    {typeof v === 'number' && (k.includes('amount') || k.includes('revenue') || k.includes('billed') || k.includes('collected'))
                                                      ? formatCurrency(v)
                                                      : String(v ?? '—')}
                                                  </td>
                                                ))}
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  );
                                }

                                return (
                                  <div key={key} className="p-5 rounded-xl bg-white dark:bg-neutral-900 shadow-sm border border-neutral-200/60 dark:border-neutral-800/60 space-y-3">
                                    <h5 className="font-bold text-xs uppercase tracking-wider text-neutral-900 dark:text-neutral-100">{formattedLabel}</h5>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                      {Object.entries(val).map(([k, v]: [string, any]) => (
                                        <div key={k} className="p-3 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/60 dark:border-neutral-800/60 flex justify-between items-center">
                                          <span className="text-xs text-neutral-600 dark:text-neutral-400 dark:text-neutral-500 font-medium capitalize">{k.replace(/_/g, ' ')}</span>
                                          <span className="text-xs font-bold font-mono text-neutral-900 dark:text-neutral-100">
                                            {typeof v === 'number' ? formatCurrency(v) : String(v ?? '—')}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

              </div>
            </motion.div>
          )}

        </AnimatePresence>

        {/* BILL DETAILS SHEET */}
        <Sheet open={!!selectedBillId && !showEditModal && !showPaymentModal && !showRefundModal && !showDeleteConfirm} onOpenChange={(open) => { if (!open) setSelectedBillId(null); }}>
          <SheetContent className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl border-l border-white/40 shadow-2xl">
            <SheetHeader>
              <SheetTitle>
                {(() => {
                  const isPharmacy = isPharmacyBillRecord(selectedBillDetail);
                  const billNumDisplay = selectedBillDetail?.bill_number ?? selectedBillDetail?.billNumber ?? selectedBillDetail?.bill_id ?? selectedBillDetail?.billId ?? t('common.loading', 'Loading...');
                  return (
                    <div>
                      <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-widest font-mono">
                        {isPharmacy ? t('billingPage.details.pharmacyInvoiceLedger', 'Pharmacy Invoice Ledger') : t('billingPage.details.invoiceLedger', 'Invoice Ledger')}
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <h3 className="font-extrabold text-lg text-neutral-900 dark:text-neutral-100 font-mono">
                          {billNumDisplay}
                        </h3>
                      </div>
                    </div>
                  );
                })()}
              </SheetTitle>
              <SheetCloseButton />
            </SheetHeader>

            <SheetBody>
              {loadingDetail ? (
                <div className="space-y-6 py-12 flex flex-col items-center justify-center">
                  <Loader2 className="animate-spin text-indigo-500" size={32} />
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('common.loading', 'Retrieving invoice ledger...')}</p>
                </div>
              ) : selectedBillDetail ? (
                (() => {
                  const isPharmacy = isPharmacyBillRecord(selectedBillDetail);
                  const detailItems = selectedBillDetail.items ??
                    selectedBillDetail.bill_items ??
                    selectedBillDetail.invoice_items ??
                    selectedBillDetail.line_items ??
                    selectedBillDetail.details ?? [];

                  return (
                    <DetailViewBody showClose={false}>
                      <DetailViewGrid>
                        <DetailViewField
                          label={t('billingPage.details.billStatus', 'Bill Status')}
                          value={getTranslatedStatus(getEffectiveBillStatus(selectedBillDetail))}
                          variant="badge"
                          badgeActive={getEffectiveBillStatus(selectedBillDetail) === 'Paid'}
                        />
                        <DetailViewField
                          label={t('billingPage.details.patient', 'Patient')}
                          value={getPatientDisplay(selectedBillDetail.patient_id ?? selectedBillDetail.patientId, selectedBillDetail)}
                        />
                        <DetailViewField
                          label={t('billingPage.details.patientId', 'Patient ID')}
                          value={selectedBillDetail.patient_id ?? selectedBillDetail.patientId}
                          variant="highlight"
                        />
                        <DetailViewField
                          label={t('billingPage.details.dueDate', 'Due Date')}
                          value={formatDate(selectedBillDetail.due_date ?? selectedBillDetail.dueDate)}
                          variant="mono"
                        />
                        <DetailViewField
                          label={t('billingPage.details.created', 'Created')}
                          value={formatDate(selectedBillDetail.created_at ?? selectedBillDetail.createdAt ?? selectedBillDetail.date)}
                          variant="mono"
                        />

                        {/* Pharmacy Specific Top Fields */}
                        {isPharmacy ? (
                          <>
                            {(selectedBillDetail.prescription_id || selectedBillDetail.prescriptionId || selectedBillDetail.prescription_no || selectedBillDetail.prescriptionNumber) && (
                              <DetailViewField
                                label={t('billingPage.details.prescriptionId', 'Prescription ID')}
                                value={`${selectedBillDetail.prescription_id ?? selectedBillDetail.prescriptionId ?? selectedBillDetail.prescription_no ?? selectedBillDetail.prescriptionNumber}`}
                                variant="highlight"
                              />
                            )}
                            {(selectedBillDetail.doctor_name || selectedBillDetail.doctorName || selectedBillDetail.prescribed_by || selectedBillDetail.prescribedBy || selectedBillDetail.doctor) && (
                              <DetailViewField
                                label={t('billingPage.details.prescribedBy', 'Prescribed By')}
                                value={selectedBillDetail.doctor_name ?? selectedBillDetail.doctorName ?? selectedBillDetail.prescribed_by ?? selectedBillDetail.prescribedBy ?? selectedBillDetail.doctor}
                              />
                            )}
                          </>
                        ) : (
                          /* Consultation / Service Specific Top Fields */
                          <>
                            {(selectedBillDetail.appointment_id || selectedBillDetail.appointmentId) && (
                              <DetailViewField
                                label={t('billingPage.details.appointment', 'Appointment')}
                                value={`${selectedBillDetail.appointment_id ?? selectedBillDetail.appointmentId}`}
                                variant="highlight"
                              />
                            )}
                            {(selectedBillDetail.doctor_name || selectedBillDetail.doctorName || selectedBillDetail.doctor) && (
                              <DetailViewField
                                label={t('billingPage.details.consultingDoctor', 'Consulting Doctor')}
                                value={selectedBillDetail.doctor_name ?? selectedBillDetail.doctorName ?? selectedBillDetail.doctor}
                              />
                            )}
                          </>
                        )}
                      </DetailViewGrid>

                      {/* Items table */}
                      <div className="space-y-2">
                        <h4 className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                          {isPharmacy ? t('billingPage.details.itemsTitlePharmacy', 'Pharmacy Items & Medicines') : t('billingPage.details.itemsTitleService', 'Consultation & Service Items')}
                        </h4>
                        <div className="overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-800">
                          <div className="overflow-x-auto min-w-0 table-scroll-safe">
                            <table className="w-full min-w-[720px] table-auto text-left text-xs">
                              <thead className="bg-neutral-100 dark:bg-neutral-800/80/50 border-b border-neutral-200 dark:border-neutral-800 text-[9px] uppercase text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-bold">
                                <tr>
                                  <th className="py-2.5 px-3">
                                    {isPharmacy ? t('billingPage.details.itemDescription', 'Medicine / Item Description') : t('billingPage.details.serviceDescription', 'Service Description')}
                                  </th>
                                  <th className="py-2.5 px-2 text-center">{t('billingPage.details.qty', 'Qty')}</th>
                                  <th className="py-2.5 px-2 text-right">{t('billingPage.details.price', 'Price')}</th>
                                  <th className="py-2.5 px-2 text-right">{t('billingPage.details.tax', 'GST')}</th>
                                  <th className="py-2.5 px-3 text-right">{t('billingPage.details.total', 'Total')}</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-neutral-200 font-medium text-neutral-700 dark:text-neutral-300">
                                {detailItems.length > 0 ? (
                                  detailItems.map((item: any, idx: number) => {
                                    const qty = Number(item.quantity ?? item.qty ?? 1);
                                    const price = Number(item.unit_price ?? item.unitPrice ?? item.rate ?? item.price ?? 0);
                                    const gst = Number(item.gst_rate ?? item.gstRate ?? item.tax_rate ?? item.taxRate ?? 0);
                                    const sub = qty * price;
                                    const tax = sub * (gst / 100);
                                    const tot = sub + tax;

                                    const desc = item.description ?? item.medicine_name ?? item.medicineName ?? item.service_name ?? item.serviceName ?? item.item_name ?? item.itemName ?? item.name ?? (isPharmacy ? 'Medicine' : 'Service Item');
                                    const itemTypeRaw = item.item_type ?? item.itemType ?? item.type ?? item.category ?? (isPharmacy ? 'pharmacy_item' : 'service');

                                    return (
                                      <tr key={idx}>
                                        <td className="py-2.5 px-3 text-neutral-900 dark:text-neutral-100">
                                          <p className="font-semibold max-w-[180px] truncate">{desc}</p>
                                          <div className="flex items-center gap-1.5 mt-0.5">
                                            <span className={`text-[8px] px-1.5 py-0.2 rounded font-bold uppercase border ${isPharmacy
                                              ? 'bg-purple-50 text-purple-700 border-purple-100'
                                              : 'bg-blue-50 text-blue-700 border-blue-100'
                                              }`}>
                                              {getTranslatedBillType(itemTypeRaw)}
                                            </span>
                                            {isPharmacy && (item.batch_number || item.batchNumber || item.batch_no) && (
                                              <span className="text-[8px] text-neutral-400 dark:text-neutral-500 font-mono">
                                                Batch: {item.batch_number ?? item.batchNumber ?? item.batch_no}
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-2 text-center text-neutral-700 dark:text-neutral-300 font-mono font-bold">{qty}</td>
                                        <td className="py-2.5 px-2 text-right text-neutral-600 dark:text-neutral-400 dark:text-neutral-500 font-mono">{formatCurrency(price)}</td>
                                        <td className="py-2.5 px-2 text-right text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-mono">{gst}%</td>
                                        <td className="py-2.5 px-3 text-right text-neutral-900 dark:text-neutral-100 font-mono font-bold">{formatCurrency(tot)}</td>
                                      </tr>
                                    );
                                  })
                                ) : (
                                  <tr>
                                    <td colSpan={5} className="py-8 text-center text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 italic">
                                      {t('common.noData', 'No data')}
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </div>

                      {/* Financial Summary */}
                      <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 space-y-2.5 font-semibold text-xs text-neutral-600 dark:text-neutral-400 dark:text-neutral-500">
                        <h4 className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-1.5">{t('billingPage.details.financialSummary', 'Financial Summary')}</h4>

                        {(() => {
                          const total = selectedBillDetail.total_amount ?? selectedBillDetail.totalAmount ?? 0;
                          const discountRate = selectedBillDetail.discount_percent ?? selectedBillDetail.discount_rate ?? selectedBillDetail.discountRate ?? selectedBillDetail.discount ?? 0;
                          const paid = selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0;
                          const balance = selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount ?? (total > 0 ? total - paid : 0);

                          const items = detailItems;
                          const gstRate = selectedBillDetail.gst_rate ?? selectedBillDetail.gstRate ?? (items.length > 0 ? (items[0].gst_rate ?? items[0].gstRate ?? 18) : 18);

                          const estSubtotal = items.reduce((sum: number, item: any) => {
                            const q = Number(item.quantity ?? item.qty ?? 1);
                            const p = Number(item.unit_price ?? item.unitPrice ?? item.rate ?? item.price ?? 0);
                            return sum + (q * p);
                          }, 0);
                          const estDiscount = selectedBillDetail.discount_amount ?? selectedBillDetail.discountAmount ?? (estSubtotal * (Number(discountRate) / 100));
                          const estGST = items.reduce((sum: number, item: any) => {
                            const q = Number(item.quantity ?? item.qty ?? 1);
                            const p = Number(item.unit_price ?? item.unitPrice ?? item.rate ?? item.price ?? 0);
                            const itemSub = q * p;
                            const g = Number(item.gst_rate ?? item.gstRate ?? item.tax_rate ?? item.taxRate ?? gstRate);
                            return sum + (itemSub * (g / 100));
                          }, 0);

                          return (
                            <>
                              <div className="flex justify-between text-neutral-600 dark:text-neutral-400 dark:text-neutral-500">
                                <span>{t('billingPage.details.subtotal', 'Subtotal')}</span>
                                <span className="text-neutral-900 dark:text-neutral-100 font-mono">{formatCurrency(estSubtotal > 0 ? estSubtotal : total / (1 + gstRate / 100))}</span>
                              </div>
                              {(Number(discountRate) > 0 || estDiscount > 0) && (
                                <div className="flex justify-between text-emerald-600 font-semibold">
                                  <span>{t('billingPage.details.discount', 'Discount')} ({discountRate}%)</span>
                                  <span className="font-mono font-bold">-{formatCurrency(estDiscount > 0 ? estDiscount : 0)}</span>
                                </div>
                              )}
                              <div className="flex justify-between text-neutral-600 dark:text-neutral-400 dark:text-neutral-500">
                                <span>{t('billingPage.details.gst', 'GST')} ({gstRate}%)</span>
                                <span className="text-neutral-900 dark:text-neutral-100 font-mono">+{formatCurrency(estGST > 0 ? estGST : total - (total / (1 + gstRate / 100)))}</span>
                              </div>
                              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2.5 flex justify-between text-neutral-900 dark:text-neutral-100 font-bold text-sm">
                                <span>{t('billingPage.details.grandTotal', 'Grand Total')}</span>
                                <span className="font-mono text-neutral-900 dark:text-neutral-100 font-bold">{formatCurrency(total)}</span>
                              </div>
                              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2.5 flex justify-between text-emerald-600 font-bold">
                                <span>{t('billingPage.details.paidAmount', 'Paid Amount')}</span>
                                <span className="font-mono">{formatCurrency(paid)}</span>
                              </div>
                              <div className="flex justify-between text-rose-600 font-bold">
                                <span>{t('billingPage.details.balanceAmount', 'Balance Amount')}</span>
                                <span className="font-mono">{formatCurrency(balance)}</span>
                              </div>
                            </>
                          );
                        })()}
                      </div>

                      {/* Notes & Remarks */}
                      {(() => {
                        const remarksText = isPharmacy
                          ? (selectedBillDetail.prescription_notes ?? selectedBillDetail.prescriptionNotes ?? selectedBillDetail.pharmacy_notes ?? selectedBillDetail.instructions ?? selectedBillDetail.notes ?? selectedBillDetail.remarks)
                          : (selectedBillDetail.notes ?? selectedBillDetail.remarks ?? selectedBillDetail.comments);

                        if (!remarksText) return null;

                        return (
                          <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 space-y-1">
                            <span className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">
                              {isPharmacy ? t('billingPage.details.pharmacyRemarks', 'Prescription / Pharmacy Remarks') : t('billingPage.details.remarks', 'Ledger Remarks')}
                            </span>
                            <p className="text-xs text-neutral-600 dark:text-neutral-400 dark:text-neutral-500 italic">
                              "<ExpandableText text={formatLedgerRemarksDisplay(remarksText)} maxLength={100} />"
                            </p>
                          </div>
                        );
                      })()}

                      {selectedBillDetail.insurance && (
                        <div className="p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 flex justify-between items-center text-xs">
                          <span className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.details.insuranceLink', 'Insurance Link')}</span>
                          <span className="font-bold text-indigo-600">{selectedBillDetail.insurance}</span>
                        </div>
                      )}

                    </DetailViewBody>
                  );
                })()
              ) : (
                <div className="py-12 text-center text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 text-xs italic">{t('common.noData', 'Failed to retrieve ledger data.')}</div>
              )}

              {/* Actions Footer */}
              {selectedBillDetail && (() => {
                const statusRaw = String(
                  selectedBillDetail.status ??
                  selectedBillDetail.payment_status ??
                  selectedBillDetail.paymentStatus ??
                  selectedBillDetail.billing_status ??
                  selectedBillDetail.billingStatus ??
                  ''
                ).trim().toLowerCase();

                const isRefunded =
                  statusRaw === 'refunded' ||
                  statusRaw === 'fully refunded' ||
                  Boolean(
                    selectedBillDetail.is_refunded ??
                    selectedBillDetail.isRefunded ??
                    (selectedBillDetail.refund_status ?? selectedBillDetail.refundStatus) === 'Refunded'
                  );

                const isVoidedOrCancelled = statusRaw === 'void' || statusRaw === 'voided' || statusRaw === 'cancelled';
                const isFullyPaid = statusRaw === 'paid' || statusRaw === 'fully paid';

                const balanceAmount = Number(selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount ?? 0);
                const paidAmount = Number(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0);
                const refundAmount = Number(selectedBillDetail.refund_amount ?? selectedBillDetail.refundAmount ?? 0);

                const isCollectPaymentDisabled = balanceAmount <= 0 || isFullyPaid || isRefunded || isVoidedOrCancelled;
                const isProcessRefundDisabled =
                  paidAmount <= 0 ||
                  isRefunded ||
                  isVoidedOrCancelled ||
                  (refundAmount > 0 && refundAmount >= paidAmount);

                return (
                  <div className="pt-5 mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <button
                      onClick={() => setShowPaymentModal(true)}
                      disabled={isCollectPaymentDisabled}
                      title={
                        isCollectPaymentDisabled
                          ? (isRefunded
                            ? 'Refund has already been processed for this invoice'
                            : isVoidedOrCancelled
                              ? 'Invoice is voided or cancelled'
                              : isFullyPaid || balanceAmount <= 0
                                ? 'Payment has already been collected in full'
                                : 'Payment collection unavailable')
                          : 'Collect payment for this invoice'
                      }
                      className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <CreditCard size={14} /> {t('billingPage.actions.collectPayment', 'Collect Payment')}
                    </button>

                    <button
                      onClick={() => setShowRefundModal(true)}
                      disabled={isProcessRefundDisabled}
                      title={
                        isProcessRefundDisabled
                          ? (isRefunded
                            ? 'Applicable refund has already been processed'
                            : isVoidedOrCancelled
                              ? 'Invoice is voided or cancelled'
                              : paidAmount <= 0
                                ? 'No paid amount available to refund'
                                : refundAmount > 0 && refundAmount >= paidAmount
                                  ? 'Full refund amount has already been processed'
                                  : 'Refund processing unavailable')
                          : 'Process refund for this invoice'
                      }
                      className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Clock size={14} /> {t('billingPage.actions.processRefund', 'Process Refund')}
                    </button>
                    <button
                      onClick={() => setShowEditModal(true)}
                      className="py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Edit2 size={14} /> {t('billingPage.actions.modifyInvoice', 'Modify Invoice')}
                    </button>
                    <button
                      type="button"
                      onClick={() => openSavedBillPreview(selectedBillId!)}
                      className="py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Printer size={14} /> Print Bill
                    </button>
                    <button
                      onClick={() => handleDownloadInvoice(selectedBillId!)}
                      disabled={downloadingInvoiceId === selectedBillId}
                      className="py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      {downloadingInvoiceId === selectedBillId ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Download size={14} />
                      )}
                      {t('billingPage.actions.getPdfCopy', 'Get PDF Copy')}
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(true)}
                      className="col-span-2 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Trash2 size={14} /> {t('billingPage.actions.voidInvoice', 'Void Invoice (Delete)')}
                    </button>
                  </div>
                );
              })()}
            </SheetBody>
          </SheetContent>
        </Sheet>

        {/* CREATE BILL SHEET */}
        <Sheet open={showCreateModal} onOpenChange={(open) => { if (!open) { setShowCreateModal(false); setNewBillDueDateError(null); } }}>
          <SheetContent className="sm:max-w-xl md:max-w-2xl bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl border-l border-white/40 shadow-2xl">
            <SheetHeader>
              <SheetTitle>{t('billingPage.modals.generateBillTitle', 'Generate Patient Bill')}</SheetTitle>
              <SheetCloseButton />
            </SheetHeader>
            <SheetBody>

              <form onSubmit={handleCreateBill} className="space-y-4">

                {/* Select Patient & Meta */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.patientSelection', 'Patient Selection *')}</label>
                    <SearchableSelect
                      options={accountantPatientOptions}
                      value={newBillPatientId}
                      onChange={(val) => setNewBillPatientId(val)}
                      placeholder={loadingPatients ? t('common.loading', 'Loading patients...') : t('billingPage.modals.selectPatient', 'Choose patient...')}
                      searchPlaceholder={t('common.search', 'Search patient by name, ID or phone...')}
                      emptyText={t('common.noData', 'No matching patients found')}
                      disabled={loadingPatients}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.appointment', 'Appointment')}</label>
                    <select
                      disabled={!newBillPatientId || loadingAppointments}
                      value={newBillAppointmentId}
                      onChange={(e) => setNewBillAppointmentId(e.target.value)}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:bg-neutral-50 dark:bg-neutral-800"
                    >
                      {loadingAppointments ? (
                        <option value="">{t('common.loading', 'Loading appointments...')}</option>
                      ) : !newBillPatientId ? (
                        <option value="">{t('billingPage.modals.selectPatient', 'Choose patient first')}</option>
                      ) : appointmentsList.length === 0 ? (
                        <option value="">{t('common.noData', 'No completed appointments found for this patient')}</option>
                      ) : (
                        <>
                          <option value="">-- {t('billingPage.modals.appointmentOptional', 'Select Appointment (optional)')} --</option>
                          {appointmentsList.map((app) => {
                            const billed = isAppointmentBilled(app, bills);
                            return (
                              <option key={app.id} value={app.id}>
                                Appt #{app.id} - {app.appointment_date || app.date || 'N/A'}{app.appointment_time || app.time ? ` - ${app.appointment_time || app.time}` : ''} {billed ? '(Already Billed)' : ''}
                              </option>
                            );
                          })}
                        </>
                      )}
                    </select>
                    {apptBilledWarning && (
                      <p className="text-[10px] font-semibold text-amber-600 bg-amber-50 p-2 rounded-lg border border-amber-200 mt-1">
                        ⚠️ {apptBilledWarning}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.dueDate', 'Due Date')}</label>
                    <input
                      type="date"
                      required
                      value={newBillDueDate}
                      onChange={(e) => {
                        setNewBillDueDate(e.target.value);
                        setNewBillDueDateError(null);
                      }}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.discount', 'Discount')}</label>
                    <div className="flex gap-2">
                      <select
                        value={newBillDiscountType}
                        onChange={(e) => setNewBillDiscountType(e.target.value as any)}
                        className="w-1/3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                      >
                        <option value="percentage">%</option>
                        <option value="amount">₹</option>
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={newBillDiscount}
                        onChange={(e) => setNewBillDiscount(Math.max(0, Number(e.target.value)))}
                        className="w-2/3 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Remarks */}
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.notes', 'Notes / Remarks')}</label>
                  <textarea
                    placeholder="Enter billing instructions..."
                    rows={2}
                    value={newBillNotes}
                    onChange={(e) => setNewBillNotes(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Items List */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500 tracking-wider">{t('billingPage.modals.billingItems', 'Billing Items')}</label>
                      {loadingApptItems && (
                        <span className="flex items-center gap-1 text-[10px] text-indigo-600 font-medium animate-pulse">
                          <Loader2 size={10} className="animate-spin" /> Fetching items...
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleAddItem();
                      }}
                      className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                    >
                      <Plus size={12} /> {t('billingPage.modals.addItem', 'Add Item')}
                    </button>
                  </div>

                  <div className="space-y-2 max-h-[260px] overflow-y-auto overflow-x-auto pr-1 min-w-0">
                    {newBillItems.length > 0 && (
                      <div className="px-3 pb-1 hidden sm:grid grid-cols-[1.75rem_minmax(6.5rem,1fr)_6rem_4.75rem_5.5rem_4rem] gap-2 text-[9px] font-bold uppercase text-neutral-400 dark:text-neutral-500 tracking-wider items-end min-w-[34rem]">
                        <div className="w-7 shrink-0"></div>
                        <div className="min-w-0">{t('billingPage.modals.itemDescription', 'Description')}</div>
                        <div className="min-w-0 leading-tight">{t('billingPage.modals.itemType', 'Item Type')}</div>
                        <div className="min-w-0 leading-tight">{t('billingPage.modals.quantity', 'Qty')}</div>
                        <div className="min-w-0 leading-tight">{t('billingPage.modals.unitPrice', 'Rate (₹)')}</div>
                        <div className="min-w-0 leading-tight">{t('billingPage.modals.tax', 'Tax (%)')}</div>
                      </div>
                    )}
                    {newBillItems.map((item, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 flex flex-wrap sm:grid sm:grid-cols-[1.75rem_minmax(6.5rem,1fr)_6rem_4.75rem_5.5rem_4rem] gap-2 items-center min-w-0 sm:min-w-[34rem]">

                        {/* Remove */}
                        <div className="w-7 shrink-0 flex justify-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleRemoveItem(idx);
                            }}
                            disabled={newBillItems.length === 1}
                            className="p-1.5 rounded hover:bg-rose-50 text-rose-600 hover:text-rose-700 disabled:opacity-20 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>

                        {/* Description */}
                        <div className="flex-1 min-w-[100px] sm:min-w-0">
                          <input
                            type="text"
                            required
                            placeholder="Description..."
                            value={item.description}
                            onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none"
                          />
                        </div>

                        {/* Item Type */}
                        <div className="w-24 sm:w-auto shrink-0 min-w-0 flex flex-col gap-1">
                          <select
                            value={['Consultation', 'Laboratory', 'Pharmacy', 'Room Rent', 'Surgery'].includes(item.item_type) ? item.item_type : 'Other'}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === 'Other') {
                                handleItemChange(idx, 'item_type', 'Other');
                              } else {
                                handleItemChange(idx, 'item_type', val);
                              }
                            }}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none"
                          >
                            <option value="Consultation">{getTranslatedBillType('Consultation')}</option>
                            <option value="Laboratory">{getTranslatedBillType('Laboratory')}</option>
                            <option value="Pharmacy">{getTranslatedBillType('Pharmacy')}</option>
                            <option value="Room Rent">{getTranslatedBillType('Room Rent')}</option>
                            <option value="Surgery">{getTranslatedBillType('Surgery')}</option>
                            <option value="Other">{getTranslatedBillType('Other')}</option>
                          </select>
                          {!['Consultation', 'Laboratory', 'Pharmacy', 'Room Rent', 'Surgery'].includes(item.item_type) && (
                            <input
                              type="text"
                              required
                              placeholder="Specify type..."
                              value={item.item_type === 'Other' ? '' : item.item_type}
                              onChange={(e) => handleItemChange(idx, 'item_type', e.target.value || 'Other')}
                              className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none mt-1"
                            />
                          )}
                        </div>

                        {/* Qty */}
                        <div className="w-14 sm:w-auto shrink-0 min-w-0">
                          <input
                            type="number"
                            required
                            min="1"
                            placeholder="Qty"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(idx, 'quantity', Math.max(1, Number(e.target.value)))}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none font-mono"
                          />
                        </div>

                        {/* Price */}
                        <div className="w-20 sm:w-auto shrink-0 min-w-0">
                          <input
                            type="number"
                            required
                            min="0"
                            step="0.01"
                            placeholder="Price"
                            value={item.unit_price}
                            onChange={(e) => handleItemChange(idx, 'unit_price', e.target.value)}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none font-mono"
                          />
                        </div>

                        {/* GST (%) */}
                        <div className="w-16 sm:w-auto shrink-0 min-w-0">
                          <input
                            type="number"
                            required
                            min="0"
                            max="100"
                            placeholder="Tax %"
                            value={item.gst_rate}
                            onChange={(e) => handleItemChange(idx, 'gst_rate', Math.max(0, Math.min(100, Number(e.target.value))))}
                            className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none font-mono"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  {newBillRateError && (
                    <p className="text-[10px] text-rose-600 font-semibold mt-1">{newBillRateError}</p>
                  )}
                </div>

                {/* Calculations Preview */}
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 dark:text-neutral-500">
                  <div className="flex justify-between">
                    <span>{t('billingPage.modals.serviceTotal', 'Service Total')}</span>
                    <span className="text-neutral-900 dark:text-neutral-100 font-mono">{formatCurrency(newBillCalculations.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600">
                    <span>{t('billingPage.modals.discountAmount', 'Discount Amount')}</span>
                    <span className="font-mono">-{formatCurrency(newBillCalculations.discountAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t('billingPage.modals.taxAmount', 'Tax Amount')}</span>
                    <span className="text-neutral-900 dark:text-neutral-100 font-mono">+{formatCurrency(newBillCalculations.gstAmount)}</span>
                  </div>
                  <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2 flex justify-between text-neutral-900 dark:text-neutral-100 font-bold text-sm">
                    <span>{t('billingPage.modals.finalPayableAmount', 'Final Payable Amount')}</span>
                    <span className="font-mono text-indigo-600">{formatCurrency(newBillCalculations.grandTotal)}</span>
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-5 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-bold text-xs transition-all cursor-pointer"
                  >
                    {t('billingPage.modals.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingBill}
                    className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white disabled:opacity-50 cursor-pointer"
                  >
                    {submittingBill ? (
                      <span className="flex items-center gap-1.5">
                        <Loader2 size={12} className="animate-spin" /> {t('common.loading', 'Saving...')}
                      </span>
                    ) : (
                      t('billingPage.modals.saveBill', 'Generate Bill')
                    )}
                  </button>
                </div>

              </form>
            </SheetBody>
          </SheetContent>
        </Sheet>

        {/* EDIT BILL SHEET */}
        <Sheet open={showEditModal} onOpenChange={(open) => { if (!open) setShowEditModal(false); }}>
          <SheetContent className="sm:max-w-xl md:max-w-2xl bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl border-l border-white/40 shadow-2xl">
            <SheetHeader>
              <SheetTitle>{t('billingPage.modals.modifyInvoice', 'Modify Invoice')}</SheetTitle>
              <SheetCloseButton />
            </SheetHeader>
            <SheetBody>
              {loadingDetail && !selectedBillDetail ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-neutral-400 dark:text-neutral-500">
                  <Loader2 size={24} className="animate-spin text-indigo-600" />
                  <span className="text-xs font-medium">{t('common.loading', 'Fetching invoice details...')}</span>
                </div>
              ) : (
                <form onSubmit={handleEditBill} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.discount', 'Discount Rate (%)')}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={editDiscount}
                      onChange={(e) => setEditDiscount(Math.max(0, Math.min(100, Number(e.target.value))))}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.invoiceStatus', 'Invoice Status')}</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Pending">{getTranslatedStatus('Pending')}</option>
                      <option value="Partially Paid">{getTranslatedStatus('Partially Paid')}</option>
                      <option value="Paid">{getTranslatedStatus('Paid')}</option>
                      <option value="Overdue">{getTranslatedStatus('Overdue')}</option>
                      <option value="Cancelled">{getTranslatedStatus('Cancelled')}</option>
                      <option value="Refunded">{getTranslatedStatus('Refunded')}</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.dueDate', 'Due Date')}</label>
                    <input
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.gstRate', 'GST / Tax Rate (%)')}</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={editGstRate}
                      onChange={(e) => {
                        const rate = Math.max(0, Math.min(100, Number(e.target.value)));
                        setEditGstRate(rate);
                        setEditItems((prev) => prev.map((it) => ({ ...it, gst_rate: rate })));
                      }}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.notes', 'Invoice Remarks')}</label>
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  {/* Edit Items Section */}
                  <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/50">
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.billingItems', 'Billing Items')}</label>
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
                          <div className="min-w-0 leading-tight">{t('billingPage.modals.quantity', 'Qty')}</div>
                          <div className="min-w-0 leading-tight">{t('billingPage.modals.unitPrice', 'Rate (₹)')}</div>
                          <div className="min-w-0 leading-tight">{t('billingPage.modals.tax', 'Tax (%)')}</div>
                        </div>
                      )}
                      {editItems.map((item, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 flex flex-wrap sm:grid sm:grid-cols-[1.75rem_minmax(6.5rem,1fr)_6rem_4.75rem_5.5rem_4rem] gap-2 items-center min-w-0 sm:min-w-[34rem]">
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
                                if (val === 'Other') {
                                  handleEditItemChange(idx, 'item_type', 'Other');
                                } else {
                                  handleEditItemChange(idx, 'item_type', val);
                                }
                              }}
                              className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg px-2 py-1.5 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none"
                            >
                              <option value="Consultation">{getTranslatedBillType('Consultation')}</option>
                              <option value="Laboratory">{getTranslatedBillType('Laboratory')}</option>
                              <option value="Pharmacy">{getTranslatedBillType('Pharmacy')}</option>
                              <option value="Room Rent">{getTranslatedBillType('Room Rent')}</option>
                              <option value="Surgery">{getTranslatedBillType('Surgery')}</option>
                              <option value="Other">{getTranslatedBillType('Other')}</option>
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
                    <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 dark:text-neutral-500">
                      <h4 className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 uppercase tracking-wider mb-2">{t('billingPage.details.financialSummary', 'Financial Summary')}</h4>
                      <div className="flex justify-between">
                        <span>{t('billingPage.details.subtotal', 'Subtotal')}</span>
                        <span className="text-neutral-900 dark:text-neutral-100 font-mono">{formatCurrency(editBillCalculations.subtotal)}</span>
                      </div>
                      <div className="flex justify-between text-rose-600">
                        <span>{t('billingPage.modals.discountAmount', 'Discount Amount')}</span>
                        <span className="font-mono">-{formatCurrency(editBillCalculations.discountAmount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>{t('billingPage.modals.taxAmount', 'GST / Tax Amount')}</span>
                        <span className="text-neutral-900 dark:text-neutral-100 font-mono">+{formatCurrency(editBillCalculations.gstAmount)}</span>
                      </div>
                      <div className="border-t border-neutral-200 dark:border-neutral-800 pt-2 flex justify-between text-neutral-900 dark:text-neutral-100 font-bold text-sm">
                        <span>{t('billingPage.details.grandTotal', 'Total Amount')}</span>
                        <span className="font-mono text-indigo-600">{formatCurrency(editBillCalculations.grandTotal)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <span>{t('billingPage.details.paidAmount', 'Paid Amount')}</span>
                        <span className="font-mono">{formatCurrency(editBillCalculations.paidAmount)}</span>
                      </div>
                      <div className="flex justify-between text-amber-600 font-bold">
                        <span>{t('billingPage.details.balanceAmount', 'Balance Amount')}</span>
                        <span className="font-mono">{formatCurrency(editBillCalculations.balanceAmount)}</span>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setShowEditModal(false)}
                      className="flex-1 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-bold text-xs transition-all cursor-pointer"
                    >
                      {t('billingPage.modals.cancel', 'Cancel')}
                    </button>
                    <button
                      type="submit"
                      disabled={submittingEdit}
                      className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-55"
                    >
                      {submittingEdit ? <Loader2 size={12} className="animate-spin m-auto" /> : t('billingPage.modals.saveModifications', 'Save Modifications')}
                    </button>
                  </div>
                </form>
              )}
            </SheetBody>
          </SheetContent>
        </Sheet>

        {/* COLLECT PAYMENT SHEET */}
        <Sheet open={showPaymentModal} onOpenChange={(open) => { if (!open) setShowPaymentModal(false); }}>
          <SheetContent className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl border-l border-white/40 shadow-2xl">
            <SheetHeader>
              <SheetTitle>{t('billingPage.modals.collectPaymentTitle', 'Collect Payment')}</SheetTitle>
              <SheetCloseButton />
            </SheetHeader>
            <SheetBody>
              <form onSubmit={handleCollectPayment} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.paymentAmount', 'Collect Amount (₹)')}</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    value={collectAmount}
                    onChange={(e) => setCollectAmount(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                  {selectedBillDetail && (
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-medium font-mono">
                      Max Balance: {formatCurrency(selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount)}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.paymentMethod', 'Payment Mode')}</label>
                  <select
                    value={collectMethod}
                    onChange={(e) => setCollectMethod(e.target.value as any)}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="Cash">{t('billingPage.dashboard.cash', 'Cash')}</option>
                    <option value="Card">{t('billingPage.dashboard.card', 'Card')}</option>
                    <option value="UPI">{t('billingPage.dashboard.upi', 'UPI')}</option>
                    <option value="Bank Transfer">{t('billingPage.dashboard.bankTransfer', 'Bank Transfer')}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.referenceNo', 'Transaction Reference')}</label>
                  <input
                    type="text"
                    placeholder="e.g. TXN182937482"
                    value={collectReference}
                    onChange={(e) => setCollectReference(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowPaymentModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-bold text-xs transition-all cursor-pointer"
                  >
                    {t('billingPage.modals.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingPayment}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer disabled:opacity-55"
                  >
                    {submittingPayment ? <Loader2 size={12} className="animate-spin m-auto" /> : t('billingPage.modals.confirmPayment', 'Confirm Payment')}
                  </button>
                </div>
              </form>
            </SheetBody>
          </SheetContent>
        </Sheet>

        {/* PROCESS REFUND SHEET */}
        <Sheet open={showRefundModal} onOpenChange={(open) => { if (!open) setShowRefundModal(false); }}>
          <SheetContent className="bg-white/95 dark:bg-neutral-900/95 backdrop-blur-2xl border-l border-white/40 shadow-2xl">
            <SheetHeader>
              <SheetTitle>{t('billingPage.modals.processRefundTitle', 'Process Refund')}</SheetTitle>
              <SheetCloseButton />
            </SheetHeader>
            <SheetBody>
              <form onSubmit={handleProcessRefund} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.refundAmount', 'Refund Amount (₹)')}</label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                  {selectedBillDetail && (
                    <span className="text-[9px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-medium font-mono">
                      Max Refundable: {formatCurrency(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount)}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-400 dark:text-neutral-500">{t('billingPage.modals.refundReason', 'Refund Reason')}</label>
                  <textarea
                    required
                    rows={2}
                    placeholder="Enter reason for reimbursement..."
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="w-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowRefundModal(false)}
                    className="flex-1 py-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 dark:bg-neutral-800/80 text-neutral-700 dark:text-neutral-300 font-bold text-xs transition-all cursor-pointer"
                  >
                    {t('billingPage.modals.cancel', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingRefund}
                    className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer disabled:opacity-55"
                  >
                    {submittingRefund ? <Loader2 size={12} className="animate-spin m-auto" /> : t('billingPage.modals.confirmRefund', 'Process Refund')}
                  </button>
                </div>
              </form>
            </SheetBody>
          </SheetContent>
        </Sheet>

        {/* CONFIRM DELETE MODAL */}
        <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
          <DialogContent className="max-w-[400px] w-[90%] p-6 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-xl border border-white/40 text-neutral-800 dark:text-neutral-200 rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] !translate-y-[-50%] !translate-x-[-50%]">
            <DialogTitle className="sr-only">{t('billingPage.modals.deleteInvoiceTitle', 'Void Invoice')}</DialogTitle>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                <AlertTriangle className="text-rose-600 h-5 w-5" />
              </div>
              <div>
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
                  {t('billingPage.modals.deleteInvoiceTitle', 'Void Invoice')}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5">
                  {t('billingPage.modals.permanentAction', 'This action is permanent and cannot be undone.')}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-xs text-neutral-700 dark:text-neutral-300 font-medium font-sans text-left">
                {t('billingPage.modals.confirmDelete', 'Are you sure you want to delete this invoice?')}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleDeleteBill}
                  disabled={submittingDelete}
                  className="flex-1 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer"
                >
                  {t('billingPage.modals.delete', 'Yes, Delete')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-bold text-xs cursor-pointer"
                >
                  {t('billingPage.modals.cancel', 'Cancel')}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <BillPreviewDialog
          source={billPreview}
          onClose={() => setBillPreview(null)}
          onNotify={triggerToast}
        />

      </ResponsiveLayout>
  );
};
export default BillingPage;
