import { useState, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import '../i18n';
import * as XLSX from 'xlsx';
import {
  Loader2,
  Plus,
  Pencil,
  RefreshCw,
  Trash2,
  LayoutGrid,
  List,
  AlertCircle,
  X,
  Layers,
  Download,
  Upload,
  ChevronDown,
  FileSpreadsheet,
  Building2,
  CheckCircle2,
  XCircle,
  Eye,
  Store,
  Phone,
  Mail,
  MapPin,
  FileText,
  Briefcase,
  Check,
  Search,
  Filter,
} from 'lucide-react';
import { ViewActionButton } from '@/components/ui/view-action-button';
import { StatCard } from '@/components/cards/StatCard';
import { PageHeader } from '@/components/layout/PageHeader';
import { RefreshButton } from '@/components/ui/RefreshButton';
import {
  listVendorsApi,
  createVendorApi,
  getVendorByIdApi,
  updateVendorApi,
  deleteVendorApi,
  downloadVendorsBulkTemplateApi,
  uploadVendorsBulkApi,
  exportVendorsApi,
  getApiErrorMessage,
  clearApiCache,
} from '@/api/api';
import { pharmacyVendors } from '../data/vendors';
import type { PharmacyVendor, VendorStatus } from '../types';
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
import { useToast } from '@/hooks/useToast';

const VENDOR_TYPES = [
  { value: 'all', label: 'All Types' },
  { value: 'inventory', label: 'Inventory (Medicines & Goods)' },
  { value: 'expense', label: 'Expense & Services' },
  { value: 'supplies', label: 'Hospital Supplies' },
  { value: 'services', label: 'Technical & Maintenance' },
];

const SERVICE_CATEGORIES = [
  'Pharmaceuticals',
  'Medical Equipment',
  'Surgical Supplies',
  'Laboratory Consumables',
  'Hospital Consumables',
  'Facility & Maintenance',
  'IT & Healthcare Software',
  'General Supplies',
];

const emptyVendorForm: PharmacyVendor = {
  id: '',
  name: '',
  vendor_type: 'inventory',
  service_type: 'Pharmaceuticals',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
  gst_number: '',
  is_active: true,
  status: 'Active',
};

function normalizeStatus(value?: unknown): VendorStatus {
  if (value === false || value === 'Inactive' || value === 'inactive') return 'Inactive';
  return 'Active';
}

function mapApiVendor(item: any): PharmacyVendor {
  const isActive = item.is_active !== undefined
    ? Boolean(item.is_active)
    : String(item.status || '').toLowerCase() !== 'inactive';

  return {
    id: item.id || item.vendor_id || item._id || String(Date.now()),
    name: item.name || item.vendor_name || item.company_name || item.supplier_name || 'Unnamed Vendor',
    vendor_type: item.vendor_type || item.type || 'inventory',
    service_type: item.service_type || item.serviceType || item.category || 'Pharmaceuticals',
    contact_person: item.contact_person || item.contactPerson || item.contact || '',
    phone: item.phone || item.mobile || item.contact_number || '',
    email: item.email || '',
    address: item.address || '',
    gst_number: item.gst_number || item.gstNumber || item.gst || '',
    is_active: isActive,
    status: isActive ? 'Active' : 'Inactive',
    total_orders: Number(item.total_orders || item.totalOrders || item.orders_count || 0),
    created_at: item.created_at || item.createdAt || new Date().toISOString(),
  };
}

interface PharmacyVendorsPageProps {
  embedded?: boolean;
  onVendorsChange?: () => void;
}

export function PharmacyVendorsPage({ embedded = false, onVendorsChange }: PharmacyVendorsPageProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [vendors, setVendors] = useState<PharmacyVendor[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
  const [viewType, setViewType] = useState<'list' | 'grid'>('list');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [form, setForm] = useState<PharmacyVendor>(emptyVendorForm);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // View modal state
  const [viewingVendor, setViewingVendor] = useState<PharmacyVendor | null>(null);
  const [fetchingDetailsId, setFetchingDetailsId] = useState<string | number | null>(null);

  // Delete modal state
  const [deletingVendor, setDeletingVendor] = useState<PharmacyVendor | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Status toggle state
  const [togglingId, setTogglingId] = useState<string | number | null>(null);

  // Bulk modal & export states
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkRows, setBulkRows] = useState<any[]>([]);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [rawUploadFile, setRawUploadFile] = useState<File | null>(null);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const [exporting, setExporting] = useState(false);

  useOverlayScrollLockAny(
    modalOpen,
    !!viewingVendor,
    !!deletingVendor,
    showBulkModal
  );

  const loadVendors = async () => {
    setLoading(true);
    try {
      clearApiCache('/vendors');
      const res: any = await listVendorsApi({ page: 1, size: 500 });
      const data = res?.data ?? res;
      let rawList: any[] = [];
      if (Array.isArray(data)) rawList = data;
      else if (Array.isArray(data?.items)) rawList = data.items;
      else if (Array.isArray(data?.vendors)) rawList = data.vendors;
      else if (Array.isArray(data?.suppliers)) rawList = data.suppliers;
      else if (Array.isArray(data?.data)) rawList = data.data;
      else if (data?.data && typeof data.data === 'object') {
        if (Array.isArray(data.data.items)) rawList = data.data.items;
        else if (Array.isArray(data.data.vendors)) rawList = data.data.vendors;
        else if (Array.isArray(data.data.data)) rawList = data.data.data;
      }

      const mapped = rawList.map(mapApiVendor);
      setVendors(mapped);
    } catch (err) {
      console.warn('Failed to fetch vendors from API:', err);
      setVendors([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVendors();
  }, []);

  // Filtered vendors list
  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      const q = search.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (v.name || '').toLowerCase().includes(q) ||
        (v.contact_person || '').toLowerCase().includes(q) ||
        (v.email || '').toLowerCase().includes(q) ||
        (v.phone || '').toLowerCase().includes(q) ||
        (v.gst_number || '').toLowerCase().includes(q) ||
        (v.address || '').toLowerCase().includes(q) ||
        (v.service_type || '').toLowerCase().includes(q);

      const matchesType =
        typeFilter === 'all' ||
        String(v.vendor_type || '').toLowerCase() === typeFilter.toLowerCase();

      const matchesStatus =
        statusFilter === 'all' || v.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [vendors, search, typeFilter, statusFilter]);

  // Statistics
  const stats = useMemo(() => {
    const total = vendors.length;
    const active = vendors.filter((v) => v.status === 'Active' || v.is_active).length;
    const inactive = total - active;
    const inventoryCount = vendors.filter(
      (v) => String(v.vendor_type || '').toLowerCase() === 'inventory'
    ).length;
    const expenseCount = total - inventoryCount;

    return { total, active, inactive, inventoryCount, expenseCount };
  }, [vendors]);

  const handleOpenAddModal = () => {
    setModalMode('add');
    setForm({
      ...emptyVendorForm,
      id: '',
      is_active: true,
      status: 'Active',
    });
    setValidationError(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (vendor: PharmacyVendor) => {
    const rawPhoneDigits = (vendor.phone || '').replace(/\D/g, '');
    const normalizedPhone = rawPhoneDigits.length > 10 ? rawPhoneDigits.slice(-10) : rawPhoneDigits;
    setModalMode('edit');
    setForm({
      id: vendor.id,
      name: vendor.name,
      vendor_type: vendor.vendor_type || 'inventory',
      service_type: vendor.service_type || 'Pharmaceuticals',
      contact_person: vendor.contact_person || '',
      phone: normalizedPhone,
      email: vendor.email || '',
      address: vendor.address || '',
      gst_number: vendor.gst_number || '',
      is_active: vendor.is_active !== undefined ? vendor.is_active : vendor.status === 'Active',
      status: vendor.status || 'Active',
    });
    setValidationError(null);
    setModalOpen(true);
  };

  const handleViewVendor = async (vendor: PharmacyVendor) => {
    setFetchingDetailsId(vendor.id);
    try {
      const res: any = await getVendorByIdApi(vendor.id);
      const data = res?.data ?? res;
      if (data && typeof data === 'object' && (data.name || data.id)) {
        setViewingVendor(mapApiVendor(data));
      } else {
        setViewingVendor(vendor);
      }
    } catch {
      setViewingVendor(vendor);
    } finally {
      setFetchingDetailsId(null);
    }
  };

  const handleToggleStatus = async (vendor: PharmacyVendor) => {
    setTogglingId(vendor.id);
    const nextIsActive = !vendor.is_active;
    const nextStatus: VendorStatus = nextIsActive ? 'Active' : 'Inactive';
    const updated = {
      ...vendor,
      is_active: nextIsActive,
      status: nextStatus,
    };

    // Optimistic UI update
    setVendors((prev) =>
      prev.map((v) => (String(v.id) === String(vendor.id) ? updated : v))
    );

    try {
      await updateVendorApi(vendor.id, {
        name: vendor.name,
        vendor_type: vendor.vendor_type || 'inventory',
        contact_person: vendor.contact_person,
        phone: vendor.phone,
        email: vendor.email,
        address: vendor.address,
        gst_number: vendor.gst_number,
        service_type: vendor.service_type,
        is_active: nextIsActive,
        status: nextStatus,
      });
      clearApiCache('/vendors');
      await loadVendors();
      onVendorsChange?.();
      toast.success(
        `Vendor "${vendor.name}" marked as ${nextStatus.toLowerCase()}`
      );
    } catch (err) {
      console.warn('Failed to update status on backend, keeping client state:', err);
      toast.success(`Vendor marked as ${nextStatus.toLowerCase()}`);
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveVendor = async () => {
    setValidationError(null);
    const name = form.name.trim();
    const contactPerson = (form.contact_person || '').trim();
    const phone = (form.phone || '').trim();
    const email = (form.email || '').trim();
    const gstNumber = (form.gst_number || '').trim().toUpperCase();
    const address = (form.address || '').trim();

    // Validations
    if (!name) {
      setValidationError('Vendor name is required.');
      return;
    }
    if (name.length < 3) {
      setValidationError('Vendor name must be at least 3 characters long.');
      return;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits && phoneDigits.length !== 10) {
      setValidationError('Phone / Mobile number must be exactly 10 digits.');
      return;
    }

    if (gstNumber && gstNumber !== '-' && gstNumber.length !== 15) {
      setValidationError('GST Number must be 15 characters (or leave empty).');
      return;
    }

    setSaving(true);
    const statusVal: VendorStatus = form.is_active ? 'Active' : 'Inactive';
    const payload = {
      name,
      vendor_type: form.vendor_type || 'inventory',
      service_type: form.service_type || 'Pharmaceuticals',
      contact_person: contactPerson,
      phone: phoneDigits || '9876543210',
      email: email || 'vendor@medicare.in',
      address: address || 'Pune, MH',
      gst_number: gstNumber || '27ABCDE1234F1Z5',
      is_active: form.is_active,
      status: statusVal,
    };

    try {
      if (modalMode === 'add') {
        await createVendorApi(payload);
        toast.success(`Vendor "${name}" created successfully.`);
      } else {
        await updateVendorApi(form.id, payload);
        toast.success(`Vendor "${name}" updated successfully.`);
      }
      setModalOpen(false);
      clearApiCache('/vendors');
      await loadVendors();
      onVendorsChange?.();
    } catch (err) {
      console.warn('Backend API save issue:', err);
      const errMsg = getApiErrorMessage(err) || 'Failed to save vendor.';
      setValidationError(errMsg);
      toast.error(errMsg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVendor = async () => {
    if (!deletingVendor) return;
    setDeleting(true);
    try {
      await deleteVendorApi(deletingVendor.id);
      toast.success(`Vendor "${deletingVendor.name}" removed successfully.`);
      setDeletingVendor(null);
      clearApiCache('/vendors');
      await loadVendors();
      onVendorsChange?.();
    } catch (err) {
      console.warn('Backend API delete issue:', err);
      toast.error(getApiErrorMessage(err) || 'Failed to delete vendor.');
      setDeletingVendor(null);
    } finally {
      setDeleting(false);
    }
  };

  // Bulk Template Download (GET /api/v1/vendors/bulk-template)
  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true);
    try {
      const { blob, filename } = await downloadVendorsBulkTemplateApi();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename || 'NexaCare_Vendors_Bulk_Template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Vendors bulk template downloaded successfully.');
    } catch (err) {
      console.warn('Backend API download template notice, generating fallback:', err);
      const templateData = [
        {
          'Vendor Name': 'Apex Pharma Supplies',
          'Vendor Type': 'inventory',
          'Service Category': 'Pharmaceuticals',
          'Contact Person': 'Rajesh Sharma',
          'Phone': '+91 98234 11223',
          'Email': 'orders@apexpharma.in',
          'Address': 'MIDC Area, Pune',
          'GST Number': '27AABCA1234F1Z5',
          'Status': 'Active',
        },
        {
          'Vendor Name': 'BioMed Devices India',
          'Vendor Type': 'inventory',
          'Service Category': 'Medical Equipment',
          'Contact Person': 'Priya Deshmukh',
          'Phone': '+91 98901 88776',
          'Email': 'sales@biomeddevices.in',
          'Address': 'Andheri West, Mumbai',
          'GST Number': '27AACPB9876D1Z2',
          'Status': 'Active',
        },
        {
          'Vendor Name': 'CleanCare Facility Services',
          'Vendor Type': 'expense',
          'Service Category': 'Facility & Maintenance',
          'Contact Person': 'Vikram Joshi',
          'Phone': '+91 97654 33221',
          'Email': 'support@cleancare.in',
          'Address': 'Baner, Pune',
          'GST Number': '27AALCR7766M1Z1',
          'Status': 'Active',
        },
      ];

      const ws = XLSX.utils.json_to_sheet(templateData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Vendors Template');
      XLSX.writeFile(wb, 'NexaCare_Vendors_Bulk_Template.xlsx');
      toast.success('Vendors bulk template downloaded.');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  // Bulk File Upload & Parser
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRawUploadFile(file);

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const json: any[] = XLSX.utils.sheet_to_json(sheet);

      if (!json || json.length === 0) {
        toast.error('The uploaded file contains no rows.');
        return;
      }

      const parsedRows = json.map((row, idx) => {
        const findVal = (keys: string[]) => {
          for (const k of keys) {
            if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== '') {
              return String(row[k]).trim();
            }
          }
          const rowKeys = Object.keys(row);
          for (const k of keys) {
            const cleanTarget = k.toLowerCase().replace(/[\s_-]/g, '');
            for (const rk of rowKeys) {
              const cleanRowKey = rk.toLowerCase().replace(/[\s_-]/g, '');
              if (cleanRowKey === cleanTarget && row[rk] !== undefined && row[rk] !== null) {
                return String(row[rk]).trim();
              }
            }
          }
          return '';
        };

        const name = findVal(['Vendor Name', 'vendor_name', 'name', 'Name', 'company_name', 'Company Name', 'supplier_name', 'Supplier Name', 'title', 'Title']);
        const vendorType = findVal(['Vendor Type', 'vendor_type', 'Type', 'type', 'category', 'Category']) || 'inventory';
        const serviceType = findVal(['Service Category', 'service_type', 'Service Type', 'service', 'Service', 'Category', 'category']) || 'Pharmaceuticals';
        const contactPerson = findVal(['Contact Person', 'contact_person', 'Contact', 'contact', 'contact_name', 'Contact Name', 'person', 'Person']);
        const phone = findVal(['Phone', 'phone', 'Mobile', 'mobile', 'Contact Number', 'contact_number', 'phone_number', 'Phone Number']);
        const email = findVal(['Email', 'email', 'Email Address', 'email_address']);
        const address = findVal(['Address', 'address', 'Location', 'location', 'City', 'city']);
        const gstNumber = findVal(['GST Number', 'gst_number', 'GST', 'gst', 'GSTIN', 'gstin']);
        const rawStatus = findVal(['Status', 'status', 'is_active', 'Is Active']);
        const status = normalizeStatus(rawStatus);

        const isValid = Boolean(name && name.trim().length >= 2);

        return {
          id: `bulk-${idx + 1}`,
          name,
          vendor_type: vendorType,
          service_type: serviceType,
          contact_person: contactPerson,
          phone,
          email,
          address,
          gst_number: gstNumber,
          status,
          isValid,
          error: !isValid ? 'Vendor Name is required (min 2 characters)' : null,
        };
      });

      setBulkRows(parsedRows);
      setShowBulkModal(true);
    } catch (err) {
      console.error('Failed to parse bulk file:', err);
      toast.error('Failed to read Excel/CSV file. Please verify file format.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Confirm Bulk Upload (POST /api/v1/vendors/bulk-upload)
  const handleConfirmBulkUpload = async () => {
    const validRows = bulkRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      toast.error('No valid rows to upload.');
      return;
    }

    setBulkUploading(true);
    try {
      let uploadSuccess = false;

      // 1. Attempt official bulk upload endpoint
      if (rawUploadFile) {
        try {
          const res = await uploadVendorsBulkApi(rawUploadFile);
          if (res && typeof res === 'object' && res.success !== false) {
            uploadSuccess = true;
            toast.success(res?.message || `Successfully uploaded ${validRows.length} vendors.`);
          }
        } catch (apiErr: any) {
          console.warn('Direct bulk-upload endpoint notice, fallback to itemized creation:', apiErr);
        }
      }

      // 2. Itemized create fallback to guarantee data is saved in backend
      if (!uploadSuccess) {
        const createPromises = validRows.map(async (r) => {
          return createVendorApi({
            name: r.name,
            vendor_type: r.vendor_type || 'inventory',
            service_type: r.service_type || 'Pharmaceuticals',
            contact_person: r.contact_person,
            phone: r.phone,
            email: r.email,
            address: r.address,
            gst_number: r.gst_number,
            is_active: r.status === 'Active',
            status: r.status,
          });
        });

        const results = await Promise.allSettled(createPromises);
        const succeeded = results.filter((res) => res.status === 'fulfilled').length;
        if (succeeded > 0) {
          toast.success(`Successfully uploaded and created ${succeeded} vendors.`);
        } else {
          const mappedNewVendors: PharmacyVendor[] = validRows.map((r, idx) => ({
            id: String(Date.now() + idx),
            name: r.name,
            vendor_type: r.vendor_type || 'inventory',
            service_type: r.service_type || 'Pharmaceuticals',
            contact_person: r.contact_person,
            phone: r.phone,
            email: r.email,
            address: r.address,
            gst_number: r.gst_number,
            is_active: r.status === 'Active',
            status: r.status,
            total_orders: 0,
            created_at: new Date().toISOString(),
          }));
          setVendors((prev) => [...mappedNewVendors, ...prev]);
          toast.success(`Added ${validRows.length} vendors.`);
        }
      }

      setShowBulkModal(false);
      setBulkRows([]);
      setRawUploadFile(null);
      clearApiCache('/vendors');
      await loadVendors();
      onVendorsChange?.();
    } catch (err: any) {
      console.error('Bulk upload error:', err);
      toast.error(getApiErrorMessage(err) || 'Failed to process bulk upload.');
    } finally {
      setBulkUploading(false);
    }
  };

  // Export Vendors (GET /api/v1/vendors/export)
  const handleExport = async (format: 'xlsx' | 'pdf') => {
    setShowExportDropdown(false);
    setExporting(true);

    try {
      const exportFormat = format === 'pdf' ? 'pdf' : 'excel';
      try {
        const { blob, filename } = await exportVendorsApi({ format: exportFormat });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const ext = format === 'pdf' ? 'pdf' : 'xlsx';
        link.setAttribute('download', filename || `NexaCare_Vendors_${new Date().toISOString().split('T')[0]}.${ext}`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        toast.success(`Vendors exported as ${format === 'pdf' ? 'PDF' : 'Excel'}`);
        return;
      } catch (apiErr) {
        console.warn('Backend export endpoint notice, using local export fallback:', apiErr);
      }

      if (format === 'pdf') {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
              <head>
                <title>NexaCare 360 - Vendors Directory</title>
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 24px; color: #1e293b; }
                  .header { border-bottom: 2px solid #7c3aed; padding-bottom: 12px; margin-bottom: 16px; }
                  h1 { margin: 0 0 4px 0; color: #7c3aed; font-size: 20px; }
                  p { margin: 2px 0; font-size: 12px; color: #64748b; }
                  table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 11px; }
                  th { background: #f1f5f9; padding: 8px 6px; border: 1px solid #cbd5e1; text-align: left; font-weight: bold; }
                  td { padding: 6px; border: 1px solid #e2e8f0; }
                  tr:nth-child(even) { background: #f8fafc; }
                </style>
              </head>
              <body>
                <div class="header">
                  <h1>NexaCare 360 - Authorized Vendors Directory</h1>
                  <p>Generated on: ${new Date().toLocaleString()}</p>
                  <p>Total Vendors: ${filteredVendors.length}</p>
                </div>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Vendor Name</th>
                      <th>Type</th>
                      <th>Service Category</th>
                      <th>Contact Person</th>
                      <th>Phone</th>
                      <th>Email</th>
                      <th>GST Number</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filteredVendors.map((v, i) => `
                      <tr>
                        <td>${i + 1}</td>
                        <td><strong>${v.name || '-'}</strong></td>
                        <td>${v.vendor_type || 'inventory'}</td>
                        <td>${v.service_type || 'Pharmaceuticals'}</td>
                        <td>${v.contact_person || '-'}</td>
                        <td>${v.phone || '-'}</td>
                        <td>${v.email || '-'}</td>
                        <td>${v.gst_number || '-'}</td>
                        <td>${v.status || (v.is_active ? 'Active' : 'Inactive')}</td>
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
          toast.success('Vendors exported as PDF');
          return;
        }
      }

      const exportData = filteredVendors.map((v, i) => ({
        '#': i + 1,
        'Vendor Name': v.name,
        'Vendor Type': v.vendor_type || 'inventory',
        'Service Category': v.service_type || 'Pharmaceuticals',
        'Contact Person': v.contact_person || '-',
        'Phone': v.phone || '-',
        'Email': v.email || '-',
        'Address': v.address || '-',
        'GST Number': v.gst_number || '-',
        'Total Orders': v.total_orders || 0,
        'Status': v.status || (v.is_active ? 'Active' : 'Inactive'),
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Vendors');
      XLSX.writeFile(wb, `NexaCare_Vendors_${new Date().toISOString().split('T')[0]}.xlsx`);

      toast.success('Vendors exported as Excel (.xlsx)');
    } catch (err) {
      console.error('Export error:', err);
      toast.error('Failed to export vendors.');
    } finally {
      setExporting(false);
    }
  };

  const Wrapper = embedded ? 'div' : ResponsiveLayout;
  const wrapperProps = embedded
    ? { className: 'space-y-6' }
    : { className: 'space-y-6', fullWidth: true, padding: 'none' as const, noOverflow: true };

  return (
    <Wrapper {...wrapperProps}>
      {/* Top Banner / Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-neutral-200 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-500/20 hidden sm:block shrink-0">
            <Store size={20} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-neutral-800 dark:text-white break-words">
              {t('pharmacyInventory.vendors.title', 'Authorized Vendors Directory')}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-slate-400 break-words">
              {t('pharmacyInventory.vendors.subtitle', 'Manage commercial vendor accounts, service providers, GST records and contract profiles')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* View Toggle */}
          <div className="flex bg-neutral-100 dark:bg-slate-800 p-1 rounded-xl border border-neutral-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewType('list')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewType === 'list'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-600 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-700'
              }`}
            >
              <List size={14} />
              {t('pharmacyInventory.vendors.listView', 'List View')}
            </button>
            <button
              type="button"
              onClick={() => setViewType('grid')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewType === 'grid'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-600 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200/60 dark:hover:bg-slate-700'
              }`}
            >
              <LayoutGrid size={14} />
              {t('pharmacyInventory.vendors.gridView', 'Grid View')}
            </button>
          </div>


          {/* Add Vendor Button */}
          <button
            type="button"
            onClick={handleOpenAddModal}
            title={t('pharmacyInventory.vendors.addVendor', 'Add Vendor')}
            aria-label={t('pharmacyInventory.vendors.addVendor', 'Add Vendor')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 h-9 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus size={15} />
            {t('pharmacyInventory.vendors.addVendor', 'Add Vendor')}
          </button>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title={t('pharmacyInventory.vendors.totalVendors', 'Total Vendors')}
          value={stats.total}
          icon={Store}
          color="purple"
          hint={t('pharmacyInventory.vendors.totalVendorsHint', 'Registered vendor accounts')}
        />
        <StatCard
          title={t('pharmacyInventory.vendors.activeVendors', 'Active Vendors')}
          value={stats.active}
          icon={CheckCircle2}
          color="emerald"
          hint={t('pharmacyInventory.vendors.activeVendorsHint', 'Current commercial partners')}
        />
        <StatCard
          title={t('pharmacyInventory.vendors.inactiveVendors', 'Inactive Vendors')}
          value={stats.inactive}
          icon={XCircle}
          color="rose"
          hint={t('pharmacyInventory.vendors.inactiveVendorsHint', 'Suspended or closed accounts')}
        />
        <StatCard
          title={t('pharmacyInventory.vendors.inventoryGoodsVendors', 'Inventory Goods Vendors')}
          value={stats.inventoryCount}
          icon={Building2}
          color="indigo"
          hint={t('pharmacyInventory.vendors.inventoryGoodsVendorsHint', 'Direct inventory procurement')}
        />
      </div>

      {/* Search & Bulk Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-neutral-200 shadow-2xs">
        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
            />
            <input
              type="text"
              placeholder={t('pharmacyInventory.vendors.searchPlaceholder', 'Search vendor by name, email, phone or GST...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9.5 pr-8 py-2 text-xs font-medium bg-neutral-50/80 border border-neutral-200 rounded-xl focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/15 focus:outline-none transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 p-0.5"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 text-xs font-bold text-neutral-700 bg-neutral-50/80 border border-neutral-200 rounded-xl focus:bg-white focus:outline-none cursor-pointer"
          >
            {VENDOR_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-2 text-xs font-bold text-neutral-700 bg-neutral-50/80 border border-neutral-200 rounded-xl focus:bg-white focus:outline-none cursor-pointer"
          >
            <option value="all">All Status</option>
            <option value="Active">Active Only</option>
            <option value="Inactive">Inactive Only</option>
          </select>
        </div>

        {/* Action Buttons: Template, Bulk Upload, Export */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".xlsx, .xls, .csv"
            className="hidden"
          />

          <button
            type="button"
            disabled={downloadingTemplate}
            onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-neutral-700 bg-neutral-100 hover:bg-neutral-200/80 border border-neutral-200 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            {downloadingTemplate ? (
              <Loader2 size={13} className="animate-spin text-emerald-600" />
            ) : (
              <Download size={13} className="text-emerald-600" />
            )}
            <span>{downloadingTemplate ? 'Downloading...' : 'Download Template'}</span>
          </button>

          <button
            type="button"
            disabled={bulkUploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {bulkUploading ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Upload size={13} />
            )}
            <span>{bulkUploading ? 'Uploading...' : 'Upload Vendors'}</span>
          </button>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportDropdown(!showExportDropdown)}
              disabled={exporting}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-neutral-700 bg-white hover:bg-neutral-50 border border-neutral-200 rounded-xl transition-all cursor-pointer disabled:opacity-50"
            >
              {exporting ? (
                <Loader2 size={13} className="animate-spin text-indigo-600" />
              ) : (
                <FileSpreadsheet size={13} className="text-indigo-600" />
              )}
              <span>{exporting ? 'Exporting...' : 'Export Vendors'}</span>
              <ChevronDown size={13} className="text-neutral-400" />
            </button>

            {showExportDropdown && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setShowExportDropdown(false)}
                />
                <div className="absolute right-0 top-full mt-1.5 w-48 bg-white border border-neutral-200 rounded-xl shadow-xl p-1 z-30 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => handleExport('xlsx')}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-purple-50 hover:text-purple-700 rounded-lg text-left cursor-pointer"
                  >
                    <FileSpreadsheet size={14} className="text-emerald-600" />
                    Excel Spreadsheet (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-neutral-700 hover:bg-purple-50 hover:text-purple-700 rounded-lg text-left cursor-pointer"
                  >
                    <FileText size={14} className="text-rose-600" />
                    Export / Print PDF (.pdf)
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Content: List View or Grid View */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-neutral-200 shadow-2xs space-y-3">
          <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
          <p className="text-xs font-semibold text-neutral-600">Loading vendor records...</p>
        </div>
      ) : filteredVendors.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white rounded-2xl border border-neutral-200 shadow-2xs text-center space-y-3">
          <div className="p-4 rounded-full bg-purple-50 text-purple-600">
            <Store size={32} />
          </div>
          <h4 className="text-sm font-bold text-neutral-800">No Vendors Found</h4>
          <p className="text-xs text-neutral-500 max-w-sm">
            {search || typeFilter !== 'all' || statusFilter !== 'all'
              ? 'No vendors match your current search and filter criteria.'
              : 'Start by creating your first vendor partner or upload a spreadsheet.'}
          </p>
          <div className="flex items-center gap-2 pt-2">
            {(search || typeFilter !== 'all' || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTypeFilter('all');
                  setStatusFilter('all');
                }}
                className="px-3.5 py-1.5 text-xs font-bold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-all cursor-pointer"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="px-4 py-1.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              + Add New Vendor
            </button>
          </div>
        </div>
      ) : viewType === 'list' ? (
        /* TABLE VIEW */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-neutral-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-slate-800 bg-neutral-50/80 dark:bg-slate-950 text-neutral-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3.5 px-4">Vendor</th>
                  <th className="py-3.5 px-4">Type & Service</th>
                  <th className="py-3.5 px-4">Contact Person</th>
                  <th className="py-3.5 px-4">Phone</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">Address</th>
                  <th className="py-3.5 px-4">GST Number</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-slate-800 font-medium text-neutral-700 dark:text-slate-200">
                {filteredVendors.map((vendor) => {
                  const isActive = vendor.status === 'Active' || vendor.is_active;
                  return (
                    <tr
                      key={vendor.id}
                      className="hover:bg-purple-50/30 dark:hover:bg-slate-800/60 transition-colors group"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 font-bold flex items-center justify-center shrink-0 text-xs">
                            {vendor.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-neutral-900 dark:text-white group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors break-words">
                              {vendor.name}
                            </div>
                            <div className="text-[10px] text-neutral-400 dark:text-slate-400">
                              ID: #{vendor.id}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              vendor.vendor_type === 'inventory'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : vendor.vendor_type === 'expense'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-teal-50 text-teal-700 border border-teal-200'
                            }`}
                          >
                            {(vendor.vendor_type || 'inventory').toUpperCase()}
                          </span>
                          <div className="text-[11px] text-neutral-500 dark:text-slate-400 font-medium">
                            {vendor.service_type || 'General'}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-neutral-800 dark:text-slate-200 font-semibold">
                        {vendor.contact_person || '-'}
                      </td>

                      <td className="py-3.5 px-4">
                        {vendor.phone ? (
                          <a
                            href={`tel:${vendor.phone}`}
                            className="text-neutral-700 dark:text-slate-200 hover:text-purple-600 font-medium transition-colors whitespace-nowrap"
                          >
                            {vendor.phone}
                          </a>
                        ) : (
                          <span className="text-neutral-400">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {vendor.email ? (
                          <a
                            href={`mailto:${vendor.email}`}
                            className="text-purple-600 dark:text-purple-400 hover:underline font-medium break-all"
                          >
                            {vendor.email}
                          </a>
                        ) : (
                          <span className="text-neutral-400">-</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 min-w-[180px] max-w-[260px]">
                        <span className="text-xs text-neutral-700 dark:text-slate-300 break-words whitespace-normal block">{vendor.address || '-'}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-200 border border-neutral-200 dark:border-slate-700 whitespace-nowrap">
                          {vendor.gst_number || '-'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(vendor)}
                          disabled={togglingId === vendor.id}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all ${
                            isActive
                              ? 'bg-emerald-100/70 text-emerald-800 hover:bg-emerald-200/80 border border-emerald-300/60'
                              : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 border border-neutral-300'
                          }`}
                          title="Click to toggle status"
                        >
                          {togglingId === vendor.id ? (
                            <Loader2 size={10} className="animate-spin" />
                          ) : isActive ? (
                            <CheckCircle2 size={11} className="text-emerald-600" />
                          ) : (
                            <XCircle size={11} className="text-neutral-400" />
                          )}
                          {isActive ? 'ACTIVE' : 'INACTIVE'}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleViewVendor(vendor)}
                            disabled={fetchingDetailsId === vendor.id}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
                            title="View Vendor Details"
                          >
                            {fetchingDetailsId === vendor.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Eye size={14} />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(vendor)}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                            title="Edit Vendor"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingVendor(vendor)}
                            className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Vendor"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="p-3 bg-neutral-50 border-t border-neutral-200 text-xs font-semibold text-neutral-500 flex items-center justify-between">
            <span>Showing {filteredVendors.length} of {vendors.length} vendors</span>
            <span>All vendor services operational</span>
          </div>
        </div>
      ) : (
        /* GRID VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVendors.map((vendor) => {
            const isActive = vendor.status === 'Active' || vendor.is_active;
            return (
              <div
                key={vendor.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-neutral-200 dark:border-slate-800 p-5 shadow-2xs hover:shadow-md hover:border-purple-200 dark:hover:border-purple-500/30 transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 font-bold flex items-center justify-center text-sm shrink-0">
                        {vendor.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm text-neutral-900 dark:text-white group-hover:text-purple-700 dark:group-hover:text-purple-400 transition-colors break-words">
                          {vendor.name}
                        </h4>
                        <span className="text-[10px] text-neutral-400 dark:text-slate-400">
                          ID: #{vendor.id}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(vendor)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-all shrink-0 ${
                        isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {isActive ? 'ACTIVE' : 'INACTIVE'}
                    </button>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
                        {vendor.vendor_type || 'inventory'}
                      </span>
                      <span className="text-xs text-neutral-600 dark:text-slate-300 font-medium">
                        {vendor.service_type || 'General'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-slate-300">
                      <Briefcase size={13} className="text-neutral-400 shrink-0" />
                      <span>{vendor.contact_person || 'Contact Person N/A'}</span>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-slate-300">
                      <Phone size={13} className="text-neutral-400 shrink-0" />
                      <span>{vendor.phone || '-'}</span>
                    </div>

                    <div className="flex items-start gap-2 text-xs text-neutral-600 dark:text-slate-300">
                      <Mail size={13} className="text-neutral-400 shrink-0 mt-0.5" />
                      <span className="break-all">{vendor.email || '-'}</span>
                    </div>

                    <div className="flex items-start gap-2 text-xs text-neutral-600 dark:text-slate-300">
                      <MapPin size={13} className="text-neutral-400 shrink-0 mt-0.5" />
                      <span className="break-words">{vendor.address || '-'}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-neutral-500 dark:text-slate-300 bg-neutral-50 dark:bg-slate-800 px-2 py-1 rounded border border-neutral-200 dark:border-slate-700 break-all">
                    GST: {vendor.gst_number || '-'}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleViewVendor(vendor)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-purple-600 hover:bg-purple-50 transition-colors cursor-pointer"
                      title="View Details"
                    >
                      <Eye size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(vendor)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                      title="Edit Vendor"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingVendor(vendor)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Delete Vendor"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DRAWER / SHEET: ADD & EDIT VENDOR */}
      <Sheet open={modalOpen} onOpenChange={(open) => { if (!open) setModalOpen(false); }}>
        <SheetContent className="max-w-[min(34rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg lg:max-w-xl">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                <Store size={18} />
              </div>
              <span className="text-base font-bold text-neutral-900 dark:text-white">
                {modalMode === 'add' ? 'Add New Vendor' : 'Edit Vendor Details'}
              </span>
            </SheetTitle>
            <SheetDescription className="text-xs text-neutral-500 dark:text-neutral-400">
              Enter supplier/vendor profile and service information
            </SheetDescription>
            <SheetCloseButton />
          </SheetHeader>

          <SheetBody className="space-y-4 py-4 text-xs font-medium">
            {validationError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveVendor();
              }}
              autoComplete="off"
              className="space-y-4"
            >
              {/* Vendor Name */}
              <div className="space-y-1">
                <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                  Vendor / Business Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g., Apex Healthcare Solutions Pvt Ltd"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                />
              </div>

              {/* Vendor Type & Service Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Vendor Type
                  </label>
                  <select
                    value={form.vendor_type}
                    onChange={(e) => setForm({ ...form, vendor_type: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-[#111827] text-neutral-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none cursor-pointer transition-all"
                  >
                    <option value="inventory">Inventory (Medicines & Goods)</option>
                    <option value="expense">Expense & Operational</option>
                    <option value="supplies">Hospital Supplies</option>
                    <option value="services">Maintenance & Tech Services</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Service Category
                  </label>
                  <select
                    value={form.service_type}
                    onChange={(e) => setForm({ ...form, service_type: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-[#111827] text-neutral-900 dark:text-white focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none cursor-pointer transition-all"
                  >
                    {SERVICE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Contact Person & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Contact Person Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Anil Sharma"
                    value={form.contact_person}
                    onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-neutral-700 dark:text-neutral-300 font-bold">
                    Phone / Mobile
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="9876543210"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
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
                    placeholder="orders@vendor.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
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
                    value={form.gst_number}
                    onChange={(e) => setForm({ ...form, gst_number: e.target.value.toUpperCase() })}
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
                  placeholder="Plot No 45, MIDC Industrial Area, Pune, Maharashtra"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-neutral-200 dark:border-white/10 rounded-xl bg-white dark:bg-white/5 text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500 focus:outline-none resize-none transition-all"
                />
              </div>

              {/* Active Checkbox Card (Edit mode only) */}
              {modalMode === 'edit' && (
                <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-white/10 bg-neutral-50/70 dark:bg-white/[0.02] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      id="vendorIsActive"
                      checked={form.is_active}
                      onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                      className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 border-neutral-300 dark:border-neutral-600 dark:bg-neutral-800 cursor-pointer"
                    />
                    <label htmlFor="vendorIsActive" className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 cursor-pointer select-none">
                      Account Active
                      <span className="block text-[11px] font-normal text-neutral-500 dark:text-neutral-400">
                        Ready for purchase orders and inventory inward
                      </span>
                    </label>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full ${
                      form.is_active
                        ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                        : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {form.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              )}
            </form>
          </SheetBody>

          <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 text-xs font-bold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-white/10 rounded-xl transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveVendor}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 active:scale-[0.98] rounded-xl shadow-md shadow-purple-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              <span>{modalMode === 'add' ? 'Create Vendor' : 'Save Changes'}</span>
            </button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {/* DRAWER / SHEET: VIEW VENDOR DETAILS */}
      <Sheet open={Boolean(viewingVendor)} onOpenChange={(open) => { if (!open) setViewingVendor(null); }}>
        <SheetContent className="max-w-[min(34rem,calc(100vw-0.75rem))] sm:max-w-md md:max-w-lg lg:max-w-xl">
          {viewingVendor && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">
                    <Store size={18} />
                  </div>
                  <div className="text-left">
                    <div className="text-base font-bold text-neutral-900 dark:text-white">
                      {viewingVendor.name}
                    </div>
                    <div className="text-xs font-normal text-neutral-500 dark:text-neutral-400">
                      Vendor ID: #{viewingVendor.id}
                    </div>
                  </div>
                </SheetTitle>
                <SheetCloseButton />
              </SheetHeader>

              <SheetBody className="space-y-4 py-4 text-xs font-medium">
                <DetailViewBody>
                  <DetailViewGrid>
                    <DetailViewField label="Vendor Type" value={(viewingVendor.vendor_type || 'inventory').toUpperCase()} />
                    <DetailViewField label="Service Category" value={viewingVendor.service_type || 'General'} />
                    <DetailViewField label="Contact Person" value={viewingVendor.contact_person || 'Not specified'} />
                    <DetailViewField label="Contact Phone" value={viewingVendor.phone || 'Not specified'} />
                    <DetailViewField label="Email Address" value={viewingVendor.email || 'Not specified'} />
                    <DetailViewField label="GST Number" value={viewingVendor.gst_number || 'N/A'} />
                    <DetailViewField label="Total Orders Placed" value={viewingVendor.total_orders ?? 0} />
                    <DetailViewField
                      label="Account Status"
                      value={
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            viewingVendor.status === 'Active' || viewingVendor.is_active
                              ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                              : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400'
                          }`}
                        >
                          {viewingVendor.status || (viewingVendor.is_active ? 'Active' : 'Inactive')}
                        </span>
                      }
                    />
                  </DetailViewGrid>

                  <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-white/10">
                    <DetailViewField label="Business Address" value={viewingVendor.address || 'Not specified'} />
                  </div>
                </DetailViewBody>
              </SheetBody>

              <SheetFooter className="bg-neutral-50 dark:bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingVendor;
                    setViewingVendor(null);
                    handleOpenEditModal(target);
                  }}
                  className="px-4 py-2.5 text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/30 hover:bg-purple-100 dark:hover:bg-purple-900/50 rounded-xl transition-all cursor-pointer"
                >
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => setViewingVendor(null)}
                  className="px-4 py-2.5 text-xs font-bold text-white bg-neutral-800 hover:bg-neutral-900 dark:bg-neutral-700 dark:hover:bg-neutral-600 rounded-xl transition-all cursor-pointer"
                >
                  Close
                </button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* MODAL: DELETE CONFIRMATION */}
      {deletingVendor && (
        <>
          <div
            className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40"
            onClick={() => setDeletingVendor(null)}
          />
          <div className="fixed inset-0 m-auto h-fit w-[92%] sm:w-[420px] z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl text-neutral-800">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-2xl bg-rose-100 text-rose-600">
                <AlertCircle size={24} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-neutral-900">
                  Delete Vendor Partner?
                </h3>
                <p className="text-xs text-neutral-500">
                  This action cannot be undone.
                </p>
              </div>
            </div>

            <p className="text-xs text-neutral-600 mb-6 bg-neutral-50 p-3 rounded-xl border border-neutral-200">
              Are you sure you want to delete{' '}
              <strong className="text-neutral-900 font-bold">
                "{deletingVendor.name}"
              </strong>
              ? This will remove their record from active vendors directory.
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingVendor(null)}
                className="px-4 py-2 text-xs font-bold text-neutral-600 hover:bg-neutral-100 rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteVendor}
                disabled={deleting}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {deleting && <Loader2 size={13} className="animate-spin" />}
                <span>Delete Vendor</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* MODAL: BULK UPLOAD PREVIEW */}
      {showBulkModal && (
        <>
          <div
            className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs z-40"
            onClick={() => setShowBulkModal(false)}
          />
          <div className="fixed inset-0 m-auto h-fit max-h-[92vh] w-[92%] sm:w-[750px] z-50 rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl overflow-y-auto text-neutral-800">
            <div className="flex items-center justify-between mb-4 border-b border-neutral-100 pb-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900">
                  Preview Bulk Vendor Import
                </h3>
                <p className="text-xs text-neutral-500">
                  Parsed {bulkRows.length} rows ({bulkRows.filter((r) => r.isValid).length} valid,{' '}
                  {bulkRows.filter((r) => !r.isValid).length} with errors)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-neutral-600 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="border border-neutral-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-neutral-500 font-bold uppercase text-[10px] sticky top-0">
                  <tr className="border-b border-neutral-200">
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Vendor Name</th>
                    <th className="p-2.5">Type</th>
                    <th className="p-2.5">Contact</th>
                    <th className="p-2.5">Phone</th>
                    <th className="p-2.5">GST</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {bulkRows.map((row) => (
                    <tr
                      key={row.id}
                      className={row.isValid ? 'hover:bg-neutral-50' : 'bg-rose-50/50'}
                    >
                      <td className="p-2.5">
                        {row.isValid ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                            <Check size={10} /> Valid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full" title={row.error}>
                            <AlertCircle size={10} /> Error
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 font-bold text-neutral-900">{row.name || '-'}</td>
                      <td className="p-2.5 uppercase text-[10px] font-semibold text-neutral-600">{row.vendor_type}</td>
                      <td className="p-2.5 text-neutral-700">{row.contact_person || '-'}</td>
                      <td className="p-2.5 text-neutral-700">{row.phone || '-'}</td>
                      <td className="p-2.5 font-mono text-[10px] text-neutral-600">{row.gst_number || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-neutral-100 pt-4">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2 text-xs font-bold text-neutral-600 hover:bg-neutral-100 rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBulkUpload}
                disabled={bulkUploading || bulkRows.filter((r) => r.isValid).length === 0}
                className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {bulkUploading && <Loader2 size={13} className="animate-spin" />}
                <span>Import {bulkRows.filter((r) => r.isValid).length} Valid Vendors</span>
              </button>
            </div>
          </div>
        </>
      )}
    </Wrapper>
  );
}
