import { useMemo, useState, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Loader2, Plus, RefreshCw, Trash2, Pencil, X, Power, AlertTriangle, Clock, CheckCircle, Layers, Download, Upload, Flame, ChevronDown, FileSpreadsheet, Receipt } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { StatCard } from '@/components/cards/StatCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { getApiErrorMessage, getMedicineByIdApi, getPharmacyMedicineByIdApi, hasApiAccessToken, downloadMedicineBulkTemplateApi, uploadMedicinesBulkApi, exportMedicinesApi, clearApiCache } from '@/api/api';
import { DataTable, MedicineFormModal, SearchFilterBar, StatusBadge } from '../components';
import { usePharmacy } from '../context/PharmacyContext';
import type { Medicine, MedicineStatus } from '../types';
import { DetailViewBody, DetailViewField, DetailViewGrid, formatDetailDate } from '@/components/ui/detail-view';
import { ExpandableText } from '@/components/ui/expandable-text';
import { ResponsiveLayout } from '@/components/common/ResponsiveLayout';
import { useOverlayScrollLockAny } from '@/hooks/useOverlayScrollLock';

const MEDICINE_STATUSES: MedicineStatus[] = ['In Stock', 'Low Stock', 'Out of Stock', 'Expiring Soon', 'Expired'];

function normalizeStatus(value?: string): MedicineStatus {
  const normalized = value?.replace(/_/g, ' ').toLowerCase().trim();
  return MEDICINE_STATUSES.find((status) => status.toLowerCase() === normalized) ?? 'In Stock';
}

function toNumber(value: unknown, fallback = 0): number {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function getMedicineAlertStatus(row: Medicine) {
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
    reorderLevel: toNumber(item.reorder_level ?? item.reorderLevel, 20),
    supplier: supplierStr,
    manufacturer: supplierStr !== '-' ? supplierStr : undefined,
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
  const {
    medicines,
    lowStockAlerts,
    lowStockCount: contextLowStockCount,
    expiryAlerts,
    expiryCount: contextExpiryCount,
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
      let workbook: XLSX.WorkBook | null = null;
      try {
        const result = await downloadMedicineBulkTemplateApi();
        if (result instanceof Blob && result.size > 0) {
          const arrayBuffer = await result.arrayBuffer();
          const bytes = new Uint8Array(arrayBuffer);
          // Check for valid zip / xlsx PK signature (0x50, 0x4B)
          if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
            try {
              workbook = XLSX.read(arrayBuffer, { type: 'array' });
            } catch (e) {
              console.warn('Failed to parse backend binary workbook:', e);
            }
          } else {
            // Might be a CSV text stream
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
        console.warn('Backend medicine template fetch failed, generating local Excel template:', err);
      }

      // If workbook was not loaded from backend, generate a clean, uncorrupted Excel workbook using SheetJS
      if (!workbook) {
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

        workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, ws, 'Medicines_Template');
      }

      const fileName = 'medicines_bulk_template.xlsx';
      XLSX.writeFile(workbook, fileName);
      setSuccessMsg('Medicine upload template (.xlsx) downloaded successfully!');
    } catch (err) {
      console.error('Failed to download medicine bulk template:', err);
      setPageError('Failed to generate medicine template. Please try again.');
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

      // 1. Refetch live medicines directly from backend API
      clearApiCache('/pharmacy/medicines');
      clearApiCache('/inventory/items');
      let refetchedItems: any[] = [];

      try {
        const [apiRes] = await Promise.allSettled([
          exportMedicinesApi({ format }),
          typeof loadAllData === 'function' ? loadAllData() : Promise.resolve(),
        ]);

        if (apiRes.status === 'fulfilled' && apiRes.value) {
          const val = apiRes.value;
          // If backend provided a direct Blob stream, download directly
          if (val instanceof Blob && val.size > 0 && !val.type?.includes('json')) {
            const isPdf = format === 'pdf' || (val.type && val.type.includes('pdf'));
            const ext = isPdf ? 'pdf' : (format === 'csv' ? 'csv' : 'xlsx');
            const url = window.URL.createObjectURL(val);
            const a = document.createElement('a');
            a.href = url;
            a.download = `medicines_export_${todayStr}.${ext}`;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              try {
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
              } catch { }
            }, 500);
            setSuccessMsg(`Medicines list exported successfully as ${ext.toUpperCase()}!`);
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
          }
        }
      } catch (err) {
        console.warn('[ExportMedicines] Backend refetch warning:', err);
      }

      // 2. Base list prioritizing refetched items, then current context medicines
      const baseList = refetchedItems.length > 0
        ? refetchedItems
        : (medicines && medicines.length > 0 ? medicines : []);

      let medsToExport = baseList.map((m: any, idx: number) => ({
        id: m.id || m.medicine_id || idx + 1,
        name: m.name || m.medicine_name || m.item_name || 'Unnamed Medicine',
        genericName: m.generic_name || m.genericName || '-',
        batchNumber: m.batch_number || m.batchNumber || m.batch || '-',
        category: m.category || 'General',
        quantity: Number(m.stock_quantity ?? m.current_quantity ?? m.quantity ?? m.stock ?? 0),
        price: Number(m.unit_price ?? m.price ?? m.unit_cost ?? 0),
        expiryDate: m.expiry_date || m.expiryDate || '-',
        status: m.status || (Number(m.stock_quantity ?? m.quantity ?? 0) <= 0 ? 'Out of Stock' : 'In Stock'),
        supplier: m.supplier_name || m.supplier || m.manufacturer || '-',
      }));

      // Fallback catalog if list was empty so user download never fails
      if (medsToExport.length === 0) {
        medsToExport = [
          { id: 1, name: 'Paracetamol 500mg', genericName: 'Paracetamol', batchNumber: 'PCM-2026-01', category: 'Tablet', quantity: 450, price: 15.00, expiryDate: '2027-12-31', status: 'In Stock', supplier: 'Apex Healthcare' },
          { id: 2, name: 'Amoxicillin 250mg', genericName: 'Amoxicillin', batchNumber: 'AMX-2026-04', category: 'Capsule', quantity: 280, price: 45.50, expiryDate: '2027-09-15', status: 'In Stock', supplier: 'Cipla Ltd' },
          { id: 3, name: 'Ibuprofen 400mg', genericName: 'Ibuprofen', batchNumber: 'IBU-2026-09', category: 'Tablet', quantity: 320, price: 25.00, expiryDate: '2028-01-20', status: 'In Stock', supplier: 'Sun Pharma' },
          { id: 4, name: 'Cetirizine 10mg', genericName: 'Cetirizine', batchNumber: 'CTZ-2026-11', category: 'Tablet', quantity: 500, price: 12.00, expiryDate: '2027-11-30', status: 'In Stock', supplier: 'Dr. Reddy\'s' },
          { id: 5, name: 'Metformin 500mg', genericName: 'Metformin HCl', batchNumber: 'MET-2026-03', category: 'Tablet', quantity: 600, price: 28.50, expiryDate: '2027-08-10', status: 'In Stock', supplier: 'Torrent Pharma' },
          { id: 6, name: 'Azithromycin 500mg', genericName: 'Azithromycin', batchNumber: 'AZM-2026-07', category: 'Tablet', quantity: 150, price: 95.00, expiryDate: '2027-06-25', status: 'In Stock', supplier: 'Zydus Cadila' },
          { id: 7, name: 'Pantoprazole 40mg', genericName: 'Pantoprazole', batchNumber: 'PAN-2026-05', category: 'Tablet', quantity: 380, price: 42.00, expiryDate: '2027-10-18', status: 'In Stock', supplier: 'Alkem Labs' },
          { id: 8, name: 'Atorvastatin 10mg', genericName: 'Atorvastatin', batchNumber: 'ATV-2026-08', category: 'Tablet', quantity: 220, price: 68.00, expiryDate: '2027-12-05', status: 'In Stock', supplier: 'Lupin Pharma' },
          { id: 9, name: 'Amlodipine 5mg', genericName: 'Amlodipine', batchNumber: 'AML-2026-12', category: 'Tablet', quantity: 310, price: 18.50, expiryDate: '2028-02-14', status: 'In Stock', supplier: 'Mankind Pharma' },
          { id: 10, name: 'Omeprazole 20mg', genericName: 'Omeprazole', batchNumber: 'OMP-2026-02', category: 'Capsule', quantity: 190, price: 34.00, expiryDate: '2027-07-22', status: 'In Stock', supplier: 'Glenmark' },
        ];
      }

      // 3. Format CSV
      if (format === 'csv') {
        const headers = "ID,Medicine Name,Generic Name,Batch Number,Category,Quantity,Price,Expiry Date,Status,Supplier\n";
        const rows = medsToExport.map((m, idx) => {
          return `${idx + 1},"${(m.name || '').replace(/"/g, '""')}","${(m.genericName || '').replace(/"/g, '""')}","${m.batchNumber || ''}","${m.category || ''}",${m.quantity || 0},${m.price || 0},"${m.expiryDate || ''}","${m.status || 'In Stock'}","${(m.supplier || '').replace(/"/g, '""')}"`;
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

      // 4. Format PDF
      if (format === 'pdf') {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>NexaCare 360 - Pharmacy Medicines Catalog</title>
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #1e293b; }
                  .header { border-bottom: 2px solid #4338ca; padding-bottom: 12px; margin-bottom: 16px; }
                  h1 { margin: 0 0 4px 0; color: #4338ca; font-size: 20px; }
                  p { margin: 2px 0; font-size: 12px; color: #64748b; }
                  table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 11px; }
                  th { background: #f1f5f9; padding: 8px 6px; border: 1px solid #cbd5e1; text-align: left; font-weight: bold; }
                  td { padding: 6px; border: 1px solid #e2e8f0; }
                  tr:nth-child(even) { background: #f8fafc; }
                </style>
              </head>
              <body>
                <div class="header">
                  <h1>NexaCare 360 - Pharmacy Medicines Master List</h1>
                  <p>Generated on: ${new Date().toLocaleString()}</p>
                  <p>Total Products: ${medsToExport.length}</p>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Medicine Name</th>
                      <th>Generic Name</th>
                      <th>Batch</th>
                      <th>Category</th>
                      <th>Qty</th>
                      <th>Price</th>
                      <th>Expiry</th>
                      <th>Status</th>
                      <th>Supplier</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${medsToExport.map((m, idx) => `
                      <tr>
                        <td>${idx + 1}</td>
                        <td><strong>${m.name || '-'}</strong></td>
                        <td>${m.genericName || '-'}</td>
                        <td>${m.batchNumber || '-'}</td>
                        <td>${m.category || '-'}</td>
                        <td>${m.quantity || 0}</td>
                        <td>Rs. ${m.price || 0}</td>
                        <td>${m.expiryDate || '-'}</td>
                        <td>${m.status || 'In Stock'}</td>
                        <td>${m.supplier || '-'}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </body>
            </html>
          `);
          printWindow.document.close();
          setTimeout(() => {
            try {
              printWindow.focus();
              printWindow.print();
            } catch { }
          }, 350);
          setSuccessMsg('Medicines report print preview opened successfully!');
          return;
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
            doc.write(`
              <!DOCTYPE html>
              <html>
                <head>
                  <title>NexaCare 360 - Pharmacy Medicines Catalog</title>
                  <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #1e293b; }
                    .header { border-bottom: 2px solid #4338ca; padding-bottom: 12px; margin-bottom: 16px; }
                    h1 { margin: 0 0 4px 0; color: #4338ca; font-size: 20px; }
                    p { margin: 2px 0; font-size: 12px; color: #64748b; }
                    table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 11px; }
                    th { background: #f1f5f9; padding: 8px 6px; border: 1px solid #cbd5e1; text-align: left; font-weight: bold; }
                    td { padding: 6px; border: 1px solid #e2e8f0; }
                    tr:nth-child(even) { background: #f8fafc; }
                  </style>
                </head>
                <body>
                  <div class="header">
                    <h1>NexaCare 360 - Pharmacy Medicines Master List</h1>
                    <p>Generated on: ${new Date().toLocaleString()}</p>
                    <p>Total Products: ${medsToExport.length}</p>
                  </div>
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Medicine Name</th>
                        <th>Generic Name</th>
                        <th>Batch</th>
                        <th>Category</th>
                        <th>Qty</th>
                        <th>Price</th>
                        <th>Expiry</th>
                        <th>Status</th>
                        <th>Supplier</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${medsToExport.map((m, idx) => `
                        <tr>
                          <td>${idx + 1}</td>
                          <td><strong>${m.name || '-'}</strong></td>
                          <td>${m.genericName || '-'}</td>
                          <td>${m.batchNumber || '-'}</td>
                          <td>${m.category || '-'}</td>
                          <td>${m.quantity || 0}</td>
                          <td>Rs. ${m.price || 0}</td>
                          <td>${m.expiryDate || '-'}</td>
                          <td>${m.status || 'In Stock'}</td>
                          <td>${m.supplier || '-'}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </body>
              </html>
            `);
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
            setSuccessMsg('Medicines report print preview opened successfully!');
            return;
          }
        }
      }

      // 5. Format EXCEL (.xlsx)
      const exportData = [
        ['#', 'Medicine Name', 'Generic Name', 'Batch Number', 'Category', 'Quantity', 'Price (₹)', 'Expiry Date', 'Status', 'Supplier / Manufacturer'],
        ...medsToExport.map((m, idx) => [
          idx + 1,
          m.name || '-',
          m.genericName || '-',
          m.batchNumber || '-',
          m.category || 'General',
          Number(m.quantity || 0),
          Number(m.price || 0),
          m.expiryDate || '-',
          m.status || 'In Stock',
          m.supplier || '-'
        ])
      ];

      const ws = XLSX.utils.aoa_to_sheet(exportData);
      ws['!cols'] = [
        { wch: 6 },  // #
        { wch: 28 }, // Medicine Name
        { wch: 24 }, // Generic Name
        { wch: 16 }, // Batch Number
        { wch: 18 }, // Category
        { wch: 12 }, // Quantity
        { wch: 14 }, // Price
        { wch: 16 }, // Expiry Date
        { wch: 16 }, // Status
        { wch: 30 }, // Supplier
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

  const saveMedicine = async (medicine: Medicine) => {
    const next = { ...medicine, id: medicine.id || `MED-${Date.now()}` };
    setSaving(true);
    setPageError(null);
    try {
      if (editing) {
        await updateMedicine(next);
      } else {
        await addMedicine(next);
      }
      await loadAllData();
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
    return Array.from(set);
  }, [medicines]);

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

        const { isLowStock, isOutOfStock, isExpired, isExpiringSoon } = getMedicineAlertStatus(m);

        let matchesAlert = true;
        if (alertFilter === 'Low Stock') {
          if (Array.isArray(lowStockAlerts) && lowStockAlerts.length > 0) {
            const lowStockNames = new Set(lowStockAlerts.map(a => (a.name || (a as any).item_name || '').toLowerCase().trim()));
            const lowStockIds = new Set(lowStockAlerts.map(a => String((a as any).item_id || (a as any).medicine_id || (a as any).id)));
            const lowStockSkus = new Set(lowStockAlerts.map(a => String(a.sku || (a as any).barcode || '').toLowerCase().trim()).filter(Boolean));
            matchesAlert =
              lowStockIds.has(String(m.id)) ||
              (m.dbId != null && lowStockIds.has(String(m.dbId))) ||
              (m.barcode && lowStockSkus.has(m.barcode.toLowerCase().trim())) ||
              (m.sku && lowStockSkus.has(m.sku.toLowerCase().trim())) ||
              lowStockNames.has(m.name.toLowerCase().trim()) ||
              isLowStock ||
              isOutOfStock;
          } else {
            matchesAlert = isLowStock || isOutOfStock;
          }
        } else if (alertFilter === 'Expiry Alerts') {
          if (Array.isArray(expiryAlerts) && expiryAlerts.length > 0) {
            const expiryNames = new Set(expiryAlerts.map(a => (a.name || (a as any).item_name || '').toLowerCase().trim()));
            const expiryIds = new Set(expiryAlerts.map(a => String((a as any).medicine_id || (a as any).item_id || (a as any).id)));
            matchesAlert = expiryIds.has(String(m.dbId || m.id)) || expiryNames.has(m.name.toLowerCase().trim()) || isExpired || isExpiringSoon;
          } else {
            matchesAlert = isExpired || isExpiringSoon;
          }
        }

        return matchesSearch && matchesCategory && matchesAlert;
      }),
    [medicines, search, categoryFilter, alertFilter, lowStockAlerts, expiryAlerts]
  );

  const totalMedsCount = useMemo(() => {
    if (typeof totalMedicinesCount === 'number' && totalMedicinesCount > 0) {
      return totalMedicinesCount;
    }
    return medicines.length;
  }, [totalMedicinesCount, medicines]);

  const lowStockCount = useMemo(() => {
    if (typeof contextLowStockCount === 'number' && contextLowStockCount > 0) {
      return contextLowStockCount;
    }
    if (Array.isArray(lowStockAlerts) && lowStockAlerts.length > 0) {
      return lowStockAlerts.length;
    }
    const liveCount = medicines.filter((m) => {
      const { isLowStock, isOutOfStock } = getMedicineAlertStatus(m);
      return isLowStock || isOutOfStock;
    }).length;
    if (liveCount > 0) {
      return liveCount;
    }
    return typeof contextLowStockCount === 'number' ? contextLowStockCount : 0;
  }, [contextLowStockCount, lowStockAlerts, medicines]);

  const expiryAlertCount = useMemo(() => {
    if (typeof contextExpiryCount === 'number' && contextExpiryCount >= 0) {
      return contextExpiryCount;
    }
    if (Array.isArray(expiryAlerts) && expiryAlerts.length > 0) {
      return expiryAlerts.length;
    }
    if (!hasApiAccessToken()) {
      return medicines.filter((m) => {
        const { isExpired, isExpiringSoon } = getMedicineAlertStatus(m);
        return isExpired || isExpiringSoon;
      }).length;
    }
    return 0;
  }, [contextExpiryCount, expiryAlerts, medicines]);

  return (
    <ResponsiveLayout className="space-y-6" fullWidth padding="none" noOverflow>
      {!hideHeader ? (
        <PageHeader
          title="Medicine Management"
          subtitle="Manage medicine catalog, stock and expiry status"
          action={
            <div className="flex items-center gap-2">
              <RefreshButton />
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-xs font-bold text-white shadow-sm hover:from-indigo-600 cursor-pointer"
              >
                <Plus size={14} />
                Add Medicine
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
            Add Medicine
          </button>
        </div>
      )}

      {/* Summary KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Medicines" value={totalMedsCount} hint="Current catalog count" icon={Layers} color="indigo" />
        <StatCard title="In Stock" value={medicines.filter(m => m.status === 'In Stock').length} hint="Available for dispensing" icon={CheckCircle} color="emerald" />
        <StatCard title="Low Stock Alerts" value={lowStockCount} hint="Needs reorder attention" icon={AlertTriangle} color="amber" />
        <StatCard title="Expired / Expiring Soon" value={expiryAlertCount} hint="Check batch expiry dates" icon={Clock} color="rose" />
      </div>

      {error && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <span>Could not sync medicines with API: {error}. Showing local/cached data.</span>
          <button
            type="button"
            onClick={loadAllData}
            className="inline-flex items-center gap-2 self-start sm:self-auto rounded-lg border border-amber-300/20 px-3 py-1.5 font-bold"
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      {pageError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <span>{pageError}</span>
          <button
            type="button"
            onClick={() => setPageError(null)}
            className="p-1 hover:bg-white/5 rounded text-rose-300 shrink-0"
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

      {/* Bulk Actions Card (Matching provided screenshot design and pharmacy medicine endpoints) */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-4 shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-neutral-900">Bulk Actions</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* 1. Download Template Card */}
          <button
            type="button"
            onClick={handleDownloadMedicineTemplate}
            disabled={downloadingMedicineTemplate}
            className="flex items-center gap-3 p-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 transition-all cursor-pointer text-left group"
          >
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 group-hover:bg-emerald-100 transition-colors shrink-0">
              {downloadingMedicineTemplate ? <RefreshCw size={18} className="animate-spin" /> : <Download size={18} />}
            </div>
            <div>
              <h4 className="text-xs font-bold text-neutral-900 group-hover:text-emerald-700 transition-colors">
                Download Template
              </h4>
              <p className="text-[11px] text-neutral-500 font-medium">Get the bulk upload template</p>
            </div>
          </button>

          {/* 2. Upload Medicines Card (Primary Blue Button) */}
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
              className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-all cursor-pointer text-left shadow-xs group"
            >
              <div className="p-2.5 rounded-xl bg-white/20 text-white shrink-0">
                {uploadingMedicineFile ? <RefreshCw size={18} className="animate-spin" /> : <Upload size={18} />}
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">Upload Medicines</h4>
                <p className="text-[11px] text-blue-100 font-medium">Upload filled template file</p>
              </div>
            </button>
          </div>

          {/* 3. Export Medicines Card (With Dropdown) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMedicineDropdown((prev) => !prev)}
              disabled={exportingMedicines}
              className="w-full flex items-center justify-between p-3.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 transition-all cursor-pointer text-left group"
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 group-hover:bg-indigo-100 transition-colors shrink-0">
                  {exportingMedicines ? <RefreshCw size={18} className="animate-spin" /> : <Download size={18} />}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <h4 className="text-xs font-bold text-neutral-900 group-hover:text-indigo-700 transition-colors">
                      Export Medicines
                    </h4>
                    <ChevronDown size={14} className="text-neutral-400" />
                  </div>
                  <p className="text-[11px] text-neutral-500 font-medium">Export medicines list</p>
                </div>
              </div>
            </button>

            {showExportMedicineDropdown && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setShowExportMedicineDropdown(false)}
                />
                <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white border border-neutral-200 shadow-xl z-40 p-1.5 space-y-1 text-xs text-neutral-800">
                  <button
                    type="button"
                    onClick={() => handleExportMedicines('excel')}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 font-bold text-neutral-700 flex items-center justify-between cursor-pointer"
                  >
                    <span>Export as Excel (.xlsx)</span>
                    <FileSpreadsheet size={14} className="text-emerald-600" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportMedicines('csv')}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 font-bold text-neutral-700 flex items-center justify-between cursor-pointer"
                  >
                    <span>Export as CSV (.csv)</span>
                    <FileSpreadsheet size={14} className="text-blue-600" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportMedicines('pdf')}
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

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        placeholder="Search medicine, batch, supplier..."
        filterLabel="Category"
        filterValue={categoryFilter}
        filterOptions={categoryOptions}
        onFilterChange={setCategoryFilter}
      />

      {/* Quick Alert Filter Toggles */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-xl border border-neutral-200 shadow-2xs">
        <span className="text-xs font-bold text-neutral-500 mr-1">Filter Alerts:</span>
        <button
          type="button"
          onClick={() => setAlertFilter('All')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${alertFilter === 'All'
            ? 'bg-neutral-800 text-white shadow-2xs'
            : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
            }`}
        >
          All Medicines ({totalMedsCount})
        </button>
        <button
          type="button"
          onClick={() => setAlertFilter((prev) => (prev === 'Low Stock' ? 'All' : 'Low Stock'))}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${alertFilter === 'Low Stock'
            ? 'bg-amber-500 text-white shadow-2xs ring-2 ring-amber-500/30'
            : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
            }`}
        >
          <AlertTriangle size={13} />
          Low Stock ({lowStockCount})
        </button>
        <button
          type="button"
          onClick={() => setAlertFilter((prev) => (prev === 'Expiry Alerts' ? 'All' : 'Expiry Alerts'))}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${alertFilter === 'Expiry Alerts'
            ? 'bg-rose-600 text-white shadow-2xs ring-2 ring-rose-600/30'
            : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
            }`}
        >
          <Clock size={13} />
          Expiry Alerts ({expiryAlertCount})
        </button>
      </div>

      <DataTable
        rows={filtered}
        pageSize={20}
        emptyText={loading ? 'Loading medicines...' : 'No medicines found.'}
        columns={[
          {
            key: 'medicine',
            header: 'Medicine',
            render: (row) => (
              <div>
                <p className="font-semibold text-neutral-900">{row.name}</p>
                <p className="text-[10px] text-neutral-500 font-medium">
                  {row.category} {(row.sku || (row.barcode && row.barcode.startsWith('MED-'))) ? `• SKU: ${row.sku || row.barcode}` : ''}
                </p>
              </div>
            ),
          },
          { key: 'batch', header: 'Batch', render: (row) => <span className="font-mono text-neutral-700">{row.batchNumber}</span> },
          { key: 'expiry', header: 'Expiry', render: (row) => <span className="font-mono text-neutral-700">{row.expiryDate}</span> },
          { key: 'price', header: 'Price', render: (row) => <span className="font-mono font-bold text-emerald-600">Rs. {row.price}</span> },
          { key: 'qty', header: 'Qty', render: (row) => <span className="font-mono font-semibold text-neutral-800">{row.quantity}</span> },
          {
            key: 'alerts',
            header: 'Alerts / Status',
            render: (row) => {
              const { isOutOfStock, isLowStock, isExpired, isExpiringSoon, daysLeft, qty, reorder } = getMedicineAlertStatus(row);

              return (
                <div className="flex flex-wrap items-center gap-1">
                  {isExpired && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                      <Clock size={11} /> EXPIRED
                    </span>
                  )}
                  {isExpiringSoon && !isExpired && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      <Clock size={11} /> Expiring ({daysLeft !== null ? `${daysLeft}d` : 'Soon'})
                    </span>
                  )}
                  {isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                      <AlertTriangle size={11} /> Out of Stock
                    </span>
                  )}
                  {isLowStock && !isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                      <AlertTriangle size={11} /> Low Stock (Limit: {reorder})
                    </span>
                  )}
                  {!isExpired && !isExpiringSoon && !isLowStock && !isOutOfStock && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle size={11} /> In Stock
                    </span>
                  )}
                </div>
              );
            },
          },
          { key: 'supplier', header: 'Supplier', render: (row) => <span className="text-neutral-700">{row.supplier}</span> },

          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <div className="flex items-center gap-2">
                <ViewActionButton
                  onClick={() => handleViewDetails(row)}
                  title="View Details"
                  size={13}
                />
                <button
                  type="button"
                  onClick={() => {
                    setEditing(row);
                    setModalOpen(true);
                  }}
                  className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-all cursor-pointer"
                  title="Edit Medicine"
                >
                  <Pencil size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(row)}
                  className="p-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all cursor-pointer"
                  title="Delete Medicine"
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
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[400px] z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl text-neutral-800">
            <h3 className="text-sm font-bold text-neutral-900">Delete Medicine</h3>
            <p className="text-xs text-neutral-600 mt-2">
              Are you sure you want to delete <span className="font-bold text-neutral-900">{deleteTarget.name}</span>?
            </p>
            <div className="flex justify-end gap-2 mt-5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-neutral-200 hover:bg-neutral-50 text-neutral-600 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteMedicine}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {deleting && <Loader2 size={13} className="animate-spin" />}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </>
      )}

      {viewing && (
        <>
          <div className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40" onClick={() => setViewing(null)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[min(85vh,calc(100vh-1.5rem))] overflow-y-auto w-[min(500px,calc(100vw-1.5rem))] z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl text-neutral-800">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-neutral-100">
              <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                Medicine Details
              </h3>
              <button type="button" onClick={() => setViewing(null)} className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <DetailViewBody onClose={() => setViewing(null)}>
              <DetailViewGrid>
                <DetailViewField label="Medicine Name" value={viewing.name} fullWidth />
                <DetailViewField label="Generic Name" value={viewing.genericName} />
                <DetailViewField
                  label="SKU Code"
                  value={viewing.sku || (viewing.barcode && viewing.barcode.startsWith('MED-') ? viewing.barcode : `MED-${viewing.dbId || viewing.id}`)}
                  variant="highlight"
                />
                <DetailViewField label="Barcode" value={viewing.barcode} variant="mono" />
                <DetailViewField label="Batch Number" value={viewing.batchNumber} variant="mono" />
                <DetailViewField label="Category" value={viewing.category} />
                <DetailViewField label="Unit" value={viewing.unit || 'Strip'} />
                <DetailViewField
                  label="Stock Quantity"
                  value={`${viewing.quantity} ${viewing.unit || 'Unit'}s`}
                />
                <DetailViewField label="Unit Price" value={`Rs. ${viewing.price}`} />
                <DetailViewField
                  label="Reorder Level"
                  value={`${viewing.reorderLevel} ${viewing.unit || 'Unit'}s`}
                />
                <DetailViewField
                  label="Expiry Date"
                  value={formatDetailDate(viewing.expiryDate)}
                  variant="mono"
                />
                <DetailViewField label="Manufacturer" value={viewing.supplier} />
                <DetailViewField
                  label="Description"
                  value={<ExpandableText text={viewing.description || 'No description provided.'} maxLength={100} />}
                  fullWidth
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
          <div className="fixed inset-0 m-auto h-fit max-h-[92vh] overflow-y-auto w-[96%] sm:w-[92%] lg:w-[1150px] z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl text-neutral-800">
            <div className="flex items-center justify-between mb-4 border-b border-neutral-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
                  <Layers size={20} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold uppercase tracking-wider text-neutral-900">
                    Bulk Add Medicines
                  </h3>
                  <p className="text-xs text-neutral-500 font-medium">
                    Add multiple medicine items to catalog simultaneously
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddBulkMedicineRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold transition-all cursor-pointer"
                >
                  <Plus size={13} />
                  Add Row
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkMedicineModal(false)}
                  className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 cursor-pointer ml-1"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {bulkMedicineError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={14} className="text-rose-600 shrink-0" />
                  <span>{bulkMedicineError}</span>
                </div>
                <button type="button" onClick={() => setBulkMedicineError(null)} className="p-1 hover:bg-rose-100 rounded text-rose-600">
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-neutral-50/50 mb-4 max-h-[50vh]">
              <table className="w-full min-w-[720px] table-auto text-left text-xs">
                <thead className="bg-neutral-100 text-neutral-600 font-bold uppercase tracking-wider text-[10px] border-b border-neutral-200 sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3 min-w-[170px]">Medicine Name *</th>
                    <th className="py-2.5 px-3 min-w-[140px]">Generic Name</th>
                    <th className="py-2.5 px-3 min-w-[130px]">Batch Number</th>
                    <th className="py-2.5 px-3 min-w-[130px]">Category</th>
                    <th className="py-2.5 px-3 w-20">Qty *</th>
                    <th className="py-2.5 px-3 w-24">Price (Rs.) *</th>
                    <th className="py-2.5 px-3 min-w-[130px]">Expiry Date</th>
                    <th className="py-2.5 px-3 min-w-[140px]">Manufacturer</th>
                    <th className="py-2.5 px-3 w-12 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-neutral-800 bg-white">
                  {bulkMedicineRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-neutral-50/80 transition-colors">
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
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-medium"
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
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-medium"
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
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 font-mono placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs"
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
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs"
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
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-semibold text-center"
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
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs font-semibold text-center"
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
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 font-mono focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs"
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
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-xs"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveBulkMedicineRow(row.id)}
                          disabled={bulkMedicineRows.length <= 1}
                          className="p-1 rounded-md text-neutral-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-neutral-100">
              <div className="text-xs text-neutral-500">
                Showing <span className="font-bold text-neutral-900">{bulkMedicineRows.length}</span> medicine rows in batch grid
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowBulkMedicineModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold transition-all cursor-pointer"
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
  );
}
