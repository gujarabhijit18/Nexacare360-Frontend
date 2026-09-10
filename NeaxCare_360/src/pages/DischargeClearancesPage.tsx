import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
  Copy,
  Check,
  AlertTriangle,
  Printer,
  CheckCheck,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { PageHeader } from '@/components/layout/PageHeader';
import { useToast } from '@/hooks/useToast';
import { showApiError } from '@/utils/showApiError';
import {
  getActiveDischargesApi,
  getFinalBillsApi,
  getDischargeByIdApi,
  getDischargeByAppointmentIdApi,
  getClearanceStatusApi,
  clearPharmacyApi,
  getFinalBillApi,
  generateFinalBillApi,
  clearBillingApi,
  clearPaymentApi,
  approveDischargeiApi,
  getGatePassApi,
  initiateDischargeApi,
} from '@/api/discharge.api';
import {
  ActiveDischarge,
  ClearanceStatus,
  FinalBill,
  FinalBillListItem,
  GatePass,
  InitiateDischargePayload,
  ProcedureCharge,
} from '@/types/discharge';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { DialogDescription } from '@radix-ui/react-dialog';

// Utility functions
const formatDateTime = (isoString: string | null | undefined): string => {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return isoString;
  }
};

const formatCurrency = (amount: number | undefined | null): string => {
  if (amount === null || amount === undefined) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

const formatDate = (isoString: string | null | undefined): string => {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
    }).format(date);
  } catch {
    return isoString;
  }
};

// Status badge component
const StatusBadge = ({
  status,
  value,
}: {
  status: boolean | string;
  value?: string;
}) => {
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
              : 'bg-gray-100 text-gray-800'
      }`}
    >
      {isCompleted && <CheckCircle className="w-4 h-4" />}
      {isPending && <Clock className="w-4 h-4" />}
      {isFailed && <XCircle className="w-4 h-4" />}
      {value || (isCompleted ? 'Cleared' : isPending ? 'Pending' : 'Not Started')}
    </span>
  );
};

// Statistics card component
const StatCard = ({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  color: string;
}) => (
  <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-gray-600 font-medium">{label}</p>
        <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
      </div>
      <div className={`${color} p-3 rounded-lg`}>{Icon}</div>
    </div>
  </div>
);

// Clearance workflow stepper with progress bar
const ClearanceWorkflow = ({ clearance }: { clearance: ClearanceStatus }) => {
  const steps = [
    {
      id: 'pharmacy',
      title: 'Pharmacy Clearance',
      icon: Pill,
      cleared: clearance.pharmacy_cleared,
      timestamp: clearance.pharmacy_cleared_at,
      description: 'Verify returned/unbilled medications',
    },
    {
      id: 'billing',
      title: 'Billing Clearance',
      icon: Receipt,
      cleared: clearance.billing_cleared,
      timestamp: clearance.billing_cleared_at,
      description: 'Verify billing details',
    },
    {
      id: 'payment',
      title: 'Payment Clearance',
      icon: CreditCard,
      cleared: clearance.payment_cleared,
      timestamp: clearance.payment_cleared_at,
      description: 'Record payment details',
    },
    {
      id: 'doctor',
      title: 'Doctor Approval',
      icon: UserCheck,
      cleared: clearance.doctor_approved,
      timestamp: clearance.doctor_approved_at,
      description: 'Doctor final sign-off',
    },
    {
      id: 'gate',
      title: 'Gate Pass Ready',
      icon: BadgeCheck,
      cleared: clearance.ready_for_discharge,
      timestamp: null,
      description: 'Generate gate pass',
    },
  ];

  const completedSteps = steps.filter((s) => s.cleared).length;
  const progressPercent = (completedSteps / steps.length) * 100;

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-gray-900">Discharge Progress</h3>
          <span className="text-sm font-medium text-gray-600">
            {completedSteps}/{steps.length} completed
          </span>
        </div>
        <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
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
          return (
            <div key={step.id}>
              <div className="flex items-start gap-4 p-3 rounded-lg hover:bg-gray-50 transition-colors">
                <div
                  className={`flex items-center justify-center w-10 h-10 rounded-full flex-shrink-0 transition-all ${
                    step.cleared
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-400'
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
                      step.cleared ? 'text-gray-900' : 'text-gray-600'
                    }`}
                  >
                    {step.title}
                  </p>
                  <p className="text-sm text-gray-500">{step.description}</p>
                  {step.cleared && step.timestamp && (
                    <p className="text-xs text-green-600 mt-1">
                      ✓ Completed {formatDateTime(step.timestamp)}
                    </p>
                  )}
                </div>
              </div>
              {idx < steps.length - 1 && step.cleared && (
                <div className="ml-5 h-4 border-l-2 border-green-300 my-1" />
              )}
              {idx < steps.length - 1 && !step.cleared && (
                <div className="ml-5 h-4 border-l-2 border-gray-200 my-1" />
              )}
            </div>
          );
        })}
      </div>

      <div
        className={`mt-6 p-4 rounded-lg border ${
          clearance.ready_for_discharge
            ? 'bg-green-50 border-green-200'
            : 'bg-blue-50 border-blue-200'
        }`}
      >
        <div className="flex items-start gap-2">
          {clearance.ready_for_discharge ? (
            <CheckCheck className="w-5 h-5 text-green-700 flex-shrink-0 mt-0.5" />
          ) : (
            <Info className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" />
          )}
          <div className={`text-sm ${clearance.ready_for_discharge ? 'text-green-800' : 'text-blue-800'}`}>
            <p className="font-medium mb-1">Status:</p>
            <p>
              {clearance.ready_for_discharge
                ? '✓ Ready for discharge! Patient can now proceed to gate.'
                : '⚠ Complete all clearances before final approval.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Main Page
const DischargeClearancesPage: React.FC = () => {
  const toast = useToast();
  const isMobile = useMediaQuery('(max-width: 768px)');

  // State
  const [activeDischarges, setActiveDischarges] = useState<ActiveDischarge[]>([]);
  const [finalBills, setFinalBills] = useState<FinalBillListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState<'active' | 'bills'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedDischargeId, setSelectedDischargeId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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
  const [clearBillingDlgOpen, setClearBillingDlgOpen] = useState(false);
  const [clearPaymentDlgOpen, setClearPaymentDlgOpen] = useState(false);
  const [approveDlgOpen, setApproveDlgOpen] = useState(false);
  const [appointmentSearchDlgOpen, setAppointmentSearchDlgOpen] = useState(false);
  const [apiDetailsDlgOpen, setApiDetailsDlgOpen] = useState(false);

  // Form states
  const [initiateForm, setInitiateForm] = useState<InitiateDischargePayload>({
    appointment_id: 0,
    diagnosis_at_discharge: '',
    treatment_summary: '',
    condition_on_discharge: 'Stable',
    post_medications: '',
    home_care_instructions: '',
    follow_up_date: '',
    discharge_notes: '',
  });

  const [appointmentSearchId, setAppointmentSearchId] = useState('');
  const [pharmacyNotes, setPharmacyNotes] = useState('');
  const [billingNotes, setBillingNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'upi' | 'bank_transfer' | 'other'>('cash');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  const [billForm, setBillForm] = useState({
    discount_amount: 0,
    additional_doctor_visits: 0,
    gst_rate: 18,
    include_prior_opd_balance: false,
    notes: '',
    procedure_charges: [] as ProcedureCharge[],
  });

  const [pendingAction, setPendingAction] = useState<string>('');

  // Fetch active discharges
  const fetchActiveDischarges = useCallback(async () => {
    try {
      const response = await getActiveDischargesApi();
      setActiveDischarges(response.data || []);
    } catch (error) {
      showApiError(error, 'Failed to load active discharges');
    }
  }, []);

  // Fetch final bills
  const fetchFinalBills = useCallback(async () => {
    try {
      const response = await getFinalBillsApi({ skip: 0, limit: 50 });
      setFinalBills(response.data?.items || []);
    } catch (error) {
      showApiError(error, 'Failed to load final bills');
    }
  }, []);

  // Load discharge detail
  const loadDischargeDetail = useCallback(async (dischargeId: number) => {
    setDrawerLoading(true);
    try {
      const [dischargeRes, clearanceRes, billRes] = await Promise.all([
        getDischargeByIdApi(dischargeId),
        getClearanceStatusApi(dischargeId),
        getFinalBillApi(dischargeId).catch(() => null),
      ]);

      setDischarge(dischargeRes.data);
      setClearance(clearanceRes.data);

      if (billRes && billRes.data) {
        setFinalBill(billRes.data);
      } else {
        setFinalBill(null);
      }

      // Fetch gate pass if approved
      if (clearanceRes.data.doctor_approved) {
        try {
          const gateRes = await getGatePassApi(dischargeId);
          setGatePass(gateRes.data);
        } catch {
          setGatePass(null);
        }
      } else {
        setGatePass(null);
      }

      setDrawerOpen(true);
    } catch (error) {
      showApiError(error, 'Failed to load discharge details');
    } finally {
      setDrawerLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchActiveDischarges(), fetchFinalBills()]);
      setLoading(false);
    };
    loadData();
  }, [fetchActiveDischarges, fetchFinalBills]);

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchActiveDischarges(), fetchFinalBills()]);
    setRefreshing(false);
    toast.toast.success('Data refreshed successfully');
  };

  // Initiate discharge
  const handleInitiateDischarge = async () => {
    if (!initiateForm.appointment_id) {
      toast.toast.error('Please enter appointment ID');
      return;
    }
    setPendingAction('initiate');
    try {
      const response = await initiateDischargeApi(initiateForm);
      toast.toast.success('Discharge initiated successfully');
      setInitiateDischargeDlgOpen(false);
      setInitiateForm({
        appointment_id: 0,
        diagnosis_at_discharge: '',
        treatment_summary: '',
        condition_on_discharge: 'Stable',
        post_medications: '',
        home_care_instructions: '',
        follow_up_date: '',
        discharge_notes: '',
      });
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
      await clearPharmacyApi(selectedDischargeId, { notes: pharmacyNotes });
      toast.toast.success('Pharmacy clearance completed');
      setClearPharmacyDlgOpen(false);
      setPharmacyNotes('');
      await loadDischargeDetail(selectedDischargeId);
      await fetchActiveDischarges();
    } catch (error) {
      showApiError(error, 'Failed to clear pharmacy');
    } finally {
      setPendingAction('');
    }
  };

  // Generate final bill
  const handleGenerateBill = async () => {
    if (!selectedDischargeId) return;
    setPendingAction('bill');
    try {
      const payload = {
        discount_amount: billForm.discount_amount,
        additional_doctor_visits: billForm.additional_doctor_visits,
        gst_rate: billForm.gst_rate,
        procedure_charges: billForm.procedure_charges,
        include_prior_opd_balance: billForm.include_prior_opd_balance,
        notes: billForm.notes,
      };
      await generateFinalBillApi(selectedDischargeId, payload);
      toast.toast.success('Final bill generated successfully');
      setGenerateBillDlgOpen(false);
      setBillForm({
        discount_amount: 0,
        additional_doctor_visits: 0,
        gst_rate: 18,
        include_prior_opd_balance: false,
        notes: '',
        procedure_charges: [],
      });
      await loadDischargeDetail(selectedDischargeId);
      await fetchActiveDischarges();
      await fetchFinalBills();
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
      await clearBillingApi(selectedDischargeId, { notes: billingNotes });
      toast.toast.success('Billing clearance completed');
      setClearBillingDlgOpen(false);
      setBillingNotes('');
      await loadDischargeDetail(selectedDischargeId);
      await fetchActiveDischarges();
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
      toast.toast.error('Transaction reference is required for non-cash payments');
      return;
    }
    setPendingAction('payment');
    try {
      await clearPaymentApi(selectedDischargeId, {
        payment_method: paymentMethod,
        transaction_ref: transactionRef,
        notes: paymentNotes,
      });
      toast.toast.success('Payment clearance completed');
      setClearPaymentDlgOpen(false);
      setPaymentMethod('cash');
      setTransactionRef('');
      setPaymentNotes('');
      await loadDischargeDetail(selectedDischargeId);
      await fetchActiveDischarges();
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
      toast.toast.error('All clearances must be completed before approval');
      return;
    }
    setPendingAction('approve');
    try {
      await approveDischargeiApi(selectedDischargeId);
      toast.toast.success('Discharge approved successfully');
      setApproveDlgOpen(false);
      await loadDischargeDetail(selectedDischargeId);
      await fetchActiveDischarges();
    } catch (error) {
      showApiError(error, 'Failed to approve discharge');
    } finally {
      setPendingAction('');
    }
  };

  // Find discharge by appointment
  const handleFindByAppointment = async () => {
    if (!appointmentSearchId) {
      toast.toast.error('Please enter appointment ID');
      return;
    }
    setPendingAction('search');
    try {
      const response = await getDischargeByAppointmentIdApi(
        Number(appointmentSearchId)
      );
      setSelectedDischargeId(response.data.id);
      setAppointmentSearchDlgOpen(false);
      setAppointmentSearchId('');
      await loadDischargeDetail(response.data.id);
    } catch (error) {
      showApiError(error, 'Discharge not found for this appointment');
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
              <div class="title">🏥 GATE PASS</div>
              <div class="subtitle">Hospital Discharge Authorization</div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">Gate Pass #:</span>
                <span class="value">${gatePass.gate_pass_number}</span>
              </div>
              <div class="field">
                <span class="label">Discharge #:</span>
                <span class="value">${gatePass.discharge_number}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">Patient:</span>
                <span class="value">${gatePass.patient_name}</span>
              </div>
              <div class="field">
                <span class="label">Patient Code:</span>
                <span class="value">${gatePass.patient_code}</span>
              </div>
              <div class="field">
                <span class="label">Doctor:</span>
                <span class="value">${gatePass.doctor_name}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">Ward:</span>
                <span class="value">${gatePass.ward_name}</span>
              </div>
              <div class="field">
                <span class="label">Bed:</span>
                <span class="value">${gatePass.bed_number}</span>
              </div>
              <div class="field">
                <span class="label">Admission:</span>
                <span class="value">${formatDate(gatePass.admission_date)}</span>
              </div>
              <div class="field">
                <span class="label">Discharge:</span>
                <span class="value">${formatDate(gatePass.discharge_date)}</span>
              </div>
            </div>
            <div class="section">
              <div class="field">
                <span class="label">Payment Status:</span>
                <span class="value">${gatePass.payment_status}</span>
              </div>
              <div class="field">
                <span class="label">Authorized By:</span>
                <span class="value">${gatePass.authorized_by}</span>
              </div>
              <div class="field">
                <span class="label">Issued At:</span>
                <span class="value">${formatDateTime(gatePass.issued_at)}</span>
              </div>
            </div>
            <div class="footer">
              <p>This gate pass authorizes the patient to proceed to the hospital exit.</p>
              <p>Date Printed: ${new Date().toLocaleString()}</p>
            </div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 250);
  };

  // Calculate statistics
  const stats = useMemo(() => {
    return {
      active: activeDischarges.length,
      pharmacyPending: activeDischarges.filter((d) => !d.pharmacy_cleared).length,
      billingPending: activeDischarges.filter((d) => !d.billing_cleared).length,
      paymentPending: activeDischarges.filter((d) => !d.payment_cleared).length,
      ready: activeDischarges.filter(
        (d) =>
          d.pharmacy_cleared &&
          d.billing_cleared &&
          d.payment_cleared &&
          d.doctor_approved
      ).length,
    };
  }, [activeDischarges]);

  // Filter active discharges
  const filteredDischarges = useMemo(() => {
    let result = activeDischarges;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.discharge_number.toLowerCase().includes(q) ||
          d.patient_id.toString().includes(q) ||
          d.appointment_id.toString().includes(q) ||
          d.doctor_id.toString().includes(q) ||
          d.bed_id.toString().includes(q)
      );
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
  }, [activeDischarges, searchQuery, statusFilter]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <PageHeader
        title="Discharge & Clearances"
        subtitle="Manage inpatient discharge, clearances, billing and final gate approval."
        action={
          <div className="flex items-center gap-3">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
            >
              <RefreshCw
                className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`}
              />
            </button>
            <div className="hidden md:block relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <button
              onClick={() => setInitiateDischargeDlgOpen(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Initiate Discharge</span>
            </button>
          </div>
        }
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Statistics */}
        {!isMobile && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
            <StatCard
              label="Active Discharges"
              value={stats.active}
              icon={<LogOut className="w-6 h-6" />}
              color="bg-blue-100 text-blue-600"
            />
            <StatCard
              label="Pharmacy Pending"
              value={stats.pharmacyPending}
              icon={<Pill className="w-6 h-6" />}
              color="bg-amber-100 text-amber-600"
            />
            <StatCard
              label="Billing Pending"
              value={stats.billingPending}
              icon={<Receipt className="w-6 h-6" />}
              color="bg-orange-100 text-orange-600"
            />
            <StatCard
              label="Payment Pending"
              value={stats.paymentPending}
              icon={<CreditCard className="w-6 h-6" />}
              color="bg-red-100 text-red-600"
            />
            <StatCard
              label="Ready for Discharge"
              value={stats.ready}
              icon={<CheckCircle className="w-6 h-6" />}
              color="bg-green-100 text-green-600"
            />
          </div>
        )}

        {/* Tab buttons */}
        <div className="flex gap-2 mb-6 border-b border-gray-200">
          {(['active', 'bills'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setSelectedTab(tab)}
              className={`px-4 py-3 font-medium text-sm border-b-2 transition-colors ${
                selectedTab === tab
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab === 'active' ? 'Active Discharges' : 'Final Bills'}
            </button>
          ))}
        </div>

        {/* Active Discharges Tab */}
        {selectedTab === 'active' && (
          <div>
            {/* Filter */}
            <div className="mb-6 flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="pharmacy_pending">Pharmacy Pending</option>
                <option value="billing_pending">Billing Pending</option>
                <option value="payment_pending">Payment Pending</option>
                <option value="doctor_pending">Doctor Approval Pending</option>
                <option value="ready">Ready for Discharge</option>
              </select>
              <button
                onClick={() => setAppointmentSearchDlgOpen(true)}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm hover:bg-gray-50 transition-colors font-medium"
              >
                Find by Appointment
              </button>
            </div>

            {loading ? (
              <div className="text-center py-12">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
                <p className="text-gray-600">Loading discharges...</p>
              </div>
            ) : filteredDischarges.length === 0 ? (
              <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                <LogOut className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-600 font-medium">No Active Discharges</p>
                <p className="text-gray-500 text-sm mt-1">
                  Patients currently undergoing discharge processing will appear here.
                </p>
                <button
                  onClick={() => setInitiateDischargeDlgOpen(true)}
                  className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Initiate Discharge
                </button>
              </div>
            ) : (
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                          Discharge
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                          Patient / ID
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                          Doctor
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                          Bed
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-semibold text-gray-700">
                          Clearances
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-semibold text-gray-700">
                          Status
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-semibold text-gray-700">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredDischarges.map((d) => (
                        <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4">
                            <p className="font-semibold text-gray-900">
                              {d.discharge_number}
                            </p>
                          </td>
                          <td className="px-6 py-4">
                            <div>
                              <p className="text-gray-900">{d.patient_id}</p>
                              <p className="text-xs text-gray-500">
                                Apt: {d.appointment_id}
                              </p>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-gray-900">{d.doctor_id}</p>
                          </td>
                          <td className="px-6 py-4">
                            <p className="text-gray-900">{d.bed_id}</p>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-center gap-2">
                              <div
                                className={`w-2 h-2 rounded-full ${
                                  d.pharmacy_cleared ? 'bg-green-500' : 'bg-gray-300'
                                }`}
                                title="Pharmacy"
                              />
                              <div
                                className={`w-2 h-2 rounded-full ${
                                  d.billing_cleared ? 'bg-green-500' : 'bg-gray-300'
                                }`}
                                title="Billing"
                              />
                              <div
                                className={`w-2 h-2 rounded-full ${
                                  d.payment_cleared ? 'bg-green-500' : 'bg-gray-300'
                                }`}
                                title="Payment"
                              />
                              <div
                                className={`w-2 h-2 rounded-full ${
                                  d.doctor_approved ? 'bg-green-500' : 'bg-gray-300'
                                }`}
                                title="Doctor"
                              />
                            </div>
                          </td>
                          <td className="px-6 py-4 text-center">
                            <StatusBadge status={d.discharge_status} />
                          </td>
                          <td className="px-6 py-4 text-center">
                            <button
                              onClick={() => {
                                setSelectedDischargeId(d.id);
                                loadDischargeDetail(d.id);
                              }}
                              className="inline-flex items-center gap-2 px-3 py-1.5 text-sm bg-blue-50 text-blue-600 rounded hover:bg-blue-100 transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Final Bills Tab */}
        {selectedTab === 'bills' && (
          <div>
            {loading ? (
              <div className="text-center py-12">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
                <p className="text-gray-600">Loading final bills...</p>
              </div>
            ) : finalBills.length === 0 ? (
              <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                <Receipt className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-600 font-medium">No Final Bills Found</p>
              </div>
            ) : (
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                          Bill #
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                          Patient ID
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-semibold text-gray-700">
                          Gross Total
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-semibold text-gray-700">
                          Discount
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-semibold text-gray-700">
                          Net Total
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-semibold text-gray-700">
                          Balance
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {finalBills.map((bill) => (
                        <tr key={bill.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 font-semibold text-gray-900">
                            {bill.bill_number}
                          </td>
                          <td className="px-6 py-4 text-gray-900">
                            {bill.patient_id}
                          </td>
                          <td className="px-6 py-4 text-right text-gray-900">
                            {formatCurrency(bill.gross_total)}
                          </td>
                          <td className="px-6 py-4 text-right text-gray-900">
                            {formatCurrency(bill.discount_amount ?? bill.discount)}
                          </td>
                          <td className="px-6 py-4 text-right text-gray-900">
                            {formatCurrency(bill.net_total)}
                          </td>
                          <td className="px-6 py-4 text-right text-gray-900">
                            {formatCurrency(bill.balance_amount)}
                          </td>
                          <td className="px-6 py-4">
                            <StatusBadge status={bill.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}


      </div>

      {/* Right Drawer - Discharge Detail */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="right" className="w-full sm:w-[550px] overflow-y-auto">
          {drawerLoading ? (
            <div className="flex items-center justify-center h-full">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : discharge && clearance ? (
            <>
              <SheetHeader>
                <div>
                  <SheetTitle className="text-xl">
                    {discharge.discharge_number}
                  </SheetTitle>
                  <p className="text-sm text-gray-500 mt-2">
                    Patient ID: {discharge.patient_id}
                  </p>
                </div>
              </SheetHeader>

              <div className="space-y-6 py-6">
                {/* Patient Information */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-900 mb-3">
                    Patient & Admission
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Appointment ID:</span>
                      <span className="font-medium text-gray-900">
                        {discharge.appointment_id}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Doctor ID:</span>
                      <span className="font-medium text-gray-900">
                        {discharge.doctor_id}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Bed ID:</span>
                      <span className="font-medium text-gray-900">
                        {discharge.bed_id}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Admission Date:</span>
                      <span className="font-medium text-gray-900">
                        {formatDate(discharge.admission_date)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Discharge Date:</span>
                      <span className="font-medium text-gray-900">
                        {formatDate(discharge.discharge_date)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clinical Information */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-semibold text-gray-900 mb-3">
                    Clinical Information
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div>
                      <p className="text-gray-600 mb-1">Diagnosis at Admission</p>
                      <p className="text-gray-900 bg-white p-2 rounded">
                        {discharge.diagnosis_at_admission}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600 mb-1">Diagnosis at Discharge</p>
                      <p className="text-gray-900 bg-white p-2 rounded">
                        {discharge.diagnosis_at_discharge}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600 mb-1">Treatment Summary</p>
                      <p className="text-gray-900 bg-white p-2 rounded">
                        {discharge.treatment_summary}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600 mb-1">Condition on Discharge</p>
                      <p className="text-gray-900 bg-white p-2 rounded">
                        {discharge.condition_on_discharge}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600 mb-1">Post Medications</p>
                      <p className="text-gray-900 bg-white p-2 rounded">
                        {discharge.post_medications}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-600 mb-1">Home Care Instructions</p>
                      <p className="text-gray-900 bg-white p-2 rounded">
                        {discharge.home_care_instructions}
                      </p>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Follow-up Date:</span>
                      <span className="font-medium text-gray-900">
                        {formatDate(discharge.follow_up_date)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Clearance Workflow */}
                <ClearanceWorkflow clearance={clearance} />

                {/* Final Bill */}
                {finalBill && (
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h3 className="font-semibold text-gray-900 mb-3">
                      Final Bill
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Bill Number:</span>
                        <span className="font-medium text-gray-900">
                          {finalBill.bill_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Gross Total:</span>
                        <span className="font-medium text-gray-900">
                          {formatCurrency(finalBill.gross_total)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Discount:</span>
                        <span className="font-medium text-gray-900">
                          {formatCurrency(
                            finalBill.discount_amount ?? finalBill.discount
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Net Total:</span>
                        <span className="font-medium text-gray-900">
                          {formatCurrency(finalBill.net_total)}
                        </span>
                      </div>
                      <div className="border-t border-gray-300 pt-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Balance Amount:</span>
                          <span className="font-bold text-gray-900">
                            {formatCurrency(finalBill.balance_amount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Gate Pass */}
                {gatePass && (
                  <div className="border-2 border-green-500 rounded-lg p-4 bg-green-50">
                    <div className="flex items-center gap-2 mb-3">
                      <CheckCircle className="w-5 h-5 text-green-600" />
                      <h3 className="font-semibold text-gray-900">Gate Pass</h3>
                    </div>
                    <div className="space-y-2 text-sm bg-white p-3 rounded">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Gate Pass #:</span>
                        <span className="font-medium text-gray-900">
                          {gatePass.gate_pass_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Patient:</span>
                        <span className="font-medium text-gray-900">
                          {gatePass.patient_name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Ward:</span>
                        <span className="font-medium text-gray-900">
                          {gatePass.ward_name}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Bed:</span>
                        <span className="font-medium text-gray-900">
                          {gatePass.bed_number}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Payment Status:</span>
                        <span className="font-medium text-green-600">
                          {gatePass.payment_status}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={handlePrintGatePass}
                      className="w-full mt-3 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition-colors text-sm font-medium"
                    >
                      Print Gate Pass
                    </button>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="space-y-2 border-t border-gray-200 pt-6">
                  {!clearance.pharmacy_cleared && (
                    <button
                      onClick={() => setClearPharmacyDlgOpen(true)}
                      disabled={pendingAction === 'pharmacy'}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors font-medium disabled:opacity-50"
                    >
                      {pendingAction === 'pharmacy' && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      Clear Pharmacy
                    </button>
                  )}

                  {clearance.pharmacy_cleared &&
                    !clearance.billing_cleared &&
                    !finalBill && (
                      <button
                        onClick={() => setGenerateBillDlgOpen(true)}
                        disabled={pendingAction === 'bill'}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-orange-50 text-orange-600 rounded-lg hover:bg-orange-100 transition-colors font-medium disabled:opacity-50"
                      >
                        {pendingAction === 'bill' && (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        Generate Final Bill
                      </button>
                    )}

                  {clearance.pharmacy_cleared &&
                    !clearance.billing_cleared &&
                    finalBill && (
                      <button
                        onClick={() => setClearBillingDlgOpen(true)}
                        disabled={pendingAction === 'billing'}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-purple-50 text-purple-600 rounded-lg hover:bg-purple-100 transition-colors font-medium disabled:opacity-50"
                      >
                        {pendingAction === 'billing' && (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        )}
                        Clear Billing
                      </button>
                    )}

                  {clearance.billing_cleared && !clearance.payment_cleared && (
                    <button
                      onClick={() => setClearPaymentDlgOpen(true)}
                      disabled={pendingAction === 'payment'}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium disabled:opacity-50"
                    >
                      {pendingAction === 'payment' && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      Clear Payment
                    </button>
                  )}

                  {clearance.payment_cleared && !clearance.doctor_approved && (
                    <button
                      onClick={() => setApproveDlgOpen(true)}
                      disabled={pendingAction === 'approve'}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 transition-colors font-medium disabled:opacity-50"
                    >
                      {pendingAction === 'approve' && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      Approve Discharge
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Dialogs */}
      {/* Initiate Discharge Dialog */}
      <Dialog
        open={initiateDischargeDlgOpen}
        onOpenChange={setInitiateDischargeDlgOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Initiate Discharge</DialogTitle>
            <DialogDescription>
              Create a new discharge record for a patient
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Appointment ID *
              </label>
              <input
                type="number"
                value={initiateForm.appointment_id}
                onChange={(e) =>
                  setInitiateForm({
                    ...initiateForm,
                    appointment_id: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter appointment ID"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Diagnosis at Discharge
              </label>
              <textarea
                value={initiateForm.diagnosis_at_discharge}
                onChange={(e) =>
                  setInitiateForm({
                    ...initiateForm,
                    diagnosis_at_discharge: e.target.value,
                  })
                }
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Treatment Summary
              </label>
              <textarea
                value={initiateForm.treatment_summary}
                onChange={(e) =>
                  setInitiateForm({
                    ...initiateForm,
                    treatment_summary: e.target.value,
                  })
                }
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Condition on Discharge
              </label>
              <select
                value={initiateForm.condition_on_discharge}
                onChange={(e) =>
                  setInitiateForm({
                    ...initiateForm,
                    condition_on_discharge: e.target.value as any,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Stable">Stable</option>
                <option value="Improved">Improved</option>
                <option value="Recovered">Recovered</option>
                <option value="Critical">Critical</option>
                <option value="Referred">Referred</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Post Medications
              </label>
              <textarea
                value={initiateForm.post_medications}
                onChange={(e) =>
                  setInitiateForm({
                    ...initiateForm,
                    post_medications: e.target.value,
                  })
                }
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Home Care Instructions
              </label>
              <textarea
                value={initiateForm.home_care_instructions}
                onChange={(e) =>
                  setInitiateForm({
                    ...initiateForm,
                    home_care_instructions: e.target.value,
                  })
                }
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Follow-up Date
              </label>
              <input
                type="date"
                value={initiateForm.follow_up_date}
                onChange={(e) =>
                  setInitiateForm({
                    ...initiateForm,
                    follow_up_date: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Discharge Notes
              </label>
              <textarea
                value={initiateForm.discharge_notes}
                onChange={(e) =>
                  setInitiateForm({
                    ...initiateForm,
                    discharge_notes: e.target.value,
                  })
                }
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setInitiateDischargeDlgOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleInitiateDischarge}
              disabled={pendingAction === 'initiate'}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'initiate' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Initiate Discharge
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Clear Pharmacy Dialog */}
      <Dialog open={clearPharmacyDlgOpen} onOpenChange={setClearPharmacyDlgOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Pharmacy Clearance</DialogTitle>
            <DialogDescription>
              Pharmacist verifies returned/unbilled medications
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes
              </label>
              <textarea
                value={pharmacyNotes}
                onChange={(e) => setPharmacyNotes(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Add clearance notes..."
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearPharmacyDlgOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleClearPharmacy}
              disabled={pendingAction === 'pharmacy'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'pharmacy' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Clear Pharmacy
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Generate Final Bill Dialog */}
      <Dialog
        open={generateBillDlgOpen}
        onOpenChange={setGenerateBillDlgOpen}
      >
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Generate Final Bill</DialogTitle>
            <DialogDescription>
              Create and process the final patient bill
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Discount Amount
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
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Additional Doctor Visits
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
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                GST Rate (%)
              </label>
              <input
                type="number"
                value={billForm.gst_rate}
                onChange={(e) =>
                  setBillForm({
                    ...billForm,
                    gst_rate: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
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
                className="w-4 h-4 rounded border-gray-300"
              />
              <label htmlFor="priorOpd" className="text-sm text-gray-700">
                Include Prior OPD Balance
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Procedure Charges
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
                      placeholder="Description"
                      className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                      placeholder="Amount"
                      className="w-20 px-2 py-1 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                      className="px-2 py-1 text-red-600 hover:bg-red-50 rounded text-sm"
                    >
                      Remove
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
                className="mt-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                + Add Procedure Charge
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes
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
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setGenerateBillDlgOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleGenerateBill}
              disabled={pendingAction === 'bill'}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'bill' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Generate Bill
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Clear Billing Dialog */}
      <Dialog
        open={clearBillingDlgOpen}
        onOpenChange={setClearBillingDlgOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Billing Clearance</DialogTitle>
            <DialogDescription>
              Verify billing details and confirm clearance
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Billing Notes
              </label>
              <textarea
                value={billingNotes}
                onChange={(e) => setBillingNotes(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Add clearance notes..."
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearBillingDlgOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleClearBilling}
              disabled={pendingAction === 'billing'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'billing' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Clear Billing
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Clear Payment Dialog */}
      <Dialog
        open={clearPaymentDlgOpen}
        onOpenChange={setClearPaymentDlgOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Payment Clearance</DialogTitle>
            <DialogDescription>
              Record payment details and confirm clearance
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as any)
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="other">Other</option>
              </select>
            </div>

            {paymentMethod !== 'cash' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Transaction Reference *
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter transaction ID/reference"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes
              </label>
              <textarea
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Add payment notes..."
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setClearPaymentDlgOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleClearPayment}
              disabled={pendingAction === 'payment'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'payment' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Clear Payment
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approve Discharge Dialog */}
      <Dialog open={approveDlgOpen} onOpenChange={setApproveDlgOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Approve Final Discharge</DialogTitle>
            <DialogDescription>
              All required clearances are complete. Approving this discharge will mark the patient as discharged and generate the gate pass.
            </DialogDescription>
          </DialogHeader>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-yellow-800">
                Once approved, this discharge will be finalized according to the hospital workflow.
              </p>
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setApproveDlgOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleApproveDischarge}
              disabled={pendingAction === 'approve'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'approve' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Approve Discharge
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Find by Appointment Dialog */}
      <Dialog
        open={appointmentSearchDlgOpen}
        onOpenChange={setAppointmentSearchDlgOpen}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Find Discharge by Appointment</DialogTitle>
            <DialogDescription>
              Search for a discharge record using the appointment ID
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Appointment ID *
              </label>
              <input
                type="number"
                value={appointmentSearchId}
                onChange={(e) => setAppointmentSearchId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter appointment ID"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end mt-6">
            <button
              onClick={() => setAppointmentSearchDlgOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleFindByAppointment}
              disabled={pendingAction === 'search'}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50 flex items-center gap-2"
            >
              {pendingAction === 'search' && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              Search
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export { DischargeClearancesPage };
export default DischargeClearancesPage;
