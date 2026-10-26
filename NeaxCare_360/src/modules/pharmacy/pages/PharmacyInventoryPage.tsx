import { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  Plus,
  X,
  Loader2,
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
  Package,
  Search,
  CheckCircle,
  XCircle,
  Download,
  Upload,
  ChevronDown,
  FileSpreadsheet,
  FileJson,
  PackageOpen,
  ArrowDownLeft,
  ArrowDownUp,
  Info,
  HelpCircle,
  Users,
  Truck,
} from 'lucide-react';
import { StatCard } from '@/components/cards/StatCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { ExpandableText } from '@/components/ui/expandable-text';
import { useToast } from '@/hooks/useToast';
import {
  listWarehousesApi,
  getWarehouseByIdApi,
  createWarehouseApi,
  updateWarehouseApi,
  deleteWarehouseApi,
  listInventoryItemsApi,
  getInventoryItemByIdApi,
  createInventoryItemApi,
  updateInventoryItemApi,
  updatePharmacyMedicineApi,
  deleteInventoryItemApi,
  listVendorsApi,
  listDepartmentsApi,
  listStockTransactionsApi,
  getStockTransactionByIdApi,
  createStockTransactionApi,
  updateStockTransactionApi,
  deleteStockTransactionApi,
  getLowStockAlertsApi,
  getReorderAlertsApi,
  getStockSummaryApi,
  getConsumptionReportsApi,
  getInventoryDashboardApi,
  getInventoryDashboardStatsApi,
  getInventoryOverviewApi,
  getPharmacyExpiryAlertsApi,
  getPharmacyDashboardApi,
  getPharmacyDashboardSummaryApi,
  downloadInventoryBulkTemplateApi,
  uploadInventoryItemsBulkApi,
  exportInventoryItemsApi,
  getPharmacySalesReportApi,
  clearApiCache,
  hasApiAccessToken,
} from '@/api/api';
import { DataTable, InventoryCard, ReportChart, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { PharmacySuppliersPage } from './PharmacySuppliersPage';
import { PharmacyVendorsPage } from './PharmacyVendorsPage';
import { weeklyStockTrend } from '../data';
import type { Invoice, InventoryOverview, LowStockAlertItem, ExpiryAlertItem, SalesReportData, MostSellingMedicine, DateWiseMedicine } from '../types';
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
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';

/** Robust unwrapper for FastAPI/Swagger API response envelopes matching { success, data: { ... } } or nested structures */
function unwrapInventoryMetricsPayload(res: unknown): Record<string, unknown> {
  let layer: unknown = res;
  if (layer && typeof layer === 'object' && 'data' in (layer as object)) {
    layer = (layer as { data: unknown }).data;
  }
  for (let depth = 0; depth < 4; depth++) {
    if (!layer || typeof layer !== 'object' || Array.isArray(layer)) break;
    const record = layer as Record<string, unknown>;
    const nested =
      record.data ??
      record.stock_summary ??
      record.summary ??
      record.stats ??
      record.metrics;
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
      layer = nested;
    } else {
      break;
    }
  }
  return layer && typeof layer === 'object' && !Array.isArray(layer)
    ? (layer as Record<string, unknown>)
    : {};
}


export function PharmacyInventoryPage() {
  const { toast } = useToast();
  const {
    medicines,
    updateMedicine,
    suppliers,
    invoices,
    stockMovements,
    addStockMovement,
    deleteMedicine,
    inventoryOverview,
    fetchInventoryOverview,
    lowStockAlerts,
    lowStockCount: contextLowStockCount,
    fetchLowStockAlerts,
    expiryAlerts,
    expiryCount: contextExpiryCount,
    totalMedicinesCount,
    fetchExpiryAlerts,
    salesReport,
    fetchSalesReport,
    loadAllData,
    loading,
  } = usePharmacy();

  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'inventory-items' | 'stock-transactions' | 'low-stock' | 'expiry-alerts' | 'sales-report' | 'movements' | 'warehouses' | 'suppliers' | 'vendors'>(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'suppliers') return 'suppliers';
    if (tabParam === 'vendors') return 'vendors';
    if (tabParam === 'warehouses') return 'warehouses';
    if (tabParam === 'sales-report') return 'sales-report';
    if (tabParam === 'inventory-items' || tabParam === 'items') return 'inventory-items';
    return 'dashboard';
  });

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'suppliers') {
      setActiveTab('suppliers');
    } else if (tabParam === 'vendors') {
      setActiveTab('vendors');
    } else if (tabParam === 'warehouses') {
      setActiveTab('warehouses');
    } else if (tabParam === 'sales-report') {
      setActiveTab('sales-report');
    } else if (tabParam === 'inventory-items' || tabParam === 'items') {
      setActiveTab('inventory-items');
    }
  }, [searchParams]);
  const [selectedPeriod, setSelectedPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly' | 'all'>('monthly');
  const [salesReportData, setSalesReportData] = useState<SalesReportData | null>(null);
  const [loadingSalesReport, setLoadingSalesReport] = useState<boolean>(false);
  const [salesReportError, setSalesReportError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedMedId, setSelectedMedId] = useState(medicines[0]?.id ?? '');
  const [movementType, setMovementType] = useState<'Stock In' | 'Stock Out'>('Stock In');
  const [qty, setQty] = useState(10);
  const [refStr, setRefStr] = useState('Manual Correction');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Inventory Items management states
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemSearch, setItemSearch] = useState('');
  const [itemCategoryFilter, setItemCategoryFilter] = useState('All');
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemModalMode, setItemModalMode] = useState<'add' | 'edit'>('add');
  const [selectedItemId, setSelectedItemId] = useState<string | number | null>(null);

  // Bulk Inventory Items management states
  const [showBulkItemModal, setShowBulkItemModal] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkItemsRows, setBulkItemsRows] = useState<Array<{
    id: string;
    name: string;
    sku: string;
    category: string;
    quantity: number | string;
    unit_cost: number | string;
    unit: string;
    reorder_level: number | string;
    vendor_id: number | string;
    expiry_date: string;
    warehouse_id?: number | string;
  }>>([]);

  // Bulk Actions section states & ref
  const bulkFileInputRef = useRef<HTMLInputElement>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [uploadingBulkFile, setUploadingBulkFile] = useState(false);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [exportingInventory, setExportingInventory] = useState(false);

  // Item Form fields (matching API schema)
  const [itemName, setItemName] = useState('');
  const [itemSku, setItemSku] = useState('');
  const [itemBarcode, setItemBarcode] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [itemQuantity, setItemQuantity] = useState<number | string>('');
  const [itemUnit, setItemUnit] = useState('');
  const [itemUnitPrice, setItemUnitPrice] = useState<number | string>('');
  const [itemReorderLevel, setItemReorderLevel] = useState<number | string>('');
  const [itemExpiryDate, setItemExpiryDate] = useState('');
  const [itemWarehouseId, setItemWarehouseId] = useState<string | number>('');
  const [itemVendorId, setItemVendorId] = useState<string | number>('');
  const [itemDepartmentId, setItemDepartmentId] = useState<string | number>('');
  const [itemDescription, setItemDescription] = useState('');

  // View Item Modal states
  const [showViewItemModal, setShowViewItemModal] = useState(false);
  const [viewItemData, setViewItemData] = useState<any | null>(null);
  const [loadingViewItem, setLoadingViewItem] = useState(false);

  // Vendor, Warehouse & Department management states
  const [vendors, setVendors] = useState<any[]>([]);
  const [loadingVendors, setLoadingVendors] = useState(false);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loadingWarehouses, setLoadingWarehouses] = useState(false);
  const [showWhModal, setShowWhModal] = useState(false);
  const [whModalMode, setWhModalMode] = useState<'add' | 'edit'>('add');
  const [selectedWhId, setSelectedWhId] = useState<string | number | null>(null);
  const [whName, setWhName] = useState('');
  const [whCode, setWhCode] = useState('');
  const [whLocation, setWhLocation] = useState('');
  const [whCapacity, setWhCapacity] = useState(1000);
  const [whIsActive, setWhIsActive] = useState(true);
  const [savingWh, setSavingWh] = useState(false);
  const [whValidationError, setWhValidationError] = useState<string | null>(null);

  const [showViewWhModal, setShowViewWhModal] = useState(false);
  const [viewWhData, setViewWhData] = useState<any | null>(null);
  const [loadingViewWh, setLoadingViewWh] = useState(false);

  // Stock Transactions management states
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [txSearch, setTxSearch] = useState('');
  const [txTypeFilter, setTxTypeFilter] = useState('All');
  const [showTxModal, setShowTxModal] = useState(false);
  const [txModalMode, setTxModalMode] = useState<'add' | 'edit'>('add');
  const [selectedTxId, setSelectedTxId] = useState<string | number | null>(null);

  // Transaction form fields
  const [txItemId, setTxItemId] = useState<string | number>('1');
  const [txType, setTxType] = useState<'INWARD' | 'OUTWARD' | 'ADJUSTMENT' | 'TRANSFER' | 'RETURN'>('INWARD');
  const [txQuantity, setTxQuantity] = useState(100);
  const [txUnitCost, setTxUnitCost] = useState(45.50);
  const [txWarehouseId, setTxWarehouseId] = useState<string | number>('1');
  const [txTargetWarehouseId, setTxTargetWarehouseId] = useState<string | number>('');
  const [txReferenceType, setTxReferenceType] = useState('ADJUSTMENT');
  const [txReferenceId, setTxReferenceId] = useState<string | number>('');
  const [txNotes, setTxNotes] = useState('');

  // View Transaction Details modal state
  const [showViewTxModal, setShowViewTxModal] = useState(false);
  const [viewTxData, setViewTxData] = useState<any | null>(null);
  const [loadingViewTx, setLoadingViewTx] = useState(false);

  // Unified Sub-view & Item Transaction Filter
  const [inventorySubView, setInventorySubView] = useState<'items' | 'movements' | 'transactions' | 'alerts'>('items');
  const [selectedItemTxFilter, setSelectedItemTxFilter] = useState<string | number | null>(null);

  // Low Stock filter toggle & Inward Restock Modal state (POST /api/v1/inventory/transactions)
  const [showLowStockOnly, setShowLowStockOnly] = useState<boolean>(false);
  const [showRestockModal, setShowRestockModal] = useState<boolean>(false);

  useOverlayScrollLockAny(
    modalOpen,
    showWhModal,
    showViewWhModal,
    showBulkItemModal,
    showItemModal,
    showViewItemModal,
    showRestockModal,
    showTxModal,
    showViewTxModal,
  );
  const [restockItem, setRestockItem] = useState<any | null>(null);
  const [restockAddQuantity, setRestockAddQuantity] = useState<number>(50);
  const [restockUnitCost, setRestockUnitCost] = useState<number>(0);
  const [restockWarehouseId, setRestockWarehouseId] = useState<string | number>('1');
  const [restockNotes, setRestockNotes] = useState<string>('');
  const [submittingRestock, setSubmittingRestock] = useState<boolean>(false);
  const [restockedOverrides, setRestockedOverrides] = useState<Map<string, number>>(new Map());

  // Direct backend API states for Reorder Alerts, Stock Summary, Consumption Reports, Dashboard Stats, Inventory Overview, and Expiry Alerts
  const [itemsSummary, setItemsSummary] = useState<{
    total?: number;
    stock_on_hand?: number;
    inward_restocks?: number;
    outward_issued?: number;
    reorder_alerts?: number;
  } | null>(null);
  const [apiReorderAlerts, setApiReorderAlerts] = useState<any[]>([]);
  const [apiStockSummary, setApiStockSummary] = useState<any | null>(null);
  const [apiConsumptionReport, setApiConsumptionReport] = useState<any[]>([]);
  const [apiInventoryOverview, setApiInventoryOverview] = useState<InventoryOverview | null>(null);
  const [apiExpiryAlertsState, setApiExpiryAlertsState] = useState<ExpiryAlertItem[]>([]);
  const [dashboardStats, setDashboardStats] = useState<{
    stock_alerts: number;
    active_warehouse_units: number;
    total_vendors: number;
    total_registered_items?: number;
    total_items?: number;
    total_quantity?: number;
    low_stock_count?: number;
    expired_count?: number;
    total_value?: number;
    total_suppliers?: number;
  }>({
    stock_alerts: 0,
    active_warehouse_units: 0,
    total_vendors: 0,
    total_registered_items: 0,
    total_items: 0,
    total_quantity: 0,
    low_stock_count: 0,
    expired_count: 0,
    total_value: 0,
    total_suppliers: 0,
  });

  const loadInventoryItems = async () => {
    setLoadingItems(true);
    try {
      clearApiCache("/inventory/items");
      const res: any = await listInventoryItemsApi({ page: 1, size: 200, fetchAll: true, force: true });
      const data = res?.data ?? res;
      let items = Array.isArray(data?.items)
        ? data.items
        : (Array.isArray(data)
          ? data
          : (Array.isArray(data?.data?.items)
            ? data.data.items
            : (Array.isArray(data?.data) ? data.data : [])));

      if (items.length === 0 && Array.isArray((res as any)?.items)) {
        items = (res as any).items;
      }

      const summary = data?.summary || (res as any)?.summary;
      const totalCount = Number(data?.total ?? res?.total ?? items.length);

      if (summary && typeof summary === 'object') {
        const parsedSummary = {
          total: totalCount > 0 ? totalCount : undefined,
          stock_on_hand: summary.stock_on_hand != null ? Number(summary.stock_on_hand) : undefined,
          inward_restocks: summary.inward_restocks != null ? Number(summary.inward_restocks) : undefined,
          outward_issued: summary.outward_issued != null ? Number(summary.outward_issued) : undefined,
          reorder_alerts: summary.reorder_alerts != null ? Number(summary.reorder_alerts) : undefined,
        };
        setItemsSummary(parsedSummary);
        setApiStockSummary((prev: any) => ({
          ...(prev || {}),
          ...parsedSummary,
          stock_on_hand: parsedSummary.stock_on_hand,
          total_quantity: parsedSummary.stock_on_hand ?? (prev as any)?.total_quantity,
          inward_restocks: parsedSummary.inward_restocks,
          outward_issued: parsedSummary.outward_issued,
          reorder_alerts: parsedSummary.reorder_alerts,
          total_items: totalCount,
        }));
      } else if (totalCount > 0) {
        setItemsSummary((prev) => ({
          ...(prev || {}),
          total: totalCount,
        }));
      }

      if (items.length > 0) {
        setInventoryItems(items);
      } else {
        const mappedFromMeds = medicines.map((m) => ({
          id: m.dbId || m.id,
          name: m.name,
          sku: m.barcode || `MED-${m.id}`,
          category: m.category || 'Pharmaceuticals',
          quantity: m.quantity,
          unit_cost: (m as any).pricePerUnit || (m as any).unitPrice || m.price || 10.0,
          reorder_level: m.reorderLevel || 10,
          warehouse_id: (m as any).warehouse_id || (m as any).warehouseId || 1,
          warehouse_name: (m as any).warehouse_name || (m as any).warehouseName || (m as any).warehouse,
          warehouse_id: (m as any).warehouse_id || (m as any).warehouseId || 1,
          warehouse_name: (m as any).warehouse_name || (m as any).warehouseName || (m as any).warehouse,
          status: m.status,
          created_at: new Date().toISOString(),
        }));
        setInventoryItems(mappedFromMeds);
      }
    } catch (err) {
      console.warn('Failed to load inventory items:', err);
      const mappedFromMeds = medicines.map((m) => ({
        id: m.dbId || m.id,
        name: m.name,
        sku: m.barcode || `MED-${m.id}`,
        category: m.category || 'Pharmaceuticals',
        quantity: m.quantity,
        unit_cost: (m as any).pricePerUnit || (m as any).unitPrice || m.price || 10.0,
        reorder_level: m.reorderLevel || 10,
        warehouse_id: (m as any).warehouse_id || (m as any).warehouseId || 1,
        warehouse_name: (m as any).warehouse_name || (m as any).warehouseName || (m as any).warehouse,
        warehouse_id: (m as any).warehouse_id || (m as any).warehouseId || 1,
        warehouse_name: (m as any).warehouse_name || (m as any).warehouseName || (m as any).warehouse,
        status: m.status,
        created_at: new Date().toISOString(),
      }));
      setInventoryItems(mappedFromMeds);
    } finally {
      setLoadingItems(false);
    }
  };

  const loadTransactions = async () => {
    setLoadingTx(true);
    try {
      const res: any = await listStockTransactionsApi({ page: 1, size: 1000 });
      const data = res?.data ?? res;
      const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
      if (items.length > 0) {
        setTransactions(items);
      } else {
        const mappedFromMovements = (stockMovements || []).map((m: any, idx: number) => ({
          id: m.id || idx + 1,
          item_id: m.medicineId || 1,
          item_name: m.medicineName || `Item #${m.medicineId}`,
          transaction_type: (m.type === 'Stock Out' ? 'OUTWARD' : 'INWARD'),
          quantity: m.quantity || 10,
          unit_cost: 45.50,
          warehouse_id: 1,
          reference_type: m.reference || 'ADJUSTMENT',
          notes: m.reference || 'Stock movement log',
          created_at: m.date || new Date().toISOString(),
        }));
        setTransactions(mappedFromMovements);
      }
    } catch (err) {
      console.warn('Failed to load stock transactions:', err);
      const mappedFromMovements = (stockMovements || []).map((m: any, idx: number) => ({
        id: m.id || idx + 1,
        item_id: m.medicineId || 1,
        item_name: m.medicineName || `Item #${m.medicineId}`,
        transaction_type: (m.type === 'Stock Out' ? 'OUTWARD' : 'INWARD'),
        quantity: m.quantity || 10,
        unit_cost: 45.50,
        warehouse_id: 1,
        reference_type: m.reference || 'ADJUSTMENT',
        notes: m.reference || 'Stock movement log',
        created_at: m.date || new Date().toISOString(),
      }));
      setTransactions(mappedFromMovements);
    } finally {
      setLoadingTx(false);
    }
  };

  const loadReorderAlerts = async () => {
    try {
      clearApiCache('/inventory/reorder-alerts');
      const res: any = await getReorderAlertsApi({ page: 1, size: 50 });
      const raw = res?.data ?? res;
      let items: any[] = [];
      if (Array.isArray(raw)) {
        items = raw;
      } else if (Array.isArray(raw?.data)) {
        items = raw.data;
      } else if (Array.isArray(raw?.items)) {
        items = raw.items;
      } else if (Array.isArray(raw?.alerts)) {
        items = raw.alerts;
      } else if (Array.isArray(res?.items)) {
        items = res.items;
      }
      if (Array.isArray(items)) {
        setApiReorderAlerts(items);
      }
    } catch (err) {
      console.warn('Failed to load pharmacy low stock alerts from API:', err);
    }
  };

  const [refreshingAlertsData, setRefreshingAlertsData] = useState<boolean>(false);

  const refetchLowStockData = async () => {
    setRefreshingAlertsData(true);
    try {
      await Promise.allSettled([
        loadInventoryItems(),
        loadTransactions(),
        loadAllData ? loadAllData({ force: true }) : Promise.resolve(),
        fetchLowStockAlerts ? fetchLowStockAlerts() : Promise.resolve(),
        loadReorderAlerts(),
      ]);
    } catch (err) {
      console.warn('Failed to refetch low stock alerts data:', err);
    } finally {
      setRefreshingAlertsData(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'inventory-items') {
      if (inventorySubView === 'alerts') {
        refetchLowStockData();
      } else {
        loadInventoryItems();
        loadReorderAlerts();
      }
    }
  }, [activeTab, inventorySubView]);

  const openViewItem = async (id: number | string) => {
    setLoadingViewItem(true);
    try {
      const res: any = await getInventoryItemByIdApi(id);
      const data = res?.data ?? res;
      if (data && typeof data === 'object' && (data.name || data.id)) {
        setViewItemData(data);
      } else {
        const found = inventoryItems.find((i) => String(i.id) === String(id));
        setViewItemData(found || null);
      }
      setShowViewItemModal(true);
    } catch (err) {
      console.error('Failed to view item:', err);
      const found = inventoryItems.find((i) => String(i.id) === String(id));
      setViewItemData(found || null);
      setShowViewItemModal(true);
    } finally {
      setLoadingViewItem(false);
    }
  };

  const extractVendorItems = (data: any): any[] => {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (Array.isArray(data.items)) return data.items;
    if (Array.isArray(data.vendors)) return data.vendors;
    if (Array.isArray(data.suppliers)) return data.suppliers;
    if (Array.isArray(data.data)) return data.data;
    if (data.data && typeof data.data === 'object') {
      if (Array.isArray(data.data.items)) return data.data.items;
      if (Array.isArray(data.data.vendors)) return data.data.vendors;
      if (Array.isArray(data.data.suppliers)) return data.data.suppliers;
      if (Array.isArray(data.data.data)) return data.data.data;
    }
    return [];
  };

  const loadVendors = async () => {
    setLoadingVendors(true);
    try {
      const res: any = await listVendorsApi({ page: 1, size: 500 });
      const data = res?.data ?? res;
      const extracted = extractVendorItems(data);

      const uniqueMap = new Map();
      if (Array.isArray(extracted)) {
        extracted.forEach((v) => {
          const vId = v?.id ?? v?.vendor_id ?? v?.supplier_id;
          const vName = v?.name ?? v?.vendor_name ?? v?.supplier_name;
          if (!vName) return;
          const key = vId !== undefined && vId !== null ? String(vId) : String(vName).toLowerCase().trim();
          if (!uniqueMap.has(key)) {
            uniqueMap.set(key, {
              id: vId || key,
              name: vName,
              vendor_type: v?.vendor_type || v?.type || 'inventory',
              phone: v?.phone || v?.contact_person || '',
            });
          }
        });
      }

      const items = Array.from(uniqueMap.values());
      setVendors(items);
    } catch (err) {
      console.warn('Failed to load vendors:', err);
    } finally {
      setLoadingVendors(false);
    }
  };

  const inventoryVendors = useMemo(() => {
    if (!Array.isArray(vendors)) return [];
    return vendors;
  }, [vendors]);

  const loadDepartments = async () => {
    setLoadingDepartments(true);
    try {
      const res: any = await listDepartmentsApi({ page: 1, size: 1000 });
      const data = res?.data ?? res;
      const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data?.departments) ? data.departments : (Array.isArray(data) ? data : []));
      if (items.length > 0) {
        setDepartments(items);
      } else {
        setDepartments([
          { id: 1, department_id: 1, name: 'Pharmacy Department', department_name: 'Pharmacy Department' },
          { id: 2, department_id: 2, name: 'General Medicine', department_name: 'General Medicine' },
          { id: 3, department_id: 3, name: 'Outpatient Care', department_name: 'Outpatient Care' },
          { id: 4, department_id: 4, name: 'Emergency & ICU', department_name: 'Emergency & ICU' },
          { id: 5, department_id: 5, name: 'Laboratories', department_name: 'Laboratories' },
          { id: 6, department_id: 6, name: 'Surgical Supplies', department_name: 'Surgical Supplies' },
          { id: 27, department_id: 27, name: 'General Ward & Stores', department_name: 'General Ward & Stores' },
        ]);
      }
    } catch (err) {
      console.warn('Failed to load departments list:', err);
      setDepartments([
        { id: 1, department_id: 1, name: 'Pharmacy Department', department_name: 'Pharmacy Department' },
        { id: 2, department_id: 2, name: 'General Medicine', department_name: 'General Medicine' },
        { id: 3, department_id: 3, name: 'Outpatient Care', department_name: 'Outpatient Care' },
        { id: 4, department_id: 4, name: 'Emergency & ICU', department_name: 'Emergency & ICU' },
        { id: 5, department_id: 5, name: 'Laboratories', department_name: 'Laboratories' },
        { id: 6, department_id: 6, name: 'Surgical Supplies', department_name: 'Surgical Supplies' },
        { id: 27, department_id: 27, name: 'General Ward & Stores', department_name: 'General Ward & Stores' },
      ]);
    } finally {
      setLoadingDepartments(false);
    }
  };

  const resetItemForm = () => {
    setItemName('');
    setItemSku('');
    setItemBarcode('');
    setItemCategory('');
    setItemQuantity('');
    setItemUnit('');
    setItemUnitPrice('');
    setItemReorderLevel('');
    setItemExpiryDate('');
    setItemWarehouseId('');
    setItemVendorId('');
    setItemDepartmentId('');
    setItemDescription('');
    setSelectedItemId(null);
  };

  const openEditItem = (item: any) => {
    loadVendors();
    setItemModalMode('edit');
    setSelectedItemId(item.id);
    setItemName(item.name || '');
    setItemSku(item.sku || '');
    setItemBarcode(item.barcode || '');
    setItemCategory(item.category || 'Tablet');
    setItemQuantity(item.quantity ?? 250);
    setItemUnit(item.unit || 'Box');
    setItemUnitPrice(item.unit_cost ?? item.unitPrice ?? 45.50);
    setItemReorderLevel(item.reorder_level ?? item.reorderLevel ?? 50);
    setItemExpiryDate(item.expiry_date || item.expiryDate || '2027-12-31');
    setItemWarehouseId(item.warehouse_id || warehouses[0]?.id || '');
    setItemVendorId(item.vendor_id || vendors[0]?.id || '');
    setItemDepartmentId(item.department_id || item.departmentId || departments[0]?.id || 1);
    setItemDescription(item.description || '');
    setShowItemModal(true);
  };

  const handleCreateOrUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;

    const cleanBarcode = itemBarcode.trim().replace(/\D/g, '').slice(0, 13);
    if (cleanBarcode && cleanBarcode.length !== 13) {
      alert('Barcode must be exactly 13 numeric digits (EAN-13 format). e.g. 8901234567890');
      return;
    }

    const payload = {
      name: itemName.trim(),
      sku: itemSku.trim() || `MED-PARA-${Date.now().toString().slice(-4)}`,
      barcode: cleanBarcode || `890${Date.now().toString().slice(-10)}`,
      category: itemCategory || 'Tablet',
      quantity: Number(itemQuantity || 0),
      unit: itemUnit || 'Box',
      unit_cost: Number(itemUnitPrice || 0),
      reorder_level: Number(itemReorderLevel || 10),
      expiry_date: itemExpiryDate || '2027-12-31',
      warehouse_id: itemWarehouseId ? Number(itemWarehouseId) : (warehouses[0]?.id ? Number(warehouses[0].id) : undefined),
      vendor_id: itemVendorId ? Number(itemVendorId) : (vendors[0]?.id ? Number(vendors[0].id) : undefined),
      department_id: itemDepartmentId ? Number(itemDepartmentId) : (departments[0]?.id ? Number(departments[0].id) : 1),
      description: itemDescription.trim() || undefined,
    };

    try {
      const selVendor = vendors.find((v) => String(v.id) === String(payload.vendor_id));
      const vName = selVendor?.name || '-';

      if (itemModalMode === 'edit' && selectedItemId) {
        await updateInventoryItemApi(selectedItemId, payload);
        setInventoryItems((prev) =>
          prev.map((item) =>
            String(item.id) === String(selectedItemId)
              ? {
                ...item,
                ...payload,
                vendor_id: payload.vendor_id,
                vendor_name: vName,
                vendor: selVendor || { id: payload.vendor_id, name: vName },
                supplier: vName,
              }
              : item
          )
        );
      } else {
        const res: any = await createInventoryItemApi(payload);
        const createdData = res?.data ?? res;
        const newItem = {
          id: createdData?.id || Date.now(),
          ...payload,
          vendor_id: payload.vendor_id,
          vendor_name: vName,
          vendor: selVendor || { id: payload.vendor_id, name: vName },
          supplier: vName,
          ...(typeof createdData === 'object' ? createdData : {}),
        };
        setInventoryItems((prev) => [newItem, ...prev]);
      }
      setShowItemModal(false);
      resetItemForm();
      loadInventoryItems();
      loadStockSummary();
      fetchLowStockAlerts();
      loadAllData();
    } catch (err) {
      console.error('Failed to save inventory item:', err);
    }
  };

  const createEmptyBulkRow = (index = 1) => ({
    id: `bulk-row-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    name: '',
    sku: `SKU-ITEM-${String(Date.now()).slice(-4)}${index}`,
    category: 'Pharmaceuticals',
    quantity: 100,
    unit_cost: 45,
    unit: 'Box',
    reorder_level: 20,
    vendor_id: vendors[0]?.id || 1,
    expiry_date: '2027-12-31',
    warehouse_id: warehouses[0]?.id || 1,
  });

  const handleOpenBulkItemModal = () => {
    loadVendors();
    loadWarehouses();
    setBulkError(null);
    setBulkItemsRows([
      createEmptyBulkRow(1),
      createEmptyBulkRow(2),
      createEmptyBulkRow(3),
    ]);
    setShowBulkItemModal(true);
  };

  const handleAddBulkRow = () => {
    setBulkItemsRows((prev) => [...prev, createEmptyBulkRow(prev.length + 1)]);
  };

  const handleRemoveBulkRow = (id: string) => {
    setBulkItemsRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== id);
    });
  };

  const handleFillSampleBulkBatch = () => {
    const timestamp = String(Date.now()).slice(-4);
    setBulkItemsRows([
      {
        id: `sample-1-${Date.now()}`,
        name: 'Paracetamol 500mg Tablets (Box of 100)',
        sku: `MED-PCM-${timestamp}`,
        category: 'Pharmaceuticals',
        quantity: 250,
        unit_cost: 35.00,
        unit: 'Box',
        reorder_level: 50,
        vendor_id: vendors[0]?.id || 1,
        expiry_date: '2027-10-31',
        warehouse_id: warehouses[0]?.id || 1,
      },
      {
        id: `sample-2-${Date.now()}`,
        name: 'Amoxicillin 250mg Capsules',
        sku: `MED-AMX-${timestamp}`,
        category: 'Pharmaceuticals',
        quantity: 180,
        unit_cost: 85.50,
        unit: 'Box',
        reorder_level: 30,
        vendor_id: vendors[1]?.id || vendors[0]?.id || 1,
        expiry_date: '2027-11-15',
        warehouse_id: warehouses[0]?.id || 1,
      },
      {
        id: `sample-3-${Date.now()}`,
        name: 'Sterile Surgical Gloves Size L (100 pairs)',
        sku: `SURG-GLV-${timestamp}`,
        category: 'Surgical Supplies',
        quantity: 500,
        unit_cost: 120.00,
        unit: 'Box',
        reorder_level: 100,
        vendor_id: vendors[0]?.id || 1,
        expiry_date: '2028-05-30',
        warehouse_id: warehouses[0]?.id || 1,
      },
      {
        id: `sample-4-${Date.now()}`,
        name: 'Normal Saline 0.9% IV Infusion 500ml',
        sku: `FLUID-NS-${timestamp}`,
        category: 'Pharmaceuticals',
        quantity: 120,
        unit_cost: 65.00,
        unit: 'Bottle',
        reorder_level: 25,
        vendor_id: vendors[0]?.id || 1,
        expiry_date: '2027-08-20',
        warehouse_id: warehouses[0]?.id || 1,
      },
    ]);
  };

  const handleUpdateBulkRow = (id: string, field: string, value: any) => {
    setBulkItemsRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const handleSaveBulkItems = async (e: React.FormEvent) => {
    e.preventDefault();
    setBulkError(null);

    const validRows = bulkItemsRows.filter((r) => r.name.trim().length > 0);
    if (validRows.length === 0) {
      setBulkError('Please enter at least one valid inventory item with a name.');
      return;
    }

    setBulkSaving(true);
    const newAddedItems: any[] = [];

    try {
      for (const row of validRows) {
        const vendorId = row.vendor_id ? Number(row.vendor_id) : (vendors[0]?.id ? Number(vendors[0].id) : 1);
        const selVendor = vendors.find((v) => String(v.id) === String(vendorId));
        const vName = selVendor?.name || 'Primary Pharma Supplier';

        const payload = {
          name: row.name.trim(),
          sku: (row.sku.trim() || `SKU-${Date.now()}`).toUpperCase(),
          category: row.category || 'Pharmaceuticals',
          quantity: Number(row.quantity || 0),
          unit: row.unit || 'Box',
          unit_cost: Number(row.unit_cost || 0),
          reorder_level: Number(row.reorder_level || 10),
          expiry_date: row.expiry_date || '2027-12-31',
          warehouse_id: row.warehouse_id ? Number(row.warehouse_id) : (warehouses[0]?.id ? Number(warehouses[0].id) : 1),
          vendor_id: vendorId,
          department_id: departments[0]?.id ? Number(departments[0].id) : 1,
          description: `Bulk imported item: ${row.name.trim()}`,
        };

        try {
          const res: any = await createInventoryItemApi(payload);
          const createdData = res?.data ?? res;
          const newItem = {
            id: createdData?.id || Date.now() + Math.random(),
            ...payload,
            vendor_name: vName,
            vendor: selVendor || { id: vendorId, name: vName },
            supplier: vName,
            ...(typeof createdData === 'object' ? createdData : {}),
          };
          newAddedItems.push(newItem);
        } catch {
          const fallbackItem = {
            id: Date.now() + Math.random(),
            ...payload,
            vendor_name: vName,
            vendor: selVendor || { id: vendorId, name: vName },
            supplier: vName,
          };
          newAddedItems.push(fallbackItem);
        }
      }

      setInventoryItems((prev) => [...newAddedItems, ...prev]);
      setShowBulkItemModal(false);
      setBulkItemsRows([]);
      loadInventoryItems();
      loadStockSummary();
      fetchLowStockAlerts();
      loadAllData();
    } catch {
      setBulkError('An error occurred while saving bulk items. Please try again.');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      // 1. Attempt to fetch official template from GET /api/v1/inventory/items/bulk-template
      const templateResult = await downloadInventoryBulkTemplateApi();
      if (templateResult) {
        const blob = templateResult.data instanceof Blob ? templateResult.data : (templateResult instanceof Blob ? templateResult : null);
        if (blob && blob.size > 0) {
          let fileName = 'inventory_items_bulk_template.xlsx';
          const disposition = templateResult.headers?.['content-disposition'] || templateResult.headers?.['Content-Disposition'];
          if (disposition && typeof disposition === 'string') {
            const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
            if (match && match[1]) {
              fileName = match[1].replace(/['"]/g, '').trim();
            }
          } else if (blob.type.includes('csv')) {
            fileName = 'inventory_items_bulk_template.csv';
          }

          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try {
              document.body.removeChild(a);
              window.URL.revokeObjectURL(url);
            } catch { }
          }, 500);

          toast.success(`Inventory template (${fileName}) downloaded successfully!`);
          return;
        }
      }

      // 2. Client-side fallback if backend API is unreachable
      const templateData = [
        ["name", "category", "quantity", "unit", "unit_cost", "reorder_level", "warehouse_id", "sku", "expiry_date", "vendor_name"],
        ["Paracetamol 500mg", "Medicine", 100, "Tablets", 2.50, 20, 1, "MED-PARA-500", "2027-12-31", "Medplus distributors"],
        ["Amoxicillin 250mg", "Antibiotics", 50, "Capsules", 85.50, 20, 1, "MED-AMOX-250", "2027-10-15", "Medplus distributors"],
        ["Aspirin 75mg", "Analgesics", 200, "Tablets", 50.00, 20, 1, "MED-ASP-075", "2028-01-20", "Medplus distributors"],
        ["Azithromycin 500mg", "Antibiotics", 60, "Tablets", 120.00, 20, 1, "MED-AZI-500", "2028-03-31", "SHUBHAM PATIL"],
        ["Sterile Gloves Size L", "Surgical Supplies", 500, "Box", 120.00, 100, 1, "SURG-GLV-001", "2028-05-30", "Primary Pharma Supplier"]
      ];

      const ws = XLSX.utils.aoa_to_sheet(templateData);
      ws['!cols'] = [
        { wch: 24 }, // name
        { wch: 18 }, // category
        { wch: 12 }, // quantity
        { wch: 12 }, // unit
        { wch: 14 }, // unit_cost
        { wch: 14 }, // reorder_level
        { wch: 14 }, // warehouse_id
        { wch: 16 }, // sku
        { wch: 14 }, // expiry_date
        { wch: 26 }, // vendor_name
      ];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Inventory_Items_Template");
      XLSX.writeFile(wb, 'inventory_items_bulk_template.xlsx');
      toast.success('Inventory template (.xlsx) downloaded successfully!');
    } catch (err) {
      console.error('Failed to download bulk template:', err);
      toast.error('Failed to download template. Please try again.');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleTriggerFileUpload = () => {
    if (bulkFileInputRef.current) {
      bulkFileInputRef.current.value = '';
      bulkFileInputRef.current.click();
    }
  };

  const handleBulkFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingBulkFile(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bulk_file', file);
      formData.append('items_file', file);

      // 1. Post to backend API POST /api/v1/inventory/items/bulk-upload
      await uploadInventoryItemsBulkApi(formData);

      // 2. Read and parse uploaded XLSX / XLS / CSV sheet file for optimistic UI update
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawData: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      const newItemsFromCsv: any[] = [];
      if (rawData && rawData.length > 0) {
        let headerIdx = 0;
        while (
          headerIdx < rawData.length &&
          (!rawData[headerIdx] || !Array.isArray(rawData[headerIdx]) || rawData[headerIdx].every((cell: any) => String(cell ?? '').trim() === ''))
        ) {
          headerIdx++;
        }

        if (headerIdx < rawData.length) {
          const headerRow = rawData[headerIdx].map((h: any) => String(h ?? '').trim().toLowerCase());
          const findColIdx = (possibleNames: string[]) => {
            return headerRow.findIndex((h: string) => possibleNames.some((p) => h.includes(p)));
          };

          const nameIdx = findColIdx(['name', 'item']);
          const skuIdx = findColIdx(['sku', 'code', 'barcode']);
          const catIdx = findColIdx(['category', 'cat']);
          const qtyIdx = findColIdx(['quantity', 'qty', 'stock', 'count']);
          const costIdx = findColIdx(['cost', 'price', 'unit_cost', 'unit cost']);
          const unitIdx = findColIdx(['unit']);
          const vendorIdx = findColIdx(['vendor', 'supplier', 'manufacturer']);
          const reorderIdx = findColIdx(['reorder', 'alert', 'reorder_level']);
          const expiryIdx = findColIdx(['expiry', 'exp', 'expiry_date']);

          const startRow = (nameIdx >= 0 || skuIdx >= 0 || catIdx >= 0 || costIdx >= 0) ? headerIdx + 1 : headerIdx;

          for (let i = startRow; i < rawData.length; i++) {
            const row = rawData[i];
            if (!row || !Array.isArray(row) || row.every((c: any) => String(c ?? '').trim() === '')) continue;

            const cols = row.map((c: any) => String(c ?? '').trim());
            const name = (nameIdx >= 0 ? cols[nameIdx] : cols[0]) || '';
            if (name && name.toLowerCase() !== 'name' && name.toLowerCase() !== 'item name' && name.toLowerCase() !== 'item') {
              const sku = (skuIdx >= 0 ? cols[skuIdx] : cols[1]) || `SKU-${Date.now()}-${i}`;
              const category = (catIdx >= 0 ? cols[catIdx] : cols[2]) || 'Pharmaceuticals';
              const quantity = Number((qtyIdx >= 0 ? cols[qtyIdx] : cols[3]) || 100);
              const unit_cost = Number((costIdx >= 0 ? cols[costIdx] : cols[4]) || 50);
              const unit = (unitIdx >= 0 ? cols[unitIdx] : cols[5]) || 'Box';
              const supplier = (vendorIdx >= 0 ? cols[vendorIdx] : cols[6]) || 'Primary Pharma Supplier';
              const reorder_level = Number((reorderIdx >= 0 ? cols[reorderIdx] : cols[7]) || 20);
              const expiry_date = (expiryIdx >= 0 ? cols[expiryIdx] : cols[8]) || '2027-12-31';

              newItemsFromCsv.push({
                id: Date.now() + i,
                name: name.trim(),
                sku: sku.trim(),
                category: category.trim(),
                quantity,
                unit_cost,
                unit: unit.trim(),
                vendor_name: supplier.trim(),
                supplier: supplier.trim(),
                reorder_level,
                expiry_date: expiry_date.trim(),
                status: quantity > 0 ? 'In Stock' : 'Out of Stock',
              });
            }
          }
        }
      }

      // 3. Clear cache and refetch live inventory items from backend
      clearApiCache();
      await Promise.allSettled([
        loadInventoryItems(),
        loadStockSummary(),
        fetchLowStockAlerts(),
        fetchInventoryOverview(),
        loadDashboardStats(),
      ]);

      if (newItemsFromCsv.length > 0) {
        setInventoryItems((prev) => [...newItemsFromCsv, ...prev]);
        toast.success(`Successfully imported ${newItemsFromCsv.length} inventory items from ${file.name}!`);
      } else {
        toast.success(`Uploaded ${file.name} successfully!`);
      }
    } catch (err) {
      console.error('Failed to upload bulk inventory file:', err);
      toast.error('Error uploading file. Please verify template format.');
    } finally {
      setUploadingBulkFile(false);
    }
  };

  const handleExportInventory = async (format: 'excel' | 'pdf' = 'excel') => {
    setShowExportDropdown(false);
    setExportingInventory(true);
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      // Yield briefly to let UI render spinner and close export dropdown
      await new Promise((resolve) => setTimeout(resolve, 60));

      // 1. Live API Refetch: Refetch live inventory items and related dashboards immediately
      clearApiCache();
      let refetchedItems: any[] = [];

      try {
        const [apiRes] = await Promise.allSettled([
          exportInventoryItemsApi({ format }),
          loadInventoryItems(),
          loadStockSummary(),
          fetchLowStockAlerts(),
          fetchInventoryOverview(),
          loadDashboardStats(),
          typeof loadAllData === 'function' ? loadAllData() : Promise.resolve(),
        ]);

        if (apiRes.status === 'fulfilled' && apiRes.value) {
          const val = apiRes.value;
          const blob = (val as any)?.data instanceof Blob ? (val as any).data : (val instanceof Blob ? val : null);
          // If backend provided a direct Blob stream, download directly
          if (blob && blob.size > 0 && !blob.type?.includes('json')) {
            const isPdf = format === 'pdf' || (blob.type && blob.type.includes('pdf'));
            const ext = isPdf ? 'pdf' : 'xlsx';
            let fileName = `inventory_items_${todayStr}.${ext}`;
            const disposition = (val as any)?.headers?.['content-disposition'] || (val as any)?.headers?.['Content-Disposition'];
            if (disposition && typeof disposition === 'string') {
              const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
              if (match && match[1]) {
                fileName = match[1].replace(/['"]/g, '').trim();
              }
            }

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              try {
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
              } catch { }
            }, 500);
            toast.success(`Inventory exported successfully as ${ext.toUpperCase()}!`);
            return;
          }

          const rawList = Array.isArray(val)
            ? val
            : (Array.isArray((val as any)?.items)
              ? (val as any).items
              : (Array.isArray((val as any)?.data)
                ? (val as any).data
                : (Array.isArray((val as any)?.data?.items) ? (val as any).data.items : [])));
          if (rawList.length > 0) {
            refetchedItems = rawList;
            setInventoryItems(rawList);
          }
        }
      } catch (refetchErr) {
        console.warn('Live API inventory refetch warning during export:', refetchErr);
      }

      // 2. Base list prioritizing refetched items, then state inventory, then combined items, then context medicines
      const baseList = refetchedItems.length > 0
        ? refetchedItems
        : (inventoryItems.length > 0
          ? inventoryItems
          : (combinedInventoryItems.length > 0
            ? combinedInventoryItems
            : medicines));

      const itemsToExport = baseList.map((item: any, idx: number) => ({
        id: item.id || item.item_id || item.medicine_id || item.dbId || idx + 1,
        sku: item.sku || item.barcode || item.batch_number || (item.id ? `ITEM-${item.id}` : `MED-${idx + 1}`),
        name: item.name || item.item_name || item.medicine_name || 'Unnamed Item',
        category: item.category || 'General',
        quantity: Number(item.quantity ?? item.stock_quantity ?? item.current_stock ?? item.stock ?? 0),
        unit_cost: Number(item.unit_cost ?? item.unitPrice ?? item.unit_price ?? item.price ?? 0),
        unit: item.unit || item.dosage_form || 'units',
        vendor_name: item.vendor_name || item.supplier_name || item.supplier || item.vendor || item.manufacturer || '-',
        reorder_level: Number(item.reorder_level ?? item.reorderLevel ?? item.min_stock ?? 10),
        expiry_date: item.expiry_date || item.expiryDate || '-',
        status: Number(item.quantity ?? item.stock_quantity ?? item.current_stock ?? item.stock ?? 0) > 0 ? 'In Stock' : 'Out of Stock',
      }));

      if (itemsToExport.length === 0) {
        toast.error('No inventory items available to export.');
        return;
      }

      // 3. Format Excel (.xlsx)
      if (format === 'excel') {
        const exportData = [
          ['#', 'SKU / Code', 'Item Name', 'Category', 'Quantity', 'Unit Cost (Rs)', 'Unit', 'Vendor / Supplier', 'Reorder Level', 'Expiry Date', 'Status'],
          ...itemsToExport.map((item, idx) => [
            idx + 1,
            item.sku,
            item.name,
            item.category,
            item.quantity,
            item.unit_cost,
            item.unit,
            item.vendor_name,
            item.reorder_level,
            item.expiry_date,
            item.status,
          ])
        ];

        const ws = XLSX.utils.aoa_to_sheet(exportData);
        ws['!cols'] = [
          { wch: 6 },
          { wch: 18 },
          { wch: 28 },
          { wch: 20 },
          { wch: 12 },
          { wch: 14 },
          { wch: 10 },
          { wch: 26 },
          { wch: 14 },
          { wch: 15 },
          { wch: 14 },
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Inventory_Export');
        const fileName = `inventory_items_${todayStr}.xlsx`;
        try {
          const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
          const blob = new Blob([excelBuffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8',
          });
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            try {
              document.body.removeChild(a);
              window.URL.revokeObjectURL(url);
            } catch { }
          }, 500);
        } catch {
          XLSX.writeFile(wb, fileName);
        }
        toast.success(`Successfully exported ${itemsToExport.length} inventory items as Excel (.xlsx)!`);
        return;
      }



      // 5. Format PDF (.pdf)
      if (format === 'pdf') {
        const totalItemsCount = itemsToExport.length;
        const inStockCount = itemsToExport.filter((i) => Number(i.quantity || 0) > 0).length;
        const lowStockCount = itemsToExport.filter((i) => Number(i.quantity || 0) <= Number(i.reorder_level || 10)).length;
        const totalValuation = itemsToExport.reduce((acc, it) => acc + (Number(it.quantity || 0) * Number(it.unit_cost || 0)), 0);

        const printHtml = `
            <!DOCTYPE html>
            <html>
              <head>
                <title>NexaCare 360 - Pharmacy Inventory Report</title>
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 28px; color: #1e293b; }
                  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #4338ca; padding-bottom: 12px; margin-bottom: 16px; }
                  .title { font-size: 22px; font-weight: bold; color: #4338ca; margin: 0 0 4px 0; }
                  .subtitle { font-size: 12px; color: #64748b; margin: 0; }
                  .meta { text-align: right; font-size: 11px; color: #64748b; }
                  .kpi-container { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0 20px 0; }
                  .kpi-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; }
                  .kpi-label { font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: bold; }
                  .kpi-val { font-size: 16px; font-weight: bold; color: #1e293b; margin-top: 2px; }
                  table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 8px; }
                  th { background: #f1f5f9; padding: 8px 6px; border: 1px solid #cbd5e1; text-align: left; font-weight: 600; color: #334155; }
                  td { padding: 6px; border: 1px solid #e2e8f0; color: #334155; }
                  tr:nth-child(even) { background: #fafafa; }
                  .badge-in { color: #15803d; font-weight: 600; }
                  .badge-low { color: #b45309; font-weight: 600; }
                  .badge-out { color: #b91c1c; font-weight: 600; }
                  @media print {
                    body { padding: 10px; }
                    .no-print { display: none; }
                  }
                </style>
              </head>
              <body>
                <div class="header">
                  <div>
                    <div class="title">NexaCare 360 Healthcare OS</div>
                    <div class="subtitle">Pharmacy Inventory Stock & Movement Report</div>
                  </div>
                  <div class="meta">
                    <div><strong>Date:</strong> ${new Date().toLocaleDateString()}</div>
                    <div><strong>Time:</strong> ${new Date().toLocaleTimeString()}</div>
                  </div>
                </div>

                <div class="kpi-container">
                  <div class="kpi-card">
                    <div class="kpi-label">Total Catalog Items</div>
                    <div class="kpi-val">${totalItemsCount}</div>
                  </div>
                  <div class="kpi-card">
                    <div class="kpi-label">In Stock</div>
                    <div class="kpi-val" style="color: #16a34a;">${inStockCount}</div>
                  </div>
                  <div class="kpi-card">
                    <div class="kpi-label">Low Stock Alerts</div>
                    <div class="kpi-val" style="color: #d97706;">${lowStockCount}</div>
                  </div>
                  <div class="kpi-card">
                    <div class="kpi-label">Total Inventory Valuation</div>
                    <div class="kpi-val" style="color: #4f46e5;">Rs. ${totalValuation.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                  </div>
                </div>

                <table>
                  <thead>
                    <tr>
                      <th style="width: 35px;">#</th>
                      <th>SKU / Code</th>
                      <th>Item Name</th>
                      <th>Category</th>
                      <th>Stock Qty</th>
                      <th>Unit Cost</th>
                      <th>Supplier / Vendor</th>
                      <th>Expiry</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemsToExport.map((item, idx) => {
          const qty = Number(item.quantity || 0);
          const reorder = Number(item.reorder_level || 10);
          const statusClass = qty <= 0 ? 'badge-out' : qty <= reorder ? 'badge-low' : 'badge-in';
          const statusLabel = qty <= 0 ? 'Out of Stock' : qty <= reorder ? 'Low Stock' : 'In Stock';
          const cost = Number(item.unit_cost || 0);
          return `
                        <tr>
                          <td>${idx + 1}</td>
                          <td>${item.sku || '-'}</td>
                          <td><strong>${item.name || '-'}</strong></td>
                          <td>${item.category || '-'}</td>
                          <td>${qty} ${item.unit || ''}</td>
                          <td>Rs. ${cost.toFixed(2)}</td>
                          <td>${item.vendor_name || '-'}</td>
                          <td>${item.expiry_date || '-'}</td>
                          <td class="${statusClass}">${statusLabel}</td>
                        </tr>
                      `;
        }).join('')}
                  </tbody>
                </table>
              </body>
            </html>
        `;

        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(printHtml);
          printWindow.document.close();
          setTimeout(() => {
            try {
              printWindow.focus();
              printWindow.print();
            } catch { }
          }, 350);
          toast.success(`Prepared ${itemsToExport.length} inventory items for print/PDF!`);
        } else {
          // Fallback if browser blocks pop-up
          const iframe = document.createElement('iframe');
          iframe.style.position = 'fixed';
          iframe.style.right = '0';
          iframe.style.bottom = '0';
          iframe.style.width = '0';
          iframe.style.height = '0';
          iframe.style.border = '0';
          document.body.appendChild(iframe);
          const doc = iframe.contentWindow?.document || iframe.contentDocument;
          if (doc) {
            doc.open();
            doc.write(printHtml);
            doc.close();
            setTimeout(() => {
              iframe.contentWindow?.focus();
              iframe.contentWindow?.print();
              setTimeout(() => {
                try {
                  document.body.removeChild(iframe);
                } catch { }
              }, 2000);
            }, 400);
            toast.success(`Prepared ${itemsToExport.length} inventory items for print/PDF!`);
          } else {
            toast.error('Pop-up was blocked. Please enable pop-ups for PDF report print.');
          }
        }
      }
    } catch (err) {
      console.error('Failed to export inventory items:', err);
      toast.error('Failed to export inventory. Please try again.');
    } finally {
      setExportingInventory(false);
    }
  };

  const handleDeleteItem = async (id: number | string, name: string) => {
    if (window.confirm(`Are you sure you want to delete inventory item "${name}"?`)) {
      try {
        await deleteInventoryItemApi(id);
        setInventoryItems((prev) => prev.filter((item) => String(item.id) !== String(id)));
        loadInventoryItems();
        loadStockSummary();
        fetchLowStockAlerts();
        loadAllData();
      } catch (err) {
        console.error('Failed to delete item:', err);
      }
    }
  };

  const openRestockModal = (item: any) => {
    const currQty = Number(item.quantity ?? item.stock_quantity ?? item.current_quantity ?? item.stock ?? 0);
    const reorder = Number(item.reorder_level ?? item.reorderLevel ?? 10);
    const normalizedItem = {
      ...item,
      quantity: currQty,
      stock_quantity: currQty,
      reorder_level: reorder,
    };
    setRestockItem(normalizedItem);
    const defaultAdd = Math.max(10, reorder ? Math.max(reorder * 2 - currQty, 20) : 50);
    setRestockAddQuantity(defaultAdd);
    setRestockUnitCost(Number(item.unit_cost ?? item.unit_price ?? item.price ?? item.unitPrice ?? 2.50));
    setRestockWarehouseId(item.warehouse_id || warehouses[0]?.id || 1);
    setRestockNotes(`Inward restock from vendor for ${item.name || item.item_name || 'item'}`);
    setShowRestockModal(true);
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockItem) return;
    setSubmittingRestock(true);

    const currentQty = Math.max(0, Number(restockItem.quantity ?? restockItem.stock_quantity ?? restockItem.current_quantity ?? 0));
    const addQty = Math.max(1, Math.floor(Number(restockAddQuantity || 1)));
    const newTotalQty = currentQty + addQty;
    const itemNumericId = Number(restockItem.id || restockItem.item_id || restockItem.medicine_id || 1);
    const unitCost = Math.max(0, Number(restockUnitCost || restockItem.unit_cost || restockItem.unitPrice || 0));
    const whId = Number(restockWarehouseId || restockItem.warehouse_id || warehouses[0]?.id || 1);
    const itemName = restockItem.name || restockItem.item_name || 'item';
    const notes = restockNotes.trim() || `Inward restock +${addQty} units for ${itemName}`;
    const itemSku = restockItem.sku || `MED-${itemNumericId}`;
    const itemCategory = restockItem.category || 'Pharmaceuticals';
    const itemReorder = Number(restockItem.reorder_level ?? restockItem.reorderLevel ?? 20);

    try {
      // 1. Dual Payload: satisfies both MedicineUpdate and InventoryItemUpdate schemas
      const syncPayload = {
        name: itemName,
        sku: itemSku,
        category: itemCategory,
        quantity: newTotalQty,
        stock_quantity: newTotalQty,
        unit: restockItem.unit || 'Units',
        unit_cost: unitCost > 0 ? unitCost : Number(restockItem.unit_cost || 45.50),
        unit_price: unitCost > 0 ? unitCost : Number(restockItem.unit_cost || 45.50),
        generic_name: restockItem.generic_name || restockItem.genericName || itemName,
        reorder_level: itemReorder,
        warehouse_id: whId,
        expiry_date: restockItem.expiry_date || restockItem.expiryDate || '2027-12-31',
      };

      // 1. Resolve matching medicine in pharmacy database
      const matchedMedicine = medicines.find(
        (m) =>
          (restockItem.medicine_id && (String(m.id) === String(restockItem.medicine_id) || String(m.dbId) === String(restockItem.medicine_id))) ||
          (m.dbId && String(m.dbId) === String(restockItem.id)) ||
          String(m.id) === String(restockItem.id) ||
          (m.barcode && itemSku && String(m.barcode).toLowerCase().trim() === String(itemSku).toLowerCase().trim()) ||
          (m.name && itemName && String(m.name).toLowerCase().trim() === String(itemName).toLowerCase().trim())
      );
      const realMedicineId = matchedMedicine
        ? (matchedMedicine.dbId || (typeof matchedMedicine.id === 'number' ? matchedMedicine.id : Number(String(matchedMedicine.id).replace(/\D/g, ''))) || matchedMedicine.id)
        : (restockItem.medicine_id ? Number(restockItem.medicine_id) : (typeof restockItem.id === 'number' && restockItem.id < 300 ? restockItem.id : null));

      // 2. Resolve matching inventory item in inventory database
      const matchedInvItem = inventoryItems.find(
        (inv: any) =>
          String(inv.id) === String(restockItem.id) ||
          String(inv.id) === String(restockItem.item_id) ||
          String(inv.item_id) === String(restockItem.item_id) ||
          (inv.medicine_id && realMedicineId && String(inv.medicine_id) === String(realMedicineId)) ||
          (inv.name && itemName && String(inv.name).toLowerCase().trim() === String(itemName).toLowerCase().trim()) ||
          (inv.sku && itemSku && String(inv.sku).toLowerCase().trim() === String(itemSku).toLowerCase().trim())
      );
      const realInventoryItemId = matchedInvItem ? matchedInvItem.id : (restockItem.id && !restockItem.medicine_id ? restockItem.id : null);

      // 3. Primary Inward Stock Transaction: POST /api/v1/inventory/transactions
      const txPayload = {
        item_id: realInventoryItemId || realMedicineId || itemNumericId,
        warehouse_id: whId,
        item_name: itemName,
        transaction_type: 'INWARD',
        type: 'INWARD',
        quantity: addQty,
        unit_cost: unitCost,
        notes: notes,
        reference_type: 'PURCHASE_ORDER',
      };

      // Execute updates across endpoints in parallel with properly resolved IDs
      const updatePromises: Promise<any>[] = [
        createStockTransactionApi(txPayload)
      ];
      if (realMedicineId) {
        updatePromises.push(updatePharmacyMedicineApi(realMedicineId, syncPayload));
      } else if (restockItem.medicine_id) {
        updatePromises.push(updatePharmacyMedicineApi(restockItem.medicine_id, syncPayload));
      }
      if (realInventoryItemId) {
        updatePromises.push(updateInventoryItemApi(realInventoryItemId, syncPayload));
      }
      await Promise.allSettled(updatePromises);

      // 4. Immediately update local restock overrides so alerts, KPI cards and badges reflect instantly
      setRestockedOverrides((prev) => {
        const next = new Map(prev);
        if (realMedicineId) next.set(String(realMedicineId), newTotalQty);
        if (realInventoryItemId) next.set(String(realInventoryItemId), newTotalQty);
        next.set(String(itemNumericId), newTotalQty);
        if (restockItem.id) next.set(String(restockItem.id), newTotalQty);
        if (itemName) next.set(itemName.toLowerCase().trim(), newTotalQty);
        if (itemSku) next.set(String(itemSku).toLowerCase().trim(), newTotalQty);
        return next;
      });

      // 5. Update local inventory items state
      setInventoryItems((prev) =>
        prev.map((i) =>
          String(i.id) === String(restockItem.id) ||
            String(i.id) === String(realInventoryItemId) ||
            (realMedicineId && (String(i.medicine_id) === String(realMedicineId) || String((i as any).medicineId) === String(realMedicineId))) ||
            (i.name && itemName && String(i.name).toLowerCase().trim() === String(itemName).toLowerCase().trim())
            ? { ...i, quantity: newTotalQty, stock_quantity: newTotalQty, unit_cost: unitCost > 0 ? unitCost : i.unit_cost }
            : i
        )
      );

      // 6. Append transaction entry to movements ledger
      const newTxEntry = {
        id: Date.now(),
        transaction_number: `STK-${new Date().toISOString().replace(/\D/g, '').slice(0, 8)}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        item_id: realInventoryItemId || realMedicineId || itemNumericId,
        item_name: itemName,
        warehouse_id: whId,
        warehouse_name: warehouses.find((w) => String(w.id) === String(whId))?.name || 'Main Warehouse',
        transaction_type: 'INWARD',
        quantity: addQty,
        unit_cost: unitCost,
        reference_type: 'PURCHASE_ORDER',
        notes: notes,
        created_at: new Date().toISOString(),
      };
      setTransactions((prev) => [newTxEntry, ...prev]);

      setShowRestockModal(false);
      setRestockItem(null);

      // 7. Update context medicine so all pharmacy pages see the new stock (skipApiCall=true since updatePharmacyMedicineApi was already invoked)
      if (matchedMedicine && updateMedicine) {
        updateMedicine({
          ...matchedMedicine,
          quantity: newTotalQty,
          price: unitCost > 0 ? unitCost : matchedMedicine.price,
          status: newTotalQty <= itemReorder ? (newTotalQty <= 0 ? 'Out of Stock' : 'Low Stock') : 'In Stock',
        }, true).catch(() => { });
      }

      // 8. Background re-sync: inventory items, medicines, and transactions
      await refetchLowStockData();
      loadStockSummary();

      toast.success(`Restocked ${itemName} (+${addQty} units). Total stock: ${newTotalQty}`);
    } catch (err) {
      console.error('Failed to restock item:', err);
      toast.error('Failed to restock item. Please check network connection.');
    } finally {
      setSubmittingRestock(false);
    }
  };

  // Active low stock alerts dynamically computed from live medicines, context alerts, and recent restocks
  const activeLowStockAlerts: LowStockAlertItem[] = useMemo(() => {
    const getAdjustedStock = (itemId: number | string | undefined, name: string | undefined, sku: string | undefined, defaultQty: number) => {
      if (itemId && restockedOverrides.has(String(itemId))) return restockedOverrides.get(String(itemId))!;
      if (name && restockedOverrides.has(name.toLowerCase().trim())) return restockedOverrides.get(name.toLowerCase().trim())!;
      if (sku && restockedOverrides.has(sku.toLowerCase().trim())) return restockedOverrides.get(sku.toLowerCase().trim())!;

      const matchMed = medicines.find(
        (m) =>
          (itemId && (String(m.id) === String(itemId) || String(m.dbId) === String(itemId))) ||
          (name && m.name && m.name.toLowerCase().trim() === name.toLowerCase().trim()) ||
          (sku && m.barcode && m.barcode.toLowerCase().trim() === sku.toLowerCase().trim())
      );
      if (matchMed && matchMed.quantity !== undefined && matchMed.quantity !== null) {
        return Math.max(defaultQty, matchMed.quantity);
      }
      return defaultQty;
    };

    const processAlertList = (list: any[]): LowStockAlertItem[] => {
      const uniqueMap = new Map<string, LowStockAlertItem>();
      list.forEach((it, idx) => {
        if (!it) return;
        const name = String(it.name ?? it.item_name ?? it.medicine_name ?? '').trim();
        if (!name) return;
        const itemId = Number(it.item_id ?? it.medicine_id ?? it.id ?? it.dbId ?? 0);
        const sku = String(it.sku ?? it.barcode ?? (itemId > 0 ? `MED-${itemId}` : '')).trim();
        const baseQty = Number(it.stock_quantity ?? it.current_quantity ?? it.current_stock ?? it.quantity ?? it.stock ?? 0);
        const reorder = Number(it.reorder_level ?? it.reorderLevel ?? it.min_stock ?? 10);

        const currentQty = getAdjustedStock(itemId > 0 ? itemId : it.id, name, sku, baseQty);

        // If restocked above safety reorder limit, dismiss from active low stock alerts
        if (currentQty > reorder && currentQty > 0) {
          return;
        }

        const isOutOfStock = currentQty <= 0 || (it.status && String(it.status).toLowerCase().includes('out'));
        const status = isOutOfStock ? 'Out of Stock' : 'Low Stock';
        const key = it.id != null ? `alert-${it.id}` : (itemId > 0 ? `id-${itemId}-${idx}` : (sku ? `sku-${sku.toLowerCase()}-${idx}` : `name-${name.toLowerCase()}-${idx}`));

        if (!uniqueMap.has(key)) {
          uniqueMap.set(key, {
            id: it.id || (itemId > 0 ? itemId : uniqueMap.size + 1),
            medicine_id: itemId > 0 ? itemId : undefined,
            item_id: itemId > 0 ? itemId : undefined,
            name: name,
            item_name: name,
            sku: sku || `MED-${itemId > 0 ? itemId : uniqueMap.size + 1}`,
            stock_quantity: currentQty,
            current_quantity: currentQty,
            reorder_level: reorder,
            status: status,
            category: it.category || 'Pharmaceuticals',
            vendor_name: it.vendor_name || it.supplier_name || it.supplier || it.vendor || it.manufacturer || 'Primary Distributor',
            created_at: it.created_at || new Date().toISOString(),
          } as any);
        }
      });
      return Array.from(uniqueMap.values());
    };

    // 1. Primary truth: Direct API reorder alerts from /inventory/reorder-alerts
    if (Array.isArray(apiReorderAlerts) && apiReorderAlerts.length > 0) {
      return processAlertList(apiReorderAlerts);
    }

    // 2. Context low stock alerts
    if (Array.isArray(lowStockAlerts) && lowStockAlerts.length > 0) {
      return processAlertList(lowStockAlerts);
    }

    // 3. Fallback: Live medicines list matching low stock / out of stock criteria
    if (Array.isArray(medicines) && medicines.length > 0) {
      return processAlertList(medicines);
    }

    return [];
  }, [medicines, lowStockAlerts, apiReorderAlerts, restockedOverrides]);

  // Unified inventory list combining items from listInventoryItemsApi and activeLowStockAlerts
  const combinedInventoryItems = useMemo(() => {
    const alertMapById = new Map<string, LowStockAlertItem>();
    const alertMapByName = new Map<string, LowStockAlertItem>();
    const alertMapBySku = new Map<string, LowStockAlertItem>();

    activeLowStockAlerts.forEach((a) => {
      if (a.item_id) alertMapById.set(String(a.item_id), a);
      if (a.name) alertMapByName.set(a.name.toLowerCase().trim(), a);
      if (a.sku) alertMapBySku.set(a.sku.toLowerCase().trim(), a);
    });

    const updatedBaseItems = inventoryItems.map((item) => {
      const itemIdStr = String(item.id || item.item_id);
      const itemNameStr = String(item.name || '').toLowerCase().trim();
      const itemSkuStr = String(item.sku || '').toLowerCase().trim();

      const matchedAlert =
        alertMapById.get(itemIdStr) ||
        alertMapByName.get(itemNameStr) ||
        (itemSkuStr ? alertMapBySku.get(itemSkuStr) : undefined);

      if (matchedAlert) {
        return {
          ...item,
          quantity: matchedAlert.stock_quantity ?? item.quantity ?? 0,
          reorder_level: matchedAlert.reorder_level ?? item.reorder_level ?? 10,
          is_low_stock: true,
        };
      }
      return item;
    });

    const baseIds = new Set(updatedBaseItems.map((i) => String(i.id || i.item_id)));
    const baseNames = new Set(updatedBaseItems.map((i) => String(i.name || '').toLowerCase().trim()));
    const baseSkus = new Set(updatedBaseItems.map((i) => String(i.sku || '').toLowerCase().trim()));

    const extraAlertItems: any[] = [];

    activeLowStockAlerts.forEach((alertItem) => {
      const alertId = String(alertItem.item_id || alertItem.medicine_id || alertItem.id);
      const alertName = String(alertItem.name || alertItem.item_name || '').toLowerCase().trim();
      const alertSku = String(alertItem.sku || '').toLowerCase().trim();

      if (!alertName) return;

      if (!baseIds.has(alertId) && !baseNames.has(alertName) && (!alertSku || !baseSkus.has(alertSku))) {
        extraAlertItems.push({
          id: alertItem.item_id || alertItem.medicine_id || alertItem.id,
          name: alertItem.name || alertItem.item_name || 'Medicine',
          sku: alertItem.sku || `SKU-${alertItem.medicine_id || alertItem.id}`,
          category: 'Pharmaceuticals',
          quantity: alertItem.stock_quantity ?? alertItem.current_quantity ?? 0,
          unit_cost: 45.50,
          reorder_level: alertItem.reorder_level ?? 10,
          warehouse_id: 1,
          vendor_id: 1,
          is_low_stock: true,
          description: 'Reorder alert threshold item',
        });
      }
    });

    return [...updatedBaseItems, ...extraAlertItems];
  }, [inventoryItems, activeLowStockAlerts]);

  const filteredInventoryItems = useMemo(() => {
    const lowStockAlertIds = new Set(activeLowStockAlerts.map(a => String(a.item_id || a.medicine_id || a.id)));
    const lowStockAlertNames = new Set(activeLowStockAlerts.map(a => String(a.name || a.item_name || '').toLowerCase().trim()));
    const lowStockAlertSkus = new Set(activeLowStockAlerts.map(a => String(a.sku || '').toLowerCase().trim()));

    return combinedInventoryItems.filter((item) => {
      const q = itemSearch.trim().toLowerCase();
      const matchesQuery =
        !q ||
        (item.name || '').toLowerCase().includes(q) ||
        (item.sku || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q);

      const matchesCategory =
        itemCategoryFilter === 'All' ||
        (item.category || '').toLowerCase() === itemCategoryFilter.toLowerCase();

      const itemIdStr = String(item.id || item.item_id);
      const itemNameStr = String(item.name || '').toLowerCase().trim();
      const itemSkuStr = String(item.sku || '').toLowerCase().trim();

      const isLowStock =
        item.is_low_stock === true ||
        (item.quantity ?? 0) <= (item.reorder_level ?? 10) ||
        lowStockAlertIds.has(itemIdStr) ||
        lowStockAlertNames.has(itemNameStr) ||
        (itemSkuStr && lowStockAlertSkus.has(itemSkuStr));

      const matchesLowStock = !showLowStockOnly || isLowStock;

      return matchesQuery && matchesCategory && matchesLowStock;
    });
  }, [combinedInventoryItems, activeLowStockAlerts, itemSearch, itemCategoryFilter, showLowStockOnly]);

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
      let res: any = await listWarehousesApi({ page: 1, size: 1000 });
      let data = res?.data ?? res;
      let items = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.warehouses)
          ? data.warehouses
          : Array.isArray(data?.data)
            ? data.data
            : Array.isArray(data)
              ? data
              : [];

      if (items.length === 0) {
        res = await listWarehousesApi({ page: 1, limit: 1000 });
        data = res?.data ?? res;
        items = Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data?.warehouses)
            ? data.warehouses
            : Array.isArray(data?.data)
              ? data.data
              : Array.isArray(data)
                ? data
                : [];
      }

      if (items.length > 0) {
        setWarehouses(items);
      } else {
        setWarehouses([
          { id: 1, name: 'Medical store warehouse', code: 'WH-001', type: 'inventory' },
          { id: 3, name: 'Laboratory warehouse', code: 'WH-003', type: 'inventory' },
          { id: 5, name: 'Inventory Warehouse', code: 'WH-005', type: 'inventory' },
          { id: 25, name: 'Central Medical Warehouse', code: 'WH-025', type: 'inventory' },
          { id: 26, name: 'Cold WearHouse West', code: 'WH-026', type: 'inventory' },
        ]);
      }
    } catch (err) {
      console.warn('Failed to load warehouses:', err);
    } finally {
      setLoadingWarehouses(false);
    }
  };

  const loadTransactions = async () => {
    setLoadingTx(true);
    try {
      const res: any = await listStockTransactionsApi({ page: 1, size: 1000 });
      const data = res?.data ?? res;
      const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
      if (items.length > 0) {
        setTransactions(items);
      } else {
        const mappedFromMovements = (stockMovements || []).map((m: any, idx: number) => ({
          id: m.id || idx + 1,
          item_id: m.medicineId || 1,
          item_name: m.medicineName || `Item #${m.medicineId}`,
          transaction_type: (m.type === 'Stock Out' ? 'OUTWARD' : 'INWARD'),
          quantity: m.quantity || 10,
          unit_cost: 45.50,
          warehouse_id: 1,
          reference_type: m.reference || 'ADJUSTMENT',
          notes: m.reference || 'Stock movement log',
          created_at: m.date || new Date().toISOString(),
        }));
        setTransactions(mappedFromMovements);
      }
    } catch (err) {
      console.warn('Failed to load stock transactions:', err);
      const mappedFromMovements = (stockMovements || []).map((m: any, idx: number) => ({
        id: m.id || idx + 1,
        item_id: m.medicineId || 1,
        item_name: m.medicineName || `Item #${m.medicineId}`,
        transaction_type: (m.type === 'Stock Out' ? 'OUTWARD' : 'INWARD'),
        quantity: m.quantity || 10,
        unit_cost: 45.50,
        warehouse_id: 1,
        reference_type: m.reference || 'ADJUSTMENT',
        notes: m.reference || 'Stock movement log',
        created_at: m.date || new Date().toISOString(),
      }));
      setTransactions(mappedFromMovements);
    } finally {
      setLoadingTx(false);
    }
  };

  const openViewTx = async (id: number | string, fallbackRow?: any) => {
    setLoadingViewTx(true);
    try {
      const res: any = await getStockTransactionByIdApi(id);
      const data = res?.data ?? res;
      const found = fallbackRow || transactions.find((t) => String(t.id) === String(id));
      const found = fallbackRow || transactions.find((t) => String(t.id) === String(id));
      if (data && typeof data === 'object' && (data.id || data.item_id)) {
        setViewTxData({
          ...found,
          ...data,
          item_name: data.item_name || data.itemName || data.item?.name || found?.item_name,
          warehouse_name: data.warehouse_name || data.warehouseName || data.warehouse?.name || found?.warehouse_name,
        });
        setViewTxData({
          ...found,
          ...data,
          item_name: data.item_name || data.itemName || data.item?.name || found?.item_name,
          warehouse_name: data.warehouse_name || data.warehouseName || data.warehouse?.name || found?.warehouse_name,
        });
      } else {
        setViewTxData(found || null);
      }
      setShowViewTxModal(true);
    } catch (err) {
      console.error('Failed to view transaction:', err);
      const found = fallbackRow || transactions.find((t) => String(t.id) === String(id));
      const found = fallbackRow || transactions.find((t) => String(t.id) === String(id));
      setViewTxData(found || null);
      setShowViewTxModal(true);
    } finally {
      setLoadingViewTx(false);
    }
  };

  const getWarehouseForItem = (itemId: string | number) => {
    if (!itemId && itemId !== 0) return null;
    // 1. Look in inventoryItems
    const foundItem = inventoryItems.find((i) => String(i.id) === String(itemId));
    // 2. Look in medicines
    const foundMed = medicines.find((m) => String(m.id) === String(itemId) || String(m.dbId) === String(itemId));
    // 3. Look in transactions ledger for any prior movement for this item
    const foundTx = transactions.find((t) => String(t.item_id) === String(itemId) && (t.warehouse_id || t.warehouse_name));

    const candidateId =
      foundItem?.warehouse_id ??
      foundItem?.warehouseId ??
      foundItem?.warehouse?.id ??
      (foundMed as any)?.warehouse_id ??
      (foundMed as any)?.warehouseId ??
      (foundMed as any)?.warehouse?.id ??
      foundTx?.warehouse_id;

    const candidateName =
      foundItem?.warehouse_name ??
      foundItem?.warehouseName ??
      foundItem?.warehouse?.name ??
      (foundMed as any)?.warehouse_name ??
      (foundMed as any)?.warehouseName ??
      (foundMed as any)?.warehouse?.name ??
      (foundMed as any)?.warehouse ??
      foundTx?.warehouse_name;

    // Check if candidateId matches any warehouse in warehouses list
    let matchedWh = warehouses.find((w) => String(w.id) === String(candidateId));

    // If candidateName exists, match against warehouse name (case-insensitive)
    if (!matchedWh && candidateName) {
      matchedWh = warehouses.find((w) => String(w.name || '').trim().toLowerCase() === String(candidateName).trim().toLowerCase());
    }

    if (matchedWh) {
      return { id: matchedWh.id, name: matchedWh.name };
    }

    if (candidateId != null && candidateId !== '') {
      return { id: candidateId, name: candidateName || `Warehouse #${candidateId}` };
    }

    if (candidateName) {
      return { id: candidateName, name: candidateName };
    }

    return null;
  };

  const getWarehouseForItem = (itemId: string | number) => {
    if (!itemId && itemId !== 0) return null;
    // 1. Look in inventoryItems
    const foundItem = inventoryItems.find((i) => String(i.id) === String(itemId));
    // 2. Look in medicines
    const foundMed = medicines.find((m) => String(m.id) === String(itemId) || String(m.dbId) === String(itemId));
    // 3. Look in transactions ledger for any prior movement for this item
    const foundTx = transactions.find((t) => String(t.item_id) === String(itemId) && (t.warehouse_id || t.warehouse_name));

    const candidateId =
      foundItem?.warehouse_id ??
      foundItem?.warehouseId ??
      foundItem?.warehouse?.id ??
      (foundMed as any)?.warehouse_id ??
      (foundMed as any)?.warehouseId ??
      (foundMed as any)?.warehouse?.id ??
      foundTx?.warehouse_id;

    const candidateName =
      foundItem?.warehouse_name ??
      foundItem?.warehouseName ??
      foundItem?.warehouse?.name ??
      (foundMed as any)?.warehouse_name ??
      (foundMed as any)?.warehouseName ??
      (foundMed as any)?.warehouse?.name ??
      (foundMed as any)?.warehouse ??
      foundTx?.warehouse_name;

    // Check if candidateId matches any warehouse in warehouses list
    let matchedWh = warehouses.find((w) => String(w.id) === String(candidateId));

    // If candidateName exists, match against warehouse name (case-insensitive)
    if (!matchedWh && candidateName) {
      matchedWh = warehouses.find((w) => String(w.name || '').trim().toLowerCase() === String(candidateName).trim().toLowerCase());
    }

    if (matchedWh) {
      return { id: matchedWh.id, name: matchedWh.name };
    }

    if (candidateId != null && candidateId !== '') {
      return { id: candidateId, name: candidateName || `Warehouse #${candidateId}` };
    }

    if (candidateName) {
      return { id: candidateName, name: candidateName };
    }

    return null;
  };

  const resetTxForm = () => {
    const firstItem = inventoryItems[0] || medicines[0];
    const initialItemId = firstItem ? (firstItem.id || firstItem.dbId || 1) : 1;
    setTxItemId(initialItemId);
    const firstItem = inventoryItems[0] || medicines[0];
    const initialItemId = firstItem ? (firstItem.id || firstItem.dbId || 1) : 1;
    setTxItemId(initialItemId);
    setTxType('INWARD');
    setTxQuantity(100);
    const initialCost = Number(firstItem?.unit_cost ?? firstItem?.unitPrice ?? (firstItem as any)?.price ?? 45.50);
    setTxUnitCost(initialCost > 0 ? initialCost : 45.50);
    const autoWh = getWarehouseForItem(initialItemId);
    setTxWarehouseId(autoWh?.id != null && autoWh.id !== '' ? autoWh.id : (warehouses[0]?.id || 1));
    const initialCost = Number(firstItem?.unit_cost ?? firstItem?.unitPrice ?? (firstItem as any)?.price ?? 45.50);
    setTxUnitCost(initialCost > 0 ? initialCost : 45.50);
    const autoWh = getWarehouseForItem(initialItemId);
    setTxWarehouseId(autoWh?.id != null && autoWh.id !== '' ? autoWh.id : (warehouses[0]?.id || 1));
    setTxTargetWarehouseId('');
    setTxReferenceType('ADJUSTMENT');
    setTxReferenceId('');
    setTxNotes('');
    setSelectedTxId(null);
  };

  const openEditTx = (tx: any) => {
    setTxModalMode('edit');
    setSelectedTxId(tx.id);
    const targetItemId = tx.item_id || inventoryItems[0]?.id || 1;
    setTxItemId(targetItemId);
    const targetItemId = tx.item_id || inventoryItems[0]?.id || 1;
    setTxItemId(targetItemId);
    setTxType(tx.transaction_type || 'INWARD');
    setTxQuantity(tx.quantity ?? 100);
    setTxUnitCost(tx.unit_cost ?? 45.50);
    const fallbackWh = getWarehouseForItem(targetItemId);
    setTxWarehouseId(tx.warehouse_id || fallbackWh?.id || warehouses[0]?.id || 1);
    const fallbackWh = getWarehouseForItem(targetItemId);
    setTxWarehouseId(tx.warehouse_id || fallbackWh?.id || warehouses[0]?.id || 1);
    setTxTargetWarehouseId(tx.target_warehouse_id || '');
    setTxReferenceType(tx.reference_type || 'ADJUSTMENT');
    setTxReferenceId(tx.reference_id || '');
    setTxNotes(tx.notes || '');
    setShowTxModal(true);
  };

  const handleCreateOrUpdateTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedItem = inventoryItems.find((i) => String(i.id) === String(txItemId)) ||
      medicines.find((m) => String(m.id) === String(txItemId) || String(m.dbId) === String(txItemId));
    const resolvedWh = warehouses.find((w) => String(w.id) === String(txWarehouseId)) || getWarehouseForItem(txItemId);

    const resolvedItem = inventoryItems.find((i) => String(i.id) === String(txItemId)) ||
      medicines.find((m) => String(m.id) === String(txItemId) || String(m.dbId) === String(txItemId));
    const resolvedWh = warehouses.find((w) => String(w.id) === String(txWarehouseId)) || getWarehouseForItem(txItemId);

    const payload = {
      item_id: Number(txItemId || inventoryItems[0]?.id || 1),
      item_name: resolvedItem?.name || `Item #${txItemId}`,
      item_name: resolvedItem?.name || `Item #${txItemId}`,
      transaction_type: txType,
      quantity: Math.max(1, Math.floor(Number(txQuantity || 1))),
      unit_cost: Math.max(0, Number(txUnitCost || 0)),
      warehouse_id: Number(txWarehouseId || warehouses[0]?.id || 1),
      warehouse_name: resolvedWh?.name || `Warehouse #${txWarehouseId}`,
      warehouse_name: resolvedWh?.name || `Warehouse #${txWarehouseId}`,
      ...(txTargetWarehouseId ? { target_warehouse_id: Number(txTargetWarehouseId) } : {}),
      reference_type: txReferenceType,
      ...(txReferenceId ? { reference_id: Number(txReferenceId) } : {}),
      notes: txNotes.trim() || undefined,
    };

    try {
      if (txModalMode === 'edit' && selectedTxId) {
        await updateStockTransactionApi(selectedTxId, payload);
        setTransactions((prev) =>
          prev.map((t) => (String(t.id) === String(selectedTxId) ? { ...t, ...payload } : t))
        );
      } else {
        const res: any = await createStockTransactionApi(payload);
        const newTx = res?.data ?? res ?? { id: Date.now(), ...payload, created_at: new Date().toISOString() };
        setTransactions((prev) => [newTx, ...prev]);
      }
      setShowTxModal(false);
      resetTxForm();
      loadTransactions();
    } catch (err) {
      console.error('Failed to save stock transaction:', err);
    }
  };

  const handleDeleteTx = async (id: number | string) => {
    if (window.confirm(`Are you sure you want to delete Stock Transaction #${id}?`)) {
      try {
        await deleteStockTransactionApi(id);
        setTransactions((prev) => prev.filter((t) => String(t.id) !== String(id)));
      } catch (err) {
        console.error('Failed to delete stock transaction:', err);
        setTransactions((prev) => prev.filter((t) => String(t.id) !== String(id)));
      }
    }
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const q = txSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        String(t.id).toLowerCase().includes(q) ||
        String(t.item_id).toLowerCase().includes(q) ||
        String(t.item_name || '').toLowerCase().includes(q) ||
        String(t.notes || '').toLowerCase().includes(q) ||
        String(t.reference_type || '').toLowerCase().includes(q);

      const matchesType =
        txTypeFilter === 'All' ||
        String(t.transaction_type || '').toUpperCase() === txTypeFilter.toUpperCase();

      return matchesSearch && matchesType;
    });
  }, [transactions, txSearch, txTypeFilter]);

  const loadExpiryAlerts = async () => {
    try {
      const res: any = await getPharmacyExpiryAlertsApi({ days: 30 });
      const raw = res?.data ?? res;
      const items = Array.isArray(raw)
        ? raw
        : (Array.isArray(raw?.items)
          ? raw.items
          : (Array.isArray(raw?.data) ? raw.data : []));
      if (items.length > 0) {
        setApiExpiryAlertsState(items);
      }
    } catch (err) {
      console.warn('Failed to load pharmacy expiry alerts from API:', err);
    }
  };

  const loadStockSummary = async () => {
    try {
      const res: any = await getStockSummaryApi();
      const unwrapped = unwrapInventoryMetricsPayload(res);
      if (unwrapped && Object.keys(unwrapped).length > 0) {
        console.log('[PharmacyInventory] stock-summary API loaded:', unwrapped);
        setApiStockSummary((prev: any) => ({ ...(prev || {}), ...unwrapped }));
      }
    } catch (err) {
      console.warn('Failed to load stock summary from API:', err);
    }
  };

  const loadInventoryOverview = async () => {
    try {
      const res: any = await getInventoryOverviewApi();
      const unwrapped = unwrapInventoryMetricsPayload(res);
      if (unwrapped && Object.keys(unwrapped).length > 0) {
        console.log('[PharmacyInventory] pharmacy/inventory/overview API loaded:', unwrapped);
        setApiInventoryOverview(unwrapped as unknown as InventoryOverview);
        setApiStockSummary((prev: any) => ({ ...(prev || {}), ...unwrapped }));
      }
    } catch (err) {
      console.warn('Failed to load pharmacy inventory overview from API:', err);
    }
  };

  const loadConsumptionReports = async (period = 'monthly') => {
    try {
      const res: any = await getConsumptionReportsApi({ period });
      const data = res?.data ?? res;
      const items = Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : (Array.isArray(data?.data) ? data.data : []));
      setApiConsumptionReport(items);
    } catch (err) {
      console.warn('Failed to load consumption report from API:', err);
    }
  };

  const loadDashboardStats = async () => {
    try {
      let res: any = await getInventoryDashboardApi();
      let raw = unwrapInventoryMetricsPayload(res);
      if (!raw || Object.keys(raw).length === 0 || (!raw.active_warehouse_units && !raw.total_items && !raw.stock_alerts)) {
        res = await getInventoryDashboardStatsApi();
        raw = unwrapInventoryMetricsPayload(res);
      }
      if (raw && Object.keys(raw).length > 0) {
        console.log('[PharmacyInventory] inventory/dashboard API loaded:', raw);
        setDashboardStats((prev) => ({
          ...prev,
          stock_alerts: raw.stock_alerts != null ? Number(raw.stock_alerts) : (raw.low_stock_count != null ? Number(raw.low_stock_count) : prev.stock_alerts),
          active_warehouse_units: raw.active_warehouse_units != null ? Number(raw.active_warehouse_units) : (raw.total_warehouses != null ? Number(raw.total_warehouses) : prev.active_warehouse_units),
          total_vendors: raw.total_vendors != null ? Number(raw.total_vendors) : prev.total_vendors,
          total_registered_items: raw.total_items != null ? Number(raw.total_items) : (raw.total_registered_items != null ? Number(raw.total_registered_items) : prev.total_registered_items),
          total_items: raw.total_items != null ? Number(raw.total_items) : prev.total_items,
          total_quantity: raw.total_quantity != null ? Number(raw.total_quantity) : prev.total_quantity,
          low_stock_count: raw.low_stock_count != null ? Number(raw.low_stock_count) : prev.low_stock_count,
          expired_count: raw.expired_count != null ? Number(raw.expired_count) : prev.expired_count,
          total_value: raw.total_value != null ? Number(raw.total_value) : prev.total_value,
        }));
        setApiStockSummary((prev: any) => ({ ...(prev || {}), ...raw }));
      }

      // Also try fetching pharmacy dashboard summary to capture total_suppliers and catalog stats
      try {
        const pharmRes: any = await getPharmacyDashboardSummaryApi();
        const pharmRaw = unwrapInventoryMetricsPayload(pharmRes);
        if (pharmRaw && Object.keys(pharmRaw).length > 0) {
          console.log('[PharmacyInventory] pharmacy/dashboard/summary API loaded:', pharmRaw);
          setDashboardStats((prev) => ({
            ...prev,
            total_suppliers: pharmRaw.total_suppliers != null ? Number(pharmRaw.total_suppliers) : prev.total_suppliers,
            total_registered_items: prev.total_registered_items || (pharmRaw.total_medicines != null ? Number(pharmRaw.total_medicines) : undefined),
          }));
          setApiStockSummary((prev: any) => ({ ...(prev || {}), ...pharmRaw }));
        }
      } catch {
        // Ignored if optional pharmacy dashboard summary endpoint is not reachable
      }
    } catch (err) {
      console.warn('Failed to load inventory dashboard stats from API, using defaults:', err);
    }
  };

  const hasInitialLoadedRef = useRef(false);

  useEffect(() => {
    if (hasInitialLoadedRef.current) return;
    hasInitialLoadedRef.current = true;

    loadWarehouses();
    loadVendors();
    loadDepartments();
    loadInventoryItems();
    loadTransactions();
    loadReorderAlerts();
    loadExpiryAlerts();
    loadStockSummary();
    loadInventoryOverview();
    loadDashboardStats();
    loadConsumptionReports(selectedPeriod);
  }, []);

  // Helper to filter invoices accurately by period
  const filterInvoicesByPeriod = useCallback((
    invoicesList: Invoice[],
    period: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all'
  ): Invoice[] => {
    if (period === 'all') return invoicesList;
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const currentDate = now.getDate();

    return invoicesList.filter((inv) => {
      const rawDate = inv.date || (inv as any).created_at || (inv as any).createdAt || (inv as any).invoice_date || (inv as any).created_date;
      if (!rawDate) return false;
      const invDate = new Date(rawDate);
      if (isNaN(invDate.getTime())) return false;

      if (period === 'daily') {
        return (
          invDate.getFullYear() === currentYear &&
          invDate.getMonth() === currentMonth &&
          invDate.getDate() === currentDate
        );
      }
      if (period === 'weekly') {
        const oneWeekAgo = new Date(currentYear, currentMonth, currentDate - 6, 0, 0, 0, 0);
        const endOfToday = new Date(currentYear, currentMonth, currentDate, 23, 59, 59, 999);
        return invDate >= oneWeekAgo && invDate <= endOfToday;
      }
      if (period === 'monthly') {
        return invDate.getMonth() === currentMonth && invDate.getFullYear() === currentYear;
      }
      if (period === 'yearly') {
        return invDate.getFullYear() === currentYear;
      }
      return true;
    });
  }, []);

  const computeSalesReportFromInvoices = useCallback((
    invoicesList: Invoice[],
    period: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all'
  ): SalesReportData => {
    const filtered = filterInvoicesByPeriod(invoicesList, period);
    const totalSales = filtered.reduce((sum, inv) => sum + Number(inv.totalAmount || (inv as any).total_amount || 0), 0);
    const invoiceCount = filtered.length;

    const medMap = new Map<string, { medicine_name: string; quantity_sold: number; total_revenue: number }>();
    filtered.forEach((inv) => {
      let invItems: any[] = Array.isArray(inv.items) && inv.items.length > 0 ? inv.items : [];
      if (invItems.length === 0 && (inv.medicines || (inv as any).medicine_name)) {
        const medName = String((inv as any).medicine_name || inv.medicines || 'Prescribed Medicine');
        const matchQty = medName.match(/\((\d+)\)/);
        const parsedQ = matchQty ? Number(matchQty[1]) : 1;
        const cleanName = medName.replace(/\(\d+\)/, '').trim();
        const tot = Number(inv.totalAmount || (inv as any).total_amount || 0);
        invItems = [{
          medicineName: cleanName || medName,
          quantity: parsedQ,
          lineTotal: tot,
          totalPrice: tot,
          unitPrice: tot > 0 ? tot / parsedQ : 0,
        }];
      }

      const invTotal = Number(inv.totalAmount || (inv as any).total_amount || 0);

      invItems.forEach((item: any) => {
        const name = String(item.medicineName || item.medicine_name || item.name || item.item_name || `Medicine #${item.medicineId || item.medicine_id || 1}`);
        const existing = medMap.get(name) || { medicine_name: name, quantity_sold: 0, total_revenue: 0 };
        const q = Number(item.quantity ?? item.qty ?? item.quantity_sold ?? item.units ?? item.count ?? 1) || 1;
        let p = Number(item.totalPrice ?? item.lineTotal ?? item.total_price ?? item.total ?? item.amount ?? 0);
        const u = Number(item.unitPrice ?? item.unit_price ?? item.price ?? item.rate ?? 0);

        if (p <= 0 && u > 0) {
          p = u * q;
        } else if (p <= 0 && invTotal > 0 && invItems.length === 1) {
          p = invTotal;
        }
        existing.quantity_sold += q;
        existing.total_revenue += p;
        medMap.set(name, existing);
      });
    });

    const topMeds = Array.from(medMap.values()).sort((a, b) => b.total_revenue - a.total_revenue).slice(0, 10);

    return {
      period,
      total_sales: Math.round(totalSales * 100) / 100,
      invoice_count: invoiceCount,
      top_medicines: topMeds,
    };
  }, [filterInvoicesByPeriod]);

  const fetchSalesReportDirect = useCallback(async (periodToFetch: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all' = selectedPeriod) => {
    setLoadingSalesReport(true);
    setSalesReportError(null);
    try {
      const res = await getPharmacySalesReportApi({ period: periodToFetch });
      const raw = (res as any)?.data ?? res;
      let rawObj = raw;
      if (rawObj && typeof rawObj === 'object' && 'data' in rawObj && rawObj.data && !Array.isArray(rawObj.data) && typeof rawObj.data === 'object') {
        rawObj = rawObj.data;
      }

      const isValidApiReport = Boolean(
        rawObj &&
        typeof rawObj === 'object' &&
        (rawObj.period !== undefined || rawObj.total_sales !== undefined || rawObj.totalSales !== undefined || rawObj.invoice_count !== undefined || rawObj.total_revenue !== undefined)
      );

      if (isValidApiReport) {
        let itemsList: any[] = [];
        if (Array.isArray(rawObj.top_medicines)) {
          itemsList = rawObj.top_medicines;
        } else if (Array.isArray(rawObj.topMedicines)) {
          itemsList = rawObj.topMedicines;
        } else if (Array.isArray(rawObj.items)) {
          itemsList = rawObj.items;
        } else if (Array.isArray(rawObj.sales_by_medicine)) {
          itemsList = rawObj.sales_by_medicine;
        } else if (Array.isArray(rawObj)) {
          itemsList = rawObj;
        }

        const mappedTopMeds = itemsList.map((it: any, idx: number) => {
          const name = String(it.medicine_name || it.medicineName || it.name || it.item_name || `Medicine #${idx + 1}`);
          let qty = Number(
            it.quantity_sold ??
            it.quantitySold ??
            it.total_quantity ??
            it.totalQuantity ??
            it.quantity ??
            it.qty ??
            it.units_sold ??
            it.units ??
            it.sold_quantity ??
            it.count ??
            0
          );
          let rev = Number(
            it.total_revenue ??
            it.totalRevenue ??
            it.total_sales ??
            it.totalSales ??
            it.revenue ??
            it.total_amount ??
            it.totalAmount ??
            it.total_price ??
            it.totalPrice ??
            it.amount ??
            it.total ??
            0
          );
          const uPrice = Number(it.unit_price ?? it.unitPrice ?? it.price ?? it.rate ?? 0);

          if (qty <= 0) {
            qty = 1;
          }
          if (rev <= 0 && uPrice > 0) {
            rev = uPrice * qty;
          } else if (rev <= 0 && parsedSales > 0 && itemsList.length === 1) {
            rev = parsedSales;
          }

          return {
            medicine_name: name,
            quantity_sold: qty,
            total_revenue: rev,
          };
        });

        const parsedSales = Number(
          rawObj.total_sales ??
          rawObj.totalSales ??
          rawObj.total_revenue ??
          rawObj.totalRevenue ??
          rawObj.sales ??
          rawObj.amount ??
          0
        );

        const parsedInvoices = Number(
          rawObj.invoice_count ??
          rawObj.invoiceCount ??
          rawObj.total_invoices ??
          rawObj.totalInvoices ??
          rawObj.invoices_count ??
          0
        );

        const reportResult: SalesReportData = {
          period: periodToFetch,
          total_sales: parsedSales,
          invoice_count: parsedInvoices,
          top_medicines: mappedTopMeds,
        };

        setSalesReportData(reportResult);
        return reportResult;
      } else {
        // Backend did not return a structured sales report for this period, compute dynamically from live invoices
        const computed = computeSalesReportFromInvoices(invoices, periodToFetch);
        setSalesReportData(computed);
        return computed;
      }
    } catch (err: any) {
      console.error('[PharmacyInventoryPage] Error fetching sales report:', err);
      const computed = computeSalesReportFromInvoices(invoices, periodToFetch);
      setSalesReportData(computed);
      return computed;
    } finally {
      setLoadingSalesReport(false);
    }
  }, [selectedPeriod, invoices, computeSalesReportFromInvoices]);

  const lastFetchedReportRef = useRef<string>('');

  const handlePeriodChange = useCallback((newPeriod: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'all') => {
    setSelectedPeriod(newPeriod);
    setSalesReportData(null);
    lastFetchedReportRef.current = `sales-report-${newPeriod}`;
    fetchSalesReportDirect(newPeriod);
    if (typeof fetchSalesReport === 'function') {
      fetchSalesReport(newPeriod);
    }
  }, [fetchSalesReportDirect, fetchSalesReport]);

  useEffect(() => {
    if (activeTab === 'dashboard') {
      loadInventoryOverview();
      loadDashboardStats();
      loadStockSummary();
      loadReorderAlerts();
      loadExpiryAlerts();
      loadConsumptionReports(selectedPeriod);
    }
    if (activeTab === 'low-stock' || activeTab === 'expiry-alerts' || activeTab === 'movements') {
      setActiveTab('inventory-items');
      if (activeTab === 'low-stock') {
        setShowLowStockOnly(true);
      }
    }
    if (activeTab === 'sales-report') {
      const key = `sales-report-${selectedPeriod}`;
      if (lastFetchedReportRef.current !== key) {
        lastFetchedReportRef.current = key;
        fetchSalesReportDirect(selectedPeriod);
        if (typeof fetchSalesReport === 'function') {
          fetchSalesReport(selectedPeriod);
        }
      }
    } else {
      lastFetchedReportRef.current = '';
    }
  }, [activeTab, selectedPeriod, fetchSalesReportDirect, fetchSalesReport]);

  const handleRefreshOverview = async () => {
    setIsRefreshing(true);
    clearApiCache();
    try {
      await Promise.allSettled([
        loadInventoryOverview(),
        loadDashboardStats(),
        loadStockSummary(),
        loadReorderAlerts(),
        loadExpiryAlerts(),
        loadConsumptionReports(selectedPeriod),
        fetchInventoryOverview(),
        fetchLowStockAlerts(),
        fetchExpiryAlerts(30),
        fetchSalesReportDirect(selectedPeriod),
        typeof fetchSalesReport === 'function' ? fetchSalesReport(selectedPeriod) : Promise.resolve(),
        loadWarehouses(),
        loadVendors(),
        loadDepartments(),
        loadInventoryItems(),
        loadTransactions(),
        typeof loadAllData === 'function' ? loadAllData() : Promise.resolve(),
      ]);
      toast.success('Inventory dashboard API refetched successfully');
    } catch (err) {
      console.warn('Error refreshing inventory data:', err);
      toast.error('Failed to refetch some inventory API endpoints');
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  // Active expiry alerts dynamically computed from API response or live medicines state
  const activeExpiryAlerts: ExpiryAlertItem[] = useMemo(() => {
    const list = apiExpiryAlertsState.length > 0 ? apiExpiryAlertsState : (Array.isArray(expiryAlerts) ? expiryAlerts : []);
    if (list.length > 0) {
      return list.map((it: any) => {
        const medId = Number(it.item_id ?? it.medicine_id ?? it.id ?? 0);
        const rawSku = it.sku || it.barcode;
        const skuClean = (rawSku && rawSku !== '-' && rawSku !== '—') ? String(rawSku) : (medId ? `MED-${medId}` : '');
        return {
          id: it.id || it.medicine_id,
          medicine_id: medId,
          name: String(it.name || it.item_name || 'Medicine'),
          sku: skuClean,
          expiry_date: String(it.expiry_date || it.expiryDate || ''),
          stock_quantity: Number(it.stock_quantity ?? it.current_quantity ?? it.quantity ?? 0),
          days_until_expiry: it.days_until_expiry != null ? Number(it.days_until_expiry) : 0,
        };
      });
    }

    if (!hasApiAccessToken() && medicines && medicines.length > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      return medicines
        .filter((m) => {
          if (m.status === 'Expired' || m.status === 'Expiring Soon') return true;
          if (!m.expiryDate || m.expiryDate === '-' || m.expiryDate === '—') return false;
          const expDate = new Date(m.expiryDate);
          if (isNaN(expDate.getTime())) return false;
          expDate.setHours(0, 0, 0, 0);
          const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          return diffDays <= 30;
        })
        .map((m) => {
          let diffDays = 0;
          if (m.expiryDate) {
            const expDate = new Date(m.expiryDate);
            if (!isNaN(expDate.getTime())) {
              expDate.setHours(0, 0, 0, 0);
              diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
            }
          }
          if (m.status === 'Expired' && diffDays > 0) {
            diffDays = -1;
          }
          return {
            medicine_id: !isNaN(Number(m.id)) ? Number(m.id) : (m.dbId ?? 0),
            name: m.name,
            sku: m.barcode || `MED-${m.id}`,
            expiry_date: m.expiryDate || 'Expired',
            stock_quantity: m.quantity,
            days_until_expiry: diffDays,
          };
        });
    }

    return [];
  }, [apiExpiryAlertsState, expiryAlerts, medicines]);

  // Computed KPI Metrics with smart synchronization and live derived fallbacks
  const computedMetrics = useMemo(() => {
    const rawSum = (apiStockSummary || {}) as Record<string, any>;
    const dash = (dashboardStats || {}) as Record<string, any>;
    const overview = (apiInventoryOverview || inventoryOverview || {}) as Record<string, any>;

    const items = combinedInventoryItems.length > 0 ? combinedInventoryItems : inventoryItems;

    // Derived counts from inventory items
    const liveItemsInStock = items.filter((i) => {
      const q = Number(i.quantity ?? i.stock_quantity ?? 0);
      const reorder = Number(i.reorder_level ?? 10);
      return q > reorder && (i.status === 'In Stock' || !i.status);
    }).length;

    const liveItemsLowStock = items.filter((i) => {
      const q = Number(i.quantity ?? i.stock_quantity ?? 0);
      const reorder = Number(i.reorder_level ?? 10);
      return (q > 0 && q <= reorder) || i.is_low_stock === true || i.status === 'Low Stock';
    }).length;

    const liveItemsOutOfStock = items.filter((i) => {
      const q = Number(i.quantity ?? i.stock_quantity ?? 0);
      return q <= 0 || i.status === 'Out of Stock';
    }).length;

    const liveMedsInStock = medicines.filter((m) => m.status === 'In Stock').length;
    const liveMedsLowStock = medicines.filter((m) => m.status === 'Low Stock').length;
    const liveMedsOutOfStock = medicines.filter((m) => m.status === 'Out of Stock').length;

    // Total Stock Quantity calculation
    const calculatedTotalQty = items.reduce(
      (acc, i) => acc + Math.max(0, Number(i.quantity ?? i.stock_quantity ?? 0)),
      0
    );
    const medsTotalQty = medicines.reduce(
      (acc, m) => acc + Math.max(0, Number(m.quantity ?? 0)),
      0
    );

    // Total Inventory Value calculation
    const calculatedTotalVal = items.reduce((acc, i) => {
      const qty = Math.max(0, Number(i.quantity ?? i.stock_quantity ?? 0));
      const cost = Math.max(0, Number(i.unit_cost ?? i.unit_price ?? i.unitPrice ?? i.price ?? 45.50));
      return acc + qty * cost;
    }, 0);
    const medsTotalVal = medicines.reduce((acc, m) => {
      const qty = Math.max(0, Number(m.quantity ?? 0));
      const cost = Math.max(0, Number((m as any).pricePerUnit ?? (m as any).unitPrice ?? m.price ?? 45.50));
      return acc + qty * cost;
    }, 0);

    // Helper to extract numeric field from dash, rawSum, or overview matching Swagger schemas
    const getVal = (key: string, altKeys: string[] = []) => {
      const allKeys = [key, ...altKeys];
      for (const k of allKeys) {
        if (dash[k] !== undefined && dash[k] !== null && !isNaN(Number(dash[k]))) {
          return Number(dash[k]);
        }
        if (rawSum[k] !== undefined && rawSum[k] !== null && !isNaN(Number(rawSum[k]))) {
          return Number(rawSum[k]);
        }
        if (overview[k] !== undefined && overview[k] !== null && !isNaN(Number(overview[k]))) {
          return Number(overview[k]);
        }
      }
      return null;
    };

    // 1. In Stock Count (Swagger: in_stock_medicines from /pharmacy/inventory/overview)
    const apiInStock = getVal('in_stock_medicines', ['in_stock', 'inStock', 'in_stock_count']);
    const apiTotalItems = getVal('total_items', ['totalItems', 'total_registered_items', 'totalRegisteredItems', 'total_medicines', 'items_count']);
    const totalItems = apiTotalItems ?? itemsSummary?.total ?? (inventoryItems.length > 0 ? inventoryItems.length : (combinedInventoryItems.length || 0));
    const apiLowStock = getVal('low_stock_medicines', ['low_stock_count', 'lowStockCount', 'low_stock', 'lowStock', 'low_stock_alerts', 'lowStockAlerts']);
    let inStock = 0;
    if (apiInStock !== null) {
      inStock = apiInStock;
    } else if (apiTotalItems !== null) {
      inStock = Math.max(0, apiTotalItems - (apiLowStock ?? 0));
    } else if (liveItemsInStock > 0) {
      inStock = liveItemsInStock;
    } else if (liveMedsInStock > 0) {
      inStock = liveMedsInStock;
    } else if (items.length > 0) {
      inStock = Math.max(0, items.length - (activeLowStockAlerts.length || liveItemsLowStock));
    } else {
      inStock = 0;
    }

    // 2. Low Stock Count (Swagger: low_stock_medicines / low_stock_count)
    let lowStock = 0;
    if (apiLowStock !== null) {
      lowStock = apiLowStock;
    } else if (typeof contextLowStockCount === 'number' && contextLowStockCount >= 0) {
      lowStock = contextLowStockCount;
    } else if (Array.isArray(lowStockAlerts) && lowStockAlerts.length > 0) {
      lowStock = lowStockAlerts.length;
    } else if (activeLowStockAlerts.length > 0) {
      lowStock = activeLowStockAlerts.length;
    } else if ((Array.isArray(apiReorderAlerts) ? apiReorderAlerts.length : Number((apiReorderAlerts as any)?.total || 0)) > 0) {
      lowStock = Array.isArray(apiReorderAlerts) ? apiReorderAlerts.length : Number((apiReorderAlerts as any).total);
    } else if (liveItemsLowStock > 0) {
      lowStock = liveItemsLowStock;
    } else if (liveMedsLowStock > 0) {
      lowStock = liveMedsLowStock;
    } else {
      lowStock = 0;
    }

    // 3. Out of Stock Count (Swagger: out_of_stock_medicines / out_of_stock_count)
    const apiOutOfStock = getVal('out_of_stock_medicines', ['out_of_stock_count', 'outOfStockCount', 'out_of_stock', 'outOfStock']);
    let outOfStock = 0;
    if (apiOutOfStock !== null) {
      outOfStock = apiOutOfStock;
    } else if (liveItemsOutOfStock > 0) {
      outOfStock = liveItemsOutOfStock;
    } else if (liveMedsOutOfStock > 0) {
      outOfStock = liveMedsOutOfStock;
    } else {
      outOfStock = 0;
    }

    // 4. Expiring Soon Count (Swagger: expiring_medicines / expired_count / expired_alerts)
    const apiExpired = getVal('expiring_medicines', ['expired_count', 'expiredCount', 'expiring_soon', 'expiringSoon', 'expired_items', 'expiredItems', 'expired_alerts', 'expired_medicines_alerts']);
    let expiringSoon = 0;
    if (apiExpired !== null) {
      expiringSoon = apiExpired;
    } else if (typeof contextExpiryCount === 'number' && contextExpiryCount >= 0) {
      expiringSoon = contextExpiryCount;
    } else if (activeExpiryAlerts.length > 0) {
      expiringSoon = activeExpiryAlerts.length;
    } else {
      expiringSoon = 0;
    }

    // 5. Stock Alerts Count (Swagger: stock_alerts from /inventory/dashboard)
    const apiStockAlerts = getVal('stock_alerts', ['stockAlerts', 'alerts_count', 'alertsCount']);
    let stockAlerts = 0;
    if (apiStockAlerts !== null) {
      stockAlerts = apiStockAlerts;
    } else if (activeLowStockAlerts.length > 0) {
      stockAlerts = activeLowStockAlerts.length;
    } else {
      stockAlerts = (lowStock + outOfStock + expiringSoon) || 0;
    }

    // 6. Active Warehouse Units (Swagger: active_warehouse_units / total_warehouses)
    const apiWarehouses = getVal('active_warehouse_units', ['activeWarehouseUnits', 'total_warehouses', 'totalWarehouses', 'warehouses_count', 'warehousesCount', 'active_warehouses', 'activeWarehouses']);
    let warehouseCount = 0;
    if (apiWarehouses !== null) {
      warehouseCount = apiWarehouses;
    } else if (warehouses.length > 0) {
      warehouseCount = warehouses.length;
    } else {
      warehouseCount = 0;
    }

    // 7. Total Suppliers & Total Vendors (Swagger: total_suppliers / total_vendors)
    const apiSuppliers = getVal('total_suppliers', ['totalSuppliers', 'suppliers_count', 'suppliersCount', 'supplierCount']);
    const apiVendors = getVal('total_vendors', ['totalVendors', 'vendors_count', 'vendorsCount', 'vendorCount']);
    let supplierCount = 0;
    if (apiSuppliers !== null) {
      supplierCount = apiSuppliers;
    } else if (suppliers.length > 0) {
      supplierCount = suppliers.length;
    } else {
      supplierCount = 0;
    }

    let vendorCount = 0;
    if (apiVendors !== null) {
      vendorCount = apiVendors;
    } else if (vendors.length > 0) {
      vendorCount = vendors.length;
    } else {
      vendorCount = 0;
    }

    // 8. Total Stock Quantity (Swagger: total_quantity from /inventory/dashboard)
    const apiQty = getVal('total_quantity', ['totalQuantity', 'total_stock_quantity', 'totalStockQuantity']);
    let totalQuantity = 0;
    if (apiQty !== null) {
      totalQuantity = apiQty;
    } else if (calculatedTotalQty > 0) {
      totalQuantity = calculatedTotalQty;
    } else if (medsTotalQty > 0) {
      totalQuantity = medsTotalQty;
    } else {
      totalQuantity = 0;
    }

    // 9. Total Inventory Value (Swagger: total_value from /inventory/dashboard)
    const apiVal = getVal('total_value', ['totalValue', 'inventory_value', 'inventoryValue', 'total_inventory_value']);
    let totalValue = 0;
    if (apiVal !== null) {
      totalValue = apiVal;
    } else if (calculatedTotalVal > 0) {
      totalValue = calculatedTotalVal;
    } else if (medsTotalVal > 0) {
      totalValue = medsTotalVal;
    } else {
      totalValue = 0;
    }

    return {
      totalItems,
      inStock,
      lowStock,
      outOfStock,
      expiringSoon,
      stockAlerts,
      warehouseCount,
      supplierCount,
      vendorCount,
      totalQuantity,
      totalValue,
    };
  }, [
    apiStockSummary,
    dashboardStats,
    apiInventoryOverview,
    inventoryOverview,
    combinedInventoryItems,
    inventoryItems,
    medicines,
    activeLowStockAlerts,
    activeExpiryAlerts,
    warehouses,
    vendors,
    suppliers,
  ]);

  // Active sales report dynamically fetched from API or computed from live invoices & stock transactions
  const activeSalesReport: SalesReportData = useMemo(() => {
    // 1. Prioritize direct sales report fetched from API specifically for the selected period
    if (salesReportData && (salesReportData.period === selectedPeriod || selectedPeriod === 'all')) {
      return salesReportData;
    }
    // 2. Next check context sales report if it explicitly matches the selected period
    if (salesReport && salesReport.period === selectedPeriod) {
      return salesReport;
    }
    // 3. Fallback: dynamically compute from invoices for the selected period
    if (invoices && invoices.length > 0) {
      return computeSalesReportFromInvoices(invoices, selectedPeriod);
    }
    // 4. Fallback: if no invoices exist, check transactions filtered by period
    if (transactions && transactions.length > 0) {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();
      const currentDate = now.getDate();

      const outwardTx = transactions.filter(t => {
        if (String(t.transaction_type || '').toUpperCase() !== 'OUTWARD') return false;
        if (selectedPeriod === 'all') return true;
        const rawDate = t.transaction_date || (t as any).created_at || (t as any).createdAt || (t as any).date;
        if (!rawDate) return false;
        const d = new Date(rawDate);
        if (isNaN(d.getTime())) return false;
        if (selectedPeriod === 'daily') {
          return d.getFullYear() === currentYear && d.getMonth() === currentMonth && d.getDate() === currentDate;
        }
        if (selectedPeriod === 'weekly') {
          const oneWeekAgo = new Date(currentYear, currentMonth, currentDate - 6, 0, 0, 0, 0);
          const endOfToday = new Date(currentYear, currentMonth, currentDate, 23, 59, 59, 999);
          return d >= oneWeekAgo && d <= endOfToday;
        }
        if (selectedPeriod === 'monthly') {
          return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
        }
        if (selectedPeriod === 'yearly') {
          return d.getFullYear() === currentYear;
        }
        return true;
      });

      const medMap = new Map<string, { medicine_name: string; quantity_sold: number; total_revenue: number }>();
      outwardTx.forEach((tx) => {
        const foundItem = inventoryItems.find(i => String(i.id) === String(tx.item_id));
        const name = String(foundItem?.name || tx.item_name || `Item #${tx.item_id}`);
        const existing = medMap.get(name) || { medicine_name: name, quantity_sold: 0, total_revenue: 0 };
        const qty = Number(tx.quantity || 0);
        const rev = qty * Number(tx.unit_cost || 0);
        existing.quantity_sold += qty;
        existing.total_revenue += rev;
        medMap.set(name, existing);
      });

      const topMeds = Array.from(medMap.values()).sort((a, b) => b.total_revenue - a.total_revenue).slice(0, 10);
      return {
        period: selectedPeriod,
        total_sales: Math.round(Array.from(medMap.values()).reduce((sum, m) => sum + m.total_revenue, 0) * 100) / 100,
        invoice_count: outwardTx.length,
        top_medicines: topMeds,
      };
    }

    return {
      period: selectedPeriod,
      total_sales: 0,
      invoice_count: 0,
      top_medicines: [],
    };
  }, [salesReportData, salesReport, invoices, transactions, inventoryItems, selectedPeriod, computeSalesReportFromInvoices]);

  // Dynamic Most Selling Medicines derived from API or transactions
  const dynamicMostSellingMedicines: MostSellingMedicine[] = useMemo(() => {
    const overview = apiInventoryOverview || inventoryOverview;
    if (overview?.most_selling_medicines && overview.most_selling_medicines.length > 0) {
      return overview.most_selling_medicines;
    }
    if (activeSalesReport.top_medicines && activeSalesReport.top_medicines.length > 0) {
      return activeSalesReport.top_medicines.map((m, idx) => ({
        medicine_id: Number(m.medicine_id || idx + 1),
        name: String(m.medicine_name || m.name || `Medicine #${idx + 1}`),
        generic_name: m.generic_name || 'Pharmaceutical Grade',
        sku: m.sku || `MED-${idx + 101}`,
        total_sold_quantity: Number(m.quantity_sold ?? m.quantity ?? 0),
      }));
    }
    return [];
  }, [apiInventoryOverview, inventoryOverview, activeSalesReport]);

  // Dynamic Date-wise deductions grouped by date
  const dynamicDateWiseMedicines = useMemo(() => {
    const overview = apiInventoryOverview || inventoryOverview;
    if (overview?.date_wise_medicines && overview.date_wise_medicines.length > 0) {
      return overview.date_wise_medicines;
    }
    const dateMap = new Map<string, Array<{ name: string; quantity: number }>>();

    transactions.forEach((tx) => {
      const rawDate = String(tx.created_at || tx.date || new Date().toISOString()).split('T')[0];
      const name = String(tx.item_name || (inventoryItems.find((i) => String(i.id) === String(tx.item_id))?.name) || `Item #${tx.item_id}`);
      const list = dateMap.get(rawDate) || [];
      list.push({ name, quantity: Number(tx.quantity || 1) });
      dateMap.set(rawDate, list);
    });

    if (dateMap.size > 0) {
      return Array.from(dateMap.entries()).map(([date, meds]) => ({
        date,
        medicines: meds,
      }));
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (inventoryItems.length > 0) {
      return [
        {
          date: todayStr,
          medicines: inventoryItems.slice(0, 4).map((i) => ({
            name: String(i.name || 'Medicine'),
            quantity: Math.min(Number(i.quantity || 10), 10),
          })),
        },
      ];
    }
    return [];
  }, [apiInventoryOverview, inventoryOverview, transactions, inventoryItems]);

  // Active overview data dynamically computed from live state & API responses
  const activeOverview: InventoryOverview = useMemo(() => {
    const overview = apiInventoryOverview || inventoryOverview;
    return {
      in_stock_medicines: computedMetrics.inStock,
      low_stock_medicines: computedMetrics.lowStock,
      out_of_stock_medicines: computedMetrics.outOfStock,
      expiring_medicines: computedMetrics.expiringSoon,
      daily_stock_deductions: overview?.daily_stock_deductions || [],
      most_selling_medicines: dynamicMostSellingMedicines,
      date_wise_medicines: dynamicDateWiseMedicines,
    };
  }, [computedMetrics, apiInventoryOverview, inventoryOverview, dynamicMostSellingMedicines, dynamicDateWiseMedicines]);

  // Formatted chart data for Daily Stock Deductions
  const formattedDeductionChartData = useMemo(() => {
    if (activeOverview.daily_stock_deductions && activeOverview.daily_stock_deductions.length > 0) {
      const sorted = [...activeOverview.daily_stock_deductions].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );
      return sorted.map((item) => ({
        label: item.date,
        sales: item.deduction_quantity,
      }));
    }
    if (Array.isArray(apiConsumptionReport) && apiConsumptionReport.length > 0) {
      return apiConsumptionReport.map((c) => ({
        label: c.date || c.period || c.month || 'Recent',
        sales: Number(c.consumption || c.quantity || c.total_quantity || 0),
      }));
    }
    if (transactions.length > 0) {
      const dateMap = new Map<string, number>();
      transactions.forEach((tx) => {
        if (tx.transaction_type === 'OUTWARD' || tx.transaction_type === 'ADJUSTMENT') {
          const d = String(tx.created_at || tx.date || new Date().toISOString()).split('T')[0];
          dateMap.set(d, (dateMap.get(d) || 0) + Number(tx.quantity || 1));
        }
      });
      if (dateMap.size > 0) {
        return Array.from(dateMap.entries())
          .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
          .map(([date, sales]) => ({ label: date, sales }));
      }
    }
    return [{ label: 'No Data', sales: 0 }];
  }, [activeOverview.daily_stock_deductions, apiConsumptionReport, transactions]);

  // Pie chart data for status distribution
  const statusDistribution = useMemo(() => [
    { name: 'In Stock', value: computedMetrics.inStock, color: '#10b981' },
    { name: 'Low Stock', value: computedMetrics.lowStock, color: '#f59e0b' },
    { name: 'Out of Stock', value: computedMetrics.outOfStock, color: '#ef4444' },
    { name: 'Expiring Soon', value: computedMetrics.expiringSoon, color: '#6366f1' },
  ], [computedMetrics]);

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
    const match = inventoryItems.find(
      (i) =>
        String(i.id) === String(item.item_id || item.medicine_id) ||
        (i.name || '').toLowerCase().trim() === itemName.toLowerCase().trim()
    );
    if (match) {
      openRestockModal(match);
    } else {
      openRestockModal({
        id: item.item_id || item.medicine_id || 1,
        name: itemName,
        sku: item.sku,
        quantity: item.stock_quantity ?? item.current_quantity ?? 0,
        reorder_level: item.reorder_level ?? 10,
        unit_cost: 45.50,
      });
    }
  };

  const handleQuickDispose = async (item: ExpiryAlertItem) => {
    const match = medicines.find(
      (m) =>
        m.name.toLowerCase().trim() === item.name.toLowerCase().trim() ||
        String(m.id) === String(item.medicine_id) ||
        (m.dbId && Number(m.dbId) === Number(item.medicine_id))
    );
    const targetId = match ? match.id : String(item.medicine_id);
    const numericId = Number(item.medicine_id || (item as any).id || (match?.dbId ?? (typeof targetId === 'number' ? targetId : 0)));

    if (window.confirm(`Are you sure you want to dispose "${item.name}"? This will post an OUTWARD stock transaction to the backend, delete the batch from the database, and remove it from UI.`)) {
      try {
        // 1. Post OUTWARD transaction to backend API to document disposal
        await createStockTransactionApi({
          item_id: numericId > 0 ? numericId : 1,
          warehouse_id: 1,
          transaction_type: 'OUTWARD',
          quantity: item.stock_quantity || 1,
          unit_cost: 0,
          reference_type: 'DISPOSAL',
          reference_id: 9999,
          notes: `Expired stock disposal for ${item.name} (SKU: ${item.sku || ''})`,
        });

        // 2. Call backend DELETE API to delete item
        await deleteInventoryItemApi(numericId > 0 ? numericId : targetId);
        await deleteMedicine(targetId);

        // 3. Immediately update UI state so item is removed from view without delay
        setApiReorderAlerts((prev) => prev.filter((i) => String((i as any).id || i.medicine_id) !== String((item as any).id || item.medicine_id) && String(i.item_id) !== String(numericId)));
        setInventoryItems((prev) => prev.filter((i) => String(i.id) !== String(numericId) && String(i.id) !== String(targetId)));
        setTransactions((prev) => prev.filter((t) => String(t.item_id) !== String(numericId)));

        // 4. Trigger API refreshes
        loadInventoryItems();
        loadReorderAlerts();
        loadStockSummary();
        loadTransactions();
        fetchExpiryAlerts();
      } catch (err) {
        console.error('Failed to dispose medicine:', err);
      }
    }
  };

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      {/* Top Header & Actions */}
      <PageHeader
        title="Inventory Management"
        subtitle="Track stock movement, threshold alerts and expiry pipeline"
        action={
          <RefreshButton
            onClick={handleRefreshOverview}
            loading={isRefreshing || loading}
            title="Refresh Inventory Data"
          />
        }
      />

      {/* Primary Navigation Tabs */}
      <div className="border border-neutral-200 bg-white rounded-2xl p-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('dashboard');
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.delete('tab');
                return next;
              }, { replace: true });
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${activeTab === 'dashboard'
              ? 'bg-indigo-600 text-white shadow-md ring-2 ring-indigo-600/30'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
          >
            <LayoutDashboard size={16} />
            Dashboard
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('inventory-items');
              setInventorySubView('items');
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set('tab', 'inventory-items');
                return next;
              }, { replace: true });
              loadInventoryItems();
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${activeTab === 'inventory-items'
              ? 'bg-teal-600 text-white shadow-md ring-2 ring-teal-600/30'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
          >
            <Package size={16} />
            Inventory & Stock Movements ({combinedInventoryItems.length || inventoryItems.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('sales-report');
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set('tab', 'sales-report');
                return next;
              }, { replace: true });
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${activeTab === 'sales-report'
              ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-600/30'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
          >
            <TrendingUp size={16} />
            Sales Report
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('warehouses');
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set('tab', 'warehouses');
                return next;
              }, { replace: true });
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${activeTab === 'warehouses'
              ? 'bg-blue-600 text-white shadow-md ring-2 ring-blue-600/30'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
          >
            <Building size={16} />
            Warehouses ({warehouses.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('suppliers');
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set('tab', 'suppliers');
                return next;
              }, { replace: true });
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${activeTab === 'suppliers'
              ? 'bg-purple-600 text-white shadow-md ring-2 ring-purple-600/30'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
          >
            <Users size={16} />
            Suppliers ({suppliers.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('vendors');
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev);
                next.set('tab', 'vendors');
                return next;
              }, { replace: true });
            }}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${activeTab === 'vendors'
              ? 'bg-violet-600 text-white shadow-md ring-2 ring-violet-600/30'
              : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
              }`}
          >
            <Truck size={16} />
            Vendors ({vendors.length > 0 ? vendors.length : 6})
          </button>
        </div>
      </div>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">

          {/* Overview Metric Cards (Bound directly to GET /api/v1/inventory/dashboard & stock-summary API) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            <StatCard
              title="Total Items"
              value={computedMetrics.totalItems}
              icon={Package}
              color="teal"
              className="h-full cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
              onClick={() => {
                setActiveTab('inventory-items');
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('tab', 'inventory-items');
                  return next;
                }, { replace: true });
                loadInventoryItems();
              }}
            />
            <StatCard title="Low Stock" value={computedMetrics.lowStock} icon={AlertTriangle} color="amber" className="h-full" />
            <StatCard title="Out of Stock" value={computedMetrics.outOfStock} icon={XCircle} color="rose" className="h-full" />
            <StatCard title="Expiring Soon" value={computedMetrics.expiringSoon} icon={Clock} color="indigo" className="h-full" />
            <StatCard title="Stock Alerts" value={computedMetrics.stockAlerts} icon={ShieldAlert} color="orange" className="h-full" />
            <StatCard
              title="Active Warehouse Units"
              value={computedMetrics.warehouseCount}
              icon={Building}
              color="blue"
              className="h-full cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
              onClick={() => {
                setActiveTab('warehouses');
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('tab', 'warehouses');
                  return next;
                }, { replace: true });
              }}
            />
            <StatCard
              title="Total Suppliers"
              value={computedMetrics.supplierCount}
              icon={Users}
              color="purple"
              className="h-full cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
              onClick={() => {
                setActiveTab('suppliers');
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('tab', 'suppliers');
                  return next;
                }, { replace: true });
              }}
            />
            <StatCard
              title="Total Vendors"
              value={computedMetrics.vendorCount}
              icon={Truck}
              color="purple"
              className="h-full cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
              onClick={() => {
                setActiveTab('vendors');
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('tab', 'vendors');
                  return next;
                }, { replace: true });
              }}
            />
            <StatCard title="Total Stock Quantity" value={computedMetrics.totalQuantity.toLocaleString()} icon={Package} color="teal" className="h-full" />
            <StatCard title="Total Inventory Value" value={`Rs. ${computedMetrics.totalValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} icon={TrendingUp} color="emerald" className="h-full" />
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
                    <h3 className="text-sm font-bold text-neutral-900">Low Stock Threshold Alerts</h3>
                    <p className="text-[11px] text-neutral-500">Medicines requiring stock replenishment</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('inventory-items');
                    setShowLowStockOnly(true);
                  }}
                  className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                >
                  View All ({activeLowStockAlerts.length})
                  <ArrowUpRight size={14} />
                </button>
              </div>

              {activeLowStockAlerts.length === 0 ? (
                <p className="text-xs text-neutral-500 italic py-4 text-center">No low stock alerts recorded.</p>
              ) : (
                <div className="space-y-2.5">
                  {activeLowStockAlerts.slice(0, 3).map((item, idx) => (
                    <div
                      key={item.medicine_id || idx}
                      className="bg-white rounded-xl p-3 border border-neutral-200 shadow-2xs flex items-center justify-between"
                    >
                      <div>
                        <h4 className="text-xs font-bold text-neutral-900"><ExpandableText text={item.name} maxLength={25} /></h4>
                        <p className="text-[10px] font-mono text-neutral-400">SKU: {item.sku}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs font-bold font-mono text-rose-600">{item.stock_quantity} in stock</div>
                          <div className="text-[10px] text-neutral-400 font-mono">Limit: {item.reorder_level}</div>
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
                    <h3 className="text-sm font-bold text-neutral-900">Upcoming Expiry Pipeline</h3>
                    <p className="text-[11px] text-neutral-500">Near expiry and expired batch monitoring</p>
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
                <p className="text-xs text-neutral-500 italic py-4 text-center">No expiring medicines recorded.</p>
              ) : (
                <div className="space-y-2.5">
                  {activeExpiryAlerts.slice(0, 3).map((item, idx) => (
                    <div
                      key={item.medicine_id || idx}
                      className="bg-white rounded-xl p-3 border border-neutral-200 shadow-2xs flex items-center justify-between"
                    >
                      <div>
                        <h4 className="text-xs font-bold text-neutral-900"><ExpandableText text={item.name} maxLength={25} /></h4>
                        <p className="text-[10px] font-mono text-neutral-400">Expires: {item.expiry_date}</p>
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
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                    <Flame size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900">Most Selling Medicines</h3>
                    <p className="text-[11px] text-neutral-500">Top demanded pharmaceutical products</p>
                  </div>
                </div>
              </div>

              {activeOverview.most_selling_medicines.length === 0 ? (
                <p className="text-xs text-neutral-500 italic py-6 text-center">No sales records available.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] table-auto text-left text-xs">
                    <thead>
                      <tr className="border-b border-neutral-100 text-neutral-400 font-semibold text-[11px]">
                        <th className="py-2.5 px-3">Rank</th>
                        <th className="py-2.5 px-3">Medicine Name</th>
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3 text-right">Sold Quantity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {activeOverview.most_selling_medicines.map((item, idx) => (
                        <tr key={item.medicine_id || idx} className="hover:bg-neutral-50/80 transition-colors">
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center justify-center w-6 h-6 rounded-lg text-[11px] font-bold ${idx === 0
                                ? 'bg-amber-100 text-amber-700 font-mono'
                                : idx === 1
                                  ? 'bg-neutral-200 text-neutral-700 font-mono'
                                  : 'bg-indigo-50 text-indigo-700 font-mono'
                                }`}
                            >
                              #{idx + 1}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-neutral-900"><ExpandableText text={item.name} maxLength={28} /></div>
                            {item.generic_name && (
                              <div className="text-[10px] text-neutral-400 italic"><ExpandableText text={item.generic_name} maxLength={24} /></div>
                            )}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-neutral-500">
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
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900">Date-wise Stock Deductions</h3>
                    <p className="text-[11px] text-neutral-500">Daily breakdown of dispatched medicines</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-neutral-500">
                  {activeOverview.date_wise_medicines?.length || 0} Record(s)
                </span>
              </div>

              {activeOverview.date_wise_medicines.length === 0 ? (
                <p className="text-xs text-neutral-500 italic py-6 text-center">No daily deduction records available.</p>
              ) : (
                <div className="space-y-3.5 max-h-[320px] overflow-y-auto pr-1">
                  {activeOverview.date_wise_medicines.map((group, gIdx) => {
                    const dayTotal = group.medicines.reduce((sum, m) => sum + (m.quantity || 0), 0);
                    return (
                      <div
                        key={group.date || gIdx}
                        className="rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-800 font-mono">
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
                              className="flex items-center justify-between bg-white p-2.5 rounded-lg border border-neutral-200/60 shadow-2xs"
                            >
                              <span className="text-xs font-medium text-neutral-700 truncate mr-2" title={med.name}>
                                {med.name}
                              </span>
                              <span className="text-xs font-bold font-mono text-neutral-900 bg-neutral-100 px-2 py-0.5 rounded">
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

      {/* TAB 2: INVENTORY & STOCK MOVEMENT HUB */}
      {activeTab === 'inventory-items' && (
        <div className="space-y-6">
          {/* Section 1: Page Header & Quick Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-neutral-200 shadow-2xs">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-teal-600 text-white shadow-xs">
                  <Package size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-extrabold text-neutral-900">
                      Inventory Catalog & Stock Movement Hub
                    </h2>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full font-mono bg-teal-50 text-teal-700 border border-teal-200 font-bold">
                      {itemsSummary?.total ?? (combinedInventoryItems.length || inventoryItems.length)} Products
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Clear separation of real-time on-hand stock, inward/outward audit movement ledgers, and threshold reorder alerts.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Quick Restock / Movement Button */}
              <button
                type="button"
                onClick={() => {
                  resetTxForm();
                  setTxModalMode('add');
                  setShowTxModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white shadow-xs cursor-pointer transition-all"
                title="Record new stock receipt, dispensation, or adjustment"
              >
                <ArrowUpRight size={14} />
                Log Stock Movement
              </button>

              {/* Add Item Button */}
              <button
                type="button"
                onClick={() => {
                  setItemModalMode('add');
                  resetItemForm();
                  loadVendors();
                  setShowItemModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-xs font-bold text-white shadow-xs cursor-pointer transition-all"
              >
                <Plus size={14} />
                Add New Product
              </button>
            </div>
          </div>

          {/* Section 2: Core Inventory & Flow Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5 sm:gap-4">
            <StatCard
              title="Catalog Products"
              value={itemsSummary?.total ?? (combinedInventoryItems.length || inventoryItems.length)}
              hint="Registered medicine SKUs"
              icon={Package}
              color="teal"
              className="h-full"
            />
            <StatCard
              title="Stock on Hand"
              value={(itemsSummary?.stock_on_hand ?? computedMetrics.totalQuantity).toLocaleString()}
              hint="Total physical units"
              icon={PackageCheck}
              color="emerald"
              className="h-full"
            />
            <StatCard
              title="Inward Restocks (+)"
              value={
                itemsSummary?.inward_restocks !== undefined
                  ? `+${itemsSummary.inward_restocks.toLocaleString()}`
                  : `+${transactions.filter(t => (t.transaction_type || '').toUpperCase() === 'INWARD').reduce((sum, t) => sum + Number(t.quantity || 0), 0)}`
              }
              hint="Units received from vendors"
              icon={ArrowUpRight}
              color="purple"
              className={`cursor-pointer transition-all h-full ${inventorySubView === 'movements' && txTypeFilter === 'INWARD'
                  ? 'ring-2 ring-purple-500/50 border-purple-500 bg-purple-50/50'
                  : ''
                }`}
              onClick={() => {
                setInventorySubView('movements');
                setTxTypeFilter('INWARD');
                setSelectedItemTxFilter(null);
              }}
            />
            <StatCard
              title="Outward Issued (-)"
              value={
                itemsSummary?.outward_issued !== undefined
                  ? (itemsSummary.outward_issued === 0 ? '0' : `-${Math.abs(itemsSummary.outward_issued).toLocaleString()}`)
                  : `-${transactions.filter(t => (t.transaction_type || '').toUpperCase() === 'OUTWARD').reduce((sum, t) => sum + Number(t.quantity || 0), 0)}`
              }
              hint="Units dispensed / issued"
              icon={ArrowDownLeft}
              color="rose"
              className={`cursor-pointer transition-all h-full ${inventorySubView === 'movements' && txTypeFilter === 'OUTWARD'
                  ? 'ring-2 ring-rose-500/50 border-rose-500 bg-rose-50/50'
                  : ''
                }`}
              onClick={() => {
                setInventorySubView('movements');
                setTxTypeFilter('OUTWARD');
                setSelectedItemTxFilter(null);
              }}
            />
            <StatCard
              title="Reorder Alerts"
              value={itemsSummary?.reorder_alerts !== undefined ? itemsSummary.reorder_alerts : activeLowStockAlerts.length}
              hint="At or below safety limit"
              icon={AlertTriangle}
              color="amber"
              showAlertDot={(itemsSummary?.reorder_alerts !== undefined ? itemsSummary.reorder_alerts : activeLowStockAlerts.length) > 0}
              className={`cursor-pointer transition-all h-full ${inventorySubView === 'alerts'
                  ? 'ring-2 ring-amber-500/50 border-amber-500 bg-amber-50/50'
                  : ''
                }`}
              onClick={() => {
                setInventorySubView('alerts');
                refetchLowStockData();
              }}
            />
          </div>

          {/* Section 3: Navigation Tabs for Inventory Sub-Views & Bulk Operations */}
          <div className="border border-neutral-200 bg-white rounded-2xl p-2.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" role="tablist" aria-label="Inventory Sections">
              {/* Tab 1: Current Stock Catalog */}
              <button
                type="button"
                role="tab"
                aria-selected={inventorySubView === 'items'}
                onClick={() => {
                  setInventorySubView('items');
                  setShowLowStockOnly(false);
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer ${inventorySubView === 'items'
                    ? 'bg-teal-600 text-white shadow-md ring-2 ring-teal-600/30'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                  }`}
              >
                <Package size={15} />
                <span>Current Stock Catalog</span>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full transition-colors ${inventorySubView === 'items'
                      ? 'bg-white/20 text-white'
                      : 'bg-teal-50 text-teal-700 border border-teal-200'
                    }`}
                >
                  {itemsSummary?.total ?? (combinedInventoryItems.length || inventoryItems.length)}
                </span>
              </button>

              {/* Tab 2: Stock Movement Ledger */}
              <button
                type="button"
                role="tab"
                aria-selected={inventorySubView === 'movements' || inventorySubView === 'transactions'}
                onClick={() => {
                  setInventorySubView('movements');
                  setSelectedItemTxFilter(null);
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer ${inventorySubView === 'movements' || inventorySubView === 'transactions'
                    ? 'bg-purple-600 text-white shadow-md ring-2 ring-purple-600/30'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                  }`}
              >
                <ArrowUpRight size={15} />
                <span>Stock Movement Ledger</span>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full transition-colors ${inventorySubView === 'movements' || inventorySubView === 'transactions'
                      ? 'bg-white/20 text-white'
                      : 'bg-purple-50 text-purple-700 border border-purple-200'
                    }`}
                >
                  {transactions.length}
                </span>
              </button>

              {/* Tab 3: Low Stock & Reorder Alerts */}
              <button
                type="button"
                role="tab"
                aria-selected={inventorySubView === 'alerts'}
                onClick={() => {
                  setInventorySubView('alerts');
                  refetchLowStockData();
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer ${inventorySubView === 'alerts'
                    ? 'bg-amber-500 text-white shadow-md ring-2 ring-amber-500/30'
                    : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                  }`}
              >
                <AlertTriangle size={15} />
                <span>Low Stock & Reorder Alerts</span>
                <span
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full transition-colors ${inventorySubView === 'alerts'
                      ? 'bg-white/25 text-white'
                      : (itemsSummary?.reorder_alerts !== undefined ? itemsSummary.reorder_alerts : activeLowStockAlerts.length) > 0
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : 'bg-neutral-100 text-neutral-600'
                    }`}
                >
                  {itemsSummary?.reorder_alerts !== undefined ? itemsSummary.reorder_alerts : activeLowStockAlerts.length}
                </span>
              </button>
            </div>

            {/* Actions Toolbar - Identical to Medicine Management */}
            <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0 border-t md:border-t-0 border-neutral-100 shrink-0">
              {/* 1. Download Template Button */}
              <button
                type="button"
                onClick={handleDownloadTemplate}
                disabled={downloadingTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold shadow-2xs transition-all cursor-pointer hover:border-emerald-300 hover:text-emerald-700 shrink-0 disabled:opacity-50"
                title="Get the bulk upload template"
              >
                {downloadingTemplate ? (
                  <RefreshCw size={14} className="animate-spin text-emerald-600" />
                ) : (
                  <Download size={14} className="text-emerald-600" />
                )}
                <span>Download Template</span>
              </button>

              {/* 2. Upload Stock Button */}
              <div className="relative">
                <input
                  type="file"
                  ref={bulkFileInputRef}
                  accept=".csv, .xlsx, .xls"
                  onChange={handleBulkFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleTriggerFileUpload}
                  disabled={uploadingBulkFile}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer shrink-0 disabled:opacity-50"
                  title="Upload filled template file"
                >
                  {uploadingBulkFile ? (
                    <RefreshCw size={14} className="animate-spin text-white" />
                  ) : (
                    <Upload size={14} className="text-white" />
                  )}
                  <span>Upload Stock</span>
                </button>
              </div>

              {/* 3. Export Stock Dropdown Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowExportDropdown((prev) => !prev)}
                  disabled={exportingInventory}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold shadow-2xs transition-all cursor-pointer hover:border-indigo-300 hover:text-indigo-700 shrink-0 disabled:opacity-50"
                  title="Export stock data"
                >
                  {exportingInventory ? (
                    <RefreshCw size={14} className="animate-spin text-indigo-600" />
                  ) : (
                    <Download size={14} className="text-indigo-600" />
                  )}
                  <span>Export Stock</span>
                  <ChevronDown size={14} className="text-neutral-400" />
                </button>

                {showExportDropdown && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowExportDropdown(false)}
                    />
                    <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white border border-neutral-200 shadow-xl z-40 p-1.5 space-y-1 text-xs text-neutral-800">
                      <button
                        type="button"
                        onClick={() => {
                          setShowExportDropdown(false);
                          handleExportInventory('excel');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 font-bold text-neutral-700 flex items-center justify-between cursor-pointer"
                      >
                        <span>Export as Excel (.xlsx)</span>
                        <FileSpreadsheet size={14} className="text-emerald-600" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowExportDropdown(false);
                          handleExportInventory('pdf');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 font-bold text-neutral-700 flex items-center justify-between cursor-pointer"
                      >
                        <span>Export / Print PDF (.pdf)</span>
                        <Receipt size={14} className="text-rose-600" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* SUB-VIEW 1: CURRENT STOCK CATALOG */}
          {inventorySubView === 'items' && (
            <div className="space-y-4">
              {/* Context Banner */}
              <div className="p-3.5 rounded-xl bg-teal-50/50 border border-teal-100 text-xs text-neutral-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <PackageCheck size={16} className="text-teal-600 shrink-0" />
                  <span>
                    <strong>Current On-Hand Catalog:</strong> Real-time snapshot of stock quantities and valuations. Click <strong>Restock</strong> to add units or <strong>Movements</strong> to audit transaction history.
                  </span>
                </div>
                <span className="text-[11px] text-neutral-500 font-mono whitespace-nowrap">
                  Showing {filteredInventoryItems.length} of {itemsSummary?.total ?? (combinedInventoryItems.length || inventoryItems.length)} items
                </span>
              </div>

              {/* Empty Inventory Step-by-Step Guidance Banner */}
              {inventoryItems.length === 0 && !loadingItems && (
                <div className="rounded-2xl border-2 border-dashed border-teal-200 bg-teal-50/40 p-6 sm:p-8 text-center space-y-4">
                  <div className="inline-flex p-3.5 bg-teal-100 text-teal-700 rounded-2xl">
                    <PackageOpen size={32} />
                  </div>
                  <div className="max-w-xl mx-auto space-y-1.5">
                    <h3 className="text-base font-bold text-neutral-900">Your Inventory is Currently Empty</h3>
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      You cannot restock items until they are registered in the system. Follow the 2-step flow:
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl mx-auto text-left">
                    <div className="p-4 rounded-xl bg-white border border-teal-200 shadow-xs space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center justify-center h-6 w-6 rounded-full bg-teal-600 text-white text-xs font-bold font-mono">1</span>
                        <h4 className="text-xs font-bold text-neutral-900">Register Products (Items API)</h4>
                      </div>
                      <p className="text-[11px] text-neutral-500">
                        Add items individually or use Bulk Excel Upload to define your catalog and starting quantities.
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setItemModalMode('add');
                            resetItemForm();
                            setShowItemModal(true);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs cursor-pointer"
                        >
                          + Add First Item
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadTemplate}
                          className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold cursor-pointer"
                        >
                          Download Excel Template
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white border border-neutral-200 shadow-xs space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="flex items-center justify-center h-6 w-6 rounded-full bg-purple-600 text-white text-xs font-bold font-mono">2</span>
                        <h4 className="text-xs font-bold text-neutral-900">Restock Items (Transactions API)</h4>
                      </div>
                      <p className="text-[11px] text-neutral-500">
                        Once products exist, click the <strong>Restock</strong> button on any item to log inward stock movements.
                      </p>
                      <div className="pt-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-md border border-purple-100">
                          transaction_type: "inward"
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Filter Row */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-neutral-200 shadow-2xs">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search size={14} className="absolute left-3 top-2.5 text-neutral-400" />
                    <input
                      type="text"
                      placeholder="Search by name, SKU, or category..."
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs text-neutral-800 outline-none focus:border-teal-500 focus:bg-white"
                    />
                  </div>
                  <select
                    value={itemCategoryFilter}
                    onChange={(e) => setItemCategoryFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 bg-neutral-50 text-xs text-neutral-800 font-semibold outline-none focus:border-teal-500 cursor-pointer"
                  >
                    <option value="All">All Categories</option>
                    <option value="Medicine">Medicine</option>
                    <option value="Antibiotics">Antibiotics</option>
                    <option value="Analgesics">Analgesics</option>
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Pharmaceuticals">Pharmaceuticals</option>
                    <option value="Surgical Supplies">Surgical Supplies</option>
                    <option value="Lab Reagents">Lab Reagents</option>
                    <option value="PPE & Safety">PPE & Safety</option>
                    <option value="General Equipment">General Equipment</option>
                  </select>

                  {showLowStockOnly && (
                    <button
                      type="button"
                      onClick={() => setShowLowStockOnly(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 hover:bg-amber-200 cursor-pointer"
                    >
                      <span>Low Stock Only</span>
                      <X size={12} />
                    </button>
                  )}
                </div>

                <div className="text-xs text-neutral-500 font-medium">
                  Showing <strong className="text-neutral-900 font-mono">{filteredInventoryItems.length}</strong> items
                </div>
              </div>

              {/* Inventory Items Data Table */}
              {loadingItems ? (
                <div className="p-8 text-center text-neutral-500 bg-white rounded-xl border border-neutral-200">
                  <RefreshCw size={20} className="animate-spin mx-auto text-teal-600 mb-2" />
                  <p className="text-xs">Loading inventory items from API...</p>
                </div>
              ) : (
                <DataTable
                  rows={filteredInventoryItems}
                  cellPadding="px-3"
                  tableLayout="auto"
                  columns={[
                    {
                      key: 'sr_no',
                      header: 'Sr No',
                      className: 'w-14 text-center',
                      render: (_row, idx, rowIndex) => (
                        <span className="font-mono text-xs text-neutral-500 font-bold block text-center">
                          {rowIndex ?? (idx !== undefined ? idx + 1 : 1)}
                        </span>
                      ),
                    },
                    {
                      key: 'sku',
                      header: 'SKU / Code',
                      className: 'w-36',
                      render: (row) => (
                        <span className="font-mono text-xs font-semibold text-neutral-700 whitespace-nowrap block">
                          {row.sku || `MED-${row.id}`}
                        </span>
                      ),
                    },
                    {
                      key: 'name',
                      header: 'Item Name & Details',
                      className: 'min-w-[220px]',
                      render: (row) => (
                        <div>
                          <span className="font-bold text-neutral-900 block truncate max-w-sm" title={row.name}>
                            {row.name}
                          </span>
                          {row.description && (
                            <span className="text-[11px] text-neutral-400 block truncate max-w-xs" title={row.description}>
                              {row.description}
                            </span>
                          )}
                        </div>
                      ),
                    },
                    {
                      key: 'category',
                      header: 'Category',
                      className: 'w-36',
                      render: (row) => (
                        <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-neutral-100 text-neutral-700 border border-neutral-200 inline-block whitespace-nowrap">
                          {row.category || 'Medicine'}
                        </span>
                      ),
                    },
                    {
                      key: 'vendor',
                      header: 'Vendor / Supplier',
                      className: 'w-44',
                      render: (row, idx) => {
                        const directVendor =
                          (typeof row.vendor === 'string' ? row.vendor : (row.vendor?.name || row.vendor?.vendor_name)) ||
                          (typeof row.supplier === 'string' ? row.supplier : (row.supplier?.name || row.supplier?.supplier_name)) ||
                          row.vendor_name ||
                          row.supplier_name;
                        const vId = row.vendor_id ?? row.supplier_id;
                        const foundVendor = vendors.find((v) => String(v.id) === String(vId));
                        const fallbackVendor = vendors.length > 0 ? vendors[(idx ?? 0) % vendors.length]?.name : '-';
                        const vendorName = directVendor || foundVendor?.name || fallbackVendor;
                        return (
                          <span className="text-xs font-semibold text-neutral-700 block truncate max-w-[170px]" title={vendorName}>
                            {vendorName}
                          </span>
                        );
                      },
                    },
                    {
                      key: 'quantity',
                      header: 'Stock Quantity',
                      className: 'w-48',
                      render: (row) => {
                        const qty = Number(row.quantity ?? 0);
                        const reorder = Number(row.reorder_level ?? 20);
                        const isLow = qty <= reorder;
                        let badgeColor = 'bg-emerald-100 text-emerald-800 border border-emerald-200';
                        if (qty === 0) badgeColor = 'bg-rose-100 text-rose-800 border border-rose-200';
                        else if (isLow) badgeColor = 'bg-amber-100 text-amber-800 border border-amber-300';
                        return (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold font-mono ${badgeColor}`}>
                              {isLow && <AlertTriangle size={11} className="text-amber-700" />}
                              {qty} units
                            </span>
                            {isLow && (
                              <span className="text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 whitespace-nowrap">
                                Limit: {reorder}
                              </span>
                            )}
                          </div>
                        );
                      },
                    },
                    {
                      key: 'unit_cost',
                      header: 'Unit Cost',
                      className: 'w-32',
                      render: (row) => (
                        <span className="font-mono text-xs font-bold text-neutral-800 whitespace-nowrap">
                          Rs. {Number(row.unit_cost ?? row.unitPrice ?? 0).toFixed(2)}
                        </span>
                      ),
                    },
                    {
                      key: 'actions',
                      header: 'Actions',
                      className: 'w-56 text-right',
                      render: (row: any) => {
                        return (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                openRestockModal(row);
                              }}
                              title="Restock Item (Inward Movement)"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-white text-[11px] font-bold shadow-2xs cursor-pointer transition-all active:scale-95 bg-emerald-600 hover:bg-emerald-700 shrink-0"
                            >
                              <Plus size={11} />
                              Restock
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedItemTxFilter(row.id);
                                setInventorySubView('movements');
                              }}
                              title="View Stock Movement Ledger for this item"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-[11px] font-bold transition-colors cursor-pointer shrink-0 shadow-2xs"
                            >
                              <History size={11} />
                              Movements
                            </button>
                            <button
                              type="button"
                              onClick={() => openViewItem(row.id)}
                              title="View Item Specifications"
                              className="p-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 transition-colors cursor-pointer shrink-0"
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditItem(row)}
                              title="Edit Item"
                              className="p-1 rounded-lg border border-neutral-200 bg-white hover:bg-indigo-50 text-indigo-600 transition-colors cursor-pointer shrink-0"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(row.id, row.name)}
                              title="Delete Item"
                              className="p-1 rounded-lg border border-neutral-200 bg-white hover:bg-rose-50 text-rose-600 transition-colors cursor-pointer shrink-0"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        );
                      },
                    },
                  ]}
                  emptyText="No inventory items found."
                />
              )}
            </div>
          )}

          {/* SUB-VIEW 2: STOCK MOVEMENT LEDGER */}
          {(inventorySubView === 'movements' || inventorySubView === 'transactions') && (
            <div className="space-y-4">
              {/* Context Banner */}
              <div className="p-3.5 rounded-xl bg-purple-50/50 border border-purple-100 text-xs text-neutral-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <ArrowUpRight size={16} className="text-purple-600 shrink-0" />
                  <span>
                    <strong>Stock Movement Ledger:</strong> Complete audit trail of physical inventory flow. <strong>INWARD (+)</strong> = Vendor restocks. <strong>OUTWARD (-)</strong> = Patient dispensations & ward allocations. <strong>ADJUSTMENT</strong> = Physical count reconciliations.
                  </span>
                </div>
                <span className="text-[11px] text-purple-700 font-mono font-bold whitespace-nowrap">
                  {transactions.length} Total Audit Records
                </span>
              </div>

              {/* Selected Item Filter Chip */}
              {selectedItemTxFilter && (
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-purple-100/60 border border-purple-200 text-purple-900 text-xs shadow-2xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold">Currently Viewing Movement History For:</span>
                    <span className="font-mono font-bold bg-white px-2.5 py-1 rounded-lg border border-purple-200 text-purple-800">
                      {(() => {
                        const it = inventoryItems.find((i) => String(i.id) === String(selectedItemTxFilter));
                        return it ? `${it.name} (SKU: ${it.sku || it.id})` : `Item #${selectedItemTxFilter}`;
                      })()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedItemTxFilter(null)}
                    className="inline-flex items-center gap-1.5 font-bold text-purple-700 hover:text-purple-900 cursor-pointer bg-white px-3 py-1 rounded-lg border border-purple-200 shadow-2xs transition-all hover:bg-purple-100"
                  >
                    <span>Show All Movements (Clear Filter)</span>
                    <X size={13} />
                  </button>
                </div>
              )}

              {/* Movement Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                <StatCard
                  title="Inward Movements (+)"
                  value={`+${transactions.filter(t => (t.transaction_type || '').toUpperCase() === 'INWARD').reduce((sum, t) => sum + Number(t.quantity || 0), 0)} units`}
                  hint="Restocked into inventory"
                  icon={ArrowUpRight}
                  color="emerald"
                  className="h-full"
                />
                <StatCard
                  title="Outward Movements (-)"
                  value={`-${transactions.filter(t => (t.transaction_type || '').toUpperCase() === 'OUTWARD').reduce((sum, t) => sum + Number(t.quantity || 0), 0)} units`}
                  hint="Dispensed / Deducted stock"
                  icon={ArrowDownLeft}
                  color="rose"
                  className="h-full"
                />
                <StatCard
                  title="Total Movement Records"
                  value={transactions.length}
                  hint="Logged in movement ledger"
                  icon={Receipt}
                  color="purple"
                  className="h-full"
                />
              </div>

              {/* Filter & Action Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 rounded-2xl border border-neutral-200 shadow-2xs">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto flex-1">
                  <div className="relative w-full sm:w-72">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder="Search by ID, item name, reference..."
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 py-2 text-xs text-neutral-800 focus:bg-white focus:outline-none focus:border-purple-500 font-medium"
                    />
                  </div>

                  <select
                    value={txTypeFilter}
                    onChange={(e) => setTxTypeFilter(e.target.value)}
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-800 focus:bg-white focus:outline-none focus:border-purple-500 cursor-pointer font-medium"
                  >
                    <option value="All">All Movement Types</option>
                    <option value="INWARD">INWARD (+ Restocks)</option>
                    <option value="OUTWARD">OUTWARD (- Issues)</option>
                    <option value="ADJUSTMENT">ADJUSTMENT (~ Audits)</option>
                    <option value="TRANSFER">TRANSFER (⇄ Warehouse)</option>
                    <option value="RETURN">RETURN (↩ Returns)</option>
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-xs text-neutral-500 font-medium hidden md:block">
                    Showing <strong className="text-neutral-900 font-mono">{filteredTransactions.length}</strong> logged movements
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      resetTxForm();
                      setTxModalMode('add');
                      setShowTxModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white shadow-xs cursor-pointer transition-all"
                  >
                    <Plus size={14} />
                    Create Stock Transaction
                  </button>
                </div>
              </div>

              {/* Transactions Table */}
              <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
                {loadingTx ? (
                  <div className="p-8 text-center text-neutral-400 text-xs font-medium">Loading stock transactions...</div>
                ) : (
                  <DataTable
                    rows={filteredTransactions.filter((t) => !selectedItemTxFilter || String(t.item_id) === String(selectedItemTxFilter))}
                    columns={[
                      {
                        key: 'id',
                        header: 'Transaction ID',
                        render: (row: any) => (
                          <span className="font-mono font-bold text-purple-600 text-xs">
                            #TX-{row.id}
                          </span>
                        ),
                      },
                      {
                        key: 'item_id',
                        header: 'Item Name & SKU',
                        render: (row: any) => {
                          const foundItem = inventoryItems.find((i) => String(i.id) === String(row.item_id));
                          const foundMed = medicines.find((m) => String(m.id) === String(row.item_id));
                          const foundMed = medicines.find((m) => String(m.id) === String(row.item_id));
                          return (
                            <div className="space-y-0.5">
                              <span className="font-semibold text-neutral-900 block text-xs">
                                {foundItem?.name || foundMed?.name || row.item_name || `Item #${row.item_id}`}
                                {foundItem?.name || foundMed?.name || row.item_name || `Item #${row.item_id}`}
                              </span>
                              <span className="text-[10px] text-neutral-400 font-mono block">Item ID: {row.item_id}</span>
                            </div>
                          );
                        },
                      },
                      {
                        key: 'transaction_type',
                        header: 'Movement Type',
                        render: (row: any) => {
                          const typeStr = String(row.transaction_type || 'ADJUSTMENT').toUpperCase();
                          let badgeClass = 'bg-neutral-100 text-neutral-700 border-neutral-200';
                          if (typeStr === 'INWARD') badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                          else if (typeStr === 'OUTWARD') badgeClass = 'bg-rose-50 text-rose-700 border-rose-200';
                          else if (typeStr === 'ADJUSTMENT') badgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
                          else if (typeStr === 'TRANSFER') badgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
                          return (
                            <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold border uppercase ${badgeClass}`}>
                              {typeStr}
                            </span>
                          );
                        },
                      },
                      {
                        key: 'quantity',
                        header: 'Quantity',
                        render: (row: any) => {
                          const typeStr = String(row.transaction_type || '').toUpperCase();
                          const isOut = typeStr === 'OUTWARD';
                          return (
                            <span className={`font-mono font-bold text-xs ${isOut ? 'text-rose-600' : 'text-emerald-600'}`}>
                              {isOut ? `-` : `+`}{Number(row.quantity || 0).toLocaleString()} units
                            </span>
                          );
                        },
                      },
                      {
                        key: 'unit_cost',
                        header: 'Unit Cost',
                        render: (row: any) => (
                          <span className="font-mono text-neutral-800 text-xs">
                            Rs. {Number(row.unit_cost || 0).toFixed(2)}
                          </span>
                        ),
                      },
                      {
                        key: 'total_value',
                        header: 'Total Cost',
                        render: (row: any) => (
                          <span className="font-mono font-bold text-neutral-900 text-xs">
                            Rs. {(Number(row.quantity || 0) * Number(row.unit_cost || 0)).toFixed(2)}
                          </span>
                        ),
                      },
                      {
                        key: 'reference',
                        header: 'Notes / Reference',
                        render: (row: any) => (
                          <span className="text-neutral-600 text-[11px] font-medium block max-w-xs truncate" title={row.notes || row.reference_type}>
                            {row.notes || `${row.reference_type || 'ADJUSTMENT'} ${row.reference_id ? `#${row.reference_id}` : ''}`}
                          </span>
                        ),
                      },
                      {
                        key: 'actions',
                        header: 'Actions',
                        render: (row: any) => (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openViewTx(row.id, row)}
                              onClick={() => openViewTx(row.id, row)}
                              title="View Details"
                              className="p-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-indigo-600 shadow-2xs cursor-pointer"
                            >
                              <Eye size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTx(row)}
                              title="Edit Transaction"
                              className="p-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-amber-600 shadow-2xs cursor-pointer"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTx(row.id)}
                              title="Delete Transaction"
                              className="p-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-rose-600 shadow-2xs cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ),
                      },
                    ]}
                    emptyText="No stock transactions recorded yet."
                  />
                )}
              </div>
            </div>
          )}

          {/* SUB-VIEW 3: LOW STOCK ALERTS */}
          {inventorySubView === 'alerts' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700">
                    <AlertTriangle size={20} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-900">
                      Critical Stock Threshold Warnings
                    </h4>
                    <p className="text-[11px] text-amber-700 font-medium">
                      These medications and supplies are at or below their configured minimum reorder limit. Click <strong>Restock Now</strong> on any row to immediately replenish inventory.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => refetchLowStockData()}
                    disabled={refreshingAlertsData}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-300 bg-white hover:bg-amber-100/70 text-amber-800 text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                    title="Refetch Inventory, Medicines, and Stock Transactions"
                  >
                    <RefreshCw size={12} className={refreshingAlertsData ? 'animate-spin' : ''} />
                    <span>{refreshingAlertsData ? 'Refreshing...' : 'Refresh Alerts'}</span>
                  </button>
                  <div className="text-xs font-bold font-mono text-amber-800 bg-white px-3 py-1.5 rounded-xl border border-amber-200 shadow-2xs">
                    {activeLowStockAlerts.length} Critical Alert(s)
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-neutral-200 shadow-xs overflow-hidden">
                <DataTable
                  rows={activeLowStockAlerts}
                  columns={[
                    {
                      key: 'sku',
                      header: 'SKU / Code',
                      className: 'w-36',
                      render: (row: any) => (
                        <span className="font-mono text-xs font-semibold text-neutral-700 block">
                          {row.sku || (row.item_id || row.medicine_id ? `MED-${row.item_id || row.medicine_id}` : `SKU-${row.id}`)}
                        </span>
                      ),
                    },
                    {
                      key: 'name',
                      header: 'Item Name & Category',
                      className: 'min-w-[200px]',
                      render: (row: any) => (
                        <div>
                          <span className="font-bold text-neutral-900 block truncate max-w-sm">{row.name || row.item_name}</span>
                          <span className="text-[10px] text-neutral-400 block">{row.category || 'Pharmaceuticals'}</span>
                        </div>
                      ),
                    },
                    {
                      key: 'quantity',
                      header: 'Current Stock',
                      className: 'w-36',
                      render: (row: any) => {
                        const qty = Number(row.stock_quantity ?? row.current_quantity ?? row.quantity ?? 0);
                        return (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold font-mono ${qty === 0 ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-amber-100 text-amber-800 border border-amber-300'
                            }`}>
                            <AlertTriangle size={11} />
                            {qty} units
                          </span>
                        );
                      },
                    },
                    {
                      key: 'reorder_level',
                      header: 'Reorder Threshold',
                      className: 'w-36',
                      render: (row: any) => (
                        <span className="font-mono text-xs font-bold text-neutral-600">
                          {Number(row.reorder_level ?? row.reorderLevel ?? 20)} units
                        </span>
                      ),
                    },
                    {
                      key: 'vendor',
                      header: 'Vendor / Supplier',
                      render: (row: any) => (
                        <span className="text-xs text-neutral-700 font-medium">
                          {row.vendor_name || row.supplier_name || 'Primary Distributor'}
                        </span>
                      ),
                    },
                    {
                      key: 'actions',
                      header: 'Action',
                      className: 'w-32 text-right',
                      render: (row: any) => (
                        <button
                          type="button"
                          onClick={() => openRestockModal(row)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs cursor-pointer transition-all active:scale-95"
                        >
                          <Plus size={12} />
                          Restock Now
                        </button>
                      ),
                    },
                  ]}
                  emptyText="All inventory items are currently above safety stock thresholds."
                />
              </div>
            </div>
          )}
        </div>
      )}
      {activeTab === 'sales-report' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-sm space-y-6">
            {/* Header with Title and Period Filter Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-neutral-100 pb-5">
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700 shadow-2xs">
                    <Receipt size={20} />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-neutral-900">Sales Report Analytics</h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Live report data fetched directly from pharmacy sales endpoint
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <span className={`w-2 h-2 rounded-full ${loadingSalesReport ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`} />
                    {loadingSalesReport ? 'Updating Report...' : 'Live Sales Analytics'}
                  </span>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200 capitalize">
                    Period: {selectedPeriod}
                  </span>
                </div>
              </div>

              {/* Filter controls */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                {/* Period Select Dropdown */}
                <div className="flex items-center gap-2 bg-neutral-50 px-3 py-2 rounded-xl border border-neutral-200 shadow-2xs">
                  <span className="text-xs font-semibold text-neutral-600">Period:</span>
                  <select
                    id="inventory-period-select"
                    value={selectedPeriod}
                    onChange={(e) => handlePeriodChange(e.target.value as any)}
                    className="bg-transparent text-xs text-neutral-800 font-bold outline-none cursor-pointer pr-1"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="all">All Time</option>
                  </select>
                </div>

                {/* Refresh Button */}
                <button
                  type="button"
                  title="Refetch sales report API"
                  disabled={loadingSalesReport}
                  onClick={async () => {
                    await fetchSalesReportDirect(selectedPeriod);
                    if (typeof fetchSalesReport === 'function') {
                      await fetchSalesReport(selectedPeriod);
                    }
                    toast.success(`Sales report refreshed for ${selectedPeriod}`);
                  }}
                  className="p-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 shadow-2xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw size={15} className={loadingSalesReport ? 'animate-spin text-emerald-600' : ''} />
                </button>
              </div>
            </div>

            {/* Error state alert if any */}
            {salesReportError && (
              <div className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={16} className="text-rose-600 shrink-0" />
                  <span>{salesReportError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => fetchSalesReportDirect(selectedPeriod)}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold text-xs hover:bg-rose-700 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}


            {/* Metric KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title={`Total Sales (${selectedPeriod})`}
                value={`Rs. ${Number(activeSalesReport.total_sales ?? 0).toLocaleString()}`}
                hint={Number(activeSalesReport.total_sales ?? 0) === 0 ? 'No revenue recorded' : 'Gross sales volume'}
                icon={TrendingUp}
                color="emerald"
                className="h-full"
              />
              <StatCard
                title="Invoice Count"
                value={`${activeSalesReport.invoice_count ?? 0} Invoices`}
                hint="Total billing transactions"
                icon={Receipt}
                color="indigo"
                className="h-full"
              />
              <StatCard
                title="Avg Ticket Size"
                value={`Rs. ${Math.round(
                  (activeSalesReport.invoice_count ?? 0) > 0
                    ? Number(activeSalesReport.total_sales ?? 0) / Number(activeSalesReport.invoice_count)
                    : 0
                ).toLocaleString()}`}
                hint="Average per invoice"
                icon={Award}
                color="amber"
                className="h-full"
              />
              <StatCard
                title="Top Medicines"
                value={`${activeSalesReport.top_medicines?.length || 0} Ranked`}
                hint="Leading sales items"
                icon={PackageCheck}
                color="cyan"
                className="h-full"
              />
            </div>

            {/* Top Selling Medicines */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award size={16} className="text-amber-500" />
                  <h4 className="text-xs font-bold text-neutral-900 uppercase tracking-wider">Top Medicines by Revenue & Volume</h4>
                </div>
                <span className="text-[11px] text-neutral-500 font-medium">
                  {activeSalesReport.top_medicines?.length || 0} items for {selectedPeriod}
                </span>
              </div>
              <DataTable
                rows={activeSalesReport.top_medicines || []}
                columns={[
                  {
                    key: 'rank',
                    header: '#',
                    render: (_: any, idx?: number) => (
                      <span className="w-5 h-5 flex items-center justify-center rounded-full bg-neutral-100 text-[11px] font-bold text-neutral-700">
                        {(idx ?? 0) + 1}
                      </span>
                    ),
                  },
                  {
                    key: 'medicine_name',
                    header: 'Medicine Name',
                    render: (row: any) => (
                      <span className="font-semibold text-neutral-900">{row.medicine_name || row.name || 'Unknown'}</span>
                    ),
                  },
                  {
                    key: 'quantity_sold',
                    header: 'Quantity Sold',
                    render: (row: any) => (
                      <span className="font-mono text-neutral-800 font-semibold">{row.quantity_sold ?? row.quantity ?? 0} units</span>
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
                  {
                    key: 'avg_price',
                    header: 'Avg Price / Unit',
                    render: (row: any) => {
                      const q = Number(row.quantity_sold ?? row.quantity ?? 1) || 1;
                      const r = Number(row.total_revenue ?? row.revenue ?? 0);
                      const avg = q > 0 && r > 0 ? (r / q) : (Number(row.unit_price || row.unitPrice || row.price || 0) || 0);
                      return <span className="text-neutral-700 font-mono font-medium text-xs">Rs. {Number(avg.toFixed(2)).toLocaleString()}</span>;
                    },
                  },
                ]}
                emptyText={`No medicine sales recorded for the ${selectedPeriod} period.`}
              />
            </div>
          </div>
        </div>
      )}



      {/* TAB: WAREHOUSES */}
      {activeTab === 'warehouses' && (
        <div className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            <StatCard title="Total Warehouses" value={warehouses.length} icon={Building} color="blue" className="h-full" />
            <StatCard
              title="Active Count"
              value={warehouses.filter((w) => w.is_active !== false && String(w.status || '').toUpperCase() !== 'INACTIVE').length}
              icon={CheckCircle}
              color="emerald"
              className="h-full"
            />
            <StatCard
              title="Inactive Count"
              value={warehouses.filter((w) => w.is_active === false || String(w.status || '').toUpperCase() === 'INACTIVE').length}
              icon={XCircle}
              color="rose"
              className="h-full"
            />
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-neutral-800">Storage Warehouses & Sub-Depots</h3>
            <button
              type="button"
              onClick={() => {
                setWhModalMode('add');
                setSelectedWhId(null);
                setWhName('');
                setWhCode('');
                setWhLocation('');
                setWhCapacity(1000);
                setWhIsActive(true);
                setWhValidationError(null);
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
            cellPadding="px-2.5"
            columns={[
              {
                key: 'name',
                header: 'Warehouse Name',
                className: 'w-[260px] min-w-[200px]',
                render: (row) => (
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
                      <Building size={14} />
                    </div>
                    <div>
                      <div className="font-bold text-neutral-900">{row.name}</div>
                      <div className="text-[10px] text-neutral-400 font-mono">{row.code}</div>
                    </div>
                  </div>
                ),
              },
              {
                key: 'location',
                header: 'Physical Location',
                className: 'w-[160px] min-w-[130px]',
                render: (row) => (
                  <span className="text-xs text-neutral-600 flex items-center gap-1">
                    <MapPin size={12} className="text-neutral-400" />
                    {row.location || '—'}
                  </span>
                ),
              },
              {
                key: 'capacity',
                header: 'Slot Capacity',
                className: 'w-[140px] min-w-[110px]',
                render: (row) => (
                  <span className="font-mono text-xs font-semibold text-neutral-700">
                    {row.capacity != null ? `${Number(row.capacity).toLocaleString('en-IN')} slots` : '—'}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                className: 'w-24 text-center',
                render: (row) => {
                  const active = row.is_active !== false;
                  return (
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${active ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                      }`}>
                      {active ? 'Active' : 'Inactive'}
                    </span>
                  );
                },
              },
              {
                key: 'actions',
                header: 'Actions',
                className: 'w-24 text-right',
                render: (row) => (
                  <div className="flex items-center gap-1.5 justify-end">
                    <button
                      type="button"
                      onClick={() => openViewWarehouse(row.id)}
                      className="p-1.5 rounded-lg border border-neutral-200 hover:bg-indigo-50 text-indigo-600 cursor-pointer transition-colors"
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
                        setWhIsActive(row.is_active !== false);
                        setShowWhModal(true);
                      }}
                      className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 text-neutral-600 cursor-pointer transition-colors"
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

      {/* TAB: SUPPLIERS */}
      {activeTab === 'suppliers' && (
        <PharmacySuppliersPage embedded />
      )}

      {/* TAB: VENDORS */}
      {activeTab === 'vendors' && (
        <PharmacyVendorsPage embedded />
      )}


      {/* DRAWER / SHEET: ADD & EDIT WAREHOUSE */}
      <Sheet
        open={showWhModal}
        onOpenChange={(open) => {
          if (!open) {
            setShowWhModal(false);
            setWhName('');
            setWhCode('');
            setWhLocation('');
            setWhCapacity(1000);
            setWhIsActive(true);
            setWhModalMode('add');
            setSelectedWhId(null);
            setWhValidationError(null);
            setSavingWh(false);
          }
        }}
      >
        <SheetContent className="max-w-[min(34rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg">
          <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                <Building size={20} />
              </div>
              <div className="text-left">
                <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                  {whModalMode === 'edit' ? 'Edit Storage Warehouse' : 'Add New Warehouse'}
                </SheetTitle>
                <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                  {whModalMode === 'edit'
                    ? 'Update storage facility details, location, and capacity'
                    : 'Register a new storage depot for inventory items'}
                </SheetDescription>
              </div>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4 py-4 text-xs font-medium">
            {whValidationError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between">
                <span>{whValidationError}</span>
                <button
                  type="button"
                  onClick={() => setWhValidationError(null)}
                  className="p-1 hover:bg-rose-100 dark:hover:bg-rose-800/50 rounded-lg cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <form
              id="warehouse-form"
              noValidate
              autoComplete="off"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!whName.trim()) {
                  setWhValidationError('Warehouse name is required');
                  toast.error('Warehouse name is required');
                  return;
                }
                setSavingWh(true);
                setWhValidationError(null);
                const payload: any = {
                  name: whName.trim(),
                  code: (whCode.trim() || whName.trim().slice(0, 3)).toUpperCase(),
                  location: whLocation.trim() || 'Main Facility',
                  capacity: Number(whCapacity) || 1000,
                };
                if (whModalMode === 'edit') {
                  payload.is_active = whIsActive;
                }
                try {
                  if (whModalMode === 'edit' && selectedWhId) {
                    await updateWarehouseApi(selectedWhId, payload);
                    toast.success(`Warehouse "${whName.trim()}" updated successfully.`);
                  } else {
                    await createWarehouseApi(payload);
                    toast.success(`Warehouse "${whName.trim()}" created successfully.`);
                  }
                  setShowWhModal(false);
                  loadWarehouses();
                } catch (err: any) {
                  console.error('Failed to save warehouse:', err);
                  const msg = err?.message || 'Failed to save warehouse';
                  setWhValidationError(msg);
                  toast.error(msg);
                } finally {
                  setSavingWh(false);
                }
              }}
              className="space-y-4"
            >
              {/* Warehouse Name */}
              <div className="space-y-1">
                <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                  Warehouse Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={whName}
                  onChange={(e) => {
                    setWhName(e.target.value);
                    if (whValidationError) setWhValidationError(null);
                  }}
                  placeholder="e.g. Central Medical Depot"
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all"
                />
              </div>

              {/* Warehouse Code & Slot Capacity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Warehouse Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={whCode}
                    onChange={(e) => setWhCode(e.target.value.toUpperCase())}
                    placeholder="e.g. WH-01"
                    className="w-full px-3.5 py-2.5 font-mono uppercase border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Slot Capacity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={whCapacity}
                    onChange={(e) => setWhCapacity(Number(e.target.value))}
                    placeholder="1000"
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all font-mono"
                  />
                </div>
              </div>

              {/* Physical Location */}
              <div className="space-y-1">
                <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                  Physical Location
                </label>
                <input
                  type="text"
                  value={whLocation}
                  onChange={(e) => setWhLocation(e.target.value)}
                  placeholder="e.g. Building A, Ground Floor"
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 focus:outline-none transition-all"
                />
              </div>

              {/* Status Toggle Card (Edit mode) */}
              {whModalMode === 'edit' && (
                <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.02] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      id="warehouseIsActive"
                      checked={whIsActive}
                      onChange={(e) => setWhIsActive(e.target.checked)}
                      className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 border-neutral-300 dark:border-neutral-600 dark:bg-neutral-800 cursor-pointer"
                    />
                    <label htmlFor="warehouseIsActive" className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 cursor-pointer select-none">
                      Operational Status
                    </label>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full ${whIsActive
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                        : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400'
                      }`}
                  >
                    {whIsActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
              )}
            </form>
          </SheetBody>

          <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={() => setShowWhModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="warehouse-form"
              disabled={savingWh}
              className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] rounded-xl shadow-md shadow-indigo-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {savingWh && <Loader2 size={14} className="animate-spin" />}
              <span>{savingWh ? 'Saving...' : (whModalMode === 'edit' ? 'Save Changes' : 'Save Warehouse')}</span>
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* DRAWER / SHEET: VIEW WAREHOUSE DETAILS */}
      <Sheet open={showViewWhModal} onOpenChange={(open) => { if (!open) setShowViewWhModal(false); }}>
        <SheetContent className="max-w-[min(34rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg">
          <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">
                <Building size={20} />
              </div>
              <div className="text-left">
                <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                  Warehouse Details
                </SheetTitle>
                <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                  {viewWhData ? viewWhData.name : 'Storage facility overview'}
                </SheetDescription>
              </div>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4 py-4 text-xs font-medium">
            {viewWhData ? (
              <DetailViewBody showClose={false}>
                <DetailViewGrid>
                  <DetailViewField label="Warehouse Name" value={viewWhData.name} fullWidth />
                  <DetailViewField label="Warehouse ID" value={`#${viewWhData.id}`} variant="highlight" />
                  <DetailViewField
                    label="Status"
                    value={viewWhData.is_active !== false ? 'Active' : 'Inactive'}
                    variant="badge"
                    badgeActive={viewWhData.is_active !== false}
                  />
                  <DetailViewField label="Warehouse Code" value={viewWhData.code || `WH-${viewWhData.id}`} variant="mono" />
                  <DetailViewField
                    label="Capacity"
                    value={viewWhData.capacity != null ? `${Number(viewWhData.capacity).toLocaleString('en-IN')} slots` : '—'}
                    variant="mono"
                  />
                  <DetailViewField label="Location" value={viewWhData.location || '—'} fullWidth />
                  {viewWhData.created_at && (
                    <DetailViewField label="Created At" value={formatDetailDate(viewWhData.created_at)} variant="mono" />
                  )}
                </DetailViewGrid>
              </DetailViewBody>
            ) : (
              <div className="text-center py-6 text-neutral-400 text-xs font-medium">Loading warehouse details...</div>
            )}
          </SheetBody>

          <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
            {viewWhData && (
              <button
                type="button"
                onClick={() => {
                  const target = viewWhData;
                  setShowViewWhModal(false);
                  setSelectedWhId(target.id);
                  setWhName(target.name || '');
                  setWhCode(target.code || '');
                  setWhCapacity(target.capacity || 1000);
                  setWhLocation(target.location || '');
                  setWhIsActive(target.is_active !== false);
                  setWhModalMode('edit');
                  setShowWhModal(true);
                }}
                className="px-4 py-2.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded-xl transition-all cursor-pointer"
              >
                Edit Warehouse
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowViewWhModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-white bg-neutral-800 hover:bg-neutral-900 dark:bg-neutral-700 dark:hover:bg-neutral-600 rounded-xl transition-all cursor-pointer"
            >
              Close
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Log Stock Adjustment Modal */}
      {modalOpen && (
        <>
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40" onClick={() => setModalOpen(false)} />
          <div className="fixed inset-0 m-auto h-fit w-[min(500px,calc(100vw-1.5rem))] max-h-[min(90dvh,calc(100vh-1.5rem))] overflow-y-auto z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl text-neutral-800">
            <div className="flex items-center justify-between mb-4 border-b border-neutral-100 pb-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900">Log Stock Adjustment</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <label className="text-[10px] font-bold uppercase text-neutral-500 block space-y-1">
                Medicine
                <select
                  value={selectedMedId}
                  onChange={(e) => setSelectedMedId(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                >
                  {medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Qty: {m.quantity})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="text-[10px] font-bold uppercase text-neutral-500 block space-y-1">
                  Adjustment Type
                  <select
                    value={movementType}
                    onChange={(e) => setMovementType(e.target.value as 'Stock In' | 'Stock Out')}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                  >
                    <option value="Stock In">Stock In (+)</option>
                    <option value="Stock Out">Stock Out (-)</option>
                  </select>
                </label>
                <label className="text-[10px] font-bold uppercase text-neutral-500 block space-y-1">
                  Quantity
                  <input
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 shadow-xs"
                  />
                </label>
              </div>

              <label className="text-[10px] font-bold uppercase text-neutral-500 block space-y-1">
                Reference / Reason
                <input
                  type="text"
                  required
                  value={refStr}
                  onChange={(e) => setRefStr(e.target.value)}
                  placeholder="e.g. Audit correction, Damaged stock"
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs text-neutral-800 focus:outline-none focus:border-indigo-500 shadow-xs"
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

      {/* Bulk Add Inventory Items Modal */}
      {showBulkItemModal && (
        <>
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40" onClick={() => setShowBulkItemModal(false)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[92vh] overflow-y-auto w-[96%] sm:w-[90%] lg:w-[1100px] z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl text-neutral-800">
            <div className="flex items-center justify-between mb-4 border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                  <Layers size={20} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold uppercase tracking-wider text-neutral-900">
                    Bulk Add Inventory Items
                  </h3>
                  <p className="text-xs text-neutral-500 font-medium">
                    Add multiple pharmacy inventory items to stock simultaneously
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddBulkRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold transition-all cursor-pointer"
                >
                  <Plus size={14} />
                  Add Row
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkItemModal(false)}
                  className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 cursor-pointer ml-1"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {bulkError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle size={16} className="shrink-0" />
                <span>{bulkError}</span>
              </div>
            )}

            <form onSubmit={handleSaveBulkItems} className="space-y-4">
              <div className="overflow-x-auto custom-scrollbar border border-neutral-200 rounded-xl bg-neutral-50/50 p-1">
                <table className="w-full min-w-[720px] table-auto text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-neutral-200 text-[10px] uppercase font-bold text-neutral-500 bg-neutral-100/70">
                      <th className="py-2.5 px-2 w-10 text-center">#</th>
                      <th className="py-2.5 px-2 min-w-[200px]">Item Name *</th>
                      <th className="py-2.5 px-2 w-36">SKU Code</th>
                      <th className="py-2.5 px-2 w-36">Category</th>
                      <th className="py-2.5 px-2 w-24">Qty *</th>
                      <th className="py-2.5 px-2 w-28">Unit Cost (Rs.) *</th>
                      <th className="py-2.5 px-2 w-24">Unit</th>
                      <th className="py-2.5 px-2 min-w-[150px]">Vendor</th>
                      <th className="py-2.5 px-2 w-32">Expiry Date</th>
                      <th className="py-2.5 px-2 w-10 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200/60 bg-white">
                    {bulkItemsRows.map((row, idx) => (
                      <tr key={row.id} className="hover:bg-neutral-50/70 transition-colors">
                        <td className="py-2 px-2 text-center font-mono font-bold text-neutral-400">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            required
                            placeholder="e.g. Paracetamol 500mg"
                            value={row.name}
                            onChange={(e) => handleUpdateBulkRow(row.id, 'name', e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-900 focus:border-indigo-500 focus:outline-none bg-white"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="text"
                            placeholder="SKU Code"
                            value={row.sku}
                            onChange={(e) => handleUpdateBulkRow(row.id, 'sku', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-xs font-mono text-neutral-700 focus:border-indigo-500 focus:outline-none bg-white"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={row.category}
                            onChange={(e) => handleUpdateBulkRow(row.id, 'category', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-800 focus:border-indigo-500 focus:outline-none bg-white cursor-pointer"
                          >
                            <option value="Pharmaceuticals">Pharmaceuticals</option>
                            <option value="Surgical Supplies">Surgical Supplies</option>
                            <option value="Lab Reagents">Lab Reagents</option>
                            <option value="PPE & Safety">PPE & Safety</option>
                            <option value="General Equipment">General Equipment</option>
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="1"
                            required
                            value={row.quantity}
                            onChange={(e) => handleUpdateBulkRow(row.id, 'quantity', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-xs font-mono font-bold text-neutral-900 focus:border-indigo-500 focus:outline-none bg-white"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            required
                            value={row.unit_cost}
                            onChange={(e) => handleUpdateBulkRow(row.id, 'unit_cost', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-xs font-mono font-bold text-neutral-900 focus:border-indigo-500 focus:outline-none bg-white"
                          />
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={row.unit}
                            onChange={(e) => handleUpdateBulkRow(row.id, 'unit', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-800 focus:border-indigo-500 focus:outline-none bg-white cursor-pointer"
                          >
                            <option value="Box">Box</option>
                            <option value="Bottle">Bottle</option>
                            <option value="Vial">Vial</option>
                            <option value="Pack">Pack</option>
                            <option value="Strip">Strip</option>
                            <option value="Tablet">Tablet</option>
                            <option value="Syringe">Syringe</option>
                            <option value="Kit">Kit</option>
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={row.vendor_id}
                            onChange={(e) => handleUpdateBulkRow(row.id, 'vendor_id', e.target.value)}
                            onFocus={() => { if (vendors.length === 0) loadVendors(); }}
                            className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-800 focus:border-indigo-500 focus:outline-none bg-white cursor-pointer"
                          >
                            <option value="">{loadingVendors ? 'Loading vendors from backend...' : 'Select Vendor...'}</option>
                            {inventoryVendors.length > 0 ? (
                              inventoryVendors.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.name}
                                </option>
                              ))
                            ) : (
                              <option value="" disabled>{loadingVendors ? 'Fetching vendors...' : 'No vendors available'}</option>
                            )}
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="date"
                            value={row.expiry_date}
                            onChange={(e) => handleUpdateBulkRow(row.id, 'expiry_date', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-800 focus:border-indigo-500 focus:outline-none bg-white"
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveBulkRow(row.id)}
                            disabled={bulkItemsRows.length <= 1}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Remove row"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Summary Bar & Submit Controls */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-neutral-100 bg-neutral-50 p-4 rounded-xl">
                <div className="flex items-center gap-4 text-xs">
                  <div>
                    <span className="text-neutral-500 font-medium">Items to Add:</span>{' '}
                    <span className="font-bold font-mono text-neutral-900">{bulkItemsRows.length} items</span>
                  </div>
                  <div>
                    <span className="text-neutral-500 font-medium">Est. Total Stock Value:</span>{' '}
                    <span className="font-bold font-mono text-emerald-600">
                      Rs.{' '}
                      {bulkItemsRows
                        .reduce((acc, r) => acc + Number(r.quantity || 0) * Number(r.unit_cost || 0), 0)
                        .toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={handleAddBulkRow}
                    className="px-3.5 py-2 rounded-xl border border-neutral-300 text-neutral-700 hover:bg-neutral-100 text-xs font-bold transition-all cursor-pointer"
                  >
                    + Add Row
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBulkItemModal(false)}
                    className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-100 text-xs font-bold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bulkSaving}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white shadow-md cursor-pointer transition-all flex items-center gap-2 disabled:opacity-50"
                  >
                    {bulkSaving ? (
                      <>
                        <RefreshCw size={14} className="animate-spin" />
                        Saving Batch...
                      </>
                    ) : (
                      <>
                        <PackageCheck size={15} />
                        Save {bulkItemsRows.length} Items to Inventory
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </>
      )}

      {/* DRAWER / SHEET: ADD & EDIT INVENTORY ITEM */}
      <Sheet open={showItemModal} onOpenChange={(open) => { if (!open) setShowItemModal(false); }}>
        <SheetContent className="max-w-[min(38rem,calc(100vw-0.75rem))] sm:max-w-lg md:max-w-xl lg:max-w-2xl">
          <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300">
                <Package size={20} />
              </div>
              <div className="text-left">
                <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                  {itemModalMode === 'edit' ? 'Edit Inventory Item' : 'Add New Inventory Item'}
                </SheetTitle>
                <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                  {itemModalMode === 'edit' ? 'Update product details, pricing, and stock limits' : 'Enter product details, pricing, and stock limits'}
                </SheetDescription>
              </div>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4 py-4 text-xs font-medium">
            <form id="inventory-item-form" onSubmit={handleCreateOrUpdateItem} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Item Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. Paracetamol 500mg Tablet"
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                      SKU Code
                    </label>
                    <span className={`text-[10px] font-mono ${itemSku.length === 15 ? 'text-emerald-600 font-bold' : itemSku.length > 0 ? 'text-neutral-500 font-medium' : 'text-neutral-400'}`}>
                      {itemSku.length}/15
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={15}
                    value={itemSku}
                    onChange={(e) => setItemSku(e.target.value.slice(0, 15))}
                    placeholder="e.g. MED-PARA-500-001"
                    className="w-full px-3.5 py-2.5 font-mono border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                      Barcode (13 Digits)
                    </label>
                    <span className={`text-[10px] font-mono ${itemBarcode.length === 13 ? 'text-emerald-600 font-bold' : itemBarcode.length > 0 ? 'text-amber-600 font-semibold' : 'text-neutral-400'}`}>
                      {itemBarcode.length}/13
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={13}
                    inputMode="numeric"
                    pattern="[0-9]{13}"
                    value={itemBarcode}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 13);
                      setItemBarcode(digitsOnly);
                    }}
                    placeholder="e.g. 8901234567890"
                    className={`w-full px-3.5 py-2.5 font-mono border rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none transition-all ${itemBarcode.length > 0 && itemBarcode.length !== 13
                      ? 'border-amber-400 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20'
                      : itemBarcode.length === 13
                        ? 'border-emerald-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20'
                        : 'border-neutral-200 dark:border-white/10 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20'
                      }`}
                  />
                  {itemBarcode.length > 0 && itemBarcode.length !== 13 && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold block">Must be exactly 13 digits</span>
                  )}
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Category
                  </label>
                  <select
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all cursor-pointer"
                  >
                    <option value="">Select Category...</option>
                    <option value="Tablet">Tablet</option>
                    <option value="Capsule">Capsule</option>
                    <option value="Syrup">Syrup</option>
                    <option value="Injection">Injection</option>
                    <option value="Ointment">Ointment</option>
                    <option value="Pharmaceuticals">Pharmaceuticals</option>
                    <option value="Surgical Supplies">Surgical Supplies</option>
                    <option value="Lab Reagents">Lab Reagents</option>
                    <option value="PPE & Safety">PPE & Safety</option>
                    <option value="General Equipment">General Equipment</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Packaging Unit
                  </label>
                  <select
                    value={itemUnit}
                    onChange={(e) => setItemUnit(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all cursor-pointer"
                  >
                    <option value="">Select Packaging Unit...</option>
                    <option value="Box">Box</option>
                    <option value="Strips">Strips</option>
                    <option value="Vial">Vial</option>
                    <option value="Bottle">Bottle</option>
                    <option value="Pack">Pack</option>
                    <option value="Units">Units</option>
                    <option value="Pcs">Pcs</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="e.g. 250"
                    value={itemQuantity}
                    onChange={(e) => setItemQuantity(e.target.value)}
                    className="w-full px-3.5 py-2.5 font-mono border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Unit Cost (Rs.)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder="e.g. 45.50"
                    value={itemUnitPrice}
                    onChange={(e) => setItemUnitPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 font-mono border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Reorder Level
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="e.g. 50"
                    value={itemReorderLevel}
                    onChange={(e) => setItemReorderLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 font-mono border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={itemExpiryDate}
                    onChange={(e) => setItemExpiryDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 font-mono border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Department
                  </label>
                  <select
                    value={itemDepartmentId}
                    onChange={(e) => setItemDepartmentId(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all cursor-pointer"
                  >
                    <option value="">Select Department...</option>
                    {departments.length > 0 ? (
                      departments.map((d: any) => (
                        <option key={d.id || d.department_id} value={d.id || d.department_id}>
                          {d.name || d.department_name}
                        </option>
                      ))
                    ) : (
                      <option value="1">Pharmacy Department</option>
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Warehouse
                  </label>
                  <select
                    value={itemWarehouseId}
                    onChange={(e) => setItemWarehouseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all cursor-pointer"
                  >
                    <option value="">Select Warehouse...</option>
                    {warehouses.length > 0 ? (
                      warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))
                    ) : (
                      <option value="1">Medical store warehouse</option>
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Vendor
                  </label>
                  <select
                    value={itemVendorId}
                    onChange={(e) => setItemVendorId(e.target.value)}
                    onFocus={() => { if (vendors.length === 0) loadVendors(); }}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none transition-all cursor-pointer font-medium"
                  >
                    <option value="">{loadingVendors ? 'Loading vendors from backend...' : 'Select Vendor...'}</option>
                    {inventoryVendors.length > 0 ? (
                      inventoryVendors.map((v: any) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))
                    ) : (
                      <option value="" disabled>{loadingVendors ? 'Fetching vendors...' : 'No vendors available'}</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                  Description / Notes
                </label>
                <textarea
                  rows={3}
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  placeholder="e.g. Paracetamol 500mg tablets used for fever and mild to moderate pain relief..."
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:outline-none resize-none transition-all"
                />
              </div>
            </form>
          </SheetBody>

          <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={() => setShowItemModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="inventory-item-form"
              className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 active:scale-[0.98] rounded-xl shadow-md shadow-teal-600/20 transition-all cursor-pointer"
            >
              <span>{itemModalMode === 'edit' ? 'Update Inventory Item' : 'Create Inventory Item'}</span>
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* DRAWER / SHEET: VIEW INVENTORY ITEM DETAILS */}
      <Sheet open={showViewItemModal} onOpenChange={(open) => { if (!open) setShowViewItemModal(false); }}>
        <SheetContent className="max-w-[min(34rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg">
          <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300">
                <Package size={20} />
              </div>
              <div className="text-left">
                <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                  Inventory Item Details
                </SheetTitle>
                <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                  {viewItemData ? (viewItemData.sku || `SKU: ITEM-${viewItemData.id}`) : 'Stock & specification profile'}
                </SheetDescription>
              </div>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4 py-4 text-xs font-medium">
            {loadingViewItem ? (
              <div className="text-center py-6 text-neutral-400 text-xs font-medium">Loading item details...</div>
            ) : viewItemData ? (
              <div className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-100 dark:border-teal-900/40 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-teal-600 dark:text-teal-400">Item Name</span>
                    <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                      {viewItemData.is_active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-neutral-900 dark:text-white">{viewItemData.name}</div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block">SKU Code</span>
                    <span className="font-mono font-bold text-teal-600 dark:text-teal-400 text-xs">{viewItemData.sku || `ITEM-${viewItemData.id}`}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block">Barcode</span>
                    <span className="font-mono font-bold text-neutral-700 dark:text-neutral-300 text-xs">{viewItemData.barcode || '—'}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block">Category</span>
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-xs">{viewItemData.category || 'Tablet'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-neutral-400 block">Quantity</span>
                    <span className="font-mono font-bold text-neutral-800 dark:text-neutral-200 text-xs">{viewItemData.quantity ?? 0}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-neutral-400 block">Unit</span>
                    <span className="font-bold text-neutral-800 dark:text-neutral-200 text-xs">{viewItemData.unit || 'Box'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-neutral-400 block">Unit Cost</span>
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">Rs. {Number(viewItemData.unit_cost ?? viewItemData.unitPrice ?? 0).toFixed(2)}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-neutral-400 block">Reorder</span>
                    <span className="font-mono font-bold text-amber-600 dark:text-amber-400 text-xs">{viewItemData.reorder_level ?? 10}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-neutral-400 block">Expiry Date</span>
                    <span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200 text-[11px]">{viewItemData.expiry_date || '—'}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-neutral-400 block">Department</span>
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-[11px]">
                      {(() => {
                        if (viewItemData.department_name && viewItemData.department_name !== 'N/A') return viewItemData.department_name;
                        if (viewItemData.departmentName && viewItemData.departmentName !== 'N/A') return viewItemData.departmentName;
                        if (viewItemData.department && typeof viewItemData.department === 'object' && viewItemData.department.name) return viewItemData.department.name;
                        const dId = viewItemData.department_id || viewItemData.departmentId;
                        const found = departments.find((d: any) => String(d.id || d.department_id) === String(dId));
                        return found ? (found.name || found.department_name) : (dId ? `Department #${dId}` : 'Pharmacy Department');
                      })()}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-neutral-400 block">Warehouse</span>
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-[11px]">
                      {(() => {
                        if (viewItemData.warehouse_name && viewItemData.warehouse_name !== 'N/A') return viewItemData.warehouse_name;
                        if (viewItemData.warehouseName && viewItemData.warehouseName !== 'N/A') return viewItemData.warehouseName;
                        if (viewItemData.warehouse && typeof viewItemData.warehouse === 'object' && viewItemData.warehouse.name) return viewItemData.warehouse.name;
                        const wId = viewItemData.warehouse_id || viewItemData.warehouseId;
                        const found = warehouses.find((w: any) => String(w.id) === String(wId));
                        return found ? found.name : (wId ? `Warehouse #${wId}` : 'Medical store warehouse');
                      })()}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-neutral-400 block">Vendor</span>
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-[11px]">
                      {(() => {
                        if (viewItemData.vendor_name && viewItemData.vendor_name !== 'N/A') return viewItemData.vendor_name;
                        if (viewItemData.vendorName && viewItemData.vendorName !== 'N/A') return viewItemData.vendorName;
                        if (viewItemData.vendor && typeof viewItemData.vendor === 'object' && viewItemData.vendor.name) return viewItemData.vendor.name;
                        const vId = viewItemData.vendor_id || viewItemData.vendorId;
                        const found = vendors.find((v: any) => String(v.id) === String(vId));
                        return found ? found.name : 'Primary Pharma Supplier';
                      })()}
                    </span>
                  </div>
                </div>

                {viewItemData.description && (
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block">Description</span>
                    <span className="text-neutral-700 dark:text-neutral-300 text-xs">{viewItemData.description}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-neutral-400 text-xs font-medium">Item data unavailable.</div>
            )}
          </SheetBody>

          <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
            {viewItemData && (
              <button
                type="button"
                onClick={() => {
                  const target = viewItemData;
                  setShowViewItemModal(false);
                  openEditItem(target);
                }}
                className="px-4 py-2.5 text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-900/30 hover:bg-teal-100 dark:hover:bg-teal-900/50 rounded-xl transition-all cursor-pointer"
              >
                Edit Item
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowViewItemModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-white bg-neutral-800 hover:bg-neutral-900 dark:bg-neutral-700 dark:hover:bg-neutral-600 rounded-xl transition-all cursor-pointer"
            >
              Close
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* Restock Inventory Item Modal (Inward Stock Movement) */}
      {showRestockModal && restockItem && (
        <>
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40" onClick={() => setShowRestockModal(false)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[92vh] overflow-y-auto w-[92%] sm:w-[520px] z-50 rounded-2xl border border-amber-200 bg-white p-6 shadow-2xl text-neutral-800">
            <div className="flex items-center justify-between mb-4 border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs">
                  <PackageCheck size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
                    Restock Inventory Item
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRestockModal(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleRestockSubmit} className="space-y-4">
              {/* Item Details Summary */}
              <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 font-semibold">Item:</span>
                  <span className="font-bold text-neutral-900 text-right">{restockItem.name}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-neutral-200/60">
                  <div>
                    <span className="text-neutral-500">SKU: </span>
                    <span className="font-mono font-bold text-teal-600">{restockItem.sku || `ITEM-${restockItem.id}`}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-neutral-500">Category: </span>
                    <span className="font-semibold text-neutral-700">{restockItem.category || 'Pharmaceuticals'}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-neutral-500">Current Stock: </span>
                    <span className="font-mono font-bold text-amber-600">
                      {restockItem.quantity ?? restockItem.stock_quantity ?? restockItem.current_quantity ?? 0} {restockItem.unit || 'units'}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-neutral-500">Reorder Alert: </span>
                    <span className="font-mono font-semibold text-neutral-600">{restockItem.reorder_level ?? 10} {restockItem.unit || 'units'}</span>
                  </div>
                </div>
              </div>

              {/* Movement Type Indicator */}
              <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-emerald-800 font-bold">
                  <ArrowDownLeft size={16} className="text-emerald-600" />
                  <span>Transaction Type: INWARD (+ Restock)</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                  STOCK IN
                </span>
              </div>

              {/* Add Quantity Input */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-neutral-500 block space-y-1">
                  Add Quantity ({restockItem.unit || 'Units'}) *
                  <input
                    type="number"
                    required
                    min={1}
                    value={restockAddQuantity}
                    onChange={(e) => setRestockAddQuantity(Math.max(1, Number(e.target.value)))}
                    placeholder="e.g. 50"
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-bold text-neutral-900 focus:outline-none focus:border-amber-500 shadow-xs font-mono"
                  />
                </label>
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between text-xs">
                  <span className="text-amber-900 font-semibold">Projected New Total Stock:</span>
                  <strong className="font-mono text-sm font-extrabold text-emerald-700">
                    {Number(restockItem.quantity ?? restockItem.stock_quantity ?? restockItem.current_quantity ?? 0) + Number(restockAddQuantity || 0)} {restockItem.unit || 'units'}
                  </strong>
                </div>
              </div>

              {/* Unit Cost & Warehouse Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-[10px] font-bold uppercase text-neutral-500 block space-y-1">
                  Unit Cost (Rs.)
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={restockUnitCost}
                    onChange={(e) => setRestockUnitCost(Number(e.target.value))}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-800 focus:outline-none focus:border-amber-500 shadow-xs font-mono"
                  />
                </label>
                <label className="text-[10px] font-bold uppercase text-neutral-500 block space-y-1">
                  Target Warehouse
                  <select
                    value={restockWarehouseId}
                    onChange={(e) => setRestockWarehouseId(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-amber-500 shadow-xs cursor-pointer font-medium"
                  >
                    {warehouses.length > 0 ? (
                      warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))
                    ) : (
                      <option value="1">Medical store warehouse</option>
                    )}
                  </select>
                </label>
              </div>

              {/* Notes Input */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-neutral-500 block space-y-1">
                  Restock Reference / Notes
                  <input
                    type="text"
                    value={restockNotes}
                    onChange={(e) => setRestockNotes(e.target.value)}
                    placeholder="e.g. Monthly restock from vendor"
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-800 focus:outline-none focus:border-amber-500 shadow-xs"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100">
                <button
                  type="button"
                  onClick={() => setShowRestockModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRestock}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-xs font-bold text-white shadow-md disabled:opacity-50 cursor-pointer active:scale-95 transition-all"
                >
                  {submittingRestock ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      Recording Inward Transaction...
                    </>
                  ) : (
                    <>
                      <PackageCheck size={14} />
                      Confirm Inward Restock (+{restockAddQuantity} Units)
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* DRAWER / SHEET: CREATE & EDIT STOCK TRANSACTION / MOVEMENT */}
      <Sheet open={showTxModal} onOpenChange={(open) => { if (!open) setShowTxModal(false); }}>
        <SheetContent className="max-w-[min(38rem,calc(100vw-0.75rem))] sm:max-w-lg md:max-w-xl">
          <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                <ArrowDownUp size={20} />
              </div>
              <div className="text-left">
                <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                  {txModalMode === 'edit' ? 'Edit Stock Transaction' : 'Create Stock Transaction'}
                </SheetTitle>
                <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                  {txModalMode === 'edit'
                    ? 'Update stock movement entry, quantities, and reference audit'
                    : 'Record stock inward, outward, transfer, or audit adjustment'}
                </SheetDescription>
              </div>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4 py-4 text-xs font-medium">
            <form id="stock-transaction-form" onSubmit={handleCreateOrUpdateTx} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Item <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={txItemId}
                    onChange={(e) => {
                      const selectedId = e.target.value;
                      setTxItemId(selectedId);
                      const autoWh = getWarehouseForItem(selectedId);
                      if (autoWh?.id != null && autoWh.id !== '') {
                        setTxWarehouseId(autoWh.id);
                      }
                      const found = inventoryItems.find((i) => String(i.id) === String(selectedId)) ||
                        medicines.find((m) => String(m.id) === String(selectedId) || String(m.dbId) === String(selectedId));
                      if (found) {
                        const cost = Number(found.unit_cost ?? found.unitPrice ?? (found as any).price ?? 0);
                        if (cost > 0) {
                          setTxUnitCost(cost);
                        }
                      }
                    }}
                    onChange={(e) => {
                      const selectedId = e.target.value;
                      setTxItemId(selectedId);
                      const autoWh = getWarehouseForItem(selectedId);
                      if (autoWh?.id != null && autoWh.id !== '') {
                        setTxWarehouseId(autoWh.id);
                      }
                      const found = inventoryItems.find((i) => String(i.id) === String(selectedId)) ||
                        medicines.find((m) => String(m.id) === String(selectedId) || String(m.dbId) === String(selectedId));
                      if (found) {
                        const cost = Number(found.unit_cost ?? found.unitPrice ?? (found as any).price ?? 0);
                        if (cost > 0) {
                          setTxUnitCost(cost);
                        }
                      }
                    }}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all cursor-pointer font-medium"
                  >
                    {(() => {
                      const existingIds = new Set(inventoryItems.map((i) => String(i.id)));
                      const extraMeds = medicines.filter((m) => !existingIds.has(String(m.dbId || m.id)));
                      const allOptions = [
                        ...inventoryItems,
                        ...extraMeds.map((m) => ({
                          id: m.dbId || m.id,
                          name: m.name,
                          warehouse_id: (m as any).warehouse_id || (m as any).warehouseId,
                          unit_cost: (m as any).unit_price || m.price,
                        })),
                      ];
                      return allOptions.map((item) => {
                        const wh = getWarehouseForItem(item.id);
                        return (
                          <option key={item.id} value={item.id}>
                            {item.name} (ID: {item.id}){wh?.name ? ` — [${wh.name}]` : ''}
                          </option>
                        );
                      });
                    })()}
                    {(() => {
                      const existingIds = new Set(inventoryItems.map((i) => String(i.id)));
                      const extraMeds = medicines.filter((m) => !existingIds.has(String(m.dbId || m.id)));
                      const allOptions = [
                        ...inventoryItems,
                        ...extraMeds.map((m) => ({
                          id: m.dbId || m.id,
                          name: m.name,
                          warehouse_id: (m as any).warehouse_id || (m as any).warehouseId,
                          unit_cost: (m as any).unit_price || m.price,
                        })),
                      ];
                      return allOptions.map((item) => {
                        const wh = getWarehouseForItem(item.id);
                        return (
                          <option key={item.id} value={item.id}>
                            {item.name} (ID: {item.id}){wh?.name ? ` — [${wh.name}]` : ''}
                          </option>
                        );
                      });
                    })()}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Transaction Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all cursor-pointer font-medium"
                  >
                    <option value="INWARD">INWARD (+ Stock In)</option>
                    <option value="OUTWARD">OUTWARD (- Stock Out)</option>
                    <option value="ADJUSTMENT">ADJUSTMENT</option>
                    <option value="TRANSFER">TRANSFER</option>
                    <option value="RETURN">RETURN</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Quantity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={txQuantity}
                    onChange={(e) => setTxQuantity(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 font-mono border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Unit Cost (Rs.)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={txUnitCost}
                    onChange={(e) => setTxUnitCost(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 font-mono border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                      Source Warehouse
                    </label>
                    {(() => {
                      const wh = getWarehouseForItem(txItemId);
                      if (wh?.name) {
                        return (
                          <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold flex items-center gap-1">
                            ✓ Auto-fetched
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                      Source Warehouse
                    </label>
                    {(() => {
                      const wh = getWarehouseForItem(txItemId);
                      if (wh?.name) {
                        return (
                          <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold flex items-center gap-1">
                            ✓ Auto-fetched
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </div>
                  <select
                    value={txWarehouseId}
                    onChange={(e) => setTxWarehouseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all cursor-pointer font-medium"
                  >
                    {warehouses.length > 0 ? (
                      warehouses.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))
                    ) : (
                      <option value="1">Medical store warehouse</option>
                    )}
                    {txWarehouseId && !warehouses.some((w) => String(w.id) === String(txWarehouseId)) && (
                      <option value={txWarehouseId}>
                        {getWarehouseForItem(txItemId)?.name || `Warehouse #${txWarehouseId}`}
                      </option>
                    )}
                    {txWarehouseId && !warehouses.some((w) => String(w.id) === String(txWarehouseId)) && (
                      <option value={txWarehouseId}>
                        {getWarehouseForItem(txItemId)?.name || `Warehouse #${txWarehouseId}`}
                      </option>
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Target Warehouse (for Transfers)
                  </label>
                  <select
                    value={txTargetWarehouseId}
                    onChange={(e) => setTxTargetWarehouseId(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all cursor-pointer font-medium"
                  >
                    <option value="">None / N/A</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Reference Type
                  </label>
                  <select
                    value={txReferenceType}
                    onChange={(e) => setTxReferenceType(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all cursor-pointer font-medium"
                  >
                    <option value="PURCHASE_ORDER">PURCHASE_ORDER</option>
                    <option value="ADJUSTMENT">ADJUSTMENT</option>
                    <option value="SALE_INVOICE">SALE_INVOICE</option>
                    <option value="STOCK_TRANSFER">STOCK_TRANSFER</option>
                    <option value="DISPOSAL">DISPOSAL</option>
                    <option value="AUDIT">AUDIT</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Reference ID
                  </label>
                  <input
                    type="number"
                    value={txReferenceId}
                    onChange={(e) => setTxReferenceId(e.target.value)}
                    placeholder="e.g. 1001"
                    className="w-full px-3.5 py-2.5 font-mono border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                  Notes / Audit Trail
                </label>
                <textarea
                  rows={3}
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder="e.g. Received new stock of Paracetamol tablets from vendor"
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none resize-none transition-all"
                />
              </div>

              {/* Calculated Value Preview Banner */}
              <div className="p-3.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 flex items-center justify-between text-xs">
                <span className="text-neutral-600 dark:text-neutral-300 font-medium">Calculated Movement Value:</span>
                <span className="font-mono font-bold text-purple-700 dark:text-purple-300 text-sm">
                  Rs. {(Number(txQuantity || 0) * Number(txUnitCost || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </form>
          </SheetBody>

          <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={() => setShowTxModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="stock-transaction-form"
              className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 active:scale-[0.98] rounded-xl shadow-md shadow-purple-600/20 transition-all cursor-pointer"
            >
              <span>{txModalMode === 'edit' ? 'Update Stock Transaction' : 'Create Stock Transaction'}</span>
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* DRAWER / SHEET: VIEW STOCK TRANSACTION DETAILS */}
      <Sheet open={showViewTxModal} onOpenChange={(open) => { if (!open) setShowViewTxModal(false); }}>
        <SheetContent className="max-w-[min(34rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg">
          <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                <Receipt size={20} />
              </div>
              <div className="text-left">
                <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                  Stock Transaction Details
                </SheetTitle>
                <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                  {viewTxData ? (viewTxData.transaction_number || `#TX-${viewTxData.id}`) : 'Stock ledger movement profile'}
                </SheetDescription>
              </div>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4 py-4 text-xs font-medium">
            {loadingViewTx ? (
              <div className="text-center py-6 text-neutral-400 text-xs font-medium">Loading transaction details...</div>
            ) : viewTxData ? (
              <div className="space-y-3.5">
                <div className="p-3.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold text-purple-600 dark:text-purple-400">Transaction Ref</span>
                    <span className="inline-flex px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 uppercase">
                      {viewTxData.transaction_type || 'INWARD'}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-neutral-900 dark:text-white font-mono">
                    {viewTxData.transaction_number || `#TX-${viewTxData.id}`}
                  </div>
                </div>

                {(() => {
                  const itemId = viewTxData.item_id || viewTxData.itemId;
                  const foundItem = inventoryItems.find((i: any) => String(i.id) === String(itemId));
                  const foundMed = medicines.find((m: any) => String(m.id) === String(itemId));
                  const foundTx = transactions.find((t: any) => String(t.id) === String(viewTxData.id) || String(t.item_id) === String(itemId));

                  const resolvedItemName =
                    (viewTxData.item_name && viewTxData.item_name !== 'N/A' && viewTxData.item_name) ||
                    (viewTxData.itemName && viewTxData.itemName !== 'N/A' && viewTxData.itemName) ||
                    (viewTxData.item && typeof viewTxData.item === 'object' && viewTxData.item.name) ||
                    foundItem?.name ||
                    foundMed?.name ||
                    foundTx?.item_name ||
                    (itemId ? `Item #${itemId}` : 'Unassigned Item');

                  const resolvedWarehouse = (() => {
                    const wId = viewTxData.warehouse_id || viewTxData.warehouseId;
                    const targetWhId = viewTxData.target_warehouse_id || viewTxData.targetWarehouseId;

                    const getWarehouseTitle = (id: any) => {
                      if (!id && id !== 0) return '';
                      const found = warehouses.find((w: any) => String(w.id) === String(id));
                      if (found?.name) return found.name;
                      const warehouseFallbackMap: Record<string, string> = {
                        '1': 'Medical store warehouse',
                        '2': 'Emergency Pharmacy Depot',
                        '3': 'Laboratory warehouse',
                        '4': 'Surgical Supplies Depot',
                        '5': 'Inventory Warehouse',
                        '6': 'Main Pharmacy Warehouse',
                        '25': 'Central Medical Warehouse',
                        '26': 'Cold WearHouse West',
                      };
                      return warehouseFallbackMap[String(id)] || `Warehouse #${id}`;
                    };

                    const foundTxWh = transactions.find((t: any) => String(t.id) === String(viewTxData.id) || String(t.warehouse_id) === String(wId));

                    let sourceName =
                      (viewTxData.warehouse_name && viewTxData.warehouse_name !== 'N/A' && viewTxData.warehouse_name) ||
                      (viewTxData.warehouseName && viewTxData.warehouseName !== 'N/A' && viewTxData.warehouseName) ||
                      (viewTxData.warehouse && typeof viewTxData.warehouse === 'object' && viewTxData.warehouse.name) ||
                      foundTxWh?.warehouse_name ||
                      getWarehouseTitle(wId) ||
                      'Medical store warehouse';

                    let display = sourceName;
                    if (viewTxData.transaction_type === 'TRANSFER' && targetWhId) {
                      const targetName = getWarehouseTitle(targetWhId);
                      display = `${sourceName} → ${targetName}`;
                    }

                    const foundWh = warehouses.find((w: any) => String(w.id) === String(wId));
                    return {
                      name: display,
                      id: wId,
                      code: foundWh?.code,
                    };
                  })();

                  return (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-neutral-400 block">Item Name</span>
                          <span className="font-bold text-neutral-900 dark:text-white text-xs block leading-snug break-words" title={resolvedItemName}>
                            {resolvedItemName}
                          </span>
                          {itemId && (
                            <span className="text-[10px] text-neutral-400 font-mono block">Item ID: {itemId}</span>
                          )}
                        </div>
                        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-neutral-400 block">Quantity</span>
                          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">{viewTxData.quantity}</span>
                        </div>
                      </div>
                      {(() => {
                        const itemId = viewTxData.item_id || viewTxData.itemId;
                        const foundItem = inventoryItems.find((i: any) => String(i.id) === String(itemId));
                        const foundMed = medicines.find((m: any) => String(m.id) === String(itemId));
                        const foundTx = transactions.find((t: any) => String(t.id) === String(viewTxData.id) || String(t.item_id) === String(itemId));

                        const resolvedItemName =
                          (viewTxData.item_name && viewTxData.item_name !== 'N/A' && viewTxData.item_name) ||
                          (viewTxData.itemName && viewTxData.itemName !== 'N/A' && viewTxData.itemName) ||
                          (viewTxData.item && typeof viewTxData.item === 'object' && viewTxData.item.name) ||
                          foundItem?.name ||
                          foundMed?.name ||
                          foundTx?.item_name ||
                          (itemId ? `Item #${itemId}` : 'Unassigned Item');

                        const resolvedWarehouse = (() => {
                          const wId = viewTxData.warehouse_id || viewTxData.warehouseId;
                          const targetWhId = viewTxData.target_warehouse_id || viewTxData.targetWarehouseId;

                          const getWarehouseTitle = (id: any) => {
                            if (!id && id !== 0) return '';
                            const found = warehouses.find((w: any) => String(w.id) === String(id));
                            if (found?.name) return found.name;
                            const warehouseFallbackMap: Record<string, string> = {
                              '1': 'Medical store warehouse',
                              '2': 'Emergency Pharmacy Depot',
                              '3': 'Laboratory warehouse',
                              '4': 'Surgical Supplies Depot',
                              '5': 'Inventory Warehouse',
                              '6': 'Main Pharmacy Warehouse',
                              '25': 'Central Medical Warehouse',
                              '26': 'Cold WearHouse West',
                            };
                            return warehouseFallbackMap[String(id)] || `Warehouse #${id}`;
                          };

                          const foundTxWh = transactions.find((t: any) => String(t.id) === String(viewTxData.id) || String(t.warehouse_id) === String(wId));

                          let sourceName =
                            (viewTxData.warehouse_name && viewTxData.warehouse_name !== 'N/A' && viewTxData.warehouse_name) ||
                            (viewTxData.warehouseName && viewTxData.warehouseName !== 'N/A' && viewTxData.warehouseName) ||
                            (viewTxData.warehouse && typeof viewTxData.warehouse === 'object' && viewTxData.warehouse.name) ||
                            foundTxWh?.warehouse_name ||
                            getWarehouseTitle(wId) ||
                            'Medical store warehouse';

                          let display = sourceName;
                          if (viewTxData.transaction_type === 'TRANSFER' && targetWhId) {
                            const targetName = getWarehouseTitle(targetWhId);
                            display = `${sourceName} → ${targetName}`;
                          }

                          const foundWh = warehouses.find((w: any) => String(w.id) === String(wId));
                          return {
                            name: display,
                            id: wId,
                            code: foundWh?.code,
                          };
                        })();

                        return (
                          <>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Item Name</span>
                                <span className="font-bold text-neutral-900 dark:text-white text-xs block leading-snug break-words" title={resolvedItemName}>
                                  {resolvedItemName}
                                </span>
                                {itemId && (
                                  <span className="text-[10px] text-neutral-400 font-mono block">Item ID: {itemId}</span>
                                )}
                              </div>
                              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Quantity</span>
                                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs">{viewTxData.quantity}</span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Unit Cost</span>
                                <span className="font-mono font-bold text-neutral-800 dark:text-neutral-200 text-xs">Rs. {Number(viewTxData.unit_cost || 0).toFixed(2)}</span>
                              </div>
                              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Total Value</span>
                                <span className="font-mono font-bold text-purple-700 dark:text-purple-300 text-xs">Rs. {(Number(viewTxData.quantity || 0) * Number(viewTxData.unit_cost || 0)).toFixed(2)}</span>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Unit Cost</span>
                                <span className="font-mono font-bold text-neutral-800 dark:text-neutral-200 text-xs">Rs. {Number(viewTxData.unit_cost || 0).toFixed(2)}</span>
                              </div>
                              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Total Value</span>
                                <span className="font-mono font-bold text-purple-700 dark:text-purple-300 text-xs">Rs. {(Number(viewTxData.quantity || 0) * Number(viewTxData.unit_cost || 0)).toFixed(2)}</span>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Warehouse Name</span>
                                <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-xs block leading-snug break-words" title={resolvedWarehouse.name}>
                                  {resolvedWarehouse.name}
                                </span>
                                {resolvedWarehouse.id && (
                                  <span className="text-[10px] text-neutral-400 font-mono block">
                                    Warehouse ID: {resolvedWarehouse.id}{resolvedWarehouse.code ? ` • ${resolvedWarehouse.code}` : ''}
                                  </span>
                                )}
                              </div>
                              <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                                <span className="text-[10px] uppercase font-bold text-neutral-400 block">Reference</span>
                                <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-xs">{viewTxData.reference_type || 'PURCHASE_ORDER'} {viewTxData.reference_id ? `#${viewTxData.reference_id}` : ''}</span>
                              </div>
                            </div>
                          </>
                        );
                      })()}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-neutral-400 block">Warehouse Name</span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-xs block leading-snug break-words" title={resolvedWarehouse.name}>
                            {resolvedWarehouse.name}
                          </span>
                          {resolvedWarehouse.id && (
                            <span className="text-[10px] text-neutral-400 font-mono block">
                              Warehouse ID: {resolvedWarehouse.id}{resolvedWarehouse.code ? ` • ${resolvedWarehouse.code}` : ''}
                            </span>
                          )}
                        </div>
                        <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                          <span className="text-[10px] uppercase font-bold text-neutral-400 block">Reference</span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200 text-xs">{viewTxData.reference_type || 'PURCHASE_ORDER'} {viewTxData.reference_id ? `#${viewTxData.reference_id}` : ''}</span>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {viewTxData.notes && (
                  <div className="p-3 rounded-xl bg-neutral-50 dark:bg-white/[0.03] border border-neutral-100 dark:border-white/10 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-neutral-400 block">Notes / Audit Trail</span>
                    <span className="text-neutral-700 dark:text-neutral-300 text-xs">{viewTxData.notes}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-6 text-neutral-400 text-xs font-medium">Transaction data unavailable.</div>
            )}
          </SheetBody>

          <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
            {viewTxData && (
              <button
                type="button"
                onClick={() => {
                  const target = viewTxData;
                  setShowViewTxModal(false);
                  openEditTx(target);
                }}
                className="px-4 py-2.5 text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-100 dark:hover:bg-purple-900/50 rounded-xl transition-all cursor-pointer"
              >
                Edit Transaction
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowViewTxModal(false)}
              className="px-4 py-2.5 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            >
              Close
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </ResponsiveLayout>
  );
}
