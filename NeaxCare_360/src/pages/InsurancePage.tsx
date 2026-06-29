import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ShieldCheck,
    Plus,
    Search,
    Eye,
    X,
    FileCheck,
    Check,
    AlertCircle,
    FileText,
    Edit,
    Ban,
    RefreshCw
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';

interface InsuranceClaim {
    id: string;
    patientName: string;
    policyNumber: string;
    provider: string;
    date: string;
    amount: number;
    status: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';
    settlementDate?: string;
    settlementAmount?: number;
    notes?: string;
}

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
};

export const InsurancePage: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'claims' | 'settlements'>('claims');

    // Local State
    const [claims, setClaims] = useState<InsuranceClaim[]>([
        { id: 'CLM-1001', patientName: 'John Doe', policyNumber: 'POL-A123', provider: 'BlueCross', date: '2026-06-01', amount: 1500, status: 'Pending' },
        { id: 'CLM-1002', patientName: 'Sarah Smith', policyNumber: 'POL-B456', provider: 'Aetna', date: '2026-06-05', amount: 3200, status: 'Approved', settlementDate: '2026-06-10', settlementAmount: 3200 },
        { id: 'CLM-1003', patientName: 'Mike Johnson', policyNumber: 'POL-C789', provider: 'Cigna', date: '2026-06-08', amount: 450, status: 'Rejected', notes: 'Out of network provider' }
    ]);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');

    // Modals
    const [showClaimModal, setShowClaimModal] = useState(false);
    const [selectedClaim, setSelectedClaim] = useState<InsuranceClaim | null>(null);

    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const triggerToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

    // Form States - New Claim
    const [newClaimPatient, setNewClaimPatient] = useState('');
    const [newClaimPolicy, setNewClaimPolicy] = useState('');
    const [newClaimProvider, setNewClaimProvider] = useState('BlueCross');
    const [newClaimDate, setNewClaimDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [newClaimAmount, setNewClaimAmount] = useState('');

    const [editingClaim, setEditingClaim] = useState<InsuranceClaim | null>(null);

    // Settlement Processing
    const [settleAmount, setSettleAmount] = useState('');

    const filteredClaims = useMemo(() => {
        const list = activeTab === 'claims' ? claims : claims.filter(c => c.status !== 'Pending');
        return list.filter(c => {
            if (searchQuery && !c.patientName.toLowerCase().includes(searchQuery.toLowerCase()) && !c.id.toLowerCase().includes(searchQuery.toLowerCase())) return false;
            if (activeTab === 'claims' && statusFilter !== 'All' && c.status !== statusFilter) return false;
            return true;
        }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [claims, searchQuery, statusFilter, activeTab]);

    const handleRecordClaim = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newClaimPatient || !newClaimPolicy || !newClaimAmount) {
            triggerToast('Please fill all required fields', 'error');
            return;
        }

        if (editingClaim) {
            setClaims(prev => prev.map(c => c.id === editingClaim.id ? {
                ...c,
                patientName: newClaimPatient,
                policyNumber: newClaimPolicy,
                provider: newClaimProvider,
                date: newClaimDate,
                amount: Number(newClaimAmount)
            } : c));
            triggerToast('Claim updated successfully', 'success');
        } else {
            const claim: InsuranceClaim = {
                id: `CLM-${1000 + claims.length + 1}`,
                patientName: newClaimPatient,
                policyNumber: newClaimPolicy,
                provider: newClaimProvider,
                date: newClaimDate,
                amount: Number(newClaimAmount),
                status: 'Pending'
            };

            setClaims(prev => [claim, ...prev]);
            triggerToast('Claim recorded successfully', 'success');
        }

        setShowClaimModal(false);
        setEditingClaim(null);
        setNewClaimPatient('');
        setNewClaimPolicy('');
        setNewClaimAmount('');
    };

    const handleCloseClaimModal = () => {
        setShowClaimModal(false);
        setEditingClaim(null);
        setNewClaimPatient('');
        setNewClaimPolicy('');
        setNewClaimAmount('');
    };

    const handleStartEditClaim = (claim: InsuranceClaim) => {
        setEditingClaim(claim);
        setNewClaimPatient(claim.patientName);
        setNewClaimPolicy(claim.policyNumber);
        setNewClaimProvider(claim.provider);
        setNewClaimDate(claim.date);
        setNewClaimAmount(String(claim.amount));
        setShowClaimModal(true);
    };

    const handleCancelClaim = (id: string) => {
        setClaims(prev => prev.map(c => c.id === id ? { ...c, status: 'Cancelled' as const } : c));
        triggerToast('Claim cancelled successfully', 'success');
    };

    const handleProcessSettlement = (claimId: string, status: 'Approved' | 'Rejected', amount?: number) => {
        setClaims(prev => prev.map(c => {
            if (c.id === claimId) {
                return {
                    ...c,
                    status,
                    settlementDate: new Date().toISOString().split('T')[0],
                    settlementAmount: status === 'Approved' ? (amount || c.amount) : undefined
                };
            }
            return c;
        }));
        triggerToast(`Claim ${status.toLowerCase()} successfully`, 'success');
        setSelectedClaim(null);
    };

    const [loading, setLoading] = useState(false);
    const handleRefresh = () => {
        setLoading(true);
        setTimeout(() => {
            setLoading(false);
        }, 600);
    };

    return (
        <div className="space-y-6 text-left relative min-h-screen pb-12 text-slate-800">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
                <PageHeader
                    title="Insurance Management"
                    subtitle="Process claims, track status, and monitor insurance settlements."
                />
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleRefresh}
                        disabled={loading}
                        className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition-all font-bold text-xs text-slate-700 shadow-sm cursor-pointer disabled:opacity-50"
                    >
                        <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                        Refresh
                    </button>
                    <button
                        onClick={() => setShowClaimModal(true)}
                        className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg cursor-pointer"
                    >
                        <Plus size={15} /> New Claim
                    </button>
                </div>
            </div>

            <div className="flex border border-slate-200 p-1 rounded-xl bg-slate-100 w-full md:w-fit gap-1">
                {(['claims', 'settlements'] as const).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`flex-1 md:flex-initial px-6 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${activeTab === tab
                                ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/50'
                                : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
                            }`}
                    >
                        {tab === 'claims' ? 'Claims Listing' : 'Settlement Records'}
                    </button>
                ))}
            </div>

            <AnimatePresence mode="wait">
                <motion.div key={activeTab} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
                    <div className="p-4 rounded-xl border bg-white border-slate-200 shadow-sm flex flex-wrap gap-4 items-center">
                        <div className="relative flex-1 min-w-[200px]">
                            <Search size={14} className="absolute left-3.5 top-3 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Search by Patient Name or Claim ID..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                        {activeTab === 'claims' && (
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Status</span>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="All">All Claims</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Approved">Approved</option>
                                    <option value="Rejected">Rejected</option>
                                </select>
                            </div>
                        )}
                    </div>

                    <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs text-slate-700">
                                <thead>
                                    <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-400 font-bold">
                                        <th className="py-3 px-3">Claim ID</th>
                                        <th className="py-3 px-3">Date</th>
                                        <th className="py-3 px-3">Patient</th>
                                        <th className="py-3 px-3">Provider</th>
                                        <th className="py-3 px-3">Claim Amount</th>
                                        {activeTab === 'settlements' && <th className="py-3 px-3">Settled Amount</th>}
                                        <th className="py-3 px-3">Status</th>
                                        <th className="py-3 px-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredClaims.map((claim) => (
                                        <tr key={claim.id} className="hover:bg-slate-50/50">
                                            <td className="py-3 px-3 font-mono font-bold text-slate-900">{claim.id}</td>
                                            <td className="py-3 px-3 text-slate-500 font-mono">{activeTab === 'settlements' && claim.settlementDate ? claim.settlementDate : claim.date}</td>
                                            <td className="py-3 px-3 font-semibold text-slate-900 flex flex-col">
                                                <span>{claim.patientName}</span>
                                                <span className="text-[9px] uppercase font-mono text-slate-400 font-normal">POL: {claim.policyNumber}</span>
                                            </td>
                                            <td className="py-3 px-3">
                                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                                                    {claim.provider}
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 font-mono font-bold text-slate-700">
                                                {formatCurrency(claim.amount)}
                                            </td>
                                            {activeTab === 'settlements' && (
                                                <td className="py-3 px-3 font-mono font-bold text-indigo-600">
                                                    {claim.settlementAmount ? formatCurrency(claim.settlementAmount) : '—'}
                                                </td>
                                            )}
                                            <td className="py-3 px-3">
                                                <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider ${claim.status === 'Approved' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                                                        claim.status === 'Pending' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                                        claim.status === 'Cancelled' ? 'bg-slate-100 text-slate-500 border-slate-200' :
                                                        'bg-rose-50 text-rose-600 border-rose-200'
                                                    }`}>
                                                    {claim.status}
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 text-right">
                                                <div className="flex justify-end gap-1.5">
                                                    <button
                                                        onClick={() => {
                                                            setSelectedClaim(claim);
                                                            triggerToast('Viewing claim details', 'success');
                                                        }}
                                                        className="p-1.5 rounded-lg bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 transition-all cursor-pointer inline-flex"
                                                        title="View Details"
                                                    >
                                                        <Eye size={13} />
                                                    </button>
                                                    {claim.status === 'Pending' && (
                                                        <>
                                                            <button
                                                                onClick={() => handleStartEditClaim(claim)}
                                                                className="p-1.5 rounded-lg bg-cyan-50/50 hover:bg-cyan-100 text-cyan-600 transition-all cursor-pointer inline-flex"
                                                                title="Edit Claim"
                                                            >
                                                                <Edit size={13} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleCancelClaim(claim.id)}
                                                                className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex"
                                                                title="Cancel / Withdraw Claim"
                                                            >
                                                                <Ban size={13} />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredClaims.length === 0 && (
                                        <tr>
                                            <td colSpan={activeTab === 'settlements' ? 8 : 7} className="py-8 text-center text-slate-500 italic">No records match the current filters.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </motion.div>
            </AnimatePresence>

            {/* New Claim Modal */}
            <AnimatePresence>
                {showClaimModal && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 z-40" onClick={handleCloseClaimModal} />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="fixed inset-0 m-auto w-[90%] md:w-[600px] h-fit bg-white border border-slate-200 rounded-2xl p-6 z-50 shadow-2xl"
                        >
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">
                                    {editingClaim ? 'Edit Insurance Claim' : 'New Insurance Claim'}
                                </h3>
                                <button onClick={handleCloseClaimModal} className="text-slate-500 hover:text-slate-900"><X size={16} /></button>
                            </div>
                            <form onSubmit={handleRecordClaim} className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Patient Name</label>
                                        <input type="text" required value={newClaimPatient} onChange={e => setNewClaimPatient(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Insurance Provider</label>
                                        <select value={newClaimProvider} onChange={e => setNewClaimProvider(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                            <option value="BlueCross">BlueCross Shield</option>
                                            <option value="Aetna">Aetna</option>
                                            <option value="Cigna">Cigna</option>
                                            <option value="UnitedHealth">UnitedHealth Group</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Policy Number</label>
                                        <input type="text" required value={newClaimPolicy} onChange={e => setNewClaimPolicy(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono uppercase" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Claim Date</label>
                                        <input type="date" required value={newClaimDate} onChange={e => setNewClaimDate(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                    </div>
                                </div>
                                <div className="space-y-1 p-4 bg-slate-50 border border-slate-200 rounded-xl mt-2">
                                    <label className="text-[9px] uppercase font-bold text-slate-500">Total Claimable Amount ($)</label>
                                    <input type="number" required min="0.01" step="0.01" value={newClaimAmount} onChange={e => setNewClaimAmount(e.target.value)} className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 font-mono font-bold text-slate-900 mt-1" />
                                </div>
                                <div className="pt-4 flex gap-3">
                                    <button type="button" onClick={handleCloseClaimModal} className="flex-1 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-100">Cancel</button>
                                    <button type="submit" className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700">
                                        {editingClaim ? 'Save Changes' : 'Submit Claim'}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            {/* Claim Details & Processing Modal */}
            <AnimatePresence>
                {selectedClaim && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 z-40" onClick={() => setSelectedClaim(null)} />
                        <motion.div
                            initial={{ opacity: 0, x: 100 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 100 }}
                            className="fixed right-0 top-0 bottom-0 w-full md:w-[450px] bg-white border-l border-slate-200 p-6 z-50 shadow-2xl flex flex-col overflow-y-auto"
                        >
                            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-5 shrink-0">
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Claim Dossier</span>
                                    <div className="flex items-center gap-2 mt-1">
                                        <FileText size={16} className="text-indigo-600" />
                                        <h3 className="font-extrabold text-lg text-slate-900 font-mono">{selectedClaim.id}</h3>
                                    </div>
                                </div>
                                <button onClick={() => setSelectedClaim(null)} className="p-1.5 rounded hover:bg-slate-100 text-slate-500"><X size={18} /></button>
                            </div>

                            <div className="space-y-6 flex-1">
                                {/* Header Card */}
                                <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 shadow-sm relative overflow-hidden">
                                    <div className="absolute -right-4 -top-4 opacity-10 text-slate-900">
                                        <ShieldCheck size={100} />
                                    </div>
                                    <div className="relative z-10 space-y-4">
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <span className="text-[10px] uppercase font-bold text-slate-400">Patient</span>
                                                <p className="font-bold text-slate-900 text-base">{selectedClaim.patientName}</p>
                                            </div>
                                            <span className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${selectedClaim.status === 'Approved' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                                                    selectedClaim.status === 'Pending' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                                        'bg-rose-50 text-rose-600 border-rose-200'
                                                }`}>
                                                {selectedClaim.status}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <span className="text-[10px] uppercase font-bold text-slate-400">Original Claim Amnt</span>
                                                <p className="font-mono font-bold text-indigo-700">{formatCurrency(selectedClaim.amount)}</p>
                                            </div>
                                            <div>
                                                <span className="text-[10px] uppercase font-bold text-slate-400">Filing Date</span>
                                                <p className="font-mono text-sm text-slate-700">{selectedClaim.date}</p>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Insurance Policy info */}
                                <div className="space-y-3 p-4 rounded-xl border border-slate-100 bg-white shadow-sm">
                                    <h4 className="text-[10px] uppercase font-bold text-slate-400 border-b border-slate-100 pb-2">Policy Details</h4>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-bold text-slate-500">Provider</span>
                                        <span className="text-xs font-semibold text-slate-900 bg-slate-100 px-2 py-1 rounded">{selectedClaim.provider}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-xs font-bold text-slate-500">Policy Number</span>
                                        <span className="text-xs font-mono tracking-wider font-bold text-slate-900">{selectedClaim.policyNumber}</span>
                                    </div>
                                </div>

                                {/* Settlement Tracking Info */}
                                {selectedClaim.status !== 'Pending' && (
                                    <div className={`space-y-3 p-4 rounded-xl border shadow-sm ${selectedClaim.status === 'Approved' ? 'bg-emerald-50/50 border-emerald-100' : 'bg-rose-50/50 border-rose-100'}`}>
                                        <h4 className={`text-[10px] uppercase font-bold ${selectedClaim.status === 'Approved' ? 'text-emerald-600' : 'text-rose-600'} border-b ${selectedClaim.status === 'Approved' ? 'border-emerald-100' : 'border-rose-100'} pb-2`}>Settlement Record</h4>
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs font-bold text-slate-500">Settlement Date</span>
                                            <span className="text-xs font-mono font-bold text-slate-900">{selectedClaim.settlementDate || '—'}</span>
                                        </div>
                                        {selectedClaim.status === 'Approved' && (
                                            <div className="flex justify-between items-center">
                                                <span className="text-xs font-bold text-slate-500">Approved Amount</span>
                                                <span className="text-xs font-mono font-bold text-emerald-700">{selectedClaim.settlementAmount ? formatCurrency(selectedClaim.settlementAmount) : '—'}</span>
                                            </div>
                                        )}
                                        {selectedClaim.notes && (
                                            <div className="mt-2">
                                                <span className="text-[10px] uppercase font-bold text-slate-400">Notes / Reason</span>
                                                <p className="text-xs text-slate-700 mt-1">{selectedClaim.notes}</p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Processing Actions */}
                                {selectedClaim.status === 'Pending' && (
                                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                                        <div>
                                            <h4 className="text-xs font-bold text-slate-900">Process Settlement</h4>
                                            <p className="text-[10px] text-slate-500 mt-0.5">Approve or reject this pending insurance claim.</p>
                                        </div>
                                        <div className="space-y-1">
                                            <label className="text-[9px] uppercase font-bold text-slate-400">Final Settled Amount ($)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder={`Approve part or full... (Default: ${selectedClaim.amount})`}
                                                value={settleAmount}
                                                onChange={(e) => setSettleAmount(e.target.value)}
                                                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono"
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleProcessSettlement(selectedClaim.id, 'Approved', settleAmount ? Number(settleAmount) : selectedClaim.amount)}
                                                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all"
                                            >
                                                Approve
                                            </button>
                                            <button
                                                onClick={() => handleProcessSettlement(selectedClaim.id, 'Rejected')}
                                                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition-all"
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.95 }}
                        className={`fixed bottom-6 left-6 px-4 py-3 rounded-xl border shadow-xl z-50 flex items-center gap-2 max-w-[320px] font-bold text-xs ${toast.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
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
export default InsurancePage;
