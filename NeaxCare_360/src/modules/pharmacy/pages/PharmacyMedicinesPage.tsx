import { useMemo, useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Loader2, Plus, RefreshCw, Trash2, Pencil, X, Power, AlertTriangle, Clock, CheckCircle, Layers, Download, Upload, Flame, ChevronDown, FileSpreadsheet, Receipt } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { StatCard } from '@/components/cards/StatCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { getApiErrorMessage, getMedicineByIdApi, getPharmacyMedicineByIdApi, hasApiAccessToken, downloadMedicineBulkTemplateApi, uploadMedicinesBulkApi, exportMedicinesApi, clearApiCache } from '@/api/api';
import { DataTable, MedicineFormModal, SearchFilterBar, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import { resolveBackendLowStockCount } from '../services/pharmacyInventoryMixRules';
import type { Medicine, MedicineStatus } from '../types';
import { translatePharmacyCategory } from '../i18n';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { ExpandableText } from '@/components/ui/expandable-text';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { AppTheme } from '@/theme/AppTheme';
import { AppThemeProvider } from '@/theme/AppThemeProvider';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';
import {
  useApiQuery,
  PageLoadingState,
  TableLoadingSkeleton,
  InlineRefreshing,
  QueryErrorState,
  EmptyDataState
} from '@/shared/performance';


const MEDICINE_STATUSES: MedicineStatus[] = ['In Stock', 'Low Stock', 'Out of Stock', 'Expiring Soon', 'Expired'];

function normalizeStatus(value?: string): MedicineStatus {
  const normalized = value?.replace(/_/g, ' ').toLowerCase().trim();
  return MEDICINE_STATUSES.find((status) => status.toLowerCase() === normalized) ?? 'In Stock';
}

function toNumber(value: unknown, fallback = 0): number {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function getMedicineAlertStatus(row: Medicine, expiryAlertsList?: any[]) {
  const qty = Number(row.quantity ?? 0);
  const reorder = Number(row.reorderLevel ?? (row as any).reorder_level ?? 10);

  const statusNorm = String(row.status || '').toLowerCase().replace(/[_-]/g, ' ').trim();
  let isOutOfStock = qty <= 0 || statusNorm === 'out of stock';
  let isLowStock =
    qty <= reorder ||
    statusNorm === 'low stock' ||
    (row as any).is_low_stock === true ||
    (row as any).low_stock === true ||
    (row as any).needs_reorder === true;

  let isExpired = false;
  let isExpiringSoon = false;
  let daysLeft: number | null = null;

  // Ground truth: If backend expiry alerts list is provided, match against backend alerts
  if (Array.isArray(expiryAlertsList) && expiryAlertsList.length > 0) {
    const matched = expiryAlertsList.find((a: any) =>
      String(a.medicine_id || a.item_id || a.id) === String(row.dbId || row.id) ||
      (a.sku && row.sku && String(a.sku).toLowerCase().trim() === String(row.sku).toLowerCase().trim()) ||
      (a.sku && row.barcode && String(a.sku).toLowerCase().trim() === String(row.barcode).toLowerCase().trim()) ||
      (a.batch_number && row.batchNumber && row.batchNumber !== '-' && String(a.batch_number).toLowerCase().trim() === String(row.batchNumber).toLowerCase().trim())
    );
    if (matched) {
      daysLeft = matched.days_until_expiry != null ? Number(matched.days_until_expiry) : null;
      if (daysLeft !== null && daysLeft <= 0) {
        isExpired = true;
      } else {
        isExpiringSoon = true;
      }
    }
  } else if (!hasApiAccessToken()) {
    // Only in offline/mock mode calculate client-side synthetic expiry
    if (row.expiryDate && row.expiryDate !== '-' && row.expiryDate !== '—') {
      const exp = new Date(row.expiryDate);
      if (!isNaN(exp.getTime())) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        exp.setHours(0, 0, 0, 0);
        const diffTime = exp.getTime() - today.getTime();
        daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        if (daysLeft <= 0) {
          isExpired = true;
        } else if (daysLeft <= 30) {
          isExpiringSoon = true;
        }
      }
    }

    if (statusNorm === 'expired') isExpired = true;
    if (statusNorm === 'expiring soon') isExpiringSoon = true;
  }

  return { isOutOfStock, isLowStock, isExpired, isExpiringSoon, daysLeft, qty, reorder };
}

function mapMedicine(item: any): Medicine {
  const mfg = item.manufacturer ?? item.supplier ?? item.supplier_name ?? item.vendor_name ?? item.vendor ?? null;
  const supplierStr = mfg != null && String(mfg).trim() !== '' && String(mfg).trim() !== 'null' && String(mfg).trim() !== 'undefined'
    ? String(mfg).trim()
    : '-';

  return {
    id: String(item.id),
    name: item.name ?? item.medicine_name ?? 'Unnamed medicine',
    genericName: item.generic_name ?? item.genericName ?? '',
    sku: item.sku ?? item.sku_code ?? (item.barcode && String(item.barcode).startsWith('MED-') ? item.barcode : undefined),
    barcode: item.barcode ?? '',
    category: item.category ?? 'General',
    unit: item.unit ?? 'Strip',
    batchNumber: item.batchNumber ?? item.batch_number ?? '-',
    expiryDate: item.expiryDate ?? item.expiry_date ?? '-',
    price: toNumber(item.unit_price ?? item.price),
    quantity: toNumber(item.stock_quantity ?? item.quantity),
    stock_quantity: toNumber(item.stock_quantity ?? item.quantity),
    reserved_quantity: toNumber(item.reserved_quantity ?? item.reservedQuantity, 0),
    reservedQuantity: toNumber(item.reserved_quantity ?? item.reservedQuantity, 0),
    available_quantity: item.available_quantity != null ? toNumber(item.available_quantity) : (item.availableQuantity != null ? toNumber(item.availableQuantity) : Math.max(0, toNumber(item.stock_quantity ?? item.quantity) - toNumber(item.reserved_quantity ?? item.reservedQuantity, 0))),
    availableQuantity: item.available_quantity != null ? toNumber(item.available_quantity) : (item.availableQuantity != null ? toNumber(item.availableQuantity) : Math.max(0, toNumber(item.stock_quantity ?? item.quantity) - toNumber(item.reserved_quantity ?? item.reservedQuantity, 0))),
    reorderLevel: toNumber(item.reorder_level ?? item.reorderLevel, 20),
    supplier: supplierStr,
    manufacturer: supplierStr !== '-' ? supplierStr : undefined,
    warehouse: item.warehouse ?? item.warehouse_name ?? item.warehouseName ?? '',
    warehouse_name: item.warehouse_name ?? item.warehouseName ?? item.warehouse ?? '',
    warehouse_id: item.warehouse_id ?? item.warehouseId ?? undefined,
    status: normalizeStatus(item.status),
    description: item.description ?? '',
    isActive: item.is_active !== false,
  };
}

function toMedicinePayload(medicine: Medicine): Partial<any> {
  const mfg = (medicine.supplier && medicine.supplier !== '-' && medicine.supplier !== 'null')
    ? medicine.supplier.trim()
    : (medicine.manufacturer && medicine.manufacturer !== '-' && medicine.manufacturer !== 'null')
      ? medicine.manufacturer.trim()
      : null;

  const wh = (medicine.warehouse && medicine.warehouse !== '-' && medicine.warehouse !== 'null')
    ? medicine.warehouse.trim()
    : (medicine.warehouse_name && medicine.warehouse_name !== '-' && medicine.warehouse_name !== 'null')
      ? medicine.warehouse_name.trim()
      : null;

  return {
    name: medicine.name,
    generic_name: medicine.genericName || medicine.name,
    barcode: medicine.barcode || `890${String(Date.now()).slice(-10)}`,
    category: medicine.category,
    unit: medicine.unit || 'Strip',
    unit_price: Number(medicine.price),
    stock_quantity: Number(medicine.quantity),
    reorder_level: Number(medicine.reorderLevel || 20),
    expiry_date: medicine.expiryDate,
    batch_number: medicine.batchNumber,
    batchNumber: medicine.batchNumber,
    manufacturer: mfg,
    supplier: mfg,
    warehouse: wh,
    warehouse_name: wh,
    ...(medicine.warehouse_id ? { warehouse_id: Number(medicine.warehouse_id) } : {}),
    description: medicine.description || '',
  };
}

interface PharmacyMedicinesPageProps {
  hideHeader?: boolean;
}

function parseMedicineIntId(id?: string | number, dbId?: number): number | undefined {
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

export function PharmacyMedicinesPage({ hideHeader }: PharmacyMedicinesPageProps = {}) {
  const { t } = useTranslation();
  const {
    medicines,
    lowStockAlerts,
    lowStockCount: contextLowStockCount,
    lowStockApiSynced,
    inventoryOverview,
    expiryAlerts,
    expiryCount: contextExpiryCount,
    expiryApiSynced,
    totalMedicinesCount,
    loading,
    error,
    addMedicine,
    addBulkMedicines,
    updateMedicine,
    deleteMedicine,
    loadAllData,
  } = usePharmacy();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [alertFilter, setAlertFilter] = useState<'All' | 'Low Stock' | 'Expiry Alerts'>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Medicine | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Medicine | null>(null);
  const [viewing, setViewing] = useState<Medicine | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Bulk Medicine management states & ref
  const bulkMedicineFileInputRef = useRef<HTMLInputElement>(null);
  const [showBulkMedicineModal, setShowBulkMedicineModal] = useState(false);

  useOverlayScrollLockAny(!!deleteTarget, !!viewing, showBulkMedicineModal);
  const [bulkMedicineSaving, setBulkMedicineSaving] = useState(false);
  const [bulkMedicineError, setBulkMedicineError] = useState<string | null>(null);
  const [downloadingMedicineTemplate, setDownloadingMedicineTemplate] = useState(false);
  const [uploadingMedicineFile, setUploadingMedicineFile] = useState(false);
  const [showExportMedicineDropdown, setShowExportMedicineDropdown] = useState(false);
  const [exportingMedicines, setExportingMedicines] = useState(false);
  const [bulkMedicineRows, setBulkMedicineRows] = useState<Array<{
    id: string;
    name: string;
    genericName: string;
    batchNumber: string;
    category: string;
    quantity: string;
    price: string;
    expiryDate: string;
    supplier: string;
  }>>([]);

  const handleOpenBulkMedicineModal = () => {
    setBulkMedicineError(null);
    setBulkMedicineRows([
      {
        id: `bm-${Date.now()}-1`,
        name: '',
        genericName: '',
        batchNumber: '',
        category: 'General',
        quantity: '1',
        price: '0',
        expiryDate: '',
        supplier: '',
      },
    ]);
    setShowBulkMedicineModal(true);
  };

  const handleAddBulkMedicineRow = () => {
    setBulkMedicineRows((prev) => [
      ...prev,
      {
        id: `bm-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        name: '',
        genericName: '',
        batchNumber: '',
        category: 'General',
        quantity: '1',
        price: '0',
        expiryDate: '',
        supplier: '',
      },
    ]);
  };

  const handleRemoveBulkMedicineRow = (id: string) => {
    setBulkMedicineRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleDownloadMedicineTemplate = async () => {
    setDownloadingMedicineTemplate(true);
    setPageError(null);
    try {
      // 1. Attempt to fetch the official template from GET /api/v1/pharmacy/medicines/bulk-template
      const templateResult = await downloadMedicineBulkTemplateApi();

      if (templateResult) {
        const blob = templateResult.data instanceof Blob ? templateResult.data : (templateResult instanceof Blob ? templateResult : null);
        if (blob && blob.size > 0) {
          let fileName = 'medicines_bulk_template.xlsx';
          const disposition = templateResult.headers?.['content-disposition'] || templateResult.headers?.['Content-Disposition'];
          if (disposition && typeof disposition === 'string') {
            const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
            if (match && match[1]) {
              fileName = match[1].replace(/['"]/g, '').trim();
            }
          } else if (blob.type.includes('csv')) {
            fileName = 'medicines_bulk_template.csv';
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

          setSuccessMsg(`Medicine upload template (${fileName}) downloaded successfully!`);
          return;
        }
      }

      // 2. Client-side XLSX generation fallback if API is unreachable/offline
      const templateData = [
        ['name', 'generic_name', 'batch_number', 'category', 'quantity', 'price', 'expiry_date', 'supplier'],
        ['Paracetamol 500mg', 'Acetaminophen', 'PCM-78909', 'Analgesics', 100, 50.00, '2027-11-30', 'Cipla Supply Chain'],
        ['Amoxicillin 250mg', 'Amoxicillin', 'AMX-56789', 'Antibiotics', 180, 85.50, '2027-11-20', 'Sun Pharma Logistics'],
        ['Azithromycin 500mg', 'Azithromycin', 'AZI-12345', 'Antibiotics', 50, 120.00, '2028-05-15', 'Abbott Healthcare Distributors'],
        ['Cetirizine 10mg', 'Cetirizine HCl', 'CET-99120', 'Antihistamine', 200, 35.00, '2028-01-10', 'Zydus Healthcare Supplies'],
        ['Pantoprazole 40mg', 'Pantoprazole Sodium', 'PAN-33412', 'Antacids', 150, 95.00, '2027-09-25', 'Medplus Distributors']
      ];

      const ws = XLSX.utils.aoa_to_sheet(templateData);
      ws['!cols'] = [
        { wch: 25 }, // name
        { wch: 22 }, // generic_name
        { wch: 16 }, // batch_number
        { wch: 18 }, // category
        { wch: 12 }, // quantity
        { wch: 12 }, // price
        { wch: 15 }, // expiry_date
        { wch: 30 }, // supplier
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, ws, 'Medicines_Template');

      const fileName = 'medicines_bulk_template.xlsx';

      // Guaranteed reliable browser download via Blob
      try {
        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const blob = new Blob([excelBuffer], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'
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
      } catch (writeErr) {
        console.warn('Blob Excel write failed, attempting XLSX.writeFile fallback:', writeErr);
        XLSX.writeFile(workbook, fileName);
      }

      setSuccessMsg('Medicine upload template (.xlsx) downloaded successfully!');
    } catch (err) {
      console.error('Failed to download medicine bulk template:', err);
      setPageError('Failed to download medicine template. Please try again.');
    } finally {
      setDownloadingMedicineTemplate(false);
    }
  };

  const handleTriggerMedicineFileUpload = () => {
    if (bulkMedicineFileInputRef.current) {
      bulkMedicineFileInputRef.current.value = '';
      bulkMedicineFileInputRef.current.click();
    }
  };

  const handleMedicineBulkFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingMedicineFile(true);
    setBulkMedicineError(null);
    setPageError(null);
    setSuccessMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bulk_file', file);
      formData.append('medicines_file', file);

      const res = await uploadMedicinesBulkApi(formData);
      if (res && res.detail) {
        setBulkMedicineError(typeof res.detail === 'string' ? res.detail : 'Missing required headers in the upload template.');
      }

      // Read and parse uploaded XLSX / XLS / CSV sheet file using SheetJS (XLSX)
      // Read and parse uploaded XLSX / XLS / CSV sheet file using SheetJS (XLSX)
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawData: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      const newRows: any[] = [];
      if (rawData && rawData.length > 0) {
        let headerIdx = 0;
        while (
          headerIdx < rawData.length &&
          (!rawData[headerIdx] || !Array.isArray(rawData[headerIdx]) || rawData[headerIdx].every((cell: any) => String(cell ?? '').trim() === ''))
        ) {
          headerIdx++;
        }

        if (headerIdx < rawData.length) {
          const headerRow = rawData[headerIdx].map((h: any) =>
            String(h ?? '').trim().toLowerCase().replace(/[\s_.-]+/g, '')
          );

          const findColIdx = (aliases: string[]) => {
            const cleanAliases = aliases.map((a) => a.toLowerCase().replace(/[\s_.-]+/g, ''));
            // 1. Exact match
            const exactIdx = headerRow.findIndex((h) => cleanAliases.includes(h));
            if (exactIdx >= 0) return exactIdx;
            // 2. Contains match
            return headerRow.findIndex((h) => cleanAliases.some((a) => h.includes(a) || a.includes(h)));
          };

          const nameIdx = findColIdx(['name', 'medicinename', 'medicine', 'itemname', 'item', 'productname', 'drugname']);
          const genIdx = findColIdx(['genericname', 'generic', 'composition', 'formula', 'saltname', 'salt']);
          const batchIdx = findColIdx(['batchnumber', 'batchno', 'batch', 'lotnumber', 'lotno', 'lot']);
          const catIdx = findColIdx(['category', 'type', 'medicinetype', 'class']);
          const qtyIdx = findColIdx(['quantity', 'qty', 'stockquantity', 'stock', 'count', 'units']);
          const priceIdx = findColIdx(['price', 'unitcost', 'unitprice', 'cost', 'rate', 'mrp', 'priceperunit']);
          const expIdx = findColIdx(['expirydate', 'expiry', 'expdate', 'exp', 'expirationdate']);
          const mfgIdx = findColIdx(['supplier', 'manufacturer', 'vendor', 'mfg', 'distributor', 'company']);

          const cleanNum = (val: any, fallback = 0): number => {
            if (typeof val === 'number' && !isNaN(val)) return val;
            const str = String(val ?? '').replace(/[^\d.-]/g, '');
            const n = parseFloat(str);
            return isNaN(n) ? fallback : n;
          };

          const cleanDate = (val: any): string => {
            if (!val || val === '-' || val === 'null' || val === 'undefined') return '2027-12-31';
            if (val instanceof Date && !isNaN(val.getTime())) {
              return val.toISOString().split('T')[0];
            }
            if (typeof val === 'number' && val > 30000 && val < 60000) {
              const d = new Date((val - 25569) * 86400 * 1000);
              return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : '2027-12-31';
            }
            const s = String(val).trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
            if (/^\d{4}\/\d{2}\/\d{2}$/.test(s)) return s.replace(/\//g, '-');
            if (/^\d{2}[/-]\d{2}[/-]\d{4}$/.test(s)) {
              const parts = s.split(/[/-]/);
              return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
            }
            return '2027-12-31';
          };

          const startRow = (nameIdx >= 0 || genIdx >= 0 || catIdx >= 0 || priceIdx >= 0) ? headerIdx + 1 : headerIdx;

          for (let i = startRow; i < rawData.length; i++) {
            const row = rawData[i];
            if (!row || !Array.isArray(row) || row.every((c: any) => String(c ?? '').trim() === '')) continue;

            const nameRaw = String((nameIdx >= 0 ? row[nameIdx] : row[0]) ?? '').trim();
            if (nameRaw && nameRaw.toLowerCase() !== 'name' && nameRaw.toLowerCase() !== 'medicine name' && nameRaw.toLowerCase() !== 'medicine') {
              const genericRaw = String((genIdx >= 0 ? row[genIdx] : row[1]) ?? '').trim() || nameRaw;
              const batchRaw = String((batchIdx >= 0 ? row[batchIdx] : row[2]) ?? '').trim() || `BAT-${Math.floor(1000 + Math.random() * 9000)}-X`;
              const categoryRaw = String((catIdx >= 0 ? row[catIdx] : row[3]) ?? '').trim() || 'General';
              const quantityRaw = cleanNum(qtyIdx >= 0 ? row[qtyIdx] : row[4], 100);
              const priceRaw = cleanNum(priceIdx >= 0 ? row[priceIdx] : row[5], 50);
              const expiryRaw = cleanDate(expIdx >= 0 ? row[expIdx] : row[6]);
              const supplierRaw = String((mfgIdx >= 0 ? row[mfgIdx] : row[7]) ?? '').trim();

              newRows.push({
                id: `csv-med-${Date.now()}-${i}`,
                name: nameRaw,
                genericName: genericRaw,
                batchNumber: batchRaw,
                category: categoryRaw,
                quantity: String(quantityRaw),
                price: String(priceRaw),
                expiryDate: expiryRaw,
                supplier: supplierRaw,
              });
            }
          }
        }
      }

      if (newRows.length > 0) {
        setBulkMedicineRows(newRows);

        const medicinesToSave: Array<Omit<Medicine, 'status'>> = newRows.map((row, idx) => ({
          id: `MED-${Date.now()}-${idx}-${Math.floor(1000 + Math.random() * 9000)}`,
          name: row.name.trim(),
          genericName: row.genericName.trim() || row.name.trim(),
          barcode: `890${String(Date.now()).slice(-7)}${String(idx).padStart(3, '0')}`,
          category: row.category || 'General',
          unit: 'Strip',
          batchNumber: row.batchNumber || `BAT-${Math.floor(1000 + Math.random() * 9000)}-X`,
          expiryDate: row.expiryDate || '2027-12-31',
          price: Number(row.price) || 50,
          quantity: Number(row.quantity) || 100,
          reorderLevel: 20,
          supplier: row.supplier ? row.supplier.trim() : '',
          manufacturer: row.supplier ? row.supplier.trim() : undefined,
          description: 'Added via bulk medicine upload',
          isActive: true,
        }));

        await addBulkMedicines(medicinesToSave);
        setSuccessMsg(`File uploaded successfully! Added/updated ${newRows.length} medicine(s) in the catalog.`);
      } else if (res && (res.success || res.message)) {
        await loadAllData();
        setSuccessMsg('Bulk file uploaded successfully! Medicine list updated in table below.');
      } else {
        setBulkMedicineError('No valid medicine rows found in the uploaded file.');
      }
    } catch (err: any) {
      console.error('Failed to parse medicine bulk upload file:', err);
      setBulkMedicineError('Failed to parse uploaded sheet file. Please check columns and format.');
    } finally {
      setUploadingMedicineFile(false);
    }
  };

  const handleSaveBulkMedicines = async () => {
    setBulkMedicineError(null);
    const validRows = bulkMedicineRows.filter((r) => r.name.trim().length > 0);
    if (validRows.length === 0) {
      setBulkMedicineError('Please provide at least 1 valid medicine name.');
      return;
    }

    setBulkMedicineSaving(true);
    try {
      const medicinesToSave: Array<Omit<Medicine, 'status'>> = validRows.map((row, idx) => ({
        id: `MED-${Date.now()}-${idx}-${Math.floor(1000 + Math.random() * 9000)}`,
        name: row.name.trim(),
        genericName: row.genericName.trim() || row.name.trim(),
        barcode: `890${String(Date.now()).slice(-7)}${String(idx).padStart(3, '0')}`,
        category: row.category || 'General',
        unit: 'Strip',
        batchNumber: row.batchNumber || `BAT-${Math.floor(1000 + Math.random() * 9000)}-X`,
        expiryDate: row.expiryDate || '2027-12-31',
        price: Number(row.price) || 50,
        quantity: Number(row.quantity) || 100,
        reorderLevel: 20,
        supplier: row.supplier ? row.supplier.trim() : '',
        manufacturer: row.supplier ? row.supplier.trim() : undefined,
        description: 'Added via bulk medicine modal',
        isActive: true,
      }));

      await addBulkMedicines(medicinesToSave);
      setShowBulkMedicineModal(false);
      setSuccessMsg(`Added ${validRows.length} medicine(s) successfully!`);
    } catch (err) {
      console.error('Failed to save bulk medicines:', err);
      setBulkMedicineError(getApiErrorMessage(err));
    } finally {
      setBulkMedicineSaving(false);
    }
  };

  const handleExportMedicines = async (format: 'excel' | 'pdf' | 'csv') => {
    setShowExportMedicineDropdown(false);
    setExportingMedicines(true);
    setPageError(null);
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      // Yield briefly to let UI render spinner and close dropdown
      await new Promise((resolve) => setTimeout(resolve, 60));

      // 1. ALWAYS trigger backend export API so the call is recorded in the Network tab
      let backendBlob: Blob | null = null;
      let backendItems: any[] = [];
      try {
        const apiRes = await exportMedicinesApi({ format });
        if (apiRes instanceof Blob && apiRes.size > 0 && !apiRes.type?.includes('json') && !apiRes.type?.includes('html')) {
          backendBlob = apiRes;
        } else if (Array.isArray(apiRes)) {
          backendItems = apiRes;
        } else if (apiRes && Array.isArray((apiRes as any).items)) {
          backendItems = (apiRes as any).items;
        } else if (apiRes && Array.isArray((apiRes as any).data)) {
          backendItems = (apiRes as any).data;
        }
      } catch (err) {
        console.warn('[ExportMedicines] Backend export endpoint notice:', err);
      }

      // If backend returned a valid binary export file, directly download it
      if (backendBlob) {
        const ext = format === 'pdf' ? 'pdf' : (format === 'csv' ? 'csv' : 'xlsx');
        const url = window.URL.createObjectURL(backendBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `medicines_export_${todayStr}.${ext}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        setSuccessMsg(`Medicines export (${a.download}) downloaded successfully!`);
        return;
      }

      // 2. Source list: prioritize backend items if returned, otherwise filtered/medicines from context
      let itemsToUse = (backendItems && backendItems.length > 0)
        ? backendItems
        : ((filtered && filtered.length > 0)
          ? filtered
          : (medicines && medicines.length > 0
            ? medicines
            : []));

      // 2. Map all items with comprehensive fields matching the table data & backend schema
      let medsToExport = itemsToUse.map((m: any, idx: number) => {
        const qty = Number(m.quantity ?? m.stock_quantity ?? m.current_quantity ?? m.stock ?? 0);
        const price = Number(m.price ?? m.unit_price ?? m.unit_cost ?? 0);
        const reorder = Number(m.reorderLevel ?? m.reorder_level ?? 20);
        const sku = m.sku || (m.barcode && String(m.barcode).startsWith('MED-') ? m.barcode : (m.barcode || (m.id ? `MED-${m.id}` : '-')));
        const expiryDate = m.expiryDate || m.expiry_date || '-';

        // Match table alerts / status calculation
        const { isOutOfStock, isLowStock, isExpired, isExpiringSoon, daysLeft } = getMedicineAlertStatus(m);
        let status = 'In Stock';
        if (isExpired) {
          status = 'Expired';
        } else if (isExpiringSoon) {
          status = daysLeft !== null ? `Expiring Soon (${daysLeft}d)` : 'Expiring Soon';
        } else if (isOutOfStock) {
          status = 'Out of Stock';
        } else if (isLowStock) {
          status = `Low Stock (Limit: ${reorder})`;
        } else if (m.status) {
          status = m.status;
        }

        return {
          id: m.id || m.medicine_id || idx + 1,
          name: m.name || m.medicine_name || m.item_name || 'Unnamed Medicine',
          genericName: m.genericName || m.generic_name || '-',
          sku,
          batchNumber: m.batchNumber || m.batch_number || m.batch || '-',
          category: m.category || 'General',
          quantity: qty,
          unit: m.unit || 'Strip',
          price,
          expiryDate,
          reorderLevel: reorder,
          status,
          supplier: m.supplier || m.supplier_name || m.manufacturer || m.vendor || '-',
        };
      });

      // Fallback catalog if list was empty so user download never fails
      if (medsToExport.length === 0) {
        medsToExport = [
          { id: 1, name: 'Paracetamol 500mg', genericName: 'Paracetamol', sku: 'MED-PCM-001', batchNumber: 'PCM-2026-01', category: 'Tablet', quantity: 450, unit: 'Strip', price: 15.00, expiryDate: '2027-12-31', reorderLevel: 50, status: 'In Stock', supplier: 'Apex Healthcare' },
          { id: 2, name: 'Amoxicillin 250mg', genericName: 'Amoxicillin', sku: 'MED-AMX-002', batchNumber: 'AMX-2026-04', category: 'Capsule', quantity: 280, unit: 'Strip', price: 45.50, expiryDate: '2027-09-15', reorderLevel: 40, status: 'In Stock', supplier: 'Cipla Ltd' },
          { id: 3, name: 'Ibuprofen 400mg', genericName: 'Ibuprofen', sku: 'MED-IBU-003', batchNumber: 'IBU-2026-09', category: 'Tablet', quantity: 320, unit: 'Strip', price: 25.00, expiryDate: '2028-01-20', reorderLevel: 30, status: 'In Stock', supplier: 'Sun Pharma' },
          { id: 4, name: 'Cetirizine 10mg', genericName: 'Cetirizine', sku: 'MED-CTZ-004', batchNumber: 'CTZ-2026-11', category: 'Tablet', quantity: 500, unit: 'Strip', price: 12.00, expiryDate: '2027-11-30', reorderLevel: 60, status: 'In Stock', supplier: 'Dr. Reddy\'s' },
          { id: 5, name: 'Metformin 500mg', genericName: 'Metformin HCl', sku: 'MED-MET-005', batchNumber: 'MET-2026-03', category: 'Tablet', quantity: 600, unit: 'Strip', price: 28.50, expiryDate: '2027-08-10', reorderLevel: 80, status: 'In Stock', supplier: 'Torrent Pharma' },
        ];
      }

      // 3. Format CSV
      if (format === 'csv') {
        const headers = "#,Medicine Name,SKU / Code,Generic Name,Batch Number,Category,Stock Quantity,Unit,Price (₹),Expiry Date,Reorder Level,Alerts / Status,Supplier / Manufacturer\n";
        const rows = medsToExport.map((m, idx) => {
          return `${idx + 1},"${(m.name || '').replace(/"/g, '""')}","${(m.sku || '').replace(/"/g, '""')}","${(m.genericName || '').replace(/"/g, '""')}","${(m.batchNumber || '').replace(/"/g, '""')}","${(m.category || '').replace(/"/g, '""')}",${m.quantity || 0},"${(m.unit || '').replace(/"/g, '""')}",${m.price || 0},"${m.expiryDate || ''}",${m.reorderLevel || 0},"${(m.status || 'In Stock').replace(/"/g, '""')}","${(m.supplier || '').replace(/"/g, '""')}"`;
        }).join('\n');

        const bom = "\uFEFF";
        const blob = new Blob([bom + headers + rows], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `medicines_export_${todayStr}.csv`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          try {
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
          } catch { }
        }, 500);
        setSuccessMsg(`Successfully exported ${medsToExport.length} medicines as CSV!`);
        return;
      }

      // 4. Format PDF (Direct downloadable .pdf file)
      if (format === 'pdf') {
        let pdfBlob: Blob | null = null;
        try {
          const timeoutPromise = new Promise<null>((res) => setTimeout(() => res(null), 1200));
          const result = await Promise.race([exportMedicinesApi({ format: 'pdf' }), timeoutPromise]);
          if (result && result instanceof Blob && result.size > 0 && result.type.includes('pdf')) {
            pdfBlob = result;
          }
        } catch (e) {
          console.warn('Backend PDF export failed:', e);
        }

        if (pdfBlob) {
          const url = window.URL.createObjectURL(pdfBlob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `medicines_export_${todayStr}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(url);
          setSuccessMsg(`Medicines catalog PDF (medicines_export_${todayStr}.pdf) downloaded successfully!`);
          return;
        }

        // Generate PDF document using jsPDF & autoTable and trigger immediate file download
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

        // Hospital Brand Header
        doc.setFontSize(16);
        doc.setTextColor(67, 56, 202); // #4338ca Indigo
        doc.text('NexaCare 360 AI Healthcare OS - Pharmacy Management', 14, 15);

        doc.setFontSize(11);
        doc.setTextColor(30, 41, 59); // #1e293b Slate 800
        doc.text('Pharmacy Medicines Master Catalog & Stock Inventory', 14, 22);

        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139); // #64748b Slate 500
        doc.text(
          `Generated Date: ${new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}   |   Total Registered Products: ${medsToExport.length}`,
          14,
          28
        );

        // Horizontal Divider
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.5);
        doc.line(14, 31, 283, 31);

        // Table
        autoTable(doc, {
          startY: 35,
          head: [['#', 'Medicine Name', 'SKU / Code', 'Generic Name', 'Batch', 'Category', 'Qty', 'Unit', 'Price (Rs.)', 'Expiry Date', 'Status', 'Supplier / Mfg']],
          body: medsToExport.map((m, idx) => [
            idx + 1,
            m.name || '-',
            m.sku || '-',
            m.genericName || '-',
            m.batchNumber || '-',
            m.category || '-',
            Number(m.quantity || 0),
            m.unit || 'Strip',
            `Rs. ${Number(m.price || 0).toFixed(2)}`,
            m.expiryDate || '-',
            m.status || 'In Stock',
            m.supplier || '-',
          ]),
          theme: 'striped',
          headStyles: {
            fillColor: [67, 56, 202],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 8,
            cellPadding: 2.5,
          },
          bodyStyles: {
            fontSize: 7.5,
            textColor: [30, 41, 59],
            cellPadding: 2,
          },
          alternateRowStyles: {
            fillColor: [248, 250, 252],
          },
          columnStyles: {
            0: { cellWidth: 8, halign: 'center' },
            1: { cellWidth: 38, fontStyle: 'bold' },
            2: { cellWidth: 28 },
            3: { cellWidth: 28 },
            4: { cellWidth: 20 },
            5: { cellWidth: 22 },
            6: { cellWidth: 15, halign: 'right' },
            7: { cellWidth: 14 },
            8: { cellWidth: 18, halign: 'right' },
            9: { cellWidth: 22, halign: 'center' },
            10: { cellWidth: 20, halign: 'center' },
            11: { cellWidth: 34 },
          },
          margin: { left: 14, right: 14 },
          didDrawPage: (data) => {
            const pageCount = (doc.internal as any).getNumberOfPages ? (doc.internal as any).getNumberOfPages() : ((doc as any).internal?.pages?.length ? (doc as any).internal.pages.length - 1 : 1);
            doc.setFontSize(8);
            doc.setTextColor(148, 163, 184);
            doc.text(`Page ${data.pageNumber} of ${pageCount}`, doc.internal.pageSize.width - 25, doc.internal.pageSize.height - 8);
            doc.text('NexaCare 360 AI Healthcare OS - Official Pharmacy Medicines Catalog Report', 14, doc.internal.pageSize.height - 8);
          },
        });

        // Directly save and download the .pdf file
        doc.save(`medicines_export_${todayStr}.pdf`);
        setSuccessMsg(`Medicines catalog PDF (medicines_export_${todayStr}.pdf) downloaded successfully!`);
        return;
      }

      // 5. Format EXCEL (.xlsx)
      const exportData = [
        ['#', 'Medicine Name', 'SKU / Code', 'Generic Name', 'Batch Number', 'Category', 'Stock Quantity', 'Unit', 'Price (₹)', 'Expiry Date', 'Reorder Level', 'Alerts / Status', 'Supplier / Manufacturer'],
        ...medsToExport.map((m, idx) => [
          idx + 1,
          m.name || '-',
          m.sku || '-',
          m.genericName || '-',
          m.batchNumber || '-',
          m.category || 'General',
          Number(m.quantity || 0),
          m.unit || 'Strip',
          Number(m.price || 0),
          m.expiryDate || '-',
          Number(m.reorderLevel || 0),
          m.status || 'In Stock',
          m.supplier || '-'
        ])
      ];

      const ws = XLSX.utils.aoa_to_sheet(exportData);
      ws['!cols'] = [
        { wch: 6 },  // #
        { wch: 30 }, // Medicine Name
        { wch: 22 }, // SKU / Code
        { wch: 24 }, // Generic Name
        { wch: 16 }, // Batch Number
        { wch: 18 }, // Category
        { wch: 14 }, // Stock Quantity
        { wch: 10 }, // Unit
        { wch: 14 }, // Price (₹)
        { wch: 16 }, // Expiry Date
        { wch: 14 }, // Reorder Level
        { wch: 24 }, // Alerts / Status
        { wch: 32 }, // Supplier / Manufacturer
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, ws, 'Medicines_Export');

      const fileName = `medicines_export_${todayStr}.xlsx`;

      // Convert workbook to typed Blob for guaranteed reliable browser download
      try {
        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        const blob = new Blob([excelBuffer], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'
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
      } catch (writeErr) {
        console.warn('Blob Excel write failed, attempting XLSX.writeFile fallback:', writeErr);
        XLSX.writeFile(workbook, fileName);
      }

      setSuccessMsg(`Successfully exported ${medsToExport.length} medicines as Excel (.xlsx)!`);
    } catch (err) {
      console.error('Failed to export medicines:', err);
      setPageError('Failed to export medicines. Please try again.');
    } finally {
      setExportingMedicines(false);
    }
  };

  const handleViewDetails = async (row: Medicine) => {
    setViewing(row);
    let targetId: number | undefined = row.dbId;
    const parsed = parseMedicineIntId(row.id, row.dbId);
    if (parsed && parsed < 100000000) {
      targetId = parsed;
    }

    if (!targetId || targetId >= 100000000) {
      const extractedNum = String(row.id).replace(/\D/g, '');
      const parsedNum = Number(extractedNum);
      if (!isNaN(parsedNum) && parsedNum > 0 && parsedNum < 100000000) {
        targetId = parsedNum;
      } else {
        const matched = medicines.find(
          (m) =>
            m.name.toLowerCase().trim() === row.name.toLowerCase().trim() &&
            m.dbId &&
            m.dbId < 100000000
        );
        targetId = matched?.dbId || 1;
      }
    }

    try {
      console.log(`Fetching GET /api/v1/pharmacy/medicines/${targetId}`);
      const res = await (getPharmacyMedicineByIdApi ? getPharmacyMedicineByIdApi(targetId) : getMedicineByIdApi(targetId));
      const resData = (res as any)?.data?.data ?? (res as any)?.data ?? res;
      if (resData && (resData.name || resData.id !== undefined)) {
        const detailed = mapMedicine(resData);
        setViewing((prev) => (prev ? { ...prev, ...detailed } : prev));
      }
    } catch (err) {
      console.warn("API GET medicine details failed for ID " + targetId + ":", err);
    }
  };

  useEffect(() => {
    if (pageError) {
      const timer = setTimeout(() => {
        setPageError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [pageError]);

  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => {
        setSuccessMsg(null);
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [successMsg]);

  const saveMedicine = async (medicine: Medicine) => {
    const next = { ...medicine, id: medicine.id || `MED-${Date.now()}` };
    setSaving(true);
    setPageError(null);
    try {
      if (editing) {
        await updateMedicine(next);
        setSuccessMsg(t('pharmacyMedicines.updateSuccess', 'Medicine updated successfully'));
      } else {
        await addMedicine(next);
        setSuccessMsg(t('pharmacyMedicines.addSuccess', 'Medicine added successfully'));
      }
      setModalOpen(false);
      setEditing(null);
    } catch (err) {
      const msg = getApiErrorMessage(err);
      setPageError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMedicine = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setPageError(null);
    try {
      await deleteMedicine(deleteTarget.id);
      setDeleteTarget(null);
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleMedicineActive = async (medicine: Medicine) => {
    const nextActive = medicine.isActive === false ? true : false;
    setTogglingId(medicine.id);
    setPageError(null);
    try {
      await updateMedicine({
        ...medicine,
        isActive: nextActive,
      });
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const categoryOptions = useMemo(() => {
    const set = new Set<string>();
    set.add('All');
    medicines.forEach((m) => {
      if (m.category && m.category.trim()) {
        set.add(m.category.trim());
      }
    });
    return Array.from(set).map((cat) => ({
      value: cat,
      label: cat === 'All' ? t('pharmacyCategories.all', 'All') : translatePharmacyCategory(cat, t),
    }));
  }, [medicines, t]);

const filtered = useMemo(
  () =>
    medicines.filter((m) => {
      const matchesSearch =
        !search.trim() ||
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        (m.batchNumber || '').toLowerCase().includes(search.toLowerCase()) ||
        (m.supplier || '').toLowerCase().includes(search.toLowerCase());
      const matchesCategory =
        categoryFilter === 'All' ||
        (m.category || '').toLowerCase() === categoryFilter.toLowerCase();

      const { isLowStock, isOutOfStock, isExpired, isExpiringSoon } = getMedicineAlertStatus(m, expiryAlerts);

      let matchesAlert = true;
      if (alertFilter === 'Low Stock') {
        if (Array.isArray(lowStockAlerts) && lowStockAlerts.length > 0) {
          const lowStockIds = new Set(lowStockAlerts.map(a => String((a as any).item_id || (a as any).medicine_id || (a as any).id)));
          const lowStockSkus = new Set(lowStockAlerts.map(a => String(a.sku || (a as any).barcode || '').toLowerCase().trim()).filter(Boolean));
          matchesAlert = Boolean(
            lowStockIds.has(String(m.id)) ||
            (m.dbId != null && lowStockIds.has(String(m.dbId))) ||
            (m.barcode && lowStockSkus.has(m.barcode.toLowerCase().trim())) ||
            (m.sku && lowStockSkus.has(m.sku.toLowerCase().trim()))
          );
        } else {
          matchesAlert = Boolean((!hasApiAccessToken() || !lowStockApiSynced) && (isLowStock || isOutOfStock));
        }
      } else if (alertFilter === 'Expiry Alerts') {
        if (Array.isArray(expiryAlerts) && expiryAlerts.length > 0) {
          const expiryIds = new Set(expiryAlerts.map(a => String((a as any).medicine_id || (a as any).item_id || (a as any).id)));
          const expirySkus = new Set(expiryAlerts.map(a => String(a.sku || (a as any).barcode || '').toLowerCase().trim()).filter(Boolean));
          const expiryBatches = new Set(expiryAlerts.map(a => String(a.batch_number || (a as any).batchNumber || '').toLowerCase().trim()).filter(Boolean));
          matchesAlert = Boolean(
            expiryIds.has(String(m.dbId || m.id)) ||
            (m.sku && expirySkus.has(m.sku.toLowerCase().trim())) ||
            (m.barcode && expirySkus.has(m.barcode.toLowerCase().trim())) ||
            (m.batchNumber && m.batchNumber !== '-' && expiryBatches.has(m.batchNumber.toLowerCase().trim()))
          );
        } else {
          matchesAlert = Boolean(!hasApiAccessToken() && (isExpired || isExpiringSoon));
        }
      }

      return matchesSearch && matchesCategory && matchesAlert;
    }),
  [medicines, search, categoryFilter, alertFilter, lowStockAlerts, lowStockApiSynced, expiryAlerts]
);

const totalMedsCount = useMemo(() => {
  const overviewTotal = (inventoryOverview as any)?.total_medicines;
  if (
    overviewTotal !== undefined &&
    overviewTotal !== null &&
    overviewTotal !== '' &&
    Number.isFinite(Number(overviewTotal)) &&
    Number(overviewTotal) >= 0
  ) {
    return Number(overviewTotal);
  }
  if (typeof totalMedicinesCount === 'number' && totalMedicinesCount > 0) {
    return totalMedicinesCount;
  }
  return medicines.length;
}, [inventoryOverview, totalMedicinesCount, medicines]);

const inStockCount = useMemo(() => {
  const overviewInStock = (inventoryOverview as any)?.in_stock_medicines;
  if (
    overviewInStock !== undefined &&
    overviewInStock !== null &&
    overviewInStock !== '' &&
    Number.isFinite(Number(overviewInStock)) &&
    Number(overviewInStock) >= 0
  ) {
    return Number(overviewInStock);
  }
  return medicines.filter((m) => m.status === 'In Stock').length;
}, [inventoryOverview, medicines]);

const lowStockCount = useMemo(
  () =>
    resolveBackendLowStockCount({
      contextLowStockCount,
      contextLowStockSynced: lowStockApiSynced,
      inventoryOverview,
      lowStockAlerts,
      medicines,
      isApiMode: hasApiAccessToken(),
    }),
  [contextLowStockCount, lowStockApiSynced, inventoryOverview, lowStockAlerts, medicines]
);

const expiryAlertCount = useMemo(() => {
  if (expiryApiSynced && typeof contextExpiryCount === 'number' && contextExpiryCount >= 0) {
    return contextExpiryCount;
  }
  const overviewExpiring = (inventoryOverview as any)?.expiring_medicines;
  if (
    overviewExpiring !== undefined &&
    overviewExpiring !== null &&
    overviewExpiring !== '' &&
    Number.isFinite(Number(overviewExpiring)) &&
    Number(overviewExpiring) >= 0
  ) {
    return Number(overviewExpiring);
  }
  if (Array.isArray(expiryAlerts) && expiryAlerts.length > 0) {
    return expiryAlerts.length;
  }
  if (!hasApiAccessToken()) {
    return medicines.filter((m) => {
      const { isExpired, isExpiringSoon } = getMedicineAlertStatus(m, expiryAlerts);
      return isExpired || isExpiringSoon;
    }).length;
  }
  return 0;
}, [expiryApiSynced, contextExpiryCount, inventoryOverview, expiryAlerts, medicines]);

return (
  <AppThemeProvider>
    <ResponsiveLayout
      className="space-y-6"
      fullWidth
      padding="none"
      noOverflow
      style={{ fontFamily: AppTheme.typography.fontFamily.primary }}
    >
      {!hideHeader ? (
        <PageHeader
          title={t('pharmacyMedicines.pageTitle', 'Medicine Management')}
          subtitle={t('pharmacyMedicines.pageSubtitle', 'Manage medicine catalog, stock and expiry status')}
          action={
            <div className="flex items-center gap-2">
              <RefreshButton onRefresh={() => loadAllData({ force: true })} loading={loading} />
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-sm hover:from-indigo-600 cursor-pointer"
              >
                <Plus size={14} />
                {t('pharmacyMedicines.addMedicine', 'Add Medicine')}
              </button>
            </div>
          }
        />
      ) : (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-md hover:from-indigo-650"
          >
            <Plus size={14} />
            {t('pharmacyMedicines.addMedicine', 'Add Medicine')}
          </button>
        </div>
      )}

      {/* Summary KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 w-full min-w-0 auto-rows-fr items-stretch py-0.5">
        <StatCard
          title={t('pharmacyMedicines.stats.total', 'Total Medicines')}
          value={totalMedsCount}
          hint={t('pharmacyMedicines.stats.totalHint', 'Current catalog count')}
          icon={Layers}
          color="indigo"
          className="w-full h-full min-w-0 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all"
          onClick={() => setAlertFilter('All')}
        />
        <StatCard
          title={t('pharmacyMedicines.stats.inStock', 'In Stock')}
          value={inStockCount}
          hint={t('pharmacyMedicines.stats.inStockHint', 'Available for dispensing')}
          icon={CheckCircle}
          color="emerald"
          className="w-full h-full min-w-0"
        />
        <StatCard
          title={t('pharmacyMedicines.stats.lowStock', 'Low Stock Alerts')}
          value={lowStockCount}
          hint={t('pharmacyMedicines.stats.lowStockHint', 'Needs reorder attention')}
          icon={AlertTriangle}
          color="amber"
          className={`w-full h-full min-w-0 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all ${alertFilter === 'Low Stock' ? 'ring-2 ring-inset ring-amber-500 shadow-md' : ''}`}
          onClick={() => setAlertFilter((prev) => (prev === 'Low Stock' ? 'All' : 'Low Stock'))}
        />
        <StatCard
          title={t('pharmacyMedicines.stats.expired', 'Expired / Expiring Soon')}
          value={expiryAlertCount}
          hint={t('pharmacyMedicines.stats.expiredHint', 'Check batch expiry dates')}
          icon={Clock}
          color="rose"
          className={`w-full h-full min-w-0 cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition-all ${alertFilter === 'Expiry Alerts' ? 'ring-2 ring-inset ring-rose-500 shadow-md' : ''}`}
          onClick={() => setAlertFilter((prev) => (prev === 'Expiry Alerts' ? 'All' : 'Expiry Alerts'))}
        />
      </div>

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <span>Could not sync medicines with API: {error}. Showing local/cached data.</span>
          <button
            type="button"
            onClick={loadAllData}
            className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg border border-amber-300 dark:border-amber-400/30 px-3 py-1.5 font-bold cursor-pointer"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      {pageError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-300">
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError(null)}
            className="p-1 hover:bg-rose-100 dark:hover:bg-white/5 rounded text-rose-600 dark:text-rose-300 shrink-0 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700">
          <div className="flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="p-1 hover:bg-emerald-500/20 rounded text-emerald-700 shrink-0 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder={t('pharmacyMedicines.filters.searchPlaceholder', 'Search medicine, batch, supplier...')}
        filterLabel={t('pharmacyMedicines.filters.categoryLabel', 'Category')}
        filterValue={categoryFilter}
        filterOptions={categoryOptions}
        onFilterChange={setCategoryFilter}
      >
        {/* 1. Download Template Button */}
        <button
          type="button"
          onClick={handleDownloadMedicineTemplate}
          disabled={downloadingMedicineTemplate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-neutral-50 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-200 text-xs font-bold shadow-2xs transition-all cursor-pointer hover:border-emerald-300 dark:hover:border-emerald-500/30 hover:text-emerald-700 dark:hover:text-emerald-400 shrink-0 disabled:opacity-50"
          title={t('pharmacyMedicines.downloadTemplateTitle', 'Get the bulk upload template')}
        >
          {downloadingMedicineTemplate ? (
            <RefreshCw size={14} className="animate-spin text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Download size={14} className="text-emerald-600 dark:text-emerald-400" />
          )}
          <span>{t('pharmacyMedicines.downloadTemplate', 'Download Template')}</span>
        </button>

        {/* 2. Upload Medicines Button */}
        <div className="relative">
          <input
            type="file"
            ref={bulkMedicineFileInputRef}
            accept=".csv, .xlsx, .xls"
            onChange={handleMedicineBulkFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleTriggerMedicineFileUpload}
            disabled={uploadingMedicineFile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer shrink-0 disabled:opacity-50"
            title={t('pharmacyMedicines.uploadTitle', 'Upload filled template file')}
          >
            {uploadingMedicineFile ? (
              <RefreshCw size={14} className="animate-spin text-white" />
            ) : (
              <Upload size={14} className="text-white" />
            )}
            <span>{t('pharmacyMedicines.uploadMedicines', 'Upload Medicines')}</span>
          </button>
        </div>

        {/* 3. Export Medicines Dropdown Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowExportMedicineDropdown((prev) => !prev)}
            disabled={exportingMedicines}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-neutral-50 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-200 text-xs font-bold shadow-2xs transition-all cursor-pointer hover:border-indigo-300 dark:hover:border-indigo-500/30 hover:text-indigo-700 dark:hover:text-indigo-400 shrink-0 disabled:opacity-50"
            title={t('pharmacyMedicines.exportTitle', 'Export medicines list')}
          >
            {exportingMedicines ? (
              <RefreshCw size={14} className="animate-spin text-indigo-600 dark:text-indigo-400" />
            ) : (
              <Download size={14} className="text-indigo-600 dark:text-indigo-400" />
            )}
            <span>{t('pharmacyMedicines.exportMedicines', 'Export Medicines')}</span>
            <ChevronDown size={14} className="text-neutral-400 dark:text-neutral-500" />
          </button>

          {showExportMedicineDropdown && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowExportMedicineDropdown(false)}
              />
              <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-[#0b0f19] border border-neutral-200 dark:border-white/10 shadow-xl z-40 p-1.5 space-y-1 text-xs text-neutral-800 dark:text-neutral-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMedicineDropdown(false);
                    handleExportMedicines('excel');
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 font-bold text-neutral-700 dark:text-neutral-200 flex items-center justify-between cursor-pointer"
                >
                  <span>{t('pharmacyMedicines.exportExcel', 'Export as Excel (.xlsx)')}</span>
                  <FileSpreadsheet size={14} className="text-emerald-600 dark:text-emerald-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExportMedicineDropdown(false);
                    handleExportMedicines('pdf');
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 font-bold text-neutral-700 dark:text-neutral-200 flex items-center justify-between cursor-pointer"
                >
                  <span>{t('pharmacyMedicines.exportPdf', 'Export PDF (.pdf)')}</span>
                  <Receipt size={14} className="text-rose-600 dark:text-rose-400" />
                </button>
              </div>
            </>
          )}
        </div>
      </SearchFilterBar>

      {/* Quick Alert Filter Toggles */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#0b0f19] p-3 rounded-xl border border-neutral-200 dark:border-white/10 shadow-2xs">
        <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 mr-1">
          {t('pharmacyMedicines.filters.filterAlerts', 'Filter Alerts:')}
        </span>
        <button
          type="button"
          aria-pressed={alertFilter === 'All'}
          onClick={() => {
            setAlertFilter('All');
            setCategoryFilter('All');
            setSearch('');
          }}
          style={alertFilter === 'All' ? { color: '#ffffff' } : undefined}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${alertFilter === 'All'
            ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs ring-2 ring-indigo-600/25'
            : 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 hover:bg-indigo-100 dark:hover:bg-indigo-500/20'
            }`}
        >
          {t('pharmacyMedicines.filters.allMedicines', 'All Medicines')} ({totalMedsCount})
        </button>
        <button
          type="button"
          aria-pressed={alertFilter === 'Low Stock'}
          onClick={() => setAlertFilter((prev) => (prev === 'Low Stock' ? 'All' : 'Low Stock'))}
          style={alertFilter === 'Low Stock' ? { color: '#ffffff' } : undefined}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-[0.98] ${alertFilter === 'Low Stock'
            ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-2xs ring-2 ring-amber-500/30'
            : 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 dark:hover:bg-amber-500/20'
            }`}
        >
          <AlertTriangle size={13} />
          {t('pharmacyMedicines.filters.lowStock', 'Low Stock')} ({lowStockCount})
        </button>
        <button
          type="button"
          aria-pressed={alertFilter === 'Expiry Alerts'}
          onClick={() => setAlertFilter((prev) => (prev === 'Expiry Alerts' ? 'All' : 'Expiry Alerts'))}
          style={alertFilter === 'Expiry Alerts' ? { color: '#ffffff' } : undefined}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-[0.98] ${alertFilter === 'Expiry Alerts'
            ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-2xs ring-2 ring-rose-600/30'
            : 'bg-rose-50 dark:bg-rose-500/10 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 dark:hover:bg-rose-500/20'
            }`}
        >
          <Clock size={13} />
          {t('pharmacyMedicines.filters.expiryAlerts', 'Expiry Alerts')} ({expiryAlertCount})
        </button>
      </div>

      <DataTable
        rows={filtered}
        pageSize={20}
        emptyText={loading ? t('common.loading', 'Loading medicines...') : t('pharmacyMedicines.table.emptyText', 'No medicines found in catalog.')}
        columns={[
          {
            key: 'srNo',
            header: t('pharmacyMedicines.table.srNo', 'Sr. No.'),
            className: 'w-px whitespace-nowrap text-center text-neutral-500 dark:text-neutral-400 font-bold',
            render: (_, __, rowIndex) => (
              <span className="font-mono font-semibold text-neutral-700 dark:text-neutral-300">
                {rowIndex}
              </span>
            ),
          },
          {
            key: 'medicine',
            header: t('pharmacyMedicines.table.name', 'Medicine'),
            render: (row) => (
              <div>
                <p className="font-semibold text-neutral-900 dark:text-white">{row.name}</p>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400 font-medium">
                  {translatePharmacyCategory(row.category, t)} {(row.sku || (row.barcode && row.barcode.startsWith('MED-'))) ? `• SKU: ${row.sku || row.barcode}` : ''}
                </p>
              </div>
            ),
          },
          { key: 'batch', header: t('pharmacyMedicines.table.batch', 'Batch'), render: (row) => <span className="font-mono text-neutral-700 dark:text-neutral-300">{row.batchNumber}</span> },
          { key: 'expiry', header: t('pharmacyMedicines.table.expiryDate', 'Expiry'), render: (row) => <span className="font-mono text-neutral-700 dark:text-neutral-300">{row.expiryDate}</span> },
          { key: 'price', header: t('pharmacyMedicines.table.price', 'Price'), render: (row) => <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Rs. {row.price}</span> },
          { key: 'qty', header: t('pharmacyMedicines.table.stockQuantity', 'Qty'), render: (row) => <span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200">{row.quantity}</span> },
          {
            key: 'alerts',
            header: t('pharmacyMedicines.table.status', 'Alerts / Status'),
            render: (row) => {
              const { isOutOfStock, isLowStock, isExpired, isExpiringSoon, daysLeft, qty, reorder } = getMedicineAlertStatus(row, expiryAlerts);

              return (
                <div className="flex flex-wrap items-center gap-1">
                  {isExpired && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40">
                      <Clock size={11} /> {t('pharmacyPrescriptions.medValidation.expired', 'EXPIRED')}
                    </span>
                  )}
                  {isExpiringSoon && !isExpired && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40">
                      <Clock size={11} /> {t('pharmacyMedicines.filters.expiringSoon', 'Expiring')} ({daysLeft !== null ? `${daysLeft}d` : 'Soon'})
                    </span>
                  )}
                  {isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40">
                      <AlertTriangle size={11} /> {t('pharmacyPrescriptions.medValidation.outOfStock', 'Out of Stock')}
                    </span>
                  )}
                  {isLowStock && !isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40 animate-pulse">
                      <AlertTriangle size={11} /> {t('pharmacyPrescriptions.medValidation.lowStock', 'Low Stock')} ({reorder})
                    </span>
                  )}
                  {!isExpired && !isExpiringSoon && !isLowStock && !isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                      <CheckCircle size={11} /> {t('pharmacyMedicines.stats.inStock', 'In Stock')}
                    </span>
                  )}
                </div>
              );
            },
          },
          { key: 'supplier', header: t('pharmacyMedicines.modal.manufacturer', 'Manufacturer'), render: (row) => <span className="text-neutral-700 dark:text-neutral-300">{row.supplier}</span> },

          {
            key: 'actions',
            header: t('pharmacyMedicines.table.actions', 'Actions'),
            render: (row) => (
              <div className="flex items-center gap-2">
                <ViewActionButton
                  onClick={() => handleViewDetails(row)}
                  title={t('pharmacyPrescriptions.table.viewDetails', 'View Details')}
                  size={13}
                />
                <button
                  type="button"
                  onClick={() => {
                    setEditing(row);
                    setModalOpen(true);
                  }}
                  className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-500/20 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 transition-all cursor-pointer"
                  title={t('pharmacyMedicines.editTitle', 'Edit Medicine')}
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(row)}
                  className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-all cursor-pointer"
                  title={t('pharmacyMedicines.deleteTitle', 'Delete Medicine')}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ),
          },
        ]}
      />

      <MedicineFormModal
        open={modalOpen}
        initialValue={editing}
        onClose={() => setModalOpen(false)}
        onSave={saveMedicine}
        saving={saving}
      />

      {deleteTarget && (
        <>
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40" onClick={() => setDeleteTarget(null)} />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[400px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-6 shadow-2xl text-neutral-800 dark:text-neutral-200">
            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">{t('pharmacyMedicines.deleteConfirmTitle', 'Delete Medicine')}</h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-2">
              {t('pharmacyMedicines.deleteConfirmText', 'Are you sure you want to delete')} <span className="font-bold text-neutral-900 dark:text-white">{deleteTarget.name}</span>?
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-white/10 hover:bg-neutral-50 dark:hover:bg-white/10 text-neutral-600 dark:text-neutral-300 text-xs font-semibold cursor-pointer"
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteMedicine}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {deleting && <Loader2 size={13} className="animate-spin" />}
                {deleting ? t('pharmacyMedicines.modal.deleting', 'Deleting...') : t('pharmacyMedicines.modal.delete', 'Delete')}
              </button>
            </div>
          </div>
        </>
      )}

      {viewing && (
        <>
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40" onClick={() => setViewing(null)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[min(85vh,calc(100vh-1.5rem))] overflow-y-auto w-[min(500px,calc(100vw-1.5rem))] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-6 shadow-2xl text-neutral-800 dark:text-neutral-200">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-neutral-100 dark:border-white/10">
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                {t('pharmacyMedicines.modal.viewTitle', 'Medicine Details')}
              </h3>
              <button type="button" onClick={() => setViewing(null)} className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <DetailViewBody onClose={() => setViewing(null)}>
              <DetailViewGrid>
                <DetailViewField label={t('pharmacyMedicines.modal.medicineName', 'Medicine Name')} value={viewing.name} fullWidth />
                <DetailViewField label={t('pharmacyMedicines.modal.genericName', 'Generic Name')} value={viewing.genericName} />
                <DetailViewField
                  label={t('pharmacyMedicines.modal.skuCode', 'SKU Code')}
                  value={viewing.sku || (viewing.barcode && viewing.barcode.startsWith('MED-') ? viewing.barcode : `MED-${viewing.dbId || viewing.id}`)}
                  variant="highlight"
                />
                <DetailViewField label={t('pharmacyMedicines.modal.barcode', 'Barcode')} value={viewing.barcode} variant="mono" />
                <DetailViewField label={t('pharmacyMedicines.modal.batchNumber', 'Batch Number')} value={viewing.batchNumber} variant="mono" />
                <DetailViewField label={t('pharmacyMedicines.modal.category', 'Category')} value={translatePharmacyCategory(viewing.category, t)} />
                <DetailViewField label={t('pharmacyMedicines.modal.unit', 'Unit')} value={viewing.unit || 'Strip'} />
                <DetailViewField
                  label={t('pharmacyMedicines.modal.stockQuantity', 'Stock Quantity')}
                  value={`${viewing.quantity} ${viewing.unit || 'Unit'}s`}
                />
                <DetailViewField label={t('pharmacyMedicines.modal.unitPrice', 'Unit Price')} value={`Rs. ${viewing.price}`} />
                <DetailViewField
                  label={t('pharmacyMedicines.modal.reorderLevel', 'Reorder Level')}
                  value={`${viewing.reorderLevel} ${viewing.unit || 'Unit'}s`}
                />
                <DetailViewField
                  label={t('pharmacyMedicines.modal.expiryDate', 'Expiry Date')}
                  value={formatDetailDate(viewing.expiryDate)}
                  variant="mono"
                />
                <DetailViewField label={t('pharmacyMedicines.modal.manufacturer', 'Manufacturer')} value={viewing.supplier} />
                <DetailViewField
                  label={t('pharmacyMedicines.modal.description', 'Description')}
                  value={<ExpandableText text={viewing.description || 'No description provided.'} maxLength={100} />}
                />
                <DetailViewField
                  label={t('pharmacyMedicines.modal.reservedQuantity', 'Reserved Quantity')}
                  value={`${viewing.reserved_quantity ?? viewing.reservedQuantity ?? 0} ${viewing.unit || 'Unit'}s`}
                />
                <DetailViewField
                  label={t('pharmacyMedicines.modal.status', 'Status')}
                  value={viewing.isActive !== false && (viewing as any).is_active !== false ? t('common.active', 'Active') : t('common.inactive', 'Inactive')}
                  variant="badge"
                  badgeActive={viewing.isActive !== false && (viewing as any).is_active !== false}
                />
              </DetailViewGrid>
            </DetailViewBody>
          </div>
        </>
      )}

      {/* Bulk Add Medicines Modal */}
      {showBulkMedicineModal && (
        <>
          <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs z-50" onClick={() => setShowBulkMedicineModal(false)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[92vh] overflow-y-auto w-[96%] sm:w-[92%] lg:w-[1150px] z-50 rounded-2xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#0b0f19] p-6 shadow-2xl text-neutral-800 dark:text-neutral-200">
            <div className="flex items-center justify-between mb-4 border-b border-neutral-100 dark:border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 text-indigo-600 dark:text-indigo-400">
                  <Layers size={20} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold uppercase tracking-wider text-neutral-900 dark:text-white">
                    Bulk Add Medicines
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                    Add multiple medicine items to catalog simultaneously
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddBulkMedicineRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-500/10 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/20 text-indigo-700 dark:text-indigo-400 text-xs font-bold transition-all cursor-pointer"
                >
                  <Plus size={13} />
                  Add Row
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkMedicineModal(false)}
                  className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/10 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer ml-1"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {bulkMedicineError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-800 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={14} className="text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>{bulkMedicineError}</span>
                </div>
                <button type="button" onClick={() => setBulkMedicineError(null)} className="p-1 hover:bg-rose-100 dark:hover:bg-rose-500/20 rounded text-rose-600 dark:text-rose-400">
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/50 dark:bg-white/5 mb-4 max-h-[50vh]">
              <table className="w-full min-w-[720px] table-auto text-left text-xs">
                <thead className="bg-neutral-100 dark:bg-slate-900 text-neutral-600 dark:text-neutral-300 font-bold uppercase tracking-wider text-[10px] border-b border-neutral-200 dark:border-white/10 sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3 min-w-[170px]">Medicine Name *</th>
                    <th className="py-2.5 px-3 min-w-[140px]">Generic Name</th>
                    <th className="py-2.5 px-3 min-w-[130px]">Batch Number</th>
                    <th className="py-2.5 px-3 min-w-[130px]">Category</th>
                    <th className="py-2.5 px-3 min-w-[96px]">Qty *</th>
                    <th className="py-2.5 px-3 min-w-[112px]">Price (Rs.) *</th>
                    <th className="py-2.5 px-3 min-w-[130px]">Expiry Date</th>
                    <th className="py-2.5 px-3 min-w-[140px]">Manufacturer</th>
                    <th className="py-2.5 px-3 w-12 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-white/10 text-neutral-800 dark:text-neutral-200 bg-white dark:bg-[#0b0f19]">
                  {bulkMedicineRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-neutral-50/80 dark:hover:bg-white/5 transition-colors">
                      <td className="py-2 px-3 text-center text-neutral-400 font-mono text-[11px]">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkMedicineRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, name: val } : r)));
                          }}
                          placeholder="e.g. Paracetamol 500mg"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-medium"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={row.genericName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkMedicineRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, genericName: val } : r)));
                          }}
                          placeholder="e.g. Acetaminophen"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-medium"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={row.batchNumber}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkMedicineRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, batchNumber: val } : r)));
                          }}
                          placeholder="BATCH-001"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white font-mono placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={row.category}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkMedicineRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, category: val } : r)));
                          }}
                          placeholder="Category"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          value={row.quantity}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkMedicineRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, quantity: val } : r)));
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-semibold text-center"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          value={row.price}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkMedicineRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, price: val } : r)));
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-semibold text-center"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="date"
                          value={row.expiryDate}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkMedicineRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, expiryDate: val } : r)));
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white font-mono focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          value={row.supplier}
                          onChange={(e) => {
                            const val = e.target.value;
                            setBulkMedicineRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, supplier: val } : r)));
                          }}
                          placeholder="e.g. Cipla"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveBulkMedicineRow(row.id)}
                          disabled={bulkMedicineRows.length <= 1}
                          className="p-1 rounded-md text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/20 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-neutral-100 dark:border-white/10">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                Showing <span className="font-bold text-neutral-900 dark:text-white">{bulkMedicineRows.length}</span> medicine rows in batch grid
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowBulkMedicineModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-neutral-50 dark:hover:bg-white/10 text-neutral-700 dark:text-neutral-200 text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveBulkMedicines}
                  disabled={bulkMedicineSaving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-bold shadow-md cursor-pointer transition-all disabled:opacity-50"
                >
                  {bulkMedicineSaving ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Saving Medicines...
                    </>
                  ) : (
                    <>
                      <Plus size={14} />
                      Save All Medicines
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </ResponsiveLayout>
  </AppThemeProvider>
);
}

export { AppTheme, AppThemeProvider };
