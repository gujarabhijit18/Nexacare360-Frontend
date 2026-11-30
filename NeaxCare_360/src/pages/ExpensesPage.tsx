import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Wallet,
    Plus,
    Search,
    Trash2,
    X,
    CreditCard,
    Building,
    List,
    Check,
    AlertCircle,
    Calendar,
    TrendingDown,
    Filter,
    Edit,
    Loader2,
    ChevronLeft,
    ChevronRight,
    LayoutGrid,
    Eye,
    Download,
    Upload,
    ChevronDown,
    Layers,
    FileSpreadsheet,
    FileText
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetBody,
    SheetCloseButton,
} from '@/components/ui/sheet';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { ExpandableText } from '@/components/ui/expandable-text';
import { PageHeader } from '@/components/layout/PageHeader';
import { Pagination } from '@/components/ui/Pagination';
import { ConfirmDeleteDialog } from '@/components/ui/ConfirmDeleteDialog';
import { KpiCard } from '@/components/cards/KpiCard';
import { StatCard } from '@/components/cards/StatCard';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLock } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
import {
    createExpenseApi,
    listExpenseCategoriesApi,
    listExpenseVendorsApi,
    listExpensesApi,
    listVendorPaymentsApi,
    getExpensesSummaryApi,
    ExpensesSummaryData,
    createExpenseCategoryApi,
    getExpenseByIdApi,
    updateExpenseApi,
    deleteExpenseApi,
    getExpenseCategoryByIdApi,
    updateExpenseCategoryApi,
    deleteExpenseCategoryApi,
    createVendorPaymentApi,
    getVendorPaymentByIdApi,
    updateVendorPaymentApi,
    deleteVendorPaymentApi,
    createExpenseVendorApi,
    getVendorByIdApi,
    updateVendorApi,
    deleteVendorApi,
    downloadExpensesBulkTemplateApi,
    uploadExpensesBulkApi,
    exportExpensesApi,
    downloadVendorsBulkTemplateApi,
    uploadVendorsBulkApi,
    exportVendorsApi,
    hasApiAccessToken,
} from '@/api/api';
import {
    isBrowserOffline,
    isNetworkFailureError,
    subscribeNetworkStatus,
} from '@/utils/networkConnectivity';
import {
    createTempExpenseId,
    isTempExpenseId,
    saveOfflineExpenses,
    replaceOfflineExpenses,
    readOfflineExpenses,
    deleteOfflineExpense,
    saveOfflineExpenseCategories,
    replaceOfflineExpenseCategories,
    readOfflineExpenseCategories,
    deleteOfflineExpenseCategory,
    saveOfflineExpenseVendors,
    replaceOfflineExpenseVendors,
    readOfflineExpenseVendors,
    deleteOfflineExpenseVendor,
    getOfflineMetadata,
    readScopeSyncQueue,
    enqueueOfflineMutation,
    drainOfflineSyncQueue,
    subscribeOfflineSyncResult,
    isOfflineScopeAuthenticated,
    isOfflineVerifiedMode,
    createTempExpenseCategoryId,
    isTempExpenseCategoryId,
    createTempVendorId,
    isTempVendorId,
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


interface Expense {
    id: string;
    amount: number;
    category: string;
    category_id?: number;
    date: string;
    description: string;
    status: 'Pending' | 'Paid' | 'Cancelled';
    vendor?: string;
    vendor_id?: number | null;
    _offlineSyncStatus?: 'pending' | 'failed';
    _offlineSyncError?: string;
}

const isOfflineOrNetworkFailure = (err?: unknown): boolean =>
    isBrowserOffline() || isNetworkFailureError(err);

const shouldUseOfflineExpenses = (): boolean =>
    isOfflineScopeAuthenticated() &&
    (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken());

interface ExpenseCategory {
    id: string;
    name: string;
    description: string;
    status?: 'Active' | 'Inactive';
    is_active?: boolean;
    created_at?: string;
    updated_at?: string;
    _offlineSyncStatus?: 'pending' | 'failed';
    _offlineSyncError?: string;
}

interface Vendor {
    id: string;
    dbId?: number | string;
    name: string;
    contact: string;
    status: 'Active' | 'Inactive';
    totalPaid: number;
    vendor_type?: string;
    contact_person?: string;
    phone?: string;
    email?: string;
    address?: string;
    gst_number?: string;
    service_type?: string;
    is_active?: boolean;
    created_at?: string;
    updated_at?: string;
    _offlineSyncStatus?: 'pending' | 'failed';
    _offlineSyncError?: string;
}

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(isNaN(amount) ? 0 : amount);
};

const normalizeVendorPaymentMethod = (pm?: string): string => {
    if (!pm) return 'Debit Card';
    const s = pm.trim().toLowerCase();
    if (s === 'debit card' || s === 'debit') return 'Debit Card';
    if (s === 'credit card' || s === 'credit') return 'Credit Card';
    if (s === 'prepaid card' || s === 'prepaid') return 'Prepaid Card';
    if (s.includes('neft')) return 'Bank Transfer – NEFT';
    if (s.includes('rtgs')) return 'Bank Transfer – RTGS';
    if (s.includes('imps')) return 'Bank Transfer – IMPS';
    if (s.includes('net banking') || s.includes('netbank')) return 'Net Banking';
    if (s.includes('upi') || s.includes('bhim')) return 'UPI / BHIM Pay';
    if (s.includes('cash')) return 'Cash';
    if (s.includes('bank') || s === 'bank transfer') return 'Bank Transfer – NEFT';
    if (s === 'card' || s.includes('debit/credit/prepaid card')) return 'Debit Card';
    return pm;
};

export const ExpensesPage: React.FC = () => {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState<'dashboard' | 'history' | 'categories' | 'vendors'>('dashboard');
    const [vendorSubTab, setVendorSubTab] = useState<'vendors' | 'payments'>('vendors');
    const [vendorViewMode, setVendorViewMode] = useState<'grid' | 'list'>('grid');
    const [categoryViewMode, setCategoryViewMode] = useState<'grid' | 'list'>('grid');
    const [vendorTypeFilter, setVendorTypeFilter] = useState<string>('All');
    const [activeVendorBulkAction, setActiveVendorBulkAction] = useState<'download' | 'upload' | 'export' | 'export-excel' | 'export-pdf' | null>(null);
    const vendorBulkUploadInputRef = useRef<HTMLInputElement>(null);

    // Expense History Bulk Actions State & Ref
    const [bulkActionsOpen, setBulkActionsOpen] = useState<boolean>(false);
    const [downloadingExpenseTemplate, setDownloadingExpenseTemplate] = useState<boolean>(false);
    const [uploadingExpenseBulk, setUploadingExpenseBulk] = useState<boolean>(false);
    const [exportingExpenses, setExportingExpenses] = useState<boolean>(false);
    const bulkActionsRef = useRef<HTMLDivElement>(null);
    const expenseBulkUploadInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (bulkActionsRef.current && !bulkActionsRef.current.contains(event.target as Node)) {
                setBulkActionsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Core State
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [categories, setCategories] = useState<ExpenseCategory[]>([]);
    const [allCategories, setAllCategories] = useState<ExpenseCategory[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [dropdownCategories, setDropdownCategories] = useState<any[]>([]);
    const [selectedCategoryId, setSelectedCategoryId] = useState<string | number>('');

    const [expensesSummary, setExpensesSummary] = useState<ExpensesSummaryData | null>(null);
    const [summaryLoading, setSummaryLoading] = useState(false);

    useEffect(() => {
        if (activeTab === 'dashboard') {
            const fetchSummary = async () => {
                setSummaryLoading(true);
                try {
                    const response = await getExpensesSummaryApi();
                    if (response?.success && response?.data) {
                        setExpensesSummary(response.data);
                    }
                } catch (error) {
                    console.error("Failed to fetch expenses summary:", error);
                } finally {
                    setSummaryLoading(false);
                }
            };
            fetchSummary();
        }
    }, [activeTab]);

    // Expenses Pagination
    const [expensesPage, setExpensesPage] = useState(1);
    const [totalExpensesPages, setTotalExpensesPages] = useState(1);
    const [totalExpensesCount, setTotalExpensesCount] = useState(0);
    const [expensesPageSize, setExpensesPageSize] = useState(10);

    // Categories Pagination
    const [categoriesPage, setCategoriesPage] = useState(1);
    const [totalCategoriesPages, setTotalCategoriesPages] = useState(1);
    const [totalCategoriesCount, setTotalCategoriesCount] = useState(0);
    const [categoriesPageSize, setCategoriesPageSize] = useState(20);

    // Vendor Payments Pagination
    const [vendorPaymentsPage, setVendorPaymentsPage] = useState(1);
    const [totalVendorPaymentsPages, setTotalVendorPaymentsPages] = useState(1);
    const [totalVendorPaymentsCount, setTotalVendorPaymentsCount] = useState(0);
    const [vendorPaymentsPageSize, setVendorPaymentsPageSize] = useState(10);

    // Vendors Pagination
    const [vendorsPage, setVendorsPage] = useState(1);
    const [totalVendorsPages, setTotalVendorsPages] = useState(1);
    const [totalVendorsCount, setTotalVendorsCount] = useState(0);
    const [vendorsPageSize, setVendorsPageSize] = useState(10);

    // Filters (Expenses)
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');

    // Filters (Categories)
    const [categoriesSearchQuery, setCategoriesSearchQuery] = useState('');
    const [categoriesStatusFilter, setCategoriesStatusFilter] = useState('All');

    // Modals
    const [showExpenseModal, setShowExpenseModal] = useState(false);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [showVendorModal, setShowVendorModal] = useState(false);
    const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
    const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);
    const [categoryToDelete, setCategoryToDelete] = useState<{ id: string; name: string } | null>(null);
    const [isDeletingCategory, setIsDeletingCategory] = useState(false);

    useOverlayScrollLock(!!expenseToDelete);

    const { toast } = useToast();

    // Form States - Expense
    const [newExpAmount, setNewExpAmount] = useState('');
    const [newExpCategory, setNewExpCategory] = useState('');
    const [newExpDate, setNewExpDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [newExpDesc, setNewExpDesc] = useState('');
    const [newExpStatus, setNewExpStatus] = useState<'Pending' | 'Paid'>('Pending');
    const [newExpVendor, setNewExpVendor] = useState('');

    // Form States - Category
    const [newCatName, setNewCatName] = useState('');
    const [newCatDesc, setNewCatDesc] = useState('');
    const [newCatStatus, setNewCatStatus] = useState(true);

    // Form States - Vendor
    const [newVenName, setNewVenName] = useState('');
    const [newVenType, setNewVenType] = useState('expenses');
    const [newVenContactPerson, setNewVenContactPerson] = useState('');
    const [newVenPhone, setNewVenPhone] = useState('');
    const [newVenEmail, setNewVenEmail] = useState('');
    const [newVenAddress, setNewVenAddress] = useState('');
    const [newVenGst, setNewVenGst] = useState('');
    const [newVenServiceType, setNewVenServiceType] = useState('');
    const [newVenStatus, setNewVenStatus] = useState<boolean>(true);
    const [submittingVendor, setSubmittingVendor] = useState(false);
    const [venPhoneError, setVenPhoneError] = useState<string | null>(null);
    const [venGstError, setVenGstError] = useState<string | null>(null);

    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
    const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
    const [submittingExpense, setSubmittingExpense] = useState(false);
    const [submittingCategory, setSubmittingCategory] = useState(false);
    const [loadingMetadata, setLoadingMetadata] = useState(false);
    const [loadingExpenses, setLoadingExpenses] = useState(false);
    const [loadingPayments, setLoadingPayments] = useState(false);
    const [loadingDetail, setLoadingDetail] = useState(false);
    const [loadingCatDetail, setLoadingCatDetail] = useState(false);
    const [loadingPaymentDetail, setLoadingPaymentDetail] = useState(false);
    const [showViewVendorModal, setShowViewVendorModal] = useState(false);
    const [selectedVendor, setSelectedVendor] = useState<any>(null);
    const [loadingVendorDetail, setLoadingVendorDetail] = useState(false);
    const [editingVendor, setEditingVendor] = useState<any>(null);
    const [loadingEditVendor, setLoadingEditVendor] = useState(false);
    const [showViewCategoryModal, setShowViewCategoryModal] = useState(false);
    const [selectedViewCategory, setSelectedViewCategory] = useState<any>(null);

    const [showAllCategoriesModal, setShowAllCategoriesModal] = useState(false);
    const [allCategoriesSearch, setAllCategoriesSearch] = useState('');
    const [drawerCatPage, setDrawerCatPage] = useState(1);

    const [showAllVendorsModal, setShowAllVendorsModal] = useState(false);
    const [allVendorsSearch, setAllVendorsSearch] = useState('');
    const [drawerVenPage, setDrawerVenPage] = useState(1);

    const sortedCategories = useMemo(() => {
        if (!expensesSummary?.by_category) return [];
        return [...expensesSummary.by_category].sort((a, b) => (b.total_amount || 0) - (a.total_amount || 0));
    }, [expensesSummary?.by_category]);

    const topCategories = useMemo(() => sortedCategories.slice(0, 5), [sortedCategories]);

    const filteredAllCategories = useMemo(() => {
        if (!allCategoriesSearch.trim()) return sortedCategories;
        const q = allCategoriesSearch.toLowerCase().trim();
        return sortedCategories.filter((c) => c.name.toLowerCase().includes(q));
    }, [sortedCategories, allCategoriesSearch]);

    const catTotalPages = useMemo(() => {
        return Math.ceil(filteredAllCategories.length / 10) || 1;
    }, [filteredAllCategories]);

    const pagedCategories = useMemo(() => {
        const start = (drawerCatPage - 1) * 10;
        return filteredAllCategories.slice(start, start + 10);
    }, [filteredAllCategories, drawerCatPage]);

    const sortedVendors = useMemo(() => {
        if (!expensesSummary?.by_vendor) return [];
        return [...expensesSummary.by_vendor].sort((a, b) => (b.total_amount || 0) - (a.total_amount || 0));
    }, [expensesSummary?.by_vendor]);

    const topVendors = useMemo(() => sortedVendors.slice(0, 5), [sortedVendors]);

    const filteredAllVendors = useMemo(() => {
        if (!allVendorsSearch.trim()) return sortedVendors;
        const q = allVendorsSearch.toLowerCase().trim();
        return sortedVendors.filter((v) => v.name.toLowerCase().includes(q));
    }, [sortedVendors, allVendorsSearch]);

    const venTotalPages = useMemo(() => {
        return Math.ceil(filteredAllVendors.length / 10) || 1;
    }, [filteredAllVendors]);

    const pagedVendors = useMemo(() => {
        const start = (drawerVenPage - 1) * 10;
        return filteredAllVendors.slice(start, start + 10);
    }, [filteredAllVendors, drawerVenPage]);

    const mergeExpenseCategoriesWithQueue = useCallback(async (serverItems: any[]) => {
        if (!isOfflineScopeAuthenticated()) return serverItems;
        const queue = (await readScopeSyncQueue()).filter((q) => q.entity === 'expense_categories');
        const cachedAll = await readOfflineExpenseCategories();

        const pendingDeleteIds = new Set(
            queue.filter((q) => q.action === 'delete' && q.status !== 'failed').map((q) => String(q.localId))
        );
        const failedDeleteById = new Map(
            queue.filter((q) => q.action === 'delete' && q.status === 'failed').map((q) => [String(q.localId), q])
        );
        const updateByTargetId = new Map(
            queue.filter((q) => q.action === 'update').map((q) => [String(q.localId), q])
        );
        const pendingCreates = queue.filter((q) => q.action === 'create');

        const merged = serverItems
            .filter((item) => !pendingDeleteIds.has(String(item._localId ?? item.id)))
            .map((item) => {
                const itemId = String(item._localId ?? item.id);
                const failedDelete = failedDeleteById.get(itemId);
                const pendingUpdate = updateByTargetId.get(itemId);
                let next = { ...item };
                if (pendingUpdate) {
                    const p = pendingUpdate.payload || {};
                    next = {
                        ...next,
                        ...(p.name !== undefined ? { name: p.name } : {}),
                        ...(p.description !== undefined ? { description: p.description } : {}),
                        ...(p.is_active !== undefined ? { is_active: p.is_active } : {}),
                        _offlineSyncStatus: pendingUpdate.status === 'failed' ? 'failed' : 'pending',
                        _offlineSyncError: pendingUpdate.error,
                    };
                }
                if (failedDelete) {
                    next = {
                        ...next,
                        _offlineSyncStatus: 'failed',
                        _offlineSyncError: failedDelete.error || 'Delete synchronization failed',
                    };
                }
                return next;
            });

        const existingIds = new Set(merged.map((item) => String(item._localId ?? item.id)));
        for (const [failedId, failedDelete] of failedDeleteById.entries()) {
            if (existingIds.has(failedId)) continue;
            const cached = cachedAll.find((c) => String(c._localId ?? c.id) === failedId);
            if (cached) {
                merged.push({
                    ...cached,
                    _offlineSyncStatus: 'failed',
                    _offlineSyncError: failedDelete.error || 'Delete synchronization failed',
                });
                existingIds.add(failedId);
            }
        }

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
                name: p.name || '',
                description: p.description || '',
                is_active: p.is_active !== false,
                created_at: new Date(q.createdAt).toISOString(),
            };
            localPending.push({
                ...base,
                _offlineSyncStatus: q.status === 'failed' ? 'failed' : 'pending',
                _offlineSyncError: q.error,
            });
        }

        return [...localPending, ...merged];
    }, []);

    const mapRawExpenseCategoryToFrontend = useCallback((c: any): ExpenseCategory => {
        const rawId = c._localId ?? c.id;
        const isActive = c.is_active !== false;
        return {
            id: String(rawId).startsWith('CAT-') ? String(rawId) : `CAT-${rawId}`,
            name: c.name,
            description: c.description || '—',
            status: isActive ? 'Active' : 'Inactive',
            is_active: isActive,
            created_at: c.created_at,
            updated_at: c.updated_at,
            _offlineSyncStatus: c._offlineSyncStatus,
            _offlineSyncError: c._offlineSyncError,
        };
    }, []);

    const fetchCategoriesData = useCallback(async (targetPage?: number) => {
        if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
            setCategories([]);
            setTotalCategoriesPages(1);
            setTotalCategoriesCount(0);
            return;
        }

        const p = targetPage ?? categoriesPage;
        const loadOfflineCategories = async () => {
            if (!isOfflineScopeAuthenticated()) {
                setCategories([]);
                setTotalCategoriesPages(1);
                setTotalCategoriesCount(0);
                return;
            }
            const cached = await readOfflineExpenseCategories();
            const merged = await mergeExpenseCategoriesWithQueue(cached);
            let mapped = merged.map(mapRawExpenseCategoryToFrontend);

            const q = categoriesSearchQuery.trim().toLowerCase();
            if (q) {
                mapped = mapped.filter((cat) => cat.name.toLowerCase().includes(q));
            }
            if (categoriesStatusFilter !== 'All') {
                mapped = mapped.filter((cat) => cat.status === categoriesStatusFilter);
            }

            const totalCount = mapped.length;
            const pageSize = categoriesPageSize || 20;
            const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
            const safePage = Math.min(Math.max(1, p), totalPages);
            const start = (safePage - 1) * pageSize;

            setCategories(mapped.slice(start, start + pageSize));
            setCategoriesPage(safePage);
            setTotalCategoriesPages(totalPages);
            setTotalCategoriesCount(totalCount);
        };

        setLoadingMetadata(true);
        try {
            if (shouldUseOfflineExpenses()) {
                await loadOfflineCategories();
                return;
            }

            const params: Record<string, any> = { page: p };
            if (categoriesSearchQuery.trim()) params.q = categoriesSearchQuery.trim();
            if (categoriesStatusFilter !== 'All') params.status = categoriesStatusFilter;

            const catRes = await listExpenseCategoriesApi(params);
            if (catRes?.success && catRes?.data) {
                const data = catRes.data;
                const rawItems = Array.isArray(data) ? data : (data.items || []);
                const merged = await mergeExpenseCategoriesWithQueue(rawItems);

                const isCompleteUnfilteredPage =
                    !categoriesSearchQuery.trim() &&
                    categoriesStatusFilter === 'All' &&
                    p === 1 &&
                    (Array.isArray(data) || (data.total ?? rawItems.length) <= rawItems.length);
                if (isCompleteUnfilteredPage) {
                    await replaceOfflineExpenseCategories(merged as Record<string, unknown>[]).catch(() => undefined);
                } else if (merged.length > 0) {
                    await saveOfflineExpenseCategories(merged as Record<string, unknown>[]).catch(() => undefined);
                }

                const mapped = merged.map(mapRawExpenseCategoryToFrontend);
                setCategories(mapped);

                if (!Array.isArray(data)) {
                    setCategoriesPage(data.page || p);
                    setTotalCategoriesPages(data.pages ?? (data as any).total_pages ?? 1);
                    setTotalCategoriesCount(data.total ?? mapped.length);
                    setCategoriesPageSize(data.size ?? (data as any).page_size ?? (rawItems.length || 20));
                } else {
                    setCategoriesPage(1);
                    setTotalCategoriesPages(1);
                    setTotalCategoriesCount(mapped.length);
                    setCategoriesPageSize(mapped.length || 20);
                }
            } else if (isBrowserOffline() && isOfflineScopeAuthenticated()) {
                await loadOfflineCategories();
            } else {
                setCategories([]);
                setTotalCategoriesPages(1);
                setTotalCategoriesCount(0);
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await loadOfflineCategories();
            } else {
                console.error('Failed to load expense categories:', err);
                setCategories([]);
                setTotalCategoriesPages(1);
                setTotalCategoriesCount(0);
            }
        } finally {
            setLoadingMetadata(false);
        }
    }, [categoriesPage, categoriesPageSize, categoriesSearchQuery, categoriesStatusFilter, mergeExpenseCategoriesWithQueue, mapRawExpenseCategoryToFrontend]);

    const applyCachedDropdownCategories = useCallback((items: any[], isEditingExp?: Expense | null) => {
        setDropdownCategories(items);
        const mapped = items.map((c: any) => ({
            id: `CAT-${c.id}`,
            name: c.name,
            description: c.description || '—',
            status: c.is_active === false ? 'Inactive' as const : 'Active' as const
        }));
        setAllCategories(mapped);

        if (isEditingExp) {
            const catObj = items.find((c: any) => c.name === isEditingExp.category || (isEditingExp.category_id != null && Number(c.id) === Number(isEditingExp.category_id)));
            if (catObj) {
                setSelectedCategoryId(catObj.id);
            }
        } else if (items.length > 0) {
            setSelectedCategoryId(items[0].id);
        } else {
            setSelectedCategoryId('');
        }
    }, []);

    const fetchDropdownCategories = useCallback(async (isEditingExp?: Expense | null) => {
        if (shouldUseOfflineExpenses()) {
            const cached = await readOfflineExpenseCategories();
            if (cached.length > 0) {
                applyCachedDropdownCategories(cached, isEditingExp);
            }
            return;
        }
        try {
            const res = await listExpenseCategoriesApi({ page: 1, size: 100 });
            if (res?.success && res?.data) {
                const items = Array.isArray(res.data) ? res.data : (res.data?.items || []);
                await replaceOfflineExpenseCategories(items as Record<string, unknown>[]).catch(() => undefined);
                applyCachedDropdownCategories(items, isEditingExp);
            } else {
                setDropdownCategories([]);
                setSelectedCategoryId('');
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                const cached = await readOfflineExpenseCategories();
                if (cached.length > 0) {
                    applyCachedDropdownCategories(cached, isEditingExp);
                }
            } else {
                console.error("Failed to fetch dropdown categories:", err);
                setDropdownCategories([]);
                setSelectedCategoryId('');
            }
        }
    }, [applyCachedDropdownCategories]);

    const mergeExpensesWithQueue = useCallback(async (serverItems: any[]) => {
        if (!isOfflineScopeAuthenticated()) return serverItems;
        const queue = (await readScopeSyncQueue()).filter((q) => q.entity === 'expenses');
        const cachedAll = await readOfflineExpenses();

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
                const itemId = String(item._localId ?? item.id);
                const pendingUpdate = updateByTargetId.get(itemId);
                if (!pendingUpdate) return item;
                const p = pendingUpdate.payload || {};
                return {
                    ...item,
                    ...(p.amount !== undefined ? { amount: p.amount } : {}),
                    ...(p.category_id !== undefined ? { category_id: p.category_id } : {}),
                    ...(p.category_name !== undefined ? { category: { ...(item.category || {}), id: p.category_id ?? item.category_id, name: p.category_name } } : {}),
                    ...(p.vendor_id !== undefined ? { vendor_id: p.vendor_id } : {}),
                    ...(p.vendor_name !== undefined ? { vendor: p.vendor_name ? { ...(item.vendor || {}), id: p.vendor_id ?? item.vendor_id, name: p.vendor_name } : null } : {}),
                    ...(p.expense_date !== undefined ? { expense_date: p.expense_date } : {}),
                    ...(p.description !== undefined ? { description: p.description } : {}),
                    ...(p.status !== undefined ? { status: p.status } : {}),
                    _offlineSyncStatus: pendingUpdate.status === 'failed' ? 'failed' : 'pending',
                    _offlineSyncError: pendingUpdate.error,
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
                amount: p.amount ?? 0,
                category_id: p.category_id,
                category: p.category_name ? { id: p.category_id, name: p.category_name } : undefined,
                vendor_id: p.vendor_id ?? null,
                vendor: p.vendor_name ? { id: p.vendor_id, name: p.vendor_name } : undefined,
                expense_date: p.expense_date,
                description: p.description,
                status: p.status || 'Pending',
            };
            localPending.push({
                ...base,
                _offlineSyncStatus: q.status === 'failed' ? 'failed' : 'pending',
                _offlineSyncError: q.error,
            });
        }

        return [...localPending, ...merged];
    }, []);

    const mapRawExpenseToFrontend = useCallback((e: any): Expense => {
        const rawId = e._localId ?? e.id;
        return {
            id: String(rawId).startsWith('EXP-') ? String(rawId) : `EXP-${rawId}`,
            amount: Number(e.amount),
            category: e.category?.name || e.category_name || 'Other',
            category_id: e.category_id ?? e.category?.id,
            date: e.expense_date || e.date || '',
            description: e.description || '',
            status: (e.status === 'Paid' ? 'Paid' : e.status === 'Cancelled' ? 'Cancelled' : 'Pending') as 'Paid' | 'Pending' | 'Cancelled',
            vendor: e.vendor?.name || e.vendor_name || undefined,
            vendor_id: e.vendor_id ?? e.vendor?.id ?? null,
            _offlineSyncStatus: e._offlineSyncStatus,
            _offlineSyncError: e._offlineSyncError,
        };
    }, []);

    const fetchExpenses = useCallback(async (targetPage?: number) => {
        if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
            setExpenses([]);
            setTotalExpensesPages(1);
            setTotalExpensesCount(0);
            return;
        }

        const p = targetPage ?? expensesPage;
        const loadOfflineExpenses = async () => {
            if (!isOfflineScopeAuthenticated()) {
                setExpenses([]);
                setTotalExpensesPages(1);
                setTotalExpensesCount(0);
                return;
            }
            const cached = await readOfflineExpenses();
            const merged = await mergeExpensesWithQueue(cached);
            let mapped = merged.map(mapRawExpenseToFrontend);

            const q = searchQuery.trim().toLowerCase();
            if (q) {
                mapped = mapped.filter((exp) => exp.description.toLowerCase().includes(q));
            }
            if (categoryFilter !== 'All') {
                mapped = mapped.filter((exp) => exp.category === categoryFilter);
            }
            if (statusFilter !== 'All') {
                mapped = mapped.filter((exp) => exp.status === statusFilter);
            }
            mapped.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

            const totalCount = mapped.length;
            const pageSize = expensesPageSize || 10;
            const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
            const safePage = Math.min(Math.max(1, p), totalPages);
            const start = (safePage - 1) * pageSize;

            setExpenses(mapped.slice(start, start + pageSize));
            setExpensesPage(safePage);
            setTotalExpensesPages(totalPages);
            setTotalExpensesCount(totalCount);
        };

        setLoadingExpenses(true);
        try {
            if (shouldUseOfflineExpenses()) {
                await loadOfflineExpenses();
                return;
            }

            const params: Record<string, any> = {
                page: p,
                sort_by: 'created_at',
                sort_order: 'desc',
            };
            if (searchQuery.trim()) params.q = searchQuery.trim();
            if (categoryFilter !== 'All') params.category = categoryFilter;
            if (statusFilter !== 'All') params.status = statusFilter;

            const expRes = await listExpensesApi(params);
            if (expRes?.success && expRes?.data) {
                const data = expRes.data;
                const rawItems = Array.isArray(data) ? data : (data.items || []);
                const merged = await mergeExpensesWithQueue(rawItems);

                if (!searchQuery.trim() && categoryFilter === 'All' && statusFilter === 'All' && p === 1) {
                    await replaceOfflineExpenses(merged as Record<string, unknown>[]).catch(() => undefined);
                } else {
                    await saveOfflineExpenses(merged as Record<string, unknown>[]).catch(() => undefined);
                }

                const mapped = merged.map(mapRawExpenseToFrontend);
                setExpenses(mapped);

                if (!Array.isArray(data)) {
                    setExpensesPage(data.page || p);
                    setTotalExpensesPages(data.pages ?? (data as any).total_pages ?? 1);
                    setTotalExpensesCount(data.total ?? mapped.length);
                    setExpensesPageSize(data.size ?? (data as any).page_size ?? (rawItems.length || 10));
                } else {
                    setExpensesPage(1);
                    setTotalExpensesPages(1);
                    setTotalExpensesCount(mapped.length);
                    setExpensesPageSize(mapped.length || 10);
                }
            } else if (isBrowserOffline() && isOfflineScopeAuthenticated()) {
                await loadOfflineExpenses();
            } else {
                setExpenses([]);
                setTotalExpensesPages(1);
                setTotalExpensesCount(0);
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await loadOfflineExpenses();
            } else {
                console.error('Failed to load expenses:', err);
                setExpenses([]);
                setTotalExpensesPages(1);
                setTotalExpensesCount(0);
            }
        } finally {
            setLoadingExpenses(false);
        }
    }, [expensesPage, expensesPageSize, searchQuery, categoryFilter, statusFilter, mergeExpensesWithQueue, mapRawExpenseToFrontend]);

    useEffect(() => {
        if (activeTab === 'categories') {
            fetchCategoriesData();
        }
    }, [activeTab, fetchCategoriesData]);

    useEffect(() => {
        if (showExpenseModal) {
            fetchDropdownCategories(editingExpense);
        }
    }, [showExpenseModal, editingExpense, fetchDropdownCategories]);

    useEffect(() => {
        console.log("Selected category_id:", selectedCategoryId);
    }, [selectedCategoryId]);

    const fetchVendorPaymentsOnly = useCallback(async (targetPage?: number) => {
        setLoadingPayments(true);
        const p = targetPage ?? vendorPaymentsPage;
        try {
            const params: Record<string, any> = { page: p };
            const payRes = await listVendorPaymentsApi(params);
            if (payRes?.success && payRes?.data) {
                const data = payRes.data;
                const items = Array.isArray(data) ? data : (data.items || []);
                const mappedPayments = items.map((p: any) => {
                    const vendorObj = vendors.find((v: any) => v.dbId === p.vendor_id || Number(v.id.replace('VND-', '')) === p.vendor_id);
                    return {
                        id: `VPM-${p.id}`,
                        vendor: vendorObj ? vendorObj.name : `Vendor #${p.vendor_id}`,
                        amount: Number(p.amount),
                        date: p.payment_date?.split('T')[0] || p.payment_date || '—',
                        status: 'Paid'
                    };
                });
                setVendorPayments(mappedPayments);

                if (!Array.isArray(data)) {
                    setVendorPaymentsPage(data.page || p);
                    setTotalVendorPaymentsPages(data.pages ?? (data as any).total_pages ?? 1);
                    setTotalVendorPaymentsCount(data.total ?? 0);
                    setVendorPaymentsPageSize(data.size ?? (data as any).page_size ?? (items.length || 10));
                } else {
                    setVendorPaymentsPage(1);
                    setTotalVendorPaymentsPages(1);
                    setTotalVendorPaymentsCount(items.length);
                    setVendorPaymentsPageSize(items.length || 10);
                }
            } else {
                setVendorPayments([]);
                setTotalVendorPaymentsPages(1);
                setTotalVendorPaymentsCount(0);
            }
        } catch (err) {
            console.error('Failed to load vendor payments:', err);
            setVendorPayments([]);
            setTotalVendorPaymentsPages(1);
            setTotalVendorPaymentsCount(0);
        } finally {
            setLoadingPayments(false);
        }
    }, [vendorPaymentsPage, vendors]);

    useEffect(() => {
        if (activeTab === 'vendors' && vendorSubTab === 'payments') {
            fetchVendorPaymentsOnly();
        }
    }, [activeTab, vendorSubTab, vendorPaymentsPage, fetchVendorPaymentsOnly]);

    useEffect(() => {
        const fetchAllData = async () => {
            setLoadingExpenses(true);
            setLoadingPayments(true);
            try {
                if (shouldUseOfflineExpenses()) {
                    const [cachedCats, cachedVens] = await Promise.all([
                        readOfflineExpenseCategories(),
                        readOfflineExpenseVendors(),
                    ]);
                    applyCachedDropdownCategories(cachedCats);
                    if (cachedCats.length > 0) {
                        setNewExpCategory(cachedCats[0].name);
                    }
                    if (cachedVens.length > 0) {
                        setVendors(cachedVens.map((v: any) => ({
                            id: `VND-${v.id}`,
                            dbId: v.id,
                            name: v.name,
                            contact: v.email || v.phone || '—',
                            status: v.is_active === false ? 'Inactive' as const : 'Active' as const,
                            totalPaid: 0
                        })));
                    }
                    await fetchExpenses();
                    return;
                }

                const [catSettled, venSettled, paySettled] = await Promise.allSettled([
                    listExpenseCategoriesApi({ page: 1, size: 100 }),
                    listExpenseVendorsApi({ page: 1, size: 100 }),
                    listVendorPaymentsApi({ page: 1, size: 20 }),
                    fetchExpenses()
                ]);

                const allCatRes = catSettled.status === 'fulfilled' ? catSettled.value : null;
                const venRes = venSettled.status === 'fulfilled' ? venSettled.value : null;
                const payRes = paySettled.status === 'fulfilled' ? paySettled.value : null;

                if (allCatRes?.success && allCatRes?.data) {
                    const items = Array.isArray(allCatRes.data) ? allCatRes.data : (allCatRes.data?.items || []);
                    await replaceOfflineExpenseCategories(items as Record<string, unknown>[]).catch(() => undefined);
                    setDropdownCategories(items);
                    const mapped = items.map((c: any) => ({
                        id: `CAT-${c.id}`,
                        name: c.name,
                        description: c.description || '—',
                        status: c.is_active === false ? 'Inactive' as const : 'Active' as const
                    }));
                    setAllCategories(mapped);
                    if (mapped.length > 0) {
                        setNewExpCategory(mapped[0].name);
                    }
                } else if (isOfflineScopeAuthenticated()) {
                    const cachedCats = await readOfflineExpenseCategories();
                    applyCachedDropdownCategories(cachedCats);
                }

                let loadedVendors: any[] = [];
                if (venRes?.success && venRes?.data) {
                    const items = Array.isArray(venRes.data) ? venRes.data : (venRes.data?.items || []);
                    await replaceOfflineExpenseVendors(items as unknown as Record<string, unknown>[]).catch(() => undefined);
                    if (items.length > 0) {
                        loadedVendors = items.map((v: any) => ({
                            id: `VND-${v.id}`,
                            dbId: v.id,
                            name: v.name,
                            contact: v.email || v.phone || '—',
                            status: v.is_active === false ? 'Inactive' as const : 'Active' as const,
                            totalPaid: 0
                        }));
                    }
                } else if (isOfflineScopeAuthenticated()) {
                    const cachedVens = await readOfflineExpenseVendors();
                    if (cachedVens.length > 0) {
                        loadedVendors = cachedVens.map((v: any) => ({
                            id: `VND-${v.id}`,
                            dbId: v.id,
                            name: v.name,
                            contact: v.email || v.phone || '—',
                            status: v.is_active === false ? 'Inactive' as const : 'Active' as const,
                            totalPaid: 0
                        }));
                        setVendors(loadedVendors);
                    }
                }

                if (payRes?.success && payRes?.data) {
                    const items = Array.isArray(payRes.data) ? payRes.data : (payRes.data?.items || []);
                    const mappedPayments = items.map((p: any) => {
                        const vendorObj = loadedVendors.find((v: any) => v.dbId === p.vendor_id);
                        if (vendorObj) {
                            vendorObj.totalPaid += Number(p.amount);
                        }
                        return {
                            id: `VPM-${p.id}`,
                            vendor: vendorObj ? vendorObj.name : `Vendor #${p.vendor_id}`,
                            amount: Number(p.amount),
                            date: p.payment_date?.split('T')[0] || p.payment_date || '—',
                            status: 'Paid'
                        };
                    });
                    setVendorPayments(mappedPayments);

                    if (payRes.data && !Array.isArray(payRes.data)) {
                        setVendorPaymentsPage(payRes.data.page || 1);
                        setTotalVendorPaymentsPages(payRes.data.pages || 1);
                        setTotalVendorPaymentsCount(payRes.data.total || 0);
                    } else {
                        setTotalVendorPaymentsPages(1);
                        setTotalVendorPaymentsCount(items.length);
                    }
                }

                // Vendor payments resolution complete
            } catch (err) {
                console.error('Failed to load expense page data:', err);
            } finally {
                setLoadingExpenses(false);
                setLoadingPayments(false);
            }
        };
        fetchAllData();
    }, [fetchExpenses, applyCachedDropdownCategories]);

    const vendorsRef = useRef<Vendor[]>([]);
    vendorsRef.current = vendors;

    const mergeVendorsWithQueue = useCallback(async (serverItems: any[]) => {
        if (!isOfflineScopeAuthenticated()) return serverItems;
        const queue = (await readScopeSyncQueue()).filter((q) => q.entity === 'expense_vendors');
        const cachedAll = await readOfflineExpenseVendors();

        const pendingDeleteIds = new Set(
            queue.filter((q) => q.action === 'delete' && q.status !== 'failed').map((q) => String(q.localId))
        );
        const failedDeleteById = new Map(
            queue.filter((q) => q.action === 'delete' && q.status === 'failed').map((q) => [String(q.localId), q])
        );
        const updateByTargetId = new Map(
            queue.filter((q) => q.action === 'update').map((q) => [String(q.localId), q])
        );
        const pendingCreates = queue.filter((q) => q.action === 'create');

        const merged = serverItems
            .filter((item) => !pendingDeleteIds.has(String(item._localId ?? item.dbId ?? item.id)))
            .map((item) => {
                const itemId = String(item._localId ?? item.dbId ?? item.id);
                const failedDelete = failedDeleteById.get(itemId);
                const pendingUpdate = updateByTargetId.get(itemId);
                let next = { ...item };
                if (pendingUpdate) {
                    const p = pendingUpdate.payload || {};
                    next = {
                        ...next,
                        ...(p.name !== undefined ? { name: p.name } : {}),
                        ...(p.vendor_type !== undefined ? { vendor_type: p.vendor_type } : {}),
                        ...(p.contact_person !== undefined ? { contact_person: p.contact_person } : {}),
                        ...(p.phone !== undefined ? { phone: p.phone } : {}),
                        ...(p.email !== undefined ? { email: p.email } : {}),
                        ...(p.address !== undefined ? { address: p.address } : {}),
                        ...(p.gst_number !== undefined ? { gst_number: p.gst_number } : {}),
                        ...(p.service_type !== undefined ? { service_type: p.service_type } : {}),
                        ...(p.is_active !== undefined ? { is_active: p.is_active } : {}),
                        _offlineSyncStatus: pendingUpdate.status === 'failed' ? 'failed' : 'pending',
                        _offlineSyncError: pendingUpdate.error,
                    };
                }
                if (failedDelete) {
                    next = {
                        ...next,
                        _offlineSyncStatus: 'failed',
                        _offlineSyncError: failedDelete.error || 'Delete synchronization failed',
                    };
                }
                return next;
            });

        const existingIds = new Set(merged.map((item) => String(item._localId ?? item.dbId ?? item.id)));
        for (const [failedId, failedDelete] of failedDeleteById.entries()) {
            if (existingIds.has(failedId)) continue;
            const cached = cachedAll.find((c) => String(c._localId ?? c.dbId ?? c.id) === failedId);
            if (cached) {
                merged.push({
                    ...cached,
                    _offlineSyncStatus: 'failed',
                    _offlineSyncError: failedDelete.error || 'Delete synchronization failed',
                });
                existingIds.add(failedId);
            }
        }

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
                name: p.name || '',
                vendor_type: p.vendor_type || 'expenses',
                contact_person: p.contact_person || '',
                phone: p.phone || '',
                email: p.email || '',
                address: p.address || '',
                gst_number: p.gst_number || '',
                service_type: p.service_type || '',
                is_active: p.is_active !== false,
                totalPaid: 0,
                created_at: new Date(q.createdAt).toISOString(),
            };
            localPending.push({
                ...base,
                _offlineSyncStatus: q.status === 'failed' ? 'failed' : 'pending',
                _offlineSyncError: q.error,
            });
        }

        return [...localPending, ...merged];
    }, []);

    const mapRawVendorToFrontend = useCallback((v: any): Vendor => {
        const rawId = v._localId ?? v.dbId ?? v.id;
        const strId = String(rawId).startsWith('VND-') ? String(rawId) : `VND-${rawId}`;
        const existingInState = vendorsRef.current.find(
            (ev) => ev.id === strId || String(ev.dbId ?? '') === String(rawId)
        );
        const resolvedTotalPaid =
            typeof v.totalPaid === 'number' && v.totalPaid > 0
                ? v.totalPaid
                : (existingInState?.totalPaid ?? v.totalPaid ?? 0);
        const isActive = v.is_active !== false;
        return {
            id: strId,
            dbId: rawId,
            name: v.name || '',
            contact: v.email || v.phone || v.contact || '—',
            status: isActive ? 'Active' : 'Inactive',
            totalPaid: resolvedTotalPaid,
            vendor_type: v.vendor_type,
            contact_person: v.contact_person,
            phone: v.phone,
            email: v.email,
            address: v.address,
            gst_number: v.gst_number,
            service_type: v.service_type,
            is_active: isActive,
            created_at: v.created_at,
            updated_at: v.updated_at,
            _offlineSyncStatus: v._offlineSyncStatus,
            _offlineSyncError: v._offlineSyncError,
        };
    }, []);

    const fetchVendors = useCallback(async (targetPage?: number, typeFilter?: string) => {
        if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
            setVendors([]);
            setTotalVendorsPages(1);
            setTotalVendorsCount(0);
            return;
        }

        const p = targetPage ?? vendorsPage;
        const currentType = typeFilter ?? vendorTypeFilter;

        const loadOfflineVendors = async () => {
            if (!isOfflineScopeAuthenticated()) {
                setVendors([]);
                setTotalVendorsPages(1);
                setTotalVendorsCount(0);
                return;
            }
            const cachedVens = await readOfflineExpenseVendors();
            const merged = await mergeVendorsWithQueue(cachedVens);
            let mapped = merged.map(mapRawVendorToFrontend);

            if (currentType && currentType !== 'All') {
                mapped = mapped.filter(
                    (v) => String(v.vendor_type || '').toLowerCase() === currentType.toLowerCase()
                );
            }

            const totalCount = mapped.length;
            const pageSize = vendorsPageSize || 10;
            const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
            const safePage = Math.min(Math.max(1, p), totalPages);
            const start = (safePage - 1) * pageSize;

            setVendors(mapped.slice(start, start + pageSize));
            setVendorsPage(safePage);
            setTotalVendorsPages(totalPages);
            setTotalVendorsCount(totalCount);
        };

        if (shouldUseOfflineExpenses()) {
            await loadOfflineVendors();
            return;
        }

        try {
            const params: Record<string, any> = { page: p };
            if (currentType && currentType !== 'All') {
                params.vendor_type = currentType;
            }
            const venRes = await listExpenseVendorsApi(params);
            if (venRes?.success && venRes?.data) {
                const data = venRes.data;
                const rawItems = Array.isArray(data) ? data : (data.items || []);
                const merged = await mergeVendorsWithQueue(rawItems);
                const mapped = merged.map(mapRawVendorToFrontend);

                const isCompleteUnfilteredPage =
                    currentType === 'All' &&
                    p === 1 &&
                    (Array.isArray(data) || (data.total ?? rawItems.length) <= rawItems.length);
                const toCache = merged.map((raw, idx) => ({
                    ...raw,
                    ...(mapped[idx]?.totalPaid ? { totalPaid: mapped[idx].totalPaid } : {}),
                }));
                if (isCompleteUnfilteredPage) {
                    await replaceOfflineExpenseVendors(toCache as Record<string, unknown>[]).catch(() => undefined);
                } else if (toCache.length > 0) {
                    await saveOfflineExpenseVendors(toCache as Record<string, unknown>[]).catch(() => undefined);
                }

                setVendors(mapped);

                if (!Array.isArray(data)) {
                    setVendorsPage(data.page || p);
                    setTotalVendorsPages(data.pages ?? (data as any).total_pages ?? 1);
                    setTotalVendorsCount(data.total ?? mapped.length);
                    setVendorsPageSize(data.size ?? (data as any).page_size ?? (rawItems.length || 10));
                } else {
                    setVendorsPage(1);
                    setTotalVendorsPages(1);
                    setTotalVendorsCount(mapped.length);
                    setVendorsPageSize(mapped.length || 10);
                }
            } else if (isBrowserOffline() && isOfflineScopeAuthenticated()) {
                await loadOfflineVendors();
            } else {
                setVendors([]);
                setTotalVendorsPages(1);
                setTotalVendorsCount(0);
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await loadOfflineVendors();
            } else {
                console.error('Failed to fetch vendors:', err);
                setVendors([]);
                setTotalVendorsPages(1);
                setTotalVendorsCount(0);
            }
        }
    }, [vendorsPage, vendorsPageSize, vendorTypeFilter, mergeVendorsWithQueue, mapRawVendorToFrontend]);

    useEffect(() => {
        fetchVendors(vendorsPage, vendorTypeFilter);
    }, [vendorsPage, vendorTypeFilter, fetchVendors]);

    const handleManualRefresh = useCallback(async () => {
        setLoadingExpenses(true);
        setLoadingPayments(true);
        try {
            if (shouldUseOfflineExpenses()) {
                const [cachedCats, cachedVens] = await Promise.all([
                    readOfflineExpenseCategories(),
                    readOfflineExpenseVendors(),
                ]);
                applyCachedDropdownCategories(cachedCats);
                if (cachedVens.length > 0) {
                    setVendors(cachedVens.map((v: any) => ({
                        id: `VND-${v.id}`,
                        dbId: v.id,
                        name: v.name,
                        contact: v.email || v.phone || '—',
                        status: v.is_active === false ? 'Inactive' as const : 'Active' as const,
                        totalPaid: 0
                    })));
                }
                await fetchExpenses();
                return;
            }

            if (!isBrowserOffline() && hasApiAccessToken()) {
                await drainOfflineSyncQueue();
            }

            const [catSettled, venSettled, paySettled] = await Promise.allSettled([
                listExpenseCategoriesApi({ page: 1, size: 100 }),
                listExpenseVendorsApi({ page: 1, size: 100 }),
                listVendorPaymentsApi({ page: 1, size: 20 }),
                fetchExpenses()
            ]);

            const allCatRes = catSettled.status === 'fulfilled' ? catSettled.value : null;
            const venRes = venSettled.status === 'fulfilled' ? venSettled.value : null;
            const payRes = paySettled.status === 'fulfilled' ? paySettled.value : null;

            if (allCatRes?.success && allCatRes?.data) {
                const items = Array.isArray(allCatRes.data) ? allCatRes.data : (allCatRes.data?.items || []);
                void replaceOfflineExpenseCategories(items as Record<string, unknown>[]);
                setDropdownCategories(items);
                const mapped = items.map((c: any) => ({
                    id: `CAT-${c.id}`,
                    name: c.name,
                    description: c.description || '—',
                    status: c.is_active === false ? 'Inactive' as const : 'Active' as const
                }));
                setAllCategories(mapped);
                if (mapped.length > 0) {
                    setNewExpCategory(mapped[0].name);
                }
            }

            let loadedVendors: any[] = [];
            if (venRes?.success && venRes?.data) {
                const items = Array.isArray(venRes.data) ? venRes.data : (venRes.data?.items || []);
                void replaceOfflineExpenseVendors(items as unknown as Record<string, unknown>[]);
                if (items.length > 0) {
                    loadedVendors = items.map((v: any) => ({
                        id: `VND-${v.id}`,
                        dbId: v.id,
                        name: v.name,
                        contact: v.email || v.phone || '—',
                        status: v.is_active === false ? 'Inactive' as const : 'Active' as const,
                        totalPaid: 0
                    }));
                }
            }

            if (payRes?.success && payRes?.data) {
                const items = Array.isArray(payRes.data) ? payRes.data : (payRes.data?.items || []);
                const mappedPayments = items.map((p: any) => {
                    const vendorObj = loadedVendors.find((v: any) => v.dbId === p.vendor_id);
                    if (vendorObj) {
                        vendorObj.totalPaid += Number(p.amount);
                    }
                    return {
                        id: `VPM-${p.id}`,
                        vendor: vendorObj ? vendorObj.name : `Vendor #${p.vendor_id}`,
                        amount: Number(p.amount),
                        date: p.payment_date?.split('T')[0] || p.payment_date || '—',
                        status: 'Paid'
                    };
                });
                setVendorPayments(mappedPayments);

                if (payRes.data && !Array.isArray(payRes.data)) {
                    setVendorPaymentsPage(payRes.data.page || 1);
                    setTotalVendorPaymentsPages(payRes.data.pages || 1);
                    setTotalVendorPaymentsCount(payRes.data.total || 0);
                } else {
                    setTotalVendorPaymentsPages(1);
                    setTotalVendorPaymentsCount(items.length);
                }
            }

            fetchVendors(vendorsPage);
        } catch (err) {
            console.error('Failed to manually refresh data:', err);
        } finally {
            setLoadingExpenses(false);
            setLoadingPayments(false);
        }
    }, [fetchExpenses, fetchVendors, vendorsPage]);


    // Vendor Payments States
    const [vendorPayments, setVendorPayments] = useState<any[]>([]);
    const [selectedPayment, setSelectedPayment] = useState<any | null>(null);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [editingPayment, setEditingPayment] = useState<any | null>(null);

    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentVendor, setPaymentVendor] = useState('');

    const vendorFilteredExpenses = useMemo(() => {
        if (!paymentVendor) return [];
        return expenses.filter(exp => exp.vendor === paymentVendor);
    }, [paymentVendor, expenses]);
    const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [paymentMethod, setPaymentMethod] = useState('Cash');
    const [paymentExpenseId, setPaymentExpenseId] = useState<string | number>('');
    const [submittingPayment, setSubmittingPayment] = useState(false);

    useEffect(() => {
        if (activeTab === 'history') {
            void fetchExpenses();
        }
    }, [activeTab, fetchExpenses]);

    useEffect(() => {
        let wasOffline = isBrowserOffline();
        const unsubNet = subscribeNetworkStatus((status) => {
            if (status === 'offline') {
                wasOffline = true;
            } else if (status === 'online' && wasOffline) {
                wasOffline = false;
                void fetchExpenses();
                void fetchDropdownCategories();
                if (activeTab === 'categories') {
                    void fetchCategoriesData();
                }
                if (activeTab === 'vendors' && vendorSubTab === 'vendors') {
                    void fetchVendors();
                }
            }
        });
        const unsubSync = subscribeOfflineSyncResult((event) => {
            if (event.entity === 'expenses') {
                void fetchExpenses();
            } else if (event.entity === 'expense_categories') {
                void fetchDropdownCategories();
                void fetchCategoriesData();
                void fetchExpenses();
            } else if (event.entity === 'expense_vendors') {
                void fetchVendors();
                void fetchExpenses();
            }
        });
        return () => {
            unsubNet();
            unsubSync();
        };
    }, [activeTab, vendorSubTab, fetchExpenses, fetchDropdownCategories, fetchCategoriesData, fetchVendors]);

    const filteredExpenses = useMemo(() => {
        return expenses.filter(exp => {
            if (searchQuery && !exp.description.toLowerCase().includes(searchQuery.toLowerCase())) return false;
            if (categoryFilter !== 'All' && exp.category !== categoryFilter) return false;
            if (statusFilter !== 'All' && exp.status !== statusFilter) return false;
            return true;
        }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [expenses, searchQuery, categoryFilter, statusFilter]);

    const filteredCategories = useMemo(() => {
        return categories.filter(cat => {
            if (categoriesSearchQuery && !cat.name.toLowerCase().includes(categoriesSearchQuery.toLowerCase())) return false;
            if (categoriesStatusFilter !== 'All' && cat.status !== categoriesStatusFilter) return false;
            return true;
        });
    }, [categories, categoriesSearchQuery, categoriesStatusFilter]);

    const handleRecordExpense = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newExpAmount || Number(newExpAmount) <= 0) {
            toast.error('Valid amount is required');
            return;
        }
        if (!newExpDesc) {
            toast.error('Description is required');
            return;
        }

        if (editingExpense) {
            if (!selectedCategoryId) {
                toast.error('Expense category is required. Please select a valid category.');
                return;
            }
            const categoryId = Number(selectedCategoryId);
            const catObj = dropdownCategories.find(c => Number(c.id) === categoryId) || allCategories.find(c => Number(String(c.id).replace('CAT-', '')) === categoryId);
            const resolvedCategoryName = catObj?.name || editingExpense.category || newExpCategory || 'Other';

            const venObj = newExpVendor ? vendors.find(v => v.name === newExpVendor) : null;
            const vendorId = venObj ? Number(venObj.id.replace('VND-', '')) : null;

            const payload = {
                category_id: categoryId,
                vendor_id: vendorId,
                amount: Number(newExpAmount),
                description: newExpDesc,
                expense_date: newExpDate,
                status: newExpStatus
            };

            const dbId = editingExpense.id.replace('EXP-', '');
            const saveOfflineUpdate = async () => {
                if (!isOfflineScopeAuthenticated()) {
                    toast.error('Offline session not authenticated.');
                    return;
                }
                const localRaw = {
                    id: dbId,
                    ...(isTempExpenseId(dbId) ? { _localId: dbId } : {}),
                    ...payload,
                    category: { id: categoryId, name: resolvedCategoryName },
                    vendor: newExpVendor ? { id: vendorId, name: newExpVendor } : null,
                    _offlineSyncStatus: 'pending' as const,
                };
                await saveOfflineExpenses([localRaw]);
                await enqueueOfflineMutation({
                    entity: 'expenses',
                    action: 'update',
                    apiKind: 'updateExpense',
                    localId: dbId,
                    payload: {
                        ...payload,
                        category_name: resolvedCategoryName,
                        vendor_name: newExpVendor || '',
                    },
                });
                const updatedUi: Expense = {
                    ...editingExpense,
                    amount: Number(newExpAmount),
                    category: resolvedCategoryName,
                    category_id: categoryId,
                    date: newExpDate,
                    description: newExpDesc,
                    status: newExpStatus,
                    vendor: newExpVendor || undefined,
                    vendor_id: vendorId,
                    _offlineSyncStatus: 'pending',
                    _offlineSyncError: undefined,
                };
                setExpenses(prev => prev.map(item => item.id === editingExpense.id ? updatedUi : item));
                toast.success('Expense updated offline and queued for sync');
                setShowExpenseModal(false);
                setEditingExpense(null);
                setNewExpAmount('');
                setNewExpDesc('');
                setNewExpVendor('');
                setSelectedCategoryId('');
            };

            setSubmittingExpense(true);
            try {
                if (shouldUseOfflineExpenses() || isTempExpenseId(dbId)) {
                    await saveOfflineUpdate();
                    return;
                }
                const res = await updateExpenseApi(dbId, payload);

                if (res?.success && res?.data) {
                    const updatedItem = res.data;
                    void saveOfflineExpenses([updatedItem as unknown as Record<string, unknown>]);
                    const exp: Expense = {
                        id: `EXP-${updatedItem.id}`,
                        amount: Number(updatedItem.amount),
                        category: updatedItem.category?.name || resolvedCategoryName,
                        category_id: updatedItem.category_id ?? categoryId,
                        date: updatedItem.expense_date,
                        description: updatedItem.description,
                        status: updatedItem.status as 'Pending' | 'Paid' | 'Cancelled',
                        vendor: updatedItem.vendor?.name || newExpVendor || undefined,
                        vendor_id: updatedItem.vendor_id ?? vendorId,
                    };
                    setExpenses(prev => prev.map(e => e.id === editingExpense.id ? exp : e));
                    toast.success('Expense updated successfully');

                    setShowExpenseModal(false);
                    setEditingExpense(null);
                    setNewExpAmount('');
                    setNewExpDesc('');
                    setNewExpVendor('');
                    setSelectedCategoryId('');
                } else {
                    toast.error('Failed to update expense. Please try again.');
                }
            } catch (err) {
                if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                    await saveOfflineUpdate();
                } else {
                    console.error('Failed to update expense:', err);
                    showApiError(err);
                }
            } finally {
                setSubmittingExpense(false);
            }
        } else {
            if (!selectedCategoryId) {
                toast.error('Expense category is required. Please select a valid category.');
                return;
            }
            const categoryId = Number(selectedCategoryId);
            const catObj = dropdownCategories.find(c => Number(c.id) === categoryId) || allCategories.find(c => Number(String(c.id).replace('CAT-', '')) === categoryId);
            const resolvedCategoryName = catObj?.name || newExpCategory || 'Other';

            const venObj = newExpVendor ? vendors.find(v => v.name === newExpVendor) : null;
            const vendorId = venObj ? Number(venObj.id.replace('VND-', '')) : null;

            const payload = {
                category_id: categoryId,
                vendor_id: vendorId,
                amount: Number(newExpAmount),
                description: newExpDesc,
                expense_date: newExpDate,
                status: newExpStatus
            };

            const saveOfflineCreate = async () => {
                if (!isOfflineScopeAuthenticated()) {
                    toast.error('Offline session not authenticated.');
                    return;
                }
                const localId = createTempExpenseId();
                const localRaw = {
                    id: localId,
                    _localId: localId,
                    ...payload,
                    category: { id: categoryId, name: resolvedCategoryName },
                    vendor: newExpVendor ? { id: vendorId, name: newExpVendor } : null,
                    created_at: new Date().toISOString(),
                    _offlineSyncStatus: 'pending' as const,
                };
                await saveOfflineExpenses([localRaw]);
                await enqueueOfflineMutation({
                    entity: 'expenses',
                    action: 'create',
                    apiKind: 'createExpense',
                    localId,
                    payload: {
                        ...payload,
                        category_name: resolvedCategoryName,
                        vendor_name: newExpVendor || '',
                    },
                });
                const createdUi: Expense = {
                    id: `EXP-${localId}`,
                    amount: Number(newExpAmount),
                    category: resolvedCategoryName,
                    category_id: categoryId,
                    date: newExpDate,
                    description: newExpDesc,
                    status: newExpStatus,
                    vendor: newExpVendor || undefined,
                    vendor_id: vendorId,
                    _offlineSyncStatus: 'pending',
                };
                setExpenses(prev => [createdUi, ...prev]);
                setTotalExpensesCount(c => c + 1);
                setSearchQuery('');
                setCategoryFilter('All');
                setStatusFilter('All');
                toast.success('Expense saved offline and queued for sync');
                setShowExpenseModal(false);
                setEditingExpense(null);
                setNewExpAmount('');
                setNewExpDesc('');
                setNewExpVendor('');
                setSelectedCategoryId('');
            };

            setSubmittingExpense(true);
            try {
                if (shouldUseOfflineExpenses()) {
                    await saveOfflineCreate();
                    return;
                }
                const res = await createExpenseApi(payload);

                if (res?.success && res?.data) {
                    await fetchExpenses();
                    setSearchQuery('');
                    setCategoryFilter('All');
                    setStatusFilter('All');

                    const createdItem = res.data;
                    if (createdItem.status === 'Paid' && createdItem.vendor?.name) {
                        const vendorName = createdItem.vendor.name;
                        setVendors(prev => prev.map(v => v.name === vendorName ? { ...v, totalPaid: v.totalPaid + Number(createdItem.amount) } : v));
                    }
                    toast.success('Expense recorded successfully');

                    setShowExpenseModal(false);
                    setEditingExpense(null);
                    setNewExpAmount('');
                    setNewExpDesc('');
                    setNewExpVendor('');
                    setSelectedCategoryId('');
                } else {
                    toast.error('Failed to record expense. Please try again.');
                }
            } catch (err) {
                if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                    await saveOfflineCreate();
                } else {
                    console.error('Failed to create expense:', err);
                    showApiError(err);
                }
            } finally {
                setSubmittingExpense(false);
            }
        }
    };

    const handleCloseExpenseModal = () => {
        setShowExpenseModal(false);
        setEditingExpense(null);
        setNewExpAmount('');
        setNewExpDesc('');
        setNewExpVendor('');
        setSelectedCategoryId('');
    };

    const handleViewExpenseDetail = async (exp: Expense) => {
        setSelectedExpense(exp);
        const dbId = exp.id.replace('EXP-', '');
        if (shouldUseOfflineExpenses() || isTempExpenseId(dbId)) {
            return;
        }
        setLoadingDetail(true);
        try {
            const res = await getExpenseByIdApi(dbId);
            if (res?.success && res?.data) {
                const e = res.data;
                setSelectedExpense({
                    id: `EXP-${e.id}`,
                    amount: Number(e.amount),
                    category: e.category?.name || 'Other',
                    category_id: e.category_id ?? e.category?.id,
                    date: e.expense_date,
                    description: e.description,
                    status: (e.status === 'Paid' ? 'Paid' : e.status === 'Cancelled' ? 'Cancelled' : 'Pending') as 'Paid' | 'Pending' | 'Cancelled',
                    vendor: e.vendor?.name || undefined,
                    vendor_id: e.vendor_id ?? e.vendor?.id ?? null,
                    _offlineSyncStatus: exp._offlineSyncStatus,
                    _offlineSyncError: exp._offlineSyncError,
                });
            }
        } catch (err) {
            if (!isOfflineOrNetworkFailure(err)) {
                console.error('Failed to load expense details:', err);
                showApiError(err);
            }
        } finally {
            setLoadingDetail(false);
        }
    };

    const handleStartEditExpense = (exp: Expense) => {
        setEditingExpense(exp);
        setNewExpAmount(String(exp.amount));
        setNewExpCategory(exp.category);
        setNewExpDate(exp.date);
        setNewExpDesc(exp.description);
        setNewExpStatus(exp.status as 'Pending' | 'Paid');
        setNewExpVendor(exp.vendor || '');
        const catObj = dropdownCategories.find(c => c.name === exp.category) || allCategories.find(c => c.name === exp.category);
        if (catObj) {
            const dbId = catObj.id.toString().startsWith('CAT-') ? Number(catObj.id.replace('CAT-', '')) : catObj.id;
            setSelectedCategoryId(dbId);
        } else {
            setSelectedCategoryId('');
        }
        setShowExpenseModal(true);
    };

    const handleVoidExpense = (id: string) => {
        setExpenses(prev => prev.map(e => e.id === id ? { ...e, status: 'Cancelled' as const } : e));
        toast.success('Expense voided successfully');
    };

    const handleDeleteExpense = async (id: string) => {
        const dbId = id.replace('EXP-', '');
        const deleteOffline = async () => {
            if (!isOfflineScopeAuthenticated()) {
                toast.error('Offline session not authenticated.');
                return;
            }
            setExpenses(prev => prev.filter(e => e.id !== id));
            setTotalExpensesCount(c => Math.max(0, c - 1));
            await deleteOfflineExpense(dbId);
            await enqueueOfflineMutation({
                entity: 'expenses',
                action: 'delete',
                apiKind: 'deleteExpense',
                localId: dbId,
            });
            toast.success(isTempExpenseId(dbId) ? 'Unsynced expense removed' : 'Expense deleted offline and queued for sync');
        };

        try {
            if (shouldUseOfflineExpenses() || isTempExpenseId(dbId)) {
                await deleteOffline();
                return;
            }
            const res = await deleteExpenseApi(dbId);
            if (res?.success) {
                setExpenses(prev => prev.filter(e => e.id !== id));
                void deleteOfflineExpense(dbId);
                toast.success('Expense deleted successfully');
            } else {
                toast.error('Failed to delete expense. Please try again.');
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await deleteOffline();
            } else {
                console.error('Failed to delete expense:', err);
                showApiError(err);
            }
        }
    };

    const handleAddCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCatName) return;

        if (editingCategory) {
            const dbId = editingCategory.id.replace('CAT-', '');
            const payload = {
                name: newCatName,
                description: newCatDesc,
                is_active: newCatStatus
            };

            const saveOfflineCategoryUpdate = async () => {
                if (!isOfflineScopeAuthenticated()) {
                    toast.error('Offline session not authenticated.');
                    return;
                }
                const localRaw = {
                    id: dbId,
                    ...(isTempExpenseCategoryId(dbId) ? { _localId: dbId } : {}),
                    ...payload,
                    updated_at: new Date().toISOString(),
                    _offlineSyncStatus: 'pending' as const,
                };
                await saveOfflineExpenseCategories([localRaw]);
                await enqueueOfflineMutation({
                    entity: 'expense_categories',
                    action: 'update',
                    apiKind: 'updateExpenseCategory',
                    localId: dbId,
                    payload,
                });
                const catObj: ExpenseCategory = {
                    ...editingCategory,
                    name: newCatName,
                    description: newCatDesc || '—',
                    status: newCatStatus ? 'Active' : 'Inactive',
                    is_active: newCatStatus,
                    _offlineSyncStatus: 'pending',
                    _offlineSyncError: undefined,
                };
                setCategories(prev => prev.map(c => c.id === editingCategory.id ? catObj : c));
                setAllCategories(prev => prev.map(c => c.id === editingCategory.id ? catObj : c));
                setDropdownCategories(prev => prev.map(c => String(c.id) === String(dbId) ? { ...c, ...payload } : c));
                toast.success('Category updated offline and queued for sync');
                setShowCategoryModal(false);
                setEditingCategory(null);
                setNewCatName('');
                setNewCatDesc('');
            };

            setSubmittingCategory(true);
            try {
                if (shouldUseOfflineExpenses() || isTempExpenseCategoryId(dbId)) {
                    await saveOfflineCategoryUpdate();
                    return;
                }
                const res = await updateExpenseCategoryApi(dbId, payload);

                if (res?.success && res?.data) {
                    const updatedItem = res.data;
                    await saveOfflineExpenseCategories([updatedItem as unknown as Record<string, unknown>]).catch(() => undefined);
                    const catObj: ExpenseCategory = {
                        id: `CAT-${updatedItem.id}`,
                        name: updatedItem.name,
                        description: updatedItem.description || '—',
                        status: (updatedItem as any).is_active === false ? 'Inactive' : 'Active',
                        is_active: (updatedItem as any).is_active !== false,
                        created_at: updatedItem.created_at,
                        updated_at: updatedItem.updated_at,
                    };

                    setCategories(prev => prev.map(c => c.id === editingCategory.id ? catObj : c));
                    setAllCategories(prev => prev.map(c => c.id === editingCategory.id ? catObj : c));
                    setDropdownCategories(prev => prev.map(c => String(c.id) === String(updatedItem.id) ? updatedItem : c));
                    toast.success('Category updated successfully');

                    setShowCategoryModal(false);
                    setEditingCategory(null);
                    setNewCatName('');
                    setNewCatDesc('');
                } else {
                    toast.error('Failed to update category. Please try again.');
                }
            } catch (err) {
                if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                    await saveOfflineCategoryUpdate();
                } else {
                    console.error('Failed to update category:', err);
                    showApiError(err);
                }
            } finally {
                setSubmittingCategory(false);
            }
        } else {
            const payload = {
                name: newCatName,
                description: newCatDesc,
                is_active: true,
            };

            const saveOfflineCategoryCreate = async () => {
                if (!isOfflineScopeAuthenticated()) {
                    toast.error('Offline session not authenticated.');
                    return;
                }
                const localId = createTempExpenseCategoryId();
                const nowIso = new Date().toISOString();
                const localRaw = {
                    id: localId,
                    _localId: localId,
                    ...payload,
                    created_at: nowIso,
                    updated_at: nowIso,
                    _offlineSyncStatus: 'pending' as const,
                };
                await saveOfflineExpenseCategories([localRaw]);
                await enqueueOfflineMutation({
                    entity: 'expense_categories',
                    action: 'create',
                    apiKind: 'createExpenseCategory',
                    localId,
                    payload,
                });
                const catObj: ExpenseCategory = {
                    id: `CAT-${localId}`,
                    name: newCatName,
                    description: newCatDesc || '—',
                    status: 'Active',
                    is_active: true,
                    created_at: nowIso,
                    updated_at: nowIso,
                    _offlineSyncStatus: 'pending',
                };
                setCategories(prev => [catObj, ...prev]);
                setAllCategories(prev => [catObj, ...prev]);
                setDropdownCategories(prev => [localRaw, ...prev]);
                setTotalCategoriesCount(c => c + 1);
                if (allCategories.length === 0) {
                    setNewExpCategory(newCatName);
                }
                toast.success('Category saved offline and queued for sync');
                setShowCategoryModal(false);
                setEditingCategory(null);
                setNewCatName('');
                setNewCatDesc('');
            };

            setSubmittingCategory(true);
            try {
                if (shouldUseOfflineExpenses()) {
                    await saveOfflineCategoryCreate();
                    return;
                }
                const res = await createExpenseCategoryApi(payload);

                if (res?.success && res?.data) {
                    const createdItem = res.data;
                    await saveOfflineExpenseCategories([createdItem as unknown as Record<string, unknown>]).catch(() => undefined);
                    const catObj: ExpenseCategory = {
                        id: `CAT-${createdItem.id}`,
                        name: createdItem.name,
                        description: createdItem.description || '—',
                        status: (createdItem as any).is_active === false ? 'Inactive' : 'Active',
                        is_active: (createdItem as any).is_active !== false,
                        created_at: createdItem.created_at,
                        updated_at: createdItem.updated_at,
                    };

                    setAllCategories(prev => [catObj, ...prev]);
                    setDropdownCategories(prev => [createdItem, ...prev]);
                    if (allCategories.length === 0) {
                        setNewExpCategory(createdItem.name);
                    }

                    toast.success('Category created successfully');

                    if (categoriesPage === 1) {
                        fetchCategoriesData(1);
                    } else {
                        setCategoriesPage(1);
                    }

                    setShowCategoryModal(false);
                    setEditingCategory(null);
                    setNewCatName('');
                    setNewCatDesc('');
                } else {
                    toast.error('Failed to create expense category. Please try again.');
                }
            } catch (err) {
                if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                    await saveOfflineCategoryCreate();
                } else {
                    console.error('Failed to create expense category:', err);
                    showApiError(err);
                }
            } finally {
                setSubmittingCategory(false);
            }
        }
    };

    const handleCloseCategoryModal = () => {
        setShowCategoryModal(false);
        setEditingCategory(null);
        setNewCatName('');
        setNewCatDesc('');
        setNewCatStatus(true);
    };

    const handleViewCategory = async (cat: ExpenseCategory) => {
        const normalizedCat = {
            ...cat,
            is_active: cat.is_active ?? (cat.status !== 'Inactive'),
        };
        setSelectedViewCategory(normalizedCat);
        setShowViewCategoryModal(true);
        const dbId = cat.id.replace('CAT-', '');
        if (shouldUseOfflineExpenses() || isTempExpenseCategoryId(dbId)) {
            return;
        }
        setLoadingCatDetail(true);
        try {
            const res = await getExpenseCategoryByIdApi(dbId);
            if (res?.success && res?.data) {
                setSelectedViewCategory({
                    ...normalizedCat,
                    ...res.data,
                    _offlineSyncStatus: cat._offlineSyncStatus,
                    _offlineSyncError: cat._offlineSyncError,
                });
            }
        } catch (err) {
            if (!isOfflineOrNetworkFailure(err)) {
                console.error('Failed to load full category details:', err);
                showApiError(err);
            }
        } finally {
            setLoadingCatDetail(false);
        }
    };

    const handleStartEditCategory = async (cat: ExpenseCategory) => {
        setEditingCategory(cat);
        setNewCatName(cat.name);
        setNewCatDesc(cat.description === '—' ? '' : cat.description);
        setNewCatStatus(cat.is_active ?? (cat.status !== 'Inactive'));
        setShowCategoryModal(true);
        const dbId = cat.id.replace('CAT-', '');
        if (shouldUseOfflineExpenses() || isTempExpenseCategoryId(dbId)) {
            return;
        }
        setLoadingCatDetail(true);
        try {
            const res = await getExpenseCategoryByIdApi(dbId);
            if (res?.success && res?.data) {
                setNewCatName(res.data.name);
                setNewCatDesc(res.data.description || '');
                if (res.data.is_active !== undefined) {
                    setNewCatStatus(res.data.is_active);
                }
            }
        } catch (err) {
            if (!isOfflineOrNetworkFailure(err)) {
                console.error('Failed to load category detail:', err);
                showApiError(err);
            }
        } finally {
            setLoadingCatDetail(false);
        }
    };

    const handleToggleCategoryStatus = (id: string) => {
        setCategories(prev => prev.map(c => {
            if (c.id === id) {
                const newStatus = c.status === 'Inactive' ? 'Active' : 'Inactive';
                toast.success(`Category marked as ${newStatus}`);
                return { ...c, status: newStatus };
            }
            return c;
        }));
        setAllCategories(prev => prev.map(c => {
            if (c.id === id) {
                const newStatus = c.status === 'Inactive' ? 'Active' : 'Inactive';
                return { ...c, status: newStatus };
            }
            return c;
        }));
    };

    const handleDeleteCategory = async (id: string) => {
        const dbId = id.replace('CAT-', '');
        const deleteOfflineCategory = async () => {
            if (!isOfflineScopeAuthenticated()) {
                toast.error('Offline session not authenticated.');
                return;
            }
            const targetCat = categories.find(c => c.id === id) || allCategories.find(c => c.id === id);
            const targetName = targetCat?.name || '';

            const [cachedExpenses, expensesMeta, scopeQueue] = await Promise.all([
                readOfflineExpenses(),
                getOfflineMetadata('expenses'),
                readScopeSyncQueue(),
            ]);

            const deletedExpenseIds = new Set(
                scopeQueue
                    .filter((q) => q.entity === 'expenses' && q.action === 'delete')
                    .map((q) => String(q.localId))
            );
            const pendingExpenseCreates = scopeQueue.filter(
                (q) => q.entity === 'expenses' && q.action === 'create'
            );

            const isReferencedInExpense = (exp: any) => {
                if (exp.category_id != null && String(exp.category_id) === String(dbId)) return true;
                if (exp.category?.id != null && String(exp.category.id) === String(dbId)) return true;
                if (exp.category_id == null && exp.category?.id == null && targetName && exp.category?.name === targetName) return true;
                return false;
            };

            const referencedByCached = cachedExpenses
                .filter((exp) => !deletedExpenseIds.has(String(exp._localId ?? exp.id)))
                .some(isReferencedInExpense);

            const referencedByQueuedCreate = pendingExpenseCreates.some((q) => {
                if (String(q.payload?.category_id ?? '') === String(dbId)) return true;
                if (q.payload?.category_id == null && targetName && q.payload?.category_name === targetName) return true;
                return false;
            });

            if (referencedByCached || referencedByQueuedCreate) {
                toast.error('Cannot delete category offline because it is referenced by existing expenses.');
                return;
            }

            if (!isTempExpenseCategoryId(dbId)) {
                const isCacheComplete =
                    Boolean(expensesMeta) &&
                    (totalExpensesCount === 0 || cachedExpenses.length >= totalExpensesCount);
                if (!isCacheComplete) {
                    toast.error('Cannot verify category dependencies offline because the full expense cache is unavailable. Connect to the internet to delete this category.');
                    return;
                }
            }

            setCategories(prev => prev.filter(c => c.id !== id));
            setAllCategories(prev => prev.filter(c => c.id !== id));
            setDropdownCategories(prev => prev.filter(c => String(c.id) !== String(dbId)));
            setTotalCategoriesCount(c => Math.max(0, c - 1));

            if (isTempExpenseCategoryId(dbId)) {
                await deleteOfflineExpenseCategory(dbId);
                await enqueueOfflineMutation({
                    entity: 'expense_categories',
                    action: 'delete',
                    apiKind: 'deleteExpenseCategory',
                    localId: dbId,
                });
                toast.success('Unsynced category removed');
            } else {
                await enqueueOfflineMutation({
                    entity: 'expense_categories',
                    action: 'delete',
                    apiKind: 'deleteExpenseCategory',
                    localId: dbId,
                });
                toast.success('Category deletion queued for sync');
            }
        };

        try {
            if (shouldUseOfflineExpenses() || isTempExpenseCategoryId(dbId)) {
                await deleteOfflineCategory();
                return;
            }
            const res = await deleteExpenseCategoryApi(dbId);
            if (res?.success) {
                setCategories(prev => prev.filter(c => c.id !== id));
                setAllCategories(prev => prev.filter(c => c.id !== id));
                setDropdownCategories(prev => prev.filter(c => String(c.id) !== String(dbId)));
                void deleteOfflineExpenseCategory(dbId);
                toast.success('Category deleted successfully');
            } else {
                toast.error('Failed to delete category. Please try again.');
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await deleteOfflineCategory();
            } else {
                console.error('Failed to delete category:', err);
                showApiError(err);
            }
        }
    };

    const handleConfirmDeleteCategory = async () => {
        if (!categoryToDelete) return;
        setIsDeletingCategory(true);
        try {
            await handleDeleteCategory(categoryToDelete.id);
        } finally {
            setIsDeletingCategory(false);
            setCategoryToDelete(null);
        }
    };

    const handleViewVendor = async (vendor: any) => {
        const normalizedVendor = {
            ...vendor,
            is_active: vendor.is_active ?? (vendor.status !== 'Inactive'),
        };
        setSelectedVendor(normalizedVendor);
        setShowViewVendorModal(true);
        const dbId = String(vendor.dbId ?? String(vendor.id).replace('VND-', ''));
        if (shouldUseOfflineExpenses() || isTempVendorId(dbId)) {
            return;
        }
        setLoadingVendorDetail(true);
        try {
            const res = await getVendorByIdApi(dbId);
            if (res?.success && res?.data) {
                setSelectedVendor({
                    ...normalizedVendor,
                    ...res.data,
                    _offlineSyncStatus: vendor._offlineSyncStatus,
                    _offlineSyncError: vendor._offlineSyncError,
                });
            }
        } catch (err) {
            if (!isOfflineOrNetworkFailure(err)) {
                console.error('Failed to load full vendor details:', err);
                showApiError(err);
            }
        } finally {
            setLoadingVendorDetail(false);
        }
    };

    const handleStartEditVendor = async (vendor: any) => {
        setEditingVendor(vendor);
        setNewVenName(vendor.name || '');
        setNewVenType(vendor.vendor_type || 'expenses');
        setNewVenContactPerson(vendor.contact_person || '');
        setNewVenPhone(vendor.phone || '');
        setNewVenEmail(vendor.email || '');
        setNewVenAddress(vendor.address || '');
        setNewVenGst(vendor.gst_number || '');
        setNewVenServiceType(vendor.service_type || '');
        setNewVenStatus(vendor.is_active ?? (vendor.status !== 'Inactive'));
        setShowVendorModal(true);
        const dbId = String(vendor.dbId ?? String(vendor.id).replace('VND-', ''));
        if (shouldUseOfflineExpenses() || isTempVendorId(dbId)) {
            return;
        }
        setLoadingEditVendor(true);
        try {
            const res = await getVendorByIdApi(dbId);
            if (res?.success && res?.data) {
                setNewVenName(res.data.name || '');
                setNewVenType(res.data.vendor_type || 'expenses');
                setNewVenContactPerson(res.data.contact_person || '');
                setNewVenPhone(res.data.phone || '');
                setNewVenEmail(res.data.email || '');
                setNewVenAddress(res.data.address || '');
                setNewVenGst(res.data.gst_number || '');
                setNewVenServiceType(res.data.service_type || '');
                if (res.data.is_active !== undefined) {
                    setNewVenStatus(res.data.is_active);
                }
            }
        } catch (err) {
            if (!isOfflineOrNetworkFailure(err)) {
                console.error('Failed to load full vendor details:', err);
                showApiError(err);
            }
        } finally {
            setLoadingEditVendor(false);
        }
    };

    const handleSaveVendor = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newVenName) return;

        // Phone validation: up to 13 characters including country code (e.g. +919869523859)
        const phoneRegex = /^\+?\d{1,12}$/;
        if (!newVenPhone || !phoneRegex.test(newVenPhone) || newVenPhone.length > 13) {
            setVenPhoneError('Enter a valid phone number up to 13 characters (e.g. +919869523859)');
            return;
        } else {
            setVenPhoneError(null);
        }

        // GST validation: standard GSTIN format (15 alphanumeric chars)
        const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        if (!gstRegex.test(newVenGst)) {
            setVenGstError('Enter a valid 15-character GSTIN (e.g. 22AAAAA0000A1Z5)');
            return;
        } else {
            setVenGstError(null);
        }

        const payload = {
            name: newVenName,
            vendor_type: newVenType,
            contact_person: newVenContactPerson,
            phone: newVenPhone,
            email: newVenEmail,
            address: newVenAddress,
            gst_number: newVenGst,
            service_type: newVenServiceType,
            is_active: editingVendor ? newVenStatus : true,
        };

        if (editingVendor) {
            const dbId = String(editingVendor.dbId ?? String(editingVendor.id).replace('VND-', ''));
            const saveOfflineVendorUpdate = async () => {
                if (!isOfflineScopeAuthenticated()) {
                    toast.error('Offline session not authenticated.');
                    return;
                }
                const localRaw = {
                    id: dbId,
                    ...(isTempVendorId(dbId) ? { _localId: dbId } : {}),
                    ...payload,
                    totalPaid: editingVendor.totalPaid ?? 0,
                    updated_at: new Date().toISOString(),
                    _offlineSyncStatus: 'pending' as const,
                };
                await saveOfflineExpenseVendors([localRaw]);
                await enqueueOfflineMutation({
                    entity: 'expense_vendors',
                    action: 'update',
                    apiKind: 'updateVendor',
                    localId: dbId,
                    payload,
                });
                setVendors(prev => prev.map(v => v.id === editingVendor.id ? {
                    ...v,
                    ...payload,
                    name: payload.name,
                    contact: payload.email || payload.phone || '—',
                    status: payload.is_active === false ? 'Inactive' : 'Active',
                    _offlineSyncStatus: 'pending',
                    _offlineSyncError: undefined,
                } : v));
                toast.success('Vendor updated offline and queued for sync');
                handleCloseVendorModal();
            };

            setSubmittingVendor(true);
            try {
                if (shouldUseOfflineExpenses() || isTempVendorId(dbId)) {
                    await saveOfflineVendorUpdate();
                    return;
                }
                const res = await updateVendorApi(dbId, payload);
                if (res?.success && res?.data) {
                    const updated = res.data;
                    await saveOfflineExpenseVendors([{
                        ...(updated as unknown as Record<string, unknown>),
                        totalPaid: editingVendor.totalPaid ?? 0,
                    }]).catch(() => undefined);
                    setVendors(prev => prev.map(v => v.id === editingVendor.id ? {
                        ...v,
                        name: updated.name,
                        contact: updated.email || updated.phone || '—',
                        status: updated.is_active === false ? 'Inactive' : 'Active',
                        vendor_type: updated.vendor_type,
                        contact_person: updated.contact_person,
                        phone: updated.phone,
                        email: updated.email,
                        address: updated.address,
                        gst_number: updated.gst_number,
                        service_type: updated.service_type,
                        is_active: updated.is_active !== false,
                    } : v));
                    toast.success('Vendor updated successfully');
                    handleCloseVendorModal();
                } else {
                    toast.error('Failed to update vendor. Please try again.');
                }
            } catch (err) {
                if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                    await saveOfflineVendorUpdate();
                } else {
                    console.error('Failed to save vendor:', err);
                    showApiError(err);
                }
            } finally {
                setSubmittingVendor(false);
            }
        } else {
            const saveOfflineVendorCreate = async () => {
                if (!isOfflineScopeAuthenticated()) {
                    toast.error('Offline session not authenticated.');
                    return;
                }
                const localId = createTempVendorId();
                const nowIso = new Date().toISOString();
                const localRaw = {
                    id: localId,
                    _localId: localId,
                    ...payload,
                    is_active: true,
                    totalPaid: 0,
                    created_at: nowIso,
                    updated_at: nowIso,
                    _offlineSyncStatus: 'pending' as const,
                };
                await saveOfflineExpenseVendors([localRaw]);
                await enqueueOfflineMutation({
                    entity: 'expense_vendors',
                    action: 'create',
                    apiKind: 'createVendor',
                    localId,
                    payload: { ...payload, is_active: true },
                });
                const newVendor: Vendor = {
                    id: `VND-${localId}`,
                    dbId: localId,
                    contact: payload.email || payload.phone || '—',
                    status: 'Active',
                    totalPaid: 0,
                    ...payload,
                    is_active: true,
                    created_at: nowIso,
                    updated_at: nowIso,
                    _offlineSyncStatus: 'pending',
                };
                setVendors(prev => [newVendor, ...prev]);
                setTotalVendorsCount(c => c + 1);
                toast.success('Vendor saved offline and queued for sync');
                handleCloseVendorModal();
            };

            setSubmittingVendor(true);
            try {
                if (shouldUseOfflineExpenses()) {
                    await saveOfflineVendorCreate();
                    return;
                }
                const res = await createExpenseVendorApi(payload);
                if (res?.success && res?.data) {
                    const created = res.data;
                    await saveOfflineExpenseVendors([created as unknown as Record<string, unknown>]).catch(() => undefined);
                    const newVendor: Vendor = {
                        id: `VND-${created.id}`,
                        dbId: created.id,
                        name: created.name,
                        contact: created.email || created.phone || '—',
                        status: created.is_active === false ? 'Inactive' : 'Active',
                        totalPaid: 0,
                        vendor_type: created.vendor_type,
                        contact_person: created.contact_person,
                        phone: created.phone,
                        email: created.email,
                        address: created.address,
                        gst_number: created.gst_number,
                        service_type: created.service_type,
                        is_active: created.is_active !== false,
                    };

                    setVendors(prev => [...prev, newVendor]);
                    toast.success('Vendor created successfully');
                    handleCloseVendorModal();
                } else {
                    toast.error('Failed to create vendor. Please try again.');
                }
            } catch (err) {
                if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                    await saveOfflineVendorCreate();
                } else {
                    console.error('Failed to save vendor:', err);
                    showApiError(err);
                }
            } finally {
                setSubmittingVendor(false);
            }
        }
    };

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

    const handleDownloadExpenseBulkTemplate = useCallback(async () => {
        if (isBrowserOffline() || isOfflineVerifiedMode()) {
            toast.error('Downloading expense template requires an internet connection.');
            return;
        }
        if (downloadingExpenseTemplate) return;
        setDownloadingExpenseTemplate(true);
        try {
            const { blob, filename } = await downloadExpensesBulkTemplateApi();
            triggerBlobDownload(blob, filename || 'expenses_bulk_template.xlsx');
            toast.success('Template downloaded successfully');
            setBulkActionsOpen(false);
        } catch (err) {
            console.error('Failed to download expense bulk template:', err);
            showApiError(err, 'Failed to download template.');
        } finally {
            setDownloadingExpenseTemplate(false);
        }
    }, [downloadingExpenseTemplate, triggerBlobDownload]);

    const handleExpenseBulkFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (isBrowserOffline() || isOfflineVerifiedMode()) {
            toast.error('Bulk upload requires an internet connection.');
            return;
        }

        setUploadingExpenseBulk(true);
        try {
            const res = await uploadExpensesBulkApi(file);
            const data: any = (res && typeof res === 'object' && 'data' in res && (res as any).data) ? (res as any).data : res;

            if (res && typeof res === 'object' && 'success' in res && (res as any).success === false) {
                showApiError(res, 'Bulk upload failed.');
                return;
            }

            const totalRows = data?.total_rows ?? data?.totalRows;
            const createdCount = data?.created ?? data?.createdCount;
            const failedCount = data?.failed ?? data?.failedCount;
            const errorsList = data?.errors;

            let message = data?.message;
            if (!message) {
                if (totalRows !== undefined || createdCount !== undefined || failedCount !== undefined) {
                    message = `Bulk upload complete: ${createdCount ?? 0} created, ${failedCount ?? 0} failed out of ${totalRows ?? 0} total rows.`;
                } else {
                    message = 'Expenses bulk upload processed successfully.';
                }
            }

            if (failedCount && Number(failedCount) > 0) {
                let errorDetails = '';
                if (Array.isArray(errorsList) && errorsList.length > 0) {
                    errorDetails = errorsList.map((errObj: any) => {
                        if (typeof errObj === 'string') return errObj;
                        if (errObj && typeof errObj === 'object') {
                            const rowStr = errObj.row !== undefined ? `Row ${errObj.row}: ` : '';
                            const msgStr = errObj.message || errObj.error || errObj.msg || JSON.stringify(errObj);
                            return `${rowStr}${msgStr}`;
                        }
                        return String(errObj);
                    }).join(' | ');
                }
                toast.error(`${message}${errorDetails ? ` (${errorDetails})` : ''}`);
            } else {
                toast.success(message);
            }

            await fetchExpenses(1);
            if (typeof getExpensesSummaryApi === 'function') {
                getExpensesSummaryApi().then(summaryRes => {
                    if (summaryRes?.success && summaryRes?.data) {
                        setExpensesSummary(summaryRes.data);
                    }
                }).catch(err => console.error("Error refreshing summary after bulk upload:", err));
            }
        } catch (err) {
            console.error('Expense bulk upload failed:', err);
            showApiError(err, 'Failed to upload expenses.');
        } finally {
            setUploadingExpenseBulk(false);
        }
    }, [fetchExpenses]);

    const handleExportExpenses = useCallback(async (format: 'excel' | 'pdf' = 'excel') => {
        if (isBrowserOffline() || isOfflineVerifiedMode()) {
            toast.error('Exporting expenses requires an internet connection.');
            return;
        }
        if (exportingExpenses) return;
        setExportingExpenses(true);
        setBulkActionsOpen(false);
        try {
            const { blob, filename } = await exportExpensesApi({ format });
            const defaultFilename = format === 'pdf' ? 'expenses_export.pdf' : 'expenses_export.xlsx';
            const resolvedFilename = filename && (format === 'pdf' ? filename.endsWith('.pdf') : filename.endsWith('.xlsx'))
                ? filename
                : defaultFilename;
            triggerBlobDownload(blob, resolvedFilename);
            toast.success(`Expenses exported successfully as ${format.toUpperCase()}`);
        } catch (err) {
            console.error('Expenses export failed:', err);
            showApiError(err, 'Failed to export expenses.');
        } finally {
            setExportingExpenses(false);
        }
    }, [exportingExpenses, triggerBlobDownload]);

    const handleVendorBulkActionClick = useCallback(async (action: 'download' | 'upload' | 'export', format: 'excel' | 'pdf' = 'excel') => {
        if (activeVendorBulkAction) return;

        if (action === 'download') {
            if (isBrowserOffline() || isOfflineVerifiedMode()) {
                toast.error('Downloading vendor template requires an internet connection.');
                return;
            }
            setActiveVendorBulkAction('download');
            try {
                const { blob, filename } = await downloadVendorsBulkTemplateApi();
                triggerBlobDownload(blob, filename);
                toast.success('Template downloaded successfully');
            } catch (err) {
                console.error('Vendor bulk template download failed:', err);
                showApiError(err, 'Failed to download template.');
            } finally {
                setActiveVendorBulkAction(null);
            }
            return;
        }

        if (action === 'upload') {
            if (isBrowserOffline() || isOfflineVerifiedMode()) {
                toast.error('Bulk upload requires an internet connection.');
                return;
            }
            vendorBulkUploadInputRef.current?.click();
            return;
        }

        if (action === 'export') {
            const exportFormat = format === 'pdf' ? 'pdf' : 'excel';
            setActiveVendorBulkAction(exportFormat === 'pdf' ? 'export-pdf' : 'export-excel');
            try {
                if (isBrowserOffline() || isOfflineVerifiedMode()) {
                    if (vendors.length === 0) {
                        toast.error('No cached vendors available to export.');
                        return;
                    }
                    throw new Error('Offline client-side export');
                }
                const { blob, filename } = await exportVendorsApi({ format: exportFormat });
                const defaultFilename = exportFormat === 'pdf' ? `vendors_export_${new Date().toISOString().split('T')[0]}.pdf` : `vendors_export_${new Date().toISOString().split('T')[0]}.xlsx`;
                const resolvedFilename = filename && (exportFormat === 'pdf' ? filename.endsWith('.pdf') : filename.endsWith('.xlsx'))
                    ? filename
                    : defaultFilename;
                triggerBlobDownload(blob, resolvedFilename);
                toast.success(`Vendors exported successfully as ${exportFormat.toUpperCase()}`);
            } catch (err) {
                console.error('Vendor export failed, attempting client-side export fallback:', err);
                if (exportFormat === 'pdf' && vendors.length > 0) {
                    try {
                        const { default: jsPDF } = await import('jspdf');
                        const autoTable = (await import('jspdf-autotable')).default;
                        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

                        doc.setFontSize(16);
                        doc.setTextColor(67, 56, 202);
                        doc.text('NexaCare 360 - Authorized Vendors Directory', 14, 15);

                        doc.setFontSize(10);
                        doc.setTextColor(100, 116, 139);
                        doc.text(
                            `Generated Date: ${new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}   |   Total Vendors: ${vendors.length}`,
                            14,
                            22
                        );

                        doc.setDrawColor(226, 232, 240);
                        doc.setLineWidth(0.5);
                        doc.line(14, 25, 283, 25);

                        autoTable(doc, {
                            startY: 29,
                            head: [['#', 'Vendor ID', 'Vendor Name', 'Contact Info', 'Status', 'Total Paid']],
                            body: vendors.map((v, idx) => [
                                idx + 1,
                                v.id || `VND-${v.dbId || idx + 1}`,
                                v.name || '—',
                                v.contact || '—',
                                v.status || 'Active',
                                formatCurrency(v.totalPaid || 0)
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

                        doc.save(`vendors_export_${new Date().toISOString().split('T')[0]}.pdf`);
                        toast.success('Vendors exported successfully as PDF');
                        return;
                    } catch (pdfErr) {
                        console.error('Vendor PDF fallback failed:', pdfErr);
                    }
                }

                if (exportFormat === 'excel' && vendors.length > 0) {
                    try {
                        const XLSX = await import('xlsx');
                        const exportData = vendors.map((v, i) => ({
                            '#': i + 1,
                            'Vendor ID': v.id || `VND-${v.dbId || i + 1}`,
                            'Vendor Name': v.name || '—',
                            'Contact Info': v.contact || '—',
                            'Status': v.status || 'Active',
                            'Total Paid': v.totalPaid || 0,
                        }));
                        const ws = XLSX.utils.json_to_sheet(exportData);
                        const wb = XLSX.utils.book_new();
                        XLSX.utils.book_append_sheet(wb, ws, 'Vendors');
                        XLSX.writeFile(wb, `vendors_export_${new Date().toISOString().split('T')[0]}.xlsx`);
                        toast.success('Vendors exported successfully as EXCEL');
                        return;
                    } catch (xlsxErr) {
                        console.error('Vendor Excel fallback failed:', xlsxErr);
                    }
                }

                showApiError(err, 'Failed to export vendors.');
            } finally {
                setActiveVendorBulkAction(null);
            }
        }
    }, [activeVendorBulkAction, toast, triggerBlobDownload, vendors]);

    const handleVendorBulkFileSelected = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (isBrowserOffline() || isOfflineVerifiedMode()) {
            toast.error('Bulk upload requires an internet connection.');
            return;
        }
        e.target.value = '';

        setActiveVendorBulkAction('upload');
        try {
            const res = await uploadVendorsBulkApi(file);
            if (res && typeof res === 'object' && 'success' in res && res.success === false) {
                showApiError(res, 'Bulk upload failed.');
                return;
            }
            const message =
                (res && typeof res === 'object' && 'message' in res && typeof res.message === 'string'
                    ? res.message
                    : null) || 'Vendors uploaded successfully';
            toast.success(message);
            await fetchVendors();
        } catch (err) {
            console.error('Vendor bulk upload failed:', err);
            showApiError(err, 'Failed to upload vendors.');
        } finally {
            setActiveVendorBulkAction(null);
        }
    }, [fetchVendors, toast]);

    const handleDeleteVendor = async (vendor: any) => {
        if (!window.confirm("Are you sure you want to delete this vendor?")) return;
        const dbId = String(vendor.dbId ?? String(vendor.id).replace('VND-', ''));

        const deleteOfflineVendor = async () => {
            if (!isOfflineScopeAuthenticated()) {
                toast.error('Offline session not authenticated.');
                return;
            }
            const targetName = vendor.name || '';
            const [cachedExpenses, expensesMeta, scopeQueue] = await Promise.all([
                readOfflineExpenses(),
                getOfflineMetadata('expenses'),
                readScopeSyncQueue(),
            ]);

            const deletedExpenseIds = new Set(
                scopeQueue
                    .filter((q) => q.entity === 'expenses' && q.action === 'delete')
                    .map((q) => String(q.localId))
            );
            const pendingExpenseCreates = scopeQueue.filter(
                (q) => q.entity === 'expenses' && q.action === 'create'
            );

            const isReferencedInExpense = (exp: any) => {
                if (exp.vendor_id != null && String(exp.vendor_id) === String(dbId)) return true;
                if (exp.vendor?.id != null && String(exp.vendor.id) === String(dbId)) return true;
                if (exp.vendor_id == null && exp.vendor?.id == null && targetName && exp.vendor?.name === targetName) return true;
                return false;
            };

            const referencedByCachedExpense = cachedExpenses
                .filter((exp) => !deletedExpenseIds.has(String(exp._localId ?? exp.id)))
                .some(isReferencedInExpense);

            const referencedByQueuedExpense = pendingExpenseCreates.some((q) => {
                if (String(q.payload?.vendor_id ?? '') === String(dbId)) return true;
                if (q.payload?.vendor_id == null && targetName && q.payload?.vendor_name === targetName) return true;
                return false;
            });

            const referencedByPayment = vendorPayments.some(
                (p) => targetName && String(p.vendor || '') === targetName
            );

            if (referencedByCachedExpense || referencedByQueuedExpense || referencedByPayment || (vendor.totalPaid || 0) > 0) {
                toast.error('Cannot delete vendor offline because it is referenced by existing expenses or payments.');
                return;
            }

            if (!isTempVendorId(dbId)) {
                const isExpensesComplete =
                    Boolean(expensesMeta) &&
                    (totalExpensesCount === 0 || cachedExpenses.length >= totalExpensesCount);
                const isPaymentsComplete =
                    totalVendorPaymentsCount === 0 ||
                    (vendorPayments.length > 0 && vendorPayments.length >= totalVendorPaymentsCount);
                if (!isExpensesComplete || !isPaymentsComplete) {
                    toast.error('Cannot verify vendor dependencies offline because cached expenses or payments are incomplete. Connect to the internet to delete this vendor.');
                    return;
                }
            }

            setVendors(prev => prev.filter(v => v.id !== vendor.id));
            setTotalVendorsCount(c => Math.max(0, c - 1));

            if (isTempVendorId(dbId)) {
                await deleteOfflineExpenseVendor(dbId);
                await enqueueOfflineMutation({
                    entity: 'expense_vendors',
                    action: 'delete',
                    apiKind: 'deleteVendor',
                    localId: dbId,
                });
                toast.success('Unsynced vendor removed');
            } else {
                await enqueueOfflineMutation({
                    entity: 'expense_vendors',
                    action: 'delete',
                    apiKind: 'deleteVendor',
                    localId: dbId,
                });
                toast.success('Vendor deletion queued for sync');
            }
        };

        try {
            if (shouldUseOfflineExpenses() || isTempVendorId(dbId)) {
                await deleteOfflineVendor();
                return;
            }
            const res = await deleteVendorApi(dbId);
            if (res?.success) {
                setVendors(prev => prev.filter(v => v.id !== vendor.id));
                void deleteOfflineExpenseVendor(dbId);
                toast.success('Vendor deleted successfully');
            } else {
                toast.error('Failed to delete vendor. Please try again.');
            }
        } catch (err) {
            if (isOfflineOrNetworkFailure(err) && isOfflineScopeAuthenticated()) {
                await deleteOfflineVendor();
            } else {
                console.error('Failed to delete vendor:', err);
                showApiError(err);
            }
        }
    };

    const handleCloseVendorModal = () => {
        setShowVendorModal(false);
        setEditingVendor(null);
        setNewVenName('');
        setNewVenType('expenses');
        setNewVenContactPerson('');
        setNewVenPhone('');
        setNewVenEmail('');
        setNewVenAddress('');
        setNewVenGst('');
        setNewVenServiceType('');
        setNewVenStatus(true);
        setVenPhoneError(null);
        setVenGstError(null);
    };

    const handleSavePayment = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!paymentVendor) {
            toast.error('Vendor is required');
            return;
        }
        if (!paymentExpenseId) {
            toast.error('Related expense is required');
            return;
        }

        const venObj = vendors.find(v => v.name === paymentVendor);
        const vendorId = venObj ? (venObj.dbId ?? Number(venObj.id.replace('VND-', ''))) : 0;

        const expObj = expenses.find(e => e.id === paymentExpenseId);
        const expenseId = expObj ? Number(expObj.id.replace('EXP-', '')) : 0;
        const amountToPay = expObj ? expObj.amount : (paymentAmount ? Number(paymentAmount) : 0);

        if (!amountToPay || amountToPay <= 0) {
            toast.error('Valid expense amount is required');
            return;
        }

        if (editingPayment) {
            setSubmittingPayment(true);
            try {
                const dbId = editingPayment.id.replace('VPM-', '');
                const res = await updateVendorPaymentApi(dbId, {
                    vendor_id: typeof vendorId === 'number' ? vendorId : (Number(vendorId) || undefined),
                    expense_id: expenseId,
                    amount: amountToPay,
                    payment_method: paymentMethod,
                    payment_date: paymentDate
                });

                if (res?.success && res?.data) {
                    const updated = res.data;
                    setVendorPayments(prev => prev.map(p => p.id === editingPayment.id ? {
                        ...p,
                        amount: Number(updated.amount),
                        vendor: paymentVendor,
                        date: updated.payment_date?.split('T')[0] || updated.payment_date || '—',
                        paymentMethod: paymentMethod,
                        status: 'Paid'
                    } : p));

                    toast.success('Vendor payment updated successfully');
                    setShowPaymentModal(false);
                    setEditingPayment(null);
                    setPaymentAmount('');
                    setPaymentVendor('');
                    setPaymentExpenseId('');
                } else {
                    toast.error('Failed to update vendor payment. Please try again.');
                }
            } catch (err) {
                console.error('Failed to update vendor payment:', err);
                showApiError(err);
            } finally {
                setSubmittingPayment(false);
            }
        } else {
            setSubmittingPayment(true);
            try {
                const res = await createVendorPaymentApi({
                    vendor_id: typeof vendorId === 'number' ? vendorId : (Number(vendorId) || undefined),
                    expense_id: expenseId,
                    amount: amountToPay,
                    payment_method: paymentMethod,
                    payment_date: paymentDate
                });

                if (res?.success && res?.data) {
                    const created = res.data;
                    const paymentObj = {
                        id: `VPM-${created.id}`,
                        vendor: paymentVendor,
                        amount: Number(created.amount),
                        date: created.payment_date?.split('T')[0] || created.payment_date || '—',
                        status: 'Paid'
                    };

                    setVendorPayments(prev => [paymentObj, ...prev]);

                    // Increment the vendor's total paid amount in state dynamically!
                    setVendors(prev => prev.map(v => v.name === paymentVendor ? { ...v, totalPaid: v.totalPaid + Number(created.amount) } : v));

                    toast.success('Vendor payment recorded successfully');
                    setShowPaymentModal(false);
                    setEditingPayment(null);
                    setPaymentAmount('');
                    setPaymentVendor('');
                    setPaymentExpenseId('');
                } else {
                    toast.error('Failed to record payment. Please try again.');
                }
            } catch (err) {
                console.error('Failed to create vendor payment:', err);
                showApiError(err);
            } finally {
                setSubmittingPayment(false);
            }
        }
    };

    const handleViewPayment = async (pay: any) => {
        setSelectedPayment(pay);
        setLoadingPaymentDetail(true);
        try {
            const dbId = pay.id.replace('VPM-', '');
            const res = await getVendorPaymentByIdApi(dbId);
            if (res?.success && res?.data) {
                const p = res.data;
                const vendorObj = vendors.find((v: any) => v.dbId === p.vendor_id || Number(v.id.replace('VND-', '')) === p.vendor_id);
                setSelectedPayment({
                    id: `VPM-${p.id}`,
                    vendor: vendorObj ? vendorObj.name : (pay.vendor || `Vendor #${p.vendor_id}`),
                    amount: Number(p.amount),
                    date: p.payment_date?.split('T')[0] || p.payment_date || '—',
                    status: 'Paid',
                    paymentMethod: p.payment_method || '—',
                    expenseRef: p.expense_id ? `EXP-${p.expense_id}` : '—',
                    createdAt: p.created_at?.replace('T', ' ').substring(0, 19) || '—'
                });
            }
        } catch (err) {
            console.error('Failed to load vendor payment details:', err);
            showApiError(err);
        } finally {
            setLoadingPaymentDetail(false);
        }
    };

    const handleStartEditPayment = async (pay: any) => {
        setEditingPayment(pay);
        setPaymentAmount(String(pay.amount));
        setPaymentVendor(pay.vendor);
        setPaymentDate(pay.date);
        if (pay.paymentMethod) {
            setPaymentMethod(normalizeVendorPaymentMethod(pay.paymentMethod));
        }
        setShowPaymentModal(true);

        try {
            const dbId = pay.id.replace('VPM-', '');
            const res = await getVendorPaymentByIdApi(dbId);
            if (res?.success && res?.data) {
                if (res.data.expense_id) {
                    setPaymentExpenseId(`EXP-${res.data.expense_id}`);
                }
                if (res.data.payment_method) {
                    setPaymentMethod(normalizeVendorPaymentMethod(res.data.payment_method));
                }
            }
        } catch (err) {
            console.error('Failed to load full payment details for editing:', err);
        }
    };

    const handleDeletePayment = async (id: string) => {
        if (!window.confirm("Are you sure you want to delete this vendor payment?")) return;
        try {
            const dbId = id.replace('VPM-', '');
            const res = await deleteVendorPaymentApi(dbId);
            if (res?.success) {
                setVendorPayments(prev => prev.filter(p => p.id !== id));
                toast.success('Vendor payment deleted successfully');
                handleManualRefresh();
            } else {
                toast.error('Failed to delete vendor payment');
            }
        } catch (err) {
            console.error('Failed to delete vendor payment:', err);
            showApiError(err);
        }
    };

    return (
        <ResponsiveLayout
            className="min-h-full space-y-6 text-neutral-800 p-4 md:p-6 text-left relative min-h-screen pb-12"
            fullWidth
            padding="none"
        >
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-neutral-200 pb-5">
                <PageHeader
                    title={t('expensesPage.title', 'Expense Management')}
                    subtitle={t('expensesPage.subtitle', 'Track and manage institutional outgoings, vendors, and categorical expenses.')}
                />
                <div className="flex flex-wrap items-center gap-2">
                    <RefreshButton
                        onRefresh={handleManualRefresh}
                        loading={loadingExpenses || loadingPayments}
                    />
                    {activeTab === 'history' && (
                        <>
                            <input
                                ref={expenseBulkUploadInputRef}
                                type="file"
                                accept=".xlsx"
                                className="hidden"
                                onChange={handleExpenseBulkFileSelected}
                            />
                            <button
                                type="button"
                                disabled={downloadingExpenseTemplate || uploadingExpenseBulk || exportingExpenses}
                                onClick={handleDownloadExpenseBulkTemplate}
                                className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {downloadingExpenseTemplate ? (
                                    <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                                ) : (
                                    <Download size={14} className="mr-1 shrink-0" />
                                )}
                                {t('expensesPage.template', 'Template')}
                            </button>
                            <button
                                type="button"
                                disabled={downloadingExpenseTemplate || uploadingExpenseBulk || exportingExpenses}
                                onClick={() => expenseBulkUploadInputRef.current?.click()}
                                className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {uploadingExpenseBulk ? (
                                    <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                                ) : (
                                    <Upload size={14} className="mr-1 shrink-0" />
                                )}
                                {t('expensesPage.bulkUpload', 'Bulk Upload')}
                            </button>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        disabled={downloadingExpenseTemplate || uploadingExpenseBulk || exportingExpenses}
                                        className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {exportingExpenses ? (
                                            <Loader2 size={14} className="animate-spin shrink-0" />
                                        ) : (
                                            <Download size={14} className="shrink-0" />
                                        )}
                                        <span>{t('expensesPage.export', 'Export')}</span>
                                        <ChevronDown size={13} className="text-neutral-400" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg p-1 z-50">
                                    <DropdownMenuItem
                                        onClick={() => handleExportExpenses('excel')}
                                        disabled={exportingExpenses}
                                        className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                                    >
                                        <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
                                        <span>Excel (.xlsx)</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onClick={() => handleExportExpenses('pdf')}
                                        disabled={exportingExpenses}
                                        className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                                    >
                                        <FileText size={15} className="text-rose-600 dark:text-rose-400" />
                                        <span>PDF (.pdf)</span>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            <button
                                onClick={() => setShowExpenseModal(true)}
                                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg cursor-pointer"
                            >
                                <Plus size={15} /> {t('expensesPage.recordExpense', 'Record Expense')}
                            </button>
                        </>
                    )}
                </div>
            </div>

            <div className="flex border border-neutral-200 p-1 rounded-xl bg-neutral-100 w-full md:w-fit gap-1 overflow-x-auto">
                {(['dashboard', 'history', 'categories', 'vendors'] as const).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`flex-1 md:flex-initial px-6 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize whitespace-nowrap ${activeTab === tab
                            ? 'bg-white text-indigo-600 shadow-sm border border-neutral-200/50'
                            : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50/50'
                            }`}
                    >
                        {tab === 'dashboard' ? t('expensesPage.tabs.dashboard', 'Dashboard') : tab === 'history' ? t('expensesPage.tabs.history', 'Expense History') : tab === 'categories' ? t('expensesPage.tabs.categories', 'Expense Categories') : t('expensesPage.tabs.vendors', 'Vendors')}
                    </button>
                ))}
            </div>

            <AnimatePresence mode="wait">
                {activeTab === 'dashboard' && (
                    <motion.div key="dashboard" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            <StatCard
                                title={t('expensesPage.stats.totalExpenses', 'Total Expenses')}
                                value={summaryLoading ? '...' : formatCurrency(expensesSummary?.total_amount || 0)}
                                hint={summaryLoading ? undefined : t('expensesPage.stats.totalRecords', '{{count}} total records', { count: expensesSummary?.total_count || 0 })}
                                icon={Wallet}
                                color="blue"
                            />
                            <StatCard
                                title={t('expensesPage.stats.totalPaid', 'Total Paid')}
                                value={summaryLoading ? '...' : formatCurrency(expensesSummary?.by_status.find(s => s.status === 'Paid')?.total_amount || 0)}
                                hint={summaryLoading ? undefined : t('expensesPage.stats.paidRecords', '{{count}} paid records', { count: expensesSummary?.by_status.find(s => s.status === 'Paid')?.count || 0 })}
                                icon={Check}
                                color="emerald"
                            />
                            <StatCard
                                title={t('expensesPage.stats.pendingExpenses', 'Pending Expenses')}
                                value={summaryLoading ? '...' : formatCurrency(expensesSummary?.by_status.find(s => s.status === 'Pending')?.total_amount || 0)}
                                hint={summaryLoading ? undefined : t('expensesPage.stats.pendingRecords', '{{count}} pending records', { count: expensesSummary?.by_status.find(s => s.status === 'Pending')?.count || 0 })}
                                icon={AlertCircle}
                                color="amber"
                            />
                            <StatCard
                                title={t('expensesPage.stats.totalVendors', 'Total Vendors')}
                                value={summaryLoading ? '...' : (expensesSummary?.by_vendor.length || vendors.length).toString()}
                                icon={Building}
                                color="cyan"
                            />
                        </div>

                        {!summaryLoading && expensesSummary && (
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                                        <Calendar size={14} className="text-indigo-500" />
                                        Monthly Summary
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                                    {expensesSummary.monthly_summary.map((month, idx) => {
                                        const colors = ['violet', 'indigo', 'sky', 'teal'] as const;
                                        const cardColor = colors[idx % colors.length];
                                        const monthName = new Date(month.year, month.month - 1).toLocaleString('default', { month: 'short' }).toUpperCase();
                                        return (
                                            <StatCard
                                                key={idx}
                                                title={`${monthName} ${month.year}`}
                                                value={formatCurrency(month.total_amount)}
                                                hint={`${month.count} ${month.count === 1 ? 'record' : 'records'}`}
                                                icon={Calendar}
                                                color={cardColor}
                                            />
                                        );
                                    })}
                                    {expensesSummary.monthly_summary.length === 0 && (
                                        <div className="col-span-full p-4 rounded-xl border border-dashed border-neutral-200 bg-white text-center text-xs text-neutral-400 italic">
                                            No monthly summary data available
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {!summaryLoading && expensesSummary && (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                                {/* Expenses by Category Card */}
                                <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-sm flex flex-col h-[425px] max-h-[425px]">
                                    <div className="flex justify-between items-center mb-4 shrink-0 pb-3 border-b border-neutral-100">
                                        <h3 className="text-sm font-semibold text-neutral-800 flex items-center gap-2">
                                            <List size={16} className="text-indigo-500" />
                                            Expenses by Category
                                        </h3>
                                        {sortedCategories.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('categories')}
                                                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer flex items-center gap-1"
                                            >
                                                View All ({sortedCategories.length})
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex-1 overflow-y-auto min-h-0 pr-1.5 space-y-2.5 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-neutral-300 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-neutral-400">
                                        {sortedCategories.map((cat, idx) => (
                                            <div
                                                key={idx}
                                                className="flex justify-between items-center p-3 bg-neutral-50 hover:bg-neutral-100/80 transition-colors rounded-lg border border-neutral-100/60"
                                            >
                                                <div className="min-w-0 flex-1 pr-3">
                                                    <p className="text-sm font-semibold text-neutral-800 capitalize truncate">
                                                        {cat.name}
                                                    </p>
                                                    <p className="text-xs text-neutral-500 font-medium">
                                                        {cat.count} {cat.count === 1 ? 'record' : 'records'}
                                                    </p>
                                                </div>
                                                <p className="text-sm font-bold text-neutral-900 shrink-0 font-mono">
                                                    {formatCurrency(cat.total_amount)}
                                                </p>
                                            </div>
                                        ))}
                                        {sortedCategories.length === 0 && (
                                            <p className="text-xs text-neutral-500 italic text-center py-6">
                                                No category data
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Expenses by Vendor Card */}
                                <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-sm flex flex-col h-[425px] max-h-[425px]">
                                    <div className="flex justify-between items-center mb-4 shrink-0 pb-3 border-b border-neutral-100">
                                        <h3 className="text-sm font-semibold text-neutral-800 flex items-center gap-2">
                                            <Building size={16} className="text-indigo-500" />
                                            Expenses by Vendor
                                        </h3>
                                        {sortedVendors.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('vendors')}
                                                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer flex items-center gap-1"
                                            >
                                                View All ({sortedVendors.length})
                                            </button>
                                        )}
                                    </div>
                                    <div className="flex-1 overflow-y-auto min-h-0 pr-1.5 space-y-2.5 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-neutral-300 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-neutral-400">
                                        {sortedVendors.map((ven, idx) => (
                                            <div
                                                key={idx}
                                                className="flex justify-between items-center p-3 bg-neutral-50 hover:bg-neutral-100/80 transition-colors rounded-lg border border-neutral-100/60"
                                            >
                                                <div className="min-w-0 flex-1 pr-3">
                                                    <p className="text-sm font-semibold text-neutral-800 truncate">
                                                        {ven.name}
                                                    </p>
                                                    <p className="text-xs text-neutral-500 font-medium">
                                                        {ven.count} {ven.count === 1 ? 'record' : 'records'}
                                                    </p>
                                                </div>
                                                <p className="text-sm font-bold text-neutral-900 shrink-0 font-mono">
                                                    {formatCurrency(ven.total_amount)}
                                                </p>
                                            </div>
                                        ))}
                                        {sortedVendors.length === 0 && (
                                            <p className="text-xs text-neutral-500 italic text-center py-6">
                                                No vendor data
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}
                    </motion.div>
                )}

                {activeTab === 'history' && (
                    <motion.div key="history" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
                        <div className="p-4 rounded-xl border bg-white border-neutral-200 shadow-sm flex flex-wrap gap-4 items-center">
                            <div className="relative flex-1 min-w-[200px]">
                                <Search size={14} className="absolute left-3.5 top-3 text-neutral-400" />
                                <input
                                    type="text"
                                    placeholder={t('expensesPage.table.searchPlaceholder', 'Search by description...')}
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setExpensesPage(1);
                                    }}
                                    className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-neutral-400 uppercase">Category</span>
                                <select
                                    value={categoryFilter}
                                    onChange={(e) => {
                                        setCategoryFilter(e.target.value);
                                        setExpensesPage(1);
                                    }}
                                    className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="All">All Categories</option>
                                    {allCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-neutral-400 uppercase">Status</span>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => {
                                        setStatusFilter(e.target.value);
                                        setExpensesPage(1);
                                    }}
                                    className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="Paid">Paid</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Cancelled">Cancelled</option>
                                </select>
                            </div>
                        </div>

                        <div className="p-5 rounded-2xl border bg-white border-neutral-200 shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[850px] table-auto text-left text-xs text-neutral-700">
                                    <thead>
                                        <tr className="border-b border-neutral-100 text-[10px] uppercase text-neutral-400 font-bold">
                                            <th className="py-3 px-3">{t('expensesPage.table.srNo', 'SR. NO.')}</th>
                                            <th className="py-3 px-3">{t('expensesPage.table.date', 'Date')}</th>
                                            <th className="py-3 px-3">{t('expensesPage.table.category', 'Category')}</th>
                                            <th className="py-3 px-3">{t('expensesPage.table.vendor', 'Vendor')}</th>
                                            <th className="py-3 px-3">{t('expensesPage.table.amount', 'Amount')}</th>
                                            <th className="py-3 px-3">{t('expensesPage.table.status', 'Status')}</th>
                                            <th className="py-3 px-3 text-right">{t('expensesPage.table.actions', 'Actions')}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-100">
                                        {loadingExpenses ? (
                                            <tr>
                                                <td colSpan={7} className="py-12 text-center">
                                                    <div className="flex flex-col items-center justify-center space-y-2">
                                                        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                                                        <span className="text-xs text-neutral-500 font-medium">Loading expenses...</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            <>
                                                {filteredExpenses.map((exp, idx) => {
                                                    const srNo = (expensesPage - 1) * expensesPageSize + idx + 1;
                                                    return (
                                                        <tr key={`${exp.id}-${idx}`} className="hover:bg-neutral-50/50">
                                                            <td className="py-3 px-3 font-mono font-semibold text-neutral-500">{srNo}</td>
                                                            <td className="py-3 px-3 font-mono text-neutral-500">{exp.date}</td>
                                                            <td className="py-3 px-3">
                                                                <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-600 text-[10px] font-bold">
                                                                    {exp.category}
                                                                </span>
                                                            </td>
                                                            <td className="py-3 px-3 text-neutral-600">{exp.vendor || '—'}</td>
                                                            <td className="py-3 px-3 font-mono font-bold text-neutral-900">
                                                                {formatCurrency(exp.amount)}
                                                            </td>
                                                            <td className="py-3 px-3">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider ${exp.status === 'Paid' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                                                                        exp.status === 'Pending' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                                                            'bg-rose-50 text-rose-600 border-rose-200'
                                                                        }`}>
                                                                        {exp.status}
                                                                    </span>
                                                                    {exp._offlineSyncStatus === 'pending' && (
                                                                        <span className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-amber-50 text-amber-700 border-amber-200">
                                                                            Pending Sync
                                                                        </span>
                                                                    )}
                                                                    {exp._offlineSyncStatus === 'failed' && (
                                                                        <span
                                                                            title={exp._offlineSyncError || 'Synchronization failed'}
                                                                            className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                                                        >
                                                                            Sync Failed
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="py-3 px-3 text-right">
                                                                <div className="flex justify-end gap-1.5">
                                                                    <ViewActionButton
                                                                        onClick={() => handleViewExpenseDetail(exp)}
                                                                        title="View Details"
                                                                        size={13}
                                                                    />
                                                                    <button
                                                                        onClick={() => handleStartEditExpense(exp)}
                                                                        className="p-1.5 rounded-lg bg-cyan-50/50 hover:bg-cyan-100 text-cyan-600 transition-all cursor-pointer inline-flex"
                                                                        title="Edit"
                                                                    >
                                                                        <Edit size={13} />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => setExpenseToDelete(exp.id)}
                                                                        className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex"
                                                                        title="Delete"
                                                                    >
                                                                        <Trash2 size={13} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                                {filteredExpenses.length === 0 && (
                                                    <tr>
                                                        <td colSpan={7} className="py-8 text-center text-neutral-500 italic">{t('expensesPage.table.noRecords', 'No expenses found')}</td>
                                                    </tr>
                                                )}
                                            </>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {totalExpensesCount > 0 && (
                            <Pagination
                                page={expensesPage}
                                totalPages={totalExpensesPages}
                                totalItems={totalExpensesCount}
                                pageSize={expensesPageSize}
                                onPageChange={(newPage) => {
                                    setExpensesPage(newPage);
                                }}
                                className="mt-5 rounded-2xl border border-neutral-200"
                            />
                        )}
                    </motion.div>
                )}

                {activeTab === 'categories' && (
                    <motion.div key="categories" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
                        <div className="flex justify-between items-center mb-5">
                            <h3 className="font-bold text-sm uppercase tracking-wider text-neutral-900">Expense Categories</h3>
                            <div className="flex items-center gap-3">
                                <div className="flex items-center bg-neutral-100 p-1 rounded-lg border border-neutral-200">
                                    <button
                                        onClick={() => setCategoryViewMode('list')}
                                        className={`p-1.5 rounded-md transition-all ${categoryViewMode === 'list' ? 'bg-white shadow-sm text-indigo-600' : 'text-neutral-500 hover:text-neutral-700'}`}
                                        title="List View"
                                    >
                                        <List size={14} />
                                    </button>
                                    <button
                                        onClick={() => setCategoryViewMode('grid')}
                                        className={`p-1.5 rounded-md transition-all ${categoryViewMode === 'grid' ? 'bg-white shadow-sm text-indigo-600' : 'text-neutral-500 hover:text-neutral-700'}`}
                                        title="Grid View"
                                    >
                                        <LayoutGrid size={14} />
                                    </button>
                                </div>
                                <button
                                    onClick={() => setShowCategoryModal(true)}
                                    className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                                >
                                    <Plus size={14} /> Add Category
                                </button>
                            </div>
                        </div>

                        <div className="p-4 rounded-xl border bg-white border-neutral-200 shadow-sm flex flex-wrap gap-4 items-center mb-5">
                            <div className="relative flex-1 min-w-[200px]">
                                <Search size={14} className="absolute left-3.5 top-3 text-neutral-400" />
                                <input
                                    type="text"
                                    placeholder="Search categories by name..."
                                    value={categoriesSearchQuery}
                                    onChange={(e) => {
                                        setCategoriesSearchQuery(e.target.value);
                                        setCategoriesPage(1);
                                    }}
                                    className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-neutral-400 uppercase">Status</span>
                                <select
                                    value={categoriesStatusFilter}
                                    onChange={(e) => {
                                        setCategoriesStatusFilter(e.target.value);
                                        setCategoriesPage(1);
                                    }}
                                    className="bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="Active">Active</option>
                                    <option value="Inactive">Inactive</option>
                                </select>
                            </div>
                        </div>
                        {loadingMetadata ? (
                            <div className="flex flex-col items-center justify-center py-12 space-y-3">
                                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                                <p className="text-xs text-neutral-500 font-medium">Loading categories...</p>
                            </div>
                        ) : (
                            <>
                                {categoryViewMode === 'grid' ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                        {filteredCategories.map(cat => (
                                            <div key={cat.id} className="p-4 rounded-2xl bg-white border border-neutral-200 shadow-sm flex flex-col h-full">
                                                <div className="flex-1 mb-3">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <div className="w-7 h-7 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
                                                            <List size={14} />
                                                        </div>
                                                        <div className="flex flex-wrap items-center justify-end gap-1">
                                                            <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase border ${cat.status === 'Active' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-neutral-100 text-neutral-500 border-neutral-200'}`}>
                                                                {cat.status}
                                                            </span>
                                                            {cat._offlineSyncStatus === 'pending' && (
                                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border bg-amber-50 text-amber-700 border-amber-200">
                                                                    Pending Sync
                                                                </span>
                                                            )}
                                                            {cat._offlineSyncStatus === 'failed' && (
                                                                <span
                                                                    title={cat._offlineSyncError || 'Synchronization failed'}
                                                                    className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border bg-rose-50 text-rose-700 border-rose-200"
                                                                >
                                                                    Sync Failed
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <h4 className="font-bold text-sm text-neutral-900 break-words">{cat.name}</h4>
                                                    <p className="text-[11px] text-neutral-500 break-words line-clamp-3 leading-relaxed mt-0.5">{cat.description}</p>
                                                </div>
                                                <div className="pt-3 border-t border-neutral-100 flex items-center justify-between mt-auto">
                                                    <ViewActionButton
                                                        onClick={() => handleViewCategory(cat)}
                                                        title="View Category"
                                                    />
                                                    <button
                                                        onClick={() => handleStartEditCategory(cat)}
                                                        className="p-1.5 rounded-lg bg-cyan-50 text-cyan-600 hover:bg-cyan-100 transition-all cursor-pointer"
                                                        title="Edit Category"
                                                    >
                                                        <Edit size={15} />
                                                    </button>
                                                    <button
                                                        onClick={() => setCategoryToDelete({ id: cat.id, name: cat.name })}
                                                        className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all cursor-pointer"
                                                        title="Delete Category"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        {filteredCategories.length === 0 && (
                                            <div className="col-span-full py-12 text-center text-neutral-500 italic bg-white border border-neutral-200 rounded-2xl shadow-sm">
                                                No expense categories found matching your filters.
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className="p-5 rounded-2xl border bg-white border-neutral-200 shadow-sm">
                                        <div className="overflow-x-auto">
                                            <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-700">
                                                <thead>
                                                    <tr className="border-b border-neutral-100 text-[10px] uppercase text-neutral-400 font-bold">
                                                        <th className="py-3 px-3">SR. NO.</th>
                                                        <th className="py-3 px-3">Name</th>
                                                        <th className="py-3 px-3">Description</th>
                                                        <th className="py-3 px-3">Status</th>
                                                        <th className="py-3 px-3 text-right">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-neutral-100">
                                                    {filteredCategories.map((cat, idx) => {
                                                        const srNo = (categoriesPage - 1) * categoriesPageSize + idx + 1;
                                                        return (
                                                            <tr key={cat.id} className="hover:bg-neutral-50/50">
                                                                <td className="py-3 px-3 font-mono font-semibold text-neutral-500">{srNo}</td>
                                                                <td className="py-3 px-3 font-bold text-neutral-900">{cat.name}</td>
                                                                <td className="py-3 px-3 text-neutral-500 max-w-md break-words">{cat.description}</td>
                                                                <td className="py-3 px-3">
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider ${cat.status === 'Active' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-neutral-50 text-neutral-500 border-neutral-200'}`}>
                                                                            {cat.status}
                                                                        </span>
                                                                        {cat._offlineSyncStatus === 'pending' && (
                                                                            <span className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-amber-50 text-amber-700 border-amber-200">
                                                                                Pending Sync
                                                                            </span>
                                                                        )}
                                                                        {cat._offlineSyncStatus === 'failed' && (
                                                                            <span
                                                                                title={cat._offlineSyncError || 'Synchronization failed'}
                                                                                className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                                                            >
                                                                                Sync Failed
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </td>
                                                                <td className="py-3 px-3 text-right">
                                                                    <div className="flex justify-end gap-1.5">
                                                                        <ViewActionButton
                                                                            onClick={() => handleViewCategory(cat)}
                                                                            title="View Category"
                                                                            size={13}
                                                                        />
                                                                        <button
                                                                            onClick={() => handleStartEditCategory(cat)}
                                                                            className="p-1.5 rounded-lg bg-cyan-50/50 hover:bg-cyan-100 text-cyan-600 transition-all cursor-pointer inline-flex"
                                                                            title="Edit Category"
                                                                        >
                                                                            <Edit size={13} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => setCategoryToDelete({ id: cat.id, name: cat.name })}
                                                                            className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex"
                                                                            title="Delete Category"
                                                                        >
                                                                            <Trash2 size={13} />
                                                                        </button>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                    {filteredCategories.length === 0 && (
                                                        <tr>
                                                            <td colSpan={5} className="py-8 text-center text-neutral-500 italic">
                                                                No expense categories found matching your filters.
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {totalCategoriesCount > 0 && (
                                    <Pagination
                                        page={categoriesPage}
                                        totalPages={totalCategoriesPages}
                                        totalItems={totalCategoriesCount}
                                        pageSize={categoriesPageSize}
                                        onPageChange={(newPage) => {
                                            setCategoriesPage(newPage);
                                        }}
                                        className="mt-5 rounded-2xl border border-neutral-200"
                                    />
                                )}
                            </>
                        )}
                    </motion.div>
                )}

                {activeTab === 'vendors' && (
                    <motion.div key="vendors" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div className="flex border border-neutral-200 p-1 rounded-xl bg-neutral-100 w-full md:w-fit gap-1 overflow-x-auto mb-4">
                            <button
                                onClick={() => setVendorSubTab('vendors')}
                                className={`flex-1 md:flex-initial px-6 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${vendorSubTab === 'vendors' ? 'bg-white text-indigo-600 shadow-sm border border-neutral-200/50' : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50/50'}`}
                            >
                                Vendors
                            </button>
                            <button
                                onClick={() => setVendorSubTab('payments')}
                                className={`flex-1 md:flex-initial px-6 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${vendorSubTab === 'payments' ? 'bg-white text-indigo-600 shadow-sm border border-neutral-200/50' : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-50/50'}`}
                            >
                                Vendor Payments
                            </button>
                        </div>

                        {vendorSubTab === 'vendors' && (
                            <motion.div key="sub-vendors" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                                <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                                    <h3 className="font-bold text-sm uppercase tracking-wider text-neutral-900">Vendor Management</h3>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <input
                                            ref={vendorBulkUploadInputRef}
                                            type="file"
                                            accept=".csv,.xlsx,.xls"
                                            className="hidden"
                                            onChange={handleVendorBulkFileSelected}
                                        />
                                        <div className="flex items-center gap-1.5">
                                            <Filter size={14} className="text-neutral-400" />
                                            <select
                                                value={vendorTypeFilter}
                                                onChange={e => {
                                                    setVendorTypeFilter(e.target.value);
                                                    setVendorsPage(1);
                                                }}
                                                className="bg-white border border-neutral-200 rounded-lg px-3 py-2 text-xs font-medium text-neutral-700 focus:outline-none focus:border-indigo-500 cursor-pointer"
                                            >
                                                <option value="All">All Types</option>
                                                <option value="expenses">Expense</option>
                                                <option value="inventory">Inventory</option>
                                            </select>
                                        </div>
                                        <div className="flex items-center bg-neutral-100 p-1 rounded-lg border border-neutral-200">
                                            <button
                                                type="button"
                                                onClick={() => setVendorViewMode('list')}
                                                className={`p-1.5 rounded-md transition-all ${vendorViewMode === 'list' ? 'bg-white shadow-sm text-indigo-600' : 'text-neutral-500 hover:text-neutral-700'}`}
                                            >
                                                <List size={14} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setVendorViewMode('grid')}
                                                className={`p-1.5 rounded-md transition-all ${vendorViewMode === 'grid' ? 'bg-white shadow-sm text-indigo-600' : 'text-neutral-500 hover:text-neutral-700'}`}
                                            >
                                                <LayoutGrid size={14} />
                                            </button>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={activeVendorBulkAction !== null}
                                            onClick={() => handleVendorBulkActionClick('download')}
                                            className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {activeVendorBulkAction === 'download' ? (
                                                <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                                            ) : (
                                                <Download size={14} className="mr-1 shrink-0" />
                                            )}
                                            Template
                                        </button>
                                        <button
                                            type="button"
                                            disabled={activeVendorBulkAction !== null}
                                            onClick={() => handleVendorBulkActionClick('upload')}
                                            className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {activeVendorBulkAction === 'upload' ? (
                                                <Loader2 size={14} className="animate-spin mr-1 shrink-0" />
                                            ) : (
                                                <Upload size={14} className="mr-1 shrink-0" />
                                            )}
                                            Bulk Upload
                                        </button>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <button
                                                    type="button"
                                                    disabled={activeVendorBulkAction !== null}
                                                    className="h-9 border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-slate-800 font-semibold text-xs px-3 shadow-2xs rounded-xl whitespace-nowrap flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                                >
                                                    {activeVendorBulkAction && activeVendorBulkAction.startsWith('export') ? (
                                                        <Loader2 size={14} className="animate-spin shrink-0" />
                                                    ) : (
                                                        <Download size={14} className="shrink-0" />
                                                    )}
                                                    <span>Export</span>
                                                    <ChevronDown size={13} className="text-neutral-400" />
                                                </button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className="w-44 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-xl shadow-lg p-1 z-50">
                                                <DropdownMenuItem
                                                    onClick={() => handleVendorBulkActionClick('export', 'excel')}
                                                    disabled={activeVendorBulkAction !== null}
                                                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                                                >
                                                    <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" />
                                                    <span>Excel (.xlsx)</span>
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    onClick={() => handleVendorBulkActionClick('export', 'pdf')}
                                                    disabled={activeVendorBulkAction !== null}
                                                    className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                                                >
                                                    <FileText size={15} className="text-rose-600 dark:text-rose-400" />
                                                    <span>PDF (.pdf)</span>
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                        <button
                                            onClick={() => setShowVendorModal(true)}
                                            className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                                        >
                                            <Plus size={14} /> Add Vendor
                                        </button>
                                    </div>
                                </div>

                                <section className="space-y-4">
                                    {vendorViewMode === 'grid' ? (
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                            {vendors.map(vendor => (
                                                <div key={vendor.id} className="p-5 rounded-2xl bg-white border border-neutral-200 shadow-sm space-y-3">
                                                    <div className="flex justify-between items-start">
                                                        <div className="space-y-1">
                                                            <h4 className="font-bold text-neutral-900">{vendor.name}</h4>
                                                            <p className="text-[10px] font-mono text-neutral-400">{vendor.contact}</p>
                                                        </div>
                                                        <div className="flex flex-wrap items-center justify-end gap-1">
                                                            <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${vendor.status === 'Active' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-neutral-100 text-neutral-500'}`}>
                                                                {vendor.status}
                                                            </span>
                                                            {vendor._offlineSyncStatus === 'pending' && (
                                                                <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border bg-amber-50 text-amber-700 border-amber-200">
                                                                    Pending Sync
                                                                </span>
                                                            )}
                                                            {vendor._offlineSyncStatus === 'failed' && (
                                                                <span
                                                                    title={vendor._offlineSyncError || 'Synchronization failed'}
                                                                    className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border bg-rose-50 text-rose-700 border-rose-200"
                                                                >
                                                                    Sync Failed
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="pt-3 border-t border-neutral-100 flex justify-between items-center gap-2">
                                                        <div className="flex gap-1">
                                                            <button
                                                                onClick={() => handleViewVendor(vendor)}
                                                                className="p-1.5 rounded-lg bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 transition-all cursor-pointer inline-flex flex-shrink-0"
                                                                title="View Details"
                                                            >
                                                                <Eye size={13} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleStartEditVendor(vendor)}
                                                                className="p-1.5 rounded-lg bg-amber-50/50 hover:bg-amber-100 text-amber-600 transition-all cursor-pointer inline-flex flex-shrink-0"
                                                                title="Edit Vendor"
                                                            >
                                                                <Edit size={13} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteVendor(vendor)}
                                                                className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex flex-shrink-0"
                                                                title="Delete Vendor"
                                                            >
                                                                <Trash2 size={13} />
                                                            </button>
                                                        </div>
                                                        <div className="flex flex-col items-end">
                                                            <span className="text-[10px] font-bold text-neutral-500 uppercase leading-none mb-1">Total Paid</span>
                                                            <span className="font-mono text-emerald-600 font-bold leading-none">{formatCurrency(vendor.totalPaid)}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="p-5 rounded-2xl border bg-white border-neutral-200 shadow-sm">
                                            <div className="overflow-x-auto">
                                                <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-700">
                                                    <thead>
                                                        <tr className="border-b border-neutral-100 text-[10px] uppercase text-neutral-400 font-bold">
                                                            <th className="py-3 px-3">SR. NO.</th>
                                                            <th className="py-3 px-3">Name</th>
                                                            <th className="py-3 px-3">Contact</th>
                                                            <th className="py-3 px-3">Status</th>
                                                            <th className="py-3 px-3 text-right">Total Paid</th>
                                                            <th className="py-3 px-3 text-right">Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-neutral-100">
                                                        {vendors.map((vendor, idx) => {
                                                            const srNo = (vendorsPage - 1) * vendorsPageSize + idx + 1;
                                                            return (
                                                                <tr key={vendor.id} className="hover:bg-neutral-50/50">
                                                                    <td className="py-3 px-3 font-mono font-semibold text-neutral-500">{srNo}</td>
                                                                    <td className="py-3 px-3 font-semibold text-neutral-900">{vendor.name}</td>
                                                                    <td className="py-3 px-3 font-mono text-neutral-500">{vendor.contact}</td>
                                                                    <td className="py-3 px-3">
                                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                                            <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider ${vendor.status === 'Active' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-neutral-50 text-neutral-500 border-neutral-200'}`}>
                                                                                {vendor.status}
                                                                            </span>
                                                                            {vendor._offlineSyncStatus === 'pending' && (
                                                                                <span className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-amber-50 text-amber-700 border-amber-200">
                                                                                    Pending Sync
                                                                                </span>
                                                                            )}
                                                                            {vendor._offlineSyncStatus === 'failed' && (
                                                                                <span
                                                                                    title={vendor._offlineSyncError || 'Synchronization failed'}
                                                                                    className="inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider bg-rose-50 text-rose-700 border-rose-200"
                                                                                >
                                                                                    Sync Failed
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-3 px-3 text-right font-mono font-bold text-neutral-900">
                                                                        {formatCurrency(vendor.totalPaid)}
                                                                    </td>
                                                                    <td className="py-3 px-3 text-right">
                                                                        <div className="flex justify-end gap-1.5">
                                                                            <button onClick={() => handleViewVendor(vendor)} className="p-1.5 rounded-lg bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 transition-all cursor-pointer inline-flex" title="View Details">
                                                                                <Eye size={13} />
                                                                            </button>
                                                                            <button onClick={() => handleStartEditVendor(vendor)} className="p-1.5 rounded-lg bg-amber-50/50 hover:bg-amber-100 text-amber-600 transition-all cursor-pointer inline-flex" title="Edit Vendor">
                                                                                <Edit size={13} />
                                                                            </button>
                                                                            <button onClick={() => handleDeleteVendor(vendor)} className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex" title="Delete Vendor">
                                                                                <Trash2 size={13} />
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                        {vendors.length === 0 && (
                                                            <tr>
                                                                <td colSpan={6} className="py-8 text-center text-neutral-500 italic">No vendors found.</td>
                                                            </tr>
                                                        )}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                    {totalVendorsCount > 0 && (
                                        <Pagination
                                            page={vendorsPage}
                                            totalPages={totalVendorsPages}
                                            totalItems={totalVendorsCount}
                                            pageSize={vendorsPageSize}
                                            onPageChange={(newPage) => {
                                                setVendorsPage(newPage);
                                            }}
                                            className="mt-5 rounded-2xl border border-neutral-200"
                                        />
                                    )}
                                </section>
                            </motion.div>
                        )}

                        {vendorSubTab === 'payments' && (
                            <motion.div key="sub-payments" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <h3 className="font-bold text-sm uppercase tracking-wider text-neutral-900">Payment Records</h3>
                                    <button
                                        onClick={() => {
                                            setEditingPayment(null);
                                            setPaymentAmount('');
                                            setPaymentVendor(vendors[0]?.name || '');
                                            setPaymentDate(new Date().toISOString().split('T')[0]);
                                            setPaymentMethod('Debit Card');
                                            setPaymentExpenseId(expenses[0]?.id || '');
                                            setShowPaymentModal(true);
                                        }}
                                        className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                                    >
                                        <Plus size={14} /> Record Payment
                                    </button>
                                </div>
                                <div className="p-5 rounded-2xl border bg-white border-neutral-200 shadow-sm">
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-[850px] table-auto text-left text-xs text-neutral-700">
                                            <thead>
                                                <tr className="border-b border-neutral-100 text-[10px] uppercase text-neutral-400 font-bold">
                                                    <th className="py-3 px-3">SR. NO.</th>
                                                    <th className="py-3 px-3">Payment ID</th>
                                                    <th className="py-3 px-3">Vendor</th>
                                                    <th className="py-3 px-3">Amount</th>
                                                    <th className="py-3 px-3">Date</th>
                                                    <th className="py-3 px-3">Status</th>
                                                    <th className="py-3 px-3 text-right">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-neutral-100">
                                                {loadingPayments ? (
                                                    <tr>
                                                        <td colSpan={7} className="py-12 text-center">
                                                            <div className="flex flex-col items-center justify-center space-y-2">
                                                                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                                                                <span className="text-xs text-neutral-500 font-medium">Loading payments...</span>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    <>
                                                        {vendorPayments.map((pay, idx) => {
                                                            const srNo = (vendorPaymentsPage - 1) * vendorPaymentsPageSize + idx + 1;
                                                            return (
                                                                <tr key={`${pay.id}-${idx}`} className="hover:bg-neutral-50/50">
                                                                    <td className="py-3 px-3 font-mono font-semibold text-neutral-500">{srNo}</td>
                                                                    <td className="py-3 px-3 font-mono text-neutral-500">{pay.id}</td>
                                                                    <td className="py-3 px-3 font-semibold text-neutral-900">{pay.vendor}</td>
                                                                    <td className="py-3 px-3 font-mono font-bold text-neutral-900">
                                                                        {formatCurrency(pay.amount)}
                                                                    </td>
                                                                    <td className="py-3 px-3 font-mono text-neutral-500">{pay.date}</td>
                                                                    <td className="py-3 px-3">
                                                                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider ${pay.status === 'Paid' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                                                                            pay.status === 'Pending' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                                                                'bg-rose-50 text-rose-600 border-rose-200'
                                                                            }`}>
                                                                            {pay.status}
                                                                        </span>
                                                                    </td>
                                                                    <td className="py-3 px-3 text-right">
                                                                        <div className="flex justify-end gap-1.5">
                                                                            <ViewActionButton
                                                                                onClick={() => handleViewPayment(pay)}
                                                                                title="View Details"
                                                                                size={13}
                                                                            />
                                                                            {pay.status === 'Pending' || pay.status === 'Paid' ? (
                                                                                <button
                                                                                    onClick={() => handleStartEditPayment(pay)}
                                                                                    className="p-1.5 rounded-lg bg-cyan-50/50 hover:bg-cyan-100 text-cyan-600 transition-all cursor-pointer inline-flex"
                                                                                    title="Edit"
                                                                                >
                                                                                    <Edit size={13} />
                                                                                </button>
                                                                            ) : (
                                                                                <button
                                                                                    className="p-1.5 rounded-lg bg-neutral-50 text-neutral-350 inline-flex cursor-not-allowed"
                                                                                    title="Edit not allowed for Cancelled payments"
                                                                                    disabled
                                                                                >
                                                                                    <Edit size={13} />
                                                                                </button>
                                                                            )}
                                                                            <button
                                                                                onClick={() => handleDeletePayment(pay.id)}
                                                                                className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex"
                                                                                title="Delete Payment"
                                                                            >
                                                                                <Trash2 size={13} />
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                        {vendorPayments.length === 0 && (
                                                            <tr>
                                                                <td colSpan={7} className="py-8 text-center text-neutral-500 italic">No vendor payments recorded.</td>
                                                            </tr>
                                                        )}
                                                    </>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                    {totalVendorPaymentsCount > 0 && (
                                        <Pagination
                                            page={vendorPaymentsPage}
                                            totalPages={totalVendorPaymentsPages}
                                            totalItems={totalVendorPaymentsCount}
                                            pageSize={vendorPaymentsPageSize}
                                            onPageChange={(newPage) => {
                                                setVendorPaymentsPage(newPage);
                                            }}
                                            className="mt-5 rounded-2xl border border-neutral-200"
                                        />
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            <Sheet open={showExpenseModal} onOpenChange={(open) => { if (!open) handleCloseExpenseModal(); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            {editingExpense ? 'Edit Expense' : 'Record Expense'}
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody>
                        <form onSubmit={handleRecordExpense} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Amount ($)</label>
                                    <input type="number" required min="0.01" step="0.01" value={newExpAmount} onChange={e => setNewExpAmount(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Date</label>
                                    <input type="date" required value={newExpDate} onChange={e => setNewExpDate(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Category</label>
                                    {dropdownCategories.length === 0 ? (
                                        <div className="text-[10px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl p-2 font-semibold leading-tight flex items-start gap-1">
                                            <AlertCircle size={12} className="shrink-0 mt-0.5" />
                                            <span>No categories found. Please create expense category first.</span>
                                        </div>
                                    ) : (
                                        <select
                                            value={selectedCategoryId}
                                            onChange={e => setSelectedCategoryId(Number(e.target.value))}
                                            className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                                        >
                                            {dropdownCategories.map(c => (
                                                <option key={c.id} value={c.id}>
                                                    {c.name}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Status</label>
                                    <select value={newExpStatus} onChange={e => setNewExpStatus(e.target.value as 'Paid' | 'Pending')} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                        <option value="Paid">Paid</option>
                                        <option value="Pending">Pending</option>
                                    </select>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] uppercase font-bold text-neutral-400">Vendor (Optional)</label>
                                <select value={newExpVendor} onChange={e => setNewExpVendor(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                    <option value="">No vendor / Direct</option>
                                    {vendors.map(v => <option key={v.id} value={v.name}>{v.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] uppercase font-bold text-neutral-400">Description</label>
                                <textarea required rows={2} value={newExpDesc} onChange={e => setNewExpDesc(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                            </div>
                            <div className="pt-2 flex gap-3">
                                <button
                                    type="button"
                                    disabled={submittingExpense}
                                    onClick={handleCloseExpenseModal}
                                    className="flex-1 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-700 font-bold text-xs hover:bg-neutral-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingExpense}
                                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {submittingExpense ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        'Save Expense'
                                    )}
                                </button>
                            </div>
                        </form>
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <Sheet open={!!selectedExpense} onOpenChange={(open) => { if (!open) setSelectedExpense(null); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest font-mono block">Expense Details</span>
                            <span className="flex items-center gap-2">
                                {selectedExpense?.id}
                                {loadingDetail && <Loader2 className="animate-spin text-indigo-600 h-4.5 w-4.5" />}
                            </span>
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody>
                        {loadingDetail ? (
                            <div className="flex flex-col items-center justify-center py-12 space-y-3">
                                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                                <p className="text-xs text-neutral-500 font-medium">Loading details...</p>
                            </div>
                        ) : selectedExpense ? (
                            <DetailViewBody showClose={false}>
                                <DetailViewGrid>
                                    <DetailViewField label="Total Amount" value={formatCurrency(selectedExpense.amount)} variant="highlight" fullWidth />
                                    <DetailViewField
                                        label="Status"
                                        value={selectedExpense.status}
                                        variant="badge"
                                        badgeActive={selectedExpense.status === 'Paid'}
                                    />
                                    <DetailViewField label="Date" value={selectedExpense.date} variant="mono" />
                                    <DetailViewField label="Category" value={selectedExpense.category} />
                                    <DetailViewField label="Vendor" value={selectedExpense.vendor || 'N/A'} />
                                    {selectedExpense._offlineSyncStatus && (
                                        <DetailViewField
                                            label="Sync Status"
                                            value={selectedExpense._offlineSyncStatus === 'failed' ? 'Sync Failed' : 'Pending Sync'}
                                            variant="badge"
                                            badgeActive={false}
                                        />
                                    )}
                                </DetailViewGrid>
                                <div className="space-y-1">
                                    <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">Description</span>
                                    <p className="text-sm text-neutral-800 bg-neutral-50 p-3 rounded-lg border border-neutral-100"><ExpandableText text={selectedExpense.description} maxLength={100} /></p>
                                </div>
                            </DetailViewBody>
                        ) : null}
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <Sheet open={showCategoryModal} onOpenChange={(open) => { if (!open) handleCloseCategoryModal(); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            {editingCategory ? 'Edit Category' : 'Add Category'}
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody>
                        <form onSubmit={handleAddCategory} className="space-y-4">
                            {loadingCatDetail ? (
                                <div className="flex flex-col items-center justify-center py-10 space-y-2">
                                    <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                                    <span className="text-xs text-neutral-500 font-semibold">Loading category details...</span>
                                </div>
                            ) : (
                                <>
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-neutral-400">Category Name</label>
                                        <input type="text" required value={newCatName} onChange={e => setNewCatName(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-neutral-400">Description</label>
                                        <textarea rows={2} required value={newCatDesc} onChange={e => setNewCatDesc(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                    </div>
                                    {editingCategory && (
                                        <div className="flex items-center justify-between pt-2">
                                            <div className="space-y-0.5">
                                                <label className="text-[10px] uppercase font-bold text-neutral-400">Status</label>
                                                <p className="text-xs text-neutral-500 font-medium">{newCatStatus ? 'Active' : 'Inactive'}</p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setNewCatStatus(!newCatStatus)}
                                                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${newCatStatus ? 'bg-emerald-500' : 'bg-neutral-200'}`}
                                            >
                                                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${newCatStatus ? 'translate-x-4' : 'translate-x-1'}`} />
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                            <div className="pt-2 flex gap-3">
                                <button
                                    type="button"
                                    disabled={submittingCategory || loadingCatDetail}
                                    onClick={handleCloseCategoryModal}
                                    className="flex-1 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-700 font-bold text-xs hover:bg-neutral-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingCategory || loadingCatDetail}
                                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    {submittingCategory ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        editingCategory ? 'Save Changes' : 'Add Category'
                                    )}
                                </button>
                            </div>
                        </form>
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <Sheet open={showViewCategoryModal} onOpenChange={(open) => { if (!open) setShowViewCategoryModal(false); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            View Category
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody>
                        {loadingCatDetail ? (
                            <div className="flex flex-col items-center justify-center py-12 space-y-3">
                                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                                <p className="text-xs text-neutral-500 font-medium">Loading details...</p>
                            </div>
                        ) : selectedViewCategory ? (
                            <DetailViewBody showClose={false}>
                                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-center space-y-1">
                                    <h4 className="text-lg font-bold text-neutral-900">{selectedViewCategory.name}</h4>
                                </div>
                                <DetailViewGrid>
                                    <DetailViewField
                                        label="Status"
                                        value={selectedViewCategory.is_active ? 'Active' : 'Inactive'}
                                        variant="badge"
                                        badgeActive={!!selectedViewCategory.is_active}
                                    />
                                    {selectedViewCategory._offlineSyncStatus && (
                                        <DetailViewField
                                            label="Sync Status"
                                            value={selectedViewCategory._offlineSyncStatus === 'failed' ? 'Sync Failed' : 'Pending Sync'}
                                            variant="badge"
                                            badgeActive={false}
                                        />
                                    )}
                                    <DetailViewField label="Description" value={<ExpandableText text={selectedViewCategory.description} maxLength={100} />} fullWidth />
                                    <DetailViewField label="Created At" value={formatDetailDate(selectedViewCategory.created_at)} variant="mono" />
                                    <DetailViewField label="Updated At" value={formatDetailDate(selectedViewCategory.updated_at)} variant="mono" />
                                </DetailViewGrid>
                            </DetailViewBody>
                        ) : null}
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <Sheet open={showViewVendorModal} onOpenChange={(open) => { if (!open) setShowViewVendorModal(false); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            View Vendor
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody>
                        {loadingVendorDetail ? (
                            <div className="flex flex-col items-center justify-center py-12 space-y-3">
                                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                                <p className="text-xs text-neutral-500 font-medium">Loading details...</p>
                            </div>
                        ) : selectedVendor ? (
                            <DetailViewBody showClose={false}>
                                <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 text-center space-y-1">
                                    <h4 className="text-lg font-bold text-neutral-900">{selectedVendor.name}</h4>
                                </div>
                                <DetailViewGrid>
                                    <DetailViewField
                                        label="Status"
                                        value={selectedVendor.is_active ? 'Active' : 'Inactive'}
                                        variant="badge"
                                        badgeActive={!!selectedVendor.is_active}
                                    />
                                    {selectedVendor._offlineSyncStatus && (
                                        <DetailViewField
                                            label="Sync Status"
                                            value={selectedVendor._offlineSyncStatus === 'failed' ? 'Sync Failed' : 'Pending Sync'}
                                            variant="badge"
                                            badgeActive={false}
                                        />
                                    )}
                                    <DetailViewField label="Vendor Type" value={selectedVendor.vendor_type} />
                                    <DetailViewField label="Contact Person" value={selectedVendor.contact_person} />
                                    <DetailViewField label="Phone" value={selectedVendor.phone} variant="mono" />
                                    <DetailViewField label="Email" value={selectedVendor.email} fullWidth />
                                    <DetailViewField label="Address" value={<ExpandableText text={selectedVendor.address} maxLength={100} />} fullWidth />
                                    <DetailViewField label="GST Number" value={selectedVendor.gst_number} variant="highlight" />
                                    <DetailViewField label="Service Type" value={selectedVendor.service_type} />
                                    <DetailViewField label="Created At" value={formatDetailDate(selectedVendor.created_at)} variant="mono" />
                                    <DetailViewField label="Updated At" value={formatDetailDate(selectedVendor.updated_at)} variant="mono" />
                                </DetailViewGrid>
                            </DetailViewBody>
                        ) : null}
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <Sheet open={showVendorModal} onOpenChange={(open) => { if (!open) handleCloseVendorModal(); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            {editingVendor ? 'Edit Vendor' : 'Add Vendor'}
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody>
                        <form onSubmit={handleSaveVendor} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Vendor Name</label>
                                    <input type="text" required value={newVenName} onChange={e => setNewVenName(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Vendor Type</label>
                                    <select required value={newVenType} onChange={e => setNewVenType(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                        <option value="expenses">Expense</option>
                                        <option value="inventory">Inventory</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Contact Person</label>
                                    <input type="text" required value={newVenContactPerson} onChange={e => setNewVenContactPerson(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Service Type</label>
                                    <input type="text" required placeholder="e.g. Utilities, Maintenance" value={newVenServiceType} onChange={e => setNewVenServiceType(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Phone</label>
                                    <input
                                        type="text"
                                        required
                                        value={newVenPhone}
                                        onChange={e => {
                                            let raw = e.target.value;
                                            if (raw.startsWith('+')) {
                                                raw = '+' + raw.slice(1).replace(/\D/g, '');
                                            } else {
                                                raw = raw.replace(/\D/g, '');
                                            }
                                            const v = raw.slice(0, 13);
                                            setNewVenPhone(v);
                                            if (venPhoneError) setVenPhoneError(null);
                                        }}
                                        maxLength={13}
                                        placeholder="e.g. +919869523859"
                                        className={`w-full bg-white border rounded-xl px-3 py-2 text-xs focus:outline-none ${venPhoneError ? 'border-rose-400 focus:border-rose-500' : 'border-neutral-200 focus:border-indigo-500'}`}
                                    />
                                    {venPhoneError && <p className="text-[10px] text-rose-500 font-medium mt-0.5">{venPhoneError}</p>}
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Email</label>
                                    <input type="email" required value={newVenEmail} onChange={e => setNewVenEmail(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">GST Number</label>
                                    <input type="text" required value={newVenGst} onChange={e => { const v = e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15); setNewVenGst(v); if (venGstError) setVenGstError(null); }} maxLength={15} placeholder="e.g. 22AAAAA0000A1Z5" className={`w-full bg-white border rounded-xl px-3 py-2 text-xs focus:outline-none ${venGstError ? 'border-rose-400 focus:border-rose-500' : 'border-neutral-200 focus:border-indigo-500'}`} />
                                    {venGstError && <p className="text-[10px] text-rose-500 font-medium mt-0.5">{venGstError}</p>}
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Address</label>
                                    <input type="text" required value={newVenAddress} onChange={e => setNewVenAddress(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                            </div>
                            {editingVendor && (
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-neutral-400">Status</label>
                                    <select
                                        value={newVenStatus ? 'Active' : 'Inactive'}
                                        onChange={e => setNewVenStatus(e.target.value === 'Active')}
                                        className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-medium text-neutral-800"
                                    >
                                        <option value="Active">Active</option>
                                        <option value="Inactive">Inactive</option>
                                    </select>
                                </div>
                            )}
                            <div className="pt-2 flex gap-3">
                                <button
                                    type="button"
                                    disabled={submittingVendor}
                                    onClick={handleCloseVendorModal}
                                    className="flex-1 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-700 font-bold text-xs hover:bg-neutral-100 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingVendor}
                                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                >
                                    {submittingVendor || loadingEditVendor ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        editingVendor ? 'Save Changes' : 'Add Vendor'
                                    )}
                                </button>
                            </div>
                        </form>
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <Sheet open={!!selectedPayment} onOpenChange={(open) => { if (!open) setSelectedPayment(null); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest font-mono block">Payment Details</span>
                            <span className="flex items-center gap-2">
                                {selectedPayment?.id}
                                {loadingPaymentDetail && <Loader2 className="animate-spin text-indigo-600 h-4.5 w-4.5" />}
                            </span>
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody>
                        {loadingPaymentDetail ? (
                            <div className="flex flex-col items-center justify-center py-12 space-y-3">
                                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                                <p className="text-xs text-neutral-500 font-medium">Loading details...</p>
                            </div>
                        ) : selectedPayment ? (
                            <DetailViewBody showClose={false}>
                                <DetailViewGrid>
                                    <DetailViewField label="Total Amount" value={formatCurrency(selectedPayment.amount)} variant="highlight" fullWidth />
                                    <DetailViewField
                                        label="Status"
                                        value={selectedPayment.status}
                                        variant="badge"
                                        badgeActive={selectedPayment.status === 'Paid'}
                                    />
                                    <DetailViewField label="Date" value={selectedPayment.date} variant="mono" />
                                    <DetailViewField label="Vendor" value={selectedPayment.vendor} />
                                    {selectedPayment.paymentMethod && (
                                        <DetailViewField label="Payment Method" value={selectedPayment.paymentMethod} />
                                    )}
                                    {selectedPayment.expenseRef && (
                                        <DetailViewField label="Expense Ref" value={selectedPayment.expenseRef} variant="highlight" />
                                    )}
                                    {selectedPayment.createdAt && (
                                        <DetailViewField label="Created At" value={formatDetailDate(selectedPayment.createdAt)} variant="mono" fullWidth />
                                    )}
                                </DetailViewGrid>
                            </DetailViewBody>
                        ) : null}
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <Sheet open={showPaymentModal} onOpenChange={(open) => { if (!open) setShowPaymentModal(false); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle>
                            {editingPayment ? 'Edit Vendor Payment' : 'Record Vendor Payment'}
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody>
                        <form onSubmit={handleSavePayment} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-[9px] uppercase font-bold text-neutral-400">Vendor</label>
                                <select value={paymentVendor} onChange={e => { setPaymentVendor(e.target.value); setPaymentExpenseId(''); }} className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                    <option value="">Select Vendor</option>
                                    {vendors.map(v => <option key={v.id} value={v.name}>{v.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] uppercase font-bold text-neutral-400">Related Expense</label>
                                {!paymentVendor ? (
                                    <div className="text-[10px] text-amber-600 bg-amber-50 border border-amber-100 rounded-xl p-2 font-semibold leading-tight">
                                        Please select a vendor first.
                                    </div>
                                ) : vendorFilteredExpenses.length === 0 ? (
                                    <div className="text-[10px] text-rose-600 bg-rose-50 border border-rose-100 rounded-xl p-2 font-semibold leading-tight">
                                        No expenses found for this vendor.
                                    </div>
                                ) : (
                                    <select
                                        value={paymentExpenseId}
                                        onChange={e => {
                                            const selectedExpId = e.target.value;
                                            setPaymentExpenseId(selectedExpId);
                                            const selectedExp = expenses.find(exp => exp.id === selectedExpId);
                                            if (selectedExp) {
                                                setPaymentAmount(String(selectedExp.amount));
                                            }
                                        }}
                                        className="w-full bg-white border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500"
                                        required
                                    >
                                        <option value="">Select Expense</option>
                                        {vendorFilteredExpenses.map(exp => (
                                            <option key={exp.id} value={exp.id}>
                                                {exp.id} - {formatCurrency(exp.amount)} ({exp.description})
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] uppercase font-bold text-neutral-400">Payment Date</label>
                                <input type="date" required value={paymentDate} onChange={e => setPaymentDate(e.target.value)} className="w-full bg-white border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 font-medium focus:outline-none focus:border-indigo-500" />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[9px] uppercase font-bold text-neutral-400">Payment Method</label>
                                <select
                                    value={normalizeVendorPaymentMethod(paymentMethod)}
                                    onChange={e => setPaymentMethod(e.target.value)}
                                    className="w-full bg-white border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 font-medium focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20 leading-relaxed cursor-pointer shadow-sm transition-all text-ellipsis overflow-hidden whitespace-nowrap"
                                >
                                    <option value="Debit Card" className="py-2 px-3 text-neutral-800 bg-white">Debit Card</option>
                                    <option value="Credit Card" className="py-2 px-3 text-neutral-800 bg-white">Credit Card</option>
                                    <option value="Prepaid Card" className="py-2 px-3 text-neutral-800 bg-white">Prepaid Card</option>
                                    <option value="Bank Transfer – NEFT" className="py-2 px-3 text-neutral-800 bg-white">Bank Transfer – NEFT</option>
                                    <option value="Bank Transfer – RTGS" className="py-2 px-3 text-neutral-800 bg-white">Bank Transfer – RTGS</option>
                                    <option value="Bank Transfer – IMPS" className="py-2 px-3 text-neutral-800 bg-white">Bank Transfer – IMPS</option>
                                    <option value="Net Banking" className="py-2 px-3 text-neutral-800 bg-white">Net Banking</option>
                                    <option value="UPI / BHIM Pay" className="py-2 px-3 text-neutral-800 bg-white">UPI / BHIM Pay</option>
                                    <option value="Cash" className="py-2 px-3 text-neutral-800 bg-white">Cash</option>
                                </select>
                            </div>
                            <div className="pt-2 flex gap-3">
                                <button type="button" onClick={() => setShowPaymentModal(false)} className="flex-1 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-700 font-bold text-xs hover:bg-neutral-100">Cancel</button>
                                <button
                                    type="submit"
                                    disabled={submittingPayment}
                                    className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {submittingPayment ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        'Save Payment'
                                    )}
                                </button>
                            </div>
                        </form>
                    </SheetBody>
                </SheetContent>
            </Sheet>

            {/* View All Categories Summary Sheet */}
            <Sheet open={showAllCategoriesModal} onOpenChange={(open) => { if (!open) setShowAllCategoriesModal(false); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle className="flex items-center gap-2">
                            <List size={18} className="text-indigo-600" />
                            Expenses by Category Summary ({sortedCategories.length})
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody className="space-y-4 flex flex-col justify-between h-full">
                        <div className="space-y-4">
                            <div className="relative">
                                <Search size={14} className="absolute left-3.5 top-3 text-neutral-400" />
                                <input
                                    type="text"
                                    placeholder="Search category..."
                                    value={allCategoriesSearch}
                                    onChange={(e) => {
                                        setAllCategoriesSearch(e.target.value);
                                        setDrawerCatPage(1);
                                    }}
                                    className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div className="space-y-2">
                                {pagedCategories.map((cat, idx) => (
                                    <div key={idx} className="flex justify-between items-center p-3 bg-neutral-50 rounded-xl border border-neutral-100 hover:bg-neutral-100/80 transition-colors">
                                        <div>
                                            <p className="text-xs font-bold text-neutral-800 capitalize">{cat.name}</p>
                                            <p className="text-[11px] text-neutral-500">{cat.count} {cat.count === 1 ? 'record' : 'records'}</p>
                                        </div>
                                        <p className="text-xs font-bold text-neutral-900 font-mono">{formatCurrency(cat.total_amount)}</p>
                                    </div>
                                ))}
                                {filteredAllCategories.length === 0 && (
                                    <p className="text-xs text-neutral-400 italic text-center py-8">No categories found matching "{allCategoriesSearch}"</p>
                                )}
                            </div>
                        </div>

                        {filteredAllCategories.length > 0 && (
                            <Pagination
                                page={drawerCatPage}
                                totalPages={catTotalPages}
                                totalItems={filteredAllCategories.length}
                                pageSize={10}
                                onPageChange={setDrawerCatPage}
                                className="mt-4 pt-3 border-t border-neutral-100"
                            />
                        )}
                    </SheetBody>
                </SheetContent>
            </Sheet>

            {/* View All Vendors Summary Sheet */}
            <Sheet open={showAllVendorsModal} onOpenChange={(open) => { if (!open) setShowAllVendorsModal(false); }}>
                <SheetContent>
                    <SheetHeader>
                        <SheetTitle className="flex items-center gap-2">
                            <Building size={18} className="text-indigo-600" />
                            Expenses by Vendor Summary ({sortedVendors.length})
                        </SheetTitle>
                        <SheetCloseButton />
                    </SheetHeader>
                    <SheetBody className="space-y-4 flex flex-col justify-between h-full">
                        <div className="space-y-4">
                            <div className="relative">
                                <Search size={14} className="absolute left-3.5 top-3 text-neutral-400" />
                                <input
                                    type="text"
                                    placeholder="Search vendor..."
                                    value={allVendorsSearch}
                                    onChange={(e) => {
                                        setAllVendorsSearch(e.target.value);
                                        setDrawerVenPage(1);
                                    }}
                                    className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-neutral-900 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div className="space-y-2">
                                {pagedVendors.map((ven, idx) => (
                                    <div key={idx} className="flex justify-between items-center p-3 bg-neutral-50 rounded-xl border border-neutral-100 hover:bg-neutral-100/80 transition-colors">
                                        <div>
                                            <p className="text-xs font-bold text-neutral-800">{ven.name}</p>
                                            <p className="text-[11px] text-neutral-500">{ven.count} {ven.count === 1 ? 'record' : 'records'}</p>
                                        </div>
                                        <p className="text-xs font-bold text-neutral-900 font-mono">{formatCurrency(ven.total_amount)}</p>
                                    </div>
                                ))}
                                {filteredAllVendors.length === 0 && (
                                    <p className="text-xs text-neutral-400 italic text-center py-8">No vendors found matching "{allVendorsSearch}"</p>
                                )}
                            </div>
                        </div>

                        {filteredAllVendors.length > 0 && (
                            <Pagination
                                page={drawerVenPage}
                                totalPages={venTotalPages}
                                totalItems={filteredAllVendors.length}
                                pageSize={10}
                                onPageChange={setDrawerVenPage}
                                className="mt-4 pt-3 border-t border-neutral-100"
                            />
                        )}
                    </SheetBody>
                </SheetContent>
            </Sheet>

            <AnimatePresence>
                {expenseToDelete && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 backdrop-blur-sm p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 15 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 15 }}
                            className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-2xl border border-neutral-200"
                        >
                            <div className="flex items-center gap-3 text-rose-600">
                                <div className="p-3 bg-rose-50 rounded-xl">
                                    <AlertCircle size={24} />
                                </div>
                                <h3 className="font-bold text-lg text-neutral-900">Confirm Deletion</h3>
                            </div>
                            <p className="text-sm text-neutral-600 leading-relaxed pl-1">
                                Are you sure you want to delete this expense record? This action cannot be undone.
                            </p>
                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    onClick={() => setExpenseToDelete(null)}
                                    className="px-5 py-2.5 bg-neutral-50 border border-neutral-200 text-neutral-700 hover:bg-neutral-100 rounded-xl text-xs font-bold transition-all cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => {
                                        handleDeleteExpense(expenseToDelete);
                                        setExpenseToDelete(null);
                                    }}
                                    className="px-5 py-2.5 bg-rose-600 text-white hover:bg-rose-700 shadow-md shadow-rose-200 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2"
                                >
                                    <Trash2 size={14} /> Delete
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <ConfirmDeleteDialog
                open={categoryToDelete !== null}
                title="Delete Expense Category"
                description="Are you sure you want to delete this expense category? This action cannot be undone."
                itemLabel={categoryToDelete?.name}
                confirmLabel="Yes"
                cancelLabel="No"
                isDeleting={isDeletingCategory}
                onConfirm={handleConfirmDeleteCategory}
                onCancel={() => setCategoryToDelete(null)}
            />

        </ResponsiveLayout>
    );
};
export default ExpensesPage;
