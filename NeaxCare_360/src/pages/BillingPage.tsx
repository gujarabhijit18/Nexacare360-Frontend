import React, { useState } from 'react';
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
  ArrowUpRight,
  TrendingUp
} from 'lucide-react';
import { Transaction, InsuranceClaim } from '../data/revenue';
import { PageHeader } from '@/components/layout/PageHeader';

export const BillingPage: React.FC = () => {
  const { theme, transactions, insuranceClaims, patients } = useApp();
  const [localTxns, setLocalTxns] = useState<Transaction[]>(transactions);
  const [localClaims, setLocalClaims] = useState<InsuranceClaim[]>(insuranceClaims);
  const [showAddInvoice, setShowAddInvoice] = useState(false);

  // New Invoice Form State
  const [patientName, setPatientName] = useState('');
  const [department, setDepartment] = useState<'Pharmacy' | 'Laboratory' | 'Consultation' | 'Surgery' | 'Emergency'>('Consultation');
  const [amount, setAmount] = useState(120);
  const [paymentMethod, setPaymentMethod] = useState<'Credit Card' | 'Insurance' | 'Bank Transfer' | 'Cash'>('Credit Card');
  const [status, setStatus] = useState<'Paid' | 'Pending'>('Paid');
  const [showSuccess, setShowSuccess] = useState(false);

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName || amount <= 0) return;

    const newTx: Transaction = {
      id: `TXN-${90800 + localTxns.length + 1}`,
      patientName,
      department,
      amount: Number(amount),
      status,
      date: new Date().toISOString().split('T')[0],
      paymentMethod
    };

    setLocalTxns(prev => [newTx, ...prev]);

    // Also trigger insurance claim if paymentMethod is Insurance
    if (paymentMethod === 'Insurance') {
      const newClaim: InsuranceClaim = {
        id: `CLM-${7890 + localClaims.length + 1}`,
        patientName,
        provider: 'General Insurance Co.',
        policyNumber: `GIC-${Math.floor(100000 + Math.random() * 900000)}`,
        amountClaimed: Number(amount),
        amountApproved: status === 'Paid' ? Number(amount) : 0,
        status: status === 'Paid' ? 'Approved' : 'Pending',
        dateFiled: new Date().toISOString().split('T')[0]
      };
      setLocalClaims(prev => [newClaim, ...prev]);
    }

    setPatientName('');
    setAmount(120);
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
      setShowAddInvoice(false);
    }, 2000);
  };

  const handleRefund = (id: string) => {
    setLocalTxns(prev => prev.map(t => t.id === id ? { ...t, status: t.status === 'Paid' ? 'Refunded' : 'Paid' } : t));
  };

  const handleClaimAdjudicate = (id: string, action: 'Approved' | 'Rejected') => {
    setLocalClaims(prev => prev.map(c => {
      if (c.id === id) {
        return {
          ...c,
          status: action,
          amountApproved: action === 'Approved' ? c.amountClaimed : 0
        };
      }
      return c;
    }));
  };

  const grossRevenue = localTxns
    .filter(t => t.status === 'Paid')
    .reduce((sum, t) => sum + t.amount, 0);

  const outstandingInvoices = localTxns
    .filter(t => t.status === 'Pending')
    .reduce((sum, t) => sum + t.amount, 0);

  const metrics = [
    { title: 'Gross Revenue Ledger', value: `Rs ${grossRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, change: 'Daily billing target met', icon: Coins, color: 'emerald' },
    { title: 'Outstanding Receivables', value: `Rs ${outstandingInvoices.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, change: `${localTxns.filter(t => t.status === 'Pending').length} unpaid invoices`, icon: CreditCard, color: 'amber' },
    { title: 'Insurance Audit Backlog', value: `${localClaims.filter(c => c.status === 'Pending' || c.status === 'Under Review').length} Audits`, change: 'Avg filing cycle: 8h', icon: FileText, color: 'indigo' },
    { title: 'Filing Integrity SLA', value: '99.4%', change: 'Zero submission errors', icon: Wallet, color: 'purple' }
  ];

  return (
    <div className="space-y-6 text-left relative">
      
      {/* Top Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <PageHeader title="Billing & Payments" subtitle="AI billing suggestions & revenue tracking" />
        <button
          onClick={() => setShowAddInvoice(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg shadow-indigo-500/20 cursor-pointer"
        >
          <Plus size={14} />
          Create Invoice
        </button>
      </div>

      {/* 4 Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((m, idx) => {
          const Icon = m.icon;
          return (
            <motion.div
              key={m.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className={`p-6 rounded-2xl border bg-[#0b0f19]/70`}
            >
              <div className="flex justify-between items-start">
                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{m.title}</p>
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

      {/* Main Grid: Ledger & Claims */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Payments Ledger table */}
        <div className="lg:col-span-2 p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 text-left">
          <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">Receipts Ledger</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead>
                <tr className="border-b border-white/5 text-[10px] uppercase text-slate-500 font-bold">
                  <th className="py-3 px-4">Receipt ID</th>
                  <th className="py-3 px-4">Patient</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Gross Charge</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Filing Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Adjustment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {localTxns.map((tx) => (
                  <tr key={tx.id} className="hover:bg-white/[0.01] transition-colors">
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-400">{tx.id}</td>
                    <td className="py-3.5 px-4 font-bold text-white">{tx.patientName}</td>
                    <td className="py-3.5 px-4 text-slate-400">
                      <span className="px-2 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[10px] font-semibold">{tx.department}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-white">Rs {tx.amount}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-400">{tx.paymentMethod}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-400">{tx.date}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold border
                        ${tx.status === 'Paid' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                          tx.status === 'Refunded' ? 'bg-rose-500/10 border-rose-500/20 text-rose-400' :
                          'bg-amber-500/10 border-amber-500/20 text-amber-400'}`}>
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {tx.status === 'Paid' && (
                        <button
                          onClick={() => handleRefund(tx.id)}
                          className="px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all text-[10px] font-bold cursor-pointer"
                        >
                          Refund
                        </button>
                      )}
                      {tx.status === 'Refunded' && (
                        <span className="text-[10px] text-slate-500 font-semibold font-mono">Returned ✓</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Insurance claims auditor panel */}
        <div className="p-6 rounded-2xl border bg-[#0b0f19]/70 border-white/5 text-left">
          <h4 className="font-bold text-sm uppercase tracking-wider text-white mb-4">Claims Adjudication Desk</h4>
          <div className="space-y-4 max-h-[480px] overflow-y-auto pr-1">
            {localClaims.map((claim) => (
              <div key={claim.id} className="p-3.5 rounded-xl bg-black/20 border border-white/5 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <h5 className="font-bold text-xs text-white">{claim.patientName}</h5>
                    <span className="text-[9px] text-slate-500 font-mono">Policy: {claim.policyNumber}</span>
                  </div>
                  <span className="text-xs font-mono font-bold text-indigo-400">Rs {claim.amountClaimed}</span>
                </div>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider font-mono">Carrier: {claim.provider}</p>

                <div className="flex justify-between items-center pt-2 border-t border-white/5">
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold border
                    ${claim.status === 'Approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                      claim.status === 'Rejected' ? 'bg-rose-500/10 border-rose-500/20 text-rose-400' :
                      'bg-amber-500/10 border-amber-500/20 text-amber-400'}`}>
                    {claim.status}
                  </span>

                  {(claim.status === 'Pending' || claim.status === 'Under Review') && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleClaimAdjudicate(claim.id, 'Approved')}
                        className="p-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition-all cursor-pointer"
                      >
                        <Check size={12} />
                      </button>
                      <button
                        onClick={() => handleClaimAdjudicate(claim.id, 'Rejected')}
                        className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Invoice Modal */}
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
              className="fixed inset-0 m-auto w-[90%] sm:w-[450px] h-[480px] bg-[#0b0f19] border border-white/10 rounded-2xl p-6 z-50 overflow-y-auto text-slate-200 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/5 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-white">Record Invoice Payment</h3>
                <button 
                  onClick={() => setShowAddInvoice(false)}
                  className="p-1 rounded hover:bg-white/5 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateInvoice} className="space-y-4 text-left">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-400">Patient Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Wanda Maximoff"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Department</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as any)}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Consultation">Consultation</option>
                      <option value="Pharmacy">Pharmacy</option>
                      <option value="Laboratory">Laboratory</option>
                      <option value="Surgery">Surgery</option>
                      <option value="Emergency">Emergency</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Gross Charge (Rs)</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={amount}
                      onChange={(e) => setAmount(Number(e.target.value))}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Filing Method</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as any)}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Credit Card">Credit Card</option>
                      <option value="Insurance">Insurance Carrier</option>
                      <option value="Bank Transfer">Bank Wire</option>
                      <option value="Cash">Cash Drawer</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-400">Payment Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as any)}
                      className="w-full bg-[#030712] border border-white/5 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Paid">Cleared / Paid</option>
                      <option value="Pending">Pending Audit</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white cursor-pointer"
                >
                  Record Payment & Settle Invoice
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
                    <span>Invoice posted. Global ledgers synchronized.</span>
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
