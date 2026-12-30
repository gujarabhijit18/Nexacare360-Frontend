import React, { useContext, useState, useEffect, useRef, useCallback } from 'react';
import { createHmrSafeContext } from '@/lib/createHmrSafeContext';
import { useLocation } from 'react-router-dom';
import type {
  Medicine,
  Invoice,
  InvoiceItem,
  Prescription,
  Supplier,
  PurchaseOrder,
  PurchaseStatus,
  InventoryMovement,
  InventoryOverview,
  LowStockAlertItem,
  ExpiryAlertItem,
  SalesReportData,
  PurchasesSummary,
} from '../types';
import {
  pharmacyInvoices as initialInvoices,
  pharmacyPurchases as initialPurchases,
  pharmacySuppliers as initialSuppliers,
  inventoryMovements as initialMovements,
} from '../data';
import {
  hasApiAccessToken,
  clearApiTokens,
  clearApiCache,
  listPharmacyMedicinesApi,
  listInventoryItemsApi,
  getReorderAlertsApi,
  createPharmacyMedicineApi,
  updatePharmacyMedicineApi,
  deletePharmacyMedicineApi,
  listPharmacySuppliersApi,
  createPharmacySupplierApi,
  updatePharmacySupplierApi,
  deletePharmacySupplierApi,
  listPurchasesApi,
  createPurchaseApi,
  getPurchaseByIdApi,
  receivePurchaseOrderApi,
  updatePurchaseApi,
  deletePurchaseApi,
  listPrescriptionsApi,
  getPrescriptionApi,
  dispensePrescriptionApi,
  listInvoicesApi,
  createInvoiceApi,
  getInvoiceByIdApi,
  updateInvoiceApi,
  deleteInvoiceApi,
  getApiErrorMessage,
  getSalesReportsApi,
  getInventoryOverviewApi,
  getLowStockAlertsApi,
  getExpiryAlertsApi,
  listPatientsApi,
  listDoctorsApi,
  listAppointmentsApi,
  createStockTransactionApi,
} from '@/api/api';
import { useApp } from '@/context/AppContext';
import {
  isBrowserOffline,
  isNetworkFailureError,
  subscribeNetworkStatus,
} from '@/utils/networkConnectivity';
import {
  saveOfflineMedicines,
  readOfflineMedicines,
  saveOfflinePatients,
  readOfflinePatients,
  saveOfflinePrescriptions,
  readOfflinePrescriptions,
  saveOfflinePharmacyInvoices,
  replaceOfflinePharmacyInvoices,
  readOfflinePharmacyInvoices,
  deleteOfflinePharmacyInvoice,
  readScopeSyncQueue,
  enqueueOfflineMutation,
  subscribeOfflineSyncResult,
  isOfflineScopeAuthenticated,
  isOfflineVerifiedMode,
  createTempPharmacyInvoiceId,
  isTempPharmacyInvoiceId,
} from '@/offline';
import {
  buildCreatePharmacyInvoicePayload,
  buildUpdatePharmacyInvoicePayload,
  normalizeInvoicePaymentMode,
  resolvePositiveDbId,
  sanitizeBatchNumber,
  MAX_DB_ID,
} from '../services/pharmacyInvoicePayload';
import { normalizePharmacySalesReport } from '../services/pharmacySalesReportMapper';
import { demoPatients } from '@/data/patients';
import { demoDoctors } from '@/data/doctors';
import { 
  useApiQuery, 
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing, 
  QueryErrorState, 
  EmptyDataState 
} from '@/shared/performance';


interface PharmacyContextType {
  medicines: Medicine[];
  invoices: Invoice[];
  prescriptions: Prescription[];
  purchases: PurchaseOrder[];
  purchasesSummary: PurchasesSummary | null;
  suppliers: Supplier[];
  stockMovements: InventoryMovement[];
  inventoryOverview: InventoryOverview | null;
  inventoryItems: any[];
  lowStockAlerts: LowStockAlertItem[];
  lowStockCount: number;
  lowStockApiSynced: boolean;
  expiryAlerts: ExpiryAlertItem[];
  expiryCount: number;
  expiryApiSynced: boolean;
  totalMedicinesCount: number;
  patients: any[];
  doctors: any[];
  loading: boolean;
  error: string | null;
  loadAllData: (params?: any) => Promise<void>;
  fetchInventoryOverview: () => Promise<InventoryOverview | null>;
  fetchLowStockAlerts: (overrideMeds?: Medicine[]) => Promise<LowStockAlertItem[]>;
  fetchExpiryAlerts: (days?: number, overrideMeds?: Medicine[]) => Promise<ExpiryAlertItem[]>;


  // Medicine Actions
  addMedicine: (med: Omit<Medicine, 'status'>) => Promise<void>;
  addBulkMedicines: (meds: Array<Omit<Medicine, 'status'>>) => Promise<void>;
  updateMedicine: (med: Medicine, skipApiCall?: boolean) => Promise<void>;
  deleteMedicine: (id: string) => Promise<void>;

  // Inventory/Stock Actions
  addStockMovement: (medId: string, type: 'Stock In' | 'Stock Out', quantity: number, reference: string) => void;

  // Invoice/Billing Actions
  addInvoice: (
    invoice: Omit<Invoice, 'id' | 'date'>,
    items: { medicineId: string; medicineName?: string; quantity: number; unitPrice?: number; batchNumber?: string | null }[],
    prescriptionId?: string,
    prescriptionDbId?: number | null
  ) => Promise<Invoice | void>;
  updateInvoice: (id: string, invoice: Partial<Invoice>, items?: InvoiceItem[]) => Promise<void>;
  deleteInvoice: (id: string) => Promise<void>;
  getInvoice: (id: string | number) => Promise<any>;
  fetchInvoiceById: (id: string | number) => Promise<Invoice | null>;

  // Prescription Actions
  completePrescription: (id: string, dispensePayload?: any) => Promise<any>;
  getPrescription: (id: string | number) => Promise<any>;

  // Supplier Actions
  addSupplier: (supplier: Supplier) => Promise<void>;
  updateSupplier: (supplier: Supplier) => Promise<void>;
  deleteSupplier: (id: string) => Promise<void>;

  // Purchase Actions
  createPurchaseOrder: (supplierName: string, items: { medicineId: string; quantity: number; price: number; expiryDate?: string }[], status?: string, notes?: string) => Promise<void>;
  receivePurchaseOrder: (id: string) => void;
  getPurchaseOrder: (id: string) => Promise<any>;
  updatePurchaseOrder: (
    id: string,
    supplierName: string,
    items: { medicineId: string; quantity: number; price: number; expiryDate?: string }[],
    notes?: string,
    status?: string
  ) => Promise<void>;
  deletePurchaseOrder: (id: string) => Promise<void>;
  salesReport: SalesReportData | null;
  fetchSalesReport: (period?: string) => Promise<void>;
}

const PharmacyContext = createHmrSafeContext<PharmacyContextType | undefined>(
  'PharmacyContext',
  undefined
);

// Helper to determine status based on quantity and expiry
const getMedicineStatus = (qty: number, expiry: string, reorderLevel: number = 20): Medicine['status'] => {
  const today = new Date();
  const expDate = new Date(expiry);
  const diffTime = expDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return 'Expired';
  if (diffDays <= 60) return 'Expiring Soon'; // next 2 months
  if (qty === 0) return 'Out of Stock';
  if (qty <= reorderLevel) return 'Low Stock';
  return 'In Stock';
};

// Generic unwrapper for paginated or direct API items
function unwrapItems(response: any): any[] {
  if (!response) return [];
  const data = response?.data ?? response;
  if (Array.isArray(data)) return data;
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.items)) return record.items as any[];
    if (Array.isArray(record.invoices)) return record.invoices as any[];
    if (Array.isArray(record.data)) return record.data as any[];
    if (Array.isArray(record.results)) return record.results as any[];
    if (Array.isArray(record.rows)) return record.rows as any[];
    if (Array.isArray(record.medicines)) return record.medicines as any[];
    if (Array.isArray(record.prescriptions)) return record.prescriptions as any[];
    if (Array.isArray(record.suppliers)) return record.suppliers as any[];
    if (Array.isArray(record.purchases)) return record.purchases as any[];
    if (Array.isArray(record.patients)) return record.patients as any[];
    if (Array.isArray(record.doctors)) return record.doctors as any[];
    if (Array.isArray(record.appointments)) return record.appointments as any[];

    // Check nested response structure e.g. response.data.data.items or response.data.invoices
    if (record.data && typeof record.data === 'object') {
      const nested = record.data as Record<string, unknown>;
      if (Array.isArray(nested.items)) return nested.items as any[];
      if (Array.isArray(nested.invoices)) return nested.invoices as any[];
      if (Array.isArray(nested.data)) return nested.data as any[];
      if (Array.isArray(nested.results)) return nested.results as any[];
      if (Array.isArray(nested.rows)) return nested.rows as any[];
      for (const val of Object.values(nested)) {
        if (Array.isArray(val)) return val;
      }
    }

    for (const val of Object.values(record)) {
      if (Array.isArray(val)) return val;
    }
  }
  return [];
}

const apiCallWithTimeout = async <T,>(promise: Promise<T>, timeoutMs: number = 3000): Promise<T> => {
  let timeoutId: any;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error('Connection timed out. Falling back to offline mode.'));
    }, timeoutMs);
  });
  try {
    const result = await Promise.race([promise, timeoutPromise]);
    return result;
  } finally {
    clearTimeout(timeoutId);
  }
};

async function fetchAllPaginatedItems(
  fetchFn: (params: any) => Promise<any>,
  baseParams: any = {}
): Promise<any[]> {
  try {
    const firstRes = await apiCallWithTimeout(
      fetchFn({ ...baseParams, page: 1, size: 500, limit: 500, per_page: 500 }),
      15000
    );
    const firstData = (firstRes as any)?.data ?? firstRes;
    const items = unwrapItems(firstRes);

    const total = Number(
      firstData?.total ??
      firstData?.total_items ??
      firstData?.total_count ??
      firstData?.totalCount ??
      firstData?.pagination?.total ??
      firstData?.pagination?.total_items ??
      firstData?.pagination?.total_count ??
      firstData?.count ??
      (firstRes as any)?.total ??
      (firstRes as any)?.total_items ??
      (firstRes as any)?.total_count ??
      (firstRes as any)?.totalCount ??
      (firstRes as any)?.count ??
      0
    );

    if (items.length === 0) {
      return [];
    }

    const pageSize = Number(
      firstData?.size ??
      firstData?.limit ??
      firstData?.per_page ??
      firstData?.page_size ??
      firstData?.pageSize ??
      (firstRes as any)?.size ??
      (firstRes as any)?.limit ??
      (firstRes as any)?.per_page ??
      items.length
    ) || items.length;

    const totalPages = Number(
      firstData?.pages ??
      firstData?.total_pages ??
      firstData?.totalPages ??
      firstData?.pagination?.pages ??
      firstData?.pagination?.total_pages ??
      (firstRes as any)?.pages ??
      (firstRes as any)?.total_pages ??
      (total > 0 && pageSize > 0 ? Math.ceil(total / pageSize) : 1)
    );

    if (total <= items.length && total > 0 && totalPages <= 1) {
      return items;
    }

    if (total > 0 && pageSize > 0 && Math.ceil(total / pageSize) <= 1 && totalPages <= 1) {
      return items;
    }

    const getItemKey = (item: any, fallbackIdx: number): string => {
      if (item.purchase_number != null && String(item.purchase_number).trim() !== '') return `purchase_no_${item.purchase_number}`;
      if (item.purchaseNumber != null && String(item.purchaseNumber).trim() !== '') return `purchase_no_${item.purchaseNumber}`;
      if (item.purchase_id != null && String(item.purchase_id).trim() !== '') return `purchase_id_${item.purchase_id}`;
      if (item.prescription_number != null && String(item.prescription_number).trim() !== '') return `pres_no_${item.prescription_number}`;
      if (item.prescriptionNumber != null && String(item.prescriptionNumber).trim() !== '') return `pres_no_${item.prescriptionNumber}`;
      if (item.prescription_no != null && String(item.prescription_no).trim() !== '') return `pres_no_${item.prescription_no}`;
      if (item.id != null && String(item.id).trim() !== '') return `id_${item.id}`;
      if (item.medicine_id != null && String(item.medicine_id).trim() !== '') return `med_id_${item.medicine_id}`;
      if (item.item_id != null && String(item.item_id).trim() !== '') return `item_id_${item.item_id}`;
      if (item.barcode != null && String(item.barcode).trim() !== '') return `barcode_${item.barcode}`;
      if (item.sku != null && String(item.sku).trim() !== '') return `sku_${item.sku}`;
      if (item.invoice_id != null && String(item.invoice_id).trim() !== '') return `inv_id_${item.invoice_id}`;
      if (item.prescription_id != null && String(item.prescription_id).trim() !== '') return `pres_id_${item.prescription_id}`;
      return `idx_${fallbackIdx}_${item.name || 'unnamed'}_${item.batch_number || item.batchNumber || ''}`;
    };

    if ((total > items.length || totalPages > 1) && pageSize > 0) {
      const computedPages = totalPages > 1 ? totalPages : Math.ceil(total / pageSize);
      const maxPagesToFetch = Math.min(computedPages, 10);
      const pagePromises = [];
      for (let p = 2; p <= maxPagesToFetch; p++) {
        pagePromises.push(
          apiCallWithTimeout(
            fetchFn({ ...baseParams, page: p, size: pageSize, limit: pageSize, per_page: pageSize }),
            15000
          )
            .then((res) => unwrapItems(res))
            .catch((e) => {
              console.warn(`Failed to fetch page ${p}:`, e);
              return [];
            })
        );
      }
      const restResults = await Promise.all(pagePromises);
      const allItems = [...items];
      const seenIds = new Set(items.map((i: any, idx: number) => getItemKey(i, idx)));
      for (const chunk of restResults) {
        if (!Array.isArray(chunk)) continue;
        for (let i = 0; i < chunk.length; i++) {
          const item = chunk[i];
          const idKey = getItemKey(item, allItems.length + i);
          if (!seenIds.has(idKey)) {
            seenIds.add(idKey);
            allItems.push(item);
          }
        }
      }
      return allItems;
    }

    // Fallback: If total metadata was not provided or inconclusive, but first page returned a batch, fetch subsequent pages sequentially
    if ((total === 0 || total <= items.length) && totalPages <= 1 && items.length >= 10) {
      let p = 2;
      const allItems = [...items];
      const seenIds = new Set(items.map((i: any, idx: number) => getItemKey(i, idx)));
      const batchSize = pageSize || items.length;
      while (p <= 5) {
        try {
          const nextRes = await apiCallWithTimeout(
            fetchFn({ ...baseParams, page: p, size: batchSize, limit: batchSize, per_page: batchSize }),
            10000
          );
          const nextItems = unwrapItems(nextRes);
          if (!nextItems || nextItems.length === 0) break;
          let addedCount = 0;
          for (let i = 0; i < nextItems.length; i++) {
            const item = nextItems[i];
            const idKey = getItemKey(item, allItems.length + i);
            if (!seenIds.has(idKey)) {
              seenIds.add(idKey);
              allItems.push(item);
              addedCount++;
            }
          }
          if (addedCount === 0 || nextItems.length < batchSize) break;
          p++;
        } catch {
          break;
        }
      }
      if (allItems.length > items.length) {
        return allItems;
      }
    }

    return items;
  } catch (err) {
    console.warn('fetchAllPaginatedItems error:', err);
    return [];
  }
}

// MAPPING FUNCTIONS
function mapBackendMedicine(item: any): Medicine {
  const quantity = Number(item.stock_quantity ?? item.quantity ?? 0);
  const expiryDate = item.expiry_date ?? item.expiryDate ?? '';
  const reorderLevel = Number(item.reorder_level ?? item.reorderLevel ?? 20);

  let status = getMedicineStatus(quantity, expiryDate, reorderLevel);
  if (item.status) {
    const norm = String(item.status).toLowerCase().replace(/[_-]/g, ' ').trim();
    if (norm === 'in stock') status = 'In Stock';
    else if (norm === 'low stock') status = 'Low Stock';
    else if (norm === 'out of stock') status = 'Out of Stock';
    else if (norm === 'expiring soon') status = 'Expiring Soon';
    else if (norm === 'expired') status = 'Expired';
  }
  if (item.is_low_stock === true || item.low_stock === true || item.needs_reorder === true) {
    if (status !== 'Out of Stock' && status !== 'Expired') {
      status = 'Low Stock';
    }
  }

  return {
    id: String(item.id),
    dbId: !isNaN(Number(item.id)) && Number(item.id) < 100000000 ? Number(item.id) : undefined,
    name: item.name ?? item.medicine_name ?? 'Unnamed Medicine',
    genericName: item.generic_name ?? item.genericName ?? '',
    sku: item.sku ?? item.sku_code ?? (item.barcode && String(item.barcode).startsWith('MED-') ? item.barcode : undefined),
    barcode: item.barcode ?? '',
    category: item.category ?? 'General',
    unit: item.unit ?? 'Strip',
    batchNumber: item.batch_number ?? item.batchNumber ?? '-',
    expiryDate,
    price: Number(item.unit_cost ?? item.unit_price ?? item.price ?? 0),
    quantity,
    stock_quantity: quantity,
    reserved_quantity: item.reserved_quantity != null ? Number(item.reserved_quantity) : (item.reservedQuantity != null ? Number(item.reservedQuantity) : 0),
    reservedQuantity: item.reserved_quantity != null ? Number(item.reserved_quantity) : (item.reservedQuantity != null ? Number(item.reservedQuantity) : 0),
    available_quantity: item.available_quantity != null ? Number(item.available_quantity) : (item.availableQuantity != null ? Number(item.availableQuantity) : Math.max(0, quantity - Number(item.reserved_quantity || 0))),
    availableQuantity: item.available_quantity != null ? Number(item.available_quantity) : (item.availableQuantity != null ? Number(item.availableQuantity) : Math.max(0, quantity - Number(item.reserved_quantity || 0))),
    reorderLevel: Number(item.reorder_level ?? item.reorderLevel ?? 20),
    supplier: (() => {
      const val = item.manufacturer ?? item.supplier ?? item.supplier_name ?? item.vendor_name ?? item.vendor;
      return val != null && String(val).trim() !== '' && String(val).trim() !== 'null' ? String(val).trim() : '-';
    })(),
    manufacturer: (() => {
      const val = item.manufacturer ?? item.supplier ?? item.supplier_name ?? item.vendor_name ?? item.vendor;
      return val != null && String(val).trim() !== '' && String(val).trim() !== 'null' ? String(val).trim() : undefined;
    })(),
    status,
    description: item.description ?? '',
    imageUrl: item.image_url ?? item.imageUrl,
    isActive: item.is_active !== false,
  };
}

function generateNumericBarcode(): string {
  const rand10 = String(Math.floor(1000000000 + Math.random() * 9000000000));
  return `890${rand10}`;
}

function generateValidBatchNumber(): string {
  const rand4 = Math.floor(1000 + Math.random() * 9000);
  return `BAT-${rand4}-X`;
}

function formatApiBarcode(rawBarcode: string): string {
  const digits = (rawBarcode || '').replace(/\D/g, '');
  if (digits.length >= 8 && digits.length <= 13) {
    return digits;
  }
  const rand10 = String(Math.floor(1000000000 + Math.random() * 9000000000));
  return `890${rand10}`;
}

function mapFrontendMedicineToPayload(med: Partial<Medicine> & Record<string, any>, isUpdate = false): any {
  let barcodeVal = med.barcode ? String(med.barcode).trim() : '';
  const cleanDigits = barcodeVal.replace(/\D/g, '');
  if (cleanDigits.length >= 8 && cleanDigits.length <= 13) {
    barcodeVal = cleanDigits;
  } else {
    barcodeVal = generateNumericBarcode();
  }

  let batchNum = med.batchNumber || med.batch_number ? String(med.batchNumber || med.batch_number).trim() : '';
  if (!batchNum || batchNum === '-' || batchNum.length < 8 || batchNum.length > 15 || !/^[A-Za-z0-9-]+$/.test(batchNum) || !/[A-Za-z]/.test(batchNum) || !/\d/.test(batchNum)) {
    batchNum = generateValidBatchNumber();
  }

  const apiBarcode = formatApiBarcode(barcodeVal);

  let expiryDateVal: string | null = med.expiryDate || med.expiry_date ? String(med.expiryDate || med.expiry_date).trim() : null;
  if (!expiryDateVal || expiryDateVal === '-' || expiryDateVal === 'Invalid Date') {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    expiryDateVal = nextYear.toISOString().split('T')[0];
  } else if (/^\d{4}-\d{2}$/.test(expiryDateVal)) {
    expiryDateVal = `${expiryDateVal}-01`;
  } else if (/^\d{2}\/\d{2}\/\d{4}$/.test(expiryDateVal)) {
    const [m, d, y] = expiryDateVal.split('/');
    expiryDateVal = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const nameVal = med.name ? String(med.name).trim() : 'Unnamed Medicine';
  const genericVal = med.genericName || med.generic_name ? String(med.genericName || med.generic_name).trim() : nameVal;
  const priceVal = Math.max(0, Number(med.price ?? med.unit_cost ?? med.unit_price ?? 0));
  const quantityVal = Math.max(0, Math.floor(Number(med.quantity ?? med.stock_quantity ?? 0)));
  const reorderVal = Math.max(0, Math.floor(Number(med.reorderLevel ?? med.reorder_level ?? 10)));
  const rawMfg = (med.supplier && med.supplier !== '-' && med.supplier !== 'null')
    ? String(med.supplier).trim()
    : (med.manufacturer && med.manufacturer !== '-' && med.manufacturer !== 'null')
      ? String(med.manufacturer).trim()
      : null;
  const manufacturerVal = rawMfg || null;
  const descriptionVal = med.description ? String(med.description).trim() : '';

  const skuVal = med.sku
    ? String(med.sku).trim()
    : `MED-${nameVal.slice(0, 4).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

  const isActiveVal = typeof med.isActive === 'boolean' ? med.isActive : (med.is_active !== false);

  const payload: any = {
    name: nameVal,
    sku: skuVal,
    generic_name: genericVal,
    genericName: genericVal,
    barcode: apiBarcode,
    batch_number: batchNum,
    batchNumber: batchNum,
    category: med.category ? String(med.category).trim() : 'General',
    unit: med.unit ? String(med.unit).trim() : 'Box',
    unit_cost: priceVal,
    unit_price: priceVal,
    price: priceVal,
    stock_quantity: quantityVal,
    quantity: quantityVal,
    reorder_level: reorderVal,
    reorderLevel: reorderVal,
    expiry_date: expiryDateVal,
    expiryDate: expiryDateVal,
    warehouse_id: Number(med.warehouse_id ?? med.warehouseId ?? 1),
    vendor_id: Number(med.vendor_id ?? med.vendorId ?? 1),
    manufacturer: manufacturerVal,
    supplier: manufacturerVal,
    description: descriptionVal,
    is_active: isActiveVal,
  };

  if (isUpdate) {
    payload.is_active = isActiveVal;
  }

  return payload;
}

function mapBackendSupplier(item: any): Supplier {
  return {
    id: String(item.id),
    name: item.name ?? 'Unnamed Supplier',
    contact: item.phone ?? item.contact ?? '',
    contactPerson: item.contact_person ?? item.contactPerson ?? '',
    email: item.email ?? '',
    address: item.address ?? '',
    gstNumber: item.gst_number ?? item.gstNumber ?? '',
    totalOrders: Number(item.total_orders ?? item.totalOrders ?? 0),
    status: item.is_active === false ? 'Inactive' : 'Active',
  };
}

function mapFrontendSupplierToPayload(supplier: Partial<Supplier>, includeIsActive = false): any {
  const cleanStr = (val: unknown): string | null => {
    const trimmed = String(val ?? '').trim();
    if (!trimmed || trimmed === '-') return null;
    return trimmed;
  };
  const rawPhone = cleanStr(supplier.contact);
  const rawGst = cleanStr(supplier.gstNumber);

  return {
    name: String(supplier.name ?? '').trim(),
    contact_person: cleanStr(supplier.contactPerson),
    phone: rawPhone ? rawPhone.replace(/\s+/g, '') : null,
    email: cleanStr(supplier.email),
    address: cleanStr(supplier.address),
    gst_number: rawGst ? rawGst.toUpperCase() : null,
    ...(includeIsActive ? { is_active: supplier.status !== 'Inactive' } : {}),
  };
}

function mapBackendPurchase(item: any, suppliersList: Supplier[], medicinesList: Medicine[] = []): PurchaseOrder {
  const supplierIdVal =
    item.supplier_id ??
    item.supplierId ??
    (typeof item.supplier === 'object' && item.supplier !== null ? item.supplier.id : undefined);

  const rawSupplierName =
    typeof item.supplier === 'object' && item.supplier !== null
      ? (item.supplier.name || item.supplier.supplier_name || item.supplier.company_name)
      : (typeof item.supplier === 'string' ? item.supplier : undefined);

  const supplierObj = suppliersList.find(
    (s) =>
      s &&
      ((supplierIdVal != null &&
        (String(s.id) === String(supplierIdVal) ||
          String(s.id).replace(/\D/g, '') === String(supplierIdVal).replace(/\D/g, ''))) ||
        (rawSupplierName && s.name.toLowerCase().trim() === String(rawSupplierName).toLowerCase().trim()))
  );

  const supplierName =
    supplierObj?.name ??
    item.supplier_name ??
    item.supplierName ??
    rawSupplierName ??
    (supplierIdVal != null ? `Supplier #${supplierIdVal}` : 'Unknown Supplier');

  const statusMap: Record<string, PurchaseOrder['deliveryStatus']> = {
    received: 'Delivered',
    delivered: 'Delivered',
    completed: 'Delivered',
    pending: 'Pending',
    transit: 'In Transit',
    'in transit': 'In Transit',
    in_transit: 'In Transit',
    ordered: 'Ordered',
    canceled: 'Canceled',
    cancelled: 'Cancelled',
  };

  const rawStatus = String(item.status || item.delivery_status || item.deliveryStatus || '').toLowerCase().trim();
  const isReceived =
    (item.received_at != null && item.received_at !== '') ||
    (item.received_by != null && item.received_by !== '') ||
    rawStatus === 'received' ||
    rawStatus === 'delivered' ||
    rawStatus === 'completed';

  const deliveryStatusVal: PurchaseOrder['deliveryStatus'] = isReceived
    ? 'Delivered'
    : (statusMap[rawStatus] ?? 'Pending');

  const rawItemsArr: any[] = Array.isArray(item.items)
    ? item.items
    : (Array.isArray(item.purchase_items)
      ? item.purchase_items
      : (Array.isArray(item.order_items) ? item.order_items : []));

  const mappedItems = rawItemsArr
    .filter(Boolean)
    .map((it: any) => {
      const rawMedId = it.medicine_id ?? it.medicineId ?? it.item_id;
      const med = medicinesList.find(
        (m) =>
          (rawMedId != null &&
            (String(m.id) === String(rawMedId) ||
              (m.dbId != null && String(m.dbId) === String(rawMedId)))) ||
          (it.medicine_name && m.name.toLowerCase().trim() === String(it.medicine_name).toLowerCase().trim()) ||
          (it.medicineName && m.name.toLowerCase().trim() === String(it.medicineName).toLowerCase().trim())
      );
      const qty = Number(it.quantity ?? it.qty ?? 1) || 1;
      const unitPrice = Number(it.unit_price ?? it.unitPrice ?? it.price ?? med?.price ?? 0);
      const lineTotal = Number(it.line_total ?? it.lineTotal ?? it.total ?? qty * unitPrice);
      const rawExp = it.expiry_date ?? it.expiryDate ?? med?.expiryDate ?? '';
      const expStr = rawExp ? String(rawExp).split('T')[0] : '';

      return {
        id: it.id,
        medicineId: String(med?.id ?? rawMedId ?? ''),
        medicineName:
          it.medicine_name ??
          it.medicineName ??
          it.name ??
          med?.name ??
          (rawMedId != null ? `Medicine #${rawMedId}` : 'Medicine'),
        quantity: qty,
        price: unitPrice,
        lineTotal,
        expiryDate: expStr,
      };
    });

  const medListStr = mappedItems.length > 0
    ? mappedItems.map((it) => `${it.medicineName} (${it.quantity})`).join(', ')
    : (item.medicines || item.medicine_name || item.medicine || 'No items');

  const expiryDatesStr = mappedItems.length > 0
    ? mappedItems.map((it) => it.expiryDate).filter(Boolean).join(', ')
    : String(item.expiry_date || item.expiryDate || '').split('T')[0];

  const itemsTotal = mappedItems.reduce((sum, it) => sum + Number(it.lineTotal ?? it.quantity * it.price), 0);
  const totalAmountVal = Number(item.total_amount ?? item.totalAmount ?? item.total ?? item.amount ?? (itemsTotal > 0 ? itemsTotal : 0));

  const numericDbId =
    item.id != null && !isNaN(Number(item.id)) && Number(item.id) > 0 && Number(item.id) < 100000000
      ? Number(item.id)
      : undefined;

  const purchaseNumVal = item.purchase_number ?? item.purchaseNumber ?? (numericDbId ? `PUR-${numericDbId}` : undefined);
  const idVal = purchaseNumVal ?? (item.id != null ? String(item.id) : `PO-${Date.now()}`);

  return {
    id: String(idVal),
    dbId: numericDbId,
    supplierId: supplierObj?.id ?? supplierIdVal,
    purchaseNumber: String(purchaseNumVal || idVal),
    supplier: String(supplierName),
    medicineCount: mappedItems.length > 0 ? mappedItems.length : Number(item.medicine_count ?? item.items_count ?? 0),
    totalAmount: totalAmountVal,
    orderDate: String(item.ordered_at ?? item.order_date ?? item.created_at ?? item.orderDate ?? new Date().toISOString()).split('T')[0],
    receivedAt: item.received_at ?? item.receivedAt ?? undefined,
    deliveryStatus: deliveryStatusVal,
    medicines: String(medListStr),
    expiryDate: expiryDatesStr,
    status: rawStatus || (isReceived ? 'received' : 'ordered'),
    notes: item.notes ?? '',
    items: mappedItems,
    data: item,
  };
}


function extractPatientName(p: any): string {
  if (!p) return '';
  if (typeof p === 'string' && p.trim()) return p.trim();
  const name = p.name || p.full_name || p.patient_name || p.patientName;
  if (name && typeof name === 'string' && name.trim()) return name.trim();
  const fName = p.first_name || p.firstName || p.user?.first_name || p.user?.firstName || '';
  const lName = p.last_name || p.lastName || p.user?.last_name || p.user?.lastName || '';
  const combined = `${fName} ${lName}`.trim();
  if (combined) return combined;
  if (p.user?.name) return String(p.user.name).trim();
  if (p.user?.full_name) return String(p.user.full_name).trim();
  return '';
}

function extractDoctorName(d: any): string {
  if (!d) return '';
  if (typeof d === 'string' && d.trim()) {
    const s = d.trim();
    return s.startsWith('Dr.') ? s : `Dr. ${s}`;
  }
  const name = d.name || d.full_name || d.doctor_name || d.doctorName || d.prescribed_by_name;
  if (name && typeof name === 'string' && name.trim()) {
    const s = name.trim();
    return s.startsWith('Dr.') ? s : `Dr. ${s}`;
  }
  const fName = d.first_name || d.firstName || d.user?.first_name || d.user?.firstName || '';
  const lName = d.last_name || d.lastName || d.user?.last_name || d.user?.lastName || '';
  const combined = `${fName} ${lName}`.trim();
  if (combined) return combined.startsWith('Dr.') ? combined : `Dr. ${combined}`;
  if (d.user?.name) {
    const s = String(d.user.name).trim();
    return s.startsWith('Dr.') ? s : `Dr. ${s}`;
  }
  return '';
}

function mapBackendPrescription(
  item: any,
  medicinesList: Medicine[],
  patientsList: any[] = [],
  doctorsList: any[] = [],
  appointmentsList: any[] = []
): Prescription {
  const statusMap: Record<string, Prescription['status']> = {
    pending: 'Pending',
    completed: 'Completed',
    dispensed: 'Completed',
    approved: 'Approved',
    sent: 'Approved',
    'sent to pharmacy': 'Approved',
    active: 'Approved',
  };

  const medNames = Array.isArray(item.items) && item.items.length > 0
    ? item.items.map((it: any) => {
      if (!it) return '';
      const med = medicinesList.find(m => String(m.id) === String(it.medicine_id) || String((m as any).dbId) === String(it.medicine_id));
      return med?.name ?? it.medicine_name ?? it.name ?? `Medicine #${it.medicine_id}`;
    }).filter(Boolean)
    : Array.isArray(item.medicines)
      ? item.medicines.map((m: any) => typeof m === 'string' ? m : (m?.name || m?.medicine_name || 'Medicine'))
      : typeof item.medicines === 'string'
        ? item.medicines.split(',').map((s: string) => s.trim()).filter(Boolean)
        : item.medicine
          ? [item.medicine]
          : [];

  const patId = String(item.patient_id ?? item.patientId ?? item.patient?.id ?? '').trim();
  const patNum = patId ? Number(patId.replace(/\D/g, '')) : NaN;
  const cleanPatId = patId.replace(/^PAT-?/i, '').trim();

  // Find linked appointment if any
  const apptId = String(item.appointment_id ?? item.appointmentId ?? item.appointment?.id ?? '').trim();
  const linkedAppt = appointmentsList.find(a =>
    (apptId && String(a.id) === apptId) ||
    (!isNaN(patNum) && (String(a.patient_id) === String(patNum) || String(a.patient?.id) === String(patNum)))
  );

  // 1. Resolve Patient Name
  let patientName =
    extractPatientName(item.patient) ||
    extractPatientName(item.patient_info) ||
    extractPatientName(item.patientInfo) ||
    (typeof item.patient_name === 'string' && item.patient_name.trim() && !/^(PAT-?|Patient\s*#?|\d+$)/i.test(item.patient_name.trim()) ? item.patient_name.trim() : '') ||
    (typeof item.patientName === 'string' && item.patientName.trim() && !/^(PAT-?|Patient\s*#?|\d+$)/i.test(item.patientName.trim()) ? item.patientName.trim() : '') ||
    (typeof item.patient_full_name === 'string' ? item.patient_full_name.trim() : '') ||
    (`${item.patient_first_name || ''} ${item.patient_last_name || ''}`.trim()) ||
    (typeof item.appointment?.patient_name === 'string' ? item.appointment.patient_name.trim() : '') ||
    extractPatientName(item.appointment?.patient) ||
    (linkedAppt ? (linkedAppt.patient_name || linkedAppt.patientName || extractPatientName(linkedAppt.patient)) : '');

  if ((!patientName || /^(PAT-?|Patient\s*#?|\d+$)/i.test(patientName)) && (patId || cleanPatId)) {
    const matched = patientsList.find(p => {
      if (!p) return false;
      const pId = String(p.id ?? p.patient_id ?? p.user_id ?? '').trim();
      const cleanPId = pId.replace(/^PAT-?/i, '').trim();
      if (pId === patId || cleanPId === cleanPatId || cleanPId === patId) return true;
      if (p.patient_code && (String(p.patient_code).toLowerCase() === patId.toLowerCase() || String(p.patient_code).replace(/^PAT-?/i, '').toLowerCase() === cleanPatId.toLowerCase())) return true;
      if (!isNaN(patNum) && Number(String(p.id ?? '').replace(/\D/g, '')) === patNum) return true;
      if (!isNaN(patNum) && Number(String(p.patient_id ?? '').replace(/\D/g, '')) === patNum) return true;
      if (!isNaN(patNum) && Number(String(p.user_id ?? '').replace(/\D/g, '')) === patNum) return true;
      return false;
    });
    if (matched) {
      const extracted = extractPatientName(matched);
      if (extracted && !/^(PAT-?|Patient\s*#?|\d+$)/i.test(extracted)) {
        patientName = extracted;
      }
    }
  }

  if (!patientName) {
    patientName = patId ? (patId.startsWith('PAT-') ? patId : `PAT-${patId}`) : 'Patient';
  }

  // 2. Resolve Doctor Name
  const docId = String(item.doctor_id ?? item.doctorId ?? item.doctor?.id ?? item.prescribed_by ?? '').trim();
  const docNum = docId ? Number(docId.replace(/\D/g, '')) : NaN;
  const cleanDocId = docId.replace(/^DOC-?/i, '').trim();

  let doctorName =
    extractDoctorName(item.doctor) ||
    extractDoctorName(item.doctor_info) ||
    extractDoctorName(item.doctorInfo) ||
    (typeof item.doctor_name === 'string' && item.doctor_name.trim() && !/^(Dr\.\s*)?(Doctor\s*#?|DOC-?|\d+$)/i.test(item.doctor_name.trim()) ? item.doctor_name.trim() : '') ||
    (typeof item.doctorName === 'string' && item.doctorName.trim() && !/^(Dr\.\s*)?(Doctor\s*#?|DOC-?|\d+$)/i.test(item.doctorName.trim()) ? item.doctorName.trim() : '') ||
    (typeof item.doctor_full_name === 'string' ? item.doctor_full_name.trim() : '') ||
    (typeof item.prescribed_by_name === 'string' ? item.prescribed_by_name.trim() : '') ||
    (typeof item.prescribed_by_doctor === 'string' ? item.prescribed_by_doctor.trim() : '') ||
    (`${item.doctor_first_name || ''} ${item.doctor_last_name || ''}`.trim()) ||
    (typeof item.appointment?.doctor_name === 'string' ? item.appointment.doctor_name.trim() : '') ||
    extractDoctorName(item.appointment?.doctor) ||
    (linkedAppt ? (linkedAppt.doctor_name || linkedAppt.doctorName || extractDoctorName(linkedAppt.doctor)) : '');

  if ((!doctorName || /^(Dr\.\s*)?(Doctor\s*#?|DOC-?|\d+$)/i.test(doctorName)) && (docId || cleanDocId)) {
    const matched = doctorsList.find(d => {
      if (!d) return false;
      const dId = String(d.id ?? d.doctor_id ?? d.user_id ?? d.user?.id ?? '').trim();
      const cleanDId = dId.replace(/^DOC-?/i, '').trim();
      if (dId === docId || cleanDId === cleanDocId || cleanDId === docId) return true;
      if (!isNaN(docNum) && Number(String(d.id ?? '').replace(/\D/g, '')) === docNum) return true;
      if (!isNaN(docNum) && Number(String(d.doctor_id ?? '').replace(/\D/g, '')) === docNum) return true;
      if (!isNaN(docNum) && Number(String(d.user_id ?? '').replace(/\D/g, '')) === docNum) return true;
      if (!isNaN(docNum) && Number(String(d.user?.id ?? '').replace(/\D/g, '')) === docNum) return true;
      return false;
    });
    if (matched) {
      const extracted = extractDoctorName(matched);
      if (extracted && !/^(Dr\.\s*)?(Doctor\s*#?|DOC-?|\d+$)/i.test(extracted)) {
        doctorName = extracted;
      }
    }
  }

  if (!doctorName) {
    doctorName = docId ? (docId.startsWith('DOC-') ? `Dr. ${docId}` : `Dr. Doctor #${docId}`) : 'Dr. Attending Physician';
  }

  if (doctorName && !doctorName.startsWith('Dr.') && !doctorName.startsWith('Doctor #')) {
    doctorName = `Dr. ${doctorName}`;
  }

  const prescriptionNo = String(
    item.prescription_number ??
    item.prescriptionNumber ??
    item.prescription_no ??
    item.prescriptionNo ??
    (item.id ? `PRSC-${item.id}` : `PRSC-${Date.now()}`)
  );

  return {
    id: prescriptionNo,
    dbId: item.id ? Number(item.id) : undefined,
    patientId: !isNaN(patNum) && patNum > 0 && patNum <= MAX_DB_ID ? patNum : undefined,
    patientName,
    doctorName,
    date: String(item.created_at || item.date || item.createdAt || '').split('T')[0] || new Date().toISOString().split('T')[0],
    medicines: medNames,
    notes: item.instructions || item.notes || '',
    status: statusMap[String(item.status || item.prescription_status || '').toLowerCase()] ?? 'Approved',
  };
}

function mapBackendInvoice(item: any, medicinesList: Medicine[], patientsList: any[] = []): Invoice {
  const statusMap: Record<string, Invoice['paymentStatus']> = {
    paid: 'Paid',
    pending: 'Pending',
    cancelled: 'Cancelled',
  };

  const rawTotal = Number(item.total_amount ?? item.totalAmount ?? item.total ?? item.grand_total ?? 0);

  const mappedItems: InvoiceItem[] = Array.isArray(item.items)
    ? item.items.map((it: any) => {
      const med = medicinesList.find(
        (m) => String(m.id) === String(it.medicine_id) ||
          String(m.id).replace(/\D/g, '') === String(it.medicine_id) ||
          (it.medicine_name && m.name.toLowerCase() === String(it.medicine_name).toLowerCase())
      );
      const qty = Number(it.quantity ?? it.qty ?? it.quantity_sold ?? it.units ?? it.count ?? 1) || 1;
      const rawPrice = Number(it.unit_price ?? it.unitPrice ?? it.price ?? it.rate ?? it.unit_cost ?? it.selling_price ?? med?.price ?? 0);
      const rawLineTotal = Number(it.line_total ?? it.lineTotal ?? it.total_price ?? it.totalPrice ?? it.total_amount ?? it.totalAmount ?? it.total ?? it.subtotal ?? it.amount ?? 0);
      const lTotal = rawLineTotal > 0 ? rawLineTotal : (rawPrice > 0 ? rawPrice * qty : 0);
      const uPrice = rawPrice > 0 ? rawPrice : (lTotal > 0 && qty > 0 ? lTotal / qty : 0);

      return {
        id: it.id,
        invoiceId: it.invoice_id ?? item.id,
        medicineId: String(it.medicine_id ?? it.medicineId ?? med?.id ?? ''),
        medicineName: med?.name ?? it.medicine_name ?? it.medicineName ?? it.name ?? it.item_name ?? `Medicine #${it.medicine_id || 1}`,
        unitPrice: uPrice,
        quantity: qty,
        lineTotal: lTotal,
        totalPrice: lTotal,
        batchNumber: sanitizeBatchNumber(it.batch_number ?? it.batchNumber ?? med?.batchNumber ?? (med as any)?.batch_number) ?? undefined,
      };
    })
    : [];

  // Synthesize item if mappedItems is empty but invoice has medicine info or total_amount
  if (mappedItems.length === 0 && (item.medicines || item.medicine_name || item.medicineName || rawTotal > 0)) {
    const medName = String(item.medicine_name || item.medicineName || item.medicines || 'Prescribed Medicine');
    const matchQty = medName.match(/\((\d+)\)/);
    const parsedQty = matchQty ? Number(matchQty[1]) : 1;
    const cleanMedName = medName.replace(/\(\d+\)/, '').trim();
    const uPrice = rawTotal > 0 ? rawTotal / parsedQty : 0;
    mappedItems.push({
      id: 1,
      invoiceId: item.id,
      medicineId: String(item.medicine_id || item.medicineId || ''),
      medicineName: cleanMedName || medName,
      unitPrice: uPrice,
      quantity: parsedQty,
      lineTotal: rawTotal,
      totalPrice: rawTotal,
    });
  }

  // If invoice has total but items lineTotal / unitPrice evaluated to 0, distribute total properly
  if (mappedItems.length > 0 && rawTotal > 0) {
    const sumLineTotals = mappedItems.reduce((acc, curr) => acc + (Number(curr.totalPrice) || Number(curr.lineTotal) || 0), 0);
    if (sumLineTotals <= 0) {
      const perItemAmount = Math.round((rawTotal / mappedItems.length) * 100) / 100;
      mappedItems.forEach((it) => {
        it.lineTotal = perItemAmount;
        it.totalPrice = perItemAmount;
        it.unitPrice = Math.round((perItemAmount / (it.quantity || 1)) * 100) / 100;
      });
    } else {
      mappedItems.forEach((it) => {
        if ((it.lineTotal || 0) <= 0) {
          const med = medicinesList.find(m => String(m.id) === String(it.medicineId) || m.name.toLowerCase() === it.medicineName.toLowerCase());
          const unitPrice = Number(med?.price || 50);
          it.unitPrice = unitPrice;
          it.lineTotal = unitPrice * it.quantity;
          it.totalPrice = it.lineTotal;
        }
      });
    }
  }

  let medListStr = '';
  if (mappedItems.length > 0) {
    medListStr = mappedItems.map((it) => `${it.medicineName} (${it.quantity})`).join(', ');
  } else if (typeof item.medicines === 'string' && item.medicines.trim()) {
    medListStr = item.medicines.trim();
  } else if (Array.isArray(item.medicines) && item.medicines.length > 0) {
    medListStr = item.medicines
      .map((m: any) => (typeof m === 'string' ? m : `${m.name || m.medicine_name || 'Medicine'} (${m.quantity || 1})`))
      .join(', ');
  } else if (item.medicine_name || item.medicineName) {
    medListStr = String(item.medicine_name || item.medicineName);
  } else {
    medListStr = 'No items';
  }

  const rawInvPatientId = String(item.patient_id ?? item.patientId ?? item.patient?.id ?? '').trim();
  const invPatDigits = rawInvPatientId.replace(/\D/g, '');
  const invPatNum = invPatDigits ? Number(invPatDigits) : NaN;
  const invPatLower = rawInvPatientId.toLowerCase();
  const invPatStripped = invPatLower.replace(/^(pat|p)-?/, '');

  const patientObj = rawInvPatientId
    ? patientsList.find((p) => {
        if (!p) return false;
        const candidates = [p.dbId, p.id, p.patient_id, p.user_id, p.user?.id]
          .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
          .map((v) => String(v).trim());
        if (candidates.some((c) => c === rawInvPatientId || c.toLowerCase() === invPatLower)) return true;

        const code = String(p.patient_code ?? p.code ?? p.patientCode ?? '').trim().toLowerCase();
        if (code && (code === invPatLower || code.replace(/^(pat|p)-?/, '') === invPatStripped)) return true;

        if (!Number.isNaN(invPatNum) && invPatNum > 0) {
          for (const c of candidates) {
            const cDigits = c.replace(/\D/g, '');
            if (cDigits && Number(cDigits) === invPatNum) return true;
          }
        }
        return false;
      })
    : undefined;

  const isPlaceholderInvName = (val: unknown) => {
    const cleaned = String(val ?? '').replace(/\s*\(?#\d+\)?/g, '').trim();
    if (!cleaned) return true;
    return /^(PAT-?\d*|P-?\d+|Patient(?:\s*#?\s*\d+)?|\d+|Unknown(?:\s+Patient)?|N\/A|-|—)$/i.test(cleaned);
  };

  const embeddedInvPatientName =
    extractPatientName(item.patient) ||
    extractPatientName(item.patient_info) ||
    extractPatientName(item.patientInfo) ||
    (!isPlaceholderInvName(item.patient_name) ? String(item.patient_name).trim() : '') ||
    (!isPlaceholderInvName(item.patientName) ? String(item.patientName).trim() : '') ||
    (!isPlaceholderInvName(item.patient_full_name) ? String(item.patient_full_name).trim() : '') ||
    `${item.patient_first_name || ''} ${item.patient_last_name || ''}`.trim();

  const resolvedFromPatients = patientObj ? extractPatientName(patientObj) : '';

  let patientName = '';
  if (embeddedInvPatientName && !isPlaceholderInvName(embeddedInvPatientName)) {
    patientName = embeddedInvPatientName;
  } else if (resolvedFromPatients && !isPlaceholderInvName(resolvedFromPatients)) {
    patientName = resolvedFromPatients;
  } else if (!rawInvPatientId) {
    patientName = 'Walk-in Patient';
  } else {
    patientName = item.patient_name || item.patientName || `PAT-${rawInvPatientId}`;
  }

  const invoiceNumber = String(
    item.invoice_number ??
    item.invoiceNumber ??
    item.invoice_no ??
    item.invoiceNo ??
    (item.id ? (String(item.id).startsWith('PHR-') ? item.id : `PHR-${item.id}`) : `INV-${Date.now()}`)
  );

  const paymentMethod = normalizeInvoicePaymentMode(
    item.payment_mode ?? item.payment_method ?? item.paymentMethod ?? 'Cash',
    'Cash'
  );

  const rawStatus = String(item.status ?? item.payment_status ?? item.paymentStatus ?? 'paid').toLowerCase();

  const computedSubtotal = mappedItems.reduce((sum, it) => sum + (it.unitPrice * it.quantity), 0);

  const rawSubtotal = Number(item.subtotal ?? item.subTotal ?? 0);
  const subtotal = rawSubtotal > 0 ? rawSubtotal : computedSubtotal;

  const discountPercent = Number(item.discount_percentage ?? item.discount_percent ?? item.discountPercent ?? 0);
  const rawDiscountAmount = Number(item.discount_amount ?? item.discountAmount ?? item.discount ?? 0);
  const discountAmount = rawDiscountAmount > 0 ? rawDiscountAmount : (subtotal * discountPercent) / 100;

  const taxPercent = Number(item.tax_percentage ?? item.tax_percent ?? item.taxPercent ?? 0);
  const rawTaxAmount = Number(item.tax_amount ?? item.taxAmount ?? item.gst_amount ?? item.gstAmount ?? 0);
  const taxAmount = rawTaxAmount > 0 ? rawTaxAmount : (subtotal * taxPercent) / 100;

  const totalAmount = rawTotal > 0 ? rawTotal : Math.max(0, subtotal + taxAmount - discountAmount);

  const rawPaid = Number(item.paid_amount ?? item.paidAmount ?? 0);
  const paidAmount = rawPaid > 0 ? rawPaid : totalAmount;

  return {
    id: invoiceNumber,
    dbId: item.id ? Number(item.id) : undefined,
    invoiceNumber,
    patientId: item.patient_id ?? item.patientId,
    patientName,
    medicines: medListStr,
    subtotal,
    totalAmount,
    paidAmount,
    paymentMethod,
    paymentStatus: statusMap[rawStatus] ?? 'Paid',
    date: String(item.date ?? item.created_at ?? item.createdAt ?? item.invoice_date ?? item.created_date ?? '2026-05-26').split('T')[0],
    discount: discountAmount,
    discountPercent,
    taxPercent,
    taxAmount,
    gstAmount: taxAmount,
    items: mappedItems,
    prescriptionId: item.prescription_id ? String(item.prescription_id) : item.prescriptionId ? String(item.prescriptionId) : undefined,
  };
}

// PERSISTENCE HELPERS FOR LOCAL OVERRIDES (DELETIONS, UPDATES, ADDITIONS)
const getDeletedIds = (key: string): string[] => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const addDeletedId = (key: string, id: string) => {
  try {
    const existing = getDeletedIds(key);
    if (!existing.includes(id)) {
      const updated = [...existing, id];
      localStorage.setItem(key, JSON.stringify(updated));
    }
  } catch (e) {
    console.error(`Failed to save deleted ID to ${key}`, e);
  }
};

const getStorageOverrides = <T extends { id: string }>(key: string): Record<string, T> => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const setStorageOverride = <T extends { id: string }>(key: string, item: T) => {
  try {
    const existing = getStorageOverrides<T>(key);
    existing[item.id] = item;
    localStorage.setItem(key, JSON.stringify(existing));
  } catch (e) {
    console.error(`Failed to save override to ${key}`, e);
  }
};

const removeStorageOverride = (key: string, id: string) => {
  try {
    const existing = getStorageOverrides(key);
    delete existing[id];
    localStorage.setItem(key, JSON.stringify(existing));
  } catch (e) {
    console.error(`Failed to remove override from ${key}`, e);
  }
};

const getAddedItems = <T extends { id: string }>(key: string): T[] => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const addAddedItem = <T extends { id: string }>(key: string, item: T) => {
  try {
    const existing = getAddedItems<T>(key);
    const updated = [item, ...existing.filter((i: any) => i.id !== item.id)];
    localStorage.setItem(key, JSON.stringify(updated));
  } catch (e) {
    console.error(`Failed to save added item to ${key}`, e);
  }
};

const removeAddedItem = (key: string, id: string) => {
  try {
    const existing = getAddedItems(key);
    const updated = existing.filter((i: any) => i.id !== id);
    localStorage.setItem(key, JSON.stringify(updated));
  } catch (e) {
    console.error(`Failed to remove added item from ${key}`, e);
  }
};

const applyMedicineOverrides = (list: Medicine[]): Medicine[] => {
  if (hasApiAccessToken()) {
    const updated = getStorageOverrides<Medicine>('pharmacy_updated_medicines');
    if (Object.keys(updated).length === 0) {
      return list;
    }
    return list.map((m) => {
      const override = updated[m.id] || (m.dbId ? updated[String(m.dbId)] : undefined);
      return override ? { ...m, ...override } : m;
    });
  }

  const deleted = getDeletedIds('pharmacy_deleted_medicines');
  const updated = getStorageOverrides<Medicine>('pharmacy_updated_medicines');
  const added = getAddedItems<Medicine>('pharmacy_added_medicines');

  let result = list.filter(
    (m) => !deleted.includes(m.id) && !(m.dbId && deleted.includes(String(m.dbId)))
  );

  result = result.map((m) => {
    const override =
      updated[m.id] ||
      (m.dbId ? updated[String(m.dbId)] || updated[`MED-${m.dbId}`] : undefined) ||
      Object.values(updated).find(
        (u) =>
          (u.name && m.name && u.name.toLowerCase().trim() === m.name.toLowerCase().trim()) ||
          (m.barcode && u.barcode && u.barcode === m.barcode)
      );
    if (override) {
      return { ...m, ...override, id: m.id, dbId: m.dbId ?? override.dbId };
    }
    const addedMatch = added.find(
      (a) =>
        a.id === m.id ||
        (a.dbId && m.dbId && a.dbId === m.dbId) ||
        (a.name && m.name && a.name.toLowerCase().trim() === m.name.toLowerCase().trim())
    );
    if (addedMatch) {
      return { ...m, ...addedMatch, id: m.id, dbId: m.dbId ?? addedMatch.dbId };
    }
    return m;
  });

  for (const item of added) {
    if (
      !deleted.includes(item.id) &&
      !result.some(
        (m) =>
          m.id === item.id ||
          (m.dbId && item.dbId && m.dbId === item.dbId) ||
          (m.name && item.name && m.name.toLowerCase().trim() === item.name.toLowerCase().trim())
      )
    ) {
      result.unshift(updated[item.id] || item);
    }
  }
  return result;
};

const applySupplierOverrides = (list: Supplier[]): Supplier[] => {
  if (hasApiAccessToken()) {
    const updated = getStorageOverrides<Supplier>('pharmacy_updated_suppliers');
    if (Object.keys(updated).length === 0) {
      return list;
    }
    return list.map((s) => (updated[s.id] ? { ...s, ...updated[s.id] } : s));
  }

  const deleted = getDeletedIds('pharmacy_deleted_suppliers');
  const updated = getStorageOverrides<Supplier>('pharmacy_updated_suppliers');
  const added = getAddedItems<Supplier>('pharmacy_added_suppliers');

  let result = list.filter((s) => !deleted.includes(s.id));
  result = result.map((s) => (updated[s.id] ? { ...s, ...updated[s.id] } : s));
  for (const item of added) {
    if (!deleted.includes(item.id) && !result.some((s) => s.id === item.id || (s.name && item.name && s.name.toLowerCase().trim() === item.name.toLowerCase().trim()))) {
      result.unshift(updated[item.id] || item);
    }
  }
  return result;
};

const applyPurchaseOverrides = (list: PurchaseOrder[]): PurchaseOrder[] => {
  if (hasApiAccessToken()) {
    return list;
  }

  const deleted = getDeletedIds('pharmacy_deleted_purchases');
  const updated = getStorageOverrides<PurchaseOrder>('pharmacy_updated_purchases');
  const added = getAddedItems<PurchaseOrder>('pharmacy_added_purchases');

  let result = list.filter((p) => !deleted.includes(p.id) && !(p.dbId && deleted.includes(String(p.dbId))));
  result = result.map((p) => {
    const override =
      updated[p.id] ||
      (p.dbId ? updated[String(p.dbId)] || updated[`PUR-${p.dbId}`] || updated[`PO-${p.dbId}`] : undefined) ||
      (p.purchaseNumber ? updated[p.purchaseNumber] : undefined) ||
      Object.values(updated).find(
        (u) =>
          (u.id && p.id && String(u.id).replace(/\D/g, '') === String(p.id).replace(/\D/g, '')) ||
          (u.dbId && p.dbId && u.dbId === p.dbId)
      );
    return override ? { ...p, ...override } : p;
  });
  for (const item of added) {
    if (
      !deleted.includes(item.id) &&
      !result.some((p) => p.id === item.id || (p.dbId && item.dbId && p.dbId === item.dbId))
    ) {
      result.unshift(updated[item.id] || item);
    }
  }
  return result;
};

const applyInvoiceOverrides = (list: Invoice[]): Invoice[] => {
  if (hasApiAccessToken()) return list;
  const deleted = getDeletedIds('pharmacy_deleted_invoices');
  const updated = getStorageOverrides<Invoice>('pharmacy_updated_invoices');
  const added = getAddedItems<Invoice>('pharmacy_added_invoices');

  let result = list.filter((inv) => !deleted.includes(inv.id));
  result = result.map((inv) => {
    const override =
      updated[inv.id] ||
      (inv.dbId ? updated[`PHR-${inv.dbId}`] || updated[`INV-${inv.dbId}`] || updated[String(inv.dbId)] : undefined);
    return override ? { ...inv, ...override } : inv;
  });
  for (const item of added) {
    if (!deleted.includes(item.id) && !result.some((inv) => inv.id === item.id)) {
      result.unshift(updated[item.id] || item);
    }
  }
  return result;
};

export function buildUnifiedLowStockAlerts(
  medicinesList: Medicine[] = [],
  _inventoryItemsList: any[] = [],
  apiAlertsList: any[] = []
): LowStockAlertItem[] {
  // 1. Direct API Reorder alerts (truth directly from backend server database)
  if (Array.isArray(apiAlertsList) && apiAlertsList.length > 0) {
    const uniqueMap = new Map<string, LowStockAlertItem>();
    apiAlertsList.forEach((raw: any) => {
      if (!raw) return;
      const itemId = Number(raw.medicine_id ?? raw.item_id ?? raw.id ?? raw.dbId ?? 0);
      const name = String(raw.name ?? raw.item_name ?? raw.medicine_name ?? 'Medicine').trim();
      const sku = String(raw.sku ?? raw.barcode ?? (itemId > 0 ? `MED-${itemId}` : '')).trim();
      const qty = Number(raw.stock_quantity ?? raw.current_quantity ?? raw.quantity ?? raw.stock ?? 0);
      const reorder = Number(raw.reorder_level ?? raw.reorderLevel ?? raw.min_stock ?? 10);
      const isOutOfStock = qty <= 0 || String(raw.status || '').toLowerCase().includes('out');
      const key = raw.id != null ? `alert_${raw.id}` : (itemId > 0 ? `med_${itemId}` : (sku ? `sku_${sku.toLowerCase()}` : `name_${name.toLowerCase()}`));

      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, {
          id: raw.id || (itemId > 0 ? itemId : uniqueMap.size + 1),
          medicine_id: itemId > 0 ? itemId : undefined,
          item_id: itemId > 0 ? itemId : undefined,
          name,
          item_name: name,
          sku: sku || `MED-${itemId > 0 ? itemId : uniqueMap.size + 1}`,
          stock_quantity: qty,
          current_quantity: qty,
          reorder_level: reorder,
          status: isOutOfStock ? 'Out of Stock' : 'Low Stock',
          category: raw.category || 'Pharmaceuticals',
          created_at: raw.created_at || new Date().toISOString(),
        } as any);
      }
    });
    return Array.from(uniqueMap.values());
  }

  // 2. Fallback: Live medicines list matching low stock / out of stock criteria
  const uniqueMap = new Map<string, LowStockAlertItem>();
  if (Array.isArray(medicinesList) && medicinesList.length > 0) {
    medicinesList.forEach((m) => {
      const qty = Number(m.quantity ?? (m as any).stock_quantity ?? 0);
      const reorder = Number(m.reorderLevel ?? (m as any).reorder_level ?? 10);
      const isLow =
        qty <= reorder ||
        m.status === 'Low Stock' ||
        m.status === 'Out of Stock' ||
        (m as any).is_low_stock === true ||
        (m as any).low_stock === true ||
        (m as any).needs_reorder === true ||
        qty <= 0;
      if (isLow) {
        const key = String(m.id || m.dbId || m.name);
        if (!uniqueMap.has(key)) {
          uniqueMap.set(key, {
            id: m.id,
            medicine_id: m.dbId ? Number(m.dbId) : undefined,
            name: m.name,
            item_name: m.name,
            sku: m.barcode || `MED-${m.id}`,
            stock_quantity: qty,
            current_quantity: qty,
            reorder_level: reorder,
            status: qty <= 0 ? 'Out of Stock' : 'Low Stock',
            category: m.category || 'Pharmaceuticals',
            created_at: new Date().toISOString(),
          } as any);
        }
      }
    });
  }

  return Array.from(uniqueMap.values());
}

export function buildUnifiedExpiryAlerts(
  medicinesList: Medicine[] = [],
  apiAlertsList: any[] = [],
  daysThreshold = 30,
  isApiMode = false
): ExpiryAlertItem[] {
  const uniqueMap = new Map<string, ExpiryAlertItem>();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const addAlert = (raw: any) => {
    if (!raw) return;
    const name = String(raw.name || raw.item_name || raw.medicine_name || '').trim();
    const itemId = Number(raw.medicine_id || raw.item_id || raw.id || raw.dbId || 0);
    const sku = String(raw.sku || raw.barcode || '').trim();
    const batch = String(raw.batch_number || raw.batchNumber || raw.batch || '').trim();
    const expStr = String(raw.expiry_date || raw.expiryDate || '').trim();

    const matchedMed = medicinesList.find(
      (m) =>
        (itemId > 0 && (String(m.id) === String(itemId) || m.dbId === itemId)) ||
        (sku && (m.barcode?.toLowerCase() === sku.toLowerCase() || String(m.id) === sku || m.sku?.toLowerCase() === sku.toLowerCase())) ||
        (batch && batch !== '-' && m.batchNumber && m.batchNumber.toLowerCase() === batch.toLowerCase()) ||
        (!batch && !sku && !itemId && name && m.name.toLowerCase() === name.toLowerCase())
    );

    const effectiveName = name || matchedMed?.name || 'Medicine';
    const effectiveSku = sku || matchedMed?.sku || matchedMed?.barcode || (itemId > 0 ? `MED-${itemId}` : '');
    const effectiveBatch = batch || matchedMed?.batchNumber || (effectiveSku ? `B-${effectiveSku}` : `BATCH-${itemId || '001'}`);
    const effectiveExp = expStr || matchedMed?.expiryDate || '';

    let diffDays: number | null = null;
    if (raw.days_until_expiry !== undefined && raw.days_until_expiry !== null && !isNaN(Number(raw.days_until_expiry))) {
      diffDays = Number(raw.days_until_expiry);
    } else if (effectiveExp && effectiveExp !== '-' && effectiveExp !== '—') {
      const expDate = new Date(effectiveExp);
      if (!isNaN(expDate.getTime())) {
        expDate.setHours(0, 0, 0, 0);
        diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      }
    }

    const isExpiredStatus = String(raw.status || '').toLowerCase() === 'expired';
    const key =
      (itemId > 0 ? `id_${itemId}` : '') ||
      (effectiveSku ? `sku_${effectiveSku.toLowerCase()}` : '') ||
      (effectiveBatch && effectiveBatch !== '-' ? `batch_${effectiveBatch.toLowerCase()}` : '') ||
      (matchedMed?.id ? `med_${matchedMed.id}` : '') ||
      (effectiveName ? `name_${effectiveName.toLowerCase()}_${effectiveBatch || ''}` : '');
    if (!key) return;

    if (!uniqueMap.has(key)) {
      const qty = Number(raw.stock_quantity ?? raw.current_quantity ?? raw.quantity ?? matchedMed?.quantity ?? 0);
      const price = Number(raw.unit_price ?? raw.price ?? raw.unitPrice ?? raw.pricePerUnit ?? matchedMed?.price ?? 0);
      const effectiveDays = diffDays !== null ? diffDays : (isExpiredStatus ? -1 : 15);

      uniqueMap.set(key, {
        id: raw.id || (itemId > 0 ? itemId : key),
        medicine_id: itemId > 0 ? itemId : (matchedMed?.dbId || (typeof raw.id === 'number' ? raw.id : 0)),
        name: effectiveName,
        sku: effectiveSku || (itemId > 0 ? `MED-${itemId}` : `MED-${uniqueMap.size + 1}`),
        batch_number: effectiveBatch,
        expiry_date: effectiveExp || (isExpiredStatus ? 'Expired' : 'Expiring Soon'),
        stock_quantity: qty,
        days_until_expiry: effectiveDays,
        unit_price: price,
        price: price,
      } as ExpiryAlertItem);
    }
  };

  // 1. Process API alerts first for highest accuracy from backend GET /api/v1/pharmacy/expiry-alerts
  if (Array.isArray(apiAlertsList) && apiAlertsList.length > 0) {
    apiAlertsList.forEach(addAlert);
  }

  // 2. Only synthesize client-side expiry alerts from medicinesList in offline/mock mode
  // When connected to backend API, the backend /pharmacy/expiry-alerts endpoint is the true authority
  if (!isApiMode && (!apiAlertsList || apiAlertsList.length === 0) && Array.isArray(medicinesList)) {
    medicinesList.forEach((m) => {
      const expStr = m.expiryDate;
      const isExpSt = m.status === 'Expired' || m.status === 'Expiring Soon';
      if (expStr && expStr !== '-' && expStr !== '—') {
        const expDate = new Date(expStr);
        if (!isNaN(expDate.getTime())) {
          expDate.setHours(0, 0, 0, 0);
          const diffDays = Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays <= daysThreshold || isExpSt) {
            addAlert(m);
          }
        } else if (isExpSt) {
          addAlert(m);
        }
      } else if (isExpSt) {
        addAlert(m);
      }
    });
  }

  return Array.from(uniqueMap.values());
}

export const PharmacyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useApp();
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);
  const pathPage = segments[segments.length - 1] || 'dashboard';
  const currentPage = (pathPage === 'dashboard' && currentUser?.role === 'pharmacy')
    ? 'pharmacy-dashboard'
    : pathPage;
  const isApi = hasApiAccessToken();
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const medicinesRef = useRef<Medicine[]>(medicines);
  medicinesRef.current = medicines;
  const [totalMedicinesCount, setTotalMedicinesCount] = useState<number>(0);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [purchases, setPurchases] = useState<PurchaseOrder[]>([]);
  const [purchasesSummary, setPurchasesSummary] = useState<PurchasesSummary | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [stockMovements, setStockMovements] = useState<InventoryMovement[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [doctors, setDoctors] = useState<any[]>([]);

  const [loading, setLoading] = useState(() => hasApiAccessToken());
  const [error, setError] = useState<string | null>(null);
  const [salesReport, setSalesReport] = useState<SalesReportData | null>(null);
  const [inventoryOverview, setInventoryOverview] = useState<InventoryOverview | null>(null);
  const [lowStockAlerts, setLowStockAlerts] = useState<LowStockAlertItem[]>([]);
  const [lowStockCount, setLowStockCount] = useState<number>(0);
  const [lowStockApiSynced, setLowStockApiSynced] = useState<boolean>(false);
  const [expiryAlerts, setExpiryAlerts] = useState<ExpiryAlertItem[]>([]);
  const [expiryCount, setExpiryCount] = useState<number>(0);
  const [expiryApiSynced, setExpiryApiSynced] = useState<boolean>(false);
  const [isApiOffline, setIsApiOffline] = useState(false);

  const fetchInventoryOverview = async (): Promise<InventoryOverview | null> => {
    if (!hasApiAccessToken()) return null;
    try {
      const res = await getInventoryOverviewApi();
      const overview = res?.data ?? res;
      if (overview) {
        setInventoryOverview(overview);
        return overview;
      }
    } catch (err) {
      console.error('Failed to load inventory overview from API', err);
    }
    return null;
  };

  const fetchLowStockAlerts = async (overrideMeds?: Medicine[]): Promise<LowStockAlertItem[]> => {
    let apiItems: any[] = [];
    let warehouseItems: any[] = [];
    let apiTotal: number | null = null;
    let apiFetched = false;
    if (hasApiAccessToken()) {
      try {
        clearApiCache('/pharmacy/low-stock');
        clearApiCache('/inventory/reorder-alerts');
        const [lowStockRes, invItemsRes] = await Promise.allSettled([
          (getLowStockAlertsApi as any) ? (getLowStockAlertsApi as any)({ page: 1, size: 500 }) : Promise.resolve(null),
          (listInventoryItemsApi as any) ? (listInventoryItemsApi as any)({ page: 1, size: 200 }) : Promise.resolve(null),
        ]);

        const extract = (res: any) => {
          if (res.status === 'fulfilled' && res.value) {
            const val = res.value;
            if (Array.isArray(val)) return val;
            if (Array.isArray(val?.items)) return val.items;
            if (Array.isArray(val?.data?.items)) return val.data.items;
            if (Array.isArray(val?.data)) return val.data;
            if (Array.isArray(val?.alerts)) return val.alerts;
            if (Array.isArray(val?.data?.alerts)) return val.data.alerts;
            const raw = val?.data ?? val;
            if (Array.isArray(raw)) return raw;
            if (Array.isArray(raw?.items)) return raw.items;
            if (Array.isArray(raw?.data?.items)) return raw.data.items;
            if (Array.isArray(raw?.data)) return raw.data;
            if (Array.isArray(raw?.alerts)) return raw.alerts;
          }
          return [];
        };

        apiItems = extract(lowStockRes);
        warehouseItems = extract(invItemsRes);
        if (warehouseItems.length > 0) {
          setInventoryItems(warehouseItems);
        }

        if (lowStockRes.status === 'fulfilled' && lowStockRes.value) {
          apiFetched = true;
          const raw: any = lowStockRes.value?.data ?? lowStockRes.value;
          const parsed = Number(
            (lowStockRes.value as any)?.total_count ??
            (lowStockRes.value as any)?.total ??
            (lowStockRes.value as any)?.count ??
            raw?.total_count ??
            raw?.total ??
            raw?.totalCount ??
            raw?.count
          );
          if (!isNaN(parsed) && parsed >= 0) {
            apiTotal = parsed;
          } else {
            apiTotal = apiItems.length;
          }
        }
      } catch (err) {
        console.error('Failed to load low stock alerts from API', err);
      }
    }

    const medsToUse = apiFetched ? [] : (overrideMeds && overrideMeds.length > 0 ? overrideMeds : medicinesRef.current);
    const unified = buildUnifiedLowStockAlerts(medsToUse, [], apiItems);
    setLowStockAlerts(unified);
    const finalCount = apiFetched && apiTotal != null ? apiTotal : (apiTotal != null && apiTotal > 0 ? apiTotal : unified.length);
    setLowStockCount(finalCount);
    if (apiFetched) {
      setLowStockApiSynced(true);
    }
    return unified;
  };

  const fetchExpiryAlerts = async (days = 30, overrideMeds?: Medicine[]): Promise<ExpiryAlertItem[]> => {
    let apiItems: any[] = [];
    let apiTotal: number | null = null;
    let apiFetched = false;
    if (hasApiAccessToken()) {
      try {
        clearApiCache('/pharmacy/expiry-alerts');
        const res = await getExpiryAlertsApi({ days: Number(days) || 30 });
        const raw: any = (res as any)?.data ?? res;
        apiItems = Array.isArray(raw)
          ? raw
          : (Array.isArray(raw?.items)
            ? raw.items
            : (Array.isArray(raw?.data)
              ? raw.data
              : (Array.isArray(raw?.alerts)
                ? raw.alerts
                : (Array.isArray(raw?.expiring_items)
                  ? raw.expiring_items
                  : (Array.isArray(raw?.expired_items) ? raw.expired_items : [])))));

        const parsedTotal = Number(
          raw?.total ?? raw?.total_count ?? raw?.totalCount ?? raw?.count ?? (res as any)?.total ?? (res as any)?.total_count ?? (res as any)?.count ?? apiItems.length
        );
        if (!isNaN(parsedTotal) && parsedTotal >= 0) {
          apiTotal = parsedTotal;
        }
        apiFetched = true;
      } catch (err) {
        console.error('Failed to load expiry alerts from API', err);
      }
    }

    const medsToUse = overrideMeds && overrideMeds.length > 0 ? overrideMeds : medicinesRef.current;
    const unified = buildUnifiedExpiryAlerts(medsToUse, apiItems, days, apiFetched);
    setExpiryAlerts(unified);
    const finalCount = apiFetched && apiTotal != null
      ? apiTotal
      : (apiTotal != null && apiTotal >= 0
        ? apiTotal
        : (apiItems.length > 0 ? apiItems.length : unified.length));
    setExpiryCount(finalCount);
    if (apiFetched) {
      setExpiryApiSynced(true);
    }
    return unified;
  };



  const fetchSalesReport = useCallback(async (period = 'monthly', providedInvoices?: Invoice[]) => {
    if (!hasApiAccessToken()) return;
    try {
      const cleanPeriod = ['daily', 'weekly', 'monthly', 'yearly', 'all'].includes(period) ? period : 'monthly';
      clearApiCache('/pharmacy/sales-reports');
      clearApiCache('/pharmacy/sales-report');
      clearApiCache('/reports/pharmacy/sales');
      clearApiCache('/pharmacy/reports/sales');

      const existingInvoices = (providedInvoices && providedInvoices.length > 0)
        ? providedInvoices
        : (invoices && invoices.length > 0 ? invoices : []);

      const [res, fetchedInvoicesRes] = await Promise.all([
        getSalesReportsApi({ period: cleanPeriod }),
        existingInvoices.length === 0
          ? listInvoicesApi({ page: 1, size: 500 }).catch(() => null)
          : Promise.resolve(null),
      ]);

      const rawFetchedInvoices = fetchedInvoicesRes
        ? (unwrapItems(fetchedInvoicesRes) || [])
        : [];
      const invoicesSource = existingInvoices.length > 0 ? existingInvoices : rawFetchedInvoices;

      const normalized = normalizePharmacySalesReport({
        apiResponse: res,
        period: cleanPeriod,
        invoices: invoicesSource,
        medicines,
        inventoryItems,
      });

      setSalesReport(normalized);
    } catch (err) {
      console.error('Failed to load sales report from API', err);
    }
  }, [invoices, medicines, inventoryItems]);

  const lastLoadTimestampRef = useRef<number>(0);
  const loadDataInProgressRef = useRef(false);
  const pendingForceReloadRef = useRef(false);

  const shouldUseOfflinePharmacy = () =>
    isOfflineScopeAuthenticated() &&
    (isBrowserOffline() || isOfflineVerifiedMode() || !hasApiAccessToken());

  const mergeInvoicesWithQueue = async (
    mappedInvoices: Invoice[],
    medsList: Medicine[],
    patsList: any[]
  ): Promise<Invoice[]> => {
    if (!isOfflineScopeAuthenticated()) return mappedInvoices;
    const queue = await readScopeSyncQueue();
    const invQueue = queue.filter((q) => q.entity === 'pharmacy_invoices');
    if (invQueue.length === 0) return mappedInvoices;

    const deletedIds = new Set(
      invQueue.filter((q) => q.action === 'delete').map((q) => String(q.localId))
    );
    const statusById = new Map<string, { status: 'pending' | 'failed'; error?: string; requiresReconciliation?: boolean }>();
    const updatesById = new Map<string, Record<string, unknown>>();

    invQueue.forEach((q) => {
      const key = String(q.localId);
      if (q.action === 'create' || q.action === 'update') {
        statusById.set(key, {
          status: q.status === 'failed' ? 'failed' : 'pending',
          error: q.error,
          requiresReconciliation: q.requiresReconciliation,
        });
      }
      if (q.action === 'update' && q.payload) {
        updatesById.set(key, q.payload);
      }
    });

    const merged = mappedInvoices
      .filter((inv) => !deletedIds.has(String(inv.id)) && !(inv.dbId && deletedIds.has(String(inv.dbId))))
      .map((inv) => {
        const keyId = String(inv.id);
        const keyDb = inv.dbId ? String(inv.dbId) : '';
        const syncMeta = statusById.get(keyId) || (keyDb ? statusById.get(keyDb) : undefined);
        const upd = updatesById.get(keyId) || (keyDb ? updatesById.get(keyDb) : undefined);
        let next = inv;
        if (upd) {
          const mappedUpd = mapBackendInvoice({ ...upd, id: inv.dbId ?? inv.id }, medsList, patsList);
          next = { ...inv, ...mappedUpd, id: inv.id, dbId: inv.dbId };
        }
        return syncMeta
          ? {
              ...next,
              _offlineSyncStatus: syncMeta.status,
              _offlineSyncError: syncMeta.error,
              _requiresReconciliation: syncMeta.requiresReconciliation,
            }
          : next;
      });

    const existingIds = new Set(merged.map((inv) => String(inv.id)));
    const localPending = invQueue
      .filter((q) => q.action === 'create' && !existingIds.has(String(q.localId)) && !deletedIds.has(String(q.localId)))
      .map((q) => {
        const p = q.payload || {};
        const mapped = mapBackendInvoice(
          { ...p, id: q.localId, invoice_number: q.localId, created_at: new Date(q.createdAt).toISOString() },
          medsList,
          patsList
        );
        return {
          ...mapped,
          id: q.localId,
          _offlineSyncStatus: (q.status === 'failed' ? 'failed' : 'pending') as 'pending' | 'failed',
          _offlineSyncError: q.error,
          _requiresReconciliation: q.requiresReconciliation,
        };
      });

    return [...localPending, ...merged];
  };

  const loadAllData = async (filterParams: any = {}) => {
    const now = Date.now();
    const force = filterParams === true || filterParams?.force === true;
    if (!force && (now - lastLoadTimestampRef.current < 4000)) {
      console.log('PharmacyContext: loadAllData throttled (loaded recently)');
      return;
    }
    if (loadDataInProgressRef.current) {
      if (force) {
        pendingForceReloadRef.current = true;
      }
      console.log('PharmacyContext: loadAllData returned early because load is already in progress');
      return;
    }
    console.log('PharmacyContext: loadAllData() initiated. hasToken:', hasApiAccessToken());
    if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
      console.log('PharmacyContext: loadAllData returned early because hasApiAccessToken() is false');
      return;
    }

    if (shouldUseOfflinePharmacy()) {
      loadDataInProgressRef.current = true;
      setLoading(true);
      setError(null);
      setIsApiOffline(true);
      try {
        const [cachedMeds, cachedPats, cachedPrescriptions, cachedInvoices] = await Promise.all([
          readOfflineMedicines(),
          readOfflinePatients(),
          readOfflinePrescriptions(),
          readOfflinePharmacyInvoices(),
        ]);
        const medsMapped = applyMedicineOverrides(cachedMeds.map(mapBackendMedicine));
        setMedicines(medsMapped);
        setTotalMedicinesCount(medsMapped.length);
        setPatients(cachedPats);
        const presMapped = cachedPrescriptions.map((p) => mapBackendPrescription(p, medsMapped, cachedPats, doctors, []));
        setPrescriptions(presMapped);
        const invMapped = applyInvoiceOverrides(cachedInvoices.map((inv) => mapBackendInvoice(inv, medsMapped, cachedPats)));
        const mergedInvs = await mergeInvoicesWithQueue(invMapped, medsMapped, cachedPats);
        setInvoices(mergedInvs);
      } catch (err) {
        console.warn('PharmacyContext: offline cache read failed:', err);
      } finally {
        setLoading(false);
        loadDataInProgressRef.current = false;
      }
      return;
    }

    try {
      localStorage.removeItem('pharmacy_deleted_medicines');
      localStorage.removeItem('pharmacy_deleted_suppliers');
      localStorage.removeItem('pharmacy_deleted_purchases');
    } catch {}

    lastLoadTimestampRef.current = now;
    loadDataInProgressRef.current = true;
    setLoading(true);
    setError(null);
    setIsApiOffline(false);

    let mappedMeds: Medicine[] = [];
    let mappedSuppliers: Supplier[] = [];

    try {
      // Helper functions to fetch and map each resource safely
      const fetchMedicines = async () => {
        try {
          const apiParams: any = { size: 1000, limit: 1000 };
          if (filterParams?.category && filterParams.category !== 'All') {
            apiParams.category = filterParams.category;
          }
          const rawItems = await fetchAllPaginatedItems(listPharmacyMedicinesApi, apiParams);
          if (rawItems.length > 0) void saveOfflineMedicines(rawItems);
          mappedMeds = rawItems.map(mapBackendMedicine);
          mappedMeds = applyMedicineOverrides(mappedMeds);
          setMedicines(mappedMeds);
          setTotalMedicinesCount(mappedMeds.length);
        } catch (err) {
          console.error('Failed to load pharmacy medicines from API', err);
          setIsApiOffline(true);
          const cachedMeds = await readOfflineMedicines();
          if (cachedMeds.length > 0) {
            mappedMeds = applyMedicineOverrides(cachedMeds.map(mapBackendMedicine));
            setMedicines(mappedMeds);
            setTotalMedicinesCount(mappedMeds.length);
          } else if (medicinesRef.current.length === 0) {
            setMedicines(applyMedicineOverrides([]));
            setTotalMedicinesCount(0);
          }
        }
      };

      const fetchSuppliers = async () => {
        try {
          clearApiCache('/pharmacy/suppliers');
          const suppliersRes = await apiCallWithTimeout(listPharmacySuppliersApi({ page: 1, size: 100 }), 15000);
          mappedSuppliers = unwrapItems(suppliersRes).map(mapBackendSupplier);
          setSuppliers(mappedSuppliers);
        } catch (err) {
          console.error('Failed to load pharmacy suppliers from API', err);
          setIsApiOffline(true);
          mappedSuppliers = [];
          setSuppliers([]);
        }
      };

      const fetchPurchases = async () => {
        try {
          if (mappedSuppliers.length === 0) {
            const suppliersRes = await apiCallWithTimeout(listPharmacySuppliersApi({ page: 1, size: 100 }), 15000);
            mappedSuppliers = unwrapItems(suppliersRes).map(mapBackendSupplier);
            if (mappedSuppliers.length > 0) {
              setSuppliers(mappedSuppliers);
            }
          }
          clearApiCache("/pharmacy/purchases");
          clearApiCache("/inventory/purchases");

          let firstItems: any[] = [];
          try {
            const firstRes = await apiCallWithTimeout(listPurchasesApi({ page: 1, size: 100 }), 15000);
            const firstData = (firstRes as any)?.data ?? firstRes;
            firstItems = unwrapItems(firstRes);
            const summaryObj = firstData?.summary ?? (firstRes as any)?.summary;
            if (summaryObj && typeof summaryObj === 'object') {
              setPurchasesSummary(summaryObj);
            }
          } catch (sumErr) {
            console.warn('PharmacyContext: Failed to parse purchases summary:', sumErr);
          }

          let rawItems = await fetchAllPaginatedItems(listPurchasesApi, { size: 100 });
          if (rawItems.length === 0 && firstItems.length > 0) {
            rawItems = firstItems;
          }

          // Enrich purchase orders missing line items using GET /api/v1/pharmacy/purchases/{id}
          const enrichedRawItems = await Promise.all(
            rawItems.map(async (p: any) => {
              const hasItems =
                (Array.isArray(p?.items) && p.items.length > 0) ||
                (Array.isArray(p?.purchase_items) && p.purchase_items.length > 0) ||
                (Array.isArray(p?.order_items) && p.order_items.length > 0);
              const numericId = Number(p?.id);
              if (!hasItems && p?.id != null && !isNaN(numericId) && numericId > 0 && numericId < 100000000) {
                try {
                  const detailRes = await apiCallWithTimeout(getPurchaseByIdApi(numericId), 8000);
                  const detailData = (detailRes as any)?.data?.data ?? (detailRes as any)?.data ?? detailRes;
                  if (detailData && typeof detailData === 'object' && (detailData.id || detailData.items)) {
                    return { ...p, ...detailData };
                  }
                } catch {
                  // keep list record if detail fetch fails
                }
              }
              return p;
            })
          );

          const medsToUse = mappedMeds.length > 0 ? mappedMeds : medicines;
          let mappedPurchases = enrichedRawItems.map((p) => mapBackendPurchase(p, mappedSuppliers, medsToUse));
          mappedPurchases = applyPurchaseOverrides(mappedPurchases);
          setPurchases(mappedPurchases);
        } catch (err) {
          console.warn('PharmacyContext: fetchPurchases API failed', err);
          setIsApiOffline(true);
          setPurchases([]);
        }
      };

      const fetchPatients = async () => {
        try {
          const items = await fetchAllPaginatedItems(listPatientsApi);
          if (items.length > 0) void saveOfflinePatients(items);
          setPatients(items);
          return items;
        } catch (err) {
          console.error('Failed to load patients for pharmacy', err);
          const cached = await readOfflinePatients();
          if (cached.length > 0) setPatients(cached);
          return cached;
        }
      };

      const fetchDoctors = async () => {
        try {
          const loadedDocs = await fetchAllPaginatedItems(listDoctorsApi);
          setDoctors(loadedDocs);
          return loadedDocs;
        } catch (err) {
          return [];
        }
      };

      const fetchAppointments = async () => {
        try {
          const loadedAppts = await fetchAllPaginatedItems(listAppointmentsApi);
          return loadedAppts;
        } catch (err) {
          return [];
        }
      };

      const fetchPrescriptions = async (patsList: any[] = [], docsList: any[] = [], apptsList: any[] = []) => {
        try {
          const [currentPats, currentDocs, currentAppts] = await Promise.all([
            patsList && patsList.length > 0 ? patsList : getPatsCached(),
            docsList && docsList.length > 0 ? docsList : getDocsCached(),
            apptsList && apptsList.length > 0 ? apptsList : getApptsCached(),
          ]);
          const medsList = mappedMeds.length > 0 ? mappedMeds : medicines;
          clearApiCache('/pharmacy/prescriptions');
          clearApiCache('/prescriptions');
          const rawItems = await fetchAllPaginatedItems((params: any) => listPrescriptionsApi(params));
          if (rawItems.length > 0) void saveOfflinePrescriptions(rawItems);
          console.log(`PharmacyContext: Loaded ${rawItems.length} total prescriptions from API across all pages`);
          const mappedPrescriptions = rawItems.map(p => mapBackendPrescription(p, medsList, currentPats, currentDocs, currentAppts));
          setPrescriptions(mappedPrescriptions);
        } catch (err) {
          console.error('Failed to load pharmacy prescriptions from API:', err);
          const cached = await readOfflinePrescriptions();
          if (cached.length > 0) {
            const mapped = cached.map((p) => mapBackendPrescription(p, mappedMeds.length > 0 ? mappedMeds : medicines, patients, doctors, []));
            setPrescriptions(mapped);
          } else {
            setPrescriptions([]);
          }
        }
      };

      const fetchInvoices = async (patsList: any[]): Promise<Invoice[]> => {
        try {
          const medsList = mappedMeds.length > 0 ? mappedMeds : medicines;
          clearApiCache("/pharmacy/invoices");
          const rawItems = await fetchAllPaginatedItems((params: any) => listInvoicesApi(params));
          if (rawItems.length > 0) {
            await replaceOfflinePharmacyInvoices(rawItems).catch(() => undefined);
          }
          let mappedInvoices = rawItems.map(inv => mapBackendInvoice(inv, medsList, patsList));
          mappedInvoices = applyInvoiceOverrides(mappedInvoices);
          mappedInvoices = await mergeInvoicesWithQueue(mappedInvoices, medsList, patsList);
          setInvoices(mappedInvoices);
          return mappedInvoices;
        } catch (err) {
          console.error('Failed to load pharmacy invoices from API', err);
          setIsApiOffline(true);
          const medsList = mappedMeds.length > 0 ? mappedMeds : medicines;
          const cached = await readOfflinePharmacyInvoices();
          let fallback = applyInvoiceOverrides(cached.map((inv) => mapBackendInvoice(inv, medsList, patsList)));
          fallback = await mergeInvoicesWithQueue(fallback, medsList, patsList);
          setInvoices(fallback);
          return fallback;
        }
      };

      // Load data based on current page
      const currentPath = location.pathname.toLowerCase();
      const isMedicinesOnlyPage =
        currentPath.includes('pharmacy-medicines') ||
        currentPath.endsWith('/medicines');

      const isInventoryPage =
        currentPath.includes('pharmacy-inventory') ||
        currentPath.endsWith('/inventory');

      const isPrescriptionsPage =
        currentPath.includes('pharmacy-prescriptions') ||
        currentPath.endsWith('/prescriptions');

      const isBillingPage =
        currentPath.includes('pharmacy-billing');

      const isPurchasesPage =
        currentPath.includes('pharmacy-purchases') ||
        currentPath.endsWith('/purchases');

      if (isMedicinesOnlyPage) {
        // Fast path for Medicine Management: only medicines & stock/expiry alerts
        await fetchMedicines();
        await Promise.allSettled([
          fetchExpiryAlerts(30, mappedMeds),
          fetchLowStockAlerts(mappedMeds),
        ]);
        return;
      }

      if (isInventoryPage) {
        // Inventory management page: load medicines & suppliers first so purchase mapping has lookups
        await Promise.all([
          fetchMedicines(),
          fetchSuppliers(),
        ]);
        await fetchPurchases();
        await Promise.allSettled([
          fetchExpiryAlerts(30, mappedMeds),
          fetchLowStockAlerts(mappedMeds),
          fetchInventoryOverview(),
        ]);
        return;
      }

      if (isPurchasesPage) {
        // Purchases page: fetch suppliers and medicines first so purchase orders resolve all IDs/names accurately
        await Promise.all([
          fetchSuppliers(),
          fetchMedicines(),
        ]);
        await fetchPurchases();
        return;
      }

      let loadedPats: any[] = [];
      const getPatsCached = async () => {
        if (loadedPats.length > 0) return loadedPats;
        loadedPats = await fetchPatients();
        return loadedPats;
      };

      let loadedDocs: any[] = [];
      const getDocsCached = async () => {
        if (loadedDocs.length > 0) return loadedDocs;
        loadedDocs = await fetchDoctors();
        return loadedDocs;
      };

      let loadedAppts: any[] = [];
      const getApptsCached = async () => {
        if (loadedAppts.length > 0) return loadedAppts;
        loadedAppts = await fetchAppointments();
        return loadedAppts;
      };

      if (isPrescriptionsPage) {
        // Prescriptions page: patients, doctors, appointments, medicines, prescriptions
        const [pats, docs, appts] = await Promise.all([getPatsCached(), getDocsCached(), getApptsCached()]);
        await fetchMedicines();
        await fetchPrescriptions(pats, docs, appts);
        return;
      }

      if (isBillingPage) {
        // Billing page: patients, doctors, appointments, medicines, invoices, prescriptions, sales report
        const [pats, docs, appts] = await Promise.all([getPatsCached(), getDocsCached(), getApptsCached()]);
        await fetchMedicines();
        const [invoicesLoaded] = await Promise.all([
          fetchInvoices(pats),
          fetchPrescriptions(pats, docs, appts),
        ]);
        await fetchSalesReport(undefined, invoicesLoaded);
        return;
      }

      // Default: Dashboard / Reports / Full overview
      const [pats, docs, appts] = await Promise.all([getPatsCached(), getDocsCached(), getApptsCached()]);
      // Fetch medicines first so that mappedMeds is populated for invoices, purchases, prescriptions
      await fetchMedicines();
      const [invoicesLoaded] = await Promise.all([
        fetchInvoices(pats),
        fetchSuppliers(),
        fetchPurchases(),
        fetchPrescriptions(pats, docs, appts),
      ]);

      // Now mappedMeds and mappedSuppliers are loaded, fetch alerts, overview, and sales report
      await Promise.allSettled([
        fetchExpiryAlerts(30, mappedMeds),
        fetchLowStockAlerts(mappedMeds),
        fetchInventoryOverview(),
      ]);
      await fetchSalesReport(undefined, invoicesLoaded);
    } finally {
      setLoading(false);
      loadDataInProgressRef.current = false;
      if (pendingForceReloadRef.current) {
        pendingForceReloadRef.current = false;
        void loadAllData({ force: true });
      }
    }
  };

  useEffect(() => {
    const pathname = location.pathname.toLowerCase();
    const isPharmacyPage =
      !pathname.includes('reception') &&
      !pathname.endsWith('/billing') &&
      (
        currentUser?.role === 'pharmacy' ||
        pathname.includes('/pharmacy') ||
        pathname.includes('pharmacy-') ||
        pathname.includes('prescription-management') ||
        pathname.endsWith('/medicines') ||
        pathname.endsWith('/pharmacy-inventory') ||
        pathname.endsWith('/pharmacy-billing') ||
        pathname.endsWith('/pharmacy-prescriptions')
      );
    if (currentUser && isPharmacyPage) {
      loadAllData();
    }
  }, [currentUser?.role, currentUser?.id, location.pathname]);

  useEffect(() => {
    let wasOffline = isBrowserOffline();
    const unsubNet = subscribeNetworkStatus((status) => {
      if (status === 'offline') {
        wasOffline = true;
      } else if (status === 'online' && wasOffline) {
        wasOffline = false;
        const pathname = location.pathname.toLowerCase();
        if (pathname.includes('/pharmacy') || pathname.includes('pharmacy-')) {
          void loadAllData({ force: true });
        }
      }
    });
    const unsubSync = subscribeOfflineSyncResult((event) => {
      if (event.entity === 'pharmacy_invoices') {
        void loadAllData({ force: true });
      }
    });
    return () => {
      unsubNet();
      unsubSync();
    };
  }, [location.pathname]);

  // Medicine CRUD
  const addMedicine = async (med: Omit<Medicine, 'status'>) => {
    const status = getMedicineStatus(med.quantity, med.expiryDate, med.reorderLevel);
    const newMed: Medicine = {
      ...med,
      id: med.id && med.id !== 'undefined' ? med.id : `MED-${Date.now()}`,
      status,
      isActive: true,
    };

    // Optimistically update state immediately so UI and counts respond instantly
    setMedicines((prev) => [newMed, ...prev.filter((m) => m.id !== newMed.id)]);
    setTotalMedicinesCount((prev) => prev + 1);
    addAddedItem('pharmacy_added_medicines', newMed);

    clearApiCache('/pharmacy/medicines');
    clearApiCache('/inventory/items');

    try {
      const payload = mapFrontendMedicineToPayload(med);
      console.log('POST /api/v1/pharmacy/medicines payload:', payload);
      const res = await createPharmacyMedicineApi(payload);
      console.log('POST /api/v1/pharmacy/medicines response:', res);

      const resAny: any = res;
      if (resAny) {
        const newMedData = (resAny.data?.data ?? resAny.data ?? resAny) as any;
        if (newMedData && (newMedData.name || newMedData.medicine_name || newMedData.id !== undefined)) {
          const mappedNewMed = mapBackendMedicine(newMedData);
          if (mappedNewMed.name) {
            const createdMed: Medicine = {
              ...newMed,
              ...mappedNewMed,
              id: mappedNewMed.id && mappedNewMed.id !== 'undefined' ? mappedNewMed.id : newMed.id,
            };
            addAddedItem('pharmacy_added_medicines', createdMed);
            setMedicines((prev) => [createdMed, ...prev.filter((m) => m.id !== createdMed.id && m.id !== newMed.id)]);
          }
        }
      }

      if (med.quantity > 0) {
        const movement: InventoryMovement = {
          id: `MOV-${Date.now()}`,
          medicineId: newMed.id,
          medicineName: newMed.name,
          type: 'Stock In',
          quantity: med.quantity,
          date: new Date().toISOString().split('T')[0],
          reference: 'Initial Inventory Setup',
        };
        setStockMovements((prev) => [movement, ...prev]);
      }
    } catch (err: any) {
      console.warn('API add medicine notice, keeping optimistic medicine locally:', err);
    } finally {
      setTimeout(() => {
        fetchLowStockAlerts().catch(() => {});
      }, 50);
    }
  };

  const addBulkMedicines = async (medList: Array<Omit<Medicine, 'status'>>) => {
    if (!medList || medList.length === 0) return;

    const createdList: Medicine[] = [];
    for (let i = 0; i < medList.length; i++) {
      const med = medList[i];
      const status = getMedicineStatus(med.quantity, med.expiryDate, med.reorderLevel);
      const newMed: Medicine = {
        ...med,
        id: med.id && med.id !== 'undefined' ? med.id : `MED-${Date.now()}-${i}-${Math.floor(1000 + Math.random() * 9000)}`,
        status,
        isActive: true,
      };
      createdList.push(newMed);
      addAddedItem('pharmacy_added_medicines', newMed);
    }

    // Immediately update local state so table updates instantly
    setMedicines((prev) => {
      const next = [...prev];
      for (const item of createdList) {
        const existingIdx = next.findIndex(
          (m) =>
            m.id === item.id ||
            (m.name && item.name && m.name.toLowerCase().trim() === item.name.toLowerCase().trim())
        );
        if (existingIdx >= 0) {
          next[existingIdx] = { ...next[existingIdx], ...item };
        } else {
          next.unshift(item);
        }
      }
      return next;
    });

    setLoading(true);
    try {
      await Promise.allSettled(
        createdList.map(async (med) => {
          const payload = mapFrontendMedicineToPayload(med);
          return createPharmacyMedicineApi(payload);
        })
      );

      try {
        clearApiCache("/pharmacy/medicines");
        clearApiCache("/inventory/items");
        const rawItems = await fetchAllPaginatedItems(listPharmacyMedicinesApi, { size: 1000, limit: 1000 });
        if (Array.isArray(rawItems) && rawItems.length > 0) {
          const freshMeds = rawItems.map(mapBackendMedicine);
          const finalMeds = applyMedicineOverrides(freshMeds);
          setMedicines(finalMeds);
        }
      } catch (refetchErr) {
        console.warn('API refetch medicines after bulk create notice:', refetchErr);
      }
    } catch (err: any) {
      console.warn('API bulk add medicines notice:', err);
    } finally {
      setLoading(false);
    }
  };

  function parseBackendMedicineIntId(id?: string | number, dbId?: number): number | undefined {
    if (typeof dbId === 'number' && !isNaN(dbId) && dbId > 0 && dbId < 100000000) {
      return dbId;
    }
    if (id === undefined || id === null) return undefined;
    const idStr = String(id).trim();
    if (!idStr) return undefined;

    let digitsStr = '';
    if (/^\d+$/.test(idStr)) {
      digitsStr = idStr;
    } else {
      const cleaned = idStr.replace(/^MED-?/i, '');
      if (/^\d+$/.test(cleaned)) {
        digitsStr = cleaned;
      }
    }

    if (digitsStr) {
      const num = Number(digitsStr);
      if (!isNaN(num) && num > 0 && num < 100000000) {
        return num;
      }
    }
    return undefined;
  }

  const updateMedicine = async (updatedMed: Medicine, skipApiCall = false) => {
    let realIntId = parseBackendMedicineIntId(updatedMed.id, updatedMed.dbId);

    // If ID is undefined or looks like a local timestamp/string, search server-loaded medicines by ID, name or barcode
    if (!realIntId) {
      const match = medicines.find(
        (m) =>
          m.id === updatedMed.id ||
          (m.name && updatedMed.name && m.name.toLowerCase().trim() === updatedMed.name.toLowerCase().trim()) ||
          (updatedMed.barcode && m.barcode && m.barcode === updatedMed.barcode)
      );
      if (match) {
        realIntId = match.dbId || parseBackendMedicineIntId(match.id);
      }
    }

    // Secondary fallback: extract any embedded numeric ID (e.g. "MED-1" -> 1)
    if (!realIntId && updatedMed.id) {
      const extractedNum = Number(String(updatedMed.id).replace(/\D/g, ''));
      if (!isNaN(extractedNum) && extractedNum > 0 && extractedNum < 100000000) {
        realIntId = extractedNum;
      }
    }

    const status = getMedicineStatus(updatedMed.quantity, updatedMed.expiryDate, updatedMed.reorderLevel);
    let targetApiId: string | number = updatedMed.dbId || updatedMed.id;
    const parsedId = parseBackendMedicineIntId(updatedMed.id, updatedMed.dbId);
    if (parsedId) {
      targetApiId = parsedId;
    }

    const updatedObj = { ...updatedMed, dbId: typeof targetApiId === 'number' ? targetApiId : updatedMed.dbId, status };

    if (skipApiCall) {
      setStorageOverride('pharmacy_updated_medicines', updatedObj);
      setMedicines((prev) =>
        prev.map((m) => (m.id === updatedMed.id || m.id === String(targetApiId) ? { ...m, ...updatedObj } : m))
      );
      return;
    }

    setLoading(true);
    try {
      const payload = mapFrontendMedicineToPayload(updatedMed, true);
      console.log(`Executing PUT /api/v1/pharmacy/medicines/${targetApiId} payload:`, payload);

      const res = await updatePharmacyMedicineApi(targetApiId, payload);
      const resAny: any = res;
      const newMedData = (resAny?.data?.data ?? resAny?.data ?? resAny) as any;

      if (newMedData && typeof newMedData === 'object' && (newMedData.name || newMedData.medicine_name || newMedData.id !== undefined)) {
        const mappedNewMed = mapBackendMedicine(newMedData);
        const finalUpdatedObj = { ...mappedNewMed, ...updatedMed, status };
        setStorageOverride('pharmacy_updated_medicines', finalUpdatedObj);
        setMedicines((prev) =>
          prev.map((m) => (m.id === updatedMed.id || m.id === String(targetApiId) ? { ...m, ...finalUpdatedObj } : m))
        );
      } else {
        setStorageOverride('pharmacy_updated_medicines', updatedObj);
        setMedicines((prev) =>
          prev.map((m) => (m.id === updatedMed.id || m.id === String(targetApiId) ? { ...m, ...updatedObj } : m))
        );
      }
    } catch (err: any) {
      console.warn('API PUT update medicine notice, applying local fallback:', err);
      setStorageOverride('pharmacy_updated_medicines', updatedObj);
      setMedicines((prev) =>
        prev.map((m) => (m.id === updatedMed.id || m.id === String(targetApiId) ? { ...m, ...updatedObj } : m))
      );
    } finally {
      setLoading(false);
      clearApiCache('/pharmacy/medicines');
      clearApiCache('/inventory/items');
      setTimeout(() => {
        fetchLowStockAlerts().catch(() => {});
      }, 50);
    }
  };

  const deleteMedicine = async (id: string) => {
    const targetMed = medicines.find((m) => m.id === id || (m.dbId && String(m.dbId) === id));
    let targetId: string | number = id;
    const numId = parseBackendMedicineIntId(id, targetMed?.dbId) ?? (targetMed ? parseBackendMedicineIntId(targetMed.id, targetMed.dbId) : undefined);
    if (numId) {
      targetId = numId;
    }

    removeStorageOverride('pharmacy_updated_medicines', id);
    removeStorageOverride('pharmacy_updated_medicines', String(targetId));
    removeAddedItem('pharmacy_added_medicines', id);
    removeAddedItem('pharmacy_added_medicines', String(targetId));
    addDeletedId('pharmacy_deleted_medicines', id);
    addDeletedId('pharmacy_deleted_medicines', String(targetId));

    setMedicines((prev) =>
      prev.filter(
        (m) =>
          m.id !== id &&
          m.id !== String(targetId) &&
          (!m.dbId || m.dbId !== Number(targetId))
      )
    );

    setLoading(true);
    try {
      clearApiCache("/pharmacy/medicines");
      clearApiCache("/inventory/items");
      console.log(`Executing DELETE API for medicine ID: ${targetId}`);
      await deletePharmacyMedicineApi(targetId);
    } catch (err: any) {
      console.warn('API delete notice, applying local state deletion fallback:', err);
    } finally {
      setLoading(false);
    }
  };

  // Stock Adjustments (for local state & backend API)
  const addStockMovement = async (medId: string, type: 'Stock In' | 'Stock Out', quantity: number, reference: string) => {
    const med = medicines.find((m) => m.id === medId || String(m.dbId) === medId || m.name.toLowerCase() === medId.toLowerCase());
    if (!med) return;

    const newQty = type === 'Stock In' ? med.quantity + quantity : Math.max(0, med.quantity - quantity);
    const status = getMedicineStatus(newQty, med.expiryDate, med.reorderLevel);

    const updatedMed: Medicine = {
      ...med,
      quantity: newQty,
      status,
    };

    setStorageOverride('pharmacy_updated_medicines', updatedMed);
    if (med.dbId) {
      setStorageOverride('pharmacy_updated_medicines', { ...updatedMed, id: String(med.dbId) });
    }

    setMedicines((prev) =>
      prev.map((m) => (m.id === med.id || (med.dbId && m.dbId === med.dbId) ? updatedMed : m))
    );

    const movement: InventoryMovement = {
      id: `MOV-${Date.now()}`,
      medicineId: med.id,
      medicineName: med.name,
      type,
      quantity,
      date: new Date().toISOString().split('T')[0],
      reference,
    };
    setStockMovements((prev) => [movement, ...prev]);

    // Live API execution for medicine stock quantity update
    const realIntId = med.dbId ?? (Number(String(med.id).replace(/\D/g, '')) || 1);
    if (hasApiAccessToken() && !isApiOffline && realIntId > 0) {
      try {
        const updatePayload = mapFrontendMedicineToPayload(updatedMed, true);
        delete updatePayload.expiry_date;
        await updatePharmacyMedicineApi(realIntId, updatePayload);
        clearApiCache('/pharmacy/medicines');
        clearApiCache('/pharmacy/inventory/overview');
      } catch (err) {
        console.warn('Backend API update medicine stock failed, saved locally:', err);
      }
    }

    // Live API execution for stock transaction (exact StockTransactionCreate fields)
    const txDirType = type === 'Stock In' ? 'INWARD' : 'OUTWARD';
    const payload = {
      item_id: realIntId > 0 ? realIntId : 1,
      warehouse_id: Number((med as any).warehouse_id ?? (med as any).warehouseId ?? 1) || 1,
      batch_id: null,
      transaction_type: txDirType,
      type: txDirType,
      quantity: Number(quantity),
      unit_cost: Number((med as any).pricePerUnit || (med as any).unitPrice || (med as any).price || (med as any).unit_cost || 10.0),
      reference_type: 'ADJUSTMENT',
      reference_id: null,
      notes: reference || `Pharmacy ${type} Adjustment`,
      target_warehouse_id: null,
    };

    createStockTransactionApi(payload).catch((err) => {
      console.warn('Backend stock transaction creation attempted:', err?.message || err);
    });
  };

  const refreshInvoicesAndCatalogAfterMutation = async () => {
    clearApiCache('/pharmacy/invoices');
    clearApiCache('/pharmacy/medicines');
    clearApiCache('/pharmacy/reports');
    clearApiCache('/pharmacy/sales-reports');
    clearApiCache('/pharmacy/sales-report');
    clearApiCache('/reports/pharmacy/sales');
    clearApiCache('/pharmacy/reports/sales');
    clearApiCache('/prescriptions');
    clearApiCache('/pharmacy/prescriptions');
    clearApiCache('/inventory');

    if (loadDataInProgressRef.current) {
      pendingForceReloadRef.current = true;
      try {
        const rawItems = await fetchAllPaginatedItems((params: any) => listInvoicesApi(params));
        if (rawItems.length > 0) {
          const mappedInvoices = applyInvoiceOverrides(
            rawItems.map((inv) => mapBackendInvoice(inv, medicines, patients))
          );
          setInvoices(mappedInvoices);
        }
      } catch (directErr) {
        console.warn('Direct invoice refetch while loadAllData in progress failed:', directErr);
      }
      return;
    }

    try {
      await loadAllData({ force: true });
    } catch (refetchErr) {
      console.warn('Refetch after invoice mutation failed:', refetchErr);
    }
  };

  // Billing & Payments
  const addInvoice = async (
    invoice: Omit<Invoice, 'id' | 'date'>,
    items: { medicineId: string; medicineName?: string; quantity: number; unitPrice?: number; batchNumber?: string | null }[],
    prescriptionId?: string,
    prescriptionDbId?: number | null
  ): Promise<Invoice | void> => {
    const paymentStatusVal = invoice.paymentStatus || 'Paid';

    if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
      const newInvoiceId = `INV-${5600 + invoices.length + 1}`;
      const today = new Date().toISOString().split('T')[0];

      items.forEach((item) => {
        const med = medicines.find((m) => m.id === item.medicineId);
        if (med) {
          addStockMovement(item.medicineId, 'Stock Out', item.quantity, `Sale - ${newInvoiceId}`);
        }
      });

      const newInvoice: Invoice = {
        ...invoice,
        id: newInvoiceId,
        date: today,
        paymentStatus: paymentStatusVal,
      };

      setInvoices((prev) => [newInvoice, ...prev]);
      return newInvoice;
    }

    const { payload, errors } = buildCreatePharmacyInvoicePayload({
      patientId: invoice.patientId,
      patientName: invoice.patientName,
      prescriptionId: prescriptionId ?? invoice.prescriptionId,
      prescriptionDbId: prescriptionDbId ?? invoice.prescriptionDbId,
      paymentMethod: invoice.paymentMethod,
      paymentStatus: paymentStatusVal,
      discount: invoice.discount,
      discountPercent: (invoice as any).discountPercent ?? (invoice as any).discount_percentage ?? (invoice as any).discountPercentage,
      taxPercent: (invoice as any).taxPercent ?? (invoice as any).tax_percentage ?? (invoice as any).taxPercentage,
      taxAmount: invoice.taxAmount,
      items,
      patients,
      prescriptions,
      medicines,
      fallbackSubtotal: invoice.subtotal,
    });

    if (errors.length > 0) {
      throw new Error(errors[0]);
    }

    const queueOfflineInvoiceCreate = async (): Promise<Invoice> => {
      const localId = createTempPharmacyInvoiceId();
      const today = new Date().toISOString().split('T')[0];
      const optimisticRaw = {
        ...payload,
        id: localId,
        _localId: localId,
        invoice_number: localId,
        created_at: new Date().toISOString(),
      };
      await saveOfflinePharmacyInvoices([optimisticRaw]);
      await enqueueOfflineMutation({
        entity: 'pharmacy_invoices',
        action: 'create',
        apiKind: 'createPharmacyInvoice',
        localId,
        payload: payload as unknown as Record<string, unknown>,
      });
      const optimisticInvoice: Invoice = {
        ...invoice,
        id: localId,
        invoiceNumber: localId,
        date: today,
        paymentStatus: paymentStatusVal,
        _offlineSyncStatus: 'pending',
      };
      setInvoices((prev) => [optimisticInvoice, ...prev]);
      return optimisticInvoice;
    };

    if (shouldUseOfflinePharmacy()) {
      return await queueOfflineInvoiceCreate();
    }

    setLoading(true);
    try {
      const res: any = await createInvoiceApi(payload);
      setIsApiOffline(false);

      const newInvoiceData = res?.data?.data ?? res?.data ?? res;
      let mappedNewInvoice: Invoice | undefined;
      if (newInvoiceData && typeof newInvoiceData === 'object' && (newInvoiceData.id || newInvoiceData.invoice_number)) {
        mappedNewInvoice = mapBackendInvoice(newInvoiceData, medicines, patients);
        setInvoices((prev) => [mappedNewInvoice!, ...prev.filter((i) => i.id !== mappedNewInvoice!.id)]);
        await saveOfflinePharmacyInvoices([newInvoiceData as Record<string, unknown>]).catch(() => undefined);
      }

      await refreshInvoicesAndCatalogAfterMutation();
      return mappedNewInvoice;
    } catch (err) {
      if ((isBrowserOffline() || isNetworkFailureError(err)) && isOfflineScopeAuthenticated()) {
        return await queueOfflineInvoiceCreate();
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const updateInvoice = async (id: string, updatedFields: Partial<Invoice>, items?: InvoiceItem[]) => {
    const invObj = invoices.find((inv) => inv.id === id);
    const itemsSource = items && items.length > 0 ? items : (invObj?.items || []);

    const targetPatientName = updatedFields.patientName || invObj?.patientName || '';
    const { payload, errors } = buildUpdatePharmacyInvoicePayload({
      patientId: updatedFields.patientId ?? invObj?.patientId,
      patientName: targetPatientName,
      prescriptionId: updatedFields.prescriptionId ?? invObj?.prescriptionId,
      prescriptionDbId: updatedFields.prescriptionDbId ?? invObj?.prescriptionDbId,
      paymentMethod: updatedFields.paymentMethod || invObj?.paymentMethod || 'Cash',
      paymentStatus: updatedFields.paymentStatus || invObj?.paymentStatus || 'Paid',
      discount: updatedFields.discount !== undefined ? updatedFields.discount : invObj?.discount,
      discountPercent: updatedFields.discountPercent !== undefined ? updatedFields.discountPercent : invObj?.discountPercent,
      taxPercent: updatedFields.taxPercent !== undefined ? updatedFields.taxPercent : invObj?.taxPercent,
      taxAmount: updatedFields.taxAmount !== undefined ? updatedFields.taxAmount : invObj?.taxAmount,
      items: itemsSource,
      patients,
      prescriptions,
      medicines,
    });

    if (errors.length > 0) {
      throw new Error(errors[0]);
    }

    const subtotalVal = itemsSource.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 1), 0);
    const computedTotalVal = Number(
      updatedFields.totalAmount !== undefined && updatedFields.totalAmount !== null
        ? updatedFields.totalAmount
        : Math.max(0, subtotalVal + payload.tax_amount - payload.discount_amount)
    );

    const paymentMethodVal = payload.payment_mode || 'Cash';
    const paymentStatusVal: Invoice['paymentStatus'] =
      payload.payment_status === 'paid'
        ? 'Paid'
        : payload.payment_status === 'cancelled'
          ? 'Cancelled'
          : 'Pending';

    const todayStr = new Date().toISOString().split('T')[0];
    const medicinesStr = itemsSource.map((i) => `${i.medicineName} (${i.quantity})`).join(', ');

    const updatedInv: Invoice = {
      ...invObj,
      ...updatedFields,
      id,
      patientName: targetPatientName || invObj?.patientName || 'Walk-in Patient',
      date: invObj?.date || todayStr,
      totalAmount: computedTotalVal,
      paidAmount: computedTotalVal,
      discount: payload.discount_amount,
      discountPercent: payload.discount_percentage,
      taxPercent: payload.tax_percentage,
      taxAmount: payload.tax_amount,
      gstAmount: payload.tax_amount,
      paymentStatus: paymentStatusVal,
      paymentMethod: paymentMethodVal,
      medicines: medicinesStr,
      items: itemsSource,
    };

    // Update state immediately
    setInvoices((prev) => prev.map((inv) => (inv.id === id ? updatedInv : inv)));

    // Determine backend target ID (only real auto-increment database IDs <= MAX_DB_ID)
    let targetApiId: number | undefined = resolvePositiveDbId(invObj?.dbId) ?? undefined;
    if (!targetApiId) {
      const matchDb = invoices.find(
        (inv) =>
          (inv.id === id || String(inv.dbId) === String(id) || inv.invoiceNumber === id) &&
          resolvePositiveDbId(inv.dbId) !== null
      );
      if (matchDb) targetApiId = resolvePositiveDbId(matchDb.dbId) ?? undefined;
    }
    if (!targetApiId) {
      const invMatch = String(id).match(/^(?:PHR|INV)-(\d+)$/i);
      if (invMatch) {
        targetApiId = resolvePositiveDbId(invMatch[1]) ?? undefined;
      }
    }
    if (!targetApiId) {
      targetApiId = resolvePositiveDbId(id) ?? undefined;
    }

    if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
      setStorageOverride('pharmacy_updated_invoices', updatedInv);
      return;
    }

    const queueOfflineInvoiceUpdate = async () => {
      const localKey = String(targetApiId || id);
      const rawUpdated = {
        ...payload,
        id: isTempPharmacyInvoiceId(id) ? id : (targetApiId || id),
        _localId: isTempPharmacyInvoiceId(id) ? id : undefined,
        invoice_number: invObj?.invoiceNumber || id,
      };
      await saveOfflinePharmacyInvoices([rawUpdated as Record<string, unknown>]);
      await enqueueOfflineMutation({
        entity: 'pharmacy_invoices',
        action: 'update',
        apiKind: 'updatePharmacyInvoice',
        localId: localKey,
        payload: payload as unknown as Record<string, unknown>,
      });
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === id ? { ...updatedInv, _offlineSyncStatus: 'pending' } : inv))
      );
    };

    if (shouldUseOfflinePharmacy() || isTempPharmacyInvoiceId(id)) {
      await queueOfflineInvoiceUpdate();
      return;
    }

    setLoading(true);
    try {
      let res: any = null;
      if (targetApiId) {
        try {
          res = await updateInvoiceApi(targetApiId, payload);
        } catch (putErr: any) {
          if (putErr?.status === 404 || putErr?.response?.status === 404) {
            res = await createInvoiceApi(payload);
          } else {
            throw putErr;
          }
        }
      } else {
        res = await createInvoiceApi(payload);
      }

      setIsApiOffline(false);

      if (res && (res.data || res.id || res.success)) {
        const newInvoiceData = res.data?.data ?? res.data ?? res;
        if (newInvoiceData && typeof newInvoiceData === 'object') {
          await saveOfflinePharmacyInvoices([newInvoiceData as Record<string, unknown>]).catch(() => undefined);
          const mappedBackend = mapBackendInvoice(newInvoiceData, medicines, patients);
          const finalMerged: Invoice = { ...updatedInv, ...mappedBackend, id: mappedBackend.id || id, dbId: mappedBackend.dbId || targetApiId };
          setInvoices((prev) => prev.map((inv) => (inv.id === id ? finalMerged : inv)));
        }
      }

      await refreshInvoicesAndCatalogAfterMutation();
    } catch (err: any) {
      if ((isBrowserOffline() || isNetworkFailureError(err)) && isOfflineScopeAuthenticated()) {
        await queueOfflineInvoiceUpdate();
        return;
      }
      console.warn('API update invoice failed:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const deleteInvoice = async (id: string) => {
    const invObj = invoices.find((inv) => inv.id === id);
    const dbId = invObj?.dbId || (id.includes('INV-') ? Number(id.replace(/\D/g, '')) - 5600 : Number(id.replace(/\D/g, '')));
    const targetKey = isTempPharmacyInvoiceId(id) ? id : String(dbId && !isNaN(dbId) && dbId > 0 ? dbId : id);

    setInvoices((prev) => prev.filter((inv) => inv.id !== id));

    const queueOfflineInvoiceDelete = async () => {
      await deleteOfflinePharmacyInvoice(id);
      if (targetKey !== id) {
        await deleteOfflinePharmacyInvoice(targetKey);
      }
      await enqueueOfflineMutation({
        entity: 'pharmacy_invoices',
        action: 'delete',
        apiKind: 'deletePharmacyInvoice',
        localId: targetKey,
      });
    };

    if (!hasApiAccessToken() && !isOfflineScopeAuthenticated()) {
      addDeletedId('pharmacy_deleted_invoices', id);
      removeStorageOverride('pharmacy_updated_invoices', id);
      removeAddedItem('pharmacy_added_invoices', id);
      return;
    }

    if (shouldUseOfflinePharmacy() || isTempPharmacyInvoiceId(id)) {
      await queueOfflineInvoiceDelete();
      return;
    }

    if (!dbId || isNaN(dbId) || dbId <= 0) {
      await queueOfflineInvoiceDelete();
      return;
    }

    setLoading(true);
    try {
      await deleteInvoiceApi(dbId);
      await deleteOfflinePharmacyInvoice(id);
      await deleteOfflinePharmacyInvoice(dbId);
    } catch (err: any) {
      if ((isBrowserOffline() || isNetworkFailureError(err)) && isOfflineScopeAuthenticated()) {
        await queueOfflineInvoiceDelete();
        return;
      }
      console.warn('API delete invoice failed:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const getInvoice = async (id: string | number): Promise<any> => {
    const rawId = String(id);
    const cached = invoices.find((inv) => inv.id === rawId || String(inv.dbId) === rawId);
    if (shouldUseOfflinePharmacy() || isTempPharmacyInvoiceId(rawId)) {
      return cached || null;
    }
    const numericId = Number(rawId.replace(/\D/g, ''));
    const queryId = numericId > 0 ? numericId : id;
    try {
      const res = await getInvoiceByIdApi(queryId);
      if (res?.success && res?.data) {
        return res.data;
      }
    } catch (err) {
      console.warn(`Failed to fetch pharmacy invoice #${id} via API:`, err);
    }
    return cached || null;
  };

  const fetchInvoiceById = async (id: string | number): Promise<Invoice | null> => {
    const data = await getInvoice(id);
    if (!data) return null;
    if (data.patientName || data.id) {
      if (typeof data.medicines === 'string' && data.totalAmount !== undefined) {
        return data as Invoice;
      }
      return mapBackendInvoice(data, medicines, patients);
    }
    return null;
  };

  // Prescription Management
  const completePrescription = async (id: string, dispensePayload?: any): Promise<any> => {
    setPrescriptions((prev) =>
      prev.map((p) => (p.id === id || String(p.dbId) === String(id) ? { ...p, status: 'Completed' } : p))
    );

    const presObj = prescriptions.find((p) => p.id === id || String(p.dbId) === String(id));
    let numId = presObj?.dbId;
    if (!numId) {
      const match = String(id).match(/\d+/);
      if (match) numId = Number(match[0]);
    }

    if (hasApiAccessToken() && !isApiOffline && numId && numId > 0) {
      try {
        console.log(`Executing POST /api/v1/pharmacy/prescriptions/${numId}/dispense payload:`, dispensePayload);
        const payload = dispensePayload || {
          payment_mode: 'Cash',
          payment_status: 'paid',
          discount_amount: 0,
          discount_percentage: 0,
          tax_percentage: 0,
          notes: `Dispensed prescription #${numId}`,
        };
        const res = await dispensePrescriptionApi(numId, payload);
        clearApiCache('/pharmacy/prescriptions');
        const resData = (res as any)?.data?.data ?? (res as any)?.data ?? res;
        if (resData && typeof resData === 'object') {
          const mapped = mapBackendPrescription(resData, medicines, patients, doctors);
          setPrescriptions((prev) =>
            prev.map((p) =>
              p.id === id || String(p.dbId) === String(numId) || (mapped?.id && p.id === mapped.id)
                ? { ...p, ...mapped, status: 'Completed' }
                : p
            )
          );
          return resData;
        }
        return res;
      } catch (err) {
        console.warn(`API dispense prescription failed for ID ${numId}:`, err);
      }
    }
    return presObj ? { ...presObj, status: 'Completed' } : null;
  };

  const getPrescription = async (id: string | number): Promise<any> => {
    const presObj = prescriptions.find((p) => p.id === String(id) || String(p.dbId) === String(id));

    if (!hasApiAccessToken() || isApiOffline) {
      return presObj || null;
    }

    const extractedNum = String(id).replace(/\D/g, '');
    const targetId = presObj?.dbId || (extractedNum ? Number(extractedNum) : (typeof id === 'number' ? id : 1));

    setLoading(true);
    try {
      console.log(`Executing GET /api/v1/pharmacy/prescriptions/${targetId}`);
      const res = await getPrescriptionApi(targetId);
      const data = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      if (data) {
        const mapped = mapBackendPrescription(data, medicines, patients, doctors);
        return mapped;
      }
      return presObj || null;
    } catch (err: any) {
      const statusCode = err?.status ?? err?.response?.status;
      if (statusCode === 401) {
        console.warn('API get prescription returned 401 Unauthorized, using cached local prescription:', err);
      } else {
        console.warn('API get prescription failed, falling back to local state:', err);
      }
      const cached = prescriptions.find((p) => p.id === String(id));
      return cached || null;
    } finally {
      setLoading(false);
    }
  };

  // Supplier CRUD
  const addSupplier = async (supplier: Supplier) => {
    if (!hasApiAccessToken()) {
      addAddedItem('pharmacy_added_suppliers', supplier);
      setSuppliers((prev) => [supplier, ...prev.filter((s) => s.id !== supplier.id)]);
      return;
    }

    setLoading(true);
    try {
      const payload = mapFrontendSupplierToPayload(supplier, false);
      const res = await createPharmacySupplierApi(payload);
      clearApiCache('/pharmacy/suppliers');
      const newSupplierData = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      if (!newSupplierData || newSupplierData.id === undefined || newSupplierData.id === null) {
        throw new Error('Server did not return the created supplier record.');
      }
      const mappedNewSupplier = mapBackendSupplier(newSupplierData);
      setSuppliers((prev) => [
        mappedNewSupplier,
        ...prev.filter((s) => s.id !== mappedNewSupplier.id && s.id !== supplier.id),
      ]);
      setIsApiOffline(false);
    } finally {
      setLoading(false);
    }
  };

  const updateSupplier = async (updatedSupplier: Supplier) => {
    const isTempId = String(updatedSupplier.id).startsWith('SUP-') || isNaN(Number(updatedSupplier.id));
    if (!hasApiAccessToken()) {
      setSuppliers((prev) => prev.map((s) => (s.id === updatedSupplier.id ? updatedSupplier : s)));
      return;
    }
    if (isTempId) {
      throw new Error('Cannot update a local supplier without a valid backend ID.');
    }

    setLoading(true);
    try {
      const payload = mapFrontendSupplierToPayload(updatedSupplier, true);
      const res = await updatePharmacySupplierApi(updatedSupplier.id, payload);
      clearApiCache('/pharmacy/suppliers');
      const newSupplierData = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      const mappedNewSupplier = newSupplierData?.id !== undefined
        ? mapBackendSupplier(newSupplierData)
        : updatedSupplier;
      setSuppliers((prev) => prev.map((s) => (s.id === updatedSupplier.id ? mappedNewSupplier : s)));
      setIsApiOffline(false);
    } finally {
      setLoading(false);
    }
  };

  const deleteSupplier = async (id: string) => {
    const isTempId = String(id).startsWith('SUP-') || isNaN(Number(id));
    if (!hasApiAccessToken() || isTempId) {
      removeStorageOverride('pharmacy_updated_suppliers', id);
      removeAddedItem('pharmacy_added_suppliers', id);
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      if (isTempId) addDeletedId('pharmacy_deleted_suppliers', id);
      return;
    }

    setLoading(true);
    try {
      await deletePharmacySupplierApi(id);
      clearApiCache('/pharmacy/suppliers');
      removeStorageOverride('pharmacy_updated_suppliers', id);
      removeAddedItem('pharmacy_added_suppliers', id);
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      setIsApiOffline(false);
    } finally {
      setLoading(false);
    }
  };

  // Purchase Management
  const createPurchaseOrder = async (
    supplierName: string,
    items: { medicineId: string; quantity: number; price: number; expiryDate?: string }[],
    orderStatus: string = 'Pending',
    notes: string = ''
  ) => {
    if (!hasApiAccessToken() || isApiOffline) {
      const orderId = `PO-${2200 + purchases.length + 1}`;
      const today = new Date().toISOString().split('T')[0];
      const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

      const medNames = items
        .map((item) => {
          const med = medicines.find((m) => m.id === item.medicineId);
          return `${med?.name ?? 'Unknown'} (${item.quantity})`;
        })
        .join(', ');

      const expiryDatesStr = items.map((it) => it.expiryDate || '2027-12-31').join(', ');
      const newOrder: PurchaseOrder = {
        id: orderId,
        supplier: supplierName,
        medicineCount: items.length,
        totalAmount: total,
        orderDate: today,
        deliveryStatus: (orderStatus as PurchaseStatus) || 'Pending',
        medicines: medNames,
        expiryDate: expiryDatesStr,
      };

      const savedOrderDetails = JSON.stringify(items);
      localStorage.setItem(`purchase_details_${orderId}`, savedOrderDetails);

      setPurchases((prev) => [newOrder, ...prev]);

      setSuppliers((prev) =>
        prev.map((s) => (s.name === supplierName ? { ...s, totalOrders: s.totalOrders + 1 } : s))
      );
      return;
    }

    setLoading(true);
    try {
      const extractSupplierNum = (idVal: any) => {
        const num = Number(idVal);
        if (!isNaN(num) && num > 0) return num;
        const digits = Number(String(idVal || '').replace(/\D/g, ''));
        return (!isNaN(digits) && digits > 0) ? digits : NaN;
      };

      const supplierObj = suppliers.find(s => s.name === supplierName || s.id === supplierName);
      let supplierId = supplierObj ? extractSupplierNum(supplierObj.id) : NaN;

      if (isNaN(supplierId) || supplierId <= 0) {
        const dbSupplier = suppliers.find(
          s => s.name.toLowerCase() === supplierName.toLowerCase() && !isNaN(extractSupplierNum(s.id))
        );
        if (dbSupplier) {
          supplierId = extractSupplierNum(dbSupplier.id);
        } else {
          const firstValid = suppliers.map(s => extractSupplierNum(s.id)).find(n => !isNaN(n) && n > 0);
          supplierId = firstValid || 1;
        }
      }

      const liveMeds = medicines.filter(m => m && !isNaN(Number(m.id)) && Number(m.id) > 0);

      const payload = {
        supplier_id: supplierId,
        notes: (notes && notes.trim()) ? notes.trim() : 'Monthly medicine stock refill for pharmacy',
        status: (orderStatus || 'Pending').toLowerCase(),
        items: items.map(it => {
          let med = medicines.find(m => String(m.id) === String(it.medicineId) || String(m.dbId) === String(it.medicineId));
          let medicineId = med?.dbId ?? Number(it.medicineId);

          if (isNaN(medicineId) || medicineId <= 0 || !med) {
            const searchName = med?.name ?? '';
            const dbMed = liveMeds.find(
              m => m.name.toLowerCase() === searchName.toLowerCase()
            );
            if (dbMed) {
              med = dbMed;
              medicineId = dbMed.dbId ?? Number(dbMed.id);
            } else if (liveMeds.length > 0) {
              medicineId = liveMeds[0].dbId ?? Number(liveMeds[0].id);
            } else {
              const extracted = Number(String(it.medicineId).replace(/\D/g, ''));
              medicineId = isNaN(extracted) || extracted <= 0 ? 1 : extracted;
            }
          }

          let expDateStr = it.expiryDate || med?.expiryDate || '2027-12-31';
          if (!/^\d{4}-\d{2}-\d{2}$/.test(expDateStr.trim())) {
            expDateStr = '2027-12-31';
          }

          return {
            medicine_id: medicineId,
            quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
            unit_price: Number(it.price || 0),
            expiry_date: expDateStr.trim()
          };
        })
      };

      const res = await apiCallWithTimeout(createPurchaseApi(payload), 5000);
      clearApiCache('/pharmacy/purchases');
      clearApiCache('/inventory/purchases');
      if (res) {
        const newPurchaseData = (res as any)?.data?.data ?? res.data ?? res;
        const mappedNewPurchase = mapBackendPurchase(newPurchaseData, suppliers, medicines);
        addAddedItem('pharmacy_added_purchases', mappedNewPurchase);
        setPurchases((prev) => [mappedNewPurchase, ...prev.filter(p => p.id !== mappedNewPurchase.id)]);
      }
    } catch (err) {
      console.warn('API create purchase order returned server error, syncing order locally:', err);
      const orderId = `PO-${2200 + purchases.length + 1}`;
      const today = new Date().toISOString().split('T')[0];
      const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

      const medNames = items
        .map((item) => {
          const med = medicines.find((m) => m.id === item.medicineId);
          return `${med?.name ?? 'Unknown'} (${item.quantity})`;
        })
        .join(', ');

      const expiryDatesStr = items.map((it) => it.expiryDate || '').filter(Boolean).join(', ');
      const newOrder: PurchaseOrder = {
        id: orderId,
        supplier: supplierName,
        medicineCount: items.length,
        totalAmount: total,
        orderDate: today,
        deliveryStatus: (orderStatus as PurchaseStatus) || 'Pending',
        medicines: medNames,
        expiryDate: expiryDatesStr,
      };

      addAddedItem('pharmacy_added_purchases', newOrder);
      const savedOrderDetails = JSON.stringify(items);
      localStorage.setItem(`purchase_details_${orderId}`, savedOrderDetails);

      setPurchases((prev) => [newOrder, ...prev.filter(p => p.id !== newOrder.id)]);

      setSuppliers((prev) =>
        prev.map((s) => (s.name === supplierName ? { ...s, totalOrders: s.totalOrders + 1 } : s))
      );
    } finally {
      setLoading(false);
    }
  };

  const resolvePurchaseNumericId = (id: string, existing?: PurchaseOrder): string | null => {
    const dbIdVal = existing?.dbId ?? existing?.data?.id;
    if (dbIdVal != null && !isNaN(Number(dbIdVal)) && Number(dbIdVal) > 0 && Number(dbIdVal) < 100000000) {
      return String(dbIdVal);
    }
    const str = String(id || '').trim();
    if (/^\d+$/.test(str) && Number(str) > 0 && Number(str) < 100000000) {
      return str;
    }
    const shortMatch = str.match(/^(?:PUR|PO)-(\d{1,8})$/i);
    if (shortMatch) {
      return shortMatch[1];
    }
    return null;
  };

  const receivePurchaseOrder = async (id: string) => {
    const rawStr = String(id).trim();
    const order = purchases.find(
      (p) =>
        p.id === rawStr ||
        String(p.dbId) === rawStr ||
        p.purchaseNumber === rawStr
    );
    if (!order) return;

    const updatedOrder: PurchaseOrder = {
      ...order,
      deliveryStatus: 'Delivered',
      status: 'received',
    };

    setPurchases((prev) =>
      prev.map((p) =>
        p.id === order.id ||
          p.id === rawStr ||
          (p.dbId && order.dbId && p.dbId === order.dbId)
          ? updatedOrder
          : p
      )
    );

    if (!hasApiAccessToken() || isApiOffline) {
      setStorageOverride('pharmacy_updated_purchases', updatedOrder);
      const savedDetails = localStorage.getItem(`purchase_details_${rawStr}`) || localStorage.getItem(`purchase_details_${order.id}`);
      if (savedDetails) {
        try {
          const parsedItems = JSON.parse(savedDetails) as { medicineId: string; quantity: number }[];
          parsedItems.forEach((item) => {
            addStockMovement(item.medicineId, 'Stock In', item.quantity, `Receipt - ${order.purchaseNumber || rawStr}`);
          });
        } catch (e) {
          console.error('Failed to parse purchase order details', e);
        }
      }
      return;
    }

    const targetId = resolvePurchaseNumericId(rawStr, order);
    if (targetId) {
      try {
        await receivePurchaseOrderApi(targetId);
        clearApiCache('/pharmacy/purchases');
        clearApiCache('/inventory/purchases');
        clearApiCache('/pharmacy/medicines');
        clearApiCache('/pharmacy/inventory');
      } catch (err) {
        console.warn('Backend API receive purchase order failed, saved locally:', err);
      }
    }
  };

  const getPurchaseOrder = async (id: string) => {
    const rawStr = String(id).trim();
    const existing = purchases.find(
      (p) => p.id === rawStr || p.purchaseNumber === rawStr || String(p.dbId) === rawStr
    );
    const targetId = resolvePurchaseNumericId(rawStr, existing);

    if (hasApiAccessToken() && targetId) {
      try {
        const res = await getPurchaseByIdApi(targetId);
        const data = ((res as any)?.data?.data ?? (res as any)?.data ?? res) as any;
        if (data && typeof data === 'object' && (data.id || data.purchase_number || data.items || data.supplier_name || data.supplier_id)) {
          const mapped = mapBackendPurchase(data, suppliers, medicines);
          return {
            ...mapped,
            status: data.status ? String(data.status).toLowerCase() : mapped.status || mapped.deliveryStatus,
            notes: data.notes ?? '',
            items: mapped.items && mapped.items.length > 0 ? mapped.items : [],
          };
        }
      } catch (err) {
        console.warn('GET purchase order by ID API call failed, using loaded order object:', err);
      }
    }

    if (existing) {
      if (Array.isArray(existing.items) && existing.items.length > 0) {
        return { ...existing };
      }
      if (existing.data) {
        const remapped = mapBackendPurchase(existing.data, suppliers, medicines);
        if (Array.isArray(remapped.items) && remapped.items.length > 0) {
          return { ...remapped };
        }
      }
      const savedDetails = localStorage.getItem(`purchase_details_${existing.id}`);
      const localItems = savedDetails ? JSON.parse(savedDetails) : [];
      return {
        ...existing,
        items: localItems.length > 0 ? localItems.map((it: any) => {
          const med = medicines.find(m => String(m.id) === String(it.medicineId) || String(m.dbId) === String(it.medicineId));
          return {
            medicineId: it.medicineId,
            medicineName: med?.name ?? 'Unknown Medicine',
            quantity: it.quantity,
            price: it.price,
            expiryDate: it.expiryDate || med?.expiryDate || ''
          };
        }) : []
      };
    }

    return null;
  };

  const updatePurchaseOrder = async (
    id: string,
    supplierName: string,
    items: { medicineId: string; quantity: number; price: number; expiryDate?: string }[],
    notes: string = 'Updated purchase order',
    status: string = 'ordered'
  ) => {
    const rawId = String(id).trim();
    const existingOrder = purchases.find((p) => p.id === rawId || p.purchaseNumber === rawId || String(p.dbId) === rawId);
    const resolvedIdStr = resolvePurchaseNumericId(rawId, existingOrder);
    const realIntId = resolvedIdStr ? Number(resolvedIdStr) : undefined;
    const targetApiId = resolvedIdStr ?? '1';

    const mappedDeliveryStatus: PurchaseStatus =
      status === 'received' ? 'Delivered' :
        status === 'canceled' ? 'Canceled' : 'Ordered';

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const mappedLocalItems = items.map((item) => {
      const med = medicines.find((m) => String(m.id) === String(item.medicineId) || String(m.dbId) === String(item.medicineId));
      return {
        medicineId: item.medicineId,
        medicineName: med?.name ?? 'Medicine',
        quantity: item.quantity,
        price: item.price,
        lineTotal: item.price * item.quantity,
        expiryDate: item.expiryDate || '',
      };
    });
    const medNames = mappedLocalItems.map((item) => `${item.medicineName} (${item.quantity})`).join(', ');

    const updatedObj: PurchaseOrder = {
      id: existingOrder?.id || rawId,
      dbId: realIntId,
      purchaseNumber: existingOrder?.purchaseNumber || existingOrder?.id || rawId,
      supplier: supplierName,
      medicineCount: items.length,
      totalAmount: total,
      medicines: medNames,
      orderDate: existingOrder?.orderDate || new Date().toISOString().split('T')[0],
      deliveryStatus: mappedDeliveryStatus,
      status: status,
      notes: notes,
      items: mappedLocalItems,
    };

    if (!hasApiAccessToken() || isApiOffline) {
      setStorageOverride('pharmacy_updated_purchases', updatedObj);
    }
    setPurchases((prev) =>
      prev.map((p) => (p.id === rawId || p.id === updatedObj.id || (realIntId && p.dbId === realIntId) ? { ...p, ...updatedObj } : p))
    );
    const savedOrderDetails = JSON.stringify(items);
    localStorage.setItem(`purchase_details_${updatedObj.id}`, savedOrderDetails);

    if (!hasApiAccessToken() || isApiOffline || !resolvedIdStr) {
      return;
    }

    setLoading(true);
    try {
      const supplierObj = suppliers.find(s => s.name === supplierName);
      let supplierId = supplierObj ? Number(supplierObj.id) : NaN;

      if (isNaN(supplierId) || supplierId <= 0) {
        const dbSupplier = suppliers.find(
          s => s.name.toLowerCase() === supplierName.toLowerCase() && !isNaN(Number(s.id))
        );
        if (dbSupplier) {
          supplierId = Number(dbSupplier.id);
        } else {
          supplierId = 1;
        }
      }

      const payload = {
        supplier_id: supplierId,
        notes: notes || 'Updated purchase order',
        status: status ? String(status).toLowerCase() : 'ordered',
        items: items.map(it => {
          let med = medicines.find(m => String(m.id) === String(it.medicineId) || String(m.dbId) === String(it.medicineId));
          let medicineId = med?.dbId ?? Number(it.medicineId);

          if (isNaN(medicineId) || medicineId <= 0 || !med) {
            const searchName = med?.name ?? '';
            const dbMed = medicines.find(
              m => m.name.toLowerCase() === searchName.toLowerCase() && !isNaN(Number(m.id))
            );
            if (dbMed) {
              med = dbMed;
              medicineId = dbMed.dbId ?? Number(dbMed.id);
            } else if (med) {
              const extracted = Number(String(med.id).replace(/\D/g, ''));
              medicineId = isNaN(extracted) || extracted <= 0 ? 1 : extracted;
            } else {
              const extracted = Number(String(it.medicineId).replace(/\D/g, ''));
              medicineId = isNaN(extracted) || extracted <= 0 ? 1 : extracted;
            }
          }

          let expDateStr = it.expiryDate || med?.expiryDate || '2027-12-31';
          if (!/^\d{4}-\d{2}-\d{2}$/.test(expDateStr.trim())) {
            expDateStr = '2027-12-31';
          }

          return {
            medicine_id: medicineId,
            quantity: Math.max(1, Math.round(Number(it.quantity || 1))),
            unit_price: Number(it.price || 0),
            expiry_date: expDateStr.trim()
          };
        })
      };

      console.log(`Executing PUT /api/v1/pharmacy/purchases/${targetApiId} payload:`, payload);
      const res = await updatePurchaseApi(targetApiId as any, payload);
      clearApiCache('/pharmacy/purchases');
      clearApiCache('/inventory/purchases');
      if (res) {
        const updatedData = ((res as any)?.data?.data ?? (res as any)?.data ?? res) as any;
        if (updatedData && (updatedData.id || updatedData.supplier_id)) {
          const mapped = mapBackendPurchase(updatedData, suppliers, medicines);
          const finalMerged: PurchaseOrder = {
            ...mapped,
            id: updatedObj.id,
            dbId: Number(updatedData.id || realIntId),
            deliveryStatus: mappedDeliveryStatus,
            status: status,
            notes: notes,
          };
          setPurchases((prev) =>
            prev.map((p) => (p.id === rawId || p.id === updatedObj.id || (p.dbId && p.dbId === Number(updatedData.id || realIntId)) ? finalMerged : p))
          );
        }
      }
    } catch (err) {
      console.warn('API update purchase order failed, saved locally:', err);
    } finally {
      setLoading(false);
    }
  };

  const deletePurchaseOrder = async (id: string) => {
    const rawStr = String(id).trim();
    const existing = purchases.find(
      (p) => p.id === rawStr || p.purchaseNumber === rawStr || String(p.dbId) === rawStr
    );
    const targetId = resolvePurchaseNumericId(rawStr, existing);

    removeStorageOverride('pharmacy_updated_purchases', rawStr);
    removeAddedItem('pharmacy_added_purchases', rawStr);
    if (existing?.id) {
      removeStorageOverride('pharmacy_updated_purchases', existing.id);
      removeAddedItem('pharmacy_added_purchases', existing.id);
      localStorage.removeItem(`purchase_details_${existing.id}`);
    }
    setPurchases((prev) =>
      prev.filter((p) => p.id !== rawStr && p.purchaseNumber !== rawStr && String(p.dbId) !== rawStr)
    );
    localStorage.removeItem(`purchase_details_${rawStr}`);

    if (hasApiAccessToken() && targetId) {
      setLoading(true);
      try {
        await deletePurchaseApi(targetId);
        clearApiCache('/pharmacy/purchases');
        clearApiCache('/inventory/purchases');
      } catch (err) {
        console.warn('API delete purchase order failed, falling back to local state:', err);
        addDeletedId('pharmacy_deleted_purchases', rawStr);
      } finally {
        setLoading(false);
      }
    } else {
      addDeletedId('pharmacy_deleted_purchases', rawStr);
    }
  };

  return (
    <PharmacyContext.Provider
      value={{
        medicines,
        invoices,
        prescriptions,
        purchases,
        purchasesSummary,
        suppliers,
        stockMovements,
        inventoryOverview,
        inventoryItems,
        lowStockAlerts,
        lowStockApiSynced,
        lowStockCount: lowStockApiSynced
          ? lowStockCount
          : (lowStockCount > 0
            ? lowStockCount
            : (lowStockAlerts.length > 0
                ? lowStockAlerts.length
                : medicines.filter(m => m.status === 'Low Stock' || m.status === 'Out of Stock' || Number(m.quantity ?? 0) <= Number(m.reorderLevel || 10)).length)),
        expiryAlerts,
        expiryApiSynced,
        expiryCount: expiryApiSynced ? expiryCount : (expiryCount > 0 ? expiryCount : expiryAlerts.length),
        totalMedicinesCount: totalMedicinesCount > 0 ? totalMedicinesCount : medicines.length,
        patients,
        doctors,
        loading,
        error,
        loadAllData,
        fetchInventoryOverview,
        fetchLowStockAlerts,
        fetchExpiryAlerts,

        addMedicine,
        addBulkMedicines,
        updateMedicine,
        deleteMedicine,
        addStockMovement,
        addInvoice,
        updateInvoice,
        deleteInvoice,
        getInvoice,
        fetchInvoiceById,
        completePrescription,
        getPrescription,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        createPurchaseOrder,
        receivePurchaseOrder,
        getPurchaseOrder,
        updatePurchaseOrder,
        deletePurchaseOrder,
        salesReport,
        fetchSalesReport,
      }}
    >
      {children}
    </PharmacyContext.Provider>
  );
};

export const usePharmacy = () => {
  const context = useContext(PharmacyContext);
  if (!context) {
    throw new Error('usePharmacy must be used within a PharmacyProvider');
  }
  return context;
};
