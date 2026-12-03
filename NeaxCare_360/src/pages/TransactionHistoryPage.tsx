import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
    SheetBody,
    SheetCloseButton,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { ExpandableText } from '@/components/ui/expandable-text';
import { ViewActionButton } from '@/components/ui/view-action-button';
import {
    ClipboardList,
    Search,
    Check,
    TrendingUp,
    TrendingDown,
    ShieldCheck,
    FileText,
    RefreshCw,
    Trash2,
    Loader2,
    CreditCard,
    Coins,
    DollarSign,
    Edit3,
    Plus,
    AlertCircle,
    Activity,
    Download,
    Upload,
    ChevronDown,
    FileSpreadsheet,
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { PageHeader } from '@/components/layout/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';
import { StatCard } from '@/components/cards/StatCard';
import { showApiError } from '@/utils/showApiError';
import {
    getTransactionHistorySummaryApi,
    listTransactionHistoriesApi,
    getTransactionHistoryByIdApi as getAuditHistoryByIdApi,
    deleteTransactionApi,
    listTransactionsApi,
    getTransactionByIdApi,
    updateTransactionApi,
    createTransactionApi,
    createTransactionHistoryApi,
    listBillsApi,
    getApiErrorMessage,
    downloadTransactionsBulkTemplateApi,
    uploadTransactionsBulkApi,
    exportTransactionsApi,
    hasApiAccessToken,
    TransactionItem,
} from '../api/api';
import {
    isBrowserOffline,
    isNetworkFailureError,
    subscribeNetworkStatus,
} from '@/utils/networkConnectivity';
import {
    saveOfflineTransactions,
    replaceOfflineTransactions,
    readOfflineTransactions,
    deleteOfflineTransaction,
    saveOfflineTransactionHistories,
    replaceOfflineTransactionHistories,
    readOfflineTransactionHistories,
    saveOfflineBills,
    replaceOfflineBills,
    readOfflineBills,
    readScopeSyncQueue,
    enqueueOfflineMutation,
    drainOfflineSyncQueue,
    retryFailedOfflineEntity,
    subscribeOfflineSyncResult,
    isOfflineScopeAuthenticated,
    isOfflineVerifiedMode,
    createTempTransactionId,
    isTempTransactionId,
    createTempHistoryId,
    isTempHistoryId,
    OFFLINE_PAGE_IDS,
    saveOfflinePageSnapshot,
    readOfflinePageSnapshot,
} from '@/offline';

import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import {
    useApiQuery,
    PageLoadingState,
    TableLoadingSkeleton,
    InlineRefreshing,
    QueryErrorState,
    EmptyDataState
} from '@/shared/performance';


function extractApiError(err: any): { message: string; fieldErrors?: Record<string, string> } {
    if (!err) return { message: 'An unexpected error occurred' };

    if (typeof err === 'string') return { message: err };

    let mainMessage = '';
    const fieldErrors: Record<string, string> = {};

    if (Array.isArray(err.detail)) {
        const msgs: string[] = [];
        err.detail.forEach((item: any) => {
            if (typeof item === 'string') {
                msgs.push(item);
            } else if (typeof item === 'object' && item !== null) {
                const rawLoc = Array.isArray(item.loc)
                    ? item.loc.filter((locItem: any) => locItem !== 'body' && locItem !== 'query' && locItem !== 'path').join('.')
                    : item.field || '';
                const msg = item.msg || item.message || JSON.stringify(item);
                if (rawLoc) {
                    fieldErrors[rawLoc] = msg;
                    if (rawLoc === 'event_type' || rawLoc === 'eventType') fieldErrors['historyEventType'] = msg;
                    if (rawLoc === 'reference_no' || rawLoc === 'referenceNo' || rawLoc === 'reference') fieldErrors['historyReferenceNo'] = msg;
                    if (rawLoc === 'description') fieldErrors['historyDescription'] = msg;
                    if (rawLoc === 'amount') {
                        fieldErrors['historyAmount'] = msg;
                        fieldErrors['createAmount'] = msg;
                    }
                    if (rawLoc === 'status') {
                        fieldErrors['historyStatus'] = msg;
                        fieldErrors['createStatus'] = msg;
                    }
                    if (rawLoc === 'source_module' || rawLoc === 'sourceModule') fieldErrors['historySourceModule'] = msg;
                    if (rawLoc === 'source_id' || rawLoc === 'sourceId') fieldErrors['historySourceId'] = msg;
                    if (rawLoc === 'event_date' || rawLoc === 'eventDate') fieldErrors['historyEventDate'] = msg;

                    // Live transactions fields
                    if (rawLoc === 'billing_id' || rawLoc === 'billingId') fieldErrors['createBillingId'] = msg;
                    if (rawLoc === 'payment_method' || rawLoc === 'paymentMethod') fieldErrors['createPaymentMethod'] = msg;
                    if (rawLoc === 'transaction_ref' || rawLoc === 'transactionRef') fieldErrors['createTransactionRef'] = msg;
                    if (rawLoc === 'payment_date' || rawLoc === 'paymentDate') fieldErrors['createPaymentDate'] = msg;
                    if (rawLoc === 'is_refund' || rawLoc === 'isRefund') fieldErrors['createIsRefund'] = msg;
                    if (rawLoc === 'refund_reason' || rawLoc === 'refundReason') fieldErrors['createRefundReason'] = msg;
                    msgs.push(`${rawLoc}: ${msg}`);
                } else {
                    msgs.push(msg);
                }
            }
        });
        mainMessage = msgs.length > 0 ? msgs.join('; ') : 'Validation failed';
    } else if (typeof err.detail === 'string') {
        mainMessage = err.detail;
    } else if (typeof err.message === 'string') {
        mainMessage = err.message;
    } else if (typeof err.error === 'string') {
        mainMessage = err.error;
    } else if (err.response?.data) {
        return extractApiError(err.response.data);
    }

    if (!mainMessage && typeof getApiErrorMessage === 'function') {
        mainMessage = getApiErrorMessage(err);
    }

    return {
        message: mainMessage || 'An error occurred while processing transaction',
        fieldErrors: Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined,
    };
}

// ── Audit Log Types & Helpers ───────────────────────────────────────────────────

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
    createdAt?: string;
    updatedAt?: string;
    rawEventType?: string;
    rawStatus?: string;
    _offlineSyncStatus?: 'pending' | 'failed';
    _offlineSyncError?: string;
    _requiresReconciliation?: boolean;
}

const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
        isNaN(amount) ? 0 : amount
    );

const getEventCount = (eventCounts: Record<string, number> | undefined, ...searchKeys: string[]): number => {
    if (!eventCounts) return 0;
    let total = 0;
    for (const [key, val] of Object.entries(eventCounts)) {
        const normalizedKey = key.toLowerCase().replace(/_/g, ' ').trim();
        if (searchKeys.some((sk) => normalizedKey.includes(sk.toLowerCase()))) {
            total += (val || 0);
        }
    }
    return total;
};

const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    try {
        return new Intl.DateTimeFormat('en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(new Date(dateStr));
    } catch {
        return dateStr;
    }
};

const formatPaymentMethod = (pm: string | null | undefined) => {
    if (!pm) return '—';
    const clean = pm.trim().toLowerCase();
    if (clean === 'c' || clean === 'cash') return 'Cash';
    if (clean === 'upi') return 'UPI';
    if (clean === 'cheque' || clean === 'check' || clean === 'cq') return 'Cheque';
    if (clean === 'cc' || clean === 'card' || clean === 'credit_card' || clean === 'credit card') return 'Credit Card';
    if (clean === 'insurance') return 'Insurance';
    if (clean === 'bank_transfer' || clean === 'bank transfer') return 'Bank Transfer';
    return pm;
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

const getTxnStatusColor = (status: string | null | undefined) => {
    const s = String(status || '').trim().toLowerCase();
    if (s === 'completed' || s === 'paid' || s === 'success') {
        return 'bg-emerald-50 text-emerald-600 border-emerald-200';
    }
    if (s === 'pending') {
        return 'bg-amber-50 text-amber-600 border-amber-200';
    }
    if (s === 'refunded' || s === 'failed' || s === 'rejected') {
        return 'bg-rose-50 text-rose-600 border-rose-200';
    }
    return 'bg-neutral-50 text-neutral-600 border-neutral-200';
};

const PAGE_SIZE = 10;
const TXN_PAGE_SIZE = 20;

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

const formatEventTitle = (rawKey: string): string => {
    if (!rawKey) return '';
    const clean = rawKey.trim();
    if (clean.includes('_') || clean.includes('-')) {
        return clean
            .split(/[-_]+/)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join(' ');
    }
    if (!clean.includes(' ') && /[a-z][A-Z]/.test(clean)) {
        return clean.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (s) => s.toUpperCase());
    }
    return clean;
};

const getEventCardStyle = (title: string) => {
    const lower = title.toLowerCase();
    if (lower.includes('expense')) {
        return {
            icon: <ClipboardList size={16} />,
            color: 'text-amber-600',
            bg: 'bg-amber-50',
            border: 'border-amber-200/60',
        };
    }
    if (lower.includes('invoice')) {
        return {
            icon: <FileText size={16} />,
            color: 'text-indigo-600',
            bg: 'bg-indigo-50',
            border: 'border-indigo-200/60',
        };
    }
    if (lower.includes('payment') || lower.includes('income') || lower.includes('received')) {
        return {
            icon: <TrendingUp size={16} />,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50',
            border: 'border-emerald-200/60',
        };
    }
    if (lower.includes('refund')) {
        return {
            icon: <RefreshCw size={16} />,
            color: 'text-rose-600',
            bg: 'bg-rose-50',
            border: 'border-rose-200/60',
        };
    }
    return {
        icon: <Coins size={16} />,
        color: 'text-purple-600',
        bg: 'bg-purple-50',
        border: 'border-purple-200/60',
    };
};

type OfflineTransactionItem = Omit<TransactionItem, 'id'> & {
    id: number | string;
    _offlineSyncStatus?: 'pending' | 'failed';
    _offlineSyncError?: string;
    _requiresReconciliation?: boolean;
};

const isOfflineOrNetworkFailure = (err?: unknown): boolean =>
    isBrowserOffline() || isNetworkFailureError(err);

const shouldUseOfflineTransactions = (): boolean =>
    isOfflineScopeAuthenticated() &&
    (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken());

export const TransactionHistoryPage: React.FC = () => {
    const { t } = useTranslation();
    const location = useLocation();
    // ── Main Page Tab State (Transactions active on load, or history if navigated with tab=history) ──
    const [activeTab, setActiveTab] = useState<'transactions' | 'history'>(() => {
        if ((window.history.state as any)?.usr?.tab === 'history' || new URLSearchParams(window.location.search).get('tab') === 'history') {
            return 'history';
        }
        return 'transactions';
    });

    useEffect(() => {
        if (location.state?.tab === 'history' || new URLSearchParams(location.search).get('tab') === 'history') {
            setActiveTab('history');
        }
    }, [location]);

    // ── Live Backend Transactions State (GET /api/v1/transactions) ───────────
    const [txnItems, setTxnItems] = useState<OfflineTransactionItem[]>([]);
    const [loadingTxns, setLoadingTxns] = useState(false);
    const [totalTxnItems, setTotalTxnItems] = useState(0);
    const [totalTxnPages, setTotalTxnPages] = useState(1);

    // Transactions Filter State
    const [txnPage, setTxnPage] = useState(1);
    const [txnSearch, setTxnSearch] = useState('');
    const [txnBillingId, setTxnBillingId] = useState('');
    const [txnPaymentFilter, setTxnPaymentFilter] = useState('All');
    const [txnStatusFilter, setTxnStatusFilter] = useState('All');
    const [txnStartDate, setTxnStartDate] = useState('');
    const [txnEndDate, setTxnEndDate] = useState('');
    const [selectedTxn, setSelectedTxn] = useState<OfflineTransactionItem | null>(null);
    const [loadingTxnDetail, setLoadingTxnDetail] = useState(false);
    const [deletingTxnTabId, setDeletingTxnTabId] = useState<number | null>(null);
    const [activeTxnBulkAction, setActiveTxnBulkAction] = useState<'download' | 'upload' | 'export' | 'export-excel' | 'export-pdf' | null>(null);
    const txnBulkUploadInputRef = useRef<HTMLInputElement>(null);

    // Create Transaction State (POST /api/v1/transactions)
    const [showCreateTxnModal, setShowCreateTxnModal] = useState(false);
    const [createBillingId, setCreateBillingId] = useState('');
    const [createAmount, setCreateAmount] = useState('');
    const [createPaymentMethod, setCreatePaymentMethod] = useState('cash');
    const [createTransactionRef, setCreateTransactionRef] = useState('');
    const [createPaymentDate, setCreatePaymentDate] = useState(new Date().toISOString().substring(0, 16));
    const [createStatus, setCreateStatus] = useState('completed');
    const [createIsRefund, setCreateIsRefund] = useState(false);
    const [createRefundReason, setCreateRefundReason] = useState('');
    const [submittingCreate, setSubmittingCreate] = useState(false);
    const [createTxnFormErrors, setCreateTxnFormErrors] = useState<{
        createBillingId?: string;
        createAmount?: string;
        createPaymentMethod?: string;
        createTransactionRef?: string;
        createPaymentDate?: string;
        createStatus?: string;
        createIsRefund?: string;
        createRefundReason?: string;
        apiError?: string;
    }>({});

    const resetCreateTxnForm = () => {
        setCreateBillingId('');
        setCreateAmount('');
        setCreatePaymentMethod('cash');
        setCreateTransactionRef('');
        setCreatePaymentDate(new Date().toISOString().substring(0, 16));
        setCreateStatus('completed');
        setCreateIsRefund(false);
        setCreateRefundReason('');
        setCreateTxnFormErrors({});
    };

    const validateCreateTxnForm = (): boolean => {
        const errors: Record<string, string> = {};

        let maxBalanceDue: number | null = null;

        if (!createBillingId.trim()) {
            errors.createBillingId = 'Please select a Billing ID.';
        } else if (isNaN(Number(createBillingId.trim()))) {
            errors.createBillingId = 'Billing ID must be a valid number.';
        } else {
            const selectedBill = availableBills.find(
                (b: any) => String(b.id) === String(createBillingId.trim()) || String(b.bill_number) === String(createBillingId.trim()) || String(b.bill_id) === String(createBillingId.trim())
            );
            if (selectedBill) {
                const totalAmt = selectedBill.total_amount ?? selectedBill.grand_total ?? selectedBill.net_amount ?? selectedBill.amount ?? selectedBill.total ?? 0;
                const paidAmt = selectedBill.paid_amount ?? selectedBill.amount_paid ?? selectedBill.paid ?? 0;
                const calculatedDue = Math.max(0, totalAmt - paidAmt);
                const rawDue = selectedBill.due_amount ?? selectedBill.balance_due ?? selectedBill.pending_amount;
                const baseDue = rawDue !== undefined && rawDue !== null ? Number(rawDue) : calculatedDue;
                const queuedOfflinePaid = queuedPaymentsByBillId[String(selectedBill.id)] || 0;
                maxBalanceDue = Math.max(0, baseDue - queuedOfflinePaid);

                if (maxBalanceDue <= 0 && totalAmt > 0) {
                    errors.createBillingId = queuedOfflinePaid > 0
                        ? 'Selected bill has no remaining balance after queued offline payments.'
                        : 'Selected bill is already fully paid.';
                }
            }
        }

        if (!createAmount.trim()) {
            errors.createAmount = 'Amount is required.';
        } else {
            const num = Number(createAmount);
            if (isNaN(num)) {
                errors.createAmount = 'Amount must be a valid number.';
            } else if (num <= 0) {
                errors.createAmount = 'Amount must be greater than 0.';
            } else if (maxBalanceDue !== null && maxBalanceDue > 0 && num > maxBalanceDue) {
                errors.createAmount = `Amount exceeds remaining balance due of ₹${maxBalanceDue}.`;
            }
        }

        const validMethods = ['cash', 'upi', 'cheque'];
        if (!createPaymentMethod.trim()) {
            errors.createPaymentMethod = 'Payment method is required.';
        } else if (!validMethods.includes(createPaymentMethod.trim().toLowerCase())) {
            errors.createPaymentMethod = 'Payment method must be cash, upi, or cheque.';
        }

        if (!createStatus.trim()) {
            errors.createStatus = 'Status is required.';
        }

        if (createIsRefund && !createRefundReason.trim()) {
            errors.createRefundReason = 'Refund reason is required when transaction is marked as a refund.';
        }

        setCreateTxnFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    // Available Bills for Create Transaction Dropdown
    const [availableBills, setAvailableBills] = useState<any[]>([]);
    const [loadingBills, setLoadingBills] = useState(false);
    const [queuedPaymentsByBillId, setQueuedPaymentsByBillId] = useState<Record<string, number>>({});

    // Create Transaction History State (POST /api/v1/transaction-history)
    const [showCreateHistoryModal, setShowCreateHistoryModal] = useState(false);
    const [historyEventType, setHistoryEventType] = useState('Payment Received');
    const [historyReferenceNo, setHistoryReferenceNo] = useState('');
    const [historyDescription, setHistoryDescription] = useState('');
    const [historyAmount, setHistoryAmount] = useState('');
    const [historyStatus, setHistoryStatus] = useState('completed');
    const [historySourceModule, setHistorySourceModule] = useState('billing');
    const [historySourceId, setHistorySourceId] = useState('');
    const [historyEventDate, setHistoryEventDate] = useState(new Date().toISOString().substring(0, 16));
    const [submittingCreateHistory, setSubmittingCreateHistory] = useState(false);
    const [availableHistoryTransactions, setAvailableHistoryTransactions] = useState<TransactionItem[]>([]);
    const [loadingHistoryTransactions, setLoadingHistoryTransactions] = useState(false);
    const [historyFormErrors, setHistoryFormErrors] = useState<{
        historyEventType?: string;
        historyReferenceNo?: string;
        historyDescription?: string;
        historyAmount?: string;
        historyStatus?: string;
        historySourceModule?: string;
        historySourceId?: string;
        historyEventDate?: string;
        apiError?: string;
    }>({});

    const resetHistoryForm = () => {
        setHistoryEventType('Payment Received');
        setHistoryReferenceNo('');
        setHistoryDescription('');
        setHistoryAmount('');
        setHistoryStatus('completed');
        setHistorySourceModule('billing');
        setHistorySourceId('');
        setHistoryEventDate(new Date().toISOString().substring(0, 16));
        setHistoryFormErrors({});
    };

    const fetchAvailableHistoryTransactions = useCallback(async () => {
        if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
            setAvailableHistoryTransactions([]);
            return;
        }
        setLoadingHistoryTransactions(true);
        try {
            const fetchAllPages = async (
                fetcher: (params: Record<string, any>) => Promise<any>,
                extraParams: Record<string, any> = {}
            ): Promise<any[]> => {
                const firstRes: any = await fetcher({ ...extraParams, page: 1, size: 200, sort_by: 'created_at', sort_order: 'desc' });
                const firstData = firstRes?.data ?? firstRes;
                const firstItems = Array.isArray(firstData) ? firstData : (firstData?.items || firstData?.data || []);
                const totalPages = Number(firstData?.pages ?? firstData?.total_pages ?? 1);
                if (totalPages <= 1) return firstItems;

                const rest = await Promise.all(
                    Array.from({ length: Math.min(totalPages, 50) - 1 }, (_, i) =>
                        fetcher({ ...extraParams, page: i + 2, size: 200, sort_by: 'created_at', sort_order: 'desc' })
                            .then((res: any) => {
                                const d = res?.data ?? res;
                                return Array.isArray(d) ? d : (d?.items || d?.data || []);
                            })
                            .catch(() => [])
                    )
                );
                return [firstItems, ...rest].flat();
            };

            let allTxns: any[] = [];
            let allHistories: any[] = [];

            if (shouldUseOfflineTransactions()) {
                const [cachedTxns, cachedHistories, queuedItems] = await Promise.all([
                    readOfflineTransactions(),
                    readOfflineTransactionHistories(),
                    isOfflineScopeAuthenticated() ? readScopeSyncQueue() : Promise.resolve([]),
                ]);
                const queuedTxns = queuedItems
                    .filter((q) => q.entity === 'transactions' && q.action === 'create')
                    .map((q) => ({ ...(q.payload || {}), id: q.localId, _localId: q.localId }));
                const queuedHistories = queuedItems
                    .filter((q) => q.entity === 'transaction_histories' && q.action === 'create')
                    .map((q) => q.payload || {});
                allTxns = [...queuedTxns, ...cachedTxns];
                allHistories = [...cachedHistories, ...queuedHistories];
            } else {
                const [txnsRes, histRes, queuedItems] = await Promise.allSettled([
                    fetchAllPages(listTransactionsApi),
                    fetchAllPages(listTransactionHistoriesApi),
                    isOfflineScopeAuthenticated() ? readScopeSyncQueue() : Promise.resolve([]),
                ]);
                allTxns = txnsRes.status === 'fulfilled' ? txnsRes.value : await readOfflineTransactions();
                const serverHistories = histRes.status === 'fulfilled' ? histRes.value : await readOfflineTransactionHistories();
                const queuedHistories = queuedItems.status === 'fulfilled'
                    ? queuedItems.value
                        .filter((q) => q.entity === 'transaction_histories' && q.action === 'create')
                        .map((q) => q.payload || {})
                    : [];
                allHistories = [...serverHistories, ...queuedHistories];
            }

            const usedTxnIds = new Set<string>();
            const usedRefs = new Set<string>();
            for (const h of allHistories) {
                if (h?.transaction_id != null && h.transaction_id !== '') {
                    usedTxnIds.add(String(h.transaction_id).trim().toLowerCase());
                }
                if (h?.reference_no != null && h.reference_no !== '') {
                    usedRefs.add(String(h.reference_no).trim().toLowerCase());
                }
            }

            const seenTxnIds = new Set<string>();
            const eligible = allTxns.filter((txn: any) => {
                if (!txn || txn.id == null) return false;
                const idKey = String(txn.id).trim().toLowerCase();
                if (seenTxnIds.has(idKey)) return false;
                seenTxnIds.add(idKey);

                const refKey = txn.transaction_ref ? String(txn.transaction_ref).trim().toLowerCase() : '';
                const prefixedIdKey = `txn-${idKey}`;
                if (usedTxnIds.has(idKey) || usedRefs.has(idKey) || usedRefs.has(prefixedIdKey)) {
                    return false;
                }
                if (refKey && (usedRefs.has(refKey) || usedTxnIds.has(refKey))) {
                    return false;
                }
                return true;
            });

            setAvailableHistoryTransactions(eligible);
        } catch (err) {
            console.error('Failed to fetch available transactions for history:', err);
        } finally {
            setLoadingHistoryTransactions(false);
        }
    }, []);

    useEffect(() => {
        if (showCreateHistoryModal) {
            void fetchAvailableHistoryTransactions();
        }
    }, [showCreateHistoryModal, fetchAvailableHistoryTransactions]);

    const handleReferenceNoChange = async (val: string) => {
        setHistoryReferenceNo(val);
        if (historyFormErrors.historyReferenceNo) {
            setHistoryFormErrors((prev) => ({ ...prev, historyReferenceNo: undefined, apiError: undefined }));
        }
        if (!val.trim()) return;

        const matchedLocal = availableHistoryTransactions.find(
            (t) => String(t.id) === val || (t.transaction_ref && String(t.transaction_ref) === val)
        );
        if (matchedLocal) {
            if (matchedLocal.amount !== undefined && matchedLocal.amount !== null) {
                setHistoryAmount(String(matchedLocal.amount));
            }
            if (matchedLocal.status) {
                const rawStatus = String(matchedLocal.status).toLowerCase();
                const validStatus = ['completed', 'pending', 'refunded', 'rejected', 'approved', 'under_review'].includes(rawStatus)
                    ? rawStatus
                    : 'completed';
                setHistoryStatus(validStatus);
            }
        }

        const cleaned = val.replace(/\D/g, '');
        const numId = matchedLocal?.id ? Number(matchedLocal.id) : Number(cleaned || val.trim());
        if (!shouldUseOfflineTransactions() && !isNaN(numId) && numId > 0) {
            try {
                const res = await getTransactionByIdApi(numId);
                if (res?.success && res?.data) {
                    const txn = res.data;
                    if (txn.amount !== undefined && txn.amount !== null) {
                        setHistoryAmount(String(txn.amount));
                    }
                    if (txn.status) {
                        const rawStatus = String(txn.status).toLowerCase();
                        const validStatus = ['completed', 'pending', 'refunded', 'rejected', 'approved', 'under_review'].includes(rawStatus)
                            ? rawStatus
                            : 'completed';
                        setHistoryStatus(validStatus);
                    }
                }
            } catch (err) {
                // Ignore silent fetch errors
            }
        }
    };

    const validateCreateHistoryForm = (): boolean => {
        const errors: Record<string, string> = {};

        if (!historyEventType.trim()) {
            errors.historyEventType = 'Event type is required.';
        }

        if (!historyDescription.trim()) {
            errors.historyDescription = 'Description is required.';
        }

        if (!historyAmount.trim()) {
            errors.historyAmount = 'Amount is required.';
        } else {
            const num = Number(historyAmount);
            if (isNaN(num)) {
                errors.historyAmount = 'Amount must be a valid number.';
            } else if (num <= 0) {
                errors.historyAmount = 'Amount must be greater than 0.';
            }
        }

        if (!historyStatus.trim()) {
            errors.historyStatus = 'Status is required.';
        }

        if (historySourceId.trim()) {
            const srcId = Number(historySourceId.trim());
            if (isNaN(srcId) || srcId <= 0 || !Number.isInteger(srcId)) {
                errors.historySourceId = 'Source ID must be a valid positive integer.';
            }
        }

        setHistoryFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    // Edit Transaction State (PATCH /api/v1/transactions/{id})
    const [editingTxn, setEditingTxn] = useState<OfflineTransactionItem | null>(null);
    const [editAmount, setEditAmount] = useState('');
    const [editPaymentMethod, setEditPaymentMethod] = useState('');
    const [editTransactionRef, setEditTransactionRef] = useState('');
    const [editPaymentDate, setEditPaymentDate] = useState('');
    const [editStatus, setEditStatus] = useState('');
    const [editIsRefund, setEditIsRefund] = useState(false);
    const [editRefundReason, setEditRefundReason] = useState('');
    const [submittingUpdate, setSubmittingUpdate] = useState(false);

    // ── History Audit Log States (GET /api/v1/transaction-history) ───────────
    const [historyEntries, setHistoryEntries] = useState<AuditLogEntry[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [totalHistoryItems, setTotalHistoryItems] = useState(0);
    const [totalHistoryPages, setTotalHistoryPages] = useState(1);
    const [historyPageSize, setHistoryPageSize] = useState(PAGE_SIZE);

    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<AuditEventType | 'All'>('All');
    const [statusFilter, setStatusFilter] = useState<AuditStatus | 'All'>('All');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [page, setPage] = useState(1);

    const [summary, setSummary] = useState<{
        total_income: number;
        total_expense: number;
        net_cash_flow: number;
        total_refunds: number;
        total_receivables: number;
        event_counts?: Record<string, number>;
    }>({
        total_income: 0,
        total_expense: 0,
        net_cash_flow: 0,
        total_refunds: 0,
        total_receivables: 0,
        event_counts: {},
    });
    const [loadingSummary, setLoadingSummary] = useState(false);
    const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [deletingTxnId, setDeletingTxnId] = useState<string | null>(null);
    const { toast } = useToast();

    const showToast = useCallback((message: string, type: 'success' | 'error') => {
        if (type === 'success') toast.success(message);
        else toast.error(message);
    }, [toast]);

    const mergeTransactionsWithQueue = useCallback(async (serverItems: any[]): Promise<OfflineTransactionItem[]> => {
        if (!isOfflineScopeAuthenticated()) return serverItems;
        const queue = (await readScopeSyncQueue()).filter((q) => q.entity === 'transactions');
        const cachedAll = await readOfflineTransactions();

        const queuedByBill: Record<string, number> = {};
        for (const q of queue) {
            if (q.action === 'create' && !q.payload?.is_refund && q.payload?.billing_id != null) {
                const bKey = String(q.payload.billing_id);
                queuedByBill[bKey] = (queuedByBill[bKey] || 0) + (Number(q.payload.amount) || 0);
            }
        }
        setQueuedPaymentsByBillId(queuedByBill);

        const deletedIds = new Set(
            queue.filter((q) => q.action === 'delete').map((q) => String(q.localId))
        );
        const updateByTargetId = new Map(
            queue.filter((q) => q.action === 'update').map((q) => [String(q.localId), q])
        );
        const pendingCreates = queue.filter((q) => q.action === 'create');

        const merged = serverItems
            .filter((item) => !deletedIds.has(String(item._localId ?? item.id)))
            .map((item) => {
                const pendingUpdate = updateByTargetId.get(String(item._localId ?? item.id));
                if (!pendingUpdate) return item;
                const p = pendingUpdate.payload || {};
                return {
                    ...item,
                    ...(p.transaction_ref !== undefined ? { transaction_ref: String(p.transaction_ref) } : {}),
                    ...(p.payment_date !== undefined ? { payment_date: String(p.payment_date) } : {}),
                    ...(p.payment_method !== undefined ? { payment_method: String(p.payment_method) } : {}),
                    _offlineSyncStatus: pendingUpdate.status === 'failed' ? 'failed' : 'pending',
                    _offlineSyncError: pendingUpdate.error,
                    _requiresReconciliation: Boolean(pendingUpdate.requiresReconciliation),
                };
            });

        const existingIds = new Set(merged.map((item) => String(item._localId ?? item.id)));
        const localPending: any[] = [];
        for (const q of pendingCreates) {
            if (existingIds.has(String(q.localId))) continue;
            const cached = cachedAll.find(
                (c) => String(c.id) === String(q.localId) || String(c._localId) === String(q.localId)
            );
            const p = q.payload || {};
            const base = cached || {
                id: q.localId,
                _localId: q.localId,
                billing_id: p.billing_id ?? null,
                amount: Number(p.amount) || 0,
                payment_method: String(p.payment_method || 'cash'),
                transaction_ref: p.transaction_ref ? String(p.transaction_ref) : undefined,
                payment_date: p.payment_date ? String(p.payment_date) : new Date(q.createdAt).toISOString(),
                status: String(p.status || 'pending'),
                is_refund: Boolean(p.is_refund),
                refund_reason: p.refund_reason ? String(p.refund_reason) : undefined,
                created_at: new Date(q.createdAt).toISOString(),
            };
            localPending.push({
                ...base,
                ...(p.payment_method !== undefined ? { payment_method: String(p.payment_method) } : {}),
                ...(p.transaction_ref !== undefined ? { transaction_ref: String(p.transaction_ref) } : {}),
                ...(p.payment_date !== undefined ? { payment_date: String(p.payment_date) } : {}),
                _offlineSyncStatus: q.status === 'failed' ? 'failed' : 'pending',
                _offlineSyncError: q.error,
                _requiresReconciliation: Boolean(q.requiresReconciliation),
            });
        }

        return [...localPending, ...merged];
    }, []);

    const filterCachedTransactions = useCallback((items: OfflineTransactionItem[]) => {
        const q = txnSearch.trim().toLowerCase();
        const billFilter = txnBillingId.trim();
        const methodFilter = txnPaymentFilter.toLowerCase();
        const statFilter = txnStatusFilter.toLowerCase();

        return items
            .filter((txn) => {
                if (q) {
                    const refMatch = String(txn.transaction_ref || '').toLowerCase().includes(q);
                    const idMatch = String(txn.id ?? '').toLowerCase().includes(q);
                    const billMatch = String(txn.billing_id ?? '').toLowerCase().includes(q);
                    if (!refMatch && !idMatch && !billMatch) return false;
                }
                if (billFilter && String(txn.billing_id ?? '') !== billFilter) return false;
                if (txnPaymentFilter !== 'All' && String(txn.payment_method || '').toLowerCase() !== methodFilter) {
                    return false;
                }
                if (txnStatusFilter !== 'All' && String(txn.status || '').toLowerCase() !== statFilter) {
                    return false;
                }
                const rawDate = String(txn.payment_date || txn.created_at || '').slice(0, 10);
                if (txnStartDate && (!rawDate || rawDate < txnStartDate)) return false;
                if (txnEndDate && (!rawDate || rawDate > txnEndDate)) return false;
                return true;
            })
            .sort((a, b) => {
                const ta = new Date(a.created_at || a.payment_date || 0).getTime();
                const tb = new Date(b.created_at || b.payment_date || 0).getTime();
                return tb - ta;
            });
    }, [txnSearch, txnBillingId, txnPaymentFilter, txnStatusFilter, txnStartDate, txnEndDate]);

    // ── Fetch Live Transactions List (GET /api/v1/transactions) ───────────────
    const fetchTransactions = useCallback(async () => {
        if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
            setTxnItems([]);
            setTotalTxnItems(0);
            setTotalTxnPages(1);
            return;
        }

        const loadOfflineTransactions = async () => {
            if (!isOfflineScopeAuthenticated()) {
                setTxnItems([]);
                setTotalTxnItems(0);
                setTotalTxnPages(1);
                return;
            }
            const cached = await readOfflineTransactions();
            const merged = await mergeTransactionsWithQueue(cached);
            const filtered = filterCachedTransactions(merged);

            const totalCount = filtered.length;
            const totalPages = Math.max(1, Math.ceil(totalCount / TXN_PAGE_SIZE));
            const safePage = Math.min(Math.max(1, txnPage), totalPages);
            const start = (safePage - 1) * TXN_PAGE_SIZE;

            setTxnItems(filtered.slice(start, start + TXN_PAGE_SIZE));
            setTotalTxnItems(totalCount);
            setTotalTxnPages(totalPages);
        };

        setLoadingTxns(true);
        try {
            if (shouldUseOfflineTransactions()) {
                await loadOfflineTransactions();
                return;
            }

            const params: Record<string, any> = {
                page: txnPage,
                size: TXN_PAGE_SIZE,
                sort_by: 'created_at',
                sort_order: 'desc',
            };
            if (txnSearch.trim()) params.q = txnSearch.trim();
            if (txnBillingId.trim()) params.billing_id = Number(txnBillingId.trim());
            if (txnPaymentFilter !== 'All') params.payment_method = txnPaymentFilter;
            if (txnStatusFilter !== 'All') params.status = txnStatusFilter.toLowerCase();
            if (txnStartDate) params.start_date = txnStartDate;
            if (txnEndDate) params.end_date = txnEndDate;

            const res = await listTransactionsApi(params);
            if (res?.success && res?.data) {
                const data = res.data;
                const rawItems = data.items || [];
                const isPossibleFallback =
                    rawItems.length === 0 &&
                    (data.total ?? 0) === 0 &&
                    isBrowserOffline();

                if (isPossibleFallback && isOfflineScopeAuthenticated()) {
                    await loadOfflineTransactions();
                    return;
                }

                const isUnfilteredFirstPage =
                    !txnSearch.trim() &&
                    !txnBillingId.trim() &&
                    txnPaymentFilter === 'All' &&
                    txnStatusFilter === 'All' &&
                    !txnStartDate &&
                    !txnEndDate &&
                    txnPage === 1 &&
                    (data.total ?? rawItems.length) <= rawItems.length;

                if (isUnfilteredFirstPage && rawItems.length > 0) {
                    await replaceOfflineTransactions(rawItems as unknown as Record<string, unknown>[]).catch(() => undefined);
                } else if (rawItems.length > 0) {
                    await saveOfflineTransactions(rawItems as unknown as Record<string, unknown>[]).catch(() => undefined);
                }

                const merged = await mergeTransactionsWithQueue(rawItems);
                setTxnItems(merged);
                setTotalTxnItems(data.total || 0);
                setTotalTxnPages(data.pages || 1);
            } else if (isBrowserOffline() && isOfflineScopeAuthenticated()) {
                await loadOfflineTransactions();
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await loadOfflineTransactions();
            } else {
                console.error('Failed to fetch transactions list:', err);
            }
        } finally {
            setLoadingTxns(false);
        }
    }, [txnPage, txnSearch, txnBillingId, txnPaymentFilter, txnStatusFilter, txnStartDate, txnEndDate, mergeTransactionsWithQueue, filterCachedTransactions]);

    useEffect(() => {
        if (activeTab === 'transactions') {
            fetchTransactions();
        }
    }, [activeTab, fetchTransactions]);

    useEffect(() => {
        let wasOffline = isBrowserOffline();
        const unsubNet = subscribeNetworkStatus((status) => {
            if (status === 'offline') {
                wasOffline = true;
            } else if (status === 'online' && wasOffline) {
                wasOffline = false;
                if (activeTab === 'transactions') {
                    void fetchTransactions();
                }
            }
        });
        const unsubSync = subscribeOfflineSyncResult((event) => {
            if (event.entity === 'transactions') {
                if (!event.success && event.error) {
                    showToast(event.error, 'error');
                }
                void fetchTransactions();
                void fetchAvailableBills();
            }
        });
        return () => {
            unsubNet();
            unsubSync();
        };
    }, [activeTab, fetchTransactions]);

    const triggerBlobDownload = useCallback((blob: Blob, filename: string) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }, []);

    const buildTxnExportParams = useCallback((): Record<string, unknown> => {
        const params: Record<string, unknown> = {};
        if (txnSearch.trim()) params.q = txnSearch.trim();
        if (txnBillingId.trim()) params.billing_id = Number(txnBillingId.trim());
        if (txnPaymentFilter !== 'All') params.payment_method = txnPaymentFilter;
        if (txnStatusFilter !== 'All') params.status = txnStatusFilter.toLowerCase();
        if (txnStartDate) params.start_date = txnStartDate;
        if (txnEndDate) params.end_date = txnEndDate;
        return params;
    }, [txnSearch, txnBillingId, txnPaymentFilter, txnStatusFilter, txnStartDate, txnEndDate]);

    const handleTxnBulkDownloadOrExport = useCallback(async (action: 'download' | 'export', format: 'excel' | 'pdf' = 'excel') => {
        const bulkActionKey = action === 'export' ? (format === 'pdf' ? 'export-pdf' : 'export-excel') : action;
        if (action === 'download' && (isBrowserOffline() || isOfflineVerifiedMode())) {
            showToast('Downloading transaction template requires an internet connection.', 'error');
            return;
        }
        setActiveTxnBulkAction(bulkActionKey);
        try {
            if (action === 'download') {
                const { blob, filename } = await downloadTransactionsBulkTemplateApi();
                triggerBlobDownload(blob, filename);
                showToast('Template downloaded successfully', 'success');
            } else {
                const exportFormat = format === 'pdf' ? 'pdf' : 'excel';
                const isOfflineExport = isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken();
                let offlineExportItems: OfflineTransactionItem[] = txnItems;
                if (isOfflineExport && isOfflineScopeAuthenticated()) {
                    const cached = await readOfflineTransactions();
                    const merged = await mergeTransactionsWithQueue(cached);
                    offlineExportItems = filterCachedTransactions(merged);
                }

                try {
                    if (isOfflineExport) {
                        if (offlineExportItems.length === 0) {
                            showToast('No cached transactions available to export.', 'error');
                            return;
                        }
                        throw new Error('Offline client-side export');
                    }
                    const { blob, filename } = await exportTransactionsApi({
                        ...buildTxnExportParams(),
                        format: exportFormat,
                    });
                    const defaultFilename = exportFormat === 'pdf'
                        ? `transactions_export_${new Date().toISOString().split('T')[0]}.pdf`
                        : `transactions_export_${new Date().toISOString().split('T')[0]}.xlsx`;
                    const resolvedFilename = filename && (exportFormat === 'pdf' ? filename.endsWith('.pdf') : filename.endsWith('.xlsx'))
                        ? filename
                        : defaultFilename;
                    triggerBlobDownload(blob, resolvedFilename);
                    showToast(`Transactions exported successfully as ${exportFormat.toUpperCase()}`, 'success');
                    return;
                } catch (apiErr) {
                    const exportSource = isOfflineExport ? offlineExportItems : txnItems;
                    console.error('Transaction export failed, attempting client-side fallback:', apiErr);
                    if (exportFormat === 'pdf' && exportSource.length > 0) {
                        try {
                            const { default: jsPDF } = await import('jspdf');
                            const autoTable = (await import('jspdf-autotable')).default;
                            const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

                            doc.setFontSize(16);
                            doc.setTextColor(67, 56, 202);
                            doc.text('NexaCare 360 - Transactions Report', 14, 15);

                            doc.setFontSize(10);
                            doc.setTextColor(100, 116, 139);
                            doc.text(
                                `Generated Date: ${new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}   |   Total Transactions: ${isOfflineExport ? exportSource.length : (totalTxnItems || exportSource.length)}`,
                                14,
                                22
                            );

                            doc.setDrawColor(226, 232, 240);
                            doc.setLineWidth(0.5);
                            doc.line(14, 25, 283, 25);

                            autoTable(doc, {
                                startY: 29,
                                head: [['#', 'Billing ID', 'Transaction ID', 'Payment Method', 'Amount', 'Payment Date', 'Refund Status', 'Status']],
                                body: exportSource.map((txn, idx) => [
                                    (isOfflineExport ? idx : (txnPage - 1) * TXN_PAGE_SIZE + idx) + 1,
                                    txn.billing_id ? `Bill #${txn.billing_id}` : '—',
                                    txn.id != null ? `#${txn.id}` : '—',
                                    formatPaymentMethod(txn.payment_method),
                                    formatCurrency(txn.amount),
                                    formatDate(txn.payment_date || txn.created_at),
                                    txn.is_refund ? 'Refund' : 'Standard',
                                    (txn.status || 'completed').toUpperCase(),
                                ]),
                                theme: 'striped',
                                headStyles: {
                                    fillColor: [67, 56, 202],
                                    textColor: [255, 255, 255],
                                    fontStyle: 'bold',
                                    fontSize: 9,
                                },
                                bodyStyles: {
                                    fontSize: 8.5,
                                    textColor: [30, 41, 59],
                                },
                                alternateRowStyles: {
                                    fillColor: [248, 250, 252],
                                },
                            });

                            doc.save(`transactions_export_${new Date().toISOString().split('T')[0]}.pdf`);
                            showToast('Transactions exported successfully as PDF', 'success');
                            return;
                        } catch (pdfErr) {
                            console.error('Transaction PDF fallback failed:', pdfErr);
                        }
                    }

                    if (exportFormat === 'excel' && exportSource.length > 0) {
                        try {
                            const XLSX = await import('xlsx');
                            const exportData = exportSource.map((txn, idx) => ({
                                '#': (isOfflineExport ? idx : (txnPage - 1) * TXN_PAGE_SIZE + idx) + 1,
                                'Billing ID': txn.billing_id ? `Bill #${txn.billing_id}` : '—',
                                'Transaction ID': txn.id != null ? `#${txn.id}` : '—',
                                'Payment Method': formatPaymentMethod(txn.payment_method),
                                'Amount': txn.amount,
                                'Payment Date': formatDate(txn.payment_date || txn.created_at),
                                'Refund Status': txn.is_refund ? 'Refund' : 'Standard',
                                'Status': (txn.status || 'completed').toUpperCase(),
                            }));
                            const ws = XLSX.utils.json_to_sheet(exportData);
                            const wb = XLSX.utils.book_new();
                            XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
                            XLSX.writeFile(wb, `transactions_export_${new Date().toISOString().split('T')[0]}.xlsx`);
                            showToast('Transactions exported successfully as EXCEL', 'success');
                            return;
                        } catch (xlsxErr) {
                            console.error('Transaction Excel fallback failed:', xlsxErr);
                        }
                    }

                    showApiError(apiErr, 'Failed to export transactions.');
                }
            }
        } catch (err) {
            console.error(`Transaction bulk ${action} failed:`, err);
            showApiError(err, action === 'download' ? 'Failed to download template.' : 'Failed to export transactions.');
        } finally {
            setActiveTxnBulkAction(null);
        }
    }, [buildTxnExportParams, filterCachedTransactions, mergeTransactionsWithQueue, showToast, triggerBlobDownload, txnItems, txnPage, totalTxnItems]);

    const handleTxnBulkActionClick = useCallback((action: 'download' | 'upload' | 'export', format: 'excel' | 'pdf' = 'excel') => {
        if (activeTxnBulkAction) return;
        if (action === 'upload') {
            if (isBrowserOffline() || isOfflineVerifiedMode()) {
                showToast('Bulk upload requires an internet connection.', 'error');
                return;
            }
            txnBulkUploadInputRef.current?.click();
            return;
        }
        void handleTxnBulkDownloadOrExport(action, format);
    }, [activeTxnBulkAction, handleTxnBulkDownloadOrExport, showToast]);

    const handleTxnBulkFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (isBrowserOffline() || isOfflineVerifiedMode()) {
            showToast('Bulk upload requires an internet connection.', 'error');
            return;
        }
        e.target.value = '';

        setActiveTxnBulkAction('upload');
        try {
            const res = await uploadTransactionsBulkApi(file);
            if (res && typeof res === 'object' && 'success' in res && res.success === false) {
                showApiError(res, 'Bulk upload failed.');
                return;
            }
            const message =
                (res && typeof res === 'object' && 'message' in res && typeof res.message === 'string'
                    ? res.message
                    : null) || 'Transactions uploaded successfully';
            showToast(message, 'success');
            await fetchTransactions();
        } catch (err) {
            console.error('Transaction bulk upload failed:', err);
            showApiError(err, 'Failed to upload transactions.');
        } finally {
            setActiveTxnBulkAction(null);
        }
    }, [fetchTransactions, showToast]);

    const fetchAvailableBills = useCallback(async () => {
        if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
            setAvailableBills([]);
            return;
        }
        setLoadingBills(true);
        try {
            if (shouldUseOfflineTransactions()) {
                if (isOfflineScopeAuthenticated()) {
                    setAvailableBills(await readOfflineBills());
                }
                return;
            }

            const allItems: any[] = [];
            let pageNum = 1;
            let totalPages = 1;
            const MAX_PAGES = 10;
            do {
                const res = await listBillsApi({ page: pageNum, size: 100 });
                const data = res?.data ?? res;
                const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
                allItems.push(...items);
                totalPages = !Array.isArray(data) && data?.pages ? Number(data.pages) : 1;
                if (Array.isArray(data) || items.length === 0) break;
                pageNum += 1;
            } while (pageNum <= totalPages && pageNum <= MAX_PAGES);

            if (allItems.length > 0) {
                await replaceOfflineBills(allItems as Record<string, unknown>[]).catch(() => undefined);
                setAvailableBills(allItems);
            } else if (isOfflineScopeAuthenticated()) {
                const cachedBills = await readOfflineBills();
                setAvailableBills(cachedBills);
            } else {
                setAvailableBills([]);
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                setAvailableBills(await readOfflineBills());
            } else {
                console.error('Failed to fetch bills for dropdown:', err);
            }
        } finally {
            setLoadingBills(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'transactions' || showCreateTxnModal) {
            fetchAvailableBills();
        }
    }, [activeTab, showCreateTxnModal, fetchAvailableBills]);

    // ── Fetch Single Transaction Detail (GET /api/v1/transactions/{id}) ────────
    const handleViewTxnDetail = async (txn: OfflineTransactionItem) => {
        setSelectedTxn(txn);
        if (shouldUseOfflineTransactions()) {
            return;
        }
        setLoadingTxnDetail(true);
        try {
            const res = await getTransactionByIdApi(txn.id);
            if (res?.success && res?.data) {
                setSelectedTxn({
                    ...res.data,
                    _offlineSyncStatus: txn._offlineSyncStatus,
                    _offlineSyncError: txn._offlineSyncError,
                });
            }
        } catch (err) {
            if (!isOfflineOrNetworkFailure(err)) {
                console.error('Failed to fetch transaction detail by ID:', err);
                showApiError(err, 'Failed to load live transaction detail.');
            }
        } finally {
            setLoadingTxnDetail(false);
        }
    };

    // ── Create Transaction History Handler (POST /api/v1/transaction-history) ──
    const handleCreateHistorySubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateCreateHistoryForm()) {
            showToast('Please fix the validation errors before submitting', 'error');
            return;
        }

        const selectedTxn = availableHistoryTransactions.find((t) => String(t.id) === historyReferenceNo.trim());
        const parsedTxnId = selectedTxn
            ? (Number(selectedTxn.id) || selectedTxn.id)
            : historyReferenceNo.trim()
                ? (Number(historyReferenceNo.replace(/\D/g, '')) || historyReferenceNo.trim())
                : undefined;

        const payload = {
            event_type: historyEventType.trim() || 'Payment Received',
            transaction_id: parsedTxnId,
            reference_no: selectedTxn?.transaction_ref || historyReferenceNo.trim() || undefined,
            description: historyDescription.trim(),
            amount: Number(historyAmount) || 0,
            status: historyStatus.trim() || 'completed',
            source_module: historySourceModule.trim() || undefined,
            source_id: historySourceId.trim() ? Number(historySourceId.trim()) : undefined,
            event_date: historyEventDate || new Date().toISOString(),
        };

        const queueOfflineHistoryCreate = async () => {
            if (!isOfflineScopeAuthenticated()) {
                showToast('Offline session not authenticated. Please log in online first.', 'error');
                return;
            }
            const localId = createTempHistoryId();
            const optimisticRecord = {
                ...payload,
                id: localId,
                _localId: localId,
                created_at: new Date().toISOString(),
            };
            await saveOfflineTransactionHistories([optimisticRecord]);
            await enqueueOfflineMutation({
                entity: 'transaction_histories',
                action: 'create',
                apiKind: 'createTransactionHistory',
                localId,
                payload: payload as Record<string, unknown>,
            });
            showToast('Saved offline — will sync automatically when online', 'success');
            setShowCreateHistoryModal(false);
            resetHistoryForm();
            void fetchTransactionHistories();
            void fetchAvailableHistoryTransactions();
        };

        if (shouldUseOfflineTransactions()) {
            await queueOfflineHistoryCreate();
            return;
        }

        setSubmittingCreateHistory(true);
        setHistoryFormErrors({});

        try {
            const res = await createTransactionHistoryApi(payload);
            if (res?.success) {
                showToast(res?.message || 'Transaction history entry created successfully', 'success');
                if (res?.data && res.data.id != null) {
                    await saveOfflineTransactionHistories([res.data as unknown as Record<string, unknown>]).catch(() => undefined);
                }
                setShowCreateHistoryModal(false);
                resetHistoryForm();
                fetchTransactionHistories();
                fetchSummary();
                void fetchAvailableHistoryTransactions();
            } else {
                const apiErr = extractApiError(res);
                setHistoryFormErrors((prev) => ({
                    ...prev,
                    apiError: apiErr.message,
                    ...(apiErr.fieldErrors || {}),
                }));
                showToast(apiErr.message || 'Failed to create transaction history entry', 'error');
            }
        } catch (err: any) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await queueOfflineHistoryCreate();
            } else {
                console.error('Failed to create transaction history entry:', err);
                const apiErr = extractApiError(err);
                setHistoryFormErrors((prev) => ({
                    ...prev,
                    apiError: apiErr.message,
                    ...(apiErr.fieldErrors || {}),
                }));
                showApiError(err, apiErr.message || 'An error occurred while creating transaction history entry');
            }
        } finally {
            setSubmittingCreateHistory(false);
        }
    };

    // ── Create Transaction Handler (POST /api/v1/transactions) ────────────────
    const handleCreateTxnSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateCreateTxnForm()) {
            showToast('Please fix the validation errors before submitting', 'error');
            return;
        }

        const payload = {
            billing_id: Number(createBillingId.trim()),
            amount: Number(createAmount) || 0,
            payment_method: createPaymentMethod,
            transaction_ref: createTransactionRef.trim() || undefined,
            payment_date: createPaymentDate || new Date().toISOString(),
            status: createStatus,
            is_refund: createIsRefund,
            refund_reason: createRefundReason.trim() || undefined,
        };

        const saveOfflineTransactionCreate = async () => {
            if (!isOfflineScopeAuthenticated()) {
                showToast('Offline session not authenticated.', 'error');
                return;
            }
            if (createIsRefund) {
                showToast('Internet connection is required to process refunds.', 'error');
                return;
            }
            const localId = createTempTransactionId();
            const nowIso = new Date().toISOString();
            const localRaw: OfflineTransactionItem & { _localId: string } = {
                id: localId,
                _localId: localId,
                billing_id: payload.billing_id,
                amount: payload.amount,
                payment_method: payload.payment_method,
                transaction_ref: payload.transaction_ref,
                payment_date: payload.payment_date,
                status: 'pending',
                is_refund: false,
                created_at: nowIso,
                _offlineSyncStatus: 'pending',
            };
            await saveOfflineTransactions([localRaw as unknown as Record<string, unknown>]);
            await enqueueOfflineMutation({
                entity: 'transactions',
                action: 'create',
                apiKind: 'createTransaction',
                localId,
                payload: {
                    ...payload,
                    is_refund: false,
                },
            });
            setTxnItems((prev) => [localRaw, ...prev]);
            setTotalTxnItems((c) => c + 1);
            setQueuedPaymentsByBillId((prev) => {
                const key = String(payload.billing_id);
                return { ...prev, [key]: (prev[key] || 0) + payload.amount };
            });
            setShowCreateTxnModal(false);
            resetCreateTxnForm();
            showToast('Transaction saved offline and queued for sync', 'success');
        };

        setSubmittingCreate(true);
        setCreateTxnFormErrors({});

        try {
            if (shouldUseOfflineTransactions()) {
                await saveOfflineTransactionCreate();
                return;
            }

            const res = await createTransactionApi(payload);
            if (res?.success) {
                showToast(res?.message || 'Transaction created successfully', 'success');
                setShowCreateTxnModal(false);
                resetCreateTxnForm();
                fetchTransactions();
                fetchAvailableBills();
            } else {
                const apiErr = extractApiError(res);
                setCreateTxnFormErrors((prev) => ({
                    ...prev,
                    apiError: apiErr.message,
                    ...(apiErr.fieldErrors || {}),
                }));
                showToast(apiErr.message || 'Failed to create transaction', 'error');
            }
        } catch (err: any) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await saveOfflineTransactionCreate();
                return;
            }
            console.error('Failed to create transaction:', err);
            const apiErr = extractApiError(err);
            setCreateTxnFormErrors((prev) => ({
                ...prev,
                apiError: apiErr.message,
                ...(apiErr.fieldErrors || {}),
            }));
            showApiError(err, apiErr.message || 'An error occurred while creating the transaction.');
        } finally {
            setSubmittingCreate(false);
        }
    };

    // ── Delete Transaction Handler (DELETE /api/v1/transactions/{id}) ─────────
    const handleDeleteTxnFromTab = async (txnId: number | string) => {
        if (isTempTransactionId(txnId)) {
            const removedItem = txnItems.find((t) => String(t.id) === String(txnId));
            const queueItems = await readScopeSyncQueue();
            const matchingQueue = queueItems.find(
                (q) => q.entity === 'transactions' && String(q.localId) === String(txnId)
            );
            if (removedItem?._requiresReconciliation || matchingQueue?.requiresReconciliation) {
                showToast(
                    'This transaction may already exist on the server and requires manual reconciliation before removal.',
                    'error'
                );
                return;
            }
            if (!window.confirm(`Are you sure you want to remove unsynced Transaction #${txnId}?`)) {
                return;
            }
            setTxnItems((prev) => prev.filter((t) => String(t.id) !== String(txnId)));
            setTotalTxnItems((c) => Math.max(0, c - 1));
            if (selectedTxn && String(selectedTxn.id) === String(txnId)) {
                setSelectedTxn(null);
            }
            await deleteOfflineTransaction(txnId);
            await enqueueOfflineMutation({
                entity: 'transactions',
                action: 'delete',
                apiKind: 'deleteTransaction',
                localId: String(txnId),
            });
            if (removedItem && !removedItem.is_refund && removedItem.billing_id != null) {
                setQueuedPaymentsByBillId((prev) => {
                    const key = String(removedItem.billing_id);
                    return { ...prev, [key]: Math.max(0, (prev[key] || 0) - (Number(removedItem.amount) || 0)) };
                });
            }
            showToast('Unsynced transaction removed', 'success');
            return;
        }
        if (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken()) {
            showToast(
                'Only unsynced offline transactions can be deleted offline. Server-confirmed transactions require an internet connection.',
                'error'
            );
            return;
        }
        if (!window.confirm(`Are you sure you want to delete Transaction #${txnId}?`)) {
            return;
        }
        setDeletingTxnTabId(Number(txnId));
        try {
            const res = await deleteTransactionApi(txnId);
            if (res?.success) {
                showToast(res?.message || 'Transaction deleted successfully', 'success');
                if (selectedTxn && selectedTxn.id === txnId) {
                    setSelectedTxn(null);
                }
                void deleteOfflineTransaction(txnId);
                fetchTransactions();
            } else {
                showToast(res?.message || 'Failed to delete transaction', 'error');
            }
        } catch (err) {
            console.error('Failed to delete transaction:', err);
            showApiError(err, 'An error occurred while deleting the transaction.');
        } finally {
            setDeletingTxnTabId(null);
        }
    };

    // ── Edit Transaction Handler (PATCH /api/v1/transactions/{id}) ────────────
    const handleOpenEditTxn = (txn: OfflineTransactionItem) => {
        setEditingTxn(txn);
        setEditAmount(String(txn.amount || 0));
        const rawPm = (txn.payment_method || 'cash').trim().toLowerCase();
        const mappedPm = rawPm === 'c' ? 'cash' : rawPm;
        setEditPaymentMethod(mappedPm);
        setEditTransactionRef(txn.transaction_ref || '');
        setEditPaymentDate(txn.payment_date ? txn.payment_date.substring(0, 16) : new Date().toISOString().substring(0, 16));
        setEditStatus((txn.status || 'completed').trim().toLowerCase());
        setEditIsRefund(Boolean(txn.is_refund));
        setEditRefundReason(txn.refund_reason || '');
    };

    const handleUpdateTxnSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingTxn) return;

        const hasFinancialChange =
            Number(editAmount || 0) !== Number(editingTxn.amount || 0) ||
            String(editStatus || '').trim().toLowerCase() !== String(editingTxn.status || '').trim().toLowerCase() ||
            Boolean(editIsRefund) !== Boolean(editingTxn.is_refund) ||
            (Boolean(editIsRefund) && String(editRefundReason || '') !== String(editingTxn.refund_reason || ''));

        const queueOfflineMetadataUpdate = async () => {
            if (!isOfflineScopeAuthenticated()) {
                showToast('Offline session not authenticated.', 'error');
                return;
            }
            if (editingTxn._requiresReconciliation) {
                showToast('This transaction requires manual reconciliation before editing.', 'error');
                return;
            }
            if (hasFinancialChange) {
                showToast('Amount, status, and refund changes require an internet connection.', 'error');
                return;
            }
            const whitelistedPayload = {
                transaction_ref: editTransactionRef,
                payment_date: editPaymentDate,
                payment_method: editPaymentMethod,
            };
            await enqueueOfflineMutation({
                entity: 'transactions',
                action: 'update',
                apiKind: 'updateTransaction',
                localId: String(editingTxn.id),
                payload: whitelistedPayload,
            });
            const updatedUi: OfflineTransactionItem = {
                ...editingTxn,
                ...whitelistedPayload,
                _offlineSyncStatus: 'pending',
                _offlineSyncError: undefined,
            };
            setTxnItems((prev) => prev.map((t) => (t.id === editingTxn.id ? updatedUi : t)));
            if (selectedTxn && selectedTxn.id === editingTxn.id) {
                setSelectedTxn(updatedUi);
            }
            setEditingTxn(null);
            showToast('Transaction metadata updated offline and queued for sync', 'success');
        };

        if (shouldUseOfflineTransactions()) {
            await queueOfflineMetadataUpdate();
            return;
        }

        setSubmittingUpdate(true);
        try {
            const payload = {
                amount: Number(editAmount) || 0,
                payment_method: editPaymentMethod,
                transaction_ref: editTransactionRef,
                payment_date: editPaymentDate,
                status: editStatus,
                is_refund: editIsRefund,
                refund_reason: editIsRefund ? editRefundReason : '',
            };

            const res = await updateTransactionApi(editingTxn.id, payload);
            if (res?.success) {
                showToast(res?.message || 'Transaction updated successfully', 'success');
                if (res.data && res.data.id != null) {
                    await saveOfflineTransactions([res.data as unknown as Record<string, unknown>]).catch(() => undefined);
                }
                setEditingTxn(null);
                if (selectedTxn && selectedTxn.id === editingTxn.id) {
                    setSelectedTxn(res.data || { ...editingTxn, ...payload });
                }
                fetchTransactions();
            } else {
                showToast(res?.message || 'Failed to update transaction', 'error');
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await queueOfflineMetadataUpdate();
            } else {
                console.error('Failed to update transaction:', err);
                showApiError(err, 'An error occurred while updating the transaction.');
            }
        } finally {
            setSubmittingUpdate(false);
        }
    };

    const handleResetTxnFilters = () => {
        setTxnSearch('');
        setTxnBillingId('');
        setTxnPaymentFilter('All');
        setTxnStatusFilter('All');
        setTxnStartDate('');
        setTxnEndDate('');
        setTxnPage(1);
        showToast('Transaction filters cleared', 'success');
    };

    // Transactions KPI Summary
    const txnSummary = useMemo(() => {
        const totalAmount = txnItems.reduce((acc, t) => acc + (t.amount || 0), 0);
        const completedAmount = txnItems
            .filter(
                (t) =>
                    !isTempTransactionId(t.id) &&
                    t._offlineSyncStatus !== 'pending' &&
                    t._offlineSyncStatus !== 'failed' &&
                    (String(t.status).toLowerCase() === 'completed' || String(t.status).toLowerCase() === 'paid')
            )
            .reduce((acc, t) => acc + (t.amount || 0), 0);
        const refundCount = txnItems.filter((t) => t.is_refund).length;
        return { totalAmount, completedAmount, refundCount };
    }, [txnItems]);

    // ── Fetch Transaction History Audit Logs ─────────────────────────────
    const fetchSummary = useCallback(async () => {
        const loadCachedSummary = () => {
            if (!isOfflineScopeAuthenticated()) return;
            const snap = readOfflinePageSnapshot<typeof summary>(OFFLINE_PAGE_IDS.transactionHistorySummary);
            if (snap?.data) {
                setSummary(snap.data);
            }
        };

        if (shouldUseOfflineTransactions()) {
            loadCachedSummary();
            return;
        }

        setLoadingSummary(true);
        try {
            const res = await getTransactionHistorySummaryApi();
            if (res?.success && res?.data) {
                const data = res.data;
                const nextSummary = {
                    total_income: Number(data.total_income) || 0,
                    total_expense: Number(data.total_expense) || 0,
                    net_cash_flow: Number(data.net_cash_flow) || 0,
                    total_refunds: Number(data.total_refunds) || 0,
                    total_receivables: Number(data.total_receivables) || 0,
                    event_counts: data.event_counts || {},
                };
                setSummary(nextSummary);
                saveOfflinePageSnapshot(OFFLINE_PAGE_IDS.transactionHistorySummary, nextSummary);
            } else if (isBrowserOffline() && isOfflineScopeAuthenticated()) {
                loadCachedSummary();
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                loadCachedSummary();
            } else {
                console.error('Failed to fetch transaction history summary:', err);
            }
        } finally {
            setLoadingSummary(false);
        }
    }, []);

    const mapRawHistoryToFrontend = useCallback((item: any): AuditLogEntry => {
        const rawId = item._localId ?? item.id;
        return {
            id: String(rawId),
            eventType: normalizeEventType(item.event_type),
            reference: item.reference_no || String(rawId),
            description: item.description || '—',
            amount: Number(item.amount) || 0,
            status: normalizeStatus(item.status),
            date: item.event_date || item.created_at || new Date().toISOString(),
            actor: 'System',
            meta: item.source_module ? `Module: ${item.source_module}` : '—',
            relatedTo: item.source_module ? `${item.source_module}` : '—',
            sourceId: item.source_id ? Number(item.source_id) : undefined,
            sourceModule: item.source_module || undefined,
            createdAt: item.created_at || undefined,
            updatedAt: item.updated_at || undefined,
            rawEventType: item.event_type,
            rawStatus: item.status,
            _offlineSyncStatus: item._offlineSyncStatus,
            _offlineSyncError: item._offlineSyncError,
            _requiresReconciliation: item._requiresReconciliation,
        };
    }, []);

    const mergeHistoryWithQueue = useCallback(async (serverItems: any[]) => {
        if (!isOfflineScopeAuthenticated()) return serverItems;
        const queue = await readScopeSyncQueue();
        const historyQueue = queue.filter((q) => q.entity === 'transaction_histories');

        const statusById = new Map<string, { status: 'pending' | 'failed'; error?: string; requiresReconciliation?: boolean }>();
        historyQueue.forEach((q) => {
            if (q.action === 'create') {
                statusById.set(String(q.localId), {
                    status: q.status === 'failed' ? 'failed' : 'pending',
                    error: q.error,
                    requiresReconciliation: q.requiresReconciliation,
                });
            }
        });

        const merged = serverItems.map((item) => {
            const key = String(item._localId ?? item.id);
            const syncMeta = statusById.get(key);
            return syncMeta
                ? {
                    ...item,
                    _offlineSyncStatus: syncMeta.status,
                    _offlineSyncError: syncMeta.error,
                    _requiresReconciliation: syncMeta.requiresReconciliation,
                }
                : item;
        });

        const existingIds = new Set(merged.map((item) => String(item._localId ?? item.id)));
        const localPending = historyQueue
            .filter((q) => q.action === 'create' && !existingIds.has(String(q.localId)))
            .map((q) => ({
                ...(q.payload || {}),
                id: q.localId,
                _localId: q.localId,
                created_at: new Date(q.createdAt).toISOString(),
                _offlineSyncStatus: (q.status === 'failed' ? 'failed' : 'pending') as 'pending' | 'failed',
                _offlineSyncError: q.error,
                _requiresReconciliation: q.requiresReconciliation,
            }));

        return [...localPending, ...merged];
    }, []);

    const filterCachedHistoryEntries = useCallback((entries: AuditLogEntry[]) => {
        const q = searchQuery.trim().toLowerCase();
        return entries
            .filter((e) => {
                if (
                    q &&
                    !e.description.toLowerCase().includes(q) &&
                    !e.reference.toLowerCase().includes(q) &&
                    !(e.relatedTo && e.relatedTo.toLowerCase().includes(q))
                ) {
                    return false;
                }
                if (typeFilter !== 'All' && e.eventType !== typeFilter) return false;
                if (statusFilter !== 'All' && e.status !== statusFilter) return false;
                const entryDate = String(e.date || '').slice(0, 10);
                if (startDate && (!entryDate || entryDate < startDate)) return false;
                if (endDate && (!entryDate || entryDate > endDate)) return false;
                return true;
            })
            .sort((a, b) => new Date(b.createdAt || b.date || 0).getTime() - new Date(a.createdAt || a.date || 0).getTime());
    }, [searchQuery, typeFilter, statusFilter, startDate, endDate]);

    const fetchTransactionHistories = useCallback(async () => {
        const loadOfflineHistories = async () => {
            if (!isOfflineScopeAuthenticated()) {
                setHistoryEntries([]);
                setTotalHistoryItems(0);
                setTotalHistoryPages(1);
                return;
            }
            const cached = await readOfflineTransactionHistories();
            const merged = await mergeHistoryWithQueue(cached);
            const mapped = merged.map(mapRawHistoryToFrontend);
            const filtered = filterCachedHistoryEntries(mapped);

            const totalCount = filtered.length;
            const size = historyPageSize || PAGE_SIZE;
            const totalPages = Math.max(1, Math.ceil(totalCount / size));
            const safePage = Math.min(Math.max(1, page), totalPages);
            const start = (safePage - 1) * size;

            setHistoryEntries(filtered.slice(start, start + size));
            setTotalHistoryItems(totalCount);
            setTotalHistoryPages(totalPages);
        };

        setLoadingHistory(true);
        try {
            if (shouldUseOfflineTransactions()) {
                await loadOfflineHistories();
                return;
            }

            const res = await listTransactionHistoriesApi({
                page: page,
                size: PAGE_SIZE,
                sort_by: 'created_at',
                sort_order: 'desc',
            });
            if (res?.success && res?.data) {
                const data = res.data;
                const items = data.items || [];
                if (isBrowserOffline() && items.length === 0 && (data.total ?? 0) === 0 && isOfflineScopeAuthenticated()) {
                    await loadOfflineHistories();
                    return;
                }
                if (page === 1 && (data.total ?? items.length) <= items.length && items.length > 0) {
                    await replaceOfflineTransactionHistories(items as unknown as Record<string, unknown>[]).catch(() => undefined);
                } else if (items.length > 0) {
                    await saveOfflineTransactionHistories(items as unknown as Record<string, unknown>[]).catch(() => undefined);
                }

                const merged = await mergeHistoryWithQueue(items);
                const mapped = merged.map(mapRawHistoryToFrontend);
                setHistoryEntries(mapped);
                setTotalHistoryItems(data.total || 0);
                setTotalHistoryPages(data.pages || 1);
                if (data.size || (data as any).page_size) {
                    setHistoryPageSize(data.size || (data as any).page_size);
                }
            } else if (isBrowserOffline() && isOfflineScopeAuthenticated()) {
                await loadOfflineHistories();
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await loadOfflineHistories();
            } else {
                console.error('Failed to fetch transaction histories:', err);
            }
        } finally {
            setLoadingHistory(false);
        }
    }, [page, historyPageSize, mapRawHistoryToFrontend, mergeHistoryWithQueue, filterCachedHistoryEntries]);

    useEffect(() => {
        fetchSummary();
    }, [fetchSummary]);

    useEffect(() => {
        fetchTransactionHistories();
    }, [fetchTransactionHistories]);

    useEffect(() => {
        let wasOffline = isBrowserOffline();
        const unsubNet = subscribeNetworkStatus((status) => {
            if (status === 'offline') {
                wasOffline = true;
            } else if (status === 'online' && wasOffline) {
                wasOffline = false;
                if (activeTab === 'history') {
                    void fetchSummary();
                    void fetchTransactionHistories();
                }
            }
        });
        const unsubSync = subscribeOfflineSyncResult((event) => {
            if (event.entity === 'transaction_histories') {
                if (!event.success && event.error) {
                    showToast(event.error, 'error');
                }
                void fetchSummary();
                void fetchTransactionHistories();
            }
        });
        return () => {
            unsubNet();
            unsubSync();
        };
    }, [activeTab, fetchSummary, fetchTransactionHistories]);

    const handleViewDetail = async (entry: AuditLogEntry) => {
        setSelectedEntry(entry);
        if (shouldUseOfflineTransactions() || isTempHistoryId(entry.id)) {
            return;
        }
        setLoadingDetail(true);
        try {
            const res = await getAuditHistoryByIdApi(entry.id);
            if (res?.success && res?.data) {
                const item = res.data;
                setSelectedEntry(mapRawHistoryToFrontend(item));
            }
        } catch (err) {
            if (!isOfflineOrNetworkFailure(err)) {
                console.error('Failed to fetch transaction detail by ID:', err);
                showApiError(err, 'Failed to load transaction details.');
            }
        } finally {
            setLoadingDetail(false);
        }
    };

    const handleDeleteTransaction = async (txnId: number, auditId: string) => {
        if (shouldUseOfflineTransactions()) {
            showToast('Deleting a financial transaction requires an internet connection.', 'error');
            return;
        }
        if (!window.confirm('Are you sure you want to delete this transaction?')) {
            return;
        }
        setDeletingTxnId(auditId);
        try {
            const res = await deleteTransactionApi(txnId);
            if (res?.success) {
                showToast(res?.message || 'Transaction deleted successfully', 'success');
                setSelectedEntry(null);
                fetchSummary();
                fetchTransactionHistories();
            } else {
                showToast(res?.message || 'Failed to delete transaction', 'error');
            }
        } catch (err) {
            console.error('Failed to delete transaction:', err);
            showApiError(err, 'An error occurred while deleting the transaction.');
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

    const filteredEventEntries = useMemo(() => {
        if (!summary.event_counts) return [];
        return Object.entries(summary.event_counts).filter(
            ([key]) => !key.toLowerCase().includes('insurance')
        );
    }, [summary.event_counts]);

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
        showToast('Filters cleared', 'success');
    };

    const handleManualRefresh = useCallback(async () => {
        if (activeTab === 'transactions') {
            if (!isBrowserOffline() && hasApiAccessToken()) {
                await drainOfflineSyncQueue();
            }
            await fetchTransactions();
        } else {
            if (!isBrowserOffline() && hasApiAccessToken()) {
                await drainOfflineSyncQueue();
            }
            await Promise.all([fetchSummary(), fetchTransactionHistories()]);
        }
        showToast('Data refreshed', 'success');
    }, [activeTab, fetchTransactions, fetchSummary, fetchTransactionHistories, showToast]);

    return (
        <ResponsiveLayout className="space-y-6 text-left relative min-h-screen pb-12 text-neutral-800" fullWidth padding="none" noOverflow>
            {/* ── Header ─────────────────────────────────────────────────────────── */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-neutral-200 pb-5">
                <PageHeader
                    title={t('transactionHistoryPage.title', 'Transaction Management')}
                    subtitle={
                        activeTab === 'transactions'
                            ? t('transactionHistoryPage.subtitleTxn', 'Manage and view live department payments and financial transactions.')
                            : t('transactionHistoryPage.subtitleAudit', 'Complete financial audit log — invoices, payments, refunds, expenses, and insurance events.')
                    }
                />
                <div className="flex flex-wrap items-center gap-2">
                    {activeTab === 'transactions' && (
                        <>
                            <button
                                type="button"
                                disabled={activeTxnBulkAction !== null}
                                onClick={() => handleTxnBulkActionClick('download')}
                                className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {activeTxnBulkAction === 'download' ? (
                                    <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                                ) : (
                                    <Download size={14} className="mr-1 shrink-0" />
                                )}
                                {t('transactionHistoryPage.template', 'Template')}
                            </button>
                            <button
                                type="button"
                                disabled={activeTxnBulkAction !== null}
                                onClick={() => handleTxnBulkActionClick('upload')}
                                className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {activeTxnBulkAction === 'upload' ? (
                                    <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                                ) : (
                                    <Upload size={14} className="mr-1 shrink-0" />
                                )}
                                {t('transactionHistoryPage.bulkUpload', 'Bulk Upload')}
                            </button>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        disabled={activeTxnBulkAction !== null}
                                        className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {activeTxnBulkAction && activeTxnBulkAction.startsWith('export') ? (
                                            <Loader2 size={14} className="animate-spin shrink-0" />
                                        ) : (
                                            <Download size={14} className="shrink-0" />
                                        )}
                                        <span>{t('transactionHistoryPage.export', 'Export')}</span>
                                        <ChevronDown size={13} className="text-neutral-400" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg p-1 z-50">
                                    <DropdownMenuItem
                                        onClick={() => handleTxnBulkActionClick('export', 'excel')}
                                        disabled={activeTxnBulkAction !== null}
                                        className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                                    >
                                        <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
                                        <span>Excel (.xlsx)</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() => handleTxnBulkActionClick('export', 'pdf')}
                                        disabled={activeTxnBulkAction !== null}
                                        className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                                    >
                                        <FileText size={15} className="text-rose-600 dark:text-rose-400" />
                                        <span>PDF (.pdf)</span>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            <button
                                id="btn-new-transaction"
                                onClick={() => setShowCreateTxnModal(true)}
                                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-md cursor-pointer"
                            >
                                <Plus size={15} />
                                {t('transactionHistoryPage.newTransaction', 'New Transaction')}
                            </button>
                        </>
                    )}
                    {activeTab === 'history' && (
                        <button
                            id="btn-new-transaction-history"
                            onClick={() => setShowCreateHistoryModal(true)}
                            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-md cursor-pointer"
                        >
                            <Plus size={15} />
                            {t('transactionHistoryPage.createHistory', 'Create History Entry')}
                        </button>
                    )}
                    <RefreshButton
                        onRefresh={handleManualRefresh}
                        loading={activeTab === 'transactions' ? loadingTxns : (loadingHistory || loadingSummary)}
                    />
                </div>
            </div>

            {/* ── Top Level Tabs ─────────────────────────────────────────────────── */}
            <div className="flex border border-neutral-200 p-1 rounded-xl bg-neutral-100 w-full md:w-fit gap-1">
                <button
                    id="tab-btn-transactions"
                    onClick={() => setActiveTab('transactions')}
                    className={`flex-1 md:flex-initial px-6 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === 'transactions'
                        ? 'bg-white text-indigo-600 shadow-sm border border-neutral-200/50'
                        : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50/50'
                        }`}
                >
                    Transactions
                </button>
                <button
                    id="tab-btn-history"
                    onClick={() => setActiveTab('history')}
                    className={`flex-1 md:flex-initial px-6 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === 'history'
                        ? 'bg-white text-indigo-600 shadow-sm border border-neutral-200/50'
                        : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50/50'
                        }`}
                >
                    Transaction History
                </button>
            </div>

            {/* ── Tab 1: Live Transactions Module (GET /api/v1/transactions) ─────── */}
            {activeTab === 'transactions' && (
                <motion.div
                    key="transactions-module"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="space-y-6"
                >
                    {/* KPI Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <StatCard
                            title={t('transactionHistoryPage.stats.totalTransactions', 'Total Transactions')}
                            value={loadingTxns ? '...' : totalTxnItems}
                            icon={Coins}
                            color="indigo"
                        />
                        <StatCard
                            title={t('transactionHistoryPage.stats.pageBilledAmount', 'Page Billed Amount')}
                            value={loadingTxns ? '...' : formatCurrency(txnSummary.totalAmount)}
                            icon={DollarSign}
                            color="emerald"
                        />
                        <StatCard
                            title={t('transactionHistoryPage.stats.completedPayments', 'Completed Payments')}
                            value={loadingTxns ? '...' : formatCurrency(txnSummary.completedAmount)}
                            icon={TrendingUp}
                            color="blue"
                        />
                        <StatCard
                            title={t('transactionHistoryPage.stats.refundCount', 'Refund Count')}
                            value={loadingTxns ? '...' : txnSummary.refundCount}
                            icon={CreditCard}
                            color="amber"
                        />
                    </div>

                    {/* Filters Bar matching API parameters */}
                    <div className="p-4 rounded-xl border bg-white border-neutral-200 shadow-sm flex flex-wrap gap-4 items-center">
                        {/* Search (q) */}
                        <div className="relative flex-1 min-w-[200px]">
                            <Search size={14} className="absolute left-3.5 top-3 text-neutral-400" />
                            <input
                                id="txn-module-search"
                                type="text"
                                placeholder="Search by reference..."
                                value={txnSearch}
                                onChange={(e) => {
                                    setTxnSearch(e.target.value);
                                    setTxnPage(1);
                                }}
                                className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        {/* Billing ID Filter */}
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">Billing ID</span>
                            <input
                                id="txn-module-billing-id"
                                type="number"
                                placeholder="e.g. 55"
                                value={txnBillingId}
                                onChange={(e) => {
                                    setTxnBillingId(e.target.value);
                                    setTxnPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 w-24 focus:outline-none focus:border-indigo-500 font-mono"
                            />
                        </div>

                        {/* Payment Method Filter */}
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">Method</span>
                            <select
                                id="txn-module-payment-filter"
                                value={txnPaymentFilter}
                                onChange={(e) => {
                                    setTxnPaymentFilter(e.target.value);
                                    setTxnPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                            >
                                <option value="All">All Methods</option>
                                <option value="cash">Cash</option>
                                <option value="upi">UPI</option>
                                <option value="cheque">Cheque</option>
                            </select>
                        </div>

                        {/* Status Filter */}
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">Status</span>
                            <select
                                id="txn-module-status-filter"
                                value={txnStatusFilter}
                                onChange={(e) => {
                                    setTxnStatusFilter(e.target.value);
                                    setTxnPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                            >
                                <option value="All">All Statuses</option>
                                <option value="completed">Completed</option>
                                <option value="pending">Pending</option>
                                <option value="refunded">Refunded</option>
                                <option value="failed">Failed</option>
                            </select>
                        </div>

                        {/* Date Range Filters */}
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">From</span>
                            <input
                                id="txn-module-start-date"
                                type="date"
                                value={txnStartDate}
                                onChange={(e) => {
                                    setTxnStartDate(e.target.value);
                                    setTxnPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                            />
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">To</span>
                            <input
                                id="txn-module-end-date"
                                type="date"
                                value={txnEndDate}
                                onChange={(e) => {
                                    setTxnEndDate(e.target.value);
                                    setTxnPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    <input
                        ref={txnBulkUploadInputRef}
                        type="file"
                        accept=".csv,.xlsx,.xls"
                        className="hidden"
                        onChange={handleTxnBulkFileSelected}
                    />



                    {/* Count Badge */}
                    <div className="flex items-center justify-between">
                        <p className="text-xs text-neutral-500 font-medium">
                            Showing <span className="font-bold text-neutral-800">{txnItems.length}</span> of{' '}
                            <span className="font-bold text-neutral-800">{totalTxnItems}</span> transactions
                        </p>
                        <p className="text-xs text-neutral-400 font-mono">
                            Page {txnPage} / {totalTxnPages}
                        </p>
                    </div>

                    {/* Transactions Data Table */}
                    <div className="p-5 rounded-2xl border bg-white border-neutral-200 shadow-sm relative min-h-[200px]">
                        {loadingTxns && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-xs z-10 rounded-2xl">
                                <Loader2 className="animate-spin text-indigo-600" size={32} />
                            </div>
                        )}
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[850px] table-auto text-left text-xs text-neutral-700">
                                <thead>
                                    <tr className="border-b border-neutral-100 text-[10px] uppercase text-neutral-400 font-bold">
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.srNo', 'SR. NO.')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.billingId', 'Billing ID')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.transactionId', 'Transaction ID')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.paymentMethod', 'Payment Method')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.amount', 'Amount')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.paymentDate', 'Payment Date')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.refundStatus', 'Refund Status')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.status', 'Status')}</th>
                                        <th className="py-3 px-3 text-right">{t('transactionHistoryPage.table.actions', 'Actions')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-100">
                                    {txnItems.map((txn, index) => {
                                        const srNo = (txnPage - 1) * TXN_PAGE_SIZE + index + 1;
                                        return (
                                            <tr key={`txn-row-${txn.id}-${index}`} className="hover:bg-neutral-50/50 transition-colors">
                                                <td className="py-3 px-3 font-mono font-semibold text-neutral-500 whitespace-nowrap">
                                                    {srNo}
                                                </td>
                                                <td className="py-3 px-3 font-mono text-neutral-600 whitespace-nowrap">
                                                    {txn.billing_id ? `Bill #${txn.billing_id}` : '—'}
                                                </td>
                                                <td className="py-3 px-3 font-mono font-bold text-indigo-600 whitespace-nowrap">
                                                    {txn.id != null ? `#${txn.id}` : '—'}
                                                </td>
                                                <td className="py-3 px-3 whitespace-nowrap font-medium text-neutral-800">
                                                    {formatPaymentMethod(txn.payment_method)}
                                                </td>
                                                <td className="py-3 px-3 font-mono font-bold text-neutral-900 whitespace-nowrap">
                                                    {formatCurrency(txn.amount)}
                                                </td>
                                                <td className="py-3 px-3 font-mono text-neutral-500 whitespace-nowrap">
                                                    {formatDate(txn.payment_date || txn.created_at)}
                                                </td>
                                                <td className="py-3 px-3 whitespace-nowrap">
                                                    {txn.is_refund ? (
                                                        <span className="inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-50 text-rose-600 border border-rose-200 uppercase">
                                                            Refund
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold bg-neutral-50 text-neutral-500 border border-neutral-200 uppercase">
                                                            Standard
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3 px-3 whitespace-nowrap">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span
                                                            className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${getTxnStatusColor(
                                                                txn.status
                                                            )}`}
                                                        >
                                                            {txn.status}
                                                        </span>
                                                        {txn._requiresReconciliation ? (
                                                            <span
                                                                title={txn._offlineSyncError || 'Uncertain server response; manual reconciliation required'}
                                                                className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                                            >
                                                                Needs Reconciliation
                                                            </span>
                                                        ) : (
                                                            <>
                                                                {txn._offlineSyncStatus === 'pending' && (
                                                                    <span className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-amber-50 text-amber-700 border-amber-200">
                                                                        Pending Sync
                                                                    </span>
                                                                )}
                                                                {txn._offlineSyncStatus === 'failed' && (
                                                                    <span
                                                                        title={txn._offlineSyncError || 'Synchronization failed'}
                                                                        className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                                                    >
                                                                        Sync Failed
                                                                    </span>
                                                                )}
                                                                {txn._offlineSyncStatus === 'failed' && !shouldUseOfflineTransactions() && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={async () => {
                                                                            const retried = await retryFailedOfflineEntity('transactions', txn.id);
                                                                            if (!retried) {
                                                                                showToast('Unable to retry sync right now.', 'error');
                                                                            }
                                                                        }}
                                                                        title={txn._offlineSyncError || 'Retry synchronization'}
                                                                        className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 cursor-pointer"
                                                                    >
                                                                        Retry
                                                                    </button>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                                                        <ViewActionButton
                                                            onClick={() => handleViewTxnDetail(txn)}
                                                            title="View Transaction Detail"
                                                            size={13}
                                                        />
                                                        <button
                                                            id={`txn-edit-btn-${txn.id}`}
                                                            onClick={() => handleOpenEditTxn(txn)}
                                                            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 transition-all cursor-pointer inline-flex border border-amber-200"
                                                            title="Edit Transaction"
                                                        >
                                                            <Edit3 size={13} />
                                                        </button>
                                                        <button
                                                            id={`txn-delete-btn-${txn.id}`}
                                                            onClick={() => handleDeleteTxnFromTab(txn.id)}
                                                            disabled={deletingTxnTabId === txn.id}
                                                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex border border-rose-200 disabled:opacity-50"
                                                            title="Delete Transaction"
                                                        >
                                                            {deletingTxnTabId === txn.id ? (
                                                                <Loader2 size={13} className="animate-spin" />
                                                            ) : (
                                                                <Trash2 size={13} />
                                                            )}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {txnItems.length === 0 && !loadingTxns && (
                                        <tr>
                                            <td colSpan={9} className="py-10 text-center text-neutral-500 italic">
                                                No transactions match the selected parameters.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {totalTxnItems > 0 && (
                            <Pagination
                                page={txnPage}
                                totalPages={totalTxnPages}
                                totalItems={totalTxnItems}
                                pageSize={TXN_PAGE_SIZE}
                                onPageChange={setTxnPage}
                                className="mt-5 rounded-2xl border border-neutral-200"
                            />
                        )}
                    </div>

                    {/* Transaction Detail Sheet displaying GET /api/v1/transactions/{id} data */}
                    <Sheet open={selectedTxn != null} onOpenChange={(open) => { if (!open) setSelectedTxn(null); }}>
                        <SheetContent side="right" className="w-full sm:w-[460px] p-0 flex flex-col">
                            <SheetHeader>
                                <SheetTitle>Transaction Detail</SheetTitle>
                                <SheetDescription className="sr-only">Transaction detail view</SheetDescription>
                                <SheetCloseButton />
                            </SheetHeader>
                            <SheetBody className="flex flex-col gap-5 relative min-h-[300px]">
                                {loadingTxnDetail && (
                                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 backdrop-blur-xs z-20">
                                        <Loader2 className="animate-spin text-indigo-600" size={32} />
                                    </div>
                                )}
                                {selectedTxn && (
                                    <DetailViewBody showClose={false}>
                                        <DetailViewGrid>
                                            <DetailViewField
                                                label="Amount"
                                                value={formatCurrency(selectedTxn.amount)}
                                                variant="highlight"
                                                fullWidth
                                            />
                                            <DetailViewField label="Transaction ID" value={`#${selectedTxn.id}`} variant="highlight" />
                                            <DetailViewField
                                                label="Billing ID"
                                                value={selectedTxn.billing_id ? `#${selectedTxn.billing_id}` : '—'}
                                                variant="highlight"
                                            />
                                            <DetailViewField
                                                label="Payment Method"
                                                value={`${formatPaymentMethod(selectedTxn.payment_method)} (${selectedTxn.payment_method})`}
                                            />
                                            <DetailViewField
                                                label="Status"
                                                value={selectedTxn.status}
                                                variant="badge"
                                                badgeActive={
                                                    String(selectedTxn.status).toLowerCase() === 'completed' ||
                                                    String(selectedTxn.status).toLowerCase() === 'paid'
                                                }
                                            />
                                            {selectedTxn._offlineSyncStatus && (
                                                <DetailViewField
                                                    label="Sync Status"
                                                    value={selectedTxn._offlineSyncStatus === 'failed' ? 'Sync Failed' : 'Pending Sync'}
                                                    variant="badge"
                                                    badgeActive={false}
                                                />
                                            )}
                                            <DetailViewField
                                                label="Transaction Reference"
                                                value={selectedTxn.transaction_ref || '—'}
                                                variant="mono"
                                                fullWidth
                                            />
                                            <DetailViewField
                                                label="Payment Date"
                                                value={formatDate(selectedTxn.payment_date)}
                                                variant="mono"
                                                fullWidth
                                            />
                                            <DetailViewField
                                                label="Is Refund?"
                                                value={selectedTxn.is_refund ? 'Yes (Refund Transaction)' : 'No (Standard Payment)'}
                                                fullWidth
                                            />
                                            <DetailViewField
                                                label="Refund Reason"
                                                value={selectedTxn.refund_reason || '—'}
                                                fullWidth
                                            />
                                            <DetailViewField
                                                label="Created At"
                                                value={formatDate(selectedTxn.created_at)}
                                                variant="mono"
                                                fullWidth
                                            />
                                            <DetailViewField
                                                label="Updated At"
                                                value={formatDate(selectedTxn.updated_at)}
                                                variant="mono"
                                                fullWidth
                                            />
                                        </DetailViewGrid>

                                        {/* Action Buttons inside drawer */}
                                        <div className="mt-auto pt-6 border-t border-neutral-100 flex gap-3">
                                            <button
                                                id="txn-drawer-edit-btn"
                                                onClick={() => {
                                                    const target = selectedTxn;
                                                    setSelectedTxn(null);
                                                    handleOpenEditTxn(target);
                                                }}
                                                className="flex-1 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-600 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-indigo-200"
                                            >
                                                <Edit3 size={14} />
                                                Edit Transaction
                                            </button>
                                            <button
                                                id="txn-drawer-delete-btn-tab"
                                                onClick={() => handleDeleteTxnFromTab(selectedTxn.id)}
                                                disabled={deletingTxnTabId === selectedTxn.id}
                                                className="py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-rose-200 disabled:opacity-50"
                                            >
                                                {deletingTxnTabId === selectedTxn.id ? (
                                                    <Loader2 size={14} className="animate-spin" />
                                                ) : (
                                                    <Trash2 size={14} />
                                                )}
                                                Delete
                                            </button>
                                        </div>
                                    </DetailViewBody>
                                )}
                            </SheetBody>
                        </SheetContent>
                    </Sheet>

                    {/* Create Transaction Modal / Drawer (POST /api/v1/transactions) */}
                    <Sheet open={showCreateTxnModal} onOpenChange={(open) => {
                        setShowCreateTxnModal(open);
                        if (!open) {
                            resetCreateTxnForm();
                        }
                    }}>
                        <SheetContent side="right" className="w-full sm:w-[460px] p-0 flex flex-col">
                            <SheetHeader>
                                <SheetTitle>Create New Transaction</SheetTitle>
                                <SheetDescription className="sr-only">Create a new transaction</SheetDescription>
                                <SheetCloseButton />
                            </SheetHeader>
                            <SheetBody className="p-6">
                                {createTxnFormErrors.apiError && (
                                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2.5 mb-4">
                                        <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-500" />
                                        <div className="space-y-0.5">
                                            <p className="font-bold text-rose-800">Backend API Error</p>
                                            <p className="text-rose-700">{createTxnFormErrors.apiError}</p>
                                        </div>
                                    </div>
                                )}
                                <form onSubmit={handleCreateTxnSubmit} className="space-y-4" noValidate>
                                    {/* Billing ID */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Billing ID * {loadingBills && <Loader2 className="inline h-3 w-3 animate-spin text-indigo-600 ml-1" />}
                                        </label>
                                        <select
                                            id="create-txn-billing-id"
                                            value={createBillingId}
                                            onChange={(e) => {
                                                const selectedId = e.target.value;
                                                setCreateBillingId(selectedId);
                                                if (createTxnFormErrors.createBillingId) {
                                                    setCreateTxnFormErrors((prev) => ({ ...prev, createBillingId: undefined, apiError: undefined }));
                                                }
                                                if (selectedId) {
                                                    const selectedBill = availableBills.find((b: any) => String(b.id) === String(selectedId) || String(b.bill_number) === String(selectedId) || String(b.bill_id) === String(selectedId));
                                                    if (selectedBill) {
                                                        const totalAmt = selectedBill.total_amount ?? selectedBill.grand_total ?? selectedBill.net_amount ?? selectedBill.amount ?? selectedBill.total ?? 0;
                                                        const paidAmt = selectedBill.paid_amount ?? selectedBill.amount_paid ?? selectedBill.paid ?? 0;
                                                        const calculatedDue = Math.max(0, totalAmt - paidAmt);
                                                        const rawDue = selectedBill.due_amount ?? selectedBill.balance_due ?? selectedBill.pending_amount;
                                                        const baseDue = rawDue !== undefined && rawDue !== null ? Number(rawDue) : calculatedDue;
                                                        const dueAmt = Math.max(0, baseDue - (queuedPaymentsByBillId[String(selectedBill.id)] || 0));
                                                        const autoAmt = dueAmt > 0 ? dueAmt : totalAmt;
                                                        setCreateAmount(String(autoAmt));
                                                        if (createTxnFormErrors.createAmount) {
                                                            setCreateTxnFormErrors((prev) => ({ ...prev, createAmount: undefined }));
                                                        }
                                                    }
                                                }
                                            }}
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${createTxnFormErrors.createBillingId
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        >
                                            <option value="">Select a Billing ID</option>
                                            {availableBills.map((b: any, idx: number) => {
                                                const bId = b.id;
                                                const bDisplayNum = b.bill_number || b.invoice_number || `Bill #${b.id}`;
                                                const totalAmt = b.total_amount ?? b.grand_total ?? b.net_amount ?? b.amount ?? b.total ?? 0;
                                                const paidAmt = b.paid_amount ?? b.amount_paid ?? b.paid ?? 0;
                                                const calculatedDue = Math.max(0, totalAmt - paidAmt);
                                                const rawDue = b.due_amount ?? b.balance_due ?? b.pending_amount;
                                                const baseDue = rawDue !== undefined && rawDue !== null ? Number(rawDue) : calculatedDue;
                                                const dueAmt = Math.max(0, baseDue - (queuedPaymentsByBillId[String(b.id)] || 0));
                                                const patientName = b.patient_name || b.patient?.full_name || (b.patient?.first_name ? `${b.patient.first_name} ${b.patient.last_name || ''}` : '');
                                                const isFullyPaid = dueAmt <= 0 && totalAmt > 0;
                                                return (
                                                    <option key={`bill-opt-${b.id}-${idx}`} value={bId} disabled={isFullyPaid}>
                                                        Bill #{bId} ({bDisplayNum}){patientName ? ` - ${patientName}` : ''} - Balance Due: ₹{dueAmt} {isFullyPaid ? '(Fully Paid)' : `(Total: ₹${totalAmt})`}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                        {createTxnFormErrors.createBillingId && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {createTxnFormErrors.createBillingId}
                                            </p>
                                        )}
                                    </div>

                                    {/* Amount */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Amount (₹) *
                                        </label>
                                        <input
                                            id="create-txn-amount"
                                            type="number"
                                            step="any"
                                            value={createAmount}
                                            onChange={(e) => {
                                                setCreateAmount(e.target.value);
                                                if (createTxnFormErrors.createAmount) {
                                                    setCreateTxnFormErrors((prev) => ({ ...prev, createAmount: undefined, apiError: undefined }));
                                                }
                                            }}
                                            placeholder="e.g. 8550"
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${createTxnFormErrors.createAmount
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {createTxnFormErrors.createAmount && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {createTxnFormErrors.createAmount}
                                            </p>
                                        )}
                                    </div>

                                    {/* Payment Method */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Payment Method *
                                        </label>
                                        <select
                                            id="create-txn-payment-method"
                                            value={createPaymentMethod}
                                            onChange={(e) => {
                                                setCreatePaymentMethod(e.target.value);
                                                if (createTxnFormErrors.createPaymentMethod) {
                                                    setCreateTxnFormErrors((prev) => ({ ...prev, createPaymentMethod: undefined, apiError: undefined }));
                                                }
                                            }}
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none transition-all ${createTxnFormErrors.createPaymentMethod
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        >
                                            <option value="cash">Cash</option>
                                            <option value="upi">UPI</option>
                                            <option value="cheque">Cheque</option>
                                        </select>
                                        {createTxnFormErrors.createPaymentMethod && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {createTxnFormErrors.createPaymentMethod}
                                            </p>
                                        )}
                                    </div>

                                    {/* Transaction Reference */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Transaction Reference
                                        </label>
                                        <input
                                            id="create-txn-reference"
                                            type="text"
                                            value={createTransactionRef}
                                            onChange={(e) => {
                                                setCreateTransactionRef(e.target.value);
                                                if (createTxnFormErrors.createTransactionRef) {
                                                    setCreateTxnFormErrors((prev) => ({ ...prev, createTransactionRef: undefined, apiError: undefined }));
                                                }
                                            }}
                                            placeholder="e.g. TXN-2026-001"
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${createTxnFormErrors.createTransactionRef
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {createTxnFormErrors.createTransactionRef && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {createTxnFormErrors.createTransactionRef}
                                            </p>
                                        )}
                                    </div>

                                    {/* Payment Date */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Payment Date
                                        </label>
                                        <input
                                            id="create-txn-payment-date"
                                            type="datetime-local"
                                            value={createPaymentDate}
                                            onChange={(e) => {
                                                setCreatePaymentDate(e.target.value);
                                                if (createTxnFormErrors.createPaymentDate) {
                                                    setCreateTxnFormErrors((prev) => ({ ...prev, createPaymentDate: undefined, apiError: undefined }));
                                                }
                                            }}
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${createTxnFormErrors.createPaymentDate
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {createTxnFormErrors.createPaymentDate && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {createTxnFormErrors.createPaymentDate}
                                            </p>
                                        )}
                                    </div>

                                    {/* Status */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Status
                                        </label>
                                        <select
                                            id="create-txn-status"
                                            value={createStatus}
                                            onChange={(e) => {
                                                setCreateStatus(e.target.value);
                                                if (createTxnFormErrors.createStatus) {
                                                    setCreateTxnFormErrors((prev) => ({ ...prev, createStatus: undefined, apiError: undefined }));
                                                }
                                            }}
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none transition-all ${createTxnFormErrors.createStatus
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        >
                                            <option value="completed">Completed</option>
                                            <option value="pending">Pending</option>
                                            <option value="refunded">Refunded</option>
                                            <option value="failed">Failed</option>
                                        </select>
                                        {createTxnFormErrors.createStatus && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {createTxnFormErrors.createStatus}
                                            </p>
                                        )}
                                    </div>

                                    {/* Is Refund Checkbox */}
                                    <div className="flex items-center gap-2 pt-2">
                                        <input
                                            id="create-is-refund"
                                            type="checkbox"
                                            checked={createIsRefund}
                                            onChange={(e) => {
                                                setCreateIsRefund(e.target.checked);
                                                if (createTxnFormErrors.createIsRefund) {
                                                    setCreateTxnFormErrors((prev) => ({ ...prev, createIsRefund: undefined, apiError: undefined }));
                                                }
                                            }}
                                            className="rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500"
                                        />
                                        <label htmlFor="create-is-refund" className="text-xs font-bold text-neutral-700 cursor-pointer">
                                            Is Refund Transaction?
                                        </label>
                                    </div>

                                    {/* Refund Reason */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Refund Reason <span className="text-neutral-400 font-normal">(Optional)</span>
                                        </label>
                                        <textarea
                                            id="create-txn-refund-reason"
                                            rows={2}
                                            value={createRefundReason}
                                            onChange={(e) => {
                                                setCreateRefundReason(e.target.value);
                                                if (createTxnFormErrors.createRefundReason) {
                                                    setCreateTxnFormErrors((prev) => ({ ...prev, createRefundReason: undefined, apiError: undefined }));
                                                }
                                            }}
                                            placeholder="Enter reason for refund..."
                                            className={`w-full bg-white border rounded-xl p-3 text-xs text-neutral-900 focus:outline-none transition-all ${createTxnFormErrors.createRefundReason
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {createTxnFormErrors.createRefundReason && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {createTxnFormErrors.createRefundReason}
                                            </p>
                                        )}
                                    </div>

                                    {/* Buttons */}
                                    <div className="pt-4 flex gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setShowCreateTxnModal(false)}
                                            className="flex-1 py-2.5 rounded-xl border border-neutral-200 text-neutral-600 text-xs font-bold hover:bg-neutral-50 transition-all cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            id="create-txn-submit-btn"
                                            type="submit"
                                            disabled={submittingCreate}
                                            className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                                        >
                                            {submittingCreate && <Loader2 size={14} className="animate-spin" />}
                                            Create Transaction
                                        </button>
                                    </div>
                                </form>
                            </SheetBody>
                        </SheetContent>
                    </Sheet>

                    {/* Edit Transaction Modal / Drawer (PATCH /api/v1/transactions/{id}) */}
                    <Sheet open={editingTxn != null} onOpenChange={(open) => { if (!open) setEditingTxn(null); }}>
                        <SheetContent side="right" className="w-full sm:w-[460px] p-0 flex flex-col">
                            <SheetHeader>
                                <SheetTitle>Update Transaction #{editingTxn?.id}</SheetTitle>
                                <SheetDescription className="sr-only">Update transaction information</SheetDescription>
                                <SheetCloseButton />
                            </SheetHeader>
                            <SheetBody className="p-6">
                                {editingTxn && (
                                    <form onSubmit={handleUpdateTxnSubmit} className="space-y-4">
                                        {shouldUseOfflineTransactions() && (
                                            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[11px] text-amber-800 font-medium">
                                                Offline mode: only Payment Method, Transaction Reference, and Payment Date can be updated. Amount, status, and refund fields require an internet connection.
                                            </div>
                                        )}
                                        {/* Amount */}
                                        <div>
                                            <label className="block text-xs font-bold text-neutral-700 mb-1">
                                                Amount (₹)
                                            </label>
                                            <input
                                                type="number"
                                                step="any"
                                                required
                                                disabled={shouldUseOfflineTransactions()}
                                                value={editAmount}
                                                onChange={(e) => setEditAmount(e.target.value)}
                                                className="w-full bg-white border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500 font-mono disabled:bg-neutral-100 disabled:text-neutral-500 disabled:cursor-not-allowed"
                                            />
                                        </div>

                                        {/* Payment Method */}
                                        <div>
                                            <label className="block text-xs font-bold text-neutral-700 mb-1">
                                                Payment Method
                                            </label>
                                            <select
                                                value={editPaymentMethod}
                                                onChange={(e) => setEditPaymentMethod(e.target.value)}
                                                className="w-full bg-white border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500"
                                            >
                                                <option value="cash">Cash</option>
                                                <option value="upi">UPI</option>
                                                <option value="cheque">Cheque</option>
                                            </select>
                                        </div>

                                        {/* Transaction Reference */}
                                        <div>
                                            <label className="block text-xs font-bold text-neutral-700 mb-1">
                                                Transaction Reference
                                            </label>
                                            <input
                                                type="text"
                                                value={editTransactionRef}
                                                onChange={(e) => setEditTransactionRef(e.target.value)}
                                                className="w-full bg-white border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500 font-mono"
                                                placeholder="e.g. TXN-12345"
                                            />
                                        </div>

                                        {/* Payment Date */}
                                        <div>
                                            <label className="block text-xs font-bold text-neutral-700 mb-1">
                                                Payment Date
                                            </label>
                                            <input
                                                type="datetime-local"
                                                value={editPaymentDate}
                                                onChange={(e) => setEditPaymentDate(e.target.value)}
                                                className="w-full bg-white border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500 font-mono"
                                            />
                                        </div>

                                        {/* Status */}
                                        <div>
                                            <label className="block text-xs font-bold text-neutral-700 mb-1">
                                                Status
                                            </label>
                                            <select
                                                disabled={shouldUseOfflineTransactions()}
                                                value={editStatus}
                                                onChange={(e) => setEditStatus(e.target.value)}
                                                className="w-full bg-white border border-neutral-200 rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500 disabled:bg-neutral-100 disabled:text-neutral-500 disabled:cursor-not-allowed"
                                            >
                                                <option value="completed">Completed</option>
                                                <option value="pending">Pending</option>
                                                <option value="refunded">Refunded</option>
                                                <option value="failed">Failed</option>
                                            </select>
                                        </div>

                                        {/* Is Refund Checkbox */}
                                        <div className="flex items-center gap-2 pt-2">
                                            <input
                                                id="edit-is-refund"
                                                type="checkbox"
                                                disabled={shouldUseOfflineTransactions()}
                                                checked={editIsRefund}
                                                onChange={(e) => setEditIsRefund(e.target.checked)}
                                                className="rounded border-neutral-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                                            />
                                            <label htmlFor="edit-is-refund" className="text-xs font-bold text-neutral-700 cursor-pointer">
                                                Is Refund Transaction?
                                            </label>
                                        </div>

                                        {/* Refund Reason */}
                                        {editIsRefund && (
                                            <div>
                                                <label className="block text-xs font-bold text-neutral-700 mb-1">
                                                    Refund Reason
                                                </label>
                                                <textarea
                                                    rows={2}
                                                    disabled={shouldUseOfflineTransactions()}
                                                    value={editRefundReason}
                                                    onChange={(e) => setEditRefundReason(e.target.value)}
                                                    placeholder="Enter reason for refund..."
                                                    className="w-full bg-white border border-neutral-200 rounded-xl p-3 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500 disabled:bg-neutral-100 disabled:text-neutral-500 disabled:cursor-not-allowed"
                                                />
                                            </div>
                                        )}

                                        {/* Buttons */}
                                        <div className="pt-4 flex gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setEditingTxn(null)}
                                                className="flex-1 py-2.5 rounded-xl border border-neutral-200 text-neutral-600 text-xs font-bold hover:bg-neutral-50 transition-all cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="submit"
                                                disabled={submittingUpdate}
                                                className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                                            >
                                                {submittingUpdate && <Loader2 size={14} className="animate-spin" />}
                                                Update Transaction
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </SheetBody>
                        </SheetContent>
                    </Sheet>
                </motion.div>
            )}

            {/* ── Tab 2: Transaction History Audit Log Content (GET /api/v1/transaction-history) ── */}
            {activeTab === 'history' && (
                <motion.div
                    key="history-module"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="space-y-6"
                >
                    {/* KPI Cards & Event Activity Summary */}
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                            <StatCard
                                title={t('transactionHistoryPage.stats.totalIncome', 'Total Income')}
                                value={loadingSummary ? '...' : formatCurrency(summary.total_income)}
                                icon={TrendingUp}
                                color="indigo"
                                hint={loadingSummary ? undefined : `${getEventCount(summary.event_counts, 'payment')} Payments`}
                            />
                            <StatCard
                                title={t('transactionHistoryPage.stats.totalExpense', 'Total Expense')}
                                value={loadingSummary ? '...' : formatCurrency(summary.total_expense)}
                                icon={TrendingDown}
                                color="amber"
                                hint={loadingSummary ? undefined : `${getEventCount(summary.event_counts, 'expense')} Expenses`}
                            />
                            <StatCard
                                title={t('transactionHistoryPage.stats.netCashFlow', 'Net Cash Flow')}
                                value={loadingSummary ? '...' : formatCurrency(summary.net_cash_flow)}
                                icon={Check}
                                color={summary.net_cash_flow >= 0 ? 'emerald' : 'rose'}
                                hint={loadingSummary ? undefined : summary.net_cash_flow >= 0 ? 'Surplus' : 'Deficit'}
                            />
                            <StatCard
                                title={t('transactionHistoryPage.stats.totalRefunds', 'Total Refunds')}
                                value={loadingSummary ? '...' : formatCurrency(summary.total_refunds)}
                                icon={RefreshCw}
                                color="rose"
                                hint={loadingSummary ? undefined : `${getEventCount(summary.event_counts, 'refund')} Refunds`}
                            />
                            <StatCard
                                title={t('transactionHistoryPage.stats.totalReceivables', 'Total Receivables')}
                                value={loadingSummary ? '...' : formatCurrency(summary.total_receivables)}
                                icon={FileText}
                                color="blue"
                                hint={loadingSummary ? undefined : `${getEventCount(summary.event_counts, 'invoice')} Invoices`}
                            />
                        </div>

                        {/* Event Activity Badges Row */}
                        {!loadingSummary && filteredEventEntries.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-white border border-neutral-200/80 shadow-xs text-xs">
                                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mr-1 flex items-center gap-1.5">
                                    <Activity size={14} className="text-indigo-600" />
                                    Event Activity:
                                </span>
                                {filteredEventEntries.map(([rawKey, count]) => {
                                    const title = formatEventTitle(rawKey);
                                    return (
                                        <span key={rawKey} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-neutral-50 border border-neutral-200/60 font-medium text-neutral-700 text-[11px]">
                                            <span className="text-neutral-500 font-semibold">{title}:</span>
                                            <span className="font-bold text-neutral-900">{count ?? 0}</span>
                                        </span>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Filters */}
                    <div className="p-4 rounded-xl border bg-white border-neutral-200 shadow-sm flex flex-wrap gap-4 items-center">
                        {/* Search */}
                        <div className="relative flex-1 min-w-[200px]">
                            <Search size={14} className="absolute left-3.5 top-3 text-neutral-400" />
                            <input
                                id="txn-history-search"
                                type="text"
                                placeholder="Search by description or reference..."
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setPage(1);
                                }}
                                className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500"
                            />
                        </div>

                        {/* Type filter */}
                        <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">Type</span>
                            <select
                                id="txn-history-type-filter"
                                value={typeFilter}
                                onChange={(e) => {
                                    setTypeFilter(e.target.value as AuditEventType | 'All');
                                    setPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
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
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">Status</span>
                            <select
                                id="txn-history-status-filter"
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value as AuditStatus | 'All');
                                    setPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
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
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">From</span>
                            <input
                                id="txn-history-start-date"
                                type="date"
                                value={startDate}
                                onChange={(e) => {
                                    setStartDate(e.target.value);
                                    setPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                            />
                            <span className="text-[10px] font-bold text-neutral-400 uppercase">To</span>
                            <input
                                id="txn-history-end-date"
                                type="date"
                                value={endDate}
                                onChange={(e) => {
                                    setEndDate(e.target.value);
                                    setPage(1);
                                }}
                                className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                            />
                        </div>
                    </div>

                    {/* Count badge */}
                    <div className="flex items-center justify-between">
                        <p className="text-xs text-neutral-500 font-medium">
                            Showing <span className="font-bold text-neutral-800">{filteredEntries.length}</span> audit events
                        </p>
                        <p className="text-xs text-neutral-400 font-mono">
                            Page {page} / {totalPages}
                        </p>
                    </div>

                    {/* Audit Table */}
                    <div className="p-5 rounded-2xl border bg-white border-neutral-200 shadow-sm relative min-h-[200px]">
                        {loadingHistory && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-xs z-10 rounded-2xl">
                                <Loader2 className="animate-spin text-indigo-600" size={32} />
                            </div>
                        )}
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[850px] table-auto text-left text-xs text-neutral-700">
                                <thead>
                                    <tr className="border-b border-neutral-100 text-[10px] uppercase text-neutral-400 font-bold">
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.srNo', 'SR. NO.')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.date', 'Date')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.eventType', 'Event Type')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.reference', 'Reference')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.relatedTo', 'Related To')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.description', 'Description')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.amount', 'Amount')}</th>
                                        <th className="py-3 px-3">{t('transactionHistoryPage.table.status', 'Status')}</th>
                                        <th className="py-3 px-3 text-right">Detail</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-100">
                                    {pagedEntries.map((entry, index) => {
                                        const srNo = (page - 1) * historyPageSize + index + 1;
                                        return (
                                            <tr key={`audit-row-${entry.id}-${index}`} className="hover:bg-neutral-50/50 transition-colors">
                                                <td className="py-3 px-3 font-mono font-semibold text-neutral-500 whitespace-nowrap">
                                                    {srNo}
                                                </td>
                                                <td className="py-3 px-3 font-mono text-neutral-500 whitespace-nowrap">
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
                                                <td className="py-3 px-3 font-mono text-neutral-600 whitespace-nowrap">
                                                    {entry.reference}
                                                </td>
                                                <td className="py-3 px-3 text-neutral-600 font-medium whitespace-nowrap">
                                                    {entry.relatedTo || '—'}
                                                </td>
                                                <td className="py-3 px-3 font-semibold text-neutral-900 max-w-[240px] truncate">
                                                    {entry.description}
                                                </td>
                                                <td className="py-3 px-3 font-mono font-bold text-neutral-900 whitespace-nowrap">
                                                    {formatCurrency(entry.amount)}
                                                </td>
                                                <td className="py-3 px-3">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span
                                                            className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider whitespace-nowrap ${STATUS_COLORS[entry.status]}`}
                                                        >
                                                            {entry.status}
                                                        </span>
                                                        {entry._requiresReconciliation ? (
                                                            <span
                                                                title={entry._offlineSyncError || 'Uncertain server response; manual reconciliation required'}
                                                                className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                                            >
                                                                Needs Reconciliation
                                                            </span>
                                                        ) : (
                                                            <>
                                                                {entry._offlineSyncStatus === 'pending' && (
                                                                    <span className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-amber-50 text-amber-700 border-amber-200">
                                                                        Pending Sync
                                                                    </span>
                                                                )}
                                                                {entry._offlineSyncStatus === 'failed' && (
                                                                    <span
                                                                        title={entry._offlineSyncError || 'Synchronization failed'}
                                                                        className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                                                    >
                                                                        Sync Failed
                                                                    </span>
                                                                )}
                                                                {entry._offlineSyncStatus === 'failed' && !shouldUseOfflineTransactions() && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={async () => {
                                                                            const retried = await retryFailedOfflineEntity('transaction_histories', entry.id);
                                                                            if (!retried) {
                                                                                showToast('Unable to retry sync right now.', 'error');
                                                                            }
                                                                        }}
                                                                        title={entry._offlineSyncError || 'Retry synchronization'}
                                                                        className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200 cursor-pointer"
                                                                    >
                                                                        Retry
                                                                    </button>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-3 px-3 text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                                                        <ViewActionButton
                                                            onClick={() => handleViewDetail(entry)}
                                                            title="View Detail"
                                                            size={13}
                                                        />
                                                        {entry.eventType === 'Payment Received' && entry.sourceId ? (
                                                            <button
                                                                id={`txn-delete-btn-${entry.id}`}
                                                                onClick={() => handleDeleteTransaction(entry.sourceId!, entry.id)}
                                                                disabled={deletingTxnId === entry.id}
                                                                className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex border border-rose-200/60 disabled:opacity-50"
                                                                title="Delete Transaction"
                                                            >
                                                                {deletingTxnId === entry.id ? (
                                                                    <Loader2 size={13} className="animate-spin" />
                                                                ) : (
                                                                    <Trash2 size={13} />
                                                                )}
                                                            </button>
                                                        ) : (
                                                            <div className="w-[27px] h-[27px] shrink-0" />
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {pagedEntries.length === 0 && (
                                        <tr>
                                            <td colSpan={9} className="py-10 text-center text-neutral-500 italic">
                                                No audit events match the current filters.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {totalHistoryItems > 0 && (
                            <Pagination
                                page={page}
                                totalPages={totalPages}
                                totalItems={totalHistoryItems}
                                pageSize={historyPageSize}
                                onPageChange={setPage}
                                className="mt-5 rounded-2xl border border-neutral-200"
                            />
                        )}
                    </div>

                    {/* Create Transaction History Modal / Drawer (POST /api/v1/transaction-history) */}
                    <Sheet open={showCreateHistoryModal} onOpenChange={(open) => {
                        setShowCreateHistoryModal(open);
                        if (!open) {
                            resetHistoryForm();
                        }
                    }}>
                        <SheetContent side="right" className="w-full sm:w-[460px] p-0 flex flex-col">
                            <SheetHeader>
                                <SheetTitle>Create Transaction History Entry</SheetTitle>
                                <SheetDescription className="sr-only">Create a new audit history entry</SheetDescription>
                                <SheetCloseButton />
                            </SheetHeader>
                            <SheetBody className="p-6">
                                {historyFormErrors.apiError && (
                                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2.5 mb-4">
                                        <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-500" />
                                        <div className="space-y-0.5">
                                            <p className="font-bold text-rose-800">Backend API Error</p>
                                            <p className="text-rose-700">{historyFormErrors.apiError}</p>
                                        </div>
                                    </div>
                                )}
                                <form onSubmit={handleCreateHistorySubmit} className="space-y-4" noValidate>
                                    {/* Event Type */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Event Type *
                                        </label>
                                        <select
                                            id="create-history-event-type"
                                            value={historyEventType}
                                            onChange={(e) => {
                                                setHistoryEventType(e.target.value);
                                                if (historyFormErrors.historyEventType) {
                                                    setHistoryFormErrors((prev) => ({ ...prev, historyEventType: undefined, apiError: undefined }));
                                                }
                                            }}
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none transition-all ${historyFormErrors.historyEventType
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        >
                                            <option value="Payment Received">Payment Received</option>
                                            <option value="Invoice Created">Invoice Created</option>
                                            <option value="Refund Processed">Refund Processed</option>
                                            <option value="Expense Recorded">Expense Recorded</option>
                                            <option value="Insurance Claim Updated">Insurance Claim Updated</option>
                                        </select>
                                        {historyFormErrors.historyEventType && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {historyFormErrors.historyEventType}
                                            </p>
                                        )}
                                    </div>

                                    {/* Transaction ID / Reference No */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Transaction ID / Reference No
                                        </label>
                                        <select
                                            id="create-history-transaction-id"
                                            value={historyReferenceNo}
                                            onChange={(e) => handleReferenceNoChange(e.target.value)}
                                            disabled={loadingHistoryTransactions}
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${historyFormErrors.historyReferenceNo
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        >
                                            <option value="">
                                                {loadingHistoryTransactions
                                                    ? 'Loading transactions...'
                                                    : availableHistoryTransactions.length === 0
                                                        ? 'No transactions without history available'
                                                        : 'Select Transaction ID'}
                                            </option>
                                            {availableHistoryTransactions.map((txn) => (
                                                <option key={txn.id} value={String(txn.id)}>
                                                    {txn.transaction_ref || `TXN-${txn.id}`}
                                                    {txn.amount != null ? ` — ₹${Number(txn.amount).toLocaleString('en-IN')}` : ''}
                                                    {txn.status ? ` (${txn.status})` : ''}
                                                </option>
                                            ))}
                                        </select>
                                        <p className="text-[11px] text-neutral-400 mt-1">
                                            Selecting a Transaction ID auto-fetches Amount &amp; Status.
                                        </p>
                                        {historyFormErrors.historyReferenceNo && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {historyFormErrors.historyReferenceNo}
                                            </p>
                                        )}
                                    </div>

                                    {/* Description */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Description *
                                        </label>
                                        <textarea
                                            id="create-history-description"
                                            rows={3}
                                            value={historyDescription}
                                            onChange={(e) => {
                                                setHistoryDescription(e.target.value);
                                                if (historyFormErrors.historyDescription) {
                                                    setHistoryFormErrors((prev) => ({ ...prev, historyDescription: undefined, apiError: undefined }));
                                                }
                                            }}
                                            placeholder="Enter detailed description of the audit event..."
                                            className={`w-full bg-white border rounded-xl p-3 text-xs text-neutral-900 focus:outline-none transition-all ${historyFormErrors.historyDescription
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {historyFormErrors.historyDescription && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {historyFormErrors.historyDescription}
                                            </p>
                                        )}
                                    </div>

                                    {/* Amount */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Amount (₹) *
                                        </label>
                                        <input
                                            id="create-history-amount"
                                            type="number"
                                            step="any"
                                            value={historyAmount}
                                            onChange={(e) => {
                                                setHistoryAmount(e.target.value);
                                                if (historyFormErrors.historyAmount) {
                                                    setHistoryFormErrors((prev) => ({ ...prev, historyAmount: undefined, apiError: undefined }));
                                                }
                                            }}
                                            placeholder="e.g. 1500"
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${historyFormErrors.historyAmount
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {historyFormErrors.historyAmount && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {historyFormErrors.historyAmount}
                                            </p>
                                        )}
                                    </div>

                                    {/* Status */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Status *
                                        </label>
                                        <select
                                            id="create-history-status"
                                            value={historyStatus}
                                            onChange={(e) => {
                                                setHistoryStatus(e.target.value);
                                                if (historyFormErrors.historyStatus) {
                                                    setHistoryFormErrors((prev) => ({ ...prev, historyStatus: undefined, apiError: undefined }));
                                                }
                                            }}
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none transition-all ${historyFormErrors.historyStatus
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        >
                                            <option value="completed">Completed</option>
                                            <option value="pending">Pending</option>
                                            <option value="refunded">Refunded</option>
                                            <option value="rejected">Rejected</option>
                                            <option value="approved">Approved</option>
                                            <option value="under_review">Under Review</option>
                                        </select>
                                        {historyFormErrors.historyStatus && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {historyFormErrors.historyStatus}
                                            </p>
                                        )}
                                    </div>

                                    {/* Source Module */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Source Module
                                        </label>
                                        <input
                                            id="create-history-source-module"
                                            type="text"
                                            value={historySourceModule}
                                            onChange={(e) => {
                                                setHistorySourceModule(e.target.value);
                                                if (historyFormErrors.historySourceModule) {
                                                    setHistoryFormErrors((prev) => ({ ...prev, historySourceModule: undefined, apiError: undefined }));
                                                }
                                            }}
                                            placeholder="e.g. billing, expenses, pharmacy"
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${historyFormErrors.historySourceModule
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {historyFormErrors.historySourceModule && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {historyFormErrors.historySourceModule}
                                            </p>
                                        )}
                                    </div>

                                    {/* Source ID */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Source ID
                                        </label>
                                        <input
                                            id="create-history-source-id"
                                            type="number"
                                            value={historySourceId}
                                            onChange={(e) => {
                                                setHistorySourceId(e.target.value);
                                                if (historyFormErrors.historySourceId) {
                                                    setHistoryFormErrors((prev) => ({ ...prev, historySourceId: undefined, apiError: undefined }));
                                                }
                                            }}
                                            placeholder="e.g. 101"
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${historyFormErrors.historySourceId
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {historyFormErrors.historySourceId && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {historyFormErrors.historySourceId}
                                            </p>
                                        )}
                                    </div>

                                    {/* Event Date */}
                                    <div>
                                        <label className="block text-xs font-bold text-neutral-700 mb-1">
                                            Event Date
                                        </label>
                                        <input
                                            id="create-history-event-date"
                                            type="datetime-local"
                                            value={historyEventDate}
                                            onChange={(e) => {
                                                setHistoryEventDate(e.target.value);
                                                if (historyFormErrors.historyEventDate) {
                                                    setHistoryFormErrors((prev) => ({ ...prev, historyEventDate: undefined, apiError: undefined }));
                                                }
                                            }}
                                            className={`w-full bg-white border rounded-xl px-3.5 py-2 text-xs text-neutral-900 focus:outline-none font-mono transition-all ${historyFormErrors.historyEventDate
                                                ? 'border-rose-400 focus:border-rose-500 ring-1 ring-rose-400'
                                                : 'border-neutral-200 focus:border-indigo-500'
                                                }`}
                                        />
                                        {historyFormErrors.historyEventDate && (
                                            <p className="text-[11px] text-rose-500 font-medium mt-1 flex items-center gap-1">
                                                <AlertCircle size={12} />
                                                {historyFormErrors.historyEventDate}
                                            </p>
                                        )}
                                    </div>

                                    {/* Buttons */}
                                    <div className="pt-4 flex gap-3">
                                        <button
                                            type="button"
                                            onClick={() => setShowCreateHistoryModal(false)}
                                            className="flex-1 py-2.5 rounded-xl border border-neutral-200 text-neutral-600 text-xs font-bold hover:bg-neutral-50 transition-all cursor-pointer"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            id="create-history-submit-btn"
                                            type="submit"
                                            disabled={submittingCreateHistory}
                                            className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
                                        >
                                            {submittingCreateHistory && <Loader2 size={14} className="animate-spin" />}
                                            Create History Entry
                                        </button>
                                    </div>
                                </form>
                            </SheetBody>
                        </SheetContent>
                    </Sheet>

                    {/* Audit Event Detail Sheet */}
                    <Sheet open={selectedEntry != null} onOpenChange={(open) => { if (!open) setSelectedEntry(null); }}>
                        <SheetContent side="right" className="w-full sm:w-[420px] p-0 flex flex-col">
                            <SheetHeader>
                                <SheetTitle>Audit Event Detail</SheetTitle>
                                <SheetDescription className="sr-only">Audit event detail view</SheetDescription>
                                <SheetCloseButton />
                            </SheetHeader>
                            <SheetBody className="flex flex-col gap-5">
                                {selectedEntry && (
                                    <DetailViewBody showClose={false}>
                                        <DetailViewGrid>
                                            <DetailViewField
                                                label="Amount"
                                                value={formatCurrency(selectedEntry.amount)}
                                                variant="highlight"
                                                fullWidth
                                            />
                                            <DetailViewField
                                                label="Event Type"
                                                value={selectedEntry.eventType || String(selectedEntry.rawEventType || '—').replace(/_/g, ' ')}
                                                fullWidth
                                                className="[&>span:last-child]:whitespace-nowrap"
                                            />
                                            <DetailViewField
                                                label="Status"
                                                value={selectedEntry.rawStatus || selectedEntry.status}
                                                variant="badge"
                                                badgeActive={selectedEntry.status === 'Completed' || selectedEntry.status === 'Approved' || selectedEntry.rawStatus === 'completed'}
                                            />
                                            <DetailViewField label="Audit ID" value={selectedEntry.id} variant="highlight" />
                                            <DetailViewField label="Reference" value={selectedEntry.reference} variant="highlight" />
                                            <DetailViewField label="Source Module" value={selectedEntry.sourceModule || selectedEntry.relatedTo || '—'} />
                                            <DetailViewField label="Source ID" value={selectedEntry.sourceId !== undefined ? String(selectedEntry.sourceId) : '—'} variant="mono" />
                                            <DetailViewField label="Event Date" value={formatDate(selectedEntry.date)} variant="mono" />
                                            <DetailViewField label="Created At" value={formatDate(selectedEntry.createdAt || selectedEntry.date)} variant="mono" />
                                            <DetailViewField label="Updated At" value={formatDate(selectedEntry.updatedAt || selectedEntry.date)} variant="mono" />
                                            <DetailViewField label="Actor" value={selectedEntry.actor} fullWidth />
                                        </DetailViewGrid>

                                        {/* Description */}
                                        <div className="space-y-1">
                                            <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                                Description
                                            </span>
                                            <p className="text-sm text-neutral-800 bg-neutral-50 p-3 rounded-lg border border-neutral-100">
                                                <ExpandableText text={selectedEntry.description} maxLength={100} />
                                            </p>
                                        </div>

                                        {/* Meta */}
                                        {selectedEntry.meta && (
                                            <div className="space-y-1">
                                                <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                                                    Additional Info
                                                </span>
                                                <p className="text-xs text-neutral-600 bg-neutral-50 p-3 rounded-lg border border-neutral-100 font-mono">
                                                    {selectedEntry.meta}
                                                </p>
                                            </div>
                                        )}

                                        {/* Delete button */}
                                        {selectedEntry.eventType === 'Payment Received' && selectedEntry.sourceId && (
                                            <div className="mt-auto pt-6 border-t border-neutral-100">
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
                                    </DetailViewBody>
                                )}
                            </SheetBody>
                        </SheetContent>
                    </Sheet>
                </motion.div>
            )}

        </ResponsiveLayout>
    );
};

export default TransactionHistoryPage;
