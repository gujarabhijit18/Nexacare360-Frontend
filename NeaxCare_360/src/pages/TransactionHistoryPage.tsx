import React, { useState, useMemo, useEffect, useCallback } from 'react';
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
    Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { useApp } from '@/context/AppContext';
import { recentTransactions, demoInsuranceClaims } from '@/data/revenue';
import { getTransactionHistorySummaryApi, listTransactionHistoriesApi, getTransactionHistoryByIdApi, deleteTransactionApi } from '../api/api';
import { Loader2 } from 'lucide-react';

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
    relatedTo?: string;
    sourceId?: number;
    sourceModule?: string;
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
        relatedTo: 'Staff (Salary)'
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
        relatedTo: 'City Energy (Vendor)'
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
        relatedTo: 'Plumbing Vendor'
    },
];

// ── Component ──────────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

const normalizeEventType = (type: string): AuditEventType => {
    const t = String(type || '').trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (t.includes('invoice')) return 'Invoice Created';
    if (t.includes('payment') || t.includes('received') || t.includes('income')) return 'Payment Received';
    if (t.includes('refund')) return 'Refund Processed';
    if (t.includes('expense')) return 'Expense Recorded';
    if (t.includes('insurance') || t.includes('claim')) return 'Insurance Claim Updated';
    return 'Invoice Created';
};

const normalizeStatus = (status: string): AuditStatus => {
    const s = String(status || '').trim().toLowerCase();
    if (s === 'completed' || s === 'paid' || s === 'success') return 'Completed';
    if (s === 'pending') return 'Pending';
    if (s === 'refunded') return 'Refunded';
    if (s === 'rejected' || s === 'failed') return 'Rejected';
    if (s === 'approved') return 'Approved';
    if (s === 'under review' || s === 'under_review') return 'Under Review';
    return 'Completed';
};

export const TransactionHistoryPage: React.FC = () => {
    const [historyEntries, setHistoryEntries] = useState<AuditLogEntry[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [totalHistoryItems, setTotalHistoryItems] = useState(0);
    const [totalHistoryPages, setTotalHistoryPages] = useState(1);

    // ── Filter state ──────────────────────────────────────────────────────────

    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<AuditEventType | 'All'>('All');
    const [statusFilter, setStatusFilter] = useState<AuditStatus | 'All'>('All');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [page, setPage] = useState(1);

    const [summary, setSummary] = useState({
        total_income: 0,
        total_expense: 0,
        net_cash_flow: 0,
        total_refunds: 0,
        total_receivables: 0,
    });
    const [loadingSummary, setLoadingSummary] = useState(false);

    const fetchSummary = async () => {
        setLoadingSummary(true);
        try {
            const res = await getTransactionHistorySummaryApi();
            if (res?.success && res?.data) {
                const data = res.data;
                setSummary({
                    total_income: Number(data.total_income) || 0,
                    total_expense: Number(data.total_expense) || 0,
                    net_cash_flow: Number(data.net_cash_flow) || 0,
                    total_refunds: Number(data.total_refunds) || 0,
                    total_receivables: Number(data.total_receivables) || 0,
                });
            }
        } catch (err) {
            console.error('Failed to fetch transaction history summary:', err);
        } finally {
            setLoadingSummary(false);
        }
    };

    const fetchTransactionHistories = useCallback(async () => {
        setLoadingHistory(true);
        try {
            const res = await listTransactionHistoriesApi({
                page: page,
                size: PAGE_SIZE,
                sort_by: 'created_at',
                sort_order: 'desc'
            });
            if (res?.success && res?.data) {
                const data = res.data;
                const items = data.items || [];
                const mapped = items.map((item: any) => {
                    return {
                        id: String(item.id),
                        eventType: normalizeEventType(item.event_type),
                        reference: item.reference_no || String(item.id),
                        description: item.description || '—',
                        amount: Number(item.amount) || 0,
                        status: normalizeStatus(item.status),
                        date: item.event_date || item.created_at || new Date().toISOString(),
                        actor: 'System',
                        meta: item.source_module ? `Module: ${item.source_module} | ID: ${item.source_id}` : '—',
                        relatedTo: item.source_module ? `${item.source_module} (ID: ${item.source_id})` : '—',
                        sourceId: item.source_id ? Number(item.source_id) : undefined,
                        sourceModule: item.source_module || undefined
                    };
                });
                setHistoryEntries(mapped);
                setTotalHistoryItems(data.total || 0);
                setTotalHistoryPages(data.pages || 1);
            }
        } catch (err) {
            console.error('Failed to fetch transaction histories:', err);
        } finally {
            setLoadingHistory(false);
        }
    }, [page]);

    useEffect(() => {
        fetchSummary();
    }, []);

    useEffect(() => {
        fetchTransactionHistories();
    }, [fetchTransactionHistories]);

    const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const handleViewDetail = async (entry: AuditLogEntry) => {
        setSelectedEntry(entry);
        setLoadingDetail(true);
        try {
            const res = await getTransactionHistoryByIdApi(entry.id);
            if (res?.success && res?.data) {
                const item = res.data;
                setSelectedEntry({
                    id: String(item.id),
                    eventType: normalizeEventType(item.event_type),
                    reference: item.reference_no || String(item.id),
                    description: item.description || '—',
                    amount: Number(item.amount) || 0,
                    status: normalizeStatus(item.status),
                    date: item.event_date || item.created_at || new Date().toISOString(),
                    actor: 'System',
                    meta: item.source_module ? `Module: ${item.source_module} | ID: ${item.source_id}` : '—',
                    relatedTo: item.source_module ? `${item.source_module} (ID: ${item.source_id})` : '—',
                    sourceId: item.source_id ? Number(item.source_id) : undefined,
                    sourceModule: item.source_module || undefined
                });
            }
        } catch (err) {
            console.error('Failed to fetch transaction detail by ID:', err);
            triggerToast('Failed to load transaction details.', 'error');
        } finally {
            setLoadingDetail(false);
        }
    };

    const triggerToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

    const [deletingTxnId, setDeletingTxnId] = useState<string | null>(null);

    const handleDeleteTransaction = async (txnId: number, auditId: string) => {
        if (!window.confirm("Are you sure you want to delete this transaction?")) {
            return;
        }
        setDeletingTxnId(auditId);
        try {
            const res = await deleteTransactionApi(txnId);
            if (res?.success) {
                triggerToast(res?.message || 'Transaction deleted successfully', 'success');
                setSelectedEntry(null);
                fetchSummary();
                fetchTransactionHistories();
            } else {
                triggerToast(res?.message || 'Failed to delete transaction', 'error');
            }
        } catch (err) {
            console.error('Failed to delete transaction:', err);
            triggerToast('An error occurred while deleting the transaction.', 'error');
        } finally {
            setDeletingTxnId(null);
        }
    };

    const filteredEntries = useMemo(() => {
        return historyEntries.filter((e) => {
            if (
                searchQuery &&
                !e.description.toLowerCase().includes(searchQuery.toLowerCase()) &&
                !e.reference.toLowerCase().includes(searchQuery.toLowerCase()) &&
                !(e.relatedTo && e.relatedTo.toLowerCase().includes(searchQuery.toLowerCase()))
            )
                return false;
            if (typeFilter !== 'All' && e.eventType !== typeFilter) return false;
            if (statusFilter !== 'All' && e.status !== statusFilter) return false;
            if (startDate && e.date < startDate) return false;
            if (endDate && e.date > endDate) return false;
            return true;
        });
    }, [historyEntries, searchQuery, typeFilter, statusFilter, startDate, endDate]);

    const totalPages = totalHistoryPages;
    const pagedEntries = filteredEntries;

    const handleReset = () => {
        setSearchQuery('');
        setTypeFilter('All');
        setStatusFilter('All');
        setStartDate('');
        setEndDate('');
        setPage(1);
        fetchSummary();
        fetchTransactionHistories();
        triggerToast('Filters cleared', 'success');
    };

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
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                    { label: 'Total Income', value: formatCurrency(summary.total_income), color: 'text-indigo-600', bg: 'bg-indigo-50', icon: <TrendingUp size={18} /> },
                    { label: 'Total Expense', value: formatCurrency(summary.total_expense), color: 'text-amber-600', bg: 'bg-amber-50', icon: <TrendingDown size={18} /> },
                    { label: 'Net Cash Flow', value: formatCurrency(summary.net_cash_flow), color: summary.net_cash_flow >= 0 ? 'text-emerald-600' : 'text-rose-600', bg: summary.net_cash_flow >= 0 ? 'bg-emerald-50' : 'bg-rose-50', icon: <Check size={18} /> },
                    { label: 'Total Refunds', value: formatCurrency(summary.total_refunds), color: 'text-rose-600', bg: 'bg-rose-50', icon: <RefreshCw size={18} /> },
                    { label: 'Total Receivables', value: formatCurrency(summary.total_receivables), color: 'text-blue-600', bg: 'bg-blue-50', icon: <FileText size={18} /> },
                ].map((kpi) => (
                    <div
                        key={kpi.label}
                        className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm flex items-center justify-between"
                    >
                        <div className="space-y-1.5">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{kpi.label}</p>
                            {loadingSummary ? (
                                <div className="h-6 w-24 bg-slate-100 animate-pulse rounded-md mt-1" />
                            ) : (
                                <h3 className={`text-lg md:text-xl font-bold tracking-tight ${kpi.color}`}>{kpi.value}</h3>
                            )}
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
                className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm relative min-h-[200px]"
            >
                {loadingHistory && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-xs z-10 rounded-2xl">
                        <Loader2 className="animate-spin text-indigo-600" size={32} />
                    </div>
                )}
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                        <thead>
                            <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-400 font-bold">
                                <th className="py-3 px-3">Date</th>
                                <th className="py-3 px-3">Event Type</th>
                                <th className="py-3 px-3">Reference</th>
                                <th className="py-3 px-3">Related To</th>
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
                                    <td className="py-3 px-3 text-slate-600 font-medium whitespace-nowrap">{entry.relatedTo || '—'}</td>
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
                                    <td className="py-3 px-3 text-right flex justify-end gap-2">
                                        <button
                                            id={`txn-detail-btn-${entry.id}`}
                                            onClick={() => handleViewDetail(entry)}
                                            className="p-1.5 rounded-lg bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 transition-all cursor-pointer inline-flex"
                                            title="View Detail"
                                        >
                                            <Eye size={13} />
                                        </button>
                                        {entry.eventType === 'Payment Received' && entry.sourceId && (
                                            <button
                                                id={`txn-delete-btn-${entry.id}`}
                                                onClick={() => handleDeleteTransaction(entry.sourceId!, entry.id)}
                                                disabled={deletingTxnId === entry.id}
                                                className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex disabled:opacity-50"
                                                title="Delete Transaction"
                                            >
                                                {deletingTxnId === entry.id ? (
                                                    <Loader2 size={13} className="animate-spin" />
                                                ) : (
                                                    <Trash2 size={13} />
                                                )}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {pagedEntries.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="py-10 text-center text-slate-500 italic">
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
                                    <h3 className="font-extrabold text-lg text-slate-900 font-mono mt-1 flex items-center gap-2">
                                        {selectedEntry.reference}
                                        {loadingDetail && <Loader2 className="animate-spin text-indigo-600 h-4 w-4" />}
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
                                    { label: 'Related To', value: selectedEntry.relatedTo || '—' },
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

                            {/* Delete button */}
                            {selectedEntry.eventType === 'Payment Received' && selectedEntry.sourceId && (
                                <div className="mt-auto pt-6 border-t border-slate-100">
                                    <button
                                        id="txn-drawer-delete-btn"
                                        onClick={() => handleDeleteTransaction(selectedEntry.sourceId!, selectedEntry.id)}
                                        disabled={deletingTxnId === selectedEntry.id}
                                        className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                                    >
                                        {deletingTxnId === selectedEntry.id ? (
                                            <Loader2 size={14} className="animate-spin" />
                                        ) : (
                                            <Trash2 size={14} />
                                        )}
                                        Delete Transaction
                                    </button>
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
