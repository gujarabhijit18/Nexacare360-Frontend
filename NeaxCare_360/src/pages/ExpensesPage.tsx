import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Wallet,
    Plus,
    Search,
    Eye,
    Trash2,
    X,
    CreditCard,
    Building,
    List,
    Check,
    AlertCircle,
    TrendingDown,
    Filter,
    Edit,
    Ban,
    Loader2,
    ChevronLeft,
    ChevronRight
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { createExpenseApi, getApiErrorMessage, listExpenseCategoriesApi, listExpenseVendorsApi, listExpensesApi, listVendorPaymentsApi, createExpenseCategoryApi } from '@/api/api';


interface Expense {
    id: string;
    amount: number;
    category: string;
    date: string;
    description: string;
    status: 'Pending' | 'Paid' | 'Cancelled';
    vendor?: string;
}

interface ExpenseCategory {
    id: string;
    name: string;
    description: string;
    status?: 'Active' | 'Inactive';
}

interface Vendor {
    id: string;
    name: string;
    contact: string;
    status: 'Active' | 'Inactive';
    totalPaid: number;
}

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(isNaN(amount) ? 0 : amount);
};

export const ExpensesPage: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'history' | 'categories' | 'vendors'>('history');

    // Core State
    const [expenses, setExpenses] = useState<Expense[]>([
        { id: 'EXP-101', amount: 4500, category: 'Salary', date: '2026-06-01', description: 'June Payroll Base', status: 'Paid' },
        { id: 'EXP-102', amount: 850, category: 'Utilities', date: '2026-06-05', description: 'Electric Bill', status: 'Paid', vendor: 'City Energy' },
        { id: 'EXP-103', amount: 1200, category: 'Maintenance', date: '2026-06-10', description: 'Plumbing repair', status: 'Pending' }
    ]);
    const [categories, setCategories] = useState<ExpenseCategory[]>([]);
    const [allCategories, setAllCategories] = useState<ExpenseCategory[]>([]);
    const [vendors, setVendors] = useState<Vendor[]>([]);

    // Categories Pagination
    const [categoriesPage, setCategoriesPage] = useState(1);
    const [totalCategoriesPages, setTotalCategoriesPages] = useState(1);
    const [totalCategoriesCount, setTotalCategoriesCount] = useState(0);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');

    // Modals
    const [showExpenseModal, setShowExpenseModal] = useState(false);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [showVendorModal, setShowVendorModal] = useState(false);
    const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    const triggerToast = (message: string, type: 'success' | 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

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

    // Form States - Vendor
    const [newVenName, setNewVenName] = useState('');
    const [newVenContact, setNewVenContact] = useState('');

    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
    const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
    const [submittingExpense, setSubmittingExpense] = useState(false);
    const [submittingCategory, setSubmittingCategory] = useState(false);
    const [loadingMetadata, setLoadingMetadata] = useState(false);
    const [loadingExpenses, setLoadingExpenses] = useState(false);
    const [loadingPayments, setLoadingPayments] = useState(false);

    const fetchCategoriesData = useCallback(async (page: number) => {
        setLoadingMetadata(true);
        try {
            const catRes = await listExpenseCategoriesApi({ page, size: 20 });
            if (catRes?.success && catRes?.data) {
                const items = Array.isArray(catRes.data) ? catRes.data : (catRes.data?.items || []);
                const mapped = items.map((c: any) => ({
                    id: `CAT-${c.id}`,
                    name: c.name,
                    description: c.description || '—',
                    status: c.is_active === false ? 'Inactive' as const : 'Active' as const
                }));
                setCategories(mapped);
                
                if (catRes.data && !Array.isArray(catRes.data)) {
                    setCategoriesPage(catRes.data.page || page);
                    setTotalCategoriesPages(catRes.data.pages || 1);
                    setTotalCategoriesCount(catRes.data.total || 0);
                } else {
                    setTotalCategoriesPages(1);
                    setTotalCategoriesCount(items.length);
                }
            } else {
                setCategories([]);
                setTotalCategoriesPages(1);
                setTotalCategoriesCount(0);
            }
        } catch (err) {
            console.error('Failed to load expense categories:', err);
        } finally {
            setLoadingMetadata(false);
        }
    }, []);

    useEffect(() => {
        fetchCategoriesData(categoriesPage);
    }, [categoriesPage, fetchCategoriesData]);

    useEffect(() => {
        const fetchAllData = async () => {
            setLoadingExpenses(true);
            setLoadingPayments(true);
            try {
                const [allCatRes, venRes, expRes, payRes] = await Promise.all([
                    listExpenseCategoriesApi({ page: 1, size: 100 }),
                    listExpenseVendorsApi({ page: 1, size: 100 }),
                    listExpensesApi({ page: 1, size: 100, sort_by: 'created_at', sort_order: 'desc' }),
                    listVendorPaymentsApi({ page: 1, size: 100 })
                ]);
                
                if (allCatRes?.success && allCatRes?.data) {
                    const items = Array.isArray(allCatRes.data) ? allCatRes.data : (allCatRes.data?.items || []);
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
                }

                // Make sure to commit vendors with resolved totalPaid back to state
                if (loadedVendors.length > 0) {
                    setVendors(loadedVendors);
                }

                if (expRes?.success && expRes?.data) {
                    const items = Array.isArray(expRes.data) ? expRes.data : (expRes.data?.items || []);
                    const mapped = items.map((e: any) => ({
                        id: `EXP-${e.id}`,
                        amount: Number(e.amount),
                        category: e.category?.name || 'Other',
                        date: e.expense_date,
                        description: e.description,
                        status: (e.status === 'Paid' ? 'Paid' : e.status === 'Cancelled' ? 'Cancelled' : 'Pending') as 'Paid' | 'Pending' | 'Cancelled',
                        vendor: e.vendor?.name || undefined
                    }));
                    setExpenses(mapped);
                }
            } catch (err) {
                console.error('Failed to load expense page data:', err);
            } finally {
                setLoadingExpenses(false);
                setLoadingPayments(false);
            }
        };
        fetchAllData();
    }, []);


    // Vendor Payments States
    const [vendorPayments, setVendorPayments] = useState<any[]>([
        { id: 'VPM-101', vendor: 'City Energy', amount: 850, date: '2026-06-05', status: 'Paid' },
        { id: 'VPM-102', vendor: 'MedTech Supplies Inc', amount: 12000, date: '2026-06-08', status: 'Paid' },
        { id: 'VPM-103', vendor: 'City Energy', amount: 450, date: '2026-06-12', status: 'Pending' }
    ]);
    const [selectedPayment, setSelectedPayment] = useState<any | null>(null);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [editingPayment, setEditingPayment] = useState<any | null>(null);

    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentVendor, setPaymentVendor] = useState('');
    const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [paymentStatus, setPaymentStatus] = useState<'Pending' | 'Paid'>('Pending');

    const filteredExpenses = useMemo(() => {
        return expenses.filter(exp => {
            if (searchQuery && !exp.description.toLowerCase().includes(searchQuery.toLowerCase())) return false;
            if (categoryFilter !== 'All' && exp.category !== categoryFilter) return false;
            if (statusFilter !== 'All' && exp.status !== statusFilter) return false;
            return true;
        }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [expenses, searchQuery, categoryFilter, statusFilter]);

    const handleRecordExpense = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newExpAmount || Number(newExpAmount) <= 0) {
            triggerToast('Valid amount is required', 'error');
            return;
        }
        if (!newExpDesc) {
            triggerToast('Description is required', 'error');
            return;
        }

        if (editingExpense) {
            setExpenses(prev => prev.map(exp => exp.id === editingExpense.id ? {
                ...exp,
                amount: Number(newExpAmount),
                category: newExpCategory,
                date: newExpDate,
                description: newExpDesc,
                status: newExpStatus as 'Pending' | 'Paid' | 'Cancelled',
                vendor: newExpVendor || undefined
            } : exp));
            triggerToast('Expense updated successfully', 'success');

            setShowExpenseModal(false);
            setEditingExpense(null);
            setNewExpAmount('');
            setNewExpDesc('');
            setNewExpVendor('');
        } else {
            // Find category_id and vendor_id
            const catObj = allCategories.find(c => c.name === newExpCategory);
            if (!catObj) {
                triggerToast('Expense category is required. Please select a valid category.', 'error');
                return;
            }
            const categoryId = Number(catObj.id.replace('CAT-', ''));

            const venObj = newExpVendor ? vendors.find(v => v.name === newExpVendor) : null;
            const vendorId = venObj ? Number(venObj.id.replace('VND-', '')) : null;

            setSubmittingExpense(true);
            try {
                const res = await createExpenseApi({
                    category_id: categoryId,
                    vendor_id: vendorId,
                    amount: Number(newExpAmount),
                    description: newExpDesc,
                    expense_date: newExpDate,
                    status: newExpStatus
                });

                if (res?.success && res?.data) {
                    const createdItem = res.data;
                    const exp: Expense = {
                        id: `EXP-${createdItem.id}`,
                        amount: Number(createdItem.amount),
                        category: createdItem.category?.name || newExpCategory,
                        date: createdItem.expense_date,
                        description: createdItem.description,
                        status: createdItem.status as 'Pending' | 'Paid' | 'Cancelled',
                        vendor: createdItem.vendor?.name || newExpVendor || undefined
                    };
                    setExpenses(prev => [exp, ...prev]);

                    if (createdItem.status === 'Paid' && createdItem.vendor?.name) {
                        const vendorName = createdItem.vendor.name;
                        setVendors(prev => prev.map(v => v.name === vendorName ? { ...v, totalPaid: v.totalPaid + Number(createdItem.amount) } : v));
                    }
                    triggerToast('Expense recorded successfully', 'success');

                    setShowExpenseModal(false);
                    setEditingExpense(null);
                    setNewExpAmount('');
                    setNewExpDesc('');
                    setNewExpVendor('');
                } else {
                    triggerToast('Failed to record expense. Please try again.', 'error');
                }
            } catch (err) {
                console.error('Failed to create expense:', err);
                triggerToast(getApiErrorMessage(err), 'error');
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
    };

    const handleStartEditExpense = (exp: Expense) => {
        setEditingExpense(exp);
        setNewExpAmount(String(exp.amount));
        setNewExpCategory(exp.category);
        setNewExpDate(exp.date);
        setNewExpDesc(exp.description);
        setNewExpStatus(exp.status as 'Pending' | 'Paid');
        setNewExpVendor(exp.vendor || '');
        setShowExpenseModal(true);
    };

    const handleVoidExpense = (id: string) => {
        setExpenses(prev => prev.map(e => e.id === id ? { ...e, status: 'Cancelled' as const } : e));
        triggerToast('Expense voided successfully', 'success');
    };

    const handleDeleteExpense = (id: string) => {
        setExpenses(prev => prev.filter(e => e.id !== id));
        triggerToast('Expense deleted successfully', 'success');
    };

    const handleAddCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCatName) return;

        if (editingCategory) {
            setCategories(prev => prev.map(c => c.id === editingCategory.id ? {
                ...c,
                name: newCatName,
                description: newCatDesc
            } : c));
            setAllCategories(prev => prev.map(c => c.id === editingCategory.id ? {
                ...c,
                name: newCatName,
                description: newCatDesc
            } : c));
            triggerToast('Category updated successfully', 'success');

            setShowCategoryModal(false);
            setEditingCategory(null);
            setNewCatName('');
            setNewCatDesc('');
        } else {
            setSubmittingCategory(true);
            try {
                const res = await createExpenseCategoryApi({
                    name: newCatName,
                    description: newCatDesc
                });

                if (res?.success && res?.data) {
                    const createdItem = res.data;
                    const catObj: ExpenseCategory = {
                        id: `CAT-${createdItem.id}`,
                        name: createdItem.name,
                        description: createdItem.description || '—',
                        status: 'Active'
                    };
                    
                    setAllCategories(prev => [catObj, ...prev]);
                    if (allCategories.length === 0) {
                        setNewExpCategory(createdItem.name);
                    }

                    triggerToast('Category created successfully', 'success');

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
                    triggerToast('Failed to create expense category. Please try again.', 'error');
                }
            } catch (err) {
                console.error('Failed to create expense category:', err);
                triggerToast(getApiErrorMessage(err), 'error');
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
    };

    const handleStartEditCategory = (cat: ExpenseCategory) => {
        setEditingCategory(cat);
        setNewCatName(cat.name);
        setNewCatDesc(cat.description);
        setShowCategoryModal(true);
    };

    const handleToggleCategoryStatus = (id: string) => {
        setCategories(prev => prev.map(c => {
            if (c.id === id) {
                const newStatus = c.status === 'Inactive' ? 'Active' : 'Inactive';
                triggerToast(`Category marked as ${newStatus}`, 'success');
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

    const handleDeleteCategory = (id: string) => {
        setCategories(prev => prev.filter(c => c.id !== id));
        setAllCategories(prev => prev.filter(c => c.id !== id));
        triggerToast('Category deleted successfully', 'success');
    };

    const handleAddVendor = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newVenName) return;
        setVendors(prev => [...prev, { id: `VND-${Date.now()}`, name: newVenName, contact: newVenContact, status: 'Active', totalPaid: 0 }]);
        triggerToast('Vendor added', 'success');
        setShowVendorModal(false);
        setNewVenName('');
        setNewVenContact('');
    };

    const handleSavePayment = (e: React.FormEvent) => {
        e.preventDefault();
        if (!paymentAmount || Number(paymentAmount) <= 0) {
            triggerToast('Valid amount is required', 'error');
            return;
        }
        if (!paymentVendor) {
            triggerToast('Vendor is required', 'error');
            return;
        }

        if (editingPayment) {
            setVendorPayments(prev => prev.map(p => p.id === editingPayment.id ? {
                ...p,
                amount: Number(paymentAmount),
                vendor: paymentVendor,
                date: paymentDate,
                status: paymentStatus
            } : p));
            triggerToast('Vendor payment updated successfully', 'success');
        } else {
            const newPay = {
                id: `VPM-${Date.now()}`,
                vendor: paymentVendor,
                amount: Number(paymentAmount),
                date: paymentDate,
                status: paymentStatus
            };
            setVendorPayments(prev => [newPay, ...prev]);
            triggerToast('Vendor payment recorded successfully', 'success');
        }

        setShowPaymentModal(false);
        setEditingPayment(null);
        setPaymentAmount('');
        setPaymentVendor('');
    };

    const handleViewPayment = (pay: any) => {
        setSelectedPayment(pay);
        triggerToast('Viewing vendor payment details', 'success');
    };

    const handleStartEditPayment = (pay: any) => {
        setEditingPayment(pay);
        setPaymentAmount(String(pay.amount));
        setPaymentVendor(pay.vendor);
        setPaymentDate(pay.date);
        setPaymentStatus(pay.status);
        setShowPaymentModal(true);
    };

    const handleCancelPayment = (id: string) => {
        setVendorPayments(prev => prev.map(p => p.id === id ? { ...p, status: 'Cancelled' } : p));
        triggerToast('Vendor payment cancelled successfully', 'success');
    };

    return (
        <div className="space-y-6 text-left relative min-h-screen pb-12 text-slate-800">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-200 pb-5">
                <PageHeader
                    title="Expense Management"
                    subtitle="Track and manage institutional outgoings, vendors, and categorical expenses."
                />
                <button
                    onClick={() => setShowExpenseModal(true)}
                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 transition-all font-bold text-xs text-white shadow-lg cursor-pointer"
                >
                    <Plus size={15} /> Record Expense
                </button>
            </div>

            <div className="flex border border-slate-200 p-1 rounded-xl bg-slate-100 w-full md:w-fit gap-1">
                {(['history', 'categories', 'vendors'] as const).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`flex-1 md:flex-initial px-6 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer capitalize ${activeTab === tab
                            ? 'bg-white text-indigo-600 shadow-sm border border-slate-200/50'
                            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50/50'
                            }`}
                    >
                        {tab === 'history' ? 'Expense History' : tab === 'categories' ? 'Expense Categories' : 'Vendor Payments'}
                    </button>
                ))}
            </div>

            <AnimatePresence mode="wait">
                {activeTab === 'history' && (
                    <motion.div key="history" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
                        <div className="p-4 rounded-xl border bg-white border-slate-200 shadow-sm flex flex-wrap gap-4 items-center">
                            <div className="relative flex-1 min-w-[200px]">
                                <Search size={14} className="absolute left-3.5 top-3 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search by description..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3.5 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                                />
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Category</span>
                                <select
                                    value={categoryFilter}
                                    onChange={(e) => setCategoryFilter(e.target.value)}
                                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="All">All Categories</option>
                                    {allCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold text-slate-400 uppercase">Status</span>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="Paid">Paid</option>
                                    <option value="Pending">Pending</option>
                                    <option value="Cancelled">Cancelled</option>
                                </select>
                            </div>
                        </div>

                        <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs text-slate-700">
                                    <thead>
                                        <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-400 font-bold">
                                            <th className="py-3 px-3">Date</th>
                                            <th className="py-3 px-3">Description</th>
                                            <th className="py-3 px-3">Category</th>
                                            <th className="py-3 px-3">Vendor</th>
                                            <th className="py-3 px-3">Amount</th>
                                            <th className="py-3 px-3">Status</th>
                                            <th className="py-3 px-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {loadingExpenses ? (
                                            <tr>
                                                <td colSpan={7} className="py-12 text-center">
                                                    <div className="flex flex-col items-center justify-center space-y-2">
                                                        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                                                        <span className="text-xs text-slate-500 font-medium">Loading expenses...</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            <>
                                                {filteredExpenses.map((exp) => (
                                                    <tr key={exp.id} className="hover:bg-slate-50/50">
                                                        <td className="py-3 px-3 font-mono text-slate-500">{exp.date}</td>
                                                        <td className="py-3 px-3 font-semibold text-slate-900">{exp.description}</td>
                                                        <td className="py-3 px-3">
                                                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                                                                {exp.category}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-3 text-slate-600">{exp.vendor || '—'}</td>
                                                        <td className="py-3 px-3 font-mono font-bold text-slate-900">
                                                            {formatCurrency(exp.amount)}
                                                        </td>
                                                        <td className="py-3 px-3">
                                                            <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-bold border uppercase tracking-wider ${exp.status === 'Paid' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                                                                exp.status === 'Pending' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                                                    'bg-rose-50 text-rose-600 border-rose-200'
                                                                }`}>
                                                                {exp.status}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-3 text-right">
                                                            <div className="flex justify-end gap-1.5">
                                                                <button
                                                                    onClick={() => {
                                                                        setSelectedExpense(exp);
                                                                        triggerToast('Viewing expense details', 'success');
                                                                    }}
                                                                    className="p-1.5 rounded-lg bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 transition-all cursor-pointer inline-flex"
                                                                    title="View Details"
                                                                >
                                                                    <Eye size={13} />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleStartEditExpense(exp)}
                                                                    className="p-1.5 rounded-lg bg-cyan-50/50 hover:bg-cyan-100 text-cyan-600 transition-all cursor-pointer inline-flex"
                                                                    title="Edit"
                                                                >
                                                                    <Edit size={13} />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleVoidExpense(exp.id)}
                                                                    className="p-1.5 rounded-lg bg-amber-50/50 hover:bg-amber-100 text-amber-600 transition-all cursor-pointer inline-flex"
                                                                    title="Void"
                                                                    disabled={exp.status === 'Cancelled'}
                                                                >
                                                                    <Ban size={13} />
                                                                </button>
                                                                <button
                                                                    onClick={() => handleDeleteExpense(exp.id)}
                                                                    className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex"
                                                                    title="Delete"
                                                                >
                                                                    <Trash2 size={13} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                                {filteredExpenses.length === 0 && (
                                                    <tr>
                                                        <td colSpan={7} className="py-8 text-center text-slate-500 italic">No expenses match the current filters.</td>
                                                    </tr>
                                                )}
                                            </>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </motion.div>
                )}

                {activeTab === 'categories' && (
                    <motion.div key="categories" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-5">
                        <div className="flex justify-between items-center">
                            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900">Expense Categories</h3>
                            <button
                                onClick={() => setShowCategoryModal(true)}
                                className="px-4 py-2 bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                            >
                                <Plus size={14} /> Add Category
                            </button>
                        </div>
                        {loadingMetadata ? (
                            <div className="flex flex-col items-center justify-center py-12 space-y-3">
                                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                                <p className="text-xs text-slate-500 font-medium">Loading categories...</p>
                            </div>
                        ) : (
            <>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    {categories.map(cat => (
                        <div key={cat.id} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between min-h-[160px] space-y-2">
                            <div>
                                <div className="flex justify-between items-start mb-3">
                                    <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
                                        <List size={16} />
                                    </div>
                                    {cat.status === 'Inactive' && (
                                        <span className="px-2 py-0.5 rounded text-[8px] font-bold uppercase bg-slate-100 text-slate-500 border border-slate-200">
                                            Inactive
                                        </span>
                                    )}
                                </div>
                                <h4 className="font-bold text-slate-900">{cat.name}</h4>
                                <p className="text-xs text-slate-500">{cat.description}</p>
                            </div>
                            <div className="pt-3 border-t border-slate-100 flex gap-2 justify-end">
                                <button
                                    onClick={() => handleStartEditCategory(cat)}
                                    className="px-2.5 py-1 text-[10px] font-bold rounded bg-cyan-50 text-cyan-600 hover:bg-cyan-100 transition-all cursor-pointer"
                                >
                                    Edit
                                </button>
                                <button
                                    onClick={() => handleToggleCategoryStatus(cat.id)}
                                    className="px-2.5 py-1 text-[10px] font-bold rounded bg-amber-50 text-amber-600 hover:bg-amber-100 transition-all cursor-pointer"
                                >
                                    {cat.status === 'Inactive' ? 'Mark Active' : 'Mark Inactive'}
                                </button>
                                <button
                                    onClick={() => handleDeleteCategory(cat.id)}
                                    className="px-2.5 py-1 text-[10px] font-bold rounded bg-rose-50 text-rose-600 hover:bg-rose-100 transition-all cursor-pointer"
                                >
                                    Delete
                                </button>
                            </div>
                        </div>
                    ))}
                    {categories.length === 0 && (
                        <div className="col-span-full py-12 text-center text-slate-500 italic bg-white border border-slate-200 rounded-2xl shadow-sm">
                            No expense categories found.
                        </div>
                    )}
                </div>

                {/* Pagination for Categories */}
                {totalCategoriesPages > 1 && (
                    <div className="flex items-center justify-between mt-5 pt-4 border-t border-slate-200">
                        <button
                            id="cat-prev-page"
                            onClick={() => setCategoriesPage((p) => Math.max(1, p - 1))}
                            disabled={categoriesPage === 1}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer bg-white"
                        >
                            <ChevronLeft size={14} /> Previous
                        </button>
                        <div className="flex gap-1.5">
                            {Array.from({ length: Math.min(totalCategoriesPages, 5) }, (_, i) => {
                                const p = i + 1;
                                return (
                                    <button
                                        key={p}
                                        id={`cat-page-${p}`}
                                        onClick={() => setCategoriesPage(p)}
                                        className={`h-8 w-8 rounded-lg text-xs font-bold border transition-all cursor-pointer ${p === categoriesPage
                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 bg-white'
                                            }`}
                                    >
                                        {p}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            id="cat-next-page"
                            onClick={() => setCategoriesPage((p) => Math.min(totalCategoriesPages, p + 1))}
                            disabled={categoriesPage === totalCategoriesPages}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer bg-white"
                        >
                            Next <ChevronRight size={14} />
                        </button>
                    </div>
                )}
            </>
        )}
                    </motion.div>
                )}

                {activeTab === 'vendors' && (
                    <motion.div key="vendors" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div className="flex justify-between items-center">
                            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900">Vendor Management</h3>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setShowVendorModal(true)}
                                    className="px-4 py-2 bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                                >
                                    <Plus size={14} /> Add Vendor
                                </button>
                                <button
                                    onClick={() => {
                                        setEditingPayment(null);
                                        setPaymentAmount('');
                                        setPaymentVendor(vendors[0]?.name || '');
                                        setPaymentDate(new Date().toISOString().split('T')[0]);
                                        setPaymentStatus('Pending');
                                        setShowPaymentModal(true);
                                    }}
                                    className="px-4 py-2 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                                >
                                    <Plus size={14} /> Record Payment
                                </button>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {vendors.map(vendor => (
                                <div key={vendor.id} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                                    <div className="flex justify-between items-start">
                                        <div className="space-y-1">
                                            <h4 className="font-bold text-slate-900">{vendor.name}</h4>
                                            <p className="text-[10px] uppercase font-mono text-slate-400">{vendor.contact}</p>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${vendor.status === 'Active' ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-slate-100 text-slate-500'}`}>
                                            {vendor.status}
                                        </span>
                                    </div>
                                    <div className="pt-3 border-t border-slate-100 flex justify-between items-end">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase">Total Paid</span>
                                        <span className="font-mono text-emerald-600 font-bold">{formatCurrency(vendor.totalPaid)}</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="pt-6 border-t border-slate-200 space-y-4">
                            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-900">Payment Records</h3>
                            <div className="p-5 rounded-2xl border bg-white border-slate-200 shadow-sm">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs text-slate-700">
                                        <thead>
                                            <tr className="border-b border-slate-100 text-[10px] uppercase text-slate-400 font-bold">
                                                <th className="py-3 px-3">Payment ID</th>
                                                <th className="py-3 px-3">Vendor</th>
                                                <th className="py-3 px-3">Amount</th>
                                                <th className="py-3 px-3">Date</th>
                                                <th className="py-3 px-3">Status</th>
                                                <th className="py-3 px-3 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {loadingPayments ? (
                                                <tr>
                                                    <td colSpan={6} className="py-12 text-center">
                                                        <div className="flex flex-col items-center justify-center space-y-2">
                                                            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
                                                            <span className="text-xs text-slate-500 font-medium">Loading payments...</span>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ) : (
                                                <>
                                                    {vendorPayments.map((pay) => (
                                                        <tr key={pay.id} className="hover:bg-slate-50/50">
                                                            <td className="py-3 px-3 font-mono text-slate-500">{pay.id}</td>
                                                            <td className="py-3 px-3 font-semibold text-slate-900">{pay.vendor}</td>
                                                            <td className="py-3 px-3 font-mono font-bold text-slate-900">
                                                                {formatCurrency(pay.amount)}
                                                            </td>
                                                            <td className="py-3 px-3 font-mono text-slate-500">{pay.date}</td>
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
                                                                    <button
                                                                        onClick={() => handleViewPayment(pay)}
                                                                        className="p-1.5 rounded-lg bg-indigo-50/50 hover:bg-indigo-100 text-indigo-600 transition-all cursor-pointer inline-flex"
                                                                        title="View Details"
                                                                    >
                                                                        <Eye size={13} />
                                                                    </button>
                                                                    {pay.status === 'Pending' ? (
                                                                        <>
                                                                            <button
                                                                                onClick={() => handleStartEditPayment(pay)}
                                                                                className="p-1.5 rounded-lg bg-cyan-50/50 hover:bg-cyan-100 text-cyan-600 transition-all cursor-pointer inline-flex"
                                                                                title="Edit"
                                                                            >
                                                                                <Edit size={13} />
                                                                            </button>
                                                                            <button
                                                                                onClick={() => handleCancelPayment(pay.id)}
                                                                                className="p-1.5 rounded-lg bg-rose-50/50 hover:bg-rose-100 text-rose-600 transition-all cursor-pointer inline-flex"
                                                                                title="Cancel"
                                                                            >
                                                                                <Ban size={13} />
                                                                            </button>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <button
                                                                                className="p-1.5 rounded-lg bg-slate-50 text-slate-350 inline-flex cursor-not-allowed"
                                                                                title="Edit not allowed for Paid/Cancelled payments"
                                                                                disabled
                                                                            >
                                                                                <Edit size={13} />
                                                                            </button>
                                                                            <button
                                                                                className="p-1.5 rounded-lg bg-slate-50 text-slate-355 inline-flex cursor-not-allowed"
                                                                                title="Cancel/Delete not allowed for Paid/Cancelled payments"
                                                                                disabled
                                                                            >
                                                                                <Ban size={13} />
                                                                            </button>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                    {vendorPayments.length === 0 && (
                                                        <tr>
                                                            <td colSpan={6} className="py-8 text-center text-slate-500 italic">No vendor payments recorded.</td>
                                                        </tr>
                                                    )}
                                                </>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showExpenseModal && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 z-40" onClick={handleCloseExpenseModal} />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="fixed inset-0 m-auto w-[90%] md:w-[500px] h-fit bg-white border border-slate-200 rounded-2xl p-6 z-50 shadow-2xl"
                        >
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">
                                    {editingExpense ? 'Edit Expense' : 'Record Expense'}
                                </h3>
                                <button onClick={handleCloseExpenseModal} className="text-slate-500 hover:text-slate-900"><X size={16} /></button>
                            </div>
                            <form onSubmit={handleRecordExpense} className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Amount ($)</label>
                                        <input type="number" required min="0.01" step="0.01" value={newExpAmount} onChange={e => setNewExpAmount(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Date</label>
                                        <input type="date" required value={newExpDate} onChange={e => setNewExpDate(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Category</label>
                                        <select value={newExpCategory} onChange={e => setNewExpCategory(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                            {allCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Status</label>
                                        <select value={newExpStatus} onChange={e => setNewExpStatus(e.target.value as 'Paid' | 'Pending')} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                            <option value="Paid">Paid</option>
                                            <option value="Pending">Pending</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-slate-400">Vendor (Optional)</label>
                                    <select value={newExpVendor} onChange={e => setNewExpVendor(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                        <option value="">No vendor / Direct</option>
                                        {vendors.map(v => <option key={v.id} value={v.name}>{v.name}</option>)}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-slate-400">Description</label>
                                    <textarea required rows={2} value={newExpDesc} onChange={e => setNewExpDesc(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                                <div className="pt-2 flex gap-3">
                                    <button
                                        type="button"
                                        disabled={submittingExpense}
                                        onClick={handleCloseExpenseModal}
                                        className="flex-1 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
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
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {selectedExpense && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 z-40" onClick={() => setSelectedExpense(null)} />
                        <motion.div
                            initial={{ opacity: 0, x: 100 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 100 }}
                            className="fixed right-0 top-0 bottom-0 w-full sm:w-[400px] bg-white border-l border-slate-200 p-6 z-50 shadow-2xl flex flex-col"
                        >
                            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-5">
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Expense Details</span>
                                    <h3 className="font-extrabold text-lg text-slate-900 font-mono mt-1">{selectedExpense.id}</h3>
                                </div>
                                <button onClick={() => setSelectedExpense(null)} className="p-1.5 rounded hover:bg-slate-100 text-slate-500"><X size={18} /></button>
                            </div>
                            <div className="space-y-5">
                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Total Amount</span>
                                    <p className="text-2xl font-bold font-mono text-slate-900">{formatCurrency(selectedExpense.amount)}</p>
                                    <span className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${selectedExpense.status === 'Paid' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                                        selectedExpense.status === 'Pending' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                            'bg-rose-50 text-rose-600 border-rose-200'
                                        }`}>
                                        {selectedExpense.status}
                                    </span>
                                </div>
                                <div className="space-y-3 p-4 rounded-xl border border-slate-100 bg-white">
                                    <div className="flex justify-between">
                                        <span className="text-xs font-bold text-slate-400">Date</span>
                                        <span className="text-xs font-mono font-medium text-slate-900">{selectedExpense.date}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-xs font-bold text-slate-400">Category</span>
                                        <span className="text-xs font-medium text-slate-900">{selectedExpense.category}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-xs font-bold text-slate-400">Vendor</span>
                                        <span className="text-xs font-medium text-slate-900">{selectedExpense.vendor || 'N/A'}</span>
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <span className="text-xs font-bold text-slate-400">Description</span>
                                    <p className="text-sm text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-100">{selectedExpense.description}</p>
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showCategoryModal && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 z-40" onClick={handleCloseCategoryModal} />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="fixed inset-0 m-auto w-[90%] md:w-[400px] h-fit bg-white border border-slate-200 rounded-2xl p-6 z-50 shadow-2xl"
                        >
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">
                                    {editingCategory ? 'Edit Category' : 'Add Category'}
                                </h3>
                                <button onClick={handleCloseCategoryModal} className="text-slate-500 hover:text-slate-900"><X size={16} /></button>
                            </div>
                            <form onSubmit={handleAddCategory} className="space-y-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-slate-400">Category Name</label>
                                    <input type="text" required value={newCatName} onChange={e => setNewCatName(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-slate-400">Description</label>
                                    <textarea rows={2} required value={newCatDesc} onChange={e => setNewCatDesc(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                                <div className="pt-2 flex gap-3">
                                    <button
                                        type="button"
                                        disabled={submittingCategory}
                                        onClick={handleCloseCategoryModal}
                                        className="flex-1 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submittingCategory}
                                        className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showVendorModal && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 z-40" onClick={() => setShowVendorModal(false)} />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="fixed inset-0 m-auto w-[90%] md:w-[400px] h-fit bg-white border border-slate-200 rounded-2xl p-6 z-50 shadow-2xl"
                        >
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">Add Vendor</h3>
                                <button onClick={() => setShowVendorModal(false)} className="text-slate-500 hover:text-slate-900"><X size={16} /></button>
                            </div>
                            <form onSubmit={handleAddVendor} className="space-y-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-slate-400">Vendor Name</label>
                                    <input type="text" required value={newVenName} onChange={e => setNewVenName(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-slate-400">Contact Details</label>
                                    <input type="text" required value={newVenContact} onChange={e => setNewVenContact(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" placeholder="Email or Phone" />
                                </div>
                                <div className="pt-2 flex gap-3">
                                    <button type="submit" className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700">Add Vendor</button>
                                </div>
                            </form>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {selectedPayment && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 z-40" onClick={() => setSelectedPayment(null)} />
                        <motion.div
                            initial={{ opacity: 0, x: 100 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 100 }}
                            className="fixed right-0 top-0 bottom-0 w-full sm:w-[400px] bg-white border-l border-slate-200 p-6 z-50 shadow-2xl flex flex-col"
                        >
                            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-5">
                                <div>
                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono">Payment Details</span>
                                    <h3 className="font-extrabold text-lg text-slate-900 font-mono mt-1">{selectedPayment.id}</h3>
                                </div>
                                <button onClick={() => setSelectedPayment(null)} className="p-1.5 rounded hover:bg-slate-100 text-slate-500"><X size={18} /></button>
                            </div>
                            <div className="space-y-5">
                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1">
                                    <span className="text-[10px] uppercase font-bold text-slate-400">Total Amount</span>
                                    <p className="text-2xl font-bold font-mono text-slate-900">{formatCurrency(selectedPayment.amount)}</p>
                                    <span className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${selectedPayment.status === 'Paid' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                                        selectedPayment.status === 'Pending' ? 'bg-amber-50 text-amber-600 border-amber-200' :
                                            'bg-rose-50 text-rose-600 border-rose-200'
                                        }`}>
                                        {selectedPayment.status}
                                    </span>
                                </div>
                                <div className="space-y-3 p-4 rounded-xl border border-slate-100 bg-white">
                                    <div className="flex justify-between">
                                        <span className="text-xs font-bold text-slate-400">Date</span>
                                        <span className="text-xs font-mono font-medium text-slate-900">{selectedPayment.date}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-xs font-bold text-slate-400">Vendor</span>
                                        <span className="text-xs font-medium text-slate-900">{selectedPayment.vendor}</span>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showPaymentModal && (
                    <>
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-900/40 z-40" onClick={() => setShowPaymentModal(false)} />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                            className="fixed inset-0 m-auto w-[90%] md:w-[450px] h-fit bg-white border border-slate-200 rounded-2xl p-6 z-50 shadow-2xl"
                        >
                            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
                                <h3 className="font-extrabold text-sm uppercase tracking-wider text-slate-900">
                                    {editingPayment ? 'Edit Vendor Payment' : 'Record Vendor Payment'}
                                </h3>
                                <button onClick={() => setShowPaymentModal(false)} className="text-slate-500 hover:text-slate-900"><X size={16} /></button>
                            </div>
                            <form onSubmit={handleSavePayment} className="space-y-4">
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-slate-400">Vendor</label>
                                    <select value={paymentVendor} onChange={e => setPaymentVendor(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                        <option value="">Select Vendor</option>
                                        {vendors.map(v => <option key={v.id} value={v.name}>{v.name}</option>)}
                                    </select>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Amount ($)</label>
                                        <input type="number" required min="0.01" step="0.01" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500 font-mono" />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] uppercase font-bold text-slate-400">Date</label>
                                        <input type="date" required value={paymentDate} onChange={e => setPaymentDate(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500" />
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] uppercase font-bold text-slate-400">Status</label>
                                    <select value={paymentStatus} onChange={e => setPaymentStatus(e.target.value as 'Pending' | 'Paid')} className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-indigo-500">
                                        <option value="Pending">Pending</option>
                                        <option value="Paid">Paid</option>
                                    </select>
                                </div>
                                <div className="pt-2 flex gap-3">
                                    <button type="button" onClick={() => setShowPaymentModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-100">Cancel</button>
                                    <button type="submit" className="flex-1 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs hover:bg-indigo-700">Save Payment</button>
                                </div>
                            </form>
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
export default ExpensesPage;
