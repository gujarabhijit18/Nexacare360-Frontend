import { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  X,
  LayoutDashboard,
  History,
  TrendingUp,
  Calendar,
  Flame,
  RefreshCw,
  AlertTriangle,
  Clock,
  ArrowUpRight,
  ShieldAlert,
  Receipt,
  Award,
  PackageCheck,
  Building,
  Edit2,
  Trash2,
  MapPin,
  Layers,
  Eye,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { ExpandableText } from '@/components/ui/expandable-text';
import { listWarehousesApi, getWarehouseByIdApi, createWarehouseApi, updateWarehouseApi, deleteWarehouseApi } from '@/api/api';
import { DataTable, InventoryCard, ReportChart, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { weeklyStockTrend } from '../data';
import type { InventoryOverview, LowStockAlertItem, ExpiryAlertItem, SalesReportData } from '../types';

export function PharmacyInventoryPage() {
  const {
    medicines,
    invoices,
    stockMovements,
    addStockMovement,
    deleteMedicine,
    inventoryOverview,
    fetchInventoryOverview,
    lowStockAlerts,
    fetchLowStockAlerts,
    expiryAlerts,
    fetchExpiryAlerts,
    salesReport,
    fetchSalesReport,
    loading,
  } = usePharmacy();

  const [activeTab, setActiveTab] = useState<'dashboard' | 'low-stock' | 'expiry-alerts' | 'sales-report' | 'movements' | 'warehouses'>('dashboard');
  const [selectedPeriod, setSelectedPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMedId, setSelectedMedId] = useState(medicines[0]?.id ?? '');
  const [movementType, setMovementType] = useState<'Stock In' | 'Stock Out'>('Stock In');
  const [qty, setQty] = useState(10);
  const [refStr, setRefStr] = useState('Manual Correction');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Warehouse management states
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);
  const [showWhModal, setShowWhModal] = useState(false);
  const [whModalMode, setWhModalMode] = useState<'add' | 'edit'>('add');
  const [selectedWhId, setSelectedWhId] = useState<string | number | null>(null);
  const [whName, setWhName] = useState('');
  const [whCode, setWhCode] = useState('');
  const [whLocation, setWhLocation] = useState('');
  const [whCapacity, setWhCapacity] = useState(1000);

  const [showViewWhModal, setShowViewWhModal] = useState(false);
  const [viewWhData, setViewWhData] = useState<any | null>(null);
  const [loadingViewWh, setLoadingViewWh] = useState(false);

  const openViewWarehouse = async (id: number | string) => {
    setLoadingViewWh(true);
    try {
      const res: any = await getWarehouseByIdApi(id);
      const data = res?.data ?? res;
      if (data && typeof data === 'object' && (data.name || data.id)) {
        setViewWhData(data);
      } else {
        const found = warehouses.find((w) => String(w.id) === String(id));
        setViewWhData(found || null);
      }
      setShowViewWhModal(true);
    } catch (err) {
      console.error('Failed to view warehouse:', err);
      const found = warehouses.find((w) => String(w.id) === String(id));
      setViewWhData(found || null);
      setShowViewWhModal(true);
    } finally {
      setLoadingViewWh(false);
    }
  };

  const loadWarehouses = async () => {
    setLoadingWarehouses(true);
    try {
      const res: any = await listWarehousesApi({ page: 1, size: 1000 });
      const data = res?.data ?? res;
      const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
      setWarehouses(items);
    } catch (err) {
      console.warn('Failed to load warehouses:', err);
    } finally {
      setLoadingWarehouses(false);
    }
  };

  useEffect(() => {
    fetchInventoryOverview();
    fetchLowStockAlerts();
    fetchExpiryAlerts();
    fetchSalesReport(selectedPeriod);
    loadWarehouses();
  }, []);

  const handleRefreshOverview = async () => {
    setIsRefreshing(true);
    await Promise.all([
      fetchInventoryOverview(),
      fetchLowStockAlerts(),
      fetchExpiryAlerts(),
      fetchSalesReport(selectedPeriod),
    ]);
    setTimeout(() => setIsRefreshing(false), 500);
  };

  // Active overview data dynamically computed from live medicines state & API response
  const activeOverview: InventoryOverview = useMemo(() => {
    const liveInStock = medicines.filter((m) => m.status === 'In Stock').length;
    const liveLowStock = medicines.filter((m) => m.status === 'Low Stock').length;
    const liveOutOfStock = medicines.filter((m) => m.status === 'Out of Stock').length;
    const liveExpiring = medicines.filter((m) => m.status === 'Expiring Soon' || m.status === 'Expired').length;

    return {
      in_stock_medicines: medicines.length > 0 ? liveInStock : (inventoryOverview?.in_stock_medicines ?? liveInStock),
      low_stock_medicines: medicines.length > 0 ? liveLowStock : (inventoryOverview?.low_stock_medicines ?? liveLowStock),
      out_of_stock_medicines: medicines.length > 0 ? liveOutOfStock : (inventoryOverview?.out_of_stock_medicines ?? liveOutOfStock),
      expiring_medicines: medicines.length > 0 ? liveExpiring : (inventoryOverview?.expiring_medicines ?? liveExpiring),
      daily_stock_deductions: inventoryOverview?.daily_stock_deductions || [],
      most_selling_medicines: inventoryOverview?.most_selling_medicines || [],
      date_wise_medicines: inventoryOverview?.date_wise_medicines || [],
    };
  }, [inventoryOverview, medicines]);

  // Active low stock alerts dynamically computed from live medicines state & API response
  const activeLowStockAlerts: LowStockAlertItem[] = useMemo(() => {
    if (medicines && medicines.length > 0) {
      return medicines
        .filter((m) => m.quantity <= (m.reorderLevel ?? 10))
        .map((m) => ({
          medicine_id: !isNaN(Number(m.id)) ? Number(m.id) : (m.dbId ?? 0),
          name: m.name,
          sku: m.barcode || `MED-${m.id}`,
          stock_quantity: m.quantity,
          reorder_level: m.reorderLevel ?? 10,
        }));
    }
    return lowStockAlerts || [];
  }, [lowStockAlerts, medicines]);

  // Active expiry alerts dynamically computed from live medicines state & API response
  const activeExpiryAlerts: ExpiryAlertItem[] = useMemo(() => {
    if (medicines && medicines.length > 0) {
      const now = new Date();
      return medicines
        .filter((m) => m.expiryDate)
        .map((m) => {
          const expDate = new Date(m.expiryDate);
          const diffTime = expDate.getTime() - now.getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          return {
            medicine_id: !isNaN(Number(m.id)) ? Number(m.id) : (m.dbId ?? 0),
            name: m.name,
            sku: m.barcode || `MED-${m.id}`,
            expiry_date: m.expiryDate,
            stock_quantity: m.quantity,
            days_until_expiry: diffDays,
          };
        })
        .filter((m) => m.days_until_expiry <= 90);
    }
    return expiryAlerts || [];
  }, [expiryAlerts, medicines]);

  // Active sales report dynamically fetched from API or computed from live invoices
  const activeSalesReport: SalesReportData = useMemo(() => {
    if (salesReport && (salesReport.total_sales > 0 || (salesReport.top_medicines && salesReport.top_medicines.length > 0))) {
      return salesReport;
    }
    const liveSales = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
    const liveCount = invoices.length;

    const medMap = new Map<string, { medicine_name: string; quantity_sold: number; total_revenue: number }>();
    invoices.forEach((inv) => {
      if (Array.isArray(inv.items)) {
        inv.items.forEach((item) => {
          const name = item.medicineName || `Medicine #${item.medicineId}`;
          const existing = medMap.get(name) || { medicine_name: name, quantity_sold: 0, total_revenue: 0 };
          existing.quantity_sold += Number(item.quantity || 1);
          existing.total_revenue += Number(item.totalPrice || (item as any).lineTotal || (Number(item.quantity || 1) * Number(item.unitPrice || 0)));
          medMap.set(name, existing);
        });
      }
    });

    const topMeds = Array.from(medMap.values()).sort((a, b) => b.total_revenue - a.total_revenue).slice(0, 10);

    return {
      period: selectedPeriod,
      total_sales: liveSales,
      invoice_count: liveCount,
      top_medicines: topMeds,
    };
  }, [salesReport, invoices, selectedPeriod]);

  // Formatted chart data for Daily Stock Deductions
  const formattedDeductionChartData = useMemo(() => {
    if (!activeOverview.daily_stock_deductions || activeOverview.daily_stock_deductions.length === 0) {
      return [{ label: 'No Data', sales: 0 }];
    }
    const sorted = [...activeOverview.daily_stock_deductions].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    return sorted.map((item) => ({
      label: item.date,
      sales: item.deduction_quantity,
    }));
  }, [activeOverview.daily_stock_deductions]);

  // Pie chart data for status distribution
  const statusDistribution = useMemo(() => [
    { name: 'In Stock', value: activeOverview.in_stock_medicines, color: '#10b981' },
    { name: 'Low Stock', value: activeOverview.low_stock_medicines, color: '#f59e0b' },
    { name: 'Out of Stock', value: activeOverview.out_of_stock_medicines, color: '#ef4444' },
    { name: 'Expiring Soon', value: activeOverview.expiring_medicines || activeExpiryAlerts.length, color: '#6366f1' },
  ], [activeOverview, activeExpiryAlerts]);

  // Expiry timeline for next 4 months
  const dynamicExpiryTimeline = useMemo(() => {
    const result: { month: string; count: number }[] = [];
    const now = new Date();

    for (let i = 0; i < 4; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const monthLabel = d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      const targetYear = d.getFullYear();
      const targetMonth = d.getMonth();

      const count = medicines.filter((m) => {
        if (!m.expiryDate) return false;
        const expDate = new Date(m.expiryDate);
        return !isNaN(expDate.getTime()) && expDate.getFullYear() === targetYear && expDate.getMonth() === targetMonth;
      }).length;

      result.push({ month: monthLabel, count });
    }
    return result;
  }, [medicines]);

  // Weekly stock movement calculation for Stock Movements tab
  const dynamicWeeklyStockMovement = useMemo(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const movementByDay: Record<string, number> = {
      Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0,
    };

    if (stockMovements && stockMovements.length > 0) {
      stockMovements.forEach((mov) => {
        if (!mov.date) return;
        const movDate = new Date(mov.date);
        if (!isNaN(movDate.getTime())) {
          const dayIndex = (movDate.getDay() + 6) % 7;
          const dayName = days[dayIndex];
          movementByDay[dayName] = (movementByDay[dayName] || 0) + Number(mov.quantity || 0);
        }
      });
    }

    const hasData = Object.values(movementByDay).some((v) => v > 0);
    if (!hasData) return weeklyStockTrend;

    return days.map((day) => ({
      label: day,
      sales: movementByDay[day] || 0,
    }));
  }, [stockMovements]);

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMedId) return;
    addStockMovement(selectedMedId, movementType, qty, refStr);
    setModalOpen(false);
    setQty(10);
    setRefStr('Manual Correction');
  };

  const handleQuickReorder = (item: LowStockAlertItem) => {
    const itemName = item.name || item.item_name || 'Medicine';
    const rLevel = item.reorder_level ?? 10;
    const sQty = item.stock_quantity ?? 0;
    const match = medicines.find(
      (m) =>
        m.name.toLowerCase().trim() === itemName.toLowerCase().trim() ||
        String(m.id) === String(item.medicine_id) ||
        (m.dbId && Number(m.dbId) === Number(item.medicine_id))
    );
    if (match) {
      setSelectedMedId(match.id);
    } else if (medicines.length > 0) {
      setSelectedMedId(medicines[0].id);
    }
    setMovementType('Stock In');
    setQty(rLevel ? Math.max(rLevel - sQty, 10) : 20);
    setRefStr(`Reorder for ${itemName} (SKU: ${item.sku || ''})`);
    setModalOpen(true);
  };

  const handleQuickDispose = async (item: ExpiryAlertItem) => {
    const match = medicines.find(
      (m) =>
        m.name.toLowerCase().trim() === item.name.toLowerCase().trim() ||
        String(m.id) === String(item.medicine_id) ||
        (m.dbId && Number(m.dbId) === Number(item.medicine_id))
    );
    const targetId = match ? match.id : String(item.medicine_id);

    if (window.confirm(`Are you sure you want to dispose "${item.name}"? This will permanently delete the expired batch from the database and remove it from inventory UI.`)) {
      try {
        await deleteMedicine(targetId);
      } catch (err) {
        console.error('Failed to dispose medicine:', err);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageHeader title="Inventory Management" subtitle="Track stock movement, threshold alerts and expiry pipeline" />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshOverview}
            title="Refresh Live Data"
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shadow-xs cursor-pointer transition-all"
          >
            <RefreshCw size={15} className={isRefreshing || loading ? 'animate-spin text-indigo-600' : ''} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (medicines.length > 0 && !selectedMedId) {
                setSelectedMedId(medicines[0].id);
              }
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-xs font-bold text-white shadow-sm hover:from-indigo-700 cursor-pointer"
          >
            <Plus size={14} />
            Log Stock Adjustment
          </button>
        </div>
      </div>

      {/* Primary Navigation Tabs */}
      <div className="border border-slate-200 bg-white rounded-2xl p-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              activeTab === 'dashboard'
                ? 'bg-indigo-600 text-white shadow-md ring-2 ring-indigo-600/30'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard size={16} />
            Dashboard
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('low-stock')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              activeTab === 'low-stock'
                ? 'bg-amber-500 text-white shadow-md ring-2 ring-amber-500/30'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <AlertTriangle size={16} />
            Low Stock Alerts ({activeLowStockAlerts.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('expiry-alerts')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              activeTab === 'expiry-alerts'
                ? 'bg-rose-600 text-white shadow-md ring-2 ring-rose-600/30'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Clock size={16} />
            Expiry Alerts ({activeExpiryAlerts.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sales-report')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              activeTab === 'sales-report'
                ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-600/30'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <TrendingUp size={16} />
            Sales Report
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('movements')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              activeTab === 'movements'
                ? 'bg-purple-600 text-white shadow-md ring-2 ring-purple-600/30'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <History size={16} />
            Stock Movements
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('warehouses')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              activeTab === 'warehouses'
                ? 'bg-blue-600 text-white shadow-md ring-2 ring-blue-600/30'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Building size={16} />
            Warehouses ({warehouses.length})
          </button>
        </div>
      </div>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Overview Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <InventoryCard label="In Stock" count={activeOverview.in_stock_medicines} color="emerald" />
            <InventoryCard label="Low Stock" count={activeOverview.low_stock_medicines || activeLowStockAlerts.length} color="amber" />
            <InventoryCard label="Out of Stock" count={activeOverview.out_of_stock_medicines} color="rose" />
            <InventoryCard label="Expiring Soon" count={activeOverview.expiring_medicines || activeExpiryAlerts.length} color="indigo" />
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ReportChart
              title="Daily Stock Deductions"
              type="line"
              data={formattedDeductionChartData}
              xKey="label"
              yKey="sales"
            />
            <ReportChart
              title="Inventory Status Distribution"
              type="pie"
              data={statusDistribution}
              pieNameKey="name"
              pieValueKey="value"
            />
          </div>

          {/* Low Stock & Expiry Highlight Cards Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Low Stock Alerts Card */}
            <div className="rounded-2xl border border-amber-200 bg-amber-50/30 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-amber-200/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-amber-500 text-white shadow-xs">
                    <AlertTriangle size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Low Stock Threshold Alerts</h3>
                    <p className="text-[11px] text-slate-500">Medicines requiring stock replenishment</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('low-stock')}
                  className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                >
                  View All ({activeLowStockAlerts.length})
                  <ArrowUpRight size={14} />
                </button>
              </div>

              {activeLowStockAlerts.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-4 text-center">No low stock alerts recorded.</p>
              ) : (
                <div className="space-y-2.5">
                  {activeLowStockAlerts.slice(0, 3).map((item, idx) => (
                    <div
                      key={item.medicine_id || idx}
                      className="bg-white rounded-xl p-3 border border-slate-200 shadow-2xs flex items-center justify-between"
                    >
                      <div>
                        <h4 className="text-xs font-bold text-slate-900"><ExpandableText text={item.name} maxLength={25} /></h4>
                        <p className="text-[10px] font-mono text-slate-400">SKU: {item.sku}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs font-bold font-mono text-rose-600">{item.stock_quantity} in stock</div>
                          <div className="text-[10px] text-slate-400 font-mono">Limit: {item.reorder_level}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleQuickReorder(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] cursor-pointer shadow-2xs"
                        >
                          Restock
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Expiry Alerts Card */}
            <div className="rounded-2xl border border-rose-200 bg-rose-50/30 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-rose-200/60 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-rose-500 text-white shadow-xs">
                    <ShieldAlert size={17} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Upcoming Expiry Pipeline</h3>
                    <p className="text-[11px] text-slate-500">Near expiry and expired batch monitoring</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('expiry-alerts')}
                  className="text-xs font-bold text-rose-700 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                >
                  View All ({activeExpiryAlerts.length})
                  <ArrowUpRight size={14} />
                </button>
              </div>

              {activeExpiryAlerts.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-4 text-center">No expiring medicines recorded.</p>
              ) : (
                <div className="space-y-2.5">
                  {activeExpiryAlerts.slice(0, 3).map((item, idx) => (
                    <div
                      key={item.medicine_id || idx}
                      className="bg-white rounded-xl p-3 border border-slate-200 shadow-2xs flex items-center justify-between"
                    >
                      <div>
                        <h4 className="text-xs font-bold text-slate-900"><ExpandableText text={item.name} maxLength={25} /></h4>
                        <p className="text-[10px] font-mono text-slate-400">Expires: {item.expiry_date}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200 font-mono">
                          {item.days_until_expiry <= 0 ? 'Expired' : `${item.days_until_expiry} Days Left`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleQuickDispose(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] cursor-pointer shadow-2xs"
                        >
                          Dispose
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Details Section: Most Selling Medicines & Date-wise Deductions */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Most Selling Medicines Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                    <Flame size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Most Selling Medicines</h3>
                    <p className="text-[11px] text-slate-500">Top demanded pharmaceutical products</p>
                  </div>
                </div>
              </div>

              {activeOverview.most_selling_medicines.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-6 text-center">No sales records available.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 font-semibold text-[11px]">
                        <th className="py-2.5 px-3">Rank</th>
                        <th className="py-2.5 px-3">Medicine Name</th>
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3 text-right">Sold Quantity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeOverview.most_selling_medicines.map((item, idx) => (
                        <tr key={item.medicine_id || idx} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ${
                                idx === 0
                                  ? 'bg-amber-100 text-amber-700 font-mono'
                                  : idx === 1
                                  ? 'bg-slate-200 text-slate-700 font-mono'
                                  : 'bg-indigo-50 text-indigo-700 font-mono'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900"><ExpandableText text={item.name} maxLength={28} /></div>
                            {item.generic_name && (
                              <div className="text-[10px] text-slate-400 italic"><ExpandableText text={item.generic_name} maxLength={24} /></div>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-500">
                            {item.sku || `MED-${item.medicine_id}`}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold font-mono text-xs border border-emerald-100">
                              <TrendingUp size={12} />
                              {item.total_sold_quantity} units
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Date-wise Medicines Deductions Breakdown */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Date-wise Stock Deductions</h3>
                    <p className="text-[11px] text-slate-500">Daily breakdown of dispatched medicines</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  {activeOverview.date_wise_medicines?.length || 0} Record(s)
                </span>
              </div>

              {activeOverview.date_wise_medicines.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-6 text-center">No daily deduction records available.</p>
              ) : (
                <div className="space-y-3.5 max-h-[320px] overflow-y-auto pr-1">
                  {activeOverview.date_wise_medicines.map((group, gIdx) => {
                    const dayTotal = group.medicines.reduce((sum, m) => sum + (m.quantity || 0), 0);
                    return (
                      <div
                        key={group.date || gIdx}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 font-mono">
                            <Calendar size={13} className="text-indigo-500" />
                            {group.date}
                          </span>
                          <span className="text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                            Total: {dayTotal} units
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {group.medicines.map((med, mIdx) => (
                            <div
                              key={mIdx}
                              className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-slate-200/60 shadow-2xs"
                            >
                              <span className="text-xs font-medium text-slate-700 truncate mr-2" title={med.name}>
                                {med.name}
                              </span>
                              <span className="text-xs font-bold font-mono text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                                {med.quantity}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LOW STOCK ALERTS */}
      {activeTab === 'low-stock' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-amber-500 text-white shadow-sm">
                  <AlertTriangle size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Low Stock Threshold Inventory</h3>
                  <p className="text-xs text-slate-500">
                    Real-time alert records for items falling below reorder threshold
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 font-bold text-xs border border-amber-200 font-mono w-fit">
                {activeLowStockAlerts.length} Item(s) Below Threshold
              </span>
            </div>

            {activeLowStockAlerts.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs italic">
                No low stock alerts recorded at present.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase tracking-wider bg-slate-50/50">
                      <th className="py-3 px-4">Medicine ID</th>
                      <th className="py-3 px-4">Medicine Name</th>
                      <th className="py-3 px-4">SKU / Code</th>
                      <th className="py-3 px-4">Stock Quantity</th>
                      <th className="py-3 px-4">Reorder Level</th>
                      <th className="py-3 px-4 text-center">Deficit</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {activeLowStockAlerts.map((item, idx) => {
                      const rLevel = item.reorder_level ?? 0;
                      const sQty = item.stock_quantity ?? 0;
                      const deficit = Math.max(rLevel - sQty, 0);
                      return (
                        <tr key={item.medicine_id || idx} className="hover:bg-amber-50/40 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-indigo-600">
                            #{item.medicine_id || idx + 1}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900">
                            <ExpandableText text={item.name} maxLength={28} />
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-600">
                            {item.sku}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 font-bold font-mono text-xs border border-rose-200">
                              {item.stock_quantity} units
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-700 font-semibold">
                            {item.reorder_level} units
                          </td>
                          <td className="py-3.5 px-4 text-center font-mono font-bold text-amber-700">
                            -{deficit}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleQuickReorder(item)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs shadow-2xs cursor-pointer transition-all"
                            >
                              <Plus size={13} />
                              Stock In
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EXPIRY ALERTS */}
      {activeTab === 'expiry-alerts' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-2xl bg-rose-500 text-white shadow-sm">
                  <Clock size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Expiry Alert Pipeline</h3>
                  <p className="text-xs text-slate-500">
                    Real-time monitoring for expired or near-expiry medicine batches
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 text-rose-800 font-bold text-xs border border-rose-200 font-mono w-fit">
                {activeExpiryAlerts.length} Item(s) Expiring / Expired
              </span>
            </div>

            {activeExpiryAlerts.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs italic">
                No expiring or expired medicines recorded.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase tracking-wider bg-slate-50/50">
                      <th className="py-3 px-4">Medicine ID</th>
                      <th className="py-3 px-4">Medicine Name</th>
                      <th className="py-3 px-4">SKU / Code</th>
                      <th className="py-3 px-4">Stock Qty</th>
                      <th className="py-3 px-4">Expiry Date</th>
                      <th className="py-3 px-4 text-center">Days Until Expiry</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {activeExpiryAlerts.map((item, idx) => {
                      const isExpired = item.days_until_expiry <= 0;
                      return (
                        <tr key={item.medicine_id || idx} className="hover:bg-rose-50/40 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-indigo-600">
                            #{item.medicine_id || idx + 1}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-900">
                            <ExpandableText text={item.name} maxLength={28} />
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-600">
                            {item.sku}
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                            {item.stock_quantity} units
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-700 font-semibold">
                            {item.expiry_date}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold font-mono border ${
                                isExpired
                                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                                  : item.days_until_expiry <= 10
                                  ? 'bg-amber-100 text-amber-800 border-amber-300'
                                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}
                            >
                              <Clock size={12} />
                              {isExpired ? 'EXPIRED' : `${item.days_until_expiry} Days Left`}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleQuickDispose(item)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-bold text-xs shadow-2xs cursor-pointer transition-all"
                            >
                              <X size={13} />
                              Stock Out (Dispose)
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SALES REPORT */}
      {activeTab === 'sales-report' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Sales Report Analytics</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Report period:{' '}
                  <span className="font-semibold text-emerald-600 capitalize">{activeSalesReport.period || selectedPeriod}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label htmlFor="inventory-period-select" className="text-xs text-slate-600 font-semibold">
                  Period:
                </label>
                <select
                  id="inventory-period-select"
                  value={selectedPeriod}
                  onChange={(e) => {
                    const newPeriod = e.target.value as any;
                    setSelectedPeriod(newPeriod);
                    fetchSalesReport(newPeriod);
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 font-semibold outline-none focus:border-emerald-500 shadow-2xs cursor-pointer"
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4 flex items-center justify-between shadow-2xs">
                <div>
                  <p className="text-[11px] uppercase text-emerald-700 font-bold tracking-wider">Total Sales ({selectedPeriod})</p>
                  <h4 className="text-2xl text-slate-900 font-extrabold mt-1 font-mono">
                    Rs. {Number(activeSalesReport.total_sales ?? 0).toLocaleString()}
                  </h4>
                </div>
                <div className="p-3 rounded-xl bg-emerald-600 text-white shadow-xs">
                  <TrendingUp size={20} />
                </div>
              </div>
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 flex items-center justify-between shadow-2xs">
                <div>
                  <p className="text-[11px] uppercase text-indigo-700 font-bold tracking-wider">Invoice Count</p>
                  <h4 className="text-2xl text-slate-900 font-extrabold mt-1 font-mono">
                    {activeSalesReport.invoice_count ?? 0} Invoices
                  </h4>
                </div>
                <div className="p-3 rounded-xl bg-indigo-600 text-white shadow-xs">
                  <Receipt size={20} />
                </div>
              </div>
            </div>

            {/* Top Selling Medicines */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <Award size={16} className="text-amber-500" />
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Top Medicines by Revenue & Volume</h4>
              </div>
              <DataTable
                rows={activeSalesReport.top_medicines || []}
                columns={[
                  {
                    key: 'medicine_name',
                    header: 'Medicine Name',
                    render: (row: any) => (
                      <span className="font-semibold text-slate-900">{row.medicine_name || row.name || 'Unknown'}</span>
                    ),
                  },
                  {
                    key: 'quantity_sold',
                    header: 'Quantity Sold',
                    render: (row: any) => (
                      <span className="font-mono text-slate-800 font-semibold">{row.quantity_sold ?? row.quantity ?? 0} units</span>
                    ),
                  },
                  {
                    key: 'total_revenue',
                    header: 'Total Revenue',
                    render: (row: any) => (
                      <span className="text-emerald-700 font-bold font-mono">
                        Rs. {Number(row.total_revenue ?? row.revenue ?? 0).toLocaleString()}
                      </span>
                    ),
                  },
                ]}
                emptyText="No medicine sales recorded for this period."
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: STOCK MOVEMENTS */}
      {activeTab === 'movements' && (
        <div className="space-y-6">
          {/* Charts Row for Movements */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <ReportChart
              title="Weekly Stock Movement"
              type="line"
              data={dynamicWeeklyStockMovement}
              xKey="label"
              yKey="sales"
            />
            <ReportChart
              title="Inventory Status Distribution"
              type="pie"
              data={statusDistribution}
              pieNameKey="name"
              pieValueKey="value"
            />
          </div>

          {/* Expiry Timeline */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="text-sm font-bold text-slate-900 mb-1">Expiry Timeline</h3>
            <div className="space-y-3.5">
              {dynamicExpiryTimeline.map((e) => (
                <div key={e.month}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-700 font-semibold">{e.month}</span>
                    <span className="text-slate-500 font-mono text-[11px]">{e.count} items</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden border border-slate-200/50">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500"
                      style={{ width: `${Math.min(e.count * 25, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Stock Movements Log Data Table */}
          <DataTable
            rows={stockMovements}
            columns={[
              {
                key: 'id',
                header: 'Move ID',
                render: (row) => <span className="font-semibold text-indigo-600 font-mono">{row.id}</span>,
              },
              {
                key: 'medicine',
                header: 'Medicine',
                render: (row) => <span className="text-slate-900 font-medium"><ExpandableText text={row.medicineName} maxLength={28} /></span>,
              },
              {
                key: 'type',
                header: 'Type',
                render: (row) => (
                  <StatusBadge status={row.type === 'Stock In' ? 'In Stock' : 'Low Stock'} />
                ),
              },
              {
                key: 'qty',
                header: 'Qty',
                render: (row) => <span className="font-mono text-slate-800 font-semibold">{row.quantity}</span>,
              },
              {
                key: 'date',
                header: 'Date',
                render: (row) => <span className="font-mono text-slate-600">{row.date}</span>,
              },
              {
                key: 'ref',
                header: 'Reference',
                render: (row) => <span className="text-slate-600">{row.reference}</span>,
              },
            ]}
          />
        </div>
      )}

      {/* TAB: WAREHOUSES */}
      {activeTab === 'warehouses' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">Storage Warehouses & Sub-Depots</h3>
            <button
              type="button"
              onClick={() => {
                setWhModalMode('add');
                setSelectedWhId(null);
                setWhName('');
                setWhCode('');
                setWhLocation('');
                setWhCapacity(1000);
                setShowWhModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Plus size={14} />
              Add Warehouse
            </button>
          </div>

          <DataTable
            rows={warehouses}
            emptyText="No warehouse storage units registered yet."
            columns={[
              {
                key: 'name',
                header: 'Warehouse Name',
                render: (row) => (
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
                      <Building size={14} />
                    </div>
                    <div>
                      <div className="font-bold text-slate-900">{row.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{row.code}</div>
                    </div>
                  </div>
                ),
              },
              {
                key: 'location',
                header: 'Physical Location',
                render: (row) => (
                  <span className="text-xs text-slate-600 flex items-center gap-1">
                    <MapPin size={12} className="text-slate-400" />
                    {row.location || '—'}
                  </span>
                ),
              },
              {
                key: 'capacity',
                header: 'Slot Capacity',
                render: (row) => (
                  <span className="font-mono text-xs font-semibold text-slate-700">
                    {row.capacity != null ? `${Number(row.capacity).toLocaleString('en-IN')} slots` : '—'}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: 'Actions',
                render: (row) => (
                  <div className="flex items-center gap-1.5 justify-end">
                    <button
                      type="button"
                      onClick={() => openViewWarehouse(row.id)}
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-indigo-50 text-indigo-600 cursor-pointer transition-colors"
                      title="View Warehouse Details"
                    >
                      <Eye size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWhModalMode('edit');
                        setSelectedWhId(row.id);
                        setWhName(row.name || '');
                        setWhCode(row.code || '');
                        setWhLocation(row.location || '');
                        setWhCapacity(row.capacity || 1000);
                        setShowWhModal(true);
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors"
                      title="Edit Warehouse"
                    >
                      <Edit2 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm(`Delete warehouse "${row.name}"?`)) {
                          await deleteWarehouseApi(row.id);
                          loadWarehouses();
                        }
                      }}
                      className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer transition-colors"
                      title="Delete Warehouse"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* Warehouse Modal */}
      {showWhModal && (
        <>
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40" onClick={() => setShowWhModal(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[480px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                {whModalMode === 'add' ? 'Add New Warehouse' : 'Edit Warehouse'}
              </h3>
              <button
                type="button"
                onClick={() => setShowWhModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!whName.trim()) return;
                const payload = {
                  name: whName.trim(),
                  code: (whCode.trim() || whName.trim().slice(0, 3)).toUpperCase(),
                  location: whLocation.trim() || 'Main Facility',
                  capacity: Number(whCapacity) || 1000,
                };
                if (whModalMode === 'edit' && selectedWhId) {
                  await updateWarehouseApi(selectedWhId, payload);
                } else {
                  await createWarehouseApi(payload);
                }
                setShowWhModal(false);
                loadWarehouses();
              }}
              className="space-y-4"
            >
              <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                Warehouse Name
                <input
                  type="text"
                  required
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  placeholder="e.g. Central Medical Depot"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                  Warehouse Code
                  <input
                    type="text"
                    required
                    value={whCode}
                    onChange={(e) => setWhCode(e.target.value)}
                    placeholder="e.g. WH-01"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs uppercase font-mono"
                  />
                </label>
                <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                  Slot Capacity
                  <input
                    type="number"
                    min={10}
                    value={whCapacity}
                    onChange={(e) => setWhCapacity(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                  />
                </label>
              </div>

              <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                Physical Location
                <input
                  type="text"
                  value={whLocation}
                  onChange={(e) => setWhLocation(e.target.value)}
                  placeholder="e.g. Building A, Ground Floor"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 py-3 text-xs font-bold text-white shadow-md cursor-pointer transition-all mt-2"
              >
                {whModalMode === 'add' ? 'Create Warehouse' : 'Save Changes'}
              </button>
            </form>
          </div>
        </>
      )}

      {/* View Warehouse Details Modal */}
      {showViewWhModal && (
        <>
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40" onClick={() => setShowViewWhModal(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[480px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Eye className="text-indigo-600" size={18} />
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">Warehouse Details</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowViewWhModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {viewWhData ? (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Warehouse Name</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-100 uppercase">
                      {viewWhData.is_active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900">{viewWhData.name}</div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Warehouse ID</span>
                    <span className="font-mono font-bold text-slate-800 text-xs">{viewWhData.id}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Warehouse Code</span>
                    <span className="font-mono font-bold text-indigo-600 text-xs">{viewWhData.code || `WH-${viewWhData.id}`}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Slot Capacity</span>
                    <span className="font-mono font-bold text-slate-800 text-xs">
                      {viewWhData.capacity != null ? `${Number(viewWhData.capacity).toLocaleString('en-IN')} slots` : '—'}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Location</span>
                    <span className="font-medium text-slate-700 text-xs">{viewWhData.location || '—'}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowViewWhModal(false)}
                  className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2.5 text-xs font-bold text-slate-700 shadow-xs cursor-pointer transition-all mt-2"
                >
                  Close
                </button>
              </div>
            ) : (
              <div className="text-center py-6 text-slate-400 text-xs font-medium">Loading warehouse details...</div>
            )}
          </div>
        </>
      )}

      {/* Log Stock Adjustment Modal */}
      {modalOpen && (
        <>
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40" onClick={() => setModalOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[500px] z-50 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl text-slate-800">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">Log Stock Adjustment</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                Medicine
                <select
                  value={selectedMedId}
                  onChange={(e) => setSelectedMedId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                >
                  {medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Qty: {m.quantity})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                  Adjustment Type
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value as 'Stock In' | 'Stock Out')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                  >
                    <option value="Stock In">Stock In (+)</option>
                    <option value="Stock Out">Stock Out (-)</option>
                  </select>
                </label>
                <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                  Quantity
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                  />
                </label>
              </div>

              <label className="text-[10px] font-bold uppercase text-slate-500 block space-y-1">
                Reference / Reason
                <input
                  type="text"
                  required
                  value={refStr}
                  onChange={(e) => setRefStr(e.target.value)}
                  placeholder="e.g. Audit correction, Damaged stock"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 py-3 text-xs font-bold text-white shadow-md cursor-pointer transition-all mt-2"
              >
                Apply Adjustment
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
