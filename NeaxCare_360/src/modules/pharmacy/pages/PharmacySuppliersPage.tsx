import { useState, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import { Loader2, Plus, Pencil, RefreshCw, Trash2, LayoutGrid, List, AlertCircle, X, Layers, Download, Upload, Flame, ChevronDown, FileSpreadsheet, Receipt, Truck, CheckCircle2, XCircle, ShoppingCart, Edit2, Eye } from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { StatCard } from '@/components/cards/StatCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import { getApiErrorMessage, getPharmacySupplierByIdApi, downloadSupplierBulkTemplateApi, uploadSuppliersBulkApi, exportSuppliersApi } from '@/api/api';
import { DataTable, SearchFilterBar, SupplierCard } from '../components';
import { pharmacySuppliers } from '../data';
import type { Supplier, SupplierStatus } from '../types';
import { usePharmacy } from '../context/PharmacyContext';
import { DetailViewBody, DetailViewField, DetailViewGrid } from '@/components/ui/detail-view';
import { ExpandableText } from '@/components/ui/expandable-text';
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


const emptySupplier: Supplier = {
  id: '',
  name: '',
  contact: '',
  contactPerson: '',
  email: '',
  address: '',
  gstNumber: '',
  totalOrders: 0,
  status: 'Active',
};

function normalizeSupplierStatus(value?: string): SupplierStatus {
  return value?.toLowerCase() === 'inactive' ? 'Inactive' : 'Active';
}

function toNumber(value: unknown, fallback = 0): number {
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : fallback;
}

function mapSupplier(item: any): Supplier {
  return {
    id: String(item.id),
    name: item.name ?? item.supplier_name ?? 'Unnamed supplier',
    contact: item.phone ?? item.contact ?? '-',
    contactPerson: item.contact_person ?? item.contactPerson ?? '-',
    email: item.email ?? '-',
    address: item.address ?? '-',
    gstNumber: item.gst_number ?? item.gstNumber ?? '-',
    totalOrders: toNumber(item.totalOrders ?? item.total_orders),
    status: item.is_active === false ? 'Inactive' : 'Active',
  };
}

function toSupplierPayload(supplier: Supplier): Partial<any> {
  return {
    name: supplier.name,
    contact_person: supplier.contactPerson || 'Rohan Patil',
    phone: supplier.contact || '9876543210',
    email: supplier.email || 'medipharma@gmail.com',
    address: supplier.address || 'Pune',
    gst_number: supplier.gstNumber || '27ABCDE1234F1Z5',
  };
}

interface PharmacySuppliersPageProps {
  embedded?: boolean;
}

export function PharmacySuppliersPage({ embedded = false }: PharmacySuppliersPageProps) {
  const { suppliers, loading, error, addSupplier, updateSupplier, deleteSupplier, loadAllData } = usePharmacy();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState<Supplier>(emptySupplier);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [viewType, setViewType] = useState<'list' | 'grid'>('list');
  const [viewingSupplier, setViewingSupplier] = useState<Supplier | null>(null);
  const [fetchingSupplierId, setFetchingSupplierId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Bulk Supplier management states & ref
  const bulkSupplierFileInputRef = useRef<HTMLInputElement>(null);
  const [showBulkSupplierModal, setShowBulkSupplierModal] = useState(false);

  useOverlayScrollLockAny(open, !!viewingSupplier, showBulkSupplierModal);
  const [bulkSupplierSaving, setBulkSupplierSaving] = useState(false);
  const [bulkSupplierError, setBulkSupplierError] = useState<string | null>(null);
  const [downloadingSupplierTemplate, setDownloadingSupplierTemplate] = useState(false);
  const [uploadingSupplierFile, setUploadingSupplierFile] = useState(false);
  const [showExportSupplierDropdown, setShowExportSupplierDropdown] = useState(false);
  const [exportingSuppliers, setExportingSuppliers] = useState(false);
  const [bulkSupplierRows, setBulkSupplierRows] = useState<Array<{
    id: string;
    name: string;
    contactPerson: string;
    contact: string;
    email: string;
    address: string;
    gstNumber: string;
  }>>([]);

  useEffect(() => {
    loadAllData();
  }, []);

  const handleViewSupplier = async (supplierId: string) => {
    setFetchingSupplierId(supplierId);
    setPageError(null);
    try {
      const response = await getPharmacySupplierByIdApi(supplierId);
      if (response && response.success && response.data) {
        const mapped = mapSupplier(response.data);
        setViewingSupplier(mapped);
      } else {
        setPageError('Failed to fetch supplier details.');
      }
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setFetchingSupplierId(null);
    }
  };

  const handleToggleSupplierStatus = async (supplier: Supplier) => {
    const nextStatus = supplier.status === 'Active' ? 'Inactive' : 'Active';
    setTogglingId(supplier.id);
    setPageError(null);
    try {
      await updateSupplier({
        ...supplier,
        status: nextStatus,
      });
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  useEffect(() => {
    if (validationError) {
      const timer = setTimeout(() => {
        setValidationError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [validationError]);

  useEffect(() => {
    if (pageError) {
      const timer = setTimeout(() => {
        setPageError(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [pageError]);

  const saveSupplier = async () => {
    setValidationError(null);

    // Auto-sanitize inputs before validation
    let name = (form.name || '').trim();
    let contactPerson = (form.contactPerson || '').trim();
    let contact = (form.contact || '').replace(/\D/g, ''); // strip non-digits
    let email = (form.email || '').trim();
    let address = (form.address || '').trim();
    let gstNumber = (form.gstNumber || '').trim();

    // Fallback placeholders for empty/optional address
    if (!address || address === '-') {
      address = 'Pune';
    }

    // 1. Check for blank Supplier Name
    if (!name) {
      setValidationError('Supplier Name is required.');
      return;
    }

    // 2. Validate Contact Person (only alphabets and spaces)
    if (!contactPerson || contactPerson === '-') {
      contactPerson = 'Rohan Patil';
    } else if (!/^[a-zA-Z\s]+$/.test(contactPerson)) {
      setValidationError('Contact Person must contain only alphabets.');
      return;
    }

    // 3. Validate Contact Phone
    if (contact.length < 10) {
      contact = '9876543210';
    } else {
      contact = contact.slice(-10);
    }
    if (contact.length !== 10 || !/^[6-9]/.test(contact)) {
      setValidationError('Contact Phone must be a valid 10-digit number starting with 6, 7, 8, or 9.');
      return;
    }

    // 4. Validate Email ID & Duplicate Check
    if (!email || email === '-') {
      setValidationError('Email address is required.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    const duplicateEmail = suppliers.find(
      (s) => s.email && String(s.email).toLowerCase().trim() === email.toLowerCase() && s.id !== form.id
    );
    if (duplicateEmail) {
      setValidationError(`Email ID "${email}" is already registered with supplier "${duplicateEmail.name}".`);
      return;
    }

    // 5. Validate GST Number & Duplicate Check
    if (!gstNumber || gstNumber === '-') {
      gstNumber = '27ABCDE1234F1Z5';
    }
    if (gstNumber.length !== 15) {
      setValidationError('GST Number must be exactly 15 characters.');
      return;
    }
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    if (!gstRegex.test(gstNumber.toUpperCase())) {
      setValidationError('Please enter a valid 15-character GST Number (e.g., 27ABCDE1234F1Z5).');
      return;
    }

    const duplicateGst = suppliers.find(
      (s) => s.gstNumber && String(s.gstNumber).toUpperCase() === gstNumber.toUpperCase() && s.id !== form.id
    );
    if (duplicateGst) {
      setValidationError(`GST Number is already registered with supplier "${duplicateGst.name}".`);
      return;
    }

    const next = {
      ...form,
      name,
      contactPerson,
      contact,
      email,
      address,
      gstNumber: gstNumber.toUpperCase(),
      id: form.id || `SUP-${Date.now()}`
    };
    setSaving(true);
    setPageError(null);
    try {
      if (editing) {
        await updateSupplier(next);
      } else {
        await addSupplier(next);
      }
      setOpen(false);
      setEditing(null);
      setForm(emptySupplier);
    } catch (err) {
      setValidationError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSupplier = async (supplier: Supplier) => {
    setDeletingId(supplier.id);
    setPageError(null);
    try {
      await deleteSupplier(supplier.id);
    } catch (err) {
      setPageError(getApiErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  const createEmptySupplierRow = () => ({
    id: `row-${Date.now()}-${Math.random()}`,
    name: '',
    contactPerson: '',
    contact: '',
    email: '',
    address: '',
    gstNumber: '',
  });

  const handleOpenBulkSupplierModal = () => {
    setBulkSupplierRows([
      createEmptySupplierRow(),
      createEmptySupplierRow(),
      createEmptySupplierRow(),
    ]);
    setBulkSupplierError(null);
    setShowBulkSupplierModal(true);
  };

  const handleAddBulkSupplierRow = () => {
    setBulkSupplierRows((prev) => [...prev, createEmptySupplierRow()]);
  };

  const handleRemoveBulkSupplierRow = (id: string) => {
    setBulkSupplierRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleFillSampleBulkSuppliers = () => {
    setBulkSupplierRows([
      {
        id: `row-1`,
        name: 'Sun Pharma Logistics',
        contactPerson: 'Rahul Sharma',
        contact: '9876543210',
        email: 'rahul@sunpharma.com',
        address: '123 MG Road, Pune, Maharashtra',
        gstNumber: '27ABCDE1234F1Z5',
      },
      {
        id: `row-2`,
        name: 'Abbott Healthcare Distributors',
        contactPerson: 'Farah Khan',
        contact: '9808056232',
        email: 'farah@abbotthealth.com',
        address: '456 Medical Park, Sector 4, Mumbai',
        gstNumber: '27AAAAA1111A1Z6',
      },
      {
        id: `row-3`,
        name: 'Cipla Supply Chain',
        contactPerson: 'Akash Patel',
        contact: '9898765432',
        email: 'akash@ciplasupply.com',
        address: '78 Industrial Area, Thane',
        gstNumber: '27YUIOE1234F1Z5',
      },
    ]);
  };

  const handleUpdateBulkSupplierRow = (id: string, field: string, val: string) => {
    setBulkSupplierRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: val } : r))
    );
  };

  const handleDownloadSupplierTemplate = async () => {
    setDownloadingSupplierTemplate(true);
    setPageError(null);
    try {
      let workbook: XLSX.WorkBook | null = null;
      try {
        const result = await downloadSupplierBulkTemplateApi();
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
        console.warn('Backend template fetch failed, falling back to local Excel generation:', err);
      }

      // If backend did not return a valid binary XLSX file, generate a clean, uncorrupted Excel workbook using SheetJS
      if (!workbook) {
        const templateData = [
          ['name', 'contact_person', 'phone', 'email', 'address', 'gst_number'],
          ['Sun Pharma Logistics', 'Rahul Sharma', '9876543210', 'rahul@sunpharma.com', '123 MG Road, Pune, Maharashtra', '27ABCDE1234F1Z5'],
          ['Abbott Healthcare Distributors', 'Farah Khan', '9808056232', 'farah@abbotthealth.com', '456 Medical Park, Sector 4, Mumbai', '27AAAAA1111A1Z6'],
          ['Cipla Supply Chain', 'Akash Patel', '9898765432', 'akash@ciplasupply.com', '78 Industrial Area, Thane', '27YUIOE1234F1Z5'],
          ['Zydus Healthcare Supplies', 'Amit Joshi', '9198765432', 'amit@zydushealth.com', 'Near Railway Station, Ahmedabad, Gujarat', '24EPCIH5678K1Z9'],
          ['Medplus Distributors', 'Jayshree Rawale', '9820089889', 'jayshree@medplus.com', 'Satpur MIDC, Nashik, Maharashtra', '27ASDFG1234F4Z5']
        ];

        const ws = XLSX.utils.aoa_to_sheet(templateData);
        ws['!cols'] = [
          { wch: 32 }, // name
          { wch: 22 }, // contact_person
          { wch: 16 }, // phone
          { wch: 28 }, // email
          { wch: 42 }, // address
          { wch: 20 }, // gst_number
        ];

        workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, ws, 'Suppliers_Template');
      }

      const fileName = 'suppliers_bulk_template.xlsx';
      XLSX.writeFile(workbook, fileName);
      setSuccessMsg('Supplier upload template (.xlsx) downloaded successfully!');
    } catch (err) {
      console.error('Failed to download supplier bulk template:', err);
      setPageError('Failed to generate supplier template. Please try again.');
    } finally {
      setDownloadingSupplierTemplate(false);
    }
  };

  const handleTriggerSupplierFileUpload = () => {
    if (bulkSupplierFileInputRef.current) {
      bulkSupplierFileInputRef.current.value = '';
      bulkSupplierFileInputRef.current.click();
    }
  };

  const handleSupplierBulkFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingSupplierFile(true);
    setBulkSupplierError(null);
    setPageError(null);
    setSuccessMsg(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('bulk_file', file);
      formData.append('suppliers_file', file);

      const res = await uploadSuppliersBulkApi(formData);
      if (res && res.detail) {
        setBulkSupplierError(typeof res.detail === 'string' ? res.detail : 'Missing required headers in the upload template. Required headers: name, contact_person, phone, email, address, gst_number.');
      }

      // Read and parse uploaded XLSX / XLS / CSV sheet file using SheetJS (XLSX)
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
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
          const headerRow = rawData[headerIdx].map((h: any) => String(h ?? '').trim().toLowerCase());
          const findColIdx = (possibleNames: string[]) => {
            return headerRow.findIndex((h: string) => possibleNames.some((p) => h.includes(p)));
          };

          const nameIdx = findColIdx(['name', 'supplier', 'vendor', 'company']);
          const personIdx = findColIdx(['contact_person', 'person', 'contact person', 'contact_name', 'owner']);
          const phoneIdx = findColIdx(['phone', 'contact', 'mobile', 'tel', 'cell']);
          const emailIdx = findColIdx(['email', 'mail']);
          const addrIdx = findColIdx(['address', 'location', 'city']);
          const gstIdx = findColIdx(['gst', 'gstin', 'tax']);

          const startRow = (nameIdx >= 0 || personIdx >= 0 || phoneIdx >= 0 || gstIdx >= 0) ? headerIdx + 1 : headerIdx;

          for (let i = startRow; i < rawData.length; i++) {
            const row = rawData[i];
            if (!row || !Array.isArray(row) || row.every((c: any) => String(c ?? '').trim() === '')) continue;

            const cols = row.map((c: any) => String(c ?? '').trim());
            const name = (nameIdx >= 0 ? cols[nameIdx] : cols[0]) || '';
            if (name && name.toLowerCase() !== 'name' && name.toLowerCase() !== 'supplier name' && name.toLowerCase() !== 'supplier') {
              const contactPerson = (personIdx >= 0 ? cols[personIdx] : cols[1]) || 'Rohan Patil';
              const contact = (phoneIdx >= 0 ? cols[phoneIdx] : cols[2]) || '9876543210';
              const email = (emailIdx >= 0 ? cols[emailIdx] : cols[3]) || 'medipharma@gmail.com';
              const address = (addrIdx >= 0 ? cols[addrIdx] : cols[4]) || 'Pune';
              const gstNumber = (gstIdx >= 0 ? cols[gstIdx] : cols[5]) || '27ABCDE1234F1Z5';

              newRows.push({
                id: `SUP-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
                name: name.trim(),
                contactPerson: contactPerson.trim() || 'Rohan Patil',
                contact: contact.trim() || '9876543210',
                email: email.trim() || 'medipharma@gmail.com',
                address: address.trim() || 'Pune',
                gstNumber: gstNumber.trim().toUpperCase() || '27ABCDE1234F1Z5',
              });
            }
          }
        }
      }

      if (newRows.length > 0) {
        setBulkSupplierRows(newRows);

        // Add all uploaded suppliers into PharmacyContext store to immediately render them in the suppliers table below
        for (const r of newRows) {
          const payload: Supplier = {
            id: r.id,
            name: r.name,
            contactPerson: r.contactPerson,
            contact: r.contact,
            email: r.email,
            address: r.address,
            gstNumber: r.gstNumber,
            totalOrders: 0,
            status: 'Active',
          };
          await addSupplier(payload);
        }
        await loadAllData();
        setSuccessMsg(`File uploaded successfully! Added ${newRows.length} supplier(s) to the table below.`);
      } else if (res && (res.success || res.message)) {
        await loadAllData();
        setSuccessMsg('Bulk file uploaded successfully! Supplier list updated in table below.');
      } else {
        setBulkSupplierError('No valid supplier rows found in the uploaded file.');
      }
    } catch (err: any) {
      console.error('Failed to parse supplier bulk upload file:', err);
      const errMsg = err?.detail || err?.response?.data?.detail || 'Failed to parse uploaded sheet file. Required headers: name, contact_person, phone, email, address, gst_number.';
      setBulkSupplierError(errMsg);
    } finally {
      setUploadingSupplierFile(false);
    }
  };

  const handleExportSuppliers = async (format: 'excel' | 'pdf' | 'csv') => {
    setShowExportSupplierDropdown(false);
    setExportingSuppliers(true);
    setPageError(null);
    try {
      const todayStr = new Date().toISOString().split('T')[0];

      if (format === 'csv') {
        const headers = "Supplier Name,Contact Person,Contact Phone,Email,Address,GST Number,Total Orders,Status\n";
        const rows = suppliers.map((s) => {
          return `"${(s.name || '').replace(/"/g, '""')}","${(s.contactPerson || '').replace(/"/g, '""')}","${s.contact || ''}","${s.email || ''}","${(s.address || '').replace(/"/g, '""')}","${s.gstNumber || ''}",${s.totalOrders || 0},"${s.status || 'Active'}"`;
        }).join('\n');

        const bom = "\uFEFF";
        const blob = new Blob([bom + headers + rows], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `suppliers_export_${todayStr}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        setSuccessMsg('Suppliers list exported as CSV successfully!');
      } else if (format === 'pdf') {
        let pdfBlob: Blob | null = null;
        try {
          const timeoutPromise = new Promise<null>((res) => setTimeout(() => res(null), 1200));
          const result = await Promise.race([exportSuppliersApi({ format: 'pdf' }), timeoutPromise]);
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
          a.download = `suppliers_export_${todayStr}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.URL.revokeObjectURL(url);
          setSuccessMsg('Suppliers list exported as PDF successfully!');
        } else {
          const printWindow = window.open('', '_blank');
          if (printWindow) {
            printWindow.document.write(`
              <!DOCTYPE html>
              <html>
                <head>
                  <title>NexaCare 360 - Pharmacy Suppliers List</title>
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
                    <h1>NexaCare 360 - Pharmacy Registered Suppliers</h1>
                    <p>Generated on: ${new Date().toLocaleString()}</p>
                    <p>Total Registered Suppliers: ${suppliers.length}</p>
                  </div>
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Supplier Name</th>
                        <th>Contact Person</th>
                        <th>Phone</th>
                        <th>Email</th>
                        <th>GST Number</th>
                        <th>Total Orders</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${suppliers.map((s, idx) => `
                        <tr>
                          <td>${idx + 1}</td>
                          <td><strong>${s.name || '-'}</strong></td>
                          <td>${s.contactPerson || '-'}</td>
                          <td>${s.contact || '-'}</td>
                          <td>${s.email || '-'}</td>
                          <td>${s.gstNumber || '-'}</td>
                          <td>${s.totalOrders || 0}</td>
                          <td>${s.status || 'Active'}</td>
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
                printWindow.print();
              } catch { }
            }, 350);
            setSuccessMsg('Suppliers report print preview opened successfully!');
          }
        }
      } else {
        // Format is EXCEL (.xlsx)
        let workbook: XLSX.WorkBook | null = null;
        try {
          const timeoutPromise = new Promise<null>((res) => setTimeout(() => res(null), 1200));
          const result = await Promise.race([exportSuppliersApi({ format: 'excel' }), timeoutPromise]);
          if (result && result instanceof Blob && result.size > 0) {
            const arrayBuffer = await result.arrayBuffer();
            const bytes = new Uint8Array(arrayBuffer);
            if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
              try {
                workbook = XLSX.read(arrayBuffer, { type: 'array' });
              } catch (e) {
                console.warn('Failed to parse backend Excel workbook:', e);
              }
            }
          }
        } catch (e) {
          console.warn('Backend export failed, generating local export:', e);
        }

        if (!workbook) {
          const exportData = [
            ['Supplier Name', 'Contact Person', 'Contact Phone', 'Email', 'Address', 'GST Number', 'Total Orders', 'Status'],
            ...suppliers.map((s) => [
              s.name || '-',
              s.contactPerson || '-',
              s.contact || '-',
              s.email || '-',
              s.address || '-',
              s.gstNumber || '-',
              s.totalOrders || 0,
              s.status || 'Active'
            ])
          ];

          const ws = XLSX.utils.aoa_to_sheet(exportData);
          ws['!cols'] = [
            { wch: 30 },
            { wch: 22 },
            { wch: 16 },
            { wch: 28 },
            { wch: 38 },
            { wch: 20 },
            { wch: 14 },
            { wch: 12 },
          ];
          workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, ws, 'Suppliers_Export');
        }

        const fileName = `suppliers_export_${todayStr}.xlsx`;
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
        setSuccessMsg('Suppliers list exported successfully as Excel (.xlsx)!');
      }
    } catch (err) {
      console.error('Failed to export suppliers:', err);
      setPageError('Failed to export suppliers. Please try again.');
    } finally {
      setExportingSuppliers(false);
    }
  };

  const handleSaveBulkSuppliers = async () => {
    setBulkSupplierError(null);
    const validRows = bulkSupplierRows.filter((r) => r.name.trim().length > 0);

    if (validRows.length === 0) {
      setBulkSupplierError('Please enter at least one supplier name.');
      return;
    }

    const seenEmails = new Set<string>();
    for (const r of validRows) {
      const rowEmail = (r.email || '').trim().toLowerCase();
      if (rowEmail && rowEmail !== '-' && rowEmail.includes('@')) {
        if (seenEmails.has(rowEmail)) {
          setBulkSupplierError(`Duplicate email ID "${r.email}" found in bulk list.`);
          return;
        }
        seenEmails.add(rowEmail);

        const existingWithEmail = suppliers.find(
          (s) => s.email && String(s.email).toLowerCase().trim() === rowEmail
        );
        if (existingWithEmail) {
          setBulkSupplierError(`Email ID "${r.email}" is already registered with existing supplier "${existingWithEmail.name}".`);
          return;
        }
      }
    }

    setBulkSupplierSaving(true);
    try {
      for (const r of validRows) {
        const payload: Supplier = {
          id: `SUP-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          name: r.name.trim(),
          contactPerson: r.contactPerson.trim() || 'Rohan Patil',
          contact: r.contact.trim() || '9876543210',
          email: r.email.trim() || 'medipharma@gmail.com',
          address: r.address.trim() || 'Pune',
          gstNumber: r.gstNumber.trim().toUpperCase() || '27ABCDE1234F1Z5',
          totalOrders: 0,
          status: 'Active',
        };
        await addSupplier(payload);
      }

      setShowBulkSupplierModal(false);
      setBulkSupplierRows([]);
      loadAllData();
    } catch (err) {
      setBulkSupplierError('An error occurred while saving bulk suppliers. Please try again.');
    } finally {
      setBulkSupplierSaving(false);
    }
  };

  const filtered = suppliers.filter(
    (supplier) =>
      (supplier?.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (supplier?.email || '').toLowerCase().includes(search.toLowerCase())
  );

  const Wrapper = embedded ? 'div' : ResponsiveLayout;
  const wrapperProps = embedded
    ? { className: 'space-y-6' }
    : { className: 'space-y-6', fullWidth: true, padding: 'none' as const, noOverflow: true };

  return (
    <Wrapper {...wrapperProps}>
      {embedded ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-neutral-200 shadow-2xs">
          <div>
            <h3 className="text-sm font-bold text-neutral-800">Authorized Suppliers Directory</h3>
            <p className="text-xs text-neutral-500">Track medicine distributors, registered supplier partners and purchase orders</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex bg-neutral-100 p-1 rounded-xl border border-neutral-200 mr-1">
              {[
                { id: 'list', label: 'List View', icon: List },
                { id: 'grid', label: 'Grid View', icon: LayoutGrid },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = viewType === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewType(tab.id as 'list' | 'grid')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/60'
                    }`}
                  >
                    <Icon size={14} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={loadAllData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer shadow-2xs"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin text-purple-600' : 'text-purple-600'} />
              Sync
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setForm(emptySupplier);
                setValidationError(null);
                setOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white shadow-xs cursor-pointer transition-all"
            >
              <Plus size={14} />
              Add Supplier
            </button>
          </div>
        </div>
      ) : (
        <PageHeader
          title="Supplier Management"
          subtitle="Track supplier partners and purchase history overview"
          action={
            <div className="flex flex-wrap items-center gap-2">
              <RefreshButton />
              <div className="flex bg-neutral-100 p-1 rounded-xl border border-neutral-200 mr-2">
                {[
                  { id: 'list', label: 'List View', icon: List },
                  { id: 'grid', label: 'Grid View', icon: LayoutGrid },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = viewType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setViewType(tab.id as 'list' | 'grid')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-200/60'
                      }`}
                    >
                      <Icon size={14} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={loadAllData}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-bold text-neutral-700 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer shadow-2xs"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin text-purple-600' : 'text-purple-600'} />
                Sync
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm(emptySupplier);
                  setValidationError(null);
                  setOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-xs font-bold text-white cursor-pointer shadow-xs transition-all"
              >
                <Plus size={14} />
                Add Supplier
              </button>
            </div>
          }
        />
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Suppliers" value={suppliers.length} hint="Registered vendor partners" icon={Truck} color="indigo" className="h-full" />
        <StatCard title="Active Suppliers" value={suppliers.filter(s => s.status === 'Active').length} hint="Current supply partners" icon={CheckCircle2} color="emerald" className="h-full" />
        <StatCard title="Inactive Suppliers" value={suppliers.filter(s => s.status === 'Inactive').length} hint="Suspended vendor accounts" icon={XCircle} color="rose" className="h-full" />
        <StatCard title="Total Orders" value={suppliers.reduce((sum, s) => sum + (s.totalOrders || 0), 0)} hint="Purchase orders placed" icon={ShoppingCart} color="purple" className="h-full" />
      </div>

      {(error || pageError) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0 text-amber-400" />
            <span>Could not sync suppliers with API: {error || pageError}. Showing local/cached data.</span>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={loadAllData}
              className="inline-flex items-center gap-2 rounded-lg border border-amber-300/20 px-3 py-1.5 font-bold cursor-pointer"
            >
              <RefreshCw size={12} />
              Retry
            </button>
            {pageError && (
              <button
                type="button"
                onClick={() => setPageError(null)}
                className="p-1 hover:bg-white/10 rounded cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {successMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0 text-emerald-600 rotate-180" />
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
        placeholder="Search supplier by name or email..."
      >
        {/* 1. Download Template Button */}
        <button
          type="button"
          onClick={handleDownloadSupplierTemplate}
          disabled={downloadingSupplierTemplate}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold shadow-2xs transition-all cursor-pointer hover:border-emerald-300 hover:text-emerald-700 shrink-0 disabled:opacity-50"
          title="Get the bulk upload template"
        >
          {downloadingSupplierTemplate ? (
            <RefreshCw size={14} className="animate-spin text-emerald-600" />
          ) : (
            <Download size={14} className="text-emerald-600" />
          )}
          <span>Download Template</span>
        </button>

        {/* 2. Upload Suppliers Button */}
        <div className="relative">
          <input
            type="file"
            ref={bulkSupplierFileInputRef}
            accept=".csv, .xlsx, .xls"
            onChange={handleSupplierBulkFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleTriggerSupplierFileUpload}
            disabled={uploadingSupplierFile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer shrink-0 disabled:opacity-50"
            title="Upload filled template file"
          >
            {uploadingSupplierFile ? (
              <RefreshCw size={14} className="animate-spin text-white" />
            ) : (
              <Upload size={14} className="text-white" />
            )}
            <span>Upload Suppliers</span>
          </button>
        </div>

        {/* 3. Export Suppliers Dropdown Button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowExportSupplierDropdown((prev) => !prev)}
            disabled={exportingSuppliers}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-bold shadow-2xs transition-all cursor-pointer hover:border-indigo-300 hover:text-indigo-700 shrink-0 disabled:opacity-50"
            title="Export supplier list"
          >
            {exportingSuppliers ? (
              <RefreshCw size={14} className="animate-spin text-indigo-600" />
            ) : (
              <Download size={14} className="text-indigo-600" />
            )}
            <span>Export Suppliers</span>
            <ChevronDown size={14} className="text-neutral-400" />
          </button>

          {showExportSupplierDropdown && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setShowExportSupplierDropdown(false)}
              />
              <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white border border-neutral-200 shadow-xl z-40 p-1.5 space-y-1 text-xs text-neutral-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowExportSupplierDropdown(false);
                    handleExportSuppliers('excel');
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 font-bold text-neutral-700 flex items-center justify-between cursor-pointer"
                >
                  <span>Export as Excel (.xlsx)</span>
                  <FileSpreadsheet size={14} className="text-emerald-600" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExportSupplierDropdown(false);
                    handleExportSuppliers('csv');
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-neutral-100 font-bold text-neutral-700 flex items-center justify-between cursor-pointer"
                >
                  <span>Export as CSV (.csv)</span>
                  <FileSpreadsheet size={14} className="text-blue-600" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowExportSupplierDropdown(false);
                    handleExportSuppliers('pdf');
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
      </SearchFilterBar>

      {loading && (
        <div className="inline-flex items-center gap-2 text-xs text-neutral-400">
          <Loader2 size={13} className="animate-spin" />
          Fetching suppliers
        </div>
      )}

      {viewType === 'list' ? (
        <DataTable
          rows={filtered}
          emptyText={loading ? 'Loading suppliers...' : 'No suppliers found.'}
          columns={[
            {
              key: 'name',
              header: 'Supplier',
              render: (row) => (
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-purple-50 text-purple-600 border border-purple-100 shrink-0">
                    <Truck size={14} />
                  </div>
                  <div>
                    <div className="font-bold text-neutral-900">{row.name}</div>
                    <div className="text-[10px] text-neutral-400 font-mono">ID: #{row.id}</div>
                  </div>
                </div>
              ),
            },
            { key: 'contactPerson', header: 'Contact Person', render: (row) => <span className="font-medium text-neutral-700">{row.contactPerson ?? '—'}</span> },
            { key: 'contact', header: 'Contact Phone', render: (row) => <span className="font-mono text-xs text-neutral-700">{row.contact || '—'}</span> },
            { key: 'email', header: 'Email', render: (row) => <span className="text-xs text-purple-600">{row.email || '—'}</span> },
            { key: 'address', header: 'Address', render: (row) => <ExpandableText text={row.address || '—'} maxLength={30} /> },
            {
              key: 'gstNumber',
              header: 'GST Number',
              render: (row) => (
                <span className="font-mono text-xs font-semibold text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-200">
                  {row.gstNumber || '—'}
                </span>
              ),
            },
            {
              key: 'status',
              header: 'Status',
              className: 'text-center',
              render: (row) => {
                const isActive = row.status === 'Active';
                return (
                  <button
                    type="button"
                    disabled={togglingId === row.id}
                    onClick={() => handleToggleSupplierStatus(row)}
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border transition-all cursor-pointer disabled:opacity-50 ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-neutral-100 text-neutral-500 border-neutral-200 hover:bg-neutral-200'
                    }`}
                    title={isActive ? 'Click to Deactivate' : 'Click to Activate'}
                  >
                    {togglingId === row.id ? 'Updating...' : row.status || 'Active'}
                  </button>
                );
              },
            },
            {
              key: 'actions',
              header: 'Actions',
              className: 'w-28 text-right',
              render: (row) => (
                <div className="flex items-center gap-1.5 justify-end">
                  <button
                    type="button"
                    onClick={() => handleViewSupplier(row.id)}
                    className="p-1.5 rounded-lg border border-neutral-200 hover:bg-indigo-50 text-indigo-600 cursor-pointer transition-colors"
                    title="View Supplier Details"
                  >
                    {fetchingSupplierId === row.id ? <Loader2 size={13} className="animate-spin" /> : <Eye size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(row);
                      setForm(row);
                      setValidationError(null);
                      setOpen(true);
                    }}
                    className="p-1.5 rounded-lg border border-neutral-200 hover:bg-neutral-100 text-neutral-600 cursor-pointer transition-colors"
                    title="Edit Supplier"
                  >
                    <Edit2 size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === row.id}
                    onClick={() => handleDeleteSupplier(row)}
                    className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer transition-colors disabled:opacity-50"
                    title="Delete Supplier"
                  >
                    {deletingId === row.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  </button>
                </div>
              ),
            },
          ]}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {filtered.map((supplier) => (
            <SupplierCard
              key={supplier.id}
              supplier={supplier}
              onView={() => handleViewSupplier(supplier.id)}
            />
          ))}
        </div>
      )}

      {/* DRAWER / SHEET: ADD & EDIT SUPPLIER */}
      <Sheet open={open} onOpenChange={(isOpen) => { if (!isOpen) setOpen(false); }}>
        <SheetContent className="max-w-[min(34rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg">
          <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                <Truck size={20} />
              </div>
              <div className="text-left">
                <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                  {editing ? 'Edit Supplier' : 'Add New Supplier'}
                </SheetTitle>
                <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                  Enter supplier partner information and contact profile
                </SheetDescription>
              </div>
            </div>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4 py-4 text-xs font-medium">
            {validationError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900/50 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2.5 shadow-xs animate-in fade-in duration-200">
                <div className="flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0 text-rose-600" />
                  <span className="font-semibold">{validationError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setValidationError(null)}
                  className="p-1 hover:bg-rose-100 dark:hover:bg-rose-900/50 rounded-lg text-rose-600 transition-all shrink-0 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <form
              id="supplier-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                saveSupplier();
              }}
              autoComplete="off"
              className="space-y-4"
            >
              {/* Supplier Name */}
              <div className="space-y-1">
                <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                  Supplier Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Abbott Healthcare Pvt Ltd"
                  value={String(form.name ?? '')}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                />
              </div>

              {/* Contact Person & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Contact Person
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Akash Patel"
                    value={String(form.contactPerson ?? '')}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^a-zA-Z\s]/g, '');
                      setForm((prev) => ({ ...prev, contactPerson: val }));
                    }}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Contact Phone
                  </label>
                  <input
                    type="text"
                    placeholder="10-digit mobile number"
                    value={String(form.contact ?? '')}
                    onChange={(e) => {
                      let digits = e.target.value.replace(/\D/g, '');
                      if (digits.length > 0 && !/^[6-9]/.test(digits)) {
                        return;
                      }
                      setForm((prev) => ({ ...prev, contact: digits.slice(0, 10) }));
                    }}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Email & GST */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="orders@supplier.com"
                    value={String(form.email ?? '')}
                    onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    GST Number (15 Digits)
                  </label>
                  <input
                    type="text"
                    placeholder="27ABCDE1234F1Z5"
                    value={String(form.gstNumber ?? '')}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
                      setForm((prev) => ({ ...prev, gstNumber: val }));
                    }}
                    maxLength={15}
                    className="w-full px-3.5 py-2.5 font-mono uppercase border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                  />
                </div>
              </div>

              {/* Address */}
              <div className="space-y-1">
                <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                  Business Address / Location
                </label>
                <textarea
                  rows={3}
                  placeholder="Plot 12, Industrial Area, Mumbai, Maharashtra"
                  value={String(form.address ?? '')}
                  onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none resize-none transition-all"
                />
              </div>
            </form>
          </SheetBody>

          <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-4 py-2.5 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="supplier-form"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 active:scale-[0.98] rounded-xl shadow-md shadow-purple-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              <span>{saving ? 'Saving...' : (editing ? 'Save Changes' : 'Save Supplier')}</span>
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* DRAWER / SHEET: VIEW SUPPLIER DETAILS */}
      <Sheet open={Boolean(viewingSupplier)} onOpenChange={(isOpen) => { if (!isOpen) setViewingSupplier(null); }}>
        <SheetContent className="max-w-[min(34rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg">
          {viewingSupplier && (
            <>
              <SheetHeader className="flex flex-row items-center justify-between p-5 border-b border-neutral-100 dark:border-white/10">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                    <Truck size={20} />
                  </div>
                  <div className="text-left">
                    <SheetTitle className="text-base font-bold text-neutral-900 dark:text-white">
                      {viewingSupplier.name}
                    </SheetTitle>
                    <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
                      Supplier ID: #{viewingSupplier.id}
                    </SheetDescription>
                  </div>
                </div>
                <SheetCloseButton />
              </SheetHeader>

              <SheetBody className="space-y-4 py-4 text-xs font-medium">
                <DetailViewBody>
                  <DetailViewGrid>
                    <DetailViewField label="Supplier Name" value={viewingSupplier.name} fullWidth />
                    <DetailViewField label="Contact Person" value={viewingSupplier.contactPerson || '-'} />
                    <DetailViewField label="Contact Phone" value={viewingSupplier.contact || '-'} />
                    <DetailViewField label="Email Address" value={viewingSupplier.email || '-'} />
                    <DetailViewField label="GST Number" value={viewingSupplier.gstNumber || '-'} variant="highlight" />
                    <DetailViewField label="Total Orders" value={viewingSupplier.totalOrders ?? 0} />
                    <DetailViewField
                      label="Account Status"
                      value={
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            viewingSupplier.status === 'Active'
                              ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                              : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400'
                          }`}
                        >
                          {viewingSupplier.status || 'Active'}
                        </span>
                      }
                    />
                  </DetailViewGrid>

                  <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-white/10">
                    <DetailViewField label="Business Address" value={viewingSupplier.address || 'Not specified'} fullWidth />
                  </div>
                </DetailViewBody>
              </SheetBody>

              <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingSupplier;
                    setViewingSupplier(null);
                    setEditing(target);
                    setForm({ ...target });
                    setValidationError(null);
                    setOpen(true);
                  }}
                  className="px-4 py-2.5 text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-100 dark:hover:bg-purple-900/50 rounded-xl transition-all cursor-pointer"
                >
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => setViewingSupplier(null)}
                  className="px-4 py-2.5 text-xs font-bold text-white bg-neutral-800 hover:bg-neutral-900 dark:bg-neutral-700 dark:hover:bg-neutral-600 rounded-xl transition-all cursor-pointer"
                >
                  Close
                </button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      {showBulkSupplierModal && (
        <>
          <div className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs z-40" onClick={() => setShowBulkSupplierModal(false)} />
          <div className="fixed inset-0 m-auto h-fit max-h-[92vh] overflow-y-auto w-[96%] sm:w-[90%] lg:w-[1050px] z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl text-neutral-800">
            <div className="flex items-center justify-between mb-4 border-b border-neutral-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                  <Layers size={20} />
                </div>
                <div>
                  <h3 className="text-base font-extrabold uppercase tracking-wider text-neutral-900">
                    Bulk Add Suppliers
                  </h3>
                  <p className="text-xs text-neutral-500 font-medium">
                    Add multiple supplier partners and distributors simultaneously
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddBulkSupplierRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-bold transition-all cursor-pointer"
                >
                  <Plus size={13} />
                  Add Row
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkSupplierModal(false)}
                  className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 cursor-pointer ml-1"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {bulkSupplierError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertCircle size={14} className="text-rose-600 shrink-0" />
                  <span>{bulkSupplierError}</span>
                </div>
                <button type="button" onClick={() => setBulkSupplierError(null)} className="p-1 hover:bg-rose-100 rounded text-rose-600">
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="overflow-x-auto border border-neutral-200 bg-neutral-50/50 rounded-xl mb-4">
              <table className="w-full min-w-[720px] table-auto text-left text-xs text-neutral-800">
                <thead className="bg-neutral-100 text-[11px] uppercase font-bold text-neutral-600 border-b border-neutral-200">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3">Supplier Name *</th>
                    <th className="py-2.5 px-3">Contact Person</th>
                    <th className="py-2.5 px-3">Phone</th>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3">Address</th>
                    <th className="py-2.5 px-3">GST Number</th>
                    <th className="py-2.5 px-3 w-12 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 bg-white">
                  {bulkSupplierRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-neutral-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-center text-neutral-400 font-mono text-[11px]">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          placeholder="e.g. Abbott Healthcare"
                          value={row.name}
                          onChange={(e) => handleUpdateBulkSupplierRow(row.id, 'name', e.target.value)}
                          className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-medium placeholder:text-neutral-400"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          placeholder="e.g. Akash Patel"
                          value={row.contactPerson}
                          onChange={(e) => handleUpdateBulkSupplierRow(row.id, 'contactPerson', e.target.value)}
                          className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder:text-neutral-400"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          placeholder="10-digit phone"
                          value={row.contact}
                          onChange={(e) => handleUpdateBulkSupplierRow(row.id, 'contact', e.target.value.replace(/\D/g, '').slice(0, 10))}
                          className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono placeholder:text-neutral-400"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="email"
                          placeholder="email@domain.com"
                          value={row.email}
                          onChange={(e) => handleUpdateBulkSupplierRow(row.id, 'email', e.target.value)}
                          className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder:text-neutral-400"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          placeholder="City / Address"
                          value={row.address}
                          onChange={(e) => handleUpdateBulkSupplierRow(row.id, 'address', e.target.value)}
                          className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 placeholder:text-neutral-400"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          placeholder="15-digit GST"
                          value={row.gstNumber}
                          onChange={(e) => handleUpdateBulkSupplierRow(row.id, 'gstNumber', e.target.value.toUpperCase().slice(0, 15))}
                          className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs text-neutral-900 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 font-mono uppercase placeholder:text-neutral-400"
                        />
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveBulkSupplierRow(row.id)}
                          className="p-1 rounded text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove row"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-neutral-100">
              <div className="text-xs text-neutral-500 font-medium">
                Showing <span className="font-bold text-neutral-900">{bulkSupplierRows.length}</span> supplier rows in batch grid
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBulkSupplierModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-700 hover:bg-neutral-50 cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bulkSupplierSaving}
                  onClick={handleSaveBulkSuppliers}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 text-xs font-bold text-white shadow-lg cursor-pointer transition-all disabled:opacity-60"
                >
                  {bulkSupplierSaving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  {bulkSupplierSaving ? 'Saving Suppliers...' : 'Save All Suppliers'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </Wrapper>
  );
}
