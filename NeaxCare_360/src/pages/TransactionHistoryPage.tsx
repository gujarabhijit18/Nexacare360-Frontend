import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ClipboardList,
    Search,
    Eye,
    X,
    Check,
    AlertCircle,
    TrendingUp,
    TrendingDown,
    ShieldCheck,
    FileText,
    RefreshCw,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useApp } from '@/context/AppContext';
import { recentTransactions, demoInsuranceClaims } from '@/data/revenue';

// ── Types ──────────────────────────────────────────────────────────────────────

type AuditEventType =
    | 'Invoice Created'
    | 'Payment Received'
    | 'Refund Processed'
    | 'Expense Recorded'
    | 'Insurance Claim Updated';

type AuditStatus = 'Completed' | 'Pending' | 'Refunded' | 'Rejected' | 'Approved' | 'Under Review';

interface AuditLogEntry {
    id: string;
    eventType: AuditEventType;
    reference: string;
    description: string;
    amount: number;
    status: AuditStatus;
    date: string;
    actor: string;
    meta?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
        isNaN(amount) ? 0 : amount
    );

const formatDate = (dateStr: string) => {
    try {
        return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(new Date(dateStr));
    } catch {
        return dateStr;
    }
};

const EVENT_COLORS: Record<AuditEventType, string> = {
    'Invoice Created': 'bg-indigo-50 text-indigo-600 border-indigo-200',
    'Payment Received': 'bg-emerald-50 text-emerald-600 border-emerald-200',
    'Refund Processed': 'bg-rose-50 text-rose-600 border-rose-200',
    'Expense Recorded': 'bg-amber-50 text-amber-600 border-amber-200',
    'Insurance Claim Updated': 'bg-blue-50 text-blue-600 border-blue-200',
};

const EVENT_ICONS: Record<AuditEventType, React.ReactNode> = {
    'Invoice Created': <FileText size={13} />,
    'Payment Received': <TrendingUp size={13} />,
    'Refund Processed': <TrendingDown size={13} />,
    'Expense Recorded': <ClipboardList size={13} />,
    'Insurance Claim Updated': <ShieldCheck size={13} />,
};

const STATUS_COLORS: Record<AuditStatus, string> = {
    Completed: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    Pending: 'bg-amber-50 text-amber-600 border-amber-200',
    Refunded: 'bg-rose-50 text-rose-600 border-rose-200',
    Rejected: 'bg-rose-50 text-rose-600 border-rose-200',
    Approved: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    'Under Review': 'bg-blue-50 text-blue-600 border-blue-200',
};

// ─── Seed static expense-sourced entries (mirror of ExpensesPage seed data) ───
const STATIC_EXPENSE_ENTRIES: AuditLogEntry[] = [
    {
        id: 'AUD-EXP-101',
        eventType: 'Expense Recorded',
        reference: 'EXP-101',
        description: 'June Payroll Base',
        amount: 4500,
        status: 'Completed',
        date: '2026-06-01',
        actor: 'Accountant',
        meta: 'Category: Salary',
    },
    {
        id: 'AUD-EXP-102',
        eventType: 'Expense Recorded',
        reference: 'EXP-102',
        description: 'Electric Bill',
        amount: 850,
        status: 'Completed',
        date: '2026-06-05',
        actor: 'Accountant',
        meta: 'Vendor: City Energy | Category: Utilities',
    },
    {
        id: 'AUD-EXP-103',
        eventType: 'Expense Recorded',
        reference: 'EXP-103',
        description: 'Plumbing repair',
        amount: 1200,
        status: 'Pending',
        date: '2026-06-10',
        actor: 'Accountant',
        meta: 'Category: Maintenance',
    },
];

// ── Component ──────────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

export const TransactionHistoryPage: React.FC = () => {
    const { transactions, insuranceClaims } = useApp();

    // ── Derive audit log from context + static seeds ──────────────────────────

    const baseEntries = useMemo<AuditLogEntry[]>(() => {
        const entries: AuditLogEntry[] = [];

        // 1. Transactions → Payment Received / Refund Processed / Invoice Created
        const txSource = transactions.length > 0 ? transactions : recentTransactions;
        txSource.forEach((tx) => {
            if (tx.status === 'Refunded') {
                entries.push({
                    id: `AUD-${tx.id}-REF`,
                    eventType: 'Refund Processed',
                    reference: tx.id,
                    description: `Refund for ${tx.patientName} — ${tx.department}`,
                    amount: tx.amount,
                    status: 'Refunded',
                    date: tx.date,
                    actor: 'Accountant',
                    meta: `Method: ${tx.paymentMethod}`,
                });
            } else {
                // Emit an Invoice Created + Payment Received pair
                entries.push({
                    id: `AUD-${tx.id}-INV`,
                    eventType: 'Invoice Created',
                    reference: tx.id,
                    description: `Invoice for ${tx.patientName} — ${tx.department}`,
                    amount: tx.amount,
                    status: tx.status === 'Paid' ? 'Completed' : 'Pending',
                    date: tx.date,
                    actor: 'Accountant',
                    meta: `Dept: ${tx.department}`,
                });
                if (tx.status === 'Paid') {
                    entries.push({
                        id: `AUD-${tx.id}-PAY`,
                        eventType: 'Payment Received',
                        reference: tx.id,
                        description: `Payment collected from ${tx.patientName}`,
                        amount: tx.amount,
                        status: 'Completed',
                        date: tx.date,
                        actor: 'Accountant',
                        meta: `Method: ${tx.paymentMethod}`,
                    });
                }
            }
        });

        // 2. Insurance Claims → Insurance Claim Updated
        const claimSource = insuranceClaims.length > 0 ? insuranceClaims : demoInsuranceClaims;
        claimSource.forEach((claim) => {
            entries.push({
                id: `AUD-${claim.id}`,
                eventType: 'Insurance Claim Updated',
                reference: claim.id,
                description: `Claim by ${claim.patientName} — ${claim.provider}`,
                amount: claim.amountClaimed,
                status: claim.status as AuditStatus,
                date: claim.dateFiled,
                actor: 'Accountant',
                meta: `Policy: ${claim.policyNumber} | Approved: ${formatCurrency(claim.amountApproved)}`,
            });
        });

        // 3. Static expense seeds
        STATIC_EXPENSE_ENTRIES.forEach((e) => entries.push(e));

        // Sort newest first
        return entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [transactions, insuranceClaims]);

    // ── Filter state ──────────────────────────────────────────────────────────

    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<AuditEventType | 'All'>('All');
    const [statusFilter, setStatusFilter] = useState<AuditStatus | 'All'>('All');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [page, setPage] = useState(1);

    const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const triggerToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

    const filteredEntries = useMemo(() => {
        return baseEntries.filter((e) => {
            if (
                searchQuery &&
                !e.description.toLowerCase().includes(searchQuery.toLowerCase()) &&
                !e.reference.toLowerCase().includes(searchQuery.toLowerCase())
            )
                return false;
            if (typeFilter !== 'All' && e.eventType !== typeFilter) return false;
            if (statusFilter !== 'All' && e.status !== statusFilter) return false;
            if (startDate && e.date < startDate) return false;
            if (endDate && e.date > endDate) return false;
            return true;
        });
    }, [baseEntries, searchQuery, typeFilter, statusFilter, startDate, endDate]);

    const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
    const pagedEntries = filteredEntries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const handleReset = () => {
        setSearchQuery('');
        setTypeFilter('All');
        setStatusFilter('All');
        setStartDate('');
        setEndDate('');
        setPage(1);
        triggerToast('Filters cleared', 'success');
    };

    // KPI summaries derived from filtered entries
    const kpiTotal = filteredEntries.reduce((s, e) => s + e.amount, 0);
    const kpiCompleted = filteredEntries.filter((e) => e.status === 'Completed').length;
    const kpiPending = filteredEntries.filter((e) => e.status === 'Pending').length;
    const kpiRefunds = filteredEntries.filter((e) => e.eventType === 'Refund Processed').length;

    return (
        <div className="space-y-6 text-left relative min-h-screen pb-12 text-slate-800">

            {/* ── Header ─────────────────────────────────────────────────────────── */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
                <PageHeader
                    title="Transaction History"
                    subtitle="Complete financial audit log — invoices, payments, refunds, expenses, and insurance events."
                />
                <button
                    id="txn-history-reset-btn"
                    onClick={handleReset}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-bold transition-all cursor-pointer"
                    title="Reset all filters"
                >
                    <RefreshCw size={14} />
                    Reset Filters
                </button>
            </div>

            {/* ── KPI Cards ──────────────────────────────────────────────────────── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: 'Total Amount', value: formatCurrency(kpiTotal), color: 'text-indigo-600', bg: 'bg-indigo-50', icon: <TrendingUp size={18} /> },
                    { label: 'Completed', value: String(kpiCompleted), color: 'text-emerald-600', bg: 'bg-emerald-50', icon: <Check size={18} /> },
                    { label: 'Pending', value: String(kpiPending), color: 'text-amber-600', bg: 'bg-amber-50', icon: <ClipboardList size={18} /> },
                    { label: 'Refunds', value: String(kpiRefunds), color: 'text-rose-600', bg: 'bg-rose-50', icon: <TrendingDown size={18} /> },
                ].map((kpi) => (
                    <div
                        key={kpi.label}
                        className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between"
                    >
                        <div className="space-y-1.5">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{kpi.label}</p>
                            <h3 className={`text-xl font-bold tracking-tight ${kpi.color}`}>{kpi.value}</h3>
                        </div>
                        <div className={`p-3 rounded-xl ${kpi.bg} ${kpi.color}`}>{kpi.icon}</div>
                    </div>
                ))}
            </div>

            {/* ── Filters ────────────────────────────────────────────────────────── */}
            <div className="p-4 rounded-xl border bg-white border-slate-200 shadow-sm flex flex-wrap gap-4 items-center">
                {/* Search */}
                <div className="relative flex-1 min-w-[200px]">
                    <Search size={14} className="absolute left-3.5 top-3 text-slate-400" />
                    <input
                        id="txn-history-search"
                        type="text"
                        placeholder="Search by description or reference..."
                        value={searchQuery}
                        onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
                        className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                    />
                </div>

                {/* Type filter */}
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Type</span>
                    <select
                        id="txn-history-type-filter"
                        value={typeFilter}
                        onChange={(e) => { setTypeFilter(e.target.value as AuditEventType | 'All'); setPage(1); }}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    >
                        <option value="All">All Types</option>
                        <option value="Invoice Created">Invoice Created</option>
                        <option value="Payment Received">Payment Received</option>
                        <option value="Refund Processed">Refund Processed</option>
                        <option value="Expense Recorded">Expense Recorded</option>
                        <option value="Insurance Claim Updated">Insurance Claim Updated</option>
                    </select>
                </div>

                {/* Status filter */}
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Status</span>
                    <select
                        id="txn-history-status-filter"
                        value={statusFilter}
                        onChange={(e) => { setStatusFilter(e.target.value as AuditStatus | 'All'); setPage(1); }}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    >
                        <option value="All">All Statuses</option>
                        <option value="Completed">Completed</option>
                        <option value="Pending">Pending</option>
                        <option value="Refunded">Refunded</option>
                        <option value="Approved">Approved</option>
                        <option value="Under Review">Under Review</option>
                        <option value="Rejected">Rejected</option>
                    </select>
                </div>

                {/* Date range */}
                <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">From</span>
                    <input
                        id="txn-history-start-date"
                        type="date"
                        value={startDate}
                        onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    />
                    <span className="text-[10px] font-bold text-slate-400 uppercase">To</span>
                    <input
                        id="txn-history-end-date"
                        type="date"
                        value={endDate}
                        onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
                        className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    />
                </div>
            </div>

            {/* ── Count badge ────────────────────────────────────────────────────── */}
            <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 font-medium">
                    Showing <span className="font-bold text-slate-800">{filteredEntries.length}</span> audit events
                </p>
                <p className="text-xs text-slate-400 font-mono">
                    Page {page} / {totalPages}
                </p>
            </div>

            {/* ── Audit Table ────────────────────────────────────────────────────── */}
            <motion.div
                key="audit-table"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm"
            >
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                        <thead>
                            <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-400 font-bold">
                                <th className="py-3 px-3">Date</th>
                                <th className="py-3 px-3">Event Type</th>
                                <th className="py-3 px-3">Reference</th>
                                <th className="py-3 px-3">Description</th>
                                <th className="py-3 px-3">Amount</th>
                                <th className="py-3 px-3">Status</th>
                                <th className="py-3 px-3 text-right">Detail</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {pagedEntries.map((entry) => (
                                <tr key={entry.id} className="hover:bg-slate-50/50 transition-colors">
                                    <td className="py-3 px-3 font-mono text-slate-500 whitespace-nowrap">
                                        {formatDate(entry.date)}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span
                                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[9px] font-bold border uppercase tracking-wider whitespace-nowrap ${EVENT_COLORS[entry.eventType]}`}
                                        >
                                            {EVENT_ICONS[entry.eventType]}
                                            {entry.eventType}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">{entry.reference}</td>
                                    <td className="py-3 px-3 font-semibold text-slate-900 max-w-[240px] truncate">
                                        {entry.description}
                                    </td>
                                    <td className="py-3 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                                        {formatCurrency(entry.amount)}
                                    </td>
                                    <td className="py-3 px-3">
                                        <span
                                            className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider whitespace-nowrap ${STATUS_COLORS[entry.status]}`}
                                        >
                                            {entry.status}
                                        </span>
                                    </td>
                                    <td className="py-3 px-3 text-right">
                                        <button
                                            id={`txn-detail-btn-${entry.id}`}
                                            onClick={() => setSelectedEntry(entry)}
                                            className="p-1.5 rounded-lg bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 transition-all cursor-pointer inline-flex"
                                            title="View Detail"
                                        >
                                            <Eye size={13} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {pagedEntries.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="py-10 text-center text-slate-500 italic">
                                        No audit events match the current filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-100">
                        <button
                            id="txn-history-prev"
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            disabled={page === 1}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                            <ChevronLeft size={14} /> Previous
                        </button>
                        <div className="flex gap-1.5">
                            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                                const p = i + 1;
                                return (
                                    <button
                                        key={p}
                                        id={`txn-history-page-${p}`}
                                        onClick={() => setPage(p)}
                                        className={`h-8 w-8 rounded-lg text-xs font-bold border transition-all cursor-pointer ${p === page
                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                            }`}
                                    >
                                        {p}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            id="txn-history-next"
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            disabled={page === totalPages}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                        >
                            Next <ChevronRight size={14} />
                        </button>
                    </div>
                )}
            </motion.div>

            {/* ── Detail Drawer ─────────────────────────────────────────────────── */}
            <AnimatePresence>
                {selectedEntry && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 0.4 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 bg-slate-900/40 z-40"
                            onClick={() => setSelectedEntry(null)}
                        />
                        <motion.div
                            initial={{ opacity: 0, x: 100 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 100 }}
                            className="fixed right-0 top-0 bottom-0 w-full sm:w-[420px] bg-white border-l border-slate-200 p-6 z-50 shadow-2xl flex flex-col"
                        >
                            {/* Drawer header */}
                            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-5">
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">
                                        Audit Event Detail
                                    </span>
                                    <h3 className="font-extrabold text-lg text-slate-900 font-mono mt-1">
                                        {selectedEntry.reference}
                                    </h3>
                                </div>
                                <button
                                    id="txn-detail-close"
                                    onClick={() => setSelectedEntry(null)}
                                    className="p-1.5 rounded hover:bg-slate-100 text-slate-500"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Amount block */}
                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-2 mb-5">
                                <span className="text-[10px] uppercase font-bold text-slate-400">Amount</span>
                                <p className="text-2xl font-bold font-mono text-slate-900">
                                    {formatCurrency(selectedEntry.amount)}
                                </p>
                                <div className="flex items-center justify-center gap-2">
                                    <span
                                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[9px] font-bold border uppercase tracking-wider ${EVENT_COLORS[selectedEntry.eventType]}`}
                                    >
                                        {EVENT_ICONS[selectedEntry.eventType]}
                                        {selectedEntry.eventType}
                                    </span>
                                    <span
                                        className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider ${STATUS_COLORS[selectedEntry.status]}`}
                                    >
                                        {selectedEntry.status}
                                    </span>
                                </div>
                            </div>

                            {/* Detail rows */}
                            <div className="space-y-3 p-4 rounded-xl border border-slate-100 bg-white mb-5">
                                {[
                                    { label: 'Audit ID', value: selectedEntry.id },
                                    { label: 'Reference', value: selectedEntry.reference },
                                    { label: 'Date', value: formatDate(selectedEntry.date) },
                                    { label: 'Actor', value: selectedEntry.actor },
                                ].map((row) => (
                                    <div key={row.label} className="flex justify-between">
                                        <span className="text-xs font-bold text-slate-400">{row.label}</span>
                                        <span className="text-xs font-mono font-medium text-slate-900">{row.value}</span>
                                    </div>
                                ))}
                            </div>

                            {/* Description */}
                            <div className="space-y-1 mb-5">
                                <span className="text-xs font-bold text-slate-400">Description</span>
                                <p className="text-sm text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100">
                                    {selectedEntry.description}
                                </p>
                            </div>

                            {/* Meta */}
                            {selectedEntry.meta && (
                                <div className="space-y-1">
                                    <span className="text-xs font-bold text-slate-400">Additional Info</span>
                                    <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 font-mono">
                                        {selectedEntry.meta}
                                    </p>
                                </div>
                            )}
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            {/* ── Toast ─────────────────────────────────────────────────────────── */}
            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.95 }}
                        className={`fixed bottom-6 left-6 px-4 py-3 rounded-xl border shadow-xl z-50 flex items-center gap-2 max-w-[320px] font-bold text-xs ${toast.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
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

export default TransactionHistoryPage;
