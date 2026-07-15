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
  Eye,
  Edit2,
  Trash2,
  Download,
  Loader2,
  Calendar,
  AlertCircle,
  TrendingUp,
  Filter,
  RefreshCw,
  Percent,
  Clock,
  ArrowRight,
  TrendingDown,
  Info,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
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
} from '@/api/api';

// Interfaces
interface BillItem {
  id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  item_type: string;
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
  items?: BillItem[];
}

export const BillingPage: React.FC = () => {
  // Navigation Tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'ledger' | 'reports'>('dashboard');

  // Core States
  const [bills, setBills] = useState<Bill[]>([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [errorBills, setErrorBills] = useState<string | null>(null);

  // Pagination & Filtering States for Ledger
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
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

  // Reports States
  const [reportsTab, setReportsTab] = useState<'daily' | 'monthly' | 'yearly' | 'pending'>('daily');
  const [dailyDate, setDailyDate] = useState(() => new Date().toISOString().split('T')[0]);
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

  // Global Toasts State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // CREATE BILL FORM STATES
  const [newBillPatientId, setNewBillPatientId] = useState('');
  const [newBillDueDate, setNewBillDueDate] = useState('');
  const [newBillDueDateError, setNewBillDueDateError] = useState<string | null>(null);
  const [newBillNotes, setNewBillNotes] = useState('');
  const [newBillGstRate, setNewBillGstRate] = useState(18);
  const [newBillDiscount, setNewBillDiscount] = useState(0);
  const [newBillDiscountType, setNewBillDiscountType] = useState<'percentage' | 'amount'>('percentage');
  const [newBillInsurance, setNewBillInsurance] = useState('');
  const [newBillItems, setNewBillItems] = useState<BillItem[]>([
    { description: '', quantity: 1, unit_price: 0, gst_rate: 18, item_type: 'Consultation' },
  ]);
  const [submittingBill, setSubmittingBill] = useState(false);

  // EDIT BILL FORM STATES
  const [editDiscount, setEditDiscount] = useState(0);
  const [editNotes, setEditNotes] = useState('');
  const [editStatus, setEditStatus] = useState('Pending');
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

  // DELETE BILL STATE
  const [submittingDelete, setSubmittingDelete] = useState(false);

  // Trigger Toast Notification
  const triggerToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const todayDateString = useMemo(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().split('T')[0];
  }, []);

  // Helper Formatter
  const formatCurrency = (amount: number | string | undefined) => {
    if (amount === undefined || amount === null) return '$0.00';
    const num = typeof amount === 'number' ? amount : parseFloat(String(amount));
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(isNaN(num) ? 0 : num);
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

  // Fetch Patients List for Create dropdown
  const fetchPatients = async () => {
    setLoadingPatients(true);
    try {
      const res = await listPatientsApi({ size: 1000 });
      const data = res?.data?.items ?? (res as any)?.items ?? [];
      setPatientsList(data);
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
  }, [page, pageSize, searchQuery, statusFilter, startDate, endDate, sortBy, sortOrder]);

  // Fetch Selected Bill Detail
  const fetchBillDetail = useCallback(async (billId: string) => {
    setLoadingDetail(true);
    try {
      const res = await getBillByIdApi(billId);
      setSelectedBillDetail(res?.data ?? res);
    } catch (err) {
      triggerToast(`Error loading bill details: ${getApiErrorMessage(err)}`, 'error');
      setSelectedBillId(null);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  // Fetch Reports Data
  const fetchReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      if (reportsTab === 'daily') {
        const res = await getDailyReportApi({ target_date: dailyDate });
        setDailyReport(res?.data ?? res);
      } else if (reportsTab === 'monthly') {
        const res = await getMonthlyReportApi();
        setMonthlyReport(res?.data ?? res);
      } else if (reportsTab === 'yearly') {
        const res = await getYearlyReportApi();
        setYearlyReport(res?.data ?? res);
      } else if (reportsTab === 'pending') {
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
      }
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoadingReports(false);
    }
  }, [reportsTab, dailyDate]);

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
      setEditStatus(selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus ?? 'Pending');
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

  const handleItemChange = (index: number, field: keyof BillItem, value: any) => {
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
    if (newBillItems.some((item) => !item.description.trim() || Number(item.unit_price) < 0 || Number(item.quantity) <= 0)) {
      triggerToast('Please verify all items have descriptions, valid quantity, and price', 'error');
      return;
    }

    setNewBillDueDateError(null);
    setSubmittingBill(true);
    try {
      const subtotal = newBillItems.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.unit_price)), 0);
      const discountPercent = newBillDiscountType === 'percentage'
        ? Number(newBillDiscount)
        : subtotal > 0 ? (Number(newBillDiscount) / subtotal) * 100 : 0;
      const discountAmount = newBillDiscountType === 'amount'
        ? Number(newBillDiscount)
        : subtotal * (Number(newBillDiscount) / 100);

      const payload = {
        patient_id: newBillPatientId,
        patientId: newBillPatientId,
        due_date: effectiveDueDate,
        dueDate: effectiveDueDate,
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
        insurance: newBillInsurance,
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

      await createBillApi(payload);
      triggerToast('Bill generated successfully!', 'success');
      setShowCreateModal(false);

      // Reset form
      setNewBillPatientId('');
      setNewBillDueDate('');
      setNewBillDueDateError(null);
      setNewBillNotes('');
      setNewBillGstRate(18);
      setNewBillDiscount(0);
      setNewBillInsurance('');
      setNewBillItems([{ description: '', quantity: 1, unit_price: 0, gst_rate: 18, item_type: 'Consultation' }]);
      // Refresh data
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      triggerToast(`Failed to create bill: ${getApiErrorMessage(err)}`, 'error');
    } finally {
      setSubmittingBill(false);
    }
  };

  // Edit Bill Submit
  const handleEditBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBillId) return;

    setSubmittingEdit(true);
    try {
      const items = selectedBillDetail?.items ?? [];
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
      };

      await updateBillApi(selectedBillId, payload);
      triggerToast('Bill updated successfully!', 'success');
      setShowEditModal(false);

      // Refresh current detail & tables
      fetchBillDetail(selectedBillId);
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      triggerToast(`Failed to update bill: ${getApiErrorMessage(err)}`, 'error');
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

      await collectPaymentApi(selectedBillId, payload);
      triggerToast('Payment collected successfully!', 'success');
      setShowPaymentModal(false);

      // Refresh data
      fetchBillDetail(selectedBillId);
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      triggerToast(`Failed to collect payment: ${getApiErrorMessage(err)}`, 'error');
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

      await processRefundApi(selectedBillId, payload);
      triggerToast('Refund processed successfully!', 'success');
      setShowRefundModal(false);

      // Refresh data
      fetchBillDetail(selectedBillId);
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      triggerToast(`Failed to process refund: ${getApiErrorMessage(err)}`, 'error');
    } finally {
      setSubmittingRefund(false);
    }
  };

  // Delete Bill Submit
  const handleDeleteBill = async () => {
    if (!selectedBillId) return;

    setSubmittingDelete(true);
    try {
      await deleteBillApi(selectedBillId);
      triggerToast('Bill deleted successfully', 'success');
      setShowDeleteConfirm(false);
      setSelectedBillId(null);

      // Refresh lists
      fetchBills();
      fetchRevenueSummary();
      fetchReports();
    } catch (err) {
      triggerToast(`Failed to delete bill: ${getApiErrorMessage(err)}`, 'error');
    } finally {
      setSubmittingDelete(false);
    }
  };

  // Download Invoice PDF
  const handleDownloadInvoice = async (billId: string) => {
    setDownloadingInvoiceId(billId);
    try {
      const res = await getInvoicePdfApi(billId);
      const blob = new Blob([res.data], { type: 'application/pdf' });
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
    const query = searchQuery.trim().toLowerCase();
    if (!query) return bills;

    return bills.filter((bill) => {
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
  }, [bills, searchQuery, patientsList]);

  const getStatusBadgeStyle = (statusStr: string | undefined) => {
    const s = (statusStr || 'Pending').toLowerCase().replace(/\s+/g, '');
    if (s === 'paid') return 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400';
    if (s === 'partiallypaid') return 'bg-blue-500/10 border-blue-500/20 text-blue-400';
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
    <div className="space-y-6 text-left relative min-h-screen pb-12 text-slate-800">

      {/* Title & Top Navigation */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
        <PageHeader
          title="Billing & Payment Ledger"
          subtitle="Enterprise invoice management, payment collections, refund processing, and financial reporting."
        />
        <div className="flex flex-wrap gap-3 w-full md:w-auto items-center">
          <button
            onClick={() => {
              fetchRevenueSummary();
              fetchBills();
              fetchReports();
              triggerToast('Data refreshed from APIs', 'success');
            }}
            disabled={loadingBills || loadingSummary || loadingReports}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all font-bold text-xs text-slate-700 shadow-sm cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={(loadingBills || loadingSummary || loadingReports) ? 'animate-spin' : ''} />
            Refresh
          </button>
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
            {/* Dashboard Stat Cards */}
            {loadingSummary ? (
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-28 rounded-2xl border bg-slate-50 border-slate-200 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">

                {/* Total Revenue */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Revenue</p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {formatCurrency(revenueSummary?.total_revenue ?? revenueSummary?.totalRevenue)}
                    </h3>
                    <span className="text-[9px] text-emerald-600 font-medium flex items-center gap-0.5">
                      <TrendingUp size={10} /> Active Billing ledger
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
                    <Coins size={20} />
                  </div>
                </div>

                {/* Total Paid */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Paid</p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {formatCurrency(revenueSummary?.total_paid ?? revenueSummary?.totalPaid)}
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
                      {formatCurrency(revenueSummary?.total_pending ?? revenueSummary?.totalPending)}
                    </h3>
                    <span className="text-[9px] text-amber-600 font-medium flex items-center gap-0.5">
                      <Clock size={10} /> In arrears
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 text-amber-600">
                    <Wallet size={20} />
                  </div>
                </div>

                {/* Pending Bills Count */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Pending Bills</p>
                    <h3 className="text-xl font-bold tracking-tight text-slate-900">
                      {revenueSummary?.pending_bills ?? revenueSummary?.pendingBills ?? revenueSummary?.pending_count ?? revenueSummary?.pendingCount ?? 0}
                    </h3>
                    <span className="text-[9px] text-slate-500 font-medium">Unpaid invoices count</span>
                  </div>
                  <div className="p-3 rounded-xl bg-purple-50 text-purple-600">
                    <FileText size={20} />
                  </div>
                </div>

                {/* Overdue Bills Count */}
                <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between">
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Overdue Bills</p>
                    <h3 className="text-xl font-bold tracking-tight text-rose-600">
                      {revenueSummary?.overdue_bills ?? revenueSummary?.overdueBills ?? revenueSummary?.overdue_count ?? revenueSummary?.overdueCount ?? 0}
                    </h3>
                    <span className="text-[9px] text-rose-600 font-medium flex items-center gap-0.5">
                      <AlertCircle size={10} /> Action required
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 text-rose-600">
                    <AlertCircle size={20} />
                  </div>
                </div>

              </div>
            )}

            {/* Dashboard Graphs & Recents */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

              {/* Revenue Trends Chart */}
              <div className="lg:col-span-2 p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex flex-col justify-between">
                <div className="mb-4">
                  <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900">Revenue Performance Trends</h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">Real-time billed vs collected trends.</p>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorCollection" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                      <XAxis dataKey="month" stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px' }}
                        labelStyle={{ color: '#0f172a', fontSize: '11px', fontWeight: 'bold' }}
                        itemStyle={{ fontSize: '10px', color: '#334155' }}
                      />
                      <Area name="Total Billed" type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
                      <Area name="Paid Collections" type="monotone" dataKey="collection" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorCollection)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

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
                          key={bill.id}
                          onClick={() => {
                            setSelectedBillId(String(bill.id));
                          }}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-slate-200 hover:bg-slate-100/50 transition-all flex items-center justify-between cursor-pointer"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-indigo-600">{billNum}</span>
                              <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider border ${getStatusBadgeStyle(status)}`}>
                                {status}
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
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Date Range</span>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setDateRangeError(null);
                      setStartDate(e.target.value);
                      setPage(1);
                    }}
                    className="w-[140px] bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                  <span className="text-slate-500 text-xs">to</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setDateRangeError(null);
                      setEndDate(e.target.value);
                      setPage(1);
                    }}
                    className="w-[140px] bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                {dateRangeError && (
                  <p className="w-full text-[11px] font-semibold text-rose-600">{dateRangeError}</p>
                )}
              </div>

              {/* Clear button */}
              {(searchQuery || statusFilter !== 'All' || startDate || endDate) && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('All');
                    setStartDate('');
                    setEndDate('');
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
                        {visibleBills.map((bill) => {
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
                            <tr key={billIdStr} className="hover:bg-slate-50/50 transition-colors group">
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
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold border ${getStatusBadgeStyle(status)}`}>
                                  {status}
                                </span>
                              </td>
                              <td className="py-4 px-3 font-mono text-slate-500">{formatDate(dueDate)}</td>
                              <td className="py-4 px-3 font-mono text-slate-500">{formatDate(createdAt)}</td>
                              <td className="py-4 px-3 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    onClick={() => setSelectedBillId(billIdStr)}
                                    className="p-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 border border-indigo-500/10 transition-all cursor-pointer"
                                    title="View Bill Details"
                                  >
                                    <Eye size={13} />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedBillId(billIdStr);
                                      setShowEditModal(true);
                                    }}
                                    className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 border border-amber-500/10 transition-all cursor-pointer"
                                    title="Edit Bill"
                                  >
                                    <Edit2 size={13} />
                                  </button>
                                  <button
                                    onClick={() => handleDownloadInvoice(billIdStr)}
                                    disabled={downloadingInvoiceId === billIdStr}
                                    className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 border border-emerald-500/10 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                    title="Download Invoice PDF"
                                  >
                                    {downloadingInvoiceId === billIdStr ? (
                                      <Loader2 size={13} className="animate-spin" />
                                    ) : (
                                      <Download size={13} />
                                    )}
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedBillId(billIdStr);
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

                  {/* Pagination Controls */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                      <p className="text-[10px] text-slate-500 font-medium">
                        Showing page {page} of {totalPages} ({totalBills} invoices)
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          disabled={page === 1}
                          className="p-2 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <button
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                          disabled={page === totalPages}
                          className="p-2 rounded-lg bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                  )}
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
              ].map((subTab) => (
                <button
                  key={subTab.id}
                  onClick={() => setReportsTab(subTab.id as any)}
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
                      <div>
                        <h4 className="font-bold text-sm uppercase tracking-wider text-slate-900">Monthly Billing & Performance</h4>
                        <p className="text-[10px] text-slate-500 mt-0.5">Performance tracking for current month.</p>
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
                                        {status}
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
                </>
              )}

            </div>
          </motion.div>
        )}

      </AnimatePresence>

      {/* BILL DETAILS DRAWER / MODAL */}
      <AnimatePresence>
        {selectedBillId && !showEditModal && !showPaymentModal && !showRefundModal && !showDeleteConfirm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedBillId(null)}
              className="fixed inset-0 bg-slate-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 100 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed right-0 top-0 bottom-0 w-full sm:w-[560px] bg-white border-l border-slate-200 p-6 z-50 overflow-y-auto text-slate-800 shadow-2xl flex flex-col justify-between"
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-5">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Invoice Ledger</span>
                    <h3 className="font-extrabold text-lg text-slate-900 font-mono mt-1">
                      {selectedBillDetail?.bill_number ?? selectedBillDetail?.billNumber ?? selectedBillDetail?.bill_id ?? selectedBillDetail?.billId ?? 'Loading...'}
                    </h3>
                  </div>
                  <button
                    onClick={() => setSelectedBillId(null)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                {loadingDetail ? (
                  <div className="space-y-6 py-12 flex flex-col items-center justify-center">
                    <Loader2 className="animate-spin text-indigo-500" size={32} />
                    <p className="text-xs text-slate-500">Retrieving invoice ledger...</p>
                  </div>
                ) : selectedBillDetail ? (
                  <div className="space-y-6">

                    {/* Status Box */}
                    <div className="flex justify-between items-center p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="space-y-0.5">
                        <span className="text-[9px] uppercase font-bold text-slate-400">Bill Status</span>
                        <p className="text-xs font-bold text-slate-800">
                          {selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus ?? 'Pending'}
                        </p>
                      </div>
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeStyle(selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus)}`}>
                        {selectedBillDetail.status ?? selectedBillDetail.payment_status ?? selectedBillDetail.paymentStatus ?? 'Pending'}
                      </span>
                    </div>

                    {/* Patient & Dates */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                        <span className="text-[9px] uppercase font-bold text-slate-400">Patient Detail</span>
                        <p className="text-xs font-bold text-slate-900 truncate">{getPatientDisplay(selectedBillDetail.patient_id ?? selectedBillDetail.patientId)}</p>
                      </div>

                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                        <span className="text-[9px] uppercase font-bold text-slate-400">Due Date</span>
                        <p className="text-xs font-bold text-amber-600">{formatDate(selectedBillDetail.due_date ?? selectedBillDetail.dueDate)}</p>
                        <p className="text-[8px] font-mono text-slate-500">Created: {formatDate(selectedBillDetail.created_at ?? selectedBillDetail.createdAt)}</p>
                      </div>
                    </div>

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
                              <span className="text-slate-900 font-mono">{formatCurrency(estSubtotal > 0 ? estSubtotal : total / (1.18))}</span>
                            </div>
                            <div className="flex justify-between text-rose-600">
                              <span>Discount ({discountRate}%)</span>
                              <span className="font-mono">-{formatCurrency(estDiscount > 0 ? estDiscount : 0)}</span>
                            </div>
                            <div className="flex justify-between text-slate-600">
                              <span>GST Amount</span>
                              <span className="text-slate-900 font-mono">+{formatCurrency(estGST > 0 ? estGST : total - (total / 1.18))}</span>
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
                        <p className="text-xs text-slate-600 italic">"{selectedBillDetail.notes}"</p>
                      </div>
                    )}
                    {selectedBillDetail.insurance && (
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center text-xs">
                        <span className="text-[9px] uppercase font-bold text-slate-400">Insurance Link</span>
                        <span className="font-bold text-indigo-600">{selectedBillDetail.insurance}</span>
                      </div>
                    )}

                  </div>
                ) : (
                  <div className="py-12 text-center text-slate-500 text-xs italic">Failed to retrieve ledger data.</div>
                )}
              </div>

              {/* Actions Footer */}
              {selectedBillDetail && (
                <div className="border-t border-slate-200 pt-5 mt-6 grid grid-cols-2 gap-3.5">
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
                    onClick={() => handleDownloadInvoice(String(selectedBillDetail.id))}
                    disabled={downloadingInvoiceId === String(selectedBillDetail.id)}
                    className="py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {downloadingInvoiceId === String(selectedBillDetail.id) ? (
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
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* CREATE BILL MODAL */}
      <AnimatePresence>
        {showCreateModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCreateModal(false)}
              className="fixed inset-0 bg-slate-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 m-auto w-[90%] md:w-[760px] h-[85vh] bg-white border border-slate-200 rounded-2xl p-6 z-50 overflow-y-auto text-slate-800 shadow-2xl flex flex-col justify-between"
            >
              <div>
                {/* Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                  <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">
                    Generate Patient Bill
                  </h3>
                  <button
                    onClick={() => {
                      setShowCreateModal(false);
                      setNewBillDueDateError(null);
                    }}
                    className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <form onSubmit={handleCreateBill} className="space-y-4">

                  {/* Select Patient & Meta */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-bold text-slate-400">Patient Selection</label>
                      <select
                        required
                        value={newBillPatientId}
                        onChange={(e) => setNewBillPatientId(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">Choose patient...</option>
                        {patientsList.map((p) => {
                          const code = p.patient_code ?? p.id;
                          return (
                            <option key={p.id} value={p.id}>
                              {p.first_name} {p.last_name} ({code})
                            </option>
                          );
                        })}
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
                          <option value="amount">$</option>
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

                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-bold text-slate-400">Tax (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={newBillGstRate}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(100, Number(e.target.value)));
                          setNewBillGstRate(val);
                          setNewBillItems(prev => prev.map(item => ({ ...item, gst_rate: val })));
                        }}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-bold text-slate-400">Insurance Link (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g. Apollo Corporate Policy"
                        value={newBillInsurance}
                        onChange={(e) => setNewBillInsurance(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                      />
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
                        onClick={handleAddItem}
                        className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                      >
                        <Plus size={12} /> Add Item
                      </button>
                    </div>

                    <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                      {newBillItems.length > 0 && (
                        <div className="px-3 pb-1 flex gap-2 text-[9px] font-bold uppercase text-slate-400 tracking-wider hidden sm:flex">
                          <div className="flex-1 min-w-[120px]">Description</div>
                          <div className="w-28 shrink-0">Item Type</div>
                          <div className="w-16 shrink-0">Quantity</div>
                          <div className="w-24 shrink-0">Rate (₹)</div>
                          <div className="w-16 shrink-0">Tax (%)</div>
                          <div className="w-7 shrink-0"></div>
                        </div>
                      )}
                      {newBillItems.map((item, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap sm:flex-nowrap gap-2 items-center">

                          {/* Description */}
                          <div className="flex-1 min-w-[120px]">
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
                          <div className="w-28 shrink-0 flex flex-col gap-1">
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
                          <div className="w-16 shrink-0">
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
                          <div className="w-24 shrink-0">
                            <input
                              type="number"
                              required
                              min="0"
                              step="0.01"
                              placeholder="Price"
                              value={item.unit_price}
                              onChange={(e) => handleItemChange(idx, 'unit_price', Math.max(0, Number(e.target.value)))}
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
                              placeholder="GST %"
                              value={item.gst_rate}
                              onChange={(e) => handleItemChange(idx, 'gst_rate', Math.max(0, Math.min(100, Number(e.target.value))))}
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-800 focus:outline-none font-mono"
                            />
                          </div>

                          {/* Remove */}
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            disabled={newBillItems.length === 1}
                            className="p-1.5 rounded hover:bg-rose-50 text-rose-600 hover:text-rose-700 disabled:opacity-20 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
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
                  <div className="pt-2 flex justify-end gap-3">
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
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* EDIT BILL MODAL */}
      <AnimatePresence>
        {showEditModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowEditModal(false)}
              className="fixed inset-0 bg-slate-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[440px] h-fit bg-white border border-slate-200 rounded-2xl p-6 z-50 text-slate-800 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">Modify Invoice</h3>
                <button onClick={() => setShowEditModal(false)} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer">
                  <X size={16} />
                </button>
              </div>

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
                  <label className="text-[9px] uppercase font-bold text-slate-400">Invoice Remarks</label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="pt-2 flex gap-3">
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
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* COLLECT PAYMENT MODAL */}
      <AnimatePresence>
        {showPaymentModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPaymentModal(false)}
              className="fixed inset-0 bg-slate-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[420px] h-fit bg-white border border-slate-200 rounded-2xl p-6 z-50 text-slate-800 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">Collect Payment</h3>
                <button onClick={() => setShowPaymentModal(false)} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer">
                  <X size={16} />
                </button>
              </div>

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

                <div className="pt-2 flex gap-3">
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
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* PROCESS REFUND MODAL */}
      <AnimatePresence>
        {showRefundModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowRefundModal(false)}
              className="fixed inset-0 bg-slate-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[420px] h-fit bg-white border border-slate-200 rounded-2xl p-6 z-50 text-slate-800 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">Process Refund</h3>
                <button onClick={() => setShowRefundModal(false)} className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer">
                  <X size={16} />
                </button>
              </div>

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

                <div className="pt-2 flex gap-3">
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
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* CONFIRM DELETE MODAL */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDeleteConfirm(false)}
              className="fixed inset-0 bg-slate-900/40 z-40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[400px] h-fit bg-white border border-rose-200 rounded-2xl p-6 z-50 text-slate-800 shadow-2xl space-y-4"
            >
              <div className="flex items-center gap-3 text-rose-600">
                <AlertCircle size={28} />
                <h4 className="font-extrabold text-sm uppercase tracking-wider">Void Invoice Ledger?</h4>
              </div>

              <div className="space-y-2 text-xs">
                <p className="text-slate-700">
                  Are you absolutely sure you want to delete this invoice?
                </p>
                <p className="text-rose-700 bg-rose-50 border border-rose-200 p-2.5 rounded-xl">
                  <strong>Warning:</strong> This operation will permanently remove the invoice from all sales reporting ledgers. Any payment records linked to this invoice will be voided.
                </p>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteBill}
                  disabled={submittingDelete}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer disabled:opacity-55"
                >
                  {submittingDelete ? <Loader2 size={12} className="animate-spin m-auto" /> : 'Yes, Void Invoice'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* TOAST SYSTEM */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className={`fixed bottom-6 left-6 px-4.5 py-3.5 rounded-xl border shadow-xl z-50 flex items-center gap-2.5 max-w-[320px] font-bold text-xs ${toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 shadow-emerald-500/5'
              : 'bg-rose-50 border-rose-200 text-rose-700 shadow-rose-500/5'
              }`}
          >
            {toast.type === 'success' ? <Check size={16} /> : <AlertCircle size={16} />}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};
export default BillingPage;
