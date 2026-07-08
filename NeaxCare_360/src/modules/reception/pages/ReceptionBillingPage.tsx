import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, FileText, IndianRupee, Loader2, Receipt, RefreshCw, Send, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable, SearchFilterBar, StatCard } from '@/modules/pharmacy/components';
import { StatusBadge } from '@/modules/pharmacy/components/StatusBadge';
import { useRoleNav } from '@/hooks/useRoleNav';
import { useApp } from '@/context/AppContext';
import { getApiErrorMessage } from '@/api/api';
import type { BillSummaryDetail, ReceptionBill } from '../types';
import { BillSummaryModal } from '../components';
import {
  fetchBillSummary,
  fetchBillingStats,
  fetchReceptionBills,
  generateBillSummary,
  sendBillToBillingDepartment,
} from '../services/receptionBillingService';

import { fetchDoctors } from '../services/checkInService';

const PAYMENT_FILTERS = ['All', 'Pending', 'Paid', 'Partial', 'Cancelled'];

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
  const [statusFilter, setStatusFilter] = useState('All');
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
  const [genTax, setGenTax] = useState('18');
  const [genDiscount, setGenDiscount] = useState('0');

  const handlePatientChange = (patientId: string) => {
    setSelectedPatientId(patientId);
    if (!patientId) {
      setGenPatientName('');
      setGenPatientId('');
      setGenAppointmentId('');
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
      if (!isNaN(selNum) && !isNaN(aNum) && selNum === aNum) {
        return true;
      }
      return (
        String(a.patientId) === String(selectedPatientId) ||
        a.patientName.toLowerCase() === genPatientName.toLowerCase()
      );
    });
  }, [appointments, selectedPatientId, genPatientName]);

  const loadBills = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      try {
        await refreshAppointments();
      } catch (e) {
        console.warn("Failed to refresh appointments in billing page", e);
      }
      const data = await fetchReceptionBills({ page: 1, size: 100 });
      setBills(data);
      const billingStats = await fetchBillingStats(data);
      setStats(billingStats);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [refreshAppointments]);

  useEffect(() => {
    loadBills();
  }, []);

  const filtered = useMemo(() => {
    return bills
      .map((b) => {
        if (b.patientName && b.patientName !== 'Unknown Patient') {
          return b;
        }
        const match = patients.find((p) => p.id === b.patientId);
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
        return matchesSearch && matchesStatus;
      });
  }, [bills, search, statusFilter, patients]);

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
          const match = patients.find((p) => p.id === detail.patientId);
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
            const match = patients.find((p) => p.id === local.patientId);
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

  const handleGenerate = async () => {
    if (!genPatientName.trim() || !genPatientId.trim() || !genFee.trim()) {
      setError('Patient selection and consultation fee are required.');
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
      alert('This patient already has an active bill.');
      setError('This patient already has an active bill.');
      return;
    }
    const fee = Number(genFee);
    if (Number.isNaN(fee) || fee <= 0) {
      setError('Consultation fee must be a positive number.');
      return;
    }
    const gstRate = Number(genTax) || 0;
    const discount = Number(genDiscount) || 0;
    if (Number.isNaN(gstRate) || gstRate < 0) {
      setError('GST Rate must be a non-negative number.');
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
        discount,
      });
      if (created) {
        showSuccess(`Bill summary generated for ${created.patientName}`);
        setGenerateOpen(false);
        setSelectedPatientId('');
        setGenPatientName('');
        setGenPatientId('');
        setGenAppointmentId('');
        setGenFee('500');
        setGenTax('18');
        setGenDiscount('0');
        await loadBills();
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendToBilling = async (billId: string) => {
    setActionLoading(true);
    try {
      await sendBillToBillingDepartment(billId);
      setBills((prev) =>
        prev.map((b) => (b.billId === billId ? { ...b, sentToBilling: true } : b))
      );
      showSuccess('Bill sent to Billing Department');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  if (role !== 'reception' && role !== 'pharmacy') {
    return <Navigate to={`/${role}/dashboard`} replace />;
  }

  return (
    <div className="space-y-6">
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
        <StatCard title="Total Bills" value={`${stats.totalBills}`} hint="All bills on record" icon={Receipt} />
        <StatCard title="Pending Payments" value={`${stats.pendingPayments}`} hint="Awaiting payment" icon={Wallet} />
        <StatCard title="Paid Bills" value={`${stats.paidBills}`} hint="Fully paid" icon={FileText} />
        <StatCard
          title="Today's Revenue"
          value={`Rs. ${stats.todayRevenue.toLocaleString()}`}
          hint="Paid revenue today"
          icon={IndianRupee}
        />
      </div>

      <div className="rounded-2xl border border-white/5 bg-[#0b0f19]/70 p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            placeholder="Search bills, patients, appointments..."
            filterLabel="Payment"
            filterValue={statusFilter}
            filterOptions={PAYMENT_FILTERS}
            onFilterChange={setStatusFilter}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadBills}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => setGenerateOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-300"
            >
              <FileText size={14} />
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
            emptyText="No bills found. Generate a bill summary to get started."
            columns={[
              {
                key: 'id',
                header: 'Bill Number',
                render: (row) => <span className="font-bold text-white">{row.billNumber || row.billId}</span>,
              },
              { key: 'patient', header: 'Patient Name', render: (row) => row.patientName },
              { key: 'appt', header: 'Appointment ID', render: (row) => row.appointmentId ?? '—' },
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
              { key: 'status', header: 'Payment Status', render: (row) => <StatusBadge status={row.paymentStatus} /> },
              {
                key: 'actions',
                header: 'Actions',
                render: (row) => (
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => handleViewSummary(row.billId)}
                      className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-[10px] font-semibold text-indigo-300"
                    >
                      View Summary
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading || row.sentToBilling}
                      onClick={() => handleSendToBilling(row.billId)}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300 disabled:opacity-50"
                    >
                      <span className="inline-flex items-center gap-1">
                        <Send size={10} />
                        {row.sentToBilling ? 'Sent' : 'Send to Billing'}
                      </span>
                    </button>
                  </div>
                ),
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
      />

      {generateOpen && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40" onClick={() => setGenerateOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[440px] z-50 rounded-2xl border border-white/10 bg-[#0b0f19] p-5">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4">Generate Bill Summary</h3>
            <div className="space-y-3 text-xs text-slate-300">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Patient *</label>
                <select
                  value={selectedPatientId}
                  onChange={(e) => handlePatientChange(e.target.value)}
                  className="w-full bg-[#0b0f19] border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                >
                  <option className="bg-[#0b0f19]" value="">Select a patient...</option>
                  {patients.map((p) => (
                    <option key={p.id} className="bg-[#0b0f19]" value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Appointment</label>
                <select
                  value={genAppointmentId}
                  onChange={(e) => setGenAppointmentId(e.target.value)}
                  disabled={!selectedPatientId}
                  className="w-full bg-[#0b0f19] border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option className="bg-[#0b0f19]" value="">No Appointment / Walk-in</option>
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
                      <option key={a.id} className="bg-[#0b0f19]" value={a.id}>
                        {a.date} at {a.time} ({a.type} - {docName})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Consultation Fee (Rs.) *</label>
                <input
                  type="number"
                  min={1}
                  value={genFee}
                  onChange={(e) => setGenFee(e.target.value)}
                  className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">GST Rate (%)</label>
                  <input
                    type="number"
                    min={0}
                    value={genTax}
                    onChange={(e) => setGenTax(e.target.value)}
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">Discount (Rs.)</label>
                  <input
                    type="number"
                    min={0}
                    value={genDiscount}
                    onChange={(e) => setGenDiscount(e.target.value)}
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGenerateOpen(false)}
                  className="flex-1 rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleGenerate}
                  className="flex-1 rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {actionLoading ? 'Generating...' : 'Generate'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
