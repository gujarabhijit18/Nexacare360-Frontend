import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  RefreshCw,
} from 'lucide-react';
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
import {
  Dialog,
  DialogContent,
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
  listPatientsApi,
  getApiErrorMessage,
  listAppointmentsApi,
} from '@/api/api';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

// Interfaces
interface BillItem {
  id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  item_type: string;
  medicine_id?: number;
}

interface Bill {
  id: string | number;
  bill_number?: string;
  billNumber?: string;
  bill_id?: string;
  billId?: string;
  patient_id: string | number;
  patientId?: string | number;
  patient_name?: string;
  patientName?: string;
  total_amount?: number;
  totalAmount?: number;
  paid_amount?: number;
  paidAmount?: number;
  balance_amount?: number;
  balanceAmount?: number;
  status?: string;
  payment_status?: string;
  paymentStatus?: string;
  due_date?: string;
  dueDate?: string;
  notes?: string;
  gst_rate?: number;
  gstRate?: number;
  discount_rate?: number;
  discountRate?: number;
  discount_percent?: number;
  discount_amount?: number;
  discountAmount?: number;
  insurance?: string;
  created_at?: string;
  createdAt?: string;
  appointment_id?: number | string | null;
  appointmentId?: number | string | null;
  sent_to_billing?: boolean;
  sentToBilling?: boolean;
  items?: BillItem[];
}

const formatStatusLabel = (statusStr: string | undefined): string => {
  if (!statusStr) return 'Pending';
  const s = statusStr.trim().toLowerCase();
  if (s === 'partial' || s === 'partially paid' || s === 'partiallypaid') return 'Partially Paid';
  return statusStr;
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
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'ledger' | 'reports'>('dashboard');

  // Time Filter for Dashboard UI (Daily, Monthly, Yearly)
  const [dashboardTimeFilter, setDashboardTimeFilter] = useState<'daily' | 'monthly' | 'yearly'>('daily');

  // Core States
  const [bills, setBills] = useState<Bill[]>([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [errorBills, setErrorBills] = useState<string | null>(null);

  // Pagination & Filtering States for Ledger
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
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
  const [loadingPatients, setLoadingPatients] = useState(false);

  const accountantPatientOptions = useMemo(() => {
    return patientsList.map((p) => {
      const pName = [p.first_name, p.last_name].filter(Boolean).join(' ').trim() || p.name || `Patient #${p.id}`;
      const code = p.patient_code ?? p.patientCode ?? String(p.id);
      const phone = p.phone || p.phone_number || p.mobile || '';
      return {
        value: String(p.id),
        label: pName,
        subLabel: String(code).startsWith('PAT-') || String(code).startsWith('P-') ? String(code) : `ID: ${code}`,
        details: phone ? `Phone: ${phone}` : undefined,
      };
    });
  }, [patientsList]);

  // Reports States
  const [reportsTab, setReportsTab] = useState<'daily' | 'monthly' | 'yearly' | 'pending' | 'revenue_summary'>('daily');
  const [dailyDate, setDailyDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [monthlyMonth, setMonthlyMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [monthlyYear, setMonthlyYear] = useState<number>(() => new Date().getFullYear());
  const [dailyReport, setDailyReport] = useState<any>(null);
  const [monthlyReport, setMonthlyReport] = useState<any>(null);
  const [yearlyReport, setYearlyReport] = useState<any>(null);
  const [pendingPayments, setPendingPayments] = useState<any[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);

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
  const [newBillAppointmentId, setNewBillAppointmentId] = useState<string>('');
  const [appointmentsList, setAppointmentsList] = useState<any[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);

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
      return new Intl.DateTimeFormat('en-US', {
        dateStyle: 'medium',
      }).format(new Date(dateString));
    } catch {
      return dateString;
    }
  };

  // Fetch Patients List for Create dropdown (filtering only patients with Completed appointments)
  const fetchPatients = async () => {
    setLoadingPatients(true);
    try {
      const [patientsRes, apptsRes] = await Promise.all([
        listPatientsApi({ size: 1000 }),
        listAppointmentsApi({ size: 1000 }),
      ]);

      const patientsData = patientsRes?.data?.items ?? (patientsRes as any)?.items ?? (Array.isArray(patientsRes?.data) ? patientsRes.data : (Array.isArray(patientsRes) ? patientsRes : []));
      const apptsData = apptsRes?.data?.items ?? (apptsRes as any)?.items ?? (Array.isArray(apptsRes?.data) ? apptsRes.data : (Array.isArray(apptsRes) ? apptsRes : []));

      const completedAppts = apptsData.filter(isAppointmentCompleted);

      const completedPatientIds = new Set<string>();
      completedAppts.forEach((app: any) => {
        if (app.patient_id !== undefined && app.patient_id !== null) completedPatientIds.add(String(app.patient_id));
        if (app.patientId !== undefined && app.patientId !== null) completedPatientIds.add(String(app.patientId));
        if (app.patient?.id !== undefined && app.patient?.id !== null) completedPatientIds.add(String(app.patient.id));
        if (app.patient_code) completedPatientIds.add(String(app.patient_code));
        if (app.patientCode) completedPatientIds.add(String(app.patientCode));
        if (app.patient?.patient_code) completedPatientIds.add(String(app.patient.patient_code));
        if (app.patient?.patientCode) completedPatientIds.add(String(app.patient.patientCode));
      });

      const filteredPatients = patientsData.filter((p: any) => {
        const pIdStr = String(p.id ?? '');
        const pCodeStr = String(p.patient_code ?? p.patientCode ?? '');
        return (pIdStr && completedPatientIds.has(pIdStr)) || (pCodeStr && completedPatientIds.has(pCodeStr));
      });

      setPatientsList(filteredPatients);
    } catch (err) {
      console.error('Error fetching patients list:', err);
    } finally {
      setLoadingPatients(false);
    }
  };

  // Fetch Revenue Summary
  const fetchRevenueSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await getRevenueSummaryApi();
      setRevenueSummary(res?.data ?? res);
    } catch (err) {
      console.error('Error fetching revenue summary:', err);
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  // Fetch Bills List
  const fetchBills = useCallback(async () => {
    if (startDate && endDate && startDate > endDate) {
      const validationMsg = 'From Date cannot be greater than To Date.';
      setDateRangeError(validationMsg);
      setErrorBills(validationMsg);
      return;
    }

    setDateRangeError(null);
    setLoadingBills(true);
    setErrorBills(null);
    try {
      const params: any = {
        page,
        size: pageSize,
        sort_by: sortBy,
        sort_order: sortOrder,
      };
      if (statusFilter !== 'All') {
        params.status = statusFilter;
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
        setBills(data.items);
        setTotalBills(data.total ?? data.items.length);
        setTotalPages(data.pages ?? Math.ceil((data.total ?? data.items.length) / pageSize));
      } else if (Array.isArray(data)) {
        setBills(data);
        setTotalBills(data.length);
        setTotalPages(Math.ceil(data.length / pageSize));
      } else {
        setBills([]);
        setTotalBills(0);
        setTotalPages(1);
      }
    } catch (err) {
      setErrorBills(getApiErrorMessage(err));
    } finally {
      setLoadingBills(false);
    }
  }, [page, pageSize, searchQuery, statusFilter, startDate, endDate, dateFilterType, sortBy, sortOrder]);

  // Fetch Selected Bill Detail
  const fetchBillDetail = useCallback(async (billId: string) => {
    setLoadingDetail(true);
    try {
      const localBill = bills.find(b => {
        const bNum = b.bill_number ?? b.billNumber ?? b.bill_id ?? b.billId ?? String(b.id);
        return String(bNum) === String(billId);
      }) || pendingPayments.find(b => {
        const bNum = b.bill_number ?? b.billNumber ?? b.bill_id ?? b.billId ?? String(b.id);
        return String(bNum) === String(billId);
      });

      const internalId = localBill ? localBill.id : billId;

      let res;
      if (String(billId).startsWith('PHR-')) {
        const { getInvoiceByIdApi } = await import('@/api/api');
        res = await getInvoiceByIdApi(internalId);
      } else {
        res = await getBillByIdApi(internalId);
      }

      const fetchedData = res?.data ?? res;
      setSelectedBillDetail(localBill ? { ...localBill, ...fetchedData } : fetchedData);
    } catch (err) {
      showApiError(err, 'Error loading bill details.');
      setSelectedBillId(null);
    } finally {
      setLoadingDetail(false);
    }
  }, [bills, pendingPayments]);

  // Fetch Reports Data based on active filter or tab
  const fetchReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      if (activeTab === 'dashboard') {
        if (dashboardTimeFilter === 'daily') {
          try {
            const dailyRes = await getDailyReportApi({ target_date: dailyDate });
            const data = dailyRes?.data ?? dailyRes;
            const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
            setDailyReport(inner);
          } catch (e) {
            console.warn('Daily report fetch error:', e);
          }
        } else if (dashboardTimeFilter === 'monthly') {
          try {
            const monthlyRes = await getMonthlyReportApi({ month: monthlyMonth, year: monthlyYear });
            const data = monthlyRes?.data ?? monthlyRes;
            const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
            setMonthlyReport(inner);
          } catch (e) {
            console.warn('Monthly report fetch error (falling back to summary):', e);
          }
        } else if (dashboardTimeFilter === 'yearly') {
          try {
            const yearlyRes = await getYearlyReportApi();
            const data = yearlyRes?.data ?? yearlyRes;
            const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
            setYearlyReport(inner);
          } catch (e) {
            console.warn('Yearly report fetch error (falling back to summary):', e);
          }
        }
      } else {
        // Financial Reports Tab
        try {
          const dailyRes = await getDailyReportApi({ target_date: dailyDate });
          const data = dailyRes?.data ?? dailyRes;
          const inner = (data && typeof data === 'object' && 'data' in data && (data as any).data) ? (data as any).data : data;
          setDailyReport(inner);
        } catch (e) {
          console.warn('Daily report fetch error:', e);
        }

        if (reportsTab === 'monthly') {
          try {
            const res = await getMonthlyReportApi({ month: monthlyMonth, year: monthlyYear });
            setMonthlyReport(res?.data ?? res);
          } catch (e) {
            console.warn('Monthly report fetch error:', e);
          }
        } else if (reportsTab === 'yearly') {
          try {
            const res = await getYearlyReportApi();
            setYearlyReport(res?.data ?? res);
          } catch (e) {
            console.warn('Yearly report fetch error:', e);
          }
        } else if (reportsTab === 'pending') {
          try {
            const res = await getPendingPaymentsApi();
            const data = res?.data ?? res;
            if (data && Array.isArray(data.items)) {
              setPendingPayments(data.items);
            } else if (data && Array.isArray(data.bills)) {
              setPendingPayments(data.bills);
            } else if (Array.isArray(data)) {
              setPendingPayments(data);
            } else {
              setPendingPayments([]);
            }
          } catch (e) {
            console.warn('Pending payments fetch error:', e);
          }
        }
      }
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoadingReports(false);
    }
  }, [activeTab, dashboardTimeFilter, reportsTab, dailyDate, monthlyMonth, monthlyYear]);

  // Initial and reactive loads
  useEffect(() => {
    fetchPatients();
  }, []);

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

  // Sync edit modal fields when bill detail is loaded
  useEffect(() => {
    if (selectedBillDetail) {
      setEditDiscount(selectedBillDetail.discount_percent ?? selectedBillDetail.discount_rate ?? selectedBillDetail.discountRate ?? 0);
      setEditNotes(selectedBillDetail.notes ?? '');
      const rawStatus = selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus ?? 'Pending';
      setEditStatus(formatStatusLabel(rawStatus));

      const rawDueDate = selectedBillDetail.due_date ?? selectedBillDetail.dueDate ?? '';
      setEditDueDate(rawDueDate.includes('T') ? rawDueDate.split('T')[0] : rawDueDate);

      const items = selectedBillDetail.items ?? [];
      const gst = selectedBillDetail.gst_rate ?? selectedBillDetail.gstRate ?? (items.length > 0 ? (items[0].gst_rate ?? 18) : 18);
      setEditGstRate(gst);

      setEditItems(items.length > 0 ? items.map((item: any) => ({
        description: item.description || '',
        quantity: item.quantity || 1,
        unit_price: item.unit_price || item.unitPrice || item.rate || 0,
        gst_rate: item.gst_rate || item.gstRate || gst,
        item_type: item.item_type || item.itemType || 'Consultation',
        medicine_id: item.medicine_id
      })) : []);
    }
  }, [selectedBillDetail]);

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

        const params: any = { size: 1000 };
        const numId = Number(newBillPatientId);
        if (!isNaN(numId)) {
          params.patient_id = numId;
        }

        const res = await listAppointmentsApi(params);
        const data = res?.data?.items ?? (res as any)?.items ?? (Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []));

        const completedAppts = data.filter((app: any) => {
          if (!isAppointmentCompleted(app)) return false;

          const appPatientId = String(app.patient_id ?? app.patientId ?? app.patient?.id ?? '').toLowerCase().trim();
          const appPatientCode = String(app.patient_code ?? app.patientCode ?? app.patient?.patient_code ?? app.patient?.patientCode ?? '').toLowerCase().trim();
          const selId = String(selectedPatientObj?.id ?? newBillPatientId).toLowerCase().trim();
          const selCode = String(selectedPatientObj?.patient_code ?? selectedPatientObj?.patientCode ?? '').toLowerCase().trim();

          if (appPatientId || appPatientCode) {
            return (
              (appPatientId && (appPatientId === selId || appPatientId === selCode)) ||
              (appPatientCode && (appPatientCode === selId || appPatientCode === selCode))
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
    if (!newBillPatientId) {
      triggerToast('Please select a patient', 'error');
      return;
    }
    const effectiveDueDate = newBillDueDate || todayDateString;
    if (effectiveDueDate < todayDateString) {
      const msg = 'Due Date cannot be earlier than today.';
      setNewBillDueDateError(msg);
      triggerToast(msg, 'error');
      return;
    }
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

      // Ensure appointment status is synchronized to completed
      if (finalApptId) {
        try {
          const { updateAppointmentApi, checkOutAppointmentApi } = await import('@/api/api');
          await updateAppointmentApi(Number(finalApptId), {
            appointment_status: 'completed',
            status: 'completed',
            visit_status: 'completed',
            AppointmentStatus: 'Completed',
            Status: 'Completed',
          });
          await checkOutAppointmentApi(Number(finalApptId));
        } catch (syncErr) {
          console.warn('Appointment status pre-sync notice:', syncErr);
        }
      }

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

      try {
        await createBillApi(payload);
        triggerToast('Bill generated successfully!', 'success');
        setShowCreateModal(false);
        resetAndRefresh();
      } catch (firstErr: any) {
        const errMsg = getApiErrorMessage(firstErr);

        if ((/completed/i.test(errMsg) || /appointment/i.test(errMsg)) && finalApptId) {
          try {
            const { updateAppointmentApi, checkOutAppointmentApi } = await import('@/api/api');
            await updateAppointmentApi(Number(finalApptId), {
              appointment_status: 'completed',
              status: 'completed',
              visit_status: 'completed',
              AppointmentStatus: 'Completed',
              Status: 'Completed',
            });
            await checkOutAppointmentApi(Number(finalApptId));
          } catch (e) { }

          try {
            await createBillApi(payload);
            triggerToast('Bill generated successfully!', 'success');
            setShowCreateModal(false);
            resetAndRefresh();
            return;
          } catch (retryErr) {
            console.warn('Retry with appointment_id failed, executing fallback payload without appointment_id constraint');
          }

          const fallbackPayload = { ...payload };
          delete fallbackPayload.appointment_id;
          delete fallbackPayload.appointmentId;
          fallbackPayload.appointment_id = null;
          fallbackPayload.appointmentId = null;

          await createBillApi(fallbackPayload);
          triggerToast('Bill generated successfully!', 'success');
          setShowCreateModal(false);
          resetAndRefresh();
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
        status: editStatus,
        dueDate: editDueDate,
        gst_rate: editGstRate,
        gstRate: editGstRate,
        items: items.map((item) => ({
          description: item.description,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          gst_rate: Number(item.gst_rate),
          item_type: item.item_type
        })),
      };

      const internalId = selectedBillDetail!.id;

      if (String(selectedBillId).startsWith('PHR-')) {
        const { updatePharmacyInvoiceApi } = await import('@/api/api');
        const pharmacyPayload = {
          ...payload,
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

      triggerToast('Bill updated successfully!', 'success');
      setShowEditModal(false);

      // Refresh current detail & tables
      fetchBillDetail(selectedBillId);
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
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
    const balance = selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount ?? 0;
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
    const paid = selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0;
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

    setSubmittingDelete(true);
    try {
      const internalId = selectedBillDetail.id;

      if (String(selectedBillId).startsWith('PHR-')) {
        const { deletePharmacyInvoiceApi } = await import('@/api/api');
        await deletePharmacyInvoiceApi(internalId);
      } else {
        await deleteBillApi(internalId);
      }

      triggerToast('Bill deleted successfully', 'success');
      setShowDeleteConfirm(false);
      setSelectedBillId(null);

      // Refresh lists
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      showApiError(err, 'Failed to delete bill.');
    } finally {
      setSubmittingDelete(false);
    }
  };

  // Download Invoice PDF
  const handleDownloadInvoice = async (billId: string) => {
    setDownloadingInvoiceId(billId);
    try {
      const localBill = bills.find(b => {
        const bNum = b.bill_number ?? b.billNumber ?? b.bill_id ?? b.billId ?? String(b.id);
        return String(bNum) === String(billId);
      }) || pendingPayments.find(b => {
        const bNum = b.bill_number ?? b.billNumber ?? b.bill_id ?? b.billId ?? String(b.id);
        return String(bNum) === String(billId);
      });
      const internalId = localBill ? localBill.id : billId;

      let blob;
      if (String(billId).startsWith('PHR-')) {
        const { downloadPharmacyInvoiceApi } = await import('@/api/api');
        const res = await downloadPharmacyInvoiceApi(internalId);
        blob = new Blob([res], { type: 'application/pdf' });
      } else {
        const res = await getInvoicePdfApi(internalId);
        blob = new Blob([res.data], { type: 'application/pdf' });
      }

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Invoice_${billId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      triggerToast('Invoice PDF downloaded', 'success');
    } catch (err) {
      triggerToast('Invoice PDF unavailable or failed to download', 'error');
      console.error(err);
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  // Get Patient details from list
  const getPatientDisplay = (patientIdInput: string | number | undefined) => {
    if (!patientIdInput) return '—';
    const pat = patientsList.find(
      (p) => String(p.id) === String(patientIdInput) || String(p.patient_code) === String(patientIdInput)
    );
    if (!pat) return `Patient ID: ${patientIdInput}`;
    const first = pat.first_name || pat.firstName || '';
    const last = pat.last_name || pat.lastName || '';
    return `${first} ${last}`.trim();
  };

  const visibleBills = useMemo(() => {
    let filtered = bills;

    if (statusFilter !== 'All') {
      filtered = filtered.filter(bill => {
        const status = bill.status ?? bill.payment_status ?? bill.paymentStatus ?? 'Pending';
        const normStatus = formatStatusLabel(status).toLowerCase();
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
      const patientDisplay = getPatientDisplay(bill.patient_id ?? bill.patientId).toLowerCase();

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
    if (s === 'refunded') return 'bg-rose-500/10 border-rose-500/20 text-rose-400';
    if (s === 'cancelled') return 'bg-slate-500/10 border-slate-500/20 text-slate-400';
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
    <ResponsiveLayout className="space-y-6 text-left relative min-h-screen pb-12 text-slate-800" fullWidth padding="none" noOverflow>

      {/* Title & Top Navigation */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
        <PageHeader
          title="Billing & Payment Ledger"
          subtitle="Enterprise invoice management, payment collections, refund processing, and financial reporting."
        />
        <div className="flex flex-wrap gap-3 w-full md:w-auto items-center">
          <RefreshButton
            onRefresh={async () => {
              await Promise.all([
                fetchRevenueSummary(),
                fetchBills(),
                fetchReports(),
              ]);
              triggerToast('Data refreshed from APIs', 'success');
            }}
            loading={loadingBills || loadingSummary || loadingReports}
          />
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex-1 md:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
          >
            <Plus size={15} />
            Generate Bill
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border border-slate-200 p-1 rounded-xl bg-slate-100 w-full md:w-fit gap-1">
        {(['dashboard', 'ledger', 'reports'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 md:flex-initial px-6 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${activeTab === tab
              ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/50'
              : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
              }`}
          >
            {tab === 'ledger' ? 'Invoices Ledger' : tab === 'reports' ? 'Financial Reports' : 'Dashboard'}
          </button>
        ))}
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                  <Calendar size={18} />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Dashboard Report Period</h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Financial collection and revenue breakdown
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {dashboardTimeFilter === 'daily' && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Date</span>
                    <input
                      type="date"
                      value={dailyDate}
                      onChange={(e) => setDailyDate(e.target.value)}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium"
                    />
                  </div>
                )}
                {dashboardTimeFilter === 'monthly' && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Month & Year</span>
                    <select
                      value={monthlyMonth}
                      onChange={(e) => setMonthlyMonth(Number(e.target.value))}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                    >
                      {MONTHS_LIST.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <select
                      value={monthlyYear}
                      onChange={(e) => setMonthlyYear(Number(e.target.value))}
                      className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                    >
                      {YEARS_LIST.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
                  {(['daily', 'monthly', 'yearly'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setDashboardTimeFilter(filter)}
                      className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${dashboardTimeFilter === filter
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                        }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Dashboard Stat Cards */}
            {loadingSummary || loadingReports ? (
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-5">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-28 rounded-2xl border bg-slate-50 border-slate-200 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">

                {/* Total Revenue / Billed */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {dashboardTimeFilter === 'daily' ? "Today's Revenue" : `${dashboardTimeFilter} Revenue`}
                    </p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {dashboardTimeFilter === 'daily'
                        ? (() => {
                          const todayYmd = dailyDate || new Date().toISOString().split('T')[0];
                          const todayBills = bills.filter((b: any) => {
                            const cYmd = (b.created_at || b.createdAt || '').split('T')[0];
                            const uYmd = (b.updated_at || b.updatedAt || '').split('T')[0];
                            const dYmd = (b.due_date || b.dueDate || b.bill_date || b.billDate || '').split('T')[0];
                            return cYmd === todayYmd || uYmd === todayYmd || dYmd === todayYmd;
                          });
                          const todayGeneratedSum = todayBills.reduce((sum: number, b: any) => {
                            return sum + Number(b.total_amount || b.totalAmount || b.consultation_fee || b.consultationFee || 0);
                          }, 0);
                          return formatCurrency(todayGeneratedSum);
                        })()
                        : dashboardTimeFilter === 'monthly'
                          ? formatCurrency(monthlyReport?.total_billed ?? monthlyReport?.totalBilled ?? 0)
                          : formatCurrency(yearlyReport?.total_billed ?? yearlyReport?.totalBilled ?? 0)}
                    </h3>
                    <span className="text-[9px] text-emerald-600 font-medium flex items-center gap-0.5">
                      <TrendingUp size={10} /> Active ledger
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
                    <Coins size={20} />
                  </div>
                </div>

                {/* Total Paid / Collected */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Paid</p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {dashboardTimeFilter === 'daily'
                        ? formatCurrency(dailyReport?.total_collected ?? dailyReport?.totalCollected ?? dailyReport?.today_revenue ?? dailyReport?.todayRevenue ?? 0)
                        : dashboardTimeFilter === 'monthly'
                          ? formatCurrency(monthlyReport?.total_collected ?? monthlyReport?.totalCollected ?? revenueSummary?.total_paid)
                          : formatCurrency(yearlyReport?.total_collected ?? yearlyReport?.totalCollected ?? revenueSummary?.total_paid)}
                    </h3>
                    <span className="text-[9px] text-emerald-600 font-medium flex items-center gap-0.5">
                      <Check size={10} /> Cleared funds
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
                    <CreditCard size={20} />
                  </div>
                </div>

                {/* Total Pending */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Pending</p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {dashboardTimeFilter === 'monthly'
                        ? formatCurrency(monthlyReport?.total_pending ?? monthlyReport?.totalPending ?? monthlyReport?.pending_amount ?? monthlyReport?.pendingAmount ?? revenueSummary?.total_pending)
                        : dashboardTimeFilter === 'yearly'
                          ? formatCurrency(yearlyReport?.total_pending ?? yearlyReport?.totalPending ?? yearlyReport?.pending_amount ?? yearlyReport?.pendingAmount ?? revenueSummary?.total_pending)
                          : formatCurrency(revenueSummary?.total_pending ?? revenueSummary?.totalPending)}
                    </h3>
                    <span className="text-[9px] text-amber-600 font-medium flex items-center gap-0.5">
                      <Clock size={10} /> In arrears
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
                    <Wallet size={20} />
                  </div>
                </div>

                {/* Invoices Count */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Invoices Count</p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {dashboardTimeFilter === 'daily'
                        ? (dailyReport?.payment_count ?? dailyReport?.paymentCount ?? 0)
                        : dashboardTimeFilter === 'monthly'
                          ? (monthlyReport?.bill_count ?? monthlyReport?.billCount ?? monthlyReport?.total_invoices ?? monthlyReport?.totalInvoices ?? revenueSummary?.pending_bills ?? 0)
                          : (yearlyReport?.bill_count ?? yearlyReport?.billCount ?? yearlyReport?.total_invoices ?? yearlyReport?.totalInvoices ?? revenueSummary?.pending_bills ?? 0)}
                    </h3>
                    <span className="text-[9px] text-slate-500 font-medium">Receipts / Bills count</span>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-50 text-purple-600">
                    <FileText size={20} />
                  </div>
                </div>

                {/* Payment Count */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Payment Count</p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {dashboardTimeFilter === 'daily'
                        ? (dailyReport?.payment_count ?? dailyReport?.paymentCount ?? 0)
                        : dashboardTimeFilter === 'monthly'
                          ? (monthlyReport?.payment_count ?? monthlyReport?.paymentCount ?? 0)
                          : (yearlyReport?.payment_count ?? yearlyReport?.paymentCount ?? 0)}
                    </h3>
                    <span className="text-[9px] text-cyan-600 font-medium flex items-center gap-0.5">
                      <Check size={10} /> Recorded payments
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-cyan-50 text-cyan-600">
                    <Receipt size={20} />
                  </div>
                </div>

                {/* Overdue / Refunds */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {dashboardTimeFilter === 'daily' ? 'Refunds' : 'Refunds / Overdue'}
                    </p>
                    <h3 className="text-xl font-bold tracking-tight text-rose-600">
                      {dashboardTimeFilter === 'monthly'
                        ? formatCurrency(monthlyReport?.total_refunded ?? monthlyReport?.totalRefunded ?? monthlyReport?.refunded_amount ?? monthlyReport?.refundedAmount ?? 0)
                        : dashboardTimeFilter === 'yearly'
                          ? formatCurrency(yearlyReport?.total_refunded ?? yearlyReport?.totalRefunded ?? yearlyReport?.refunded_amount ?? yearlyReport?.refundedAmount ?? 0)
                          : formatCurrency(Math.abs(dailyReport?.by_method?.refund ?? dailyReport?.byMethod?.refund ?? 0))}
                    </h3>
                    <span className="text-[9px] text-rose-600 font-medium flex items-center gap-0.5">
                      <AlertCircle size={10} /> Processed
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 text-rose-600">
                    <AlertCircle size={20} />
                  </div>
                </div>

              </div>
            )}

            {/* Dashboard Recents */}
            <div className="w-full">

              {/* Recent Bills & Collections */}
              <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex flex-col">
                <div className="mb-4 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900">Recent Ledger Invoices</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Quick lookup of latest bills.</p>
                  </div>
                  <button
                    onClick={() => setActiveTab('ledger')}
                    className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-0.5 cursor-pointer"
                  >
                    View All <ArrowRight size={10} />
                  </button>
                </div>

                <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[260px] pr-1">
                  {loadingBills ? (
                    Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-14 rounded-xl bg-slate-50/50 border border-slate-100 animate-pulse" />
                    ))
                  ) : bills.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center py-12 text-slate-500 text-xs italic">
                      No invoices on record.
                    </div>
                  ) : (
                    bills.slice(0, 5).map((bill) => {
                      const billNum = bill.bill_number ?? bill.billNumber ?? bill.bill_id ?? bill.billId ?? String(bill.id);
                      const status = bill.status ?? bill.payment_status ?? bill.paymentStatus ?? 'Pending';
                      const totalAmt = bill.total_amount ?? bill.totalAmount ?? 0;
                      return (
                        <div
                          key={billNum}
                          onClick={() => {
                            setSelectedBillId(billNum);
                          }}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-slate-200 hover:bg-slate-100/50 transition-all flex items-center justify-between cursor-pointer"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-indigo-600">{billNum}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border ${getStatusBadgeStyle(status)}`}>
                                {formatStatusLabel(status)}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 font-medium truncate max-w-[140px]">
                              {getPatientDisplay(bill.patient_id)}
                            </p>
                          </div>
                          <div className="text-right space-y-1">
                            <span className="text-xs font-bold text-slate-900 block">{formatCurrency(totalAmt)}</span>
                            <span className="text-[8px] text-slate-500 block font-mono">{formatDate(bill.created_at ?? bill.createdAt)}</span>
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
            <div className="p-4 pr-6 md:pr-10 rounded-xl border bg-white border-slate-200 shadow-sm flex flex-wrap gap-3 md:gap-4 items-start md:items-center">

              {/* Search */}
              <div className="relative flex-1 min-w-[240px]">
                <Search size={14} className="absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by bill number or patient..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-9 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-medium"
                />
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setPage(1);
                    }}
                    className="absolute right-2.5 top-2.5 p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all cursor-pointer"
                    aria-label="Clear search"
                    title="Clear search"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</span>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  <option value="All">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Partially Paid">Partially Paid</option>
                  <option value="Paid">Paid</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Refunded">Refunded</option>
                </select>
              </div>

              {/* Date Filters */}
              <div className="flex flex-col gap-1.5 min-w-[300px] md:mr-6">
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Filter By</span>
                  <select
                    value={dateFilterType}
                    onChange={(e) => {
                      setDateFilterType(e.target.value as 'created_at' | 'due_date');
                      setPage(1);
                    }}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-semibold"
                  >
                    <option value="created_at">Created Date</option>
                    <option value="due_date">Due Date</option>
                  </select>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-2">Date Range</span>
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
                    className="w-[140px] bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                  <span className="text-slate-500 text-xs">to</span>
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
                    className="w-[140px] bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
                {dateRangeError && (
                  <p className="w-full text-[11px] font-semibold text-rose-600">{dateRangeError}</p>
                )}
              </div>

              {/* Clear button */}
              {(searchQuery || statusFilter !== 'All' || startDate || endDate || dateFilterType !== 'created_at') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('All');
                    setStartDate('');
                    setEndDate('');
                    setDateFilterType('created_at');
                    setDateRangeError(null);
                    setPage(1);
                  }}
                  className="text-xs text-rose-600 hover:text-rose-700 font-bold transition-all ml-auto flex items-center gap-1 cursor-pointer"
                >
                  <X size={12} /> Clear Filters
                </button>
              )}
            </div>

            {/* Invoices List Table */}
            <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm">

              {loadingBills ? (
                <div className="space-y-3 py-6">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-12 rounded-xl bg-slate-50 border border-slate-200 animate-pulse" />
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
                <div className="py-20 flex flex-col items-center justify-center space-y-3 text-slate-500">
                  <Wallet size={40} className="stroke-1" />
                  <p className="text-xs italic">No invoice records match the current filters.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead>
                        <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-400 font-bold">
                          <th className="py-3.5 px-3">SR. NO.</th>
                          <th className="py-3.5 px-3">Bill Number</th>
                          <th className="py-3.5 px-3">Patient</th>
                          <th className="py-3.5 px-3">Total Amount</th>
                          <th className="py-3.5 px-3">Paid Amount</th>
                          <th className="py-3.5 px-3">Balance Amount</th>
                          <th className="py-3.5 px-3">Status</th>
                          <th className="py-3.5 px-3">Due Date</th>
                          <th className="py-3.5 px-3">Created Date</th>
                          <th className="py-3.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {visibleBills.map((bill, index) => {
                          const srNo = (page - 1) * pageSize + index + 1;
                          const billIdStr = String(bill.id);
                          const billNum = bill.bill_number ?? bill.billNumber ?? bill.bill_id ?? bill.billId ?? billIdStr;
                          const patId = bill.patient_id ?? bill.patientId;
                          const total = bill.total_amount ?? bill.totalAmount ?? 0;
                          const paid = bill.paid_amount ?? bill.paidAmount ?? 0;
                          const balance = bill.balance_amount ?? bill.balanceAmount ?? 0;
                          const status = bill.status ?? bill.payment_status ?? bill.paymentStatus ?? 'Pending';
                          const dueDate = bill.due_date ?? bill.dueDate;
                          const createdAt = bill.created_at ?? bill.createdAt;

                          return (
                            <tr key={billNum} className="hover:bg-slate-50/50 transition-colors group">
                              <td className="py-4 px-3 font-mono font-semibold text-slate-500">
                                {srNo}
                              </td>
                              <td className="py-4 px-3 font-mono font-bold text-indigo-600">
                                {billNum}
                              </td>
                              <td className="py-4 px-3">
                                <div className="font-bold text-slate-900">{getPatientDisplay(patId)}</div>
                              </td>
                              <td className="py-4 px-3 font-mono font-semibold text-slate-900">
                                {formatCurrency(total)}
                              </td>
                              <td className="py-4 px-3 font-mono text-emerald-600">
                                {formatCurrency(paid)}
                              </td>
                              <td className="py-4 px-3 font-mono text-amber-600">
                                {formatCurrency(balance)}
                              </td>
                              <td className="py-4 px-3">
                                <div className="flex flex-col gap-1 items-start">
                                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border ${getStatusBadgeStyle(status)}`}>
                                    {formatStatusLabel(status)}
                                  </span>
                                  {Boolean(
                                    bill.sent_to_billing ??
                                    bill.sentToBilling ??
                                    String(bill.notes || '').includes('Sent to Billing Department by Reception')
                                  ) && (
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-50 text-sky-600 border border-sky-100 text-[8px] font-bold uppercase tracking-wider">
                                        From Reception
                                      </span>
                                    )}
                                </div>
                              </td>
                              <td className="py-4 px-3 font-mono text-slate-500">{formatDate(dueDate)}</td>
                              <td className="py-4 px-3 font-mono text-slate-500">{formatDate(createdAt)}</td>
                              <td className="py-4 px-3 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <ViewActionButton
                                    onClick={() => setSelectedBillId(billNum)}
                                    title="View Bill Details"
                                    size={13}
                                  />
                                  <button
                                    onClick={() => {
                                      setSelectedBillId(billNum);
                                      setShowEditModal(true);
                                    }}
                                    className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 border border-amber-500/10 transition-all cursor-pointer"
                                    title="Edit Bill"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDownloadInvoice(billNum)}
                                    disabled={downloadingInvoiceId === billNum}
                                    className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 border border-emerald-500/10 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                    title="Download Invoice PDF"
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
                                    title="Delete Bill"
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
                    className="border-slate-100"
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
            <div className="flex border-b border-slate-200 pb-2 gap-4">
              {[
                { id: 'daily', label: 'Daily Collection' },
                { id: 'monthly', label: 'Monthly Revenue' },
                { id: 'yearly', label: 'Yearly Revenue' },
                { id: 'pending', label: 'Pending Payments' },
                { id: 'revenue_summary', label: 'Revenue Summary' },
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
                  className={`py-2 text-xs font-bold transition-all relative cursor-pointer ${reportsTab === subTab.id ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-900'
                    }`}
                >
                  {subTab.label}
                  {reportsTab === subTab.id && (
                    <motion.div
                      layoutId="subTabLine"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"
                    />
                  )}
                </button>
              ))}
            </div>

            {/* Sub Tab Content */}
            <div className="p-6 rounded-2xl border bg-white border-slate-200 shadow-sm min-h-[300px] flex flex-col justify-start">

              {loadingReports ? (
                <div className="flex-1 flex flex-col items-center justify-center space-y-3 py-16">
                  <Loader2 className="animate-spin text-indigo-500" size={32} />
                  <p className="text-xs text-slate-500">Generating live report from API...</p>
                </div>
              ) : (
                <>
                  {/* DAILY COLLECTION */}
                  {reportsTab === 'daily' && (
                    <div className="space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900">Daily Collections Summary</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5">Summary of receipts sorted by transaction method.</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Target Date</span>
                          <input
                            type="date"
                            value={dailyDate}
                            onChange={(e) => setDailyDate(e.target.value)}
                            className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                        {/* Summary Metrics */}
                        <div className="grid grid-cols-2 gap-4">
                          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                            <span className="text-[9px] font-bold text-slate-500 uppercase">Total Collected</span>
                            <h3 className="text-xl font-bold text-slate-900">
                              {formatCurrency(dailyReport?.total_collected ?? dailyReport?.totalCollected ?? 0)}
                            </h3>
                          </div>
                          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                            <span className="text-[9px] font-bold text-slate-500 uppercase">Receipts Count</span>
                            <h3 className="text-xl font-bold text-indigo-600">
                              {dailyReport?.payment_count ?? dailyReport?.paymentCount ?? 0}
                            </h3>
                          </div>
                          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1 col-span-2">
                            <span className="text-[9px] font-bold text-slate-500 uppercase">Refunds Issued</span>
                            <h3 className="text-xl font-bold text-rose-600">
                              {formatCurrency(Math.abs(dailyReport?.by_method?.refund ?? dailyReport?.byMethod?.refund ?? dailyReport?.refund ?? 0))}
                            </h3>
                          </div>
                        </div>

                        {/* Breakdown */}
                        <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/60 space-y-3">
                          <h5 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Method Share</h5>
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
                                    <span className="text-slate-600 font-bold">{method}</span>
                                    <span className="text-slate-900 font-mono">
                                      {isRefund && amt < 0 ? '-' : ''}{formatCurrency(displayAmt)} ({pct}%)
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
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
                          <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900">Monthly Billing & Performance</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5">Performance tracking for selected month.</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Month & Year</span>
                          <select
                            value={monthlyMonth}
                            onChange={(e) => setMonthlyMonth(Number(e.target.value))}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                          >
                            {MONTHS_LIST.map((m) => (
                              <option key={m.value} value={m.value}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                          <select
                            value={monthlyYear}
                            onChange={(e) => setMonthlyYear(Number(e.target.value))}
                            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-medium cursor-pointer"
                          >
                            {YEARS_LIST.map((y) => (
                              <option key={y} value={y}>
                                {y}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Total Billed</span>
                          <p className="text-lg font-bold text-slate-900">
                            {formatCurrency(monthlyReport?.total_billed ?? monthlyReport?.totalBilled ?? 0)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Total Collected</span>
                          <p className="text-lg font-bold text-emerald-600">
                            {formatCurrency(monthlyReport?.total_collected ?? monthlyReport?.totalCollected ?? 0)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Pending Amount</span>
                          <p className="text-lg font-bold text-amber-600">
                            {formatCurrency(monthlyReport?.pending_amount ?? monthlyReport?.pendingAmount ?? monthlyReport?.total_pending ?? monthlyReport?.totalPending ?? 0)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Refunds Issued</span>
                          <p className="text-lg font-bold text-rose-600">
                            {formatCurrency(monthlyReport?.refunded_amount ?? monthlyReport?.refundedAmount ?? monthlyReport?.total_refunded ?? monthlyReport?.totalRefunded ?? 0)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Invoices Created</span>
                          <p className="text-lg font-bold text-indigo-600">
                            {monthlyReport?.bill_count ?? monthlyReport?.billCount ?? 0}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Payment Count</span>
                          <p className="text-lg font-bold text-indigo-600">
                            {monthlyReport?.payment_count ?? monthlyReport?.paymentCount ?? 0}
                          </p>
                        </div>
                      </div>

                      {/* Collection Performance Meter */}
                      <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/60 space-y-2.5">
                        {(() => {
                          const billed = Number(monthlyReport?.total_billed ?? monthlyReport?.totalBilled ?? 0);
                          const collected = Number(monthlyReport?.total_collected ?? monthlyReport?.totalCollected ?? 0);
                          const rate = billed > 0 ? Math.min(100, Math.round((collected / billed) * 100)) : 0;
                          return (
                            <>
                              <div className="flex justify-between items-center text-xs font-bold">
                                <span className="text-slate-500 uppercase tracking-widest text-[9px]">Collection Efficiency Rate</span>
                                <span className="text-indigo-600 font-mono text-sm">{rate}%</span>
                              </div>
                              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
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
                      <div>
                        <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900">Yearly Financial Summary</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">Annual corporate revenue aggregates.</p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Total Billed</span>
                          <p className="text-lg font-bold text-slate-900">
                            {formatCurrency(yearlyReport?.total_billed ?? yearlyReport?.totalBilled ?? 0)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Total Collected</span>
                          <p className="text-lg font-bold text-emerald-600">
                            {formatCurrency(yearlyReport?.total_collected ?? yearlyReport?.totalCollected ?? 0)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Pending Amount</span>
                          <p className="text-lg font-bold text-amber-600">
                            {formatCurrency(yearlyReport?.pending_amount ?? yearlyReport?.pendingAmount ?? yearlyReport?.total_pending ?? yearlyReport?.totalPending ?? 0)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Refunds Issued</span>
                          <p className="text-lg font-bold text-rose-600">
                            {formatCurrency(yearlyReport?.refunded_amount ?? yearlyReport?.refundedAmount ?? yearlyReport?.total_refunded ?? yearlyReport?.totalRefunded ?? 0)}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Invoices Created</span>
                          <p className="text-lg font-bold text-indigo-600">
                            {yearlyReport?.bill_count ?? yearlyReport?.billCount ?? 0}
                          </p>
                        </div>
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                          <span className="text-[9px] font-bold text-slate-500 uppercase">Payment Count</span>
                          <p className="text-lg font-bold text-indigo-600">
                            {yearlyReport?.payment_count ?? yearlyReport?.paymentCount ?? 0}
                          </p>
                        </div>
                      </div>

                      {/* Collection Performance Meter */}
                      <div className="p-5 rounded-xl bg-slate-50 border border-slate-200/60 space-y-2.5">
                        {(() => {
                          const billed = Number(yearlyReport?.total_billed ?? yearlyReport?.totalBilled ?? 0);
                          const collected = Number(yearlyReport?.total_collected ?? yearlyReport?.totalCollected ?? 0);
                          const rate = billed > 0 ? Math.min(100, Math.round((collected / billed) * 100)) : 0;
                          return (
                            <>
                              <div className="flex justify-between items-center text-xs font-bold">
                                <span className="text-slate-500 uppercase tracking-widest text-[9px]">Collection Efficiency Rate</span>
                                <span className="text-indigo-600 font-mono text-sm">{rate}%</span>
                              </div>
                              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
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
                        <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900">Pending Collections Ledger</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">Active outstanding patient balances requiring immediate collection.</p>
                      </div>

                      {(!Array.isArray(pendingPayments) || pendingPayments.length === 0) ? (
                        <div className="py-12 flex flex-col items-center justify-center text-slate-500 text-xs italic">
                          No pending collections on file.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs text-slate-700">
                            <thead>
                              <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-400 font-bold">
                                <th className="py-3 px-3">Bill Number</th>
                                <th className="py-3 px-3">Patient</th>
                                <th className="py-3 px-3">Due Date</th>
                                <th className="py-3 px-3">Balance Amount</th>
                                <th className="py-3 px-3">Status</th>
                                <th className="py-3 px-3 text-right">Quick Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {Array.isArray(pendingPayments) && pendingPayments.map((item, idx) => {
                                const billNum = item.bill_number ?? item.billNumber ?? item.bill_id ?? item.billId ?? '—';
                                const balance = item.balance_amount ?? item.balanceAmount ?? 0;
                                const status = item.status ?? item.payment_status ?? item.paymentStatus ?? 'Pending';

                                return (
                                  <tr key={idx} className="hover:bg-slate-50/50">
                                    <td className="py-3 px-3 font-mono font-bold text-indigo-600">{billNum}</td>
                                    <td className="py-3 px-3 font-semibold text-slate-900">{getPatientDisplay(item.patient_id ?? item.patientId)}</td>
                                    <td className="py-3 px-3 font-mono text-slate-500">{formatDate(item.due_date ?? item.dueDate)}</td>
                                    <td className="py-3 px-3 font-mono text-amber-600 font-semibold">{formatCurrency(balance)}</td>
                                    <td className="py-3 px-3">
                                      <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border ${getStatusBadgeStyle(status)}`}>
                                        {formatStatusLabel(status)}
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
                                        Collect Payment
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* REVENUE SUMMARY */}
                  {reportsTab === 'revenue_summary' && (
                    <div className="space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900">Revenue Summary</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5">Comprehensive real-time revenue metrics from backend API.</p>
                        </div>
                        <button
                          onClick={fetchRevenueSummary}
                          disabled={loadingSummary}
                          className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw size={12} className={loadingSummary ? 'animate-spin' : ''} /> Refresh
                        </button>
                      </div>

                      {loadingSummary ? (
                        <div className="flex flex-col items-center justify-center space-y-3 py-16">
                          <Loader2 className="animate-spin text-indigo-600" size={32} />
                          <p className="text-xs text-slate-500 font-medium">Fetching live revenue summary data...</p>
                        </div>
                      ) : !revenueSummary || Object.keys(revenueSummary).length === 0 ? (
                        <div className="py-16 flex flex-col items-center justify-center text-slate-500 text-xs italic">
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

                                const valColor = isRose
                                  ? 'text-rose-600'
                                  : isAmber
                                    ? 'text-amber-600'
                                    : isEmerald
                                      ? 'text-emerald-600'
                                      : 'text-indigo-600';

                                const iconBg = isRose
                                  ? 'bg-rose-50 text-rose-600'
                                  : isAmber
                                    ? 'bg-amber-50 text-amber-600'
                                    : isEmerald
                                      ? 'bg-emerald-50 text-emerald-600'
                                      : 'bg-indigo-50 text-indigo-600';

                                return (
                                  <div key={key} className="p-4 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5 flex flex-col justify-between">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{formattedLabel}</span>
                                      <div className={`p-1.5 rounded-lg ${iconBg}`}>
                                        {isCurr ? <Coins size={14} /> : <FileText size={14} />}
                                      </div>
                                    </div>
                                    <h3 className={`text-xl font-bold tracking-tight ${valColor}`}>{displayVal}</h3>
                                  </div>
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
                                  <div key={key} className="p-5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-3">
                                    <h5 className="font-bold text-xs uppercase tracking-wider text-slate-900">{formattedLabel}</h5>
                                    <div className="overflow-x-auto">
                                      <table className="w-full text-left text-xs text-slate-700">
                                        <thead>
                                          <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-400 font-bold">
                                            {Object.keys(val[0]).map((col) => (
                                              <th key={col} className="py-2 px-3">
                                                {col.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                                              </th>
                                            ))}
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                          {val.map((item, idx) => (
                                            <tr key={idx} className="hover:bg-white transition-colors">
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
                                <div key={key} className="p-5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-3">
                                  <h5 className="font-bold text-xs uppercase tracking-wider text-slate-900">{formattedLabel}</h5>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                    {Object.entries(val).map(([k, v]: [string, any]) => (
                                      <div key={k} className="p-3 rounded-lg bg-white border border-slate-200/60 flex justify-between items-center">
                                        <span className="text-xs text-slate-600 font-medium capitalize">{k.replace(/_/g, ' ')}</span>
                                        <span className="text-xs font-bold font-mono text-slate-900">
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
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Invoice Ledger</span>
                <h3 className="font-extrabold text-lg text-slate-900 font-mono mt-1">
                  {selectedBillDetail?.bill_number ?? selectedBillDetail?.billNumber ?? selectedBillDetail?.bill_id ?? selectedBillDetail?.billId ?? 'Loading...'}
                </h3>
              </div>
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody>
            {loadingDetail ? (
              <div className="space-y-6 py-12 flex flex-col items-center justify-center">
                <Loader2 className="animate-spin text-indigo-500" size={32} />
                <p className="text-xs text-slate-500">Retrieving invoice ledger...</p>
              </div>
            ) : selectedBillDetail ? (
              <DetailViewBody showClose={false}>
                <DetailViewGrid>
                  <DetailViewField
                    label="Bill Status"
                    value={formatStatusLabel(selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus ?? 'Pending')}
                    variant="badge"
                    badgeActive={(selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus) === 'Paid'}
                  />
                  <DetailViewField
                    label="Patient"
                    value={getPatientDisplay(selectedBillDetail.patient_id ?? selectedBillDetail.patientId)}
                  />
                  <DetailViewField
                    label="Patient ID"
                    value={selectedBillDetail.patient_id ?? selectedBillDetail.patientId}
                    variant="highlight"
                  />
                  <DetailViewField
                    label="Due Date"
                    value={formatDate(selectedBillDetail.due_date ?? selectedBillDetail.dueDate)}
                    variant="mono"
                  />
                  <DetailViewField
                    label="Created"
                    value={formatDate(selectedBillDetail.created_at ?? selectedBillDetail.createdAt)}
                    variant="mono"
                  />
                  {(selectedBillDetail.appointment_id || selectedBillDetail.appointmentId) && (
                    <DetailViewField
                      label="Appointment"
                      value={`#${selectedBillDetail.appointment_id ?? selectedBillDetail.appointmentId}`}
                      variant="highlight"
                      fullWidth
                    />
                  )}
                </DetailViewGrid>

                {/* Items table */}
                <div className="space-y-2">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Billing Items</h4>
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100/50 border-b border-slate-200 text-[9px] uppercase text-slate-500 font-bold">
                        <tr>
                          <th className="py-2.5 px-3">Description</th>
                          <th className="py-2.5 px-2 text-center">Qty</th>
                          <th className="py-2.5 px-2 text-right">Price</th>
                          <th className="py-2.5 px-2 text-right">GST</th>
                          <th className="py-2.5 px-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-medium text-slate-700">
                        {(selectedBillDetail.items && selectedBillDetail.items.length > 0) ? (
                          selectedBillDetail.items.map((item, idx) => {
                            const qty = item.quantity ?? 1;
                            const price = item.unit_price ?? 0;
                            const gst = item.gst_rate ?? 0;
                            const sub = qty * price;
                            const tax = sub * (gst / 100);
                            const tot = sub + tax;

                            return (
                              <tr key={idx}>
                                <td className="py-2.5 px-3 text-slate-900">
                                  <p className="truncate max-w-[150px]">{item.description}</p>
                                  <span className="text-[8px] text-slate-500 uppercase">{item.item_type}</span>
                                </td>
                                <td className="py-2.5 px-2 text-center text-slate-500 font-mono">{qty}</td>
                                <td className="py-2.5 px-2 text-right text-slate-500 font-mono">{formatCurrency(price)}</td>
                                <td className="py-2.5 px-2 text-right text-slate-500 font-mono">{gst}%</td>
                                <td className="py-2.5 px-3 text-right text-slate-900 font-mono">{formatCurrency(tot)}</td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-500 italic">No bill items listed</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Financial Summary */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 font-semibold text-xs text-slate-600">
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Financial Summary</h4>

                  {(() => {
                    const total = selectedBillDetail.total_amount ?? selectedBillDetail.totalAmount ?? 0;
                    const discountRate = selectedBillDetail.discount_percent ?? selectedBillDetail.discount_rate ?? selectedBillDetail.discountRate ?? 0;
                    const paid = selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0;
                    const balance = selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount ?? 0;

                    const items = selectedBillDetail.items ?? [];
                    const gstRate = selectedBillDetail.gst_rate ?? selectedBillDetail.gstRate ?? (items.length > 0 ? (items[0].gst_rate ?? 18) : 18);

                    const estSubtotal = items.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unit_price)), 0);
                    const estDiscount = selectedBillDetail.discount_amount ?? selectedBillDetail.discountAmount ?? (estSubtotal * (Number(discountRate) / 100));
                    const estGST = items.reduce((sum, item) => {
                      const itemSub = Number(item.quantity) * Number(item.unit_price);
                      return sum + (itemSub * (Number(item.gst_rate) / 100));
                    }, 0);

                    return (
                      <>
                        <div className="flex justify-between text-slate-600">
                          <span>Subtotal</span>
                          <span className="text-slate-900 font-mono">{formatCurrency(estSubtotal > 0 ? estSubtotal : total / (1 + gstRate / 100))}</span>
                        </div>
                        <div className="flex justify-between text-rose-600">
                          <span>Discount ({discountRate}%)</span>
                          <span className="font-mono">-{formatCurrency(estDiscount > 0 ? estDiscount : 0)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600">
                          <span>GST ({gstRate}%)</span>
                          <span className="text-slate-900 font-mono">+{formatCurrency(estGST > 0 ? estGST : total - (total / (1 + gstRate / 100)))}</span>
                        </div>
                        <div className="border-t border-slate-200 pt-2.5 flex justify-between text-slate-900 font-bold text-sm">
                          <span>Grand Total</span>
                          <span className="font-mono text-indigo-600">{formatCurrency(total)}</span>
                        </div>
                        <div className="border-t border-slate-200 pt-2.5 flex justify-between text-emerald-600 font-bold">
                          <span>Paid Amount</span>
                          <span className="font-mono">{formatCurrency(paid)}</span>
                        </div>
                        <div className="flex justify-between text-amber-600 font-bold">
                          <span>Balance Amount</span>
                          <span className="font-mono">{formatCurrency(balance)}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* Notes & Insurance */}
                {selectedBillDetail.notes && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-slate-400">Ledger Remarks</span>
                    <p className="text-xs text-slate-600 italic">"<ExpandableText text={selectedBillDetail.notes} maxLength={100} />"</p>
                  </div>
                )}
                {selectedBillDetail.insurance && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                    <span className="text-[9px] uppercase font-bold text-slate-400">Insurance Link</span>
                    <span className="font-bold text-indigo-600">{selectedBillDetail.insurance}</span>
                  </div>
                )}

              </DetailViewBody>
            ) : (
              <div className="py-12 text-center text-slate-500 text-xs italic">Failed to retrieve ledger data.</div>
            )}

            {/* Actions Footer */}
            {selectedBillDetail && (
              <div className="pt-5 mt-6 grid grid-cols-2 gap-3.5">
                <button
                  onClick={() => setShowPaymentModal(true)}
                  disabled={Number(selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount ?? 0) <= 0}
                  className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <CreditCard size={14} /> Collect Payment
                </button>

                <button
                  onClick={() => setShowRefundModal(true)}
                  disabled={Number(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount ?? 0) <= 0}
                  className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Clock size={14} /> Process Refund
                </button>
                <button
                  onClick={() => setShowEditModal(true)}
                  className="py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Edit2 size={14} /> Modify Invoice
                </button>
                <button
                  onClick={() => handleDownloadInvoice(selectedBillId!)}
                  disabled={downloadingInvoiceId === selectedBillId}
                  className="py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {downloadingInvoiceId === selectedBillId ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  Get PDF Copy
                </button>
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="col-span-2 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 size={14} /> Void Invoice (Delete)
                </button>
              </div>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* CREATE BILL SHEET */}
      <Sheet open={showCreateModal} onOpenChange={(open) => { if (!open) { setShowCreateModal(false); setNewBillDueDateError(null); } }}>
        <SheetContent className="sm:max-w-xl md:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Generate Patient Bill</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>

            <form onSubmit={handleCreateBill} className="space-y-4">

              {/* Select Patient & Meta */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Patient Selection *</label>
                  <SearchableSelect
                    options={accountantPatientOptions}
                    value={newBillPatientId}
                    onChange={(val) => setNewBillPatientId(val)}
                    placeholder={loadingPatients ? "Loading patients..." : "Choose patient..."}
                    searchPlaceholder="Search patient by name, ID or phone..."
                    emptyText="No matching patients found"
                    disabled={loadingPatients}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Appointment (Optional)</label>
                  <select
                    disabled={!newBillPatientId || loadingAppointments}
                    value={newBillAppointmentId}
                    onChange={(e) => setNewBillAppointmentId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:bg-slate-50"
                  >
                    {loadingAppointments ? (
                      <option value="">Loading appointments...</option>
                    ) : !newBillPatientId ? (
                      <option value="">Choose patient first</option>
                    ) : appointmentsList.length === 0 ? (
                      <option value="">No completed appointments found</option>
                    ) : (
                      <>
                        <option value="">Select appointment</option>
                        {appointmentsList.map((app) => (
                          <option key={app.id} value={app.id}>
                            Appt #{app.id} - {app.appointment_date || app.date || 'N/A'}{app.appointment_time || app.time ? ` - ${app.appointment_time || app.time}` : ''}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Due Date</label>
                  <input
                    type="date"
                    required
                    value={newBillDueDate}
                    min={todayDateString}
                    onChange={(e) => {
                      const nextValue = e.target.value;
                      if (!nextValue) {
                        setNewBillDueDate('');
                        setNewBillDueDateError(null);
                        return;
                      }
                      if (nextValue < todayDateString) {
                        setNewBillDueDateError('Due Date cannot be earlier than today.');
                        return;
                      }
                      setNewBillDueDate(nextValue);
                      setNewBillDueDateError(null);
                    }}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                  {newBillDueDateError && (
                    <p className="text-[10px] font-semibold text-rose-600">{newBillDueDateError}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Discount</label>
                  <div className="flex gap-2">
                    <select
                      value={newBillDiscountType}
                      onChange={(e) => setNewBillDiscountType(e.target.value as any)}
                      className="w-1/3 bg-white border border-slate-200 rounded-xl px-2 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="percentage">%</option>
                      <option value="amount">₹</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      value={newBillDiscount}
                      onChange={(e) => setNewBillDiscount(Math.max(0, Number(e.target.value)))}
                      className="w-2/3 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              {/* Remarks */}
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Notes / Remarks</label>
                <textarea
                  placeholder="Enter billing instructions..."
                  rows={2}
                  value={newBillNotes}
                  onChange={(e) => setNewBillNotes(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Items List */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Billing Items</label>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleAddItem();
                    }}
                    className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    <Plus size={12} /> Add Item
                  </button>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto overflow-x-auto pr-1 min-w-0">
                  {newBillItems.length > 0 && (
                    <div className="px-3 pb-1 flex gap-2 text-[9px] font-bold uppercase text-slate-400 tracking-wider hidden sm:flex items-center">
                      <div className="w-7 shrink-0"></div>
                      <div className="flex-1 min-w-[100px]">Description</div>
                      <div className="w-24 shrink-0">Item Type</div>
                      <div className="w-14 shrink-0">Quantity</div>
                      <div className="w-20 shrink-0">Rate (₹)</div>
                      <div className="w-16 shrink-0">Tax (%)</div>
                    </div>
                  )}
                  {newBillItems.map((item, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap sm:flex-nowrap gap-2 items-center min-w-0">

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
                      <div className="flex-1 min-w-[100px]">
                        <input
                          type="text"
                          required
                          placeholder="Description..."
                          value={item.description}
                          onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                        />
                      </div>

                      {/* Item Type */}
                      <div className="w-24 shrink-0 flex flex-col gap-1">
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
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none"
                        >
                          <option value="Consultation">Consultation</option>
                          <option value="Laboratory">Laboratory</option>
                          <option value="Pharmacy">Pharmacy</option>
                          <option value="Room Rent">Room Rent</option>
                          <option value="Surgery">Surgery</option>
                          <option value="Other">Other</option>
                        </select>
                        {!['Consultation', 'Laboratory', 'Pharmacy', 'Room Rent', 'Surgery'].includes(item.item_type) && (
                          <input
                            type="text"
                            required
                            placeholder="Specify type..."
                            value={item.item_type === 'Other' ? '' : item.item_type}
                            onChange={(e) => handleItemChange(idx, 'item_type', e.target.value || 'Other')}
                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-800 focus:outline-none mt-1"
                          />
                        )}
                      </div>

                      {/* Qty */}
                      <div className="w-14 shrink-0">
                        <input
                          type="number"
                          required
                          min="1"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(idx, 'quantity', Math.max(1, Number(e.target.value)))}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none font-mono"
                        />
                      </div>

                      {/* Price */}
                      <div className="w-20 shrink-0">
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          placeholder="Price"
                          value={item.unit_price}
                          onChange={(e) => handleItemChange(idx, 'unit_price', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none font-mono"
                        />
                      </div>

                      {/* GST (%) */}
                      <div className="w-16 shrink-0">
                        <input
                          type="number"
                          required
                          min="0"
                          max="100"
                          placeholder="Tax %"
                          value={item.gst_rate}
                          onChange={(e) => handleItemChange(idx, 'gst_rate', Math.max(0, Math.min(100, Number(e.target.value))))}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none font-mono"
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
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs font-semibold text-slate-600">
                <div className="flex justify-between">
                  <span>Service Total</span>
                  <span className="text-slate-900 font-mono">{formatCurrency(newBillCalculations.subtotal)}</span>
                </div>
                <div className="flex justify-between text-rose-600">
                  <span>Discount Amount</span>
                  <span className="font-mono">-{formatCurrency(newBillCalculations.discountAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax Amount</span>
                  <span className="text-slate-900 font-mono">+{formatCurrency(newBillCalculations.gstAmount)}</span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex justify-between text-slate-900 font-bold text-sm">
                  <span>Final Payable Amount</span>
                  <span className="font-mono text-indigo-600">{formatCurrency(newBillCalculations.grandTotal)}</span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingBill}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white disabled:opacity-50 cursor-pointer"
                >
                  {submittingBill ? (
                    <span className="flex items-center gap-1.5">
                      <Loader2 size={12} className="animate-spin" /> Saving...
                    </span>
                  ) : (
                    'Generate Bill'
                  )}
                </button>
              </div>

            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* EDIT BILL SHEET */}
      <Sheet open={showEditModal} onOpenChange={(open) => { if (!open) setShowEditModal(false); }}>
        <SheetContent className="sm:max-w-xl md:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Modify Invoice</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleEditBill} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Discount Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={editDiscount}
                  onChange={(e) => setEditDiscount(Math.max(0, Math.min(100, Number(e.target.value))))}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Invoice Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  <option value="Pending">Pending</option>
                  <option value="Partially Paid">Partially Paid</option>
                  <option value="Paid">Paid</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Refunded">Refunded</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Due Date</label>
                <input
                  type="date"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">GST / Tax Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={editGstRate}
                  onChange={(e) => setEditGstRate(Math.max(0, Math.min(100, Number(e.target.value))))}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Invoice Remarks</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Edit Items Section */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-3">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Billing Items</label>
                  <button
                    type="button"
                    onClick={handleEditAddItem}
                    className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    <Plus size={12} /> Add Item
                  </button>
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto overflow-x-auto pr-1 min-w-0">
                  {editItems.length > 0 && (
                    <div className="px-3 pb-1 flex gap-2 text-[9px] font-bold uppercase text-slate-400 tracking-wider hidden sm:flex items-center">
                      <div className="w-7 shrink-0"></div>
                      <div className="flex-1 min-w-[100px]">Description</div>
                      <div className="w-24 shrink-0">Item Type</div>
                      <div className="w-14 shrink-0">Quantity</div>
                      <div className="w-20 shrink-0">Rate (₹)</div>
                      <div className="w-16 shrink-0">Tax (%)</div>
                    </div>
                  )}
                  {editItems.map((item, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap sm:flex-nowrap gap-2 items-center min-w-0">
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
                      <div className="flex-1 min-w-[100px]">
                        <input
                          type="text"
                          required
                          placeholder="Description..."
                          value={item.description}
                          onChange={(e) => handleEditItemChange(idx, 'description', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none"
                        />
                      </div>
                      <div className="w-24 shrink-0 flex flex-col gap-1">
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
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none"
                        >
                          <option value="Consultation">Consultation</option>
                          <option value="Laboratory">Laboratory</option>
                          <option value="Pharmacy">Pharmacy</option>
                          <option value="Room Rent">Room Rent</option>
                          <option value="Surgery">Surgery</option>
                          <option value="Other">Other</option>
                        </select>
                        {!['Consultation', 'Laboratory', 'Pharmacy', 'Room Rent', 'Surgery'].includes(item.item_type) && (
                          <input
                            type="text"
                            required
                            placeholder="Specify type..."
                            value={item.item_type === 'Other' ? '' : item.item_type}
                            onChange={(e) => handleEditItemChange(idx, 'item_type', e.target.value || 'Other')}
                            className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-800 focus:outline-none mt-1"
                          />
                        )}
                      </div>
                      <div className="w-14 shrink-0">
                        <input
                          type="number"
                          required
                          min="1"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) => handleEditItemChange(idx, 'quantity', Math.max(1, Number(e.target.value)))}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none font-mono"
                        />
                      </div>
                      <div className="w-20 shrink-0">
                        <input
                          type="number"
                          required
                          min="0"
                          step="0.01"
                          placeholder="Price"
                          value={item.unit_price}
                          onChange={(e) => handleEditItemChange(idx, 'unit_price', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none font-mono"
                        />
                      </div>
                      <div className="w-16 shrink-0">
                        <input
                          type="number"
                          required
                          min="0"
                          max="100"
                          placeholder="Tax %"
                          value={item.gst_rate}
                          onChange={(e) => handleEditItemChange(idx, 'gst_rate', Math.max(0, Math.min(100, Number(e.target.value))))}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none font-mono"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Summary Preview */}
              {editBillCalculations && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs font-semibold text-slate-600">
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Financial Summary</h4>
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="text-slate-900 font-mono">{formatCurrency(editBillCalculations.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600">
                    <span>Discount Amount</span>
                    <span className="font-mono">-{formatCurrency(editBillCalculations.discountAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>GST / Tax Amount</span>
                    <span className="text-slate-900 font-mono">+{formatCurrency(editBillCalculations.gstAmount)}</span>
                  </div>
                  <div className="border-t border-slate-200 pt-2 flex justify-between text-slate-900 font-bold text-sm">
                    <span>Total Amount</span>
                    <span className="font-mono text-indigo-600">{formatCurrency(editBillCalculations.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Paid Amount</span>
                    <span className="font-mono">{formatCurrency(editBillCalculations.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between text-amber-600 font-bold">
                    <span>Balance Amount</span>
                    <span className="font-mono">{formatCurrency(editBillCalculations.balanceAmount)}</span>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-55"
                >
                  {submittingEdit ? <Loader2 size={12} className="animate-spin m-auto" /> : 'Save Modifications'}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* COLLECT PAYMENT SHEET */}
      <Sheet open={showPaymentModal} onOpenChange={(open) => { if (!open) setShowPaymentModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Collect Payment</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleCollectPayment} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Collect Amount ($)</label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                />
                {selectedBillDetail && (
                  <span className="text-[9px] text-slate-500 font-medium font-mono">
                    Max Balance: {formatCurrency(selectedBillDetail.balance_amount ?? selectedBillDetail.balanceAmount)}
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Payment Mode</label>
                <select
                  value={collectMethod}
                  onChange={(e) => setCollectMethod(e.target.value as any)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  <option value="Cash">Cash</option>
                  <option value="Card">Card</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Transaction Reference</label>
                <input
                  type="text"
                  placeholder="e.g. TXN182937482"
                  value={collectReference}
                  onChange={(e) => setCollectReference(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPayment}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer disabled:opacity-55"
                >
                  {submittingPayment ? <Loader2 size={12} className="animate-spin m-auto" /> : 'Confirm Payment'}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* PROCESS REFUND SHEET */}
      <Sheet open={showRefundModal} onOpenChange={(open) => { if (!open) setShowRefundModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Process Refund</SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleProcessRefund} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Refund Amount ($)</label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0.01"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                />
                {selectedBillDetail && (
                  <span className="text-[9px] text-slate-500 font-medium font-mono">
                    Max Refundable: {formatCurrency(selectedBillDetail.paid_amount ?? selectedBillDetail.paidAmount)}
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-slate-400">Refund Reason</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Enter reason for reimbursement..."
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowRefundModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRefund}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer disabled:opacity-55"
                >
                  {submittingRefund ? <Loader2 size={12} className="animate-spin m-auto" /> : 'Process Refund'}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* CONFIRM DELETE MODAL */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="max-w-[400px] w-[90%] p-6 bg-white border border-slate-200 text-slate-800 rounded-2xl shadow-2xl !translate-y-[-50%] !translate-x-[-50%]">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-10 w-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
              <AlertTriangle className="text-rose-600 h-5 w-5" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900">
                Void Invoice
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                This action is permanent and cannot be undone.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-xs text-slate-700 font-medium font-sans text-left">
              Are you sure you want to delete this invoice?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDeleteBill}
                disabled={submittingDelete}
                className="flex-1 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs cursor-pointer"
              >
                Yes, Delete
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </ResponsiveLayout>
  );
};
export default BillingPage;
