import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Download, FileText, IndianRupee, Loader2, Lock, Pencil, PhoneCall, Receipt, RefreshCw, Send, Wallet, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, SearchFilterBar, StatCard } from '@/modules/pharmacy/components';
import { StatusBadge } from '@/modules/pharmacy/components/StatusBadge';
import { useRoleNav } from '@/hooks/useRoleNav';
import { useApp } from '@/context/AppContext';
import { getApiErrorMessage, getInvoicePdfApi } from '@/api/api';
import type { BillSummaryDetail, ReceptionBill, ReceptionPaymentStatus } from '../types';
import { BillSummaryModal } from '../components';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { parseApiDate } from '@/components/ui/detail-view';
import {
  fetchBillSummary,
  fetchBillingStats,
  fetchReceptionBills,
  generateBillSummary,
  sendBillToBillingDepartment,
  updateReceptionBill,
} from '../services/receptionBillingService';

import { fetchDoctors } from '../services/checkInService';
import { getVisitStatusOverride } from '../data/mockVisits';
import { toast } from '@/hooks/useToast';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';

const PAYMENT_FILTERS = ['All', 'Pending', 'Paid', 'Partial', 'Cancelled', 'Overdue'];
const DATE_FILTERS = ['All', 'Today', 'Yesterday', 'This Week', 'This Month', 'Custom'];
const CREATOR_FILTERS = ['Reception Only', 'All Bills', 'Other Departments'];

export function ReceptionBillingPage() {
  const { role } = useRoleNav();
  const { appointments, patients, refreshAppointments } = useApp();
  const [bills, setBills] = useState<ReceptionBill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [doctors, setDoctors] = useState<any[]>([]);

  useEffect(() => {
    fetchDoctors().then(setDoctors).catch(() => { });
  }, []);
  const [creatorFilter, setCreatorFilter] = useState('Reception Only');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [stats, setStats] = useState({ totalBills: 0, pendingPayments: 0, paidBills: 0, todayRevenue: 0 });
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryBill, setSummaryBill] = useState<BillSummaryDetail | null>(null);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [genPatientName, setGenPatientName] = useState('');
  const [genPatientId, setGenPatientId] = useState('');
  const [genAppointmentId, setGenAppointmentId] = useState('');
  const [genFee, setGenFee] = useState('500');
  const [genTax, setGenTax] = useState('');
  const [genDiscountPercent, setGenDiscountPercent] = useState('0');
  const [genDiscount, setGenDiscount] = useState('0');
  const [genPaidAmount, setGenPaidAmount] = useState('0');
  const [genPaymentMode, setGenPaymentMode] = useState('Cash');
  const [genRefundAmount, setGenRefundAmount] = useState('0');
  const [genRefundReason, setGenRefundReason] = useState('');
  const [genRefundMode, setGenRefundMode] = useState('Cash');

  const resetGenerateForm = () => {
    setSelectedPatientId('');
    setGenPatientName('');
    setGenPatientId('');
    setGenAppointmentId('');
    setGenFee('500');
    setGenTax('');
    setGenDiscountPercent('0');
    setGenDiscount('0');
    setGenPaidAmount('0');
    setGenPaymentMode('Cash');
    setGenRefundAmount('0');
    setGenRefundReason('');
    setGenRefundMode('Cash');
  };

  const handleOpenGenerateModal = () => {
    resetGenerateForm();
    setGenerateOpen(true);
  };

  const handleCloseGenerateModal = () => {
    setGenerateOpen(false);
    resetGenerateForm();
  };

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<ReceptionBill | null>(null);
  const [editFee, setEditFee] = useState('500');
  const [editTax, setEditTax] = useState('0');
  const [editDiscountPercent, setEditDiscountPercent] = useState('0');
  const [editDiscount, setEditDiscount] = useState('0');
  const [editPaidAmount, setEditPaidAmount] = useState('0');
  const [editPaymentMode, setEditPaymentMode] = useState('Cash');
  const [editRefundAmount, setEditRefundAmount] = useState('0');
  const [editRefundReason, setEditRefundReason] = useState('');
  const [editRefundMode, setEditRefundMode] = useState('Cash');
  const [editPaymentStatus, setEditPaymentStatus] = useState<ReceptionPaymentStatus>('Pending');
  const [editNotes, setEditNotes] = useState('');

  const handleOpenEdit = async (bill: ReceptionBill) => {
    setEditingBill(bill);
    setEditFee(String(bill.consultationFee ?? 500));
    setEditTax(String(bill.tax ?? 0));
    const disc = bill.discount ?? 0;
    const fee = bill.consultationFee ?? 500;
    const discPercent = bill.discountPercent ?? (fee > 0 ? (disc / fee) * 100 : 0);
    setEditDiscountPercent(String(Math.round(discPercent * 100) / 100));
    setEditDiscount(String(disc));
    const effectivePaid = (bill.paidAmount !== undefined && bill.paidAmount !== null && bill.paidAmount > 0)
      ? bill.paidAmount
      : (bill.paymentStatus === 'Paid' ? bill.totalAmount : 0);
    setEditPaidAmount(String(effectivePaid));
    setEditPaymentMode(bill.paymentMode || 'Cash');
    setEditRefundAmount(String(bill.refundAmount ?? 0));
    setEditRefundReason(bill.refundReason || '');
    setEditRefundMode(bill.refundMode || 'Cash');
    setEditPaymentStatus(bill.paymentStatus || 'Pending');
    setEditNotes('');
    setEditModalOpen(true);

    try {
      const detail = await fetchBillSummary(bill.billId);
      if (detail?.notes) {
        setEditNotes(detail.notes);
      }
    } catch {
      // Keep defaults
    }
  };

  const handleEditFeeChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return;
    setEditFee(clean);
    const feeNum = Number(clean) || 0;
    const percent = Number(editDiscountPercent) || 0;
    if (feeNum > 0 && percent >= 0) {
      const calculatedAmount = (feeNum * percent) / 100;
      setEditDiscount(calculatedAmount > 0 ? String(Math.round(calculatedAmount * 100) / 100) : '0');
    }
  };

  const handleEditTaxChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return;
    const taxNum = Number(clean);
    if (!isNaN(taxNum) && taxNum > 100) {
      setEditTax('100');
    } else {
      setEditTax(clean);
    }
  };

  const handleEditDiscountPercentChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return;
    let percent = Number(clean) || 0;
    if (percent > 100) {
      percent = 100;
      setEditDiscountPercent('100');
    } else {
      setEditDiscountPercent(clean);
    }
    const fee = Number(editFee) || 0;
    if (fee > 0 && percent >= 0) {
      const calculatedAmount = (fee * percent) / 100;
      setEditDiscount(calculatedAmount > 0 ? String(Math.round(calculatedAmount * 100) / 100) : '0');
    }
  };

  const handleEditDiscountChange = (val: string) => {
    const clean = val.replace(/[^0-9.]/g, '');
    const parts = clean.split('.');
    if (parts.length > 2) return;
    let amount = Number(clean) || 0;
    const fee = Number(editFee) || 0;
    if (fee > 0 && amount > fee) {
      amount = fee;
      setEditDiscount(String(fee));
      setEditDiscountPercent('100');
      return;
    }
    setEditDiscount(clean);
    if (fee > 0 && amount >= 0) {
      const calculatedPercent = Math.min(100, (amount / fee) * 100);
      setEditDiscountPercent(calculatedPercent > 0 ? String(Math.round(calculatedPercent * 100) / 100) : '0');
    }
  };

  const handleSaveEdit = async () => {
    if (!editingBill) return;

    const fee = Number(editFee);
    if (Number.isNaN(fee) || fee <= 0) {
      setError('Consultation fee must be a positive number.');
      return;
    }

    const gstRate = Number(editTax) || 0;
    const discountPercent = Number(editDiscountPercent) || 0;
    const discount = Number(editDiscount) || 0;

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

    setActionLoading(true);
    setError(null);

    try {
      const success = await updateReceptionBill(editingBill.billId, {
        consultationFee: fee,
        gstRate,
        tax: gstRate,
        discountPercent,
        discount,
        paidAmount: Number(editPaidAmount) || 0,
        paymentMode: editPaymentMode,
        refundAmount: Number(editRefundAmount) || 0,
        refundReason: editRefundReason.trim() || undefined,
        refundMode: editRefundMode,
        paymentStatus: editPaymentStatus,
        notes: editNotes,
      });

      if (success) {
        showSuccess(`Bill #${editingBill.billNumber || editingBill.billId} updated successfully`);
        setEditModalOpen(false);
        setEditingBill(null);
        await loadBills(false);
      } else {
        setError('Failed to update bill. Please try again.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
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
      const ok = await updateReceptionBill(bill.billId, {
        paymentStatus: 'Cancelled',
        consultationFee: bill.consultationFee,
        tax: bill.tax,
        discount: bill.discount,
        discountPercent: bill.discountPercent,
      });
      if (ok) {
        showSuccess(`Overdue bill #${bill.billNumber || bill.billId} has been cancelled.`);
        await loadBills(false);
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

  const blockInvalidNumberKeys = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (['-', 'e', 'E', '+'].includes(e.key)) {
      e.preventDefault();
    }
  };

  const handleAppointmentChange = (apptId: string) => {
    setGenAppointmentId(apptId);
    if (!apptId) return;

    const appt = patientAppointments.find((a) => a.id === apptId) || appointments.find((a) => a.id === apptId);
    if (appt) {
      let fee = (appt as any).consultation_fee ?? (appt as any).consultationFee ?? (appt as any).fee;

      const doc = doctors.find((d) => String(d.id) === String(appt.doctorId)) ||
                  doctors.find((d) => {
                    const cleanDocName = (appt.doctorName || '').toLowerCase().replace(/^(dr\.\s*)/i, '').trim();
                    const cleanDName = (d.name || '').toLowerCase().replace(/^(dr\.\s*)/i, '').trim();
                    return Boolean(cleanDocName && cleanDName && (cleanDName.includes(cleanDocName) || cleanDocName.includes(cleanDName)));
                  });

      if (doc) {
        const docFee = doc.consultation_fee ?? (doc as any).consultationFee ?? (doc as any).fee;
        if (docFee != null && !isNaN(Number(docFee)) && Number(docFee) > 0) {
          fee = docFee;
        }
      }

      if (fee != null && !isNaN(Number(fee)) && Number(fee) > 0) {
        setGenFee(String(fee));
        const feeNum = Number(fee);
        const percent = Number(genDiscountPercent) || 0;
        if (percent > 0) {
          const calculatedAmount = (feeNum * percent) / 100;
          setGenDiscount(calculatedAmount > 0 ? String(Math.round(calculatedAmount * 100) / 100) : '0');
        }
      }
    }
  };

  const handlePatientChange = (patientId: string) => {
    setSelectedPatientId(patientId);
    if (!patientId) {
      setGenPatientName('');
      setGenPatientId('');
      setGenAppointmentId('');
      setGenFee('500');
      return;
    }
    const patient = patients.find((p) => p.id === patientId);
    if (patient) {
      setGenPatientName(patient.name);
      setGenPatientId(patient.id);
      setGenAppointmentId('');
    }
  };

  const patientAppointments = useMemo(() => {
    if (!selectedPatientId) return [];
    const selNum = Number(String(selectedPatientId).replace(/\D/g, ''));
    return appointments.filter((a) => {
      const aNum = Number(String(a.patientId).replace(/\D/g, ''));
      const matchesPatient =
        (!isNaN(selNum) && !isNaN(aNum) && selNum === aNum) ||
        String(a.patientId) === String(selectedPatientId) ||
        a.patientName.toLowerCase() === genPatientName.toLowerCase();

      if (!matchesPatient) return false;

      // Only allow bill generation for COMPLETED appointments
      const override = getVisitStatusOverride(String(a.id));
      const statusStr = String(override || a.status || '').toLowerCase().trim();
      return statusStr === 'completed' || statusStr === 'checked_out' || statusStr === 'checked out' || statusStr === 'checked-out';
    });
  }, [appointments, selectedPatientId, genPatientName]);

  const patientOptions = useMemo(() => {
    return patients.map((p) => ({
      value: p.id,
      label: p.name,
      subLabel: p.id,
      details: p.phone ? `Phone: ${p.phone}` : undefined,
      badge: p.status,
    }));
  }, [patients]);

  const loadBills = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const data = await fetchReceptionBills({ page: 1, size: 1000, sort_by: 'created_at', sort_order: 'desc' });
      setBills(data);
      const billingStats = await fetchBillingStats(data);
      setStats(billingStats);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBills(true);
  }, [loadBills]);

  const filtered = useMemo(() => {
    return bills
      .map((b) => {
        if (b.patientName && b.patientName !== 'Unknown Patient') {
          return b;
        }
        const match = patients.find((p) => String(p.id) === String(b.patientId));
        return match ? { ...b, patientName: match.name } : b;
      })
      .filter((b) => {
        const matchesSearch =
          !search.trim() ||
          b.billId.toLowerCase().includes(search.toLowerCase()) ||
          (b.billNumber ?? '').toLowerCase().includes(search.toLowerCase()) ||
          b.patientName.toLowerCase().includes(search.toLowerCase()) ||
          (b.appointmentId ?? '').toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === 'All' || b.paymentStatus === statusFilter;

        let matchesDate = true;
        if (dateFilter !== 'All' || startDate || endDate) {
          const raw = b.createdAt;
          if (raw) {
            const billDate = parseApiDate(raw);
            if (billDate && !isNaN(billDate.getTime())) {
              const now = new Date();
              const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
              const billDateStr = `${billDate.getFullYear()}-${String(billDate.getMonth() + 1).padStart(2, '0')}-${String(billDate.getDate()).padStart(2, '0')}`;

              if (dateFilter === 'Today') {
                matchesDate = billDateStr === todayStr;
              } else if (dateFilter === 'Yesterday') {
                const y = new Date(now);
                y.setDate(y.getDate() - 1);
                const yStr = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
                matchesDate = billDateStr === yStr;
              } else if (dateFilter === 'This Week') {
                const startOfWeek = new Date(now);
                const day = startOfWeek.getDay();
                const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
                startOfWeek.setDate(diff);
                startOfWeek.setHours(0, 0, 0, 0);
                const endOfWeek = new Date(startOfWeek);
                endOfWeek.setDate(endOfWeek.getDate() + 6);
                endOfWeek.setHours(23, 59, 59, 999);
                matchesDate = billDate >= startOfWeek && billDate <= endOfWeek;
              } else if (dateFilter === 'This Month') {
                matchesDate = billDate.getFullYear() === now.getFullYear() && billDate.getMonth() === now.getMonth();
              }

              if (startDate && matchesDate) {
                const start = new Date(`${startDate}T00:00:00`);
                if (!isNaN(start.getTime())) {
                  matchesDate = billDate >= start;
                }
              }
              if (endDate && matchesDate) {
                const end = new Date(`${endDate}T23:59:59`);
                if (!isNaN(end.getTime())) {
                  matchesDate = billDate <= end;
                }
              }
            }
          }
        }

        const isReception =
          (b.createdBy ?? '').toLowerCase() === 'reception' ||
          (b.source ?? '').toLowerCase() === 'reception' ||
          (b.department ?? '').toLowerCase() === 'reception' ||
          (b.billId ?? '').startsWith('B-') ||
          (b.billNumber ?? '').startsWith('B-') ||
          (b.notes ?? '').toLowerCase().includes('reception') ||
          (b.notes ?? '').toLowerCase().includes('appointment') ||
          b.consultationFee > 0;

        let matchesCreator = true;
        if (creatorFilter === 'Reception Only') {
          matchesCreator = isReception;
        } else if (creatorFilter === 'Other Departments') {
          matchesCreator = !isReception;
        }

        return matchesSearch && matchesStatus && matchesDate && matchesCreator;
      });
  }, [bills, search, statusFilter, dateFilter, startDate, endDate, creatorFilter, patients]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleViewSummary = async (billId: string) => {
    setSummaryOpen(true);
    setSummaryLoading(true);
    setSummaryBill(null);
    try {
      const detail = await fetchBillSummary(billId);
      if (detail) {
        if (!detail.patientName || detail.patientName === 'Unknown Patient') {
          const match = patients.find((p) => String(p.id) === String(detail.patientId));
          if (match) {
            detail.patientName = match.name;
          }
        }
        setSummaryBill(detail);
      } else {
        const local = bills.find((b) => b.billId === billId);
        if (local) {
          let resolvedName = local.patientName;
          if (!resolvedName || resolvedName === 'Unknown Patient') {
            const match = patients.find((p) => String(p.id) === String(local.patientId));
            if (match) resolvedName = match.name;
          }
          setSummaryBill({ ...local, patientName: resolvedName, additionalCharges: [] });
        }
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
      setSummaryOpen(false);
    } finally {
      setSummaryLoading(false);
    }
  };

  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState<string | null>(null);

  const handleDownloadInvoice = async (bill: ReceptionBill | BillSummaryDetail) => {
    const billId = bill.billNumber || bill.billId;
    setDownloadingInvoiceId(billId);
    try {
      let pdfBlob: Blob | null = null;
      try {
        const res = await getInvoicePdfApi(bill.billId);
        if (res && (res.data || res instanceof Blob)) {
          const rawData = res.data ?? res;
          pdfBlob = rawData instanceof Blob ? rawData : new Blob([rawData], { type: 'application/pdf' });
        }
      } catch {
        // Fallback for offline or local bills
      }

      if (!pdfBlob || pdfBlob.size < 50) {
        const invoiceContent = `================================================================
                    NEXACARE 360 HEALTHCARE
                    CONSULTATION INVOICE
================================================================
Bill Number    : ${billId}
Patient Name   : ${bill.patientName}
Patient ID     : ${bill.patientId}
Appointment ID : ${bill.appointmentId || '—'}
Bill Date      : ${bill.createdAt ? new Date(bill.createdAt).toLocaleDateString('en-IN') : '—'}
Payment Status : ${bill.paymentStatus}
Payment Mode   : ${bill.paymentMode || 'Cash'}
----------------------------------------------------------------
CHARGES BREAKDOWN:
  1. Consultation Fee   : Rs. ${bill.consultationFee.toLocaleString()}
  2. GST Rate (${bill.tax || 0}%)      : +Rs. ${(((bill.consultationFee) * (bill.tax || 0)) / 100).toLocaleString()}
  3. Discount (${bill.discountPercent || 0}%)    : -Rs. ${(bill.discount || 0).toLocaleString()}
----------------------------------------------------------------
TOTAL AMOUNT          : Rs. ${bill.totalAmount.toLocaleString()}
PAID AMOUNT           : Rs. ${(bill.paidAmount ?? (bill.paymentStatus === 'Paid' ? bill.totalAmount : 0)).toLocaleString()}
BALANCE AMOUNT        : Rs. ${(bill.balanceAmount ?? Math.max(0, bill.totalAmount - (bill.paidAmount ?? 0))).toLocaleString()}
================================================================
            Thank you for choosing NexaCare 360!
================================================================
`;
        pdfBlob = new Blob([invoiceContent], { type: 'text/plain;charset=utf-8' });
      }

      const url = window.URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      const isText = pdfBlob.type.includes('text/plain');
      link.setAttribute('download', `Invoice_${billId}.${isText ? 'txt' : 'pdf'}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showSuccess(`Invoice #${billId} downloaded successfully.`);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setDownloadingInvoiceId(null);
    }
  };

  const handleGenerate = async () => {
    if (!genPatientName.trim() || !genPatientId.trim() || !genFee.trim()) {
      setError('Patient selection and consultation fee are required.');
      return;
    }

    // Check if the patient has appointments, and require a completed appointment
    const allPatientAppts = appointments.filter((a) => {
      const selNum = Number(String(selectedPatientId).replace(/\D/g, ''));
      const aNum = Number(String(a.patientId).replace(/\D/g, ''));
      return (
        (!isNaN(selNum) && !isNaN(aNum) && selNum === aNum) ||
        String(a.patientId) === String(selectedPatientId) ||
        a.patientName.toLowerCase() === genPatientName.trim().toLowerCase()
      );
    });

    if (allPatientAppts.length > 0 && patientAppointments.length === 0) {
      toast.warning('Bills can only be generated after an appointment is completed.');
      setError('Bills can only be generated after an appointment is completed.');
      return;
    }

    if (!genAppointmentId) {
      toast.warning('Bills can only be generated for completed appointments.');
      setError('Bills can only be generated for completed appointments. Please select a completed appointment.');
      return;
    }

    const selectedAppt = appointments.find((a) => String(a.id) === String(genAppointmentId));
    const override = selectedAppt ? getVisitStatusOverride(String(selectedAppt.id)) : null;
    const statusStr = String(override || selectedAppt?.status || '').toLowerCase().trim();
    const isCompleted = statusStr === 'completed' || statusStr === 'checked_out' || statusStr === 'checked out' || statusStr === 'checked-out';

    if (!selectedAppt || !isCompleted) {
      toast.warning('Bills can only be generated for completed appointments.');
      setError('Bills can only be generated for completed appointments.');
      return;
    }

    // Check if the patient already has an active bill in the system
    const hasActiveBill = bills.some(
      (b) =>
        (b.patientId === genPatientId.trim() ||
          (b.patientName && b.patientName !== 'Unknown Patient' && b.patientName.toLowerCase() === genPatientName.trim().toLowerCase())) &&
        (b.paymentStatus === 'Pending' || b.paymentStatus === 'Partial')
    );

    if (hasActiveBill) {
      toast.warning('This patient already has an active bill.');
      setError('This patient already has an active bill.');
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
    setActionLoading(true);
    try {
      const created = await generateBillSummary({
        patientId: genPatientId.trim(),
        patientName: genPatientName.trim(),
        appointmentId: genAppointmentId.trim() || undefined,
        consultationFee: fee,
        tax: gstRate,
        discountPercent,
        discount,
        paidAmount: Number(genPaidAmount) || 0,
        paymentMode: genPaymentMode,
        refundAmount: Number(genRefundAmount) || 0,
        refundReason: genRefundReason.trim() || undefined,
        refundMode: genRefundMode,
      });
      if (created) {
        showSuccess(`Bill summary generated for ${created.patientName}`);
        handleCloseGenerateModal();
        await loadBills(false);
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendToBilling = async (billId: string) => {
    setActionLoading(true);
    setError(null);
    try {
      const success = await sendBillToBillingDepartment(billId);
      if (success) {
        setBills((prev) =>
          prev.map((b) => (b.billId === billId ? { ...b, sentToBilling: true } : b))
        );
        showSuccess('Bill sent to Billing Department');
      } else {
        setError('Failed to update bill status on the backend. Please verify database schema and try again.');
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (role !== 'reception' && role !== 'pharmacy' && role !== 'admin') {
    return <Navigate to={`/${role}/dashboard`} replace />;
  }

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      <PageHeader
        title="Basic Billing Information"
        subtitle="View consultation charges and forward bill information to the Billing Department"
      />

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

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Today's Total Bills" value={`${stats.totalBills}`} hint="Bills created today" icon={Receipt} />
        <StatCard title="Today's Pending Payments" value={`${stats.pendingPayments}`} hint="Awaiting payment today" icon={Wallet} />
        <StatCard title="Today's Paid Bills" value={`${stats.paidBills}`} hint="Fully paid today" icon={FileText} />
        <StatCard
          title="Today's Revenue"
          value={`Rs. ${stats.todayRevenue.toLocaleString()}`}
          hint="Paid revenue today"
          icon={IndianRupee}
        />
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 space-y-4 shadow-sm">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
            <SearchFilterBar
              searchValue={search}
              onSearchChange={setSearch}
              placeholder="Search bills, patients, appointments..."
              filters={[
                {
                  label: 'Created By',
                  value: creatorFilter,
                  options: CREATOR_FILTERS,
                  onChange: setCreatorFilter,
                },
                {
                  label: 'Payment',
                  value: statusFilter,
                  options: PAYMENT_FILTERS,
                  onChange: setStatusFilter,
                },
                {
                  label: 'Date',
                  value: dateFilter,
                  options: DATE_FILTERS,
                  onChange: setDateFilter,
                },
              ]}
            />

            {(dateFilter === 'Custom' || startDate || endDate) && (
              <div className="flex items-center gap-2 flex-wrap text-xs text-slate-300 bg-black/20 px-2.5 py-1 rounded-xl border border-white/10">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-500">From</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase font-bold text-slate-500">To</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-slate-900 border border-white/10 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {(search || creatorFilter !== 'Reception Only' || statusFilter !== 'All' || dateFilter !== 'All' || startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCreatorFilter('Reception Only');
                  setStatusFilter('All');
                  setDateFilter('All');
                  setStartDate('');
                  setEndDate('');
                }}
                className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold underline cursor-pointer transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadBills()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleOpenGenerateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white font-bold text-xs px-4 py-2 shadow-lg shadow-indigo-500/25 cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <FileText size={14} className="text-white" />
              Generate Bill Summary
            </button>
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
            emptyText="No bills found. Generate a bill summary to get started."
            columns={[
              {
                key: 'srNo',
                header: 'Sr. No.',
                className: 'w-14 whitespace-nowrap text-slate-500 font-bold',
                render: (_, __, rowIndex) => <span className="font-semibold text-slate-700">{rowIndex}</span>,
              },
              {
                key: 'id',
                header: 'Bill Number',
                render: (row) => <span className="font-bold text-slate-900">{row.billNumber || row.billId}</span>,
              },
              { key: 'patient', header: 'Patient Name', render: (row) => row.patientName },
              { key: 'appt', header: 'APPT ID', render: (row) => row.appointmentId ?? '—' },
              {
                key: 'date',
                header: 'Bill Date',
                render: (row) => {
                  if (!row.createdAt) return <span className="text-slate-400">—</span>;
                  try {
                    const d = parseApiDate(row.createdAt);
                    if (!d || isNaN(d.getTime())) return <span className="text-slate-600 font-medium">{row.createdAt}</span>;
                    return (
                      <span className="text-slate-600 font-medium text-xs">
                        {new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(d)}
                      </span>
                    );
                  } catch {
                    return <span className="text-slate-600 font-medium">{row.createdAt}</span>;
                  }
                },
              },
              {
                key: 'fee',
                header: 'Consultation Fee',
                render: (row) => `Rs. ${row.consultationFee.toLocaleString()}`,
              },
              {
                key: 'total',
                header: 'Total Amount',
                render: (row) => `Rs. ${row.totalAmount.toLocaleString()}`,
              },
              {
                key: 'paid',
                header: 'Paid Amount',
                render: (row) => {
                  const paid = (row.paidAmount !== undefined && row.paidAmount !== null && row.paidAmount > 0)
                    ? row.paidAmount
                    : (row.paymentStatus === 'Paid' ? row.totalAmount : 0);
                  return <span className="font-mono text-emerald-600 font-bold">Rs. {paid.toLocaleString()}</span>;
                },
              },
              {
                key: 'balance',
                header: 'Balance Amount',
                render: (row) => {
                  const paid = (row.paidAmount !== undefined && row.paidAmount !== null && row.paidAmount > 0)
                    ? row.paidAmount
                    : (row.paymentStatus === 'Paid' ? row.totalAmount : 0);
                  const bal = (row.paymentStatus === 'Paid' || row.paymentStatus === 'Cancelled')
                    ? 0
                    : (row.balanceAmount !== undefined && row.balanceAmount !== null ? Math.max(0, row.balanceAmount) : Math.max(0, row.totalAmount - paid));
                  return (
                    <span className={`font-mono font-bold ${bal > 0 ? 'text-amber-600 font-bold' : 'text-slate-500'}`}>
                      Rs. {bal.toLocaleString()}
                    </span>
                  );
                },
              },
              {
                key: 'createdBy',
                header: 'Created By',
                render: (row) => {
                  const isReception =
                    (row.createdBy ?? '').toLowerCase() === 'reception' ||
                    (row.source ?? '').toLowerCase() === 'reception' ||
                    (row.department ?? '').toLowerCase() === 'reception' ||
                    (row.billId ?? '').startsWith('B-') ||
                    (row.billNumber ?? '').startsWith('B-') ||
                    (row.notes ?? '').toLowerCase().includes('reception') ||
                    (row.notes ?? '').toLowerCase().includes('appointment') ||
                    row.consultationFee > 0;
                  return (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isReception ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}>
                      {isReception ? 'Reception' : 'Pharmacy / Billing'}
                    </span>
                  );
                },
              },
              { key: 'status', header: 'Payment Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
              {
                key: 'actions',
                header: 'Actions',
                className: 'whitespace-nowrap min-w-[145px]',
                render: (row) => {
                  const isOverdue = String(row.paymentStatus || '').toLowerCase() === 'overdue';
                  const isDownloading = downloadingInvoiceId === (row.billNumber || row.billId);
                  return (
                    <div className="flex items-center gap-1.5 whitespace-nowrap min-w-[145px]">
                      <ViewActionButton
                        onClick={() => handleViewSummary(row.billId)}
                        title="View Summary"
                      />
                      <button
                        type="button"
                        disabled={isDownloading}
                        onClick={() => handleDownloadInvoice(row)}
                        title="Download Invoice"
                        className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 hover:text-emerald-800 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0 disabled:opacity-50"
                      >
                        {isDownloading ? (
                          <Loader2 size={13} className="animate-spin text-emerald-600" />
                        ) : (
                          <Download size={13} className="text-emerald-600" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(row)}
                        title="Edit Billing"
                        className="p-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 hover:text-indigo-800 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0"
                      >
                        <Pencil size={13} className="text-indigo-600" />
                      </button>
                      {isOverdue && (
                        <button
                          type="button"
                          onClick={() => handleCancelOverdueBill(row)}
                          title="Cancel Overdue Bill"
                          className="p-1.5 rounded-lg border border-rose-500/20 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 transition-all cursor-pointer active:scale-95 shadow-2xs shrink-0"
                        >
                          <XCircle size={12} />
                        </button>
                      )}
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
      />

      {generateOpen && (
        <>
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40" onClick={handleCloseGenerateModal} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[440px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">Generate Bill Summary</h3>
            <div className="space-y-3 text-xs text-slate-700">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Patient *</label>
                <SearchableSelect
                  options={patientOptions}
                  value={selectedPatientId}
                  onChange={handlePatientChange}
                  placeholder="Select a patient..."
                  searchPlaceholder="Search patient by name, ID or phone..."
                  emptyText="No matching patients found"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
                  Appointment {selectedPatientId && patientAppointments.length > 0 && <span className="text-emerald-600 font-semibold">(Completed Only)</span>}
                </label>
                <select
                  value={genAppointmentId}
                  onChange={(e) => handleAppointmentChange(e.target.value)}
                  disabled={!selectedPatientId || patientAppointments.length === 0}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {!selectedPatientId
                      ? 'Select a patient first'
                      : patientAppointments.length === 0
                      ? 'No completed appointments available for this patient'
                      : 'Select Completed Appointment'}
                  </option>
                  {patientAppointments.map((a) => {
                    let docName = a.doctorName || '';
                    if (!docName || docName.includes('#') || docName.toLowerCase().includes('unknown') || docName.toLowerCase().includes('undefined') || /^(Dr\.\s*)?\d+$/.test(docName.trim())) {
                      const d = doctors.find((doc) => String(doc.id) === String(a.doctorId));
                      if (d) {
                        docName = d.name;
                      } else {
                        docName = doctors.length > 0 ? doctors[0].name : (a.doctorName || 'Doctor');
                      }
                    }
                    return (
                      <option key={a.id} value={a.id}>
                        {a.date} at {a.time} ({a.type} - {docName})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Consultation Fee (Rs.) *</label>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="500"
                  value={genFee}
                  onKeyDown={blockInvalidNumberKeys}
                  disabled={Boolean(genAppointmentId)}
                  onChange={(e) => {
                    if (genAppointmentId) return;
                    const clean = e.target.value.replace(/[^0-9.]/g, '');
                    const parts = clean.split('.');
                    if (parts.length > 2) return;
                    setGenFee(clean);
                    const feeNum = Number(clean) || 0;
                    const percent = Number(genDiscountPercent) || 0;
                    if (feeNum > 0 && percent >= 0) {
                      const calculatedAmount = (feeNum * percent) / 100;
                      setGenDiscount(calculatedAmount > 0 ? String(Math.round(calculatedAmount * 100) / 100) : '0');
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white shadow-2xs font-mono disabled:opacity-75 disabled:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-200"
                />
                <p className="text-[10px] text-slate-400 mt-1 font-medium">
                  {genAppointmentId ? 'Locked from selected appointment / doctor fee.' : 'Auto-set from doctor fee or enter manually.'}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">GST Rate (%)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={genTax}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleTaxChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Discount (%)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={genDiscountPercent}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleDiscountPercentChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Discount (Rs.)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={genDiscount}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleDiscountChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white font-mono"
                  />
                </div>
              </div>

              {/* Calculated Payable Amount Breakdown Table */}
              {(() => {
                const f = Number(genFee) || 0;
                const d = Number(genDiscount) || 0;
                const dp = Number(genDiscountPercent) || 0;
                const t = Number(genTax) || 0;
                const net = Math.max(0, f - d);
                const gstAmt = (f * t) / 100;
                const totalPayable = Math.max(0, Math.round((net + gstAmt) * 100) / 100);
                return (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/90 overflow-hidden shadow-2xs">
                    <div className="bg-slate-100/90 px-3 py-1.5 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Payable Amount Calculation Table</span>
                      <span className="text-[9px] font-mono text-indigo-600 font-semibold bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded-md">Live Calculation</span>
                    </div>
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-white/50 text-[10px] text-slate-500 uppercase tracking-wider">
                          <th className="px-3 py-1.5 font-bold">Applied Value</th>
                          <th className="px-3 py-1.5 font-bold text-right">Rate</th>
                          <th className="px-3 py-1.5 font-bold text-right">Amount (Rs.)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/60 bg-white">
                        <tr>
                          <td className="px-3 py-1.5 font-medium text-slate-800">1. Consultation Fee</td>
                          <td className="px-3 py-1.5 font-mono text-right text-slate-400">—</td>
                          <td className="px-3 py-1.5 font-mono font-semibold text-right text-slate-900">Rs. {f.toLocaleString()}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1.5 font-medium text-emerald-800">2. Discounted Amount</td>
                          <td className="px-3 py-1.5 font-mono text-right text-emerald-600 font-medium">{dp > 0 ? `${dp}%` : '0%'}</td>
                          <td className="px-3 py-1.5 font-mono font-bold text-right text-emerald-600">{d > 0 ? `-Rs. ${d.toLocaleString()}` : 'Rs. 0'}</td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1.5 font-medium text-indigo-800">3. GST Percent Amount</td>
                          <td className="px-3 py-1.5 font-mono text-right text-indigo-600 font-medium">{t > 0 ? `${t}%` : '0%'}</td>
                          <td className="px-3 py-1.5 font-mono font-semibold text-right text-indigo-600">{gstAmt > 0 ? `+Rs. ${(Math.round(gstAmt * 100) / 100).toLocaleString()}` : 'Rs. 0'}</td>
                        </tr>
                        <tr className="bg-indigo-50/80 font-bold border-t-2 border-indigo-200">
                          <td className="px-3 py-2 text-indigo-950 uppercase text-[10px] tracking-wider">4. Total Payable Amount</td>
                          <td className="px-3 py-2 font-mono text-right text-indigo-700 text-[10px]">Net</td>
                          <td className="px-3 py-2 font-mono text-right text-xs text-indigo-700 font-black">Rs. {totalPayable.toLocaleString()}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              {/* Payment Collection & Refund Options while Bill Generating */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Payment Collection & Refund</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    (Number(genPaidAmount || 0) - Number(genRefundAmount || 0)) >= (Math.max(0, (Number(genFee) || 0) - (Number(genDiscount) || 0)) + (((Number(genFee) || 0) * (Number(genTax) || 0)) / 100)) && (Number(genFee) || 0) > 0
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : (Number(genPaidAmount || 0) - Number(genRefundAmount || 0)) > 0
                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                      : 'bg-slate-200 text-slate-700'
                  }`}>
                    Status: {(Number(genPaidAmount || 0) - Number(genRefundAmount || 0)) >= (Math.max(0, (Number(genFee) || 0) - (Number(genDiscount) || 0)) + (((Number(genFee) || 0) * (Number(genTax) || 0)) / 100)) && (Number(genFee) || 0) > 0 ? 'Paid' : ((Number(genPaidAmount || 0) - Number(genRefundAmount || 0)) > 0 ? 'Partial' : 'Pending')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Collect Payment (Rs.)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0"
                      value={genPaidAmount}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={(e) => setGenPaidAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono text-emerald-700 font-bold focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Payment Mode</label>
                    <select
                      value={genPaymentMode}
                      onChange={(e) => setGenPaymentMode(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 font-medium cursor-pointer"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Debit Card">Debit Card</option>
                      <option value="Credit Card">Credit Card</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Refund Amount (Rs.)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        value={genRefundAmount}
                        onKeyDown={blockInvalidNumberKeys}
                        onChange={(e) => setGenRefundAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono text-rose-700 font-bold focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Refund Mode</label>
                      <select
                        value={genRefundMode}
                        onChange={(e) => setGenRefundMode(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 font-medium cursor-pointer"
                      >
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Debit Card">Debit Card</option>
                        <option value="Credit Card">Credit Card</option>
                      </select>
                    </div>
                  </div>
                  {Number(genRefundAmount) > 0 && (
                    <input
                      type="text"
                      placeholder="Reason for refund..."
                      value={genRefundReason}
                      onChange={(e) => setGenRefundReason(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  )}
                </div>
              </div>
              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={handleCloseGenerateModal}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs py-2.5 px-4 transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleGenerate}
                  className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 hover:from-indigo-500 hover:to-indigo-700 text-white font-bold text-xs py-2.5 px-4 shadow-[0_4px_14px_0_rgba(99,102,241,0.39)] hover:shadow-[0_6px_20px_rgba(99,102,241,0.55)] border border-indigo-500/30 active:scale-95 transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {actionLoading ? (
                    <span className="flex items-center justify-center gap-1.5">
                      <Loader2 size={13} className="animate-spin text-white" /> Generating...
                    </span>
                  ) : (
                    'Generate'
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {editModalOpen && editingBill && (
        <>
          <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-40" onClick={() => setEditModalOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[480px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Edit Billing Information</h3>
                <p className="text-[11px] text-slate-500 font-mono mt-0.5">Bill #{editingBill.billNumber || editingBill.billId}</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                {editingBill.patientName}
              </span>
            </div>

            <div className="space-y-3.5 text-xs text-slate-700">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1 mb-1">
                  <span>Consultation Fee (Rs.) *</span>
                  <Lock size={11} className="text-slate-400" />
                </label>
                <input
                  type="text"
                  readOnly
                  disabled
                  placeholder="500"
                  value={editFee}
                  className="w-full bg-slate-100/80 border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold text-slate-500 shadow-2xs font-mono cursor-not-allowed select-none opacity-85"
                />
                <p className="text-[10px] text-slate-400 mt-1 font-medium flex items-center gap-1">
                  <Lock size={10} className="text-slate-400 shrink-0" />
                  <span>Consultation fee is locked and cannot be edited.</span>
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">GST Rate (%)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={editTax}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleEditTaxChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Discount (%)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={editDiscountPercent}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleEditDiscountPercentChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Discount (Rs.)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={editDiscount}
                    onKeyDown={blockInvalidNumberKeys}
                    onChange={(e) => handleEditDiscountChange(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white font-mono"
                  />
                </div>
              </div>

              {/* Payment Collection & Refund Options for Edit Billing */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Payment Collection & Refund</div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Collect Payment (Rs.)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0"
                      value={editPaidAmount}
                      onKeyDown={blockInvalidNumberKeys}
                      onChange={(e) => setEditPaidAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono text-emerald-700 font-bold focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Payment Mode</label>
                    <select
                      value={editPaymentMode}
                      onChange={(e) => setEditPaymentMode(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 font-medium cursor-pointer"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Debit Card">Debit Card</option>
                      <option value="Credit Card">Credit Card</option>
                    </select>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Refund Amount (Rs.)</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        value={editRefundAmount}
                        onKeyDown={blockInvalidNumberKeys}
                        onChange={(e) => setEditRefundAmount(e.target.value.replace(/[^0-9.]/g, ''))}
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-mono text-rose-700 font-bold focus:outline-none focus:border-rose-500"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Refund Mode</label>
                      <select
                        value={editRefundMode}
                        onChange={(e) => setEditRefundMode(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 font-medium cursor-pointer"
                      >
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Debit Card">Debit Card</option>
                        <option value="Credit Card">Credit Card</option>
                      </select>
                    </div>
                  </div>
                  {Number(editRefundAmount) > 0 && (
                    <input
                      type="text"
                      placeholder="Reason for refund..."
                      value={editRefundReason}
                      onChange={(e) => setEditRefundReason(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Payment Status</label>
                <select
                  value={editPaymentStatus}
                  onChange={(e) => setEditPaymentStatus(e.target.value as ReceptionPaymentStatus)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                >
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                  <option value="Partial">Partial</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Overdue">Overdue</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Optional billing notes..."
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-600 focus:bg-white"
                />
              </div>

              <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 space-y-1.5 text-xs text-slate-800">
                <div className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider mb-1 border-b border-indigo-100 pb-1">
                  Payable Amount Breakdown
                </div>
                <div className="flex justify-between items-center text-slate-600">
                  <span>1. Consultation Fee:</span>
                  <span className="font-mono font-semibold text-slate-900">
                    Rs. {(Number(editFee) || 0).toLocaleString()}
                  </span>
                </div>
                {Number(editDiscount) > 0 && (
                  <div className="flex justify-between items-center text-emerald-700 font-medium">
                    <span>2. Discounted Amount ({editDiscountPercent}%):</span>
                    <span className="font-mono font-bold">
                      -Rs. {(Number(editDiscount) || 0).toLocaleString()}
                    </span>
                  </div>
                )}
                {Number(editTax) > 0 && (
                  <div className="flex justify-between items-center text-slate-600">
                    <span>3. GST Percent Amount ({editTax}%):</span>
                    <span className="font-mono font-semibold text-indigo-700">
                      +Rs. {(Math.round((((Number(editFee) || 0) * (Number(editTax) || 0)) / 100) * 100) / 100).toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center text-slate-900 pt-1.5 border-t border-indigo-200/80 font-bold">
                  <span className="text-xs uppercase tracking-wide text-indigo-950">4. Total Payable Amount:</span>
                  <span className="font-mono text-sm text-indigo-700 font-black">
                    Rs. {(
                      Math.max(0, (Number(editFee) || 0) - (Number(editDiscount) || 0)) +
                      (((Number(editFee) || 0) * (Number(editTax) || 0)) / 100)
                    ).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditModalOpen(false);
                    setEditingBill(null);
                  }}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-xs py-2.5 px-4 transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleSaveEdit}
                  className="flex-1 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-indigo-800 hover:from-indigo-500 hover:to-indigo-700 text-white font-bold text-xs py-2.5 px-4 shadow-[0_4px_14px_0_rgba(99,102,241,0.39)] hover:shadow-[0_6px_20px_rgba(99,102,241,0.55)] border border-indigo-500/30 active:scale-95 transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {actionLoading ? (
                    <span className="flex items-center justify-center gap-1.5">
                      <Loader2 size={13} className="animate-spin text-white" /> Saving...
                    </span>
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </ResponsiveLayout>
  );
}
