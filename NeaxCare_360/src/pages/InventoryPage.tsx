import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Search,
  Package,
  AlertTriangle,
  X,
  Check,
  ArrowRight,
  TrendingUp,
  SlidersHorizontal,
  PackageOpen,
  Building,
  Users,
  ArrowDownLeft,
  ArrowUpRight,
  Trash2,
  Edit,
  RefreshCw,
  FileSpreadsheet,
  AlertCircle,
  Calendar,
  MapPin,
  Activity,
  Phone,
  Mail,
  DollarSign
} from 'lucide-react';
import { InventoryItem, demoInventory, inventorySuppliers } from '../data/inventory';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  listInventoryItemsApi,
  createInventoryItemApi,
  updateInventoryItemApi,
  deleteInventoryItemApi,
  listStockTransactionsApi,
  createStockTransactionApi,
  listVendorsApi,
  createVendorApi,
  listWarehousesApi,
  createWarehouseApi,
  getReorderAlertsApi,
  getStockSummaryApi,
  getConsumptionReportsApi,
  getApiErrorMessage
} from '@/api/api';

// Interfaces matching Swagger schema structures
interface Warehouse {
  id?: number | string;
  name: string;
  code: string;
  location: string;
  capacity?: number;
  description?: string;
}

interface Vendor {
  id?: number | string;
  name: string;
  contact_person?: string;
  email: string;
  phone: string;
  address?: string;
  status?: string;
}

interface StockTransaction {
  id?: number | string;
  item_id: number | string;
  item_name?: string;
  transaction_type: 'IN' | 'OUT';
  quantity: number;
  warehouse_id?: number | string;
  vendor_id?: number | string;
  reference_number?: string;
  notes?: string;
  created_at?: string;
}

export const InventoryPage: React.FC = () => {
  const { theme, inventory: localContextInventory } = useApp();

  // Navigation & View Tabs
  const [activeTab, setActiveTab] = useState<'items' | 'warehouses' | 'vendors' | 'reports'>('items');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | 'Pharmaceuticals' | 'Surgical Supplies' | 'Lab Reagents' | 'PPE & Safety' | 'General Equipment'>('All');

  // API vs Fallback State
  const [isLive, setIsLive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Core Data States
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [reorderAlerts, setReorderAlerts] = useState<any[]>([]);
  const [stockSummary, setStockSummary] = useState<any | null>(null);
  const [consumptionReport, setConsumptionReport] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);

  // Modals Visibility
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemModalMode, setItemModalMode] = useState<'add' | 'edit'>('add');
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  const [showTxModal, setShowTxModal] = useState(false);
  const [showWarehouseModal, setShowWarehouseModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);

  // Form Fields - Item
  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState<InventoryItem['category']>('Pharmaceuticals');
  const [itemQuantity, setItemQuantity] = useState(100);
  const [itemMinRequired, setItemMinRequired] = useState(20);
  const [itemUnit, setItemUnit] = useState('Tablets');
  const [itemExpiryDate, setItemExpiryDate] = useState('');
  const [itemPricePerUnit, setItemPricePerUnit] = useState(0.15);
  const [itemSupplier, setItemSupplier] = useState('');

  // Form Fields - Transaction
  const [txItemId, setTxItemId] = useState('');
  const [txType, setTxType] = useState<'IN' | 'OUT'>('IN');
  const [txQty, setTxQty] = useState(10);
  const [txWarehouseId, setTxWarehouseId] = useState('');
  const [txVendorId, setTxVendorId] = useState('');
  const [txRef, setTxRef] = useState('');
  const [txNotes, setTxNotes] = useState('');

  // Form Fields - Warehouse
  const [whName, setWhName] = useState('');
  const [whCode, setWhCode] = useState('');
  const [whLocation, setWhLocation] = useState('');
  const [whCapacity, setWhCapacity] = useState(1000);
  const [whDesc, setWhDesc] = useState('');

  // Form Fields - Vendor
  const [vendorName, setVendorName] = useState('');
  const [vendorContact, setVendorContact] = useState('');
  const [vendorEmail, setVendorEmail] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorAddress, setVendorAddress] = useState('');

  // Display Toast helper
  const triggerToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Fetch all inventory data
  const loadAllData = useCallback(async (showNotification = false) => {
    setLoading(true);
    try {
      // Fetch items from backend
      const itemsRes = await listInventoryItemsApi();
      if (itemsRes?.success && Array.isArray(itemsRes.data)) {
        const mappedItems = itemsRes.data.map((i: any) => ({
          id: String(i.id),
          name: i.name,
          category: i.category || 'Pharmaceuticals',
          quantity: Number(i.quantity ?? i.stock_level ?? 0),
          minRequired: Number(i.min_required ?? i.min_level ?? 10),
          unit: i.unit || 'Units',
          expiryDate: i.expiry_date,
          pricePerUnit: Number(i.price_per_unit ?? 0.0),
          supplier: i.supplier_name || i.supplier || 'N/A',
          status: i.status || (Number(i.quantity ?? 0) <= 0 ? 'Out of Stock' : Number(i.quantity ?? 0) <= Number(i.min_required ?? 10) ? 'Low Stock' : 'In Stock')
        }));
        setItems(mappedItems);
        setIsLive(true);
      } else {
        throw new Error("Invalid API response format");
      }

      // Fetch Warehouses
      const whRes = await listWarehousesApi();
      if (whRes?.success && Array.isArray(whRes.data)) {
        setWarehouses(whRes.data);
      }

      // Fetch Vendors
      const vendorsRes = await listVendorsApi();
      if (vendorsRes?.success && Array.isArray(vendorsRes.data)) {
        setVendors(vendorsRes.data);
      }

      // Fetch Transactions
      try {
        const txRes = await listStockTransactionsApi();
        if (txRes?.success && Array.isArray(txRes.data)) {
          setTransactions(txRes.data);
        }
      } catch (txErr) {
        console.warn("Failed to fetch transactions:", txErr);
      }

      // Fetch Reports & Alerts
      try {
        const alertsRes = await getReorderAlertsApi();
        if (alertsRes?.success) setReorderAlerts(alertsRes.data || []);

        const summaryRes = await getStockSummaryApi();
        if (summaryRes?.success) setStockSummary(summaryRes.data || null);

        const reportsRes = await getConsumptionReportsApi();
        if (reportsRes?.success) setConsumptionReport(reportsRes.data || []);
      } catch (repErr) {
        console.warn("Failed to fetch reports/alerts:", repErr);
      }

      if (showNotification) {
        triggerToast("Inventory data synced from server successfully.", "success");
      }
    } catch (err) {
      console.warn("API list failed, falling back to mock data:", err);
      setIsLive(false);
      setItems(localContextInventory.length > 0 ? localContextInventory : demoInventory);

      const adaptedVendors = inventorySuppliers.map(s => ({
        id: s.id,
        name: s.name,
        contact_person: 'Procurement manager',
        email: s.contact,
        phone: '+1 555-0199',
        address: 'Main Supply Depot',
        status: s.status
      }));
      setVendors(adaptedVendors);

      setWarehouses([
        { id: 'WH-01', name: 'Central Hospital Warehouse', code: 'C-WH-1', location: 'Ground Floor, Wing B', capacity: 5000, description: 'Main storage unit' },
        { id: 'WH-02', name: 'Pharmacy Sub-Depot', code: 'P-SD-2', location: '1st Floor, Room 102', capacity: 1500, description: 'Quick access items' },
        { id: 'WH-03', name: 'Cold-Chain Storage', code: 'CC-S-3', location: 'Basement, Wing A', capacity: 800, description: 'Refrigerated vaccines & reagents' }
      ]);

      setTransactions([
        { id: 'TX-101', item_id: 'INV-101', item_name: 'Amoxicillin 500mg', transaction_type: 'IN', quantity: 500, reference_number: 'REF-00918', created_at: '2026-06-15T10:00:00Z', notes: 'Monthly routine stock replenishment' },
        { id: 'TX-102', item_id: 'INV-105', item_name: 'N95 Respirator Masks', transaction_type: 'OUT', quantity: 120, reference_number: 'REF-00922', created_at: '2026-06-16T08:30:00Z', notes: 'Dispensed to Ward 3 Nursing Desk' }
      ]);
    } finally {
      setLoading(false);
    }
  }, [localContextInventory]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Handle Item Create/Update
  const handleItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || itemQuantity < 0) return;

    const payload = {
      name: itemName,
      category: itemCategory,
      quantity: itemQuantity,
      min_required: itemMinRequired,
      unit: itemUnit,
      expiry_date: itemExpiryDate || undefined,
      price_per_unit: itemPricePerUnit,
      supplier_name: itemSupplier || undefined
    };

    setLoading(true);
    try {
      if (itemModalMode === 'add') {
        const res = await createInventoryItemApi(payload);
        if (res?.success) {
          triggerToast("Inventory item registered successfully.", "success");
        } else {
          throw new Error("Server rejected create");
        }
      } else if (selectedItem) {
        const res = await updateInventoryItemApi(selectedItem.id, payload);
        if (res?.success) {
          triggerToast("Inventory item updated successfully.", "success");
        } else {
          throw new Error("Server rejected edit");
        }
      }
      setShowItemModal(false);
      loadAllData();
    } catch (err) {
      if (!isLive) {
        const mockNewItem: InventoryItem = {
          id: selectedItem?.id || `INV-${100 + items.length + 1}`,
          name: itemName,
          category: itemCategory,
          quantity: itemQuantity,
          minRequired: itemMinRequired,
          unit: itemUnit,
          expiryDate: itemExpiryDate || undefined,
          pricePerUnit: itemPricePerUnit,
          supplier: itemSupplier || 'Custom Supplier',
          status: itemQuantity <= 0 ? 'Out of Stock' : itemQuantity <= itemMinRequired ? 'Low Stock' : 'In Stock'
        };

        if (itemModalMode === 'add') {
          setItems(prev => [mockNewItem, ...prev]);
          triggerToast("Batch registered (Demo Mode)", "success");
        } else {
          setItems(prev => prev.map(item => item.id === selectedItem?.id ? mockNewItem : item));
          triggerToast("Batch updated (Demo Mode)", "success");
        }
        setShowItemModal(false);
      } else {
        triggerToast(getApiErrorMessage(err), "error");
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Item Delete
  const handleItemDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this inventory item?")) return;
    setLoading(true);
    try {
      const res = await deleteInventoryItemApi(id);
      if (res?.success) {
        triggerToast("Inventory item deleted successfully.", "success");
      } else {
        throw new Error("Server rejected delete");
      }
      loadAllData();
    } catch (err) {
      if (!isLive) {
        setItems(prev => prev.filter(i => i.id !== id));
        triggerToast("SKU removed (Demo Mode)", "success");
      } else {
        triggerToast(getApiErrorMessage(err), "error");
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Stock Transaction
  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txItemId || txQty <= 0) return;

    const payload = {
      item_id: txItemId,
      transaction_type: txType,
      quantity: txQty,
      warehouse_id: txWarehouseId || undefined,
      vendor_id: txVendorId || undefined,
      reference_number: txRef || undefined,
      notes: txNotes || undefined
    };

    setLoading(true);
    try {
      const res = await createStockTransactionApi(payload);
      if (res?.success) {
        triggerToast("Stock transaction logged and updated successfully.", "success");
        setShowTxModal(false);
        loadAllData();
      } else {
        throw new Error("Server rejected transaction");
      }
    } catch (err) {
      if (!isLive) {
        setItems(prev => prev.map(item => {
          if (item.id === txItemId) {
            const newQty = txType === 'IN' ? item.quantity + txQty : Math.max(0, item.quantity - txQty);
            return {
              ...item,
              quantity: newQty,
              status: newQty <= 0 ? 'Out of Stock' : newQty <= item.minRequired ? 'Low Stock' : 'In Stock'
            };
          }
          return item;
        }));

        const matchedItem = items.find(i => i.id === txItemId);
        const newTx: StockTransaction = {
          id: `TX-${200 + transactions.length + 1}`,
          item_id: txItemId,
          item_name: matchedItem?.name || 'Unknown SKU',
          transaction_type: txType,
          quantity: txQty,
          reference_number: txRef || `REF-${Math.floor(10000 + Math.random() * 90000)}`,
          created_at: new Date().toISOString(),
          notes: txNotes || 'Manual stock override log'
        };

        setTransactions(prev => [newTx, ...prev]);
        triggerToast(`Recorded Stock ${txType} transaction (Demo Mode)`, "success");
        setShowTxModal(false);
      } else {
        triggerToast(getApiErrorMessage(err), "error");
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Warehouse Create
  const handleWarehouseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whName.trim() || !whCode.trim()) return;

    const payload = {
      name: whName,
      code: whCode,
      location: whLocation,
      capacity: whCapacity,
      description: whDesc
    };

    setLoading(true);
    try {
      const res = await createWarehouseApi(payload);
      if (res?.success) {
        triggerToast("Warehouse unit created successfully.", "success");
        setShowWarehouseModal(false);
        loadAllData();
      } else {
        throw new Error("Server rejected create");
      }
    } catch (err) {
      if (!isLive) {
        const newWh: Warehouse = {
          id: `WH-${100 + warehouses.length + 1}`,
          ...payload
        };
        setWarehouses(prev => [...prev, newWh]);
        triggerToast("Warehouse registered (Demo Mode)", "success");
        setShowWarehouseModal(false);
      } else {
        triggerToast(getApiErrorMessage(err), "error");
      }
    } finally {
      setLoading(false);
    }
  };

  // Handle Vendor Create
  const handleVendorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim() || !vendorEmail.trim()) return;

    const payload = {
      name: vendorName,
      contact_person: vendorContact,
      email: vendorEmail,
      phone: vendorPhone,
      address: vendorAddress
    };

    setLoading(true);
    try {
      const res = await createVendorApi(payload);
      if (res?.success) {
        triggerToast("Supplier profile created successfully.", "success");
        setShowVendorModal(false);
        loadAllData();
      } else {
        throw new Error("Server rejected create");
      }
    } catch (err) {
      if (!isLive) {
        const newVendor: Vendor = {
          id: `SPL-${100 + vendors.length + 1}`,
          name: vendorName,
          contact_person: vendorContact,
          email: vendorEmail,
          phone: vendorPhone,
          address: vendorAddress,
          status: 'Approved'
        };
        setVendors(prev => [...prev, newVendor]);
        triggerToast("Vendor registered (Demo Mode)", "success");
        setShowVendorModal(false);
      } else {
        triggerToast(getApiErrorMessage(err), "error");
      }
    } finally {
      setLoading(false);
    }
  };

  // Reset forms for clean launch
  const openAddItem = () => {
    setItemModalMode('add');
    setSelectedItem(null);
    setItemName('');
    setItemCategory('Pharmaceuticals');
    setItemQuantity(100);
    setItemMinRequired(20);
    setItemUnit('Tablets');
    setItemExpiryDate('');
    setItemPricePerUnit(0.15);
    setItemSupplier('');
    setShowItemModal(true);
  };

  const openEditItem = (item: InventoryItem) => {
    setItemModalMode('edit');
    setSelectedItem(item);
    setItemName(item.name);
    setItemCategory(item.category);
    setItemQuantity(item.quantity);
    setItemMinRequired(item.minRequired);
    setItemUnit(item.unit);
    setItemExpiryDate(item.expiryDate || '');
    setItemPricePerUnit(item.pricePerUnit);
    setItemSupplier(item.supplier);
    setShowItemModal(true);
  };

  const openTransaction = () => {
    setTxItemId(items[0]?.id || '');
    setTxType('IN');
    setTxQty(50);
    setTxWarehouseId(warehouses[0]?.id?.toString() || '');
    setTxVendorId(vendors[0]?.id?.toString() || '');
    setTxRef('');
    setTxNotes('');
    setShowTxModal(true);
  };

  const openAddWarehouse = () => {
    setWhName('');
    setWhCode('');
    setWhLocation('');
    setWhCapacity(2000);
    setWhDesc('');
    setShowWarehouseModal(true);
  };

  const openAddVendor = () => {
    setVendorName('');
    setVendorContact('');
    setVendorEmail('');
    setVendorPhone('');
    setVendorAddress('');
    setShowVendorModal(true);
  };

  // Click handler for the dynamic toolbar button
  const handleDynamicButtonClick = () => {
    if (activeTab === 'items') {
      openAddItem();
    } else if (activeTab === 'warehouses') {
      openAddWarehouse();
    } else if (activeTab === 'vendors') {
      openAddVendor();
    } else if (activeTab === 'reports') {
      openTransaction();
    }
  };

  // Label for the dynamic toolbar button
  const getDynamicButtonLabel = () => {
    if (activeTab === 'items') return 'Create Item';
    if (activeTab === 'warehouses') return 'Create Warehouse';
    if (activeTab === 'vendors') return 'Create Vendor';
    return 'Create Transaction';
  };

  // Filters logic
  const filteredInv = items.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.id.toLowerCase().includes(search.toLowerCase()) ||
      item.supplier.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = catFilter === 'All' || item.category === catFilter;
    return matchesSearch && matchesFilter;
  });

  const lowStockCount = items.filter(i => i.status === 'Low Stock' || i.status === 'Out of Stock').length;

  return (
    <div className="space-y-6 text-left relative min-h-screen bg-slate-50/50 p-4 md:p-6 text-slate-800">

      {/* Toast Banner */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-5 right-5 z-50 p-4 rounded-xl shadow-lg border flex items-center gap-3 font-semibold text-xs min-w-[280px] bg-white
              ${toast.type === 'success'
                ? 'border-emerald-200 text-emerald-600'
                : toast.type === 'error'
                  ? 'border-rose-200 text-rose-600'
                  : 'border-indigo-200 text-indigo-600'}`}
          >
            {toast.type === 'success' ? <Check size={16} /> : <AlertCircle size={16} />}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header and API status */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <PageHeader title="Resource Management" subtitle="Real-time Inventory, Warehousing & Vendor API Portal" />
          <div className="mt-2 flex items-center gap-2">
            <span className={`inline-flex h-2.5 w-2.5 rounded-full ${isLive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`} />
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
              {isLive ? 'Live API Connected' : 'Offline Fallback (Demo Registry)'}
            </span>
          </div>
        </div>

        {/* Global Toolbar buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => loadAllData(true)}
            className="flex items-center justify-center p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-all cursor-pointer"
            title="Refresh database records"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={handleDynamicButtonClick}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white shadow-sm cursor-pointer"
          >
            <Plus size={14} />
            {getDynamicButtonLabel()}
          </button>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex border-b border-slate-200 pb-1 gap-2 overflow-x-auto">
        {[
          { id: 'items', label: 'Inventory Stock', icon: Package },
          { id: 'warehouses', label: 'Warehousing Units', icon: Building },
          { id: 'vendors', label: 'Authorized Vendors', icon: Users },
          { id: 'reports', label: 'Transactions & Alerts', icon: FileSpreadsheet }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer
                ${isActive
                  ? 'bg-indigo-50 text-indigo-600 border border-indigo-200/50'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 bg-white flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[9px] uppercase text-slate-500 font-bold block">Registered   Items</span>
            <span className="text-xl font-extrabold text-slate-800">{items.length} Items</span>
          </div>
          <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
            <Package size={16} />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[9px] uppercase text-amber-800 font-bold block">Stock Alerts</span>
            <span className="text-xl font-extrabold text-amber-700">{lowStockCount} SKUs</span>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-100 text-amber-700">
            <AlertTriangle size={16} className={lowStockCount > 0 ? "animate-pulse" : ""} />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[9px] uppercase text-emerald-800 font-bold block">Active Warehouse</span>
            <span className="text-xl font-extrabold text-emerald-700">{warehouses.length} Units</span>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-700">
            <Building size={16} />
          </div>
        </div>

        <div className="p-4 rounded-xl border border-purple-200 bg-purple-50/50 flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[9px] uppercase text-purple-800 font-bold block">Supply Partners</span>
            <span className="text-xl font-extrabold text-purple-700">{vendors.length} Vendors</span>
          </div>
          <div className="p-2.5 rounded-lg bg-purple-100 text-purple-700">
            <Users size={16} />
          </div>
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="min-h-[400px]">
        {activeTab === 'items' && (
          <div className="space-y-4">

            {/* Search and category filters */}
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="relative w-full sm:w-80 group">
                <Search size={14} className="absolute left-3.5 top-3.5 text-slate-400 transition-colors group-focus-within:text-indigo-500" />
                <input
                  type="text"
                  placeholder="Search SKU name, supplier, code..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 outline-none rounded-xl focus:border-indigo-500 text-xs text-slate-800 placeholder-slate-400"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto w-full sm:w-auto p-1 rounded-xl bg-slate-100 border border-slate-200">
                {(['All', 'Pharmaceuticals', 'Surgical Supplies', 'Lab Reagents', 'PPE & Safety'] as const).map((tab) => {
                  const isActive = catFilter === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => setCatFilter(tab as any)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-semibold whitespace-nowrap transition-colors cursor-pointer
                        ${isActive
                          ? 'bg-indigo-600 text-white font-bold'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'}`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Catalog Grid/Table */}
            <div className="p-6 rounded-2xl border bg-white border-slate-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-400 font-bold">
                      <th className="py-3 px-4">Item SKU / Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">In Stock</th>
                      <th className="py-3 px-4">Min Target</th>
                      <th className="py-3 px-4">Price/Unit</th>
                      <th className="py-3 px-4">Supplier Partner</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInv.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center py-8 text-slate-400 font-semibold">
                          No matching records found. Register a batch or change filters.
                        </td>
                      </tr>
                    ) : (
                      filteredInv.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-slate-800">
                            <div>
                              {item.name}
                              <span className="text-[9px] text-slate-400 block font-mono">ID: {item.id}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600">{item.category}</td>
                          <td className="py-3.5 px-4 font-mono font-semibold text-indigo-600">{item.quantity} {item.unit}</td>
                          <td className="py-3.5 px-4 font-mono text-slate-600">{item.minRequired}</td>
                          <td className="py-3.5 px-4 font-mono text-slate-600">${item.pricePerUnit.toFixed(2)}</td>
                          <td className="py-3.5 px-4 text-slate-600">{item.supplier}</td>
                          <td className="py-3.5 px-4">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-bold border
                              ${item.status === 'In Stock' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' :
                                item.status === 'Low Stock' ? 'bg-amber-50 border-amber-100 text-amber-600' :
                                  'bg-rose-50 border-rose-100 text-rose-600'}`}>
                              {item.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => openEditItem(item)}
                                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-all cursor-pointer"
                                title="Edit Item Details"
                              >
                                <Edit size={12} />
                              </button>
                              <button
                                onClick={() => handleItemDelete(item.id)}
                                className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 hover:text-rose-700 transition-all cursor-pointer"
                                title="Delete SKU"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {activeTab === 'warehouses' && (
          <div className="space-y-4">

            {/* Header section */}
            <div className="border-b border-slate-200 pb-2">
              <h4 className="font-bold text-sm uppercase tracking-wider text-slate-800">Warehousing & Storage Units</h4>
            </div>

            {/* Grid of Warehouses */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {warehouses.map((wh) => (
                <div key={wh.id} className="p-5 rounded-2xl border border-slate-200 bg-white flex flex-col justify-between space-y-4 text-left shadow-sm">
                  <div>
                    <div className="flex items-start justify-between">
                      <h5 className="font-bold text-sm text-slate-800">{wh.name}</h5>
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[9px] font-mono text-slate-500 uppercase">
                        {wh.code}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                      <MapPin size={12} className="text-indigo-500 shrink-0" />
                      <span>{wh.location}</span>
                    </div>

                    <p className="mt-2 text-xs text-slate-500 leading-relaxed line-clamp-2">
                      {wh.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Capacity Threshold:</span>
                    <span className="font-mono font-bold text-slate-800">{wh.capacity || 1000} SKU Slots</span>
                  </div>
                </div>
              ))}
            </div>

          </div>
        )}

        {activeTab === 'vendors' && (
          <div className="space-y-4">

            {/* Header section */}
            <div className="border-b border-slate-200 pb-2">
              <h4 className="font-bold text-sm uppercase tracking-wider text-slate-800">Supply Chain & Vendors Registry</h4>
            </div>

            {/* Vendor Table list */}
            <div className="p-6 rounded-2xl border bg-white border-slate-200 shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase text-slate-400 font-bold">
                      <th className="py-3 px-4">Vendor Partner</th>
                      <th className="py-3 px-4">Key Contact</th>
                      <th className="py-3 px-4">Email Address</th>
                      <th className="py-3 px-4">Phone Number</th>
                      <th className="py-3 px-4">Logistics Depot</th>
                      <th className="py-3 px-4 text-right">Approval Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vendors.map((vendor) => (
                      <tr key={vendor.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-slate-800">{vendor.name}</td>
                        <td className="py-3.5 px-4 text-slate-500">{vendor.contact_person || 'N/A'}</td>
                        <td className="py-3.5 px-4 font-mono text-indigo-600">
                          <div className="flex items-center gap-1.5">
                            <Mail size={12} className="text-slate-400" />
                            {vendor.email}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600">
                          <div className="flex items-center gap-1.5">
                            <Phone size={12} className="text-slate-400" />
                            {vendor.phone}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">{vendor.address || 'Central Delivery Area'}</td>
                        <td className="py-3.5 px-4 text-right">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[9px] font-bold border uppercase
                            ${vendor.status === 'Approved' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' :
                              'bg-amber-50 border-amber-100 text-amber-600'}`}>
                            {vendor.status || 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-6">

            {/* Grid of Report Widgets */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

              {/* Recent Ledger transactions */}
              <div className="p-6 rounded-2xl border bg-white border-slate-200 text-left shadow-sm">
                <h4 className="font-bold text-sm uppercase tracking-wider text-slate-800 mb-4">Stock Ledger Logs</h4>
                <div className="space-y-3.5 max-h-[350px] overflow-y-auto pr-2">
                  {transactions.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">No ledger entries recorded yet.</p>
                  ) : (
                    transactions.map((tx) => (
                      <div key={tx.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${tx.transaction_type === 'IN' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                              {tx.transaction_type}
                            </span>
                            <span className="text-xs font-bold text-slate-800">{tx.item_name || `SKU ID: ${tx.item_id}`}</span>
                          </div>
                          <span className="text-[10px] text-slate-500 block">{tx.notes || 'No description logged.'}</span>
                          <span className="text-[8px] font-mono text-slate-400 block">
                            {tx.created_at ? new Date(tx.created_at).toLocaleString() : 'N/A'}
                          </span>
                        </div>

                        <div className="text-right space-y-1">
                          <span className={`text-sm font-extrabold ${tx.transaction_type === 'IN' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {tx.transaction_type === 'IN' ? '+' : '-'}{tx.quantity}
                          </span>
                          <span className="text-[8px] font-mono text-slate-400 block">{tx.reference_number || 'No Ref'}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Alerts & Critical Stock warnings */}
              <div className="p-6 rounded-2xl border bg-white border-slate-200 text-left flex flex-col justify-between shadow-sm">
                <div>
                  <h4 className="font-bold text-sm uppercase tracking-wider text-slate-800 mb-4">Critical Shortages & Alerts</h4>
                  <div className="space-y-3">
                    {items.filter(i => i.status === 'Low Stock' || i.status === 'Out of Stock').length === 0 ? (
                      <div className="p-4 rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-600 text-xs flex items-center gap-2">
                        <Check size={16} />
                        <span>All inventory levels are above the safety thresholds.</span>
                      </div>
                    ) : (
                      items.filter(i => i.status === 'Low Stock' || i.status === 'Out of Stock').map((item) => (
                        <div key={item.id} className="p-3 rounded-xl border border-rose-100 bg-rose-50 text-rose-600 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <AlertTriangle size={14} className="text-rose-500 animate-pulse" />
                            <div>
                              <span className="text-xs font-bold text-slate-800 block">{item.name}</span>
                              <span className="text-[9px] text-slate-500 block font-mono">
                                Stock: {item.quantity} / Limit: {item.minRequired} {item.unit}
                              </span>
                            </div>
                          </div>

                          <button
                            onClick={() => {
                              setItemModalMode('edit');
                              setSelectedItem(item);
                              setItemName(item.name);
                              setItemCategory(item.category);
                              setItemQuantity(item.minRequired * 3);
                              setItemMinRequired(item.minRequired);
                              setItemUnit(item.unit);
                              setItemExpiryDate(item.expiryDate || '');
                              setItemPricePerUnit(item.pricePerUnit);
                              setItemSupplier(item.supplier);
                              setShowItemModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 transition-all font-bold text-[9px] text-white cursor-pointer"
                          >
                            Restock Now
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 mt-4 text-[10px] text-slate-500 leading-relaxed">
                  📢 <strong>AI Forecast:</strong> Reorder requests are generated automatically when stock falls below the minimum required limit.
                </div>
              </div>

            </div>

          </div>
        )}
      </div>

      {/* MODALS SECTION */}

      {/* Modal: Add/Edit Item */}
      <AnimatePresence>
        {showItemModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowItemModal(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[480px] h-[580px] bg-white border border-slate-200 rounded-2xl p-6 z-50 overflow-y-auto text-slate-800 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900">
                  {itemModalMode === 'add' ? 'Register Batch Stock SKU' : 'Update Stock Item Details'}
                </h3>
                <button
                  onClick={() => setShowItemModal(false)}
                  className="p-1 rounded hover:bg-slate-100 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleItemSubmit} className="space-y-4 text-left text-xs">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">SKU / Item Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Surgical Gowns Sterile"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Category</label>
                    <select
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value as any)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="Pharmaceuticals">Pharmaceuticals</option>
                      <option value="Surgical Supplies">Surgical Supplies</option>
                      <option value="Lab Reagents">Lab Reagents</option>
                      <option value="PPE & Safety">PPE & Safety</option>
                      <option value="General Equipment">General Equipment</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">In Stock Count</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={itemQuantity}
                      onChange={(e) => setItemQuantity(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Min Target limit</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={itemMinRequired}
                      onChange={(e) => setItemMinRequired(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Measurement Unit</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Tablets, Pairs, Vials"
                      value={itemUnit}
                      onChange={(e) => setItemUnit(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Price Per Unit ($)</label>
                    <input
                      type="number"
                      required
                      step="0.01"
                      min={0}
                      value={itemPricePerUnit}
                      onChange={(e) => setItemPricePerUnit(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Expiry Date (Optional)</label>
                    <input
                      type="text"
                      placeholder="YYYY-MM-DD"
                      value={itemExpiryDate}
                      onChange={(e) => setItemExpiryDate(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Supplier Partner / Vendor</label>
                  <select
                    value={itemSupplier}
                    onChange={(e) => setItemSupplier(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">Select Vendor Partner</option>
                    {vendors.map(v => (
                      <option key={v.id} value={v.name}>{v.name}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full mt-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Processing...' : 'Save Database Record'}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Modal: Post Stock Transaction */}
      <AnimatePresence>
        {showTxModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowTxModal(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[460px] h-[520px] bg-white border border-slate-200 rounded-2xl p-6 z-50 overflow-y-auto text-slate-800 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900">
                  Record Stock Transaction
                </h3>
                <button
                  onClick={() => setShowTxModal(false)}
                  className="p-1 rounded hover:bg-slate-100 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleTxSubmit} className="space-y-4 text-left text-xs">

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Target Item SKU</label>
                  <select
                    value={txItemId}
                    onChange={(e) => setTxItemId(e.target.value)}
                    required
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    {items.map(i => (
                      <option key={i.id} value={i.id}>{i.name} (Stock: {i.quantity})</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Transaction Type</label>
                    <select
                      value={txType}
                      onChange={(e) => setTxType(e.target.value as 'IN' | 'OUT')}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-bold"
                    >
                      <option value="IN">STOCK IN (+)</option>
                      <option value="OUT">STOCK OUT (-)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Quantity</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={txQty}
                      onChange={(e) => setTxQty(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Storage Depot</label>
                    <select
                      value={txWarehouseId}
                      onChange={(e) => setTxWarehouseId(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="">Select Storage Depot</option>
                      {warehouses.map(w => (
                        <option key={w.id} value={w.id?.toString()}>{w.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Reference Number</label>
                    <input
                      type="text"
                      placeholder="e.g. PO-88902"
                      value={txRef}
                      onChange={(e) => setTxRef(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Audit Notes</label>
                  <textarea
                    placeholder="Provide reason for stock adjustment..."
                    rows={3}
                    value={txNotes}
                    onChange={(e) => setTxNotes(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Logging transaction...' : 'Commit Stock ledger'}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Modal: Add Warehouse */}
      <AnimatePresence>
        {showWarehouseModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowWarehouseModal(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[440px] h-[480px] bg-white border border-slate-200 rounded-2xl p-6 z-50 overflow-y-auto text-slate-800 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900">
                  Add Storage Warehouse
                </h3>
                <button
                  onClick={() => setShowWarehouseModal(false)}
                  className="p-1 rounded hover:bg-slate-100 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleWarehouseSubmit} className="space-y-4 text-left text-xs">

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Warehouse Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. North wing Cold chain"
                    value={whName}
                    onChange={(e) => setWhName(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Depot Code</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. DEPOT-04"
                      value={whCode}
                      onChange={(e) => setWhCode(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Max Capacity Slots</label>
                    <input
                      type="number"
                      required
                      min={100}
                      value={whCapacity}
                      onChange={(e) => setWhCapacity(Number(e.target.value))}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Physical Location</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Basement 2, Area A"
                    value={whLocation}
                    onChange={(e) => setWhLocation(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Description</label>
                  <textarea
                    placeholder="Description of stored goods and access controls..."
                    rows={3}
                    value={whDesc}
                    onChange={(e) => setWhDesc(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Register Storage Depot'}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Modal: Add Vendor */}
      <AnimatePresence>
        {showVendorModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowVendorModal(false)}
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-0 m-auto w-[90%] sm:w-[440px] h-[500px] bg-white border border-slate-200 rounded-2xl p-6 z-50 overflow-y-auto text-slate-800 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <h3 className="font-heading font-extrabold text-sm uppercase tracking-wider text-slate-900">
                  Add Vendor Partner
                </h3>
                <button
                  onClick={() => setShowVendorModal(false)}
                  className="p-1 rounded hover:bg-slate-100 cursor-pointer text-slate-400 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleVendorSubmit} className="space-y-4 text-left text-xs">

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Vendor / Company Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Novartis Global Logistics"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Primary Contact Person</label>
                  <input
                    type="text"
                    placeholder="e.g. John Doe"
                    value={vendorContact}
                    onChange={(e) => setVendorContact(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Email Address</label>
                    <input
                      type="email"
                      required
                      placeholder="orders@company.com"
                      value={vendorEmail}
                      onChange={(e) => setVendorEmail(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[9px] uppercase font-bold text-slate-500">Phone Number</label>
                    <input
                      type="tel"
                      required
                      placeholder="+1 555-0123"
                      value={vendorPhone}
                      onChange={(e) => setVendorPhone(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-slate-500">Address / Delivery HQ</label>
                  <textarea
                    placeholder="Headquarters or dispatch center address..."
                    rows={3}
                    value={vendorAddress}
                    onChange={(e) => setVendorAddress(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Register Vendor Profile'}
                </button>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </div>
  );
};
