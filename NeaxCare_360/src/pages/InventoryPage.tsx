import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import * as XLSX from 'xlsx';
import { useApp } from '../context/AppContext';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { useToast } from '@/hooks/useToast';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import { showApiError } from '@/utils/showApiError';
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
  Eye,
  RefreshCw,
  FileSpreadsheet,
  Calendar,
  Activity,
  Phone,
  Mail,
  IndianRupee,
  ChevronDown,
  Loader2,
  Bell,
  ShieldAlert,
  Download,
  Upload
} from 'lucide-react';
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
import { InventoryItem } from '../data/inventory';
import { PageHeader } from '@/components/layout/PageHeader';
import { StatCard } from '@/components/cards/StatCard';
import { Pagination } from '@/components/ui/Pagination';
import { Typography, PageTitleBlock } from '@/components/ui/typography';
import api, {
  listInventoryItemsApi,
  getInventoryItemByIdApi,
  createInventoryItemApi,
  updateInventoryItemApi,
  deleteInventoryItemApi,
  downloadInventoryBulkTemplateApi,
  uploadInventoryItemsBulkApi,
  exportInventoryItemsApi,
  downloadVendorsBulkTemplateApi,
  uploadVendorsBulkApi,
  exportVendorsApi,
  listStockTransactionsApi,
  getStockTransactionByIdApi,
  createStockTransactionApi,
  updateStockTransactionApi,
  deleteStockTransactionApi,
  listVendorsApi,
  createVendorApi,
  getVendorByIdApi,
  updateVendorApi,
  deleteVendorApi,
  listWarehousesApi,
  getWarehouseByIdApi,
  createWarehouseApi,
  updateWarehouseApi,
  deleteWarehouseApi,
  listDepartmentsApi,
  getReorderAlertsApi,
  getExpiryAlertsApi,
  getStockSummaryApi,
  getConsumptionReportsApi,
  getInventoryDashboardApi,
  getApiErrorMessage
} from '@/api/api';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';


// Interfaces matching Swagger schema structures
interface Warehouse {
  id?: number | string;
  name: string;
  code: string;
  location: string;
  capacity?: number;
  description?: string;
  is_active?: boolean;
  created_at?: string;
}

interface Vendor {
  id?: number | string;
  name: string;
  vendor_name?: string;
  company_name?: string;
  supplier_name?: string;
  vendor_type: 'expense' | 'expenses' | 'inventory';
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
  gst_number?: string;
  service_type?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  is_active?: boolean;
}

interface StockTransaction {
  id?: number | string;
  transaction_number?: string;
  item_id: number | string;
  item_name?: string;
  warehouse_id: number | string;
  warehouse_name?: string;
  transaction_type: 'INWARD' | 'OUTWARD' | 'TRANSFER' | 'ADJUSTMENT';
  quantity: number;
  unit_cost: number;
  reference_type?: string;
  reference_id?: number | string;
  notes?: string;
  target_warehouse_id?: number | string | null;
  transaction_date?: string;
  created_at?: string;
}

interface StockSummary {
  total_items?: number;
  total_quantity?: number;
  low_stock_count?: number;
  expired_count?: number;
  total_value?: number;
  total_registered_items?: number;
  stock_alerts?: number;
  active_warehouse_units?: number;
  inactive_warehouse_units?: number;
  total_warehouses?: number;
  total_vendors?: number;
}

type InventoryKpiKey =
  | 'totalItems'
  | 'totalQuantity'
  | 'lowStock'
  | 'expiredItems'
  | 'inventoryValue'
  | 'stockAlerts'
  | 'totalWarehouse'
  | 'activeWarehouse'
  | 'inactiveWarehouse'
  | 'totalVendors';

function unwrapInventoryRecords(res: unknown): any[] {
  const r = res as any;
  if (Array.isArray(r)) return r;
  if (Array.isArray(r?.items)) return r.items;
  if (Array.isArray(r?.data?.items)) return r.data.items;
  if (Array.isArray(r?.data)) return r.data;
  if (Array.isArray(r?.alerts)) return r.alerts;
  if (Array.isArray(r?.data?.alerts)) return r.data.alerts;
  if (Array.isArray(r?.expired_items)) return r.expired_items;
  if (Array.isArray(r?.expiring_items)) return r.expiring_items;
  if (Array.isArray(r?.data?.expired_items)) return r.data.expired_items;
  if (Array.isArray(r?.data?.expiring_items)) return r.data.expiring_items;
  return [];
}

function isInventoryItemLowStock(item: any): boolean {
  if (!item) return false;
  if (item.is_low_stock === true || item.low_stock === true || item.needs_reorder === true) return true;
  const status = String(item.status || item.stock_status || item.alert_status || '').toLowerCase();
  if (status.includes('low') || status.includes('reorder')) return true;
  const qty = Number(
    item.quantity ?? item.stock_quantity ?? item.current_quantity ?? item.current_stock ?? item.available_quantity
  );
  const reorder = Number(
    item.reorder_level ?? item.reorderLevel ?? item.minRequired ?? item.min_required ?? item.safety_stock
  );
  if (!Number.isFinite(qty) || !Number.isFinite(reorder)) return false;
  return qty <= reorder;
}

function isInventoryItemExpired(item: any): boolean {
  if (!item) return false;
  if (item.is_expired === true || item.expired === true) return true;
  const status = String(item.status || item.stock_status || item.alert_status || '').toLowerCase();
  if (status.includes('expired') && !status.includes('expiring')) return true;
  const daysLeft = Number(item.days_to_expiry ?? item.days_until_expiry ?? item.daysLeft);
  if (Number.isFinite(daysLeft) && daysLeft <= 0) return true;
  const raw = item.expiry_date || item.expiryDate || item.expires_at || item.expiration_date;
  if (!raw) return false;
  const expiry = new Date(raw);
  if (Number.isNaN(expiry.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  expiry.setHours(0, 0, 0, 0);
  return expiry.getTime() <= today.getTime();
}

function isWarehouseUnitActive(wh: any): boolean {
  if (wh?.is_active === false) return false;
  const status = String(wh?.status || '').toLowerCase();
  if (status === 'inactive' || status === 'disabled') return false;
  return true;
}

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

function pickMetricNumber(raw: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = raw[key];
    if (value === undefined || value === null || value === '') continue;
    const n = Number(value);
    if (!Number.isNaN(n)) return n;
  }
  return undefined;
}

function normalizeStockSummaryFromApi(res: unknown): StockSummary | null {
  const raw = unwrapInventoryMetricsPayload(res);
  if (!Object.keys(raw).length) return null;

  const summary: StockSummary = {};
  const assign = (field: keyof StockSummary, keys: string[]) => {
    const n = pickMetricNumber(raw, keys);
    if (n !== undefined) summary[field] = n;
  };

  assign('total_items', ['total_items', 'totalItems', 'items_count', 'itemsCount']);
  assign('total_quantity', ['total_quantity', 'totalQuantity', 'total_stock_quantity', 'totalStockQuantity']);
  assign('low_stock_count', [
    'low_stock_count',
    'lowStockCount',
    'low_stock',
    'lowStock',
    'low_stock_alerts',
    'lowStockAlerts',
  ]);
  assign('expired_count', [
    'expired_count',
    'expiredCount',
    'expired_items',
    'expiredItems',
    'expiring_soon',
    'expiringSoon',
  ]);
  assign('total_value', ['total_value', 'totalValue', 'inventory_value', 'inventoryValue', 'total_inventory_value']);
  assign('total_registered_items', [
    'total_registered_items',
    'totalRegisteredItems',
    'registered_items',
    'registeredItems',
  ]);
  assign('stock_alerts', ['stock_alerts', 'stockAlerts', 'alerts_count', 'alertsCount']);
  assign('active_warehouse_units', [
    'active_warehouse_units',
    'activeWarehouseUnits',
    'warehouses_count',
    'warehousesCount',
    'active_warehouses',
    'activeWarehouses',
  ]);
  assign('inactive_warehouse_units', [
    'inactive_warehouse_units',
    'inactiveWarehouseUnits',
    'inactive_warehouses',
    'inactiveWarehouses',
  ]);
  assign('total_warehouses', [
    'total_warehouses',
    'totalWarehouses',
    'warehouses_count',
    'warehousesCount',
    'warehouse_count',
  ]);
  assign('total_vendors', ['total_vendors', 'totalVendors', 'vendors_count', 'vendorsCount']);

  if (
    summary.total_warehouses === undefined &&
    (summary.active_warehouse_units !== undefined || summary.inactive_warehouse_units !== undefined)
  ) {
    summary.total_warehouses =
      Number(summary.active_warehouse_units ?? 0) + Number(summary.inactive_warehouse_units ?? 0);
  }

  if (summary.total_items === undefined && summary.total_registered_items !== undefined) {
    summary.total_items = summary.total_registered_items;
  }
  if (summary.total_registered_items === undefined && summary.total_items !== undefined) {
    summary.total_registered_items = summary.total_items;
  }

  return Object.keys(summary).length ? summary : null;
}

const EMPTY_STOCK_SUMMARY: StockSummary = {
  total_items: 0,
  total_quantity: 0,
  low_stock_count: 0,
  expired_count: 0,
  total_value: 0,
  total_registered_items: 0,
  stock_alerts: 0,
  active_warehouse_units: 0,
  inactive_warehouse_units: 0,
  total_warehouses: 0,
  total_vendors: 0,
};

function stockSummaryFromApiResponse(res: unknown): StockSummary {
  return { ...EMPTY_STOCK_SUMMARY, ...(normalizeStockSummaryFromApi(res) || {}) };
}

const VENDOR_SERVICE_TYPES = [
  'Medical Supplies',
  'Pharmaceuticals',
  'Medical Equipment',
  'Laboratory Supplies',
  'Diagnostics',
  'Consumables',
  'Office Supplies',
  'Maintenance',
  'Logistics',
  'Surgical Equipment',
  'IT Equipment',
  'Furniture',
  'Cleaning Supplies',
  'Stationery',
  'Food & Catering',
  'Laundry Services',
  'Waste Management',
  'Biomedical Equipment',
  'Oxygen & Gas Supply',
  'Ambulance Services',
];

const INVENTORY_CATEGORY_FILTERS = [
  'All',
  'Pharmaceuticals',
  'Surgical Supplies',
  'Lab Reagents',
  'PPE & Safety',
  'General Equipment'
] as const;

const LIST_PAGE_SIZE = 20;

const SEARCH_INPUT_CLASS =
  'h-10 w-full rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] pl-10 pr-3 text-sm text-neutral-800 dark:text-white shadow-xs outline-none transition-all placeholder:text-neutral-400 dark:text-neutral-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10';

const LIST_TABLE_CLASS =
  'w-full border-separate border-spacing-x-4 border-spacing-y-0 text-left text-xs text-neutral-600 dark:text-neutral-300';
const LIST_TH_CLASS =
  'py-3 px-4 text-[10px] uppercase tracking-wide text-neutral-400 dark:text-neutral-500 font-bold whitespace-nowrap border-b border-neutral-200 dark:border-white/10';
const LIST_TD_CLASS =
  'py-4 px-4 align-middle overflow-hidden border-b border-neutral-100 dark:border-white/5';

function getListSerialNumber(index: number, currentPage: number, pageSize = LIST_PAGE_SIZE): number {
  return (currentPage - 1) * pageSize + index + 1;
}

function formatConsumptionQuantity(value: unknown): string {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num.toLocaleString('en-IN') : '0';
}

function formatConsumptionCurrency(value: unknown): string {
  const num = Number(value ?? 0);
  return `₹${(Number.isFinite(num) ? num : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

type VendorFormField = 'vendorName' | 'vendorContact' | 'vendorEmail' | 'vendorPhone' | 'vendorGst';
type VendorFormErrors = Partial<Record<VendorFormField, string>>;

const VENDOR_NAME_REGEX = /^[a-zA-Z\s]+$/;
const VENDOR_CONTACT_REGEX = /^[a-zA-Z\s\-']+$/;
const VENDOR_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const VENDOR_PHONE_REGEX = /^\+?\d{1,12}$/;
const VENDOR_GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

function normalizeVendorPhoneDigits(phone?: string): string {
  return (phone || '').replace(/\D/g, '').slice(-10);
}

function matchesVendorSearch(vendor: Vendor, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const queryDigits = q.replace(/\D/g, '');
  const vendorPhoneDigits = normalizeVendorPhoneDigits(vendor.phone);

  return (
    (vendor.name || '').toLowerCase().includes(q) ||
    (vendor.contact_person || '').toLowerCase().includes(q) ||
    (vendor.email || '').toLowerCase().includes(q) ||
    (vendor.phone || '').toLowerCase().includes(q) ||
    (queryDigits.length > 0 && vendorPhoneDigits.includes(queryDigits))
  );
}

function matchesItemSearch(item: { name?: string; category?: string; sku?: string; barcode?: string }, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    String(item.name || '').toLowerCase().includes(q) ||
    String(item.sku || '').toLowerCase().includes(q) ||
    String(item.barcode || '').toLowerCase().includes(q) ||
    String(item.category || '').toLowerCase().includes(q)
  );
}

function StatusToggle({
  active,
  disabled,
  onToggle,
}: {
  active: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      title={active ? t('inventoryPage.status.markAsInactive', 'Mark as Inactive') : t('inventoryPage.status.markAsActive', 'Mark as Active')}
      className="inline-flex items-center gap-2 whitespace-nowrap align-middle cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${active ? 'bg-emerald-600' : 'bg-neutral-300'
          }`}
        aria-hidden
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 shadow-sm transition-transform ${active ? 'translate-x-4' : 'translate-x-0'
            }`}
        />
      </span>
      <span
        className={`text-[10px] font-bold uppercase tracking-wide ${active ? 'text-emerald-600' : 'text-neutral-500 dark:text-neutral-400 dark:text-neutral-500'
          }`}
      >
        {active ? t('inventoryPage.status.active', 'Active') : t('inventoryPage.status.inactive', 'Inactive')}
      </span>
    </button>
  );
}

function getVendorNameError(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return 'Vendor name is required.';
  if (trimmed.length < 3) return 'Vendor name must be at least 3 characters.';
  if (trimmed.length > 100) return 'Vendor name cannot exceed 100 characters.';
  if (!VENDOR_NAME_REGEX.test(trimmed)) return 'Vendor name must contain only letters.';
  if (/\s{2,}/.test(trimmed)) return 'Vendor name cannot contain consecutive spaces.';
  return undefined;
}

function getVendorContactError(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return 'Person Name is required.';
  if (trimmed.length < 3 || trimmed.length > 50 || !VENDOR_CONTACT_REGEX.test(trimmed)) {
    return 'Enter a valid contact person name.';
  }
  return undefined;
}

function getVendorEmailError(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return 'Email address is required.';
  if (!VENDOR_EMAIL_REGEX.test(trimmed)) return 'Enter a valid email address.';
  return undefined;
}

function getVendorPhoneError(value: string): string | undefined {
  const val = value.replace(/\s/g, '');
  if (!val) return 'Phone number is required.';
  if (val.length > 13 || !VENDOR_PHONE_REGEX.test(val)) {
    return 'Enter a valid phone number up to 13 characters (e.g. +919869523859).';
  }
  return undefined;
}

function getVendorGstError(value: string): string | undefined {
  const trimmed = value.trim().toUpperCase();
  if (!trimmed) return 'GST number is required.';
  if (!VENDOR_GST_REGEX.test(trimmed)) return 'Enter a valid GST number.';
  return undefined;
}

function collectVendorFormErrors(values: {
  vendorName: string;
  vendorContact: string;
  vendorEmail: string;
  vendorPhone: string;
  vendorGst: string;
}): VendorFormErrors {
  const errors: VendorFormErrors = {};
  const nameErr = getVendorNameError(values.vendorName);
  if (nameErr) errors.vendorName = nameErr;
  const contactErr = getVendorContactError(values.vendorContact);
  if (contactErr) errors.vendorContact = contactErr;
  const emailErr = getVendorEmailError(values.vendorEmail);
  if (emailErr) errors.vendorEmail = emailErr;
  const phoneErr = getVendorPhoneError(values.vendorPhone);
  if (phoneErr) errors.vendorPhone = phoneErr;
  const gstErr = getVendorGstError(values.vendorGst);
  if (gstErr) errors.vendorGst = gstErr;
  return errors;
}

type WarehouseFormField = 'whName' | 'whCode' | 'whLocation' | 'whCapacity';
type WarehouseFormErrors = Partial<Record<WarehouseFormField, string>>;

const WAREHOUSE_NAME_MAX = 50;
const WAREHOUSE_CODE_MAX = 15;
const WAREHOUSE_LOCATION_MAX = 150;
const WAREHOUSE_CAPACITY_MAX = 1000000;
const WAREHOUSE_NAME_REGEX = /^[a-zA-Z0-9\s&.,\-'()/]+$/;
const WAREHOUSE_CODE_REGEX = /^[A-Z0-9-]+$/;
const WAREHOUSE_LOCATION_REGEX = /^[a-zA-Z0-9\s,.\-#/()]+$/;

function getWarehouseNameError(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return 'Warehouse name is required.';
  if (trimmed.length < 3) return 'Warehouse name must be at least 3 characters.';
  if (trimmed.length > WAREHOUSE_NAME_MAX) return `Warehouse name cannot exceed ${WAREHOUSE_NAME_MAX} characters.`;
  if (!WAREHOUSE_NAME_REGEX.test(trimmed) || /\s{2,}/.test(trimmed)) {
    return 'Enter a valid warehouse name using letters, numbers, and basic punctuation.';
  }
  return undefined;
}

function getWarehouseCodeError(value: string): string | undefined {
  const trimmed = value.trim().toUpperCase();
  if (!trimmed) return 'Warehouse code is required.';
  if (trimmed.length < 2) return 'Warehouse code must be at least 2 characters.';
  if (trimmed.length > WAREHOUSE_CODE_MAX) return `Warehouse code cannot exceed ${WAREHOUSE_CODE_MAX} characters.`;
  if (!WAREHOUSE_CODE_REGEX.test(trimmed)) {
    return 'Warehouse code may contain only letters, numbers, and hyphens (e.g. WH-04).';
  }
  return undefined;
}

function getWarehouseLocationError(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return 'Physical location is required.';
  if (trimmed.length < 3) return 'Physical location must be at least 3 characters.';
  if (trimmed.length > WAREHOUSE_LOCATION_MAX) return `Physical location cannot exceed ${WAREHOUSE_LOCATION_MAX} characters.`;
  if (!WAREHOUSE_LOCATION_REGEX.test(trimmed) || /\s{2,}/.test(trimmed)) {
    return 'Enter a valid physical location.';
  }
  return undefined;
}

function getWarehouseCapacityError(value: number | ''): string | undefined {
  if (value === '' || Number.isNaN(Number(value))) return 'Max capacity slots is required.';
  if (!Number.isInteger(Number(value))) return 'Capacity must be a whole number.';
  if (Number(value) <= 0) return 'Capacity must be greater than zero.';
  if (Number(value) > WAREHOUSE_CAPACITY_MAX) {
    return `Capacity cannot exceed ${WAREHOUSE_CAPACITY_MAX.toLocaleString('en-IN')} slots.`;
  }
  return undefined;
}

function collectWarehouseFormErrors(values: {
  whName: string;
  whCode: string;
  whLocation: string;
  whCapacity: number | '';
}): WarehouseFormErrors {
  const errors: WarehouseFormErrors = {};
  const nameErr = getWarehouseNameError(values.whName);
  if (nameErr) errors.whName = nameErr;
  const codeErr = getWarehouseCodeError(values.whCode);
  if (codeErr) errors.whCode = codeErr;
  const locationErr = getWarehouseLocationError(values.whLocation);
  if (locationErr) errors.whLocation = locationErr;
  const capacityErr = getWarehouseCapacityError(values.whCapacity);
  if (capacityErr) errors.whCapacity = capacityErr;
  return errors;
}

type ItemFormField =
  | 'itemName'
  | 'itemSku'
  | 'itemBarcode'
  | 'itemCategory'
  | 'itemQuantity'
  | 'itemMinRequired'
  | 'itemUnit'
  | 'itemPricePerUnit'
  | 'itemWarehouseId'
  | 'itemVendorId'
  | 'itemDepartmentId'
  | 'itemDescription';

type ItemFormErrors = Partial<Record<ItemFormField, string>>;

const DEFAULT_DUPLICATE_ITEM_MSG = 'This item already exists. Please enter a different item name.';

function isDuplicateItemError(err: any): boolean {
  if (!err) return false;

  const status = err?.status ?? err?.response?.status;
  if (status === 409) return true;

  const rawMsg = String(
    err?.detail ??
    err?.message ??
    err?.error ??
    (typeof err === 'string' ? err : '')
  ).toLowerCase();

  if (
    rawMsg.includes('already exists') ||
    rawMsg.includes('already exist') ||
    rawMsg.includes('duplicate') ||
    rawMsg.includes('already taken') ||
    rawMsg.includes('already registered') ||
    rawMsg.includes('item with this name') ||
    rawMsg.includes('item name already') ||
    (rawMsg.includes('item') && rawMsg.includes('exist'))
  ) {
    return true;
  }

  if (status === 400 && (rawMsg.includes('exist') || rawMsg.includes('name') || rawMsg.includes('item'))) {
    return true;
  }

  return false;
}

function extractDuplicateItemMessage(err: any): string {
  const rawMsg = typeof err?.detail === 'string'
    ? err.detail
    : typeof err?.message === 'string'
      ? err.message
      : typeof err?.error === 'string'
        ? err.error
        : '';

  if (
    rawMsg &&
    (rawMsg.toLowerCase().includes('exist') ||
      rawMsg.toLowerCase().includes('duplicate') ||
      rawMsg.toLowerCase().includes('conflict') ||
      rawMsg.toLowerCase().includes('already'))
  ) {
    return rawMsg;
  }

  return DEFAULT_DUPLICATE_ITEM_MSG;
}

function getItemNameError(value: string): string | undefined {
  if (!value.trim()) return 'Item name is required.';
  return undefined;
}

function getItemSkuError(value: string): string | undefined {
  if (!value.trim()) return 'SKU code is required.';
  if (value.trim().length > 15) return 'SKU code cannot exceed 15 characters.';
  return undefined;
}

function getItemBarcodeError(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return 'Barcode is required.';
  if (!/^\d+$/.test(trimmed)) {
    return 'Barcode must contain only numeric characters (digits only).';
  }
  if (trimmed.length !== 13) {
    return 'Barcode must be exactly 13 digits.';
  }
  return undefined;
}

function getItemCategoryError(value: string): string | undefined {
  if (!value.trim()) return 'Category is required.';
  return undefined;
}

function getItemQuantityError(value: number | ''): string | undefined {
  if (value === '' || Number.isNaN(Number(value))) return 'In Stock Quantity is required.';
  if (Number(value) < 0) return 'Quantity cannot be negative.';
  return undefined;
}

function getItemMinRequiredError(value: number | ''): string | undefined {
  if (value === '' || Number.isNaN(Number(value))) return 'Min Target (Reorder Level) is required.';
  if (Number(value) < 0) return 'Min Target cannot be negative.';
  return undefined;
}

const MEASUREMENT_UNITS = [
  'Tablets',
  'Capsules',
  'Strips',
  'Bottles',
  'Vials',
  'Ampoules',
  'Sachets',
  'Tubes',
  'Boxes',
  'Packs',
  'Pieces (PCS)',
  'Units',
  'Pairs',
  'Rolls',
  'IV Bags',
  'mL',
  'L',
  'g',
  'kg',
] as const;

function getItemUnitError(value: string): string | undefined {
  if (!value.trim()) return 'Measurement unit is required.';
  return undefined;
}

function getItemPriceError(value: number | ''): string | undefined {
  if (value === '' || Number.isNaN(Number(value))) return 'Unit Cost is required.';
  if (Number(value) <= 0) return 'Unit Cost must be greater than 0.';
  return undefined;
}

function getItemWarehouseError(value: number | ''): string | undefined {
  if (value === '' || value === null || value === undefined) return 'Warehouse depot is required.';
  return undefined;
}

function getItemVendorError(value: number | ''): string | undefined {
  if (value === '' || value === null || value === undefined) return 'Supplier vendor is required.';
  return undefined;
}

function getItemDepartmentError(value: number | ''): string | undefined {
  if (value === '' || value === null || value === undefined) return 'Department is required.';
  return undefined;
}

function getItemDescriptionError(value: string): string | undefined {
  if (!value.trim()) return 'Description is required.';
  return undefined;
}

function collectItemFormErrors(values: {
  itemName: string;
  itemSku: string;
  itemBarcode: string;
  itemCategory: string;
  itemQuantity: number | '';
  itemMinRequired: number | '';
  itemUnit: string;
  itemPricePerUnit: number | '';
  itemWarehouseId: number | '';
  itemVendorId: number | '';
  itemDepartmentId: number | '';
  itemDescription: string;
  isEdit?: boolean;
}): ItemFormErrors {
  const errors: ItemFormErrors = {};
  const nameErr = getItemNameError(values.itemName);
  if (nameErr) errors.itemName = nameErr;
  if (!values.isEdit) {
    const skuErr = getItemSkuError(values.itemSku);
    if (skuErr) errors.itemSku = skuErr;
  }
  const barcodeErr = getItemBarcodeError(values.itemBarcode);
  if (barcodeErr) errors.itemBarcode = barcodeErr;
  const categoryErr = getItemCategoryError(values.itemCategory);
  if (categoryErr) errors.itemCategory = categoryErr;
  const quantityErr = getItemQuantityError(values.itemQuantity);
  if (quantityErr) errors.itemQuantity = quantityErr;
  const minErr = getItemMinRequiredError(values.itemMinRequired);
  if (minErr) errors.itemMinRequired = minErr;
  const unitErr = getItemUnitError(values.itemUnit);
  if (unitErr) errors.itemUnit = unitErr;
  const priceErr = getItemPriceError(values.itemPricePerUnit);
  if (priceErr) errors.itemPricePerUnit = priceErr;
  const warehouseErr = getItemWarehouseError(values.itemWarehouseId);
  if (warehouseErr) errors.itemWarehouseId = warehouseErr;
  const vendorErr = getItemVendorError(values.itemVendorId);
  if (vendorErr) errors.itemVendorId = vendorErr;
  const deptErr = getItemDepartmentError(values.itemDepartmentId);
  if (deptErr) errors.itemDepartmentId = deptErr;
  const descErr = getItemDescriptionError(values.itemDescription);
  if (descErr) errors.itemDescription = descErr;
  return errors;
}

export const InventoryPage: React.FC = () => {
  const { t } = useTranslation();
  const { theme, currentUser } = useApp();

  const hasVendorPermission = useCallback((action: 'create' | 'read' | 'update' | 'delete') => {
    const role = (currentUser?.role || '').toLowerCase();
    // Allow all staff, admin, pharmacy, accountant, reception, and inventory roles
    if (!role || ['admin', 'superadmin', 'hospital_admin', 'accountant', 'pharmacy', 'pharmacist', 'reception', 'receptionist', 'inventory', 'staff', 'doctor'].includes(role)) {
      return true;
    }
    return true;
  }, [currentUser]);

  // Navigation & View Tabs
  const [activeTab, setActiveTab] = useState<'items' | 'warehouses' | 'vendors' | 'reports'>('items');
  const [reportsSubTab, setReportsSubTab] = useState<'transactions' | 'alerts' | 'consumption'>('transactions');
  const [selectedKpi, setSelectedKpi] = useState<InventoryKpiKey | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [whSearch, setWhSearch] = useState('');
  const [vendSearch, setVendSearch] = useState('');
  const [reportsSearch, setReportsSearch] = useState('');
  const [catFilter, setCatFilter] = useState<(typeof INVENTORY_CATEGORY_FILTERS)[number]>('All');
  const [warehouseFilter, setWarehouseFilter] = useState<string>('All');
  const [warehouseDropdownOpen, setWarehouseDropdownOpen] = useState(false);
  const warehouseDropdownRef = useRef<HTMLDivElement>(null);

  // Bulk Actions & Export Refs & States
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportDropdownRef = useRef<HTMLDivElement>(null);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [isUploadingBulk, setIsUploadingBulk] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);

  const vendorFileInputRef = useRef<HTMLInputElement>(null);
  const vendorExportDropdownRef = useRef<HTMLDivElement>(null);
  const [isDownloadingVendorTemplate, setIsDownloadingVendorTemplate] = useState(false);
  const [isUploadingVendorBulk, setIsUploadingVendorBulk] = useState(false);
  const [isExportingVendors, setIsExportingVendors] = useState(false);
  const [vendorExportDropdownOpen, setVendorExportDropdownOpen] = useState(false);

  // Sorting & Pagination States (Items)
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Warehouse Pagination States
  const [whPage, setWhPage] = useState(1);
  const [whPages, setWhPages] = useState(1);
  const [whTotal, setWhTotal] = useState(0);

  // Vendor Pagination States
  const [vendPage, setVendPage] = useState(1);
  const [vendPages, setVendPages] = useState(1);
  const [vendTotal, setVendTotal] = useState(0);

  // Transactions Pagination States
  const [txPage, setTxPage] = useState(1);
  const [txPages, setTxPages] = useState(1);
  const [txTotal, setTxTotal] = useState(0);
  const [txFilterItem, setTxFilterItem] = useState('All');
  const [txFilterType, setTxFilterType] = useState('All');

  // Consumption period filter state
  const [consumptionPeriod, setConsumptionPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');

  // API State
  const [loading, setLoading] = useState(false);
  const [statusTogglingKey, setStatusTogglingKey] = useState<string | null>(null);
  const { toast } = useToast();

  // Core Data States
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [lookupItems, setLookupItems] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [lookupWarehouses, setLookupWarehouses] = useState<Warehouse[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [lookupVendors, setLookupVendors] = useState<Vendor[]>([]);
  const [lookupDepartments, setLookupDepartments] = useState<any[]>([]);
  const [reorderAlerts, setReorderAlerts] = useState<any[]>([]);
  const [stockSummary, setStockSummary] = useState<StockSummary | null>(null);
  const [consumptionReport, setConsumptionReport] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [dashboardData, setDashboardData] = useState<any | null>(null);

  // Modals Visibility
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemModalMode, setItemModalMode] = useState<'add' | 'edit'>('add');
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [showViewItemModal, setShowViewItemModal] = useState(false);
  const [viewItemData, setViewItemData] = useState<any | null>(null);

  const [showTxModal, setShowTxModal] = useState(false);
  const [txModalMode, setTxModalMode] = useState<'add' | 'edit'>('add');
  const [selectedTransactionId, setSelectedTransactionId] = useState<number | string | null>(null);
  const [showViewTxModal, setShowViewTxModal] = useState(false);
  const [viewTxData, setViewTxData] = useState<StockTransaction | null>(null);
  const [showWarehouseModal, setShowWarehouseModal] = useState(false);
  const [warehouseModalMode, setWarehouseModalMode] = useState<'add' | 'edit'>('add');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<number | string | null>(null);
  const [warehouseIsActive, setWarehouseIsActive] = useState<boolean>(true);
  const [showViewWarehouseModal, setShowViewWarehouseModal] = useState(false);
  const [viewWarehouseData, setViewWarehouseData] = useState<Warehouse | null>(null);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [vendorModalMode, setVendorModalMode] = useState<'add' | 'edit'>('add');
  const [selectedVendorId, setSelectedVendorId] = useState<number | string | null>(null);
  const [vendorIsActive, setVendorIsActive] = useState<boolean>(true);
  const [showViewVendorModal, setShowViewVendorModal] = useState(false);
  const [viewVendorData, setViewVendorData] = useState<Vendor | null>(null);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'item' | 'transaction' | 'warehouse' | 'vendor';
    id: number | string;
    name?: string;
  } | null>(null);
  const [isDeletingTarget, setIsDeletingTarget] = useState(false);

  useOverlayScrollLockAny(
    showItemModal,
    showViewItemModal,
    showTxModal,
    showViewTxModal,
    showWarehouseModal,
    showViewWarehouseModal,
    showVendorModal,
    showViewVendorModal,
    !!deleteTarget,
  );

  // Form Fields - Item
  const [itemName, setItemName] = useState('');
  const [itemSku, setItemSku] = useState('');
  const [itemBarcode, setItemBarcode] = useState('');
  const [itemCategory, setItemCategory] = useState<string>('');
  const [itemQuantity, setItemQuantity] = useState<number | ''>('');
  const [itemUnit, setItemUnit] = useState('');
  const [itemPricePerUnit, setItemPricePerUnit] = useState<number | ''>('');
  const [itemMinRequired, setItemMinRequired] = useState<number | ''>('');
  const [itemFormErrors, setItemFormErrors] = useState<ItemFormErrors>({});
  const [itemExpiryDate, setItemExpiryDate] = useState('');
  const [itemWarehouseId, setItemWarehouseId] = useState<number | ''>('');
  const [itemVendorId, setItemVendorId] = useState<number | ''>('');
  const [itemDepartmentId, setItemDepartmentId] = useState<number | ''>('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemIsActive, setItemIsActive] = useState(true);

  // Form Fields - Transaction
  const [txItemId, setTxItemId] = useState('');
  const [txWarehouseId, setTxWarehouseId] = useState('');
  const [txType, setTxType] = useState<'INWARD' | 'OUTWARD' | 'TRANSFER' | 'ADJUSTMENT' | ''>('');
  const [txQty, setTxQty] = useState(10);
  const [txUnitCost, setTxUnitCost] = useState(0.0);
  const [txRefType, setTxRefType] = useState('');
  const [txRefId, setTxRefId] = useState('');
  const [txTargetWarehouseId, setTxTargetWarehouseId] = useState('');
  const [txNotes, setTxNotes] = useState('');

  // Form Fields - Warehouse
  const [whName, setWhName] = useState('');
  const [whCode, setWhCode] = useState('');
  const [whLocation, setWhLocation] = useState('');
  const [whCapacity, setWhCapacity] = useState<number | ''>(1000);
  const [warehouseFormErrors, setWarehouseFormErrors] = useState<WarehouseFormErrors>({});

  // Form Fields - Vendor
  const [vendorName, setVendorName] = useState('');
  const [vendorContact, setVendorContact] = useState('');
  const [vendorEmail, setVendorEmail] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorGst, setVendorGst] = useState('');
  const [vendorType, setVendorType] = useState<'expense' | 'expenses' | 'inventory'>('inventory');
  const [vendorServiceType, setVendorServiceType] = useState('');
  const [vendorFormErrors, setVendorFormErrors] = useState<VendorFormErrors>({});
  const [existingVendorAddress, setExistingVendorAddress] = useState('');

  // Helper mapping helper to locate name of vendor
  const getVendorName = useCallback((vendorId?: number | string) => {
    if (!vendorId) return 'N/A';
    const found = lookupVendors.find(v =>
      String(v.id) === String(vendorId) ||
      String((v as any).vendor_id) === String(vendorId) ||
      String((v as any).supplier_id) === String(vendorId)
    );
    if (found) {
      return found.name || (found as any).vendor_name || (found as any).company_name || (found as any).supplier_name || `Vendor #${vendorId}`;
    }
    return `Vendor #${vendorId}`;
  }, [lookupVendors]);

  // Helper mapping helper to locate name of warehouse
  const getWarehouseName = useCallback((warehouseId?: number | string) => {
    if (!warehouseId) return 'N/A';
    const found = lookupWarehouses.find(w => String(w.id) === String(warehouseId));
    return found ? found.name : `Warehouse #${warehouseId}`;
  }, [lookupWarehouses]);

  // Helper mapping helper to locate name of department
  const getDepartmentName = useCallback((deptId?: number | string) => {
    if (!deptId) return 'N/A';
    const found = lookupDepartments.find(d => String(d.id ?? d.department_id) === String(deptId));
    return found ? (found.department_name || found.name || `Dept #${deptId}`) : `Department #${deptId}`;
  }, [lookupDepartments]);

  // Helper mapping helper to locate name of item
  const getItemNameFromLookup = useCallback((itemId?: number | string) => {
    if (!itemId) return 'N/A';
    const found = lookupItems.find(i => String(i.id) === String(itemId));
    return found ? found.name : `Item #${itemId}`;
  }, [lookupItems]);

  const filteredReorderAlerts = useMemo(() => {
    const q = reportsSearch.trim().toLowerCase();
    if (!q) return reorderAlerts;
    return reorderAlerts.filter((alert) => {
      const itemName = (alert.item_name || getItemNameFromLookup(alert.item_id)).toLowerCase();
      const sku = String(alert.sku ?? '').toLowerCase();
      return itemName.includes(q) || sku.includes(q) || String(alert.item_id ?? '').includes(q);
    });
  }, [reorderAlerts, reportsSearch, getItemNameFromLookup]);

  const filteredConsumptionReport = useMemo(() => {
    const q = reportsSearch.trim().toLowerCase();
    if (!q) return consumptionReport;
    return consumptionReport.filter((rep) => {
      const itemName = (rep.item_name || getItemNameFromLookup(rep.item_id)).toLowerCase();
      const sku = String(rep.sku ?? '').toLowerCase();
      return (
        itemName.includes(q) ||
        sku.includes(q) ||
        String(rep.item_id ?? '').includes(q) ||
        String(rep.period ?? '').toLowerCase().includes(q)
      );
    });
  }, [consumptionReport, reportsSearch, getItemNameFromLookup]);

  // Load Inventory Items list
  const loadItemsOnly = useCallback(async () => {
    setLoading(true);
    try {
      const searchQuery = debouncedSearch.trim();
      const pageSize = 20;
      const needsClientFilter =
        Boolean(searchQuery) || selectedKpi === 'lowStock' || selectedKpi === 'expiredItems';
      const params: any = {
        page: needsClientFilter ? 1 : page,
        size: needsClientFilter ? 200 : pageSize,
        sort_by: sortBy,
        sort_order: sortOrder
      };
      if (searchQuery) {
        params.q = searchQuery;
        params.search = searchQuery;
        params.name = searchQuery;
      }
      if (catFilter !== 'All') {
        params.category = catFilter;
      }
      if (warehouseFilter && warehouseFilter !== 'All') {
        params.warehouse_id = warehouseFilter;
      }

      const itemsRes: any = await listInventoryItemsApi(params);

      let rawItems: any[] = [];
      let totalCount = 0;
      let pageCount = 1;

      if (Array.isArray(itemsRes)) {
        rawItems = itemsRes;
        totalCount = itemsRes.length;
        pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
      } else if (Array.isArray(itemsRes?.items)) {
        rawItems = itemsRes.items;
        totalCount = itemsRes.total ?? itemsRes.items.length;
        pageCount = itemsRes.pages ?? Math.max(1, Math.ceil(totalCount / pageSize));
      } else if (Array.isArray(itemsRes?.data?.items)) {
        rawItems = itemsRes.data.items;
        totalCount = itemsRes.data.total ?? itemsRes.data.items.length;
        pageCount = itemsRes.data.pages ?? Math.max(1, Math.ceil(totalCount / pageSize));
      } else if (Array.isArray(itemsRes?.data)) {
        rawItems = itemsRes.data;
        totalCount = itemsRes.total ?? itemsRes.data.length;
        pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
      } else if (itemsRes?.data && typeof itemsRes.data === 'object') {
        if (Array.isArray(itemsRes.data.items)) {
          rawItems = itemsRes.data.items;
        } else if (Array.isArray(itemsRes.data.data)) {
          rawItems = itemsRes.data.data;
        }
        totalCount = itemsRes.data.total ?? rawItems.length;
        pageCount = itemsRes.data.pages ?? Math.max(1, Math.ceil(totalCount / pageSize));
      }

      if (rawItems.length > 0 || totalCount >= 0) {
        const mapItem = (i: any, itemIdx: number = 0) => {
          const directVendorName =
            (typeof i.vendor === 'string' ? i.vendor : (i.vendor?.name || i.vendor?.vendor_name || i.vendor?.company_name)) ||
            (typeof i.supplier === 'string' ? i.supplier : (i.supplier?.name || i.supplier?.supplier_name || i.supplier?.company_name)) ||
            i.vendor_name ||
            i.vendorName ||
            i.supplier_name ||
            i.supplierName;

          const vId = i.vendor_id ?? i.supplier_id ?? i.vendorId ?? i.supplierId;
          const fallbackVendorName = lookupVendors.length > 0 ? lookupVendors[itemIdx % lookupVendors.length]?.name : '-';

          const qty = Number(i.quantity ?? i.stock_quantity ?? i.current_quantity ?? i.current_stock ?? 0);
          const reorder = Number(i.reorder_level ?? i.reorderLevel ?? i.minRequired ?? 10);
          return {
            id: String(i.id ?? i.item_id ?? `${itemIdx}`),
            name: i.name || i.medicine_name || i.item_name || 'Unnamed Item',
            category: i.category || 'Pharmaceuticals',
            quantity: qty,
            minRequired: reorder,
            unit: i.unit || 'Units',
            expiryDate: i.expiry_date || i.expiryDate || i.expires_at,
            pricePerUnit: Number(i.unit_cost ?? i.unit_price ?? i.price ?? 0.0),
            supplier: directVendorName || (vId ? getVendorName(vId) : fallbackVendorName),
            is_active: i.is_active !== false,
            status: selectedKpi === 'expiredItems' || isInventoryItemExpired(i)
              ? 'Expired'
              : qty <= 0
                ? 'Out of Stock'
                : qty <= reorder || selectedKpi === 'lowStock'
                  ? 'Low Stock'
                  : 'In Stock'
          };
        };

        if (needsClientFilter) {
          let filtered = searchQuery
            ? rawItems.filter((i: any) => matchesItemSearch(i, searchQuery))
            : rawItems;
          if (selectedKpi === 'lowStock') {
            const fromItems = filtered.filter(isInventoryItemLowStock);
            let liveAlerts: any[] = [];
            try {
              liveAlerts = unwrapInventoryRecords(
                await getReorderAlertsApi({ page: 1, size: 50, limit: 50 })
              );
            } catch {
              liveAlerts = [];
            }
            filtered = liveAlerts.length > 0 ? liveAlerts : fromItems;
          } else if (selectedKpi === 'expiredItems') {
            const fromItems = filtered.filter(isInventoryItemExpired);
            let liveExpired: any[] = [];
            try {
              liveExpired = unwrapInventoryRecords(await getExpiryAlertsApi({ days: 0 }));
              if (liveExpired.length === 0) {
                liveExpired = unwrapInventoryRecords(await getExpiryAlertsApi());
              }
            } catch {
              liveExpired = [];
            }
            const strictlyExpired = liveExpired.filter(isInventoryItemExpired);
            const liveSource = strictlyExpired.length > 0 ? strictlyExpired : liveExpired;
            filtered = liveSource.length > 0 ? liveSource : fromItems;
          }
          const searchTotal = filtered.length;
          const searchPages = Math.max(1, Math.ceil(searchTotal / pageSize));
          const safePage = Math.min(page, searchPages);
          const start = (safePage - 1) * pageSize;
          const paginated = filtered.slice(start, start + pageSize);
          setItems(paginated.map((item, idx) => mapItem(item, start + idx)));
          setTotal(searchTotal);
          setPages(searchPages);
          if (safePage !== page) {
            setPage(safePage);
          }
        } else {
          const start = (page - 1) * pageSize;
          setItems(rawItems.map((item, idx) => mapItem(item, start + idx)));
          setTotal(totalCount);
          setPages(pageCount);
        }
      } else {
        throw new Error("Invalid API response format");
      }
    } catch (err) {
      console.error("Failed to load inventory items:", err);
      showApiError(err);
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortOrder, debouncedSearch, catFilter, warehouseFilter, selectedKpi, getVendorName]);

  // Load Warehouse grid (paginated)
  const loadWarehousesOnly = useCallback(async () => {
    setLoading(true);
    try {
      const needsWhFilter =
        selectedKpi === 'totalWarehouse' ||
        selectedKpi === 'activeWarehouse' ||
        selectedKpi === 'inactiveWarehouse';
      const params: any = {
        page: needsWhFilter ? 1 : whPage,
        size: needsWhFilter ? 200 : 20
      };
      if (whSearch.trim()) {
        params.q = whSearch.trim();
      }
      if (selectedKpi === 'activeWarehouse') params.is_active = true;
      if (selectedKpi === 'inactiveWarehouse') params.is_active = false;
      const whRes: any = await listWarehousesApi(params);
      const whData = whRes?.data ?? whRes;
      let whItems = Array.isArray(whData?.items) ? whData.items : (Array.isArray(whData) ? whData : []);
      const whPagesFromApi = Number(whData?.pages ?? 1);
      if (needsWhFilter && whPagesFromApi > 1) {
        for (let p = 2; p <= Math.min(whPagesFromApi, 20); p++) {
          try {
            const nextRes: any = await listWarehousesApi({ ...params, page: p });
            const nextData = nextRes?.data ?? nextRes;
            const nextItems = Array.isArray(nextData?.items)
              ? nextData.items
              : (Array.isArray(nextData) ? nextData : []);
            whItems = whItems.concat(nextItems);
          } catch {
            break;
          }
        }
      }
      if (selectedKpi === 'activeWarehouse') {
        whItems = whItems.filter(isWarehouseUnitActive);
      } else if (selectedKpi === 'inactiveWarehouse') {
        whItems = whItems.filter((wh: any) => !isWarehouseUnitActive(wh));
      }
      if (needsWhFilter) {
        const pageSize = 20;
        const total = whItems.length;
        const pages = Math.max(1, Math.ceil(total / pageSize));
        const safePage = Math.min(whPage, pages);
        const start = (safePage - 1) * pageSize;
        setWarehouses(whItems.slice(start, start + pageSize));
        setWhTotal(total);
        setWhPages(pages);
        if (safePage !== whPage) setWhPage(safePage);
      } else {
        setWarehouses(whItems);
        setWhTotal(Number(whData?.total ?? whItems.length));
        setWhPages(Number(whData?.pages ?? 1));
      }
    } catch (err) {
      console.error("Failed to load warehouses:", err);
      showApiError(err);
    } finally {
      setLoading(false);
    }
  }, [whPage, whSearch, selectedKpi]);

  // Load Vendors table list (paginated)
  const loadVendorsOnly = useCallback(async () => {
    if (!hasVendorPermission('read')) {
      setVendors([]);
      return;
    }
    setLoading(true);
    try {
      const searchQuery = vendSearch.trim();
      const pageSize = 10;
      const params: any = {
        page: searchQuery ? 1 : vendPage,
        size: searchQuery ? 20 : pageSize,
      };

      const vendorsRes: any = await listVendorsApi(params);
      const vData = vendorsRes?.data ?? vendorsRes;
      let vItems: Vendor[] = Array.isArray(vData?.items) ? vData.items : (Array.isArray(vData) ? vData : []);

      if (searchQuery) {
        const filtered = vItems.filter((vendor) => matchesVendorSearch(vendor, searchQuery));
        const total = filtered.length;
        const pages = Math.max(1, Math.ceil(total / pageSize));
        const safePage = Math.min(vendPage, pages);
        const start = (safePage - 1) * pageSize;
        vItems = filtered.slice(start, start + pageSize);
        setVendors(vItems);
        setVendTotal(total);
        setVendPages(pages);
        if (safePage !== vendPage) {
          setVendPage(safePage);
        }
      } else {
        setVendors(vItems);
        setVendTotal(Number(vData?.total ?? vItems.length));
        setVendPages(Number(vData?.pages ?? 1));
      }
    } catch (err) {
      console.error("Failed to load vendors:", err);
      showApiError(err);
    } finally {
      setLoading(false);
    }
  }, [vendPage, vendSearch, hasVendorPermission]);

  // Load transactions list (paginated)
  const loadTransactionsOnly = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {
        page: txPage,
        size: 20
      };
      if (txFilterItem !== 'All') {
        params.item_id = txFilterItem;
      }
      if (txFilterType !== 'All') {
        params.transaction_type = txFilterType;
      }
      if (reportsSearch.trim()) {
        params.q = reportsSearch.trim();
      }
      const res: any = await listStockTransactionsApi(params);
      const resData = res?.data ?? res;
      setTransactions(Array.isArray(resData?.items) ? resData.items : (Array.isArray(resData) ? resData : []));
      setTxTotal(Number(resData?.total ?? 0));
      setTxPages(Number(resData?.pages ?? 1));
    } catch (err) {
      console.error("Failed to load stock transactions:", err);
      showApiError(err);
    } finally {
      setLoading(false);
    }
  }, [txPage, txFilterItem, txFilterType, reportsSearch]);

  // Load Reorder Alerts list
  const loadReorderAlertsOnly = useCallback(async () => {
    try {
      const res: any = await getReorderAlertsApi({ page: 1, size: 500, limit: 500 });
      const raw = res?.data ?? res;
      const items = Array.isArray(raw)
        ? raw
        : (Array.isArray(raw?.items)
          ? raw.items
          : (Array.isArray(raw?.data) ? raw.data : []));
      setReorderAlerts(items);
    } catch (err) {
      console.error("Failed to load reorder alerts:", err);
    }
  }, []);

  // Load Consumption Reports list
  const loadConsumptionReportsOnly = useCallback(async () => {
    try {
      const res: any = await getConsumptionReportsApi({ period: consumptionPeriod });
      const resData = res?.data ?? res;
      if (Array.isArray(resData)) {
        setConsumptionReport(resData);
      }
    } catch (err) {
      console.error("Failed to load consumption reports:", err);
    }
  }, [consumptionPeriod]);

  // Load Inventory Dashboard metrics (GET /inventory/dashboard)
  const loadInventoryDashboardOnly = useCallback(async () => {
    try {
      const res: unknown = await getInventoryDashboardApi();
      const unwrapped = unwrapInventoryMetricsPayload(res);
      if (Object.keys(unwrapped).length) {
        setDashboardData(unwrapped);
      }
    } catch (err) {
      console.error("Failed to load inventory dashboard:", err);
    }
  }, []);

  // Fetch Lookups (Warehouses & Vendors & Items)
  const loadStaticLookups = useCallback(async () => {
    // 1. Load Warehouses
    try {
      const whRes: any = await listWarehousesApi({ page: 1, size: 200 });
      const whData = whRes?.data ?? whRes;
      const whItems = Array.isArray(whData?.items) ? whData.items : (Array.isArray(whData) ? whData : []);
      if (whItems.length > 0) {
        setLookupWarehouses(whItems);
        setWhTotal(prev => prev === 0 ? whItems.length : prev);
      }
    } catch (err) {
      console.error("Failed to load warehouses lookup:", err);
    }

    // 2. Load Vendors
    try {
      const res: any = await listVendorsApi({ page: 1, size: 100 });
      const vData = res?.data ?? res;
      const vItems: Vendor[] = Array.isArray(vData?.items)
        ? vData.items
        : Array.isArray(vData?.data)
          ? vData.data
          : Array.isArray(vData)
            ? vData
            : [];

      const uniqueVMap = new Map();
      vItems.forEach((v) => {
        const key = v?.id !== undefined && v?.id !== null ? String(v.id) : String(v?.name || JSON.stringify(v));
        if (!uniqueVMap.has(key)) {
          uniqueVMap.set(key, v);
        }
      });

      const finalVItems = Array.from(uniqueVMap.values());
      if (finalVItems.length > 0) {
        setLookupVendors(finalVItems);
        if (vendTotal === 0) setVendTotal(finalVItems.length);
      }
    } catch (err) {
      console.error("Failed to load vendors lookup:", err);
    }

    // 3. Load Items
    try {
      const itemsRes: any = await listInventoryItemsApi({ page: 1, size: 100 });
      const iData = itemsRes?.data ?? itemsRes;
      const iItems = Array.isArray(iData?.items) ? iData.items : (Array.isArray(iData) ? iData : []);
      if (iItems.length > 0) {
        setLookupItems(iItems);
      }
    } catch (err) {
      console.error("Failed to load items lookup:", err);
    }

    // 4. Load Departments
    try {
      const deptsRes: any = await listDepartmentsApi({ page: 1, size: 20 });
      const dData = deptsRes?.data ?? deptsRes;
      const dItems = Array.isArray(dData?.items) ? dData.items : (Array.isArray(dData) ? dData : []);
      if (dItems.length > 0) {
        setLookupDepartments(dItems);
      }
    } catch (err) {
      console.error("Failed to load departments lookup:", err);
    }
  }, []);

  const [isRefreshing, setIsRefreshing] = useState(false);

  // Centralized Refresh Handler - refreshes lookups, summaries, dashboard analytics & all tab data
  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.allSettled([
        loadStaticLookups(),
        ,
        loadInventoryDashboardOnly(),
        loadReorderAlertsOnly(),
        loadConsumptionReportsOnly(),
        loadItemsOnly(),
        loadWarehousesOnly(),
        hasVendorPermission('read') ? loadVendorsOnly() : Promise.resolve(),
        loadTransactionsOnly(),
      ]);
    } catch (err) {
      console.error("Error refreshing inventory data:", err);
    } finally {
      setIsRefreshing(false);
    }
  }, [
    isRefreshing,
    loadStaticLookups,

    loadInventoryDashboardOnly,
    loadReorderAlertsOnly,
    loadConsumptionReportsOnly,
    loadItemsOnly,
    loadWarehousesOnly,
    loadVendorsOnly,
    loadTransactionsOnly,
    hasVendorPermission,
  ]);

  // Initial sync & fetch analytics on load
  useEffect(() => {
    loadStaticLookups();
    loadReorderAlertsOnly();
    loadConsumptionReportsOnly();
    loadInventoryDashboardOnly();
  }, [loadStaticLookups, loadReorderAlertsOnly, loadConsumptionReportsOnly, loadInventoryDashboardOnly]);

  // Close warehouse dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (warehouseDropdownRef.current && !warehouseDropdownRef.current.contains(e.target as Node)) {
        setWarehouseDropdownOpen(false);
      }
    }
    if (warehouseDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [warehouseDropdownOpen]);

  // Close export dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (exportDropdownRef.current && !exportDropdownRef.current.contains(e.target as Node)) {
        setExportDropdownOpen(false);
      }
    }
    if (exportDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [exportDropdownOpen]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (vendorExportDropdownRef.current && !vendorExportDropdownRef.current.contains(e.target as Node)) {
        setVendorExportDropdownOpen(false);
      }
    }
    if (vendorExportDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [vendorExportDropdownOpen]);

  // 1. Download Bulk Template Handler (GET /api/v1/inventory/items/bulk-template)
  const handleDownloadBulkTemplate = async () => {
    setIsDownloadingTemplate(true);
    try {
      let workbook: XLSX.WorkBook | null = null;
      try {
        const res = await downloadInventoryBulkTemplateApi();
        if (res instanceof Blob && res.size > 0) {
          const arrayBuffer = await res.arrayBuffer();
          const bytes = new Uint8Array(arrayBuffer);
          if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
            try {
              workbook = XLSX.read(arrayBuffer, { type: 'array' });
            } catch (e) {
              console.warn('Failed to parse backend binary workbook:', e);
            }
          } else {
            const text = new TextDecoder('utf-8').decode(bytes);
            if (text && !text.trim().startsWith('{') && !text.trim().startsWith('<')) {
              try {
                workbook = XLSX.read(text, { type: 'string' });
              } catch (e) {
                console.warn('Failed to parse backend CSV template:', e);
              }
            }
          }
        }
      } catch (err) {
        console.warn('Failed to fetch backend template, falling back to local generator:', err);
      }

      if (!workbook) {
        const templateData = [
          ['name', 'sku', 'category', 'quantity', 'unit_cost', 'unit', 'vendor_name', 'reorder_level', 'expiry_date'],
          ['Paracetamol 500mg', 'MED-PCM-001', 'Pharmaceuticals', 100, 35.00, 'Box', 'Cipla Supply Chain', 20, '2027-12-31'],
          ['Sterile Gloves Size L', 'SURG-GLV-001', 'Surgical Supplies', 200, 120.00, 'Box', 'Sun Pharma Logistics', 50, '2028-05-30'],
          ['Digital Thermometer', 'EQP-THM-001', 'Medical Equipment', 45, 250.00, 'Piece', 'Abbott Healthcare Distributors', 10, '2029-01-15'],
          ['Amoxicillin 250mg', 'MED-AMX-002', 'Pharmaceuticals', 150, 65.00, 'Strip', 'Zydus Healthcare Supplies', 30, '2027-08-20']
        ];
        const ws = XLSX.utils.aoa_to_sheet(templateData);
        ws['!cols'] = [
          { wch: 28 },
          { wch: 16 },
          { wch: 22 },
          { wch: 12 },
          { wch: 12 },
          { wch: 10 },
          { wch: 30 },
          { wch: 14 },
          { wch: 14 },
        ];
        workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, ws, 'Inventory_Template');
      }

      XLSX.writeFile(workbook, 'inventory_bulk_template.xlsx');
      toast.success('Bulk template downloaded successfully as Excel (.xlsx)!');
    } catch (error: any) {
      console.error('Failed to download bulk template:', error);
      showApiError(error, 'Failed to download template. Please try again.');
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  // 2. Bulk Upload Items Handler (POST /api/v1/inventory/items/bulk-upload)
  const handleBulkUploadFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingBulk(true);
    try {
      const res: any = await uploadInventoryItemsBulkApi(file);
      const msg = res?.message || `Successfully processed bulk upload ("${file.name}")`;
      toast.success(msg);
      loadItemsOnly();

    } catch (error: any) {
      console.error('Failed to bulk upload items:', error);
      showApiError(error, 'Bulk upload failed. Please verify your file format.');
    } finally {
      setIsUploadingBulk(false);
      if (e.target) {
        e.target.value = '';
      }
    }
  };

  // 3. Export Inventory Items Handler (GET /api/v1/inventory/items/export)
  const handleExportInventory = async (format: 'excel' | 'pdf' = 'excel') => {
    setIsExporting(true);
    setExportDropdownOpen(false);
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      // 1. Refetch live inventory items directly from backend API
      let refetchedItems: any[] = [];
      try {
        const res = await exportInventoryItemsApi({ format });
        if (res && res instanceof Blob && res.size > 0 && !res.type?.includes('json')) {
          const isPdf = format === 'pdf' || (res.type && res.type.includes('pdf'));
          const ext = isPdf ? 'pdf' : 'xlsx';
          const url = window.URL.createObjectURL(res);
          const a = document.createElement('a');
          a.href = url;
          a.download = `inventory_items_${todayStr}.${ext}`;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
          }, 300);
          toast.success(`Inventory exported successfully as ${ext.toUpperCase()}!`);
          loadItemsOnly();
          return;
        }

        const rawList = Array.isArray(res)
          ? res
          : (Array.isArray((res as any)?.items)
            ? (res as any).items
            : (Array.isArray((res as any)?.data)
              ? (res as any).data
              : (Array.isArray((res as any)?.data?.items) ? (res as any).data.items : [])));
        if (rawList.length > 0) {
          refetchedItems = rawList;
        }
      } catch (e) {
        console.warn('Backend inventory export refetch warning:', e);
      }

      // Trigger background sync so inventory list stays refreshed
      loadItemsOnly();

      // 2. Base list prioritizing refetched items, then state items
      const baseList = refetchedItems.length > 0 ? refetchedItems : items;

      const itemsToExport = baseList.map((item: any, idx: number) => ({
        id: item.id || item.item_id || item.medicine_id || item.dbId || idx + 1,
        sku: item.sku || item.barcode || item.batch_number || (item.id ? `ITEM-${item.id}` : `MED-${idx + 1}`),
        name: item.name || item.item_name || item.medicine_name || 'Unnamed Item',
        category: item.category || 'General',
        quantity: Number(item.quantity ?? item.stock_quantity ?? item.current_stock ?? item.stock ?? 0),
        unit_cost: Number(item.unit_cost ?? item.unitPrice ?? item.pricePerUnit ?? item.unit_price ?? item.price ?? 0),
        unit: item.unit || item.dosage_form || 'units',
        vendor_name: item.vendor_name || item.supplier_name || item.supplier || item.vendor || item.manufacturer || '-',
        reorder_level: Number(item.reorder_level ?? item.minRequired ?? item.reorderLevel ?? item.min_stock ?? 10),
        expiry_date: item.expiry_date || item.expiryDate || '-',
        status: Number(item.quantity ?? item.stock_quantity ?? item.current_stock ?? item.stock ?? 0) > 0 ? 'In Stock' : 'Out of Stock',
      }));

      if (itemsToExport.length === 0) {
        toast.error('No inventory items available to export.');
        return;
      }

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

        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, ws, 'Inventory_Export');
        const fileName = `inventory_items_${todayStr}.xlsx`;
        try {
          const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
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
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
          }, 300);
        } catch {
          XLSX.writeFile(workbook, fileName);
        }
        toast.success(`Successfully exported ${itemsToExport.length} inventory items as Excel (.xlsx)!`);
        return;
      } else {
        // High quality printable HTML dialog for PDF print
        const totalItemsCount = itemsToExport.length;
        const inStockCount = itemsToExport.filter((i) => Number(i.quantity || 0) > 0).length;
        const lowStockCount = itemsToExport.filter((i) => Number(i.quantity || 0) <= Number(i.reorder_level || 10)).length;
        const totalValuation = itemsToExport.reduce((acc, it) => acc + (Number(it.quantity || 0) * Number(it.unit_cost || 0)), 0);

        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>NexaCare 360 - Inventory Stock Report</title>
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
                    <div class="subtitle">Pharmacy Inventory Stock Report</div>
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
                    ${itemsToExport.map((it: any, idx: number) => {
            const qty = Number(it.quantity || 0);
            const reorder = Number(it.reorder_level || 10);
            const statusClass = qty <= 0 ? 'badge-out' : qty <= reorder ? 'badge-low' : 'badge-in';
            const statusLabel = qty <= 0 ? 'Out of Stock' : qty <= reorder ? 'Low Stock' : 'In Stock';
            const cost = Number(it.unit_cost || 0);
            return `
                        <tr>
                          <td>${idx + 1}</td>
                          <td>${it.sku || '-'}</td>
                          <td><strong>${it.name || '-'}</strong></td>
                          <td>${it.category || '-'}</td>
                          <td>${qty} ${it.unit || ''}</td>
                          <td>Rs. ${cost.toFixed(2)}</td>
                          <td>${it.vendor_name || '-'}</td>
                          <td>${it.expiry_date || '-'}</td>
                          <td class="${statusClass}">${statusLabel}</td>
                        </tr>
                      `;
          }).join('')}
                  </tbody>
                </table>
              </body>
            </html>
          `);
          printWindow.document.close();
          setTimeout(() => {
            try {
              printWindow.print();
            } catch { }
          }, 350);
          toast.success(`Prepared ${itemsToExport.length} inventory items for print/PDF!`);
        }
      }
    } catch (error: any) {
      console.error('Failed to export inventory items:', error);
      toast.error('Failed to export inventory. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }, 300);
  };

  // GET /api/v1/vendors/bulk-template
  const handleDownloadVendorBulkTemplate = async () => {
    setIsDownloadingVendorTemplate(true);
    try {
      const res = await downloadVendorsBulkTemplateApi();
      if (res?.blob && res.blob.size > 0) {
        triggerBlobDownload(res.blob, res.filename || 'vendors_bulk_template.xlsx');
        toast.success(t('inventoryPage.vendors.bulk.templateDownloaded', 'Vendors bulk template downloaded successfully.'));
        return;
      }
      throw new Error('Empty template response');
    } catch (error: any) {
      console.warn('Failed to fetch vendors bulk template, generating fallback:', error);
      try {
        const templateData = [
          ['name', 'vendor_type', 'service_type', 'contact_person', 'email', 'phone', 'address', 'gst_number', 'status'],
          ['Novartis Global Logistics', 'inventory', 'Pharmaceuticals', 'Rajesh Sharma', 'orders@novartis.example', '+919823411223', 'MIDC Area, Pune', '27AABCA1234F1Z5', 'Active'],
          ['BioMed Devices India', 'inventory', 'Medical Equipment', 'Priya Deshmukh', 'sales@biomed.example', '+919890188776', 'Andheri West, Mumbai', '27AACPB9876D1Z2', 'Active'],
        ];
        const ws = XLSX.utils.aoa_to_sheet(templateData);
        ws['!cols'] = [
          { wch: 28 }, { wch: 14 }, { wch: 20 }, { wch: 18 }, { wch: 28 }, { wch: 16 }, { wch: 28 }, { wch: 18 }, { wch: 10 },
        ];
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, ws, 'Vendors_Template');
        XLSX.writeFile(workbook, 'vendors_bulk_template.xlsx');
        toast.success(t('inventoryPage.vendors.bulk.templateDownloaded', 'Vendors bulk template downloaded successfully.'));
      } catch (fallbackErr: any) {
        showApiError(fallbackErr, t('inventoryPage.vendors.bulk.templateFailed', 'Failed to download vendors bulk template.'));
      }
    } finally {
      setIsDownloadingVendorTemplate(false);
    }
  };

  // POST /api/v1/vendors/bulk-upload
  const handleVendorBulkUploadFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingVendorBulk(true);
    try {
      const res: any = await uploadVendorsBulkApi(file);
      const msg = res?.message || t('inventoryPage.vendors.bulk.uploadSuccess', 'Vendors bulk upload processed successfully.');
      toast.success(msg);
      loadVendorsOnly();
    } catch (error: any) {
      console.error('Failed to bulk upload vendors:', error);
      showApiError(error, t('inventoryPage.vendors.bulk.uploadFailed', 'Vendors bulk upload failed. Please verify your file format.'));
    } finally {
      setIsUploadingVendorBulk(false);
      if (e.target) {
        e.target.value = '';
      }
    }
  };

  // GET /api/v1/vendors/export
  const handleExportVendors = async (format: 'excel' | 'pdf' = 'excel') => {
    setIsExportingVendors(true);
    setVendorExportDropdownOpen(false);
    try {
      const todayStr = new Date().toISOString().split('T')[0];
      const res = await exportVendorsApi({ format });
      if (res?.blob && res.blob.size > 0) {
        const ext = format === 'pdf' ? 'pdf' : 'xlsx';
        triggerBlobDownload(res.blob, res.filename || `vendors_export_${todayStr}.${ext}`);
        toast.success(t('inventoryPage.vendors.bulk.exportSuccess', { format: ext.toUpperCase(), defaultValue: `Vendors exported successfully as ${ext.toUpperCase()}!` }));
        loadVendorsOnly();
        return;
      }
      throw new Error('Empty export response');
    } catch (error: any) {
      console.error('Failed to export vendors:', error);
      showApiError(error, t('inventoryPage.vendors.bulk.exportFailed', 'Failed to export vendors. Please try again.'));
    } finally {
      setIsExportingVendors(false);
    }
  };

  // Debounce item list search so typing feels smooth and filters by name properly
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Sync Items on dependencies change and activeTab change
  useEffect(() => {
    if (activeTab === 'items') {
      loadItemsOnly();
    }
  }, [activeTab, loadItemsOnly]);

  // Centralized effect to fetch lookups whenever the Item or Transaction modals are opened
  useEffect(() => {
    if (showItemModal || showTxModal) {
      loadStaticLookups();
    }
  }, [showItemModal, showTxModal, loadStaticLookups]);




  // Sync Warehouses list on page/tab activation
  useEffect(() => {
    if (activeTab === 'warehouses') {
      loadWarehousesOnly();
    }
  }, [activeTab, whPage, loadWarehousesOnly]);

  // Sync Vendors list on page/tab activation
  useEffect(() => {
    if (activeTab === 'vendors') {
      loadVendorsOnly();
    }
  }, [activeTab, vendPage, loadVendorsOnly]);

  // Sync Transactions list on dependencies change
  useEffect(() => {
    if (activeTab === 'reports' && reportsSubTab === 'transactions') {
      loadTransactionsOnly();
    }
  }, [activeTab, reportsSubTab, loadTransactionsOnly]);

  // Sync Consumption reports on period change
  useEffect(() => {
    if (activeTab === 'reports' && reportsSubTab === 'consumption') {
      loadConsumptionReportsOnly();
    }
  }, [activeTab, reportsSubTab, loadConsumptionReportsOnly]);

  useEffect(() => {
    if (activeTab === 'reports' && reportsSubTab === 'alerts') {
      loadReorderAlertsOnly();
    }
  }, [activeTab, reportsSubTab, loadReorderAlertsOnly]);

  // Handle Item Create/Update
  const handleItemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const isEdit = itemModalMode === 'edit';
    const fieldErrors = collectItemFormErrors({
      itemName,
      itemSku,
      itemBarcode,
      itemCategory,
      itemQuantity,
      itemMinRequired,
      itemUnit,
      itemPricePerUnit,
      itemWarehouseId,
      itemVendorId,
      itemDepartmentId,
      itemDescription,
      isEdit,
    });
    if (Object.keys(fieldErrors).length > 0) {
      setItemFormErrors(fieldErrors);
      toast.error('Please fix the highlighted fields before saving.');
      return;
    }

    // Client-side pre-validation check for duplicate item name
    const trimmedName = itemName.trim().toLowerCase();
    const isDuplicateLocal = items.some(
      (item) =>
        item.name.trim().toLowerCase() === trimmedName &&
        (itemModalMode === 'add' || item.id !== selectedItem?.id)
    );

    if (isDuplicateLocal) {
      setItemFieldError('itemName', DEFAULT_DUPLICATE_ITEM_MSG);
      toast.error(DEFAULT_DUPLICATE_ITEM_MSG);
      return;
    }

    setLoading(true);
    try {
      if (itemModalMode === 'add') {
        // Create Payload matches exact POST /inventory/items schema
        const createPayload = {
          name: itemName.trim(),
          sku: itemSku.trim() || 'SKU-' + Date.now().toString().slice(-6),
          barcode: itemBarcode.trim() || 'BAR-' + Date.now().toString().slice(-6),
          category: itemCategory || 'General',
          quantity: Number(itemQuantity) || 0,
          unit: itemUnit.trim() || 'Box',
          unit_cost: Number(itemPricePerUnit) || 0,
          reorder_level: Number(itemMinRequired) || 0,
          expiry_date: itemExpiryDate || undefined,
          warehouse_id: Number(itemWarehouseId) || 1,
          vendor_id: Number(itemVendorId) || 1,
          department_id: Number(itemDepartmentId) || 1,
          description: itemDescription.trim() || 'New Item'
        };

        const response = await api.post('/inventory/items', createPayload);
        const res = response.data;

        if (res?.success !== false) {
          toast.success("Inventory item registered successfully.");
          if (res?.data) {
            const newItem: InventoryItem = {
              id: String(res.data.id),
              name: res.data.name,
              sku: res.data.sku,
              barcode: res.data.barcode,
              category: res.data.category,
              quantity: res.data.quantity,
              unit: res.data.unit,
              pricePerUnit: res.data.unit_cost,
              minRequired: res.data.reorder_level,
              expiryDate: res.data.expiry_date,
              warehouse_id: res.data.warehouse_id,
              vendor_id: res.data.vendor_id,
              department_id: res.data.department_id,
              description: res.data.description,
              is_active: res.data.is_active,
              status: res.data.quantity > 0 ? 'In Stock' : 'Out of Stock',
              supplier: vendors.find((v) => String(v.id) === String(res.data.vendor_id))?.name || 'Vendor',
              warehouse: warehouses.find((w) => String(w.id) === String(res.data.warehouse_id))?.name || 'Warehouse'
            };
            setItems(prev => [newItem, ...prev]);
            setTotal(prev => prev + 1);
          }
        } else {
          throw res;
        }
      } else if (selectedItem) {
        // Update Payload matches exact PUT /inventory/items/{id} schema
        const updatePayload = {
          name: itemName.trim(),
          barcode: itemBarcode.trim(),
          category: itemCategory,
          quantity: Number(itemQuantity),
          unit: itemUnit.trim(),
          unit_cost: Number(itemPricePerUnit),
          reorder_level: Number(itemMinRequired),
          expiry_date: itemExpiryDate || undefined,
          warehouse_id: Number(itemWarehouseId),
          vendor_id: Number(itemVendorId),
          department_id: Number(itemDepartmentId),
          description: itemDescription.trim(),
          is_active: itemIsActive,
        };

        const res = await updateInventoryItemApi(selectedItem.id, updatePayload);
        if (res?.success !== false) {
          toast.success("Inventory item updated successfully.");
          if (showViewItemModal && viewItemData && String(viewItemData.id) === String(selectedItem.id)) {
            setViewItemData((prev: any) => (prev ? { ...prev, ...updatePayload, is_active: itemIsActive } : prev));
          }
        } else {
          throw res;
        }
      }
      setShowItemModal(false);
      loadItemsOnly();
      loadStaticLookups();

    } catch (err: any) {
      if (isDuplicateItemError(err)) {
        const dupMsg = extractDuplicateItemMessage(err);
        setItemFieldError('itemName', dupMsg);
        toast.error(dupMsg);
      } else {
        const fallbackMsg = 'Something went wrong. Please try again.';
        const apiMsg = getApiErrorMessage(err);
        toast.error(apiMsg || fallbackMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  // Helper function to extract item object from API response
  const extractSingleItemData = (res: any): any => {
    if (!res) return null;
    if (res.data?.data && typeof res.data.data === 'object' && (res.data.data.name || res.data.data.id !== undefined)) {
      return res.data.data;
    }
    if (res.data && typeof res.data === 'object' && (res.data.name || res.data.id !== undefined)) {
      return res.data;
    }
    if (res.name || res.id !== undefined) {
      return res;
    }
    return null;
  };

  // View item details from single item GET API
  const openViewItem = async (item: InventoryItem) => {
    setLoading(true);
    try {
      const res = await getInventoryItemByIdApi(item.id);
      const d = extractSingleItemData(res) || item;
      setViewItemData(d);
      setShowViewItemModal(true);
    } catch (err) {
      // Fallback to table item data if GET by ID fails or 404s
      setViewItemData(item);
      setShowViewItemModal(true);
    } finally {
      setLoading(false);
    }
  };

  // Pre-fill Edit Modal from single item GET API
  const openEditItem = async (item: InventoryItem) => {
    setLoading(true);
    try {
      const res = await getInventoryItemByIdApi(item.id);
      const d = extractSingleItemData(res) || item;
      setSelectedItem(item);
      setItemModalMode('edit');
      setItemName(d.name || item.name || '');
      setItemSku(d.sku || item.sku || '');
      setItemBarcode(d.barcode || item.barcode || '');
      setItemCategory(d.category || item.category || 'Pharmaceuticals');
      setItemQuantity(d.quantity ?? item.quantity ?? 0);
      setItemUnit(d.unit || item.unit || 'Units');
      setItemPricePerUnit(d.unit_cost ?? d.price ?? item.pricePerUnit ?? 0.0);
      setItemMinRequired(d.reorder_level ?? item.minRequired ?? 10);
      setItemExpiryDate(d.expiry_date || item.expiryDate || '');
      setItemWarehouseId(d.warehouse_id ?? item.warehouse_id ?? '');
      setItemVendorId(d.vendor_id ?? item.vendor_id ?? '');
      setItemDepartmentId(d.department_id ?? item.department_id ?? 1);
      setItemDescription(d.description || item.description || '');
      setItemIsActive(d.is_active ?? item.is_active ?? true);
      setItemFormErrors({});
      setShowItemModal(true);
    } catch (err) {
      // Fallback to table item data if GET by ID fails or 404s
      setSelectedItem(item);
      setItemModalMode('edit');
      setItemName(item.name || '');
      setItemSku(item.sku || '');
      setItemBarcode(item.barcode || '');
      setItemCategory(item.category || 'Pharmaceuticals');
      setItemQuantity(item.quantity ?? 0);
      setItemUnit(item.unit || 'Units');
      setItemPricePerUnit(item.pricePerUnit ?? 0.0);
      setItemMinRequired(item.minRequired ?? 10);
      setItemExpiryDate(item.expiryDate || '');
      setItemWarehouseId(item.warehouse_id ?? '');
      setItemVendorId(item.vendor_id ?? '');
      setItemDepartmentId(item.department_id ?? 1);
      setItemDescription(item.description || '');
      setItemIsActive(item.is_active ?? true);
      setItemFormErrors({});
      setShowItemModal(true);
    } finally {
      setLoading(false);
    }
  };

  const openAddItem = () => {
    setItemModalMode('add');
    setSelectedItem(null);
    setItemName('');
    setItemSku('');
    setItemBarcode('');
    setItemCategory('');
    setItemQuantity('');
    setItemUnit('');
    setItemPricePerUnit('');
    setItemMinRequired('');
    setItemExpiryDate('');
    setItemWarehouseId('');
    setItemVendorId('');
    setItemDepartmentId('');
    setItemDescription('');
    setItemIsActive(true);
    setItemFormErrors({});
    setShowItemModal(true);
  };

  // Handle Item Delete
  const handleItemDelete = (id: string, name?: string) => {
    setDeleteTarget({ type: 'item', id, name });
  };

  const handleToggleItemStatus = async (item: InventoryItem) => {
    const toggleKey = `item:${item.id}`;
    if (statusTogglingKey) return;

    const previousStatus = item.is_active !== false;
    const updatedStatus = !previousStatus;

    setStatusTogglingKey(toggleKey);
    setItems((prev) =>
      prev.map((row) => (String(row.id) === String(item.id) ? { ...row, is_active: updatedStatus } : row))
    );
    if (showViewItemModal && viewItemData && String(viewItemData.id) === String(item.id)) {
      setViewItemData((prev: any) => (prev ? { ...prev, is_active: updatedStatus } : prev));
    }

    try {
      const res = await updateInventoryItemApi(item.id, { is_active: updatedStatus });
      if (res?.success || res?.data) {
        toast.success(`Item marked as ${updatedStatus ? 'Active' : 'Inactive'}.`);
      } else {
        throw new Error('Failed to update status');
      }
    } catch (err) {
      setItems((prev) =>
        prev.map((row) => (String(row.id) === String(item.id) ? { ...row, is_active: previousStatus } : row))
      );
      if (showViewItemModal && viewItemData && String(viewItemData.id) === String(item.id)) {
        setViewItemData((prev: any) => (prev ? { ...prev, is_active: previousStatus } : prev));
      }
      showApiError(err);
    } finally {
      setStatusTogglingKey(null);
    }
  };

  const handleToggleWarehouseStatus = async (wh: Warehouse) => {
    if (!wh.id || statusTogglingKey) return;

    const toggleKey = `warehouse:${wh.id}`;
    const previousStatus = wh.is_active !== false;
    const updatedStatus = !previousStatus;

    setStatusTogglingKey(toggleKey);
    setWarehouses((prev) =>
      prev.map((row) => (String(row.id) === String(wh.id) ? { ...row, is_active: updatedStatus } : row))
    );
    setLookupWarehouses((prev) =>
      prev.map((row) => (String(row.id) === String(wh.id) ? { ...row, is_active: updatedStatus } : row))
    );
    if (showViewWarehouseModal && viewWarehouseData && String(viewWarehouseData.id) === String(wh.id)) {
      setViewWarehouseData((prev) => (prev ? { ...prev, is_active: updatedStatus } : prev));
    }

    try {
      const payload = {
        name: wh.name || 'Unnamed',
        code: wh.code || `WH-${wh.id}`,
        location: wh.location || 'Unknown',
        capacity: wh.capacity || 1000,
        description: wh.description || '',
        is_active: updatedStatus
      };
      const res = await updateWarehouseApi(wh.id, payload);
      if (res?.success || (res as any)?.id || res?.data) {
        toast.success(`Warehouse marked as ${updatedStatus ? 'Active' : 'Inactive'}.`);
      } else {
        throw new Error('Failed to update status');
      }
    } catch (err) {
      setWarehouses((prev) =>
        prev.map((row) => (String(row.id) === String(wh.id) ? { ...row, is_active: previousStatus } : row))
      );
      setLookupWarehouses((prev) =>
        prev.map((row) => (String(row.id) === String(wh.id) ? { ...row, is_active: previousStatus } : row))
      );
      if (showViewWarehouseModal && viewWarehouseData && String(viewWarehouseData.id) === String(wh.id)) {
        setViewWarehouseData((prev) => (prev ? { ...prev, is_active: previousStatus } : prev));
      }
      showApiError(err);
    } finally {
      setStatusTogglingKey(null);
    }
  };

  const handleToggleVendorStatus = async (vendor: Vendor) => {
    if (!vendor.id || statusTogglingKey) return;

    const toggleKey = `vendor:${vendor.id}`;
    const previousStatus = vendor.is_active !== false;
    const updatedStatus = !previousStatus;

    setStatusTogglingKey(toggleKey);
    setVendors((prev) =>
      prev.map((row) => (String(row.id) === String(vendor.id) ? { ...row, is_active: updatedStatus } : row))
    );
    setLookupVendors((prev) =>
      prev.map((row) => (String(row.id) === String(vendor.id) ? { ...row, is_active: updatedStatus } : row))
    );
    if (showViewVendorModal && viewVendorData && String(viewVendorData.id) === String(vendor.id)) {
      setViewVendorData((prev) => (prev ? { ...prev, is_active: updatedStatus } : prev));
    }

    try {
      const res = await updateVendorApi(vendor.id, { is_active: updatedStatus });
      if (res?.success || res?.data) {
        toast.success(`Vendor marked as ${updatedStatus ? 'Active' : 'Inactive'}.`);
      } else {
        throw new Error('Failed to update status');
      }
    } catch (err) {
      setVendors((prev) =>
        prev.map((row) => (String(row.id) === String(vendor.id) ? { ...row, is_active: previousStatus } : row))
      );
      setLookupVendors((prev) =>
        prev.map((row) => (String(row.id) === String(vendor.id) ? { ...row, is_active: previousStatus } : row))
      );
      if (showViewVendorModal && viewVendorData && String(viewVendorData.id) === String(vendor.id)) {
        setViewVendorData((prev) => (prev ? { ...prev, is_active: previousStatus } : prev));
      }
      showApiError(err);
    } finally {
      setStatusTogglingKey(null);
    }
  };

  // Handle Transaction Create / Update
  const handleTxSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txItemId) {
      toast.error("Target item is required.");
      return;
    }
    if (!txWarehouseId) {
      toast.error("Source warehouse is required.");
      return;
    }
    if (!txType) {
      toast.error("Transaction type is required.");
      return;
    }
    if (isNaN(Number(txQty)) || Number(txQty) <= 0) {
      toast.error("Quantity must be greater than zero.");
      return;
    }
    if (isNaN(Number(txUnitCost)) || Number(txUnitCost) < 0) {
      toast.error("Unit cost cannot be negative.");
      return;
    }
    if (txType === 'TRANSFER' && !txTargetWarehouseId) {
      toast.error("Target warehouse is required for transfer transactions.");
      return;
    }
    if (txType === 'TRANSFER' && Number(txWarehouseId) === Number(txTargetWarehouseId)) {
      toast.error("Source and target warehouses cannot be the same.");
      return;
    }
    if (txNotes.trim() && !/^[a-zA-Z0-9\s]+$/.test(txNotes.trim())) {
      toast.error("Audit notes cannot contain symbols or special characters. Only letters, numbers, and spaces are allowed.");
      return;
    }

    setLoading(true);
    try {
      if (txModalMode === 'edit') {
        if (!selectedTransactionId) throw new Error('Invalid transaction ID');
        const editPayload = {
          item_id: txItemId ? Number(txItemId) : undefined,
          warehouse_id: txWarehouseId ? Number(txWarehouseId) : undefined,
          transaction_type: txType,
          quantity: Number(txQty),
          unit_cost: Number(txUnitCost),
          reference_type: txRefType || 'Opening Stock',
          reference_id: txRefId ? Number(txRefId) : null,
          notes: txNotes || null,
          target_warehouse_id: txType === 'TRANSFER' && txTargetWarehouseId ? Number(txTargetWarehouseId) : null
        };
        const res = await updateStockTransactionApi(selectedTransactionId, editPayload);
        if (res?.success && res.data) {
          toast.success(res.message || 'Stock transaction updated successfully.');
          setShowTxModal(false);
          setTxModalMode('add');
          setSelectedTransactionId(null);
          loadItemsOnly();
          loadTransactionsOnly();

          loadReorderAlertsOnly();
          loadConsumptionReportsOnly();
        } else {
          throw new Error(res?.message || 'Server rejected transaction update');
        }
      } else {
        const payload = {
          item_id: Number(txItemId),
          warehouse_id: Number(txWarehouseId),
          transaction_type: txType,
          quantity: Number(txQty),
          unit_cost: Number(txUnitCost),
          reference_type: txRefType || 'Opening Stock',
          reference_id: txRefId ? Number(txRefId) : null,
          notes: txNotes || null,
          target_warehouse_id: txType === 'TRANSFER' && txTargetWarehouseId ? Number(txTargetWarehouseId) : null
        };
        const res = await createStockTransactionApi(payload);
        if (res?.success) {
          toast.success(res.message || "Stock transaction recorded successfully.");
          setShowTxModal(false);

          // Refresh all list and analytics summaries
          loadItemsOnly();
          loadTransactionsOnly();

          loadReorderAlertsOnly();
          loadConsumptionReportsOnly();
        } else {
          throw new Error(res?.message || res?.detail || "Server rejected transaction creation");
        }
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const openAddTransaction = () => {
    setTxModalMode('add');
    setSelectedTransactionId(null);
    setTxItemId('');
    setTxWarehouseId('');
    setTxType('');
    setTxQty(10);
    setTxUnitCost(0.0);
    setTxRefType('');
    setTxRefId('');
    setTxTargetWarehouseId('');
    setTxNotes('');
    setShowTxModal(true);
  };

  const openViewTransaction = async (transactionId: number | string) => {
    setLoading(true);
    try {
      const res = await getStockTransactionByIdApi(transactionId);
      if (res?.success && res.data) {
        setViewTxData(res.data);
        setShowViewTxModal(true);
      } else {
        throw new Error(res?.message || 'Failed to fetch transaction details.');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const openEditTransaction = async (transactionId: number | string) => {
    setLoading(true);
    try {
      const res = await getStockTransactionByIdApi(transactionId);
      if (res?.success && res.data) {
        const tx = res.data;
        setTxModalMode('edit');
        setSelectedTransactionId(tx.id ?? transactionId);
        setTxItemId(String(tx.item_id ?? ''));
        setTxWarehouseId(String(tx.warehouse_id ?? ''));
        setTxType(tx.transaction_type || 'INWARD');
        setTxQty(Number(tx.quantity ?? 0));
        setTxUnitCost(Number(tx.unit_cost ?? 0));
        setTxRefType(tx.reference_type || 'Opening Stock');
        setTxRefId(tx.reference_id != null ? String(tx.reference_id) : '');
        setTxTargetWarehouseId(tx.target_warehouse_id != null ? String(tx.target_warehouse_id) : '');
        setTxNotes(tx.notes || '');
        setShowTxModal(true);
      } else {
        throw new Error(res?.message || 'Failed to fetch transaction details.');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleTransactionDelete = (transactionId: number | string, name?: string) => {
    setDeleteTarget({ type: 'transaction', id: transactionId, name });
  };

  // Handle Warehouse Create / Update
  const handleWarehouseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const errors = collectWarehouseFormErrors({
      whName,
      whCode,
      whLocation,
      whCapacity,
    });
    setWarehouseFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error(Object.values(errors)[0] || 'Please fix the highlighted fields.');
      return;
    }

    const payload = {
      name: whName.trim(),
      code: whCode.trim().toUpperCase(),
      location: whLocation.trim(),
      capacity: Number(whCapacity),
      is_active: warehouseIsActive,
    };

    setLoading(true);
    try {
      if (warehouseModalMode === 'edit') {
        if (!selectedWarehouseId) throw new Error('Invalid warehouse ID');
        const editPayload = {
          ...payload,
          is_active: warehouseIsActive,
        };
        const res = await updateWarehouseApi(selectedWarehouseId, editPayload);
        if (res?.success && res.data) {
          toast.success(res.message || "Warehouse updated successfully.");
          if (showViewWarehouseModal && viewWarehouseData && String(viewWarehouseData.id) === String(selectedWarehouseId)) {
            setViewWarehouseData((prev) => (prev ? { ...prev, ...editPayload, is_active: warehouseIsActive } : prev));
          }
          setShowWarehouseModal(false);
          setWarehouseModalMode('add');
          setSelectedWarehouseId(null);
          setWarehouseFormErrors({});
          loadStaticLookups();
          loadWarehousesOnly();
        } else {
          throw new Error(res?.message || "Server rejected warehouse update");
        }
      } else {
        const res = await createWarehouseApi(payload);
        if (!res?.success) {
          throw new Error("Server rejected warehouse creation");
        }
        toast.success("Warehouse unit created successfully.");
        setShowWarehouseModal(false);
        setWarehouseModalMode('add');
        setSelectedWarehouseId(null);
        setWhName('');
        setWhCode('');
        setWhLocation('');
        setWhCapacity(1000);
        setWarehouseIsActive(true);
        setWarehouseFormErrors({});

        // Update static lookup and table grid
        loadStaticLookups();
        loadWarehousesOnly();
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const setWarehouseFieldError = useCallback((field: WarehouseFormField, error?: string) => {
    setWarehouseFormErrors((prev) => {
      const next = { ...prev };
      if (error) next[field] = error;
      else delete next[field];
      return next;
    });
  }, []);

  const warehouseFieldClass = (field: WarehouseFormField, extra = '') =>
    `w-full bg-white dark:bg-[#0b0f19] border rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none ${extra} ${warehouseFormErrors[field] ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-white/10 focus:border-indigo-500'}`;

  const openAddWarehouse = () => {
    setWarehouseModalMode('add');
    setSelectedWarehouseId(null);
    setWarehouseIsActive(true);
    setWhName('');
    setWhCode('');
    setWhLocation('');
    setWhCapacity(1000);
    setWarehouseFormErrors({});
    setShowWarehouseModal(true);
  };

  const openViewWarehouse = async (warehouseId: number | string) => {
    setLoading(true);
    try {
      const res = await getWarehouseByIdApi(warehouseId);
      if (res?.success && res.data) {
        setViewWarehouseData(res.data);
        setShowViewWarehouseModal(true);
      } else {
        throw new Error(res?.message || 'Failed to fetch warehouse details.');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const openEditWarehouse = async (warehouseId: number | string) => {
    setLoading(true);
    try {
      const res = await getWarehouseByIdApi(warehouseId);
      if (res?.success && res.data) {
        const wh = res.data;
        setWarehouseModalMode('edit');
        setSelectedWarehouseId(wh.id ?? warehouseId);
        setWhName(wh.name || '');
        setWhCode((wh.code || '').toUpperCase());
        setWhLocation(wh.location || '');
        setWhCapacity(Number.isFinite(Number(wh.capacity)) ? Number(wh.capacity) : 1000);
        setWarehouseIsActive(wh.is_active !== false);
        setWarehouseFormErrors({});
        setShowWarehouseModal(true);
      } else {
        throw new Error(res?.message || 'Failed to fetch warehouse details.');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleWarehouseDelete = (warehouseId: number | string, name?: string) => {
    setDeleteTarget({ type: 'warehouse', id: warehouseId, name });
  };

  const setVendorFieldError = useCallback((field: VendorFormField, error?: string) => {
    setVendorFormErrors((prev) => {
      const next = { ...prev };
      if (error) next[field] = error;
      else delete next[field];
      return next;
    });
  }, []);

  const setItemFieldError = useCallback((field: ItemFormField, error?: string) => {
    setItemFormErrors((prev) => {
      const next = { ...prev };
      if (error) next[field] = error;
      else delete next[field];
      return next;
    });
  }, []);

  const itemFieldClass = (field: ItemFormField, extra = '') =>
    `w-full bg-white dark:bg-[#0b0f19] border rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none ${extra} ${itemFormErrors[field] ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-white/10 focus:border-indigo-500'}`;

  // Open Add Vendor form
  const openAddVendor = () => {
    setVendorModalMode('add');
    setSelectedVendorId(null);
    setVendorName('');
    setVendorContact('');
    setVendorEmail('');
    setVendorPhone('');
    setVendorGst('');
    setVendorType('inventory');
    setVendorServiceType('Medical Supplies');
    setVendorIsActive(true);
    setExistingVendorAddress('');
    setVendorFormErrors({});
    setShowVendorModal(true);
  };

  // Open View Vendor details from single GET API
  const openViewVendor = async (vendorId: number | string) => {
    setLoading(true);
    try {
      const res = await getVendorByIdApi(vendorId);
      if (res?.success && res.data) {
        setViewVendorData(res.data);
        setShowViewVendorModal(true);
      } else {
        throw new Error(res?.message || 'Failed to fetch vendor details.');
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  // Open Edit Vendor form and load details from single GET API
  const openEditVendor = async (vendorId: number | string) => {
    setLoading(true);
    try {
      const res = await getVendorByIdApi(vendorId);
      if (res?.success && res.data) {
        const v = res.data;
        const normalizedVendorType =
          v.vendor_type === 'expenses' ? 'expense' : (v.vendor_type || 'inventory');
        setVendorModalMode('edit');
        setSelectedVendorId(v.id ?? vendorId);
        setVendorName(v.name || '');
        setVendorContact(v.contact_person || '');
        setVendorEmail(v.email || '');
        setVendorPhone((v.phone || '').trim().slice(0, 13));
        setVendorGst((v.gst_number || '').toUpperCase());
        setVendorType(normalizedVendorType);
        setVendorServiceType(v.service_type || '');
        setVendorIsActive(v.is_active !== false);
        setExistingVendorAddress(v.address || '');
        setVendorFormErrors({});
        setShowVendorModal(true);
      } else {
        throw new Error(res?.message || "Failed to fetch vendor details.");
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  // Handle Vendor Delete
  const handleVendorDelete = (vendorId: number | string, name?: string) => {
    setDeleteTarget({ type: 'vendor', id: vendorId, name });
  };

  // Confirm Delete Action from Modal
  const confirmDeleteAction = async () => {
    if (!deleteTarget) return;
    setIsDeletingTarget(true);
    try {
      if (deleteTarget.type === 'item') {
        const res = await deleteInventoryItemApi(deleteTarget.id);
        if (res?.success) {
          toast.success("Inventory item deleted successfully.");
          loadItemsOnly();

        } else {
          throw new Error(res?.message || "Failed to delete inventory item.");
        }
      } else if (deleteTarget.type === 'transaction') {
        const res = await deleteStockTransactionApi(deleteTarget.id);
        if (res?.success) {
          toast.success(res.message || 'Stock transaction deleted successfully.');
          loadItemsOnly();
          loadTransactionsOnly();

          loadReorderAlertsOnly();
          loadConsumptionReportsOnly();
        } else {
          throw new Error(res?.message || 'Failed to delete stock transaction.');
        }
      } else if (deleteTarget.type === 'warehouse') {
        const res = await deleteWarehouseApi(deleteTarget.id);
        if (res?.success) {
          toast.success(res.message || 'Warehouse deleted successfully.');
          loadWarehousesOnly();
          loadStaticLookups();
        } else {
          throw new Error(res?.message || 'Failed to delete warehouse.');
        }
      } else if (deleteTarget.type === 'vendor') {
        const res = await deleteVendorApi(deleteTarget.id);
        if (res?.success) {
          toast.success(res.message || "Vendor partner deleted successfully.");
          loadVendorsOnly();
          loadStaticLookups();
        } else {
          throw new Error(res?.message || "Failed to delete vendor.");
        }
      }
      setDeleteTarget(null);
    } catch (err) {
      showApiError(err);
    } finally {
      setIsDeletingTarget(false);
    }
  };

  // Handle Vendor Create or Update Submission
  const handleVendorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const fieldErrors = collectVendorFormErrors({
      vendorName,
      vendorContact,
      vendorEmail,
      vendorPhone,
      vendorGst,
    });
    if (Object.keys(fieldErrors).length > 0) {
      setVendorFormErrors(fieldErrors);
      return;
    }
    if (!vendorServiceType.trim()) {
      toast.error("Service Type must be between 1 and 255 characters.");
      return;
    }

    const sanitizedName = vendorName.trim();
    const sanitizedContact = vendorContact.trim();
    const sanitizedEmail = vendorEmail.trim().toLowerCase();
    const sanitizedPhone = vendorPhone.replace(/\s/g, '');
    const sanitizedGst = vendorGst.trim().toUpperCase();
    const sanitizedAddress = existingVendorAddress.trim();

    // Duplicate checks only on create — edit relies on API validation
    if (vendorModalMode === 'add') {
      const isDuplicateEmail = lookupVendors.some(
        (v) => v.email?.trim().toLowerCase() === sanitizedEmail
      );
      if (isDuplicateEmail) {
        toast.error("A vendor with this email address already exists.");
        return;
      }

      const isDuplicatePhone = lookupVendors.some(
        (v) => normalizeVendorPhoneDigits(v.phone) === sanitizedPhone
      );
      if (isDuplicatePhone) {
        toast.error("A vendor with this mobile number already exists.");
        return;
      }

      const isDuplicateGst = lookupVendors.some(
        (v) => v.gst_number?.trim().toLowerCase() === sanitizedGst.toLowerCase()
      );
      if (isDuplicateGst) {
        toast.error("A vendor with this GST number already exists.");
        return;
      }
    }

    const normalizedVendorType = vendorType === 'expenses' ? 'expense' : vendorType;

    const payload: any = {
      name: sanitizedName,
      vendor_type: normalizedVendorType,
      contact_person: sanitizedContact,
      phone: sanitizedPhone,
      email: sanitizedEmail,
      address: sanitizedAddress,
      gst_number: sanitizedGst,
      service_type: vendorServiceType.trim(),
      is_active: vendorIsActive,
    };

    setLoading(true);
    try {
      if (vendorModalMode === 'edit') {
        if (!selectedVendorId) throw new Error("Invalid vendor ID");
        const editPayload = {
          name: sanitizedName,
          vendor_type: normalizedVendorType,
          contact_person: sanitizedContact,
          phone: sanitizedPhone,
          email: sanitizedEmail,
          address: sanitizedAddress,
          gst_number: sanitizedGst,
          service_type: vendorServiceType.trim(),
          is_active: vendorIsActive,
        };
        const res = await updateVendorApi(selectedVendorId, editPayload);
        if (res?.success && res.data) {
          toast.success(res.message || "Vendor updated successfully.");
          if (showViewVendorModal && viewVendorData && String(viewVendorData.id) === String(selectedVendorId)) {
            setViewVendorData((prev) => (prev ? { ...prev, ...editPayload, is_active: vendorIsActive } : prev));
          }
          setShowVendorModal(false);
          loadStaticLookups();
          loadVendorsOnly();
        } else {
          throw new Error(res?.message || "Server rejected vendor update");
        }
      } else {
        const res = await createVendorApi(payload);
        if (res?.success) {
          toast.success(res.message || "Supplier profile created successfully.");
          setShowVendorModal(false);
          loadStaticLookups();
          loadVendorsOnly();
        } else {
          throw new Error(res?.message || "Server rejected vendor creation");
        }
      }
    } catch (err) {
      showApiError(err);
    } finally {
      setLoading(false);
    }
  };

  // Sorting header click handler
  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const handleKpiCardClick = (key: InventoryKpiKey) => {
    setSelectedKpi(key);
    setSearch('');
    setDebouncedSearch('');
    setWhSearch('');
    setVendSearch('');
    setReportsSearch('');
    setCatFilter('All');
    setWarehouseFilter('All');
    setPage(1);
    setWhPage(1);
    setVendPage(1);

    if (
      key === 'totalItems' ||
      key === 'totalQuantity' ||
      key === 'lowStock' ||
      key === 'expiredItems' ||
      key === 'inventoryValue'
    ) {
      setActiveTab('items');
      return;
    }
    if (key === 'stockAlerts') {
      setActiveTab('reports');
      setReportsSubTab('alerts');
      return;
    }
    if (key === 'totalWarehouse' || key === 'activeWarehouse' || key === 'inactiveWarehouse') {
      setActiveTab('warehouses');
      return;
    }
    setActiveTab('vendors');
  };

  const kpiCardProps = (key: InventoryKpiKey, ringClass: string) => ({
    role: 'button' as const,
    tabIndex: 0,
    className: `h-full cursor-pointer transition-all duration-200 hover:scale-[1.02] ${
      selectedKpi === key ? ringClass : ''
    }`,
    onClick: () => handleKpiCardClick(key),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleKpiCardClick(key);
      }
    },
  });

  // Adaptive Creation Button handler
  const handleDynamicButtonClick = () => {
    if (activeTab === 'items') {
      openAddItem();
    } else if (activeTab === 'warehouses') {
      openAddWarehouse();
    } else if (activeTab === 'vendors') {
      openAddVendor();
    } else if (activeTab === 'reports') {
      openAddTransaction();
    }
  };

  // Dynamic button labels based on active tab
  const getDynamicButtonLabel = () => {
    switch (activeTab) {
      case 'items': return t('inventoryPage.actions.createItem', 'Create Item');
      case 'warehouses': return t('inventoryPage.actions.createWarehouse', 'Create Warehouse');
      case 'vendors': return t('inventoryPage.actions.createVendor', 'Create Vendor');
      case 'reports': return t('inventoryPage.actions.createTransaction', 'Create Transaction');
      default: return t('inventoryPage.actions.addRecord', 'Add Record');
    }
  };

  /** KPI cards: values from GET /inventory/dashboard with robust fallbacks */
  const inventorySummaryMetrics = useMemo(() => {
    const hasField = (obj: any, keys: string[]) => {
      if (!obj) return undefined;
      for (const k of keys) {
        if (obj[k] !== undefined && obj[k] !== null && !Number.isNaN(Number(obj[k]))) {
          return Number(obj[k]);
        }
      }
      return undefined;
    };

    const liveLowStock = items.filter(
      (item) => item.status === 'Low Stock' || (Number(item.quantity ?? 0) <= Number(item.minRequired ?? 10) && Number(item.quantity ?? 0) > 0)
    ).length;

    const apiLowStock = hasField(stockSummary, ['low_stock_count', 'low_stock', 'low_stock_alerts']) ??
      hasField(dashboardData, ['low_stock_count', 'low_stock', 'low_stock_alerts']);

    const effectiveLowStock = apiLowStock !== undefined
      ? apiLowStock
      : (reorderAlerts.length > 0 ? reorderAlerts.length : liveLowStock);

    const apiStockAlerts = hasField(stockSummary, ['stock_alerts', 'alerts_count']) ??
      hasField(dashboardData, ['stock_alerts', 'alerts_count']);

    const effectiveStockAlerts = apiStockAlerts !== undefined
      ? apiStockAlerts
      : effectiveLowStock;

    const apiTotalItems = hasField(stockSummary, ['total_items', 'totalItems', 'total_registered_items']) ??
      hasField(dashboardData, ['total_items', 'totalItems', 'total_registered_items']);

    const apiTotalQty = hasField(stockSummary, ['total_quantity', 'totalQuantity']) ??
      hasField(dashboardData, ['total_quantity', 'totalQuantity']);

    const apiExpired = hasField(stockSummary, ['expired_count', 'expiredCount', 'expired_items']) ??
      hasField(dashboardData, ['expired_count', 'expiredCount', 'expired_items']);

    const apiTotalVal = hasField(stockSummary, ['total_value', 'totalValue', 'inventory_value']) ??
      hasField(dashboardData, ['total_value', 'totalValue', 'inventory_value']);

    const apiActiveWh = hasField(stockSummary, ['active_warehouse_units', 'activeWarehouseUnits']) ??
      hasField(dashboardData, ['active_warehouse_units', 'activeWarehouseUnits']);

    const apiInactiveWh = hasField(stockSummary, ['inactive_warehouse_units', 'inactiveWarehouseUnits']) ??
      hasField(dashboardData, ['inactive_warehouse_units', 'inactiveWarehouseUnits']);

    const apiTotalWh = hasField(stockSummary, ['total_warehouses', 'totalWarehouses']) ??
      hasField(dashboardData, ['total_warehouses', 'totalWarehouses']);

    const apiTotalVendors = hasField(stockSummary, ['total_vendors', 'totalVendors', 'vendors_count']) ??
      hasField(dashboardData, ['total_vendors', 'totalVendors', 'vendors_count']);

    const activeWarehouses = apiActiveWh !== undefined ? apiActiveWh : lookupWarehouses.filter(isWarehouseUnitActive).length;
    const inactiveWarehouses = apiInactiveWh !== undefined ? apiInactiveWh : lookupWarehouses.filter((wh) => !isWarehouseUnitActive(wh)).length;

    return {
      totalItems: apiTotalItems !== undefined ? apiTotalItems : (items.length > 0 ? total : 0),
      totalQuantity: apiTotalQty !== undefined ? apiTotalQty : 0,
      lowStock: effectiveLowStock,
      expiredCount: apiExpired !== undefined ? apiExpired : 0,
      totalValue: apiTotalVal !== undefined ? apiTotalVal : 0,
      stockAlerts: effectiveStockAlerts,
      totalWarehouses: apiTotalWh !== undefined ? apiTotalWh : activeWarehouses + inactiveWarehouses,
      activeWarehouses,
      inactiveWarehouses,
      totalVendors: apiTotalVendors !== undefined ? apiTotalVendors : (vendors.length > 0 ? vendTotal : lookupVendors.length),
    };
  }, [stockSummary, reorderAlerts, items, dashboardData, total, warehouses.length, lookupWarehouses.length, vendors.length, vendTotal, lookupVendors.length]);

  const formattedInventoryValue = useMemo(
    () =>
      inventorySummaryMetrics.totalValue.toLocaleString('en-IN', {
        minimumFractionDigits: inventorySummaryMetrics.totalValue % 1 !== 0 ? 2 : 0,
        maximumFractionDigits: 2,
      }),
    [inventorySummaryMetrics.totalValue],
  );

  return (
    <ResponsiveLayout className="w-full min-w-0 space-y-3 sm:space-y-4 text-left relative min-h-screen bg-neutral-50 dark:bg-[#0b0f19] text-neutral-800 dark:text-white p-3 sm:p-4 md:p-6" fullWidth padding="none">

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 min-w-0">
        <div className="min-w-0 flex-1 [&>div]:mb-0">
          <PageHeader
            title={t('inventoryPage.header.title', 'Inventory Management')}
            subtitle={t('inventoryPage.header.subtitle', 'Oversee medical stock, physical storage layout, and authorized vendors registry.')}
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0 flex-wrap md:justify-end">
          <RefreshButton
            onRefresh={handleRefresh}
            loading={isRefreshing || loading}
          />

          {!(activeTab === 'vendors' && !hasVendorPermission('create')) && (
            <button
              onClick={handleDynamicButtonClick}
              className="flex items-center justify-center gap-2 px-3 sm:px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white shadow-sm cursor-pointer shrink-0"
            >
              <Plus size={14} className="shrink-0" />
              <span className="truncate">{getDynamicButtonLabel()}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main KPI / Summary Row - Rendered above section tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 min-w-0 [&_span.text-xl]:text-base sm:[&_span.text-xl]:text-lg xl:[&_span.text-xl]:text-xl [&_span.text-xl]:tracking-tight [&_.flex.items-center.justify-between]:gap-2">
        <StatCard
          title={t('inventoryPage.kpi.totalItems', 'Total Items')}
          value={inventorySummaryMetrics.totalItems}
          icon={Package}
          color="indigo"
          {...kpiCardProps('totalItems', 'ring-2 ring-indigo-500/50 border-indigo-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.totalQuantity', 'Total Quantity')}
          value={inventorySummaryMetrics.totalQuantity.toLocaleString('en-IN')}
          icon={Activity}
          color="blue"
          {...kpiCardProps('totalQuantity', 'ring-2 ring-blue-500/50 border-blue-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.lowStock', 'Low Stock')}
          value={inventorySummaryMetrics.lowStock}
          hint={t('inventoryPage.kpi.lowStockHint', 'Below reorder threshold')}
          icon={AlertTriangle}
          color="amber"
          {...kpiCardProps('lowStock', 'ring-2 ring-amber-500/50 border-amber-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.expiredItems', 'Expired Items')}
          value={inventorySummaryMetrics.expiredCount}
          icon={Calendar}
          color="rose"
          {...kpiCardProps('expiredItems', 'ring-2 ring-rose-500/50 border-rose-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.inventoryValue', 'Inventory Value')}
          value={`₹${formattedInventoryValue}`}
          icon={IndianRupee}
          color="emerald"
          {...kpiCardProps('inventoryValue', 'ring-2 ring-emerald-500/50 border-emerald-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.stockAlerts', 'Stock Alerts')}
          value={inventorySummaryMetrics.stockAlerts}
          icon={Bell}
          color="orange"
          {...kpiCardProps('stockAlerts', 'ring-2 ring-orange-500/50 border-orange-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.totalWarehouse', 'Total Warehouse')}
          value={inventorySummaryMetrics.totalWarehouses}
          icon={Building}
          color="violet"
          {...kpiCardProps('totalWarehouse', 'ring-2 ring-violet-500/50 border-violet-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.activeWarehouse', 'Active Warehouse')}
          value={inventorySummaryMetrics.activeWarehouses}
          icon={Building}
          color="teal"
          {...kpiCardProps('activeWarehouse', 'ring-2 ring-teal-500/50 border-teal-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.inactiveWarehouse', 'Inactive Warehouse')}
          value={inventorySummaryMetrics.inactiveWarehouses}
          icon={Building}
          color="neutral"
          {...kpiCardProps('inactiveWarehouse', 'ring-2 ring-neutral-500/50 border-neutral-500')}
        />
        <StatCard
          title={t('inventoryPage.kpi.totalVendors', 'Total Vendors')}
          value={inventorySummaryMetrics.totalVendors}
          icon={Users}
          color="sky"
          {...kpiCardProps('totalVendors', 'ring-2 ring-sky-500/50 border-sky-500')}
        />
      </div>

      {/* Navigation tabs */}
      <div className="flex border-b border-neutral-200 dark:border-white/10 pb-0.5 gap-1.5 overflow-x-auto min-w-0 scrollbar-thin">
        {[
          { id: 'items', label: t('inventoryPage.tabs.items', 'Inventory Stock'), icon: Package },
          { id: 'warehouses', label: t('inventoryPage.tabs.warehouses', { count: inventorySummaryMetrics.totalWarehouses, defaultValue: `Warehouses (${inventorySummaryMetrics.totalWarehouses})` }), icon: Building },
          { id: 'vendors', label: t('inventoryPage.tabs.vendors', 'Authorized Vendors'), icon: Users },
          { id: 'reports', label: t('inventoryPage.tabs.reports', 'Transactions & Alerts'), icon: FileSpreadsheet }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setSelectedKpi(null);
                setActiveTab(tab.id as any);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer shrink-0
                ${isActive
                  ? 'bg-indigo-50 text-indigo-600 border border-indigo-200/50'
                  : 'text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 hover:text-neutral-900 dark:text-white hover:bg-neutral-100 hover:dark:bg-white/10 dark:bg-white/10'}`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Tab Content */}
      <div className="min-h-[400px] min-w-0">
        {activeTab === 'items' && (
          <div className="space-y-3 min-w-0">

            {/* Search and category filters */}
            <div className="rounded-xl border border-neutral-200 dark:border-white/10 bg-gradient-to-br from-white via-neutral-50 to-white p-2.5 sm:p-3 shadow-sm min-w-0 space-y-2.5">
              {/* Row 1: Search + action buttons */}
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {/* Search Field */}
                <div className="relative flex-1 min-w-0 w-full sm:min-w-[180px] sm:max-w-md group">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 transition-colors group-focus-within:text-indigo-500" />
                  <input
                    type="text"
                    placeholder={t('inventoryPage.search.items', 'Search item name...')}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    className={SEARCH_INPUT_CLASS}
                  />
                </div>

                {/* Hidden File Input for Bulk Upload */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleBulkUploadFileChange}
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                />

                {/* Button 1: Download Bulk Template */}
                <button
                  type="button"
                  onClick={handleDownloadBulkTemplate}
                  disabled={isDownloadingTemplate}
                  title="Download Bulk Upload Template"
                  className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] px-2.5 sm:px-3 text-xs font-bold text-neutral-700 dark:text-neutral-200 shadow-xs hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-700 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isDownloadingTemplate ? (
                    <Loader2 size={14} className="animate-spin text-emerald-600 shrink-0" />
                  ) : (
                    <FileSpreadsheet size={14} className="text-emerald-600 shrink-0" />
                  )}
                  <span className="hidden md:inline">{t('inventoryPage.actions.downloadTemplate', 'Download Template')}</span>
                  <span className="md:hidden">{t('inventoryPage.actions.template', 'Template')}</span>
                </button>

                {/* Button 2: Bulk Upload */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingBulk}
                  title="Upload Items Bulk"
                  className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] px-2.5 sm:px-3 text-xs font-bold text-neutral-700 dark:text-neutral-200 shadow-xs hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isUploadingBulk ? (
                    <Loader2 size={15} className="animate-spin text-indigo-600" />
                  ) : (
                    <Upload size={15} className="text-indigo-600 shrink-0" />
                  )}
                  <span className="hidden sm:inline">{t('inventoryPage.actions.bulkUpload', 'Bulk Upload')}</span>
                  <span className="sm:hidden">{t('inventoryPage.actions.upload', 'Upload')}</span>
                </button>

                {/* Button 3: Export Inventory Items */}
                <div className="relative shrink-0" ref={exportDropdownRef}>
                  <div className="inline-flex rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-xs hover:border-blue-300 transition-all">
                    <button
                      type="button"
                      onClick={() => handleExportInventory('excel')}
                      disabled={isExporting}
                      title="Export Inventory Items (Excel)"
                      className="flex h-10 items-center justify-center gap-1.5 px-2.5 sm:px-3 text-xs font-bold text-neutral-700 dark:text-neutral-200 hover:bg-blue-50/50 hover:text-blue-700 transition-all disabled:opacity-50 cursor-pointer rounded-l-lg"
                    >
                      {isExporting ? (
                        <Loader2 size={14} className="animate-spin text-blue-600" />
                      ) : (
                        <Download size={14} className="text-blue-600 shrink-0" />
                      )}
                      <span className="hidden sm:inline">{t('inventoryPage.actions.exportItems', 'Export Items')}</span>
                      <span className="sm:hidden">{t('inventoryPage.actions.export', 'Export')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportDropdownOpen((prev) => !prev)}
                      disabled={isExporting}
                      title="More export options"
                      className="flex h-10 items-center px-2 text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:text-neutral-200 border-l border-neutral-200 dark:border-white/10 hover:bg-neutral-50 hover:dark:bg-white/5 dark:bg-white/5 transition-all disabled:opacity-50 cursor-pointer rounded-r-lg"
                    >
                      <ChevronDown size={14} className={`transition-transform duration-200 ${exportDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>

                  {exportDropdownOpen && (
                    <div className="absolute left-0 mt-1.5 z-50 w-44 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-1.5 shadow-lg">
                      <button
                        type="button"
                        onClick={() => handleExportInventory('excel')}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-blue-50 hover:text-blue-700 transition-colors text-left cursor-pointer"
                      >
                        <FileSpreadsheet size={14} className="text-emerald-600" />
                        <span>{t('inventoryPage.actions.exportExcel', 'Export Excel (.xlsx)')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportInventory('pdf')}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-rose-50 hover:text-rose-700 transition-colors text-left cursor-pointer"
                      >
                        <Download size={14} className="text-rose-600" />
                        <span>{t('inventoryPage.actions.exportPdf', 'Export PDF (.pdf)')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 2: Warehouse filter + category pills */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                <div className="relative w-full sm:w-44 shrink-0" ref={warehouseDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setWarehouseDropdownOpen((o) => !o)}
                    className="flex h-9 w-full items-center gap-2 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] pl-3 pr-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 shadow-xs outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10 cursor-pointer hover:border-neutral-300"
                  >
                    <Building size={14} className="shrink-0 text-neutral-400 dark:text-neutral-500" />
                    <span className="flex-1 truncate text-left">
                      {warehouseFilter === 'All'
                        ? t('inventoryPage.items.allWarehouses', 'All Warehouses')
                        : lookupWarehouses.find((w) => String(w.id) === String(warehouseFilter))?.name ?? t('inventoryPage.items.allWarehouses', 'All Warehouses')}
                    </span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-neutral-400 dark:text-neutral-500 transition-transform duration-200 ${warehouseDropdownOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {warehouseDropdownOpen && (
                    <div className="absolute left-0 right-0 z-50 mt-1.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-lg" style={{ overflow: 'hidden' }}>
                      <ul className="py-1 text-sm" style={{ maxHeight: '220px', overflowY: 'auto' }}>
                        {[{ id: 'All', name: t('inventoryPage.items.allWarehouses', 'All Warehouses') }, ...lookupWarehouses].map((w) => {
                          const isSelected = String(warehouseFilter) === String(w.id);
                          return (
                            <li key={w.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setWarehouseFilter(String(w.id));
                                  setPage(1);
                                  setWarehouseDropdownOpen(false);
                                }}
                                className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition-colors cursor-pointer
                                    ${isSelected
                                    ? 'bg-indigo-50 font-semibold text-indigo-700'
                                    : 'text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 hover:dark:bg-white/5 dark:bg-white/5'}`}
                              >
                                <Building size={13} className={isSelected ? 'text-indigo-500' : 'text-neutral-400 dark:text-neutral-500'} />
                                <span className="truncate">{w.name}</span>
                                {isSelected && <Check size={13} className="ml-auto shrink-0 text-indigo-600" />}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 gap-1 overflow-x-auto rounded-lg border border-neutral-200 dark:border-white/10 bg-neutral-50 dark:bg-white/5 p-1 min-w-0 scrollbar-thin">
                  {INVENTORY_CATEGORY_FILTERS.map((tab) => {
                    const isActive = catFilter === tab;
                    return (
                      <button
                        key={tab}
                        onClick={() => {
                          setCatFilter(tab);
                          setPage(1);
                        }}
                        className={`rounded-md px-2.5 py-1.5 text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0
                            ${isActive
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-neutral-600 dark:text-neutral-300 hover:bg-white dark:bg-[#0b0f19] hover:text-neutral-900 dark:text-white'}`}
                      >
                        {t(`inventoryPage.categories.${tab}`, tab)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Catalog Grid/Table */}
            <div className="p-2.5 sm:p-4 rounded-xl border bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 shadow-sm min-w-0 overflow-hidden">
              <div className="overflow-x-auto min-w-0 -mx-1 px-1">
                <table className={`${LIST_TABLE_CLASS} min-w-[1180px]`}>
                  <thead>
                    <tr className="select-none">
                      <th className={`${LIST_TH_CLASS} min-w-[56px] text-center`}>{t('inventoryPage.items.table.srNo', 'Sr No')}</th>
                      <th onClick={() => handleSort('name')} className={`${LIST_TH_CLASS} min-w-[180px] cursor-pointer hover:text-indigo-600`}>
                        {t('inventoryPage.items.table.itemName', 'Item Name')} {sortBy === 'name' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th onClick={() => handleSort('category')} className={`${LIST_TH_CLASS} min-w-[150px] cursor-pointer hover:text-indigo-600`}>
                        {t('inventoryPage.items.table.category', 'Category')} {sortBy === 'category' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th onClick={() => handleSort('quantity')} className={`${LIST_TH_CLASS} min-w-[110px] cursor-pointer hover:text-indigo-600`}>
                        {t('inventoryPage.items.table.inStock', 'In Stock')} {sortBy === 'quantity' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th onClick={() => handleSort('reorder_level')} className={`${LIST_TH_CLASS} min-w-[110px] cursor-pointer hover:text-indigo-600`}>
                        {t('inventoryPage.items.table.minTarget', 'Min Target')} {sortBy === 'reorder_level' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th onClick={() => handleSort('unit_cost')} className={`${LIST_TH_CLASS} min-w-[110px] cursor-pointer hover:text-indigo-600`}>
                        {t('inventoryPage.items.table.pricePerUnit', 'Price/Unit')} {sortBy === 'unit_cost' ? (sortOrder === 'asc' ? '▲' : '▼') : ''}
                      </th>
                      <th className={`${LIST_TH_CLASS} min-w-[170px]`}>{t('inventoryPage.items.table.supplierPartner', 'Supplier Partner')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[130px]`}>{t('inventoryPage.items.table.status', 'Status')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[130px] text-right`}>{t('inventoryPage.items.table.actions', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="text-center py-8 text-neutral-400 dark:text-neutral-500 font-semibold">
                          {debouncedSearch.trim()
                            ? t('inventoryPage.items.table.noMatch', 'No items matched your search.')
                            : t('inventoryPage.items.table.noData', 'No matching records found. Register a batch or change filters.')}
                        </td>
                      </tr>
                    ) : (
                      items.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-neutral-50 hover:dark:bg-white/5 transition-colors">
                          <td className={`${LIST_TD_CLASS} text-center font-mono text-neutral-500 dark:text-neutral-400`}>
                            {getListSerialNumber(idx, page)}
                          </td>
                          <td className={`${LIST_TD_CLASS} font-bold text-neutral-800 dark:text-white whitespace-normal break-words`}>
                            {item.name}
                          </td>
                          <td className={`${LIST_TD_CLASS} text-neutral-600 dark:text-neutral-300`}>
                            <ExpandableText text={item.category} maxLength={22} className="text-xs" />
                          </td>
                          <td className={`${LIST_TD_CLASS} font-mono font-semibold text-indigo-600`}>{item.quantity} {item.unit}</td>
                          <td className={`${LIST_TD_CLASS} font-mono text-neutral-600 dark:text-neutral-300`}>{item.minRequired}</td>
                          <td className={`${LIST_TD_CLASS} font-mono text-neutral-600 dark:text-neutral-300`}>₹{item.pricePerUnit.toFixed(2)}</td>
                          <td className={`${LIST_TD_CLASS} text-neutral-600 dark:text-neutral-300`}>
                            <ExpandableText text={item.supplier} maxLength={22} className="text-xs" />
                          </td>
                          <td className={LIST_TD_CLASS}>
                            <StatusToggle
                              active={item.is_active !== false}
                              disabled={statusTogglingKey === `item:${item.id}`}
                              onToggle={() => handleToggleItemStatus(item)}
                            />
                          </td>
                          <td className={`${LIST_TD_CLASS} text-right`}>
                            <div className="inline-flex items-center justify-end gap-2">
                              <ViewActionButton
                                onClick={() => openViewItem(item)}
                                title={t('inventoryPage.items.table.viewItem', 'View Item Details')}
                                size={12}
                              />
                              <button
                                onClick={() => openEditItem(item)}
                                className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 hover:dark:bg-white/10 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-white transition-all cursor-pointer"
                                title={t('inventoryPage.items.table.editItem', 'Edit Item Details')}
                              >
                                <Edit size={12} />
                              </button>
                              <button
                                onClick={() => handleItemDelete(item.id, item.name)}
                                className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 hover:text-rose-700 transition-all cursor-pointer"
                                title={t('inventoryPage.items.table.deleteSku', 'Delete SKU')}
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

              {total > 0 && (
                <Pagination
                  page={page}
                  totalPages={pages}
                  totalItems={total}
                  pageSize={20}
                  onPageChange={setPage}
                  className="pt-4 mt-4 border-t border-neutral-100 dark:border-white/5"
                />
              )}
            </div>

          </div>
        )}

        {activeTab === 'warehouses' && (
          <div className="space-y-4 min-w-0">

            {/* Header section */}
            <div className="border-b border-neutral-200 dark:border-white/10 pb-2">
              <h4 className="font-bold text-xs sm:text-sm uppercase tracking-wider text-neutral-800 dark:text-white break-words">{t('inventoryPage.warehouses.sectionTitle', 'Warehousing & Storage Units')}</h4>
            </div>

            <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-gradient-to-br from-white via-neutral-50 to-white p-3.5 shadow-sm">
              <div className="relative w-full xl:max-w-xs group">
                <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 transition-colors group-focus-within:text-indigo-500" />
                <input
                  type="text"
                  placeholder={t('inventoryPage.search.warehouses', 'Search warehouse name, code, location...')}
                  value={whSearch}
                  onChange={(e) => {
                    setWhSearch(e.target.value);
                    setWhPage(1);
                  }}
                  className={SEARCH_INPUT_CLASS}
                />
              </div>
            </div>

            {/* Warehouse Table list */}
            <div className="p-3 sm:p-6 rounded-2xl border bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 shadow-sm min-w-0 overflow-hidden">
              <div className="overflow-x-auto min-w-0 -mx-1 px-1">
                <table className={`${LIST_TABLE_CLASS} min-w-[860px]`}>
                  <thead>
                    <tr>
                      <th className={`${LIST_TH_CLASS} min-w-[56px] text-center`}>{t('inventoryPage.warehouses.table.srNo', 'Sr No')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[200px]`}>{t('inventoryPage.warehouses.table.name', 'Warehouse Name')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[200px]`}>{t('inventoryPage.warehouses.table.location', 'Location')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[130px]`}>{t('inventoryPage.warehouses.table.capacity', 'Capacity')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[140px] text-center`}>{t('inventoryPage.warehouses.table.status', 'Status')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[140px] text-right`}>{t('inventoryPage.warehouses.table.actions', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {warehouses.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-8 text-neutral-400 dark:text-neutral-500 font-semibold">
                          {whSearch.trim()
                            ? t('inventoryPage.warehouses.table.noMatch', 'No warehouses matched your search.')
                            : t('inventoryPage.warehouses.table.noData', 'No warehouse storage units registered.')}
                        </td>
                      </tr>
                    ) : (
                      warehouses.map((wh, idx) => (
                        <tr key={wh.id} className="hover:bg-neutral-50 hover:dark:bg-white/5 transition-colors">
                          <td className={`${LIST_TD_CLASS} text-center font-mono text-neutral-500 dark:text-neutral-400`}>
                            {getListSerialNumber(idx, whPage)}
                          </td>
                          <td className={`${LIST_TD_CLASS} font-bold text-neutral-800 dark:text-white`}>
                            <div className="min-w-0">
                              <ExpandableText text={wh.name} maxLength={28} className="text-xs" />
                              <span className="text-[9px] text-neutral-400 dark:text-neutral-500 block font-mono mt-0.5">ID: {wh.id}</span>
                            </div>
                          </td>
                          <td className={`${LIST_TD_CLASS} text-neutral-600 dark:text-neutral-300`}>
                            <ExpandableText text={wh.location || 'N/A'} maxLength={32} className="text-xs" />
                          </td>
                          <td className={`${LIST_TD_CLASS} font-mono font-semibold text-neutral-800 dark:text-white`}>
                            {(wh.capacity ?? 1000).toLocaleString('en-IN')} {t('inventoryPage.warehouses.slots', 'slots')}
                          </td>
                          <td className={`${LIST_TD_CLASS} text-center`}>
                            <div className="inline-flex items-center justify-center">
                              <StatusToggle
                                active={wh.is_active !== false}
                                disabled={statusTogglingKey === `warehouse:${wh.id}`}
                                onToggle={() => handleToggleWarehouseStatus(wh)}
                              />
                            </div>
                          </td>
                          <td className={`${LIST_TD_CLASS} text-right`}>
                            <div className="inline-flex items-center justify-end gap-2">
                              <ViewActionButton
                                onClick={() => openViewWarehouse(wh.id!)}
                                title={t('inventoryPage.warehouses.table.view', 'View Warehouse')}
                                size={12}
                              />
                              <button
                                onClick={() => openEditWarehouse(wh.id!)}
                                className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 hover:dark:bg-white/10 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-white transition-all cursor-pointer"
                                title={t('inventoryPage.warehouses.table.edit', 'Edit Warehouse')}
                              >
                                <Edit size={12} />
                              </button>
                              <button
                                onClick={() => handleWarehouseDelete(wh.id!, wh.name)}
                                className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 hover:text-rose-700 transition-all cursor-pointer"
                                title={t('inventoryPage.warehouses.table.delete', 'Delete Warehouse')}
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

              {whTotal > 0 && (
                <Pagination
                  page={whPage}
                  totalPages={whPages}
                  totalItems={whTotal}
                  pageSize={20}
                  onPageChange={setWhPage}
                  className="pt-4 mt-4 border-t border-neutral-100 dark:border-white/5"
                />
              )}
            </div>

          </div>
        )}

        {activeTab === 'vendors' && (
          <div className="space-y-4 min-w-0">

            {/* Header section */}
            <div className="border-b border-neutral-200 dark:border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h4 className="font-bold text-xs sm:text-sm uppercase tracking-wider text-neutral-800 dark:text-white break-words">{t('inventoryPage.vendors.sectionTitle', 'Supply Chain & Vendors Registry')}</h4>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  type="file"
                  ref={vendorFileInputRef}
                  onChange={handleVendorBulkUploadFileChange}
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={handleDownloadVendorBulkTemplate}
                  disabled={isDownloadingVendorTemplate}
                  title={t('inventoryPage.vendors.bulk.downloadTemplateTitle', 'Download Bulk Template')}
                  className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] px-2.5 sm:px-3 text-xs font-bold text-neutral-700 dark:text-neutral-200 shadow-xs hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-700 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isDownloadingVendorTemplate ? (
                    <Loader2 size={14} className="animate-spin text-emerald-600 shrink-0" />
                  ) : (
                    <FileSpreadsheet size={14} className="text-emerald-600 shrink-0" />
                  )}
                  <span className="hidden md:inline">{t('inventoryPage.actions.downloadTemplate', 'Download Template')}</span>
                  <span className="md:hidden">{t('inventoryPage.actions.template', 'Template')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => vendorFileInputRef.current?.click()}
                  disabled={isUploadingVendorBulk}
                  title={t('inventoryPage.vendors.bulk.uploadTitle', 'Upload Vendors Bulk')}
                  className="flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] px-2.5 sm:px-3 text-xs font-bold text-neutral-700 dark:text-neutral-200 shadow-xs hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {isUploadingVendorBulk ? (
                    <Loader2 size={15} className="animate-spin text-indigo-600" />
                  ) : (
                    <Upload size={15} className="text-indigo-600 shrink-0" />
                  )}
                  <span className="hidden sm:inline">{t('inventoryPage.actions.bulkUpload', 'Bulk Upload')}</span>
                  <span className="sm:hidden">{t('inventoryPage.actions.upload', 'Upload')}</span>
                </button>
                <div className="relative shrink-0" ref={vendorExportDropdownRef}>
                  <div className="inline-flex rounded-lg border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] shadow-xs hover:border-blue-300 transition-all">
                    <button
                      type="button"
                      onClick={() => handleExportVendors('excel')}
                      disabled={isExportingVendors}
                      title={t('inventoryPage.vendors.bulk.exportTitle', 'Export Vendors')}
                      className="flex h-10 items-center justify-center gap-1.5 px-2.5 sm:px-3 text-xs font-bold text-neutral-700 dark:text-neutral-200 hover:bg-blue-50/50 hover:text-blue-700 transition-all disabled:opacity-50 cursor-pointer rounded-l-lg"
                    >
                      {isExportingVendors ? (
                        <Loader2 size={14} className="animate-spin text-blue-600" />
                      ) : (
                        <Download size={14} className="text-blue-600 shrink-0" />
                      )}
                      <span className="hidden sm:inline">{t('inventoryPage.vendors.bulk.exportVendors', 'Export Vendors')}</span>
                      <span className="sm:hidden">{t('inventoryPage.actions.export', 'Export')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVendorExportDropdownOpen((prev) => !prev)}
                      disabled={isExportingVendors}
                      title={t('inventoryPage.actions.moreExportOptions', 'More export options')}
                      className="flex h-10 items-center px-2 text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:text-neutral-200 border-l border-neutral-200 dark:border-white/10 hover:bg-neutral-50 hover:dark:bg-white/5 dark:bg-white/5 transition-all disabled:opacity-50 cursor-pointer rounded-r-lg"
                    >
                      <ChevronDown size={14} className={`transition-transform duration-200 ${vendorExportDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                  </div>
                  {vendorExportDropdownOpen && (
                    <div className="absolute right-0 mt-1.5 z-50 w-44 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-1.5 shadow-lg">
                      <button
                        type="button"
                        onClick={() => handleExportVendors('excel')}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-blue-50 hover:text-blue-700 transition-colors text-left cursor-pointer"
                      >
                        <FileSpreadsheet size={14} className="text-emerald-600" />
                        <span>{t('inventoryPage.actions.exportExcel', 'Export Excel (.xlsx)')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportVendors('pdf')}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-rose-50 hover:text-rose-700 transition-colors text-left cursor-pointer"
                      >
                        <Download size={14} className="text-rose-600" />
                        <span>{t('inventoryPage.actions.exportPdf', 'Export PDF (.pdf)')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-gradient-to-br from-white via-neutral-50 to-white p-3.5 shadow-sm">
              <div className="relative w-full xl:max-w-xs group">
                <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 transition-colors group-focus-within:text-indigo-500" />
                <input
                  type="text"
                  placeholder={t('inventoryPage.search.vendors', 'Search vendor name, person name, email, or phone...')}
                  value={vendSearch}
                  onChange={(e) => {
                    setVendSearch(e.target.value);
                    setVendPage(1);
                  }}
                  className={SEARCH_INPUT_CLASS}
                />
              </div>
            </div>

            {/* Vendor Table list */}
            <div className="p-3 sm:p-5 rounded-2xl border bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 shadow-sm overflow-hidden min-w-0">
              <div className="overflow-x-auto min-w-0 -mx-1 px-1">
                <table className={`${LIST_TABLE_CLASS} min-w-[1620px]`}>
                  <thead>
                    <tr>
                      <th className={`${LIST_TH_CLASS} min-w-[56px] text-center`}>{t('inventoryPage.vendors.table.srNo', 'Sr No')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[180px]`}>{t('inventoryPage.vendors.table.name', 'Vendor Partner')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[140px]`}>{t('inventoryPage.vendors.table.typeAndService', 'Type & Service')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[170px]`}>{t('inventoryPage.vendors.table.personName', 'Person Name')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[220px]`}>{t('inventoryPage.vendors.table.contactInfo', 'Contact Info')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[150px]`}>{t('inventoryPage.vendors.table.gstNumber', 'GST Number')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[180px]`}>{t('inventoryPage.vendors.table.logisticsDepot', 'Logistics Depot')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[160px]`}>{t('inventoryPage.vendors.table.timeline', 'Timeline')}</th>
                      <th className={`${LIST_TH_CLASS} min-w-[140px] text-center`}>{t('inventoryPage.vendors.table.status', 'Status')}</th>
                      {(hasVendorPermission('read') || hasVendorPermission('update') || hasVendorPermission('delete')) && (
                        <th className={`${LIST_TH_CLASS} min-w-[140px] text-right`}>{t('inventoryPage.vendors.table.actions', 'Actions')}</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {vendors.length === 0 ? (
                      <tr>
                        <td colSpan={hasVendorPermission('read') || hasVendorPermission('update') || hasVendorPermission('delete') ? 10 : 9} className="text-center py-8 text-neutral-400 dark:text-neutral-500 font-semibold">
                          {vendSearch.trim()
                            ? t('inventoryPage.vendors.table.noMatch', 'No vendors matched your search.')
                            : t('inventoryPage.vendors.table.noData', 'No supply partners registered.')}
                        </td>
                      </tr>
                    ) : (
                      vendors.map((vendor, idx) => (
                        <tr key={vendor.id} className="hover:bg-neutral-50 hover:dark:bg-white/5 transition-colors">
                          <td className={`${LIST_TD_CLASS} text-center font-mono text-neutral-500 dark:text-neutral-400 text-[11px]`}>
                            {getListSerialNumber(idx, vendPage, 10)}
                          </td>
                          <td className={`${LIST_TD_CLASS} font-bold text-neutral-800 dark:text-white`}>
                            <ExpandableText text={vendor.name} maxLength={24} className="text-xs" />
                          </td>
                          <td className={LIST_TD_CLASS}>
                            <div className="flex flex-col gap-1.5 min-w-0">
                              <span className={`inline-flex w-fit items-center px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border
                                ${vendor.vendor_type === 'inventory' ? 'bg-blue-50 border-blue-100 text-blue-600' : 'bg-amber-50 border-amber-100 text-amber-600'}`}>
                                {vendor.vendor_type}
                              </span>
                              <div className="text-[10px] text-neutral-500 dark:text-neutral-400 font-medium min-w-0">
                                <ExpandableText text={vendor.service_type || 'N/A'} maxLength={20} className="text-[10px]" />
                              </div>
                            </div>
                          </td>
                          <td className={`${LIST_TD_CLASS} text-neutral-700 dark:text-neutral-300 font-semibold`}>
                            <ExpandableText text={vendor.contact_person || 'N/A'} maxLength={22} className="text-xs" />
                          </td>
                          <td className={LIST_TD_CLASS}>
                            <div className="flex flex-col gap-1.5 text-neutral-500 dark:text-neutral-400 font-mono text-[10px] min-w-0">
                              {vendor.email && (
                                <div className="flex items-center gap-2 min-w-0 text-indigo-600">
                                  <Mail size={12} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                                  <ExpandableText text={vendor.email} maxLength={24} className="text-[11px] min-w-0" />
                                </div>
                              )}
                              {vendor.phone && (
                                <div className="flex items-center gap-2 min-w-0 text-neutral-600 dark:text-neutral-300">
                                  <Phone size={12} className="text-neutral-400 dark:text-neutral-500 shrink-0" />
                                  <span className="truncate">{vendor.phone}</span>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className={`${LIST_TD_CLASS} font-mono text-[11px] text-neutral-500 dark:text-neutral-400`}>
                            <span className="block truncate" title={vendor.gst_number || 'N/A'}>{vendor.gst_number || 'N/A'}</span>
                          </td>
                          <td className={`${LIST_TD_CLASS} text-neutral-500 dark:text-neutral-400`} title={vendor.address}>
                            <ExpandableText text={vendor.address || 'N/A'} maxLength={24} className="text-xs" />
                          </td>
                          <td className={`${LIST_TD_CLASS} text-[11px] text-neutral-500 dark:text-neutral-400 font-mono`}>
                            <div className="flex flex-col gap-1 leading-relaxed">
                              <div className="truncate">{t('inventoryPage.vendors.registered', { date: vendor.created_at ? new Date(vendor.created_at).toLocaleDateString() : 'N/A', defaultValue: `Registered: ${vendor.created_at ? new Date(vendor.created_at).toLocaleDateString() : 'N/A'}` })}</div>
                              {vendor.updated_at && (
                                <div className="truncate text-neutral-400 dark:text-neutral-500">{t('inventoryPage.vendors.updated', { date: new Date(vendor.updated_at).toLocaleDateString(), defaultValue: `Updated: ${new Date(vendor.updated_at).toLocaleDateString()}` })}</div>
                              )}
                            </div>
                          </td>
                          <td className={`${LIST_TD_CLASS} text-center`}>
                            <div className="inline-flex items-center justify-center">
                              <StatusToggle
                                active={vendor.is_active !== false}
                                disabled={statusTogglingKey === `vendor:${vendor.id}`}
                                onToggle={() => handleToggleVendorStatus(vendor)}
                              />
                            </div>
                          </td>
                          {(hasVendorPermission('read') || hasVendorPermission('update') || hasVendorPermission('delete')) && (
                            <td className={`${LIST_TD_CLASS} text-right`}>
                              <div className="inline-flex items-center justify-end gap-2.5">
                                {hasVendorPermission('read') && (
                                  <ViewActionButton
                                    onClick={() => openViewVendor(vendor.id!)}
                                    title={t('inventoryPage.vendors.table.view', 'View Vendor Details')}
                                    size={12}
                                  />
                                )}
                                {hasVendorPermission('update') && (
                                  <button
                                    onClick={() => openEditVendor(vendor.id!)}
                                    className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 hover:dark:bg-white/10 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white transition-all cursor-pointer"
                                    title={t('inventoryPage.vendors.table.edit', 'Edit Vendor Details')}
                                  >
                                    <Edit size={12} />
                                  </button>
                                )}
                                {hasVendorPermission('delete') && (
                                  <button
                                    onClick={() => handleVendorDelete(vendor.id!, vendor.name || vendor.company_name)}
                                    className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 hover:text-rose-700 transition-all cursor-pointer"
                                    title={t('inventoryPage.vendors.table.delete', 'Delete Vendor')}
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {vendTotal > 0 && (
                <Pagination
                  page={vendPage}
                  totalPages={vendPages}
                  totalItems={vendTotal}
                  pageSize={10}
                  onPageChange={setVendPage}
                  className="pt-4 mt-4 border-t border-neutral-100 dark:border-white/5"
                />
              )}
            </div>

          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-4 min-w-0">

            <div className="rounded-2xl border border-neutral-200 dark:border-white/10 bg-gradient-to-br from-white via-neutral-50 to-white p-3 sm:p-3.5 shadow-sm min-w-0">
              <div className="relative w-full min-w-0 xl:max-w-xs group">
                <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500 transition-colors group-focus-within:text-indigo-500" />
                <input
                  type="text"
                  placeholder={t('inventoryPage.search.reports', 'Search item name, SKU, transaction...')}
                  value={reportsSearch}
                  onChange={(e) => {
                    setReportsSearch(e.target.value);
                    setTxPage(1);
                  }}
                  className={SEARCH_INPUT_CLASS}
                />
              </div>
            </div>

            {/* Reports Nested Sub-tabs navigation */}
            <div className="flex flex-wrap border-b border-neutral-200 dark:border-white/10 pb-1 mb-4 gap-2 min-w-0">
              {[
                { id: 'transactions', label: t('inventoryPage.reports.subTabs.transactions', 'Stock Ledger Transactions') },
                { id: 'alerts', label: t('inventoryPage.reports.subTabs.alerts', 'Reorder Safety Alerts') },
                { id: 'consumption', label: t('inventoryPage.reports.subTabs.consumption', 'Consumption Statistics') }
              ].map(sub => (
                <button
                  key={sub.id}
                  onClick={() => setReportsSubTab(sub.id as any)}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0
                    ${reportsSubTab === sub.id
                      ? 'bg-neutral-800 dark:bg-white text-white dark:text-neutral-900 shadow-sm'
                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:text-white hover:bg-neutral-100 hover:dark:bg-white/10 dark:bg-white/10'}`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {/* Sub-tab 1: Transactions List */}
            {reportsSubTab === 'transactions' && (
              <div className="space-y-4">

                {/* Filters Row */}
                <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between min-w-0">
                  <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto min-w-0">
                    {/* Item ID filter selector */}
                    <select
                      value={txFilterItem}
                      onChange={(e) => {
                        setTxFilterItem(e.target.value);
                        setTxPage(1);
                      }}
                      className="flex-1 min-w-0 sm:flex-none px-3 py-2 bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 outline-none rounded-xl text-xs text-neutral-600 dark:text-neutral-300 focus:border-indigo-500 cursor-pointer"
                    >
                      <option value="All">{t('inventoryPage.reports.transactions.filterAllItems', 'All Inventory Items')}</option>
                      {lookupItems.map(i => (
                        <option key={i.id} value={i.id}>{i.name}</option>
                      ))}
                    </select>

                    {/* Transaction type selector */}
                    <select
                      value={txFilterType}
                      onChange={(e) => {
                        setTxFilterType(e.target.value);
                        setTxPage(1);
                      }}
                      className="flex-1 min-w-0 sm:flex-none px-3 py-2 bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 outline-none rounded-xl text-xs text-neutral-600 dark:text-neutral-300 focus:border-indigo-500 cursor-pointer"
                    >
                      <option value="All">{t('inventoryPage.reports.transactions.filterAllTypes', 'All Types')}</option>
                      <option value="INWARD">INWARD</option>
                      <option value="OUTWARD">OUTWARD</option>
                      <option value="TRANSFER">TRANSFER</option>
                      <option value="ADJUSTMENT">ADJUSTMENT</option>
                    </select>
                  </div>
                </div>

                {/* Transactions Table */}
                <div className="p-3 sm:p-6 rounded-2xl border bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 shadow-sm min-w-0 overflow-hidden">
                  <div className="overflow-x-auto min-w-0 -mx-1 px-1">
                    <table className="w-full min-w-[800px] text-left text-xs text-neutral-600 dark:text-neutral-300">
                      <thead>
                        <tr className="border-b border-neutral-200 dark:border-white/10 text-[10px] uppercase text-neutral-400 dark:text-neutral-500 font-bold">
                          <th className="py-3 px-4 w-14 text-center">{t('inventoryPage.reports.transactions.table.srNo', 'Sr No')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.transactions.table.txCode', 'TX Code')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.transactions.table.itemTarget', 'Item Target')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.transactions.table.warehouseDepot', 'Warehouse Depot')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.transactions.table.txType', 'TX Type')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.transactions.table.quantity', 'Quantity')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.transactions.table.unitCost', 'Unit Cost')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.transactions.table.referenceType', 'Reference Type')}</th>
                          <th className="py-3 px-4 text-right">{t('inventoryPage.reports.transactions.table.actions', 'Actions')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {transactions.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="text-center py-8 text-neutral-400 dark:text-neutral-500 font-semibold">
                              {reportsSearch.trim()
                                ? t('inventoryPage.reports.transactions.table.noMatch', 'No transactions matched your search.')
                                : t('inventoryPage.reports.transactions.table.noData', 'No stock transactions matched selected filters.')}
                            </td>
                          </tr>
                        ) : (
                          transactions.map((tx, idx) => (
                            <tr key={tx.id} className="hover:bg-neutral-50 hover:dark:bg-white/5 dark:bg-white/5 transition-colors">
                              <td className="py-3.5 px-4 text-center font-mono text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                                {getListSerialNumber(idx, txPage)}
                              </td>
                              <td className="py-3.5 px-4 font-mono font-bold text-neutral-800 dark:text-white">
                                {tx.transaction_number || `TX-${tx.id}`}
                              </td>
                              <td className="py-3.5 px-4 font-semibold text-neutral-700 dark:text-neutral-200">
                                <ExpandableText text={tx.item_name || getItemNameFromLookup(tx.item_id)} maxLength={28} />
                              </td>
                              <td className="py-3.5 px-4 text-neutral-600 dark:text-neutral-300">
                                <ExpandableText text={tx.warehouse_name || getWarehouseName(tx.warehouse_id)} maxLength={22} />
                                {tx.transaction_type === 'TRANSFER' && tx.target_warehouse_id && (
                                  <span className="text-[10px] text-indigo-500 block font-semibold mt-0.5">
                                    → <ExpandableText text={getWarehouseName(tx.target_warehouse_id)} maxLength={20} />
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-bold border uppercase
                                  ${tx.transaction_type === 'INWARD' ? 'bg-emerald-50 border-emerald-100 text-emerald-600' :
                                    tx.transaction_type === 'OUTWARD' ? 'bg-rose-50 border-rose-100 text-rose-600' :
                                      tx.transaction_type === 'TRANSFER' ? 'bg-blue-50 border-blue-100 text-blue-600' :
                                        'bg-amber-50 border-amber-100 text-amber-600'}`}>
                                  {tx.transaction_type}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono font-bold text-neutral-800 dark:text-white">
                                {tx.quantity}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-neutral-600 dark:text-neutral-300">
                                ₹{Number(tx.unit_cost ?? 0).toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                                {tx.reference_type || 'N/A'} {tx.reference_id ? `(#${tx.reference_id})` : ''}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <ViewActionButton
                                    onClick={() => openViewTransaction(tx.id!)}
                                    title={t('inventoryPage.reports.transactions.table.view', 'View Transaction')}
                                    size={12}
                                  />
                                  <button
                                    onClick={() => openEditTransaction(tx.id!)}
                                    className="p-1.5 rounded-lg border border-neutral-200 dark:border-white/10 hover:bg-neutral-100 hover:dark:bg-white/10 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 hover:text-neutral-800 dark:text-white transition-all cursor-pointer"
                                    title={t('inventoryPage.reports.transactions.table.edit', 'Edit Transaction')}
                                  >
                                    <Edit size={12} />
                                  </button>
                                  <button
                                    onClick={() => handleTransactionDelete(tx.id!)}
                                    className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 hover:text-rose-700 transition-all cursor-pointer"
                                    title={t('inventoryPage.reports.transactions.table.delete', 'Delete Transaction')}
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

                  {txTotal > 0 && (
                    <Pagination
                      page={txPage}
                      totalPages={txPages}
                      totalItems={txTotal}
                      pageSize={20}
                      onPageChange={setTxPage}
                      className="pt-4 mt-4 border-t border-neutral-100 dark:border-white/5"
                    />
                  )}
                </div>

              </div>
            )}

            {/* Sub-tab 2: Reorder Alerts */}
            {reportsSubTab === 'alerts' && (
              <div className="space-y-4">

                <div className="border-b border-neutral-200 dark:border-white/10 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 min-w-0">
                  <h5 className="font-bold text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-200 break-words">{t('inventoryPage.reports.alerts.title', 'Safety Threshold alerts')}</h5>
                  <span className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-bold bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full text-amber-700 shrink-0 self-start sm:self-center">
                    {t('inventoryPage.reports.alerts.warningsActive', { count: filteredReorderAlerts.length, defaultValue: `${filteredReorderAlerts.length} Warnings Active` })}
                  </span>
                </div>

                <div className="p-3 sm:p-6 rounded-2xl border bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 shadow-sm min-w-0 overflow-hidden">
                  <div className="overflow-x-auto min-w-0 -mx-1 px-1">
                    <table className="w-full min-w-[640px] text-left text-xs text-neutral-600 dark:text-neutral-300">
                      <thead>
                        <tr className="border-b border-neutral-200 dark:border-white/10 text-[10px] uppercase text-neutral-400 dark:text-neutral-500 font-bold">
                          <th className="py-3 px-4 w-14 text-center">{t('inventoryPage.reports.alerts.table.srNo', 'Sr No')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.alerts.table.itemName', 'Item Name')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.alerts.table.skuCode', 'SKU Code')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.alerts.table.currentStock', 'Current Stock')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.alerts.table.safetyLimit', 'Safety Limit')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.alerts.table.statusAlert', 'Status Alert')}</th>
                          <th className="py-3 px-4 text-right">{t('inventoryPage.reports.alerts.table.createdDate', 'Created Date')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filteredReorderAlerts.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-center py-8 text-neutral-400 dark:text-neutral-500 font-semibold">
                              {reportsSearch.trim()
                                ? t('inventoryPage.reports.alerts.table.noMatch', 'No reorder alerts matched your search.')
                                : t('inventoryPage.reports.alerts.table.noData', 'All products have safe inventory quantities. No safety alerts triggered.')}
                            </td>
                          </tr>
                        ) : (
                          filteredReorderAlerts.map((alert, idx) => (
                            <tr key={alert.id || idx} className="hover:bg-neutral-50 hover:dark:bg-white/5 dark:bg-white/5 transition-colors">
                              <td className="py-3.5 px-4 text-center font-mono text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                                {idx + 1}
                              </td>
                              <td className="py-3.5 px-4 font-bold text-neutral-800 dark:text-white">
                                <ExpandableText text={alert.item_name || getItemNameFromLookup(alert.item_id)} maxLength={28} />
                              </td>
                              <td className="py-3.5 px-4 font-mono text-neutral-600 dark:text-neutral-300">
                                {alert.sku || 'N/A'}
                              </td>
                              <td className="py-3.5 px-4 font-mono font-semibold text-rose-600">
                                {alert.current_quantity ?? alert.quantity ?? 0}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-neutral-600 dark:text-neutral-300">
                                {alert.reorder_level ?? 10}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-50 border border-amber-100 text-amber-700">
                                  <AlertTriangle size={10} className="animate-pulse" />
                                  {alert.status || 'Low Stock'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right text-neutral-400 dark:text-neutral-500 font-mono text-[10px]">
                                {alert.created_at ? new Date(alert.created_at).toLocaleDateString() : 'N/A'}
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

            {/* Sub-tab 3: Consumption Reports */}
            {reportsSubTab === 'consumption' && (
              <div className="space-y-4">

                <div className="flex flex-col sm:flex-row flex-wrap items-start sm:items-center justify-between gap-3 border-b border-neutral-200 dark:border-white/10 pb-3 min-w-0">
                  <div className="min-w-0 flex-1">
                    <h5 className="font-bold text-xs uppercase tracking-wider text-neutral-700 dark:text-neutral-200 break-words">{t('inventoryPage.reports.consumption.title', 'Consumption Statistics')}</h5>
                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-0.5 break-words">
                      {t('inventoryPage.reports.consumption.subtitle', 'Track item usage and total value by selected period.')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-bold shrink-0">{t('inventoryPage.reports.consumption.period', 'Period')}</span>
                    <select
                      value={consumptionPeriod}
                      onChange={(e) => setConsumptionPeriod(e.target.value as any)}
                      className="flex-1 sm:flex-none px-3.5 py-1.5 bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 outline-none rounded-xl text-xs text-neutral-600 dark:text-neutral-300 font-bold focus:border-indigo-500 cursor-pointer min-w-0"
                    >
                      <option value="daily">{t('inventoryPage.reports.consumption.periods.daily', 'Daily')}</option>
                      <option value="weekly">{t('inventoryPage.reports.consumption.periods.weekly', 'Weekly')}</option>
                      <option value="monthly">{t('inventoryPage.reports.consumption.periods.monthly', 'Monthly')}</option>
                      <option value="yearly">{t('inventoryPage.reports.consumption.periods.yearly', 'Yearly')}</option>
                    </select>
                  </div>
                </div>

                <div className="p-3 sm:p-6 rounded-2xl border bg-white dark:bg-[#0b0f19] border-neutral-200 dark:border-white/10 shadow-sm min-w-0 overflow-hidden">
                  <div className="overflow-x-auto min-w-0 -mx-1 px-1">
                    <table className="w-full min-w-[720px] text-left text-xs text-neutral-600 dark:text-neutral-300">
                      <thead>
                        <tr className="border-b border-neutral-200 dark:border-white/10 text-[10px] uppercase text-neutral-400 dark:text-neutral-500 font-bold">
                          <th className="py-3 px-4 w-14 text-center">{t('inventoryPage.reports.consumption.table.srNo', 'Sr No')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.consumption.table.period', 'Period')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.consumption.table.itemId', 'Item ID')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.consumption.table.itemName', 'Item Name')}</th>
                          <th className="py-3 px-4">{t('inventoryPage.reports.consumption.table.skuCode', 'SKU Code')}</th>
                          <th className="py-3 px-4 text-right">{t('inventoryPage.reports.consumption.table.quantityUsed', 'Quantity Used')}</th>
                          <th className="py-3 px-4 text-right">{t('inventoryPage.reports.consumption.table.totalValue', 'Total Value (₹)')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {filteredConsumptionReport.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="text-center py-8 text-neutral-400 dark:text-neutral-500 font-semibold">
                              {reportsSearch.trim()
                                ? t('inventoryPage.reports.consumption.table.noMatch', 'No consumption records matched your search.')
                                : t('inventoryPage.reports.consumption.table.noData', 'No consumption reports registered for this period.')}
                            </td>
                          </tr>
                        ) : (
                          filteredConsumptionReport.map((rep, idx) => (
                            <tr key={`${rep.item_id ?? 'item'}-${idx}`} className="hover:bg-neutral-50 hover:dark:bg-white/5 dark:bg-white/5 transition-colors">
                              <td className="py-3.5 px-4 text-center font-mono text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                                {idx + 1}
                              </td>
                              <td className="py-3.5 px-4 font-semibold text-neutral-800 dark:text-white capitalize">
                                {rep.period || consumptionPeriod}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-neutral-600 dark:text-neutral-300">
                                {rep.item_id ?? '—'}
                              </td>
                              <td className="py-3.5 px-4 font-bold text-neutral-700 dark:text-neutral-200">
                                <ExpandableText text={rep.item_name || getItemNameFromLookup(rep.item_id)} maxLength={28} />
                              </td>
                              <td className="py-3.5 px-4 font-mono text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                                {rep.sku || 'N/A'}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono font-bold text-indigo-600">
                                {formatConsumptionQuantity(rep.total_consumed)}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono font-bold text-neutral-800 dark:text-white">
                                {formatConsumptionCurrency(rep.total_value)}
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

          </div>
        )}
      </div>

      {/* MODALS SECTION */}

      {/* Sheet: View Item Details */}
      <Sheet open={showViewItemModal && !!viewItemData} onOpenChange={(open) => { if (!open) { setShowViewItemModal(false); setViewItemData(null); } }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Eye className="text-indigo-600 inline mr-2" size={18} />
              {t('inventoryPage.items.viewModal.title', 'Inventory Item Details')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {viewItemData && (
              <DetailViewBody onClose={() => { setShowViewItemModal(false); setViewItemData(null); }}>
                <DetailViewGrid>
                  <DetailViewField label={t('inventoryPage.items.viewModal.itemName', 'Item Name')} value={viewItemData.name} fullWidth />
                  <DetailViewField label={t('inventoryPage.items.viewModal.sku', 'SKU')} value={viewItemData.sku} variant="highlight" />
                  <DetailViewField label={t('inventoryPage.items.viewModal.barcode', 'Barcode')} value={viewItemData.barcode} variant="mono" />
                  <DetailViewField label={t('inventoryPage.items.viewModal.category', 'Category')} value={viewItemData.category} />
                  <DetailViewField
                    label={t('inventoryPage.items.viewModal.quantity', 'Quantity')}
                    value={`${viewItemData.quantity ?? 0} ${viewItemData.unit || ''}`.trim()}
                    variant="highlight"
                  />
                  <DetailViewField label={t('inventoryPage.items.viewModal.unit', 'Unit')} value={viewItemData.unit} variant="mono" />
                  <DetailViewField label={t('inventoryPage.items.viewModal.unitCost', 'Unit Cost')} value={`₹${Number(viewItemData.unit_cost ?? 0).toFixed(2)}`} variant="mono" />
                  <DetailViewField label={t('inventoryPage.items.viewModal.reorderLevel', 'Reorder Level')} value={viewItemData.reorder_level} variant="mono" />
                  <DetailViewField label={t('inventoryPage.items.viewModal.expiryDate', 'Expiry Date')} value={viewItemData.expiry_date} variant="mono" />
                  <DetailViewField
                    label={t('inventoryPage.items.viewModal.warehouse', 'Warehouse')}
                    value={(viewItemData.warehouse_name && viewItemData.warehouse_name !== 'N/A') ? viewItemData.warehouse_name : (viewItemData.warehouse?.name || getWarehouseName(viewItemData.warehouse_id))}
                  />
                  <DetailViewField
                    label={t('inventoryPage.items.viewModal.vendor', 'Vendor')}
                    value={(viewItemData.vendor_name && viewItemData.vendor_name !== 'N/A') ? viewItemData.vendor_name : (viewItemData.vendor?.name || getVendorName(viewItemData.vendor_id))}
                  />
                  <DetailViewField
                    label={t('inventoryPage.items.viewModal.department', 'Department')}
                    value={(viewItemData.department_name && viewItemData.department_name !== 'N/A') ? viewItemData.department_name : (viewItemData.department?.name || getDepartmentName(viewItemData.department_id))}
                  />
                  <DetailViewField
                    label={t('inventoryPage.items.viewModal.status', 'Status')}
                    value={viewItemData.is_active !== false ? t('inventoryPage.status.active', 'Active') : t('inventoryPage.status.inactive', 'Inactive')}
                    variant="badge"
                    badgeActive={viewItemData.is_active !== false}
                  />
                  <DetailViewField label={t('inventoryPage.items.viewModal.createdAt', 'Created At')} value={formatDetailDate(viewItemData.created_at)} variant="mono" />
                  <DetailViewField label={t('inventoryPage.items.viewModal.updatedAt', 'Updated At')} value={formatDetailDate(viewItemData.updated_at)} variant="mono" />
                </DetailViewGrid>
              </DetailViewBody>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Sheet: Add/Edit Item */}
      <Sheet open={showItemModal} onOpenChange={(open) => { if (!open) setShowItemModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Package className="text-indigo-600 inline mr-2" size={18} />
              {itemModalMode === 'add' ? t('inventoryPage.items.formModal.addTitle', 'Register Stock Item') : t('inventoryPage.items.formModal.editTitle', 'Update Stock Item Details')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleItemSubmit} className="space-y-4 text-xs" noValidate>
              {Object.keys(itemFormErrors).length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700 font-medium">
                  {t('inventoryPage.items.formModal.validationError', { count: Object.keys(itemFormErrors).length, defaultValue: `Please correct ${Object.keys(itemFormErrors).length} field(s) below before saving.` })}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.itemName', 'Item Name')} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder={t('inventoryPage.items.formModal.itemNamePlaceholder', 'e.g. Paracetamol 500mg Tablet')}
                      value={itemName}
                      onChange={(e) => {
                        setItemName(e.target.value);
                        if (itemFormErrors.itemName) {
                          setItemFieldError('itemName');
                        }
                      }}
                      onBlur={() => {
                        if (!itemFormErrors.itemName || itemFormErrors.itemName === 'Item name is required.') {
                          setItemFieldError('itemName', getItemNameError(itemName));
                        }
                      }}
                      className={`${itemFieldClass('itemName')} ${itemFormErrors.itemName ? 'pr-9 border-red-500 focus:border-red-500' : ''}`}
                    />
                    {itemFormErrors.itemName && (
                      <AlertTriangle className="absolute right-3 top-2.5 h-4 w-4 text-red-500 pointer-events-none shrink-0" />
                    )}
                  </div>
                  {itemFormErrors.itemName && (
                    <p className="text-[10px] text-red-600 font-medium mt-1 flex items-center gap-1">
                      <AlertTriangle size={12} className="shrink-0 text-red-500" />
                      <span>{itemFormErrors.itemName}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                      {t('inventoryPage.items.formModal.skuCode', 'SKU Code')} {itemModalMode === 'add' ? <span className="text-red-500">*</span> : <span className="text-neutral-400 dark:text-neutral-500 font-normal">{t('inventoryPage.items.formModal.readOnly', '(Read-only)')}</span>}
                    </label>
                    <span className={`text-[9px] font-mono ${itemSku.length === 15 ? 'text-emerald-600 font-bold' : itemSku.length > 0 ? 'text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 font-medium' : 'text-neutral-400 dark:text-neutral-500'}`}>
                      {itemSku.length}/15
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder={t('inventoryPage.items.formModal.skuPlaceholder', 'e.g. MED-PARA-500-001')}
                    value={itemSku}
                    disabled={itemModalMode === 'edit'}
                    onChange={(e) => {
                      const val = e.target.value.slice(0, 15);
                      setItemSku(val);
                      if (itemFormErrors.itemSku && !getItemSkuError(val)) {
                        setItemFieldError('itemSku');
                      }
                    }}
                    onBlur={() => {
                      if (itemModalMode === 'add') {
                        setItemFieldError('itemSku', getItemSkuError(itemSku));
                      }
                    }}
                    className={`${itemFieldClass('itemSku')} font-mono ${itemModalMode === 'edit' ? 'bg-neutral-100 dark:bg-white/10 text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 cursor-not-allowed' : ''}`}
                  />
                  {itemFormErrors.itemSku && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemSku}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.barcode', 'Barcode')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    maxLength={13}
                    placeholder={t('inventoryPage.items.formModal.barcodePlaceholder', 'e.g. 8901234567890 (13 digits)')}
                    value={itemBarcode}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 13);
                      setItemBarcode(val);
                      if (itemFormErrors.itemBarcode && !getItemBarcodeError(val)) {
                        setItemFieldError('itemBarcode');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemBarcode', getItemBarcodeError(itemBarcode))}
                    className={`${itemFieldClass('itemBarcode')} font-mono`}
                  />
                  {itemFormErrors.itemBarcode && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemBarcode}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.category', 'Category')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={itemCategory}
                    onChange={(e) => {
                      setItemCategory(e.target.value);
                      if (itemFormErrors.itemCategory && !getItemCategoryError(e.target.value)) {
                        setItemFieldError('itemCategory');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemCategory', getItemCategoryError(itemCategory))}
                    className={itemFieldClass('itemCategory')}
                  >
                    <option value="">{t('inventoryPage.items.formModal.selectCategory', 'Select Category')}</option>
                    <option value="Pharmaceuticals">{t('inventoryPage.categories.Pharmaceuticals', 'Pharmaceuticals')}</option>
                    <option value="Surgical Supplies">{t('inventoryPage.categories.Surgical Supplies', 'Surgical Supplies')}</option>
                    <option value="Lab Reagents">{t('inventoryPage.categories.Lab Reagents', 'Lab Reagents')}</option>
                    <option value="PPE & Safety">{t('inventoryPage.categories.PPE & Safety', 'PPE & Safety')}</option>
                    <option value="General Equipment">{t('inventoryPage.categories.General Equipment', 'General Equipment')}</option>
                  </select>
                  {itemFormErrors.itemCategory && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemCategory}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.inStockQuantity', 'In Stock Quantity')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={itemQuantity}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setItemQuantity(val);
                      if (itemFormErrors.itemQuantity && !getItemQuantityError(val)) {
                        setItemFieldError('itemQuantity');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemQuantity', getItemQuantityError(itemQuantity))}
                    className={`${itemFieldClass('itemQuantity')} font-mono`}
                  />
                  {itemFormErrors.itemQuantity && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemQuantity}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.minTarget', 'Min Target (Reorder Level)')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={itemMinRequired}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setItemMinRequired(val);
                      if (itemFormErrors.itemMinRequired && !getItemMinRequiredError(val)) {
                        setItemFieldError('itemMinRequired');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemMinRequired', getItemMinRequiredError(itemMinRequired))}
                    className={`${itemFieldClass('itemMinRequired')} font-mono`}
                  />
                  {itemFormErrors.itemMinRequired && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemMinRequired}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.measurementUnit', 'Measurement Unit')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={itemUnit}
                    onChange={(e) => {
                      setItemUnit(e.target.value);
                      if (itemFormErrors.itemUnit && !getItemUnitError(e.target.value)) {
                        setItemFieldError('itemUnit');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemUnit', getItemUnitError(itemUnit))}
                    className={itemFieldClass('itemUnit')}
                  >
                    <option value="">{t('inventoryPage.items.formModal.selectMeasurementUnit', 'Select Measurement Unit')}</option>
                    {itemUnit && !(MEASUREMENT_UNITS as readonly string[]).includes(itemUnit) && (
                      <option value={itemUnit}>{itemUnit}</option>
                    )}
                    {MEASUREMENT_UNITS.map((unit) => (
                      <option key={unit} value={unit}>{t(`inventoryPage.units.${unit}`, unit)}</option>
                    ))}
                  </select>
                  {itemFormErrors.itemUnit && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemUnit}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.unitCost', 'Unit Cost (₹)')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={itemPricePerUnit}
                    onChange={(e) => {
                      const val = e.target.value === '' ? '' : Number(e.target.value);
                      setItemPricePerUnit(val);
                      if (itemFormErrors.itemPricePerUnit && !getItemPriceError(val)) {
                        setItemFieldError('itemPricePerUnit');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemPricePerUnit', getItemPriceError(itemPricePerUnit))}
                    className={`${itemFieldClass('itemPricePerUnit')} font-mono`}
                  />
                  {itemFormErrors.itemPricePerUnit && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemPricePerUnit}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('inventoryPage.items.formModal.expiryDate', 'Expiry Date (Optional)')}</label>
                  <input
                    type="text"
                    placeholder="YYYY-MM-DD"
                    value={itemExpiryDate}
                    onChange={(e) => setItemExpiryDate(e.target.value)}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.warehouseDepot', 'Warehouse Depot')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={itemWarehouseId}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : '';
                      setItemWarehouseId(val);
                      if (itemFormErrors.itemWarehouseId && !getItemWarehouseError(val)) {
                        setItemFieldError('itemWarehouseId');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemWarehouseId', getItemWarehouseError(itemWarehouseId))}
                    className={itemFieldClass('itemWarehouseId')}
                  >
                    <option value="">{t('inventoryPage.items.formModal.selectWarehouse', 'Select Warehouse')}</option>
                    {lookupWarehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                  {itemFormErrors.itemWarehouseId && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemWarehouseId}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.supplierVendor', 'Supplier Vendor')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={itemVendorId}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : '';
                      setItemVendorId(val);
                      if (itemFormErrors.itemVendorId && !getItemVendorError(val)) {
                        setItemFieldError('itemVendorId');
                      }
                    }}
                    onFocus={() => { if (lookupVendors.length === 0) loadStaticLookups(); }}
                    onBlur={() => setItemFieldError('itemVendorId', getItemVendorError(itemVendorId))}
                    className={itemFieldClass('itemVendorId')}
                  >
                    <option value="">{t('inventoryPage.items.formModal.selectVendor', 'Select Vendor')}</option>
                    {lookupVendors.length > 0 ? (
                      lookupVendors.map(v => (
                        <option key={v.id} value={v.id}>{v.name}</option>
                      ))
                    ) : (
                      <option value="" disabled>{t('inventoryPage.items.formModal.noVendors', 'No vendors available')}</option>
                    )}
                  </select>
                  {itemFormErrors.itemVendorId && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemVendorId}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.department', 'Department')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={itemDepartmentId}
                    onChange={(e) => {
                      const val = e.target.value ? Number(e.target.value) : '';
                      setItemDepartmentId(val);
                      if (itemFormErrors.itemDepartmentId && !getItemDepartmentError(val)) {
                        setItemFieldError('itemDepartmentId');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemDepartmentId', getItemDepartmentError(itemDepartmentId))}
                    className={itemFieldClass('itemDepartmentId')}
                  >
                    <option value="">{t('inventoryPage.items.formModal.selectDepartment', 'Select Department')}</option>
                    {lookupDepartments.map(d => {
                      const id = d.id ?? d.department_id;
                      const name = d.department_name || d.name || `Department #${id}`;
                      return <option key={id} value={id}>{name}</option>;
                    })}
                  </select>
                  {itemFormErrors.itemDepartmentId && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemDepartmentId}</p>
                  )}
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.status', 'Status')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={itemIsActive ? 'true' : 'false'}
                    onChange={(e) => setItemIsActive(e.target.value === 'true')}
                    required
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-bold"
                  >
                    <option value="true">{t('inventoryPage.status.active', 'Active')}</option>
                    <option value="false">{t('inventoryPage.status.inactive', 'Inactive')}</option>
                  </select>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.items.formModal.description', 'Description')} <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={itemDescription}
                    onChange={(e) => {
                      setItemDescription(e.target.value);
                      if (itemFormErrors.itemDescription && !getItemDescriptionError(e.target.value)) {
                        setItemFieldError('itemDescription');
                      }
                    }}
                    onBlur={() => setItemFieldError('itemDescription', getItemDescriptionError(itemDescription))}
                    rows={2}
                    className={itemFieldClass('itemDescription')}
                  />
                  {itemFormErrors.itemDescription && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{itemFormErrors.itemDescription}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3 justify-stretch sm:justify-end pt-4">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  disabled={loading}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer disabled:opacity-50"
                >
                  {t('inventoryPage.actions.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>{t('inventoryPage.actions.processing', 'Processing...')}</span>
                    </>
                  ) : itemModalMode === 'add' ? (
                    t('inventoryPage.items.formModal.createButton', 'Create Stock Item')
                  ) : (
                    t('inventoryPage.items.formModal.saveButton', 'Save Changes')
                  )}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Sheet: Post Stock Transaction */}
      <Sheet open={showTxModal} onOpenChange={(open) => {
        if (!open) {
          setShowTxModal(false);
          setTxModalMode('add');
          setSelectedTransactionId(null);
        }
      }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Activity className="text-indigo-600 inline mr-2" size={18} />
              {txModalMode === 'edit' ? t('inventoryPage.reports.transactions.formModal.editTitle', 'Edit Stock Transaction') : t('inventoryPage.reports.transactions.formModal.addTitle', 'Record Stock Transaction')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleTxSubmit} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                  {t('inventoryPage.reports.transactions.formModal.selectItem', 'Select Item')} <span className="text-red-500">*</span>
                </label>
                <select
                  value={txItemId}
                  onChange={(e) => setTxItemId(e.target.value)}
                  required
                  className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="">{t('inventoryPage.reports.transactions.formModal.selectItem', 'Select Item')}</option>
                  {lookupItems.map(i => (
                    <option key={i.id} value={i.id}>{i.name} (SKU: {i.sku})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.reports.transactions.formModal.sourceWarehouse', 'Source Warehouse')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={txWarehouseId}
                    onChange={(e) => setTxWarehouseId(e.target.value)}
                    required
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t('inventoryPage.reports.transactions.formModal.selectWarehouse', 'Select Warehouse')}</option>
                    {lookupWarehouses.map(w => (
                      <option key={w.id} value={w.id?.toString()}>{w.name}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.reports.transactions.formModal.transactionType', 'Transaction Type')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as any)}
                    required
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-bold"
                  >
                    <option value="">{t('inventoryPage.reports.transactions.formModal.selectTransactionType', 'Select Transaction Type')}</option>
                    <option value="INWARD">INWARD</option>
                    <option value="OUTWARD">OUTWARD</option>
                    <option value="TRANSFER">TRANSFER</option>
                    <option value="ADJUSTMENT">ADJUSTMENT</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.reports.transactions.formModal.quantity', 'Quantity')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={txQty}
                    onChange={(e) => setTxQty(Number(e.target.value))}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.reports.transactions.formModal.unitCost', 'Unit Cost (₹)')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min={0}
                    value={txUnitCost}
                    onChange={(e) => setTxUnitCost(Number(e.target.value))}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('inventoryPage.reports.transactions.formModal.referenceType', 'Reference Type')}</label>
                  <select
                    value={txRefType}
                    onChange={(e) => setTxRefType(e.target.value)}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-bold"
                  >
                    <option value="">{t('inventoryPage.reports.transactions.formModal.selectReferenceType', 'Select Reference Type')}</option>
                    <option value="Opening Stock">{t('inventoryPage.refTypes.Opening Stock', 'Opening Stock')}</option>
                    <option value="Purchase Order">{t('inventoryPage.refTypes.Purchase Order', 'Purchase Order')}</option>
                    <option value="Sales Order">{t('inventoryPage.refTypes.Sales Order', 'Sales Order')}</option>
                    <option value="Adjustment">{t('inventoryPage.refTypes.Adjustment', 'Adjustment')}</option>
                    <option value="Transfer">{t('inventoryPage.refTypes.Transfer', 'Transfer')}</option>
                    <option value="Return">{t('inventoryPage.refTypes.Return', 'Return')}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('inventoryPage.reports.transactions.formModal.referenceId', 'Reference ID')}</label>
                  <input
                    type="number"
                    placeholder={t('inventoryPage.reports.transactions.formModal.referenceIdPlaceholder', 'e.g. 1001')}
                    value={txRefId}
                    onChange={(e) => setTxRefId(e.target.value)}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-mono"
                  />
                </div>
              </div>

              {txType === 'TRANSFER' && (
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.reports.transactions.formModal.targetWarehouse', 'Target Warehouse')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={txTargetWarehouseId}
                    onChange={(e) => setTxTargetWarehouseId(e.target.value)}
                    required
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t('inventoryPage.reports.transactions.formModal.selectTargetDepot', 'Select Target Depot')}</option>
                    {lookupWarehouses.map(w => (
                      <option key={w.id} value={w.id?.toString()}>{w.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('inventoryPage.reports.transactions.formModal.auditNotes', 'Audit Notes')}</label>
                  <span className="text-[9px] text-neutral-400 dark:text-neutral-500 font-medium">{t('inventoryPage.reports.transactions.formModal.auditNotesHint', '(Letters, numbers & spaces only)')}</span>
                </div>
                <textarea
                  rows={2}
                  placeholder={t('inventoryPage.reports.transactions.formModal.auditNotesPlaceholder', 'Enter audit notes (no symbols allowed)...')}
                  value={txNotes}
                  onChange={(e) => {
                    const sanitized = e.target.value.replace(/[^a-zA-Z0-9\s]/g, '');
                    setTxNotes(sanitized);
                  }}
                  className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3 justify-stretch sm:justify-end pt-4">
                <button
                  type="button"
                  onClick={() => setShowTxModal(false)}
                  disabled={loading}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer disabled:opacity-50"
                >
                  {t('inventoryPage.actions.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50 text-center"
                >
                  {loading ? (txModalMode === 'edit' ? t('inventoryPage.reports.transactions.formModal.updating', 'Updating transaction...') : t('inventoryPage.reports.transactions.formModal.logging', 'Logging transaction...')) : (txModalMode === 'edit' ? t('inventoryPage.reports.transactions.formModal.updateButton', 'Update Stock Ledger') : t('inventoryPage.reports.transactions.formModal.commitButton', 'Commit Stock Ledger'))}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Sheet: View Stock Transaction */}
      <Sheet open={showViewTxModal} onOpenChange={(open) => { if (!open) setShowViewTxModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Eye className="text-indigo-600 inline mr-2" size={18} />
              {t('inventoryPage.reports.transactions.viewModal.title', 'Stock Transaction Details')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {viewTxData ? (
              <DetailViewBody onClose={() => setShowViewTxModal(false)}>
                <DetailViewGrid>
                  <DetailViewField
                    label={t('inventoryPage.reports.transactions.viewModal.item', 'Item')}
                    value={viewTxData.item_name || getItemNameFromLookup(viewTxData.item_id)}
                    fullWidth
                  />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.transactionId', 'Transaction ID')} value={viewTxData.id} variant="highlight" />
                  <DetailViewField
                    label={t('inventoryPage.reports.transactions.viewModal.txCode', 'TX Code')}
                    value={viewTxData.transaction_number || `TX-${viewTxData.id}`}
                    variant="mono"
                  />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.transactionType', 'Transaction Type')} value={viewTxData.transaction_type} />
                  <DetailViewField
                    label={t('inventoryPage.reports.transactions.viewModal.warehouse', 'Warehouse')}
                    value={
                      viewTxData.transaction_type === 'TRANSFER' && viewTxData.target_warehouse_id
                        ? `${viewTxData.warehouse_name || getWarehouseName(viewTxData.warehouse_id)} → ${getWarehouseName(viewTxData.target_warehouse_id)}`
                        : viewTxData.warehouse_name || getWarehouseName(viewTxData.warehouse_id)
                    }
                  />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.quantity', 'Quantity')} value={viewTxData.quantity} variant="highlight" />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.unitCost', 'Unit Cost')} value={`₹${Number(viewTxData.unit_cost ?? 0).toFixed(2)}`} variant="mono" />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.referenceType', 'Reference Type')} value={viewTxData.reference_type} variant="mono" />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.referenceId', 'Reference ID')} value={viewTxData.reference_id} variant="mono" />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.notes', 'Notes')} value={<ExpandableText text={viewTxData.notes} maxLength={100} />} fullWidth />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.transactionDate', 'Transaction Date')} value={formatDetailDate(viewTxData.transaction_date)} variant="mono" />
                  <DetailViewField label={t('inventoryPage.reports.transactions.viewModal.createdAt', 'Created At')} value={formatDetailDate(viewTxData.created_at)} variant="mono" />
                </DetailViewGrid>
              </DetailViewBody>
            ) : (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('inventoryPage.reports.transactions.viewModal.empty', 'No transaction details available.')}</p>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Sheet: Add/Edit Warehouse */}
      <Sheet open={showWarehouseModal} onOpenChange={(open) => {
        if (!open) {
          setShowWarehouseModal(false);
          setWarehouseFormErrors({});
          setWarehouseModalMode('add');
          setSelectedWarehouseId(null);
        }
      }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Building className="text-indigo-600 inline mr-2" size={18} />
              {warehouseModalMode === 'edit' ? t('inventoryPage.warehouses.formModal.editTitle', 'Edit Storage Warehouse') : t('inventoryPage.warehouses.formModal.addTitle', 'Add Storage Warehouse')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleWarehouseSubmit} className="space-y-4 text-xs" noValidate>
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                  {t('inventoryPage.warehouses.formModal.name', 'Warehouse Name')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={t('inventoryPage.warehouses.formModal.namePlaceholder', 'e.g. North wing Cold chain')}
                  value={whName}
                  maxLength={WAREHOUSE_NAME_MAX}
                  onChange={(e) => {
                    setWhName(e.target.value);
                    if (warehouseFormErrors.whName && !getWarehouseNameError(e.target.value)) {
                      setWarehouseFieldError('whName');
                    }
                  }}
                  onBlur={() => setWarehouseFieldError('whName', getWarehouseNameError(whName))}
                  className={warehouseFieldClass('whName')}
                />
                {warehouseFormErrors.whName && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{warehouseFormErrors.whName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.warehouses.formModal.code', 'Warehouse Code')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder={t('inventoryPage.warehouses.formModal.codePlaceholder', 'e.g. WH-04')}
                    value={whCode}
                    maxLength={WAREHOUSE_CODE_MAX}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      setWhCode(val);
                      if (warehouseFormErrors.whCode && !getWarehouseCodeError(val)) {
                        setWarehouseFieldError('whCode');
                      }
                    }}
                    onBlur={() => setWarehouseFieldError('whCode', getWarehouseCodeError(whCode))}
                    className={`${warehouseFieldClass('whCode')} font-mono uppercase`}
                  />
                  {warehouseFormErrors.whCode && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{warehouseFormErrors.whCode}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.warehouses.formModal.maxCapacity', 'Max Capacity Slots')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={WAREHOUSE_CAPACITY_MAX}
                    step={1}
                    value={whCapacity}
                    onChange={(e) => {
                      const val = e.target.value;
                      const next = val === '' ? '' : Number(val);
                      setWhCapacity(next);
                      if (warehouseFormErrors.whCapacity && !getWarehouseCapacityError(next)) {
                        setWarehouseFieldError('whCapacity');
                      }
                    }}
                    onBlur={() => setWarehouseFieldError('whCapacity', getWarehouseCapacityError(whCapacity))}
                    className={`${warehouseFieldClass('whCapacity')} font-mono`}
                  />
                  {warehouseFormErrors.whCapacity && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{warehouseFormErrors.whCapacity}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                  {t('inventoryPage.warehouses.formModal.location', 'Physical Location')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={t('inventoryPage.warehouses.formModal.locationPlaceholder', 'e.g. Basement 2, Area A')}
                  value={whLocation}
                  maxLength={WAREHOUSE_LOCATION_MAX}
                  onChange={(e) => {
                    setWhLocation(e.target.value);
                    if (warehouseFormErrors.whLocation && !getWarehouseLocationError(e.target.value)) {
                      setWarehouseFieldError('whLocation');
                    }
                  }}
                  onBlur={() => setWarehouseFieldError('whLocation', getWarehouseLocationError(whLocation))}
                  className={warehouseFieldClass('whLocation')}
                />
                {warehouseFormErrors.whLocation && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{warehouseFormErrors.whLocation}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                  {t('inventoryPage.warehouses.formModal.status', 'Status')} <span className="text-red-500">*</span>
                </label>
                <select
                  value={warehouseIsActive ? 'true' : 'false'}
                  onChange={(e) => setWarehouseIsActive(e.target.value === 'true')}
                  required
                  className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-bold"
                >
                  <option value="true">{t('inventoryPage.status.active', 'Active')}</option>
                  <option value="false">{t('inventoryPage.status.inactive', 'Inactive')}</option>
                </select>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3 justify-stretch sm:justify-end pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowWarehouseModal(false);
                    setWarehouseFormErrors({});
                  }}
                  disabled={loading}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer disabled:opacity-50"
                >
                  {t('inventoryPage.actions.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50 text-center"
                >
                  {loading ? t('inventoryPage.actions.saving', 'Saving...') : (warehouseModalMode === 'edit' ? t('inventoryPage.warehouses.formModal.updateButton', 'Update Storage Depot') : t('inventoryPage.warehouses.formModal.registerButton', 'Register Storage Depot'))}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Sheet: View Warehouse */}
      <Sheet open={showViewWarehouseModal} onOpenChange={(open) => { if (!open) setShowViewWarehouseModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Eye className="text-indigo-600 inline mr-2" size={18} />
              {t('inventoryPage.warehouses.viewModal.title', 'Warehouse Details')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {viewWarehouseData ? (
              <DetailViewBody onClose={() => setShowViewWarehouseModal(false)}>
                <DetailViewGrid>
                  <DetailViewField label={t('inventoryPage.warehouses.viewModal.name', 'Warehouse Name')} value={viewWarehouseData.name} fullWidth />
                  <DetailViewField label={t('inventoryPage.warehouses.viewModal.id', 'Warehouse ID')} value={viewWarehouseData.id} variant="highlight" />
                  <DetailViewField
                    label={t('inventoryPage.warehouses.viewModal.status', 'Status')}
                    value={viewWarehouseData.is_active !== false ? t('inventoryPage.status.active', 'Active') : t('inventoryPage.status.inactive', 'Inactive')}
                    variant="badge"
                    badgeActive={viewWarehouseData.is_active !== false}
                  />
                  <DetailViewField label={t('inventoryPage.warehouses.viewModal.code', 'Warehouse Code')} value={viewWarehouseData.code} variant="mono" />
                  <DetailViewField
                    label={t('inventoryPage.warehouses.viewModal.capacity', 'Capacity')}
                    value={`${Number(viewWarehouseData.capacity ?? 0).toLocaleString('en-IN')} ${t('inventoryPage.warehouses.slots', 'slots')}`}
                    variant="mono"
                  />
                  <DetailViewField label={t('inventoryPage.warehouses.viewModal.location', 'Location')} value={viewWarehouseData.location} fullWidth />
                  <DetailViewField label={t('inventoryPage.warehouses.viewModal.createdAt', 'Created At')} value={formatDetailDate(viewWarehouseData.created_at)} variant="mono" />
                </DetailViewGrid>
              </DetailViewBody>
            ) : (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('inventoryPage.warehouses.viewModal.empty', 'No warehouse details available.')}</p>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Sheet: View Vendor */}
      <Sheet open={showViewVendorModal} onOpenChange={(open) => { if (!open) setShowViewVendorModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Eye className="text-indigo-600 inline mr-2" size={18} />
              {t('inventoryPage.vendors.viewModal.title', 'Vendor Details')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            {viewVendorData ? (
              <DetailViewBody onClose={() => setShowViewVendorModal(false)}>
                <DetailViewGrid>
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.name', 'Vendor Name')} value={viewVendorData.name} fullWidth />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.id', 'Vendor ID')} value={viewVendorData.id} variant="highlight" />
                  <DetailViewField
                    label={t('inventoryPage.vendors.viewModal.status', 'Status')}
                    value={viewVendorData.is_active !== false ? t('inventoryPage.status.active', 'Active') : t('inventoryPage.status.inactive', 'Inactive')}
                    variant="badge"
                    badgeActive={viewVendorData.is_active !== false}
                  />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.vendorType', 'Vendor Type')} value={viewVendorData.vendor_type} variant="mono" />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.serviceType', 'Service Type')} value={viewVendorData.service_type} variant="mono" />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.personName', 'Person Name')} value={viewVendorData.contact_person} />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.email', 'Email')} value={viewVendorData.email} variant="highlight" />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.phone', 'Phone')} value={viewVendorData.phone} variant="mono" />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.gstNumber', 'GST Number')} value={viewVendorData.gst_number} variant="mono" fullWidth />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.address', 'Address')} value={<ExpandableText text={viewVendorData.address} maxLength={100} />} fullWidth />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.createdAt', 'Created At')} value={formatDetailDate(viewVendorData.created_at)} variant="mono" />
                  <DetailViewField label={t('inventoryPage.vendors.viewModal.updatedAt', 'Updated At')} value={formatDetailDate(viewVendorData.updated_at)} variant="mono" />
                </DetailViewGrid>
              </DetailViewBody>
            ) : (
              <p className="text-xs text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('inventoryPage.vendors.viewModal.empty', 'No vendor details available.')}</p>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* Sheet: Add Vendor */}
      <Sheet open={showVendorModal} onOpenChange={(open) => { if (!open) setShowVendorModal(false); }}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              <Users className="text-indigo-600 inline mr-2" size={18} />
              {vendorModalMode === 'edit' ? t('inventoryPage.vendors.formModal.editTitle', 'Edit Vendor Partner') : t('inventoryPage.vendors.formModal.addTitle', 'Add Vendor Partner')}
            </SheetTitle>
            <SheetCloseButton />
          </SheetHeader>
          <SheetBody>
            <form onSubmit={handleVendorSubmit} className="space-y-4 text-xs" noValidate>
              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                  {t('inventoryPage.vendors.formModal.name', 'Vendor Name')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={t('inventoryPage.vendors.formModal.namePlaceholder', 'e.g. Novartis Global Logistics')}
                  value={vendorName}
                  maxLength={100}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^a-zA-Z\s]/g, '');
                    setVendorName(val);
                    if (vendorFormErrors.vendorName && !getVendorNameError(val)) {
                      setVendorFieldError('vendorName');
                    }
                  }}
                  onBlur={() => setVendorFieldError('vendorName', getVendorNameError(vendorName))}
                  className={`w-full bg-white dark:bg-[#0b0f19] border rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none ${vendorFormErrors.vendorName ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-white/10 focus:border-indigo-500'}`}
                />
                {vendorFormErrors.vendorName && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{vendorFormErrors.vendorName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.vendors.formModal.vendorType', 'Vendor Type')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={vendorType}
                    onChange={(e: any) => setVendorType(e.target.value)}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="inventory">{t('inventoryPage.vendorTypes.inventory', 'Inventory')}</option>
                    <option value="expense">{t('inventoryPage.vendorTypes.expense', 'Expense')}</option>
                    <option value="expenses">{t('inventoryPage.vendorTypes.expenses', 'Expenses')}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.vendors.formModal.serviceType', 'Service Type')} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={vendorServiceType}
                    onChange={(e) => setVendorServiceType(e.target.value)}
                    className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">{t('inventoryPage.vendors.formModal.selectServiceType', 'Select Service Type')}</option>
                    {VENDOR_SERVICE_TYPES.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                    {vendorServiceType && !VENDOR_SERVICE_TYPES.includes(vendorServiceType) && (
                      <option value={vendorServiceType}>{vendorServiceType}</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                  {t('inventoryPage.vendors.formModal.personName', 'Person Name')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={t('inventoryPage.vendors.formModal.personNamePlaceholder', 'e.g. John Doe')}
                  value={vendorContact}
                  maxLength={50}
                  onChange={(e) => {
                    setVendorContact(e.target.value);
                    if (vendorFormErrors.vendorContact && !getVendorContactError(e.target.value)) {
                      setVendorFieldError('vendorContact');
                    }
                  }}
                  onBlur={() => setVendorFieldError('vendorContact', getVendorContactError(vendorContact))}
                  className={`w-full bg-white dark:bg-[#0b0f19] border rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none ${vendorFormErrors.vendorContact ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-white/10 focus:border-indigo-500'}`}
                />
                {vendorFormErrors.vendorContact && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{vendorFormErrors.vendorContact}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.vendors.formModal.email', 'Email Address')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    placeholder={t('inventoryPage.vendors.formModal.emailPlaceholder', 'orders@company.com')}
                    value={vendorEmail}
                    onChange={(e) => {
                      setVendorEmail(e.target.value);
                      if (vendorFormErrors.vendorEmail && !getVendorEmailError(e.target.value)) {
                        setVendorFieldError('vendorEmail');
                      }
                    }}
                    onBlur={() => {
                      const trimmed = vendorEmail.trim().toLowerCase();
                      setVendorEmail(trimmed);
                      setVendorFieldError('vendorEmail', getVendorEmailError(trimmed));
                    }}
                    className={`w-full bg-white dark:bg-[#0b0f19] border rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none font-mono ${vendorFormErrors.vendorEmail ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-white/10 focus:border-indigo-500'}`}
                  />
                  {vendorFormErrors.vendorEmail && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{vendorFormErrors.vendorEmail}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                    {t('inventoryPage.vendors.formModal.phone', 'Phone Number')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    placeholder={t('inventoryPage.vendors.formModal.phonePlaceholder', 'e.g. +919869523859')}
                    value={vendorPhone}
                    maxLength={13}
                    onChange={(e) => {
                      let raw = e.target.value;
                      if (raw.startsWith('+')) {
                        raw = '+' + raw.slice(1).replace(/\D/g, '');
                      } else {
                        raw = raw.replace(/\D/g, '');
                      }
                      const cleaned = raw.slice(0, 13);
                      setVendorPhone(cleaned);
                      if (vendorFormErrors.vendorPhone && !getVendorPhoneError(cleaned)) {
                        setVendorFieldError('vendorPhone');
                      }
                    }}
                    onBlur={() => setVendorFieldError('vendorPhone', getVendorPhoneError(vendorPhone))}
                    className={`w-full bg-white dark:bg-[#0b0f19] border rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none font-mono ${vendorFormErrors.vendorPhone ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-white/10 focus:border-indigo-500'}`}
                  />
                  {vendorFormErrors.vendorPhone && (
                    <p className="text-[10px] text-red-600 font-medium mt-0.5">{vendorFormErrors.vendorPhone}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">{t('inventoryPage.vendors.formModal.address', 'Address')}</label>
                <textarea
                  placeholder={t('inventoryPage.vendors.formModal.addressPlaceholder', 'Vendor address')}
                  value={existingVendorAddress}
                  onChange={(e) => setExistingVendorAddress(e.target.value)}
                  rows={2}
                  className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                  {t('inventoryPage.vendors.formModal.gstNumber', 'GST Number')} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder={t('inventoryPage.vendors.formModal.gstPlaceholder', 'e.g. 27AABCM1234K1Z5')}
                  value={vendorGst}
                  maxLength={15}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase().slice(0, 15);
                    setVendorGst(val);
                    if (vendorFormErrors.vendorGst && !getVendorGstError(val)) {
                      setVendorFieldError('vendorGst');
                    }
                  }}
                  onBlur={() => setVendorFieldError('vendorGst', getVendorGstError(vendorGst))}
                  className={`w-full bg-white dark:bg-[#0b0f19] border rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none font-mono ${vendorFormErrors.vendorGst ? 'border-red-500 focus:border-red-500' : 'border-neutral-200 dark:border-white/10 focus:border-indigo-500'}`}
                />
                {vendorFormErrors.vendorGst && (
                  <p className="text-[10px] text-red-600 font-medium mt-0.5">{vendorFormErrors.vendorGst}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[9px] uppercase font-bold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500">
                  {t('inventoryPage.vendors.formModal.status', 'Status')} <span className="text-red-500">*</span>
                </label>
                <select
                  value={vendorIsActive ? 'true' : 'false'}
                  onChange={(e) => setVendorIsActive(e.target.value === 'true')}
                  required
                  className="w-full bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs text-neutral-800 dark:text-white focus:outline-none focus:border-indigo-500 font-bold"
                >
                  <option value="true">{t('inventoryPage.status.active', 'Active')}</option>
                  <option value="false">{t('inventoryPage.status.inactive', 'Inactive')}</option>
                </select>
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3 justify-stretch sm:justify-end pt-4">
                <button
                  type="button"
                  onClick={() => setShowVendorModal(false)}
                  disabled={loading}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-neutral-100 dark:bg-white/10 hover:bg-neutral-200 transition-all font-bold text-xs text-neutral-700 dark:text-neutral-200 cursor-pointer disabled:opacity-50"
                >
                  {t('inventoryPage.actions.cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 transition-all font-bold text-xs text-white cursor-pointer disabled:opacity-50 text-center"
                >
                  {loading ? t('inventoryPage.actions.saving', 'Saving...') : (vendorModalMode === 'edit' ? t('inventoryPage.vendors.formModal.updateButton', 'Update Vendor Profile') : t('inventoryPage.vendors.formModal.registerButton', 'Register Vendor Profile'))}
                </button>
              </div>
            </form>
          </SheetBody>
        </SheetContent>
      </Sheet>

      {/* --- DELETE CONFIRMATION POPUP MODAL --- */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-neutral-900 dark:bg-white/60 backdrop-blur-sm animate-in fade-in duration-200 overflow-hidden overscroll-contain"
          onClick={() => !isDeletingTarget && setDeleteTarget(null)}
        >
          <div
            className="bg-white dark:bg-[#0b0f19] rounded-3xl p-4 sm:p-7 shadow-2xl max-w-md w-full border border-neutral-100 dark:border-white/5 animate-in zoom-in-95 duration-200 my-auto max-h-[calc(100dvh-1.5rem)] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col sm:flex-row items-start gap-4 min-w-0">
              <div className="p-3.5 rounded-2xl bg-rose-50 text-rose-600 ring-8 ring-rose-50/50 shrink-0">
                <Trash2 size={24} className="stroke-[2.5]" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-black text-neutral-900 dark:text-white leading-snug">
                  {t('inventoryPage.deleteModal.title', {
                    type: deleteTarget.type === 'item' ? t('inventoryPage.deleteModal.types.item', 'Inventory SKU') : deleteTarget.type === 'transaction' ? t('inventoryPage.deleteModal.types.transaction', 'Transaction Record') : deleteTarget.type === 'warehouse' ? t('inventoryPage.deleteModal.types.warehouse', 'Warehouse Unit') : t('inventoryPage.deleteModal.types.vendor', 'Authorized Vendor'),
                    defaultValue: `Delete ${deleteTarget.type === 'item' ? 'Inventory SKU' : deleteTarget.type === 'transaction' ? 'Transaction Record' : deleteTarget.type === 'warehouse' ? 'Warehouse Unit' : 'Authorized Vendor'}?`
                  })}
                </h3>
                <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 dark:text-neutral-500 mt-1.5 leading-relaxed break-words">
                  {t('inventoryPage.deleteModal.description', {
                    name: deleteTarget.name ? `"${deleteTarget.name}"` : t('inventoryPage.deleteModal.thisItem', 'this item'),
                    defaultValue: `Are you sure you want to delete ${deleteTarget.name ? `"${deleteTarget.name}"` : 'this item'}? This record will be permanently removed or soft-deleted from the system.`
                  })}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3 mt-6 pt-4 border-t border-neutral-100 dark:border-white/5">
              <button
                type="button"
                disabled={isDeletingTarget}
                onClick={() => setDeleteTarget(null)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 hover:dark:bg-white/5 dark:bg-white/5 font-bold text-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {t('inventoryPage.actions.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={isDeletingTarget}
                onClick={confirmDeleteAction}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-lg shadow-rose-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeletingTarget ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {t('inventoryPage.actions.deleting', 'Deleting...')}
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    {t('inventoryPage.actions.confirmDelete', 'Confirm Delete')}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </ResponsiveLayout>
  );
};
