import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../context/AppContext';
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
} from 'lucide-react';
import type { Transaction, InsuranceClaim } from '../data/revenue';
import type { Patient } from '../data/patients';
import type { Appointment } from '../data/appointments';
import { PageHeader } from '@/components/layout/PageHeader';

const BILLS_STORAGE_KEY = 'nexacare_local_bills';

interface Bill {
  bill_id: string;
  patient_id: string;
  appointment_id: string;
  total_amount: number;
  payment_status: 'Paid' | 'Pending' | 'Refunded';
  payment_method: 'Cash' | 'Card' | 'UPI' | 'Insurance';
  created_at: string;
}

type StatusFilter = 'All' | 'Paid' | 'Pending' | 'Refunded';

function mapLegacyPaymentMethod(method: Transaction['paymentMethod']): Bill['payment_method'] {
  switch (method) {
    case 'Cash':
      return 'Cash';
    case 'Insurance':
      return 'Insurance';
    case 'Credit Card':
      return 'Card';
    case 'Bank Transfer':
      return 'UPI';
    default:
      return 'Card';
  }
}

function mapLegacyPaymentStatus(status: Transaction['status']): Bill['payment_status'] {
  if (status === 'Refunded') return 'Refunded';
  if (status === 'Pending') return 'Pending';
  return 'Paid';
}

function seedBillsFromTransactions(
  txns: Transaction[],
  patients: Patient[],
  appointments: Appointment[]
): Bill[] {
  return txns.map((tx, index) => {
    const patient = patients.find(
      (p) => p.name.toLowerCase() === tx.patientName.toLowerCase()
    );
    const patientId = patient?.id ?? patients[0]?.id ?? 'P-UNKNOWN';
    const appt =
      appointments.find((a) => a.patientId === patientId) ??
      appointments[0];
    const appointmentId = appt?.id ?? 'APT-UNKNOWN';

    return {
      bill_id: `BILL-${String(index + 1).padStart(3, '0')}`,
      patient_id: patientId,
      appointment_id: appointmentId,
      total_amount: tx.amount,
      payment_status: mapLegacyPaymentStatus(tx.status),
      payment_method: mapLegacyPaymentMethod(tx.paymentMethod),
      created_at: tx.date,
    };
  });
}

function loadInitialBills(
  transactions: Transaction[],
  patients: Patient[],
  appointments: Appointment[]
): Bill[] {
  const stored = localStorage.getItem(BILLS_STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored) as Bill[];
    } catch {
      /* fall through to seed */
    }
  }
  return seedBillsFromTransactions(transactions, patients, appointments);
}

export const BillingPage: React.FC = () => {
  const { transactions, insuranceClaims, patients, appointments } = useApp();

  const [bills, setBills] = useState<Bill[]>(() =>
    loadInitialBills(transactions, patients, appointments)
  );
  const [localClaims, setLocalClaims] = useState<InsuranceClaim[]>(insuranceClaims);
  const [showAddInvoice, setShowAddInvoice] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);

  const [patientId, setPatientId] = useState('');
  const [appointmentId, setAppointmentId] = useState('');
  const [totalAmount, setTotalAmount] = useState(120);
  const [paymentMethod, setPaymentMethod] = useState<Bill['payment_method']>('Cash');
  const [paymentStatus, setPaymentStatus] = useState<'Paid' | 'Pending'>('Paid');

  useEffect(() => {
    localStorage.setItem(BILLS_STORAGE_KEY, JSON.stringify(bills));
  }, [bills]);

  const patientAppointments = useMemo(
    () => appointments.filter((a) => a.patientId === patientId),
    [appointments, patientId]
  );

  const getPatientName = (id: string) =>
    patients.find((p) => p.id === id)?.name ?? id;

  const getAppointmentLabel = (id: string) => {
    const appt = appointments.find((a) => a.id === id);
    if (!appt) return id;
    return `${appt.id} · ${appt.date} ${appt.time}`;
  };

  const filteredBills = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return [...bills]
      .filter((b) => {
        if (statusFilter !== 'All' && b.payment_status !== statusFilter) return false;
        if (!query) return true;
        const patientName = getPatientName(b.patient_id).toLowerCase();
        return (
          b.bill_id.toLowerCase().includes(query) ||
          patientName.includes(query) ||
          b.appointment_id.toLowerCase().includes(query)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
  }, [bills, statusFilter, searchQuery, patients]);

  const handlePatientChange = (id: string) => {
    setPatientId(id);
    const firstAppt = appointments.find((a) => a.patientId === id);
    setAppointmentId(firstAppt?.id ?? '');
  };

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId || !appointmentId || totalAmount <= 0) return;

    const newBill: Bill = {
      bill_id: `BILL-${String(bills.length + 1).padStart(3, '0')}`,
      patient_id: patientId,
      appointment_id: appointmentId,
      total_amount: Number(totalAmount),
      payment_status: paymentStatus,
      payment_method: paymentMethod,
      created_at: new Date().toISOString().split('T')[0],
    };

    setBills((prev) => [newBill, ...prev]);

    if (paymentMethod === 'Insurance') {
      const patientName = getPatientName(patientId);
      const newClaim: InsuranceClaim = {
        id: `CLM-${7890 + localClaims.length + 1}`,
        patientName,
        provider: 'General Insurance Co.',
        policyNumber: `GIC-${Math.floor(100000 + Math.random() * 900000)}`,
        amountClaimed: Number(totalAmount),
        amountApproved: paymentStatus === 'Paid' ? Number(totalAmount) : 0,
        status: paymentStatus === 'Paid' ? 'Approved' : 'Pending',
        dateFiled: new Date().toISOString().split('T')[0],
      };
      setLocalClaims((prev) => [newClaim, ...prev]);
    }

    setPatientId('');
    setAppointmentId('');
    setTotalAmount(120);
    setPaymentMethod('Cash');
    setPaymentStatus('Paid');
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
      setShowAddInvoice(false);
    }, 2000);
  };

  const handleMarkPaid = (billId: string) => {
    setBills((prev) =>
      prev.map((b) =>
        b.bill_id === billId ? { ...b, payment_status: 'Paid' as const } : b
      )
    );
  };

  const handleRefund = (billId: string) => {
    setBills((prev) =>
      prev.map((b) => {
        if (b.bill_id !== billId) return b;
        return {
          ...b,
          payment_status: b.payment_status === 'Paid' ? 'Refunded' : 'Paid',
        };
      })
    );
  };

  const handleClaimAdjudicate = (id: string, action: 'Approved' | 'Rejected') => {
    setLocalClaims((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          return {
            ...c,
            status: action,
            amountApproved: action === 'Approved' ? c.amountClaimed : 0,
          };
        }
        return c;
      })
    );
  };

  const grossRevenue = bills
    .filter((b) => b.payment_status === 'Paid')
    .reduce((sum, b) => sum + b.total_amount, 0);

  const outstandingInvoices = bills
    .filter((b) => b.payment_status === 'Pending')
    .reduce((sum, b) => sum + b.total_amount, 0);

  const pendingCount = bills.filter((b) => b.payment_status === 'Pending').length;

  const metrics = [
    {
      title: 'Gross Revenue Ledger',
      value: `Rs ${grossRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
      change: 'From cleared invoices',
      icon: Coins,
    },
    {
      title: 'Outstanding Receivables',
      value: `Rs ${outstandingInvoices.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
      change: `${pendingCount} unpaid invoice${pendingCount !== 1 ? 's' : ''}`,
      icon: CreditCard,
    },
    {
      title: 'Insurance Audit Backlog',
      value: `${localClaims.filter((c) => c.status === 'Pending' || c.status === 'Under Review').length} Audits`,
      change: 'Optional claims desk',
      icon: FileText,
    },
    {
      title: 'Total Bills Filed',
      value: `${bills.length}`,
      change: 'Billing history records',
      icon: Wallet,
    },
  ];

  const methodBadgeClass = (method: Bill['payment_method']) => {
    switch (method) {
      case 'Cash':
        return 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400';
      case 'Card':
        return 'bg-indigo-500/10 border-indigo-500/20 text-indigo-300';
      case 'UPI':
        return 'bg-cyan-500/10 border-cyan-500/20 text-cyan-400';
      case 'Insurance':
        return 'bg-purple-500/10 border-purple-500/20 text-purple-300';
    }
  };

  return (
    <div className="space-y-6 text-left relative">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <PageHeader
          title="Billing & Payments"
          subtitle="Generate invoices, track Cash/Card/UPI payments, and billing history"
        />
        <button
          onClick={() => setShowAddInvoice(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
        >
          <Plus size={14} />
          Create Invoice
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((m, idx) => {
          const Icon = m.icon;
          return (
            <motion.div
              key={m.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5"
            >
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    {m.title}
                  </p>
                  <h3 className="text-2xl font-bold tracking-tight text-white">{m.value}</h3>
                  <span className="text-[10px] text-emerald-400 font-bold block">{m.change}</span>
                </div>
                <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400">
                  <Icon size={20} />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 text-left">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h4 className="font-bold text-sm uppercase tracking-wider text-white">
              Billing History
            </h4>
            <div className="relative w-full sm:w-56">
              <Search
                size={14}
                className="absolute left-3 top-2.5 text-slate-500 pointer-events-none"
              />
              <input
                type="text"
                placeholder="Search bill ID or patient..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/30 border border-white/10 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4 p-1 rounded-xl bg-black/20 border border-white/5 w-fit">
            {(['All', 'Paid', 'Pending', 'Refunded'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
                  <th className="py-3 px-3">Bill ID (PK)</th>
                  <th className="py-3 px-3">Patient (FK)</th>
                  <th className="py-3 px-3">Appointment (FK)</th>
                  <th className="py-3 px-3">Amount</th>
                  <th className="py-3 px-3">Method</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredBills.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500 italic">
                      No bills match your filters.
                    </td>
                  </tr>
                ) : (
                  filteredBills.map((bill) => (
                    <tr key={bill.bill_id} className="hover:bg-white/[0.01] transition-colors">
                      <td className="py-3.5 px-3 font-mono font-semibold text-indigo-300">
                        {bill.bill_id}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-white">
                          {getPatientName(bill.patient_id)}
                        </div>
                        <div className="text-[9px] text-slate-500 font-mono mt-0.5">
                          {bill.patient_id}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-slate-400 max-w-[140px]">
                        <div className="text-[10px] font-mono truncate">
                          {getAppointmentLabel(bill.appointment_id)}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono font-semibold text-white">
                        ${bill.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold border ${methodBadgeClass(bill.payment_method)}`}
                        >
                          {bill.payment_method}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                            bill.payment_status === 'Paid'
                              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                              : bill.payment_status === 'Refunded'
                                ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                                : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                          }`}
                        >
                          {bill.payment_status}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-mono text-slate-400">{bill.created_at}</td>
                      <td className="py-3.5 px-3 text-right">
                        <div className="flex justify-end gap-1.5 flex-wrap">
                          {bill.payment_status === 'Pending' && (
                            <button
                              type="button"
                              onClick={() => handleMarkPaid(bill.bill_id)}
                              className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-all text-[10px] font-bold cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          )}
                          {(bill.payment_status === 'Paid' ||
                            bill.payment_status === 'Refunded') && (
                            <button
                              type="button"
                              onClick={() => handleRefund(bill.bill_id)}
                              className="px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all text-[10px] font-bold cursor-pointer"
                            >
                              {bill.payment_status === 'Paid' ? 'Refund' : 'Restore'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 text-left">
          <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-1">
            Claims Adjudication Desk
          </h4>
          <p className="text-[10px] text-slate-500 mb-4">Optional — insurance-linked bills</p>
          <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
            {localClaims.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-4 text-center">
                No insurance claims on file.
              </p>
            ) : (
              localClaims.map((claim) => (
                <div
                  key={claim.id}
                  className="p-3.5 rounded-xl bg-black/20 border border-white/5 space-y-2"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h5 className="font-bold text-xs text-white">{claim.patientName}</h5>
                      <span className="text-[9px] text-slate-500 font-mono">
                        Policy: {claim.policyNumber}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-indigo-400">
                      ${claim.amountClaimed}
                    </span>
                  </div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider font-mono">
                    Carrier: {claim.provider}
                  </p>

                  <div className="flex justify-between items-center pt-2 border-t border-white/5">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold border ${
                        claim.status === 'Approved'
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : claim.status === 'Rejected'
                            ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                            : 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                      }`}
                    >
                      {claim.status}
                    </span>

                    {(claim.status === 'Pending' || claim.status === 'Under Review') && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleClaimAdjudicate(claim.id, 'Approved')}
                          className="p-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-all cursor-pointer"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClaimAdjudicate(claim.id, 'Rejected')}
                          className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showAddInvoice && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddInvoice(false)}
              className="fixed inset-0 bg-black z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] max-h-[90vh] bg-[#0b0f19] border border-white/10 rounded-2xl p-6 z-50 overflow-y-auto text-slate-200 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
                <h3 className="font-extrabold text-sm uppercase tracking-wider text-white">
                  Generate Invoice
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddInvoice(false)}
                  className="p-1 rounded hover:bg-white/5 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateInvoice} className="space-y-4 text-left">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Patient (patient_id FK)
                  </label>
                  <select
                    required
                    value={patientId}
                    onChange={(e) => handlePatientChange(e.target.value)}
                    className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Select patient...</option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Appointment (appointment_id FK)
                  </label>
                  <select
                    required
                    value={appointmentId}
                    onChange={(e) => setAppointmentId(e.target.value)}
                    disabled={!patientId}
                    className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
                  >
                    <option value="">
                      {patientId ? 'Select appointment...' : 'Select patient first'}
                    </option>
                    {patientAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.id} — {a.date} {a.time} ({a.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">
                    Total Amount (Rs)
                  </label>
                  <input
                    type="number"
                    required
                    min={0.01}
                    step={0.01}
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(Number(e.target.value))}
                    className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as Bill['payment_method'])
                      }
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Cash">Cash</option>
                      <option value="Card">Card</option>
                      <option value="UPI">UPI</option>
                      <option value="Insurance">Insurance (optional)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">
                      Payment Status
                    </label>
                    <select
                      value={paymentStatus}
                      onChange={(e) =>
                        setPaymentStatus(e.target.value as 'Paid' | 'Pending')
                      }
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Paid">Paid</option>
                      <option value="Pending">Pending</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!patientId || !appointmentId}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Generate Invoice
                </button>
              </form>

              <AnimatePresence>
                {showSuccess && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-semibold flex items-center gap-2"
                  >
                    <Check size={14} />
                    <span>Invoice created and saved to billing history.</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
