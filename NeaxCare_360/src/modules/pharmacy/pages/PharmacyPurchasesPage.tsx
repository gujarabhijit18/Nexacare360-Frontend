import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus, LayoutGrid, List, Edit2, Trash2, AlertCircle, CheckCircle, Truck, CheckCircle2, IndianRupee, ShoppingCart } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { StatCard } from '@/components/cards/StatCard';
import { ExpandableText } from '@/components/ui/expandable-text';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { getApiErrorMessage } from '@/api/api';
import { DataTable, PurchaseCard, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetBody,
  SheetFooter,
  SheetCloseButton,
} from '@/components/ui/sheet';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface PharmacyPurchasesPageProps {
  hideHeader?: boolean;
}

export function PharmacyPurchasesPage({ hideHeader }: PharmacyPurchasesPageProps = {}) {
  const { t } = useTranslation();
  const {
    medicines,
    purchases,
    purchasesSummary,
    suppliers,
    createPurchaseOrder,
    receivePurchaseOrder,
    getPurchaseOrder,
    updatePurchaseOrder,
    deletePurchaseOrder,
    loadAllData,
    loading,
    error
  } = usePharmacy();

  // Refetch latest purchases and summary from Swagger API on mount
  useEffect(() => {
    loadAllData({ force: true });
  }, []);

  const [supplierIndex, setSupplierIndex] = useState<string>('');
  const [selectedMedicineId, setSelectedMedicineId] = useState<string>('');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [customPrice, setCustomPrice] = useState<number | ''>('');
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [orderStatus, setOrderStatus] = useState<string>('Pending');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [orderItems, setOrderItems] = useState<{ medicineId: string; medicineName: string; quantity: number; price: number; expiryDate?: string }[]>([]);
  const quantityWarning = quantity !== '' && Number(quantity) <= 0 ? 'Please add only positive values for Quantity.' : null;

  const selectedSupplier = supplierIndex !== '' ? suppliers[Number(supplierIndex)] : undefined;
  const medicinesToOrder = medicines;
  const selectedMed = medicinesToOrder.find((m) => m.id === selectedMedicineId) || null;

  // Reset medicine selection and custom price when supplier changes
  useEffect(() => {
    setSelectedMedicineId('');
    setOrderItems([]);
  }, [supplierIndex]);

  // Default custom price and expiry date to medicine's configured values
  useEffect(() => {
    if (selectedMed) {
      setCustomPrice(selectedMed.price);
      if (selectedMed.expiryDate) {
        setExpiryDate(selectedMed.expiryDate);
      }
    } else {
      setCustomPrice('');
      setExpiryDate('');
    }
  }, [selectedMedicineId, supplierIndex, selectedMed]);

  const computedPending = purchases.filter((order) => {
    const st = String(order.status || '').toLowerCase();
    return (
      order.deliveryStatus === 'Pending' ||
      order.deliveryStatus === 'Ordered' ||
      order.deliveryStatus === 'In Transit' ||
      st === 'pending' ||
      st === 'ordered' ||
      st === 'in_transit'
    );
  }).length;
  const computedCompleted = purchases.filter((order) => {
    const st = String(order.status || '').toLowerCase();
    return (
      order.deliveryStatus === 'Delivered' ||
      order.deliveryStatus === 'Received' ||
      st === 'received' ||
      st === 'delivered' ||
      st === 'completed'
    );
  }).length;
  const computedTotalSpend = purchases.reduce((sum, order) => sum + Number(order.totalAmount || 0), 0);

  const totalOrdersCount =
    purchasesSummary?.total_orders != null && purchasesSummary.total_orders > 0
      ? purchasesSummary.total_orders
      : purchases.length;
  const pending =
    purchasesSummary?.pending_orders != null && (purchasesSummary.pending_orders > 0 || computedPending === 0)
      ? purchasesSummary.pending_orders
      : computedPending;
  const completed =
    purchasesSummary?.completed_orders != null && (purchasesSummary.completed_orders > 0 || computedCompleted === 0)
      ? purchasesSummary.completed_orders
      : computedCompleted;
  const totalSpend =
    purchasesSummary?.total_spent != null && (purchasesSummary.total_spent > 0 || computedTotalSpend === 0)
      ? purchasesSummary.total_spent
      : computedTotalSpend;

  const [pageError, setPageError] = useState<string | null>(null);
  const [viewType, setViewType] = useState<'list' | 'grid'>('list');

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      setPageError(`Runtime Error: ${event.message} at ${event.filename}:${event.lineno}`);
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      setPageError(`Promise Rejected: ${event.reason?.message || String(event.reason)}`);
    };
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  // View Purchase State
  const [viewingPurchase, setViewingPurchase] = useState<any | null>(null);
  const [fetchingPurchaseId, setFetchingPurchaseId] = useState<string | null>(null);

  // Edit Purchase State
  const [editingPurchase, setEditingPurchase] = useState<any | null>(null);

  useOverlayScrollLockAny(!!viewingPurchase, !!editingPurchase);
  const [editSupplierIndex, setEditSupplierIndex] = useState<number>(0);
  const [editNotes, setEditNotes] = useState<string>('');
  const [editMedicineId, setEditMedicineId] = useState<string>('');
  const [editQuantity, setEditQuantity] = useState<number | ''>(50);
  const [editPrice, setEditPrice] = useState<number | ''>('');
  const [editExpiryDate, setEditExpiryDate] = useState<string>('');
  const [editStatus, setEditStatus] = useState<string>('ordered');
  const [editOrderItems, setEditOrderItems] = useState<{ medicineId: string; medicineName: string; quantity: number; price: number; expiryDate?: string }[]>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [editTopFieldsDirty, setEditTopFieldsDirty] = useState<boolean>(false);

  const handleAddItem = () => {
    if (!selectedSupplier) {
      setPageError('Please select a supplier first.');
      return;
    }
    if (!selectedMed) {
      setPageError('Please select a medicine first.');
      return;
    }
    if (Number(quantity) <= 0 || !Number.isInteger(Number(quantity))) {
      setPageError('Please add only positive values for Quantity.');
      return;
    }
    if (customPrice === '' || Number(customPrice) <= 0) {
      setPageError('Please enter a valid positive price.');
      return;
    }
    setPageError(null);

    const existingIndex = orderItems.findIndex(item => item.medicineId === selectedMed.id);
    if (existingIndex > -1) {
      setOrderItems(prev => prev.map((item, idx) => idx === existingIndex ? {
        ...item,
        quantity: item.quantity + Number(quantity),
        price: Number(customPrice),
        expiryDate: expiryDate || item.expiryDate
      } : item));
    } else {
      setOrderItems(prev => [...prev, {
        medicineId: selectedMed.id,
        medicineName: selectedMed.name,
        quantity: Number(quantity),
        price: Number(customPrice),
        expiryDate: expiryDate || undefined
      }]);
    }
    setQuantity('');
    setCustomPrice('');
    setSelectedMedicineId('');
    setExpiryDate('');
  };

  const handleRemoveItem = (medicineId: string) => {
    setOrderItems(prev => prev.filter(item => item.medicineId !== medicineId));
  };

  const handleCreateOrder = async () => {
    if (!selectedSupplier) {
      setPageError('Please select a supplier first.');
      return;
    }

    let currentItems = [...orderItems];

    if (currentItems.length === 0 && selectedMed) {
      if (Number(quantity) <= 0 || !Number.isInteger(Number(quantity))) {
        setPageError('Please add only positive values for Quantity.');
        return;
      }
      if (customPrice === '' || Number(customPrice) <= 0) {
        setPageError('Please enter a valid positive price.');
        return;
      }
      currentItems.push({
        medicineId: selectedMed.id,
        medicineName: selectedMed.name,
        quantity: Number(quantity),
        price: Number(customPrice),
        expiryDate: expiryDate || undefined
      });
    }

    if (currentItems.length === 0) {
      setPageError('Please select a medicine and enter a valid quantity and price first.');
      return;
    }

    setPageError(null);
    try {
      await createPurchaseOrder(
        selectedSupplier.name,
        currentItems.map(item => ({
          medicineId: item.medicineId,
          quantity: item.quantity,
          price: item.price,
          expiryDate: item.expiryDate
        })),
        orderStatus,
        orderNotes
      );
      setSupplierIndex('');
      setOrderItems([]);
      setQuantity('');
      setCustomPrice('');
      setSelectedMedicineId('');
      setExpiryDate('');
      setOrderStatus('Pending');
      setOrderNotes('');
      await loadAllData({ force: true });
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    }
  };

  const handleViewPurchase = async (id: string) => {
    setFetchingPurchaseId(id);
    setPageError(null);
    try {
      const detail = await getPurchaseOrder(id);
      if (detail) {
        setViewingPurchase(detail);
      } else {
        setPageError('Purchase order not found.');
      }
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setFetchingPurchaseId(null);
    }
  };

  const handleStartEdit = async (id: string) => {
    setFetchingPurchaseId(id);
    setPageError(null);
    try {
      const detail = await getPurchaseOrder(id);
      if (detail) {
        setEditingPurchase(detail);
        setEditNotes(detail.notes || '');
        const rawStatus = detail.status || (
          detail.deliveryStatus === 'Delivered' ? 'received' :
            detail.deliveryStatus === 'Canceled' || detail.deliveryStatus === 'Cancelled' ? 'canceled' : 'ordered'
        );
        let initialStatus = 'ordered';
        if (rawStatus) {
          const s = String(rawStatus).toLowerCase();
          if (s.includes('receive') || s.includes('deliver')) initialStatus = 'received';
          else if (s.includes('cancel')) initialStatus = 'canceled';
          else if (s.includes('order') || s.includes('pend')) initialStatus = 'ordered';
        }
        setEditStatus(initialStatus);
        const targetSupplierId = detail.supplierId ?? detail.data?.supplier_id;
        const supplierIdx = suppliers.findIndex((s) =>
          (targetSupplierId != null &&
            (String(s.id) === String(targetSupplierId) ||
              String(s.id).replace(/\D/g, '') === String(targetSupplierId).replace(/\D/g, ''))) ||
          (detail.supplier && s.name.toLowerCase().trim() === String(detail.supplier).toLowerCase().trim())
        );
        setEditSupplierIndex(supplierIdx >= 0 ? supplierIdx : 0);

        const loadedItems = Array.isArray(detail.items) ? detail.items : [];
        setEditOrderItems(loadedItems);
        setEditTopFieldsDirty(false);
        if (loadedItems.length > 0) {
          const firstItem = loadedItems[0];
          const matchedMed = medicines.find(
            (m) =>
              String(m.id) === String(firstItem.medicineId) ||
              String(m.dbId) === String(firstItem.medicineId) ||
              (firstItem.medicineName && m.name.toLowerCase().trim() === String(firstItem.medicineName).toLowerCase().trim())
          );
          setEditMedicineId(matchedMed ? String(matchedMed.id) : String(firstItem.medicineId || ''));
          setEditQuantity(firstItem.quantity ?? 50);
          setEditPrice(firstItem.price ?? '');
          setEditExpiryDate(firstItem.expiryDate || '');
        } else {
          setEditMedicineId('');
          setEditQuantity(50);
          setEditPrice('');
          setEditExpiryDate('');
        }
        setEditError(null);
      } else {
        setPageError('Purchase order not found.');
      }
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setFetchingPurchaseId(null);
    }
  };

  const handleEditAddItem = () => {
    const med = medicines.find(m => m.id === editMedicineId);
    if (!med) {
      setEditError('Please select a medicine.');
      return;
    }
    if (Number(editQuantity) <= 0) {
      setEditError('Please enter a positive quantity.');
      return;
    }
    if (editPrice === '' || Number(editPrice) <= 0) {
      setEditError('Please enter a valid positive price.');
      return;
    }
    setEditError(null);

    const existingIdx = editOrderItems.findIndex(
      (item) => String(item.medicineId) === String(med.id) || (med.dbId != null && String(item.medicineId) === String(med.dbId))
    );
    if (existingIdx > -1) {
      setEditOrderItems(prev => prev.map((item, idx) => idx === existingIdx ? {
        ...item,
        quantity: item.quantity + Number(editQuantity),
        price: Number(editPrice),
        expiryDate: editExpiryDate || item.expiryDate
      } : item));
    } else {
      setEditOrderItems(prev => [...prev, {
        medicineId: med.id,
        medicineName: med.name,
        quantity: Number(editQuantity),
        price: Number(editPrice),
        expiryDate: editExpiryDate
      }]);
    }
    setEditTopFieldsDirty(false);
    setEditPrice('');
    setEditMedicineId('');
    setEditExpiryDate('');
  };

  const handleEditRemoveItem = (medId: string) => {
    setEditOrderItems(prev => prev.filter(item => String(item.medicineId) !== String(medId)));
    if (String(editMedicineId) === String(medId)) {
      setEditTopFieldsDirty(false);
    }
  };

  const handleEditOrderItemField = (
    idx: number,
    field: 'price' | 'quantity' | 'expiryDate',
    value: number | string
  ) => {
    setEditTopFieldsDirty(false);
    setEditOrderItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const updated = { ...item, [field]: value };
        if (String(item.medicineId) === String(editMedicineId)) {
          if (field === 'price') setEditPrice(Number(value) || 0);
          if (field === 'quantity') setEditQuantity(Number(value) || 1);
          if (field === 'expiryDate') setEditExpiryDate(String(value || ''));
        }
        return updated;
      })
    );
  };

  const handleSaveEdit = async () => {
    if (!editingPurchase) return;
    const targetSupplier = suppliers[editSupplierIndex];
    if (!targetSupplier) return;

    let finalItems = [...editOrderItems];
    if (editTopFieldsDirty && editMedicineId) {
      const targetMed = medicines.find(
        (m) => String(m.id) === String(editMedicineId) || String(m.dbId) === String(editMedicineId)
      );
      const matchIdx = finalItems.findIndex(
        (it) =>
          String(it.medicineId) === String(editMedicineId) ||
          (targetMed?.dbId != null && String(it.medicineId) === String(targetMed.dbId)) ||
          (targetMed && it.medicineName.toLowerCase().trim() === targetMed.name.toLowerCase().trim())
      );
      if (matchIdx > -1) {
        finalItems = finalItems.map((it, idx) =>
          idx === matchIdx
            ? {
                ...it,
                price: editPrice !== '' && Number(editPrice) >= 0 ? Number(editPrice) : it.price,
                quantity: editQuantity !== '' && Number(editQuantity) > 0 ? Number(editQuantity) : it.quantity,
                expiryDate: editExpiryDate || it.expiryDate,
              }
            : it
        );
      }
    }

    if (finalItems.length === 0) {
      setEditError('Please add at least one item to the order.');
      return;
    }

    setPageError(null);
    try {
      await updatePurchaseOrder(
        String(editingPurchase.dbId ?? editingPurchase.id),
        targetSupplier.name,
        finalItems.map(it => ({
          medicineId: it.medicineId,
          quantity: it.quantity,
          price: it.price,
          expiryDate: it.expiryDate
        })),
        editNotes,
        editStatus
      );
      setEditingPurchase(null);
      await loadAllData({ force: true });
    } catch (err) {
      setEditError(getApiErrorMessage(err));
    }
  };

  const handleReceiveStock = async (id: string) => {
    setFetchingPurchaseId(id);
    setPageError(null);
    try {
      await receivePurchaseOrder(id);
      await loadAllData({ force: true });
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setFetchingPurchaseId(null);
    }
  };

  const handleDeletePurchase = async (id: string) => {
    if (!window.confirm(`Are you sure you want to delete purchase order ${id}?`)) {
      return;
    }
    setPageError(null);
    try {
      await deletePurchaseOrder(id);
      await loadAllData({ force: true });
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    }
  };

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      {!hideHeader ? (
        <PageHeader
          title={t('pharmacyPurchases.pageTitle', 'Purchase Management')}
          subtitle={t('pharmacyPurchases.pageSubtitle', 'Create and monitor medicine purchase orders')}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <RefreshButton onRefresh={() => loadAllData({ force: true })} loading={loading} showText />
              <div className="flex bg-neutral-100 dark:bg-white/5 p-1 rounded-xl border border-neutral-200 dark:border-white/10">
                {[
                  { id: 'list', label: t('pharmacyPurchases.listView', 'List View'), icon: List },
                  { id: 'grid', label: t('pharmacyPurchases.gridView', 'Grid View'), icon: LayoutGrid },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = viewType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setViewType(tab.id as 'list' | 'grid')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-white/10'
                        }`}
                    >
                      <Icon size={14} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          }
        />
      ) : (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <RefreshButton onRefresh={() => loadAllData({ force: true })} loading={loading} showText />
          <div className="flex bg-neutral-100 dark:bg-white/5 p-1 rounded-xl border border-neutral-200 dark:border-white/10">
            {[
              { id: 'list', label: t('pharmacyPurchases.listView', 'List View'), icon: List },
              { id: 'grid', label: t('pharmacyPurchases.gridView', 'Grid View'), icon: LayoutGrid },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = viewType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewType(tab.id as 'list' | 'grid')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-white/10'
                    }`}
                >
                  <Icon size={14} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {(error || pageError) && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/80 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2.5 shadow-sm animate-in fade-in duration-200">
          <AlertCircle size={15} className="shrink-0 text-rose-600 dark:text-rose-400" />
          <span className="font-bold text-rose-900 dark:text-rose-100">
            Failed to create/sync/update purchase orders: {error || pageError}
          </span>
        </div>
      )}

      {/* Purchase Analytics Stat Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title={t('pharmacyPurchases.stats.totalOrders', 'Total Purchase Orders')} value={totalOrdersCount} hint={t('pharmacyPurchases.stats.totalOrdersHint', 'Total PO records')} icon={ShoppingCart} color="indigo" className="h-full" />
        <StatCard title={t('pharmacyPurchases.stats.pendingOrders', 'Pending Orders')} value={pending} hint={t('pharmacyPurchases.stats.pendingOrdersHint', 'Awaiting delivery')} icon={Truck} color="amber" className="h-full" />
        <StatCard title={t('pharmacyPurchases.stats.completedOrders', 'Completed Orders')} value={completed} hint={t('pharmacyPurchases.stats.completedOrdersHint', 'Stock received')} icon={CheckCircle2} color="emerald" className="h-full" />
        <StatCard title={t('pharmacyPurchases.stats.totalSpend', 'Total Spend')} value={`Rs. ${totalSpend.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} hint={t('pharmacyPurchases.stats.totalSpendHint', 'Cumulative order cost')} icon={IndianRupee} color="teal" className="h-full" />
      </div>

      {/* Extended Full-Width Create Purchase Order Box */}
      <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19]/70 p-5 space-y-4 shadow-xs">
        <h3 className="text-sm font-bold text-neutral-900 dark:text-white">{t('pharmacyPurchases.createOrder.title', 'Create Purchase Order')}</h3>

        {suppliers.length === 0 || medicines.length === 0 ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">{t('pharmacyPurchases.createOrder.noSuppliersOrMeds', 'Please configure medicines and suppliers first.')}</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              <label className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block">
                {t('pharmacyPurchases.createOrder.supplier', 'Supplier')}
                <select
                  value={supplierIndex}
                  disabled={orderItems.length > 0}
                  onChange={(e) => setSupplierIndex(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">{t('pharmacyPurchases.createOrder.selectSupplierName', 'Select Supplier Name')}</option>
                  {suppliers.map((item, idx) => (
                    <option key={item.id} value={String(idx)}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block">
                {t('pharmacyPurchases.createOrder.medicine', 'Medicine')}
                <select
                  value={selectedMedicineId}
                  onChange={(e) => setSelectedMedicineId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">{t('pharmacyPurchases.createOrder.selectMedicine', 'Select medicine...')}</option>
                  {medicinesToOrder.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block">
                {t('pharmacyPurchases.createOrder.medicinePrice', 'Medicine Price (Rs.)')}
                <input
                  type="number"
                  min={0}
                  value={customPrice}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomPrice(val === '' ? '' : Number(val));
                  }}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </label>

              <div className="flex flex-col">
                <label className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block">
                  {t('pharmacyPurchases.createOrder.quantity', 'Quantity')}
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQuantity(val === '' ? '' : Number(val));
                    }}
                    className={`mt-1 w-full rounded-lg border bg-neutral-50 dark:bg-slate-900 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-200 focus:outline-none ${quantityWarning ? 'border-rose-500/50 focus:border-rose-500' : 'border-neutral-200 dark:border-white/10 focus:border-indigo-500'
                      }`}
                  />
                </label>
                {quantityWarning && (
                  <span className="text-[9px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
                    {quantityWarning}
                  </span>
                )}
              </div>

              <label className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block">
                {t('pharmacyPurchases.createOrder.expiryDate', 'Expiry Date')}
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500"
                />
              </label>

              <label className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block">
                {t('pharmacyPurchases.createOrder.status', 'Status')}
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Transit">In Transit</option>
                  <option value="Delivered">Delivered</option>
                </select>
              </label>

              <label className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold block sm:col-span-2 md:col-span-3 xl:col-span-6">
                {t('pharmacyPurchases.createOrder.notes', 'Purchase Notes / Remarks')}
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder={t('pharmacyPurchases.createOrder.notesPlaceholder', 'e.g. Monthly medicine stock refill for pharmacy')}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-slate-900 px-3 py-2 text-xs text-neutral-900 dark:text-neutral-200 focus:outline-none focus:border-indigo-500 placeholder:text-neutral-400 dark:placeholder:text-neutral-600"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-50 dark:bg-white/5 p-2.5 rounded-xl border border-neutral-200 dark:border-white/10 text-xs text-neutral-700 dark:text-neutral-300">
              <span>{t('pharmacyPurchases.createOrder.standardPrice', 'Standard Med Price:')} <strong>Rs. {selectedMed?.price ?? 0}</strong></span>
              <span>{t('pharmacyPurchases.createOrder.currentItemTotal', 'Current Item Total:')} <strong className="text-neutral-900 dark:text-white">Rs. {(Number(customPrice || 0) * Number(quantity || 0)).toLocaleString()}</strong></span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-white/10 cursor-pointer"
              >
                <Plus size={12} />
                {t('pharmacyPurchases.createOrder.addToList', '+ Add Medicine to List')}
              </button>

              <button
                type="button"
                onClick={handleCreateOrder}
                disabled={!selectedSupplier || (orderItems.length === 0 && !selectedMedicineId)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-md hover:from-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {t('pharmacyPurchases.createOrder.submit', 'Create Purchase Order')} {orderItems.length > 0 ? `(${orderItems.length} items)` : ''}
              </button>
            </div>

            {orderItems.length > 0 && (
              <div className="mt-4 border border-neutral-200 dark:border-white/10 rounded-xl bg-neutral-50/70 dark:bg-white/[0.02] overflow-hidden">
                <div className="bg-neutral-100 dark:bg-white/5 px-3 py-2 border-b border-neutral-200 dark:border-white/10 flex justify-between items-center">
                  <span className="text-xs font-bold text-neutral-800 dark:text-neutral-300">Items in Order ({orderItems.length})</span>
                  <button
                    type="button"
                    onClick={() => setOrderItems([])}
                    className="text-[10px] text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 font-bold uppercase cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
                <div className="w-full overflow-x-auto min-w-0">
                  <table className="w-full min-w-[560px] table-auto text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-white/5 text-[10px] uppercase text-neutral-500 dark:text-neutral-400 font-bold">
                        <th className="px-3 py-2.5 whitespace-nowrap">Medicine</th>
                        <th className="px-3 py-2.5 text-right whitespace-nowrap">Price</th>
                        <th className="px-3 py-2.5 text-right whitespace-nowrap">Qty</th>
                        <th className="px-3 py-2.5 text-right whitespace-nowrap">Total</th>
                        <th className="px-3 py-2.5 text-center whitespace-nowrap">Expiry Date</th>
                        <th className="px-3 py-2.5 text-center whitespace-nowrap">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderItems.map((item) => (
                        <tr key={item.medicineId} className="border-b border-neutral-200 dark:border-white/5 text-xs text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100/60 dark:hover:bg-white/5">
                          <td className="px-3 py-2.5 font-semibold text-neutral-900 dark:text-white"><ExpandableText text={item.medicineName} maxLength={28} /></td>
                          <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">Rs. {Number(item.price || 0).toLocaleString()}</td>
                          <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">{Number(item.quantity || 0)}</td>
                          <td className="px-3 py-2.5 text-right font-mono text-indigo-600 dark:text-indigo-300 whitespace-nowrap">Rs. {(Number(item.price || 0) * Number(item.quantity || 0)).toLocaleString()}</td>
                          <td className="px-3 py-2.5 text-center font-mono text-neutral-600 dark:text-neutral-400 whitespace-nowrap">{item.expiryDate || 'N/A'}</td>
                          <td className="px-3 py-2.5 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.medicineId)}
                              className="text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 px-2 py-0.5 rounded text-[10px] font-bold border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 cursor-pointer"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-neutral-100/80 dark:bg-white/5 text-xs font-bold text-neutral-900 dark:text-white border-t border-neutral-200 dark:border-white/10">
                        <td colSpan={3} className="px-3 py-2.5 text-right whitespace-nowrap">Grand Total:</td>
                        <td className="px-3 py-2.5 text-right text-emerald-700 dark:text-emerald-400 font-mono whitespace-nowrap">
                          Rs. {orderItems.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0).toLocaleString()}
                        </td>
                        <td colSpan={2}></td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {viewType === 'list' ? (
        <DataTable
          rows={purchases}
          columns={[
            {
              key: 'id',
              header: t('pharmacyPurchases.table.purchaseId', 'Purchase ID'),
              render: (row) => (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 shadow-sm">
                  {row.purchaseNumber || row.id}
                </span>
              ),
            },
            { key: 'supplier', header: t('pharmacyPurchases.table.supplier', 'Supplier'), render: (row) => <span className="font-semibold text-neutral-900 dark:text-white break-words whitespace-normal block min-w-[140px]">{row.supplier}</span> },
            { key: 'medicines', header: t('pharmacyPurchases.table.orderedMedicines', 'Ordered Medicines'), render: (row) => <span className="text-neutral-700 dark:text-slate-300 break-words whitespace-normal min-w-[180px] max-w-[280px] block" title={row.medicines}>{row.medicines || `Count: ${row.medicineCount}`}</span> },
            { key: 'amount', header: t('pharmacyPurchases.table.totalAmount', 'Total Amount'), render: (row) => <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">Rs. {row.totalAmount.toLocaleString()}</span> },
            { key: 'date', header: t('pharmacyPurchases.table.orderDate', 'Order Date'), render: (row) => <span className="font-mono text-neutral-700 dark:text-slate-300 whitespace-nowrap">{row.orderDate}</span> },
            { key: 'expiry', header: t('pharmacyPurchases.table.expiryDate', 'Expiry Date'), render: (row) => <span className="font-mono text-neutral-700 dark:text-slate-300 whitespace-nowrap">{row.expiryDate || '—'}</span> },
            { key: 'status', header: t('pharmacyPurchases.table.deliveryStatus', 'Delivery Status'), render: (row) => <StatusBadge status={row.deliveryStatus} /> },
            {
              key: 'actions',
              header: t('pharmacyPurchases.table.actions', 'Actions'),
              className: 'text-right',
              render: (row) => {
                const actionId = String(row.dbId ?? row.id);
                const isToggling = fetchingPurchaseId === actionId || fetchingPurchaseId === row.id;
                return (
                  <div className="flex items-center gap-1.5 justify-end">
                    {row.deliveryStatus !== 'Delivered' ? (
                      <button
                        type="button"
                        disabled={isToggling}
                        onClick={() => handleReceiveStock(actionId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle size={13} className={isToggling ? 'animate-spin' : ''} />
                        {isToggling ? 'Receiving...' : t('pharmacyPurchases.table.markReceivedHint', 'Receive Stock')}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-medium whitespace-nowrap">
                        <CheckCircle size={13} />
                        {t('pharmacyPurchases.table.markReceived', 'Received')}
                      </span>
                    )}

                    <ViewActionButton
                      onClick={() => handleViewPurchase(actionId)}
                      title={t('pharmacyPurchases.table.viewDetails', 'View Details')}
                      size={12}
                      disabled={isToggling}
                    />

                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => handleStartEdit(actionId)}
                      className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 hover:text-amber-300 transition-all disabled:opacity-50 cursor-pointer"
                      title={t('pharmacyPurchases.table.editOrder', 'Edit Purchase')}
                    >
                      <Edit2 size={14} />
                    </button>

                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => handleDeletePurchase(actionId)}
                      className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 hover:bg-rose-500/20 hover:text-rose-300 transition-all disabled:opacity-50 cursor-pointer"
                      title={t('pharmacyPurchases.table.deleteOrder', 'Delete Purchase')}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              },
            },
          ]}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {purchases.map((order) => {
            const actionId = String(order.dbId ?? order.id);
            return (
              <PurchaseCard
                key={order.id}
                purchase={order}
                onView={() => handleViewPurchase(actionId)}
                onEdit={() => handleStartEdit(actionId)}
                onDelete={() => handleDeletePurchase(actionId)}
              />
            );
          })}
        </div>
      )}

      {/* View Details Modal */}
      {viewingPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div
            data-overlay-scrollable
            className="w-full max-w-3xl rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-5 sm:p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-neutral-200 dark:border-white/5 pb-3">
              <div>
                <h3 className="text-base font-bold text-neutral-900 dark:text-white">{t('pharmacyPurchases.details.title', 'Purchase Order Details')}</h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">ID: <span className="text-indigo-600 dark:text-indigo-400 font-mono font-bold">{viewingPurchase.purchaseNumber || viewingPurchase.id}</span></p>
              </div>
              <StatusBadge status={viewingPurchase.deliveryStatus} />
            </div>

            <DetailViewBody onClose={() => setViewingPurchase(null)}>
              <DetailViewGrid>
                <DetailViewField label={t('pharmacyPurchases.details.supplier', 'Supplier')} value={viewingPurchase.supplier} fullWidth />
                <DetailViewField
                  label={t('pharmacyPurchases.details.orderId', 'Purchase ID')}
                  value={viewingPurchase.purchaseNumber || viewingPurchase.id}
                  variant="highlight"
                />
                <DetailViewField
                  label={t('pharmacyPurchases.details.orderDate', 'Order Date')}
                  value={formatDetailDate(viewingPurchase.orderDate)}
                  variant="mono"
                />
                <DetailViewField
                  label={t('pharmacyPurchases.details.totalAmount', 'Total Amount')}
                  value={`Rs. ${Number(viewingPurchase.totalAmount || 0).toLocaleString()}`}
                />
                <DetailViewField
                  label={t('pharmacyPurchases.details.notes', 'Order Notes')}
                  value={<ExpandableText text={viewingPurchase.notes || 'No notes provided for this order.'} maxLength={100} />}
                  fullWidth
                />
              </DetailViewGrid>

              <div className="min-w-0 space-y-1.5">
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400 uppercase font-bold tracking-wider">
                  {t('pharmacyPurchases.details.medicines', 'Ordered Items')} ({viewingPurchase.items?.length || 0})
                </p>
                <div className="border border-neutral-200 dark:border-white/10 rounded-xl bg-neutral-50 dark:bg-white/5 overflow-hidden">
                  <div className="w-full overflow-x-auto min-w-0" data-overlay-scrollable>
                    <table className="w-full min-w-[540px] table-auto text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 dark:border-white/10 bg-neutral-100 dark:bg-white/5 text-[9px] uppercase text-neutral-500 dark:text-neutral-400 font-bold">
                          <th className="px-3 py-2.5 whitespace-nowrap">Medicine Name</th>
                          <th className="px-3 py-2.5 text-right whitespace-nowrap">Unit Price</th>
                          <th className="px-3 py-2.5 text-right whitespace-nowrap">Quantity</th>
                          <th className="px-3 py-2.5 text-right whitespace-nowrap">Line Total</th>
                          <th className="px-3 py-2.5 text-center whitespace-nowrap">Expiry Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewingPurchase.items?.map((item: any, idx: number) => {
                          const unitPrice = Number(item.price || 0);
                          const itemQty = Number(item.quantity || 0);
                          return (
                            <tr key={idx} className="border-b border-neutral-200 dark:border-white/10 text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100/50 dark:hover:bg-white/5">
                              <td className="px-3 py-2.5 font-semibold text-neutral-900 dark:text-white"><ExpandableText text={item.medicineName} maxLength={28} /></td>
                              <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">Rs. {unitPrice.toLocaleString()}</td>
                              <td className="px-3 py-2.5 text-right font-mono whitespace-nowrap">{itemQty}</td>
                              <td className="px-3 py-2.5 text-right font-mono text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                Rs. {(unitPrice * itemQty).toLocaleString()}
                              </td>
                              <td className="px-3 py-2.5 text-center font-mono text-neutral-600 dark:text-neutral-300 whitespace-nowrap">{item.expiryDate || 'N/A'}</td>
                            </tr>
                          );
                        })}
                        {(!viewingPurchase.items || viewingPurchase.items.length === 0) && (
                          <tr>
                            <td colSpan={5} className="p-4 text-center text-xs text-neutral-500 dark:text-neutral-400">
                              No items found in this order.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </DetailViewBody>
          </div>
        </div>
      )}

      {/* DRAWER / SHEET: EDIT PURCHASE ORDER */}
      <Sheet open={Boolean(editingPurchase)} onOpenChange={(open) => { if (!open) setEditingPurchase(null); }}>
        <SheetContent className="max-w-[min(36rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg lg:max-w-xl">
          {editingPurchase && (
            <>
              <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                    <ShoppingCart size={20} />
                  </div>
                  <div className="text-left">
                    <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                      Edit Purchase Order
                    </SheetTitle>
                    <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                      Modifying:{' '}
                      <span className="text-indigo-600 dark:text-indigo-400 font-mono font-bold">
                        {editingPurchase.purchaseNumber || editingPurchase.id}
                      </span>
                    </SheetDescription>
                  </div>
                </div>
                <SheetCloseButton />
              </SheetHeader>

              <SheetBody className="space-y-4 py-4 text-xs font-medium">
                {editError && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/80 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-center gap-2 shadow-xs">
                    <AlertCircle size={14} className="shrink-0 text-rose-600 dark:text-rose-400" />
                    <span className="font-bold">{editError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                      Supplier
                    </label>
                    <select
                      value={editSupplierIndex}
                      onChange={(e) => setEditSupplierIndex(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-[#111827] text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none cursor-pointer transition-all"
                    >
                      {suppliers.map((item, idx) => (
                        <option key={item.id} value={idx}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                      Status
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-[#111827] text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none cursor-pointer transition-all"
                    >
                      <option value="ordered">ordered</option>
                      <option value="received">received</option>
                      <option value="canceled">canceled</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Order Notes
                  </label>
                  <input
                    type="text"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="E.g., Monthly refill notes..."
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all"
                  />
                </div>

                {/* Add Item Panel within edit */}
                <div className="border border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.03] p-3.5 rounded-xl space-y-3">
                  <h4 className="text-xs font-bold text-neutral-900 dark:text-white">Add Medicine Item</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                        Medicine
                      </label>
                      <select
                        value={editMedicineId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setEditMedicineId(id);
                          setEditTopFieldsDirty(false);
                          const m = medicines.find(item => String(item.id) === String(id));
                          if (m) {
                            setEditPrice(m.price);
                            setEditExpiryDate(m.expiryDate || '');
                          } else {
                            setEditPrice('');
                            setEditExpiryDate('');
                          }
                        }}
                        className="w-full px-3 py-2 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-[#111827] text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none cursor-pointer transition-all"
                      >
                        <option value="">Select medicine...</option>
                        {medicines.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                        Unit Price (Rs.)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editPrice}
                        onChange={(e) => {
                          setEditPrice(e.target.value === '' ? '' : Number(e.target.value));
                          setEditTopFieldsDirty(true);
                        }}
                        placeholder="0.00"
                        className="w-full px-3 py-2 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                        Quantity
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={editQuantity}
                        onChange={(e) => {
                          setEditQuantity(e.target.value === '' ? '' : Number(e.target.value));
                          setEditTopFieldsDirty(true);
                        }}
                        className="w-full px-3 py-2 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all font-mono"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                        Expiry Date
                      </label>
                      <input
                        type="date"
                        value={editExpiryDate}
                        onChange={(e) => {
                          setEditExpiryDate(e.target.value);
                          setEditTopFieldsDirty(true);
                        }}
                        className="w-full px-3 py-2 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all font-mono"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleEditAddItem}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-white/5 border border-neutral-200 dark:border-white/10 text-xs font-bold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <Plus size={12} />
                    Add to List
                  </button>
                </div>

                {/* Table of items in Edit */}
                <div className="space-y-1.5">
                  <span className="text-[11px] text-neutral-600 dark:text-neutral-400 uppercase font-bold tracking-wider">
                    Items in this Order ({editOrderItems.length})
                  </span>
                  <div className="overflow-x-auto border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5">
                    <table className="w-full table-auto text-left border-collapse">
                      <thead>
                        <tr className="border-b border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 text-[10px] uppercase text-neutral-500 dark:text-neutral-400 font-bold">
                          <th className="p-2.5">Medicine</th>
                          <th className="p-2.5 text-right">Price</th>
                          <th className="p-2.5 text-right">Qty</th>
                          <th className="p-2.5 text-right">Total</th>
                          <th className="p-2.5 text-center">Expiry</th>
                          <th className="p-2.5 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {editOrderItems.map((item, idx) => (
                          <tr key={idx} className="border-b border-neutral-100 dark:border-white/10 text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-white/5">
                            <td className="p-2.5 font-semibold text-neutral-900 dark:text-white">{item.medicineName}</td>
                            <td className="p-2 text-right">
                              <input
                                type="number"
                                min={0}
                                value={item.price}
                                onChange={(e) => handleEditOrderItemField(idx, 'price', e.target.value === '' ? 0 : Number(e.target.value))}
                                className="w-24 min-w-[96px] px-2 py-1 text-right font-mono text-xs border border-neutral-200 dark:border-white/10 rounded-lg bg-white dark:bg-white/5 text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-500"
                              />
                            </td>
                            <td className="p-2 text-right">
                              <input
                                type="number"
                                min={1}
                                value={item.quantity}
                                onChange={(e) => handleEditOrderItemField(idx, 'quantity', Math.max(1, Number(e.target.value) || 1))}
                                className="w-20 min-w-[80px] px-2 py-1 text-right font-mono text-xs border border-neutral-200 dark:border-white/10 rounded-lg bg-white dark:bg-white/5 text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-500"
                              />
                            </td>
                            <td className="p-2.5 text-right font-mono text-indigo-600 dark:text-indigo-300 whitespace-nowrap">Rs. {(item.price * item.quantity).toLocaleString()}</td>
                            <td className="p-2 text-center">
                              <input
                                type="date"
                                value={item.expiryDate || ''}
                                onChange={(e) => handleEditOrderItemField(idx, 'expiryDate', e.target.value)}
                                className="px-2 py-1 font-mono text-xs border border-neutral-200 dark:border-white/10 rounded-lg bg-white dark:bg-white/5 text-neutral-900 dark:text-white focus:outline-none focus:border-indigo-500"
                              />
                            </td>
                            <td className="p-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleEditRemoveItem(item.medicineId)}
                                className="text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 px-2 py-0.5 rounded text-[10px] font-bold border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 cursor-pointer"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                        <tr className="bg-neutral-50 dark:bg-white/5 text-xs font-bold text-neutral-900 dark:text-white border-t border-neutral-200 dark:border-white/10">
                          <td colSpan={3} className="p-2.5 text-right">Grand Total:</td>
                          <td className="p-2.5 text-right text-emerald-600 dark:text-emerald-400 font-mono">
                            Rs. {editOrderItems.reduce((sum, item) => sum + item.price * item.quantity, 0).toLocaleString()}
                          </td>
                          <td colSpan={2}></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </SheetBody>

              <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => setEditingPurchase(null)}
                  className="px-4 py-2.5 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-xl transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={editOrderItems.length === 0}
                  className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] rounded-xl shadow-md shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  Save Changes
                </button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}
